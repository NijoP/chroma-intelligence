mod api;
mod cognitive_bias;
mod db;
mod fairness;
mod game_rules;
mod intelligence_orchestrator;
mod models;
mod round_state;
mod stats;
mod ws;

use axum::{
    routing::{get, post, put},
    Router,
};
use std::{net::SocketAddr, sync::Arc, time::Duration};
use tokio::sync::broadcast;
use tower_http::cors::{Any, CorsLayer};
use crate::{
    api::{
        browser_sync_handler, compare_observer_handler, create_paper_bet_handler,
        create_round_handler, get_advanced_models_handler, get_audit_handler,
        get_diagnostics_handler, get_evidence_handler, get_game_profiles_handler,
        get_latest_prediction_handler, get_models_handler, get_next_colour_forecast_handler,
        get_observation_status_handler, get_paper_bets_handler, get_predictions_handler,
        get_research_memory_handler, get_round_state_handler, get_rounds_handler,
        get_stats_handler, health_handler, import_csv_handler, import_json_handler,
        insert_evidence_handler, observe_round_handler, update_round_handler,
        verify_fairness_handler, AppState,
    },
    db::Database,
    models::{ObservationSyncEvent, WsMessage},
    round_state::RoundStateService,
    ws::ws_handler,
};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    println!("=== PROJECT CHROMA INTELLIGENCE ===");
    println!("Master Engineering Specification v1.0");
    println!("Initializing local-first SQLite persistence...");

    let db = Database::new("chroma.db")?;
    let (broadcast_tx, _) = broadcast::channel::<WsMessage>(100);
    let broadcast_tx = Arc::new(broadcast_tx);

    let latest_opt = db.get_latest_round_id().unwrap_or(None);
    let initial_round_id = if let Some(lid) = latest_opt {
        lid.parse::<i64>().unwrap_or(2026112900226) + 1
    } else {
        2026112900001
    };

    let latest_rounds = db.get_rounds(1, 0, false).unwrap_or_default();
    let initial_last_result = latest_rounds.first().map(|r| models::RoundResultSummary {
        round_id: r.round_id.clone(),
        digit: r.digit.unwrap_or(0),
        primary_color: r.primary_color.clone(),
        secondary_color: r.secondary_color.clone(),
        color_display: r.color_display.clone(),
        result_ts: r.result_ts.unwrap_or(r.observation_ts),
    });

    let round_state_service = RoundStateService::new(initial_round_id.to_string(), initial_last_result);

    let app_state = AppState {
        db: db.clone(),
        broadcast_tx: broadcast_tx.clone(),
        round_state: round_state_service.clone(),
    };

    // Authoritative Server-Side Round & Countdown Ticker Worker
    let worker_tx = broadcast_tx.clone();
    let worker_db = db.clone();
    let worker_round_state = round_state_service.clone();

    tokio::spawn(async move {
        loop {
            tokio::time::sleep(Duration::from_secs(1)).await;

            let st = worker_round_state.tick_countdown(&worker_tx);

            // When countdown reaches 0 and NO live observation is active, simulate synthetic round transition
            if st.visible_countdown_seconds == Some(0) && st.source_provenance != "LIVE_OBSERVED" {
                let digit = (rand::random::<u32>() % 10) as i32;
                let sync_evt = ObservationSyncEvent {
                    id: None,
                    source_type: "SYNTHETIC_TEST".to_string(),
                    event_name: "ROUND_SETTLED".to_string(),
                    round_id: st.current_round_id.clone(),
                    observed_countdown: Some(0),
                    observed_digit: Some(digit),
                    observed_color: None,
                    raw_payload_json: None,
                    latency_ms: Some(0),
                    received_at: chrono::Utc::now().timestamp_millis(),
                };

                let _ = worker_round_state.handle_observation_event(&sync_evt, &worker_db, &worker_tx);

                // Prepare next synthetic 10s countdown window
                tokio::time::sleep(Duration::from_secs(2)).await;
                let next_st = worker_round_state.get_state();
                let announce_evt = ObservationSyncEvent {
                    id: None,
                    source_type: "SYNTHETIC_TEST".to_string(),
                    event_name: "ROUND_ANNOUNCED".to_string(),
                    round_id: next_st.current_round_id.clone(),
                    observed_countdown: Some(10),
                    observed_digit: None,
                    observed_color: None,
                    raw_payload_json: None,
                    latency_ms: Some(0),
                    received_at: chrono::Utc::now().timestamp_millis(),
                };
                let _ = worker_round_state.handle_observation_event(&announce_evt, &worker_db, &worker_tx);
            }
        }
    });

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let app = Router::new()
        .route("/api/health", get(health_handler))
        .route("/api/round/state", get(get_round_state_handler))
        .route("/api/forecast/next", get(get_next_colour_forecast_handler))
        .route("/api/models/advanced", get(get_advanced_models_handler))
        .route("/api/observation/status", get(get_observation_status_handler))
        .route("/api/observation/sync", post(browser_sync_handler))
        .route("/api/observation/compare", post(compare_observer_handler))
        .route("/api/diagnostics", get(get_diagnostics_handler))
        .route("/api/memory", get(get_research_memory_handler))
        .route("/api/predictions", get(get_predictions_handler))
        .route("/api/prediction/latest", get(get_latest_prediction_handler))
        .route("/api/rounds/observe", post(observe_round_handler))
        .route("/api/rounds", get(get_rounds_handler).post(create_round_handler))
        .route("/api/rounds/:id", put(update_round_handler))
        .route("/api/stats", get(get_stats_handler))
        .route("/api/stats/models", get(get_models_handler))
        .route("/api/audit", get(get_audit_handler))
        .route("/api/evidence", get(get_evidence_handler).post(insert_evidence_handler))
        .route("/api/fairness/verify", post(verify_fairness_handler))
        .route("/api/paper-bets", get(get_paper_bets_handler).post(create_paper_bet_handler))
        .route("/api/game-profiles", get(get_game_profiles_handler))
        .route("/api/import/json", post(import_json_handler))
        .route("/api/import/csv", post(import_csv_handler))
        .route("/ws", get(ws_handler))
        .layer(cors)
        .with_state(app_state);

    let addr = SocketAddr::from(([127, 0, 0, 1], 3001));
    println!("API & WebSocket Server bound to http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;

    Ok(())
}
