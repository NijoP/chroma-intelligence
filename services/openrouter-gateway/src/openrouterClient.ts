import { OpenRouter } from "@openrouter/sdk";
import { buildAgentMessages } from "./prompts.js";
import {
  AgentRole,
  GatewayRequestPayload,
  GatewayResponseEnvelope,
  GatewayUsageSummary,
  ModelRegistryEntry,
  UsageRecord,
} from "./types.js";
import { validateStructuredResearchOutput } from "./validator.js";

export interface StreamChunkLike {
  choices?: Array<{
    delta?: { content?: string | null } | null;
    finishReason?: string | null;
  }>;
  usage?: {
    promptTokens?: number | null;
    completionTokens?: number | null;
    totalTokens?: number | null;
    completionTokensDetails?: {
      reasoningTokens?: number | null;
    } | null;
  } | null;
}

export type StreamFactory = (params: {
  model: string;
  messages: Array<{ role: "system" | "user"; content: string }>;
  signal: AbortSignal;
}) => Promise<AsyncIterable<StreamChunkLike>>;

export interface OpenRouterGatewayConfig {
  apiKey: string;
  modelId: string;
  baseUrl: string;
  timeoutMs: number;
  maxRetries: number;
  maxRequestsPerHour: number;
  cooldownMs: number;
  maxConcurrent: number;
  streamFactory?: StreamFactory;
}

export function redactSecrets(input: string, secrets: string[]): string {
  let out = input;
  for (const s of secrets) {
    if (s && s.length >= 6) {
      out = out.split(s).join("[REDACTED]");
    }
  }
  out = out.replace(/sk-or-v1-[A-Za-z0-9_-]+/g, "[REDACTED_OPENROUTER_KEY]");
  return out;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class OpenRouterGatewayClient {
  private readonly cfg: OpenRouterGatewayConfig;
  private readonly sdk: OpenRouter | null;
  private readonly registry: ModelRegistryEntry;
  private circuitState: "CLOSED" | "OPEN" | "HALF_OPEN" = "CLOSED";
  private consecutiveFailures = 0;
  private circuitOpenedAt = 0;
  private totalRequests = 0;
  private successfulRequests = 0;
  private failedRequests = 0;
  private rateLimitResponses = 0;
  private latencySumMs = 0;
  private requestTimestamps: number[] = [];
  private activeCount = 0;
  private readonly waitQueue: Array<() => void> = [];

  constructor(cfg: OpenRouterGatewayConfig) {
    this.cfg = cfg;
    this.sdk =
      !cfg.streamFactory && cfg.apiKey
        ? new OpenRouter({
            apiKey: cfg.apiKey,
            serverURL: cfg.baseUrl,
            timeoutMs: cfg.timeoutMs,
            httpReferer: "https://github.com/NijoP/chroma-intelligence",
            appTitle: "CHROMA INTELLIGENCE",
          })
        : null;

    this.registry = {
      provider: "OpenRouter",
      model_id: cfg.modelId,
      display_name: "Baidu ERNIE 5.5 Flash Preview (Free)",
      agent_assignment: [
        "OBSERVATION_INTELLIGENCE",
        "PATTERN_RESEARCH",
        "MATHEMATICAL_CHALLENGER",
        "PERFORMANCE_AUDITOR",
        "INTELLIGENCE_COORDINATOR",
      ],
      enabled: Boolean(cfg.apiKey || cfg.streamFactory),
      last_successful_request: null,
      latency_ms: null,
      usage: {
        prompt_tokens: 0,
        completion_tokens: 0,
        reasoning_tokens: 0,
        total_tokens: 0,
      },
      error_count: 0,
      rate_limit_status: cfg.apiKey || cfg.streamFactory ? "OK" : "UNAVAILABLE",
      config_version: "1.0.0",
    };
  }

  private async acquireSlot(): Promise<void> {
    if (this.activeCount < this.cfg.maxConcurrent) {
      this.activeCount += 1;
      return;
    }
    await new Promise<void>((resolve) => this.waitQueue.push(resolve));
    this.activeCount += 1;
  }

  private releaseSlot(): void {
    this.activeCount = Math.max(0, this.activeCount - 1);
    const next = this.waitQueue.shift();
    if (next) next();
  }

  private pruneHourWindow(now: number): number {
    const cutoff = now - 3600_000;
    this.requestTimestamps = this.requestTimestamps.filter((ts) => ts >= cutoff);
    return this.requestTimestamps.length;
  }

  private inferProviderStatus(): GatewayUsageSummary["provider_status"] {
    if (!this.cfg.apiKey && !this.cfg.streamFactory) {
      return "DISCONNECTED";
    }
    if (this.registry.rate_limit_status === "RATE_LIMITED") {
      return "RATE_LIMITED";
    }
    if (this.circuitState === "OPEN") {
      return "GATEWAY_UNAVAILABLE";
    }
    if (this.registry.rate_limit_status === "UNAVAILABLE") {
      return "DISCONNECTED";
    }
    return "CONNECTED";
  }

  public getRegistry(): ModelRegistryEntry[] {
    return [{ ...this.registry, usage: { ...this.registry.usage } }];
  }

  public getUsageSummary(): GatewayUsageSummary {
    const now = Date.now();
    const reqLastHour = this.pruneHourWindow(now);
    const avgLatency =
      this.successfulRequests > 0
        ? Math.round(this.latencySumMs / this.successfulRequests)
        : 0;

    return {
      model_id: this.cfg.modelId,
      base_url: this.cfg.baseUrl,
      api_key_configured: Boolean(this.cfg.apiKey || this.cfg.streamFactory),
      provider_status: this.inferProviderStatus(),
      circuit_state: this.circuitState,
      total_requests: this.totalRequests,
      successful_requests: this.successfulRequests,
      failed_requests: this.failedRequests,
      rate_limit_responses: this.rateLimitResponses,
      requests_last_hour: reqLastHour,
      max_requests_per_hour: this.cfg.maxRequestsPerHour,
      average_latency_ms: avgLatency,
      last_successful_call: this.registry.last_successful_request,
      usage: { ...this.registry.usage },
    };
  }

  public async executeResearch(payload: GatewayRequestPayload): Promise<GatewayResponseEnvelope> {
    const start = Date.now();
    const emptyUsage: UsageRecord = {
      prompt_tokens: 0,
      completion_tokens: 0,
      reasoning_tokens: 0,
      total_tokens: 0,
    };
    const sameModelNotice = `Role-separated call (${payload.agent_role}) using single configured model ${this.cfg.modelId}; not independent multi-model consensus.`;

    if (!this.cfg.apiKey && !this.cfg.streamFactory) {
      return {
        ok: false,
        provider_status: "DISCONNECTED",
        model_id: this.cfg.modelId,
        agent_role: payload.agent_role,
        role_separated_same_model_notice: sameModelNotice,
        latency_ms: 0,
        usage: emptyUsage,
        stream_completed: false,
        output: null,
        error: "OPENROUTER_API_KEY is not configured",
      };
    }

    const now = Date.now();
    if (this.circuitState === "OPEN") {
      if (now - this.circuitOpenedAt >= this.cfg.cooldownMs) {
        this.circuitState = "HALF_OPEN";
      } else {
        return {
          ok: false,
          provider_status: "GATEWAY_UNAVAILABLE",
          model_id: this.cfg.modelId,
          agent_role: payload.agent_role,
          role_separated_same_model_notice: sameModelNotice,
          latency_ms: 0,
          usage: emptyUsage,
          stream_completed: false,
          output: null,
          error: "Circuit breaker is OPEN during cooldown",
        };
      }
    }

    if (this.pruneHourWindow(now) >= this.cfg.maxRequestsPerHour) {
      return {
        ok: false,
        provider_status: "RATE_LIMITED",
        model_id: this.cfg.modelId,
        agent_role: payload.agent_role,
        role_separated_same_model_notice: sameModelNotice,
        latency_ms: 0,
        usage: emptyUsage,
        stream_completed: false,
        output: null,
        error: `Hourly request budget exceeded (${this.cfg.maxRequestsPerHour}/hr)`,
      };
    }

    await this.acquireSlot();
    try {
      this.totalRequests += 1;
      this.requestTimestamps.push(Date.now());
      const messages = buildAgentMessages(payload, this.cfg.modelId);
      let lastError = "Unknown OpenRouter error";
      let providerStatus: GatewayResponseEnvelope["provider_status"] = "GATEWAY_UNAVAILABLE";

      for (let attempt = 0; attempt <= this.cfg.maxRetries; attempt += 1) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.cfg.timeoutMs);

        try {
          const stream = this.cfg.streamFactory
            ? await this.cfg.streamFactory({
                model: this.cfg.modelId,
                messages,
                signal: controller.signal,
              })
            : await this.sdk!.chat.send(
                {
                  chatRequest: {
                    model: this.cfg.modelId,
                    messages,
                    stream: true,
                    maxTokens: 600,
                    reasoning: { effort: "low" },
                  },
                },
                { signal: controller.signal }
              );

          let accumulated = "";
          let streamCompleted = false;
          const callUsage: UsageRecord = {
            prompt_tokens: 0,
            completion_tokens: 0,
            reasoning_tokens: 0,
            total_tokens: 0,
          };

          for await (const chunk of stream as AsyncIterable<StreamChunkLike>) {
            const choice = chunk.choices?.[0];
            const content = choice?.delta?.content;
            if (content) {
              accumulated += content;
            }
            if (choice?.finishReason) {
              streamCompleted = true;
            }
            if (chunk.usage) {
              callUsage.prompt_tokens = chunk.usage.promptTokens ?? callUsage.prompt_tokens;
              callUsage.completion_tokens =
                chunk.usage.completionTokens ?? callUsage.completion_tokens;
              callUsage.total_tokens = chunk.usage.totalTokens ?? callUsage.total_tokens;
              callUsage.reasoning_tokens =
                chunk.usage.completionTokensDetails?.reasoningTokens ??
                callUsage.reasoning_tokens;
            }
          }

          clearTimeout(timer);

          const validated = validateStructuredResearchOutput(
            accumulated,
            payload,
            this.cfg.modelId,
            streamCompleted
          );

          const latency = Date.now() - start;
          this.successfulRequests += 1;
          this.latencySumMs += latency;
          this.consecutiveFailures = 0;
          this.circuitState = "CLOSED";
          this.registry.last_successful_request = Date.now();
          this.registry.latency_ms = latency;
          this.registry.rate_limit_status = "OK";
          this.registry.enabled = true;
          this.registry.usage.prompt_tokens += callUsage.prompt_tokens;
          this.registry.usage.completion_tokens += callUsage.completion_tokens;
          this.registry.usage.reasoning_tokens += callUsage.reasoning_tokens;
          this.registry.usage.total_tokens += callUsage.total_tokens;

          return {
            ok: true,
            provider_status: "CONNECTED",
            model_id: this.cfg.modelId,
            agent_role: payload.agent_role,
            role_separated_same_model_notice: sameModelNotice,
            latency_ms: latency,
            usage: callUsage,
            stream_completed: true,
            output: validated,
            error: null,
          };
        } catch (err) {
          clearTimeout(timer);
          const msg = redactSecrets(
            err instanceof Error ? err.message : String(err),
            [this.cfg.apiKey]
          );
          lastError = msg;

          const lower = msg.toLowerCase();
          if (lower.includes("429") || lower.includes("rate limit")) {
            this.rateLimitResponses += 1;
            this.registry.rate_limit_status = "RATE_LIMITED";
            providerStatus = "RATE_LIMITED";
          } else if (lower.includes("401") || lower.includes("403") || lower.includes("auth")) {
            this.registry.rate_limit_status = "UNAVAILABLE";
            providerStatus = "AUTH_ERROR";
            break; // Do not retry auth failures
          } else {
            providerStatus = "GATEWAY_UNAVAILABLE";
          }

          if (attempt < this.cfg.maxRetries) {
            const backoff = Math.min(2000 * Math.pow(2, attempt), 8000) + Math.floor(Math.random() * 250);
            await sleep(backoff);
          }
        }
      }

      this.failedRequests += 1;
      this.registry.error_count += 1;
      this.consecutiveFailures += 1;
      if (this.consecutiveFailures >= 3) {
        this.circuitState = "OPEN";
        this.circuitOpenedAt = Date.now();
        this.registry.rate_limit_status = "CIRCUIT_OPEN";
      }

      return {
        ok: false,
        provider_status: providerStatus,
        model_id: this.cfg.modelId,
        agent_role: payload.agent_role,
        role_separated_same_model_notice: sameModelNotice,
        latency_ms: Date.now() - start,
        usage: emptyUsage,
        stream_completed: false,
        output: null,
        error: lastError,
      };
    } finally {
      this.releaseSlot();
    }
  }
}
