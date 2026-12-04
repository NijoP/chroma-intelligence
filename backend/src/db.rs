use rusqlite::{params, Connection, Result};
use std::sync::{Arc, Mutex};
use sha2::{Digest, Sha256};
use crate::models::{
    AuditEntry, ConnectionTelemetry, EvidenceCapture, ObservationSyncEvent, PaperBet,
    PaperPositionSplit, PredictionSnapshot, ResearchMemoryEntry, Round,
};

const PREDICTION_SNAPSHOT_COLS: &str = "id, target_round_id, creation_ts, data_snapshot_id, max_observed_round_id,
    model_version, digit_probabilities_json, color_indicators_json,
    baseline_probabilities_json, leading_color, leading_prob, status,
    actual_digit, actual_color, evaluated_outcome, brier_loss, log_loss,
    error_diagnosis, evaluation_ts, created_at,
    predicted_digit, predicted_digit_prob, predicted_top3_digits_json,
    digit_outcome, digit_brier_loss, digit_log_loss, evidence_window,
    streak_context, detected_pattern, research_status, combined_outcome";

fn map_prediction_snapshot(row: &rusqlite::Row) -> Result<PredictionSnapshot> {
    Ok(PredictionSnapshot {
        id: row.get(0)?,
        target_round_id: row.get(1)?,
        creation_ts: row.get(2)?,
        data_snapshot_id: row.get(3)?,
        max_observed_round_id: row.get(4)?,
        model_version: row.get(5)?,
        digit_probabilities_json: row.get(6)?,
        color_indicators_json: row.get(7)?,
        baseline_probabilities_json: row.get(8)?,
        leading_color: row.get(9)?,
        leading_prob: row.get(10)?,
        status: row.get(11)?,
        actual_digit: row.get(12)?,
        actual_color: row.get(13)?,
        evaluated_outcome: row.get(14)?,
        brier_loss: row.get(15)?,
        log_loss: row.get(16)?,
        error_diagnosis: row.get(17)?,
        evaluation_ts: row.get(18)?,
        created_at: row.get(19)?,
        predicted_digit: row.get(20)?,
        predicted_digit_prob: row.get(21)?,
        predicted_top3_digits_json: row.get(22)?,
        digit_outcome: row.get(23)?,
        digit_brier_loss: row.get(24)?,
        digit_log_loss: row.get(25)?,
        evidence_window: row.get::<_, Option<i64>>(26)?.map(|v| v.max(0) as usize),
        streak_context: row.get(27)?,
        detected_pattern: row.get(28)?,
        research_status: row.get(29)?,
        combined_outcome: row.get(30)?,
    })
}

#[derive(Clone)]
pub struct Database {
    conn: Arc<Mutex<Connection>>,
}

impl Database {
    pub fn new(path: &str) -> Result<Self> {
        let conn = Connection::open(path)?;
        let db = Database {
            conn: Arc::new(Mutex::new(conn)),
        };
        db.run_migrations()?;
        db.seed_initial_evidence_if_empty()?;
        Ok(db)
    }

    /// Run versioned migrations
    pub fn run_migrations(&self) -> Result<()> {
        let conn = self.conn.lock().unwrap();

        // 1. Ensure migrations tracking table exists
        conn.execute(
            "CREATE TABLE IF NOT EXISTS schema_migrations (
                version INTEGER PRIMARY KEY,
                applied_at INTEGER NOT NULL,
                description TEXT NOT NULL
            )",
            [],
        )?;

        // Check which migrations have been applied
        let applied_versions: Vec<i64> = {
            let mut stmt = conn.prepare("SELECT version FROM schema_migrations ORDER BY version ASC")?;
            let rows = stmt.query_map([], |row| row.get(0))?;
            rows.filter_map(|r| r.ok()).collect()
        };

        // Migration 1: Full Schema
        if !applied_versions.contains(&1) {
            let migration_sql = include_str!("../migrations/001_initial_schema.sql");
            conn.execute_batch(migration_sql)?;
            let now = chrono::Utc::now().timestamp_millis();
            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at, description) VALUES (1, ?1, 'Initial Information Architecture')",
                params![now],
            )?;
        }

        // Migration 2: Seed Fixtures
        if !applied_versions.contains(&2) {
            let migration_sql = include_str!("../migrations/002_seed_fixtures.sql");
            conn.execute_batch(migration_sql)?;
            let now = chrono::Utc::now().timestamp_millis();
            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at, description) VALUES (2, ?1, 'Standard Game Profile & Model Registry')",
                params![now],
            )?;
        }

        // Migration 3: Chroma Intelligence 2.0 Autonomous Sync, Prediction Lifecycle & Adaptive Memory
        if !applied_versions.contains(&3) {
            let migration_sql = include_str!("../migrations/003_chroma_v2_intelligence.sql");
            conn.execute_batch(migration_sql)?;
            let now = chrono::Utc::now().timestamp_millis();
            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at, description) VALUES (3, ?1, 'Chroma 2.0 Autonomous Sync, Prediction Lifecycle & Adaptive Memory')",
                params![now],
            )?;
        }

        // Migration 4: Live Web Data Isolation & Strict Provenance Partitions
        if !applied_versions.contains(&4) {
            let _ = conn.execute("ALTER TABLE rounds ADD COLUMN data_partition TEXT NOT NULL DEFAULT 'UNKNOWN_QUARANTINE'", []);
            let _ = conn.execute("ALTER TABLE rounds ADD COLUMN source_url TEXT DEFAULT 'https://indian.1xbet.com/en/slots/game/101345/color-prediction'", []);

            // Quarantine all synthetic simulator records into 'SIMULATED_TEST'
            let _ = conn.execute(
                "UPDATE rounds SET data_partition = 'SIMULATED_TEST', verification_status = 'SIMULATED_TEST'
                 WHERE source_id = 'synthetic-simulator' OR verification_status = 'simulated' OR verification_status = 'SIMULATED'",
                [],
            );

            // Only strictly verified live-bridge records enter LIVE_WEB_OBSERVED
            let _ = conn.execute(
                "UPDATE rounds SET data_partition = 'LIVE_WEB_OBSERVED', verification_status = 'LIVE_WEB_OBSERVED'
                 WHERE verification_status = 'LIVE_WEB_OBSERVED' AND source_id IN ('1xbet-live-bridge', 'verified-live-bridge')",
                [],
            );

            let now = chrono::Utc::now().timestamp_millis();
            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at, description) VALUES (4, ?1, 'Live Web Data Isolation & Strict Provenance Partitions')",
                params![now],
            )?;
        }

        // Migration 5: Quarantine Unclassified/Legacy Synthetic Records & Enforce Live-Only Partition
        if !applied_versions.contains(&5) {
            let _ = conn.execute(
                "UPDATE rounds SET data_partition = 'SIMULATED_TEST', verification_status = 'SIMULATED_TEST'
                 WHERE source_id IN ('synthetic-simulator', 'live-monitor-ticker', 'rea-session-cdp-20261129', 'test-fixture')
                    OR verification_status IN ('simulated', 'SIMULATED', 'SIMULATED_TEST')",
                [],
            );

            let _ = conn.execute(
                "UPDATE rounds SET data_partition = 'MANUALLY_IMPORTED', verification_status = 'MANUALLY_IMPORTED'
                 WHERE source_id IN ('manual-api', 'json-bulk-import', 'csv-import', 'user-manual-entry')
                    OR verification_status IN ('manual', 'MANUALLY_IMPORTED')",
                [],
            );

            let _ = conn.execute(
                "UPDATE rounds SET data_partition = 'UNKNOWN_QUARANTINE', verification_status = 'UNKNOWN_QUARANTINE'
                 WHERE data_partition NOT IN ('SIMULATED_TEST', 'MANUALLY_IMPORTED')
                   AND (source_id NOT IN ('1xbet-live-bridge', 'verified-live-bridge')
                        OR verification_status != 'LIVE_WEB_OBSERVED')",
                [],
            );

            let _ = conn.execute(
                "UPDATE prediction_snapshots
                 SET status = 'INVALIDATED',
                     error_diagnosis = 'Invalidated during strict live-data partition audit'
                 WHERE status = 'PENDING'
                   AND max_observed_round_id NOT IN (SELECT round_id FROM rounds WHERE data_partition = 'LIVE_WEB_OBSERVED')",
                [],
            );

            let now = chrono::Utc::now().timestamp_millis();
            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at, description) VALUES (5, ?1, 'Strict UNKNOWN_QUARANTINE Partition & Legacy Ticker Quarantine')",
                params![now],
            )?;
        }

        // Ensure backward compatibility if rounds table existed before schema 001
        let _ = conn.execute("ALTER TABLE rounds ADD COLUMN game_profile_id TEXT NOT NULL DEFAULT 'DEFAULT_CP_V1'", []);

        // Migration 6: Dual Colour + Digit Frozen Snapshots & Research Position Simulator (₹20 + ₹10 split)
        if !applied_versions.contains(&6) {
            let _ = conn.execute("ALTER TABLE prediction_snapshots ADD COLUMN predicted_digit INTEGER", []);
            let _ = conn.execute("ALTER TABLE prediction_snapshots ADD COLUMN predicted_digit_prob REAL", []);
            let _ = conn.execute("ALTER TABLE prediction_snapshots ADD COLUMN predicted_top3_digits_json TEXT", []);
            let _ = conn.execute("ALTER TABLE prediction_snapshots ADD COLUMN digit_outcome TEXT", []);
            let _ = conn.execute("ALTER TABLE prediction_snapshots ADD COLUMN digit_brier_loss REAL", []);
            let _ = conn.execute("ALTER TABLE prediction_snapshots ADD COLUMN digit_log_loss REAL", []);
            let _ = conn.execute("ALTER TABLE prediction_snapshots ADD COLUMN evidence_window INTEGER", []);

            conn.execute_batch(
                "CREATE TABLE IF NOT EXISTS position_splits (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    round_id TEXT NOT NULL,
                    selected_colour TEXT NOT NULL,
                    colour_stake REAL NOT NULL,
                    colour_odds REAL NOT NULL,
                    selected_digit INTEGER NOT NULL,
                    digit_stake REAL NOT NULL,
                    digit_odds REAL NOT NULL,
                    colour_prob_entry REAL NOT NULL,
                    digit_prob_entry REAL NOT NULL,
                    model_version TEXT NOT NULL,
                    status TEXT NOT NULL,
                    actual_digit INTEGER,
                    actual_color TEXT,
                    colour_outcome TEXT NOT NULL,
                    digit_outcome TEXT NOT NULL,
                    colour_pnl REAL NOT NULL,
                    digit_pnl REAL NOT NULL,
                    combined_pnl REAL NOT NULL,
                    bankroll_after REAL NOT NULL,
                    created_at INTEGER NOT NULL,
                    settled_at INTEGER
                );",
            )?;

            let now = chrono::Utc::now().timestamp_millis();
            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at, description) VALUES (6, ?1, 'Dual Colour+Digit Snapshot Fields & Position Split Simulator')",
                params![now],
            )?;
        }

        // Migration 7: Streak Context, Detected Pattern, Research Status & Combined Outcome
        if !applied_versions.contains(&7) {
            let _ = conn.execute("ALTER TABLE prediction_snapshots ADD COLUMN streak_context TEXT", []);
            let _ = conn.execute("ALTER TABLE prediction_snapshots ADD COLUMN detected_pattern TEXT", []);
            let _ = conn.execute("ALTER TABLE prediction_snapshots ADD COLUMN research_status TEXT", []);
            let _ = conn.execute("ALTER TABLE prediction_snapshots ADD COLUMN combined_outcome TEXT", []);

            let now = chrono::Utc::now().timestamp_millis();
            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at, description) VALUES (7, ?1, 'Round Decision Pattern & Combined Outcome Columns')",
                params![now],
            )?;
        }

        // Migration 8: Automated Persistent Paper Betting Simulator (Sessions & Immutable Positions)
        if !applied_versions.contains(&8) {
            conn.execute_batch(
                "CREATE TABLE IF NOT EXISTS paper_sim_sessions (
                    id TEXT PRIMARY KEY,
                    status TEXT NOT NULL,
                    starting_bankroll REAL NOT NULL,
                    target_bankroll REAL NOT NULL,
                    current_bankroll REAL NOT NULL,
                    reserved_bankroll REAL NOT NULL,
                    colour_stake REAL NOT NULL,
                    digit_stake REAL NOT NULL,
                    payout_config_version TEXT NOT NULL,
                    payout_basis TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    updated_at INTEGER NOT NULL,
                    completed_at INTEGER
                );
                CREATE TABLE IF NOT EXISTS paper_sim_positions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id TEXT NOT NULL,
                    snapshot_id TEXT NOT NULL UNIQUE,
                    target_round_id TEXT NOT NULL,
                    prediction_ts INTEGER NOT NULL,
                    predicted_color TEXT NOT NULL,
                    predicted_color_prob REAL NOT NULL,
                    predicted_digit INTEGER NOT NULL,
                    predicted_digit_prob REAL NOT NULL,
                    prob_red REAL NOT NULL,
                    prob_green REAL NOT NULL,
                    digit_probs_json TEXT NOT NULL,
                    conditional_probs_json TEXT NOT NULL,
                    model_version TEXT NOT NULL,
                    data_snapshot_version TEXT NOT NULL,
                    payout_config_version TEXT NOT NULL,
                    payout_basis TEXT NOT NULL,
                    colour_stake REAL NOT NULL,
                    digit_stake REAL NOT NULL,
                    status TEXT NOT NULL,
                    actual_digit INTEGER,
                    actual_color TEXT,
                    colour_outcome TEXT NOT NULL,
                    digit_outcome TEXT NOT NULL,
                    colour_gross_return REAL NOT NULL,
                    digit_gross_return REAL NOT NULL,
                    net_pnl REAL NOT NULL,
                    bankroll_before REAL NOT NULL,
                    bankroll_after REAL NOT NULL,
                    created_at INTEGER NOT NULL,
                    settled_at INTEGER
                );
                CREATE INDEX IF NOT EXISTS idx_paper_sim_pos_session ON paper_sim_positions(session_id, created_at DESC);
                CREATE INDEX IF NOT EXISTS idx_paper_sim_pos_target ON paper_sim_positions(target_round_id, status);",
            )?;
            let now = chrono::Utc::now().timestamp_millis();
            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at, description) VALUES (8, ?1, 'Automated Persistent Paper Betting Simulator Tables')",
                params![now],
            )?;
        }

        // Migration 9: OpenRouter Multi-Agent Intelligence, 20-Min Learning & Self-Healing Tables
        if !applied_versions.contains(&9) {
            conn.execute_batch(
                "CREATE TABLE IF NOT EXISTS ai_model_registry (
                    id TEXT PRIMARY KEY,
                    provider TEXT NOT NULL,
                    model_id TEXT NOT NULL,
                    display_name TEXT NOT NULL,
                    agent_assignment_json TEXT NOT NULL,
                    enabled INTEGER NOT NULL DEFAULT 1,
                    last_successful_request INTEGER,
                    latency_ms INTEGER,
                    prompt_tokens INTEGER NOT NULL DEFAULT 0,
                    completion_tokens INTEGER NOT NULL DEFAULT 0,
                    reasoning_tokens INTEGER NOT NULL DEFAULT 0,
                    total_tokens INTEGER NOT NULL DEFAULT 0,
                    error_count INTEGER NOT NULL DEFAULT 0,
                    rate_limit_status TEXT NOT NULL DEFAULT 'OK',
                    config_version TEXT NOT NULL DEFAULT '1.0.0'
                );

                CREATE TABLE IF NOT EXISTS openrouter_learning_sessions (
                    id TEXT PRIMARY KEY,
                    operating_mode TEXT NOT NULL,
                    status TEXT NOT NULL,
                    started_at INTEGER NOT NULL,
                    target_duration_secs INTEGER NOT NULL DEFAULT 1200,
                    completed_at INTEGER,
                    starting_obs_count INTEGER NOT NULL DEFAULT 0,
                    new_obs_count INTEGER NOT NULL DEFAULT 0,
                    new_obs_ids_json TEXT NOT NULL DEFAULT '[]',
                    data_interruptions INTEGER NOT NULL DEFAULT 0,
                    agents_completed_json TEXT NOT NULL DEFAULT '[]',
                    unresolved_hypotheses_json TEXT NOT NULL DEFAULT '[]',
                    learning_report_summary TEXT
                );

                CREATE TABLE IF NOT EXISTS openrouter_research_memory (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id TEXT NOT NULL,
                    target_round_id TEXT NOT NULL,
                    snapshot_version TEXT NOT NULL,
                    agent_role TEXT NOT NULL,
                    findings_json TEXT NOT NULL,
                    hypotheses_json TEXT NOT NULL,
                    rejected_hypotheses_json TEXT NOT NULL,
                    evidence_refs_json TEXT NOT NULL,
                    alternative_explanations_json TEXT NOT NULL,
                    recommended_tests_json TEXT NOT NULL,
                    validation_verdict TEXT NOT NULL,
                    limitations_json TEXT NOT NULL,
                    created_at INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS openrouter_ai_validations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    snapshot_id TEXT NOT NULL UNIQUE,
                    target_round_id TEXT NOT NULL,
                    input_snapshot_version TEXT NOT NULL,
                    model_id TEXT NOT NULL,
                    primary_verdict TEXT NOT NULL,
                    primary_findings_json TEXT NOT NULL,
                    challenger_verdict TEXT,
                    challenger_findings_json TEXT NOT NULL DEFAULT '[]',
                    final_verdict TEXT NOT NULL,
                    disagreement_with_rust INTEGER NOT NULL DEFAULT 0,
                    role_separated_notice TEXT NOT NULL,
                    latency_ms INTEGER NOT NULL DEFAULT 0,
                    prompt_tokens INTEGER NOT NULL DEFAULT 0,
                    completion_tokens INTEGER NOT NULL DEFAULT 0,
                    reasoning_tokens INTEGER NOT NULL DEFAULT 0,
                    created_at INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS openrouter_self_healing_log (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    issue_type TEXT NOT NULL,
                    severity TEXT NOT NULL,
                    details TEXT NOT NULL,
                    investigation_summary TEXT,
                    candidate_fix TEXT,
                    verification_status TEXT NOT NULL DEFAULT 'OPEN',
                    resolved INTEGER NOT NULL DEFAULT 0,
                    created_at INTEGER NOT NULL
                );"
            )?;

            let default_agents = serde_json::json!([
                "OBSERVATION_INTELLIGENCE",
                "PATTERN_RESEARCH",
                "MATHEMATICAL_CHALLENGER",
                "PERFORMANCE_AUDITOR",
                "INTELLIGENCE_COORDINATOR"
            ]).to_string();
            conn.execute(
                "INSERT OR IGNORE INTO ai_model_registry (
                    id, provider, model_id, display_name, agent_assignment_json,
                    enabled, rate_limit_status, config_version
                 ) VALUES ('ernie-5.5-primary', 'OpenRouter', 'baidu/ernie-5.5-flash-preview:free',
                           'Baidu ERNIE 5.5 Flash Preview (Free)', ?1, 1, 'OK', '1.0.0')",
                params![default_agents],
            )?;

            let now = chrono::Utc::now().timestamp_millis();
            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at, description) VALUES (9, ?1, 'OpenRouter Multi-Agent Intelligence, 20-Min Learning & Self-Healing Tables')",
                params![now],
            )?;
        }

        // Migration 10: Native Gemini Subagent Live Monitor Reports
        if !applied_versions.contains(&10) {
            conn.execute_batch(
                "CREATE TABLE IF NOT EXISTS agent_monitor_reports (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    monitor_id TEXT NOT NULL,
                    agent_status TEXT NOT NULL,
                    current_task TEXT NOT NULL,
                    target_round_id TEXT NOT NULL,
                    latest_settled_round_id TEXT NOT NULL,
                    state_sequence_number INTEGER NOT NULL,
                    data_snapshot_version TEXT NOT NULL,
                    analysis_timestamp INTEGER NOT NULL,
                    leading_colour TEXT NOT NULL,
                    colour_probability_source TEXT NOT NULL,
                    leading_digit INTEGER NOT NULL,
                    digit_probability_source TEXT NOT NULL,
                    research_verdict TEXT NOT NULL,
                    streak_analysis_json TEXT NOT NULL,
                    sequence_analysis_json TEXT NOT NULL,
                    model_disagreement_json TEXT NOT NULL,
                    findings_json TEXT NOT NULL,
                    warnings_json TEXT NOT NULL,
                    evidence_references_json TEXT NOT NULL,
                    data_quality TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    UNIQUE(monitor_id, target_round_id, state_sequence_number)
                );"
            )?;
            let now = chrono::Utc::now().timestamp_millis();
            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at, description) VALUES (10, ?1, 'Native Gemini Subagent Live Monitor Reports Table')",
                params![now],
            )?;
        }

        // Migration 11: Configurable 1-2 Hour Dry-Run Research Sessions
        if !applied_versions.contains(&11) {
            conn.execute_batch(
                "CREATE TABLE IF NOT EXISTS dry_run_sessions (
                    id TEXT PRIMARY KEY,
                    status TEXT NOT NULL,
                    started_at INTEGER NOT NULL,
                    target_duration_secs INTEGER NOT NULL,
                    completed_at INTEGER,
                    starting_obs_count INTEGER NOT NULL DEFAULT 0,
                    starting_snapshot_count INTEGER NOT NULL DEFAULT 0,
                    duplicate_events_count INTEGER NOT NULL DEFAULT 0,
                    latency_sum_ms INTEGER NOT NULL DEFAULT 0,
                    latency_count INTEGER NOT NULL DEFAULT 0,
                    max_latency_ms INTEGER NOT NULL DEFAULT 0,
                    background_events_count INTEGER NOT NULL DEFAULT 0
                );"
            )?;
            let now = chrono::Utc::now().timestamp_millis();
            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at, description) VALUES (11, ?1, 'Configurable 1-2 Hour Dry-Run Research Sessions Table')",
                params![now],
            )?;
        }

        Ok(())
    }

    pub fn get_rounds(&self, limit: usize, offset: usize, asc: bool) -> Result<Vec<Round>> {
        let conn = self.conn.lock().unwrap();
        let order = if asc { "ASC" } else { "DESC" };
        let query = format!(
            "SELECT round_id, game_profile_id, digit, primary_color, secondary_color, color_display,
                    observation_ts, result_ts, source_id, evidence_ref, verification_status,
                    server_seed_hash, server_seed, client_seed, created_at
             FROM rounds
             WHERE data_partition = 'LIVE_WEB_OBSERVED'
             ORDER BY observation_ts {order}, CAST(round_id AS INTEGER) {order}, round_id {order}
             LIMIT ?1 OFFSET ?2",
            order = order
        );

        let mut stmt = conn.prepare(&query)?;
        let rows = stmt.query_map(params![limit as i64, offset as i64], |row| {
            Ok(Round {
                round_id: row.get(0)?,
                game_profile_id: row.get(1)?,
                digit: row.get(2)?,
                primary_color: row.get(3)?,
                secondary_color: row.get(4)?,
                color_display: row.get(5)?,
                observation_ts: row.get(6)?,
                result_ts: row.get(7)?,
                source_id: row.get(8)?,
                evidence_ref: row.get(9)?,
                verification_status: row.get(10)?,
                server_seed_hash: row.get(11)?,
                server_seed: row.get(12)?,
                client_seed: row.get(13)?,
                created_at: row.get(14)?,
            })
        })?;

        let mut rounds = Vec::new();
        for r in rows {
            rounds.push(r?);
        }
        Ok(rounds)
    }

    /// Retrieve operational research rounds.
    /// Strictly queries verified live web observations partition (LIVE_WEB_OBSERVED) ONLY.
    /// Manual imports, UNKNOWN_QUARANTINE, and SIMULATED_TEST records are strictly barred.
    pub fn get_research_rounds(&self, limit: usize) -> Result<(Vec<Round>, String)> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT round_id, game_profile_id, digit, primary_color, secondary_color, color_display,
                    observation_ts, result_ts, source_id, evidence_ref, verification_status,
                    server_seed_hash, server_seed, client_seed, created_at
             FROM (
                 SELECT round_id, game_profile_id, digit, primary_color, secondary_color, color_display,
                        observation_ts, result_ts, source_id, evidence_ref, verification_status,
                        server_seed_hash, server_seed, client_seed, created_at
                 FROM rounds
                 WHERE data_partition = 'LIVE_WEB_OBSERVED'
                 ORDER BY observation_ts DESC, CAST(round_id AS INTEGER) DESC, round_id DESC
                 LIMIT ?1
             ) sub
             ORDER BY observation_ts ASC, CAST(round_id AS INTEGER) ASC, round_id ASC",
        )?;
        let rows = stmt.query_map(params![limit as i64], |row| {
            Ok(Round {
                round_id: row.get(0)?,
                game_profile_id: row.get(1)?,
                digit: row.get(2)?,
                primary_color: row.get(3)?,
                secondary_color: row.get(4)?,
                color_display: row.get(5)?,
                observation_ts: row.get(6)?,
                result_ts: row.get(7)?,
                source_id: row.get(8)?,
                evidence_ref: row.get(9)?,
                verification_status: row.get(10)?,
                server_seed_hash: row.get(11)?,
                server_seed: row.get(12)?,
                client_seed: row.get(13)?,
                created_at: row.get(14)?,
            })
        })?;
        let mut rounds = Vec::new();
        for r in rows {
            rounds.push(r?);
        }

        if !rounds.is_empty() {
            Ok((rounds, "LIVE_WEB_OBSERVED".to_string()))
        } else {
            Ok((Vec::new(), "NO_LIVE_DATA".to_string()))
        }
    }

    /// Explicit partition query: Quarantined unclassified/unverified records
    pub fn get_quarantined_rounds(&self, limit: usize) -> Result<Vec<Round>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT round_id, game_profile_id, digit, primary_color, secondary_color, color_display,
                    observation_ts, result_ts, source_id, evidence_ref, verification_status,
                    server_seed_hash, server_seed, client_seed, created_at
             FROM rounds
             WHERE data_partition = 'UNKNOWN_QUARANTINE'
             ORDER BY round_id ASC
             LIMIT ?1",
        )?;
        let rows = stmt.query_map(params![limit as i64], |row| {
            Ok(Round {
                round_id: row.get(0)?,
                game_profile_id: row.get(1)?,
                digit: row.get(2)?,
                primary_color: row.get(3)?,
                secondary_color: row.get(4)?,
                color_display: row.get(5)?,
                observation_ts: row.get(6)?,
                result_ts: row.get(7)?,
                source_id: row.get(8)?,
                evidence_ref: row.get(9)?,
                verification_status: row.get(10)?,
                server_seed_hash: row.get(11)?,
                server_seed: row.get(12)?,
                client_seed: row.get(13)?,
                created_at: row.get(14)?,
            })
        })?;
        let mut rounds = Vec::new();
        for r in rows {
            rounds.push(r?);
        }
        Ok(rounds)
    }

    /// Explicit partition query: Production live web observations
    pub fn get_live_web_rounds(&self, limit: usize) -> Result<Vec<Round>> {
        let (rounds, _) = self.get_research_rounds(limit)?;
        Ok(rounds)
    }

    /// Explicit partition query: Test fixtures exclusively for testing
    pub fn get_simulated_test_rounds(&self, limit: usize) -> Result<Vec<Round>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT round_id, game_profile_id, digit, primary_color, secondary_color, color_display,
                    observation_ts, result_ts, source_id, evidence_ref, verification_status,
                    server_seed_hash, server_seed, client_seed, created_at
             FROM rounds
             WHERE data_partition = 'SIMULATED_TEST'
             ORDER BY round_id ASC
             LIMIT ?1",
        )?;
        let rows = stmt.query_map(params![limit as i64], |row| {
            Ok(Round {
                round_id: row.get(0)?,
                game_profile_id: row.get(1)?,
                digit: row.get(2)?,
                primary_color: row.get(3)?,
                secondary_color: row.get(4)?,
                color_display: row.get(5)?,
                observation_ts: row.get(6)?,
                result_ts: row.get(7)?,
                source_id: row.get(8)?,
                evidence_ref: row.get(9)?,
                verification_status: row.get(10)?,
                server_seed_hash: row.get(11)?,
                server_seed: row.get(12)?,
                client_seed: row.get(13)?,
                created_at: row.get(14)?,
            })
        })?;
        let mut rounds = Vec::new();
        for r in rows {
            rounds.push(r?);
        }
        Ok(rounds)
    }

    pub fn get_all_rounds_chronological(&self) -> Result<Vec<Round>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT round_id, game_profile_id, digit, primary_color, secondary_color, color_display,
                    observation_ts, result_ts, source_id, evidence_ref, verification_status,
                    server_seed_hash, server_seed, client_seed, created_at
             FROM rounds
             WHERE data_partition = 'LIVE_WEB_OBSERVED'
             ORDER BY observation_ts ASC, CAST(round_id AS INTEGER) ASC, round_id ASC",
        )?;

        let rows = stmt.query_map([], |row| {
            Ok(Round {
                round_id: row.get(0)?,
                game_profile_id: row.get(1)?,
                digit: row.get(2)?,
                primary_color: row.get(3)?,
                secondary_color: row.get(4)?,
                color_display: row.get(5)?,
                observation_ts: row.get(6)?,
                result_ts: row.get(7)?,
                source_id: row.get(8)?,
                evidence_ref: row.get(9)?,
                verification_status: row.get(10)?,
                server_seed_hash: row.get(11)?,
                server_seed: row.get(12)?,
                client_seed: row.get(13)?,
                created_at: row.get(14)?,
            })
        })?;

        let mut rounds = Vec::new();
        for r in rows {
            rounds.push(r?);
        }
        Ok(rounds)
    }

    pub fn get_round_by_id(&self, round_id: &str) -> Result<Option<Round>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT round_id, game_profile_id, digit, primary_color, secondary_color, color_display,
                    observation_ts, result_ts, source_id, evidence_ref, verification_status,
                    server_seed_hash, server_seed, client_seed, created_at
             FROM rounds
             WHERE round_id = ?1",
        )?;

        let mut rows = stmt.query_map(params![round_id], |row| {
            Ok(Round {
                round_id: row.get(0)?,
                game_profile_id: row.get(1)?,
                digit: row.get(2)?,
                primary_color: row.get(3)?,
                secondary_color: row.get(4)?,
                color_display: row.get(5)?,
                observation_ts: row.get(6)?,
                result_ts: row.get(7)?,
                source_id: row.get(8)?,
                evidence_ref: row.get(9)?,
                verification_status: row.get(10)?,
                server_seed_hash: row.get(11)?,
                server_seed: row.get(12)?,
                client_seed: row.get(13)?,
                created_at: row.get(14)?,
            })
        })?;

        if let Some(r) = rows.next() {
            Ok(Some(r?))
        } else {
            Ok(None)
        }
    }

    pub fn insert_round(&self, round: &Round, reason: &str, actor: &str) -> Result<bool> {
        let conn = self.conn.lock().unwrap();

        // Strict duplicate rejection
        let mut check_stmt = conn.prepare("SELECT 1 FROM rounds WHERE round_id = ?1")?;
        let exists = check_stmt.exists(params![round.round_id])?;
        if exists {
            return Ok(false);
        }

        let has_verified_live_source =
            round.source_id == "1xbet-live-bridge" || round.source_id == "verified-live-bridge";
        let (partition, canonical_status) = match round.verification_status.as_str() {
            "LIVE_WEB_OBSERVED" if has_verified_live_source => {
                ("LIVE_WEB_OBSERVED", "LIVE_WEB_OBSERVED")
            }
            "MANUALLY_IMPORTED" | "manual" => ("MANUALLY_IMPORTED", "MANUALLY_IMPORTED"),
            "SIMULATED_TEST" | "simulated" | "SIMULATED" => ("SIMULATED_TEST", "SIMULATED_TEST"),
            _ => ("UNKNOWN_QUARANTINE", "UNKNOWN_QUARANTINE"),
        };
        let source_url = "https://indian.1xbet.com/en/slots/game/101345/color-prediction";

        conn.execute(
            "INSERT INTO rounds (
                round_id, game_profile_id, digit, primary_color, secondary_color, color_display,
                observation_ts, result_ts, source_id, evidence_ref, verification_status,
                server_seed_hash, server_seed, client_seed, created_at, data_partition, source_url
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)",
            params![
                round.round_id,
                round.game_profile_id,
                round.digit,
                round.primary_color,
                round.secondary_color,
                round.color_display,
                round.observation_ts,
                round.result_ts,
                round.source_id,
                round.evidence_ref,
                canonical_status,
                round.server_seed_hash,
                round.server_seed,
                round.client_seed,
                round.created_at,
                partition,
                source_url,
            ],
        )?;

        // Immutable append-only audit log
        let new_json = serde_json::to_string(round).unwrap_or_default();
        let now = chrono::Utc::now().timestamp_millis();
        conn.execute(
            "INSERT INTO audit_logs (entity_type, entity_id, action, previous_val, new_val, reason, timestamp, actor)
             VALUES ('ROUND', ?1, 'INSERT', NULL, ?2, ?3, ?4, ?5)",
            params![round.round_id, new_json, reason, now, actor],
        )?;

        Ok(true)
    }

    pub fn update_round(&self, round: &Round, reason: &str, actor: &str) -> Result<bool> {
        let conn = self.conn.lock().unwrap();

        // Fetch previous value for complete audit provenance
        let mut prev_stmt = conn.prepare(
            "SELECT round_id, game_profile_id, digit, primary_color, secondary_color, color_display,
                    observation_ts, result_ts, source_id, evidence_ref, verification_status,
                    server_seed_hash, server_seed, client_seed, created_at
             FROM rounds WHERE round_id = ?1",
        )?;

        let mut rows = prev_stmt.query_map(params![round.round_id], |row| {
            Ok(Round {
                round_id: row.get(0)?,
                game_profile_id: row.get(1)?,
                digit: row.get(2)?,
                primary_color: row.get(3)?,
                secondary_color: row.get(4)?,
                color_display: row.get(5)?,
                observation_ts: row.get(6)?,
                result_ts: row.get(7)?,
                source_id: row.get(8)?,
                evidence_ref: row.get(9)?,
                verification_status: row.get(10)?,
                server_seed_hash: row.get(11)?,
                server_seed: row.get(12)?,
                client_seed: row.get(13)?,
                created_at: row.get(14)?,
            })
        })?;

        let prev_round = match rows.next() {
            Some(r) => r?,
            None => return Ok(false),
        };

        conn.execute(
            "UPDATE rounds SET
                digit = ?2,
                primary_color = ?3,
                secondary_color = ?4,
                color_display = ?5,
                verification_status = ?6,
                server_seed = ?7
             WHERE round_id = ?1",
            params![
                round.round_id,
                round.digit,
                round.primary_color,
                round.secondary_color,
                round.color_display,
                round.verification_status,
                round.server_seed,
            ],
        )?;

        let prev_json = serde_json::to_string(&prev_round).unwrap_or_default();
        let new_json = serde_json::to_string(round).unwrap_or_default();
        let now = chrono::Utc::now().timestamp_millis();

        conn.execute(
            "INSERT INTO audit_logs (entity_type, entity_id, action, previous_val, new_val, reason, timestamp, actor)
             VALUES ('ROUND', ?1, 'UPDATE', ?2, ?3, ?4, ?5, ?6)",
            params![round.round_id, prev_json, new_json, reason, now, actor],
        )?;

        Ok(true)
    }

    pub fn get_audit_log(&self, limit: usize) -> Result<Vec<AuditEntry>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, entity_type, entity_id, action, previous_val, new_val, reason, timestamp, actor
             FROM audit_logs
             ORDER BY id DESC
             LIMIT ?1",
        )?;

        let rows = stmt.query_map(params![limit as i64], |row| {
            Ok(AuditEntry {
                id: row.get(0)?,
                entity_type: row.get(1)?,
                entity_id: row.get(2)?,
                action: row.get(3)?,
                previous_val: row.get(4)?,
                new_val: row.get(5)?,
                reason: row.get(6)?,
                timestamp: row.get(7)?,
                actor: row.get(8)?,
            })
        })?;

        let mut list = Vec::new();
        for r in rows {
            list.push(r?);
        }
        Ok(list)
    }

    pub fn insert_evidence(&self, ev: &EvidenceCapture) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT OR REPLACE INTO evidence_records (
                id, target_url, capture_type, captured_at, raw_evidence_json, extracted_summary, hash_sha256
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                ev.id,
                ev.target_url,
                ev.capture_type,
                ev.captured_at,
                ev.raw_evidence_json,
                ev.extracted_summary,
                ev.hash_sha256,
            ],
        )?;
        Ok(())
    }

    pub fn get_evidence_list(&self) -> Result<Vec<EvidenceCapture>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, target_url, capture_type, captured_at, raw_evidence_json, extracted_summary, hash_sha256
             FROM evidence_records
             ORDER BY captured_at DESC",
        )?;

        let rows = stmt.query_map([], |row| {
            Ok(EvidenceCapture {
                id: row.get(0)?,
                target_url: row.get(1)?,
                capture_type: row.get(2)?,
                captured_at: row.get(3)?,
                raw_evidence_json: row.get(4)?,
                extracted_summary: row.get(5)?,
                hash_sha256: row.get(6)?,
            })
        })?;

        let mut list = Vec::new();
        for r in rows {
            list.push(r?);
        }
        Ok(list)
    }

    pub fn get_paper_bets(&self) -> Result<Vec<PaperBet>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT p.rowid, p.round_id, p.model_name, p.prediction_target, p.stake_amount, p.odds,
                    coalesce(s.outcome, p.status), coalesce(s.pnl, 0.0), coalesce(s.bankroll_after, 10000.0), p.predicted_at
             FROM paper_predictions p
             LEFT JOIN paper_settlements s ON p.id = s.prediction_id
             ORDER BY p.predicted_at DESC
             LIMIT 100",
        )?;

        let rows = stmt.query_map([], |row| {
            Ok(PaperBet {
                id: row.get(0)?,
                round_id: row.get(1)?,
                model_name: row.get(2)?,
                bet_target: row.get(3)?,
                stake_amount: row.get(4)?,
                odds: row.get(5)?,
                outcome: row.get(6)?,
                pnl: row.get(7)?,
                bankroll_after: row.get(8)?,
                timestamp: row.get(9)?,
            })
        })?;

        let mut list = Vec::new();
        for r in rows {
            list.push(r?);
        }
        Ok(list)
    }

    pub fn insert_paper_bet(&self, bet: &PaperBet) -> Result<i64> {
        let conn = self.conn.lock().unwrap();
        let pred_id = format!("PRED_{}_{}", bet.round_id, bet.timestamp);

        conn.execute(
            "INSERT INTO paper_predictions (
                id, round_id, model_name, prediction_target, stake_amount, odds, predicted_at, status
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![
                pred_id,
                bet.round_id,
                bet.model_name,
                bet.bet_target,
                bet.stake_amount,
                bet.odds,
                bet.timestamp,
                bet.outcome,
            ],
        )?;

        if bet.outcome == "WON" || bet.outcome == "LOST" {
            let sett_id = format!("SETT_{}", pred_id);
            conn.execute(
                "INSERT INTO paper_settlements (
                    id, prediction_id, settled_round_id, outcome, pnl, bankroll_after, settled_at
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                params![
                    sett_id,
                    pred_id,
                    bet.round_id,
                    bet.outcome,
                    bet.pnl,
                    bet.bankroll_after,
                    bet.timestamp,
                ],
            )?;
        }

        Ok(conn.last_insert_rowid())
    }

    pub fn get_latest_round_id(&self) -> Result<Option<String>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT round_id FROM rounds WHERE data_partition = 'LIVE_WEB_OBSERVED' ORDER BY observation_ts DESC, CAST(round_id AS INTEGER) DESC, round_id DESC LIMIT 1",
        )?;
        let mut rows = stmt.query([])?;
        if let Some(row) = rows.next()? {
            let id: String = row.get(0)?;
            Ok(Some(id))
        } else {
            Ok(None)
        }
    }

    pub fn get_total_rounds_count(&self) -> Result<usize> {
        let conn = self.conn.lock().unwrap();
        let count: i64 = conn.query_row(
            "SELECT count(*) FROM rounds WHERE data_partition = 'LIVE_WEB_OBSERVED'",
            [],
            |r| r.get(0),
        )?;
        Ok(count as usize)
    }

    pub fn insert_prediction_snapshot(&self, snap: &PredictionSnapshot) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT OR REPLACE INTO prediction_snapshots (
                id, target_round_id, creation_ts, data_snapshot_id, max_observed_round_id,
                model_version, digit_probabilities_json, color_indicators_json,
                baseline_probabilities_json, leading_color, leading_prob, status,
                actual_digit, actual_color, evaluated_outcome, brier_loss, log_loss,
                error_diagnosis, evaluation_ts, created_at,
                predicted_digit, predicted_digit_prob, predicted_top3_digits_json,
                digit_outcome, digit_brier_loss, digit_log_loss, evidence_window,
                streak_context, detected_pattern, research_status, combined_outcome
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22, ?23, ?24, ?25, ?26, ?27, ?28, ?29, ?30, ?31)",
            params![
                snap.id,
                snap.target_round_id,
                snap.creation_ts,
                snap.data_snapshot_id,
                snap.max_observed_round_id,
                snap.model_version,
                snap.digit_probabilities_json,
                snap.color_indicators_json,
                snap.baseline_probabilities_json,
                snap.leading_color,
                snap.leading_prob,
                snap.status,
                snap.actual_digit,
                snap.actual_color,
                snap.evaluated_outcome,
                snap.brier_loss,
                snap.log_loss,
                snap.error_diagnosis,
                snap.evaluation_ts,
                snap.created_at,
                snap.predicted_digit,
                snap.predicted_digit_prob,
                snap.predicted_top3_digits_json,
                snap.digit_outcome,
                snap.digit_brier_loss,
                snap.digit_log_loss,
                snap.evidence_window.map(|w| w as i64),
                snap.streak_context,
                snap.detected_pattern,
                snap.research_status,
                snap.combined_outcome,
            ],
        )?;
        Ok(())
    }

    pub fn get_latest_prediction_snapshot(&self) -> Result<Option<PredictionSnapshot>> {
        let conn = self.conn.lock().unwrap();
        let sql = format!(
            "SELECT {} FROM prediction_snapshots
             WHERE status != 'INVALIDATED'
               AND max_observed_round_id IN (SELECT round_id FROM rounds WHERE data_partition = 'LIVE_WEB_OBSERVED')
             ORDER BY creation_ts DESC
             LIMIT 1",
            PREDICTION_SNAPSHOT_COLS
        );
        let mut stmt = conn.prepare(&sql)?;
        let mut rows = stmt.query_map([], map_prediction_snapshot)?;
        Ok(rows.next().transpose()?)
    }

    pub fn get_pending_prediction_for_round(&self, round_id: &str) -> Result<Option<PredictionSnapshot>> {
        let conn = self.conn.lock().unwrap();
        let sql = format!(
            "SELECT {} FROM prediction_snapshots
             WHERE target_round_id = ?1 AND status = 'PENDING'
             ORDER BY creation_ts DESC
             LIMIT 1",
            PREDICTION_SNAPSHOT_COLS
        );
        let mut stmt = conn.prepare(&sql)?;
        let mut rows = stmt.query_map(params![round_id], map_prediction_snapshot)?;
        Ok(rows.next().transpose()?)
    }

    pub fn get_prediction_snapshots(&self, limit: usize) -> Result<Vec<PredictionSnapshot>> {
        let conn = self.conn.lock().unwrap();
        let sql = format!(
            "SELECT {} FROM prediction_snapshots
             WHERE max_observed_round_id NOT IN (SELECT round_id FROM rounds WHERE data_partition != 'LIVE_WEB_OBSERVED')
               AND target_round_id NOT IN (SELECT round_id FROM rounds WHERE data_partition != 'LIVE_WEB_OBSERVED')
             ORDER BY creation_ts DESC
             LIMIT ?1",
            PREDICTION_SNAPSHOT_COLS
        );
        let mut stmt = conn.prepare(&sql)?;
        let rows = stmt.query_map(params![limit as i64], map_prediction_snapshot)?;
        rows.collect()
    }

    pub fn get_latest_pending_prediction(&self) -> Result<Option<PredictionSnapshot>> {
        let conn = self.conn.lock().unwrap();
        let sql = format!(
            "SELECT {} FROM prediction_snapshots
             WHERE status = 'PENDING'
             ORDER BY creation_ts DESC
             LIMIT 1",
            PREDICTION_SNAPSHOT_COLS
        );
        let mut stmt = conn.prepare(&sql)?;
        let mut rows = stmt.query_map([], map_prediction_snapshot)?;
        Ok(rows.next().transpose()?)
    }

    pub fn reconcile_and_settle_prediction(
        &self,
        round_id: &str,
        digit: i32,
        color: &str,
        outcome: &str,
        brier: f64,
        ll: f64,
        diagnosis: &str,
    ) -> Result<bool> {
        self.reconcile_and_settle_prediction_with_digit(
            round_id, digit, color, outcome, brier, ll, diagnosis, None, None, None,
        )
    }

    pub fn reconcile_and_settle_prediction_with_digit(
        &self,
        round_id: &str,
        digit: i32,
        color: &str,
        outcome: &str,
        brier: f64,
        ll: f64,
        diagnosis: &str,
        digit_outcome: Option<&str>,
        digit_brier: Option<f64>,
        digit_ll: Option<f64>,
    ) -> Result<bool> {
        let combined = match (outcome, digit_outcome) {
            ("CORRECT", Some("TOP1_HIT")) => Some("BOTH_CORRECT"),
            ("CORRECT", _) | (_, Some("TOP1_HIT")) => Some("PARTIALLY_CORRECT"),
            _ => Some("BOTH_INCORRECT"),
        };
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        let updated = conn.execute(
            "UPDATE prediction_snapshots
             SET status = 'SETTLED',
                 actual_digit = ?1,
                 actual_color = ?2,
                 evaluated_outcome = ?3,
                 brier_loss = ?4,
                 log_loss = ?5,
                 error_diagnosis = ?6,
                 evaluation_ts = ?7,
                 digit_outcome = ?8,
                 digit_brier_loss = ?9,
                 digit_log_loss = ?10,
                 combined_outcome = ?11
             WHERE target_round_id = ?12 AND status = 'PENDING'",
            params![digit, color, outcome, brier, ll, diagnosis, now, digit_outcome, digit_brier, digit_ll, combined, round_id],
        )?;
        Ok(updated > 0)
    }

    pub fn reconcile_and_settle_prediction_by_id(
        &self,
        snapshot_id: &str,
        actual_round_id: &str,
        digit: i32,
        color: &str,
        outcome: &str,
        brier: f64,
        ll: f64,
        diagnosis: &str,
    ) -> Result<bool> {
        self.reconcile_and_settle_prediction_by_id_with_digit(
            snapshot_id, actual_round_id, digit, color, outcome, brier, ll, diagnosis, None, None, None,
        )
    }

    pub fn reconcile_and_settle_prediction_by_id_with_digit(
        &self,
        snapshot_id: &str,
        actual_round_id: &str,
        digit: i32,
        color: &str,
        outcome: &str,
        brier: f64,
        ll: f64,
        diagnosis: &str,
        digit_outcome: Option<&str>,
        digit_brier: Option<f64>,
        digit_ll: Option<f64>,
    ) -> Result<bool> {
        let combined = match (outcome, digit_outcome) {
            ("CORRECT", Some("TOP1_HIT")) => Some("BOTH_CORRECT"),
            ("CORRECT", _) | (_, Some("TOP1_HIT")) => Some("PARTIALLY_CORRECT"),
            _ => Some("BOTH_INCORRECT"),
        };
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        let updated = conn.execute(
            "UPDATE prediction_snapshots
             SET status = 'SETTLED',
                 target_round_id = ?1,
                 actual_digit = ?2,
                 actual_color = ?3,
                 evaluated_outcome = ?4,
                 brier_loss = ?5,
                 log_loss = ?6,
                 error_diagnosis = ?7,
                 evaluation_ts = ?8,
                 digit_outcome = ?9,
                 digit_brier_loss = ?10,
                 digit_log_loss = ?11,
                 combined_outcome = ?12
             WHERE id = ?13 AND status = 'PENDING'",
            params![actual_round_id, digit, color, outcome, brier, ll, diagnosis, now, digit_outcome, digit_brier, digit_ll, combined, snapshot_id],
        )?;
        Ok(updated > 0)
    }

    /// Supersede orphaned provisional PENDING snapshots that belong to skipped rounds older than `keep_round_id`.
    pub fn supersede_other_pending_predictions(&self, active_target_round_id: &str) -> Result<usize> {
        let conn = self.conn.lock().unwrap();
        let updated = conn.execute(
            "UPDATE prediction_snapshots SET status = 'SUPERSEDED' WHERE status = 'PENDING' AND target_round_id != ?1",
            params![active_target_round_id],
        )?;
        Ok(updated)
    }

    // Section 8: ₹20 Colour + ₹10 Exact Digit Paper Research Position Simulator
    pub fn insert_position_split(&self, pos: &PaperPositionSplit) -> Result<i64> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO position_splits (
                round_id, selected_colour, colour_stake, colour_odds,
                selected_digit, digit_stake, digit_odds,
                colour_prob_entry, digit_prob_entry, model_version, status,
                actual_digit, actual_color, colour_outcome, digit_outcome,
                colour_pnl, digit_pnl, combined_pnl, bankroll_after,
                created_at, settled_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21)",
            params![
                pos.round_id, pos.selected_colour, pos.colour_stake, pos.colour_odds,
                pos.selected_digit, pos.digit_stake, pos.digit_odds,
                pos.colour_prob_entry, pos.digit_prob_entry, pos.model_version, pos.status,
                pos.actual_digit, pos.actual_color, pos.colour_outcome, pos.digit_outcome,
                pos.colour_pnl, pos.digit_pnl, pos.combined_pnl, pos.bankroll_after,
                pos.created_at, pos.settled_at,
            ],
        )?;
        Ok(conn.last_insert_rowid())
    }

    pub fn get_position_splits(&self, limit: usize) -> Result<Vec<PaperPositionSplit>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, round_id, selected_colour, colour_stake, colour_odds,
                    selected_digit, digit_stake, digit_odds,
                    colour_prob_entry, digit_prob_entry, model_version, status,
                    actual_digit, actual_color, colour_outcome, digit_outcome,
                    colour_pnl, digit_pnl, combined_pnl, bankroll_after,
                    created_at, settled_at
             FROM position_splits
             ORDER BY created_at DESC, id DESC
             LIMIT ?1",
        )?;
        let rows = stmt.query_map(params![limit as i64], |r| {
            Ok(PaperPositionSplit {
                id: r.get(0)?,
                round_id: r.get(1)?,
                selected_colour: r.get(2)?,
                colour_stake: r.get(3)?,
                colour_odds: r.get(4)?,
                selected_digit: r.get(5)?,
                digit_stake: r.get(6)?,
                digit_odds: r.get(7)?,
                colour_prob_entry: r.get(8)?,
                digit_prob_entry: r.get(9)?,
                model_version: r.get(10)?,
                status: r.get(11)?,
                actual_digit: r.get(12)?,
                actual_color: r.get(13)?,
                colour_outcome: r.get(14)?,
                digit_outcome: r.get(15)?,
                colour_pnl: r.get(16)?,
                digit_pnl: r.get(17)?,
                combined_pnl: r.get(18)?,
                bankroll_after: r.get(19)?,
                created_at: r.get(20)?,
                settled_at: r.get(21)?,
            })
        })?;
        rows.collect()
    }

    pub fn settle_pending_position_splits(&self, actual_round_id: &str, digit: i32, primary: &str, is_dual_violet: bool) -> Result<usize> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, round_id, selected_colour, colour_stake, colour_odds, selected_digit, digit_stake, digit_odds
             FROM position_splits
             WHERE status = 'PENDING' AND (round_id = ?1 OR id = (SELECT id FROM position_splits WHERE status = 'PENDING' ORDER BY created_at DESC, id DESC LIMIT 1))",
        )?;
        let pending: Vec<(i64, String, String, f64, f64, i32, f64, f64)> = stmt
            .query_map(params![actual_round_id], |r| {
                Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?, r.get(7)?))
            })?
            .filter_map(|x| x.ok())
            .collect();
        drop(stmt);

        if pending.is_empty() {
            return Ok(0);
        }

        let last_settled_bankroll: f64 = conn
            .query_row(
                "SELECT bankroll_after FROM position_splits WHERE status = 'SETTLED' ORDER BY settled_at DESC, id DESC LIMIT 1",
                [],
                |r| r.get(0),
            )
            .unwrap_or(300.0);

        let now = chrono::Utc::now().timestamp_millis();
        let mut running_bankroll = last_settled_bankroll;
        let mut settled_cnt = 0usize;
        let rules = crate::game_rules::GameRuleConfig::default();

        for (id, _, sel_col, c_stake, _, sel_dig, d_stake, d_odds) in pending {
            let colour_won = sel_col == primary;
            let eff_col_odds = rules.payout_multiplier_for_color(&sel_col, is_dual_violet);
            let colour_pnl = if colour_won { c_stake * (eff_col_odds - 1.0) } else { -c_stake };
            let digit_won = sel_dig == digit;
            let digit_pnl = if digit_won { d_stake * (d_odds - 1.0) } else { -d_stake };
            let combined_pnl = colour_pnl + digit_pnl;
            running_bankroll += combined_pnl;
            let actual_color_str = if is_dual_violet { format!("{}+VIOLET", primary) } else { primary.to_string() };

            conn.execute(
                "UPDATE position_splits
                 SET status = 'SETTLED',
                     round_id = ?1,
                     colour_odds = ?2,
                     actual_digit = ?3,
                     actual_color = ?4,
                     colour_outcome = ?5,
                     digit_outcome = ?6,
                     colour_pnl = ?7,
                     digit_pnl = ?8,
                     combined_pnl = ?9,
                     bankroll_after = ?10,
                     settled_at = ?11
                 WHERE id = ?12",
                params![
                    actual_round_id,
                    eff_col_odds,
                    digit,
                    actual_color_str,
                    if colour_won { "WON" } else { "LOST" },
                    if digit_won { "WON" } else { "LOST" },
                    colour_pnl,
                    digit_pnl,
                    combined_pnl,
                    running_bankroll,
                    now,
                    id,
                ],
            )?;
            settled_cnt += 1;
        }
        Ok(settled_cnt)
    }

    pub fn count_prediction_snapshots(&self) -> Result<(usize, usize, usize)> {
        let conn = self.conn.lock().unwrap();
        let total: i64 = conn.query_row(
            "SELECT count(*) FROM prediction_snapshots
             WHERE max_observed_round_id NOT IN (SELECT round_id FROM rounds WHERE data_partition != 'LIVE_WEB_OBSERVED')
               AND target_round_id NOT IN (SELECT round_id FROM rounds WHERE data_partition != 'LIVE_WEB_OBSERVED')",
            [],
            |r| r.get(0),
        )?;
        let pending: i64 = conn.query_row(
            "SELECT count(*) FROM prediction_snapshots
             WHERE status = 'PENDING'
               AND max_observed_round_id NOT IN (SELECT round_id FROM rounds WHERE data_partition != 'LIVE_WEB_OBSERVED')
               AND target_round_id NOT IN (SELECT round_id FROM rounds WHERE data_partition != 'LIVE_WEB_OBSERVED')",
            [],
            |r| r.get(0),
        )?;
        let settled: i64 = conn.query_row(
            "SELECT count(*) FROM prediction_snapshots
             WHERE status = 'SETTLED'
               AND max_observed_round_id NOT IN (SELECT round_id FROM rounds WHERE data_partition != 'LIVE_WEB_OBSERVED')
               AND target_round_id NOT IN (SELECT round_id FROM rounds WHERE data_partition != 'LIVE_WEB_OBSERVED')",
            [],
            |r| r.get(0),
        )?;
        Ok((total as usize, pending as usize, settled as usize))
    }

    pub fn get_all_settled_prediction_snapshots_asc(&self) -> Result<Vec<PredictionSnapshot>> {
        let conn = self.conn.lock().unwrap();
        let query = format!(
            "SELECT {} FROM prediction_snapshots
             WHERE status = 'SETTLED'
               AND max_observed_round_id NOT IN (SELECT round_id FROM rounds WHERE data_partition != 'LIVE_WEB_OBSERVED')
               AND target_round_id NOT IN (SELECT round_id FROM rounds WHERE data_partition != 'LIVE_WEB_OBSERVED')
             ORDER BY created_at ASC, target_round_id ASC",
            PREDICTION_SNAPSHOT_COLS
        );
        let mut stmt = conn.prepare(&query)?;
        let rows = stmt.query_map([], map_prediction_snapshot)?;
        rows.collect()
    }

    // ==========================================
    // AUTOMATED PERSISTENT PAPER BETTING SIMULATOR
    // ==========================================

    pub fn get_or_init_paper_sim_session(&self) -> Result<crate::models::PaperSimSession> {
        let mut conn = self.conn.lock().unwrap();
        Self::get_or_init_paper_sim_session_locked(&mut conn)
    }

    fn get_or_init_paper_sim_session_locked(
        conn: &mut Connection,
    ) -> Result<crate::models::PaperSimSession> {
        let existing: Option<crate::models::PaperSimSession> = conn
            .query_row(
                "SELECT id, status, starting_bankroll, target_bankroll, current_bankroll, reserved_bankroll,
                        colour_stake, digit_stake, payout_config_version, payout_basis,
                        created_at, updated_at, completed_at
                 FROM paper_sim_sessions
                 ORDER BY created_at DESC
                 LIMIT 1",
                [],
                |r| {
                    let cur: f64 = r.get(4)?;
                    let resv: f64 = r.get(5)?;
                    Ok(crate::models::PaperSimSession {
                        id: r.get(0)?,
                        status: r.get(1)?,
                        starting_bankroll: r.get(2)?,
                        target_bankroll: r.get(3)?,
                        current_bankroll: cur,
                        reserved_bankroll: resv,
                        available_bankroll: (cur - resv).max(0.0),
                        colour_stake: r.get(6)?,
                        digit_stake: r.get(7)?,
                        payout_config_version: r.get(8)?,
                        payout_basis: r.get(9)?,
                        created_at: r.get(10)?,
                        updated_at: r.get(11)?,
                        completed_at: r.get(12)?,
                    })
                },
            )
            .ok();

        if let Some(s) = existing {
            return Ok(s);
        }

        let rules = crate::game_rules::GameRuleConfig::default();
        let now = chrono::Utc::now().timestamp_millis();
        let sess = crate::models::PaperSimSession {
            id: format!("PSIM_{}", now),
            status: "ACTIVE".to_string(),
            starting_bankroll: 300.0,
            target_bankroll: 1000.0,
            current_bankroll: 300.0,
            reserved_bankroll: 0.0,
            available_bankroll: 300.0,
            colour_stake: 20.0,
            digit_stake: 10.0,
            payout_config_version: rules.payout_config_version,
            payout_basis: rules.payout_basis,
            created_at: now,
            updated_at: now,
            completed_at: None,
        };
        conn.execute(
            "INSERT INTO paper_sim_sessions (
                id, status, starting_bankroll, target_bankroll, current_bankroll, reserved_bankroll,
                colour_stake, digit_stake, payout_config_version, payout_basis, created_at, updated_at, completed_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
            params![
                sess.id,
                sess.status,
                sess.starting_bankroll,
                sess.target_bankroll,
                sess.current_bankroll,
                sess.reserved_bankroll,
                sess.colour_stake,
                sess.digit_stake,
                sess.payout_config_version,
                sess.payout_basis,
                sess.created_at,
                sess.updated_at,
                sess.completed_at,
            ],
        )?;
        Ok(sess)
    }

    pub fn create_paper_sim_position_from_snapshot(
        &self,
        snap: &PredictionSnapshot,
        forecast: &crate::models::NextColourForecast,
    ) -> Result<Option<crate::models::PaperSimPosition>> {
        if snap.leading_color != "RED" && snap.leading_color != "GREEN" {
            return Ok(None);
        }
        if snap.target_round_id == "AWAITING_LIVE_STREAM" || snap.target_round_id == "AWAITING_TARGET" {
            return Ok(None);
        }

        let mut conn = self.conn.lock().unwrap();
        let tx = conn.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;

        // Inline get_or_init inside transaction
        let sess_opt: Option<crate::models::PaperSimSession> = tx
            .query_row(
                "SELECT id, status, starting_bankroll, target_bankroll, current_bankroll, reserved_bankroll,
                        colour_stake, digit_stake, payout_config_version, payout_basis,
                        created_at, updated_at, completed_at
                 FROM paper_sim_sessions
                 ORDER BY created_at DESC
                 LIMIT 1",
                [],
                |r| {
                    let cur: f64 = r.get(4)?;
                    let resv: f64 = r.get(5)?;
                    Ok(crate::models::PaperSimSession {
                        id: r.get(0)?,
                        status: r.get(1)?,
                        starting_bankroll: r.get(2)?,
                        target_bankroll: r.get(3)?,
                        current_bankroll: cur,
                        reserved_bankroll: resv,
                        available_bankroll: (cur - resv).max(0.0),
                        colour_stake: r.get(6)?,
                        digit_stake: r.get(7)?,
                        payout_config_version: r.get(8)?,
                        payout_basis: r.get(9)?,
                        created_at: r.get(10)?,
                        updated_at: r.get(11)?,
                        completed_at: r.get(12)?,
                    })
                },
            )
            .ok();

        let rules = crate::game_rules::GameRuleConfig::default();
        let now = chrono::Utc::now().timestamp_millis();
        let sess = match sess_opt {
            Some(s) => s,
            None => {
                let s = crate::models::PaperSimSession {
                    id: format!("PSIM_{}", now),
                    status: "ACTIVE".to_string(),
                    starting_bankroll: 300.0,
                    target_bankroll: 1000.0,
                    current_bankroll: 300.0,
                    reserved_bankroll: 0.0,
                    available_bankroll: 300.0,
                    colour_stake: 20.0,
                    digit_stake: 10.0,
                    payout_config_version: rules.payout_config_version.clone(),
                    payout_basis: rules.payout_basis.clone(),
                    created_at: now,
                    updated_at: now,
                    completed_at: None,
                };
                tx.execute(
                    "INSERT INTO paper_sim_sessions (
                        id, status, starting_bankroll, target_bankroll, current_bankroll, reserved_bankroll,
                        colour_stake, digit_stake, payout_config_version, payout_basis, created_at, updated_at, completed_at
                     ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
                    params![
                        s.id, s.status, s.starting_bankroll, s.target_bankroll, s.current_bankroll, s.reserved_bankroll,
                        s.colour_stake, s.digit_stake, s.payout_config_version, s.payout_basis, s.created_at, s.updated_at, s.completed_at
                    ],
                )?;
                s
            }
        };

        if sess.status != "ACTIVE" {
            tx.commit()?;
            return Ok(None);
        }
        // Do not backfill snapshots created before this simulation session started
        if snap.creation_ts < sess.created_at - 2_000 {
            tx.commit()?;
            return Ok(None);
        }
        if sess.current_bankroll >= sess.target_bankroll {
            tx.execute(
                "UPDATE paper_sim_sessions SET status = 'TARGET_REACHED', updated_at = ?1, completed_at = COALESCE(completed_at, ?1) WHERE id = ?2",
                params![now, sess.id],
            )?;
            tx.commit()?;
            return Ok(None);
        }
        let round_cost = sess.colour_stake + sess.digit_stake;
        if sess.available_bankroll < round_cost {
            tx.execute(
                "UPDATE paper_sim_sessions SET status = 'INSUFFICIENT_BANKROLL', updated_at = ?1 WHERE id = ?2",
                params![now, sess.id],
            )?;
            tx.commit()?;
            return Ok(None);
        }

        // Prevent duplicate position per snapshot OR per target round in the same session
        let dup_exists: bool = tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM paper_sim_positions WHERE snapshot_id = ?1 OR (session_id = ?2 AND target_round_id = ?3))",
            params![snap.id, sess.id, snap.target_round_id],
            |r| r.get(0),
        )?;
        if dup_exists {
            tx.commit()?;
            return Ok(None);
        }

        let prob_red = forecast
            .color_indicators
            .iter()
            .find(|c| c.color == "RED")
            .map(|c| c.probability)
            .unwrap_or(0.50);
        let prob_green = forecast
            .color_indicators
            .iter()
            .find(|c| c.color == "GREEN")
            .map(|c| c.probability)
            .unwrap_or(0.50);
        let cond_json = serde_json::to_string(&forecast.compatible_digits).unwrap_or_else(|_| "[]".to_string());
        let pred_digit = snap.predicted_digit.unwrap_or(forecast.leading_digit);
        let pred_digit_prob = snap.predicted_digit_prob.unwrap_or(forecast.leading_digit_prob);

        tx.execute(
            "UPDATE paper_sim_sessions SET reserved_bankroll = reserved_bankroll + ?1, updated_at = ?2 WHERE id = ?3",
            params![round_cost, now, sess.id],
        )?;

        tx.execute(
            "INSERT INTO paper_sim_positions (
                session_id, snapshot_id, target_round_id, prediction_ts,
                predicted_color, predicted_color_prob, predicted_digit, predicted_digit_prob,
                prob_red, prob_green, digit_probs_json, conditional_probs_json,
                model_version, data_snapshot_version, payout_config_version, payout_basis,
                colour_stake, digit_stake, status, actual_digit, actual_color,
                colour_outcome, digit_outcome, colour_gross_return, digit_gross_return,
                net_pnl, bankroll_before, bankroll_after, created_at, settled_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, 'PENDING', NULL, NULL, 'PENDING', 'PENDING', 0.0, 0.0, 0.0, ?19, ?19, ?20, NULL)",
            params![
                sess.id,
                snap.id,
                snap.target_round_id,
                snap.creation_ts,
                snap.leading_color,
                snap.leading_prob,
                pred_digit,
                pred_digit_prob,
                prob_red,
                prob_green,
                snap.digit_probabilities_json,
                cond_json,
                snap.model_version,
                forecast.data_snapshot_version,
                sess.payout_config_version,
                sess.payout_basis,
                sess.colour_stake,
                sess.digit_stake,
                sess.current_bankroll,
                now,
            ],
        )?;
        let pos_id = tx.last_insert_rowid();
        tx.commit()?;

        Ok(Some(crate::models::PaperSimPosition {
            id: pos_id,
            session_id: sess.id,
            snapshot_id: snap.id.clone(),
            target_round_id: snap.target_round_id.clone(),
            prediction_ts: snap.creation_ts,
            predicted_color: snap.leading_color.clone(),
            predicted_color_prob: snap.leading_prob,
            predicted_digit: pred_digit,
            predicted_digit_prob: pred_digit_prob,
            prob_red,
            prob_green,
            digit_probs_json: snap.digit_probabilities_json.clone(),
            conditional_probs_json: cond_json,
            model_version: snap.model_version.clone(),
            data_snapshot_version: forecast.data_snapshot_version.clone(),
            payout_config_version: sess.payout_config_version,
            payout_basis: sess.payout_basis,
            colour_stake: sess.colour_stake,
            digit_stake: sess.digit_stake,
            status: "PENDING".to_string(),
            actual_digit: None,
            actual_color: None,
            colour_outcome: "PENDING".to_string(),
            digit_outcome: "PENDING".to_string(),
            colour_gross_return: 0.0,
            digit_gross_return: 0.0,
            net_pnl: 0.0,
            bankroll_before: sess.current_bankroll,
            bankroll_after: sess.current_bankroll,
            created_at: now,
            settled_at: None,
        }))
    }

    pub fn settle_paper_sim_position(
        &self,
        actual_round_id: &str,
        digit: i32,
        primary_color: &str,
        is_dual_violet: bool,
        snapshot_id_hint: Option<&str>,
    ) -> Result<Option<crate::models::PaperSimPosition>> {
        let mut conn = self.conn.lock().unwrap();
        let tx = conn.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
        let now = chrono::Utc::now().timestamp_millis();

        let pending_row: Option<(i64, String, String, String, f64, i32, f64, f64, f64, f64, f64, String, String, String, String, String, String, String, i64, i64)> = tx
            .query_row(
                "SELECT id, session_id, snapshot_id, predicted_color, predicted_color_prob,
                        predicted_digit, predicted_digit_prob, prob_red, prob_green,
                        colour_stake, digit_stake, digit_probs_json, conditional_probs_json,
                        model_version, data_snapshot_version, payout_config_version, payout_basis,
                        target_round_id, prediction_ts, created_at
                 FROM paper_sim_positions
                 WHERE status = 'PENDING' AND (target_round_id = ?1 OR (?2 IS NOT NULL AND snapshot_id = ?2))
                 ORDER BY created_at DESC
                 LIMIT 1",
                params![actual_round_id, snapshot_id_hint],
                |r| Ok((
                    r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?,
                    r.get(5)?, r.get(6)?, r.get(7)?, r.get(8)?,
                    r.get(9)?, r.get(10)?, r.get(11)?, r.get(12)?,
                    r.get(13)?, r.get(14)?, r.get(15)?, r.get(16)?,
                    r.get(17)?, r.get(18)?, r.get(19)?,
                )),
            )
            .ok();

        let Some((pos_id, session_id, snapshot_id, pred_col, pred_col_prob, pred_dig, pred_dig_prob, prob_red, prob_green, c_stake, d_stake, d_json, c_json, mod_ver, d_snap_ver, pay_ver, pay_basis, _orig_target, pred_ts, created_at)) = pending_row else {
            tx.commit()?;
            return Ok(None);
        };

        let (cur_bankroll, cur_resv, target_bankroll): (f64, f64, f64) = tx.query_row(
            "SELECT current_bankroll, reserved_bankroll, target_bankroll FROM paper_sim_sessions WHERE id = ?1",
            params![session_id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )?;

        let rules = crate::game_rules::GameRuleConfig::default();
        let c_mult = rules.payout_multiplier_for_color(&pred_col, is_dual_violet);
        let d_mult = rules.digit_mapping.get(&pred_dig).map(|r| r.payout_multiplier).unwrap_or(9.6);

        let c_won = pred_col == primary_color;
        let d_won = pred_dig == digit;
        let c_gross = if c_won { c_stake * c_mult } else { 0.0 };
        let d_gross = if d_won { d_stake * d_mult } else { 0.0 };
        let total_stake = c_stake + d_stake;
        let net_pnl = (c_gross + d_gross) - total_stake;
        let new_bankroll = cur_bankroll + net_pnl;
        let new_resv = (cur_resv - total_stake).max(0.0);
        let actual_color_str = if is_dual_violet {
            format!("{}+VIOLET", primary_color)
        } else {
            primary_color.to_string()
        };

        let next_status = if new_bankroll >= target_bankroll {
            "TARGET_REACHED"
        } else if (new_bankroll - new_resv) < total_stake {
            "INSUFFICIENT_BANKROLL"
        } else {
            "ACTIVE"
        };
        let completed_at = if next_status == "TARGET_REACHED" { Some(now) } else { None };

        tx.execute(
            "UPDATE paper_sim_sessions
             SET current_bankroll = ?1, reserved_bankroll = ?2, status = ?3, updated_at = ?4,
                 completed_at = COALESCE(completed_at, ?5)
             WHERE id = ?6",
            params![new_bankroll, new_resv, next_status, now, completed_at, session_id],
        )?;

        let c_out = if c_won { "WON" } else { "LOST" };
        let d_out = if d_won { "WON" } else { "LOST" };

        tx.execute(
            "UPDATE paper_sim_positions
             SET status = 'SETTLED',
                 target_round_id = ?1,
                 actual_digit = ?2,
                 actual_color = ?3,
                 colour_outcome = ?4,
                 digit_outcome = ?5,
                 colour_gross_return = ?6,
                 digit_gross_return = ?7,
                 net_pnl = ?8,
                 bankroll_before = ?9,
                 bankroll_after = ?10,
                 settled_at = ?11
             WHERE id = ?12 AND status = 'PENDING'",
            params![
                actual_round_id, digit, actual_color_str, c_out, d_out,
                c_gross, d_gross, net_pnl, cur_bankroll, new_bankroll, now, pos_id
            ],
        )?;
        tx.commit()?;

        Ok(Some(crate::models::PaperSimPosition {
            id: pos_id,
            session_id,
            snapshot_id,
            target_round_id: actual_round_id.to_string(),
            prediction_ts: pred_ts,
            predicted_color: pred_col,
            predicted_color_prob: pred_col_prob,
            predicted_digit: pred_dig,
            predicted_digit_prob: pred_dig_prob,
            prob_red,
            prob_green,
            digit_probs_json: d_json,
            conditional_probs_json: c_json,
            model_version: mod_ver,
            data_snapshot_version: d_snap_ver,
            payout_config_version: pay_ver,
            payout_basis: pay_basis,
            colour_stake: c_stake,
            digit_stake: d_stake,
            status: "SETTLED".to_string(),
            actual_digit: Some(digit),
            actual_color: Some(actual_color_str),
            colour_outcome: c_out.to_string(),
            digit_outcome: d_out.to_string(),
            colour_gross_return: c_gross,
            digit_gross_return: d_gross,
            net_pnl,
            bankroll_before: cur_bankroll,
            bankroll_after: new_bankroll,
            created_at,
            settled_at: Some(now),
        }))
    }

    pub fn control_paper_sim_session(&self, action: &str) -> Result<crate::models::PaperSimSession> {
        let mut conn = self.conn.lock().unwrap();
        let sess = Self::get_or_init_paper_sim_session_locked(&mut conn)?;
        let now = chrono::Utc::now().timestamp_millis();

        match action.to_uppercase().as_str() {
            "PAUSE" => {
                if sess.status == "ACTIVE" {
                    conn.execute(
                        "UPDATE paper_sim_sessions SET status = 'PAUSED', updated_at = ?1 WHERE id = ?2",
                        params![now, sess.id],
                    )?;
                }
            }
            "RESUME" => {
                if sess.status == "PAUSED" {
                    let next = if sess.current_bankroll >= sess.target_bankroll {
                        "TARGET_REACHED"
                    } else if sess.available_bankroll < (sess.colour_stake + sess.digit_stake) {
                        "INSUFFICIENT_BANKROLL"
                    } else {
                        "ACTIVE"
                    };
                    conn.execute(
                        "UPDATE paper_sim_sessions SET status = ?1, updated_at = ?2 WHERE id = ?3",
                        params![next, now, sess.id],
                    )?;
                }
            }
            "COMPLETE" => {
                conn.execute(
                    "UPDATE paper_sim_sessions SET status = 'COMPLETED', updated_at = ?1, completed_at = COALESCE(completed_at, ?1) WHERE id = ?2",
                    params![now, sess.id],
                )?;
            }
            "NEW_SESSION" => {
                conn.execute(
                    "UPDATE paper_sim_sessions SET status = 'COMPLETED', updated_at = ?1, completed_at = COALESCE(completed_at, ?1) WHERE id = ?2",
                    params![now, sess.id],
                )?;
                let rules = crate::game_rules::GameRuleConfig::default();
                let new_id = format!("PSIM_{}", now);
                conn.execute(
                    "INSERT INTO paper_sim_sessions (
                        id, status, starting_bankroll, target_bankroll, current_bankroll, reserved_bankroll,
                        colour_stake, digit_stake, payout_config_version, payout_basis, created_at, updated_at, completed_at
                     ) VALUES (?1, 'ACTIVE', 300.0, 1000.0, 300.0, 0.0, 20.0, 10.0, ?2, ?3, ?4, ?4, NULL)",
                    params![new_id, rules.payout_config_version, rules.payout_basis, now],
                )?;
            }
            _ => {}
        }
        Self::get_or_init_paper_sim_session_locked(&mut conn)
    }

    pub fn get_paper_sim_dashboard(&self) -> Result<crate::models::PaperSimDashboard> {
        let mut conn = self.conn.lock().unwrap();
        let sess = Self::get_or_init_paper_sim_session_locked(&mut conn)?;
        let mut stmt = conn.prepare(
            "SELECT id, session_id, snapshot_id, target_round_id, prediction_ts,
                    predicted_color, predicted_color_prob, predicted_digit, predicted_digit_prob,
                    prob_red, prob_green, digit_probs_json, conditional_probs_json,
                    model_version, data_snapshot_version, payout_config_version, payout_basis,
                    colour_stake, digit_stake, status, actual_digit, actual_color,
                    colour_outcome, digit_outcome, colour_gross_return, digit_gross_return,
                    net_pnl, bankroll_before, bankroll_after, created_at, settled_at
             FROM paper_sim_positions
             WHERE session_id = ?1
             ORDER BY created_at DESC, id DESC
             LIMIT 200",
        )?;
        let positions: Vec<crate::models::PaperSimPosition> = stmt
            .query_map(params![sess.id], |r| {
                Ok(crate::models::PaperSimPosition {
                    id: r.get(0)?,
                    session_id: r.get(1)?,
                    snapshot_id: r.get(2)?,
                    target_round_id: r.get(3)?,
                    prediction_ts: r.get(4)?,
                    predicted_color: r.get(5)?,
                    predicted_color_prob: r.get(6)?,
                    predicted_digit: r.get(7)?,
                    predicted_digit_prob: r.get(8)?,
                    prob_red: r.get(9)?,
                    prob_green: r.get(10)?,
                    digit_probs_json: r.get(11)?,
                    conditional_probs_json: r.get(12)?,
                    model_version: r.get(13)?,
                    data_snapshot_version: r.get(14)?,
                    payout_config_version: r.get(15)?,
                    payout_basis: r.get(16)?,
                    colour_stake: r.get(17)?,
                    digit_stake: r.get(18)?,
                    status: r.get(19)?,
                    actual_digit: r.get(20)?,
                    actual_color: r.get(21)?,
                    colour_outcome: r.get(22)?,
                    digit_outcome: r.get(23)?,
                    colour_gross_return: r.get(24)?,
                    digit_gross_return: r.get(25)?,
                    net_pnl: r.get(26)?,
                    bankroll_before: r.get(27)?,
                    bankroll_after: r.get(28)?,
                    created_at: r.get(29)?,
                    settled_at: r.get(30)?,
                })
            })?
            .filter_map(|x| x.ok())
            .collect();

        let mut total_settled = 0usize;
        let mut pending_count = 0usize;
        let mut colour_wins = 0usize;
        let mut colour_losses = 0usize;
        let mut digit_hits = 0usize;
        let mut digit_misses = 0usize;
        let mut total_staked = 0.0f64;
        let mut total_gross = 0.0f64;
        let mut peak = sess.starting_bankroll;
        let mut max_dd = 0.0f64;
        let mut cur_loss_streak = 0usize;
        let mut max_loss_streak = 0usize;

        for p in positions.iter().rev() {
            if p.status == "PENDING" {
                pending_count += 1;
                continue;
            }
            total_settled += 1;
            total_staked += p.colour_stake + p.digit_stake;
            total_gross += p.colour_gross_return + p.digit_gross_return;
            if p.colour_outcome == "WON" { colour_wins += 1; } else { colour_losses += 1; }
            if p.digit_outcome == "WON" { digit_hits += 1; } else { digit_misses += 1; }
            if p.net_pnl < 0.0 {
                cur_loss_streak += 1;
                max_loss_streak = max_loss_streak.max(cur_loss_streak);
            } else {
                cur_loss_streak = 0;
            }
            if p.bankroll_after > peak { peak = p.bankroll_after; }
            max_dd = max_dd.max((peak - p.bankroll_after).max(0.0));
        }

        let cum_pnl = sess.current_bankroll - sess.starting_bankroll;
        let denom = (sess.target_bankroll - sess.starting_bankroll).max(1.0);
        let progress_pct = ((sess.current_bankroll - sess.starting_bankroll) / denom * 100.0).clamp(0.0, 100.0);
        let drawdown_warning = if cur_loss_streak >= 4 || max_dd >= 90.0 {
            Some(format!(
                "DRAWDOWN ALERT: {} consecutive losing rounds (max streak {}, max drawdown ₹{:.0}). Fixed ₹20+₹10 stakes enforced; zero Martingale escalation.",
                cur_loss_streak, max_loss_streak, max_dd
            ))
        } else {
            None
        };

        Ok(crate::models::PaperSimDashboard {
            stats: crate::models::PaperSimStats {
                total_settled,
                pending_count,
                colour_wins,
                colour_losses,
                digit_hits,
                digit_misses,
                combined_pnl: cum_pnl,
                cumulative_pnl: cum_pnl,
                total_staked,
                total_gross_return: total_gross,
                max_drawdown: max_dd,
                current_loss_streak: cur_loss_streak,
                longest_loss_streak: max_loss_streak,
                progress_pct,
                drawdown_warning,
            },
            session: sess,
            positions,
        })
    }

    // Research Memory
    pub fn insert_research_memory(&self, mem: &ResearchMemoryEntry) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT OR REPLACE INTO research_memory (
                id, round_id, memory_type, headline, detail_json, brier_impact, timestamp
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                mem.id,
                mem.round_id,
                mem.memory_type,
                mem.headline,
                mem.detail_json,
                mem.brier_impact,
                mem.timestamp,
            ],
        )?;
        Ok(())
    }

    pub fn get_research_memories(&self, limit: usize) -> Result<Vec<ResearchMemoryEntry>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, round_id, memory_type, headline, detail_json, brier_impact, timestamp
             FROM research_memory
             WHERE round_id NOT IN (SELECT round_id FROM rounds WHERE data_partition != 'LIVE_WEB_OBSERVED')
             ORDER BY timestamp DESC
             LIMIT ?1",
        )?;
        let rows = stmt.query_map(params![limit as i64], |row| {
            Ok(ResearchMemoryEntry {
                id: row.get(0)?,
                round_id: row.get(1)?,
                memory_type: row.get(2)?,
                headline: row.get(3)?,
                detail_json: row.get(4)?,
                brier_impact: row.get(5)?,
                timestamp: row.get(6)?,
            })
        })?;
        let mut list = Vec::new();
        for r in rows {
            list.push(r?);
        }
        Ok(list)
    }

    pub fn count_research_memories(&self) -> Result<usize> {
        let conn = self.conn.lock().unwrap();
        let count: i64 = conn.query_row(
            "SELECT count(*) FROM research_memory
             WHERE round_id NOT IN (SELECT round_id FROM rounds WHERE data_partition != 'LIVE_WEB_OBSERVED')",
            [],
            |r| r.get(0),
        )?;
        Ok(count as usize)
    }

    // Observation Stream Events
    pub fn insert_observation_event(&self, evt: &ObservationSyncEvent) -> Result<i64> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO observation_events (
                source_type, event_name, round_id, observed_countdown, observed_digit,
                observed_color, raw_payload_json, latency_ms, received_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![
                evt.source_type,
                evt.event_name,
                evt.round_id,
                evt.observed_countdown,
                evt.observed_digit,
                evt.observed_color,
                evt.raw_payload_json,
                evt.latency_ms,
                evt.received_at,
            ],
        )?;
        Ok(conn.last_insert_rowid())
    }

    pub fn get_recent_observation_events(&self, limit: usize) -> Result<Vec<ObservationSyncEvent>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, source_type, event_name, round_id, observed_countdown, observed_digit,
                    observed_color, raw_payload_json, latency_ms, received_at
             FROM observation_events
             ORDER BY id DESC
             LIMIT ?1",
        )?;
        let rows = stmt.query_map(params![limit as i64], |row| {
            Ok(ObservationSyncEvent {
                id: Some(row.get(0)?),
                source_type: row.get(1)?,
                event_name: row.get(2)?,
                round_id: row.get(3)?,
                observed_countdown: row.get(4)?,
                observed_digit: row.get(5)?,
                observed_color: row.get(6)?,
                raw_payload_json: row.get(7)?,
                latency_ms: row.get(8)?,
                received_at: row.get(9)?,
            })
        })?;
        let mut list = Vec::new();
        for r in rows {
            list.push(r?);
        }
        Ok(list)
    }

    // Connection Telemetry
    pub fn get_latest_connection_telemetry(&self) -> Result<Option<ConnectionTelemetry>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT connection_state, target_url, active_source, last_event_ts,
                    measured_round_duration_secs, status_notes, updated_at
             FROM connection_telemetry
             ORDER BY id DESC
             LIMIT 1",
        )?;
        let mut rows = stmt.query_map([], |row| {
            Ok(ConnectionTelemetry {
                connection_state: row.get(0)?,
                target_url: row.get(1)?,
                active_source: row.get(2)?,
                last_event_ts: row.get(3)?,
                measured_round_duration_secs: row.get(4)?,
                status_notes: row.get(5)?,
                updated_at: row.get(6)?,
            })
        })?;
        if let Some(r) = rows.next() {
            Ok(Some(r?))
        } else {
            Ok(None)
        }
    }

    pub fn upsert_connection_telemetry(&self, t: &ConnectionTelemetry) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO connection_telemetry (
                connection_state, target_url, active_source, last_event_ts,
                measured_round_duration_secs, status_notes, updated_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                t.connection_state,
                t.target_url,
                t.active_source,
                t.last_event_ts,
                t.measured_round_duration_secs,
                t.status_notes,
                t.updated_at,
            ],
        )?;
        Ok(())
    }

    /// Compute empirical average interval (in seconds) between consecutive settled LIVE_WEB_OBSERVED rounds.
    /// Returns None if fewer than 2 consecutive live round timestamps exist (never fabricates 30.0s).
    pub fn get_measured_round_duration_secs(&self) -> Option<f64> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn
            .prepare(
                "SELECT COALESCE(result_ts, observation_ts) as ts
                 FROM rounds
                 WHERE data_partition = 'LIVE_WEB_OBSERVED'
                   AND (result_ts IS NOT NULL OR observation_ts > 0)
                 ORDER BY round_id DESC
                 LIMIT 20",
            )
            .ok()?;
        let timestamps: Vec<i64> = stmt
            .query_map([], |row| row.get(0))
            .ok()?
            .filter_map(|r| r.ok())
            .collect();
        if timestamps.len() < 2 {
            return None;
        }
        let mut deltas = Vec::new();
        for w in timestamps.windows(2) {
            let diff_ms = w[0] - w[1];
            if diff_ms >= 3_000 && diff_ms <= 120_000 {
                deltas.push(diff_ms as f64 / 1000.0);
            }
        }
        if deltas.is_empty() {
            None
        } else {
            Some(deltas.iter().sum::<f64>() / deltas.len() as f64)
        }
    }

    fn seed_initial_evidence_if_empty(&self) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let ev_count: i64 = conn.query_row("SELECT count(*) FROM evidence_records", [], |r| r.get(0))?;
        if ev_count > 0 {
            return Ok(());
        }
        drop(conn);

        // Add authenticated REA evidence record (Zero synthetic game rounds inserted)
        let rea_capture_json = r#"{
            "rea_version": "6.7.0",
            "observation_target": "https://indian.1xbet.com/en/slots/game/101345/color-prediction",
            "tls_version": "TLS 1.3",
            "cdn_provider": "Cloudflare",
            "cf_ray_sample": "a623927cb9f69073-MAA",
            "framework": "Vue 3 Host Application (__V3_HOST_APP__)",
            "client_status": "unauthenticated_guest (session: false)",
            "adblock_detection": "/sys-static/shared-assets/check-ob.js",
            "game_launcher": "Session Token Iframe Gateway",
            "outcome_origin": "Strictly Server-Side Push (WebSocket/SSE)",
            "client_manipulation_susceptibility": "NONE (Server validates all balance mutations)"
        }"#;

        let ev = EvidenceCapture {
            id: "REA-CAP-20261129-01".to_string(),
            target_url: "https://indian.1xbet.com/en/slots/game/101345/color-prediction".to_string(),
            capture_type: "rea-bundle-inspection".to_string(),
            captured_at: chrono::Utc::now().timestamp_millis(),
            raw_evidence_json: rea_capture_json.to_string(),
            extracted_summary: "REA 6.7.0 captured public landing bundle. Cloudflare CDN edge observed. Client is unauthenticated Vue 3 host. Game engine runs in isolated server-mediated iframe.".to_string(),
            hash_sha256: hex::encode(Sha256::digest(rea_capture_json.as_bytes())),
        };
        self.insert_evidence(&ev)?;

        Ok(())
    }

    // ==========================================
    // OpenRouter Multi-Agent Intelligence & 20-Min Learning CRUD
    // ==========================================

    pub fn get_ai_model_registry(&self) -> Result<Vec<crate::models::AiModelRegistryRow>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, provider, model_id, display_name, agent_assignment_json,
                    enabled, last_successful_request, latency_ms,
                    prompt_tokens, completion_tokens, reasoning_tokens, total_tokens,
                    error_count, rate_limit_status, config_version
             FROM ai_model_registry
             ORDER BY id ASC",
        )?;
        let rows = stmt.query_map([], |r| {
            let agents_json: String = r.get(4)?;
            let agents: Vec<String> = serde_json::from_str(&agents_json).unwrap_or_default();
            let enabled_i: i64 = r.get(5)?;
            Ok(crate::models::AiModelRegistryRow {
                id: r.get(0)?,
                provider: r.get(1)?,
                model_id: r.get(2)?,
                display_name: r.get(3)?,
                agent_assignment: agents,
                enabled: enabled_i != 0,
                last_successful_request: r.get(6)?,
                latency_ms: r.get(7)?,
                prompt_tokens: r.get(8)?,
                completion_tokens: r.get(9)?,
                reasoning_tokens: r.get(10)?,
                total_tokens: r.get(11)?,
                error_count: r.get(12)?,
                rate_limit_status: r.get(13)?,
                config_version: r.get(14)?,
            })
        })?;
        rows.collect()
    }

    pub fn update_ai_model_metrics(
        &self,
        model_id: &str,
        ok: bool,
        latency_ms: i64,
        prompt_tokens: i64,
        completion_tokens: i64,
        reasoning_tokens: i64,
        rate_limit_status: &str,
    ) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        let total = prompt_tokens + completion_tokens;
        if ok {
            conn.execute(
                "UPDATE ai_model_registry
                 SET last_successful_request = ?1,
                     latency_ms = ?2,
                     prompt_tokens = prompt_tokens + ?3,
                     completion_tokens = completion_tokens + ?4,
                     reasoning_tokens = reasoning_tokens + ?5,
                     total_tokens = total_tokens + ?6,
                     rate_limit_status = ?7,
                     enabled = 1
                 WHERE model_id = ?8",
                params![now, latency_ms, prompt_tokens, completion_tokens, reasoning_tokens, total, rate_limit_status, model_id],
            )?;
        } else {
            conn.execute(
                "UPDATE ai_model_registry
                 SET error_count = error_count + 1,
                     rate_limit_status = ?1
                 WHERE model_id = ?2",
                params![rate_limit_status, model_id],
            )?;
        }
        Ok(())
    }

    pub fn get_latest_learning_session(&self) -> Result<Option<crate::models::LearningSessionRecord>> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        let row = conn
            .query_row(
                "SELECT id, operating_mode, status, started_at, target_duration_secs, completed_at,
                        starting_obs_count, new_obs_count, new_obs_ids_json, data_interruptions,
                        agents_completed_json, unresolved_hypotheses_json, learning_report_summary
                 FROM openrouter_learning_sessions
                 ORDER BY started_at DESC
                 LIMIT 1",
                [],
                |r| {
                    let started_at: i64 = r.get(3)?;
                    let target_secs: i64 = r.get(4)?;
                    let completed_at: Option<i64> = r.get(5)?;
                    let end_ref = completed_at.unwrap_or(now);
                    let elapsed = ((end_ref - started_at) / 1000).max(0);
                    let remaining = (target_secs - elapsed).max(0);
                    let ids_json: String = r.get(8)?;
                    let agents_json: String = r.get(10)?;
                    let hyp_json: String = r.get(11)?;
                    Ok(crate::models::LearningSessionRecord {
                        id: r.get(0)?,
                        operating_mode: r.get(1)?,
                        status: r.get(2)?,
                        started_at,
                        target_duration_secs: target_secs,
                        elapsed_secs: elapsed,
                        remaining_secs: remaining,
                        completed_at,
                        starting_obs_count: r.get::<_, i64>(6)? as usize,
                        new_obs_count: r.get::<_, i64>(7)? as usize,
                        new_obs_ids: serde_json::from_str(&ids_json).unwrap_or_default(),
                        data_interruptions: r.get(9)?,
                        agents_completed: serde_json::from_str(&agents_json).unwrap_or_default(),
                        unresolved_hypotheses: serde_json::from_str(&hyp_json).unwrap_or_default(),
                        learning_report_summary: r.get(12)?,
                    })
                },
            )
            .ok();
        Ok(row)
    }

    pub fn start_learning_session(
        &self,
        starting_obs_count: usize,
        target_duration_secs: i64,
    ) -> Result<crate::models::LearningSessionRecord> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        conn.execute(
            "UPDATE openrouter_learning_sessions SET status = 'COMPLETED', completed_at = COALESCE(completed_at, ?1) WHERE status = 'ACTIVE'",
            params![now],
        )?;
        let id = format!("LEARN_{}", now);
        let target = target_duration_secs.max(1);
        conn.execute(
            "INSERT INTO openrouter_learning_sessions (
                id, operating_mode, status, started_at, target_duration_secs,
                starting_obs_count, new_obs_count, new_obs_ids_json,
                data_interruptions, agents_completed_json, unresolved_hypotheses_json
             ) VALUES (?1, 'OPENROUTER_LEARNING_PHASE', 'ACTIVE', ?2, ?3, ?4, 0, '[]', 0, '[]', '[]')",
            params![id, now, target, starting_obs_count as i64],
        )?;
        drop(conn);
        Ok(self.get_latest_learning_session()?.unwrap())
    }

    pub fn record_learning_observation(&self, round_id: &str, agent_role: Option<&str>) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let row: Option<(String, String, String)> = conn
            .query_row(
                "SELECT id, new_obs_ids_json, agents_completed_json
                 FROM openrouter_learning_sessions
                 WHERE status = 'ACTIVE' AND operating_mode = 'OPENROUTER_LEARNING_PHASE'
                 ORDER BY started_at DESC
                 LIMIT 1",
                [],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .ok();

        if let Some((sess_id, ids_json, agents_json)) = row {
            let mut ids: Vec<String> = serde_json::from_str(&ids_json).unwrap_or_default();
            if !ids.iter().any(|x| x == round_id) {
                ids.push(round_id.to_string());
            }
            let mut agents: Vec<String> = serde_json::from_str(&agents_json).unwrap_or_default();
            if let Some(role) = agent_role {
                if !agents.iter().any(|x| x == role) {
                    agents.push(role.to_string());
                }
            }
            conn.execute(
                "UPDATE openrouter_learning_sessions
                 SET new_obs_count = ?1,
                     new_obs_ids_json = ?2,
                     agents_completed_json = ?3
                 WHERE id = ?4",
                params![
                    ids.len() as i64,
                    serde_json::to_string(&ids).unwrap_or_else(|_| "[]".to_string()),
                    serde_json::to_string(&agents).unwrap_or_else(|_| "[]".to_string()),
                    sess_id
                ],
            )?;
        }
        Ok(())
    }

    pub fn complete_learning_session(&self, summary: &str, force: bool) -> Result<Option<crate::models::LearningSessionRecord>> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        let row: Option<(String, i64, i64)> = conn
            .query_row(
                "SELECT id, started_at, target_duration_secs
                 FROM openrouter_learning_sessions
                 WHERE status = 'ACTIVE' AND operating_mode = 'OPENROUTER_LEARNING_PHASE'
                 ORDER BY started_at DESC
                 LIMIT 1",
                [],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .ok();

        if let Some((id, started_at, target_secs)) = row {
            let elapsed = ((now - started_at) / 1000).max(0);
            if force || elapsed >= target_secs {
                conn.execute(
                    "UPDATE openrouter_learning_sessions
                     SET operating_mode = 'OPENROUTER_CONTINUOUS_PREDICTION_MODE',
                         status = 'COMPLETED',
                         completed_at = ?1,
                         learning_report_summary = ?2
                     WHERE id = ?3",
                    params![now, summary, id],
                )?;
            }
        }
        drop(conn);
        self.get_latest_learning_session()
    }

    pub fn insert_openrouter_research_memory(&self, row: &crate::models::OpenRouterResearchMemoryRow) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO openrouter_research_memory (
                session_id, target_round_id, snapshot_version, agent_role,
                findings_json, hypotheses_json, rejected_hypotheses_json,
                evidence_refs_json, alternative_explanations_json,
                recommended_tests_json, validation_verdict, limitations_json, created_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
            params![
                row.session_id,
                row.target_round_id,
                row.snapshot_version,
                row.agent_role,
                serde_json::to_string(&row.findings).unwrap_or_else(|_| "[]".to_string()),
                serde_json::to_string(&row.hypotheses).unwrap_or_else(|_| "[]".to_string()),
                serde_json::to_string(&row.rejected_hypotheses).unwrap_or_else(|_| "[]".to_string()),
                serde_json::to_string(&row.evidence_refs).unwrap_or_else(|_| "[]".to_string()),
                serde_json::to_string(&row.alternative_explanations).unwrap_or_else(|_| "[]".to_string()),
                serde_json::to_string(&row.recommended_tests).unwrap_or_else(|_| "[]".to_string()),
                row.validation_verdict,
                serde_json::to_string(&row.limitations).unwrap_or_else(|_| "[]".to_string()),
                row.created_at
            ],
        )?;
        Ok(())
    }

    pub fn get_openrouter_research_memory(&self, limit: usize) -> Result<Vec<crate::models::OpenRouterResearchMemoryRow>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, session_id, target_round_id, snapshot_version, agent_role,
                    findings_json, hypotheses_json, rejected_hypotheses_json,
                    evidence_refs_json, alternative_explanations_json,
                    recommended_tests_json, validation_verdict, limitations_json, created_at
             FROM openrouter_research_memory
             ORDER BY created_at DESC, id DESC
             LIMIT ?1",
        )?;
        let rows = stmt.query_map(params![limit as i64], |r| {
            Ok(crate::models::OpenRouterResearchMemoryRow {
                id: r.get(0)?,
                session_id: r.get(1)?,
                target_round_id: r.get(2)?,
                snapshot_version: r.get(3)?,
                agent_role: r.get(4)?,
                findings: serde_json::from_str(&r.get::<_, String>(5)?).unwrap_or_default(),
                hypotheses: serde_json::from_str(&r.get::<_, String>(6)?).unwrap_or_default(),
                rejected_hypotheses: serde_json::from_str(&r.get::<_, String>(7)?).unwrap_or_default(),
                evidence_refs: serde_json::from_str(&r.get::<_, String>(8)?).unwrap_or_default(),
                alternative_explanations: serde_json::from_str(&r.get::<_, String>(9)?).unwrap_or_default(),
                recommended_tests: serde_json::from_str(&r.get::<_, String>(10)?).unwrap_or_default(),
                validation_verdict: r.get(11)?,
                limitations: serde_json::from_str(&r.get::<_, String>(12)?).unwrap_or_default(),
                created_at: r.get(13)?,
            })
        })?;
        rows.collect()
    }

    pub fn upsert_ai_validation_record(&self, rec: &crate::models::AiValidationRecord) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO openrouter_ai_validations (
                snapshot_id, target_round_id, input_snapshot_version, model_id,
                primary_verdict, primary_findings_json, challenger_verdict, challenger_findings_json,
                final_verdict, disagreement_with_rust, role_separated_notice,
                latency_ms, prompt_tokens, completion_tokens, reasoning_tokens, created_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)
             ON CONFLICT(snapshot_id) DO UPDATE SET
                challenger_verdict = COALESCE(excluded.challenger_verdict, openrouter_ai_validations.challenger_verdict),
                challenger_findings_json = CASE WHEN excluded.challenger_findings_json != '[]' THEN excluded.challenger_findings_json ELSE openrouter_ai_validations.challenger_findings_json END,
                final_verdict = excluded.final_verdict,
                disagreement_with_rust = excluded.disagreement_with_rust,
                latency_ms = openrouter_ai_validations.latency_ms + excluded.latency_ms,
                prompt_tokens = openrouter_ai_validations.prompt_tokens + excluded.prompt_tokens,
                completion_tokens = openrouter_ai_validations.completion_tokens + excluded.completion_tokens,
                reasoning_tokens = openrouter_ai_validations.reasoning_tokens + excluded.reasoning_tokens",
            params![
                rec.snapshot_id,
                rec.target_round_id,
                rec.input_snapshot_version,
                rec.model_id,
                rec.primary_verdict,
                serde_json::to_string(&rec.primary_findings).unwrap_or_else(|_| "[]".to_string()),
                rec.challenger_verdict,
                serde_json::to_string(&rec.challenger_findings).unwrap_or_else(|_| "[]".to_string()),
                rec.final_verdict,
                if rec.disagreement_with_rust { 1_i64 } else { 0_i64 },
                rec.role_separated_notice,
                rec.latency_ms,
                rec.prompt_tokens,
                rec.completion_tokens,
                rec.reasoning_tokens,
                rec.created_at
            ],
        )?;
        Ok(())
    }

    pub fn get_recent_ai_validations(&self, limit: usize) -> Result<Vec<crate::models::AiValidationRecord>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, snapshot_id, target_round_id, input_snapshot_version, model_id,
                    primary_verdict, primary_findings_json, challenger_verdict, challenger_findings_json,
                    final_verdict, disagreement_with_rust, role_separated_notice,
                    latency_ms, prompt_tokens, completion_tokens, reasoning_tokens, created_at
             FROM openrouter_ai_validations
             ORDER BY created_at DESC, id DESC
             LIMIT ?1",
        )?;
        let rows = stmt.query_map(params![limit as i64], |r| {
            Ok(crate::models::AiValidationRecord {
                id: r.get(0)?,
                snapshot_id: r.get(1)?,
                target_round_id: r.get(2)?,
                input_snapshot_version: r.get(3)?,
                model_id: r.get(4)?,
                primary_verdict: r.get(5)?,
                primary_findings: serde_json::from_str(&r.get::<_, String>(6)?).unwrap_or_default(),
                challenger_verdict: r.get(7)?,
                challenger_findings: serde_json::from_str(&r.get::<_, String>(8)?).unwrap_or_default(),
                final_verdict: r.get(9)?,
                disagreement_with_rust: r.get::<_, i64>(10)? != 0,
                role_separated_notice: r.get(11)?,
                latency_ms: r.get(12)?,
                prompt_tokens: r.get(13)?,
                completion_tokens: r.get(14)?,
                reasoning_tokens: r.get(15)?,
                created_at: r.get(16)?,
            })
        })?;
        rows.collect()
    }

    pub fn log_self_healing_issue(
        &self,
        issue_type: &str,
        severity: &str,
        details: &str,
        investigation_summary: Option<&str>,
        candidate_fix: Option<&str>,
    ) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        // Avoid spamming identical open issues within 60 seconds
        let recent_dup: bool = conn.query_row(
            "SELECT EXISTS(SELECT 1 FROM openrouter_self_healing_log WHERE issue_type = ?1 AND resolved = 0 AND created_at >= ?2)",
            params![issue_type, now - 60_000],
            |r| r.get(0),
        )?;
        if recent_dup {
            return Ok(());
        }
        conn.execute(
            "INSERT INTO openrouter_self_healing_log (
                issue_type, severity, details, investigation_summary, candidate_fix, verification_status, resolved, created_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, 'LOGGED', 0, ?6)",
            params![issue_type, severity, details, investigation_summary, candidate_fix, now],
        )?;
        Ok(())
    }

    pub fn get_self_healing_issues(&self, limit: usize) -> Result<Vec<crate::models::SelfHealingIssueRecord>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, issue_type, severity, details, investigation_summary, candidate_fix, verification_status, resolved, created_at
             FROM openrouter_self_healing_log
             ORDER BY created_at DESC, id DESC
             LIMIT ?1",
        )?;
        let rows = stmt.query_map(params![limit as i64], |r| {
            Ok(crate::models::SelfHealingIssueRecord {
                id: r.get(0)?,
                issue_type: r.get(1)?,
                severity: r.get(2)?,
                details: r.get(3)?,
                investigation_summary: r.get(4)?,
                candidate_fix: r.get(5)?,
                verification_status: r.get(6)?,
                resolved: r.get::<_, i64>(7)? != 0,
                created_at: r.get(8)?,
            })
        })?;
        rows.collect()
    }

    // ==========================================
    // Native Gemini Subagent Live Monitor Reports
    // ==========================================

    pub fn insert_agent_monitor_report(
        &self,
        req: &crate::models::SubmitAgentMonitorReportRequest,
    ) -> std::result::Result<crate::models::AgentMonitorReport, String> {
        let conn = self.conn.lock().unwrap();
        let dup: bool = conn
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM agent_monitor_reports WHERE monitor_id = ?1 AND target_round_id = ?2 AND state_sequence_number = ?3)",
                params![req.monitor_id, req.target_round_id, req.state_sequence_number],
                |r| r.get(0),
            )
            .map_err(|e| e.to_string())?;
        if dup {
            return Err("DUPLICATE_REPORT".to_string());
        }

        let now = chrono::Utc::now().timestamp_millis();
        let agent_status = req
            .agent_status
            .clone()
            .unwrap_or_else(|| "REPORTING".to_string());
        let current_task = req
            .current_task
            .clone()
            .unwrap_or_else(|| format!("Evaluating target #{}", req.target_round_id));
        let data_quality = req
            .data_quality
            .clone()
            .unwrap_or_else(|| "VERIFIED".to_string());

        conn.execute(
            "INSERT INTO agent_monitor_reports (
                monitor_id, agent_status, current_task, target_round_id, latest_settled_round_id,
                state_sequence_number, data_snapshot_version, analysis_timestamp,
                leading_colour, colour_probability_source, leading_digit, digit_probability_source,
                research_verdict, streak_analysis_json, sequence_analysis_json,
                model_disagreement_json, findings_json, warnings_json, evidence_references_json,
                data_quality, created_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21)",
            params![
                req.monitor_id,
                agent_status,
                current_task,
                req.target_round_id,
                req.latest_settled_round_id,
                req.state_sequence_number,
                req.data_snapshot_version,
                req.analysis_timestamp,
                req.leading_colour,
                req.colour_probability_source,
                req.leading_digit,
                req.digit_probability_source,
                req.research_verdict,
                serde_json::to_string(&req.streak_analysis).unwrap_or_else(|_| "{}".to_string()),
                serde_json::to_string(&req.sequence_analysis).unwrap_or_else(|_| "{}".to_string()),
                serde_json::to_string(&req.model_disagreement).unwrap_or_else(|_| "[]".to_string()),
                serde_json::to_string(&req.findings).unwrap_or_else(|_| "[]".to_string()),
                serde_json::to_string(&req.warnings).unwrap_or_else(|_| "[]".to_string()),
                serde_json::to_string(&req.evidence_references).unwrap_or_else(|_| "[]".to_string()),
                data_quality,
                now
            ],
        )
        .map_err(|e| e.to_string())?;

        let id = conn.last_insert_rowid();
        Ok(crate::models::AgentMonitorReport {
            id,
            monitor_id: req.monitor_id.clone(),
            agent_status,
            current_task,
            target_round_id: req.target_round_id.clone(),
            latest_settled_round_id: req.latest_settled_round_id.clone(),
            state_sequence_number: req.state_sequence_number,
            data_snapshot_version: req.data_snapshot_version.clone(),
            analysis_timestamp: req.analysis_timestamp,
            leading_colour: req.leading_colour.clone(),
            colour_probability_source: req.colour_probability_source.clone(),
            leading_digit: req.leading_digit,
            digit_probability_source: req.digit_probability_source.clone(),
            research_verdict: req.research_verdict.clone(),
            streak_analysis: req.streak_analysis.clone(),
            sequence_analysis: req.sequence_analysis.clone(),
            model_disagreement: req.model_disagreement.clone(),
            findings: req.findings.clone(),
            warnings: req.warnings.clone(),
            evidence_references: req.evidence_references.clone(),
            data_quality,
            created_at: now,
        })
    }

    pub fn get_agent_monitor_dashboard(
        &self,
        limit: usize,
    ) -> Result<crate::models::AgentMonitorDashboard> {
        let conn = self.conn.lock().unwrap();
        let total_reports: i64 = conn.query_row(
            "SELECT COUNT(*) FROM agent_monitor_reports",
            [],
            |r| r.get(0),
        )?;
        let mut stmt = conn.prepare(
            "SELECT id, monitor_id, agent_status, current_task, target_round_id, latest_settled_round_id,
                    state_sequence_number, data_snapshot_version, analysis_timestamp,
                    leading_colour, colour_probability_source, leading_digit, digit_probability_source,
                    research_verdict, streak_analysis_json, sequence_analysis_json,
                    model_disagreement_json, findings_json, warnings_json, evidence_references_json,
                    data_quality, created_at
             FROM agent_monitor_reports
             ORDER BY created_at DESC, id DESC
             LIMIT ?1",
        )?;
        let rows = stmt.query_map(params![limit as i64], |r| {
            Ok(crate::models::AgentMonitorReport {
                id: r.get(0)?,
                monitor_id: r.get(1)?,
                agent_status: r.get(2)?,
                current_task: r.get(3)?,
                target_round_id: r.get(4)?,
                latest_settled_round_id: r.get(5)?,
                state_sequence_number: r.get(6)?,
                data_snapshot_version: r.get(7)?,
                analysis_timestamp: r.get(8)?,
                leading_colour: r.get(9)?,
                colour_probability_source: r.get(10)?,
                leading_digit: r.get(11)?,
                digit_probability_source: r.get(12)?,
                research_verdict: r.get(13)?,
                streak_analysis: serde_json::from_str(&r.get::<_, String>(14)?).unwrap_or_else(|_| serde_json::json!({})),
                sequence_analysis: serde_json::from_str(&r.get::<_, String>(15)?).unwrap_or_else(|_| serde_json::json!({})),
                model_disagreement: serde_json::from_str(&r.get::<_, String>(16)?).unwrap_or_default(),
                findings: serde_json::from_str(&r.get::<_, String>(17)?).unwrap_or_default(),
                warnings: serde_json::from_str(&r.get::<_, String>(18)?).unwrap_or_default(),
                evidence_references: serde_json::from_str(&r.get::<_, String>(19)?).unwrap_or_default(),
                data_quality: r.get(20)?,
                created_at: r.get(21)?,
            })
        })?;
        let recent_reports: Vec<crate::models::AgentMonitorReport> = rows.collect::<Result<Vec<_>>>()?;
        let latest_report = recent_reports.first().cloned();
        let now = chrono::Utc::now().timestamp_millis();
        let last_updated_age_secs = latest_report
            .as_ref()
            .map(|rep| ((now - rep.created_at) / 1000).max(0));
        let is_live_online = latest_report
            .as_ref()
            .map(|rep| {
                rep.agent_status != "STOPPED"
                    && rep.agent_status != "DISCONNECTED"
                    && last_updated_age_secs.unwrap_or(999) <= 180
            })
            .unwrap_or(false);
        let effective_status = if let Some(ref rep) = latest_report {
            if rep.agent_status == "STOPPED" || rep.agent_status == "DISCONNECTED" {
                rep.agent_status.clone()
            } else if is_live_online {
                rep.agent_status.clone()
            } else {
                "MONITOR_OFFLINE".to_string()
            }
        } else {
            "MONITOR_OFFLINE".to_string()
        };

        Ok(crate::models::AgentMonitorDashboard {
            effective_status,
            is_live_online,
            last_updated_age_secs,
            total_reports: total_reports as usize,
            latest_report,
            recent_reports,
        })
    }

    // ==========================================
    // 1-2 Hour Dry-Run Research Session CRUD
    // ==========================================

    pub fn start_dry_run_session(&self, duration_minutes: i64) -> Result<crate::models::DryRunSessionReport> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        conn.execute(
            "UPDATE dry_run_sessions SET status = 'STOPPED', completed_at = COALESCE(completed_at, ?1) WHERE status = 'ACTIVE'",
            params![now],
        )?;
        let obs_cnt: i64 = conn.query_row(
            "SELECT COUNT(*) FROM rounds WHERE data_partition = 'LIVE_WEB_OBSERVED'",
            [],
            |r| r.get(0),
        )?;
        let snap_cnt: i64 = conn.query_row(
            "SELECT COUNT(*) FROM prediction_snapshots",
            [],
            |r| r.get(0),
        )?;
        let mins = duration_minutes.clamp(60, 120);
        let id = format!("DRYRUN_{}", now);
        conn.execute(
            "INSERT INTO dry_run_sessions (
                id, status, started_at, target_duration_secs, starting_obs_count, starting_snapshot_count
             ) VALUES (?1, 'ACTIVE', ?2, ?3, ?4, ?5)",
            params![id, now, mins * 60, obs_cnt, snap_cnt],
        )?;
        drop(conn);
        Ok(self.get_dry_run_status()?.unwrap())
    }

    pub fn control_dry_run_session(&self, action: &str, duration_minutes: Option<i64>) -> Result<Option<crate::models::DryRunSessionReport>> {
        match action.to_uppercase().as_str() {
            "START" => Ok(Some(self.start_dry_run_session(duration_minutes.unwrap_or(120))?)),
            "STOP" | "COMPLETE" => {
                let conn = self.conn.lock().unwrap();
                let now = chrono::Utc::now().timestamp_millis();
                let new_status = if action.eq_ignore_ascii_case("COMPLETE") { "COMPLETED" } else { "STOPPED" };
                conn.execute(
                    "UPDATE dry_run_sessions SET status = ?1, completed_at = COALESCE(completed_at, ?2) WHERE status = 'ACTIVE'",
                    params![new_status, now],
                )?;
                drop(conn);
                self.get_dry_run_status()
            }
            _ => self.get_dry_run_status(),
        }
    }

    pub fn record_dry_run_telemetry(&self, latency_ms: Option<i64>, is_dup: bool, is_bg: bool) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let lat = latency_ms.unwrap_or(0).clamp(0, 60_000);
        let lat_inc = if latency_ms.is_some() { 1_i64 } else { 0_i64 };
        let dup_inc = if is_dup { 1_i64 } else { 0_i64 };
        let bg_inc = if is_bg { 1_i64 } else { 0_i64 };
        conn.execute(
            "UPDATE dry_run_sessions
             SET duplicate_events_count = duplicate_events_count + ?1,
                 latency_sum_ms = latency_sum_ms + ?2,
                 latency_count = latency_count + ?3,
                 max_latency_ms = MAX(max_latency_ms, ?2),
                 background_events_count = background_events_count + ?4
             WHERE status = 'ACTIVE'",
            params![dup_inc, lat, lat_inc, bg_inc],
        )?;
        Ok(())
    }

    pub fn get_dry_run_status(&self) -> Result<Option<crate::models::DryRunSessionReport>> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        let row: Option<(String, String, i64, i64, Option<i64>, i64, i64, i64, i64, i64, i64, i64)> = conn
            .query_row(
                "SELECT id, status, started_at, target_duration_secs, completed_at,
                        starting_obs_count, starting_snapshot_count, duplicate_events_count,
                        latency_sum_ms, latency_count, max_latency_ms, background_events_count
                 FROM dry_run_sessions
                 ORDER BY started_at DESC
                 LIMIT 1",
                [],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?, r.get(7)?, r.get(8)?, r.get(9)?, r.get(10)?, r.get(11)?)),
            )
            .ok();

        let Some((id, mut status, started_at, target_secs, mut completed_at, _start_obs, _start_snap, dup_cnt, lat_sum, lat_cnt, max_lat, bg_cnt)) = row else {
            return Ok(None);
        };

        let end_ref = completed_at.unwrap_or(now);
        let elapsed_secs = ((end_ref - started_at) / 1000).max(0);
        if status == "ACTIVE" && elapsed_secs >= target_secs {
            status = "COMPLETED".to_string();
            completed_at = Some(now);
            let _ = conn.execute(
                "UPDATE dry_run_sessions SET status = 'COMPLETED', completed_at = ?1 WHERE id = ?2",
                params![now, id],
            );
        }
        let remaining_secs = (target_secs - elapsed_secs).max(0);

        let verified_obs_collected = conn.query_row(
            "SELECT COUNT(*) FROM rounds WHERE data_partition = 'LIVE_WEB_OBSERVED' AND observation_ts >= ?1",
            params![started_at],
            |r| r.get::<_, i64>(0),
        )? as usize;

        let mut stmt = conn.prepare(
            "SELECT status, leading_color, actual_color, predicted_digit, actual_digit, digit_outcome
             FROM prediction_snapshots
             WHERE creation_ts >= ?1",
        )?;
        let snap_rows = stmt.query_map(params![started_at], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, Option<String>>(2)?,
                r.get::<_, Option<i32>>(3)?,
                r.get::<_, Option<i32>>(4)?,
                r.get::<_, Option<String>>(5)?,
            ))
        })?;
        let mut pred_gen = 0usize;
        let mut pred_settled = 0usize;
        let mut col_ok = 0usize;
        let mut col_tot = 0usize;
        let mut dig_top1 = 0usize;
        let mut dig_top3 = 0usize;
        let mut dig_tot = 0usize;
        for sr in snap_rows.flatten() {
            pred_gen += 1;
            if sr.0 == "SETTLED" {
                pred_settled += 1;
                if let Some(ref ac) = sr.2 {
                    if sr.1 == "RED" || sr.1 == "GREEN" {
                        col_tot += 1;
                        if ac.contains(&sr.1) { col_ok += 1; }
                    }
                }
                if let (Some(pd), Some(ad)) = (sr.3, sr.4) {
                    dig_tot += 1;
                    if pd == ad { dig_top1 += 1; }
                    if pd == ad || sr.5.as_deref() == Some("TOP3_HIT") {
                        dig_top3 += 1;
                    }
                }
            }
        }

        let wilson = |k: usize, n: usize| -> (f64, f64) {
            if n == 0 { return (0.0, 1.0); }
            let z = 1.96f64;
            let p = k as f64 / n as f64;
            let nf = n as f64;
            let d = 1.0 + z * z / nf;
            let c = (p + z * z / (2.0 * nf)) / d;
            let h = (z * ((p * (1.0 - p) + z * z / (4.0 * nf)) / nf).sqrt()) / d;
            ((c - h).max(0.0), (c + h).min(1.0))
        };

        let (c_lo, c_hi) = wilson(col_ok, col_tot);
        let (d_lo, d_hi) = wilson(dig_top1, dig_tot);
        let expected_rounds = ((elapsed_secs.max(22) as f64) / 21.5).round().max(1.0);
        let completeness = ((verified_obs_collected as f64 / expected_rounds) * 100.0).min(100.0);
        let missing_est = (expected_rounds as usize).saturating_sub(verified_obs_collected);
        let avg_lat = if lat_cnt > 0 { lat_sum as f64 / lat_cnt as f64 } else { 0.0 };

        let mut notes = vec![
            format!("Collected {} verified live rounds over {}s (completeness ~{:.1}%).", verified_obs_collected, elapsed_secs, completeness),
            format!("Recorded {} background-tab events and {} duplicate event rejections.", bg_cnt, dup_cnt),
        ];
        if missing_est > 5 && elapsed_secs > 120 {
            notes.push(format!("Estimated {} round gaps detected (tab sleep, network pause, or inactive session).", missing_est));
        }

        Ok(Some(crate::models::DryRunSessionReport {
            id,
            status,
            started_at,
            target_duration_secs: target_secs,
            elapsed_secs,
            remaining_secs,
            completed_at,
            verified_obs_collected,
            predictions_generated: pred_gen,
            predictions_settled: pred_settled,
            data_completeness_pct: completeness,
            duplicate_events_count: dup_cnt,
            missing_rounds_estimated: missing_est,
            avg_ingestion_latency_ms: avg_lat,
            max_ingestion_latency_ms: max_lat,
            background_tab_events: bg_cnt,
            feed_uptime_pct: completeness,
            colour_accuracy: if col_tot > 0 { col_ok as f64 / col_tot as f64 } else { 0.0 },
            colour_ci_lower: c_lo,
            colour_ci_upper: c_hi,
            digit_top1_accuracy: if dig_tot > 0 { dig_top1 as f64 / dig_tot as f64 } else { 0.0 },
            digit_top3_accuracy: if dig_tot > 0 { dig_top3 as f64 / dig_tot as f64 } else { 0.0 },
            digit_ci_lower: d_lo,
            digit_ci_upper: d_hi,
            baseline_colour_acc: 0.50,
            baseline_digit_acc: 0.10,
            disclaimer: "This 1-2 hour dry-run validates data-pipeline reliability and system integrity, NOT predictive edge.".to_string(),
            identified_notes: notes,
            recommended_improvements: vec![
                "Keep Chrome power-saving / tab-discard disabled on the authorized 1xBet tab during dry-run sessions.".to_string(),
                "Evaluate long-horizon (>=500 rounds) prospective Brier Skill Score before promoting any model parameter changes.".to_string(),
            ],
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_database_initialization_and_migrations() {
        let db = Database::new(":memory:").expect("Failed to initialize in-memory database");
        // Fresh production DB must start empty (NO fake live rounds seeded!)
        let initial_live = db.get_rounds(10, 0, false).expect("Failed to get rounds");
        assert!(initial_live.is_empty(), "Fresh DB must contain 0 synthetic rounds in live partition");

        // Verified live-bridge round appears in LIVE_WEB_OBSERVED
        let live_round = Round {
            round_id: "TEST_LIVE_001".to_string(),
            game_profile_id: "DEFAULT_CP_V1".to_string(),
            digit: Some(4),
            primary_color: "RED".to_string(),
            secondary_color: None,
            color_display: "RED".to_string(),
            observation_ts: 1000,
            result_ts: Some(1010),
            source_id: "1xbet-live-bridge".to_string(),
            evidence_ref: "sha256:live".to_string(),
            verification_status: "LIVE_WEB_OBSERVED".to_string(),
            server_seed_hash: None,
            server_seed: None,
            client_seed: None,
            created_at: 1000,
        };
        db.insert_round(&live_round, "Verified bridge observation", "1xbet-live-bridge").unwrap();
        let rounds = db.get_rounds(10, 0, false).expect("Failed to get rounds");
        assert_eq!(rounds.len(), 1);
    }

    #[test]
    fn test_duplicate_round_rejection() {
        let db = Database::new(":memory:").expect("Failed to initialize in-memory database");
        let sample = Round {
            round_id: "TEST_ROUND_999".to_string(),
            game_profile_id: "DEFAULT_CP_V1".to_string(),
            digit: Some(7),
            primary_color: "GREEN".to_string(),
            secondary_color: None,
            color_display: "GREEN".to_string(),
            observation_ts: 1000,
            result_ts: Some(1028),
            source_id: "test".to_string(),
            evidence_ref: "ref".to_string(),
            verification_status: "verified".to_string(),
            server_seed_hash: None,
            server_seed: None,
            client_seed: None,
            created_at: 1000,
        };

        let first = db.insert_round(&sample, "First insert", "TEST").unwrap();
        assert!(first, "First insertion should succeed");

        let second = db.insert_round(&sample, "Duplicate insert", "TEST").unwrap();
        assert!(!second, "Duplicate round_id insertion must be rejected");
    }

    #[test]
    fn test_chroma_2_prediction_lifecycle_and_memory() {
        let db = Database::new(":memory:").expect("Failed to initialize in-memory database");
        let round_id = "2026112999999";
        let now = chrono::Utc::now().timestamp_millis();

        // 1. Freeze prediction snapshot
        let snap = PredictionSnapshot {
            id: format!("PRED_{}", round_id),
            target_round_id: round_id.to_string(),
            creation_ts: now,
            data_snapshot_id: "SNAP_DATA_INIT".to_string(),
            max_observed_round_id: "2026112900010".to_string(),
            model_version: "BAYES_DIRICHLET_V2.0_EMPIRICAL".to_string(),
            digit_probabilities_json: "[]".to_string(),
            color_indicators_json: "[]".to_string(),
            baseline_probabilities_json: "{}".to_string(),
            leading_color: "GREEN".to_string(),
            leading_prob: 0.52,
            status: "PENDING".to_string(),
            actual_digit: None,
            actual_color: None,
            evaluated_outcome: None,
            brier_loss: None,
            log_loss: None,
            error_diagnosis: None,
            evaluation_ts: None,
            created_at: now,
            predicted_digit: Some(7),
            predicted_digit_prob: Some(0.14),
            predicted_top3_digits_json: Some("[7,1,9]".to_string()),
            digit_outcome: None,
            digit_brier_loss: None,
            digit_log_loss: None,
            evidence_window: Some(10),
            streak_context: Some("GREEN x2".to_string()),
            detected_pattern: Some("RG".to_string()),
            research_status: Some("NO_VALIDATED_PREDICTIVE_SIGNAL".to_string()),
            combined_outcome: None,
        };

        db.insert_prediction_snapshot(&snap).expect("Insert prediction snapshot failed");

        let pending = db.get_pending_prediction_for_round(round_id).expect("Fetch pending failed");
        assert!(pending.is_some(), "Pending prediction must exist");
        assert_eq!(pending.unwrap().leading_color, "GREEN");

        // 2. Reconcile and settle prediction
        let settled = db.reconcile_and_settle_prediction(
            round_id,
            7,
            "GREEN",
            "CORRECT",
            0.23,
            0.65,
            "Forecast aligned with outcome GREEN",
        ).expect("Settlement failed");
        assert!(settled, "Settlement should update 1 row");

        // Verify settled state
        let pending_after = db.get_pending_prediction_for_round(round_id).expect("Fetch pending failed");
        assert!(pending_after.is_none(), "Pending prediction should now be resolved");

        // 3. Insert and retrieve research memory
        let mem = ResearchMemoryEntry {
            id: format!("MEM_{}", round_id),
            round_id: round_id.to_string(),
            memory_type: "SUCCESS_ANALYSIS".to_string(),
            headline: "Test Settle Success".to_string(),
            detail_json: "{\"test\": true}".to_string(),
            brier_impact: Some(0.23),
            timestamp: now,
        };
        db.insert_research_memory(&mem).expect("Insert memory failed");

        let memories = db.get_research_memories(10).expect("Fetch memories failed");
        assert_eq!(memories.len(), 1);
        assert_eq!(memories[0].headline, "Test Settle Success");
    }
}
