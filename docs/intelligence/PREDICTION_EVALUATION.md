# Predictive Model Evaluation Protocol

## 1. Chronological Holdout Partitioning

Models are strictly evaluated using **chronological forward splits** (e.g. 70% Train, 30% Test).
* Under no circumstances is random train/test splitting or K-fold cross-validation permitted on time-ordered series data.
* Random cross-validation leaks forward structural variance into historical predictors.

## 2. Quantitative Scoring Rules

### A. Multiclass Brier Score
For $M$ out-of-sample observations and $K=3$ categorical states (Red, Green, Violet):

$$\text{Brier} = \frac{1}{M} \sum_{t=1}^M \sum_{k=1}^K (p_{t,k} - y_{t,k})^2$$

Where $p_{t,k}$ is the model's forecasted probability and $y_{t,k} \in \{0, 1\}$ is the actual outcome indicator. Lower is better.

### B. Multiclass Log Loss (Cross-Entropy)
$$\text{LogLoss} = -\frac{1}{M} \sum_{t=1}^M \ln(p_{t, \text{actual}} + \epsilon)$$

### C. Brier Skill Score (BSS)
Measures the relative improvement of candidate model $m$ over reference baseline $b$:

$$\text{BSS} = 1 - \frac{\text{Brier}_m}{\text{Brier}_b}$$

* $\text{BSS} > 0$: Outperforms naive baseline.
* $\text{BSS} = 0$: Identical to naive baseline.
* $\text{BSS} < 0$: Degraded, worse than naive baseline.

## 3. The Validation Safety Gate

A candidate model is categorized strictly under:
**`NO VALIDATED PREDICTIVE SIGNAL`**

Unless it simultaneously fulfills:
1. Out-of-sample Brier Skill Score $\text{BSS} > 0$.
2. Paired difference test against baseline achieves $p < 0.05$.
3. Calibration curve exhibits monotonic alignment without overconfident probability spikes.
