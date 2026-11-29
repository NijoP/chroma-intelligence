# Advanced Model Architectures & Mathematical Specifications

This document defines the mathematical formulation and updating equations for all eight candidate model architectures implemented in Project Chroma Intelligence.

---

## 1. Baseline Uniform Null Benchmark (`BASELINE_NULL`)

### Mathematical Definition
Assumes independent and identically distributed (i.i.d.) memoryless draws from the uniform probability space:
$$P(\omega = d) = \frac{1}{10} = 0.10 \quad \forall d \in \{0, 1, \dots, 9\}$$

### Derived Color Probabilities
$$P(\text{Red}) = \sum_{d \in \{0,2,4,6,8\}} P(d) = 0.50$$
$$P(\text{Green}) = \sum_{d \in \{1,3,5,7,9\}} P(d) = 0.50$$
$$P(\text{Violet}) = \sum_{d \in \{0,5\}} P(d) = 0.20$$
Total indicator probability sum: $1.20$ ($120\%$).

---

## 2. Empirical Frequency Estimator (`EMPIRICAL_FREQUENCY`)

Estimates discrete probabilities from cumulative observed frequencies with symmetric Laplace (add-one) smoothing:
$$P(d \mid \mathbf{c}_{t-1}) = \frac{c_d(t-1) + 1}{t - 1 + 10}$$
Where $c_d(t-1)$ is the number of times digit $d$ appeared in rounds $0 \dots t-1$.

---

## 3. Bayesian Dirichlet-Multinomial (`BAYESIAN_DIRICHLET`)

### Prior
Symmetric Dirichlet conjugate prior with hyperparameter $\boldsymbol{\alpha} = (\alpha_0, \dots, \alpha_9) = (1, \dots, 1)$:
$$p(\boldsymbol{\theta}) = \frac{\Gamma(10)}{\prod_{k=0}^9 \Gamma(1)} \prod_{k=0}^9 \theta_k^0 = 9!$$

### Posterior
Given observed multinomial counts $\mathbf{c} = (c_0, \dots, c_9)$:
$$p(\boldsymbol{\theta} \mid \mathbf{c}) = \text{Dirichlet}(\alpha_0 + c_0, \dots, \alpha_9 + c_9)$$
The expected posterior probability for digit $d$ is:
$$\mathbb{E}[\theta_d \mid \mathbf{c}] = \frac{c_d + 1}{\sum_{k=0}^9 (c_k + 1)} = \frac{c_d + 1}{N + 10}$$

---

## 4. 1st-Order Markov State Transition (`MARKOV_1ST_ORDER`)

Conditioned strictly on the immediate preceding digit $d_{t-1}$:
$$P(d_t = j \mid d_{t-1} = i) = \frac{N_{i \to j}(t-1) + 1}{\sum_{k=0}^9 N_{i \to k}(t-1) + 10}$$
Where $N_{i \to j}$ is the count of transitions from digit $i$ to digit $j$ observed prior to round $t$.

Derived color transition:
$$P(\text{Red} \mid d_{t-1}) = \sum_{j \in \{0,2,4,6,8\}} P(d_t = j \mid d_{t-1})$$

---

## 5. 2nd-Order Markov State Transition (`MARKOV_2ND_ORDER`)

Conditioned on the two previous digits $(d_{t-2}, d_{t-1})$:
$$P(d_t = k \mid d_{t-2} = i, d_{t-1} = j) = \frac{N_{(i, j) \to k} + 1}{\sum_{m=0}^9 N_{(i, j) \to m} + 10}$$

### Jelinek-Mercer Backoff Rule
When the bi-gram state $(i, j)$ has occurred fewer than 5 times in the historical dataset, the estimator backs off linearly to the 1st-order Markov probability:
$$P_{\text{final}}(d_t) = \lambda_{(i,j)} P_{\text{2nd-order}}(d_t \mid i, j) + (1 - \lambda_{(i,j)}) P_{\text{1st-order}}(d_t \mid j)$$

---

## 6. Rolling Window ($N = 20$) Estimator (`ROLLING_WINDOW_20`)

Restricts estimation to the most recent $K = 20$ observations:
$$P(d \mid \text{Window}) = \frac{c_{d, [t-20, t-1]} + 1}{20 + 10}$$
Tests the hypothesis that the PRNG exhibits localized clustering or short-term parameter drift.

---

## 7. Exponentially Weighted Moving Average (`EWMA_DECAY`)

Assigns exponentially decaying weights $w_\tau = \lambda^{t - 1 - \tau}$ to observations at time $\tau < t$ with half-life decay parameter $\lambda = 0.95$:
$$P(d_t = d) = \frac{\sum_{\tau=0}^{t-1} \lambda^{t-1-\tau} \mathbb{I}(d_\tau = d) + 1}{\sum_{\tau=0}^{t-1} \lambda^{t-1-\tau} + 10}$$

---

## 8. Optimal Ensemble Stacking Mixture (`ENSEMBLE_OPTIMAL`)

Combines predictions from diverse model families via convex combination:
$$P_{\text{ens}}(d) = w_{\text{null}} P_{\text{null}}(d) + w_{\text{bayes}} P_{\text{bayes}}(d) + w_{\text{markov}} P_{\text{markov-1}}(d)$$
With weights constrained to:
$$w_{\text{null}} = 0.40, \quad w_{\text{bayes}} = 0.35, \quad w_{\text{markov}} = 0.25, \quad \sum w_i = 1.00$$
This regularizes the high-variance Markov transitions against the conservative Bayesian null prior.
