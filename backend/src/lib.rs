pub mod api;
pub mod cognitive_bias;
pub mod db;
pub mod fairness;
pub mod game_rules;
pub mod intelligence_orchestrator;
pub mod models;
pub mod round_state;
pub mod stats;
pub mod ws;

use std::path::PathBuf;
use axum::{
    routing::{get, post, put},
    Router,
};
use tower_http::{
    cors::{Any, CorsLayer},
    services::{ServeDir, ServeFile},
};

use crate::{
    api::{
        browser_sync_handler, compare_observer_handler, control_paper_simulator_handler,
        create_paper_bet_handler, create_position_split_handler, create_round_handler,
        get_advanced_models_handler, get_agent_monitor_reports_handler, get_audit_handler,
        get_diagnostics_handler, get_dry_run_handler, get_evidence_handler, get_game_profiles_handler,
        get_latest_prediction_handler, get_models_handler, get_next_colour_forecast_handler,
        get_observation_status_handler, get_paper_bets_handler, get_paper_simulator_handler,
        get_position_splits_handler, get_predictions_handler, get_research_memory_handler,
        get_round_state_handler, get_rounds_handler, get_stats_handler, health_handler,
        import_csv_handler, import_json_handler, insert_evidence_handler, observe_round_handler,
        submit_agent_monitor_report_handler, control_dry_run_handler, update_round_handler, verify_fairness_handler,
        AppState,
    },
    ws::ws_handler,
};

pub fn build_app(app_state: AppState) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let router = Router::new()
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
        .route("/api/position-splits", get(get_position_splits_handler).post(create_position_split_handler))
        .route("/api/paper-simulator", get(get_paper_simulator_handler))
        .route("/api/paper-simulator/control", post(control_paper_simulator_handler))
        .route(
            "/api/intelligence/agent-report",
            get(get_agent_monitor_reports_handler).post(submit_agent_monitor_report_handler),
        )
        .route("/api/dry-run", get(get_dry_run_handler))
        .route("/api/dry-run/control", post(control_dry_run_handler))
        .route("/api/game-profiles", get(get_game_profiles_handler))
        .route("/api/import/json", post(import_json_handler))
        .route("/api/import/csv", post(import_csv_handler))
        .route("/ws", get(ws_handler))
        .layer(cors)
        .with_state(app_state);

    let dist_dir = resolve_frontend_dist_dir();
    if let Some(dir) = dist_dir {
        let index_file = dir.join("index.html");
        let serve = ServeDir::new(&dir).not_found_service(ServeFile::new(index_file));
        return router.fallback_service(serve);
    }

    router
}

fn resolve_frontend_dist_dir() -> Option<PathBuf> {
    if let Ok(custom) = std::env::var("CHROMA_FRONTEND_DIR") {
        let p = PathBuf::from(custom);
        if p.join("index.html").is_file() {
            return Some(p);
        }
    }
    let candidates = [
        PathBuf::from("frontend/dist"),
        PathBuf::from("../frontend/dist"),
        PathBuf::from("chroma-intelligence/frontend/dist"),
        PathBuf::from(r"C:\Users\HP\chroma-intelligence\frontend\dist"),
    ];
    candidates.into_iter().find(|p| p.join("index.html").is_file())
}
