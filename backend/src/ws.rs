use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        State,
    },
    response::IntoResponse,
};
use futures_util::{SinkExt, StreamExt};
use crate::api::AppState;

pub async fn ws_handler(
    ws: WebSocketUpgrade,
    State(state): State<AppState>,
) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_socket(socket, state))
}

async fn handle_socket(socket: WebSocket, state: AppState) {
    let (mut sender, mut receiver) = socket.split();
    let mut rx = state.broadcast_tx.subscribe();

    // Immediately emit current authoritative round state on connect (desktop/mobile multi-tab instant sync)
    let init_state = state.round_state.get_state();
    let init_msg = crate::models::WsMessage {
        event_type: "ROUND_STATE_UPDATE".to_string(),
        payload: serde_json::to_value(&init_state).unwrap_or_default(),
        timestamp: init_state.server_ts,
    };
    if let Ok(init_json) = serde_json::to_string(&init_msg) {
        if sender.send(Message::Text(init_json)).await.is_err() {
            return;
        }
    }

    // Forward broadcast messages to WebSocket client
    let mut send_task = tokio::spawn(async move {
        while let Ok(msg) = rx.recv().await {
            if let Ok(json_str) = serde_json::to_string(&msg) {
                if sender.send(Message::Text(json_str)).await.is_err() {
                    break;
                }
            }
        }
    });

    // Receive client messages (discards or pongs)
    let mut recv_task = tokio::spawn(async move {
        while let Some(Ok(msg)) = receiver.next().await {
            if let Message::Close(_) = msg {
                break;
            }
        }
    });

    tokio::select! {
        _ = (&mut send_task) => recv_task.abort(),
        _ = (&mut recv_task) => send_task.abort(),
    };
}
