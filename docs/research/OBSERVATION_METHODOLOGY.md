# Observation Methodology & CDP Network Inspection

## 1. Loopback CDP Observation Pipeline

Chroma Intelligence utilizes Chrome DevTools Protocol (CDP) through the official REA command line suite (`rea-agents 6.7.0`).

### Configuration
* **Browser Endpoint:** Local loopback `http://127.0.0.1:9222`
* **Target Isolation:** Uses dedicated browser profile with cookies and local storage cleared prior to each session.
* **Network Logging:** Collects passive HTTP/HTTPS response headers, WebSocket frame timestamps, and DOM mutation records.

### 2. Observable Round Transitions
1. **$T = 0\text{s}$ (Round Announcement):**
   * Server pushes new `round_id` and pre-commitment hash string.
   * Client renders countdown ring and updates DOM labels.
2. **$T = 25\text{s}$ (Betting Cutoff):**
   * Client switches button states to disabled.
   * Backend rejects any bet packet timestamped past $T+25\text{s}$.
3. **$T = 30\text{s}$ (Result Settle):**
   * Server reveals random seed and broadcasts outcome digit (0–9).
   * Animation plays and balances are credited.
