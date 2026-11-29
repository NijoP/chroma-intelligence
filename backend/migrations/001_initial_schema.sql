-- Migration 001: Comprehensive Information Architecture
-- Project Chroma Intelligence Master Specification v1.0

CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    applied_at INTEGER NOT NULL,
    description TEXT NOT NULL
);

-- 1. Game Profiles (Versioned rules, regional configurations, evidence provenance)
CREATE TABLE IF NOT EXISTS game_profiles (
    id TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    game_name TEXT NOT NULL,
    version TEXT NOT NULL,
    color_rules_json TEXT NOT NULL,
    evidence_ref TEXT NOT NULL,
    created_at INTEGER NOT NULL
);

-- 2. Rounds (Normalized historical game results)
CREATE TABLE IF NOT EXISTS rounds (
    round_id TEXT PRIMARY KEY,
    game_profile_id TEXT NOT NULL DEFAULT 'DEFAULT_CP_V1',
    digit INTEGER,
    primary_color TEXT NOT NULL,
    secondary_color TEXT,
    color_display TEXT NOT NULL,
    observation_ts INTEGER NOT NULL,
    result_ts INTEGER,
    source_id TEXT NOT NULL,
    evidence_ref TEXT NOT NULL,
    verification_status TEXT NOT NULL, -- 'verified', 'unverified', 'disputed'
    server_seed_hash TEXT,
    server_seed TEXT,
    client_seed TEXT,
    created_at INTEGER NOT NULL,
    FOREIGN KEY(game_profile_id) REFERENCES game_profiles(id)
);
CREATE INDEX IF NOT EXISTS idx_rounds_ts ON rounds(observation_ts);
CREATE INDEX IF NOT EXISTS idx_rounds_digit ON rounds(digit);

-- 3. Round Observations (Raw observational stream from sessions/CDP)
CREATE TABLE IF NOT EXISTS round_observations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    round_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    observed_digit INTEGER,
    observed_color TEXT NOT NULL,
    raw_payload TEXT,
    capture_ts INTEGER NOT NULL,
    FOREIGN KEY(round_id) REFERENCES rounds(round_id)
);

-- 4. Evidence Records (Authenticated REA bundles, CDP captures, HAR files)
CREATE TABLE IF NOT EXISTS evidence_records (
    id TEXT PRIMARY KEY,
    target_url TEXT NOT NULL,
    capture_type TEXT NOT NULL, -- 'rea-bundle', 'cdp-session', 'network-har', 'manual-report'
    captured_at INTEGER NOT NULL,
    raw_evidence_json TEXT NOT NULL,
    extracted_summary TEXT NOT NULL,
    hash_sha256 TEXT NOT NULL
);

-- 5. Observation Sessions (REA / CDP observation runs)
CREATE TABLE IF NOT EXISTS observation_sessions (
    id TEXT PRIMARY KEY,
    target_url TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    ended_at INTEGER,
    status TEXT NOT NULL, -- 'ACTIVE', 'COMPLETED', 'INTERRUPTED'
    user_agent TEXT,
    notes TEXT
);

-- 6. Historical Imports (Batch CSV/JSON ingestion tracker)
CREATE TABLE IF NOT EXISTS historical_imports (
    id TEXT PRIMARY KEY,
    source_type TEXT NOT NULL, -- 'CSV', 'JSON', 'REA_EXPORT', 'MANUAL'
    file_name TEXT NOT NULL,
    imported_at INTEGER NOT NULL,
    record_count INTEGER NOT NULL,
    duplicate_count INTEGER NOT NULL,
    reason TEXT NOT NULL,
    checksum_sha256 TEXT NOT NULL
);

-- 7. Statistical Runs (Persisted analytical batteries)
CREATE TABLE IF NOT EXISTS statistical_runs (
    id TEXT PRIMARY KEY,
    executed_at INTEGER NOT NULL,
    sample_size INTEGER NOT NULL,
    metrics_json TEXT NOT NULL,
    randomness_status TEXT NOT NULL
);

-- 8. Model Versions (Registered candidate algorithms)
CREATE TABLE IF NOT EXISTS model_versions (
    id TEXT PRIMARY KEY,
    model_name TEXT NOT NULL,
    version TEXT NOT NULL,
    description TEXT NOT NULL,
    parameters_json TEXT NOT NULL,
    created_at INTEGER NOT NULL
);

-- 9. Model Predictions (Pre-round experimental probability distributions)
CREATE TABLE IF NOT EXISTS model_predictions (
    id TEXT PRIMARY KEY,
    model_id TEXT NOT NULL,
    target_round_id TEXT NOT NULL,
    prob_red REAL NOT NULL,
    prob_green REAL NOT NULL,
    prob_violet REAL NOT NULL,
    predicted_target TEXT NOT NULL,
    confidence_interval_json TEXT,
    created_at INTEGER NOT NULL,
    FOREIGN KEY(model_id) REFERENCES model_versions(id)
);

-- 10. Model Evaluations (Chronological holdout performance metrics)
CREATE TABLE IF NOT EXISTS model_evaluations (
    id TEXT PRIMARY KEY,
    model_id TEXT NOT NULL,
    evaluation_ts INTEGER NOT NULL,
    train_size INTEGER NOT NULL,
    test_size INTEGER NOT NULL,
    brier_score REAL NOT NULL,
    log_loss REAL NOT NULL,
    accuracy REAL NOT NULL,
    brier_skill_score REAL NOT NULL,
    p_value REAL NOT NULL,
    validation_state TEXT NOT NULL, -- 'NO_VALIDATED_PREDICTIVE_SIGNAL', 'EXPERIMENTALLY_VALIDATED', 'UNDERPERFORMING_BASELINE'
    FOREIGN KEY(model_id) REFERENCES model_versions(id)
);

-- 11. Paper Predictions (Hypothetical simulated bets before outcome)
CREATE TABLE IF NOT EXISTS paper_predictions (
    id TEXT PRIMARY KEY,
    round_id TEXT NOT NULL,
    model_name TEXT NOT NULL,
    prediction_target TEXT NOT NULL,
    stake_amount REAL NOT NULL,
    odds REAL NOT NULL,
    predicted_at INTEGER NOT NULL,
    status TEXT NOT NULL -- 'PENDING', 'SETTLED'
);

-- 12. Paper Settlements (Simulation ledger PnL & drawdowns)
CREATE TABLE IF NOT EXISTS paper_settlements (
    id TEXT PRIMARY KEY,
    prediction_id TEXT NOT NULL,
    settled_round_id TEXT NOT NULL,
    outcome TEXT NOT NULL, -- 'WON', 'LOST'
    pnl REAL NOT NULL,
    bankroll_after REAL NOT NULL,
    settled_at INTEGER NOT NULL,
    FOREIGN KEY(prediction_id) REFERENCES paper_predictions(id)
);

-- 13. Audit Logs (Append-only mutation history)
CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type TEXT NOT NULL, -- 'ROUND', 'GAME_PROFILE', 'MODEL', 'IMPORT'
    entity_id TEXT NOT NULL,
    action TEXT NOT NULL, -- 'INSERT', 'UPDATE', 'CORRECTION', 'IMPORT'
    previous_val TEXT,
    new_val TEXT NOT NULL,
    reason TEXT NOT NULL,
    timestamp INTEGER NOT NULL,
    actor TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);

-- 14. System Events (Operational health, WS events, errors)
CREATE TABLE IF NOT EXISTS system_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL, -- 'INFO', 'WARN', 'ERROR', 'CRITICAL'
    payload_json TEXT NOT NULL,
    timestamp INTEGER NOT NULL
);
