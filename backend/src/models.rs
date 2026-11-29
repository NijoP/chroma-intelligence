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
