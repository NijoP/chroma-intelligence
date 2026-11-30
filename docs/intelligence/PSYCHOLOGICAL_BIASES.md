# CHROMA INTELLIGENCE — PSYCHOLOGICAL BIASES SPECIFICATION

## 1. Overview
Human decision-makers naturally fall victim to cognitive distortions when observing stochastic processes. The Psychological & Behavioural Research Engine (`backend/src/cognitive_bias.rs`) actively quantifies and alerts against these illusions in real-time.

---

## 2. Monitored Cognitive Biases

### A. Gambler's Fallacy
- **Psychological Principle**: The erroneous belief that past independent events influence future random events (e.g. "Red appeared 4 times, Green is 'due'").
- **Audit Trigger**: Active run of consecutive identical primary colours $\ge 3$.
- **Mitigation**: The system explicitly warns:
  > "Streak length $K$ does not increase the probability of an opposing colour in a memoryless process ($P(\text{Green}) = 0.50$ regardless of history)."

### B. Hot-Hand Fallacy
- **Psychological Principle**: The belief that a model or participant currently experiencing a winning streak has acquired supernatural predictive certainty.
- **Audit Trigger**: Model achieves $\ge 2$ consecutive correct predictions.
- **Mitigation**: The system informs the user:
  > "Model achieved $M$ consecutive correct predictions. Prior prediction agreement in memoryless Bernoulli trials does not impart future predictive certainty."

### C. Recency Bias
- **Psychological Principle**: Overweighting the outcome distribution of the last 10 rounds compared to the long-term historical baseline.
- **Audit Metric**: Absolute deviation between 10-round moving average and 50.0%:
  $$\text{Recency Deviation} = |\bar{p}_{10} - 0.50|$$
- **Mitigation**: If deviation exceeds $15\%$, an elevated recency warning is attached to the forecast explanation.

### D. Clustering Illusion
- **Psychological Principle**: Interpreting natural random clusters as systematic streaks or structural dealer manipulation.
- **Audit Metric**: Evaluated via Wald-Wolfowitz runs test. If the number of runs is statistically within normal Gaussian bounds ($|Z| < 1.96$), the system flags:
  > "Runs test indicates streak occurrence is within ordinary expected Poisson clustering for random noise."
