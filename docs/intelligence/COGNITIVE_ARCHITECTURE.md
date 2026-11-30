# CHROMA INTELLIGENCE — COGNITIVE ARCHITECTURE SPECIFICATION

## 1. Philosophical Grounding
In accordance with the founding philosophy of Chroma Intelligence:
> "Intelligence is the ability to transform information into understanding, understanding into meaningful decisions, decisions into purposeful actions, and the outcomes of those actions into improved knowledge and future capabilities."

Chroma Intelligence 2.0 moves beyond naive statistical displays to establish an evidence-driven, epistemically guarded cognitive system. It continuously reasons through:
1. **WHAT is happening?** (Situation awareness, active phase, live observation vs simulation).
2. **WHY is it happening?** (6-question causal inquiry: Why Red/Green/Equilibrium, Why Did Estimate Change, Why Degraded, Missing Evidence).
3. **WHEN should the system act, wait, or reconsider?** (Betting window countdown, T-4s cutoff lock, monotonic clock sync).
4. **HOW should the system respond?** (Candidate model ranking, honest fallback to Bayesian uniform baseline when skill score $\le 0$).

---

## 2. Deterministic State Machine Architecture
The cognitive pipeline is orchestrated via `IntelligenceOrchestrator` (`backend/src/intelligence_orchestrator.rs`), coordinating six discrete modules:
```
┌─────────────────────────────────────────────────────────────┐
│                 Observation Stream & DB                     │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│             1. Situation Awareness Engine                   │
│  - Monotonic countdown verification                         │
│  - Target round reconciliation (Round N vs N+1)             │
│  - Data freshness & provenance verification                 │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│          2. Multi-Model Walk-Forward Tournament             │
│  - 8 Candidate models evaluated out-of-sample               │
│  - Strictly chronological, zero data leakage                │
│  - Brier Score & Brier Skill Score calculation              │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│           3. Epistemic Guard & Baseline Retention           │
│  - If Top Brier Skill Score <= 0 (Degraded):               │
│    -> Force fallback to Uniform Bayesian Null Baseline      │
│    -> P(Red)=50.0%, P(Green)=50.0%, P(Violet)=20.0%         │
│    -> P(d)=10.0% for all d in 0..=9                         │
│    -> Discard directional wagering advice                   │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│           4. Psychological & Behavioural Audit              │
│  - Gambler's Fallacy hazard (streak clustering)             │
│  - Hot-Hand Fallacy detection (model streak vs i.i.d.)      │
│  - Recency bias quantification (10-round moving window)     │
│  - Clustering illusion boundary alerts                      │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│            5. Interactive Causal Reasoning Engine           │
│  - Structured 6-question causal explanations                │
│  - Clear transparency on unrevealed/missing evidence        │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│           6. Immutable Prediction Snapshot Ledger           │
│  - Frozen prior to round settlement (T > 0s)                │
│  - SHA-256 integrity token and deterministic evaluation     │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. Invariants & Proof of Correctness
1. **Target Round Invariant**:
   At any timestamp $t$ during the betting window for round $R$, all system layers must strictly agree:
   $$\text{forecast.target\_round\_id} == \text{snapshot.target\_round\_id} == \text{round\_state.current\_round\_id} = R$$
2. **Honest Model Status Invariant**:
   If an experimental model does not statistically outperform random chance ($BSS \le 0$), the system forbids asserting directional edge ($>50\%$):
   $$\text{BSS} \le 0 \implies P(\text{Red}) = 0.5000 \land P(\text{Green}) = 0.5000 \land P(\text{Violet}) = 0.2000$$
3. **Data Provenance Invariant**:
   Synthetically simulated events must never be marked `LIVE_OBSERVED` or `OBSERVED_LIVE`. Disconnections or stale browser feeds ($>35s$) trigger automatic fallback to `STALE_DATA` and stop extrapolation.
