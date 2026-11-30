# CHROMA INTELLIGENCE — PROBABILITY ENGINE SPECIFICATION

## 1. 10-Digit Discrete Probability Space
The primary stochastic variable is the discrete digit $D \in \{0, 1, 2, 3, 4, 5, 6, 7, 8, 9\}$.
The canonical probability simplex satisfies:
$$\sum_{d=0}^9 P(D = d) = 1.0, \quad P(D = d) \ge 0$$

Under the null hypothesis $H_0$ of a fair cryptographically secure pseudorandom generator (CSPRNG):
$$P(D = d) = \frac{1}{10} = 0.1000 \quad \forall d \in \{0, \dots, 9\}$$

---

## 2. Colour Mapping & Overlapping Measure Space
Colours are deterministic sets of digits:
- **Red Indicator**: $R = \{0, 2, 4, 6, 8\} \implies |R| = 5$
- **Green Indicator**: $G = \{1, 3, 5, 7, 9\} \implies |G| = 5$
- **Violet Indicator (Secondary Dual)**: $V = \{0, 5\} \implies |V| = 2$

Because $R \cap V = \{0\}$ and $G \cap V = \{5\}$, Violet is not a disjoint partition. The event probabilities are:
$$P(\text{Red}) = \sum_{d \in \{0,2,4,6,8\}} P(D=d)$$
$$P(\text{Green}) = \sum_{d \in \{1,3,5,7,9\}} P(D=d)$$
$$P(\text{Violet}) = P(D=0) + P(D=5)$$

### Total Indicator Probability Sum
$$\sum \text{Indicators} = P(\text{Red}) + P(\text{Green}) + P(\text{Violet}) = 0.50 + 0.50 + 0.20 = 1.20 \quad (120.0\%)$$
The UI explicitly documents this overlapping measure space to prevent misunderstanding.

---

## 3. Bayesian Dirichlet Conjugate Posterior
Given observed digit counts $\mathbf{n} = (n_0, n_1, \dots, n_9)$ across an empirical window $N = \sum n_d$:
With a symmetric uniform Dirichlet prior $\text{Dir}(\boldsymbol{\alpha})$ where $\alpha_d = 1.0$:
$$\text{Posterior: } \text{Dir}(\alpha_0 + n_0, \dots, \alpha_9 + n_9)$$
$$\mathbb{E}[P(D = d) \mid \mathbf{n}] = \frac{n_d + 1}{N + 10}$$

When $N \to 0$, the expectation smoothly converges to $\frac{1}{10} = 10.0\%$.

---

## 4. Wilson Score Confidence Interval
For sample size $N$ and observed proportion $\hat{p} = \frac{k}{N}$, the 95% two-sided Wilson score confidence interval is given by:
$$w = \frac{1}{1 + \frac{z^2}{N}} \left( \hat{p} + \frac{z^2}{2N} \pm z \sqrt{\frac{\hat{p}(1-\hat{p})}{N} + \frac{z^2}{4N^2}} \right)$$
where $z = 1.95996$ for $\alpha = 0.05$.
The interval is guaranteed to remain strictly bounded within $[0, 1]$ even for small $N$.

---

## 5. Statistical Independence Testing
### Wald-Wolfowitz Runs Test
To test for sequential serial correlation or artificial patterns:
$$R = \text{total number of runs (consecutive identical primary colours)}$$
$$\mu_R = \frac{2 N_1 N_2}{N_1 + N_2} + 1, \quad \sigma_R^2 = \frac{2 N_1 N_2 (2 N_1 N_2 - N_1 - N_2)}{(N_1 + N_2)^2 (N_1 + N_2 - 1)}$$
$$Z = \frac{R - \mu_R}{\sigma_R}$$
A $|Z| > 1.96$ rejects the hypothesis of random independence at the 5% significance level.
