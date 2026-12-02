use std::{net::SocketAddr, sync::Arc, time::Duration};
use tokio::sync::broadcast;

use chroma_backend::{
    api::AppState,
    build_app,
    db::Database,
    models::{self, WsMessage},
    round_state::RoundStateService,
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
        if let Ok(num) = lid.parse::<i64>() {
            format!("{}", num + 1)
        } else {
            format!("{}_next", lid)
        }
    } else {
        "AWAITING_LIVE_STREAM".to_string()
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

    let initial_verified_count = db.get_total_rounds_count().unwrap_or(0);
    let round_state_service = RoundStateService::new_with_telemetry(
        initial_round_id,
        initial_last_result,
        initial_verified_count,
    );

    let app_state = AppState {
        db: db.clone(),
        broadcast_tx: broadcast_tx.clone(),
        round_state: round_state_service.clone(),
    };

    // Authoritative Server-Side Round & Countdown Ticker Worker (Monotonic Tick & Staleness Watchdog)
    // PRODUCTION DISCIPLINE: Zero synthetic round generation. Rounds only advance upon verified live observation.
    let worker_tx = broadcast_tx.clone();
    let worker_round_state = round_state_service.clone();

    tokio::spawn(async move {
        loop {
            tokio::time::sleep(Duration::from_secs(1)).await;
            worker_round_state.tick_countdown(&worker_tx);
        }
    });

    let app = build_app(app_state);

    let bind_addr = std::env::var("CHROMA_BIND_ADDR").unwrap_or_else(|_| "0.0.0.0:3001".to_string());
    let addr: SocketAddr = bind_addr
        .parse()
        .unwrap_or_else(|_| SocketAddr::from(([0, 0, 0, 0], 3001)));
    println!("API, Dashboard & WebSocket Server bound to http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;

    Ok(())
}
