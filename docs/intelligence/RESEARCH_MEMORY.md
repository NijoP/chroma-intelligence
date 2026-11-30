# CHROMA INTELLIGENCE — RESEARCH MEMORY SPECIFICATION

## 1. Purpose of Research Memory
In accordance with cognitive architecture requirements, an intelligent system must maintain persistent memory of its empirical predictions, evaluations, mistakes, and calibrations over time.

---

## 2. Immutable Prediction Snapshot Schema
Before any round outcome is revealed (while countdown $> 0$), the orchestrator seals an immutable snapshot in SQLite (`prediction_snapshots` table):
- `id`: Unique identifier formatted as `PRED_{target_round_id}_{timestamp}`
- `target_round_id`: Round identifier being forecast (strict invariant match)
- `creation_ts`: Epoch milliseconds at creation
- `data_snapshot_id`: Pointer to latest historical round state
- `model_version`: Identifier of the generating algorithm
- `digit_probabilities_json`: Serialized vector of 10-digit probabilities
- `color_indicators_json`: Serialized vector of Red, Green, and Violet probabilities
- `baseline_probabilities_json`: Canonical uniform null benchmark
- `leading_color`: Designated leading estimate pick (`RED`, `GREEN`, or `EQUILIBRIUM`)
- `leading_prob`: Probability assigned to the leading pick
- `status`: Lifecycle state (`PENDING` -> `SETTLED` or `INVALIDATED`)

---

## 3. Post-Settlement Evaluation & Calibration
Upon authoritative outcome ingestion (`ROUND_SETTLED` event):
1. The pending snapshot matching `target_round_id` is queried from SQLite.
2. The actual digit $D \in \{0 \dots 9\}$ and primary/secondary colours are matched against the snapshot.
3. Outcome status is recorded: `CORRECT` or `INCORRECT`.
4. Mathematical loss metrics are computed and stored:
   - **Brier Loss**: $\frac{1}{2} \left[ (p_{\text{red}} - y_{\text{red}})^2 + (p_{\text{green}} - y_{\text{green}})^2 \right]$
   - **Log Loss**: $-\ln(\max(p_{\text{actual}}, 0.0001))$
5. Diagnostic error explanation is generated and saved into `research_memory` table (`SUCCESS_ANALYSIS` or `FAILURE_DIAGNOSIS`).
