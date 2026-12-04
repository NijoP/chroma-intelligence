import {
  AdvancedOptimizationPayload,
  AuditEntry,
  BrowserSyncRequest,
  CompareObserverRequest,
  EvidenceCapture,
  FairnessVerificationResult,
  GameRoundState,
  ModelEvaluation,
  MultiObserverComparison,
  NextColourForecast,
  ObservationStatus,
  PaperBet,
  PaperPositionSplit,
  PaperSimDashboard,
  PaperSimSession,
  PredictionSnapshot,
  ResearchMemoryEntry,
  Round,
  StatsSummary,
  SystemDiagnosticsPayload,
} from "./types";

const BASE_URL = "/api";

export async function fetchRounds(limit = 1000, offset = 0, asc = false): Promise<Round[]> {
  const res = await fetch(`${BASE_URL}/rounds?limit=${limit}&offset=${offset}&asc=${asc}`);
  if (!res.ok) throw new Error(`Failed to fetch rounds: ${res.statusText}`);
  const data = await res.json();
  return data.rounds;
}

export async function fetchRoundsWithTotal(
  limit = 1000,
  offset = 0,
  asc = false
): Promise<{ rounds: Round[]; total_count: number }> {
  const res = await fetch(`${BASE_URL}/rounds?limit=${limit}&offset=${offset}&asc=${asc}`);
  if (!res.ok) throw new Error(`Failed to fetch rounds: ${res.statusText}`);
  const data = await res.json();
  return {
    rounds: data.rounds || [],
    total_count: typeof data.total_count === "number" ? data.total_count : (data.rounds?.length ?? 0),
  };
}

export async function fetchStats(): Promise<StatsSummary> {
  const res = await fetch(`${BASE_URL}/stats`);
  if (!res.ok) throw new Error(`Failed to fetch stats: ${res.statusText}`);
  return res.json();
}

export async function fetchModels(): Promise<ModelEvaluation[]> {
  const res = await fetch(`${BASE_URL}/stats/models`);
  if (!res.ok) throw new Error(`Failed to fetch models: ${res.statusText}`);
  const data = await res.json();
  return data.models;
}

export async function fetchAuditLog(): Promise<AuditEntry[]> {
  const res = await fetch(`${BASE_URL}/audit`);
  if (!res.ok) throw new Error(`Failed to fetch audit log: ${res.statusText}`);
  const data = await res.json();
  return data.audit_entries;
}

export async function fetchEvidence(): Promise<EvidenceCapture[]> {
  const res = await fetch(`${BASE_URL}/evidence`);
  if (!res.ok) throw new Error(`Failed to fetch evidence: ${res.statusText}`);
  const data = await res.json();
  return data.evidence;
}

export async function fetchPaperBets(): Promise<PaperBet[]> {
  const res = await fetch(`${BASE_URL}/paper-bets`);
  if (!res.ok) throw new Error(`Failed to fetch paper bets: ${res.statusText}`);
  const data = await res.json();
  return data.paper_bets;
}

export async function createPaperBet(
  round_id: string,
  model_name: string,
  bet_target: string,
  stake_amount: number
): Promise<PaperBet> {
  const res = await fetch(`${BASE_URL}/paper-bets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ round_id, model_name, bet_target, stake_amount }),
  });
  if (!res.ok) throw new Error(`Failed to submit paper bet: ${res.statusText}`);
  const data = await res.json();
  return data.paper_bet;
}

export async function updateRound(
  round_id: string,
  updates: {
    digit?: number;
    primary_color?: string;
    secondary_color?: string;
    verification_status?: string;
    reason: string;
  }
): Promise<Round> {
  const res = await fetch(`${BASE_URL}/rounds/${round_id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Failed to update round: ${res.statusText}`);
  }
  const data = await res.json();
  return data.round;
}

export async function verifyFairness(
  server_seed: string,
  server_seed_hash: string,
  client_seed?: string,
  round_id?: string
): Promise<FairnessVerificationResult> {
  const res = await fetch(`${BASE_URL}/fairness/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ server_seed, server_seed_hash, client_seed, round_id }),
  });
  if (!res.ok) throw new Error(`Failed to verify fairness: ${res.statusText}`);
  return res.json();
}

export async function importJsonRounds(
  rounds: any[],
  reason: string
): Promise<{ imported_count: number; skipped_duplicates: number }> {
  const res = await fetch(`${BASE_URL}/import/json`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rounds, reason }),
  });
  if (!res.ok) throw new Error(`Failed to import JSON rounds: ${res.statusText}`);
  return res.json();
}

export async function importCsvRounds(
  csv_text: string,
  reason: string
): Promise<{ imported_count: number; skipped_duplicates: number }> {
  const res = await fetch(`${BASE_URL}/import/csv`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ csv_text, reason }),
  });
  if (!res.ok) throw new Error(`Failed to import CSV rounds: ${res.statusText}`);
  return res.json();
}

export async function fetchNextColourForecast(): Promise<NextColourForecast> {
  const res = await fetch(`${BASE_URL}/forecast/next`);
  if (!res.ok) throw new Error(`Failed to fetch forecast: ${res.statusText}`);
  return res.json();
}

export async function fetchObservationStatus(): Promise<ObservationStatus> {
  const res = await fetch(`${BASE_URL}/observation/status`);
  if (!res.ok) throw new Error(`Failed to fetch observation status: ${res.statusText}`);
  return res.json();
}

export async function observeLiveRound(payload: {
  round_id: string;
  digit: number;
  source_id?: string;
  evidence_ref?: string;
  server_seed_hash?: string;
  server_seed?: string;
  client_seed?: string;
}): Promise<{ success: boolean; round: Round }> {
  const res = await fetch(`${BASE_URL}/rounds/observe`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Failed to observe round: ${res.statusText}`);
  }
  return res.json();
}

export async function fetchAdvancedModels(): Promise<AdvancedOptimizationPayload> {
  const res = await fetch(`${BASE_URL}/models/advanced`);
  if (!res.ok) throw new Error(`Failed to fetch advanced model optimizations: ${res.statusText}`);
  return res.json();
}

// Chroma 2.0 Autonomous Sync, Diagnostics & Memory APIs
export async function syncBrowserObservation(req: BrowserSyncRequest): Promise<{ status: string; event: string }> {
  const res = await fetch(`${BASE_URL}/observation/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Failed to sync observation: ${res.statusText}`);
  }
  return res.json();
}

export async function fetchSystemDiagnostics(): Promise<SystemDiagnosticsPayload> {
  const res = await fetch(`${BASE_URL}/diagnostics`);
  if (!res.ok) throw new Error(`Failed to fetch diagnostics: ${res.statusText}`);
  return res.json();
}

export async function fetchResearchMemory(): Promise<ResearchMemoryEntry[]> {
  const res = await fetch(`${BASE_URL}/memory`);
  if (!res.ok) throw new Error(`Failed to fetch research memory: ${res.statusText}`);
  const data = await res.json();
  return data.memories || [];
}

export async function fetchPredictionSnapshots(): Promise<PredictionSnapshot[]> {
  const res = await fetch(`${BASE_URL}/predictions`);
  if (!res.ok) throw new Error(`Failed to fetch prediction snapshots: ${res.statusText}`);
  const data = await res.json();
  return data.snapshots || [];
}

export async function fetchLatestPrediction(): Promise<PredictionSnapshot | null> {
  const res = await fetch(`${BASE_URL}/prediction/latest`);
  if (!res.ok) throw new Error(`Failed to fetch latest prediction: ${res.statusText}`);
  const data = await res.json();
  return data.snapshot || null;
}

export async function fetchRoundState(): Promise<GameRoundState> {
  const res = await fetch(`${BASE_URL}/round/state`);
  if (!res.ok) throw new Error(`Failed to fetch round state: ${res.statusText}`);
  return res.json();
}

export async function compareObservers(req: CompareObserverRequest): Promise<MultiObserverComparison> {
  const res = await fetch(`${BASE_URL}/observation/compare`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) throw new Error(`Failed to compare observers: ${res.statusText}`);
  return res.json();
}

export interface PositionSplitSummaryResponse {
  position_splits: PaperPositionSplit[];
  max_drawdown: number;
  starting_bankroll?: number;
  current_bankroll?: number;
  colour_only_pnl?: number;
  digit_only_pnl?: number;
  net_pnl?: number;
  total_stake?: number;
  total_return?: number;
  wins_both?: number;
  wins_colour_only?: number;
  wins_digit_only?: number;
}

export async function fetchPositionSplits(): Promise<PositionSplitSummaryResponse> {
  const res = await fetch(`${BASE_URL}/position-splits`);
  if (!res.ok) throw new Error(`Failed to fetch position splits: ${res.statusText}`);
  return res.json();
}

export async function createPositionSplit(payload: {
  round_id: string;
  selected_colour: string;
  selected_digit: number;
  colour_stake?: number;
  digit_stake?: number;
  starting_bankroll?: number;
  colour_prob_entry?: number;
  digit_prob_entry?: number;
  model_version?: string;
}): Promise<PaperPositionSplit> {
  const res = await fetch(`${BASE_URL}/position-splits`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Failed to submit position split: ${res.statusText}`);
  }
  const data = await res.json();
  return data.position_split;
}

export async function fetchPaperSimulator(): Promise<PaperSimDashboard> {
  const res = await fetch(`${BASE_URL}/paper-simulator`);
  if (!res.ok) throw new Error(`Failed to fetch paper simulator: ${res.statusText}`);
  return res.json();
}

export async function controlPaperSimulator(
  action: "PAUSE" | "RESUME" | "COMPLETE" | "NEW_SESSION"
): Promise<PaperSimSession> {
  const res = await fetch(`${BASE_URL}/paper-simulator/control`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });
  if (!res.ok) throw new Error(`Failed to control paper simulator: ${res.statusText}`);
  const data = await res.json();
  return data.session;
}

export async function fetchAgentMonitorDashboard(): Promise<import("./types").AgentMonitorDashboard> {
  const res = await fetch(`${BASE_URL}/intelligence/agent-report`);
  if (!res.ok) throw new Error(`Failed to fetch agent monitor dashboard: ${res.statusText}`);
  return res.json();
}

export async function fetchDryRunStatus(): Promise<import("./types").DryRunSessionReport | null> {
  const res = await fetch(`${BASE_URL}/dry-run`);
  if (!res.ok) throw new Error(`Failed to fetch dry-run status: ${res.statusText}`);
  const data = await res.json();
  return data.session ?? null;
}

export async function controlDryRun(
  action: "START" | "STOP" | "COMPLETE",
  durationMinutes?: number
): Promise<import("./types").DryRunSessionReport | null> {
  const res = await fetch(`${BASE_URL}/dry-run/control`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action,
      duration_minutes: durationMinutes,
    }),
  });
  if (!res.ok) throw new Error(`Failed dry-run control: ${res.statusText}`);
  const data = await res.json();
  return data.session ?? null;
}
