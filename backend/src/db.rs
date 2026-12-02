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
