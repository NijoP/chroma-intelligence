export type AgentRole =
  | "OBSERVATION_INTELLIGENCE"
  | "PATTERN_RESEARCH"
  | "MATHEMATICAL_CHALLENGER"
  | "PERFORMANCE_AUDITOR"
  | "INTELLIGENCE_COORDINATOR";

export type ValidationVerdict =
  | "SUPPORTS_ESTIMATE"
  | "PARTIALLY_SUPPORTS_ESTIMATE"
  | "CHALLENGES_ESTIMATE"
  | "INSUFFICIENT_EVIDENCE"
  | "AI_VALIDATION_UNAVAILABLE";

export interface ResearchOutput {
  session_id: string;
  target_round_id: string;
  input_snapshot_version: string;
  model_id: string;
  agent_role: AgentRole;
  status: "COMPLETED" | "REJECTED" | "UNAVAILABLE";
  findings: string[];
  hypotheses: string[];
  evidence_refs: string[];
  alternative_explanations: string[];
  uncertainties: string[];
  recommended_tests: string[];
  validation_verdict: ValidationVerdict;
}

export interface UsageRecord {
  prompt_tokens: number;
  completion_tokens: number;
  reasoning_tokens: number;
  total_tokens: number;
}

export interface ModelRegistryEntry {
  provider: string;
  model_id: string;
  display_name: string;
  agent_assignment: AgentRole[];
  enabled: boolean;
  last_successful_request: number | null;
  latency_ms: number | null;
  usage: UsageRecord;
  error_count: number;
  rate_limit_status: "OK" | "RATE_LIMITED" | "UNAVAILABLE" | "CIRCUIT_OPEN";
  config_version: string;
}

export interface GatewayRequestPayload {
  session_id: string;
  target_round_id: string;
  input_snapshot_version: string;
  agent_role: AgentRole;
  known_observation_ids?: string[];
  context: Record<string, unknown>;
}

export interface GatewayResponseEnvelope {
  ok: boolean;
  provider_status:
    | "CONNECTED"
    | "DISCONNECTED"
    | "RATE_LIMITED"
    | "AUTH_ERROR"
    | "GATEWAY_UNAVAILABLE";
  model_id: string;
  agent_role: AgentRole;
  role_separated_same_model_notice: string;
  latency_ms: number;
  usage: UsageRecord;
  stream_completed: boolean;
  output: ResearchOutput | null;
  error: string | null;
}

export interface GatewayUsageSummary {
  model_id: string;
  base_url: string;
  api_key_configured: boolean;
  provider_status:
    | "CONNECTED"
    | "DISCONNECTED"
    | "RATE_LIMITED"
    | "AUTH_ERROR"
    | "GATEWAY_UNAVAILABLE";
  circuit_state: "CLOSED" | "OPEN" | "HALF_OPEN";
  total_requests: number;
  successful_requests: number;
  failed_requests: number;
  rate_limit_responses: number;
  requests_last_hour: number;
  max_requests_per_hour: number;
  average_latency_ms: number;
  last_successful_call: number | null;
  usage: UsageRecord;
}
