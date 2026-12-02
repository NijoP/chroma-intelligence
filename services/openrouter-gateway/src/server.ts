import fs from "node:fs";
import http, { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { OpenRouterGatewayClient, redactSecrets } from "./openrouterClient.js";
import { AgentRole, GatewayRequestPayload } from "./types.js";

function loadDotEnvIfPresent(): void {
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "../.env"),
    path.resolve(process.cwd(), "../../.env"),
  ];
  for (const envPath of candidates) {
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, "utf8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const idx = line.indexOf("=");
        if (idx <= 0) continue;
        const key = line.slice(0, idx).trim();
        let val = line.slice(idx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (!(key in process.env)) {
          process.env[key] = val;
        }
      }
      break;
    }
  }
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  const json = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(json),
  });
  res.end(json);
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const text = Buffer.concat(chunks).toString("utf8").trim();
  if (!text) return {};
  return JSON.parse(text) as Record<string, unknown>;
}

export interface GatewayServerOptions {
  host?: string;
  port?: number;
  internalKey?: string;
  client: OpenRouterGatewayClient;
}

export function createGatewayServer(opts: GatewayServerOptions): http.Server {
  const internalKey = opts.internalKey ?? "";

  return http.createServer(async (req, res) => {
    const url = req.url ?? "/";
    const method = req.method ?? "GET";

    if (method === "GET" && url === "/health") {
      const summary = opts.client.getUsageSummary();
      return sendJson(res, 200, {
        status: "ok",
        service: "chroma-openrouter-gateway",
        loopback_only: true,
        model_id: summary.model_id,
        provider_status: summary.provider_status,
        api_key_configured: summary.api_key_configured,
        circuit_state: summary.circuit_state,
      });
    }

    if (internalKey) {
      const supplied = req.headers["x-chroma-internal-key"];
      if (supplied !== internalKey) {
        return sendJson(res, 401, {
          ok: false,
          error: "Unauthorized internal gateway request",
        });
      }
    }

    if (method === "GET" && url === "/models/config") {
      return sendJson(res, 200, {
        models: opts.client.getRegistry(),
      });
    }

    if (method === "GET" && url === "/v1/usage") {
      return sendJson(res, 200, opts.client.getUsageSummary());
    }

    if (
      method === "POST" &&
      (url === "/v1/research/analyze" ||
        url === "/v1/research/challenge" ||
        url === "/v1/research/audit")
    ) {
      try {
        const body = await readJsonBody(req);
        const defaultRole: AgentRole =
          url === "/v1/research/challenge"
            ? "MATHEMATICAL_CHALLENGER"
            : url === "/v1/research/audit"
            ? "PERFORMANCE_AUDITOR"
            : "INTELLIGENCE_COORDINATOR";

        const payload: GatewayRequestPayload = {
          session_id: String(body.session_id ?? "CHROMA_SESSION"),
          target_round_id: String(body.target_round_id ?? ""),
          input_snapshot_version: String(body.input_snapshot_version ?? ""),
          agent_role: (body.agent_role as AgentRole) ?? defaultRole,
          known_observation_ids: Array.isArray(body.known_observation_ids)
            ? body.known_observation_ids.map(String)
            : undefined,
          context:
            body.context && typeof body.context === "object"
              ? (body.context as Record<string, unknown>)
              : {},
        };

        if (!payload.target_round_id || !payload.input_snapshot_version) {
          return sendJson(res, 400, {
            ok: false,
            error: "target_round_id and input_snapshot_version are required",
          });
        }

        const result = await opts.client.executeResearch(payload);
        return sendJson(res, 200, result);
      } catch (err) {
        return sendJson(res, 400, {
          ok: false,
          error: (err as Error).message,
        });
      }
    }

    return sendJson(res, 404, { ok: false, error: "Not found" });
  });
}

function isDirectRun(): boolean {
  const argv1 = process.argv[1];
  if (!argv1) return false;
  return argv1.endsWith("server.js") || argv1.endsWith("server.ts");
}

if (isDirectRun()) {
  loadDotEnvIfPresent();
  const host = process.env.OPENROUTER_GATEWAY_HOST || "127.0.0.1";
  if (host !== "127.0.0.1" && host !== "localhost" && host !== "::1") {
    throw new Error(`Refusing to bind private gateway to non-loopback host: ${host}`);
  }
  const port = Number.parseInt(process.env.OPENROUTER_GATEWAY_PORT || "3002", 10);
  const apiKey = process.env.OPENROUTER_API_KEY || "";
  const modelId = process.env.OPENROUTER_MODEL || "baidu/ernie-5.5-flash-preview:free";
  const baseUrl = process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";
  const internalKey = process.env.CHROMA_INTERNAL_SERVICE_KEY || "chroma-local-internal-key";

  const client = new OpenRouterGatewayClient({
    apiKey,
    modelId,
    baseUrl,
    timeoutMs: Number.parseInt(process.env.OPENROUTER_REQUEST_TIMEOUT_MS || "25000", 10),
    maxRetries: 2,
    maxRequestsPerHour: Number.parseInt(process.env.OPENROUTER_MAX_RPM || "12", 10) * 60,
    cooldownMs: 30_000,
    maxConcurrent: 2,
  });

  const server = createGatewayServer({ host, port, internalKey, client });
  server.listen(port, host, () => {
    const safeMsg = redactSecrets(
      `[CHROMA-OPENROUTER-GATEWAY] Listening on http://${host}:${port} (model=${modelId}, key_configured=${Boolean(apiKey)})`,
      [apiKey, internalKey]
    );
    console.log(safeMsg);
  });
}
