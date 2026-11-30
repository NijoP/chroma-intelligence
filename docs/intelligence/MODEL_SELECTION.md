# CHROMA INTELLIGENCE — MODEL SELECTION SPECIFICATION

## 1. Candidate Model Suite
The engine evaluates 8 distinct statistical and machine-learning models:
1. **Bayesian Dirichlet (Conjugate Uniform Prior)**: 10-digit smoothed posterior probabilities.
2. **1st-Order Markov Transition Chain**: State transition based on preceding round colour.
3. **2nd-Order Markov State Transition**: State transition based on preceding two rounds $(S_{t-2}, S_{t-1})$.
4. **EMA Momentum / Trend Follower**: Exponentially decaying weighting over recent rounds.
5. **Mean Reversion (Gambler Baseline)**: Contrarian counter-streak model for benchmarking.
6. **Logistic Regression with Lag Features**: L2-regularized linear classification on lags 1 to 5.
7. **Run-Length / Streak Distribution**: Frequency model parameterized by active streak duration.
8. **Ensemble Mixture (Stacking)**: Brier-score weighted blending of top candidate models.

---

## 2. Brier Skill Score (BSS) Ranking Metric
Models are evaluated and ranked strictly by Brier Skill Score relative to the 50.0% null benchmark:
$$\text{BS}_{\text{model}} = \frac{1}{N} \sum_{i=1}^N (p_i - y_i)^2$$
$$\text{BS}_{\text{ref}} = \frac{1}{N} \sum_{i=1}^N (0.50 - y_i)^2 = 0.25$$
$$\text{BSS} = 1 - \frac{\text{BS}_{\text{model}}}{\text{BS}_{\text{ref}}}$$

- **$\text{BSS} > 0$**: The model demonstrates positive predictive skill superior to random guessing.
- **$\text{BSS} \le 0$**: The model demonstrates negative skill (performs worse than random coin flip).

---

## 3. Honest Degraded Model Fallback Protocol
When the leading model exhibits $\text{BSS} \le 0$:
1. The model status is flagged as `DEGRADED (WORSE THAN NULL)`.
2. The UI renders an honest amber warning banner explaining that the experimental model failed to beat 50%.
3. The orchestrator overrides all emitted probabilities:
   $$P(\text{Red}) = 0.5000, \quad P(\text{Green}) = 0.5000, \quad P(\text{Violet}) = 0.2000, \quad P(d) = 0.1000$$
4. The leading pick is designated as:
   `EQUILIBRIUM (BASELINE RETAINED: 50.0% / 50.0%)`
5. No directional betting advice is generated.
