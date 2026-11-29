# Feature Engineering & Data Leakage Prevention Protocol

## 1. Feature Representation & Pre-Reveal Restrictions

In Project Chroma Intelligence, all features utilized for predictive modeling or statistical ranking must be computed **strictly prior to the round cutoff timestamp ($T - 5\text{s}$)**.

### Permitted Feature Space ($\mathcal{F}_{t-1}$)

| Feature Name | Description | Mathematical Form | Conditioning Context |
|---|---|---|---|
| `lag1_digit` | Immediate previous round outcome digit | $d_{t-1} \in \{0 \dots 9\}$ | Evaluates 1st-order Markov memory |
| `lag2_digit` | Preceding two rounds outcome digit | $d_{t-2} \in \{0 \dots 9\}$ | Evaluates higher-order recurrence |
| `lag1_color` | Immediate previous primary color | $c_{t-1} \in \{\text{RED}, \text{GREEN}\}$ | Evaluates binary parity transitions |
| `lag1_violet` | Previous violet occurrence indicator | $v_{t-1} \in \{0, 1\}$ | Evaluates dual-indicator clustering |
| `streak_length` | Current unbroken sequence of same color | $L_t = \sum_{k=1}^\infty \mathbb{I}(c_{t-k} = c_{t-1})$ | Tests streak exhaustion hypotheses |
| `rolling20_ratio_red` | Empirical red proportion over last 20 | $\frac{1}{20}\sum_{k=1}^{20} \mathbb{I}(c_{t-k} = \text{RED})$ | Evaluates localized frequency deviation |
| `ewma_parity` | Exponentially weighted color bias | $\sum_{\tau=0}^{t-1} \lambda^{t-1-\tau} \mathbb{I}(c_\tau = \text{RED})$ | Evaluates multi-timescale drift |

---

## 2. Forbidden Operations (Strict Data Leakage Controls)

Under no circumstances may any model or module utilize:
1. **Post-Settlement Outcomes ($Y_t$):** Any feature derived from round $t$ outcome before resolution.
2. **Global Pre-Scaling:** Standardizing features using the mean/variance of the full dataset across both training and test periods. All statistical normalization must use online expanding statistics.
3. **Random Cross-Validation Splitting:** Shuffling or stratified K-fold cross-validation is strictly prohibited on time-ordered series, as it leaks future trajectory into past conditioning.
4. **Seed De-Anonymization / Reverse-Engineering:** Attempting to infer unrevealed server seeds before official disclosure is an operational violation.
