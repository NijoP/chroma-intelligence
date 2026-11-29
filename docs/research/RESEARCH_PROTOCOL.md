# Scientific Research Protocol & Ethical Boundaries

## 1. Ethical & Legal Guardrails

* **Zero Real-Money Wagering:** The research team, software agents, and automated tools are strictly forbidden from placing real-currency bets or depositing funds into gaming platforms.
* **No Authentication Bypass:** All application investigations operate purely on publicly exposed endpoints and unauthenticated guest sessions.
* **No Access Control Tampering:** The system respects Cloudflare edge firewalls and rate limits, refusing any credential harvesting or CAPTCHA bypass scripts.
* **Non-Interference with Live Infrastructure:** REA and automated observers act strictly as passive monitors, never injecting frames or modifying transactional network requests.

## 2. Research Protocol Lifecycle

1. **Passive Capture:** Inspect page bundle, headers, and WebSocket transport layer via loopback CDP.
2. **Provenance Sealing:** Store raw JSON capture bundles and compute SHA-256 digest before extraction.
3. **Hypothesis Formulation:** Specify testable statistical null hypotheses prior to empirical data analysis.
4. **Holdout Evaluation:** Enforce chronological time-series splitting for all predictive models.
5. **Epistemological Classification:** Explicitly categorize all conclusions into Direct Observations, Supported Conclusions, Inferences, or Unknowns.
