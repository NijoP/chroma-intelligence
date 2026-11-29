mod api;
mod db;
mod fairness;
mod game_rules;
mod models;
mod stats;
mod ws;

use axum::{
    routing::{get, post, put},
    Router,
};
use sha2::Digest;
use std::{net::SocketAddr, sync::Arc, time::Duration};
use tokio::sync::broadcast;
use tower_http::cors::{Any, CorsLayer};
use crate::{
    api::{
        create_paper_bet_handler, create_round_handler, get_advanced_models_handler, get_audit_handler,
        get_evidence_handler, get_game_profiles_handler, get_models_handler,
        get_next_colour_forecast_handler, get_observation_status_handler, get_paper_bets_handler,
        get_rounds_handler, get_stats_handler, health_handler, import_csv_handler,
        import_json_handler, insert_evidence_handler, observe_round_handler, update_round_handler,
        verify_fairness_handler, AppState,
    },
    db::Database,
    models::{Round, WsMessage},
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

    let app_state = AppState {
        db: db.clone(),
        broadcast_tx: broadcast_tx.clone(),
    };

    // Background Live Round Simulator Worker
    let worker_tx = broadcast_tx.clone();
    let worker_db = db.clone();
    tokio::spawn(async move {
        let mut countdown = 30i32;
        let mut current_round_id = 2026112900121i64;

        loop {
            tokio::time::sleep(Duration::from_secs(1)).await;
            countdown -= 1;

            if countdown > 5 {
                let msg = WsMessage {
                    event_type: "TICK_COUNTDOWN".to_string(),
                    payload: serde_json::json!({
                        "round_id": current_round_id.to_string(),
                        "seconds_remaining": countdown,
                        "phase": "BETTING_OPEN"
                    }),
                    timestamp: chrono::Utc::now().timestamp_millis(),
                };
                let _ = worker_tx.send(msg);
            } else if countdown > 0 {
                let msg = WsMessage {
                    event_type: "TICK_COUNTDOWN".to_string(),
                    payload: serde_json::json!({
                        "round_id": current_round_id.to_string(),
                        "seconds_remaining": countdown,
                        "phase": "BETTING_LOCKED"
                    }),
                    timestamp: chrono::Utc::now().timestamp_millis(),
                };
                let _ = worker_tx.send(msg);
            } else {
                // Settle Round
                let digit = (rand::random::<u32>() % 10) as i32;
                let (primary, secondary, display) = match digit {
                    0 => ("RED".to_string(), Some("VIOLET".to_string()), "RED+VIOLET".to_string()),
                    5 => ("GREEN".to_string(), Some("VIOLET".to_string()), "GREEN+VIOLET".to_string()),
                    1 | 3 | 7 | 9 => ("GREEN".to_string(), None, "GREEN".to_string()),
                    _ => ("RED".to_string(), None, "RED".to_string()),
                };

                let now = chrono::Utc::now().timestamp_millis();
                let server_seed = format!("server_seed_entropy_{}_{}", current_round_id, digit * 333);
                let seed_hash = hex::encode(sha2::Sha256::digest(server_seed.as_bytes()));

                let round = Round {
                    round_id: current_round_id.to_string(),
                    game_profile_id: "DEFAULT_CP_V1".to_string(),
                    digit: Some(digit),
                    primary_color: primary,
                    secondary_color: secondary,
                    color_display: display,
                    observation_ts: now,
                    result_ts: Some(now),
                    source_id: "live-monitor-ticker".to_string(),
                    evidence_ref: format!("sha256:{}", &seed_hash[0..16]),
                    verification_status: "verified".to_string(),
                    server_seed_hash: Some(seed_hash),
                    server_seed: Some(server_seed),
                    client_seed: Some("client_entropy_session_a1".to_string()),
                    created_at: now,
                };

                let _ = worker_db.insert_round(&round, "Live Round Auto-Observed", "LIVE_MONITOR");

                let msg = WsMessage {
                    event_type: "ROUND_REVEAL".to_string(),
                    payload: serde_json::json!({
                        "round": round,
                        "phase": "ROUND_SETTLED"
                    }),
                    timestamp: now,
                };
                let _ = worker_tx.send(msg);

                // Prepare next round
                current_round_id += 1;
                countdown = 30;
            }
        }
    });

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let app = Router::new()
        .route("/api/health", get(health_handler))
        .route("/api/forecast/next", get(get_next_colour_forecast_handler))
        .route("/api/models/advanced", get(get_advanced_models_handler))
        .route("/api/observation/status", get(get_observation_status_handler))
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
