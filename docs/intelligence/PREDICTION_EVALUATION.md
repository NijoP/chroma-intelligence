# Predictive Model Evaluation Protocol & Tri-State Research Gate

## 1. Chronological Holdout Partitioning

Models are strictly evaluated using **chronological forward splits** (e.g. 70% Train, 30% Test).
* Random train/test splitting and K-fold cross-validation are strictly forbidden on time-ordered gaming sequence data.
* Shuffling data leaks forward lookahead information and breaks sequence dependencies (e.g. Markov transitions and runs autocorrelation).

---

## 2. Quantitative Scoring Rules

### A. Multicomponent Indicator Brier Score
For test set $M$ and the three observable color indicators (Red, Green, Violet):
$$\text{Brier} = \frac{1}{M} \sum_{t=1}^M \frac{1}{3} \left[ (p_{t,R} - y_{t,R})^2 + (p_{t,G} - y_{t,G})^2 + (p_{t,V} - y_{t,V})^2 \right]$$
Where:
* $p_{t,k}$ is the predicted probability for indicator $k \in \{R, G, V\}$ frozen strictly before round outcome reveal.
* $y_{t,k} \in \{0, 1\}$ is the actual binary settlement outcome for indicator $k$.

### B. Discrete Digit Log Loss
$$\text{LogLoss} = -\frac{1}{M} \sum_{t=1}^M \ln\left(\max(10^{-6}, P(d_{\text{actual}, t}))\right)$$

### C. Brier Skill Score (BSS)
Quantifies whether the experimental model demonstrates superior calibration compared to the memoryless null hypothesis baseline ($P_R=0.50, P_G=0.50, P_V=0.20$):
$$\text{BSS} = 1 - \frac{\text{Brier}_{\text{model}}}{\text{Brier}_{\text{baseline}}}$$
* $\text{BSS} > 0$: Outperforms null hypothesis.
* $\text{BSS} \le 0$: Identical to or underperforming null hypothesis.

---

## 3. Tri-State Research Intelligence Gate

Chroma Intelligence categorizes predictive readiness into three distinct epistemic states:

| Status Badge | State Identifier | Mathematical Condition | Behavioral Implication |
|---|---|---|---|
| **GREY** | `NO_VALIDATED_PREDICTIVE_SIGNAL` | $\text{BSS} \le 0$ or $p \ge 0.05$ | **Fail-closed default:** No statistical edge over random coin flips exists. All past patterns are within expected random noise. |
| **YELLOW** | `RESEARCH_IN_PROGRESS` | $N < 50$ test observations | Sample size is statistically underpowered to reject the null hypothesis at the 95% confidence level. |
| **GREEN** | `VALIDATED_EXPERIMENTAL_MODEL` | $\text{BSS} > 0.05$ AND $p < 0.05$ | Out-of-sample skill score significantly exceeds baseline benchmark under forward holdout evaluation. |

---

## 4. Immutable Pre-Reveal Snapshot Protocol

To eliminate hindsight bias, overfitting, and post-hoc rationalization:
1. Every forecast generated for target round $T+1$ is cryptographically fingerprinted before outcome reveal:
   $$\text{Token} = \text{SHA256}(\text{target\_round\_id} \parallel \text{timestamp} \parallel p_R \parallel p_G \parallel \text{pick})$$
2. The snapshot token is embedded in the response payload.
3. Upon round settlement, the frozen prediction is evaluated against actual settlement data and recorded into the append-only SQLite scoring ledger.
