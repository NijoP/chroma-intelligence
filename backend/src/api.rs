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
        CreatePaperBetRequest, CreateRoundRequest, EvidenceCapture, FairnessVerificationRequest,
        ObservationStatus, ObserveRoundRequest, PaperBet, Round, UpdateRoundRequest,
    },
    stats::{compute_advanced_optimization, compute_next_colour_forecast, compute_stats, evaluate_models},
};

use std::sync::Arc;
use tokio::sync::broadcast;
use crate::models::WsMessage;

#[derive(Clone)]
pub struct AppState {
    pub db: Database,
    pub broadcast_tx: Arc<broadcast::Sender<WsMessage>>,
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
    let limit = query.limit.unwrap_or(100).min(500);
    let offset = query.offset.unwrap_or(0);
    let asc = query.asc.unwrap_or(false);

    match state.db.get_rounds(limit, offset, asc) {
        Ok(rounds) => (StatusCode::OK, Json(json!({ "rounds": rounds }))).into_response(),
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
        source_id: payload.source_id.unwrap_or_else(|| "manual-api".to_string()),
        evidence_ref: payload.evidence_ref.unwrap_or_else(|| "manual-entry".to_string()),
        verification_status: "verified".to_string(),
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
            source_id: r.source_id.unwrap_or_else(|| "json-bulk-import".to_string()),
            evidence_ref: r.evidence_ref.unwrap_or_else(|| "import-batch".to_string()),
            verification_status: "verified".to_string(),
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
            verification_status: "verified".to_string(),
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
    let rounds = match state.db.get_rounds(300, 0, true) {
        Ok(r) => r,
        Err(e) => {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "error": e.to_string() })),
            )
                .into_response();
        }
    };

    let next_round_id = if let Some(last) = rounds.last() {
        if let Ok(id_num) = last.round_id.parse::<i64>() {
            format!("{}", id_num + 1)
        } else {
            format!("{}_next", last.round_id)
        }
    } else {
        "2026112900001".to_string()
    };

    let forecast = compute_next_colour_forecast(
        &rounds,
        &next_round_id,
        25,
        "BETTING_OPEN",
    );

    (StatusCode::OK, Json(forecast)).into_response()
}

// GET /api/models/advanced
pub async fn get_advanced_models_handler(State(state): State<AppState>) -> impl IntoResponse {
    let rounds = match state.db.get_rounds(500, 0, true) {
        Ok(r) => r,
        Err(e) => {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "error": e.to_string() })),
            )
                .into_response();
        }
    };

    let next_round_id = if let Some(last) = rounds.last() {
        if let Ok(id_num) = last.round_id.parse::<i64>() {
            format!("{}", id_num + 1)
        } else {
            format!("{}_next", last.round_id)
        }
    } else {
        "2026112900001".to_string()
    };

    let payload = compute_advanced_optimization(&rounds, &next_round_id);
    (StatusCode::OK, Json(payload)).into_response()
}

// GET /api/observation/status
pub async fn get_observation_status_handler(State(state): State<AppState>) -> impl IntoResponse {
    let rounds = state.db.get_rounds(1, 0, false).unwrap_or_default();
    let total_count = match state.db.get_rounds(1000, 0, false) {
        Ok(r) => r.len(),
        Err(_) => 0,
    };

    let last_round = rounds.first();
    let now = chrono::Utc::now().timestamp_millis();

    let status = ObservationStatus {
        connection_state: "OBSERVATION_UNAVAILABLE".to_string(),
        target_url: "https://indian.1xbet.com/en/slots/game/101345/color-prediction".to_string(),
        game_id: "101345".to_string(),
        game_name: "Color Prediction".to_string(),
        provider: "1xBet In-House / Slot Engine".to_string(),
        auth_boundary_note: "Direct CDP headless observation halted at session token authentication boundary. Public guest page returns unauthenticated Vue 3 host (__V3_HOST_APP__); game iframe requires session token handshake. Zero real bets and credential abstinence respected per engineering directive.".to_string(),
        last_observation_ts: last_round.map(|r| r.observation_ts).unwrap_or(now),
        total_rounds_ingested: total_count,
        last_round_id: last_round.map(|r| r.round_id.clone()),
        last_digit: last_round.and_then(|r| r.digit),
        last_color_display: last_round.map(|r| r.color_display.clone()),
        pipeline_health: "STANDBY_READY".to_string(),
        active_source: last_round.map(|r| r.source_id.clone()).unwrap_or_else(|| "live-monitor-ticker".to_string()),
    };

    (StatusCode::OK, Json(status)).into_response()
}

// POST /api/rounds/observe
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
        source_id: payload.source_id.unwrap_or_else(|| "live-cdp-capture".to_string()),
        evidence_ref: payload.evidence_ref.unwrap_or_else(|| "live-observation-pipeline".to_string()),
        verification_status: "verified".to_string(),
        server_seed_hash: payload.server_seed_hash,
        server_seed: payload.server_seed,
        client_seed: payload.client_seed,
        created_at: now,
    };

    match state.db.insert_round(&round, "Live Round Ingested via Observation Pipeline", "OBSERVATION_INGEST") {
        Ok(true) => {
            // Broadcast over WebSocket
            let msg = WsMessage {
                event_type: "ROUND_REVEAL".to_string(),
                payload: json!({
                    "round": round,
                    "phase": "ROUND_SETTLED"
                }),
                timestamp: now,
            };
            let _ = state.broadcast_tx.send(msg);

            (StatusCode::CREATED, Json(json!({ "success": true, "round": round }))).into_response()
        }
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
