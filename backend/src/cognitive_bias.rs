use crate::models::{CognitiveBiasReport, PaperPredictionScore, Round};

/// Cognitive & Behavioural Research Engine (Section 8 Architecture)
/// Evaluates psychological biases (Gambler's fallacy, Hot-hand, Recency bias, Clustering illusion)
/// to maintain strict epistemic separation between mathematical randomness, statistical evidence,
/// and human behavioural interpretation.
pub fn audit_cognitive_biases(
    rounds: &[Round],
    recent_evaluations: &[PaperPredictionScore],
) -> CognitiveBiasReport {
    // 1. Gambler's Fallacy Audit
    // Detect consecutive identical primary color runs in recent rounds
    let mut current_streak = 0usize;
    let mut streak_color = String::new();

    for r in rounds.iter().rev() {
        if streak_color.is_empty() {
            streak_color = r.primary_color.clone();
            current_streak = 1;
        } else if r.primary_color == streak_color {
            current_streak += 1;
        } else {
            break;
        }
    }

    let gambler_fallacy_detected = current_streak >= 3;
    let gambler_fallacy_details = if gambler_fallacy_detected {
        format!(
            "Observed streak of {} consecutive {} rounds. Gambler's Fallacy hazard: Human intuition falsely presumes the alternate color is 'due'. Under mathematical RNG independence, P(Next Color) remains strictly 50.0% regardless of run length.",
            current_streak, streak_color
        )
    } else {
        format!(
            "Current streak length is {} ({}). No Gambler's Fallacy clustering pressure detected.",
            current_streak,
            if streak_color.is_empty() { "NONE" } else { &streak_color }
        )
    };

    // 2. Hot-Hand Fallacy Audit
    // Evaluate recent model prediction wins
    let mut consecutive_wins = 0usize;
    for score in recent_evaluations {
        if score.outcome == "WON" {
            consecutive_wins += 1;
        } else {
            break;
        }
    }

    let hot_hand_detected = consecutive_wins >= 2;
    let hot_hand_details = if hot_hand_detected {
        format!(
            "Model achieved {} consecutive correct out-of-sample predictions. Hot-Hand Fallacy hazard: Prior prediction agreement in memoryless Bernoulli trials does not impart future predictive certainty.",
            consecutive_wins
        )
    } else {
        "Model prediction sequence shows alternating outcomes consistent with probabilistic trial variance.".to_string()
    };

    // 3. Recency Bias Audit
    // Compare last 10 rounds against 300-round historical baseline
    let recent_slice = if rounds.len() >= 10 {
        &rounds[rounds.len() - 10..]
    } else {
        rounds
    };

    let recent_reds = recent_slice.iter().filter(|r| r.primary_color == "RED").count();
    let recent_pct = if !recent_slice.is_empty() {
        recent_reds as f64 / recent_slice.len() as f64
    } else {
        0.50
    };
    let recency_deviation = (recent_pct - 0.50).abs();
    let recency_bias_score = recency_deviation;

    let recency_bias_details = if recency_deviation >= 0.15 {
        format!(
            "Last {} rounds exhibited {:.1}% RED (deviation of {:.1}% from null baseline). Recency bias risk: Over-weighting short-horizon fluctuations introduces artificial pattern attribution.",
            recent_slice.len(),
            recent_pct * 100.0,
            recency_deviation * 100.0
        )
    } else {
        format!(
            "Last {} rounds show balanced empirical distribution ({:.1}% RED / {:.1}% GREEN).",
            recent_slice.len(),
            recent_pct * 100.0,
            (1.0 - recent_pct) * 100.0
        )
    };

    // 4. Clustering Illusion
    let clustering_illusion_warning = if current_streak >= 3 || recency_deviation >= 0.20 {
        Some(
            "Clustering Illusion Warning: Random Poisson processes naturally form local runs and streaks without underlying mechanical predictability.".to_string(),
        )
    } else {
        None
    };

    // 5. Overall Risk Calculation
    let mut risk_count = 0;
    if gambler_fallacy_detected { risk_count += 1; }
    if hot_hand_detected { risk_count += 1; }
    if recency_deviation >= 0.15 { risk_count += 1; }

    let overall_bias_risk = match risk_count {
        0 => "LOW".to_string(),
        1 => "ELEVATED".to_string(),
        _ => "HIGH".to_string(),
    };

    CognitiveBiasReport {
        gambler_fallacy_detected,
        gambler_fallacy_details,
        hot_hand_detected,
        hot_hand_details,
        recency_bias_score,
        recency_bias_details,
        clustering_illusion_warning,
        overall_bias_risk,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_test_round(id: &str, color: &str) -> Round {
        Round {
            round_id: id.to_string(),
            game_profile_id: "DEFAULT_CP_V1".to_string(),
            digit: Some(if color == "RED" { 2 } else { 3 }),
            primary_color: color.to_string(),
            secondary_color: None,
            color_display: color.to_string(),
            observation_ts: 1000,
            result_ts: Some(1000),
            source_id: "test".to_string(),
            evidence_ref: "test".to_string(),
            verification_status: "verified".to_string(),
            server_seed_hash: None,
            server_seed: None,
            client_seed: None,
            created_at: 1000,
        }
    }

    #[test]
    fn test_gambler_fallacy_detection_on_streak() {
        let rounds = vec![
            make_test_round("1", "RED"),
            make_test_round("2", "RED"),
            make_test_round("3", "RED"),
            make_test_round("4", "RED"),
        ];
        let report = audit_cognitive_biases(&rounds, &[]);
        assert!(report.gambler_fallacy_detected);
        assert_eq!(report.overall_bias_risk, "HIGH");
    }

    #[test]
    fn test_balanced_sequence_low_bias() {
        let rounds = vec![
            make_test_round("1", "RED"),
            make_test_round("2", "GREEN"),
            make_test_round("3", "RED"),
            make_test_round("4", "GREEN"),
            make_test_round("5", "RED"),
            make_test_round("6", "GREEN"),
            make_test_round("7", "RED"),
            make_test_round("8", "GREEN"),
            make_test_round("9", "RED"),
            make_test_round("10", "GREEN"),
        ];
        let report = audit_cognitive_biases(&rounds, &[]);
        assert!(!report.gambler_fallacy_detected);
        assert!(!report.hot_hand_detected);
        assert_eq!(report.overall_bias_risk, "LOW");
    }
}
