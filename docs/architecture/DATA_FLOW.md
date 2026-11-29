# Data Flow Architecture

## Project Chroma Intelligence v1.0

### 1. Ingestion Pipeline

```
[ REA CDP Observer / CSV / JSON ]
               |
               v
     Input Sanitization
  (Format & Nonce Check)
               |
               v
     Duplicate Check (SELECT 1 FROM rounds WHERE round_id = ?)
        |             |
     (Exists)      (New)
        |             |
        v             v
     Reject       Derive Colors (via GameRuleConfig)
                  Generate Cryptographic Checksum
                  Store in `rounds` table
                  Record Append-Only Event in `audit_logs`
                      |
                      v
            Broadcast to Live WebSocket (/ws)
                      |
                      v
            Trigger Reactive Analytics Recomputation
```

### 2. Analytical Data Flow

1. **State Observation:**
   * A round is ingested with a unique `round_id`, optional digit $0..9$, observed colors, and timestamp.
2. **Deterministic Derivation:**
   * If a digit is supplied, `GameRuleConfig` deterministically derives the primary color (Red or Green), secondary indicator (Violet for 0 and 5), and formatted display string.
3. **Audit Ledger:**
   * An append-only entry is committed to `audit_logs` containing the exact JSON payload, actor, reason, and UNIX millisecond timestamp.
4. **WebSocket Fanout:**
   * `AppState.broadcast_tx` distributes the `ROUND_REVEAL` or `TICK_COUNTDOWN` message to all active WebSocket browser tabs.
5. **Statistical Re-evaluation:**
   * When queried via `/api/stats`, the engine performs sequential chronological passes to compute Wilson intervals, Markov transition matrices, Wald-Wolfowitz runs statistics, and out-of-sample Brier scores.
