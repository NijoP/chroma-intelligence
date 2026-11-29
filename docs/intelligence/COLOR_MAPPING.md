# Color-to-Number Mapping & Payout Mechanics

## 1. Verified Mapping Table

| Digit | Primary Color | Violet Indicator | Formal Set | Payout on Exact Digit | Payout on Primary Color |
|---|---|---|---|---|---|
| **0** | RED | **YES** | $\{0\} \subset E_R \cap E_V$ | 9.0x | 1.47x (Split Rule) |
| **1** | GREEN | NO | $\{1\} \subset E_G \setminus E_V$ | 9.0x | 1.96x |
| **2** | RED | NO | $\{2\} \subset E_R \setminus E_V$ | 9.0x | 1.96x |
| **3** | GREEN | NO | $\{3\} \subset E_G \setminus E_V$ | 9.0x | 1.96x |
| **4** | RED | NO | $\{4\} \subset E_R \setminus E_V$ | 9.0x | 1.96x |
| **5** | GREEN | **YES** | $\{5\} \subset E_G \cap E_V$ | 9.0x | 1.47x (Split Rule) |
| **6** | RED | NO | $\{6\} \subset E_R \setminus E_V$ | 9.0x | 1.96x |
| **7** | GREEN | NO | $\{7\} \subset E_G \setminus E_V$ | 9.0x | 1.96x |
| **8** | RED | NO | $\{8\} \subset E_R \setminus E_V$ | 9.0x | 1.96x |
| **9** | GREEN | NO | $\{9\} \subset E_G \setminus E_V$ | 9.0x | 1.96x |

## 2. Expected Value & House Edge Analysis

For a unit stake on Red ($S = 1.00$):
* Outcomes $\{2, 4, 6, 8\}$ (40% probability): Win $1.96 \times 1.00 = 1.96$.
* Outcome $\{0\}$ (10% probability): Win $1.47 \times 1.00 = 1.47$ (dual split payout).
* Outcomes $\{1, 3, 5, 7, 9\}$ (50% probability): Loss of $1.00$.

Expected Return:
$$E[\text{Return}] = 0.40 \times 1.96 + 0.10 \times 1.47 + 0.50 \times 0.00 = 0.784 + 0.147 = 0.931$$

$$\text{House Edge} = 1 - E[\text{Return}] = 1 - 0.931 = 0.069 = 6.90\%$$

The operator edge is primarily derived from the split dividend on numbers 0 and 5, analogous to the single green zero in European Roulette.
