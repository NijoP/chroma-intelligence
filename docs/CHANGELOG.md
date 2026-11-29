# Changelog

All notable changes to Project Chroma Intelligence are documented in this file.

## [1.1.0] - 2026-11-30

### Added
- **Next Colour Intelligence (Module NC):** Dedicated forecasting terminal calculating pre-reveal probability distributions over digits $0..9$ and overlapping color indicators.
- **Overlapping Indicator Measure Space:** Mathematically rigorous modeling showing $P(\text{Red}) + P(\text{Green}) + P(\text{Violet}) = 120\%$, formalizing the dual nature of Violet on digits 0 and 5 and preventing improper $100\%$ normalization.
- **Tri-State Research Gate:** Formal classification into `GREEN: VALIDATED EXPERIMENTAL MODEL` ($\text{BSS} > 0.05, p < 0.05$), `YELLOW: RESEARCH IN PROGRESS` ($N < 50$), and `GREY: NO VALIDATED PREDICTIVE SIGNAL` (Fail-closed default).
- **Immutable Pre-Reveal Snapshot Engine:** SHA-256 fingerprinting of model predictions prior to round reveals to prevent post-hoc evaluation bias.
- **Paper Prediction & Scoring Ledger:** Tracking pre-reveal predictions against observed settlement outcomes with Brier score and discrete log-loss.
- **Live Observation Telemetry:** Implemented `/api/observation/status` and `/api/rounds/observe` with explicit connection states (`CONNECTED`, `DISCONNECTED`, `OBSERVATION UNAVAILABLE: SESSION TOKEN BOUNDARY`).
- **Interactive 10-Digit Distribution Chart:** Highlighting dual Violet indicator digits (0, 5) and comparing empirical probabilities against the 10.0% uniform baseline.

## [1.0.0] - 2026-11-29

### Added
- **Game Rules Engine:** Versioned mapping of digits $0..9$ to primary (Red/Green) and secondary (Violet) indicators.
- **Statistical Analytics:** Pearson $\chi^2$ uniformity test, Wald-Wolfowitz runs test for randomness, Wilson score 95% confidence intervals, autocorrelation ACF, and 1st-order Markov transition matrices.
- **Model Research Lab:** Chronological holdout validation comparing candidate algorithms against a memoryless uniform null benchmark. Enforced fail-closed state: `NO VALIDATED PREDICTIVE SIGNAL`.
- **Fairness Verification:** Interactive cryptographic validator for SHA-256 pre-images and HMAC-SHA256 derived numbers.
- **REA Investigation Explorer:** Integrated capture dossier from `rea-agents 6.7.0` covering `indian.1xbet.com` Vue 3 host architecture and Cloudflare edge proxies.
- **Data Integrity & Audit:** Immutable SQLite audit logging and sequential gap detection.
- **Dashboard UI:** Full institutional React 19 + TypeScript + Vite + Tailwind CSS dashboard with 10 interactive modules.
