-- Migration 002: Seed Standard Game Profile & Model Registry

INSERT OR IGNORE INTO game_profiles (id, provider, game_name, version, color_rules_json, evidence_ref, created_at)
VALUES (
    'DEFAULT_CP_V1',
    'Standard iGaming Provider',
    'Color Prediction Standard',
    '1.0.0',
    '{"0":["RED","VIOLET"],"1":["GREEN"],"2":["RED"],"3":["GREEN"],"4":["RED"],"5":["GREEN","VIOLET"],"6":["RED"],"7":["GREEN"],"8":["RED"],"9":["GREEN"]}',
    'REF-DOC-1XBET-CP-101345',
    1795973000000
);

INSERT OR IGNORE INTO model_versions (id, model_name, version, description, parameters_json, created_at)
VALUES 
(
    'BASELINE_NULL',
    'Reference Null Hypothesis (Uniform Prior)',
    '1.0.0',
    'Benchmark null model. Prior: P(Red)=0.45, P(Green)=0.45, P(Violet)=0.10. Represents memoryless independent outcomes.',
    '{"prior_red":0.45,"prior_green":0.45,"prior_violet":0.10}',
    1795973000000
),
(
    'EMPIRICAL_FREQ',
    'Empirical Marginal Frequency Model',
    '1.0.0',
    'Estimates probabilities from chronological cumulative training observations.',
    '{"smoothing":1.0}',
    1795973000000
),
(
    'BAYESIAN_CATEGORICAL',
    'Bayesian Dirichlet-Multinomial Model',
    '1.0.0',
    'Bayesian updating with symmetric Dirichlet prior alpha = (1, 1, 1).',
    '{"prior_alpha":[1.0, 1.0, 1.0]}',
    1795973000000
),
(
    'MARKOV_FIRST_ORDER',
    '1st-Order Markov State Transition Model',
    '1.0.0',
    'Conditional transition estimator P(Color_t+1 | Color_t) derived from 1st-order state counts.',
    '{"lag":1}',
    1795973000000
),
(
    'HEURISTIC_STREAK_REVERSION',
    'Heuristic Streak Reversion (Gambler''s Fallacy)',
    '1.0.0',
    'Simulates bettor assumption that persistent runs increase probability of alternating color.',
    '{"streak_threshold":2}',
    1795973000000
);

INSERT OR IGNORE INTO observation_sessions (id, target_url, started_at, ended_at, status, user_agent, notes)
VALUES (
    'OBS-SESSION-20261129-01',
    'https://indian.1xbet.com/en/slots/game/101345/color-prediction',
    1795973000000,
    1795977000000,
    'COMPLETED',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    'Authorized public observation baseline using REA 6.7.0 loopback CDP profile.'
);
