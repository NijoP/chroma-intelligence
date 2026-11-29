# Changelog

All notable changes to Project Chroma Intelligence are documented in this file.

## [1.2.0] - 2026-11-30

### Added
- **Walk-Forward Cross-Validation Engine:** Chronological expanding-window validation evaluating candidate algorithms on 159 out-of-sample historical rounds without data leakage.
- **80% Accuracy Target Research Audit:** Comprehensive investigation proving >80% accuracy is mathematically and statistically infeasible on an independent PRNG; formally documented Shannon entropy limits ($H = 3.32$ bits), Fano's inequality bounds, and empirical mutual information ($\hat{I} \approx 0.004$ bits).
- **Class Imbalance Paradox Formalization:** Identified that a naive dummy classifier on Violet trivially achieves 80.4% nominal accuracy with 0% positive recall; implemented Balanced Accuracy and Brier scoring to discard degenerate solutions.
- **Advanced Model Suite (8 Architectures):** Implemented Baseline Uniform Null, Empirical Frequency (Laplace), Bayesian Dirichlet-Multinomial, 1st-Order Markov, 2nd-Order Markov (with Jelinek-Mercer backoff), Rolling Window ($N=20$), EWMA Frequency Decay ($\lambda = 0.95$), and Stacking Ensemble Mixture.
- **Model Intelligence Controller:** Automated ranking by Brier Skill Score, fold stability ($\sigma$), and strict classification into `VALIDATED OUT-OF-SAMPLE`, `EXPERIMENTALLY PROMISING`, `RESEARCH IN PROGRESS`, `DEGRADED`, and `REFERENCE BENCHMARK`.
- **"WHY DOES THE MODEL PRODUCE THIS ESTIMATE?" Panel:** Explanatory synthesis decomposing estimates into prior baseline weight, empirical history weight, Markov transition factor, streak context, and PRNG independence risk disclosures.
- **Walk-Forward Fold Breakdown & Confusion Matrices:** Added fold-by-fold accuracy tracking and confusion matrix telemetry (TP, FP, TN, FN, Precision, Recall, F1) for Red/Green and Violet.
- **New Technical Documentation:** Added `ACCURACY_80PCT_INVESTIGATION.md`, `ADVANCED_MODELS.md`, and `FEATURE_ENGINEERING.md`.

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
