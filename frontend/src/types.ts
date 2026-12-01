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

export interface DigitProb {
  digit: number;
  probability: number;
  baseline: number;
  count_observed: number;
  ci_lower: number;
  ci_upper: number;
}

export interface ColorIndicatorProb {
  color: string;
  probability: number;
  baseline: number;
  ci_lower: number;
  ci_upper: number;
  digits_contributing: number[];
  payout_multiplier: number;
}

export interface ModelForecastComparison {
  model_id: string;
  model_name: string;
  prob_red: number;
  prob_green: number;
  prob_violet: number;
  leading_pick: string;
  brier_skill_score: number;
  oos_brier: number;
  status: string;
}

export interface PaperPredictionScore {
  round_id: string;
  predicted_color: string;
  predicted_prob: number;
  actual_digit: number;
  actual_color: string;
  outcome: string;
  brier_contribution: number;
  log_loss_contribution: number;
  settled_at: number;
}

export interface NextColourForecast {
  target_round_id: string;
  forecast_ts: number;
  active_phase: string;
  seconds_remaining: number | null;
  digit_probabilities: DigitProb[];
  color_indicators: ColorIndicatorProb[];
  total_indicator_probability_sum: number;
  indicator_sum_explanation: string;
  leading_estimate: string;
  leading_estimate_prob: number;
  leading_margin_over_baseline: number;
  research_intelligence_state: string;
  status_badge_color: string;
  status_explanation: string;
  models_comparison: ModelForecastComparison[];
  recent_paper_scores: PaperPredictionScore[];
  cumulative_brier_score: number;
  baseline_brier_score: number;
  brier_skill_score: number;
  cumulative_log_loss: number;
  sample_size_evaluated: number;
  immutable_snapshot_token: string;
  baseline_retained: boolean;
  cognitive_bias?: CognitiveBiasReport;
  evidence_explanation?: EvidenceExplanation;
  selected_model_name?: string;
  confidence_label?: string;
  data_source?: string;
}

export interface CognitiveBiasReport {
  gambler_fallacy_detected: boolean;
  gambler_fallacy_details: string;
  hot_hand_detected: boolean;
  hot_hand_details: string;
  recency_bias_score: number;
  recency_bias_details: string;
  clustering_illusion_warning: string | null;
  overall_bias_risk: "LOW" | "ELEVATED" | "HIGH";
}

export interface EvidenceExplanation {
  why_red: string;
  why_green: string;
  why_equilibrium: string;
  why_estimate_changed: string;
  why_degraded: string;
  why_waiting: string;
  missing_evidence: string[];
  selected_model_rationale: string;
  mathematical_baseline_retained: boolean;
}

export interface ObservationStatus {
  connection_state: "CONNECTED" | "DISCONNECTED" | "OBSERVATION_UNAVAILABLE";
  target_url: string;
  game_id: string;
  game_name: string;
  provider: string;
  auth_boundary_note: string;
  last_observation_ts: number;
  total_rounds_ingested: number;
  last_round_id: string | null;
  last_digit: number | null;
  last_color_display: string | null;
  pipeline_health: string;
  active_source: string;
}

export interface ConfusionMatrix {
  tp: number;
  fp: number;
  tn: number;
  fn_count: number;
  precision: number;
  recall: number;
  f1_score: number;
}

export interface WalkForwardFold {
  fold_index: number;
  test_start_idx: number;
  test_end_idx: number;
  round_count: number;
  accuracy: number;
  brier_score: number;
  log_loss: number;
}

export interface ModelAuditResult {
  model_id: string;
  model_name: string;
  description: string;
  status: string;
  status_badge_color: string;
  sample_size: number;
  test_sample_size: number;
  accuracy_red_green: number;
  ci_accuracy_red_green: [number, number];
  baseline_accuracy_rg: number;
  accuracy_violet: number;
  accuracy_violet_balanced: number;
  baseline_accuracy_violet: number;
  accuracy_exact_digit: number;
  top2_accuracy_digit: number;
  baseline_accuracy_digit: number;
  oos_brier_score: number;
  baseline_brier_score: number;
  brier_skill_score: number;
  oos_log_loss: number;
  baseline_log_loss: number;
  confusion_matrix_rg: ConfusionMatrix;
  confusion_matrix_violet: ConfusionMatrix;
  walk_forward_folds: WalkForwardFold[];
  stability_metric: number;
  meets_80pct_target_rg: boolean;
  meets_80pct_target_digit: boolean;
  meets_80pct_target_violet: boolean;
  statistical_significance_p: number;
}

export interface AccuracyTargetFeasibilityReport {
  research_target_pct: number;
  total_evaluated_rounds: number;
  walk_forward_rounds: number;
  digit_achieved_accuracy: number;
  digit_ci: [number, number];
  digit_baseline: number;
  digit_gap_to_target: number;
  digit_feasibility_verdict: string;
  digit_mathematical_reason: string;
  rg_achieved_accuracy: number;
  rg_ci: [number, number];
  rg_baseline: number;
  rg_gap_to_target: number;
  rg_feasibility_verdict: string;
  rg_mathematical_reason: string;
  violet_achieved_accuracy_trivial: number;
  violet_achieved_accuracy_balanced: number;
  violet_recall_positive: number;
  violet_class_imbalance_note: string;
  entropy_bit_rate: number;
  mutual_information_bits: number;
  data_leakage_audit_passed: boolean;
}

export interface NextRoundExplanation {
  target_round_id: string;
  leading_color: string;
  estimated_probability: number;
  prior_weight_pct: number;
  empirical_weight_pct: number;
  markov_conditional_factor: number;
  streak_context: string;
  primary_evidence_bullets: string[];
  statistical_warning: string;
}

export interface AdvancedOptimizationPayload {
  generated_at: number;
  total_rounds: number;
  models_ranked: ModelAuditResult[];
  feasibility_report: AccuracyTargetFeasibilityReport;
  explanation: NextRoundExplanation;
}

export type ModuleTab =
  | "overview"
  | "live"
  | "forecast"
  | "history"
  | "stats"
  | "models"
  | "fairness"
  | "rea"
  | "integrity"
  | "memory"
  | "diagnostics"
  | "config";

export interface PredictionSnapshot {
  id: string;
  target_round_id: string;
  creation_ts: number;
  data_snapshot_id: string;
  max_observed_round_id: string;
  model_version: string;
  digit_probabilities_json: string;
  color_indicators_json: string;
  baseline_probabilities_json: string;
  leading_color: string;
  leading_prob: number;
  status: "PENDING" | "SETTLED" | "INVALIDATED";
  actual_digit: number | null;
  actual_color: string | null;
  evaluated_outcome: "CORRECT" | "INCORRECT" | null;
  brier_loss: number | null;
  log_loss: number | null;
  error_diagnosis: string | null;
  evaluation_ts: number | null;
  created_at: number;
}

export interface ResearchMemoryEntry {
  id: string;
  round_id: string;
  memory_type: "FAILURE_DIAGNOSIS" | "SUCCESS_ANALYSIS" | "REGIME_SHIFT" | "CALIBRATION_UPDATE" | "DATA_QUALITY_INCIDENT";
  headline: string;
  detail_json: string;
  brier_impact: number | null;
  timestamp: number;
}

export interface ObservationSyncEvent {
  id?: number;
  source_type: string;
  event_name: string;
  round_id: string;
  observed_countdown: number | null;
  observed_digit: number | null;
  observed_color: string | null;
  raw_payload_json: string | null;
  latency_ms: number | null;
  received_at: number;
}

export interface ConnectionTelemetry {
  connection_state: string;
  target_url: string;
  active_source: string;
  last_event_ts: number;
  measured_round_duration_secs: number | null;
  status_notes: string;
  updated_at: number;
}

export interface RoundResultSummary {
  round_id: string;
  digit: number;
  primary_color: string;
  secondary_color: string | null;
  color_display: string;
  result_ts: number;
}

export interface GameRoundState {
  source_id: string;
  game_instance_id: string;
  provider: string;
  current_round_id: string;
  next_target_round_id: string;
  game_phase: string;
  visible_countdown_seconds: number | null;
  countdown_semantics: string;
  forecast_decision_window_secs: number | null;
  observation_timestamp: number;
  deadline_monotonic_ms: number | null;
  last_verified_result: RoundResultSummary | null;
  source_connection_status: string;
  source_provenance: string; // "LIVE_OBSERVED", "MANUAL_VERIFIED", "SIMULATED_TEST"
  data_freshness: string;
  sequence_number: number;
  synchronization_health: string;
  sync_error_details: string | null;
}

export interface MultiObserverComparison {
  mobile_observed_round_id: string | null;
  desktop_observed_round_id: string | null;
  dashboard_round_id: string;
  mobile_countdown: number | null;
  desktop_countdown: number | null;
  dashboard_countdown: number | null;
  observed_result: string | null;
  is_synchronized: boolean;
  mismatch_diagnostics: string | null;
  checked_at: number;
}

export interface CompareObserverRequest {
  mobile_round_id?: string;
  desktop_round_id?: string;
  mobile_countdown?: number;
  desktop_countdown?: number;
  observed_result?: string;
  client_ts?: number;
}

export interface SystemDiagnosticsPayload {
  connection_state: string;
  source_active: string;
  source_type: string;
  game_instance_id: string;
  current_round_id: string;
  next_target_round_id: string;
  snapshot_target_round_id: string | null;
  last_sync_time: number;
  observation_age_secs: number;
  is_feed_stale: boolean;
  actual_countdown_secs: number | null;
  live_monitor_countdown_secs: number | null;
  next_colour_countdown_secs: number | null;
  forecast_target_round_id: string;
  round_consistency: string;
  source_freshness: string;
  measured_round_duration_secs: number | null;
  total_rounds_in_db: number;
  total_prediction_snapshots: number;
  pending_predictions_count: number;
  settled_predictions_count: number;
  total_memories_stored: number;
  recent_sync_events: ObservationSyncEvent[];
  recent_memories: ResearchMemoryEntry[];
  data_integrity_alerts: string[];
  observer_comparison: MultiObserverComparison | null;
  round_state: GameRoundState;
}

export interface BrowserSyncRequest {
  event_name: string;
  round_id: string;
  countdown?: number;
  digit?: number;
  color?: string;
  raw_data?: any;
  client_ts?: number;
}
