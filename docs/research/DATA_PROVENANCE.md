# Data Provenance & Ingestion Standards

## 1. Provenance Integrity Rules

* **Immutable Observation Timestamps:** Observation timestamps are captured locally at the moment of packet receipt, independent of server claims.
* **Non-Destructive Corrections:** If an observation is disputed or amended (e.g., verifying a missed digit from a screen recording), the previous state is preserved in `audit_logs` along with a mandatory scientific reason and auditor ID.
* **Strict Deduplication:** Ingestion requests with identical `round_id` values are rejected immediately with HTTP 409 Conflict.
* **Separation of Raw vs Normalized:** Raw JSON/HAR network captures are retained in `evidence_records`, completely decoupled from the normalized `rounds` SQL table.
