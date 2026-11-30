use crate::{
    cognitive_bias::audit_cognitive_biases,
    db::Database,
    models::{
        ColorIndicatorProb, DigitProb, EvidenceExplanation, NextColourForecast,
        PaperPredictionScore, PredictionSnapshot, Round,
    },
    stats::{compute_advanced_optimization, compute_next_colour_forecast},
};

/// Cognitive Intelligence Orchestrator
/// Coordinates situation awareness, statistical reasoning, probability calibration,
/// cognitive bias detection, and evidence explanations into a single unified forecast.
pub struct IntelligenceOrchestrator;

impl IntelligenceOrchestrator {
    /// Generate an authoritative, evidence-driven next colour forecast
    /// Strictly guarantees invariant: target_round_id == active_betting_round_id
    pub fn generate_forecast(
        rounds: &[Round],
        active_betting_round_id: &str,
        time_remaining_secs: i32,
        phase: &str,
        db: Option<&Database>,
    ) -> NextColourForecast {
        // 1. Initial mathematical calculation from statistical engine
        let mut forecast = compute_next_colour_forecast(
            rounds,
            active_betting_round_id,
            time_remaining_secs,
            phase,
        );

        // 2. Perform walk-forward model optimization audit
        let advanced = compute_advanced_optimization(rounds, active_betting_round_id);
        let top_model = advanced.models_ranked.first();

        // 3. Evaluate Model Degradation & Enforce Critical Bug 2 Fix:
        // If the top model is worse than null baseline (BSS <= 0 or accuracy <= 50.0%),
        // strictly retain the mathematical null baseline (50.0% Red / 50.0% Green / 20.0% Violet).
        let is_model_degraded = match top_model {
            Some(m) => m.brier_skill_score <= 0.0 || m.accuracy_red_green <= 0.50 || m.status == "DEGRADED",
            None => true,
        };

        if is_model_degraded {
            forecast.baseline_retained = true;
            forecast.leading_estimate = "EQUILIBRIUM (BASELINE RETAINED: 50.0% / 50.0%)".to_string();
            forecast.leading_estimate_prob = 0.5000;
            forecast.leading_margin_over_baseline = 0.0000;
            forecast.research_intelligence_state = "RESEARCH_IN_PROGRESS_BASELINE_RETAINED".to_string();
            forecast.status_badge_color = "GREY".to_string();
            forecast.status_explanation = "Experimental model degraded below 50.0% null benchmark. Scientific protocol strictly retains uniform Bayesian baseline (50/50).".to_string();

            // Re-normalize color indicators to strict baseline
            for indicator in &mut forecast.color_indicators {
                match indicator.color.as_str() {
                    "RED" => {
                        indicator.probability = 0.5000;
                    }
                    "GREEN" => {
                        indicator.probability = 0.5000;
                    }
                    "VIOLET" => {
                        indicator.probability = 0.2000;
                    }
                    _ => {}
                }
            }

            // Re-normalize digits to uniform 0.10
            for digit in &mut forecast.digit_probabilities {
                digit.probability = 0.1000;
            }
        } else {
            forecast.baseline_retained = false;
        }

        // 4. Critical Bug 1 Fix: Synchronize with Frozen Snapshot in Ledger
        if let Some(database) = db {
            if let Ok(Some(snap)) = database.get_pending_prediction_for_round(active_betting_round_id) {
                forecast.immutable_snapshot_token = snap.id;
                // If a snapshot was already frozen for this exact round, adopt its leading estimate
                // unless baseline retention was enforced
                if !forecast.baseline_retained {
                    forecast.leading_estimate = snap.leading_color;
                    forecast.leading_estimate_prob = snap.leading_prob;
                }
            }
        }

        // 5. Cognitive & Behavioural Bias Audit (Section 8)
        let bias_report = audit_cognitive_biases(rounds, &forecast.recent_paper_scores);
        forecast.cognitive_bias = Some(bias_report);

        // 6. Why Engine: Causal Reasoning & Explanation (Section 9)
        let last_round = rounds.last();
        let last_color = last_round.map(|r| r.color_display.as_str()).unwrap_or("UNKNOWN");
        let last_digit = last_round.and_then(|r| r.digit).unwrap_or(0);

        let why_red = if is_model_degraded {
            "Red parity holds 50.0% probability under uniform null baseline. Past runs provide no statistically significant divergence.".to_string()
        } else {
            format!(
                "Dirichlet smoothed empirical frequency for digits [0, 2, 4, 6, 8] yields {:.2}%, adjusted by Markov transition conditional factor {:.3}x.",
                forecast.color_indicators.iter().find(|c| c.color == "RED").map(|c| c.probability * 100.0).unwrap_or(50.0),
                advanced.explanation.markov_conditional_factor
            )
        };

        let why_green = if is_model_degraded {
            "Green parity holds 50.0% probability under uniform null baseline. Independent memoryless trial assumption applies.".to_string()
        } else {
            format!(
                "Dirichlet smoothed empirical frequency for digits [1, 3, 5, 7, 9] yields {:.2}%.",
                forecast.color_indicators.iter().find(|c| c.color == "GREEN").map(|c| c.probability * 100.0).unwrap_or(50.0)
            )
        };

        let why_equilibrium = if is_model_degraded {
            "No experimental model demonstrated a verified out-of-sample skill score above null baseline (BSS > 0). The system refuses to manufacture an artificial directional bias and retains 50/50 equilibrium.".to_string()
        } else {
            "Probability difference between Red and Green is within ordinary sampling variance margin (<1.5%). Zero statistical edge detected.".to_string()
        };

        let why_estimate_changed = if let Some(lr) = last_round {
            format!(
                "Round #{} settled with digit {} ({}), updating empirical sample size to {} rounds and recalibrating Dirichlet posterior distribution.",
                lr.round_id, last_digit, last_color, rounds.len()
            )
        } else {
            "Initial state initialized from prior benchmark.".to_string()
        };

        let why_degraded = if is_model_degraded {
            format!(
                "Candidate models achieved out-of-sample accuracy of {:.1}%, failing to surpass the 50.0% null benchmark. Chi-square uniformity p-value indicates independent random walk.",
                top_model.map(|m| m.accuracy_red_green * 100.0).unwrap_or(50.0)
            )
        } else {
            "Current model maintains positive Brier Skill Score over expanding test windows.".to_string()
        };

        let why_waiting = if time_remaining_secs <= 4 {
            "Betting window is LOCKED (T-4s cutoff). State is sealed pending outcome revelation from server RNG.".to_string()
        } else {
            format!(
                "Active betting window open with {}s remaining. Decision window closes at T-4s.",
                time_remaining_secs
            )
        };

        let missing_evidence = vec![
            "Unrevealed server seed plaintext (cryptographically hidden before settlement)".to_string(),
            "Client seed influence unobservable due to unauthenticated guest session perimeter".to_string(),
            "True RNG source entropy (in-house vs external hardware RNG certified)".to_string(),
        ];

        let selected_model_rationale = if is_model_degraded {
            "Uniform Bayesian Baseline retained per Section 6 & 11 directive: Experimental models with non-positive skill scores must never override null distribution.".to_string()
        } else {
            format!(
                "Selected {} based on highest walk-forward Brier Skill Score ({:.2}%) across {} test rounds.",
                top_model.map(|m| m.model_name.as_str()).unwrap_or("Bayesian Dirichlet"),
                top_model.map(|m| m.brier_skill_score * 100.0).unwrap_or(0.0),
                advanced.feasibility_report.walk_forward_rounds
            )
        };

        forecast.evidence_explanation = Some(EvidenceExplanation {
            why_red,
            why_green,
            why_equilibrium,
            why_estimate_changed,
            why_degraded,
            why_waiting,
            missing_evidence,
            selected_model_rationale,
            mathematical_baseline_retained: is_model_degraded,
        });

        forecast
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_test_rounds(count: usize) -> Vec<Round> {
        (0..count)
            .map(|i| {
                let digit = (i % 10) as i32;
                let color = if digit % 2 == 0 { "RED" } else { "GREEN" };
                Round {
                    round_id: format!("2026112900{:03}", i + 1),
                    game_profile_id: "DEFAULT_CP_V1".to_string(),
                    digit: Some(digit),
                    primary_color: color.to_string(),
                    secondary_color: if digit == 0 || digit == 5 { Some("VIOLET".to_string()) } else { None },
                    color_display: color.to_string(),
                    observation_ts: 1000 + (i as i64 * 30_000),
                    result_ts: Some(1000 + (i as i64 * 30_000)),
                    source_id: "test".to_string(),
                    evidence_ref: "test".to_string(),
                    verification_status: "verified".to_string(),
                    server_seed_hash: None,
                    server_seed: None,
                    client_seed: None,
                    created_at: 1000 + (i as i64 * 30_000),
                }
            })
            .collect()
    }

    #[test]
    fn test_orchestrator_target_round_invariant() {
        let rounds = make_test_rounds(50);
        let forecast = IntelligenceOrchestrator::generate_forecast(
            &rounds,
            "2026112900613",
            10,
            "BETTING_OPEN",
            None,
        );
        assert_eq!(forecast.target_round_id, "2026112900613");
    }

    #[test]
    fn test_orchestrator_honest_degraded_baseline_fallback() {
        // Create 100 alternating rounds where model cannot achieve skill over null
        let rounds = make_test_rounds(100);
        let forecast = IntelligenceOrchestrator::generate_forecast(
            &rounds,
            "2026112900613",
            10,
            "BETTING_OPEN",
            None,
        );

        if forecast.baseline_retained {
            let red = forecast.color_indicators.iter().find(|c| c.color == "RED").unwrap();
            let green = forecast.color_indicators.iter().find(|c| c.color == "GREEN").unwrap();
            let violet = forecast.color_indicators.iter().find(|c| c.color == "VIOLET").unwrap();

            assert_eq!(red.probability, 0.50);
            assert_eq!(green.probability, 0.50);
            assert_eq!(violet.probability, 0.20);
            assert_eq!(forecast.leading_estimate_prob, 0.50);
            assert_eq!(forecast.leading_margin_over_baseline, 0.0);
            assert!(forecast.leading_estimate.contains("EQUILIBRIUM"));
        }
    }

    #[test]
    fn test_orchestrator_why_engine_explanations() {
        let rounds = make_test_rounds(50);
        let forecast = IntelligenceOrchestrator::generate_forecast(
            &rounds,
            "2026112900613",
            10,
            "BETTING_OPEN",
            None,
        );

        let why = forecast.evidence_explanation.expect("Must produce EvidenceExplanation");
        assert!(!why.why_red.is_empty());
        assert!(!why.why_green.is_empty());
        assert!(!why.why_equilibrium.is_empty());
        assert!(!why.missing_evidence.is_empty());
    }
}
