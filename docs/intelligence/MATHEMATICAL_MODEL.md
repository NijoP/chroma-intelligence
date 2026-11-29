# Mathematical Model & Probability Foundations

## 1. Probability Measure Space

Let the sample space of a single round outcome be $\Omega = \{0, 1, 2, 3, 4, 5, 6, 7, 8, 9\}$.

Under the assumption of an unbiased uniform random number generator:
$$P(\omega = d) = \frac{1}{10} = 0.10 \quad \forall d \in \Omega$$

### 2. Events & Color Indicator Mappings

Define the indicator random variables for the three observable colors:
* **Event Red ($E_R$):** The outcome digit belongs to $\{0, 2, 4, 6, 8\}$.
  $$P(E_R) = \sum_{d \in \{0,2,4,6,8\}} P(d) = 5 \times 0.10 = 0.50$$
* **Event Green ($E_G$):** The outcome digit belongs to $\{1, 3, 5, 7, 9\}$.
  $$P(E_G) = \sum_{d \in \{1,3,5,7,9\}} P(d) = 5 \times 0.10 = 0.50$$
* **Event Violet ($E_V$):** The outcome digit belongs to $\{0, 5\}$.
  $$P(E_V) = \sum_{d \in \{0,5\}} P(d) = 2 \times 0.10 = 0.20$$

### 3. Overlapping Indicators & Normalization Fallacy

Notice that:
$$E_R \cap E_G = \emptyset \implies P(E_R \cup E_G) = 1.00$$
$$E_R \cap E_V = \{0\}, \quad P(E_R \cap E_V) = 0.10$$
$$E_G \cap E_V = \{5\}, \quad P(E_G \cap E_V) = 0.10$$

> **Critical Rule:** Violet is not mutually exclusive with Red or Green. Red and Green form a complete partition of $\Omega$, while Violet is an overlapping secondary indicator. Attempting to normalize $P(E_R) + P(E_G) + P(E_V) = 0.50 + 0.50 + 0.20 = 1.20$ down to $100\%$ is a mathematical error that distorts statistical modeling.
