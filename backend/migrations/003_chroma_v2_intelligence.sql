-- Migration 003: Chroma Intelligence 2.0 Autonomous Sync, Prediction Lifecycle & Adaptive Memory

-- 1. Prediction Snapshots (Immutable pre-reveal forecast ledger)
CREATE TABLE IF NOT EXISTS prediction_snapshots (
    id TEXT PRIMARY KEY,
    target_round_id TEXT NOT NULL,
    creation_ts INTEGER NOT NULL,
    data_snapshot_id TEXT NOT NULL,
    max_observed_round_id TEXT NOT NULL,
    model_version TEXT NOT NULL,
    digit_probabilities_json TEXT NOT NULL,
    color_indicators_json TEXT NOT NULL,
    baseline_probabilities_json TEXT NOT NULL,
    leading_color TEXT NOT NULL,
    leading_prob REAL NOT NULL,
    status TEXT NOT NULL, -- 'PENDING', 'SETTLED', 'INVALIDATED'
    actual_digit INTEGER,
    actual_color TEXT,
    evaluated_outcome TEXT, -- 'CORRECT', 'INCORRECT'
    brier_loss REAL,
    log_loss REAL,
    error_diagnosis TEXT,
    evaluation_ts INTEGER,
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pred_target ON prediction_snapshots(target_round_id);
CREATE INDEX IF NOT EXISTS idx_pred_status ON prediction_snapshots(status);

-- 2. Research Memory (Persistent learning, diagnosis, hypotheses & calibration history)
CREATE TABLE IF NOT EXISTS research_memory (
    id TEXT PRIMARY KEY,
    round_id TEXT NOT NULL,
    memory_type TEXT NOT NULL, -- 'FAILURE_DIAGNOSIS', 'SUCCESS_ANALYSIS', 'REGIME_SHIFT', 'CALIBRATION_UPDATE', 'DATA_QUALITY_INCIDENT'
    headline TEXT NOT NULL,
    detail_json TEXT NOT NULL,
    brier_impact REAL,
    timestamp INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memory_ts ON research_memory(timestamp);

-- 3. Live Observation Stream (Normalized incoming browser bridge & CDP events)
CREATE TABLE IF NOT EXISTS observation_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_type TEXT NOT NULL, -- 'BROWSER_BRIDGE', 'CDP_LOOPBACK', 'HISTORICAL_IMPORT', 'SYNTHETIC_TEST'
    event_name TEXT NOT NULL, -- 'ROUND_ANNOUNCED', 'COUNTDOWN_TICK', 'BETTING_LOCKED', 'RESULT_REVEALED', 'ROUND_SETTLED'
    round_id TEXT NOT NULL,
    observed_countdown INTEGER,
    observed_digit INTEGER,
    observed_color TEXT,
    raw_payload_json TEXT,
    latency_ms INTEGER,
    received_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_obs_round ON observation_events(round_id);

-- 4. Connection State Tracking
CREATE TABLE IF NOT EXISTS connection_telemetry (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    connection_state TEXT NOT NULL, -- 'CONNECTED', 'SYNCING', 'STALE_DATA', 'DISCONNECTED', 'AUTHENTICATION_REQUIRED', 'OBSERVATION_BLOCKED', 'UNKNOWN_SOURCE_STATE'
    target_url TEXT NOT NULL,
    active_source TEXT NOT NULL,
    last_event_ts INTEGER NOT NULL,
    measured_round_duration_secs REAL,
    status_notes TEXT,
    updated_at INTEGER NOT NULL
);
