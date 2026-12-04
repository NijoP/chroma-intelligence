use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use serde::Deserialize;
use serde_json::json;
use crate::{
    db::Database,
    fairness::verify_fairness,
    models::{
        BrowserSyncRequest, CompareObserverRequest, ConnectionTelemetry, CreatePaperBetRequest,
        CreatePositionSplitRequest, CreateRoundRequest, EvidenceCapture, FairnessVerificationRequest,
        MultiObserverComparison, ObservationStatus, ObservationSyncEvent,
        ObserveRoundRequest, PaperBet, PaperPositionSplit, Round,
        SystemDiagnosticsPayload, UpdateRoundRequest, WsMessage,
    },
    round_state::RoundStateService,
    stats::{compute_advanced_optimization, compute_stats, evaluate_models},
};

use std::sync::Arc;
use tokio::sync::broadcast;

#[derive(Clone)]
pub struct AppState {
    pub db: Database,
    pub broadcast_tx: Arc<broadcast::Sender<WsMessage>>,
    pub round_state: RoundStateService,
}

#[derive(Deserialize)]
pub struct RoundsQuery {
    pub limit: Option<usize>,
    pub offset: Option<usize>,
    pub asc: Option<bool>,
}

// GET /api/rounds
pub async fn get_rounds_handler(
    State(state): State<AppState>,
    Query(query): Query<RoundsQuery>,
) -> impl IntoResponse {
    let limit = query.limit.unwrap_or(500).min(5000);
    let offset = query.offset.unwrap_or(0);
    let asc = query.asc.unwrap_or(false);
    let total_count = state.db.get_total_rounds_count().unwrap_or(0);

    match state.db.get_rounds(limit, offset, asc) {
        Ok(rounds) => (
            StatusCode::OK,
            Json(json!({ "rounds": rounds, "total_count": total_count })),
        )
            .into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}

// POST /api/rounds
pub async fn create_round_handler(
    State(state): State<AppState>,
    Json(payload): Json<CreateRoundRequest>,
) -> impl IntoResponse {
    let (primary, secondary, display) = if let Some(d) = payload.digit {
        match d {
            0 => ("RED".to_string(), Some("VIOLET".to_string()), "RED+VIOLET".to_string()),
            5 => ("GREEN".to_string(), Some("VIOLET".to_string()), "GREEN+VIOLET".to_string()),
            1 | 3 | 7 | 9 => ("GREEN".to_string(), None, "GREEN".to_string()),
            _ => ("RED".to_string(), None, "RED".to_string()),
        }
    } else {
        let p = payload.primary_color.unwrap_or_else(|| "RED".to_string());
        let s = payload.secondary_color;
        let d = if let Some(ref sec) = s {
            format!("{}+{}", p, sec)
        } else {
            p.clone()
        };
        (p, s, d)
    };

    let now = chrono::Utc::now().timestamp_millis();
    let round = Round {
        round_id: payload.round_id,
        game_profile_id: payload.game_profile_id.unwrap_or_else(|| "DEFAULT_CP_V1".to_string()),
        digit: payload.digit,
        primary_color: primary,
        secondary_color: secondary,
        color_display: display,
        observation_ts: now,
        result_ts: Some(now),
        source_id: "manual-api".to_string(),
        evidence_ref: payload.evidence_ref.unwrap_or_else(|| "manual-entry".to_string()),
        verification_status: "MANUALLY_IMPORTED".to_string(),
        server_seed_hash: payload.server_seed_hash,
        server_seed: payload.server_seed,
        client_seed: payload.client_seed,
        created_at: now,
    };

    match state.db.insert_round(&round, "Round submitted via API", "API_USER") {
        Ok(true) => (StatusCode::CREATED, Json(json!({ "round": round }))).into_response(),
        Ok(false) => (
            StatusCode::CONFLICT,
            Json(json!({ "error": "Duplicate round_id. Round already recorded." })),
        )
            .into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}

// PUT /api/rounds/:id
pub async fn update_round_handler(
    State(state): State<AppState>,
    Path(round_id): Path<String>,
    Json(payload): Json<UpdateRoundRequest>,
) -> impl IntoResponse {
    if payload.reason.trim().is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "A mandatory audit reason must be supplied for modifying historical records." })),
        )
            .into_response();
    }

    let existing = match state.db.get_round_by_id(&round_id) {
        Ok(Some(r)) => r,
        Ok(None) => {
            return (
                StatusCode::NOT_FOUND,
                Json(json!({ "error": "Round not found" })),
            )
                .into_response()
        }
        Err(e) => {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "error": e.to_string() })),
            )
                .into_response()
        }
    };

    let mut updated = existing;
    if let Some(d) = payload.digit {
        updated.digit = Some(d);
        let (primary, secondary, display) = match d {
            0 => ("RED".to_string(), Some("VIOLET".to_string()), "RED+VIOLET".to_string()),
            5 => ("GREEN".to_string(), Some("VIOLET".to_string()), "GREEN+VIOLET".to_string()),
            1 | 3 | 7 | 9 => ("GREEN".to_string(), None, "GREEN".to_string()),
            _ => ("RED".to_string(), None, "RED".to_string()),
        };
        updated.primary_color = primary;
        updated.secondary_color = secondary;
        updated.color_display = display;
    } else {
        if let Some(p) = payload.primary_color {
            updated.primary_color = p;
        }
        if let Some(s) = payload.secondary_color {
            updated.secondary_color = Some(s);
        }
        updated.color_display = if let Some(ref sec) = updated.secondary_color {
            format!("{}+{}", updated.primary_color, sec)
        } else {
            updated.primary_color.clone()
        };
    }

    if let Some(st) = payload.verification_status {
        if st == "LIVE_WEB_OBSERVED" || st == "verified" {
            return (
                StatusCode::FORBIDDEN,
                Json(json!({ "error": "Cannot promote historical records to LIVE_WEB_OBSERVED via manual update." })),
            )
                .into_response();
        }
        updated.verification_status = st;
    }
    if let Some(seed) = payload.server_seed {
        updated.server_seed = Some(seed);
    }

    match state.db.update_round(&updated, &payload.reason, "AUDITOR") {
        Ok(true) => (StatusCode::OK, Json(json!({ "round": updated }))).into_response(),
        Ok(false) => (
            StatusCode::NOT_FOUND,
            Json(json!({ "error": "Round update failed" })),
        )
            .into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}

// GET /api/stats
pub async fn get_stats_handler(State(state): State<AppState>) -> impl IntoResponse {
    let rounds = match state.db.get_all_rounds_chronological() {
        Ok(r) => r,
        Err(e) => {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "error": e.to_string() })),
            )
                .into_response()
        }
    };

    let stats = compute_stats(&rounds);
    (StatusCode::OK, Json(stats)).into_response()
}

// GET /api/stats/models
pub async fn get_models_handler(State(state): State<AppState>) -> impl IntoResponse {
    let rounds = match state.db.get_all_rounds_chronological() {
        Ok(r) => r,
        Err(e) => {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "error": e.to_string() })),
            )
                .into_response()
        }
    };

    let models = evaluate_models(&rounds);
    (StatusCode::OK, Json(json!({ "models": models }))).into_response()
}

// GET /api/audit
pub async fn get_audit_handler(State(state): State<AppState>) -> impl IntoResponse {
    match state.db.get_audit_log(200) {
        Ok(entries) => (StatusCode::OK, Json(json!({ "audit_entries": entries }))).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}

// GET /api/evidence
pub async fn get_evidence_handler(State(state): State<AppState>) -> impl IntoResponse {
    match state.db.get_evidence_list() {
        Ok(items) => (StatusCode::OK, Json(json!({ "evidence": items }))).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}

// POST /api/evidence
pub async fn insert_evidence_handler(
    State(state): State<AppState>,
    Json(ev): Json<EvidenceCapture>,
) -> impl IntoResponse {
    match state.db.insert_evidence(&ev) {
        Ok(_) => (StatusCode::CREATED, Json(json!({ "status": "stored", "id": ev.id }))).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}

// POST /api/fairness/verify
pub async fn verify_fairness_handler(
    Json(req): Json<FairnessVerificationRequest>,
) -> impl IntoResponse {
    let result = verify_fairness(&req);
    (StatusCode::OK, Json(result)).into_response()
}

// GET /api/paper-bets
pub async fn get_paper_bets_handler(State(state): State<AppState>) -> impl IntoResponse {
    match state.db.get_paper_bets() {
        Ok(bets) => (StatusCode::OK, Json(json!({ "paper_bets": bets }))).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}

// POST /api/paper-bets
pub async fn create_paper_bet_handler(
    State(state): State<AppState>,
    Json(req): Json<CreatePaperBetRequest>,
) -> impl IntoResponse {
    let bets = state.db.get_paper_bets().unwrap_or_default();
    let current_bankroll = bets.first().map(|b| b.bankroll_after).unwrap_or(10_000.0);

    // Fetch the target round if available
    let round_opt = state.db.get_round_by_id(&req.round_id).unwrap_or(None);

    let odds = match req.bet_target.as_str() {
        "RED" | "GREEN" => 1.96,
        "VIOLET" => 4.50,
        _ => 9.00, // exact number
    };

    let (outcome, pnl) = if let Some(ref r) = round_opt {
        let is_win = if req.bet_target == "RED" && r.primary_color == "RED" {
            true
        } else if req.bet_target == "GREEN" && r.primary_color == "GREEN" {
            true
        } else if req.bet_target == "VIOLET" && (r.secondary_color.as_deref() == Some("VIOLET") || r.primary_color == "VIOLET") {
            true
        } else if req.bet_target.starts_with("NUMBER_") {
            let num: i32 = req.bet_target.replace("NUMBER_", "").parse().unwrap_or(-1);
            r.digit == Some(num)
        } else {
            false
        };

        if is_win {
            ("WON".to_string(), req.stake_amount * (odds - 1.0))
        } else {
            ("LOST".to_string(), -req.stake_amount)
        }
    } else {
        ("PENDING".to_string(), 0.0)
    };

    let new_bankroll = current_bankroll + pnl;

    let bet = PaperBet {
        id: 0,
        round_id: req.round_id,
        model_name: req.model_name,
        bet_target: req.bet_target,
        stake_amount: req.stake_amount,
        odds,
        outcome,
        pnl,
        bankroll_after: new_bankroll,
        timestamp: chrono::Utc::now().timestamp_millis(),
    };

    match state.db.insert_paper_bet(&bet) {
        Ok(id) => {
            let mut created = bet;
            created.id = id;
            (StatusCode::CREATED, Json(json!({ "paper_bet": created }))).into_response()
        }
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}

// GET /api/position-splits (Section 8 & 11: ₹20 Colour + ₹10 Exact Digit Paper Tracker, default ₹300 bankroll)
pub async fn get_position_splits_handler(State(state): State<AppState>) -> impl IntoResponse {
    match state.db.get_position_splits(100) {
        Ok(splits) => {
            let mut peak = 300.0f64;
            let mut max_dd = 0.0f64;
            let mut colour_only_pnl = 0.0f64;
            let mut digit_only_pnl = 0.0f64;
            let mut total_stake = 0.0f64;
            let mut total_return = 0.0f64;
            let mut wins_both = 0usize;
            let mut wins_colour_only = 0usize;
            let mut wins_digit_only = 0usize;

            for s in splits.iter().rev() {
                if s.status == "SETTLED" {
                    colour_only_pnl += s.colour_pnl;
                    digit_only_pnl += s.digit_pnl;
                    total_stake += s.colour_stake + s.digit_stake;
                    total_return += (s.colour_stake + s.colour_pnl) + (s.digit_stake + s.digit_pnl);
                    let c_w = s.colour_outcome == "WON";
                    let d_w = s.digit_outcome == "WON";
                    if c_w && d_w {
                        wins_both += 1;
                    } else if c_w {
                        wins_colour_only += 1;
                    } else if d_w {
                        wins_digit_only += 1;
                    }

                    if s.bankroll_after > peak {
                        peak = s.bankroll_after;
                    }
                    let dd = (peak - s.bankroll_after).max(0.0);
                    if dd > max_dd {
                        max_dd = dd;
                    }
                }
            }
            let current_bankroll = splits
                .iter()
                .find(|s| s.status == "SETTLED")
                .map(|s| s.bankroll_after)
                .unwrap_or(300.0);

            (
                StatusCode::OK,
                Json(json!({
                    "position_splits": splits,
                    "max_drawdown": max_dd,
                    "starting_bankroll": 300.0,
                    "current_bankroll": current_bankroll,
                    "colour_only_pnl": colour_only_pnl,
                    "digit_only_pnl": digit_only_pnl,
                    "net_pnl": colour_only_pnl + digit_only_pnl,
                    "total_stake": total_stake,
                    "total_return": total_return,
                    "wins_both": wins_both,
                    "wins_colour_only": wins_colour_only,
                    "wins_digit_only": wins_digit_only
                })),
            )
                .into_response()
        }
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}

// POST /api/position-splits
pub async fn create_position_split_handler(
    State(state): State<AppState>,
    Json(req): Json<CreatePositionSplitRequest>,
) -> impl IntoResponse {
    let colour = req.selected_colour.to_uppercase();
    if colour != "RED" && colour != "GREEN" {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "selected_colour must be RED or GREEN" })),
        )
            .into_response();
    }
    let is_valid_compat = match colour.as_str() {
        "RED" => matches!(req.selected_digit, 0 | 2 | 4 | 6 | 8),
        "GREEN" => matches!(req.selected_digit, 1 | 3 | 5 | 7 | 9),
        _ => false,
    };
    if !is_valid_compat {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": format!("Digit {} is incompatible with primary colour {}", req.selected_digit, colour) })),
        )
            .into_response();
    }

    let c_stake = req.colour_stake.unwrap_or(20.0).clamp(1.0, 1000.0);
    let d_stake = req.digit_stake.unwrap_or(10.0).clamp(1.0, 1000.0);
    let rules = crate::game_rules::GameRuleConfig::default();
    let base_c_odds = rules.payout_multiplier_for_color(&colour, false);
    let d_odds = rules
        .digit_mapping
        .get(&req.selected_digit)
        .map(|r| r.payout_multiplier)
        .unwrap_or(9.0);

    let existing = state.db.get_position_splits(100).unwrap_or_default();
    let default_bankroll = req.starting_bankroll.unwrap_or(300.0).clamp(50.0, 100_000.0);
    let prev_bankroll = existing
        .iter()
        .find(|s| s.status == "SETTLED")
        .map(|s| s.bankroll_after)
        .unwrap_or(default_bankroll);
    let now = chrono::Utc::now().timestamp_millis();
    let round_opt = state.db.get_round_by_id(&req.round_id).unwrap_or(None);

    let mut split = if let Some(ref r) = round_opt {
        let is_dual = r.secondary_color.as_deref() == Some("VIOLET");
        let eff_c_odds = rules.payout_multiplier_for_color(&colour, is_dual);
        let c_won = r.primary_color == colour;
        let d_won = r.digit == Some(req.selected_digit);
        let c_pnl = if c_won { c_stake * (eff_c_odds - 1.0) } else { -c_stake };
        let d_pnl = if d_won { d_stake * (d_odds - 1.0) } else { -d_stake };
        let comb = c_pnl + d_pnl;
        PaperPositionSplit {
            id: 0,
            round_id: req.round_id,
            selected_colour: colour,
            colour_stake: c_stake,
            colour_odds: eff_c_odds,
            selected_digit: req.selected_digit,
            digit_stake: d_stake,
            digit_odds: d_odds,
            colour_prob_entry: req.colour_prob_entry.unwrap_or(0.50),
            digit_prob_entry: req.digit_prob_entry.unwrap_or(0.10),
            model_version: req.model_version.unwrap_or_else(|| "Bayesian Dirichlet (alpha=5)".to_string()),
            status: "SETTLED".to_string(),
            actual_digit: r.digit,
            actual_color: Some(r.color_display.clone()),
            colour_outcome: if c_won { "WON".to_string() } else { "LOST".to_string() },
            digit_outcome: if d_won { "WON".to_string() } else { "LOST".to_string() },
            colour_pnl: c_pnl,
            digit_pnl: d_pnl,
            combined_pnl: comb,
            bankroll_after: prev_bankroll + comb,
            created_at: now,
            settled_at: Some(now),
        }
    } else {
        PaperPositionSplit {
            id: 0,
            round_id: req.round_id,
            selected_colour: colour,
            colour_stake: c_stake,
            colour_odds: base_c_odds,
            selected_digit: req.selected_digit,
            digit_stake: d_stake,
            digit_odds: d_odds,
            colour_prob_entry: req.colour_prob_entry.unwrap_or(0.50),
            digit_prob_entry: req.digit_prob_entry.unwrap_or(0.10),
            model_version: req.model_version.unwrap_or_else(|| "Bayesian Dirichlet (alpha=5)".to_string()),
            status: "PENDING".to_string(),
            actual_digit: None,
            actual_color: None,
            colour_outcome: "PENDING".to_string(),
            digit_outcome: "PENDING".to_string(),
            colour_pnl: 0.0,
            digit_pnl: 0.0,
            combined_pnl: 0.0,
            bankroll_after: prev_bankroll,
            created_at: now,
            settled_at: None,
        }
    };

    match state.db.insert_position_split(&split) {
        Ok(id) => {
            split.id = id;
            (StatusCode::CREATED, Json(json!({ "position_split": split }))).into_response()
        }
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}

// POST /api/import/json
#[derive(Deserialize)]
pub struct ImportJsonRequest {
    pub rounds: Vec<CreateRoundRequest>,
    pub reason: String,
}

pub async fn import_json_handler(
    State(state): State<AppState>,
    Json(payload): Json<ImportJsonRequest>,
) -> impl IntoResponse {
    let mut imported = 0usize;
    let mut skipped = 0usize;

    for r in payload.rounds {
        let (primary, secondary, display) = if let Some(d) = r.digit {
            match d {
                0 => ("RED".to_string(), Some("VIOLET".to_string()), "RED+VIOLET".to_string()),
                5 => ("GREEN".to_string(), Some("VIOLET".to_string()), "GREEN+VIOLET".to_string()),
                1 | 3 | 7 | 9 => ("GREEN".to_string(), None, "GREEN".to_string()),
                _ => ("RED".to_string(), None, "RED".to_string()),
            }
        } else {
            let p = r.primary_color.unwrap_or_else(|| "RED".to_string());
            let s = r.secondary_color;
            let d = if let Some(ref sec) = s {
                format!("{}+{}", p, sec)
            } else {
                p.clone()
            };
            (p, s, d)
        };

        let now = chrono::Utc::now().timestamp_millis();
        let round = Round {
            round_id: r.round_id,
            game_profile_id: r.game_profile_id.unwrap_or_else(|| "DEFAULT_CP_V1".to_string()),
            digit: r.digit,
            primary_color: primary,
            secondary_color: secondary,
            color_display: display,
            observation_ts: now,
            result_ts: Some(now),
            source_id: "json-bulk-import".to_string(),
            evidence_ref: r.evidence_ref.unwrap_or_else(|| "import-batch".to_string()),
            verification_status: "MANUALLY_IMPORTED".to_string(),
            server_seed_hash: r.server_seed_hash,
            server_seed: r.server_seed,
            client_seed: r.client_seed,
            created_at: now,
        };

        if let Ok(true) = state.db.insert_round(&round, &payload.reason, "IMPORT_BATCH") {
            imported += 1;
        } else {
            skipped += 1;
        }
    }

    (
        StatusCode::OK,
        Json(json!({
            "imported_count": imported,
            "skipped_duplicates": skipped
        })),
    )
        .into_response()
}

// GET /api/game-profiles
pub async fn get_game_profiles_handler() -> impl IntoResponse {
    let profile = crate::game_rules::GameRuleConfig::default();
    (StatusCode::OK, Json(profile)).into_response()
}

// POST /api/import/csv
#[derive(Deserialize)]
pub struct ImportCsvRequest {
    pub csv_text: String,
    pub reason: String,
}

pub async fn import_csv_handler(
    State(state): State<AppState>,
    Json(payload): Json<ImportCsvRequest>,
) -> impl IntoResponse {
    let rules = crate::game_rules::GameRuleConfig::default();
    let mut imported = 0usize;
    let mut skipped = 0usize;

    for line in payload.csv_text.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with("round_id") || trimmed.starts_with('#') {
            continue;
        }

        let parts: Vec<&str> = trimmed.split(',').map(|s| s.trim()).collect();
        if parts.is_empty() {
            continue;
        }

        let round_id = parts[0].to_string();
        let digit: Option<i32> = parts.get(1).and_then(|s| s.parse().ok());
        let (primary, secondary, display) = if let Some(d) = digit {
            rules.evaluate_digit(d)
        } else {
            let p = parts.get(2).unwrap_or(&"RED").to_string();
            let s = parts.get(3).filter(|s| !s.is_empty()).map(|s| s.to_string());
            let d = if let Some(ref sec) = s {
                format!("{}+{}", p, sec)
            } else {
                p.clone()
            };
            (p, s, d)
        };

        let now = chrono::Utc::now().timestamp_millis();
        let round = Round {
            round_id: round_id.clone(),
            game_profile_id: "DEFAULT_CP_V1".to_string(),
            digit,
            primary_color: primary,
            secondary_color: secondary,
            color_display: display,
            observation_ts: now,
            result_ts: Some(now),
            source_id: "csv-import".to_string(),
            evidence_ref: "csv-batch".to_string(),
            verification_status: "MANUALLY_IMPORTED".to_string(),
            server_seed_hash: None,
            server_seed: None,
            client_seed: None,
            created_at: now,
        };

        if let Ok(true) = state.db.insert_round(&round, &payload.reason, "CSV_IMPORT") {
            imported += 1;
        } else {
            skipped += 1;
        }
    }

    (
        StatusCode::OK,
        Json(json!({
            "imported_count": imported,
            "skipped_duplicates": skipped
        })),
    )
        .into_response()
}

// GET /api/health
pub async fn health_handler() -> impl IntoResponse {
    (
        StatusCode::OK,
        Json(json!({
            "service": "chroma-intelligence-engine",
            "version": "1.0.0",
            "status": "healthy",
            "system_mode": "localhost_isolated",
            "rea_compat": "6.7.0"
        })),
    )
}

// GET /api/forecast/next
pub async fn get_next_colour_forecast_handler(State(state): State<AppState>) -> impl IntoResponse {
    let r_state = state.round_state.get_state();
    let target_round_id = r_state.current_round_id.clone();
    let seconds_remaining = r_state.visible_countdown_seconds;
    let phase = r_state.game_phase.clone();

    let mut forecast = crate::intelligence_orchestrator::IntelligenceOrchestrator::generate_next_colour_forecast(
        &state.db,
        Some(&target_round_id),
        seconds_remaining,
        &phase,
    );
    forecast.state_sequence_number = r_state.sequence_number;

    (StatusCode::OK, Json(forecast)).into_response()
}

// GET /api/models/advanced
pub async fn get_advanced_models_handler(State(state): State<AppState>) -> impl IntoResponse {
    let (rounds, _source) = match state.db.get_research_rounds(100_000) {
        Ok(r) => r,
        Err(e) => {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "error": e.to_string() })),
            )
                .into_response();
        }
    };

    let r_state = state.round_state.get_state();
    let next_round_id = if !r_state.current_round_id.is_empty() && r_state.current_round_id != "AWAITING_LIVE_STREAM" {
        r_state.current_round_id
    } else if let Some(last) = rounds.last() {
        if let Ok(id_num) = last.round_id.parse::<i64>() {
            format!("{}", id_num + 1)
        } else {
            format!("{}_next", last.round_id)
        }
    } else {
        "AWAITING_LIVE_STREAM".to_string()
    };

    let payload = compute_advanced_optimization(&rounds, &next_round_id);
    (StatusCode::OK, Json(payload)).into_response()
}

// GET /api/observation/status
pub async fn get_observation_status_handler(State(state): State<AppState>) -> impl IntoResponse {
    let (rounds, data_source) = state.db.get_research_rounds(1).unwrap_or_default();
    let total_count = state.db.get_total_rounds_count().unwrap_or(0);

    let last_round = rounds.last();
    let r_state = state.round_state.get_state();

    let status = ObservationStatus {
        connection_state: if r_state.source_connection_status == "OBSERVED_LIVE" {
            "CONNECTED".to_string()
        } else {
            "OBSERVATION_UNAVAILABLE".to_string()
        },
        target_url: "https://1x-bet-indian.com/en/slots/game/101345/color-prediction (canonical: indian.1xbet.com)".to_string(),
        game_id: "101345".to_string(),
        game_name: "Color Prediction".to_string(),
        provider: "1xBet In-House / Slot Engine".to_string(),
        auth_boundary_note: "Direct CDP headless observation halted at session token authentication boundary. Public guest page returns unauthenticated Vue 3 host (__V3_HOST_APP__); game iframe requires session token handshake. Zero real bets and credential abstinence respected per engineering directive. User-operated browser bridge adapter provided for authorized observation.".to_string(),
        last_observation_ts: last_round.map(|r| r.observation_ts).unwrap_or(0),
        total_rounds_ingested: total_count,
        last_round_id: last_round.map(|r| r.round_id.clone()),
        last_digit: last_round.and_then(|r| r.digit),
        last_color_display: last_round.map(|r| r.color_display.clone()),
        pipeline_health: if data_source == "LIVE_WEB_OBSERVED" { "LIVE_INGEST".to_string() } else { "STANDBY_READY".to_string() },
        active_source: r_state.source_id.clone(),
    };

    (StatusCode::OK, Json(status)).into_response()
}

// POST /api/rounds/observe
// Arbitrary caller-supplied submissions MUST NOT enter LIVE_WEB_OBSERVED.
// All unverified submissions are placed into UNKNOWN_QUARANTINE for auditability.
pub async fn observe_round_handler(
    State(state): State<AppState>,
    Json(payload): Json<ObserveRoundRequest>,
) -> impl IntoResponse {
    if payload.digit < 0 || payload.digit > 9 {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Digit must be within [0, 9]" })),
        )
            .into_response();
    }

    let (primary, secondary, display) = match payload.digit {
        0 => ("RED".to_string(), Some("VIOLET".to_string()), "RED+VIOLET".to_string()),
        5 => ("GREEN".to_string(), Some("VIOLET".to_string()), "GREEN+VIOLET".to_string()),
        1 | 3 | 7 | 9 => ("GREEN".to_string(), None, "GREEN".to_string()),
        _ => ("RED".to_string(), None, "RED".to_string()),
    };

    let now = chrono::Utc::now().timestamp_millis();
    let round = Round {
        round_id: payload.round_id.clone(),
        game_profile_id: "DEFAULT_CP_V1".to_string(),
        digit: Some(payload.digit),
        primary_color: primary,
        secondary_color: secondary,
        color_display: display,
        observation_ts: now,
        result_ts: Some(now),
        source_id: "api-observe-unverified".to_string(),
        evidence_ref: payload.evidence_ref.unwrap_or_else(|| "unverified-api-submission".to_string()),
        verification_status: "UNKNOWN_QUARANTINE".to_string(),
        server_seed_hash: payload.server_seed_hash,
        server_seed: payload.server_seed,
        client_seed: payload.client_seed,
        created_at: now,
    };

    match state.db.insert_round(&round, "Unverified caller submission quarantined (requires verified bridge pipeline)", "API_OBSERVE_QUARANTINE") {
        Ok(true) => (
            StatusCode::ACCEPTED,
            Json(json!({
                "success": true,
                "partition": "UNKNOWN_QUARANTINE",
                "message": "Caller-supplied result placed in UNKNOWN_QUARANTINE. Only origin-verified /api/observation/sync may create LIVE_WEB_OBSERVED records.",
                "round": round
            })),
        )
            .into_response(),
        Ok(false) => (
            StatusCode::CONFLICT,
            Json(json!({ "error": format!("Round {} already exists in ledger", payload.round_id) })),
        )
            .into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}

// ==========================================
// CHROMA 2.0: OBSERVATION SYNC & PREDICTION LIFECYCLE
// ==========================================

// POST /api/observation/sync
pub async fn browser_sync_handler(
    State(state): State<AppState>,
    Json(payload): Json<BrowserSyncRequest>,
) -> impl IntoResponse {
    let now = chrono::Utc::now().timestamp_millis();
    let raw_payload_json = payload.raw_data.as_ref().map(|v| v.to_string());
    let latency_ms = payload.client_ts.map(|cts| (now - cts).max(0));

    // 1. Verify & delegate to Authoritative Round State Service BEFORE recording event
    let sync_event = ObservationSyncEvent {
        id: None,
        source_type: "BROWSER_BRIDGE".to_string(),
        event_name: payload.event_name.clone(),
        round_id: payload.round_id.clone(),
        observed_countdown: payload.countdown,
        observed_digit: payload.digit,
        observed_color: payload.color.clone(),
        raw_payload_json,
        latency_ms,
        received_at: now,
    };

    // 2. Delegate to Authoritative Round State Service
    match state.round_state.handle_observation_event(&sync_event, &state.db, &state.broadcast_tx) {
        Ok(r_state) => {
            let is_bg = payload
                .raw_data
                .as_ref()
                .and_then(|v| v.get("tab_visibility"))
                .and_then(|v| v.as_str())
                == Some("hidden");
            let is_dup = sync_event.event_name == "ROUND_SETTLED"
                && r_state.last_processed_event_id.as_deref() == Some("DUPLICATE");
            let _ = state.db.record_dry_run_telemetry(latency_ms, is_dup, is_bg);
            let _ = state.db.insert_observation_event(&sync_event);
            let measured_duration = state.db.get_measured_round_duration_secs();
            let telemetry = ConnectionTelemetry {
                connection_state: r_state.source_connection_status.clone(),
                target_url: "https://indian.1xbet.com/en/slots/game/101345/color-prediction".to_string(),
                active_source: "BROWSER_BRIDGE".to_string(),
                last_event_ts: now,
                measured_round_duration_secs: measured_duration,
                status_notes: format!("Active bridge: received {}", payload.event_name),
                updated_at: now,
            };
            let _ = state.db.upsert_connection_telemetry(&telemetry);

            (StatusCode::OK, Json(json!({ "status": "acknowledged", "round_state": r_state }))).into_response()
        }
        Err(err) => {
            let code = if err.contains("Origin verification failed") {
                StatusCode::FORBIDDEN
            } else {
                StatusCode::BAD_REQUEST
            };
            (
                code,
                Json(json!({ "error": err, "round_state": state.round_state.get_state() })),
            )
                .into_response()
        }
    }
}

// GET /api/round/state
pub async fn get_round_state_handler(
    State(state): State<AppState>,
) -> impl IntoResponse {
    let mut r_state = state.round_state.get_state();
    if let Ok(total) = state.db.get_total_rounds_count() {
        r_state.verified_observation_count = total;
        let max_id = r_state
            .latest_settled_round_id
            .as_deref()
            .unwrap_or("0");
        r_state.data_snapshot_version = format!("SNAP_V{}_{}", total, max_id);
    }
    (StatusCode::OK, Json(r_state)).into_response()
}

// POST /api/observation/compare
pub async fn compare_observer_handler(
    State(state): State<AppState>,
    Json(payload): Json<CompareObserverRequest>,
) -> impl IntoResponse {
    let now = chrono::Utc::now().timestamp_millis();
    let r_state = state.round_state.get_state();

    let mobile_matches_dashboard = payload.mobile_round_id.as_deref() == Some(&r_state.current_round_id);
    let desktop_matches_dashboard = payload.desktop_round_id.as_deref() == Some(&r_state.current_round_id);
    let is_synced = mobile_matches_dashboard || desktop_matches_dashboard || (
        payload.mobile_round_id.is_some() && payload.mobile_round_id == payload.desktop_round_id
    );

    let mut diagnostics = Vec::new();
    if !mobile_matches_dashboard && payload.mobile_round_id.is_some() {
        diagnostics.push(format!(
            "Mobile round ID ({}) differs from dashboard ({})",
            payload.mobile_round_id.as_deref().unwrap_or(""),
            r_state.current_round_id
        ));
    }
    if !desktop_matches_dashboard && payload.desktop_round_id.is_some() {
        diagnostics.push(format!(
            "Desktop round ID ({}) differs from dashboard ({})",
            payload.desktop_round_id.as_deref().unwrap_or(""),
            r_state.current_round_id
        ));
    }

    let comparison = MultiObserverComparison {
        mobile_observed_round_id: payload.mobile_round_id,
        desktop_observed_round_id: payload.desktop_round_id,
        dashboard_round_id: r_state.current_round_id,
        mobile_countdown: payload.mobile_countdown,
        desktop_countdown: payload.desktop_countdown,
        dashboard_countdown: r_state.visible_countdown_seconds,
        observed_result: payload.observed_result,
        is_synchronized: is_synced,
        mismatch_diagnostics: if diagnostics.is_empty() { None } else { Some(diagnostics.join("; ")) },
        checked_at: now,
    };

    state.round_state.set_comparison(comparison.clone());

    (StatusCode::OK, Json(comparison)).into_response()
}

// GET /api/diagnostics
pub async fn get_diagnostics_handler(
    State(state): State<AppState>,
) -> impl IntoResponse {
    let now = chrono::Utc::now().timestamp_millis();
    let r_state = state.round_state.get_state();
    let latest_snap = state.db.get_latest_prediction_snapshot().unwrap_or(None);

    let has_observation = r_state.observation_timestamp > 0;
    let is_feed_stale = (has_observation
        && (now - r_state.observation_timestamp) > 35_000
        && r_state.source_provenance != "SIMULATED_TEST")
        || r_state.live_feed_status == "STALE"
        || r_state.data_freshness == "DISCONNECTED";
    let observation_age = if has_observation {
        ((now - r_state.observation_timestamp).max(0) as f64) / 1000.0
    } else {
        0.0
    };

    let source_type_display = match r_state.source_provenance.as_str() {
        "LIVE_WEB_OBSERVED" | "LIVE_OBSERVED" => "Live (1xBet Slot Bridge)".to_string(),
        "MANUALLY_IMPORTED" | "MANUAL_VERIFIED" => "Manual (Imported Observation)".to_string(),
        "SOURCE_NOT_VERIFIED" => "Unverified Source (Origin Rejected)".to_string(),
        "AWAITING_LIVE_FEED" => "Standby (Awaiting Authorized Browser Bridge)".to_string(),
        _ => "Simulator (Isolated Test Stream)".to_string(),
    };

    let round_consistency = if let Some(ref snap) = latest_snap {
        if snap.status == "PENDING"
            && r_state.current_round_id != "AWAITING_LIVE_STREAM"
            && snap.target_round_id != r_state.current_round_id
        {
            "FAIL".to_string()
        } else {
            "PASS".to_string()
        }
    } else {
        "PASS".to_string()
    };

    let source_freshness = if r_state.source_provenance == "SIMULATED_TEST" {
        "SIMULATED".to_string()
    } else if r_state.source_provenance == "SOURCE_NOT_VERIFIED" {
        "UNVERIFIED_SOURCE".to_string()
    } else if !has_observation {
        "NO_LIVE_DATA".to_string()
    } else if is_feed_stale || r_state.data_freshness == "DISCONNECTED" {
        "STALE".to_string()
    } else {
        "FRESH".to_string()
    };

    let total_rounds = state.db.get_total_rounds_count().unwrap_or(0);
    let (total_preds, pending_preds, settled_preds) = state.db.count_prediction_snapshots().unwrap_or((0, 0, 0));
    let total_memories = state.db.count_research_memories().unwrap_or(0);
    let recent_events = state.db.get_recent_observation_events(20).unwrap_or_default();
    let recent_memories = state.db.get_research_memories(20).unwrap_or_default();
    let measured_duration = state.db.get_measured_round_duration_secs();

    let mut data_integrity_alerts = Vec::new();
    if round_consistency == "FAIL" {
        data_integrity_alerts.push(format!(
            "Target Round Desynchronization: Forecast Snapshot target ({}) does not match Authoritative target ({})",
            latest_snap.as_ref().map(|s| s.target_round_id.as_str()).unwrap_or("none"),
            r_state.current_round_id
        ));
    }
    if r_state.source_provenance == "SOURCE_NOT_VERIFIED" {
        data_integrity_alerts.push(
            r_state
                .sync_error_details
                .clone()
                .unwrap_or_else(|| "Observation origin rejected: does not match authorized 1xBet domains.".to_string()),
        );
    }
    if is_feed_stale {
        data_integrity_alerts.push("Live observation feed is STALE (> 60s since last live observation).".to_string());
    }

    let comparison = state.round_state.get_comparison();

    let payload = SystemDiagnosticsPayload {
        connection_state: r_state.source_connection_status.clone(),
        source_active: r_state.source_id.clone(),
        source_type: source_type_display,
        game_instance_id: r_state.game_instance_id.clone(),
        current_round_id: r_state.current_round_id.clone(),
        next_target_round_id: r_state.next_target_round_id.clone(),
        snapshot_target_round_id: latest_snap.map(|s| s.target_round_id),
        last_sync_time: r_state.observation_timestamp,
        observation_age_secs: observation_age,
        is_feed_stale,
        actual_countdown_secs: r_state.visible_countdown_seconds,
        live_monitor_countdown_secs: r_state.visible_countdown_seconds,
        next_colour_countdown_secs: r_state.visible_countdown_seconds,
        forecast_target_round_id: r_state.current_round_id.clone(),
        round_consistency,
        source_freshness,
        measured_round_duration_secs: measured_duration,
        total_rounds_in_db: total_rounds,
        total_prediction_snapshots: total_preds,
        pending_predictions_count: pending_preds,
        settled_predictions_count: settled_preds,
        total_memories_stored: total_memories,
        recent_sync_events: recent_events,
        recent_memories,
        data_integrity_alerts,
        observer_comparison: comparison,
        round_state: r_state,
    };

    (StatusCode::OK, Json(payload)).into_response()
}

// GET /api/memory
pub async fn get_research_memory_handler(
    State(state): State<AppState>,
) -> impl IntoResponse {
    match state.db.get_research_memories(50) {
        Ok(memories) => (StatusCode::OK, Json(json!({ "memories": memories }))).into_response(),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "error": e.to_string() }))).into_response(),
    }
}

// GET /api/predictions
pub async fn get_predictions_handler(
    State(state): State<AppState>,
) -> impl IntoResponse {
    match state.db.get_prediction_snapshots(50) {
        Ok(snapshots) => (StatusCode::OK, Json(json!({ "snapshots": snapshots }))).into_response(),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "error": e.to_string() }))).into_response(),
    }
}

// GET /api/prediction/latest
pub async fn get_latest_prediction_handler(
    State(state): State<AppState>,
) -> impl IntoResponse {
    match state.db.get_latest_prediction_snapshot() {
        Ok(snapshot) => (StatusCode::OK, Json(json!({ "snapshot": snapshot }))).into_response(),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "error": e.to_string() }))).into_response(),
    }
}

// GET /api/paper-simulator
pub async fn get_paper_simulator_handler(
    State(state): State<AppState>,
) -> impl IntoResponse {
    match state.db.get_paper_sim_dashboard() {
        Ok(dash) => (StatusCode::OK, Json(dash)).into_response(),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "error": e.to_string() }))).into_response(),
    }
}

// POST /api/paper-simulator/control
pub async fn control_paper_simulator_handler(
    State(state): State<AppState>,
    Json(req): Json<crate::models::PaperSimControlRequest>,
) -> impl IntoResponse {
    match state.db.control_paper_sim_session(&req.action) {
        Ok(session) => (StatusCode::OK, Json(json!({ "session": session }))).into_response(),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "error": e.to_string() }))).into_response(),
    }
}

// POST /api/intelligence/agent-report
pub async fn submit_agent_monitor_report_handler(
    State(state): State<AppState>,
    headers: axum::http::HeaderMap,
    Json(req): Json<crate::models::SubmitAgentMonitorReportRequest>,
) -> impl IntoResponse {
    let expected_key = std::env::var("CHROMA_AGENT_REPORT_KEY")
        .unwrap_or_else(|_| "chroma-native-subagent-local".to_string());
    let supplied_key = headers
        .get("x-chroma-agent-key")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    if supplied_key != expected_key {
        return (
            StatusCode::UNAUTHORIZED,
            Json(json!({ "error": "Unauthorized agent monitor report" })),
        )
            .into_response();
    }

    if req.monitor_id.trim().is_empty()
        || req.target_round_id.trim().is_empty()
        || req.latest_settled_round_id.trim().is_empty()
        || req.data_snapshot_version.trim().is_empty()
        || req.state_sequence_number < 0
        || req.analysis_timestamp <= 0
    {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Invalid or missing required agent report fields" })),
        )
            .into_response();
    }

    let valid_verdicts = [
        "SUPPORTS_ESTIMATE",
        "PARTIALLY_SUPPORTS_ESTIMATE",
        "CHALLENGES_ESTIMATE",
        "INSUFFICIENT_EVIDENCE",
        "DATA_STALE",
        "OBSERVATION_UNAVAILABLE",
    ];
    if !valid_verdicts.contains(&req.research_verdict.as_str()) {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Invalid research_verdict" })),
        )
            .into_response();
    }

    match state.db.insert_agent_monitor_report(&req) {
        Ok(report) => {
            let _ = state.broadcast_tx.send(crate::models::WsMessage {
                event_type: "AGENT_MONITOR_REPORT".to_string(),
                payload: serde_json::json!({ "report": report }),
                timestamp: chrono::Utc::now().timestamp_millis(),
            });
            (StatusCode::OK, Json(json!({ "ok": true, "report": report }))).into_response()
        }
        Err(e) if e == "DUPLICATE_REPORT" => (
            StatusCode::CONFLICT,
            Json(json!({ "error": "Duplicate agent report for target_round_id and state_sequence_number" })),
        )
            .into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e })),
        )
            .into_response(),
    }
}

// GET /api/intelligence/agent-report
pub async fn get_agent_monitor_reports_handler(
    State(state): State<AppState>,
) -> impl IntoResponse {
    match state.db.get_agent_monitor_dashboard(15) {
        Ok(dash) => (StatusCode::OK, Json(dash)).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}

// GET /api/dry-run
pub async fn get_dry_run_handler(
    State(state): State<AppState>,
) -> impl IntoResponse {
    match state.db.get_dry_run_status() {
        Ok(session) => (StatusCode::OK, Json(json!({ "session": session }))).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}

// POST /api/dry-run/control
pub async fn control_dry_run_handler(
    State(state): State<AppState>,
    Json(req): Json<crate::models::DryRunControlRequest>,
) -> impl IntoResponse {
    match state.db.control_dry_run_session(&req.action, req.duration_minutes) {
        Ok(session) => (StatusCode::OK, Json(json!({ "session": session }))).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}
