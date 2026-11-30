# CHROMA INTELLIGENCE — ADAPTIVE LEARNING SPECIFICATION

## 1. Zero Data Leakage Protocol
All model evaluations in Chroma Intelligence adhere to strict out-of-sample walk-forward testing:
- **Training Window**: Chronological historical rounds $t \in [1, T-1]$.
- **Evaluation Point**: Prediction is frozen strictly at time $T$ prior to settlement.
- **Settlement Point**: Outcome revealed at $T + \Delta t$; prediction evaluated against unobserved reality.
- **Leakage Prevention**: No future round statistics, future seed hashes, or backward-looking rolling means may enter feature calculation for round $T$.

---

## 2. Walk-Forward Expanding & Sliding Windows
For evaluation across $M$ candidate rounds:
1. Initialize baseline window with minimum $K = 30$ historical observations.
2. At each round $i \in [K, N]$:
   - Fit/update model parameters using rounds $[1 \dots i-1]$ (expanding) or $[i-W \dots i-1]$ (sliding).
   - Generate predicted probability vector $\hat{\mathbf{p}}_i = (\hat{p}_{\text{red}}, \hat{p}_{\text{green}})$.
   - Freeze prediction.
   - Reveal actual outcome $y_i \in \{0, 1\}$.
   - Accumulate Brier score and log loss.
3. Compute overall out-of-sample metrics over $N - K$ steps.

---

## 3. Incremental Online Learning Architecture
Chroma supports streaming online updates inspired by `river` and stochastic approximation:
- **Exponential Moving Average (EMA)**:
  $$\hat{\mu}_t = (1 - \alpha) \hat{\mu}_{t-1} + \alpha x_t, \quad \alpha = \frac{2}{\text{Span} + 1}$$
- **Online Markov Transition Matrix**:
  $$C_{i, j}^{(t)} = C_{i, j}^{(t-1)} + \mathbb{I}(S_{t-1} = i \land S_t = j)$$
  $$T_{i, j}^{(t)} = \frac{C_{i, j}^{(t)} + \beta}{\sum_k (C_{i, k}^{(t)} + \beta)}$$
  where $\beta = 0.5$ provides Laplace/Krichevsky-Trofimov smoothing.
