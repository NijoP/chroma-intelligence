# Database Design & Schema Specification

## Project Chroma Intelligence v1.0

### 1. Overview
The database layer uses embedded SQLite 3 managed by `rusqlite` with versioned migration tracking.

### 2. Entity Relational Model

```
+-------------------+       +-----------------------+       +---------------------+
|   game_profiles   | 1---* |        rounds         | 1---* | round_observations  |
+-------------------+       +-----------------------+       +---------------------+
                                        | 1
                                        |
                                        *
                            +-----------------------+
                            |      audit_logs       |
                            +-----------------------+

+--------------------+       +-----------------------+
|  evidence_records  |       | observation_sessions  |
+--------------------+       +-----------------------+

+--------------------+       +-----------------------+
|   model_versions   | 1---* |   model_predictions   |
+--------------------+       +-----------------------+
          | 1
          |
          *
+--------------------+       +-----------------------+       +--------------------+
|  model_evaluations |       |   paper_predictions   | 1---1 |  paper_settlements |
+--------------------+       +-----------------------+       +--------------------+
```

### 3. Entity Dictionary

1. **`game_profiles`**: Versioned definitions of color-to-number mappings and regional payout profiles.
2. **`rounds`**: Normalized historical round outcomes with primary/secondary colors and seed commitments.
3. **`round_observations`**: Granular raw network payloads captured per session.
4. **`evidence_records`**: Authenticated REA bundle exports and CDP trace summaries.
5. **`observation_sessions`**: Metadata regarding observer sessions and user-agent environments.
6. **`historical_imports`**: Ingestion ledger for bulk CSV and JSON file imports.
7. **`statistical_runs`**: Persisted analytical runs and battery outputs.
8. **`model_versions`**: Registered candidate prediction algorithms and parameter definitions.
9. **`model_predictions`**: Pre-round predicted probability vectors.
10. **`model_evaluations`**: Chronological holdout out-of-sample metrics (Brier score, Log Loss, Skill score).
11. **`paper_predictions`**: Hypothetical simulation stakes logged before result reveal.
12. **`paper_settlements`**: Settlement outcomes, PnL calculations, and virtual bankroll balances.
13. **`audit_logs`**: Immutable audit records for every database insert and correction.
14. **`system_events`**: Operational warnings, service lifecycle transitions, and diagnostic logs.
