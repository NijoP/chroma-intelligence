# Statistical Methods & Non-Parametric Randomness Testing

## 1. Pearson Chi-Square Goodness-of-Fit Test

To test the null hypothesis $H_0$ that numbers $0..9$ occur with equal frequency $E_i = N / 10$:

$$\chi^2 = \sum_{i=0}^9 \frac{(O_i - E_i)^2}{E_i}$$

Degrees of freedom $\nu = 10 - 1 = 9$. At significance level $\alpha = 0.05$, the critical value is $\chi^2_{0.05, 9} \approx 16.919$. If $\chi^2 < 16.919$, we fail to reject the uniformity null hypothesis.

## 2. Wald-Wolfowitz Runs Test

Evaluates whether the sequence of primary colors (Red vs Green) is consistent with independent identically distributed (i.i.d.) Bernoulli trials.

Let $n_1$ be the number of Red outcomes, $n_2$ be the number of Green outcomes, and $N = n_1 + n_2$. Let $R$ be the total count of runs (continuous sequences of identical color).

Expected number of runs under $H_0$:
$$\mu = \frac{2 n_1 n_2}{N} + 1$$

Variance of runs:
$$\sigma^2 = \frac{2 n_1 n_2 (2 n_1 n_2 - N)}{N^2 (N - 1)}$$

Standardized normal test statistic:
$$Z = \frac{R - \mu}{\sigma}$$

Two-tailed $p$-value:
$$p = 2 \times \left(1 - \Phi(|Z|)\right)$$

Where $\Phi$ is the standard normal cumulative distribution function.

## 3. Autocorrelation Function (ACF)

For binary indicator sequence $x_t \in \{0, 1\}$ (Red=1, Green=0):

$$\rho_k = \frac{\sum_{t=1}^{N-k} (x_t - \bar{x})(x_{t+k} - \bar{x})}{\sum_{t=1}^N (x_t - \bar{x})^2}$$

Significance bounds for white noise at $95\%$ confidence:
$$\text{Bound} = \pm \frac{1.96}{\sqrt{N}}$$

Values within bounds indicate an absence of linear dependency at lag $k$.

## 4. Wilson Score Confidence Interval

For observed proportion $\hat{p} = k / n$:

$$\text{Center} = \frac{\hat{p} + \frac{z^2}{2n}}{1 + \frac{z^2}{n}}, \quad \text{Margin} = \frac{z \sqrt{\frac{\hat{p}(1-\hat{p})}{n} + \frac{z^2}{4n^2}}}{1 + \frac{z^2}{n}}$$

With $z = 1.95996$ for a 95% confidence interval.
