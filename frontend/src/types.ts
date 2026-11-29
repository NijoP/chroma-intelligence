export interface Round {
  round_id: string;
  digit: number | null;
  primary_color: string;
  secondary_color: string | null;
  color_display: string;
  observation_ts: number;
  result_ts: number | null;
  source_id: string;
  evidence_ref: string;
  verification_status: string;
  server_seed_hash: string | null;
  server_seed: string | null;
  client_seed: string | null;
  created_at: number;
}

export interface AuditEntry {
  id: number;
  round_id: string;
  action: string;
  previous_val: string | null;
  new_val: string;
  reason: string;
  timestamp: number;
  actor: string;
}

export interface EvidenceCapture {
  id: string;
  target_url: string;
  capture_type: string;
  captured_at: number;
  raw_evidence_json: string;
  extracted_summary: string;
  hash_sha256: string;
}

export interface PaperBet {
  id: number;
  round_id: string;
  model_name: string;
  bet_target: string;
  stake_amount: number;
  odds: number;
  outcome: string;
  pnl: number;
  bankroll_after: number;
  timestamp: number;
}

export interface FrequencyItem {
  label: string;
  count: number;
  frequency: number;
  expected_freq: number;
  ci_lower: number;
  ci_upper: number;
}

export interface TransitionMatrix {
  labels: string[];
  matrix: number[][];
  counts: number[][];
}

export interface StreakInfo {
  color: string;
  current_streak: number;
  max_streak: number;
  distribution: number[];
}

export interface RunsTestStats {
  sequence_length: number;
  n_red: number;
  n_green: number;
  observed_runs: number;
  expected_runs: number;
  variance: number;
  z_score: number;
  p_value: number;
  is_random_at_5pct: boolean;
}

export interface ChiSquareStats {
  test_name: string;
  chi_square_stat: number;
  degrees_of_freedom: number;
  p_value: number;
  is_uniform_at_5pct: boolean;
}

export interface RollingWindowStats {
  window_size: number;
  red_ratios: number[];
  green_ratios: number[];
  violet_ratios: number[];
}

export interface DriftDiagnostic {
  test_name: string;
  statistic: number;
  p_value: number;
  is_drift_detected: boolean;
  interpretation: string;
}

export interface StatsSummary {
  total_rounds: number;
  valid_digits_count: number;
  color_frequencies: FrequencyItem[];
  digit_frequencies: FrequencyItem[];
  color_transitions: TransitionMatrix;
  digit_transitions: TransitionMatrix;
  streaks: StreakInfo[];
  autocorrelations: number[];
  runs_test: RunsTestStats;
  digit_chi_square: ChiSquareStats;
  color_chi_square: ChiSquareStats;
  rolling_20: RollingWindowStats;
  drift_diagnostic: DriftDiagnostic;
  missing_rounds_detected: string[];
  duplicate_check_passed: boolean;
  chronological_order_passed: boolean;
}

export interface CalibrationBucket {
  bin_name: string;
  bin_lower: number;
  bin_upper: number;
  count: number;
  predicted_avg: number;
  observed_freq: number;
}

export interface ModelPrediction {
  target_round_id: string;
  prob_red: number;
  prob_green: number;
  prob_violet: number;
  predicted_color: string;
  confidence_interval_95: [number, number];
  baseline_prob_red: number;
  baseline_prob_green: number;
  baseline_prob_violet: number;
}

export interface ModelEvaluation {
  model_id: string;
  model_name: string;
  description: string;
  is_baseline: boolean;
  sample_size: number;
  train_size: number;
  test_size: number;
  in_sample_brier: number;
  out_of_sample_brier: number;
  out_of_sample_log_loss: number;
  out_of_sample_accuracy: number;
  baseline_oos_brier: number;
  brier_skill_score: number;
  p_value_vs_baseline: number;
  validation_state: string; // "NO_VALIDATED_PREDICTIVE_SIGNAL", "EXPERIMENTALLY_VALIDATED", "UNDERPERFORMING_BASELINE"
  current_prediction: ModelPrediction | null;
  calibration: CalibrationBucket[];
}

export interface FairnessVerificationResult {
  hash_matches: boolean;
  computed_hash: string;
  provided_hash: string;
  derived_number: number | null;
  derived_color: string | null;
  audit_details: string;
}

export type ModuleTab =
  | "overview"
  | "live"
  | "history"
  | "stats"
  | "models"
  | "fairness"
  | "rea"
  | "integrity"
  | "config";
