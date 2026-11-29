# REST API & WebSocket Specification

## Base URL: `http://127.0.0.1:3001`

### Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health, version, and local isolation status. |
| `GET` | `/api/rounds` | Query rounds with `limit`, `offset`, and `asc` sorting. |
| `POST` | `/api/rounds` | Ingest a new round with duplicate verification. |
| `PUT` | `/api/rounds/:id` | Correct an existing round (mandatory audit reason required). |
| `GET` | `/api/stats` | Full statistical battery (frequencies, runs test, $\chi^2$, Markov, ACF). |
| `GET` | `/api/stats/models` | Chronological holdout evaluation of candidate models vs baseline. |
| `GET` | `/api/audit` | Query append-only audit trail entries. |
| `GET` | `/api/evidence` | List captured REA evidence records. |
| `POST` | `/api/evidence` | Store a new REA evidence record. |
| `POST` | `/api/fairness/verify` | Verify SHA-256 pre-image and HMAC-SHA256 derived outcome. |
| `GET` | `/api/paper-bets` | Query paper simulation bet ledger. |
| `POST` | `/api/paper-bets` | Log a hypothetical paper prediction. |
| `GET` | `/api/game-profiles` | Query active versioned game rules configuration. |
| `POST` | `/api/import/json` | Bulk ingest rounds from JSON payload. |
| `POST` | `/api/import/csv` | Bulk ingest rounds from CSV text. |
| `WS` | `/ws` | Bidirectional WebSocket stream for countdown ticks and round reveals. |

### WebSocket Protocol Messages

#### 1. Inbound Broadcast: Countdown Tick
```json
{
  "event_type": "TICK_COUNTDOWN",
  "payload": {
    "round_id": "2026112900122",
    "seconds_remaining": 14,
    "phase": "BETTING_OPEN"
  },
  "timestamp": 1795977123456
}
```

#### 2. Inbound Broadcast: Round Settlement
```json
{
  "event_type": "ROUND_REVEAL",
  "payload": {
    "round": {
      "round_id": "2026112900122",
      "digit": 7,
      "primary_color": "GREEN",
      "secondary_color": null,
      "color_display": "GREEN",
      "verification_status": "verified"
    },
    "phase": "ROUND_SETTLED"
  },
  "timestamp": 1795977138000
}
```
