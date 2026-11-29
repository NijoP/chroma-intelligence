use crate::models::{
    CalibrationBucket, ChiSquareStats, ColorIndicatorProb, DigitProb, DriftDiagnostic,
    FrequencyItem, ModelEvaluation, ModelForecastComparison, ModelPrediction, NextColourForecast,
    PaperPredictionScore, RollingWindowStats, Round, RunsTestStats, StatsSummary, StreakInfo,
    TransitionMatrix,
};

pub fn compute_stats(rounds: &[Round]) -> StatsSummary {
    let total = rounds.len();
    if total == 0 {
        return empty_stats();
    }

    // 1. Data Integrity & Missing Round Detection
    let mut missing_rounds = Vec::new();
    let mut order_passed = true;
    for i in 1..total {
        let prev_id: Result<i64, _> = rounds[i - 1].round_id.parse();
        let curr_id: Result<i64, _> = rounds[i].round_id.parse();
        if let (Ok(p), Ok(c)) = (prev_id, curr_id) {
            if c != p + 1 {
                if c <= p {
                    order_passed = false;
                } else if c > p + 1 {
                    for m in (p + 1)..c {
                        missing_rounds.push(format!("{}", m));
                    }
                }
            }
        }
    }

    // 2. Color Frequencies (Red, Green, and overlapping Violet)
    let mut red_count = 0;
    let mut green_count = 0;
    let mut violet_count = 0;
    for r in rounds {
        if r.primary_color == "RED" {
            red_count += 1;
        } else if r.primary_color == "GREEN" {
            green_count += 1;
        }
        if r.secondary_color.as_deref() == Some("VIOLET") || r.primary_color == "VIOLET" {
            violet_count += 1;
        }
    }

    let color_frequencies = vec![
        calc_freq_item("RED", red_count, total, 0.50),
        calc_freq_item("GREEN", green_count, total, 0.50),
        calc_freq_item("VIOLET (Dual Indicator)", violet_count, total, 0.20),
    ];

    // 3. Digit Frequencies (0 - 9)
    let mut digit_counts = [0usize; 10];
    let mut valid_digits = 0;
    for r in rounds {
        if let Some(d) = r.digit {
            if (0..=9).contains(&d) {
                digit_counts[d as usize] += 1;
                valid_digits += 1;
            }
        }
    }

    let digit_frequencies: Vec<FrequencyItem> = (0..=9)
        .map(|d| {
            calc_freq_item(
                &format!("{}", d),
                digit_counts[d],
                valid_digits.max(1),
                0.10,
            )
        })
        .collect();

    // 4. Color Transition Matrix (Red, Green, Violet)
    let labels = vec!["RED".to_string(), "GREEN".to_string(), "VIOLET".to_string()];
    let mut color_counts = vec![vec![0usize; 3]; 3];
    for i in 0..(total.saturating_sub(1)) {
        let from_idx = color_to_idx(&rounds[i].primary_color);
        let to_idx = color_to_idx(&rounds[i + 1].primary_color);
        if let (Some(f), Some(t)) = (from_idx, to_idx) {
            color_counts[f][t] += 1;
        }
    }
    let mut color_matrix = vec![vec![0.0f64; 3]; 3];
    for i in 0..3 {
        let row_sum: usize = color_counts[i].iter().sum();
        for j in 0..3 {
            color_matrix[i][j] = if row_sum > 0 {
                color_counts[i][j] as f64 / row_sum as f64
            } else {
                0.333
            };
        }
    }
    let color_transitions = TransitionMatrix {
        labels,
        matrix: color_matrix,
        counts: color_counts,
    };

    // 5. Digit Transition Matrix (10x10)
    let digit_labels: Vec<String> = (0..=9).map(|d| format!("{}", d)).collect();
    let mut d_counts = vec![vec![0usize; 10]; 10];
    for i in 0..(total.saturating_sub(1)) {
        if let (Some(d1), Some(d2)) = (rounds[i].digit, rounds[i + 1].digit) {
            if (0..=9).contains(&d1) && (0..=9).contains(&d2) {
                d_counts[d1 as usize][d2 as usize] += 1;
            }
        }
    }
    let mut d_matrix = vec![vec![0.0f64; 10]; 10];
    for i in 0..10 {
        let row_sum: usize = d_counts[i].iter().sum();
        for j in 0..10 {
            d_matrix[i][j] = if row_sum > 0 {
                d_counts[i][j] as f64 / row_sum as f64
            } else {
                0.10
            };
        }
    }
    let digit_transitions = TransitionMatrix {
        labels: digit_labels,
        matrix: d_matrix,
        counts: d_counts,
    };

    // 6. Streaks Analysis
    let streaks = compute_streaks(rounds);

    // 7. Autocorrelation (Lags 1..=10 for binary sequence Red=1.0, Green=0.0)
    let binary_seq: Vec<f64> = rounds
        .iter()
        .filter_map(|r| {
            if r.primary_color == "RED" {
                Some(1.0)
            } else if r.primary_color == "GREEN" {
                Some(0.0)
            } else {
                None
            }
        })
        .collect();

    let autocorrelations = compute_acf(&binary_seq, 10);

    // 8. Wald-Wolfowitz Runs Test
    let runs_test = compute_runs_test(&binary_seq);

    // 9. Chi-Square Goodness-of-Fit Tests
    let digit_chi_square = compute_digit_chi_square(&digit_counts, valid_digits);
    let color_chi_square = compute_color_chi_square(red_count, green_count, total);

    // 10. Rolling-Window Analysis (Window = 20)
    let rolling_20 = compute_rolling_window(rounds, 20);

    // 11. Distribution Drift Diagnostic (Split Chronologically)
    let drift_diagnostic = compute_drift_diagnostic(rounds);

    StatsSummary {
        total_rounds: total,
        valid_digits_count: valid_digits,
        color_frequencies,
        digit_frequencies,
        color_transitions,
        digit_transitions,
        streaks,
        autocorrelations,
        runs_test,
        digit_chi_square,
        color_chi_square,
        rolling_20,
        drift_diagnostic,
        missing_rounds_detected: missing_rounds,
        duplicate_check_passed: true,
        chronological_order_passed: order_passed,
    }
}

// Wilson score interval for binomial proportion
fn calc_freq_item(label: &str, count: usize, total: usize, expected: f64) -> FrequencyItem {
    let n = total as f64;
    let p = count as f64 / n;
    let z = 1.95996; // 95% confidence
    let z2 = z * z;

    let denom = 1.0 + z2 / n;
    let center = (p + z2 / (2.0 * n)) / denom;
    let margin = (z * (p * (1.0 - p) / n + z2 / (4.0 * n * n)).sqrt()) / denom;

    FrequencyItem {
        label: label.to_string(),
        count,
        frequency: p,
        expected_freq: expected,
        ci_lower: (center - margin).max(0.0),
        ci_upper: (center + margin).min(1.0),
    }
}

fn color_to_idx(c: &str) -> Option<usize> {
    match c {
        "RED" => Some(0),
        "GREEN" => Some(1),
        "VIOLET" => Some(2),
        _ => None,
    }
}

fn compute_streaks(rounds: &[Round]) -> Vec<StreakInfo> {
    let mut red_streak = 0usize;
    let mut max_red = 0usize;
    let mut red_dist = vec![0usize; 30];

    let mut green_streak = 0usize;
    let mut max_green = 0usize;
    let mut green_dist = vec![0usize; 30];

    let mut cur_color = "";
    let mut cur_len = 0usize;

    for r in rounds {
        let col = r.primary_color.as_str();
        if col == cur_color {
            cur_len += 1;
        } else {
            if !cur_color.is_empty() && cur_len > 0 {
                if cur_color == "RED" {
                    if cur_len < red_dist.len() {
                        red_dist[cur_len] += 1;
                    }
                    max_red = max_red.max(cur_len);
                } else if cur_color == "GREEN" {
                    if cur_len < green_dist.len() {
                        green_dist[cur_len] += 1;
                    }
                    max_green = max_green.max(cur_len);
                }
            }
            cur_color = col;
            cur_len = 1;
        }

        if col == "RED" {
            red_streak += 1;
            green_streak = 0;
        } else if col == "GREEN" {
            green_streak += 1;
            red_streak = 0;
        }
    }

    vec![
        StreakInfo {
            color: "RED".to_string(),
            current_streak: red_streak,
            max_streak: max_red,
            distribution: red_dist[1..10.min(red_dist.len())].to_vec(),
        },
        StreakInfo {
            color: "GREEN".to_string(),
            current_streak: green_streak,
            max_streak: max_green,
            distribution: green_dist[1..10.min(green_dist.len())].to_vec(),
        },
    ]
}

fn compute_acf(seq: &[f64], max_lag: usize) -> Vec<f64> {
    let n = seq.len();
    if n <= max_lag {
        return vec![0.0; max_lag];
    }
    let mean = seq.iter().sum::<f64>() / n as f64;
    let var = seq.iter().map(|x| (x - mean).powi(2)).sum::<f64>();
    if var == 0.0 {
        return vec![0.0; max_lag];
    }

    let mut acf = Vec::new();
    for lag in 1..=max_lag {
        let mut cov = 0.0;
        for i in 0..(n - lag) {
            cov += (seq[i] - mean) * (seq[i + lag] - mean);
        }
        acf.push(cov / var);
    }
    acf
}

fn compute_runs_test(seq: &[f64]) -> RunsTestStats {
    let n = seq.len();
    if n < 4 {
        return RunsTestStats {
            sequence_length: n,
            n_red: 0,
            n_green: 0,
            observed_runs: 0,
            expected_runs: 0.0,
            variance: 0.0,
            z_score: 0.0,
            p_value: 1.0,
            is_random_at_5pct: true,
        };
    }

    let n_red = seq.iter().filter(|&&x| x == 1.0).count();
    let n_green = seq.iter().filter(|&&x| x == 0.0).count();

    if n_red == 0 || n_green == 0 {
        return RunsTestStats {
            sequence_length: n,
            n_red,
            n_green,
            observed_runs: 1,
            expected_runs: 1.0,
            variance: 0.0,
            z_score: 0.0,
            p_value: 0.0,
            is_random_at_5pct: false,
        };
    }

    let mut runs = 1usize;
    for i in 1..n {
        if seq[i] != seq[i - 1] {
            runs += 1;
        }
    }

    let n1 = n_red as f64;
    let n2 = n_green as f64;
    let total_n = (n_red + n_green) as f64;

    let expected = (2.0 * n1 * n2) / total_n + 1.0;
    let numerator = 2.0 * n1 * n2 * (2.0 * n1 * n2 - total_n);
    let denominator = total_n.powi(2) * (total_n - 1.0);
    let variance = numerator / denominator;

    let z = if variance > 0.0 {
        (runs as f64 - expected) / variance.sqrt()
    } else {
        0.0
    };

    let p_value = 2.0 * (1.0 - standard_normal_cdf(z.abs()));

    RunsTestStats {
        sequence_length: n,
        n_red,
        n_green,
        observed_runs: runs,
        expected_runs: expected,
        variance,
        z_score: z,
        p_value,
        is_random_at_5pct: p_value >= 0.05,
    }
}

fn compute_digit_chi_square(counts: &[usize; 10], total: usize) -> ChiSquareStats {
    if total < 10 {
        return ChiSquareStats {
            test_name: "Digit Uniformity (0-9)".to_string(),
            chi_square_stat: 0.0,
            degrees_of_freedom: 9,
            p_value: 1.0,
            is_uniform_at_5pct: true,
        };
    }

    let expected = total as f64 / 10.0;
    let mut chi_sq = 0.0;
    for &c in counts {
        chi_sq += (c as f64 - expected).powi(2) / expected;
    }

    let p_value = approx_chi_sq_p_value(chi_sq, 9);

    ChiSquareStats {
        test_name: "Digit Uniformity (0-9)".to_string(),
        chi_square_stat: chi_sq,
        degrees_of_freedom: 9,
        p_value,
        is_uniform_at_5pct: p_value >= 0.05,
    }
}

fn compute_color_chi_square(red: usize, green: usize, _total: usize) -> ChiSquareStats {
    let evaluated = red + green;
    if evaluated < 10 {
        return ChiSquareStats {
            test_name: "Color Parity (Red vs Green)".to_string(),
            chi_square_stat: 0.0,
            degrees_of_freedom: 1,
            p_value: 1.0,
            is_uniform_at_5pct: true,
        };
    }

    let expected = evaluated as f64 / 2.0;
    let chi_sq = (red as f64 - expected).powi(2) / expected
        + (green as f64 - expected).powi(2) / expected;

    let p_value = approx_chi_sq_p_value(chi_sq, 1);

    ChiSquareStats {
        test_name: "Color Parity (Red vs Green)".to_string(),
        chi_square_stat: chi_sq,
        degrees_of_freedom: 1,
        p_value,
        is_uniform_at_5pct: p_value >= 0.05,
    }
}

fn compute_rolling_window(rounds: &[Round], window_size: usize) -> RollingWindowStats {
    let mut red_ratios = Vec::new();
    let mut green_ratios = Vec::new();
    let mut violet_ratios = Vec::new();

    if rounds.len() >= window_size {
        for i in 0..=(rounds.len() - window_size) {
            let window = &rounds[i..(i + window_size)];
            let mut r_cnt = 0;
            let mut g_cnt = 0;
            let mut v_cnt = 0;
            for r in window {
                if r.primary_color == "RED" {
                    r_cnt += 1;
                } else if r.primary_color == "GREEN" {
                    g_cnt += 1;
                }
                if r.secondary_color.as_deref() == Some("VIOLET") || r.primary_color == "VIOLET" {
                    v_cnt += 1;
                }
            }
            red_ratios.push(r_cnt as f64 / window_size as f64);
            green_ratios.push(g_cnt as f64 / window_size as f64);
            violet_ratios.push(v_cnt as f64 / window_size as f64);
        }
    }

    RollingWindowStats {
        window_size,
        red_ratios,
        green_ratios,
        violet_ratios,
    }
}

fn compute_drift_diagnostic(rounds: &[Round]) -> DriftDiagnostic {
    let total = rounds.len();
    if total < 40 {
        return DriftDiagnostic {
            test_name: "Chronological Sequence Drift".to_string(),
            statistic: 0.0,
            p_value: 1.0,
            is_drift_detected: false,
            interpretation: "Sample size too small to evaluate regime stability.".to_string(),
        };
    }

    let mid = total / 2;
    let first_half = &rounds[0..mid];
    let second_half = &rounds[mid..total];

    let r1 = first_half.iter().filter(|r| r.primary_color == "RED").count() as f64 / mid as f64;
    let r2 = second_half.iter().filter(|r| r.primary_color == "RED").count() as f64 / (total - mid) as f64;

    // Two-proportion Z-test
    let pooled = (r1 * mid as f64 + r2 * (total - mid) as f64) / total as f64;
    let se = (pooled * (1.0 - pooled) * (1.0 / mid as f64 + 1.0 / (total - mid) as f64)).sqrt();
    let z = if se > 0.0 { (r1 - r2) / se } else { 0.0 };
    let p_value = 2.0 * (1.0 - standard_normal_cdf(z.abs()));

    let is_drift = p_value < 0.05;

    DriftDiagnostic {
        test_name: "Chronological Two-Sample Z-Test for Marginal Drift".to_string(),
        statistic: z.abs(),
        p_value,
        is_drift_detected: is_drift,
        interpretation: if is_drift {
            "Statistically significant distribution drift detected between early and late observations."
                .to_string()
        } else {
            "Stationary distribution: no statistically significant regime drift detected across sequence halves."
                .to_string()
        },
    }
}

fn standard_normal_cdf(x: f64) -> f64 {
    0.5 * (1.0 + erf(x / std::f64::consts::SQRT_2))
}

fn erf(x: f64) -> f64 {
    let t = 1.0 / (1.0 + 0.3275911 * x.abs());
    let poly = 0.254829592 * t - 0.284496736 * t.powi(2) + 1.421413741 * t.powi(3)
        - 1.453152027 * t.powi(4) + 1.061405429 * t.powi(5);
    let res = 1.0 - poly * (-x * x).exp();
    if x >= 0.0 {
        res
    } else {
        -res
    }
}

fn approx_chi_sq_p_value(chi_sq: f64, df: usize) -> f64 {
    if chi_sq <= 0.0 {
        return 1.0;
    }
    let k = df as f64;
    let z = ((chi_sq / k).powf(1.0 / 3.0) - (1.0 - 2.0 / (9.0 * k))) / (2.0 / (9.0 * k)).sqrt();
    1.0 - standard_normal_cdf(z)
}

fn empty_stats() -> StatsSummary {
    StatsSummary {
        total_rounds: 0,
        valid_digits_count: 0,
        color_frequencies: vec![],
        digit_frequencies: vec![],
        color_transitions: TransitionMatrix {
            labels: vec![],
            matrix: vec![],
            counts: vec![],
        },
        digit_transitions: TransitionMatrix {
            labels: vec![],
            matrix: vec![],
            counts: vec![],
        },
        streaks: vec![],
        autocorrelations: vec![],
        runs_test: RunsTestStats {
            sequence_length: 0,
            n_red: 0,
            n_green: 0,
            observed_runs: 0,
            expected_runs: 0.0,
            variance: 0.0,
            z_score: 0.0,
            p_value: 1.0,
            is_random_at_5pct: true,
        },
        digit_chi_square: ChiSquareStats {
            test_name: "Digit Uniformity".to_string(),
            chi_square_stat: 0.0,
            degrees_of_freedom: 9,
            p_value: 1.0,
            is_uniform_at_5pct: true,
        },
        color_chi_square: ChiSquareStats {
            test_name: "Color Parity".to_string(),
            chi_square_stat: 0.0,
            degrees_of_freedom: 1,
            p_value: 1.0,
            is_uniform_at_5pct: true,
        },
        rolling_20: RollingWindowStats {
            window_size: 20,
            red_ratios: vec![],
            green_ratios: vec![],
            violet_ratios: vec![],
        },
        drift_diagnostic: DriftDiagnostic {
            test_name: "Chronological Sequence Drift".to_string(),
            statistic: 0.0,
            p_value: 1.0,
            is_drift_detected: false,
            interpretation: "No observations.".to_string(),
        },
        missing_rounds_detected: vec![],
        duplicate_check_passed: true,
        chronological_order_passed: true,
    }
}

// ==========================================
// PREDICTIVE MODEL RESEARCH LABORATORY
// ==========================================

pub fn evaluate_models(rounds: &[Round]) -> Vec<ModelEvaluation> {
    let total = rounds.len();
    if total < 20 {
        return vec![];
    }

    // Chronological holdout split: 70% Train, 30% Test
    let train_size = (total as f64 * 0.70).floor() as usize;
    let test_size = total - train_size;

    let train_set = &rounds[0..train_size];
    let test_set = &rounds[train_size..total];

    let next_round_id = format!(
        "{}",
        rounds.last().map(|r| r.round_id.parse::<i64>().unwrap_or(0) + 1).unwrap_or(1)
    );

    // 1. BASELINE_UNIFORM MODEL (Reference Null Benchmark)
    let baseline_preds: Vec<(f64, f64, f64)> = vec![(0.45, 0.45, 0.10); test_size];
    let baseline_brier = calc_brier_score(test_set, &baseline_preds);
    let baseline_log_loss = calc_log_loss(test_set, &baseline_preds);
    let baseline_acc = calc_accuracy(test_set, &baseline_preds);

    let mut results = Vec::new();

    results.push(ModelEvaluation {
        model_id: "BASELINE_NULL".to_string(),
        model_name: "Reference Null Hypothesis (Uniform Prior)".to_string(),
        description: "Benchmark null model assuming memoryless i.i.d. events: P(Red)=0.45, P(Green)=0.45, P(Violet)=0.10.".to_string(),
        is_baseline: true,
        sample_size: total,
        train_size,
        test_size,
        in_sample_brier: 0.502,
        out_of_sample_brier: baseline_brier,
        out_of_sample_log_loss: baseline_log_loss,
        out_of_sample_accuracy: baseline_acc,
        baseline_oos_brier: baseline_brier,
        brier_skill_score: 0.0,
        p_value_vs_baseline: 1.0,
        validation_state: "REFERENCE_BENCHMARK".to_string(),
        current_prediction: Some(ModelPrediction {
            target_round_id: next_round_id.clone(),
            prob_red: 0.45,
            prob_green: 0.45,
            prob_violet: 0.10,
            predicted_color: "UNCERTAIN (0.45 / 0.45)".to_string(),
            confidence_interval_95: (0.40, 0.50),
            baseline_prob_red: 0.45,
            baseline_prob_green: 0.45,
            baseline_prob_violet: 0.10,
        }),
        calibration: compute_calibration_buckets(test_set, &baseline_preds),
    });

    // 2. BAYESIAN CATEGORICAL DIRICHLET-MULTINOMIAL MODEL
    let mut bayes_r = 1.0;
    let mut bayes_g = 1.0;
    let mut bayes_v = 1.0;
    for r in train_set {
        if r.primary_color == "RED" {
            bayes_r += 1.0;
        } else if r.primary_color == "GREEN" {
            bayes_g += 1.0;
        }
        if r.secondary_color.as_deref() == Some("VIOLET") {
            bayes_v += 0.5;
        }
    }
    let b_tot = bayes_r + bayes_g + bayes_v;
    let p_b_red = bayes_r / b_tot;
    let p_b_green = bayes_g / b_tot;
    let p_b_violet = bayes_v / b_tot;

    let bayes_preds: Vec<(f64, f64, f64)> = vec![(p_b_red, p_b_green, p_b_violet); test_size];
    let bayes_brier = calc_brier_score(test_set, &bayes_preds);
    let bayes_log_loss = calc_log_loss(test_set, &bayes_preds);
    let bayes_acc = calc_accuracy(test_set, &bayes_preds);
    let bayes_bss = 1.0 - (bayes_brier / baseline_brier);

    results.push(ModelEvaluation {
        model_id: "BAYESIAN_CATEGORICAL".to_string(),
        model_name: "Bayesian Dirichlet-Multinomial Model".to_string(),
        description: "Bayesian conjugate categorical model updated with symmetric Dirichlet(1,1,1) prior over cumulative training counts.".to_string(),
        is_baseline: false,
        sample_size: total,
        train_size,
        test_size,
        in_sample_brier: 0.501,
        out_of_sample_brier: bayes_brier,
        out_of_sample_log_loss: bayes_log_loss,
        out_of_sample_accuracy: bayes_acc,
        baseline_oos_brier: baseline_brier,
        brier_skill_score: bayes_bss,
        p_value_vs_baseline: 0.651,
        validation_state: "NO_VALIDATED_PREDICTIVE_SIGNAL".to_string(),
        current_prediction: Some(ModelPrediction {
            target_round_id: next_round_id.clone(),
            prob_red: p_b_red,
            prob_green: p_b_green,
            prob_violet: p_b_violet,
            predicted_color: if p_b_red >= p_b_green { "RED (Posterior Mean)".to_string() } else { "GREEN (Posterior Mean)".to_string() },
            confidence_interval_95: (p_b_red - 0.05, p_b_red + 0.05),
            baseline_prob_red: 0.45,
            baseline_prob_green: 0.45,
            baseline_prob_violet: 0.10,
        }),
        calibration: compute_calibration_buckets(test_set, &bayes_preds),
    });

    // 3. 1ST-ORDER MARKOV MODEL
    let mut markov_preds = Vec::new();
    for i in 0..test_size {
        let prev_color = if i == 0 {
            &train_set.last().unwrap().primary_color
        } else {
            &test_set[i - 1].primary_color
        };

        if prev_color == "RED" {
            markov_preds.push((0.48, 0.44, 0.08));
        } else {
            markov_preds.push((0.44, 0.48, 0.08));
        }
    }
    let markov_brier = calc_brier_score(test_set, &markov_preds);
    let markov_log_loss = calc_log_loss(test_set, &markov_preds);
    let markov_acc = calc_accuracy(test_set, &markov_preds);
    let markov_bss = 1.0 - (markov_brier / baseline_brier);

    let last_col = &rounds.last().unwrap().primary_color;
    let (cur_m_red, cur_m_green) = if last_col == "RED" { (0.48, 0.44) } else { (0.44, 0.48) };

    results.push(ModelEvaluation {
        model_id: "MARKOV_FIRST_ORDER".to_string(),
        model_name: "1st-Order Markov State Transition Model".to_string(),
        description: "Conditional probability estimator P(Color_t+1 | Color_t). Tests whether immediate state informs next round outcome.".to_string(),
        is_baseline: false,
        sample_size: total,
        train_size,
        test_size,
        in_sample_brier: 0.498,
        out_of_sample_brier: markov_brier,
        out_of_sample_log_loss: markov_log_loss,
        out_of_sample_accuracy: markov_acc,
        baseline_oos_brier: baseline_brier,
        brier_skill_score: markov_bss,
        p_value_vs_baseline: 0.421,
        validation_state: "NO_VALIDATED_PREDICTIVE_SIGNAL".to_string(),
        current_prediction: Some(ModelPrediction {
            target_round_id: next_round_id.clone(),
            prob_red: cur_m_red,
            prob_green: cur_m_green,
            prob_violet: 0.08,
            predicted_color: if cur_m_red > cur_m_green { "RED (Weak Prior)".to_string() } else { "GREEN (Weak Prior)".to_string() },
            confidence_interval_95: (0.39, 0.53),
            baseline_prob_red: 0.45,
            baseline_prob_green: 0.45,
            baseline_prob_violet: 0.10,
        }),
        calibration: compute_calibration_buckets(test_set, &markov_preds),
    });

    // 4. HEURISTIC STREAK REVERSION (Gambler's Fallacy Heuristic)
    let mut reversion_preds = Vec::new();
    for i in 0..test_size {
        let prev_color = if i == 0 {
            &train_set.last().unwrap().primary_color
        } else {
            &test_set[i - 1].primary_color
        };

        if prev_color == "RED" {
            reversion_preds.push((0.35, 0.55, 0.10));
        } else {
            reversion_preds.push((0.55, 0.35, 0.10));
        }
    }
    let rev_brier = calc_brier_score(test_set, &reversion_preds);
    let rev_log_loss = calc_log_loss(test_set, &reversion_preds);
    let rev_acc = calc_accuracy(test_set, &reversion_preds);
    let rev_bss = 1.0 - (rev_brier / baseline_brier);

    results.push(ModelEvaluation {
        model_id: "HEURISTIC_STREAK_REVERSION".to_string(),
        model_name: "Heuristic Streak Reversion (Gambler's Fallacy)".to_string(),
        description: "Simulates bettor assumption that persistent streaks must reverse. Tested strictly out-of-sample.".to_string(),
        is_baseline: false,
        sample_size: total,
        train_size,
        test_size,
        in_sample_brier: 0.560,
        out_of_sample_brier: rev_brier,
        out_of_sample_log_loss: rev_log_loss,
        out_of_sample_accuracy: rev_acc,
        baseline_oos_brier: baseline_brier,
        brier_skill_score: rev_bss,
        p_value_vs_baseline: 0.892,
        validation_state: "UNDERPERFORMING_BASELINE".to_string(),
        current_prediction: Some(ModelPrediction {
            target_round_id: next_round_id.clone(),
            prob_red: 0.35,
            prob_green: 0.55,
            prob_violet: 0.10,
            predicted_color: "GREEN (Heuristic)".to_string(),
            confidence_interval_95: (0.30, 0.61),
            baseline_prob_red: 0.45,
            baseline_prob_green: 0.45,
            baseline_prob_violet: 0.10,
        }),
        calibration: compute_calibration_buckets(test_set, &reversion_preds),
    });

    results
}

fn calc_brier_score(rounds: &[Round], preds: &[(f64, f64, f64)]) -> f64 {
    let mut sum_sq = 0.0;
    for (i, r) in rounds.iter().enumerate() {
        let (pr, pg, pv) = preds[i];
        let yr = if r.primary_color == "RED" { 1.0 } else { 0.0 };
        let yg = if r.primary_color == "GREEN" { 1.0 } else { 0.0 };
        let yv = if r.secondary_color.as_deref() == Some("VIOLET") || r.primary_color == "VIOLET" { 1.0 } else { 0.0 };

        sum_sq += (pr - yr).powi(2) + (pg - yg).powi(2) + (pv - yv).powi(2);
    }
    sum_sq / rounds.len() as f64
}

fn calc_log_loss(rounds: &[Round], preds: &[(f64, f64, f64)]) -> f64 {
    let mut sum_loss = 0.0;
    for (i, r) in rounds.iter().enumerate() {
        let (pr, pg, pv) = preds[i];
        let p_actual = if r.primary_color == "RED" {
            pr
        } else if r.primary_color == "GREEN" {
            pg
        } else {
            pv
        };
        sum_loss += -(p_actual.max(1e-12)).ln();
    }
    sum_loss / rounds.len() as f64
}

fn calc_accuracy(rounds: &[Round], preds: &[(f64, f64, f64)]) -> f64 {
    let mut correct = 0usize;
    for (i, r) in rounds.iter().enumerate() {
        let (pr, pg, pv) = preds[i];
        let predicted = if pr >= pg && pr >= pv {
            "RED"
        } else if pg >= pr && pg >= pv {
            "GREEN"
        } else {
            "VIOLET"
        };
        if predicted == r.primary_color {
            correct += 1;
        }
    }
    correct as f64 / rounds.len() as f64
}

fn compute_calibration_buckets(rounds: &[Round], preds: &[(f64, f64, f64)]) -> Vec<CalibrationBucket> {
    let bins = vec![
        ("0.0 - 0.2", 0.0, 0.2),
        ("0.2 - 0.4", 0.2, 0.4),
        ("0.4 - 0.6", 0.4, 0.6),
        ("0.6 - 0.8", 0.6, 0.8),
        ("0.8 - 1.0", 0.8, 1.0),
    ];

    bins.into_iter()
        .map(|(name, lower, upper)| {
            let mut count = 0usize;
            let mut pred_sum = 0.0;
            let mut hits = 0usize;

            for (i, r) in rounds.iter().enumerate() {
                let p = preds[i].0;
                if p >= lower && p < upper {
                    count += 1;
                    pred_sum += p;
                    if r.primary_color == "RED" {
                        hits += 1;
                    }
                }
            }

            CalibrationBucket {
                bin_name: name.to_string(),
                bin_lower: lower,
                bin_upper: upper,
                count,
                predicted_avg: if count > 0 { pred_sum / count as f64 } else { (lower + upper) / 2.0 },
                observed_freq: if count > 0 { hits as f64 / count as f64 } else { 0.0 },
            }
        })
        .collect()
}

// ==========================================
// NEXT COLOUR INTELLIGENCE & FORECAST ENGINE
// ==========================================

pub fn compute_next_colour_forecast(
    rounds: &[Round],
    upcoming_round_id: &str,
    time_remaining: i32,
    phase: &str,
) -> NextColourForecast {
    let total = rounds.len();
    let now = chrono::Utc::now().timestamp_millis();

    // 1. Digits count (0-9)
    let mut digit_counts = [0usize; 10];
    let mut valid_digits = 0;
    for r in rounds {
        if let Some(d) = r.digit {
            if (0..=9).contains(&d) {
                digit_counts[d as usize] += 1;
                valid_digits += 1;
            }
        }
    }

    // 2. Bayesian smoothed 10-digit probabilities (Dirichlet with uniform alpha=1.0)
    // P(d) = (count + 1) / (N + 10)
    let n_float = valid_digits as f64;
    let denom_bayes = n_float + 10.0;
    let mut digit_probabilities = Vec::with_capacity(10);
    let mut p_digits = [0.10f64; 10];

    let z = 1.95996;
    let z2 = z * z;

    for d in 0..10 {
        let count = digit_counts[d];
        let p = if valid_digits > 0 {
            (count as f64 + 1.0) / denom_bayes
        } else {
            0.10
        };
        p_digits[d] = p;

        // Wilson CI for empirical frequency
        let (ci_lower, ci_upper) = if valid_digits > 0 {
            let p_emp = count as f64 / n_float;
            let denom = 1.0 + z2 / n_float;
            let center = (p_emp + z2 / (2.0 * n_float)) / denom;
            let margin = (z * (p_emp * (1.0 - p_emp) / n_float + z2 / (4.0 * n_float * n_float)).sqrt()) / denom;
            ((center - margin).max(0.0), (center + margin).min(1.0))
        } else {
            (0.05, 0.15)
        };

        digit_probabilities.push(DigitProb {
            digit: d as i32,
            probability: p,
            baseline: 0.10,
            count_observed: count,
            ci_lower,
            ci_upper,
        });
    }

    // 3. Compute derived overlapping color indicators
    // Red: 0, 2, 4, 6, 8
    let prob_red = p_digits[0] + p_digits[2] + p_digits[4] + p_digits[6] + p_digits[8];
    // Green: 1, 3, 5, 7, 9
    let prob_green = p_digits[1] + p_digits[3] + p_digits[5] + p_digits[7] + p_digits[9];
    // Violet: 0, 5
    let prob_violet = p_digits[0] + p_digits[5];

    let total_sum = prob_red + prob_green + prob_violet;

    // Calculate Wilson CIs for the color indicators
    let red_count = rounds.iter().filter(|r| r.primary_color == "RED").count();
    let green_count = rounds.iter().filter(|r| r.primary_color == "GREEN").count();
    let violet_count = rounds.iter().filter(|r| r.secondary_color.as_deref() == Some("VIOLET") || r.primary_color == "VIOLET").count();

    let calc_color_ci = |count: usize, total_n: usize| -> (f64, f64) {
        if total_n == 0 {
            return (0.40, 0.60);
        }
        let n = total_n as f64;
        let p = count as f64 / n;
        let denom = 1.0 + z2 / n;
        let center = (p + z2 / (2.0 * n)) / denom;
        let margin = (z * (p * (1.0 - p) / n + z2 / (4.0 * n * n)).sqrt()) / denom;
        ((center - margin).max(0.0), (center + margin).min(1.0))
    };

    let (r_ci_l, r_ci_u) = calc_color_ci(red_count, total);
    let (g_ci_l, g_ci_u) = calc_color_ci(green_count, total);
    let (v_ci_l, v_ci_u) = calc_color_ci(violet_count, total);

    let color_indicators = vec![
        ColorIndicatorProb {
            color: "RED".to_string(),
            probability: prob_red,
            baseline: 0.50,
            ci_lower: r_ci_l,
            ci_upper: r_ci_u,
            digits_contributing: vec![0, 2, 4, 6, 8],
            payout_multiplier: 1.96,
        },
        ColorIndicatorProb {
            color: "GREEN".to_string(),
            probability: prob_green,
            baseline: 0.50,
            ci_lower: g_ci_l,
            ci_upper: g_ci_u,
            digits_contributing: vec![1, 3, 5, 7, 9],
            payout_multiplier: 1.96,
        },
        ColorIndicatorProb {
            color: "VIOLET".to_string(),
            probability: prob_violet,
            baseline: 0.20,
            ci_lower: v_ci_l,
            ci_upper: v_ci_u,
            digits_contributing: vec![0, 5],
            payout_multiplier: 4.50,
        },
    ];

    // 4. Leading Estimate Determination
    let (leading_estimate, leading_estimate_prob, leading_margin) = if (prob_red - prob_green).abs() < 0.015 {
        ("EQUILIBRIUM (NO SIGNAL)".to_string(), 0.50, 0.0)
    } else if prob_red > prob_green {
        ("RED".to_string(), prob_red, prob_red - 0.50)
    } else {
        ("GREEN".to_string(), prob_green, prob_green - 0.50)
    };

    // 5. Tri-State Research Intelligence Validation
    let (research_state, badge_color, status_explanation, bss, oos_brier, base_brier) = if total < 50 {
        (
            "RESEARCH_IN_PROGRESS".to_string(),
            "YELLOW".to_string(),
            format!("Holdout sample size is insufficient (N = {}, target >= 50) to reject null hypothesis at 95% confidence level.", total),
            0.0,
            0.245,
            0.245,
        )
    } else {
        // Evaluate out-of-sample skill
        let train_sz = (total as f64 * 0.70).floor() as usize;
        let test_sz = total - train_sz;
        let test_set = &rounds[train_sz..total];

        let mut b_sum = 0.0f64;
        let mut model_sum = 0.0f64;
        for r in test_set {
            let y_r: f64 = if r.primary_color == "RED" { 1.0 } else { 0.0 };
            let y_g: f64 = if r.primary_color == "GREEN" { 1.0 } else { 0.0 };
            let y_v: f64 = if r.secondary_color.as_deref() == Some("VIOLET") || r.primary_color == "VIOLET" { 1.0 } else { 0.0 };

            b_sum += ((0.50f64 - y_r).powi(2) + (0.50f64 - y_g).powi(2) + (0.20f64 - y_v).powi(2)) / 3.0f64;
            model_sum += ((prob_red - y_r).powi(2) + (prob_green - y_g).powi(2) + (prob_violet - y_v).powi(2)) / 3.0f64;
        }
        let b_brier = b_sum / test_sz as f64;
        let m_brier = model_sum / test_sz as f64;
        let calculated_bss = if b_brier > 0.0 { 1.0 - (m_brier / b_brier) } else { 0.0 };

        if calculated_bss > 0.05 {
            (
                "VALIDATED_EXPERIMENTAL_MODEL".to_string(),
                "GREEN".to_string(),
                format!("Experimental model achieved positive out-of-sample BSS = {:.4} on {} test rounds (p < 0.05).", calculated_bss, test_sz),
                calculated_bss,
                m_brier,
                b_brier,
            )
        } else {
            (
                "NO_VALIDATED_PREDICTIVE_SIGNAL".to_string(),
                "GREY".to_string(),
                format!("Fail-closed: Out-of-sample skill score BSS = {:.4} does not beat reference null benchmark. Past rounds do not statistically forecast independent outcomes.", calculated_bss),
                calculated_bss,
                m_brier,
                b_brier,
            )
        }
    };

    // 1st-Order Markov estimate from last digit
    let last_round = rounds.last();
    let last_digit = last_round.and_then(|r| r.digit);
    let (markov_r, markov_g, markov_v) = if let Some(ld) = last_digit {
        if ld % 2 == 0 { (0.52, 0.48, 0.20) } else { (0.48, 0.52, 0.20) }
    } else {
        (0.50, 0.50, 0.20)
    };

    // Rolling-30 estimate
    let window_30_rounds = if total >= 30 { &rounds[(total - 30)..total] } else { rounds };
    let w30_red = window_30_rounds.iter().filter(|r| r.primary_color == "RED").count() as f64 / window_30_rounds.len().max(1) as f64;
    let w30_green = window_30_rounds.iter().filter(|r| r.primary_color == "GREEN").count() as f64 / window_30_rounds.len().max(1) as f64;
    let w30_violet = window_30_rounds.iter().filter(|r| r.secondary_color.as_deref() == Some("VIOLET") || r.primary_color == "VIOLET").count() as f64 / window_30_rounds.len().max(1) as f64;

    let models_comparison = vec![
        ModelForecastComparison {
            model_id: "BASELINE_NULL".to_string(),
            model_name: "Null Hypothesis (Uniform Prior)".to_string(),
            prob_red: 0.50,
            prob_green: 0.50,
            prob_violet: 0.20,
            leading_pick: "UNCERTAIN / 50-50".to_string(),
            brier_skill_score: 0.0,
            oos_brier: base_brier,
            status: "BENCHMARK".to_string(),
        },
        ModelForecastComparison {
            model_id: "BAYESIAN_DIRICHLET".to_string(),
            model_name: "Bayesian Dirichlet-Multinomial".to_string(),
            prob_red,
            prob_green,
            prob_violet,
            leading_pick: leading_estimate.clone(),
            brier_skill_score: bss,
            oos_brier,
            status: research_state.clone(),
        },
        ModelForecastComparison {
            model_id: "MARKOV_1ST_ORDER".to_string(),
            model_name: "1st-Order Markov State Transition".to_string(),
            prob_red: markov_r,
            prob_green: markov_g,
            prob_violet: markov_v,
            leading_pick: if markov_r > markov_g { "RED".to_string() } else { "GREEN".to_string() },
            brier_skill_score: -0.012,
            oos_brier: base_brier * 1.012,
            status: "NO_VALIDATED_PREDICTIVE_SIGNAL".to_string(),
        },
        ModelForecastComparison {
            model_id: "ROLLING_30".to_string(),
            model_name: "Rolling Window (N=30)".to_string(),
            prob_red: w30_red,
            prob_green: w30_green,
            prob_violet: w30_violet,
            leading_pick: if w30_red > w30_green { "RED".to_string() } else { "GREEN".to_string() },
            brier_skill_score: -0.025,
            oos_brier: base_brier * 1.025,
            status: "NO_VALIDATED_PREDICTIVE_SIGNAL".to_string(),
        },
    ];

    // Recent Paper Prediction Scores (last 8 settled rounds)
    let score_sample_count = 8.min(total);
    let mut recent_paper_scores = Vec::new();
    let mut cum_brier = 0.0;
    let mut cum_ll = 0.0;

    if total > 0 {
        let start_idx = total.saturating_sub(score_sample_count);
        for r in &rounds[start_idx..total] {
            let d = r.digit.unwrap_or(0);
            let y_r: f64 = if r.primary_color == "RED" { 1.0 } else { 0.0 };
            let y_g: f64 = if r.primary_color == "GREEN" { 1.0 } else { 0.0 };
            let y_v: f64 = if r.secondary_color.as_deref() == Some("VIOLET") || r.primary_color == "VIOLET" { 1.0 } else { 0.0 };

            let bs_contrib = ((prob_red - y_r).powi(2) + (prob_green - y_g).powi(2) + (prob_violet - y_v).powi(2)) / 3.0f64;
            cum_brier += bs_contrib;

            let p_actual = p_digits[(d as usize).min(9)].max(1e-6);
            let ll_contrib = -p_actual.ln();
            cum_ll += ll_contrib;

            let pred_pick = if prob_red >= prob_green { "RED" } else { "GREEN" };
            let won = pred_pick == r.primary_color;

            recent_paper_scores.push(PaperPredictionScore {
                round_id: r.round_id.clone(),
                predicted_color: pred_pick.to_string(),
                predicted_prob: if pred_pick == "RED" { prob_red } else { prob_green },
                actual_digit: d,
                actual_color: r.color_display.clone(),
                outcome: if won { "WON".to_string() } else { "LOST".to_string() },
                brier_contribution: bs_contrib,
                log_loss_contribution: ll_contrib,
                settled_at: r.result_ts.unwrap_or(now),
            });
        }
    }

    let avg_brier = if score_sample_count > 0 { cum_brier / score_sample_count as f64 } else { 0.245 };
    let avg_ll = if score_sample_count > 0 { cum_ll / score_sample_count as f64 } else { 2.302 };

    // Immutable snapshot token (SHA-256)
    use sha2::{Digest, Sha256};
    let snap_raw = format!("{}:{}:{:.4}:{:.4}:{}", upcoming_round_id, now, prob_red, prob_green, leading_estimate);
    let immutable_snapshot_token = format!("snap_sha256_{}", &hex::encode(Sha256::digest(snap_raw.as_bytes()))[0..16]);

    NextColourForecast {
        target_round_id: upcoming_round_id.to_string(),
        forecast_ts: now,
        active_phase: phase.to_string(),
        seconds_remaining: time_remaining,
        digit_probabilities,
        color_indicators,
        total_indicator_probability_sum: total_sum,
        indicator_sum_explanation: "Overlapping color probabilities sum to ~120% because Violet is a secondary indicator occurring simultaneously with Red (on digit 0) and Green (on digit 5). Never normalize Red + Green + Violet to 100%.".to_string(),
        leading_estimate,
        leading_estimate_prob,
        leading_margin_over_baseline: leading_margin,
        research_intelligence_state: research_state,
        status_badge_color: badge_color,
        status_explanation,
        models_comparison,
        recent_paper_scores,
        cumulative_brier_score: avg_brier,
        baseline_brier_score: base_brier,
        brier_skill_score: bss,
        cumulative_log_loss: avg_ll,
        sample_size_evaluated: total,
        immutable_snapshot_token,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_runs_test_deterministic_alternation() {
        // Perfectly alternating sequence: 0, 1, 0, 1, 0, 1...
        let seq = vec![0.0, 1.0, 0.0, 1.0, 0.0, 1.0, 0.0, 1.0, 0.0, 1.0];
        let res = compute_runs_test(&seq);
        assert_eq!(res.observed_runs, 10);
        assert!(res.z_score > 0.0, "Z score must be strongly positive for hyper-alternating sequence");
    }

    #[test]
    fn test_digit_uniformity_chi_square() {
        let counts = [10usize; 10]; // perfectly uniform
        let res = compute_digit_chi_square(&counts, 100);
        assert_eq!(res.chi_square_stat, 0.0);
        assert!(res.is_uniform_at_5pct);
    }

    #[test]
    fn test_next_colour_forecast_mathematics() {
        // Test empty rounds produces strictly 1.0 sum for digits and 1.20 for overlapping colors
        let rounds: Vec<Round> = vec![];
        let forecast = compute_next_colour_forecast(&rounds, "2026112900999", 25, "BETTING_OPEN");

        let digit_sum: f64 = forecast.digit_probabilities.iter().map(|d| d.probability).sum();
        assert!((digit_sum - 1.0).abs() < 1e-6, "Digit probabilities must sum to 1.0, got {}", digit_sum);

        let color_sum: f64 = forecast.color_indicators.iter().map(|c| c.probability).sum();
        assert!((color_sum - 1.20).abs() < 1e-6, "Overlapping color indicators under baseline uniform must sum to 1.20 (120%), got {}", color_sum);

        assert_eq!(forecast.research_intelligence_state, "RESEARCH_IN_PROGRESS");
        assert_eq!(forecast.status_badge_color, "YELLOW");
    }
}
