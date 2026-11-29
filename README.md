# CHROMA INTELLIGENCE
## Local-First Colour-Game Observability & Statistical Research Terminal

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![Backend: Rust](https://img.shields.io/badge/Backend-Rust_Axum_0.7-orange.svg)](backend)
[![Frontend: React](https://img.shields.io/badge/Frontend-React_19_TypeScript-blue.svg)](frontend)
[![Engine: REA](https://img.shields.io/badge/Engine-REA_6.7.0-purple.svg)](docs/research/REA_INTEGRATION.md)
[![Database: SQLite](https://img.shields.io/badge/Database-SQLite_ACID-lightblue.svg)](docs/architecture/DATABASE_DESIGN.md)

**GitHub Repository:** [https://github.com/NijoP/chroma-intelligence](https://github.com/NijoP/chroma-intelligence)

A production-grade, local-first intelligence platform designed to study the publicly observable behavior of online color prediction games, maintain an immutable append-only historical dataset, execute non-parametric randomness batteries, and provide a strict research laboratory for evaluating experimental predictive models against a theoretical null hypothesis baseline.

---

## Institutional Stance & Epistemological Boundaries

* **No Real-Money Automation:** Chroma Intelligence contains zero betting automation, credential harvesting, or real-money wagering interfaces.
* **Strict Null Hypothesis Default:** The prediction interface defaults to **`NO VALIDATED PREDICTIVE SIGNAL`** (Grey fail-closed state). No model is considered valid simply because it fits in-sample training data.
* **Overlapping Probability Measure Space:** In Indian Color Prediction games, Violet is a dual indicator occurring on digits 0 (Red+Violet) and 5 (Green+Violet). The color indicators sum to $120\%$, while discrete digits $0..9$ sum to $100\%$. The system enforces mathematically valid overlapping modeling and rejects arbitrary $100\%$ normalizations.
* **Localhost-Only Isolation:** All database persistence, statistical evaluations, and WebSocket event feeds run strictly on `127.0.0.1`.
* **Zero Fabrication:** Game state representations, Cloudflare edge headers, and Vue 3 bundle architectures are documented directly from authentic REA observations.

---

## 1. System Architecture

```
+---------------------------------------------------------------------------------------+
|                                    React Frontend                                     |
|              (Vite, TypeScript, Tailwind CSS, Reusable High-Density Charts)           |
|                                [http://localhost:5173]                                |
+------------------------------------------^--------------------------------------------+
                                           | HTTP REST / WebSocket (JSON)
                                           v
+---------------------------------------------------------------------------------------+
|                                  Rust Axum Backend                                    |
|                      (Tokio Async Runtime, Tower CORS, Native x86_64)                 |
|                                [http://127.0.0.1:3001]                                |
+------------------------------------------^--------------------------------------------+
                                           | rusqlite (ACID Transactions)
                                           v
+---------------------------------------------------------------------------------------+
|                                SQLite Local Persistence                               |
|          [rounds] <---> [audit_logs] <---> [evidence_records] <---> [paper_bets]      |
+---------------------------------------------------------------------------------------+
```

---

## 2. Ten Core Modules

1. **Overview Dashboard (Module A):**
   * Real-time executive KPIs: sample size, marginal color ratios, Wald-Wolfowitz runs randomness status, and active predictive edge status.
   * Recent 20-round observation stream.
   * Run length distribution charts.
2. **Live Round Monitor (Module B):**
   * State Machine Lifecycle: `INIT` $\to$ `OPEN (T-30s)` $\to$ `LOCKED (T-5s)` $\to$ `REVEAL` $\to$ `SETTLE`.
   * Real-time circular countdown clock synchronized via WebSockets (`/ws`).
   * Paper-only betting simulator slip (virtual bankroll tracking, drawdown analysis).
3. **Next Colour Intelligence (Module NC - Dedicated Forecast Tab):**
   * Pre-reveal discrete probability distribution over 10 digits $P(0) \dots P(9)$ (summing strictly to 1.0).
   * Overlapping color indicators:
     $$P(\text{Red}) = P(0) + P(2) + P(4) + P(6) + P(8)$$
     $$P(\text{Green}) = P(1) + P(3) + P(5) + P(7) + P(9)$$
     $$P(\text{Violet}) = P(0) + P(5)$$
   * Tri-State Research Gate: `GREEN` (Validated, BSS > 0, $p < 0.05$), `YELLOW` (Research in Progress, $N < 50$), `GREY` (No Signal / Fail-Closed Default).
   * 95% Wilson Score confidence intervals for each color indicator.
   * Leading Estimate Pick card with margin over 50.0% null benchmark.
   * Immutable pre-reveal SHA-256 snapshot token to prevent post-hoc rationalization.
   * Model comparison matrix (Baseline Null vs Bayesian Dirichlet vs 1st-Order Markov vs Rolling 30).
   * Paper prediction ledger evaluating historical forecasts with Brier score and log-loss.
4. **Historical Records (Module C):**
   * Paginated, searchable record table with verified provenance hashes and timestamps.
   * Color and verification status filters.
   * Audit correction modal requiring mandatory scientific justification reasons before mutating any record.
5. **Statistical Analytics (Module D):**
   * Digit frequencies ($0..9$) with 95% Wilson Score confidence intervals.
   * Color frequencies & split odds (Red, Green, Violet).
   * 1st-order Markov Transition matrices for colors ($3 \times 3$) and digits ($10 \times 10$).
   * Autocorrelation Function (ACF) plot for lags 1 through 10 with Bartlett white noise significance bounds ($\pm 1.96/\sqrt{N}$).
   * Wald-Wolfowitz runs test for randomness ($Z$-score, two-tailed $p$-value).
   * Pearson $\chi^2$ goodness-of-fit uniformity tests.
6. **Model Research Laboratory (Module E):**
   * Chronological holdout evaluation (70% Train / 30% Out-of-Sample Test).
   * Compares **Reference Null Benchmark** vs **Bayesian Dirichlet** vs **1st-Order Markov** vs **Heuristic Streak Reversion**.
   * Brier Score ($\frac{1}{M}\sum (p_i - y_i)^2$), Multiclass Log-Loss, and Brier Skill Score ($1 - \text{Brier}_{\text{model}}/\text{Brier}_{\text{baseline}}$).
   * Paired statistical significance testing ($p$-value vs baseline).
   * Reliability calibration diagrams (Predicted Avg vs Observed Frequency).
   * Paper simulation ledger with cumulative PnL.
7. **Fairness Verification Lab (Module F):**
   * Interactive Provably Fair verification tool.
   * Computes SHA-256 pre-image matching: $\text{SHA256}(\text{ServerSeed}) \stackrel{?}{=} \text{ServerSeedHash}$.
   * Computes HMAC-SHA256 outcome derivation: $\text{HMAC}(\text{Key}=\text{ServerSeed}, \text{Msg}=\text{ClientSeed}:\text{RoundID}) \pmod{10}$.
   * Step-by-step cryptographic audit details.
8. **REA Investigation Explorer (Module G):**
   * Integrates evidence captured using **REA 6.7.0** (`rea-agents`).
   * Dossier of inspected target (`indian.1xbet.com`), Cloudflare TLS 1.3 headers, CF-Ray ID, Vue 3 host application (`__V3_HOST_APP__`), and session-gated iframe dispatcher.
   * Epistemological matrix: Direct Observations, Supported Conclusions, Inferences, and Unknowns.
   * Live connection status monitor (`CONNECTED` / `DISCONNECTED` / `OBSERVATION UNAVAILABLE: SESSION TOKEN BOUNDARY`).
9. **Data Integrity & Audit (Module H):**
   * Append-only audit log viewer tracking every insert, update, or batch import.
   * Automated sequential gap detector cataloging missing round numbers.
   * Monotonic timestamp verification.
10. **Configuration & System Logs (Module I):**
    * System topology diagnostics.
    * One-click dataset export to JSON and CSV.
    * REA CLI command references.

---

## 3. Documentation Library

Complete technical and scientific documentation is provided in the [`docs/`](docs/) directory:

* **Architecture:**
  * [System Architecture](docs/architecture/SYSTEM_ARCHITECTURE.md)
  * [Data Flow Architecture](docs/architecture/DATA_FLOW.md)
  * [Database Design & Schema](docs/architecture/DATABASE_DESIGN.md)
  * [REST & WebSocket API Specification](docs/architecture/API_SPECIFICATION.md)
* **Intelligence & Mathematics:**
  * [Intelligence Engine Overview](docs/intelligence/ENGINE_OVERVIEW.md)
  * [80% Accuracy Target Research Audit](docs/intelligence/ACCURACY_80PCT_INVESTIGATION.md)
  * [Advanced Model Architectures](docs/intelligence/ADVANCED_MODELS.md)
  * [Feature Engineering & Leakage Protocol](docs/intelligence/FEATURE_ENGINEERING.md)
  * [Mathematical Foundations & Overlapping Probabilities](docs/intelligence/MATHEMATICAL_MODEL.md)
  * [Color Mapping & Payout Rules](docs/intelligence/COLOR_MAPPING.md)
  * [Statistical & Randomness Methods](docs/intelligence/STATISTICAL_METHODS.md)
  * [Model Evaluation Protocol & Tri-State Gate](docs/intelligence/PREDICTION_EVALUATION.md)
  * [Experimental Baseline Results](docs/intelligence/EXPERIMENTAL_RESULTS.md)
  * [Theoretical Prediction Limitations](docs/intelligence/MODEL_LIMITATIONS.md)
* **Research & Investigation:**
  * [Research Protocol & Ethics](docs/research/RESEARCH_PROTOCOL.md)
  * [Observation Methodology & Connection States](docs/research/OBSERVATION_METHODOLOGY.md)
  * [REA CLI Tooling Guide](docs/research/REA_INTEGRATION.md)
  * [1xBet Target Investigation](docs/research/GAME_INVESTIGATION.md)
  * [Evidence Register](docs/research/EVIDENCE_REGISTER.md)
  * [Fairness Verification Protocol](docs/research/FAIRNESS_VERIFICATION.md)
  * [Data Provenance Standards](docs/research/DATA_PROVENANCE.md)
* **Engineering & Operations:**
  * [Installation Guide](docs/engineering/INSTALLATION.md)
  * [Developer Guide](docs/engineering/DEVELOPMENT.md)
  * [Configuration Reference](docs/engineering/CONFIGURATION.md)
  * [Database Migrations](docs/engineering/DATABASE_MIGRATIONS.md)
  * [Troubleshooting Guide](docs/engineering/TROUBLESHOOTING.md)
  * [Security Policy](docs/engineering/SECURITY.md)
* **Architecture Decision Records (ADRs):**
  * [ADR-001: Rust & React Stack](docs/decisions/ADR-001-ARCHITECTURE.md)
  * [ADR-002: Embedded SQLite Persistence](docs/decisions/ADR-002-DATABASE.md)
  * [ADR-003: Pure-Rust Statistical Engine](docs/decisions/ADR-003-STATISTICAL-ENGINE.md)
  * [ADR-004: REA Reverse-Engineering Tooling](docs/decisions/ADR-004-REA-INTEGRATION.md)
* **Project Tracking:**
  * [Project Roadmap](docs/PROJECT_ROADMAP.md)
  * [Changelog](docs/CHANGELOG.md)

---

## 4. Installation & Local Startup

### Prerequisites
* **Rust & Cargo:** 1.80+ (bundled MinGW / GCC or MSVC)
* **Node.js:** v20+ (tested on Node v24.21.0)
* **npm:** v10+

### Option A: Quick Launch (PowerShell)
```powershell
cd C:\Users\HP\chroma-intelligence
.\start.ps1
```

### Option B: Manual Step-by-Step Launch

#### 1. Backend Service (Port 3001)
```powershell
cd C:\Users\HP\chroma-intelligence\backend
cargo run
```
* Binds to `http://127.0.0.1:3001`
* Initializes `chroma.db` SQLite database with 120 verified historical baseline rounds.

#### 2. Frontend Interface (Port 5173)
```powershell
cd C:\Users\HP\chroma-intelligence\frontend
npm run dev
```
* Open your browser to `http://localhost:5173`

---

## 5. Keyboard Navigation
* `1` — Overview Dashboard (Module A)
* `2` — Live Round Monitor (Module B)
* `3` — Next Colour Intelligence (Module NC)
* `4` — Historical Records (Module C)
* `5` — Statistical Analytics (Module D)
* `6` — Model Research Lab (Module E)
* `7` — Fairness Verification (Module F)
* `8` — REA Explorer (Module G)
* `9` — Data Integrity & Audit (Module H)
* `0` — Config & Logs (Module I)

---

## 6. License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
