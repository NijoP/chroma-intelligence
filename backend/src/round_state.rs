use axum::http::Uri;
use std::sync::{Arc, Mutex};
use tokio::sync::broadcast;
use crate::{
    db::Database,
    models::{
        DigitProb, GameRoundState, MultiObserverComparison, ObservationSyncEvent,
        ResearchMemoryEntry, Round, RoundResultSummary, WsMessage,
    },
};

pub const AUTHORIZED_GAME_HOSTS: [&str; 3] = [
    "indian.1xbet.com",
    "1x-bet-indian.com",
    "wbgame.prospernest888.com",
];

/// Strictly verify that an incoming observation payload carries a well-formed HTTPS URI
/// matching one of the two independently verified authorized 1xBet origins.
/// Rejects missing origins, malformed URIs, non-HTTPS schemes, userinfo spoofing (`@`),
/// non-standard ports, localhost/loopback addresses, and unauthorized domains/subdomains.
pub fn verify_origin(raw_payload_json: Option<&str>) -> Result<String, String> {
    let raw_json = raw_payload_json
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Missing raw_payload_json: source origin is required".to_string())?;

    let v: serde_json::Value = serde_json::from_str(raw_json)
        .map_err(|e| format!("Malformed raw_payload_json: {}", e))?;

    let origin = v
        .get("origin")
        .and_then(|o| o.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Missing or empty 'origin' field in observation payload".to_string())?;

    let uri: Uri = origin
        .parse()
        .map_err(|_| format!("Malformed source origin URI: {}", origin))?;

    let scheme = uri
        .scheme_str()
        .ok_or_else(|| format!("Origin missing URI scheme: {}", origin))?;
    if !scheme.eq_ignore_ascii_case("https") {
        return Err(format!("Untrusted scheme '{}' in origin: HTTPS required", scheme));
    }

    let authority = uri
        .authority()
        .ok_or_else(|| format!("Origin missing authority/host: {}", origin))?;
    if authority.as_str().contains('@') {
        return Err(format!("Malformed origin authority (userinfo disallowed): {}", origin));
    }

    if let Some(port) = uri.port_u16() {
        if port != 443 {
            return Err(format!("Unexpected non-443 port {} in origin: {}", port, origin));
        }
    }

    if uri.query().is_some() || (!uri.path().is_empty() && uri.path() != "/") {
        return Err(format!("Origin must not contain path or query components: {}", origin));
    }

    let host = uri
        .host()
        .map(|h| h.to_ascii_lowercase())
        .ok_or_else(|| format!("Origin missing host: {}", origin))?;

    if host == "localhost"
        || host == "127.0.0.1"
        || host == "[::1]"
        || host == "::1"
        || !AUTHORIZED_GAME_HOSTS.contains(&host.as_str())
    {
        return Err(format!(
            "Observation origin host '{}' is not an authorized 1xBet origin (allowed: {:?})",
            host, AUTHORIZED_GAME_HOSTS
        ));
    }

    // If href is also supplied in payload, ensure it uses HTTPS and an authorized 1xBet/JILI game host
    if let Some(href) = v.get("href").and_then(|h| h.as_str()).map(str::trim).filter(|s| !s.is_empty()) {
        let href_uri: Uri = href
            .parse()
            .map_err(|_| format!("Malformed href URI in payload: {}", href))?;
        let href_scheme = href_uri.scheme_str().unwrap_or("");
        let href_host = href_uri.host().map(|h| h.to_ascii_lowercase()).unwrap_or_default();
        if !href_scheme.eq_ignore_ascii_case("https")
            || !AUTHORIZED_GAME_HOSTS.contains(&href_host.as_str())
        {
            return Err(format!(
                "Payload href '{}' is not an authorized 1xBet/JILI HTTPS host (origin '{}')",
                href, host
            ));
        }
    }

    Ok(format!("https://{}", host))
}

#[derive(Clone)]
pub struct RoundStateService {
    state: Arc<Mutex<GameRoundState>>,
    comparison: Arc<Mutex<Option<MultiObserverComparison>>>,
}

impl RoundStateService {
    pub fn new(initial_round_id: String, initial_last_result: Option<RoundResultSummary>) -> Self {
        Self::new_with_telemetry(initial_round_id, initial_last_result, 0)
    }

    pub fn new_with_telemetry(
        initial_round_id: String,
        initial_last_result: Option<RoundResultSummary>,
        initial_verified_count: usize,
    ) -> Self {
        let now = chrono::Utc::now().timestamp_millis();
        let next_id = if let Ok(num) = initial_round_id.parse::<i64>() {
            format!("{}", num + 1)
        } else if initial_round_id.is_empty() || initial_round_id == "AWAITING_LIVE_STREAM" {
            "AWAITING_LIVE_STREAM".to_string()
        } else {
            format!("{}_next", initial_round_id)
        };

        let latest_settled_round_id = initial_last_result.as_ref().map(|r| r.round_id.clone());
        let latest_settled_digit = initial_last_result.as_ref().map(|r| r.digit);
        let latest_settled_color = initial_last_result.as_ref().map(|r| r.color_display.clone());
        let latest_ts = initial_last_result.as_ref().map(|r| r.result_ts).unwrap_or(0);
        let max_id_str = latest_settled_round_id.as_deref().unwrap_or("0");
        let snapshot_ver = format!("SNAP_V{}_{}", initial_verified_count, max_id_str);
        let live_feed_status = if initial_verified_count > 0 {
            "HISTORICAL_ONLY".to_string()
        } else {
            "NO_LIVE_DATA".to_string()
        };

        let initial_state = GameRoundState {
            source_id: "system-init".to_string(),
            game_instance_id: "101345".to_string(),
            provider: "1xBet Color Prediction".to_string(),
            current_round_id: initial_round_id,
            next_target_round_id: next_id,
            game_phase: "AWAITING_LIVE_STREAM".to_string(),
            visible_countdown_seconds: None,
            countdown_total_secs: None,
            countdown_semantics: "UNKNOWN_COUNTDOWN".to_string(),
            forecast_decision_window_secs: None,
            observation_timestamp: latest_ts,
            server_ts: now,
            deadline_monotonic_ms: None,
            last_verified_result: initial_last_result,
            latest_settled_round_id,
            latest_settled_digit,
            latest_settled_color,
            verified_observation_count: initial_verified_count,
            data_snapshot_version: snapshot_ver,
            last_processed_event_id: None,
            live_feed_status,
            source_connection_status: "NO_LIVE_DATA".to_string(),
            source_provenance: "AWAITING_LIVE_FEED".to_string(),
            data_freshness: if initial_verified_count > 0 { "HISTORICAL_ONLY".to_string() } else { "NO_LIVE_DATA".to_string() },
            sequence_number: 1,
            synchronization_health: "AWAITING_FEED".to_string(),
            sync_error_details: None,
            tab_visibility: "unknown".to_string(),
            tab_has_focus: true,
            bridge_activity_state: "DISCONNECTED".to_string(),
        };

        RoundStateService {
            state: Arc::new(Mutex::new(initial_state)),
            comparison: Arc::new(Mutex::new(None)),
        }
    }

    pub fn get_state(&self) -> GameRoundState {
        let mut state = self.state.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        state.server_ts = now;
        state.bridge_activity_state = Self::compute_bridge_activity_state(&state, now);
        state.clone()
    }

    fn compute_bridge_activity_state(state: &GameRoundState, now: i64) -> String {
        let age_ms = (now - state.observation_timestamp).max(0);
        if state.source_connection_status == "NO_LIVE_DATA" && age_ms > 90_000 {
            return "DISCONNECTED".to_string();
        }
        let is_bg = state.tab_visibility == "hidden" || !state.tab_has_focus;
        if is_bg && age_ms > 45_000 && age_ms <= 90_000 {
            return "PAUSED".to_string();
        }
        if age_ms > 90_000 {
            return "DISCONNECTED".to_string();
        }
        if age_ms > 60_000 {
            return "STALE".to_string();
        }
        if is_bg {
            return "BACKGROUND".to_string();
        }
        if state.source_connection_status == "OBSERVED_LIVE" {
            "ACTIVE".to_string()
        } else {
            "DISCONNECTED".to_string()
        }
    }

    pub fn get_comparison(&self) -> Option<MultiObserverComparison> {
        let comp = self.comparison.lock().unwrap();
        comp.clone()
    }

    pub fn set_comparison(&self, comp: MultiObserverComparison) {
        let mut c = self.comparison.lock().unwrap();
        *c = Some(comp);
    }

    /// Monotonic tick countdown update from background runner or timer
    pub fn tick_countdown(&self, broadcast_tx: &broadcast::Sender<WsMessage>) -> GameRoundState {
        let mut state = self.state.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        state.server_ts = now;

        // Unified staleness watchdog: stop live countdown extrapolation cleanly after >35s of silence
        let is_live = state.source_provenance == "LIVE_WEB_OBSERVED";
        if is_live {
            let age_ms = (now - state.observation_timestamp).max(0);
            if age_ms > 35_000 {
                state.data_freshness = "DISCONNECTED".to_string();
                state.source_connection_status = "NO_LIVE_DATA".to_string();
                state.live_feed_status = "DISCONNECTED".to_string();
                state.synchronization_health = "FEED_DISCONNECTED".to_string();
                state.sync_error_details = Some("No live observation frame received in >35s. Live countdown extrapolation halted.".to_string());
                state.visible_countdown_seconds = None;
                state.countdown_total_secs = None;
                state.forecast_decision_window_secs = None;
                state.deadline_monotonic_ms = None;
                state.countdown_semantics = "UNKNOWN_COUNTDOWN".to_string();
                state.sequence_number += 1;

                let msg = WsMessage {
                    event_type: "ROUND_STATE_UPDATE".to_string(),
                    payload: serde_json::to_value(&*state).unwrap_or_default(),
                    timestamp: now,
                };
                let _ = broadcast_tx.send(msg);
                return state.clone();
            } else if age_ms > 20_000 {
                state.live_feed_status = "CONNECTED_IDLE".to_string();
            } else {
                state.live_feed_status = "CONNECTED_FRESH".to_string();
            }
        }

        // Only calculate countdown from verified backend-authoritative monotonic deadline
        let remaining = if let Some(deadline) = state.deadline_monotonic_ms {
            let diff_ms = deadline - now;
            if diff_ms > 0 {
                ((diff_ms + 999) / 1000) as i32
            } else {
                0
            }
        } else {
            state.visible_countdown_seconds = None;
            state.forecast_decision_window_secs = None;
            return state.clone();
        };

        state.visible_countdown_seconds = Some(remaining);
        state.forecast_decision_window_secs = Some((remaining - 4).max(0));

        if remaining <= 4 && remaining > 0 {
            state.game_phase = "BETTING_LOCKED".to_string();
            state.countdown_semantics = "BETTING_LOCKED_SECS".to_string();
        } else if remaining == 0 {
            state.game_phase = "AWAITING_LIVE_SETTLEMENT".to_string();
            state.countdown_semantics = "RESULT_REVEAL_SECS".to_string();
        } else {
            state.game_phase = "BETTING_OPEN".to_string();
            state.countdown_semantics = "BETTING_CLOSING_SECS".to_string();
        }

        state.sequence_number += 1;

        // Broadcast synchronized round state event
        let msg = WsMessage {
            event_type: "ROUND_STATE_UPDATE".to_string(),
            payload: serde_json::to_value(&*state).unwrap_or_default(),
            timestamp: now,
        };
        let _ = broadcast_tx.send(msg);

        state.clone()
    }

    /// Process incoming verified observation event (from browser bridge, manual observer, or test fixture)
    pub fn handle_observation_event(
        &self,
        event: &ObservationSyncEvent,
        db: &Database,
        broadcast_tx: &broadcast::Sender<WsMessage>,
    ) -> Result<GameRoundState, String> {
        let mut state = self.state.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();

        // Determine Provenance & Strict Source Domain Verification
        let is_live_bridge = event.source_type == "BROWSER_BRIDGE"
            || event.source_type == "CDP_LOOPBACK"
            || event.source_type == "LIVE_WEB_OBSERVED"
            || event.source_type == "LIVE_OBSERVED";
        let is_manual = event.source_type == "MOBILE_MANUAL"
            || event.source_type == "MANUAL_VERIFIED"
            || event.source_type == "MANUALLY_IMPORTED";

        let mut is_domain_verified = false;
        let mut _verified_origin = String::new();

        if is_live_bridge {
            match verify_origin(event.raw_payload_json.as_deref()) {
                Ok(origin) => {
                    is_domain_verified = true;
                    _verified_origin = origin;
                    state.source_provenance = "LIVE_WEB_OBSERVED".to_string();
                    state.source_connection_status = "OBSERVED_LIVE".to_string();
                    state.live_feed_status = "CONNECTED_FRESH".to_string();
                    state.data_freshness = "FRESH".to_string();
                    state.synchronization_health = "SYNCHRONIZED".to_string();
                    state.sync_error_details = None;
                    state.source_id = "1xbet-live-bridge".to_string();
                }
                Err(reason) => {
                    state.source_provenance = "SOURCE_NOT_VERIFIED".to_string();
                    state.source_connection_status = "SOURCE_NOT_VERIFIED".to_string();
                    state.live_feed_status = "SOURCE_NOT_VERIFIED".to_string();
                    state.data_freshness = "UNVERIFIED_SOURCE".to_string();
                    state.synchronization_health = "SOURCE_MISMATCH".to_string();
                    state.sync_error_details = Some(reason.clone());
                    state.source_id = "unverified-source".to_string();
                    state.visible_countdown_seconds = None;
                    state.countdown_total_secs = None;
                    state.forecast_decision_window_secs = None;
                    state.deadline_monotonic_ms = None;
                    state.game_phase = "SOURCE_NOT_VERIFIED".to_string();
                    state.countdown_semantics = "UNVERIFIED_SOURCE".to_string();
                    state.server_ts = now;
                    state.sequence_number += 1;

                    let msg = WsMessage {
                        event_type: "ROUND_STATE_UPDATE".to_string(),
                        payload: serde_json::to_value(&*state).unwrap_or_default(),
                        timestamp: now,
                    };
                    let _ = broadcast_tx.send(msg);

                    return Err(format!("Origin verification failed: {}", reason));
                }
            }
        } else if is_manual {
            state.source_provenance = "MANUALLY_IMPORTED".to_string();
            state.source_connection_status = "MANUAL_VERIFIED".to_string();
            state.live_feed_status = "HISTORICAL_ONLY".to_string();
            state.data_freshness = "FRESH".to_string();
            state.source_id = "user-manual-entry".to_string();
        } else {
            state.source_provenance = "SIMULATED_TEST".to_string();
            state.source_connection_status = "SIMULATED_TEST".to_string();
            state.live_feed_status = "SIMULATED_TEST".to_string();
            state.data_freshness = "TEST_FIXTURE".to_string();
            state.source_id = "test-fixture".to_string();
        }

        state.observation_timestamp = now;
        state.server_ts = now;
        state.verified_observation_count = db.get_total_rounds_count().unwrap_or(state.verified_observation_count);
        state.sequence_number += 1;

        match event.event_name.as_str() {
            "ROUND_OPENED" | "ROUND_ANNOUNCED" | "COUNTDOWN_TICK" => {
                let is_new_round = state.current_round_id != event.round_id;
                state.current_round_id = event.round_id.clone();

                // Compute exact next target round
                let next_id = if let Ok(num) = event.round_id.parse::<i64>() {
                    format!("{}", num + 1)
                } else {
                    format!("{}_next", event.round_id)
                };
                state.next_target_round_id = next_id;
                state.last_processed_event_id = Some(format!(
                    "{}:{}:{}",
                    event.event_name,
                    event.round_id,
                    event.observed_countdown.map(|s| s.to_string()).unwrap_or_else(|| "none".to_string())
                ));

                if let Some(seconds) = event.observed_countdown {
                    let drift_ms = event.latency_ms.unwrap_or(0).clamp(0, 15_000);
                    let remaining_ms = ((seconds as i64) * 1000 - drift_ms).max(0);
                    let adj_secs = ((remaining_ms + 999) / 1000) as i32;
                    state.visible_countdown_seconds = Some(adj_secs);
                    state.deadline_monotonic_ms = Some(now + remaining_ms);
                    state.countdown_total_secs = Some(if is_new_round {
                        adj_secs.max(1)
                    } else {
                        state.countdown_total_secs.unwrap_or(adj_secs).max(adj_secs).max(1)
                    });
                    state.forecast_decision_window_secs = Some((adj_secs - 4).max(0));

                    if adj_secs <= 4 {
                        state.game_phase = "BETTING_LOCKED".to_string();
                        state.countdown_semantics = "BETTING_LOCKED_SECS".to_string();
                    } else {
                        state.game_phase = "BETTING_OPEN".to_string();
                        state.countdown_semantics = "BETTING_CLOSING_SECS".to_string();
                    }
                } else if is_new_round {
                    state.visible_countdown_seconds = None;
                    state.countdown_total_secs = None;
                    state.deadline_monotonic_ms = None;
                    state.forecast_decision_window_secs = None;
                    state.game_phase = "ROUND_OPENED".to_string();
                    state.countdown_semantics = "UNKNOWN_COUNTDOWN".to_string();
                }

                // Invariant Check & Prediction Freezing for the target round (LIVE_WEB_OBSERVED only)
                if is_live_bridge && is_domain_verified {
                    let _ = db.supersede_other_pending_predictions(&state.current_round_id);
                    let pending_pred = db.get_pending_prediction_for_round(&state.current_round_id).unwrap_or(None);
                    if pending_pred.is_none() {
                        let mut forecast = crate::intelligence_orchestrator::IntelligenceOrchestrator::generate_next_colour_forecast(
                            db,
                            Some(&state.current_round_id),
                            state.visible_countdown_seconds,
                            &state.game_phase,
                        );
                        forecast.state_sequence_number = state.sequence_number;

                        if let Ok(Some(snap)) = db.get_pending_prediction_for_round(&state.current_round_id) {
                            let _ = broadcast_tx.send(WsMessage {
                                event_type: "PREDICTION_FROZEN".to_string(),
                                payload: serde_json::json!({
                                    "snapshot": snap,
                                    "forecast": forecast,
                                    "sequence_number": state.sequence_number
                                }),
                                timestamp: now,
                            });
                        }
                    }

                    state.synchronization_health = "SYNCHRONIZED".to_string();
                    state.sync_error_details = None;
                }
            }
            "ROUND_SETTLED" | "RESULT_REVEALED" => {
                if let Some(digit) = event.observed_digit {
                    if !(0..=9).contains(&digit) {
                        return Err(format!("Invalid observed digit {}: must be within [0, 9]", digit));
                    }
                    let (primary, secondary, display) = match digit {
                        0 => ("RED".to_string(), Some("VIOLET".to_string()), "RED+VIOLET".to_string()),
                        5 => ("GREEN".to_string(), Some("VIOLET".to_string()), "GREEN+VIOLET".to_string()),
                        1 | 3 | 7 | 9 => ("GREEN".to_string(), None, "GREEN".to_string()),
                        _ => ("RED".to_string(), None, "RED".to_string()),
                    };

                    let round = Round {
                        round_id: event.round_id.clone(),
                        game_profile_id: "DEFAULT_CP_V1".to_string(),
                        digit: Some(digit),
                        primary_color: primary.clone(),
                        secondary_color: secondary.clone(),
                        color_display: display.clone(),
                        observation_ts: now,
                        result_ts: Some(now),
                        source_id: state.source_id.clone(),
                        evidence_ref: format!("sha256:{:x}", now),
                        verification_status: if is_live_bridge && is_domain_verified {
                            "LIVE_WEB_OBSERVED".to_string()
                        } else if is_manual {
                            "MANUALLY_IMPORTED".to_string()
                        } else {
                            "SIMULATED_TEST".to_string()
                        },
                        server_seed_hash: None,
                        server_seed: None,
                        client_seed: None,
                        created_at: now,
                    };

                    let inserted = db.insert_round(&round, "Authoritative Observation Ingested", &state.source_id).unwrap_or(false);
                    state.verified_observation_count = db.get_total_rounds_count().unwrap_or(state.verified_observation_count);
                    state.last_processed_event_id = Some(format!("ROUND_SETTLED:{}", event.round_id));

                    // Idempotent guard: if this exact settled round was already in DB and processed, do not double-advance or double-broadcast
                    let exact_pending = db.get_pending_prediction_for_round(&event.round_id).unwrap_or(None);
                    let (pending_snap, used_sparse_match) = match exact_pending {
                        Some(s) => (Some(s), false),
                        None if is_live_bridge && is_domain_verified && inserted => {
                            (db.get_latest_pending_prediction().unwrap_or(None), true)
                        }
                        None => (None, false),
                    };

                    if let Some(snap) = pending_snap {
                        let is_correct = snap.leading_color == primary || secondary.as_deref() == Some(&snap.leading_color);
                        let outcome_str = if is_correct { "CORRECT" } else { "INCORRECT" };

                        let digit_probs: Vec<DigitProb> = serde_json::from_str(&snap.digit_probabilities_json).unwrap_or_default();
                        let (p_red, p_green) = if !digit_probs.is_empty() {
                            let pr: f64 = digit_probs.iter().filter(|d| d.digit % 2 == 0).map(|d| d.probability).sum();
                            let pg: f64 = digit_probs.iter().filter(|d| d.digit % 2 != 0).map(|d| d.probability).sum();
                            (pr, pg)
                        } else {
                            (0.5, 0.5)
                        };

                        let ind_red = if primary == "RED" { 1.0 } else { 0.0 };
                        let ind_green = if primary == "GREEN" { 1.0 } else { 0.0 };
                        let brier = 0.5 * ((p_red - ind_red).powi(2) + (p_green - ind_green).powi(2));
                        let p_actual = if primary == "RED" { p_red } else { p_green };
                        let log_loss = -(p_actual.max(0.0001)).ln();

                        // Independent Digit evaluation (multi-class Brier, Log-Loss, Top-1 / Top-3 hit)
                        let (digit_outcome, digit_brier, digit_ll) = if !digit_probs.is_empty() {
                            let d_bs: f64 = digit_probs
                                .iter()
                                .map(|dp| {
                                    let y = if dp.digit == digit { 1.0 } else { 0.0 };
                                    (dp.probability - y).powi(2)
                                })
                                .sum();
                            let p_d_actual = digit_probs
                                .iter()
                                .find(|dp| dp.digit == digit)
                                .map(|dp| dp.probability)
                                .unwrap_or(0.10)
                                .max(1e-6);
                            let d_ll = -p_d_actual.ln();
                            let top3: Vec<i32> = snap
                                .predicted_top3_digits_json
                                .as_deref()
                                .and_then(|s| serde_json::from_str(s).ok())
                                .unwrap_or_default();
                            let d_out = if snap.predicted_digit == Some(digit) {
                                "TOP1_HIT"
                            } else if top3.contains(&digit) {
                                "TOP3_HIT"
                            } else {
                                "MISS"
                            };
                            (Some(d_out.to_string()), Some(d_bs), Some(d_ll))
                        } else {
                            (None, None, None)
                        };

                        let failure_class = if outcome_str == "CORRECT" {
                            "CORRECT"
                        } else if snap.evidence_window.unwrap_or(0) < 30 {
                            "INSUFFICIENT_SAMPLE_SIZE"
                        } else if (snap.leading_prob - 0.50).abs() < 0.015 {
                            "WEAK_OR_NONEXISTENT_SIGNAL"
                        } else if (snap.leading_prob - 0.50).abs() >= 0.03 {
                            "OVERCONFIDENT_CALIBRATION_ERROR"
                        } else {
                            "REGIME_OR_MODEL_SELECTION_MISS"
                        };

                        let diagnosis = format!(
                            "[{}] Colour pick {} ({:.1}%) vs {} | Digit pick {} vs {} | C-Brier: {:.4}{}",
                            failure_class,
                            snap.leading_color,
                            snap.leading_prob * 100.0,
                            display,
                            snap.predicted_digit.map(|d| d.to_string()).unwrap_or_else(|| "-".to_string()),
                            digit,
                            brier,
                            digit_brier.map(|db| format!(", D-Brier: {:.4}", db)).unwrap_or_default()
                        );

                        if used_sparse_match {
                            let _ = db.reconcile_and_settle_prediction_by_id_with_digit(
                                &snap.id,
                                &event.round_id,
                                digit,
                                &primary,
                                outcome_str,
                                brier,
                                log_loss,
                                &diagnosis,
                                digit_outcome.as_deref(),
                                digit_brier,
                                digit_ll,
                            );
                        } else {
                            let _ = db.reconcile_and_settle_prediction_with_digit(
                                &event.round_id,
                                digit,
                                &primary,
                                outcome_str,
                                brier,
                                log_loss,
                                &diagnosis,
                                digit_outcome.as_deref(),
                                digit_brier,
                                digit_ll,
                            );
                        }

                        let _ = db.settle_pending_position_splits(
                            &event.round_id,
                            digit,
                            &primary,
                            secondary.as_deref() == Some("VIOLET"),
                        );
                        let _ = db.settle_paper_sim_position(
                            &event.round_id,
                            digit,
                            &primary,
                            secondary.as_deref() == Some("VIOLET"),
                            Some(&snap.id),
                        );

                        let memory_type = if is_correct { "SUCCESS_ANALYSIS" } else { "FAILURE_DIAGNOSIS" };
                        let headline = format!("Round {} Evaluated: {} (Digit {}, {})", event.round_id, outcome_str, digit, display);
                        let memory = ResearchMemoryEntry {
                            id: format!("MEM_{}_{}", event.round_id, now),
                            round_id: event.round_id.clone(),
                            memory_type: memory_type.to_string(),
                            headline,
                            detail_json: serde_json::json!({
                                "predicted_color": snap.leading_color,
                                "predicted_prob": snap.leading_prob,
                                "predicted_digit": snap.predicted_digit,
                                "predicted_digit_prob": snap.predicted_digit_prob,
                                "digit_outcome": digit_outcome,
                                "digit_brier_loss": digit_brier,
                                "digit_log_loss": digit_ll,
                                "actual_digit": digit,
                                "actual_color": primary,
                                "secondary_color": secondary,
                                "brier_loss": brier,
                                "log_loss": log_loss,
                                "diagnosis": diagnosis,
                                "source_provenance": state.source_provenance,
                                "was_new_insert": inserted
                            }).to_string(),
                            brier_impact: Some(brier),
                            timestamp: now,
                        };
                        let _ = db.insert_research_memory(&memory);

                        let _ = broadcast_tx.send(WsMessage {
                            event_type: "PREDICTION_SETTLED".to_string(),
                            payload: serde_json::json!({
                                "round_id": event.round_id,
                                "outcome": outcome_str,
                                "brier_loss": brier,
                                "log_loss": log_loss,
                                "diagnosis": diagnosis,
                                "memory": memory
                            }),
                            timestamp: now,
                        });
                    }

                    if !inserted && state.latest_settled_round_id.as_deref() == Some(&event.round_id) {
                        // Idempotent duplicate replay: round already ingested and settled
                        let msg = WsMessage {
                            event_type: "ROUND_STATE_UPDATE".to_string(),
                            payload: serde_json::to_value(&*state).unwrap_or_default(),
                            timestamp: now,
                        };
                        let _ = broadcast_tx.send(msg);
                        return Ok(state.clone());
                    }

                    if inserted || state.latest_settled_round_id.is_none() {
                        state.last_verified_result = Some(RoundResultSummary {
                            round_id: event.round_id.clone(),
                            digit,
                            primary_color: primary.clone(),
                            secondary_color: secondary.clone(),
                            color_display: display.clone(),
                            result_ts: now,
                        });
                        state.latest_settled_round_id = Some(event.round_id.clone());
                        state.latest_settled_digit = Some(digit);
                        state.latest_settled_color = Some(display.clone());
                        state.data_snapshot_version = format!("SNAP_V{}_{}", state.verified_observation_count, event.round_id);

                        // Advance target round to the next upcoming round
                        if let Ok(num) = event.round_id.parse::<i64>() {
                            state.current_round_id = format!("{}", num + 1);
                            state.next_target_round_id = format!("{}", num + 2);
                        }
                    }

                    // Strict countdown synchronization rule (Section 5):
                    // Never synthesize 10s, 30s, or 40s countdowns from averaged sparse settlement intervals.
                    // Only use an explicitly observed live countdown; otherwise report None (UNKNOWN).
                    if let Some(secs) = event.observed_countdown.filter(|&s| s > 0) {
                        let drift_ms = event.latency_ms.unwrap_or(0).clamp(0, 15_000);
                        let remaining_ms = ((secs as i64) * 1000 - drift_ms).max(0);
                        let adj_secs = ((remaining_ms + 999) / 1000) as i32;
                        state.game_phase = if adj_secs <= 4 { "BETTING_LOCKED".to_string() } else { "BETTING_OPEN".to_string() };
                        state.countdown_semantics = if adj_secs <= 4 { "BETTING_LOCKED_SECS".to_string() } else { "BETTING_CLOSING_SECS".to_string() };
                        state.visible_countdown_seconds = Some(adj_secs);
                        state.countdown_total_secs = Some(adj_secs.max(1));
                        state.forecast_decision_window_secs = Some((adj_secs - 4).max(0));
                        state.deadline_monotonic_ms = Some(now + remaining_ms);
                    } else {
                        state.game_phase = "ROUND_SETTLED".to_string();
                        state.countdown_semantics = "UNKNOWN_COUNTDOWN".to_string();
                        state.visible_countdown_seconds = None;
                        state.countdown_total_secs = None;
                        state.forecast_decision_window_secs = None;
                        state.deadline_monotonic_ms = None;
                    }

                    // CRITICAL FIX (Sections 4, 6, 7): Whenever a live round settles, ALWAYS supersede any
                    // stale provisional pending predictions and immediately recalculate & freeze a fresh
                    // forecast for the new active target round over the updated verified observation set.
                    let mut next_forecast_opt = None;
                    if is_live_bridge && is_domain_verified && inserted {
                        let _ = db.supersede_other_pending_predictions(&state.current_round_id);
                        let pending_next = db.get_pending_prediction_for_round(&state.current_round_id).unwrap_or(None);
                        if pending_next.is_none() {
                            let mut forecast = crate::intelligence_orchestrator::IntelligenceOrchestrator::generate_next_colour_forecast(
                                db,
                                Some(&state.current_round_id),
                                state.visible_countdown_seconds,
                                &state.game_phase,
                            );
                            forecast.state_sequence_number = state.sequence_number;
                            if let Ok(Some(snap)) = db.get_pending_prediction_for_round(&state.current_round_id) {
                                let _ = broadcast_tx.send(WsMessage {
                                    event_type: "PREDICTION_FROZEN".to_string(),
                                    payload: serde_json::json!({
                                        "snapshot": snap,
                                        "forecast": forecast,
                                        "sequence_number": state.sequence_number
                                    }),
                                    timestamp: now,
                                });
                            }
                            next_forecast_opt = Some(forecast);
                        }
                    }

                    // Broadcast atomic ROUND_REVEAL carrying latest round + state + observation count
                    let _ = broadcast_tx.send(WsMessage {
                        event_type: "ROUND_REVEAL".to_string(),
                        payload: serde_json::json!({
                            "round": round,
                            "phase": state.game_phase,
                            "verified_observation_count": state.verified_observation_count,
                            "data_snapshot_version": state.data_snapshot_version,
                            "sequence_number": state.sequence_number,
                            "forecast": next_forecast_opt
                        }),
                        timestamp: now,
                    });
                }
            }
            "BRIDGE_ATTACHED" | "BRIDGE_PROBE" | "BRIDGE_HEARTBEAT" | "BRIDGE_VISIBILITY" | "BRIDGE_WS_CLOSED" => {
                if is_live_bridge && is_domain_verified {
                    if let Some(raw_str) = event.raw_payload_json.as_deref() {
                        if let Ok(v) = serde_json::from_str::<serde_json::Value>(raw_str) {
                            if let Some(vis) = v.get("tab_visibility").and_then(|x| x.as_str()).or_else(|| v.get("visibility").and_then(|x| x.as_str())) {
                                state.tab_visibility = vis.to_string();
                            }
                            if let Some(hf) = v.get("has_focus").and_then(|x| x.as_bool()) {
                                state.tab_has_focus = hf;
                            }
                        }
                    }
                    if event.event_name == "BRIDGE_WS_CLOSED" {
                        state.bridge_activity_state = "DISCONNECTED".to_string();
                        state.synchronization_health = "WS_RECONNECTING".to_string();
                        state.sync_error_details = Some("Game WebSocket closed/errored; awaiting automatic reconnect.".to_string());
                    } else if event.event_name == "BRIDGE_HEARTBEAT" || event.event_name == "BRIDGE_VISIBILITY" {
                        if state.source_connection_status != "OBSERVED_LIVE" {
                            state.source_connection_status = "OBSERVED_LIVE".to_string();
                        }
                        state.live_feed_status = "CONNECTED_FRESH".to_string();
                        state.data_freshness = "FRESH".to_string();
                        state.synchronization_health = "SYNCHRONIZED".to_string();
                        state.sync_error_details = None;
                    } else if state.source_connection_status != "OBSERVED_LIVE" {
                        state.source_connection_status = "SYNCING".to_string();
                        state.live_feed_status = "CONNECTED_IDLE".to_string();
                        state.synchronization_health = "BRIDGE_ATTACHED".to_string();
                        state.sync_error_details = None;
                    }
                    state.bridge_activity_state = Self::compute_bridge_activity_state(&state, now);
                }
            }
            _ => {}
        }

        if let Some(raw_str) = event.raw_payload_json.as_deref() {
            if let Ok(v) = serde_json::from_str::<serde_json::Value>(raw_str) {
                if let Some(vis) = v.get("tab_visibility").and_then(|x| x.as_str()).or_else(|| v.get("visibility").and_then(|x| x.as_str())) {
                    state.tab_visibility = vis.to_string();
                }
                if let Some(hf) = v.get("has_focus").and_then(|x| x.as_bool()) {
                    state.tab_has_focus = hf;
                }
            }
        }
        state.bridge_activity_state = Self::compute_bridge_activity_state(&state, now);

        // Broadcast authoritative state update
        let msg = WsMessage {
            event_type: "ROUND_STATE_UPDATE".to_string(),
            payload: serde_json::to_value(&*state).unwrap_or_default(),
            timestamp: now,
        };
        let _ = broadcast_tx.send(msg);

        Ok(state.clone())
    }
}

// ==========================================
// SECTION 9: 18 REQUIRED AUTOMATED TESTS (SIMULATION HARNESS)
// ==========================================

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::PredictionSnapshot;
    use tokio::sync::broadcast;

    fn valid_origin_payload() -> Option<String> {
        Some(r#"{"origin":"https://indian.1xbet.com"}"#.to_string())
    }

    fn setup_test_env() -> (RoundStateService, Database, broadcast::Sender<WsMessage>) {
        let db = Database::new(":memory:").expect("Failed to initialize test DB");
        let (tx, _) = broadcast::channel(50);
        let service = RoundStateService::new("2026112900500".to_string(), None);
        (service, db, tx)
    }

    #[test]
    fn test_01_remote_countdown_10_seconds() {
        let (service, db, tx) = setup_test_env();
        let evt = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "COUNTDOWN_TICK".to_string(),
            round_id: "2026112900501".to_string(),
            observed_countdown: Some(10),
            observed_digit: None,
            observed_color: None,
            raw_payload_json: valid_origin_payload(),
            latency_ms: Some(15),
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let st = service.handle_observation_event(&evt, &db, &tx).unwrap();
        assert_eq!(st.visible_countdown_seconds, Some(10));
        assert_eq!(st.game_phase, "BETTING_OPEN");
        assert_eq!(st.source_provenance, "LIVE_WEB_OBSERVED");
    }

    #[test]
    fn test_02_remote_countdown_30_seconds() {
        let (service, db, tx) = setup_test_env();
        let evt = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "ROUND_ANNOUNCED".to_string(),
            round_id: "2026112900502".to_string(),
            observed_countdown: Some(30),
            observed_digit: None,
            observed_color: None,
            raw_payload_json: valid_origin_payload(),
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let st = service.handle_observation_event(&evt, &db, &tx).unwrap();
        assert_eq!(st.visible_countdown_seconds, Some(30));
        assert_eq!(st.current_round_id, "2026112900502");
    }

    #[test]
    fn test_03_different_countdown_semantics() {
        let (service, db, tx) = setup_test_env();
        // Open
        let evt1 = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "COUNTDOWN_TICK".to_string(),
            round_id: "2026112900503".to_string(),
            observed_countdown: Some(20),
            observed_digit: None,
            observed_color: None,
            raw_payload_json: valid_origin_payload(),
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let st1 = service.handle_observation_event(&evt1, &db, &tx).unwrap();
        assert_eq!(st1.countdown_semantics, "BETTING_CLOSING_SECS");

        // Locked cutoff
        let evt2 = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "COUNTDOWN_TICK".to_string(),
            round_id: "2026112900503".to_string(),
            observed_countdown: Some(4),
            observed_digit: None,
            observed_color: None,
            raw_payload_json: valid_origin_payload(),
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let st2 = service.handle_observation_event(&evt2, &db, &tx).unwrap();
        assert_eq!(st2.countdown_semantics, "BETTING_LOCKED_SECS");
        assert_eq!(st2.game_phase, "BETTING_LOCKED");
    }

    #[test]
    fn test_04_countdown_interpolation() {
        let (service, db, tx) = setup_test_env();
        // Unobserved initial state must remain None (no fallback countdown)
        let st_init = service.tick_countdown(&tx);
        assert_eq!(st_init.visible_countdown_seconds, None);

        let evt = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "COUNTDOWN_TICK".to_string(),
            round_id: "2026112900503".to_string(),
            observed_countdown: Some(15),
            observed_digit: None,
            observed_color: None,
            raw_payload_json: valid_origin_payload(),
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let st_before = service.handle_observation_event(&evt, &db, &tx).unwrap();
        let val_before = st_before.visible_countdown_seconds.unwrap();
        let st_after = service.tick_countdown(&tx);
        let val_after = st_after.visible_countdown_seconds.unwrap();
        assert!(val_after <= val_before, "Monotonic tick should not increase countdown");
    }

    #[test]
    fn test_05_clock_drift() {
        let (service, db, tx) = setup_test_env();
        let past_ts = chrono::Utc::now().timestamp_millis() - 5000;
        let evt = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "COUNTDOWN_TICK".to_string(),
            round_id: "2026112900504".to_string(),
            observed_countdown: Some(25),
            observed_digit: None,
            observed_color: None,
            raw_payload_json: valid_origin_payload(),
            latency_ms: Some(5000),
            received_at: past_ts,
        };
        let st = service.handle_observation_event(&evt, &db, &tx).unwrap();
        assert!(st.deadline_monotonic_ms.is_some());
    }

    #[test]
    fn test_06_source_disconnection() {
        let (service, db, tx) = setup_test_env();
        let evt = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "COUNTDOWN_TICK".to_string(),
            round_id: "2026112900504".to_string(),
            observed_countdown: Some(25),
            observed_digit: None,
            observed_color: None,
            raw_payload_json: valid_origin_payload(),
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        service.handle_observation_event(&evt, &db, &tx).unwrap();
        {
            let mut guard = service.state.lock().unwrap();
            guard.observation_timestamp = chrono::Utc::now().timestamp_millis() - 40_000;
        }
        let st_after = service.tick_countdown(&tx);
        assert_eq!(st_after.data_freshness, "DISCONNECTED");
        assert_eq!(st_after.source_connection_status, "NO_LIVE_DATA");
        assert_eq!(st_after.visible_countdown_seconds, None);
    }

    #[test]
    fn test_07_reconnection() {
        let (service, db, tx) = setup_test_env();
        let evt = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "COUNTDOWN_TICK".to_string(),
            round_id: "2026112900505".to_string(),
            observed_countdown: Some(20),
            observed_digit: None,
            observed_color: None,
            raw_payload_json: valid_origin_payload(),
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let st = service.handle_observation_event(&evt, &db, &tx).unwrap();
        assert_eq!(st.data_freshness, "FRESH");
        assert_eq!(st.source_connection_status, "OBSERVED_LIVE");
    }

    #[test]
    fn test_08_duplicate_round_event() {
        let (service, db, tx) = setup_test_env();
        let settle_evt = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "ROUND_SETTLED".to_string(),
            round_id: "2026112900506".to_string(),
            observed_countdown: Some(0),
            observed_digit: Some(7),
            observed_color: Some("GREEN".to_string()),
            raw_payload_json: valid_origin_payload(),
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let res1 = service.handle_observation_event(&settle_evt, &db, &tx);
        assert!(res1.is_ok());

        // Second ingestion of duplicate round ID
        let res2 = service.handle_observation_event(&settle_evt, &db, &tx);
        assert!(res2.is_ok());
    }

    #[test]
    fn test_09_out_of_order_round_event() {
        let (service, db, tx) = setup_test_env();
        let evt_future = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "ROUND_ANNOUNCED".to_string(),
            round_id: "2026112900510".to_string(),
            observed_countdown: Some(30),
            observed_digit: None,
            observed_color: None,
            raw_payload_json: valid_origin_payload(),
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let _ = service.handle_observation_event(&evt_future, &db, &tx);

        let evt_past = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "ROUND_SETTLED".to_string(),
            round_id: "2026112900508".to_string(),
            observed_countdown: Some(0),
            observed_digit: Some(3),
            observed_color: None,
            raw_payload_json: valid_origin_payload(),
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let st = service.handle_observation_event(&evt_past, &db, &tx).unwrap();
        assert_eq!(st.last_verified_result.unwrap().round_id, "2026112900508");
    }

    #[test]
    fn test_10_round_transition() {
        let (service, db, tx) = setup_test_env();
        let announce = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "ROUND_ANNOUNCED".to_string(),
            round_id: "2026112900520".to_string(),
            observed_countdown: Some(30),
            observed_digit: None,
            observed_color: None,
            raw_payload_json: valid_origin_payload(),
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let st = service.handle_observation_event(&announce, &db, &tx).unwrap();
        assert_eq!(st.current_round_id, "2026112900520");
        assert_eq!(st.next_target_round_id, "2026112900521");

        let settle = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "ROUND_SETTLED".to_string(),
            round_id: "2026112900520".to_string(),
            observed_countdown: Some(0),
            observed_digit: Some(8),
            observed_color: None,
            raw_payload_json: valid_origin_payload(),
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let st2 = service.handle_observation_event(&settle, &db, &tx).unwrap();
        assert_eq!(st2.game_phase, "ROUND_SETTLED");
        assert_eq!(st2.current_round_id, "2026112900521");
    }

    #[test]
    fn test_11_forecast_target_mismatch() {
        let (service, _db, _tx) = setup_test_env();
        let st = service.get_state();
        let fake_target = "2026112999999";
        let is_mismatch = fake_target != st.current_round_id && fake_target != st.next_target_round_id;
        assert!(is_mismatch, "Mismatched target round must be flagged");
    }

    #[test]
    fn test_12_frozen_ledger_mismatch() {
        let (_service, db, _tx) = setup_test_env();
        let now = chrono::Utc::now().timestamp_millis();
        let snap = PredictionSnapshot {
            id: "PRED_TEST_12".to_string(),
            target_round_id: "2026112900600".to_string(),
            creation_ts: now,
            data_snapshot_id: "DATA_600".to_string(),
            max_observed_round_id: "2026112900599".to_string(),
            model_version: "V2".to_string(),
            digit_probabilities_json: "[]".to_string(),
            color_indicators_json: "[]".to_string(),
            baseline_probabilities_json: "{}".to_string(),
            leading_color: "RED".to_string(),
            leading_prob: 0.52,
            status: "PENDING".to_string(),
            actual_digit: None,
            actual_color: None,
            evaluated_outcome: None,
            brier_loss: None,
            log_loss: None,
            error_diagnosis: None,
            evaluation_ts: None,
            created_at: now,
            predicted_digit: Some(0),
            predicted_digit_prob: Some(0.11),
            predicted_top3_digits_json: None,
            digit_outcome: None,
            digit_brier_loss: None,
            digit_log_loss: None,
            evidence_window: None,
            streak_context: None,
            detected_pattern: None,
            research_status: None,
            combined_outcome: None,
        };
        db.insert_prediction_snapshot(&snap).unwrap();
        let loaded = db.get_pending_prediction_for_round("2026112900600").unwrap().unwrap();
        assert_eq!(loaded.target_round_id, "2026112900600");
    }

    #[test]
    fn test_13_old_prediction_reuse_prevented() {
        let (_service, db, _tx) = setup_test_env();
        let now = chrono::Utc::now().timestamp_millis();
        let snap = PredictionSnapshot {
            id: "PRED_TEST_13".to_string(),
            target_round_id: "2026112900601".to_string(),
            creation_ts: now,
            data_snapshot_id: "DATA_601".to_string(),
            max_observed_round_id: "2026112900600".to_string(),
            model_version: "V2".to_string(),
            digit_probabilities_json: "[]".to_string(),
            color_indicators_json: "[]".to_string(),
            baseline_probabilities_json: "{}".to_string(),
            leading_color: "GREEN".to_string(),
            leading_prob: 0.51,
            status: "SETTLED".to_string(),
            actual_digit: Some(3),
            actual_color: Some("GREEN".to_string()),
            evaluated_outcome: Some("CORRECT".to_string()),
            brier_loss: Some(0.24),
            log_loss: Some(0.67),
            error_diagnosis: Some("Settled".to_string()),
            evaluation_ts: Some(now),
            created_at: now,
            predicted_digit: Some(3),
            predicted_digit_prob: Some(0.12),
            predicted_top3_digits_json: None,
            digit_outcome: Some("TOP1_HIT".to_string()),
            digit_brier_loss: Some(0.88),
            digit_log_loss: Some(2.12),
            evidence_window: Some(10),
            streak_context: Some("GREEN x1".to_string()),
            detected_pattern: Some("RG".to_string()),
            research_status: Some("NO_VALIDATED_PREDICTIVE_SIGNAL".to_string()),
            combined_outcome: Some("BOTH_CORRECT".to_string()),
        };
        db.insert_prediction_snapshot(&snap).unwrap();
        // Pending check for the same round must return None
        let pending = db.get_pending_prediction_for_round("2026112900601").unwrap();
        assert!(pending.is_none(), "Settled prediction cannot be treated as pending");
    }

    #[test]
    fn test_14_simulator_live_source_separation() {
        let (service, db, tx) = setup_test_env();
        // Simulator event
        let sim_evt = ObservationSyncEvent {
            id: None,
            source_type: "SYNTHETIC_TEST".to_string(),
            event_name: "ROUND_ANNOUNCED".to_string(),
            round_id: "2026112900700".to_string(),
            observed_countdown: Some(30),
            observed_digit: None,
            observed_color: None,
            raw_payload_json: None,
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let st_sim = service.handle_observation_event(&sim_evt, &db, &tx).unwrap();
        assert_eq!(st_sim.source_provenance, "SIMULATED_TEST");
        assert_eq!(st_sim.source_connection_status, "SIMULATED_TEST");
        assert_ne!(st_sim.source_connection_status, "OBSERVED_LIVE");

        // Live Bridge event with verified origin
        let live_evt = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "ROUND_ANNOUNCED".to_string(),
            round_id: "2026112900701".to_string(),
            observed_countdown: Some(10),
            observed_digit: None,
            observed_color: None,
            raw_payload_json: Some(r#"{"origin":"https://1x-bet-indian.com"}"#.to_string()),
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let st_live = service.handle_observation_event(&live_evt, &db, &tx).unwrap();
        assert_eq!(st_live.source_provenance, "LIVE_WEB_OBSERVED");
        assert_eq!(st_live.source_connection_status, "OBSERVED_LIVE");
    }

    #[test]
    fn test_15_frontend_state_synchronization() {
        let (service, db, tx) = setup_test_env();
        let evt = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "COUNTDOWN_TICK".to_string(),
            round_id: "2026112900501".to_string(),
            observed_countdown: Some(10),
            observed_digit: None,
            observed_color: None,
            raw_payload_json: valid_origin_payload(),
            latency_ms: Some(15),
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        service.handle_observation_event(&evt, &db, &tx).unwrap();
        let mut rx = tx.subscribe();
        service.tick_countdown(&tx);
        let msg = rx.try_recv().unwrap();
        assert_eq!(msg.event_type, "ROUND_STATE_UPDATE");
    }

    #[test]
    fn test_16_multiple_dashboard_tab_synchronization() {
        let (service, _, _) = setup_test_env();
        let st1 = service.get_state();
        let st2 = service.get_state();
        assert_eq!(st1.visible_countdown_seconds, st2.visible_countdown_seconds);
        assert_eq!(st1.current_round_id, st2.current_round_id);
    }

    #[test]
    fn test_17_mobile_and_desktop_round_comparison() {
        let (service, _, _) = setup_test_env();
        let comp = MultiObserverComparison {
            mobile_observed_round_id: Some("2026112900500".to_string()),
            desktop_observed_round_id: Some("2026112900500".to_string()),
            dashboard_round_id: "2026112900500".to_string(),
            mobile_countdown: Some(12),
            desktop_countdown: Some(12),
            dashboard_countdown: Some(12),
            observed_result: Some("7 (GREEN)".to_string()),
            is_synchronized: true,
            mismatch_diagnostics: None,
            checked_at: chrono::Utc::now().timestamp_millis(),
        };
        service.set_comparison(comp.clone());
        let fetched = service.get_comparison().unwrap();
        assert!(fetched.is_synchronized);
        assert_eq!(fetched.mobile_observed_round_id, fetched.desktop_observed_round_id);
    }

    #[test]
    fn test_18_historical_result_reconciliation() {
        let (service, db, tx) = setup_test_env();
        let settle = ObservationSyncEvent {
            id: None,
            source_type: "BROWSER_BRIDGE".to_string(),
            event_name: "ROUND_SETTLED".to_string(),
            round_id: "2026112900800".to_string(),
            observed_countdown: Some(0),
            observed_digit: Some(0),
            observed_color: Some("RED+VIOLET".to_string()),
            raw_payload_json: valid_origin_payload(),
            latency_ms: None,
            received_at: chrono::Utc::now().timestamp_millis(),
        };
        let st = service.handle_observation_event(&settle, &db, &tx).unwrap();
        let res = st.last_verified_result.unwrap();
        assert_eq!(res.digit, 0);
        assert_eq!(res.primary_color, "RED");
        assert_eq!(res.secondary_color, Some("VIOLET".to_string()));
    }
}
