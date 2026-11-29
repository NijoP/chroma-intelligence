# Database Migration Protocol

## Migration Architecture
Migrations are stored as versioned SQL scripts in `backend/migrations/` and executed sequentially at application startup.

### Active Migrations
* **`001_initial_schema.sql`**: Creates the 14 core entities (`game_profiles`, `rounds`, `round_observations`, `evidence_records`, `observation_sessions`, `historical_imports`, `statistical_runs`, `model_versions`, `model_predictions`, `model_evaluations`, `paper_predictions`, `paper_settlements`, `audit_logs`, `system_events`).
* **`002_seed_fixtures.sql`**: Seeds default game rules configuration (`DEFAULT_CP_V1`), baseline model versions, and initial session metadata.

### Adding a Migration
1. Create `backend/migrations/00X_description.sql`.
2. Add migration execution block to `Database::run_migrations()` in `backend/src/db.rs`.
3. Increment version check in `schema_migrations`.
