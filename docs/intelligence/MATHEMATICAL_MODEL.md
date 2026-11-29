# Mathematical Model & Probability Foundations

## 1. Probability Measure Space

Let the discrete sample space of a single round outcome be:
$$\Omega = \{0, 1, 2, 3, 4, 5, 6, 7, 8, 9\}$$

Under the null hypothesis of an unbiased, memoryless uniform random number generator (RNG):
$$P(\omega = d) = \frac{1}{10} = 0.10 \quad \forall d \in \Omega$$

$$\sum_{d=0}^{9} P(d) = 1.00 \quad (100.0\%)$$

---

## 2. Events & Color Indicator Mappings

Define the indicator events for the three observable colors:

### A. Event Red ($E_R$)
The outcome digit belongs to the set of even digits $\{0, 2, 4, 6, 8\}$:
$$P(E_R) = \sum_{d \in \{0,2,4,6,8\}} P(d) = P(0) + P(2) + P(4) + P(6) + P(8)$$
Under baseline uniform:
$$P(E_R) = 5 \times 0.10 = 0.50 \quad (50.0\%)$$

### B. Event Green ($E_G$)
The outcome digit belongs to the set of odd digits $\{1, 3, 5, 7, 9\}$:
$$P(E_G) = \sum_{d \in \{1,3,5,7,9\}} P(d) = P(1) + P(3) + P(5) + P(7) + P(9)$$
Under baseline uniform:
$$P(E_G) = 5 \times 0.10 = 0.50 \quad (50.0\%)$$

### C. Event Violet ($E_V$) — Dual Overlapping Indicator
The outcome digit belongs to $\{0, 5\}$:
$$P(E_V) = \sum_{d \in \{0,5\}} P(d) = P(0) + P(5)$$
Under baseline uniform:
$$P(E_V) = 2 \times 0.10 = 0.20 \quad (20.0\%)$$

---

## 3. The Overlapping Probabilities Theorem & Normalization Fallacy

Observe the intersection relationships:
$$E_R \cap E_G = \emptyset \implies P(E_R \cup E_G) = P(E_R) + P(E_G) = 0.50 + 0.50 = 1.00$$
$$E_R \cap E_V = \{0\}, \quad P(E_R \cap E_V) = P(0) = 0.10$$
$$E_G \cap E_V = \{5\}, \quad P(E_G \cap E_V) = P(5) = 0.10$$

### Why Total Indicator Probability Sums to 120%
$$P(E_R) + P(E_G) + P(E_V) = 0.50 + 0.50 + 0.20 = 1.20 \quad (120.0\%)$$

> [!CAUTION]
> **Normalization Fallacy:**
> In Indian Color Prediction, Violet is not mutually exclusive with Red or Green.
> Red and Green form a complete binary partition of $\Omega$. Violet is a dual bonus indicator occurring simultaneously with Red (on digit 0) and Green (on digit 5).
> Normalizing $P(E_R) + P(E_G) + P(E_V)$ to $100\%$ (e.g. dividing by $1.20$ to yield $41.67\%$, $41.67\%$, $16.67\%$) is mathematically invalid and violates Kolmogorov's axioms. It corrupts scoring rules (Brier score and log loss) and misrepresents empirical house edge calculations.

---

## 4. Bayesian Dirichlet-Multinomial Updating for Next-Round Forecasts

To avoid overfitting to zero frequencies on small samples while honoring prior uncertainty:
1. **Prior:** Symmetric Dirichlet distribution over 10 digits with concentration parameters $\alpha_0 = \dots = \alpha_9 = 1.0$ (Laplace uniform prior).
2. **Likelihood:** Multinomial count vector $\mathbf{c} = (c_0, c_1, \dots, c_9)$ where $\sum c_d = N$.
3. **Posterior Mean:**
   $$P(d \mid \mathbf{c}) = \frac{c_d + 1}{N + 10}$$
   Note that $\sum_{d=0}^9 P(d \mid \mathbf{c}) \equiv 1.00$ holds identically.

From these posterior digit probabilities, color indicators are derived strictly without ad-hoc distortion:
$$P(\text{Red}) = P(0 \mid \mathbf{c}) + P(2 \mid \mathbf{c}) + P(4 \mid \mathbf{c}) + P(6 \mid \mathbf{c}) + P(8 \mid \mathbf{c})$$
$$P(\text{Green}) = P(1 \mid \mathbf{c}) + P(3 \mid \mathbf{c}) + P(5 \mid \mathbf{c}) + P(7 \mid \mathbf{c}) + P(9 \mid \mathbf{c})$$
$$P(\text{Violet}) = P(0 \mid \mathbf{c}) + P(5 \mid \mathbf{c})$$

---

## 5. Wilson Score Confidence Intervals

For proportion $\hat{p} = \frac{c}{N}$ at confidence level $1 - \alpha = 0.95$ ($z = 1.95996$):
$$\tilde{n} = N + z^2, \quad \tilde{p} = \frac{c + \frac{z^2}{2}}{\tilde{n}}$$
$$\text{Margin} = \frac{z}{\tilde{n}} \sqrt{\frac{c(N - c)}{N} + \frac{z^2}{4}}$$
$$\text{CI}_{95} = \left[\max(0, \tilde{p} - \text{Margin}), \min(1, \tilde{p} + \text{Margin})\right]$$
