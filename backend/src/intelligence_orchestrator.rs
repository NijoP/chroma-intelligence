use crate::{
    cognitive_bias::audit_cognitive_biases,
    db::Database,
    models::{
        EvidenceExplanation, NextColourForecast, PredictionSnapshot, ResearchReasoning8Q, Round,
        RoundDecisionStatus, SelfImprovementReport,
    },
    stats::{compute_advanced_optimization, compute_next_colour_forecast},
};

/// Cognitive Intelligence Orchestrator
/// Coordinates situation awareness, statistical reasoning, probability calibration,
/// cognitive bias detection, and evidence explanations into a single unified forecast.
pub struct IntelligenceOrchestrator;

fn apply_frozen_snapshot_to_forecast(
    forecast: &mut NextColourForecast,
    snap: PredictionSnapshot,
) {
    forecast.immutable_snapshot_token = snap.id;
    forecast.selected_model_name = snap.model_version;
    if let Ok(ind) = serde_json::from_str::<Vec<crate::models::ColorIndicatorProb>>(&snap.color_indicators_json) {
        if !ind.is_empty() {
            forecast.color_indicators = ind;
        }
    }
    if snap.leading_color == "RED" || snap.leading_color == "GREEN" {
        forecast.leading_estimate = snap.leading_color;
        forecast.leading_estimate_prob = snap.leading_prob;
    }
    if let Some(pd) = snap.predicted_digit {
        forecast.leading_digit = pd;
    }
    if let Some(pdp) = snap.predicted_digit_prob {
        forecast.leading_digit_prob = pdp;
    }
}

impl IntelligenceOrchestrator {
    /// Generate an authoritative, evidence-driven next colour forecast
    /// Strictly guarantees invariant: target_round_id == active_betting_round_id
    pub fn generate_forecast(
        rounds: &[Round],
        active_betting_round_id: &str,
        time_remaining_secs: Option<i32>,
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

        // 2. Perform walk-forward model optimization audit & evaluate genuine Colour OOS skill
        let advanced = compute_advanced_optimization(rounds, active_betting_round_id);
        let top_model = advanced.models_ranked.first();

        // 3. Evaluate Genuine Walk-Forward Statistical Validity (True Paired DM p-value & OOS BSS)
        // Strictly align model name & validation state with the Adaptive Colour Research Engine
        // that actually computed prob_red, prob_green, and leading_estimate!
        let cp_bss = forecast.colour_performance.brier_skill_score;
        let cp_dm_p = forecast.colour_performance.dm_p_value;
        let active_name = forecast.selected_model_name.clone();
        let is_model_degraded = rounds.len() < 30 || cp_bss <= 0.0 || cp_dm_p >= 0.05;

        if rounds.is_empty() {
            forecast.baseline_retained = true;
            forecast.leading_estimate = "EQUILIBRIUM (NO SIGNAL)".to_string();
            forecast.leading_estimate_prob = 0.5000;
            forecast.leading_margin_over_baseline = 0.0000;
            forecast.selected_model_name = "Uniform Null Baseline (Retained)".to_string();
            forecast.confidence_label = "No live rounds available (50/50 Baseline)".to_string();
            forecast.research_intelligence_state = "NO_LIVE_DATA".to_string();
            forecast.status_badge_color = "GREY".to_string();
            forecast.status_explanation = "Awaiting verified live observations.".to_string();

            for indicator in &mut forecast.color_indicators {
                match indicator.color.as_str() {
                    "RED" => indicator.probability = 0.5000,
                    "GREEN" => indicator.probability = 0.5000,
                    "VIOLET" => indicator.probability = 0.2000,
                    _ => {}
                }
            }
            for digit in &mut forecast.digit_probabilities {
                digit.probability = 0.1000;
            }
        } else if is_model_degraded {
            forecast.baseline_retained = true;
            forecast.selected_model_name = active_name.clone();
            forecast.confidence_label = format!(
                "{} — Not Validated vs Null (OOS BSS: {:+.2}%, DM p = {:.3})",
                active_name,
                cp_bss * 100.0,
                cp_dm_p
            );
            forecast.research_intelligence_state = forecast
                .adaptive_research
                .as_ref()
                .map(|a| a.signal_tier.clone())
                .unwrap_or_else(|| "EMPIRICAL_DIRECTIONAL_UNVALIDATED".to_string());
            forecast.status_badge_color = "YELLOW".to_string();
            forecast.status_explanation = format!(
                "Active estimator {} ({:.2}% {}) selected by lowest causal OOS Brier (BSS {:+.2}% on N={}), but Diebold-Mariano p = {:.3} (>= 0.05) does not establish statistically significant predictive edge over 50/50.",
                active_name,
                forecast.leading_estimate_prob * 100.0,
                forecast.leading_estimate,
                cp_bss * 100.0,
                forecast.colour_performance.total_evaluated,
                cp_dm_p
            );
        } else {
            forecast.baseline_retained = false;
            forecast.selected_model_name = active_name.clone();
            forecast.confidence_label = format!(
                "{} Validated OOS (BSS: +{:.2}%, DM p = {:.4})",
                active_name,
                cp_bss * 100.0,
                cp_dm_p
            );
            forecast.research_intelligence_state = "VALIDATED_EDGE".to_string();
            forecast.status_badge_color = "GREEN".to_string();
            forecast.status_explanation = format!(
                "{} achieved statistically significant OOS improvement vs 50/50 (BSS {:+.2}%, DM p = {:.4} < 0.05).",
                active_name,
                cp_bss * 100.0,
                cp_dm_p
            );
        }

        // 4. Synchronize coherently with Frozen Snapshot in Ledger (Name + Colour Probs + Digit immutable!)
        if let Some(database) = db {
            if let Ok(Some(snap)) = database.get_pending_prediction_for_round(active_betting_round_id) {
                apply_frozen_snapshot_to_forecast(&mut forecast, snap);
            }
        }

        // 5. Cognitive & Behavioural Bias Audit (Section 8)
        let bias_report = audit_cognitive_biases(rounds, &forecast.recent_paper_scores);
        forecast.cognitive_bias = Some(bias_report);

        // 6. Why Engine: Causal Reasoning & Explanation (Section 9)
        let last_round = rounds.last();
        let last_color = last_round.map(|r| r.color_display.as_str()).unwrap_or("UNKNOWN");
        let last_digit = last_round.and_then(|r| r.digit).unwrap_or(0);

        let why_red = if rounds.is_empty() {
            "Red parity holds 50.0% probability under uniform null baseline prior.".to_string()
        } else {
            format!(
                "{} estimates RED probability at {:.2}% (even digits [0, 2, 4, 6, 8]); cumulative empirical frequency factor {:.3}x.",
                active_name,
                forecast.color_indicators.iter().find(|c| c.color == "RED").map(|c| c.probability * 100.0).unwrap_or(50.0),
                advanced.explanation.markov_conditional_factor
            )
        };

        let why_green = if rounds.is_empty() {
            "Green parity holds 50.0% probability under uniform null baseline prior.".to_string()
        } else {
            format!(
                "{} estimates GREEN probability at {:.2}% (odd digits [1, 3, 5, 7, 9]).",
                active_name,
                forecast.color_indicators.iter().find(|c| c.color == "GREEN").map(|c| c.probability * 100.0).unwrap_or(50.0)
            )
        };

        let why_equilibrium = if is_model_degraded {
            format!(
                "{} achieved walk-forward OOS BSS {:+.2}% (DM p={:.3}); displaying adaptive estimate transparently with unvalidated statistical edge disclosure.",
                active_name,
                cp_bss * 100.0,
                cp_dm_p
            )
        } else {
            format!("{} shows calibrated OOS improvement over 50/50 baseline.", active_name)
        };

        let why_estimate_changed = if let Some(lr) = last_round {
            format!(
                "Round #{} settled with digit {} ({}), updating shared sample to {} verified rounds and recalculating all candidate families A–H.",
                lr.round_id, last_digit, last_color, rounds.len()
            )
        } else {
            "Initial state initialized from prior benchmark.".to_string()
        };

        let why_degraded = if is_model_degraded {
            format!(
                "{} achieved {:.1}% walk-forward accuracy (OOS Brier {:.4}, DM p={:.3}), failing to prove p < 0.05 improvement over 50.0% null benchmark.",
                active_name,
                forecast.colour_performance.overall_accuracy * 100.0,
                forecast.colour_performance.brier_score,
                cp_dm_p
            )
        } else {
            "Active adaptive model maintains positive Brier Skill Score (DM p < 0.05).".to_string()
        };

        let why_waiting = match time_remaining_secs {
            Some(secs) if secs <= 4 => "Betting window is LOCKED (T-4s cutoff). State is sealed pending outcome revelation from server RNG.".to_string(),
            Some(secs) => format!(
                "Active betting window open with {}s remaining. Decision window closes at T-4s.",
                secs
            ),
            None => "Awaiting observed countdown frame from authorized browser bridge.".to_string(),
        };

        let missing_evidence = vec![
            "Unrevealed server seed plaintext (cryptographically hidden before settlement)".to_string(),
            "Client seed influence unobservable due to unauthenticated guest session perimeter".to_string(),
            "True RNG source entropy (in-house vs external hardware RNG certified)".to_string(),
        ];

        let selected_model_rationale = format!(
            "Selected {} strictly via lowest causal walk-forward OOS Brier ({:.4}, BSS {:+.2}%, DM p={:.3} across N={} OOS rounds).{}",
            active_name,
            forecast.colour_performance.brier_score,
            cp_bss * 100.0,
            cp_dm_p,
            forecast.colour_performance.total_evaluated,
            if is_model_degraded { " Null hypothesis not rejected; observe-only caution advised." } else { "" }
        );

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

        let seq_verdict = forecast
            .sequential_patterns
            .as_ref()
            .map(|s| s.statistical_verdict.clone())
            .unwrap_or_else(|| "Sequential analysis pending.".to_string());
        let top_compat_reason = forecast
            .compatible_digits
            .first()
            .map(|c| c.selection_rationale.clone())
            .unwrap_or_else(|| "Uniform 20% conditional distribution within leading colour.".to_string());
        let cp = &forecast.colour_performance;
        let dp = &forecast.digit_performance;

        forecast.reasoning_8q = Some(ResearchReasoning8Q {
            why_colour_selected: format!(
                "{} was selected at {:.2}% posterior probability (Dirichlet alpha=5 conjugate estimate over N={} verified rounds) vs {:.2}% for the alternate colour.",
                forecast.leading_estimate,
                forecast.leading_estimate_prob * 100.0,
                rounds.len(),
                (1.0 - forecast.leading_estimate_prob) * 100.0
            ),
            why_digit_selected: format!(
                "Among the 5 digits matching {}, Digit {} ranked #1 at {:.2}% overall ({:.2}% conditional within {}): {}",
                forecast.leading_estimate,
                forecast.leading_digit,
                forecast.leading_digit_prob * 100.0,
                forecast.leading_digit_conditional_prob * 100.0,
                forecast.leading_estimate,
                top_compat_reason
            ),
            influencing_observations: match last_round {
                Some(lr) => format!(
                    "Latest settled round #{} (Digit {}, {}), cumulative N={} verified live rounds, and causal walk-forward windows (20/50/100 rounds) shaped both marginal counts and Markov-1 shrinkage weights.",
                    lr.round_id, last_digit, last_color, rounds.len()
                ),
                None => "Prior uniform parameters only (no live rounds settled yet).".to_string(),
            },
            sequential_evidence: seq_verdict,
            model_used: forecast.selected_model_name.clone(),
            theoretical_baseline: "Uniform i.i.d. Null: P(RED)=50.0%, P(GREEN)=50.0%, P(VIOLET)=20.0% (overlapping), P(each digit 0..9)=10.0%, P(digit | chosen colour)=20.0%.".to_string(),
            uncertainty_assessment: format!(
                "Colour OOS Brier {:.4} (Null {:.4}, DM p = {:.3}); Digit OOS Log-Loss {:.4} (Null {:.4}, DM p = {:.3}). Sample variance remains wide at N={}.",
                cp.brier_score, cp.baseline_brier, cp.dm_p_value, dp.digit_log_loss, dp.baseline_digit_log_loss, dp.dm_p_value, rounds.len()
            ),
            out_of_sample_skill_summary: if !is_model_degraded && cp.brier_skill_score > 0.0 {
                format!(
                    "Statistically significant out-of-sample colour improvement demonstrated: OOS Acc {:.1}%, BSS {:+.2}%, DM p = {:.4} (<0.05).",
                    cp.overall_accuracy * 100.0, cp.brier_skill_score * 100.0, cp.dm_p_value
                )
            } else {
                format!(
                    "No statistically validated predictive edge over baseline yet: Colour OOS Acc {:.1}% (BSS {:+.2}%, DM p = {:.3} >= 0.05); Digit Top-1 {:.1}% / Top-3 {:.1}%.",
                    cp.overall_accuracy * 100.0, cp.brier_skill_score * 100.0, cp.dm_p_value, dp.top1_accuracy * 100.0, dp.top3_accuracy * 100.0
                )
            },
        });

        // Section 6: Pattern-Based Research Status + Explicit Position Status (never claims "SAFE")
        let mut pattern_flags = Vec::new();
        if rounds.len() < 30 {
            pattern_flags.push("LOW_OBSERVATION_COUNT".to_string());
        }
        if let Some(ref st) = forecast.streak_intelligence {
            if st.active_streak_length >= 4 {
                pattern_flags.push("LONG_STREAK_OBSERVED".to_string());
            }
        }
        if let Some(ref pat) = forecast.pattern_intelligence {
            if pat.is_alternating_now {
                pattern_flags.push("ALTERNATING_SEQUENCE_OBSERVED".to_string());
            }
            if pat.pattern_stats.iter().any(|p| p.pattern == pat.current_trailing_pattern && p.occurrences >= 5) {
                pattern_flags.push("REPEATED_PATTERN_OBSERVED".to_string());
            }
        }
        if let Some(ref seq) = forecast.sequential_patterns {
            if seq.change_point_detected {
                pattern_flags.push("DISTRIBUTION_SHIFT".to_string());
            }
        }
        if let Some(tm) = top_model {
            if tm.stability_metric >= 0.10 {
                pattern_flags.push("UNSTABLE_MODEL".to_string());
            }
        }

        let primary_research_status = if rounds.len() < 30 {
            "LOW_OBSERVATION_COUNT".to_string()
        } else if !is_model_degraded && cp.brier_skill_score > 0.0 {
            "VALIDATED_SIGNAL".to_string()
        } else if cp.brier_skill_score > 0.0 {
            "EXPERIMENTAL_SIGNAL".to_string()
        } else {
            "NO_VALIDATED_PREDICTIVE_SIGNAL".to_string()
        };

        let (position_status, skip_recommended, decision_note) = if rounds.is_empty() {
            (
                "LIVE_FEED_UNAVAILABLE".to_string(),
                true,
                "No verified rounds observed. Connect authorized browser bridge first.".to_string(),
            )
        } else if rounds.len() < 30 {
            (
                "INSUFFICIENT_EVIDENCE".to_string(),
                true,
                format!("Only {} rounds recorded (minimum 30 required for walk-forward validation). Observe only.", rounds.len()),
            )
        } else if !is_model_degraded && cp.brier_skill_score > 0.0 {
            (
                "PAPER_POSITION_AVAILABLE".to_string(),
                false,
                format!("Out-of-sample colour BSS {:+.2}% (DM p={:.4} < 0.05). Fixed ₹20+₹10 paper simulation available; never risk-free.", cp.brier_skill_score * 100.0, cp.dm_p_value),
            )
        } else {
            (
                "OBSERVE_ONLY".to_string(),
                true,
                format!("No validated edge over 50/50 baseline (BSS {:+.2}%, DM p={:.3} >= 0.05). Paper simulation allowed for research logging only; live wagering skip advised.", cp.brier_skill_score * 100.0, cp.dm_p_value),
            )
        };

        forecast.round_decision = Some(RoundDecisionStatus {
            pattern_status: primary_research_status,
            pattern_flags,
            position_status,
            colour_allocation_inr: 20.0,
            digit_allocation_inr: 10.0,
            total_allocation_inr: 30.0,
            starting_bankroll_inr: 300.0,
            skip_recommended,
            decision_note,
        });

        // Section 9: Self-Improvement Report (aggregated from historical settled snapshots & walk-forward telemetry)
        let snaps = db.and_then(|d| d.get_prediction_snapshots(300).ok()).unwrap_or_default();
        let settled_snaps: Vec<_> = snaps.into_iter().filter(|s| s.status == "SETTLED").collect();
        let both_ok = settled_snaps.iter().filter(|s| s.combined_outcome.as_deref() == Some("BOTH_CORRECT")).count();
        let part_ok = settled_snaps.iter().filter(|s| s.combined_outcome.as_deref() == Some("PARTIALLY_CORRECT")).count();
        let both_no = settled_snaps.iter().filter(|s| s.combined_outcome.as_deref() == Some("BOTH_INCORRECT")).count();
        let snap_total = settled_snaps.len();
        let snap_col_hits = settled_snaps.iter().filter(|s| s.evaluated_outcome.as_deref() == Some("CORRECT")).count();
        let snap_dig1_hits = settled_snaps.iter().filter(|s| s.digit_outcome.as_deref() == Some("TOP1_HIT")).count();
        let snap_dig3_hits = settled_snaps.iter().filter(|s| matches!(s.digit_outcome.as_deref(), Some("TOP1_HIT") | Some("TOP3_HIT"))).count();

        let markov_bss = advanced
            .models_ranked
            .iter()
            .find(|m| m.model_id == "MARKOV_1ST_ORDER")
            .map(|m| m.brier_skill_score)
            .unwrap_or(0.0);
        let recent_degraded = cp.total_evaluated >= 20 && cp.rolling_20_acc + 0.05 < cp.overall_accuracy;
        let streak_helpful = forecast
            .streak_intelligence
            .as_ref()
            .map(|st| st.comparable_streak_samples >= 15 && (st.conditional_next_red_prob - 0.50).abs() > 0.05)
            .unwrap_or(false);

        forecast.self_improvement = Some(SelfImprovementReport {
            total_snapshots_evaluated: snap_total,
            colour_hit_rate: if snap_total > 0 { snap_col_hits as f64 / snap_total as f64 } else { cp.overall_accuracy },
            digit_top1_rate: if snap_total > 0 && snap_dig1_hits > 0 { snap_dig1_hits as f64 / snap_total as f64 } else { dp.top1_accuracy },
            digit_top3_rate: if snap_total > 0 && snap_dig3_hits > 0 { snap_dig3_hits as f64 / snap_total as f64 } else { dp.top3_accuracy },
            both_correct_count: both_ok,
            partially_correct_count: part_ok,
            both_incorrect_count: both_no,
            streak_feature_helpful: streak_helpful,
            transition_model_vs_baseline_bss: markov_bss,
            recent_degradation_detected: recent_degraded,
            recommended_regularization_alpha: if recent_degraded || markov_bss < 0.0 { 10.0 } else { 5.0 },
            calibration_note: if recent_degraded {
                "Recent-20 accuracy trailed cumulative average by >5%; stronger shrinkage (alpha=10) prevents overfitting short noise."
                    .to_string()
            } else if markov_bss < 0.0 {
                "1st-Order Markov underperformed Null baseline out-of-sample (negative BSS); model retains Dirichlet(5) marginal regularization."
                    .to_string()
            } else {
                "Dirichlet(alpha=5) parameters stable across rolling validation windows; no single-round overreaction permitted."
                    .to_string()
            },
        });

        forecast
    }

    /// Canonical Next Colour Intelligence Engine
    /// Implements all 11 specification steps from Directive Section 2:
    /// 1. Retrieve available historical observations (verified vs simulated separation).
    /// 2. Validate source and chronological order.
    /// 3. Identify next eligible target round.
    /// 4. Analyse historical number and colour distributions.
    /// 5. Analyse recent transitions and sequences.
    /// 6. Compare statistical models via walk-forward testing.
    /// 7. Calculate Red and Green probabilities.
    /// 8. Calculate Violet as separate overlapping indicator.
    /// 9. Select best-supported probability estimate (retains baseline on degradation).
    /// 10. Return estimated leading colour.
    /// 11. Save forecast against correct target round in database.
    pub fn generate_next_colour_forecast(
        db: &Database,
        target_round_override: Option<&str>,
        time_remaining_secs: Option<i32>,
        phase: &str,
    ) -> NextColourForecast {
        // Step 1: Retrieve ALL verified LIVE_WEB_OBSERVED rounds (identical window to Overview/Stats)
        let (raw_rounds, data_source) = db
            .get_research_rounds(100_000)
            .unwrap_or_else(|_| (Vec::new(), "NO_LIVE_DATA".to_string()));

        // Step 2: Validate source and chronological order (timestamp primary, numeric round_id tie-break)
        let mut valid_rounds: Vec<Round> = raw_rounds
            .into_iter()
            .filter(|r| r.digit.map(|d| (0..=9).contains(&d)).unwrap_or(false))
            .collect();
        valid_rounds.sort_by(|a, b| {
            a.observation_ts
                .cmp(&b.observation_ts)
                .then_with(|| a.round_id.parse::<i64>().unwrap_or(0).cmp(&b.round_id.parse::<i64>().unwrap_or(0)))
        });

        // Step 3: Identify next eligible target round
        let target_round_id = match target_round_override {
            Some(t) if !t.is_empty() && t != "AWAITING_LIVE_STREAM" => t.to_string(),
            _ => {
                if let Some(lr) = valid_rounds.last() {
                    if let Ok(num) = lr.round_id.parse::<i64>() {
                        format!("{}", num + 1)
                    } else {
                        "AWAITING_LIVE_STREAM".to_string()
                    }
                } else {
                    "AWAITING_LIVE_STREAM".to_string()
                }
            }
        };

        // Causal Isolation Guarantee: target round's own outcome MUST NEVER be inside its feature history
        valid_rounds.retain(|r| r.round_id != target_round_id);

        // Check Directive 6: Strict Operational State Handling
        if data_source != "LIVE_WEB_OBSERVED" || valid_rounds.is_empty() {
            let mut forecast = Self::generate_forecast(
                &[],
                &target_round_id,
                time_remaining_secs,
                phase,
                None,
            );
            forecast.research_intelligence_state = "NO_LIVE_DATA".to_string();
            forecast.leading_estimate = "NO LIVE DATA".to_string();
            forecast.leading_estimate_prob = 0.5000;
            forecast.leading_margin_over_baseline = 0.0000;
            forecast.status_badge_color = "GREY".to_string();
            forecast.status_explanation = "No live web observations connected. Connect authorized browser bridge on indian.1xbet.com or 1x-bet-indian.com to activate live forecasting.".to_string();
            forecast.selected_model_name = "None (Awaiting Live Feed)".to_string();
            forecast.confidence_label = "No live data available".to_string();
            forecast.data_source = "NO_LIVE_DATA".to_string();
            forecast.immutable_snapshot_token = format!("NO_SNAPSHOT_{}", target_round_id);
            forecast.baseline_retained = true;
            return forecast;
        }

        // Steps 4 to 10: Always run full mathematical & statistical prediction for every live round (>= 1).
        let mut forecast = Self::generate_forecast(
            &valid_rounds,
            &target_round_id,
            time_remaining_secs,
            phase,
            Some(db),
        );

        forecast.data_source = data_source;

        if valid_rounds.len() < 10 {
            forecast.research_intelligence_state = "EARLY_CALIBRATION_PREDICTION".to_string();
            forecast.status_badge_color = "YELLOW".to_string();
            forecast.status_explanation = format!(
                "Empirical {} forecast generated from {} live rounds (warmup calibration completes at 10 rounds).",
                forecast.leading_estimate,
                valid_rounds.len()
            );
            forecast.confidence_label = format!(
                "Early Calibration ({}/10 rounds) — Empirical Directional Estimate",
                valid_rounds.len()
            );
            forecast.baseline_retained = true;
        }

        // Step 11: Enforce identical forecast ID across forecast response, frozen ledger & frontend.
        // Freeze concrete RED/GREEN snapshot ONCE per pending target round so every bet is audited.
        if target_round_id != "AWAITING_LIVE_STREAM" && target_round_id != "AWAITING_TARGET" {
            if let Ok(Some(existing_snap)) = db.get_pending_prediction_for_round(&target_round_id) {
                apply_frozen_snapshot_to_forecast(&mut forecast, existing_snap);
            } else {
                let now = chrono::Utc::now().timestamp_millis();
                let max_observed = valid_rounds.last().map(|r| r.round_id.as_str()).unwrap_or("0");
                let snap_id = format!("PRED_{}_{}", target_round_id, now);
                forecast.immutable_snapshot_token = snap_id.clone();
                let top3_digits = vec![
                    forecast.leading_digit,
                    forecast.second_best_digit,
                    forecast.third_best_digit,
                ];

                // Populate digit prob_delta_from_prev BEFORE freezing the snapshot so persisted ledger rows capture exact deltas
                if let Ok(recent_snaps) = db.get_prediction_snapshots(15) {
                    if let Some(prev_settled) = recent_snaps.iter().find(|s| s.status == "SETTLED" && s.actual_digit.is_some()) {
                        if let Ok(prev_d_probs) = serde_json::from_str::<Vec<crate::models::DigitProb>>(&prev_settled.digit_probabilities_json) {
                            for dp in &mut forecast.digit_probabilities {
                                if let Some(old_dp) = prev_d_probs.iter().find(|x| x.digit == dp.digit) {
                                    dp.prob_delta_from_prev = dp.probability - old_dp.probability;
                                }
                            }
                        }
                    }
                }

                let snap = PredictionSnapshot {
                    id: snap_id,
                    target_round_id: target_round_id.clone(),
                    creation_ts: now,
                    data_snapshot_id: format!("SNAP_DATA_{}", max_observed),
                    max_observed_round_id: max_observed.to_string(),
                    model_version: forecast.selected_model_name.clone(),
                    digit_probabilities_json: serde_json::to_string(&forecast.digit_probabilities)
                        .unwrap_or_else(|_| "[]".to_string()),
                    color_indicators_json: serde_json::to_string(&forecast.color_indicators)
                        .unwrap_or_else(|_| "[]".to_string()),
                    baseline_probabilities_json: serde_json::json!({
                        "RED": 0.50,
                        "GREEN": 0.50,
                        "VIOLET": 0.20,
                        "DIGIT_UNIFORM": 0.10
                    })
                    .to_string(),
                    leading_color: forecast.leading_estimate.clone(),
                    leading_prob: forecast.leading_estimate_prob,
                    status: "PENDING".to_string(),
                    actual_digit: None,
                    actual_color: None,
                    evaluated_outcome: None,
                    brier_loss: None,
                    log_loss: None,
                    error_diagnosis: None,
                    evaluation_ts: None,
                    created_at: now,
                    predicted_digit: Some(forecast.leading_digit),
                    predicted_digit_prob: Some(forecast.leading_digit_prob),
                    predicted_top3_digits_json: Some(serde_json::to_string(&top3_digits).unwrap_or_else(|_| "[]".to_string())),
                    digit_outcome: None,
                    digit_brier_loss: None,
                    digit_log_loss: None,
                    evidence_window: Some(valid_rounds.len()),
                    streak_context: forecast.streak_intelligence.as_ref().map(|s| format!("{} x{}", s.active_streak_color, s.active_streak_length)),
                    detected_pattern: forecast.pattern_intelligence.as_ref().map(|p| p.current_trailing_pattern.clone()),
                    research_status: forecast.round_decision.as_ref().map(|d| d.pattern_status.clone()),
                    combined_outcome: None,
                };
                let _ = db.insert_prediction_snapshot(&snap);
                // Automated Persistent Paper Betting Simulator (₹20 Colour + ₹10 Digit)
                let _ = db.create_paper_sim_position_from_snapshot(&snap, &forecast);
            }
        }

        // Losing-Streak Intelligence over the complete chronological settled ledger
        if let Ok(all_settled) = db.get_all_settled_prediction_snapshots_asc() {
            let report = crate::stats::compute_losing_streak_report(
                &all_settled,
                &forecast.colour_performance,
                forecast.adaptive_research.as_ref(),
            );
            forecast.losing_streak_report = Some(report);
            forecast.sustained_performance = Some(crate::stats::compute_sustained_performance_monitor(&all_settled));
        }

        // Attach transparent previous vs current prediction comparison (Parts 3 & 4)
        if let Ok(recent_snaps) = db.get_prediction_snapshots(15) {
            if let Some(prev_settled) = recent_snaps.iter().find(|s| s.status == "SETTLED" && s.actual_digit.is_some()) {
                let prev_c_inds: Vec<crate::models::ColorIndicatorProb> =
                    serde_json::from_str(&prev_settled.color_indicators_json).unwrap_or_default();
                let prev_red = prev_c_inds.iter().find(|c| c.color == "RED").map(|c| c.probability).unwrap_or_else(|| {
                    if prev_settled.leading_color == "RED" { prev_settled.leading_prob } else { 1.0 - prev_settled.leading_prob }
                });
                let prev_green = prev_c_inds.iter().find(|c| c.color == "GREEN").map(|c| c.probability).unwrap_or_else(|| {
                    if prev_settled.leading_color == "GREEN" { prev_settled.leading_prob } else { 1.0 - prev_settled.leading_prob }
                });
                let cur_red = forecast.color_indicators.iter().find(|c| c.color == "RED").map(|c| c.probability).unwrap_or(0.50);
                let cur_green = forecast.color_indicators.iter().find(|c| c.color == "GREEN").map(|c| c.probability).unwrap_or(0.50);

                if let Ok(prev_d_probs) = serde_json::from_str::<Vec<crate::models::DigitProb>>(&prev_settled.digit_probabilities_json) {
                    for dp in &mut forecast.digit_probabilities {
                        if let Some(old_dp) = prev_d_probs.iter().find(|x| x.digit == dp.digit) {
                            dp.prob_delta_from_prev = dp.probability - old_dp.probability;
                        }
                    }
                }

                forecast.previous_prediction_diff = Some(crate::models::PreviousPredictionDiff {
                    previous_round_id: prev_settled.target_round_id.clone(),
                    previous_predicted_color: prev_settled.leading_color.clone(),
                    previous_predicted_prob: prev_settled.leading_prob,
                    previous_predicted_digit: prev_settled.predicted_digit,
                    previous_red_prob: prev_red,
                    previous_green_prob: prev_green,
                    actual_digit: prev_settled.actual_digit.unwrap_or(0),
                    actual_color: prev_settled.actual_color.clone().unwrap_or_else(|| "UNKNOWN".to_string()),
                    previous_outcome: prev_settled.evaluated_outcome.clone().unwrap_or_else(|| "PENDING".to_string()),
                    current_target_round_id: target_round_id.clone(),
                    current_predicted_color: forecast.leading_estimate.clone(),
                    current_predicted_prob: forecast.leading_estimate_prob,
                    current_predicted_digit: forecast.leading_digit,
                    current_red_prob: cur_red,
                    current_green_prob: cur_green,
                    probability_delta: forecast.leading_estimate_prob - prev_settled.leading_prob,
                    red_prob_delta: cur_red - prev_red,
                    green_prob_delta: cur_green - prev_green,
                });
            }
        }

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
            Some(10),
            "BETTING_OPEN",
            None,
        );
        assert_eq!(forecast.target_round_id, "2026112900613");
    }

    #[test]
    fn test_orchestrator_honest_degraded_baseline_fallback() {
        // Non-empty rounds must always emit a concrete RED/GREEN directional pick
        let rounds = make_test_rounds(100);
        let forecast = IntelligenceOrchestrator::generate_forecast(
            &rounds,
            "2026112900613",
            Some(10),
            "BETTING_OPEN",
            None,
        );
        assert!(
            forecast.leading_estimate == "RED" || forecast.leading_estimate == "GREEN",
            "Live forecast must always predict RED or GREEN, got {}",
            forecast.leading_estimate
        );

        // Empty history retains baseline 50/50/20
        let empty = IntelligenceOrchestrator::generate_forecast(
            &[],
            "2026112900614",
            Some(10),
            "BETTING_OPEN",
            None,
        );
        assert!(empty.baseline_retained);
        let red = empty.color_indicators.iter().find(|c| c.color == "RED").unwrap();
        let green = empty.color_indicators.iter().find(|c| c.color == "GREEN").unwrap();
        let violet = empty.color_indicators.iter().find(|c| c.color == "VIOLET").unwrap();
        assert_eq!(red.probability, 0.50);
        assert_eq!(green.probability, 0.50);
        assert_eq!(violet.probability, 0.20);
        assert!(empty.leading_estimate.contains("EQUILIBRIUM"));
    }

    #[test]
    fn test_orchestrator_why_engine_explanations() {
        let rounds = make_test_rounds(50);
        let forecast = IntelligenceOrchestrator::generate_forecast(
            &rounds,
            "2026112900613",
            Some(10),
            "BETTING_OPEN",
            None,
        );

        let why = forecast.evidence_explanation.expect("Must produce EvidenceExplanation");
        assert!(!why.why_red.is_empty());
        assert!(!why.why_green.is_empty());
        assert!(!why.why_equilibrium.is_empty());
        assert!(!why.missing_evidence.is_empty());
    }

    #[test]
    fn test_generate_next_colour_forecast_end_to_end() {
        let db = Database::new(":memory:").unwrap();
        // Insert 35 verified live-bridge rounds
        for i in 1..=35 {
            let digit = if i % 2 == 0 { 2 } else { 7 };
            let (primary, secondary, display) = if digit == 2 {
                ("RED".to_string(), None, "RED".to_string())
            } else {
                ("GREEN".to_string(), None, "GREEN".to_string())
            };
            let r = Round {
                round_id: format!("2026112900{:03}", i),
                game_profile_id: "DEFAULT_CP_V1".to_string(),
                digit: Some(digit),
                primary_color: primary,
                secondary_color: secondary,
                color_display: display,
                observation_ts: 1000 + (i as i64 * 1000),
                result_ts: Some(1000 + (i as i64 * 1000)),
                source_id: "1xbet-live-bridge".to_string(),
                evidence_ref: "sha256:test".to_string(),
                verification_status: "LIVE_WEB_OBSERVED".to_string(),
                server_seed_hash: None,
                server_seed: None,
                client_seed: None,
                created_at: 1000 + (i as i64 * 1000),
            };
            db.insert_round(&r, "Test verified live round", "1xbet-live-bridge").unwrap();
        }

        let forecast = IntelligenceOrchestrator::generate_next_colour_forecast(
            &db,
            Some("2026112900036"),
            Some(10),
            "BETTING_OPEN",
        );

        assert_eq!(forecast.target_round_id, "2026112900036");
        assert_eq!(forecast.data_source, "LIVE_WEB_OBSERVED");
        assert!(!forecast.selected_model_name.is_empty());
        assert!(!forecast.confidence_label.is_empty());

        // Verify snapshot was persisted in db with identical ID & synchronized leading estimate
        let snap = db.get_pending_prediction_for_round("2026112900036").unwrap().expect("Snapshot must exist");
        assert_eq!(snap.id, forecast.immutable_snapshot_token);
        assert_eq!(snap.target_round_id, "2026112900036");
        assert_eq!(snap.leading_color, forecast.leading_estimate);

        // Subsequent poll for same target round must reuse identical snapshot ID without duplicating
        let forecast2 = IntelligenceOrchestrator::generate_next_colour_forecast(
            &db,
            Some("2026112900036"),
            Some(8),
            "BETTING_OPEN",
        );
        assert_eq!(forecast2.immutable_snapshot_token, snap.id);
    }
}
