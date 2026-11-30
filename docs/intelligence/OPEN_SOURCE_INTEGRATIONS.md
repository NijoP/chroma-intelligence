# CHROMA INTELLIGENCE — OPEN SOURCE INTEGRATIONS SPECIFICATION

## 1. Mathematical & Scientific Lineage
Chroma Intelligence avoids black-box proprietary libraries in favor of clean, auditable Rust implementations adapted from established open-source statistical paradigms:

| Library | Domain / Functionality | Chroma Implementation |
| :--- | :--- | :--- |
| **statrs** | Continuous & discrete distributions, Chi-square CDF | `backend/src/stats.rs` (Dirichlet conjugate posterior, Wilson intervals) |
| **statsmodels** | Hypothesis testing, Runs test for randomness | `backend/src/stats.rs` (Wald-Wolfowitz two-sided Z-statistic) |
| **scikit-learn** | Out-of-sample cross-validation, Brier score loss | `backend/src/intelligence_orchestrator.rs` (Walk-forward tournament) |
| **river** | Streaming incremental ML & online updating | `backend/src/round_state.rs` (Online Dirichlet & Markov transition updates) |
| **ruptures** | Change point detection in non-stationary sequences | Offline diagnostic pipeline for detecting RNG regime shifts |
| **NIST SP 800-22** | Cryptographic random number generator testing suites | Frequency monobit & runs testing on empirical outcome series |

---

## 2. Local-First Deterministic Portability
All algorithms are written in native Rust without external network calls, GPU dependencies, or cloud telemetry.
- **Zero Hallucination Guarantee**: No generative LLM generates probabilities or mathematical formulas.
- **100% Deterministic Reproducibility**: Given an identical array of historical rounds and hyperparameters, the engine outputs byte-for-byte identical probabilities and Wilson score boundaries.
