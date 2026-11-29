# Observation Methodology & CDP Network Inspection

## 1. Loopback CDP Observation Pipeline

Chroma Intelligence interfaces with the Chrome DevTools Protocol (CDP) via the official REA command line suite (`rea-agents 6.7.0`).

### Configuration & Isolation Rules
* **Browser Endpoint:** Local loopback `http://127.0.0.1:9222`
* **Target Profile:** Dedicated browser profile with cookies and local storage cleared prior to inspection.
* **Network Logging:** Collects passive HTTP/HTTPS response headers, WebSocket frame structures, and DOM mutation events without session tampering or real-money automation.

---

## 2. Connection States & Operational Telemetry

The observation subsystem reports one of three distinct connection states:

| Connection State | Definition | Trigger Condition |
|---|---|---|
| **`CONNECTED`** | Active live observation | CDP session attached, frame metadata streams continuously, round ticks received in real-time. |
| **`DISCONNECTED`** | Local bridge inactive | Chrome instance terminated or loopback port `9222` closed. |
| **`OBSERVATION UNAVAILABLE`** | Target authentication / session boundary | Public guest landing page loads unauthenticated Vue 3 host (`<div id="__V3_HOST_APP__">`). The inner slot game canvas requires a server-mediated session token handshake. In accordance with zero-credential and non-monetary ethical guidelines, automated login is not attempted. |

---

## 3. Observable Round Transitions

1. **$T = 0\text{s}$ (Round Announcement & Pre-Commitment):**
   * Server pushes new `round_id` and pre-commitment hash.
   * Client renders countdown ring and updates DOM labels.
2. **$T = 25\text{s}$ (Betting Cutoff):**
   * Client switches button states to disabled (`BETTING_LOCKED`).
   * Prediction snapshot is immutably frozen.
3. **$T = 30\text{s}$ (Result Settle & Reveal):**
   * Server reveals outcome digit ($0 \dots 9$) and server entropy seed.
   * Animation settles and client balances update.
   * Frozen prediction is scored against the revealed digit.
