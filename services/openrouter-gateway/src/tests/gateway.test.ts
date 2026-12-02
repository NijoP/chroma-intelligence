import assert from "node:assert/strict";
import test from "node:test";
import { OpenRouterGatewayClient, redactSecrets, StreamChunkLike } from "../openrouterClient.js";
import { buildAgentMessages } from "../prompts.js";
import { createGatewayServer } from "../server.js";
import { AgentRole, GatewayRequestPayload } from "../types.js";
import { validateStructuredResearchOutput } from "../validator.js";

const MODEL_ID = "baidu/ernie-5.5-flash-preview:free";

function makeValidPayload(role: AgentRole = "PATTERN_RESEARCH"): GatewayRequestPayload {
  return {
    session_id: "LEARN_TEST_1",
    target_round_id: "376135180204500",
    input_snapshot_version: "SNAP_DATA_376135180204499",
    agent_role: role,
    known_observation_ids: ["376135180204498", "376135180204499"],
    context: { red_prob: 0.52, green_prob: 0.48 },
  };
}

function validJsonFor(payload: GatewayRequestPayload): string {
  return JSON.stringify({
    session_id: payload.session_id,
    target_round_id: payload.target_round_id,
    input_snapshot_version: payload.input_snapshot_version,
    model_id: MODEL_ID,
    agent_role: payload.agent_role,
    status: "COMPLETED",
    findings: ["Verified 2 recent rounds ending at 376135180204499 with P(RED)=52.00%."],
    hypotheses: ["Short-window parity drift may be random fluctuation."],
    evidence_refs: ["376135180204499"],
    alternative_explanations: ["Binomial variance over small window."],
    uncertainties: ["Small sample size."],
    recommended_tests: ["Out-of-sample Brier skill check."],
    validation_verdict: "INSUFFICIENT_EVIDENCE",
  });
}

test("1. Secret redaction strips OpenRouter and internal keys", () => {
  const secret = "sk-or-v1-abc1234567890xyz";
  const redacted = redactSecrets(`Failed with key ${secret}`, [secret]);
  assert.equal(redacted.includes("abc1234567890xyz"), false);
  assert.equal(redacted.includes("[REDACTED]"), true);
});

test("2. Agent prompts are role-separated across all 5 agents", () => {
  const roles: AgentRole[] = [
    "OBSERVATION_INTELLIGENCE",
    "PATTERN_RESEARCH",
    "MATHEMATICAL_CHALLENGER",
    "PERFORMANCE_AUDITOR",
    "INTELLIGENCE_COORDINATOR",
  ];
  const systemPrompts = new Set(
    roles.map((r) => buildAgentMessages(makeValidPayload(r), MODEL_ID)[0].content)
  );
  assert.equal(systemPrompts.size, 5);
});

test("3. Streaming completion & reasoning token usage capture", async () => {
  const payload = makeValidPayload("INTELLIGENCE_COORDINATOR");
  const jsonText = validJsonFor(payload);
  const half = Math.floor(jsonText.length / 2);

  const client = new OpenRouterGatewayClient({
    apiKey: "test-key-mocked",
    modelId: MODEL_ID,
    baseUrl: "https://openrouter.ai/api/v1",
    timeoutMs: 5000,
    maxRetries: 0,
    maxRequestsPerHour: 100,
    cooldownMs: 1000,
    maxConcurrent: 2,
    streamFactory: async () => {
      async function* gen(): AsyncGenerator<StreamChunkLike> {
        yield { choices: [{ delta: { content: jsonText.slice(0, half) } }] };
        yield {
          choices: [{ delta: { content: jsonText.slice(half) }, finishReason: "stop" }],
          usage: {
            promptTokens: 120,
            completionTokens: 85,
            totalTokens: 205,
            completionTokensDetails: { reasoningTokens: 31 },
          },
        };
      }
      return gen();
    },
  });

  const res = await client.executeResearch(payload);
  assert.equal(res.ok, true);
  assert.equal(res.model_id, MODEL_ID);
  assert.equal(res.stream_completed, true);
  assert.equal(res.usage.prompt_tokens, 120);
  assert.equal(res.usage.completion_tokens, 85);
  assert.equal(res.usage.reasoning_tokens, 31);
  assert.equal(res.output?.validation_verdict, "INSUFFICIENT_EVIDENCE");
});

test("4. Incomplete stream without finishReason is rejected", async () => {
  const payload = makeValidPayload("PATTERN_RESEARCH");
  const jsonText = validJsonFor(payload);

  const client = new OpenRouterGatewayClient({
    apiKey: "test-key-mocked",
    modelId: MODEL_ID,
    baseUrl: "https://openrouter.ai/api/v1",
    timeoutMs: 5000,
    maxRetries: 0,
    maxRequestsPerHour: 100,
    cooldownMs: 1000,
    maxConcurrent: 2,
    streamFactory: async () => {
      async function* gen(): AsyncGenerator<StreamChunkLike> {
        yield { choices: [{ delta: { content: jsonText } }] };
      }
      return gen();
    },
  });

  const res = await client.executeResearch(payload);
  assert.equal(res.ok, false);
  assert.equal(res.stream_completed, false);
  assert.match(res.error ?? "", /Incomplete streamed response/i);
});

test("5. Validator rejects stale snapshot, invented round ref, and invalid verdict", () => {
  const expected = makeValidPayload("MATHEMATICAL_CHALLENGER");

  assert.throws(
    () =>
      validateStructuredResearchOutput(
        JSON.stringify({
          ...JSON.parse(validJsonFor(expected)),
          input_snapshot_version: "SNAP_DATA_STALE_000",
        }),
        expected,
        MODEL_ID,
        true
      ),
    /Stale snapshot rejected/
  );

  assert.throws(
    () =>
      validateStructuredResearchOutput(
        JSON.stringify({
          ...JSON.parse(validJsonFor(expected)),
          evidence_refs: ["999999999999999"],
        }),
        expected,
        MODEL_ID,
        true
      ),
    /Invented observation reference rejected/
  );

  assert.throws(
    () =>
      validateStructuredResearchOutput(
        JSON.stringify({
          ...JSON.parse(validJsonFor(expected)),
          validation_verdict: "GUARANTEED_WIN",
        }),
        expected,
        MODEL_ID,
        true
      ),
    /Invalid validation_verdict/
  );
});

test("6. Rate limit detection and circuit breaker trip", async () => {
  const payload = makeValidPayload("PERFORMANCE_AUDITOR");
  const client = new OpenRouterGatewayClient({
    apiKey: "test-key-mocked",
    modelId: MODEL_ID,
    baseUrl: "https://openrouter.ai/api/v1",
    timeoutMs: 5000,
    maxRetries: 0,
    maxRequestsPerHour: 100,
    cooldownMs: 60_000,
    maxConcurrent: 2,
    streamFactory: async () => {
      throw new Error("429 Rate limit exceeded");
    },
  });

  for (let i = 0; i < 3; i += 1) {
    const r = await client.executeResearch(payload);
    assert.equal(r.ok, false);
    assert.equal(r.provider_status, "RATE_LIMITED");
  }
  const summary = client.getUsageSummary();
  assert.equal(summary.rate_limit_responses, 3);
  assert.equal(summary.circuit_state, "OPEN");

  const blocked = await client.executeResearch(payload);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.provider_status, "GATEWAY_UNAVAILABLE");
});

test("7. HTTP gateway enforces x-chroma-internal-key authentication", async () => {
  const payload = makeValidPayload("OBSERVATION_INTELLIGENCE");
  const jsonText = validJsonFor(payload);
  const client = new OpenRouterGatewayClient({
    apiKey: "test-key-mocked",
    modelId: MODEL_ID,
    baseUrl: "https://openrouter.ai/api/v1",
    timeoutMs: 5000,
    maxRetries: 0,
    maxRequestsPerHour: 100,
    cooldownMs: 1000,
    maxConcurrent: 2,
    streamFactory: async () => {
      async function* gen(): AsyncGenerator<StreamChunkLike> {
        yield { choices: [{ delta: { content: jsonText }, finishReason: "stop" }] };
      }
      return gen();
    },
  });

  const server = createGatewayServer({
    internalKey: "super-secret-key",
    client,
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;

  try {
    const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(healthRes.status, 200);

    const unauthRes = await fetch(`http://127.0.0.1:${port}/v1/usage`);
    assert.equal(unauthRes.status, 401);

    const authRes = await fetch(`http://127.0.0.1:${port}/v1/research/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-chroma-internal-key": "super-secret-key",
      },
      body: JSON.stringify(payload),
    });
    assert.equal(authRes.status, 200);
    const body = (await authRes.json()) as { ok: boolean; model_id: string };
    assert.equal(body.ok, true);
    assert.equal(body.model_id, MODEL_ID);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
