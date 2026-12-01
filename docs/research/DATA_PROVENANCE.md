# Data Provenance & Ingestion Standards

## 1. Provenance Integrity Rules

* **Immutable Observation Timestamps:** Observation timestamps are captured locally at the moment of packet receipt, independent of server claims.
* **Non-Destructive Corrections:** If an observation is disputed or amended (e.g., verifying a missed digit from a screen recording), the previous state is preserved in `audit_logs` along with a mandatory scientific reason and auditor ID.
* **Strict Deduplication:** Ingestion requests with identical `round_id` values are rejected immediately with HTTP 409 Conflict.
* **Separation of Raw vs Normalized:** Raw JSON/HAR network captures are retained in `evidence_records`, completely decoupled from the normalized `rounds` SQL table.

## 2. Strict Partitioning & Origin Verification (Post-Release Audit)

* **Data Partitions (`data_partition`):** Every row in `rounds` is strictly isolated into one of four partitions:
  * `LIVE_WEB_OBSERVED`: Populated exclusively by `/api/observation/sync` when HTTPS origin verification succeeds against `indian.1xbet.com` or `1x-bet-indian.com` (`source_id` = `1xbet-live-bridge` or `verified-live-bridge`).
  * `MANUALLY_IMPORTED`: User-submitted API/CSV/JSON imports (`/api/rounds`, `/api/import/json`, `/api/import/csv`). Excluded from live forecast and live telemetry queries.
  * `SIMULATED_TEST`: Isolated test fixtures only. Never queried by production operational endpoints.
  * `UNKNOWN_QUARANTINE`: Default partition for unclassified, legacy unverified, or caller-submitted `/api/rounds/observe` records. Excluded from all research, statistics, and forecast pipelines.
* **RFC 3986 URI Origin Enforcement:** `verify_origin` parses origins via `axum::http::Uri`, requires HTTPS (`port` 443 or omitted), rejects `localhost`/`127.0.0.1`/`[::1]`, blocks `@` userinfo injection and query/path spoofing, and verifies `href` host consistency.
