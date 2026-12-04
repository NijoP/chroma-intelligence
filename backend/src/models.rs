use serde::{Deserialize, Serialize};

// ==========================================
// 1. CORE DOMAIN ENTITIES
// ==========================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GameProfile {
    pub id: String,
    pub provider: String,
    pub game_name: String,
    pub version: String,
    pub color_rules_json: String,
    pub evidence_ref: String,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Round {
    pub round_id: String,
    pub game_profile_id: String,
    pub digit: Option<i32>,
    pub primary_color: String,
    pub secondary_color: Option<String>,
    pub color_display: String,
    pub observation_ts: i64,
    pub result_ts: Option<i64>,
    pub source_id: String,
    pub evidence_ref: String,
    pub verification_status: String, // "verified", "unverified", "disputed"
    pub server_seed_hash: Option<String>,
    pub server_seed: Option<String>,
    pub client_seed: Option<String>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateRoundRequest {
    pub round_id: String,
    pub game_profile_id: Option<String>,
    pub digit: Option<i32>,
    pub primary_color: Option<String>,
    pub secondary_color: Option<String>,
    pub source_id: Option<String>,
    pub evidence_ref: Option<String>,
    pub server_seed_hash: Option<String>,
    pub server_seed: Option<String>,
    pub client_seed: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateRoundRequest {
    pub digit: Option<i32>,
    pub primary_color: Option<String>,
    pub secondary_color: Option<String>,
    pub verification_status: Option<String>,
    pub server_seed: Option<String>,
    pub reason: String, // Mandatory audit reason
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RoundObservation {
    pub id: i64,
    pub round_id: String,
    pub session_id: String,
    pub observed_digit: Option<i32>,
    pub observed_color: String,
    pub raw_payload: Option<String>,
    pub capture_ts: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EvidenceCapture {
    pub id: String,
    pub target_url: String,
    pub capture_type: String, // "rea-bundle", "cdp-session", "network-har", "manual-report"
    pub captured_at: i64,
    pub raw_evidence_json: String,
    pub extracted_summary: String,
    pub hash_sha256: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ObservationSession {
    pub id: String,
    pub target_url: String,
    pub started_at: i64,
    pub ended_at: Option<i64>,
    pub status: String, // "ACTIVE", "COMPLETED", "INTERRUPTED"
    pub user_agent: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HistoricalImport {
    pub id: String,
    pub source_type: String, // "CSV", "JSON", "REA_EXPORT", "MANUAL"
    pub file_name: String,
    pub imported_at: i64,
    pub record_count: usize,
    pub duplicate_count: usize,
    pub reason: String,
    pub checksum_sha256: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StatisticalRun {
    pub id: String,
    pub executed_at: i64,
    pub sample_size: usize,
    pub metrics_json: String,
    pub randomness_status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelVersion {
    pub id: String,
    pub model_name: String,
    pub version: String,
    pub description: String,
    pub parameters_json: String,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelPredictionRecord {
    pub id: String,
    pub model_id: String,
    pub target_round_id: String,
    pub prob_red: f64,
    pub prob_green: f64,
    pub prob_violet: f64,
    pub predicted_target: String,
    pub confidence_interval_json: Option<String>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelEvaluationRecord {
    pub id: String,
    pub model_id: String,
    pub evaluation_ts: i64,
    pub train_size: usize,
    pub test_size: usize,
    pub brier_score: f64,
    pub log_loss: f64,
    pub accuracy: f64,
    pub brier_skill_score: f64,
    pub p_value: f64,
    pub validation_state: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaperPrediction {
    pub id: String,
    pub round_id: String,
    pub model_name: String,
    pub prediction_target: String,
    pub stake_amount: f64,
    pub odds: f64,
    pub predicted_at: i64,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaperSettlement {
    pub id: String,
    pub prediction_id: String,
    pub settled_round_id: String,
    pub outcome: String, // "WON", "LOST"
    pub pnl: f64,
    pub bankroll_after: f64,
    pub settled_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuditEntry {
    pub id: i64,
    pub entity_type: String,
    pub entity_id: String,
    pub action: String, // "INSERT", "UPDATE", "CORRECTION", "IMPORT"
    pub previous_val: Option<String>,
    pub new_val: String,
    pub reason: String,
    pub timestamp: i64,
    pub actor: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SystemEvent {
    pub id: i64,
    pub event_type: String,
    pub severity: String,
    pub payload_json: String,
    pub timestamp: i64,
}

// Backward-compatible alias for existing paper bets API
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaperBet {
    pub id: i64,
    pub round_id: String,
    pub model_name: String,
    pub bet_target: String,
    pub stake_amount: f64,
    pub odds: f64,
    pub outcome: String,
    pub pnl: f64,
    pub bankroll_after: f64,
    pub timestamp: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreatePaperBetRequest {
    pub round_id: String,
    pub model_name: String,
    pub bet_target: String,
    pub stake_amount: f64,
}

// ==========================================
// 2. STATISTICAL & ANALYTICAL STRUCTURES
// ==========================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FrequencyItem {
    pub label: String,
    pub count: usize,
    pub frequency: f64,
    pub expected_freq: f64,
    pub ci_lower: f64, // Wilson score interval lower bound
    pub ci_upper: f64, // Wilson score interval upper bound
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TransitionMatrix {
    pub labels: Vec<String>,
    pub matrix: Vec<Vec<f64>>, // matrix[from][to] = probability
    pub counts: Vec<Vec<usize>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StreakInfo {
    pub color: String,
    pub current_streak: usize,
    pub max_streak: usize,
    pub distribution: Vec<usize>, // distribution[length] = count
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RunsTestStats {
    pub sequence_length: usize,
    pub n_red: usize,
    pub n_green: usize,
    pub observed_runs: usize,
    pub expected_runs: f64,
    pub variance: f64,
    pub z_score: f64,
    pub p_value: f64,
    pub is_random_at_5pct: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChiSquareStats {
    pub test_name: String,
    pub chi_square_stat: f64,
    pub degrees_of_freedom: usize,
    pub p_value: f64,
    pub is_uniform_at_5pct: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RollingWindowStats {
    pub window_size: usize,
    pub red_ratios: Vec<f64>,
    pub green_ratios: Vec<f64>,
    pub violet_ratios: Vec<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DriftDiagnostic {
    pub test_name: String,
    pub statistic: f64, // e.g. PSI or KS distance
    pub p_value: f64,
    pub is_drift_detected: bool,
    pub interpretation: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CalibrationBucket {
    pub bin_name: String,
    pub bin_lower: f64,
    pub bin_upper: f64,
    pub count: usize,
    pub predicted_avg: f64,
    pub observed_freq: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelEvaluation {
    pub model_id: String,
    pub model_name: String,
    pub description: String,
    pub is_baseline: bool,
    pub sample_size: usize,
    pub train_size: usize,
    pub test_size: usize,
    pub in_sample_brier: f64,
    pub out_of_sample_brier: f64,
    pub out_of_sample_log_loss: f64,
    pub out_of_sample_accuracy: f64,
    pub baseline_oos_brier: f64,
    pub brier_skill_score: f64, // 1 - (Brier_model / Brier_baseline)
    pub p_value_vs_baseline: f64,
    pub validation_state: String, // "NO_VALIDATED_PREDICTIVE_SIGNAL", "EXPERIMENTALLY_VALIDATED", "UNDERPERFORMING_BASELINE"
    pub current_prediction: Option<ModelPrediction>,
    pub calibration: Vec<CalibrationBucket>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelPrediction {
    pub target_round_id: String,
    pub prob_red: f64,
    pub prob_green: f64,
    pub prob_violet: f64,
    pub predicted_color: String,
    pub confidence_interval_95: (f64, f64),
    pub baseline_prob_red: f64,
    pub baseline_prob_green: f64,
    pub baseline_prob_violet: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StatsSummary {
    pub total_rounds: usize,
    pub valid_digits_count: usize,
    pub color_frequencies: Vec<FrequencyItem>,
    pub digit_frequencies: Vec<FrequencyItem>,
    pub color_transitions: TransitionMatrix,
    pub digit_transitions: TransitionMatrix,
    pub streaks: Vec<StreakInfo>,
    pub autocorrelations: Vec<f64>, // lags 1..=10
    pub runs_test: RunsTestStats,
    pub digit_chi_square: ChiSquareStats,
    pub color_chi_square: ChiSquareStats,
    pub rolling_20: RollingWindowStats,
    pub drift_diagnostic: DriftDiagnostic,
    pub missing_rounds_detected: Vec<String>,
    pub duplicate_check_passed: bool,
    pub chronological_order_passed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FairnessVerificationRequest {
    pub server_seed: String,
    pub server_seed_hash: String,
    pub client_seed: Option<String>,
    pub round_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FairnessVerificationResult {
    pub hash_matches: bool,
    pub computed_hash: String,
    pub provided_hash: String,
    pub derived_number: Option<i32>,
    pub derived_color: Option<String>,
    pub audit_details: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WsMessage {
    pub event_type: String, // "NEW_ROUND", "ROUND_UPDATE", "TICK_COUNTDOWN", "SYSTEM_LOG"
    pub payload: serde_json::Value,
    pub timestamp: i64,
}

// ==========================================
// 6. NEXT COLOUR INTELLIGENCE & OBSERVATION
// ==========================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DigitProb {
    pub digit: i32,
    pub probability: f64,
    pub baseline: f64, // 0.10
    pub count_observed: usize,
    pub ci_lower: f64,
    pub ci_upper: f64,
    #[serde(default)]
    pub prob_delta_from_prev: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ColorIndicatorProb {
    pub color: String, // "RED", "GREEN", "VIOLET"
    pub probability: f64,
    pub baseline: f64, // 0.50 for RED, 0.50 for GREEN, 0.20 for VIOLET
    pub ci_lower: f64,
    pub ci_upper: f64,
    pub digits_contributing: Vec<i32>,
    pub payout_multiplier: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelForecastComparison {
    pub model_id: String,
    pub model_name: String,
    pub prob_red: f64,
    pub prob_green: f64,
    pub prob_violet: f64,
    pub leading_pick: String,
    pub brier_skill_score: f64,
    pub oos_brier: f64,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaperPredictionScore {
    pub round_id: String,
    pub predicted_color: String,
    pub predicted_prob: f64,
    pub actual_digit: i32,
    pub actual_color: String,
    pub outcome: String, // "WON" / "LOST"
    pub brier_contribution: f64,
    pub log_loss_contribution: f64,
    pub settled_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompatibleDigitCandidate {
    pub digit: i32,
    pub probability: f64,
    pub conditional_prob_given_color: f64,
    pub historical_count: usize,
    pub historical_freq: f64,
    pub recent_count_20: usize,
    pub recent_freq_20: f64,
    pub transition_count_from_prev: usize,
    pub transition_prob_from_prev: f64,
    pub rank: usize,
    pub ci_lower: f64,
    pub ci_upper: f64,
    pub has_violet: bool,
    pub selection_rationale: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DigitTransitionHighlight {
    pub prev_digit: i32,
    pub next_digit: i32,
    pub count: usize,
    pub total_from_prev: usize,
    pub conditional_prob: f64,
    pub baseline_prob: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IndependentColourMetrics {
    pub total_evaluated: usize,
    pub correct: usize,
    pub incorrect: usize,
    pub overall_accuracy: f64,
    pub rolling_20_acc: f64,
    pub rolling_50_acc: f64,
    pub rolling_100_acc: f64,
    pub brier_score: f64,
    pub baseline_brier: f64,
    pub brier_skill_score: f64,
    pub log_loss: f64,
    pub baseline_log_loss: f64,
    pub dm_p_value: f64,
    pub calibration_error: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IndependentDigitMetrics {
    pub total_evaluated: usize,
    pub top1_hits: usize,
    pub top2_hits: usize,
    pub top3_hits: usize,
    pub top1_accuracy: f64,
    pub top2_accuracy: f64,
    pub top3_accuracy: f64,
    pub rolling_20_acc: f64,
    pub rolling_50_acc: f64,
    pub rolling_100_acc: f64,
    pub conditional_evaluated: usize,
    pub conditional_top1_hits: usize,
    pub conditional_top1_accuracy: f64,
    pub digit_brier_score: f64,
    pub baseline_digit_brier: f64,
    pub digit_log_loss: f64,
    pub baseline_digit_log_loss: f64,
    pub dm_p_value: f64,
    pub calibration_error: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StreakBucketStats {
    pub length: usize,
    pub observed_count: usize,
    pub observed_freq: f64,
    pub expected_freq_baseline: f64,
    pub next_red_count: usize,
    pub next_green_count: usize,
    pub empirical_continue_prob: f64,
    pub empirical_reverse_prob: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StreakIntelligence {
    pub active_streak_color: String,
    pub active_streak_length: usize,
    pub current_red_streak: usize,
    pub current_green_streak: usize,
    pub max_red_streak: usize,
    pub max_green_streak: usize,
    pub mean_streak_length: f64,
    pub median_streak_length: f64,
    pub baseline_exact_length_prob: f64,
    pub conditional_next_red_prob: f64,
    pub conditional_next_green_prob: f64,
    pub comparable_streak_samples: usize,
    pub streak_distribution: Vec<StreakBucketStats>,
    pub streak_p_value: f64,
    pub streak_verdict: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ColorPatternStat {
    pub pattern: String,
    pub occurrences: usize,
    pub baseline_prob: f64,
    pub next_red_count: usize,
    pub next_green_count: usize,
    pub smoothed_next_red_prob: f64,
    pub smoothed_next_green_prob: f64,
    pub ci_lower_red: f64,
    pub ci_upper_red: f64,
    pub oos_samples: usize,
    pub oos_accuracy: f64,
    pub has_oos_edge: bool,
    pub raw_p_value: f64,
    pub adjusted_p_value: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AlternatingPatternIntelligence {
    pub last_20_colors: Vec<String>,
    pub last_50_colors: Vec<String>,
    pub last_100_colors: Vec<String>,
    pub current_trailing_pattern: String,
    pub is_alternating_now: bool,
    pub alternating_run_length: usize,
    pub pattern_stats: Vec<ColorPatternStat>,
    pub alternating_verdict: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DigitRoleLeaders {
    pub historical_volume_leader: i32,
    pub recent_volume_leader: i32,
    pub bayesian_prob_leader: i32,
    pub sequential_transition_leader: i32,
    pub sequential_transition_support: usize,
    pub selected_digit_candidate: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RoundDecisionStatus {
    pub pattern_status: String,     // "LOW_OBSERVATION_COUNT", "LONG_STREAK_OBSERVED", "ALTERNATING_SEQUENCE_OBSERVED", "REPEATED_PATTERN_OBSERVED", "DISTRIBUTION_SHIFT", "UNSTABLE_MODEL", "NO_VALIDATED_PREDICTIVE_SIGNAL", "EXPERIMENTAL_SIGNAL", "VALIDATED_SIGNAL"
    pub pattern_flags: Vec<String>,
    pub position_status: String,    // "PAPER_POSITION_AVAILABLE", "OBSERVE_ONLY", "INSUFFICIENT_EVIDENCE", "DATA_STALE", "LIVE_FEED_UNAVAILABLE"
    pub colour_allocation_inr: f64, // 20.0
    pub digit_allocation_inr: f64,  // 10.0
    pub total_allocation_inr: f64,  // 30.0
    pub starting_bankroll_inr: f64, // 300.0
    pub skip_recommended: bool,
    pub decision_note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SelfImprovementReport {
    pub total_snapshots_evaluated: usize,
    pub colour_hit_rate: f64,
    pub digit_top1_rate: f64,
    pub digit_top3_rate: f64,
    pub both_correct_count: usize,
    pub partially_correct_count: usize,
    pub both_incorrect_count: usize,
    pub streak_feature_helpful: bool,
    pub transition_model_vs_baseline_bss: f64,
    pub recent_degradation_detected: bool,
    pub recommended_regularization_alpha: f64,
    pub calibration_note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SequentialPatternSummary {
    pub last_20_digits: Vec<i32>,
    pub last_50_digits: Vec<i32>,
    pub last_100_digits: Vec<i32>,
    pub top_repeated_transitions: Vec<DigitTransitionHighlight>,
    pub consecutive_digit_repeats: usize,
    pub expected_digit_repeats: f64,
    pub digit_acf_lags: Vec<f64>,
    pub ljung_box_q: f64,
    pub ljung_box_p: f64,
    pub change_point_z: f64,
    pub change_point_p: f64,
    pub change_point_detected: bool,
    pub statistical_verdict: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResearchReasoning8Q {
    pub why_colour_selected: String,
    pub why_digit_selected: String,
    pub influencing_observations: String,
    pub sequential_evidence: String,
    pub model_used: String,
    pub theoretical_baseline: String,
    pub uncertainty_assessment: String,
    pub out_of_sample_skill_summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WindowColourAnalysis {
    pub window_name: String,
    pub sample_size: usize,
    pub red_count: usize,
    pub green_count: usize,
    pub red_pct: f64,
    pub green_pct: f64,
    pub current_streak_color: String,
    pub current_streak_len: usize,
    pub longest_red_streak: usize,
    pub longest_green_streak: usize,
    pub rr_transitions: usize,
    pub rg_transitions: usize,
    pub gr_transitions: usize,
    pub gg_transitions: usize,
    pub conditional_next_red_prob: f64,
    pub conditional_next_green_prob: f64,
    pub ci_lower_red: f64,
    pub ci_upper_red: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AdaptiveModelFamilyResult {
    pub family_code: String, // "A".."H"
    pub model_id: String,
    pub model_name: String,
    pub description: String,
    pub prob_red: f64,
    pub prob_green: f64,
    pub leading_pick: String,
    pub oos_evaluated: usize,
    pub oos_hits: usize,
    pub oos_accuracy: f64,
    pub oos_brier: f64,
    pub oos_log_loss: f64,
    pub brier_skill_score: f64,
    pub dm_p_value: f64,
    pub is_selected: bool,
    pub validation_status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AdaptiveColourResearchSummary {
    pub selected_family_code: String,
    pub selected_model_id: String,
    pub selected_model_name: String,
    pub selected_prob_red: f64,
    pub selected_prob_green: f64,
    pub signal_tier: String, // "VALIDATED_EDGE", "LEADING_CANDIDATE_UNVALIDATED", "NEAR_EQUILIBRIUM", "MODEL_DISAGREEMENT", "INSUFFICIENT_OBSERVATIONS", "NO_SIGNAL"
    pub is_near_equilibrium: bool,
    pub models_picking_red: usize,
    pub models_picking_green: usize,
    pub model_disagreement_ratio: f64,
    pub total_observations: usize,
    pub warmup_rounds: usize,
    pub oos_evaluated_rounds: usize,
    pub evaluation_population_note: String,
    pub window_analyses: Vec<WindowColourAnalysis>,
    pub model_families: Vec<AdaptiveModelFamilyResult>,
    pub why_colour_reasons: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DigitModelComparison {
    pub model_id: String,
    pub model_name: String,
    pub top_digit: i32,
    pub top_digit_prob: f64,
    pub oos_evaluated: usize,
    pub oos_top1_hits: usize,
    pub oos_top1_acc: f64,
    pub oos_top3_acc: f64,
    pub oos_brier: f64,
    pub oos_log_loss: f64,
    pub brier_skill_score: f64,
    pub dm_p_value: f64,
    pub is_selected: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LosingStreakReport {
    pub total_settled_snapshots: usize,
    pub colour_evaluated_count: usize,
    pub digit_evaluated_count: usize,
    pub current_colour_loss_streak: usize,
    pub longest_colour_loss_streak: usize,
    pub current_digit_miss_streak: usize,
    pub longest_digit_miss_streak: usize,
    pub current_combined_miss_streak: usize,
    pub longest_combined_miss_streak: usize,
    pub both_incorrect_count: usize,
    pub both_incorrect_pct: f64,
    pub colour_only_correct_count: usize,
    pub colour_only_correct_pct: f64,
    pub digit_only_correct_count: usize,
    pub digit_only_correct_pct: f64,
    pub both_correct_count: usize,
    pub both_correct_pct: f64,
    pub loss_period_rolling_acc: f64,
    pub pre_streak_acc: f64,
    pub post_streak_acc: f64,
    pub loss_period_brier: f64,
    pub loss_period_log_loss: f64,
    pub loss_period_calibration_error: f64,
    pub degradation_warning: Option<String>,
    pub failure_diagnosis_notes: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaperSimSession {
    pub id: String,
    pub status: String, // "ACTIVE", "PAUSED", "TARGET_REACHED", "INSUFFICIENT_BANKROLL", "COMPLETED"
    pub starting_bankroll: f64,
    pub target_bankroll: f64,
    pub current_bankroll: f64,
    pub reserved_bankroll: f64,
    pub available_bankroll: f64,
    pub colour_stake: f64,
    pub digit_stake: f64,
    pub payout_config_version: String,
    pub payout_basis: String,
    pub created_at: i64,
    pub updated_at: i64,
    pub completed_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaperSimPosition {
    pub id: i64,
    pub session_id: String,
    pub snapshot_id: String,
    pub target_round_id: String,
    pub prediction_ts: i64,
    pub predicted_color: String,
    pub predicted_color_prob: f64,
    pub predicted_digit: i32,
    pub predicted_digit_prob: f64,
    pub prob_red: f64,
    pub prob_green: f64,
    pub digit_probs_json: String,
    pub conditional_probs_json: String,
    pub model_version: String,
    pub data_snapshot_version: String,
    pub payout_config_version: String,
    pub payout_basis: String,
    pub colour_stake: f64,
    pub digit_stake: f64,
    pub status: String, // "PENDING", "SETTLED"
    pub actual_digit: Option<i32>,
    pub actual_color: Option<String>,
    pub colour_outcome: String, // "PENDING", "WON", "LOST"
    pub digit_outcome: String,  // "PENDING", "WON", "LOST"
    pub colour_gross_return: f64,
    pub digit_gross_return: f64,
    pub net_pnl: f64,
    pub bankroll_before: f64,
    pub bankroll_after: f64,
    pub created_at: i64,
    pub settled_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaperSimStats {
    pub total_settled: usize,
    pub pending_count: usize,
    pub colour_wins: usize,
    pub colour_losses: usize,
    pub digit_hits: usize,
    pub digit_misses: usize,
    pub combined_pnl: f64,
    pub cumulative_pnl: f64,
    pub total_staked: f64,
    pub total_gross_return: f64,
    pub max_drawdown: f64,
    pub current_loss_streak: usize,
    pub longest_loss_streak: usize,
    pub progress_pct: f64,
    pub drawdown_warning: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaperSimDashboard {
    pub session: PaperSimSession,
    pub stats: PaperSimStats,
    pub positions: Vec<PaperSimPosition>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaperSimControlRequest {
    pub action: String, // "PAUSE", "RESUME", "COMPLETE", "NEW_SESSION"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PreviousPredictionDiff {
    pub previous_round_id: String,
    pub previous_predicted_color: String,
    pub previous_predicted_prob: f64,
    pub previous_predicted_digit: Option<i32>,
    #[serde(default)]
    pub previous_red_prob: f64,
    #[serde(default)]
    pub previous_green_prob: f64,
    pub actual_digit: i32,
    pub actual_color: String,
    pub previous_outcome: String,
    pub current_target_round_id: String,
    pub current_predicted_color: String,
    pub current_predicted_prob: f64,
    pub current_predicted_digit: i32,
    #[serde(default)]
    pub current_red_prob: f64,
    #[serde(default)]
    pub current_green_prob: f64,
    pub probability_delta: f64,
    #[serde(default)]
    pub red_prob_delta: f64,
    #[serde(default)]
    pub green_prob_delta: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NextColourForecast {
    pub target_round_id: String,
    pub forecast_ts: i64,
    pub active_phase: String, // "BETTING_OPEN", "BETTING_LOCKED", "RESOLVED"
    pub seconds_remaining: Option<i32>,
    pub digit_probabilities: Vec<DigitProb>, // Digits 0..=9, sum strictly = 1.0
    pub color_indicators: Vec<ColorIndicatorProb>, // RED (50% base), GREEN (50% base), VIOLET (20% base)
    pub total_indicator_probability_sum: f64, // ~1.20 under baseline (120%)
    pub indicator_sum_explanation: String,
    pub leading_estimate: String, // "RED", "GREEN", or "EQUILIBRIUM"
    pub leading_estimate_prob: f64,
    pub leading_margin_over_baseline: f64,
    pub leading_digit: i32,
    pub leading_digit_prob: f64,
    pub leading_digit_conditional_prob: f64,
    pub second_best_digit: i32,
    pub third_best_digit: i32,
    pub compatible_digits: Vec<CompatibleDigitCandidate>,
    pub all_digits_detailed: Vec<CompatibleDigitCandidate>,
    pub colour_performance: IndependentColourMetrics,
    pub digit_performance: IndependentDigitMetrics,
    pub sequential_patterns: Option<SequentialPatternSummary>,
    pub reasoning_8q: Option<ResearchReasoning8Q>,
    pub streak_intelligence: Option<StreakIntelligence>,
    pub pattern_intelligence: Option<AlternatingPatternIntelligence>,
    pub digit_leaders: Option<DigitRoleLeaders>,
    pub round_decision: Option<RoundDecisionStatus>,
    pub self_improvement: Option<SelfImprovementReport>,
    pub previous_prediction_diff: Option<PreviousPredictionDiff>,
    pub adaptive_research: Option<AdaptiveColourResearchSummary>,
    pub selected_digit_model_name: String,
    pub digit_model_comparison: Vec<DigitModelComparison>,
    pub losing_streak_report: Option<LosingStreakReport>,
    #[serde(default)]
    pub sustained_performance: Option<SustainedPerformanceMonitor>,
    #[serde(default)]
    pub hypothesis_tests: Vec<GameHypothesisTest>,
    #[serde(default)]
    pub game_mechanics: Option<GameMechanicsIntelligence>,
    #[serde(default)]
    pub digit_relationships: Option<DigitRelationshipIntelligence>,
    pub last_processed_round_id: String,
    pub verified_observation_count: usize,
    pub max_observed_round_id: String,
    pub data_snapshot_version: String,
    pub state_sequence_number: i64,
    pub research_intelligence_state: String, // "VALIDATED_EXPERIMENTAL_MODEL", "RESEARCH_IN_PROGRESS", "NO_VALIDATED_PREDICTIVE_SIGNAL"
    pub status_badge_color: String, // "GREEN", "YELLOW", "GREY"
    pub status_explanation: String,
    pub models_comparison: Vec<ModelForecastComparison>,
    pub recent_paper_scores: Vec<PaperPredictionScore>,
    pub cumulative_brier_score: f64,
    pub baseline_brier_score: f64,
    pub brier_skill_score: f64,
    pub cumulative_log_loss: f64,
    pub sample_size_evaluated: usize,
    pub immutable_snapshot_token: String,
    pub baseline_retained: bool,
    pub cognitive_bias: Option<CognitiveBiasReport>,
    pub evidence_explanation: Option<EvidenceExplanation>,
    pub selected_model_name: String,
    pub confidence_label: String,
    pub data_source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CognitiveBiasReport {
    pub gambler_fallacy_detected: bool,
    pub gambler_fallacy_details: String,
    pub hot_hand_detected: bool,
    pub hot_hand_details: String,
    pub recency_bias_score: f64,
    pub recency_bias_details: String,
    pub clustering_illusion_warning: Option<String>,
    pub overall_bias_risk: String, // "LOW", "ELEVATED", "HIGH"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EvidenceExplanation {
    pub why_red: String,
    pub why_green: String,
    pub why_equilibrium: String,
    pub why_estimate_changed: String,
    pub why_degraded: String,
    pub why_waiting: String,
    pub missing_evidence: Vec<String>,
    pub selected_model_rationale: String,
    pub mathematical_baseline_retained: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ObservationStatus {
    pub connection_state: String, // "CONNECTED", "DISCONNECTED", "OBSERVATION_UNAVAILABLE"
    pub target_url: String,
    pub game_id: String,
    pub game_name: String,
    pub provider: String,
    pub auth_boundary_note: String,
    pub last_observation_ts: i64,
    pub total_rounds_ingested: usize,
    pub last_round_id: Option<String>,
    pub last_digit: Option<i32>,
    pub last_color_display: Option<String>,
    pub pipeline_health: String,
    pub active_source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ObserveRoundRequest {
    pub round_id: String,
    pub digit: i32,
    pub source_id: Option<String>,
    pub evidence_ref: Option<String>,
    pub server_seed_hash: Option<String>,
    pub server_seed: Option<String>,
    pub client_seed: Option<String>,
}

// ==========================================
// 7. ADVANCED OPTIMIZATION & WALK-FORWARD VALIDATION
// ==========================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConfusionMatrix {
    pub tp: usize,
    pub fp: usize,
    pub tn: usize,
    pub fn_count: usize,
    pub precision: f64,
    pub recall: f64,
    pub f1_score: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WalkForwardFold {
    pub fold_index: usize,
    pub test_start_idx: usize,
    pub test_end_idx: usize,
    pub round_count: usize,
    pub accuracy: f64,
    pub brier_score: f64,
    pub log_loss: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelAuditResult {
    pub model_id: String,
    pub model_name: String,
    pub description: String,
    pub status: String, // "INSUFFICIENT_DATA", "RESEARCH_IN_PROGRESS", "EXPERIMENTALLY_PROMISING", "VALIDATED_OUT_OF_SAMPLE", "DEGRADED"
    pub status_badge_color: String, // "GREEN", "YELLOW", "GREY", "RED", "BLUE"
    pub sample_size: usize,
    pub test_sample_size: usize,
    pub accuracy_red_green: f64,
    pub ci_accuracy_red_green: (f64, f64),
    pub baseline_accuracy_rg: f64, // 0.50
    pub accuracy_violet: f64,
    pub accuracy_violet_balanced: f64,
    pub baseline_accuracy_violet: f64, // 0.80 trivial negative baseline
    pub accuracy_exact_digit: f64,
    pub top2_accuracy_digit: f64,
    pub baseline_accuracy_digit: f64, // 0.10
    pub oos_brier_score: f64,
    pub baseline_brier_score: f64,
    pub brier_skill_score: f64,
    pub oos_log_loss: f64,
    pub baseline_log_loss: f64,
    pub confusion_matrix_rg: ConfusionMatrix,
    pub confusion_matrix_violet: ConfusionMatrix,
    pub walk_forward_folds: Vec<WalkForwardFold>,
    pub stability_metric: f64, // standard deviation across folds
    pub meets_80pct_target_rg: bool,
    pub meets_80pct_target_digit: bool,
    pub meets_80pct_target_violet: bool,
    pub statistical_significance_p: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AccuracyTargetFeasibilityReport {
    pub research_target_pct: f64, // 80.0%
    pub total_evaluated_rounds: usize,
    pub walk_forward_rounds: usize,
    // Task A: Exact Digit
    pub digit_achieved_accuracy: f64,
    pub digit_ci: (f64, f64),
    pub digit_baseline: f64, // 10.0%
    pub digit_gap_to_target: f64, // 80.0% - 10.1% = 69.9%
    pub digit_feasibility_verdict: String,
    pub digit_mathematical_reason: String,
    // Task B: Red/Green
    pub rg_achieved_accuracy: f64,
    pub rg_ci: (f64, f64),
    pub rg_baseline: f64, // 50.0%
    pub rg_gap_to_target: f64, // 80.0% - 51.6% = 28.4%
    pub rg_feasibility_verdict: String,
    pub rg_mathematical_reason: String,
    // Task C: Violet Indicator
    pub violet_achieved_accuracy_trivial: f64, // ~80%
    pub violet_achieved_accuracy_balanced: f64, // ~50%
    pub violet_recall_positive: f64, // 0.0% if trivial
    pub violet_class_imbalance_note: String,
    pub entropy_bit_rate: f64,
    pub mutual_information_bits: f64,
    pub data_leakage_audit_passed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NextRoundExplanation {
    pub target_round_id: String,
    pub leading_color: String,
    pub estimated_probability: f64,
    pub prior_weight_pct: f64,
    pub empirical_weight_pct: f64,
    pub markov_conditional_factor: f64,
    pub streak_context: String,
    pub primary_evidence_bullets: Vec<String>,
    pub statistical_warning: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AdvancedOptimizationPayload {
    pub generated_at: i64,
    pub total_rounds: usize,
    pub models_ranked: Vec<ModelAuditResult>,
    pub feasibility_report: AccuracyTargetFeasibilityReport,
    pub explanation: NextRoundExplanation,
}

// ==========================================
// 8. CHROMA 2.0 PREDICTION LIFECYCLE & MEMORY
// ==========================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PredictionSnapshot {
    pub id: String,
    pub target_round_id: String,
    pub creation_ts: i64,
    pub data_snapshot_id: String,
    pub max_observed_round_id: String,
    pub model_version: String,
    pub digit_probabilities_json: String,
    pub color_indicators_json: String,
    pub baseline_probabilities_json: String,
    pub leading_color: String,
    pub leading_prob: f64,
    pub status: String, // "PENDING", "SETTLED", "INVALIDATED"
    pub actual_digit: Option<i32>,
    pub actual_color: Option<String>,
    pub evaluated_outcome: Option<String>, // "CORRECT", "INCORRECT"
    pub brier_loss: Option<f64>,
    pub log_loss: Option<f64>,
    pub error_diagnosis: Option<String>,
    pub evaluation_ts: Option<i64>,
    pub created_at: i64,
    pub predicted_digit: Option<i32>,
    pub predicted_digit_prob: Option<f64>,
    pub predicted_top3_digits_json: Option<String>,
    pub digit_outcome: Option<String>,
    pub digit_brier_loss: Option<f64>,
    pub digit_log_loss: Option<f64>,
    pub evidence_window: Option<usize>,
    pub streak_context: Option<String>,
    pub detected_pattern: Option<String>,
    pub research_status: Option<String>,
    pub combined_outcome: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaperPositionSplit {
    pub id: i64,
    pub round_id: String,
    pub selected_colour: String,
    pub colour_stake: f64,
    pub colour_odds: f64,
    pub selected_digit: i32,
    pub digit_stake: f64,
    pub digit_odds: f64,
    pub colour_prob_entry: f64,
    pub digit_prob_entry: f64,
    pub model_version: String,
    pub status: String,         // "PENDING", "SETTLED"
    pub actual_digit: Option<i32>,
    pub actual_color: Option<String>,
    pub colour_outcome: String, // "PENDING", "WON", "LOST"
    pub digit_outcome: String,  // "PENDING", "WON", "LOST"
    pub colour_pnl: f64,
    pub digit_pnl: f64,
    pub combined_pnl: f64,
    pub bankroll_after: f64,
    pub created_at: i64,
    pub settled_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreatePositionSplitRequest {
    pub round_id: String,
    pub selected_colour: String,
    pub selected_digit: i32,
    pub colour_stake: Option<f64>,
    pub digit_stake: Option<f64>,
    pub starting_bankroll: Option<f64>,
    pub colour_prob_entry: Option<f64>,
    pub digit_prob_entry: Option<f64>,
    pub model_version: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResearchMemoryEntry {
    pub id: String,
    pub round_id: String,
    pub memory_type: String, // "FAILURE_DIAGNOSIS", "SUCCESS_ANALYSIS", "REGIME_SHIFT", "CALIBRATION_UPDATE", "DATA_QUALITY_INCIDENT"
    pub headline: String,
    pub detail_json: String,
    pub brier_impact: Option<f64>,
    pub timestamp: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ObservationSyncEvent {
    pub id: Option<i64>,
    pub source_type: String, // "BROWSER_BRIDGE", "CDP_LOOPBACK", "HISTORICAL_IMPORT", "SYNTHETIC_TEST"
    pub event_name: String, // "ROUND_ANNOUNCED", "COUNTDOWN_TICK", "BETTING_LOCKED", "RESULT_REVEALED", "ROUND_SETTLED"
    pub round_id: String,
    pub observed_countdown: Option<i32>,
    pub observed_digit: Option<i32>,
    pub observed_color: Option<String>,
    pub raw_payload_json: Option<String>,
    pub latency_ms: Option<i64>,
    pub received_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConnectionTelemetry {
    pub connection_state: String, // "CONNECTED", "SYNCING", "STALE_DATA", "DISCONNECTED", "AUTHENTICATION_REQUIRED", "OBSERVATION_BLOCKED", "UNKNOWN_SOURCE_STATE"
    pub target_url: String,
    pub active_source: String,
    pub last_event_ts: i64,
    pub measured_round_duration_secs: Option<f64>,
    pub status_notes: String,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BrowserSyncRequest {
    pub event_name: String,
    pub round_id: String,
    pub countdown: Option<i32>,
    pub digit: Option<i32>,
    pub color: Option<String>,
    pub raw_data: Option<serde_json::Value>,
    pub client_ts: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SystemDiagnosticsPayload {
    pub connection_state: String,
    pub source_active: String,
    pub source_type: String, // "LIVE", "MANUAL", "SIMULATOR"
    pub game_instance_id: String, // "101345"
    pub current_round_id: String,
    pub next_target_round_id: String,
    pub snapshot_target_round_id: Option<String>,
    pub last_sync_time: i64,
    pub observation_age_secs: f64,
    pub is_feed_stale: bool,
    pub actual_countdown_secs: Option<i32>,
    pub live_monitor_countdown_secs: Option<i32>,
    pub next_colour_countdown_secs: Option<i32>,
    pub forecast_target_round_id: String,
    pub round_consistency: String, // "PASS" or "FAIL"
    pub source_freshness: String,   // "FRESH", "STALE", "SIMULATED", "NO_LIVE_DATA", "UNVERIFIED_SOURCE"
    pub measured_round_duration_secs: Option<f64>,
    pub total_rounds_in_db: usize,
    pub total_prediction_snapshots: usize,
    pub pending_predictions_count: usize,
    pub settled_predictions_count: usize,
    pub total_memories_stored: usize,
    pub recent_sync_events: Vec<ObservationSyncEvent>,
    pub recent_memories: Vec<ResearchMemoryEntry>,
    pub data_integrity_alerts: Vec<String>,
    pub observer_comparison: Option<MultiObserverComparison>,
    pub round_state: GameRoundState,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RoundResultSummary {
    pub round_id: String,
    pub digit: i32,
    pub primary_color: String,
    pub secondary_color: Option<String>,
    pub color_display: String,
    pub result_ts: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GameRoundState {
    pub source_id: String,
    pub game_instance_id: String, // e.g. "101345"
    pub provider: String,         // e.g. "1xBet / In-House"
    pub current_round_id: String,
    pub next_target_round_id: String,
    pub game_phase: String, // "BETTING_OPEN", "BETTING_LOCKED", "RESULT_REVEALING", "ROUND_SETTLED"
    pub visible_countdown_seconds: Option<i32>,
    pub countdown_total_secs: Option<i32>,
    pub countdown_semantics: String, // "BETTING_CLOSING_SECS", "RESULT_REVEAL_SECS", "UNKNOWN_COUNTDOWN"
    pub forecast_decision_window_secs: Option<i32>,
    pub observation_timestamp: i64,
    pub server_ts: i64,
    pub deadline_monotonic_ms: Option<i64>,
    pub last_verified_result: Option<RoundResultSummary>,
    pub latest_settled_round_id: Option<String>,
    pub latest_settled_digit: Option<i32>,
    pub latest_settled_color: Option<String>,
    pub verified_observation_count: usize,
    pub data_snapshot_version: String,
    pub last_processed_event_id: Option<String>,
    pub live_feed_status: String, // "CONNECTED_FRESH", "CONNECTED_IDLE", "STALE", "DISCONNECTED", "HISTORICAL_ONLY", "SOURCE_NOT_VERIFIED", "NO_LIVE_DATA"
    pub source_connection_status: String, // "OBSERVED_LIVE", "MANUAL_VERIFIED", "SIMULATED", "DISCONNECTED", "STALE_DATA"
    pub source_provenance: String,        // "LIVE_OBSERVED", "MANUAL_VERIFIED", "SIMULATED_TEST"
    pub data_freshness: String,           // "FRESH", "STALE", "SIMULATED"
    pub sequence_number: i64,
    pub synchronization_health: String,   // "SYNCHRONIZED", "TARGET_MISMATCH", "COUNTDOWN_DESYNC", "WAITING_FOR_SOURCE"
    pub sync_error_details: Option<String>,
    #[serde(default)]
    pub tab_visibility: String, // "visible" | "hidden" | "unknown"
    #[serde(default)]
    pub tab_has_focus: bool,
    #[serde(default)]
    pub bridge_activity_state: String, // "ACTIVE" | "BACKGROUND" | "PAUSED" | "STALE" | "DISCONNECTED"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MultiObserverComparison {
    pub mobile_observed_round_id: Option<String>,
    pub desktop_observed_round_id: Option<String>,
    pub dashboard_round_id: String,
    pub mobile_countdown: Option<i32>,
    pub desktop_countdown: Option<i32>,
    pub dashboard_countdown: Option<i32>,
    pub observed_result: Option<String>,
    pub is_synchronized: bool,
    pub mismatch_diagnostics: Option<String>,
    pub checked_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompareObserverRequest {
    pub mobile_round_id: Option<String>,
    pub desktop_round_id: Option<String>,
    pub mobile_countdown: Option<i32>,
    pub desktop_countdown: Option<i32>,
    pub observed_result: Option<String>,
}

// ==========================================
// OpenRouter Multi-Agent Intelligence & 20-Min Learning Layer
// ==========================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiModelRegistryRow {
    pub id: String,
    pub provider: String,
    pub model_id: String,
    pub display_name: String,
    pub agent_assignment: Vec<String>,
    pub enabled: bool,
    pub last_successful_request: Option<i64>,
    pub latency_ms: Option<i64>,
    pub prompt_tokens: i64,
    pub completion_tokens: i64,
    pub reasoning_tokens: i64,
    pub total_tokens: i64,
    pub error_count: i64,
    pub rate_limit_status: String,
    pub config_version: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LearningSessionRecord {
    pub id: String,
    pub operating_mode: String, // "AWAITING_PREREQUISITES" | "OPENROUTER_LEARNING_PHASE" | "OPENROUTER_CONTINUOUS_PREDICTION_MODE"
    pub status: String,         // "ACTIVE" | "COMPLETED" | "PAUSED"
    pub started_at: i64,
    pub target_duration_secs: i64,
    pub elapsed_secs: i64,
    pub remaining_secs: i64,
    pub completed_at: Option<i64>,
    pub starting_obs_count: usize,
    pub new_obs_count: usize,
    pub new_obs_ids: Vec<String>,
    pub data_interruptions: i64,
    pub agents_completed: Vec<String>,
    pub unresolved_hypotheses: Vec<String>,
    pub learning_report_summary: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OpenRouterResearchMemoryRow {
    pub id: i64,
    pub session_id: String,
    pub target_round_id: String,
    pub snapshot_version: String,
    pub agent_role: String,
    pub findings: Vec<String>,
    pub hypotheses: Vec<String>,
    pub rejected_hypotheses: Vec<String>,
    pub evidence_refs: Vec<String>,
    pub alternative_explanations: Vec<String>,
    pub recommended_tests: Vec<String>,
    pub validation_verdict: String,
    pub limitations: Vec<String>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiValidationRecord {
    pub id: i64,
    pub snapshot_id: String,
    pub target_round_id: String,
    pub input_snapshot_version: String,
    pub model_id: String,
    pub primary_verdict: String,
    pub primary_findings: Vec<String>,
    pub challenger_verdict: Option<String>,
    pub challenger_findings: Vec<String>,
    pub final_verdict: String,
    pub disagreement_with_rust: bool,
    pub role_separated_notice: String,
    pub latency_ms: i64,
    pub prompt_tokens: i64,
    pub completion_tokens: i64,
    pub reasoning_tokens: i64,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SelfHealingIssueRecord {
    pub id: i64,
    pub issue_type: String,
    pub severity: String,
    pub details: String,
    pub investigation_summary: Option<String>,
    pub candidate_fix: Option<String>,
    pub verification_status: String,
    pub resolved: bool,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentStatusSummary {
    pub role: String,
    pub label: String,
    pub active: bool,
    pub last_completed_at: Option<i64>,
    pub last_verdict: Option<String>,
    pub total_runs: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OpenRouterUsageMetrics {
    pub provider_status: String, // "CONNECTED" | "DISCONNECTED" | "RATE_LIMITED" | "AUTH_ERROR" | "GATEWAY_UNAVAILABLE"
    pub gateway_reachable: bool,
    pub api_key_configured: bool,
    pub model_id: String,
    pub circuit_state: String,
    pub requests_last_hour: i64,
    pub max_requests_per_hour: i64,
    pub total_requests: i64,
    pub successful_requests: i64,
    pub failed_requests: i64,
    pub rate_limit_responses: i64,
    pub average_latency_ms: i64,
    pub last_successful_call: Option<i64>,
    pub prompt_tokens: i64,
    pub completion_tokens: i64,
    pub reasoning_tokens: i64,
    pub total_tokens: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OpenRouterDashboard {
    pub operating_mode: String,
    pub prerequisites_met: bool,
    pub prerequisite_notes: Vec<String>,
    pub usage: OpenRouterUsageMetrics,
    pub registry: Vec<AiModelRegistryRow>,
    pub learning_session: Option<LearningSessionRecord>,
    pub agent_statuses: Vec<AgentStatusSummary>,
    pub recent_validations: Vec<AiValidationRecord>,
    pub research_memory: Vec<OpenRouterResearchMemoryRow>,
    pub self_healing_issues: Vec<SelfHealingIssueRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OpenRouterControlRequest {
    pub action: String, // "START_LEARNING" | "COMPLETE_LEARNING" | "RESET_LEARNING" | "TRIGGER_RESEARCH" | "CHECK_HEALTH"
    pub target_duration_secs: Option<i64>,
}

// ==========================================
// Native Gemini Subagent Live Monitor & Sustained Performance Benchmarks
// ==========================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BenchmarkTargetStats {
    pub target_pct: f64,
    pub latest_10_acc: f64,
    pub latest_20_acc: f64,
    pub latest_50_acc: f64,
    pub latest_100_acc: f64,
    pub overall_acc: f64,
    pub ci_95_lower: f64,
    pub ci_95_upper: f64,
    pub evaluated_count: usize,
    pub correct_count: usize,
    pub incorrect_count: usize,
    pub current_win_streak: usize,
    pub current_loss_streak: usize,
    pub longest_win_streak: usize,
    pub longest_loss_streak: usize,
    pub top2_acc: f64,
    pub top3_acc: f64,
    pub top5_acc: f64,
    pub status: String, // "TARGET_MET" | "TARGET_NOT_MET" | "PERFORMANCE_UNSTABLE" | "INSUFFICIENT_SAMPLE" | "VALIDATION_INCONCLUSIVE"
    pub status_reason: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SustainedPerformanceMonitor {
    pub colour_benchmark: BenchmarkTargetStats,
    pub digit_benchmark: BenchmarkTargetStats,
    pub prospective_dataset_count: usize,
    pub prospective_min_target: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GameMechanicsIntelligence {
    pub theoretical_house_edge_pct: f64,
    pub ev_red_gross: f64,
    pub ev_green_gross: f64,
    pub ev_leading_digit_gross: f64,
    pub violet_zero_prob: f64,
    pub violet_five_prob: f64,
    pub ev_favoured_colour: String,
    pub rng_independence_verdict: String,
    pub behavioural_guardrails: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BmaModelWeight {
    pub model_id: String,
    pub model_name: String,
    pub weight: f64,
    pub oos_brier: f64,
    pub oos_log_loss: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DigitTransitionRow {
    pub prev_digit: i32,
    pub probs: Vec<f64>,
    pub counts: Vec<usize>,
    pub total_from_prev: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SequencePatternItem {
    pub sequence: String,
    pub count: usize,
    pub expected: f64,
    pub ratio: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DigitRelationshipIntelligence {
    pub digit_entropy_bits: f64,
    pub max_entropy_bits: f64,
    pub mutual_information_lag1_bits: f64,
    pub digit_autocorrelation_lag1: f64,
    pub parity_autocorrelation_lag1: f64,
    pub change_point_z: f64,
    pub regime_shift_detected: bool,
    pub bma_weights: Vec<BmaModelWeight>,
    pub transition_matrix: Vec<DigitTransitionRow>,
    pub top_pairs: Vec<SequencePatternItem>,
    pub top_triplets: Vec<SequencePatternItem>,
    pub red_conditional_digits: Vec<CompatibleDigitCandidate>,
    pub green_conditional_digits: Vec<CompatibleDigitCandidate>,
    pub top5_digits: Vec<DigitProb>,
    pub signal_confidence_label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GameHypothesisTest {
    pub code: String,
    pub name: String,
    pub hypothesis_def: String,
    pub statistic_name: String,
    pub statistic_value: f64,
    pub p_value: f64,
    pub sample_size: usize,
    pub status: String, // "NOT_REJECTED" | "REJECTED" | "INSUFFICIENT_EVIDENCE"
    pub conclusion: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentMonitorReport {
    pub id: i64,
    pub monitor_id: String,
    pub agent_status: String, // "INITIALIZING" | "CONNECTED" | "OBSERVING" | "ANALYSING" | "REPORTING" | "IDLE" | "DISCONNECTED" | "STOPPED"
    pub current_task: String,
    pub target_round_id: String,
    pub latest_settled_round_id: String,
    pub state_sequence_number: i64,
    pub data_snapshot_version: String,
    pub analysis_timestamp: i64,
    pub leading_colour: String,
    pub colour_probability_source: String,
    pub leading_digit: i32,
    pub digit_probability_source: String,
    pub research_verdict: String, // "SUPPORTS_ESTIMATE" | "PARTIALLY_SUPPORTS_ESTIMATE" | "CHALLENGES_ESTIMATE" | "INSUFFICIENT_EVIDENCE" | "DATA_STALE" | "OBSERVATION_UNAVAILABLE"
    pub streak_analysis: serde_json::Value,
    pub sequence_analysis: serde_json::Value,
    pub model_disagreement: Vec<String>,
    pub findings: Vec<String>,
    pub warnings: Vec<String>,
    pub evidence_references: Vec<String>,
    pub data_quality: String,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SubmitAgentMonitorReportRequest {
    pub monitor_id: String,
    #[serde(default)]
    pub agent_status: Option<String>,
    #[serde(default)]
    pub current_task: Option<String>,
    pub target_round_id: String,
    pub latest_settled_round_id: String,
    pub state_sequence_number: i64,
    pub data_snapshot_version: String,
    pub analysis_timestamp: i64,
    pub leading_colour: String,
    pub colour_probability_source: String,
    pub leading_digit: i32,
    pub digit_probability_source: String,
    pub research_verdict: String,
    #[serde(default)]
    pub streak_analysis: serde_json::Value,
    #[serde(default)]
    pub sequence_analysis: serde_json::Value,
    #[serde(default)]
    pub model_disagreement: Vec<String>,
    #[serde(default)]
    pub findings: Vec<String>,
    #[serde(default)]
    pub warnings: Vec<String>,
    #[serde(default)]
    pub evidence_references: Vec<String>,
    #[serde(default)]
    pub data_quality: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentMonitorDashboard {
    pub effective_status: String, // Reflects live heartbeat/report freshness ("OBSERVING" | "REPORTING" | "MONITOR_OFFLINE")
    pub is_live_online: bool,
    pub last_updated_age_secs: Option<i64>,
    pub total_reports: usize,
    pub latest_report: Option<AgentMonitorReport>,
    pub recent_reports: Vec<AgentMonitorReport>,
}

// ==========================================
// 1-2 Hour Dry-Run Research & Pipeline Validation Session
// ==========================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DryRunSessionReport {
    pub id: String,
    pub status: String, // "ACTIVE" | "COMPLETED" | "STOPPED"
    pub started_at: i64,
    pub target_duration_secs: i64,
    pub elapsed_secs: i64,
    pub remaining_secs: i64,
    pub completed_at: Option<i64>,
    pub verified_obs_collected: usize,
    pub predictions_generated: usize,
    pub predictions_settled: usize,
    pub data_completeness_pct: f64,
    pub duplicate_events_count: i64,
    pub missing_rounds_estimated: usize,
    pub avg_ingestion_latency_ms: f64,
    pub max_ingestion_latency_ms: i64,
    pub background_tab_events: i64,
    pub feed_uptime_pct: f64,
    pub colour_accuracy: f64,
    pub colour_ci_lower: f64,
    pub colour_ci_upper: f64,
    pub digit_top1_accuracy: f64,
    pub digit_top3_accuracy: f64,
    pub digit_ci_lower: f64,
    pub digit_ci_upper: f64,
    pub baseline_colour_acc: f64,
    pub baseline_digit_acc: f64,
    pub disclaimer: String,
    pub identified_notes: Vec<String>,
    pub recommended_improvements: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DryRunControlRequest {
    pub action: String, // "START" | "STOP" | "COMPLETE"
    pub duration_minutes: Option<i64>,
}
