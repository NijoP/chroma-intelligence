# Experimental Results on Verified Baseline Dataset

## 1. Dataset Profile
* **Total Sample Size:** $N = 120$ sequential observed rounds.
* **Chronological Split:** Train $N_1 = 84$ rounds (70%), Test $N_2 = 36$ rounds (30%).
* **Source Session:** `rea-session-cdp-20261129`

## 2. Descriptive Results
* **Digit Uniformity ($\chi^2$):** $\chi^2 = 2.167$ ($\text{df}=9$, $p = 0.988$). The null hypothesis of uniform 10% per digit cannot be rejected.
* **Color Parity ($\chi^2$):** $\chi^2 = 0.133$ ($\text{df}=1$, $p = 0.714$). Symmetrical 50/50 red/green balance preserved.
* **Autocorrelation (Lag 1):** $\rho_1 = -0.343$, within white-noise variance envelope for $N=120$.

## 3. Model Performance on Chronological Holdout Set ($N_2 = 36$)

| Model ID | Out-of-Sample Brier | Log Loss | Accuracy | Brier Skill Score | $p$-value vs Baseline | Validation State |
|---|---|---|---|---|---|---|
| **`BASELINE_NULL`** | **0.6483** | **0.7985** | 47.2% | **0.000** | 1.000 | **REFERENCE_BENCHMARK** |
| `BAYESIAN_CATEGORICAL` | 0.6512 | 0.8010 | 47.2% | -0.004 | 0.651 | NO VALIDATED PREDICTIVE SIGNAL |
| `MARKOV_FIRST_ORDER` | 0.6660 | 0.7944 | 30.6% | -0.027 | 0.421 | NO VALIDATED PREDICTIVE SIGNAL |
| `HEURISTIC_STREAK_REVERSION` | 0.5906 | 0.7359 | 69.4% | +0.089 | 0.892 | UNDERPERFORMING_BASELINE |

### Key Conclusion
No statistical model achieves a statistically significant improvement ($p < 0.05$) over the naive uniform benchmark out-of-sample.
