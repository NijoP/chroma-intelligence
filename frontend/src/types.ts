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
  prob_delta_from_prev?: number;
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

export interface CompatibleDigitCandidate {
  digit: number;
  probability: number;
  conditional_prob_given_color: number;
  historical_count: number;
  historical_freq: number;
  recent_count_20: number;
  recent_freq_20: number;
  transition_count_from_prev: number;
  transition_prob_from_prev: number;
  rank: number;
  ci_lower: number;
  ci_upper: number;
  has_violet: boolean;
  selection_rationale: string;
}

export interface DigitTransitionHighlight {
  prev_digit: number;
  next_digit: number;
  count: number;
  total_from_prev: number;
  conditional_prob: number;
  baseline_prob: number;
}

export interface IndependentColourMetrics {
  total_evaluated: number;
  correct: number;
  incorrect: number;
  overall_accuracy: number;
  rolling_20_acc: number;
  rolling_50_acc: number;
  rolling_100_acc: number;
  brier_score: number;
  baseline_brier: number;
  brier_skill_score: number;
  log_loss: number;
  baseline_log_loss: number;
  dm_p_value: number;
  calibration_error: number;
}

export interface IndependentDigitMetrics {
  total_evaluated: number;
  top1_hits: number;
  top2_hits: number;
  top3_hits: number;
  top1_accuracy: number;
  top2_accuracy: number;
  top3_accuracy: number;
  rolling_20_acc?: number;
  rolling_50_acc?: number;
  rolling_100_acc?: number;
  conditional_evaluated: number;
  conditional_top1_hits: number;
  conditional_top1_accuracy: number;
  digit_brier_score: number;
  baseline_digit_brier: number;
  digit_log_loss: number;
  baseline_digit_log_loss: number;
  dm_p_value: number;
  calibration_error: number;
}

export interface StreakBucketStats {
  length: number;
  observed_count: number;
  observed_freq: number;
  expected_freq_baseline: number;
  next_red_count: number;
  next_green_count: number;
  empirical_continue_prob: number;
  empirical_reverse_prob: number;
}

export interface StreakIntelligence {
  active_streak_color: string;
  active_streak_length: number;
  current_red_streak: number;
  current_green_streak: number;
  max_red_streak: number;
  max_green_streak: number;
  mean_streak_length: number;
  median_streak_length: number;
  baseline_exact_length_prob: number;
  conditional_next_red_prob: number;
  conditional_next_green_prob: number;
  comparable_streak_samples: number;
  streak_distribution: StreakBucketStats[];
  streak_p_value?: number;
  streak_verdict: string;
}

export interface ColorPatternStat {
  pattern: string;
  occurrences: number;
  baseline_prob: number;
  next_red_count: number;
  next_green_count: number;
  smoothed_next_red_prob: number;
  smoothed_next_green_prob: number;
  ci_lower_red: number;
  ci_upper_red: number;
  oos_samples: number;
  oos_accuracy: number;
  has_oos_edge: boolean;
  raw_p_value?: number;
  adjusted_p_value?: number;
}

export interface WindowColourAnalysis {
  window_name: string;
  sample_size: number;
  red_count: number;
  green_count: number;
  red_pct: number;
  green_pct: number;
  current_streak_color: string;
  current_streak_len: number;
  longest_red_streak: number;
  longest_green_streak: number;
  rr_transitions: number;
  rg_transitions: number;
  gr_transitions: number;
  gg_transitions: number;
  conditional_next_red_prob: number;
  conditional_next_green_prob: number;
  ci_lower_red: number;
  ci_upper_red: number;
}

export interface AdaptiveModelFamilyResult {
  family_code: string;
  model_id: string;
  model_name: string;
  description: string;
  prob_red: number;
  prob_green: number;
  leading_pick: string;
  oos_evaluated: number;
  oos_hits: number;
  oos_accuracy: number;
  oos_brier: number;
  oos_log_loss: number;
  brier_skill_score: number;
  dm_p_value: number;
  is_selected: boolean;
  validation_status: string;
}

export interface AdaptiveColourResearchSummary {
  selected_family_code: string;
  selected_model_id: string;
  selected_model_name: string;
  selected_prob_red: number;
  selected_prob_green: number;
  signal_tier: string;
  is_near_equilibrium: boolean;
  models_picking_red: number;
  models_picking_green: number;
  model_disagreement_ratio: number;
  total_observations: number;
  warmup_rounds: number;
  oos_evaluated_rounds: number;
  evaluation_population_note: string;
  window_analyses: WindowColourAnalysis[];
  model_families: AdaptiveModelFamilyResult[];
  why_colour_reasons: string[];
}

export interface AlternatingPatternIntelligence {
  last_20_colors: string[];
  last_50_colors: string[];
  last_100_colors: string[];
  current_trailing_pattern: string;
  is_alternating_now: boolean;
  alternating_run_length: number;
  pattern_stats: ColorPatternStat[];
  alternating_verdict: string;
}

export interface DigitRoleLeaders {
  historical_volume_leader: number;
  recent_volume_leader: number;
  bayesian_prob_leader: number;
  sequential_transition_leader: number;
  sequential_transition_support: number;
  selected_digit_candidate: number;
}

export interface RoundDecisionStatus {
  pattern_status: string;
  pattern_flags: string[];
  position_status: string;
  colour_allocation_inr: number;
  digit_allocation_inr: number;
  total_allocation_inr: number;
  starting_bankroll_inr: number;
  skip_recommended: boolean;
  decision_note: string;
}

export interface SelfImprovementReport {
  total_snapshots_evaluated: number;
  colour_hit_rate: number;
  digit_top1_rate: number;
  digit_top3_rate: number;
  both_correct_count: number;
  partially_correct_count: number;
  both_incorrect_count: number;
  streak_feature_helpful: boolean;
  transition_model_vs_baseline_bss: number;
  recent_degradation_detected: boolean;
  recommended_regularization_alpha: number;
  calibration_note: string;
}

export interface SequentialPatternSummary {
  last_20_digits: number[];
  last_50_digits: number[];
  last_100_digits: number[];
  top_repeated_transitions: DigitTransitionHighlight[];
  consecutive_digit_repeats: number;
  expected_digit_repeats: number;
  digit_acf_lags: number[];
  ljung_box_q: number;
  ljung_box_p: number;
  change_point_z: number;
  change_point_p: number;
  change_point_detected: boolean;
  statistical_verdict: string;
}

export interface ResearchReasoning8Q {
  why_colour_selected: string;
  why_digit_selected: string;
  influencing_observations: string;
  sequential_evidence: string;
  model_used: string;
  theoretical_baseline: string;
  uncertainty_assessment: string;
  out_of_sample_skill_summary: string;
}

export interface PaperPositionSplit {
  id: number;
  round_id: string;
  selected_colour: string;
  colour_stake: number;
  colour_odds: number;
  selected_digit: number;
  digit_stake: number;
  digit_odds: number;
  colour_prob_entry: number;
  digit_prob_entry: number;
  model_version: string;
  status: string;
  actual_digit: number | null;
  actual_color: string | null;
  colour_outcome: string;
  digit_outcome: string;
  colour_pnl: number;
  digit_pnl: number;
  combined_pnl: number;
  bankroll_after: number;
  created_at: number;
  settled_at: number | null;
}

export interface DigitModelComparison {
  model_id: string;
  model_name: string;
  top_digit: number;
  top_digit_prob: number;
  oos_evaluated: number;
  oos_top1_hits: number;
  oos_top1_acc: number;
  oos_top3_acc: number;
  oos_brier: number;
  oos_log_loss: number;
  brier_skill_score: number;
  dm_p_value: number;
  is_selected: boolean;
}

export interface LosingStreakReport {
  total_settled_snapshots: number;
  colour_evaluated_count: number;
  digit_evaluated_count: number;
  current_colour_loss_streak: number;
  longest_colour_loss_streak: number;
  current_digit_miss_streak: number;
  longest_digit_miss_streak: number;
  current_combined_miss_streak: number;
  longest_combined_miss_streak: number;
  both_incorrect_count: number;
  both_incorrect_pct: number;
  colour_only_correct_count: number;
  colour_only_correct_pct: number;
  digit_only_correct_count: number;
  digit_only_correct_pct: number;
  both_correct_count: number;
  both_correct_pct: number;
  loss_period_rolling_acc: number;
  pre_streak_acc: number;
  post_streak_acc: number;
  loss_period_brier: number;
  loss_period_log_loss: number;
  loss_period_calibration_error: number;
  degradation_warning?: string | null;
  failure_diagnosis_notes: string[];
}

export interface PaperSimSession {
  id: string;
  status: string;
  starting_bankroll: number;
  target_bankroll: number;
  current_bankroll: number;
  reserved_bankroll: number;
  available_bankroll: number;
  colour_stake: number;
  digit_stake: number;
  payout_config_version: string;
  payout_basis: string;
  created_at: number;
  updated_at: number;
  completed_at?: number | null;
}

export interface PaperSimPosition {
  id: number;
  session_id: string;
  snapshot_id: string;
  target_round_id: string;
  prediction_ts: number;
  predicted_color: string;
  predicted_color_prob: number;
  predicted_digit: number;
  predicted_digit_prob: number;
  prob_red: number;
  prob_green: number;
  digit_probs_json: string;
  conditional_probs_json: string;
  model_version: string;
  data_snapshot_version: string;
  payout_config_version: string;
  payout_basis: string;
  colour_stake: number;
  digit_stake: number;
  status: string;
  actual_digit?: number | null;
  actual_color?: string | null;
  colour_outcome: string;
  digit_outcome: string;
  colour_gross_return: number;
  digit_gross_return: number;
  net_pnl: number;
  bankroll_before: number;
  bankroll_after: number;
  created_at: number;
  settled_at?: number | null;
}

export interface PaperSimStats {
  total_settled: number;
  pending_count: number;
  colour_wins: number;
  colour_losses: number;
  digit_hits: number;
  digit_misses: number;
  combined_pnl: number;
  cumulative_pnl: number;
  total_staked: number;
  total_gross_return: number;
  max_drawdown: number;
  current_loss_streak: number;
  longest_loss_streak: number;
  progress_pct: number;
  drawdown_warning?: string | null;
}

export interface PaperSimDashboard {
  session: PaperSimSession;
  stats: PaperSimStats;
  positions: PaperSimPosition[];
}

export interface PreviousPredictionDiff {
  previous_round_id: string;
  previous_predicted_color: string;
  previous_predicted_prob: number;
  previous_predicted_digit?: number | null;
  previous_red_prob?: number;
  previous_green_prob?: number;
  actual_digit: number;
  actual_color: string;
  previous_outcome: string;
  current_target_round_id: string;
  current_predicted_color: string;
  current_predicted_prob: number;
  current_predicted_digit: number;
  current_red_prob?: number;
  current_green_prob?: number;
  probability_delta: number;
  red_prob_delta?: number;
  green_prob_delta?: number;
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
  leading_digit?: number;
  leading_digit_prob?: number;
  leading_digit_conditional_prob?: number;
  second_best_digit?: number;
  third_best_digit?: number;
  compatible_digits?: CompatibleDigitCandidate[];
  all_digits_detailed?: CompatibleDigitCandidate[];
  colour_performance?: IndependentColourMetrics;
  digit_performance?: IndependentDigitMetrics;
  sequential_patterns?: SequentialPatternSummary;
  reasoning_8q?: ResearchReasoning8Q;
  streak_intelligence?: StreakIntelligence;
  pattern_intelligence?: AlternatingPatternIntelligence;
  digit_leaders?: DigitRoleLeaders;
  round_decision?: RoundDecisionStatus;
  self_improvement?: SelfImprovementReport;
  previous_prediction_diff?: PreviousPredictionDiff | null;
  adaptive_research?: AdaptiveColourResearchSummary | null;
  selected_digit_model_name?: string;
  digit_model_comparison?: DigitModelComparison[];
  losing_streak_report?: LosingStreakReport | null;
  sustained_performance?: SustainedPerformanceMonitor | null;
  hypothesis_tests?: GameHypothesisTest[];
  game_mechanics?: GameMechanicsIntelligence | null;
  digit_relationships?: DigitRelationshipIntelligence | null;
  last_processed_round_id?: string;
  verified_observation_count?: number;
  max_observed_round_id?: string;
  data_snapshot_version?: string;
  state_sequence_number?: number;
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
  predicted_digit?: number | null;
  predicted_digit_prob?: number | null;
  predicted_top3_digits_json?: string | null;
  digit_outcome?: string | null;
  digit_brier_loss?: number | null;
  digit_log_loss?: number | null;
  evidence_window?: number | null;
  streak_context?: string | null;
  detected_pattern?: string | null;
  research_status?: string | null;
  combined_outcome?: string | null;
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
  countdown_total_secs?: number | null;
  countdown_semantics: string;
  forecast_decision_window_secs: number | null;
  observation_timestamp: number;
  server_ts?: number;
  deadline_monotonic_ms: number | null;
  last_verified_result: RoundResultSummary | null;
  latest_settled_round_id?: string | null;
  latest_settled_digit?: number | null;
  latest_settled_color?: string | null;
  verified_observation_count?: number;
  data_snapshot_version?: string;
  last_processed_event_id?: string | null;
  live_feed_status?: string;
  source_connection_status: string;
  source_provenance: string; // "LIVE_OBSERVED", "MANUAL_VERIFIED", "SIMULATED_TEST"
  data_freshness: string;
  sequence_number: number;
  synchronization_health: string;
  sync_error_details: string | null;
  tab_visibility?: string;
  tab_has_focus?: boolean;
  bridge_activity_state?: string;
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

export interface BenchmarkTargetStats {
  target_pct: number;
  latest_10_acc: number;
  latest_20_acc: number;
  latest_50_acc: number;
  latest_100_acc: number;
  overall_acc: number;
  ci_95_lower: number;
  ci_95_upper: number;
  evaluated_count: number;
  correct_count: number;
  incorrect_count: number;
  current_win_streak: number;
  current_loss_streak: number;
  longest_win_streak: number;
  longest_loss_streak: number;
  top2_acc: number;
  top3_acc: number;
  top5_acc: number;
  status: string;
  status_reason: string;
}

export interface SustainedPerformanceMonitor {
  colour_benchmark: BenchmarkTargetStats;
  digit_benchmark: BenchmarkTargetStats;
  prospective_dataset_count: number;
  prospective_min_target: number;
}

export interface GameMechanicsIntelligence {
  theoretical_house_edge_pct: number;
  ev_red_gross: number;
  ev_green_gross: number;
  ev_leading_digit_gross: number;
  violet_zero_prob: number;
  violet_five_prob: number;
  ev_favoured_colour: string;
  rng_independence_verdict: string;
  behavioural_guardrails: string[];
}

export interface BmaModelWeight {
  model_id: string;
  model_name: string;
  weight: number;
  oos_brier: number;
  oos_log_loss: number;
}

export interface DigitTransitionRow {
  prev_digit: number;
  probs: number[];
  counts: number[];
  total_from_prev: number;
}

export interface SequencePatternItem {
  sequence: string;
  count: number;
  expected: number;
  ratio: number;
}

export interface DigitRelationshipIntelligence {
  digit_entropy_bits: number;
  max_entropy_bits: number;
  mutual_information_lag1_bits: number;
  digit_autocorrelation_lag1: number;
  parity_autocorrelation_lag1: number;
  change_point_z: number;
  regime_shift_detected: boolean;
  bma_weights: BmaModelWeight[];
  transition_matrix: DigitTransitionRow[];
  top_pairs: SequencePatternItem[];
  top_triplets: SequencePatternItem[];
  red_conditional_digits: CompatibleDigitCandidate[];
  green_conditional_digits: CompatibleDigitCandidate[];
  top5_digits: DigitProb[];
  signal_confidence_label: string;
}

export interface GameHypothesisTest {
  code: string;
  name: string;
  hypothesis_def: string;
  statistic_name: string;
  statistic_value: number;
  p_value: number;
  sample_size: number;
  status: string;
  conclusion: string;
}

export interface AgentMonitorReport {
  id: number;
  monitor_id: string;
  agent_status: string;
  current_task: string;
  target_round_id: string;
  latest_settled_round_id: string;
  state_sequence_number: number;
  data_snapshot_version: string;
  analysis_timestamp: number;
  leading_colour: string;
  colour_probability_source: string;
  leading_digit: number;
  digit_probability_source: string;
  research_verdict: string;
  streak_analysis: Record<string, unknown>;
  sequence_analysis: Record<string, unknown>;
  model_disagreement: string[];
  findings: string[];
  warnings: string[];
  evidence_references: string[];
  data_quality: string;
  created_at: number;
}

export interface AgentMonitorDashboard {
  effective_status: string;
  is_live_online: boolean;
  last_updated_age_secs: number | null;
  total_reports: number;
  latest_report: AgentMonitorReport | null;
  recent_reports: AgentMonitorReport[];
}

export interface DryRunSessionReport {
  id: string;
  status: string;
  started_at: number;
  target_duration_secs: number;
  elapsed_secs: number;
  remaining_secs: number;
  completed_at: number | null;
  verified_obs_collected: number;
  predictions_generated: number;
  predictions_settled: number;
  data_completeness_pct: number;
  duplicate_events_count: number;
  missing_rounds_estimated: number;
  avg_ingestion_latency_ms: number;
  max_ingestion_latency_ms: number;
  background_tab_events: number;
  feed_uptime_pct: number;
  colour_accuracy: number;
  colour_ci_lower: number;
  colour_ci_upper: number;
  digit_top1_accuracy: number;
  digit_top3_accuracy: number;
  digit_ci_lower: number;
  digit_ci_upper: number;
  baseline_colour_acc: number;
  baseline_digit_acc: number;
  disclaimer: string;
  identified_notes: string[];
  recommended_improvements: string[];
}

export interface AiModelRegistryRow {
  id: string;
  provider: string;
  model_id: string;
  display_name: string;
  agent_assignment: string[];
  enabled: boolean;
  last_successful_request: number | null;
  latency_ms: number | null;
  prompt_tokens: number;
  completion_tokens: number;
  reasoning_tokens: number;
  total_tokens: number;
  error_count: number;
  rate_limit_status: string;
  config_version: string;
}

export interface LearningSessionRecord {
  id: string;
  operating_mode: string;
  status: string;
  started_at: number;
  target_duration_secs: number;
  elapsed_secs: number;
  remaining_secs: number;
  completed_at: number | null;
  starting_obs_count: number;
  new_obs_count: number;
  new_obs_ids: string[];
  data_interruptions: number;
  agents_completed: string[];
  unresolved_hypotheses: string[];
  learning_report_summary: string | null;
}

export interface OpenRouterResearchMemoryRow {
  id: number;
  session_id: string;
  target_round_id: string;
  snapshot_version: string;
  agent_role: string;
  findings: string[];
  hypotheses: string[];
  rejected_hypotheses: string[];
  evidence_refs: string[];
  alternative_explanations: string[];
  recommended_tests: string[];
  validation_verdict: string;
  limitations: string[];
  created_at: number;
}

export interface AiValidationRecord {
  id: number;
  snapshot_id: string;
  target_round_id: string;
  input_snapshot_version: string;
  model_id: string;
  primary_verdict: string;
  primary_findings: string[];
  challenger_verdict: string | null;
  challenger_findings: string[];
  final_verdict: string;
  disagreement_with_rust: boolean;
  role_separated_notice: string;
  latency_ms: number;
  prompt_tokens: number;
  completion_tokens: number;
  reasoning_tokens: number;
  created_at: number;
}

export interface SelfHealingIssueRecord {
  id: number;
  issue_type: string;
  severity: string;
  details: string;
  investigation_summary: string | null;
  candidate_fix: string | null;
  verification_status: string;
  resolved: boolean;
  created_at: number;
}

export interface AgentStatusSummary {
  role: string;
  label: string;
  active: boolean;
  last_completed_at: number | null;
  last_verdict: string | null;
  total_runs: number;
}

export interface OpenRouterUsageMetrics {
  provider_status: string;
  gateway_reachable: boolean;
  api_key_configured: boolean;
  model_id: string;
  circuit_state: string;
  requests_last_hour: number;
  max_requests_per_hour: number;
  total_requests: number;
  successful_requests: number;
  failed_requests: number;
  rate_limit_responses: number;
  average_latency_ms: number;
  last_successful_call: number | null;
  prompt_tokens: number;
  completion_tokens: number;
  reasoning_tokens: number;
  total_tokens: number;
}

export interface OpenRouterDashboard {
  operating_mode: string;
  prerequisites_met: boolean;
  prerequisite_notes: string[];
  usage: OpenRouterUsageMetrics;
  registry: AiModelRegistryRow[];
  learning_session: LearningSessionRecord | null;
  agent_statuses: AgentStatusSummary[];
  recent_validations: AiValidationRecord[];
  research_memory: OpenRouterResearchMemoryRow[];
  self_healing_issues: SelfHealingIssueRecord[];
}
