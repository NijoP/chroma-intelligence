use std::net::SocketAddr;
use std::sync::Arc;
use serde_json::{json, Value};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::broadcast;

use chroma_backend::{
    api::AppState,
    build_app,
    db::Database,
    models::{ObservationSyncEvent, Round, WsMessage},
    round_state::{verify_origin, RoundStateService},
    stats::{compute_advanced_optimization, compute_next_colour_forecast, compute_stats, evaluate_models},
};

async fn spawn_test_server() -> (SocketAddr, AppState) {
    let db = Database::new(":memory:").expect("init test db");
    let (tx, _) = broadcast::channel::<WsMessage>(100);
    let tx = Arc::new(tx);
    let round_state = RoundStateService::new("AWAITING_LIVE_STREAM".to_string(), None);
    let state = AppState {
        db,
        broadcast_tx: tx,
        round_state,
    };
    let app = build_app(state.clone());
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move {
        let _ = axum::serve(listener, app).await;
    });
    (addr, state)
}

async fn send_http(addr: SocketAddr, method: &str, path: &str, body: Option<Value>) -> (u16, Value) {
    let mut stream = TcpStream::connect(addr).await.unwrap();
    let body_str = body.map(|b| b.to_string()).unwrap_or_default();
    let req = if body_str.is_empty() {
        format!(
            "{} {} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n",
            method, path
        )
    } else {
        format!(
            "{} {} HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            method,
            path,
            body_str.len(),
            body_str
        )
    };
    stream.write_all(req.as_bytes()).await.unwrap();

    let mut raw = Vec::new();
    stream.read_to_end(&mut raw).await.unwrap();
    let raw_str = String::from_utf8_lossy(&raw);
    let (head, body_part) = raw_str.split_once("\r\n\r\n").unwrap_or((&raw_str, ""));
    let status_code: u16 = head
        .lines()
        .next()
        .and_then(|l| l.split_whitespace().nth(1))
        .and_then(|s| s.parse().ok())
        .unwrap_or(0);

    let parsed = serde_json::from_str(body_part).unwrap_or(json!({ "raw": body_part }));
    (status_code, parsed)
}

fn make_round(id: &str, digit: i32, source_id: &str, verification_status: &str) -> Round {
    let (primary, secondary, display) = match digit {
        0 => ("RED".to_string(), Some("VIOLET".to_string()), "RED+VIOLET".to_string()),
        5 => ("GREEN".to_string(), Some("VIOLET".to_string()), "GREEN+VIOLET".to_string()),
        1 | 3 | 7 | 9 => ("GREEN".to_string(), None, "GREEN".to_string()),
        _ => ("RED".to_string(), None, "RED".to_string()),
    };
    Round {
        round_id: id.to_string(),
        game_profile_id: "DEFAULT_CP_V1".to_string(),
        digit: Some(digit),
        primary_color: primary,
        secondary_color: secondary,
        color_display: display,
        observation_ts: 1_700_000_000_000,
        result_ts: Some(1_700_000_030_000),
        source_id: source_id.to_string(),
        evidence_ref: "test-ref".to_string(),
        verification_status: verification_status.to_string(),
        server_seed_hash: None,
        server_seed: None,
        client_seed: None,
        created_at: 1_700_000_000_000,
    }
}

#[test]
fn adv_01_origin_verification_rejects_spoofing_missing_and_localhost() {
    // Missing or malformed
    assert!(verify_origin(None).is_err());
    assert!(verify_origin(Some("")).is_err());
    assert!(verify_origin(Some("not-json")).is_err());
    assert!(verify_origin(Some(r#"{}"#)).is_err());
    assert!(verify_origin(Some(r#"{"origin":""}"#)).is_err());
    assert!(verify_origin(Some(r#"{"origin":"not a url"}"#)).is_err());

    // Localhost & loopback spoofing MUST fail
    assert!(verify_origin(Some(r#"{"origin":"http://localhost:5173"}"#)).is_err());
    assert!(verify_origin(Some(r#"{"origin":"https://localhost"}"#)).is_err());
    assert!(verify_origin(Some(r#"{"origin":"http://127.0.0.1:3001"}"#)).is_err());
    assert!(verify_origin(Some(r#"{"origin":"https://127.0.0.1"}"#)).is_err());
    assert!(verify_origin(Some(r#"{"origin":"https://[::1]"}"#)).is_err());

    // Domain spoofing, scheme downgrade, userinfo, non-443 port, path/subdomain spoofing MUST fail
    assert!(verify_origin(Some(r#"{"origin":"http://indian.1xbet.com"}"#)).is_err());
    assert!(verify_origin(Some(r#"{"origin":"https://evil.com"}"#)).is_err());
    assert!(verify_origin(Some(r#"{"origin":"https://indian.1xbet.com.evil.com"}"#)).is_err());
    assert!(verify_origin(Some(r#"{"origin":"https://fake.indian.1xbet.com"}"#)).is_err());
    assert!(verify_origin(Some(r#"{"origin":"https://indian.1xbet.com@evil.com"}"#)).is_err());
    assert!(verify_origin(Some(r#"{"origin":"https://indian.1xbet.com:8443"}"#)).is_err());
    assert!(verify_origin(Some(r#"{"origin":"https://indian.1xbet.com/en/slots","href":"https://evil.com"}"#)).is_err());
    assert!(verify_origin(Some(r#"{"origin":"https://indian.1xbet.com","href":"http://localhost:5173/"}"#)).is_err());

    // Valid authorized canonical & mirror origins MUST succeed
    assert_eq!(
        verify_origin(Some(r#"{"origin":"https://indian.1xbet.com"}"#)).unwrap(),
        "https://indian.1xbet.com"
    );
    assert_eq!(
        verify_origin(Some(r#"{"origin":"https://1x-bet-indian.com","href":"https://1x-bet-indian.com/en/slots/game/101345/color-prediction"}"#)).unwrap(),
        "https://1x-bet-indian.com"
    );
}

#[tokio::test]
async fn adv_02_http_sync_rejects_untrusted_and_localhost_origins() {
    let (addr, state) = spawn_test_server().await;

    // 1. Missing raw_data
    let (code, body) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "ROUND_SETTLED",
            "round_id": "2026120100001",
            "digit": 7
        })),
    )
    .await;
    assert_eq!(code, 403, "Missing origin must return 403 Forbidden: {:?}", body);

    // 2. Localhost spoofing
    let (code, _) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "ROUND_SETTLED",
            "round_id": "2026120100002",
            "digit": 2,
            "raw_data": { "origin": "http://localhost:5173" }
        })),
    )
    .await;
    assert_eq!(code, 403, "localhost origin spoofing must return 403 Forbidden");

    // 3. Domain lookalike spoofing
    let (code, _) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "COUNTDOWN_TICK",
            "round_id": "2026120100003",
            "countdown": 10,
            "raw_data": { "origin": "https://indian.1xbet.com.attacker.tld" }
        })),
    )
    .await;
    assert_eq!(code, 403, "Subdomain/suffix spoofing must return 403 Forbidden");

    // Ensure ZERO rounds entered LIVE_WEB_OBSERVED and state reflects SOURCE_NOT_VERIFIED
    assert_eq!(state.db.get_total_rounds_count().unwrap(), 0);
    let r_state = state.round_state.get_state();
    assert_eq!(r_state.source_connection_status, "SOURCE_NOT_VERIFIED");
    assert_eq!(r_state.visible_countdown_seconds, None);
}

#[tokio::test]
async fn adv_03_unverified_caller_results_injection_is_quarantined() {
    let (addr, state) = spawn_test_server().await;

    // 1. POST /api/rounds/observe spoofing source_id="1xbet-live-bridge"
    let (code, body) = send_http(
        addr,
        "POST",
        "/api/rounds/observe",
        Some(json!({
            "round_id": "2026120100010",
            "digit": 4,
            "source_id": "1xbet-live-bridge"
        })),
    )
    .await;
    assert_eq!(code, 202, "Unexpected status from /api/rounds/observe: {:?}", body);
    assert_eq!(body["partition"], "UNKNOWN_QUARANTINE");

    // 2. POST /api/rounds spoofing source_id="1xbet-live-bridge"
    let (code, body) = send_http(
        addr,
        "POST",
        "/api/rounds",
        Some(json!({
            "round_id": "2026120100011",
            "digit": 3,
            "source_id": "1xbet-live-bridge"
        })),
    )
    .await;
    assert_eq!(code, 201);
    assert_eq!(body["round"]["verification_status"], "MANUALLY_IMPORTED");

    // 3. PUT /api/rounds/:id attempt to promote to LIVE_WEB_OBSERVED must be forbidden
    let (code, _) = send_http(
        addr,
        "PUT",
        "/api/rounds/2026120100010",
        Some(json!({
            "verification_status": "LIVE_WEB_OBSERVED",
            "reason": "Promote attempt"
        })),
    )
    .await;
    assert_eq!(code, 403, "PUT /api/rounds/:id must block promotion to LIVE_WEB_OBSERVED");

    // 4. Verify live queries see ZERO of these injected records
    assert_eq!(state.db.get_total_rounds_count().unwrap(), 0);
    assert!(state.db.get_all_rounds_chronological().unwrap().is_empty());
    let (res_rounds, res_source) = state.db.get_research_rounds(500).unwrap();
    assert!(res_rounds.is_empty());
    assert_eq!(res_source, "NO_LIVE_DATA");

    let quarantined = state.db.get_quarantined_rounds(100).unwrap();
    assert_eq!(quarantined.len(), 1);
    assert_eq!(quarantined[0].round_id, "2026120100010");
}

#[tokio::test]
async fn adv_04_simulator_and_manual_contamination_excluded_from_stats_and_forecast() {
    let (addr, state) = spawn_test_server().await;

    // Insert 40 SIMULATED_TEST rounds, 40 UNKNOWN_QUARANTINE ("verified" with wrong source), and 40 MANUALLY_IMPORTED rounds
    for i in 0..40 {
        state
            .db
            .insert_round(
                &make_round(&format!("SIM_{:03}", i), (i % 10) as i32, "synthetic-simulator", "SIMULATED_TEST"),
                "Sim test",
                "TEST",
            )
            .unwrap();
        state
            .db
            .insert_round(
                &make_round(&format!("QUR_{:03}", i), (i % 10) as i32, "random-script", "verified"),
                "Arbitrary verified claim",
                "TEST",
            )
            .unwrap();
        state
            .db
            .insert_round(
                &make_round(&format!("MAN_{:03}", i), (i % 10) as i32, "manual-api", "MANUALLY_IMPORTED"),
                "Manual import",
                "TEST",
            )
            .unwrap();
    }

    // Check /api/stats -> total_rounds MUST be 0
    let (code, stats_body) = send_http(addr, "GET", "/api/stats", None).await;
    assert_eq!(code, 200);
    assert_eq!(stats_body["total_rounds"], 0);

    // Check /api/stats/models -> models MUST be empty (not evaluated on sim/manual/quarantined!)
    let (code, models_body) = send_http(addr, "GET", "/api/stats/models", None).await;
    assert_eq!(code, 200);
    assert_eq!(models_body["models"].as_array().unwrap().len(), 0);

    // Check /api/forecast/next -> MUST report NO_LIVE_DATA and None countdown (never 10 or 30!)
    let (code, forecast_body) = send_http(addr, "GET", "/api/forecast/next", None).await;
    assert_eq!(code, 200);
    assert_eq!(forecast_body["research_intelligence_state"], "NO_LIVE_DATA");
    assert_eq!(forecast_body["data_source"], "NO_LIVE_DATA");
    assert_eq!(forecast_body["seconds_remaining"], Value::Null);
    assert_eq!(forecast_body["sample_size_evaluated"], 0);

    // Check /api/diagnostics -> measured_round_duration_secs & countdowns MUST be null (never 30.0!)
    let (code, diag_body) = send_http(addr, "GET", "/api/diagnostics", None).await;
    assert_eq!(code, 200);
    assert_eq!(diag_body["measured_round_duration_secs"], Value::Null);
    assert_eq!(diag_body["actual_countdown_secs"], Value::Null);
    assert_eq!(diag_body["live_monitor_countdown_secs"], Value::Null);
    assert_eq!(diag_body["next_colour_countdown_secs"], Value::Null);
}

#[test]
fn adv_05_walk_forward_strict_leak_free_invariance() {
    // Construct 80 live rounds where prefix 0..72 is identical across two datasets,
    // and suffix 72..80 is completely flipped (all 0s/RED vs all 9s/GREEN).
    // Any causal metric evaluating round index i < 72 MUST NOT change!
    let mut seq_a = Vec::new();
    let mut seq_b = Vec::new();

    for i in 0..80 {
        let d_a = (i % 10) as i32;
        let d_b = if i < 72 {
            (i % 10) as i32
        } else if i % 2 == 0 {
            0 // extreme bias in future tail only
        } else {
            2
        };
        seq_a.push(make_round(&format!("202612010{:04}", i), d_a, "1xbet-live-bridge", "LIVE_WEB_OBSERVED"));
        seq_b.push(make_round(&format!("202612010{:04}", i), d_b, "1xbet-live-bridge", "LIVE_WEB_OBSERVED"));
    }

    // Prefix Slice 0..72 forecast paper scores compare strictly against history before step t
    let f_a_prefix = compute_next_colour_forecast(&seq_a[0..72], "2026120100072", Some(10), "BETTING_OPEN");
    let f_b_prefix = compute_next_colour_forecast(&seq_b[0..72], "2026120100072", Some(10), "BETTING_OPEN");
    assert_eq!(f_a_prefix.brier_skill_score, f_b_prefix.brier_skill_score);
    assert_eq!(f_a_prefix.recent_paper_scores.len(), f_b_prefix.recent_paper_scores.len());

    // Now compare recent_paper_scores on seq_a[0..72] vs the corresponding historical index in a 73-element slice where index 72 differs!
    let mut seq_a_73 = seq_a[0..72].to_vec();
    seq_a_73.push(make_round("2026120100072", 0, "1xbet-live-bridge", "LIVE_WEB_OBSERVED"));
    let mut seq_b_73 = seq_b[0..72].to_vec();
    seq_b_73.push(make_round("2026120100072", 9, "1xbet-live-bridge", "LIVE_WEB_OBSERVED"));

    let f_73_a = compute_next_colour_forecast(&seq_a_73, "2026120100073", Some(10), "BETTING_OPEN");
    let f_73_b = compute_next_colour_forecast(&seq_b_73, "2026120100073", Some(10), "BETTING_OPEN");

    // Note: rounds[0..72] are evaluated before seeing index 72. Thus the score on round index 71 (the second-to-last in 73)
    // and index 72's PREDICTED probability (computed from 0..72 BEFORE seeing index 72) MUST be identical!
    let len = f_73_a.recent_paper_scores.len();
    for i in 0..(len - 1) {
        assert_eq!(
            f_73_a.recent_paper_scores[i].predicted_prob,
            f_73_b.recent_paper_scores[i].predicted_prob,
            "Data leakage detected! Past step {} prediction changed when future index 72 changed.",
            i
        );
        assert_eq!(
            f_73_a.recent_paper_scores[i].predicted_color,
            f_73_b.recent_paper_scores[i].predicted_color
        );
    }
    // Even for the last step (index 72), its PRE-REVEAL predicted_prob depends ONLY on [0..72], which is identical!
    assert_eq!(
        f_73_a.recent_paper_scores[len - 1].predicted_prob,
        f_73_b.recent_paper_scores[len - 1].predicted_prob,
        "Data leakage detected! Final test round pre-reveal probability leaked from its own outcome!"
    );

    // Also check evaluate_models doesn't panic or produce NaN and computes genuine dynamic values
    let evals = evaluate_models(&seq_a);
    assert_eq!(evals.len(), 4);
    for m in &evals {
        assert!(m.out_of_sample_brier.is_finite());
        assert!(m.brier_skill_score.is_finite());
    }

    let adv = compute_advanced_optimization(&seq_a, "2026120100080");
    assert_eq!(adv.models_ranked.len(), 8);
    assert!(adv.explanation.estimated_probability.is_finite());
    assert!(adv.feasibility_report.data_leakage_audit_passed);
}

#[tokio::test]
async fn adv_06_live_bridge_lifecycle_consistent_ids_and_watchdog() {
    let (addr, state) = spawn_test_server().await;

    // Seed 12 verified live bridge rounds via authorized /api/observation/sync
    for i in 1..=12 {
        let round_id = format!("20261201001{:02}", i);
        let (code, body) = send_http(
            addr,
            "POST",
            "/api/observation/sync",
            Some(json!({
                "event_name": "ROUND_SETTLED",
                "round_id": round_id,
                "digit": (i % 10),
                "raw_data": { "origin": "https://1x-bet-indian.com" },
                "client_ts": chrono::Utc::now().timestamp_millis()
            })),
        )
        .await;
        assert_eq!(code, 200, "Valid mirror origin must succeed: {:?}", body);
        assert_eq!(body["round_state"]["source_provenance"], "LIVE_WEB_OBSERVED");
    }

    // Announce round 2026120100113 with countdown = 14s
    let (code, ann_body) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "ROUND_ANNOUNCED",
            "round_id": "2026120100113",
            "countdown": 14,
            "raw_data": { "origin": "https://indian.1xbet.com" },
            "client_ts": chrono::Utc::now().timestamp_millis()
        })),
    )
    .await;
    assert_eq!(code, 200);
    assert_eq!(ann_body["round_state"]["current_round_id"], "2026120100113");
    assert_eq!(ann_body["round_state"]["next_target_round_id"], "2026120100114");
    assert_eq!(ann_body["round_state"]["visible_countdown_seconds"], 14);

    // Fetch /api/forecast/next twice & /api/prediction/latest -> IDs & leading estimate MUST be 100% identical
    let (_, f1) = send_http(addr, "GET", "/api/forecast/next", None).await;
    let (_, f2) = send_http(addr, "GET", "/api/forecast/next", None).await;
    let (_, latest) = send_http(addr, "GET", "/api/prediction/latest", None).await;

    assert_eq!(f1["target_round_id"], "2026120100113");
    assert_eq!(latest["snapshot"]["target_round_id"], "2026120100113");
    assert_eq!(
        f1["immutable_snapshot_token"], latest["snapshot"]["id"],
        "Forecast snapshot token and immutable ledger snapshot ID must be identical"
    );
    assert_eq!(
        f2["immutable_snapshot_token"], latest["snapshot"]["id"],
        "Repeated polls must reuse exact immutable snapshot ID without creating duplicates"
    );
    assert_eq!(f1["leading_estimate"], latest["snapshot"]["leading_color"]);

    // Verify stale watchdog check via direct event timeout (>35s stale)
    let stale_evt = ObservationSyncEvent {
        id: None,
        source_type: "BROWSER_BRIDGE".to_string(),
        event_name: "COUNTDOWN_TICK".to_string(),
        round_id: "2026120100113".to_string(),
        observed_countdown: Some(10),
        observed_digit: None,
        observed_color: None,
        raw_payload_json: Some(r#"{"origin":"https://indian.1xbet.com"}"#.to_string()),
        latency_ms: None,
        received_at: chrono::Utc::now().timestamp_millis(),
    };
    let (tx, _) = broadcast::channel::<WsMessage>(10);
    state.round_state.handle_observation_event(&stale_evt, &state.db, &tx).unwrap();
    // Simulate missing heartbeat by sleeping? No, tick_countdown uses state.observation_timestamp:
    // we already test stale >35s in unit test_06_source_disconnection; here confirm diagnostics passes:
    let (_, diag) = send_http(addr, "GET", "/api/diagnostics", None).await;
    assert_eq!(diag["round_consistency"], "PASS");
    assert_eq!(diag["connection_state"], "OBSERVED_LIVE");
    assert_eq!(diag["total_rounds_in_db"], 12);
}

#[tokio::test]
async fn adv_07_sparse_jili_15_digit_ids_no_oom_and_zero_fake_gaps() {
    let (addr, state) = spawn_test_server().await;
    let sparse_ids = [
        ("376121555204468", 0),
        ("376121555204471", 3),
        ("376121555204474", 1),
        ("376134925204591", 7),
    ];

    for (idx, (rid, digit)) in sparse_ids.iter().enumerate() {
        let mut r = make_round(rid, *digit, "1xbet-live-bridge", "LIVE_WEB_OBSERVED");
        r.observation_ts = 1_796_214_000_000 + (idx as i64) * 21_500;
        r.result_ts = Some(r.observation_ts);
        r.created_at = r.observation_ts;
        state.db.insert_round(&r, "Live sparse JILI", "BRIDGE").unwrap();
    }

    let rounds = state.db.get_all_rounds_chronological().unwrap();
    let stats = compute_stats(&rounds);
    assert_eq!(stats.total_rounds, 4);
    assert!(
        stats.missing_rounds_detected.is_empty(),
        "Sparse 15-digit JILI IDs must never synthesize fake missing rounds: {:?}",
        stats.missing_rounds_detected
    );
    assert!(stats.chronological_order_passed);

    let (code, body) = send_http(addr, "GET", "/api/stats", None).await;
    assert_eq!(code, 200);
    assert_eq!(body["total_rounds"], 4);
    assert_eq!(
        body["missing_rounds_detected"]
            .as_array()
            .unwrap()
            .len(),
        0
    );
}

#[tokio::test]
async fn adv_08_empirical_cycle_countdown_sparse_reconciliation_and_heartbeat() {
    let (addr, state) = spawn_test_server().await;
    let now = chrono::Utc::now().timestamp_millis();
    let base_ts = now - 250_000;

    // Seed 10 historical spaced JILI live rounds (sparse +3 IDs every 22_000 ms)
    for i in 0..10 {
        let round_id = format!("{}", 376134925204500_i64 + i * 3);
        let ts = base_ts + i * 22_000;
        let digit = ((i * 3 + 1) % 10) as i32;
        let mut r = make_round(&round_id, digit, "1xbet-live-bridge", "LIVE_WEB_OBSERVED");
        r.observation_ts = ts;
        r.result_ts = Some(ts);
        r.created_at = ts;
        state.db.insert_round(&r, "Live sparse JILI", "BRIDGE").unwrap();
    }

    // Check measured round duration in DB is ~22s
    let measured = state.db.get_measured_round_duration_secs().unwrap();
    assert!((measured - 22.0).abs() < 0.1, "Expected 22.0s cycle, got {}", measured);

    // Send 11th round settlement via RoundStateService -> transitions to BETTING_OPEN with empirical cycle & freezes forecast
    let (tx, _) = broadcast::channel::<WsMessage>(32);
    let evt = ObservationSyncEvent {
        id: None,
        source_type: "BROWSER_BRIDGE".to_string(),
        event_name: "ROUND_SETTLED".to_string(),
        round_id: "376134925204530".to_string(),
        observed_countdown: None,
        observed_digit: Some(4),
        observed_color: None,
        raw_payload_json: Some(r#"{"origin":"https://1x-bet-indian.com"}"#.to_string()),
        latency_ms: Some(15),
        received_at: now,
    };
    let rs = state
        .round_state
        .handle_observation_event(&evt, &state.db, &tx)
        .unwrap();
    // Strict Section 5 directive: when no verified live countdown frame was received,
    // NEVER fabricate a synthetic ~22s/40s countdown; expose UNKNOWN_COUNTDOWN (None) while still freezing next target.
    assert_eq!(rs.game_phase, "ROUND_SETTLED");
    assert_eq!(rs.countdown_semantics, "UNKNOWN_COUNTDOWN");
    assert_eq!(rs.visible_countdown_seconds, None);

    // Next pending prediction was auto-frozen for provisional ID 376134925204531
    let pending_before = state.db.get_latest_pending_prediction().unwrap().unwrap();
    assert_eq!(pending_before.target_round_id, "376134925204531");
    assert!(pending_before.actual_digit.is_none());

    // Now settle with sparse real JILI ID 376134925204536 (differs from 531!)
    let (code, body) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "ROUND_SETTLED",
            "round_id": "376134925204536",
            "digit": 8,
            "raw_data": { "origin": "https://1x-bet-indian.com" },
            "client_ts": now + 22_000
        })),
    )
    .await;
    assert_eq!(code, 200);
    assert_eq!(body["round_state"]["current_round_id"], "376134925204537");

    // Verify the earlier prediction was reconciled onto 376134925204536 and settled!
    let settled = state
        .db
        .get_prediction_snapshots(10)
        .unwrap()
        .into_iter()
        .find(|p| p.id == pending_before.id)
        .unwrap();
    assert_eq!(settled.target_round_id, "376134925204536");
    assert_eq!(settled.actual_digit, Some(8));
    assert_eq!(settled.actual_color.as_deref(), Some("RED"));
    assert_eq!(settled.status, "SETTLED");
    assert!(settled.evaluated_outcome.is_some());
    assert!(settled.brier_loss.is_some());

    // BRIDGE_HEARTBEAT keeps feed OBSERVED_LIVE without inserting a round
    let rounds_before = state.db.get_total_rounds_count().unwrap();
    let (hb_code, hb_body) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "BRIDGE_HEARTBEAT",
            "round_id": "HEARTBEAT",
            "raw_data": { "origin": "https://1x-bet-indian.com", "endpoint": "wss://uat-fish.jlfafafa1.com/colorpred/ws" },
            "client_ts": chrono::Utc::now().timestamp_millis()
        })),
    )
    .await;
    assert_eq!(hb_code, 200);
    assert_eq!(hb_body["round_state"]["source_connection_status"], "OBSERVED_LIVE");
    assert_eq!(state.db.get_total_rounds_count().unwrap(), rounds_before);

    // Unauthorized BRIDGE_HEARTBEAT must still be rejected
    let (bad_code, _) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "BRIDGE_HEARTBEAT",
            "round_id": "HEARTBEAT",
            "raw_data": { "origin": "https://evil.com" },
            "client_ts": chrono::Utc::now().timestamp_millis()
        })),
    )
    .await;
    assert_eq!(bad_code, 403);
}

#[tokio::test]
async fn adv_09_always_predicts_red_or_green_on_every_live_round() {
    let (addr, state) = spawn_test_server().await;

    // Seed 20 perfectly balanced 50/50 RED/GREEN rounds (0,1,2,3...) to force tie-breaking,
    // plus verify N=1, N=2, and N=20 all produce a concrete RED or GREEN forecast & frozen snapshot.
    for i in 1..=20 {
        let round_id = format!("{}", 376134937204500_i64 + i * 3);
        let digit = (i % 10) as i32;
        let (code, _) = send_http(
            addr,
            "POST",
            "/api/observation/sync",
            Some(json!({
                "event_name": "ROUND_SETTLED",
                "round_id": round_id,
                "digit": digit,
                "raw_data": { "origin": "https://1x-bet-indian.com" },
                "client_ts": chrono::Utc::now().timestamp_millis()
            })),
        )
        .await;
        assert_eq!(code, 200);

        if i == 1 || i == 5 || i == 20 {
            let (f_code, f_body) = send_http(addr, "GET", "/api/forecast/next", None).await;
            assert_eq!(f_code, 200);
            let pick = f_body["leading_estimate"].as_str().unwrap_or("");
            assert!(
                pick == "RED" || pick == "GREEN",
                "Round N={} must ALWAYS predict RED or GREEN, got {:?}",
                i,
                pick
            );
            assert!(
                state
                    .db
                    .get_latest_pending_prediction()
                    .unwrap()
                    .is_some(),
                "Expected frozen pending prediction at N={}",
                i
            );
        }
    }
}

#[test]
fn adv_10_diebold_mariano_overlapping_space_and_memory_partition_isolation() {
    // 1. Overlapping space validation in evaluate_models() (0.50, 0.50, 0.20)
    let mut seq = Vec::new();
    for i in 0..80 {
        seq.push(make_round(&format!("2026120200{:03}", i + 1), (i % 10) as i32, "1xbet-live-bridge", "LIVE_WEB_OBSERVED"));
    }
    let evals = evaluate_models(&seq);
    assert!(!evals.is_empty());
    let null_m = evals.iter().find(|m| m.model_id == "BASELINE_NULL").unwrap();
    let pred_null = null_m.current_prediction.as_ref().unwrap();
    assert_eq!(pred_null.prob_red, 0.50);
    assert_eq!(pred_null.prob_green, 0.50);
    assert_eq!(pred_null.prob_violet, 0.20);
    for m in &evals {
        assert!(m.p_value_vs_baseline.is_finite() && (0.0..=1.0).contains(&m.p_value_vs_baseline));
    }

    // 2. Research Memory & Prediction Snapshot partition isolation
    let db = Database::new(":memory:").unwrap();
    let sim_r = make_round("SIM_ROUND_01", 2, "synthetic-simulator", "SIMULATED_TEST");
    let live_r = make_round("376134963204693", 1, "1xbet-live-bridge", "LIVE_WEB_OBSERVED");
    db.insert_round(&sim_r, "Sim seed", "TEST").unwrap();
    db.insert_round(&live_r, "Live observation", "BRIDGE").unwrap();

    db.insert_research_memory(&chroma_backend::models::ResearchMemoryEntry {
        id: "MEM_SIM_01".to_string(),
        round_id: "SIM_ROUND_01".to_string(),
        memory_type: "FAILURE_DIAGNOSIS".to_string(),
        headline: "Simulated memory must be isolated".to_string(),
        detail_json: "{}".to_string(),
        brier_impact: Some(0.25),
        timestamp: 1000,
    })
    .unwrap();
    db.insert_research_memory(&chroma_backend::models::ResearchMemoryEntry {
        id: "MEM_LIVE_01".to_string(),
        round_id: "376134963204693".to_string(),
        memory_type: "SUCCESS_ANALYSIS".to_string(),
        headline: "Live round settlement".to_string(),
        detail_json: "{}".to_string(),
        brier_impact: Some(0.18),
        timestamp: 2000,
    })
    .unwrap();

    let memories = db.get_research_memories(50).unwrap();
    assert_eq!(memories.len(), 1, "Simulated memories must never leak into live Research Memory");
    assert_eq!(memories[0].round_id, "376134963204693");
    assert_eq!(db.count_research_memories().unwrap(), 1);
}

#[tokio::test]
async fn adv_11_dual_colour_digit_forecast_settlement_and_position_splits() {
    let (addr, state) = spawn_test_server().await;
    let now = chrono::Utc::now().timestamp_millis();

    // Seed 35 live rounds skewed toward GREEN & digit 7/9 so GREEN + [1,3,5,7,9] wins clearly
    for i in 0..35 {
        let round_id = format!("{}", 376135000000000_i64 + i * 3);
        let digit = if i % 5 == 0 { 2 } else if i % 2 == 0 { 7 } else { 9 };
        let mut r = make_round(&round_id, digit, "1xbet-live-bridge", "LIVE_WEB_OBSERVED");
        r.observation_ts = now - (35 - i) * 20_000;
        r.result_ts = Some(r.observation_ts);
        r.created_at = r.observation_ts;
        state.db.insert_round(&r, "Live seed", "BRIDGE").unwrap();
    }

    // Stream next live settlement -> creates frozen pending snapshot with predicted_digit
    let (code, sync_body) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "ROUND_SETTLED",
            "round_id": "376135000000120",
            "digit": 7,
            "raw_data": { "origin": "https://1x-bet-indian.com" },
            "client_ts": now
        })),
    )
    .await;
    assert_eq!(code, 200);
    let target_round = sync_body["round_state"]["current_round_id"]
        .as_str()
        .unwrap()
        .to_string();

    // Verify /api/forecast/next returns Colour, Compatible Digit (1..9 odd), 8Q reasoning, sequential & separate metrics
    let (f_code, f_body) = send_http(addr, "GET", "/api/forecast/next", None).await;
    assert_eq!(f_code, 200);
    assert_eq!(f_body["leading_estimate"], "GREEN");
    let lead_digit = f_body["leading_digit"].as_i64().unwrap() as i32;
    assert!([1, 3, 5, 7, 9].contains(&lead_digit), "Leading digit {} must match GREEN", lead_digit);
    let compat = f_body["compatible_digits"].as_array().unwrap();
    assert_eq!(compat.len(), 5);
    let cond_sum: f64 = compat.iter().map(|c| c["conditional_prob_given_color"].as_f64().unwrap()).sum();
    assert!((cond_sum - 1.0).abs() < 1e-4, "Conditional probs P(d | GREEN) must sum to 1.0, got {}", cond_sum);
    assert!(f_body["colour_performance"]["total_evaluated"].as_u64().unwrap() > 0);
    assert!(f_body["digit_performance"]["total_evaluated"].as_u64().unwrap() > 0);
    assert!(f_body["reasoning_8q"]["why_digit_selected"].as_str().is_some());

    // Submit ₹20 Colour + ₹10 Compatible Digit paper position split (and verify incompatible digit rejected!)
    let (bad_split_code, _) = send_http(
        addr,
        "POST",
        "/api/position-splits",
        Some(json!({
            "round_id": target_round,
            "selected_colour": "GREEN",
            "selected_digit": 2,
            "colour_stake": 20.0,
            "digit_stake": 10.0
        })),
    )
    .await;
    assert_eq!(bad_split_code, 400, "Incompatible RED digit 2 for GREEN must be rejected");

    let (split_code, split_body) = send_http(
        addr,
        "POST",
        "/api/position-splits",
        Some(json!({
            "round_id": target_round,
            "selected_colour": "GREEN",
            "selected_digit": lead_digit,
            "colour_stake": 20.0,
            "digit_stake": 10.0
        })),
    )
    .await;
    assert_eq!(split_code, 201);
    assert_eq!(split_body["position_split"]["status"], "PENDING");

    // Settle next sparse live round matching `lead_digit` -> verifies BOTH dual snapshot AND split auto-settle!
    let next_sparse_id = "376135000000125";
    let pending_snap = state.db.get_latest_pending_prediction().unwrap().unwrap();
    assert_eq!(pending_snap.predicted_digit, Some(lead_digit));

    let (s2_code, _) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "ROUND_SETTLED",
            "round_id": next_sparse_id,
            "digit": lead_digit,
            "raw_data": { "origin": "https://1x-bet-indian.com" },
            "client_ts": now + 20_000
        })),
    )
    .await;
    assert_eq!(s2_code, 200);

    let settled_snap = state
        .db
        .get_prediction_snapshots(10)
        .unwrap()
        .into_iter()
        .find(|p| p.id == pending_snap.id)
        .unwrap();
    assert_eq!(settled_snap.status, "SETTLED");
    assert_eq!(settled_snap.evaluated_outcome.as_deref(), Some("CORRECT"));
    assert_eq!(settled_snap.digit_outcome.as_deref(), Some("TOP1_HIT"));
    assert!(settled_snap.digit_brier_loss.is_some());
    assert!(settled_snap.digit_log_loss.is_some());

    let (sp_list_code, sp_list) = send_http(addr, "GET", "/api/position-splits", None).await;
    assert_eq!(sp_list_code, 200);
    let sp0 = &sp_list["position_splits"][0];
    assert_eq!(sp0["status"], "SETTLED");
    assert_eq!(sp0["colour_outcome"], "WON");
    assert_eq!(sp0["digit_outcome"], "WON");
    assert!(sp0["combined_pnl"].as_f64().unwrap() > 80.0);
}

#[tokio::test]
async fn adv_12_streak_alternation_and_round_decision_lifecycle() {
    let (addr, state) = spawn_test_server().await;
    let now = chrono::Utc::now().timestamp_millis();

    // Seed 34 live rounds skewed to GREEN ending in a 4-round GREEN streak (7, 9, 3, 7)
    for i in 0..34 {
        let round_id = format!("{}", 376136000000000_i64 + i * 3);
        let digit = if i < 30 {
            if i % 4 == 0 { 2 } else { 7 }
        } else {
            match i {
                30 => 7,
                31 => 9,
                32 => 3,
                _ => 7,
            }
        };
        let mut r = make_round(&round_id, digit, "1xbet-live-bridge", "LIVE_WEB_OBSERVED");
        r.observation_ts = now - (34 - i) * 20_000;
        r.result_ts = Some(r.observation_ts);
        r.created_at = r.observation_ts;
        state.db.insert_round(&r, "Live streak seed", "BRIDGE").unwrap();
    }

    // Stream next live settlement (digit 9 -> extends GREEN streak to 5!)
    let (s1, sync1) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "ROUND_SETTLED",
            "round_id": "376136000000120",
            "digit": 9,
            "raw_data": { "origin": "https://1x-bet-indian.com" },
            "client_ts": now
        })),
    )
    .await;
    assert_eq!(s1, 200);
    let target_round = sync1["round_state"]["current_round_id"].as_str().unwrap().to_string();

    let (fc, f) = send_http(addr, "GET", "/api/forecast/next", None).await;
    assert_eq!(fc, 200);

    // Streak Intelligence & LONG_STREAK_OBSERVED flag
    assert_eq!(f["streak_intelligence"]["active_streak_color"], "GREEN");
    assert!(f["streak_intelligence"]["active_streak_length"].as_u64().unwrap() >= 5);
    assert!(f["streak_intelligence"]["streak_distribution"].as_array().unwrap().len() == 6);
    assert!(f["round_decision"]["pattern_flags"].as_array().unwrap().iter().any(|x| x == "LONG_STREAK_OBSERVED"));
    let pos_st = f["round_decision"]["position_status"].as_str().unwrap();
    assert!(!pos_st.contains("SAFE"), "Never label any position SAFE: {}", pos_st);
    assert_eq!(f["round_decision"]["total_allocation_inr"], 30.0);
    assert_eq!(f["round_decision"]["starting_bankroll_inr"], 300.0);

    // Named N-gram patterns (RR, GG, RGR, GRG, RRG, GGR, RRRG, GGGR) present
    let pats = f["pattern_intelligence"]["pattern_stats"].as_array().unwrap();
    assert!(pats.iter().any(|p| p["pattern"] == "GG"));
    assert!(pats.iter().any(|p| p["pattern"] == "GRG"));
    assert!(pats.iter().any(|p| p["pattern"] == "GGGR"));

    // Digit role distinction & rolling 20/50/100 digit metrics present
    assert!(f["digit_leaders"]["selected_digit_candidate"].as_i64().is_some());
    assert!(f["digit_performance"]["rolling_20_acc"].as_f64().is_some());

    // Now test PARTIALLY_CORRECT: pending predicted_digit != actual digit 5 (which is still GREEN!)
    let pending = state.db.get_latest_pending_prediction().unwrap().unwrap();
    let mismatch_green_digit = if pending.predicted_digit == Some(5) { 3 } else { 5 };

    let (s2, _) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "ROUND_SETTLED",
            "round_id": "376136000000125",
            "digit": mismatch_green_digit,
            "raw_data": { "origin": "https://1x-bet-indian.com" },
            "client_ts": now + 20_000
        })),
    )
    .await;
    assert_eq!(s2, 200);

    let settled = state
        .db
        .get_prediction_snapshots(10)
        .unwrap()
        .into_iter()
        .find(|p| p.id == pending.id)
        .unwrap();
    assert_eq!(settled.evaluated_outcome.as_deref(), Some("CORRECT"));
    assert_ne!(settled.digit_outcome.as_deref(), Some("TOP1_HIT"));
    assert_eq!(settled.combined_outcome.as_deref(), Some("PARTIALLY_CORRECT"));

    // Log a ₹20 + ₹10 split on already-settled round and check ₹300 bankroll + separate PnL metrics
    let (sp_c, sp_b) = send_http(
        addr,
        "POST",
        "/api/position-splits",
        Some(json!({
            "round_id": target_round,
            "selected_colour": "GREEN",
            "selected_digit": mismatch_green_digit
        })),
    )
    .await;
    assert_eq!(sp_c, 201);
    assert_eq!(sp_b["position_split"]["colour_stake"], 20.0);
    assert_eq!(sp_b["position_split"]["digit_stake"], 10.0);

    let (_, sp_list) = send_http(addr, "GET", "/api/position-splits", None).await;
    assert_eq!(sp_list["starting_bankroll"], 300.0);
    assert!(sp_list["colour_only_pnl"].as_f64().is_some());
    assert!(sp_list["digit_only_pnl"].as_f64().is_some());
    assert!(sp_list["total_return"].as_f64().is_some());
}

#[tokio::test]
async fn adv_13_authoritative_sync_and_five_round_lifecycle() {
    let (addr, state) = spawn_test_server().await;
    let base_ts = chrono::Utc::now().timestamp_millis() - 120_000;

    // Seed 12 verified rounds first so statistical models have valid history
    for i in 0..12 {
        let rid = format!("{}", 376137000000100_i64 + i);
        let d = ((i * 7 + 2) % 10) as i32;
        let mut r = make_round(&rid, d, "1xbet-live-bridge", "LIVE_WEB_OBSERVED");
        r.observation_ts = base_ts + i * 10_000;
        r.result_ts = Some(r.observation_ts);
        r.created_at = r.observation_ts;
        state.db.insert_round(&r, "Live baseline", "BRIDGE").unwrap();
    }

    // Subscribe to WebSocket / backend broadcast channel to verify atomic events
    let mut rx = state.broadcast_tx.subscribe();

    // Missing live countdown initially -> MUST NOT invent 30s or 40s fallback countdown
    let (_, init_rs) = send_http(addr, "GET", "/api/round/state", None).await;
    assert_eq!(init_rs["visible_countdown_seconds"], serde_json::Value::Null);
    assert_eq!(init_rs["verified_observation_count"], 12);

    let mut prev_seq = init_rs["sequence_number"].as_i64().unwrap();
    let mut prev_snapshot_ids: Vec<String> = Vec::new();

    // Run 5 consecutive full round transitions (ROUND_OPENED -> ROUND_SETTLED)
    for step in 0..5_i64 {
        let round_id = format!("{}", 376137000000112_i64 + step);
        let settle_digit = [2, 9, 4, 1, 8][step as usize];
        let step_ts = chrono::Utc::now().timestamp_millis();

        // 1. ROUND_OPENED with verified 10s countdown
        let (c_open, b_open) = send_http(
            addr,
            "POST",
            "/api/observation/sync",
            Some(json!({
                "event_name": "ROUND_OPENED",
                "round_id": round_id,
                "countdown": 10,
                "raw_data": { "origin": "https://indian.1xbet.com" },
                "client_ts": step_ts
            })),
        )
        .await;
        assert_eq!(c_open, 200);
        assert_eq!(b_open["round_state"]["current_round_id"], round_id);
        assert!(b_open["round_state"]["deadline_monotonic_ms"].as_i64().is_some());
        let seq_open = b_open["round_state"]["sequence_number"].as_i64().unwrap();
        assert!(seq_open > prev_seq);
        prev_seq = seq_open;

        // 2. Verify forecast targets THIS open round and excludes target_round_id from its own history
        let (c_fc, b_fc) = send_http(addr, "GET", "/api/forecast/next", None).await;
        assert_eq!(c_fc, 200);
        assert_eq!(b_fc["target_round_id"], round_id);
        assert_eq!(b_fc["verified_observation_count"], (12 + step) as i64);
        assert_ne!(b_fc["max_observed_round_id"], round_id);
        let snap_id = b_fc["immutable_snapshot_token"].as_str().unwrap().to_string();
        assert!(!prev_snapshot_ids.contains(&snap_id), "Each new target round must get its own distinct snapshot");
        prev_snapshot_ids.push(snap_id.clone());

        // Verify duplicate ROUND_SETTLED replay guard does NOT increment twice
        let (c_settle, b_settle) = send_http(
            addr,
            "POST",
            "/api/observation/sync",
            Some(json!({
                "event_name": "ROUND_SETTLED",
                "round_id": round_id,
                "digit": settle_digit,
                "raw_data": { "origin": "https://indian.1xbet.com" },
                "client_ts": step_ts + 10_000
            })),
        )
        .await;
        assert_eq!(c_settle, 200);
        let expected_count = (13 + step) as i64;
        assert_eq!(b_settle["round_state"]["verified_observation_count"], expected_count);
        assert_eq!(b_settle["round_state"]["latest_settled_round_id"], round_id);
        assert_eq!(b_settle["round_state"]["latest_settled_digit"], settle_digit);
        // Without an explicit next-round countdown frame, countdown MUST remain null/UNKNOWN (no 40s hallucination)
        assert_eq!(b_settle["round_state"]["visible_countdown_seconds"], serde_json::Value::Null);
        assert_eq!(b_settle["round_state"]["countdown_semantics"], "UNKNOWN_COUNTDOWN");

        // Re-deliver duplicate ROUND_SETTLED (simulating WS/HTTP reconnect replay) -> observation count MUST NOT change!
        let (c_dup, b_dup) = send_http(
            addr,
            "POST",
            "/api/observation/sync",
            Some(json!({
                "event_name": "ROUND_SETTLED",
                "round_id": round_id,
                "digit": settle_digit,
                "raw_data": { "origin": "https://indian.1xbet.com" },
                "client_ts": step_ts + 10_500
            })),
        )
        .await;
        assert_eq!(c_dup, 200);
        assert_eq!(b_dup["round_state"]["verified_observation_count"], expected_count);

        // Check Overview (/api/rounds & /api/stats), Diagnostics (/api/diagnostics), ObservationStatus, and Forecast ALL agree on exact count!
        let (_, r_body) = send_http(addr, "GET", "/api/rounds?limit=1000", None).await;
        let (_, s_body) = send_http(addr, "GET", "/api/stats", None).await;
        let (_, d_body) = send_http(addr, "GET", "/api/diagnostics", None).await;
        let (_, o_body) = send_http(addr, "GET", "/api/observation/status", None).await;
        let (_, nf_body) = send_http(addr, "GET", "/api/forecast/next", None).await;

        assert_eq!(r_body["total_count"], expected_count);
        assert_eq!(s_body["total_rounds"], expected_count);
        assert_eq!(d_body["total_rounds_in_db"], expected_count);
        assert_eq!(o_body["total_rounds_ingested"], expected_count);
        assert_eq!(nf_body["sample_size_evaluated"], expected_count);
        assert_eq!(nf_body["verified_observation_count"], expected_count);
        assert_eq!(nf_body["max_observed_round_id"], round_id);
        assert!(nf_body["previous_prediction_diff"].is_object());
        assert_eq!(nf_body["previous_prediction_diff"]["previous_round_id"], round_id);
        assert_eq!(nf_body["previous_prediction_diff"]["actual_digit"], settle_digit);
    }

    // Confirm broadcast channel emitted PREDICTION_FROZEN, PREDICTION_SETTLED, ROUND_REVEAL, ROUND_STATE_UPDATE
    let mut saw_reveal = false;
    let mut saw_frozen = false;
    let mut saw_settled = false;
    while let Ok(msg) = rx.try_recv() {
        match msg.event_type.as_str() {
            "ROUND_REVEAL" => saw_reveal = true,
            "PREDICTION_FROZEN" => saw_frozen = true,
            "PREDICTION_SETTLED" => saw_settled = true,
            _ => {}
        }
    }
    assert!(saw_reveal && saw_frozen && saw_settled);

    // Check previous predictions remained immutable & settled cleanly
    let snaps = state.db.get_prediction_snapshots(20).unwrap();
    for old_id in prev_snapshot_ids {
        let s = snaps.iter().find(|x| x.id == old_id).unwrap();
        assert_eq!(s.status, "SETTLED");
    }
}

#[tokio::test]
async fn adv_14_adaptive_oos_selection_and_ten_round_regime_shift() {
    let (addr, state) = spawn_test_server().await;
    let base_ts = chrono::Utc::now().timestamp_millis() - 1_500_000;

    // Seed 60 initial rounds favoring GREEN (~70% GREEN), followed by 50 rounds favoring RED (~75% RED)
    // A pure cumulative average still leans slightly GREEN/near-50%, whereas regime-adaptive models (Rolling-50/EWMA)
    // outperform cumulative out-of-sample AND adapt cleanly to RED without artificial toggling.
    for i in 0..60_i64 {
        let d = if i % 10 < 7 { 1 } else { 2 }; // 70% GREEN
        let mut r = make_round(&format!("{}", 376138000000000_i64 + i), d, "1xbet-live-bridge", "LIVE_WEB_OBSERVED");
        r.observation_ts = base_ts + i * 10_000;
        r.result_ts = Some(r.observation_ts);
        r.created_at = r.observation_ts;
        state.db.insert_round(&r, "Early green regime", "BRIDGE").unwrap();
    }
    for i in 60..110_i64 {
        let d = if i % 4 == 0 { 3 } else { 4 }; // 75% RED
        let mut r = make_round(&format!("{}", 376138000000000_i64 + i), d, "1xbet-live-bridge", "LIVE_WEB_OBSERVED");
        r.observation_ts = base_ts + i * 10_000;
        r.result_ts = Some(r.observation_ts);
        r.created_at = r.observation_ts;
        state.db.insert_round(&r, "Recent red regime", "BRIDGE").unwrap();
    }

    let (_, init_fc) = send_http(addr, "GET", "/api/forecast/next", None).await;
    assert_eq!(init_fc["adaptive_research"]["window_analyses"].as_array().unwrap().len(), 6);
    assert_eq!(init_fc["adaptive_research"]["model_families"].as_array().unwrap().len(), 10);
    // Selected model name MUST exactly match adaptive_research.selected_model_name
    assert_eq!(init_fc["selected_model_name"], init_fc["adaptive_research"]["selected_model_name"]);
    // Selected probability MUST equal adaptive_research selected_prob_red / green
    let sel_r = init_fc["adaptive_research"]["selected_prob_red"].as_f64().unwrap();
    let sel_g = init_fc["adaptive_research"]["selected_prob_green"].as_f64().unwrap();
    let ci_r = init_fc["color_indicators"].as_array().unwrap().iter().find(|c| c["color"] == "RED").unwrap()["probability"].as_f64().unwrap();
    let ci_g = init_fc["color_indicators"].as_array().unwrap().iter().find(|c| c["color"] == "GREEN").unwrap()["probability"].as_f64().unwrap();
    assert!((sel_r - ci_r).abs() < 1e-6);
    assert!((sel_g - ci_g).abs() < 1e-6);

    // Stream 10 consecutive settled transitions and verify every round updates windows, counts, snapshots & explanations
    let mut prev_ids = Vec::new();
    for step in 0..10_i64 {
        let rid = format!("{}", 376138000000110_i64 + step);
        let d = [0, 2, 4, 3, 6, 8, 2, 4, 6, 0][step as usize];
        let (code, body) = send_http(
            addr,
            "POST",
            "/api/observation/sync",
            Some(json!({
                "event_name": "ROUND_SETTLED",
                "round_id": rid,
                "digit": d,
                "raw_data": { "origin": "https://1x-bet-indian.com" },
                "client_ts": chrono::Utc::now().timestamp_millis()
            })),
        )
        .await;
        assert_eq!(code, 200);
        let expected_n = (111 + step) as i64;
        assert_eq!(body["round_state"]["verified_observation_count"], expected_n);

        let (_, fc) = send_http(addr, "GET", "/api/forecast/next", None).await;
        assert_eq!(fc["sample_size_evaluated"], expected_n);
        assert_eq!(fc["verified_observation_count"], expected_n);
        assert_eq!(fc["max_observed_round_id"], rid);
        assert_eq!(fc["selected_model_name"], fc["adaptive_research"]["selected_model_name"]);
        assert!(fc["adaptive_research"]["why_colour_reasons"].as_array().unwrap().len() >= 4);
        assert!(fc["streak_intelligence"]["max_red_streak"].as_u64().unwrap() >= 3);
        let tok = fc["immutable_snapshot_token"].as_str().unwrap().to_string();
        assert!(!prev_ids.contains(&tok));
        prev_ids.push(tok);
    }

    // Even digits sum == P(RED), odd digits sum == P(GREEN), and max_red_streak exceeds 5 uncapped
    let (_, final_fc) = send_http(addr, "GET", "/api/forecast/next", None).await;
    assert!(final_fc["streak_intelligence"]["max_red_streak"].as_u64().unwrap() >= 6);
    let digits = final_fc["digit_probabilities"].as_array().unwrap();
    let even_sum: f64 = digits.iter().filter(|x| x["digit"].as_i64().unwrap() % 2 == 0).map(|x| x["probability"].as_f64().unwrap()).sum();
    let odd_sum: f64 = digits.iter().filter(|x| x["digit"].as_i64().unwrap() % 2 != 0).map(|x| x["probability"].as_f64().unwrap()).sum();
    let red_p = final_fc["adaptive_research"]["selected_prob_red"].as_f64().unwrap();
    let green_p = final_fc["adaptive_research"]["selected_prob_green"].as_f64().unwrap();
    assert!((even_sum - red_p).abs() < 1e-4);
    assert!((odd_sum - green_p).abs() < 1e-4);
    assert!((even_sum + odd_sum - 1.0).abs() < 1e-6);
}

#[tokio::test]
async fn adv_15_paper_simulator_lifecycle_and_digit_coherence() {
    let (addr, _state) = spawn_test_server().await;

    // 1. Verify initial ₹300 -> ₹1,000 paper simulator session and JILI_CP_GROSS_V2 config
    let (status, sim0) = send_http(addr, "GET", "/api/paper-simulator", None).await;
    assert_eq!(status, 200);
    assert_eq!(sim0["session"]["starting_bankroll"], 300.0);
    assert_eq!(sim0["session"]["target_bankroll"], 1000.0);
    assert_eq!(sim0["session"]["current_bankroll"], 300.0);
    assert_eq!(sim0["session"]["status"], "ACTIVE");
    assert_eq!(sim0["session"]["payout_config_version"], "JILI_CP_GROSS_V2");

    // 2. Seed 35 live rounds via /api/observation/sync across all digits 0..9
    for i in 0..35_i64 {
        let d = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9][(i as usize) % 10];
        let rid = format!("{}", 376139000000001_i64 + i);
        let (st, _) = send_http(
            addr,
            "POST",
            "/api/observation/sync",
            Some(json!({
                "event_name": "ROUND_SETTLED",
                "round_id": rid,
                "digit": d,
                "raw_data": { "origin": "https://1x-bet-indian.com" },
                "client_ts": 1700000000000_i64 + i * 15000
            })),
        )
        .await;
        assert_eq!(st, 200);
    }

    // Re-posting identical settled round must be idempotent (no duplicate position)
    let (st_dup, _) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "ROUND_SETTLED",
            "round_id": "376139000000035",
            "digit": 4,
            "raw_data": { "origin": "https://1x-bet-indian.com" },
            "client_ts": 1700000510000_i64
        })),
    )
    .await;
    assert_eq!(st_dup, 200);

    // Start a clean ₹300 -> ₹1,000 session after warmup seeding, then settle 036 to open pending 037
    let (st_reset, _) = send_http(
        addr,
        "POST",
        "/api/paper-simulator/control",
        Some(json!({ "action": "NEW_SESSION" })),
    )
    .await;
    assert_eq!(st_reset, 200);

    let (st_ann, _) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "ROUND_SETTLED",
            "round_id": "376139000000036",
            "digit": 4,
            "raw_data": { "origin": "https://1x-bet-indian.com" },
            "client_ts": 1700000525000_i64
        })),
    )
    .await;
    assert_eq!(st_ann, 200);

    // 3. Verify forecast probability coherence & new fields
    let (_, fc1) = send_http(addr, "GET", "/api/forecast/next", None).await;
    let red_p = fc1["color_indicators"][0]["probability"].as_f64().unwrap();
    let green_p = fc1["color_indicators"][1]["probability"].as_f64().unwrap();
    assert!((red_p + green_p - 1.0).abs() < 1e-6);

    let digits = fc1["digit_probabilities"].as_array().unwrap();
    assert_eq!(digits.len(), 10);
    let digit_sum: f64 = digits.iter().map(|d| d["probability"].as_f64().unwrap()).sum();
    assert!((digit_sum - 1.0).abs() < 1e-5);

    let cond_digits = fc1["compatible_digits"].as_array().unwrap();
    assert_eq!(cond_digits.len(), 5);
    let cond_sum: f64 = cond_digits
        .iter()
        .map(|d| d["conditional_prob_given_color"].as_f64().unwrap())
        .sum();
    assert!((cond_sum - 1.0).abs() < 1e-4);

    assert!(fc1["selected_digit_model_name"].as_str().is_some());
    assert_eq!(fc1["digit_model_comparison"].as_array().unwrap().len(), 5);
    assert!(fc1["losing_streak_report"].is_object());

    // 4. Verify latest pending position is reserved at ₹20 + ₹10 = ₹30
    let (_, sim1) = send_http(addr, "GET", "/api/paper-simulator", None).await;
    let pending1 = sim1["positions"]
        .as_array()
        .unwrap()
        .iter()
        .find(|p| p["status"] == "PENDING")
        .unwrap()
        .clone();
    assert_eq!(pending1["colour_stake"], 20.0);
    assert_eq!(pending1["digit_stake"], 10.0);
    assert_eq!(sim1["session"]["reserved_bankroll"], 30.0);

    // 5. Settle that target round with a Violet-overlap digit matching predicted colour (0 for RED, 5 for GREEN) -> 1.6x = ₹32.0
    let target_round_1 = pending1["target_round_id"].as_str().unwrap().to_string();
    let pred_colour_1 = pending1["predicted_color"].as_str().unwrap().to_string();
    let violet_digit = if pred_colour_1 == "RED" { 0 } else { 5 };
    let (st2, _) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "ROUND_SETTLED",
            "round_id": target_round_1,
            "digit": violet_digit,
            "raw_data": { "origin": "https://1x-bet-indian.com" },
            "client_ts": 1700000600000_i64
        })),
    )
    .await;
    assert_eq!(st2, 200);

    let (_, sim2) = send_http(addr, "GET", "/api/paper-simulator", None).await;
    let settled_pos = sim2["positions"]
        .as_array()
        .unwrap()
        .iter()
        .find(|p| p["target_round_id"] == target_round_1)
        .unwrap();
    assert_eq!(settled_pos["status"], "SETTLED");
    assert_eq!(settled_pos["colour_outcome"], "WON");
    assert_eq!(settled_pos["colour_gross_return"], 32.0);

    // 6. Test PAUSE -> RESUME control
    let (st_pause, sim_paused) = send_http(
        addr,
        "POST",
        "/api/paper-simulator/control",
        Some(json!({ "action": "PAUSE" })),
    )
    .await;
    assert_eq!(st_pause, 200);
    assert_eq!(sim_paused["session"]["status"], "PAUSED");

    let (st_res, sim_resumed) = send_http(
        addr,
        "POST",
        "/api/paper-simulator/control",
        Some(json!({ "action": "RESUME" })),
    )
    .await;
    assert_eq!(st_res, 200);
    assert_eq!(sim_resumed["session"]["status"], "ACTIVE");

    // 7. Start a fresh ₹300 session and drive it to TARGET_REACHED (>= ₹1,000) via exact-digit hits (₹136 gross / +₹106 net each)
    let (st_new, sim_fresh) = send_http(
        addr,
        "POST",
        "/api/paper-simulator/control",
        Some(json!({ "action": "NEW_SESSION" })),
    )
    .await;
    assert_eq!(st_new, 200);
    assert_eq!(sim_fresh["session"]["status"], "ACTIVE");
    assert_eq!(sim_fresh["session"]["current_bankroll"], 300.0);

    let mut ts = 1700000700000_i64;
    let mut next_rid_num = 376139000000100_i64;
    for _ in 0..20 {
        let (_, s_now) = send_http(addr, "GET", "/api/paper-simulator", None).await;
        if s_now["session"]["status"] == "TARGET_REACHED" {
            break;
        }
        if let Some(p) = s_now["positions"]
            .as_array()
            .unwrap()
            .iter()
            .find(|p| p["status"] == "PENDING")
        {
            let rid = p["target_round_id"].as_str().unwrap();
            let d = p["predicted_digit"].as_i64().unwrap();
            ts += 15000;
            let (code, _) = send_http(
                addr,
                "POST",
                "/api/observation/sync",
                Some(json!({
                    "event_name": "ROUND_SETTLED",
                    "round_id": rid,
                    "digit": d,
                    "raw_data": { "origin": "https://1x-bet-indian.com" },
                    "client_ts": ts
                })),
            )
            .await;
            assert_eq!(code, 200);
        } else {
            // Announce next target round so a new pending position is created
            ts += 5000;
            next_rid_num += 1;
            let rid = format!("{}", next_rid_num);
            let _ = send_http(
                addr,
                "POST",
                "/api/observation/sync",
                Some(json!({
                    "event_name": "ROUND_ANNOUNCED",
                    "round_id": rid,
                    "observed_countdown": 15,
                    "raw_data": { "origin": "https://1x-bet-indian.com" },
                    "client_ts": ts
                })),
            )
            .await;
        }
    }
    let (_, sim_target) = send_http(addr, "GET", "/api/paper-simulator", None).await;
    assert_eq!(sim_target["session"]["status"], "TARGET_REACHED");
    assert!(sim_target["session"]["current_bankroll"].as_f64().unwrap() >= 1000.0);

    // 8. Start a fresh ₹300 session and drive it to INSUFFICIENT_BANKROLL (< ₹30) via 10 consecutive misses
    let (st_new2, _) = send_http(
        addr,
        "POST",
        "/api/paper-simulator/control",
        Some(json!({ "action": "NEW_SESSION" })),
    )
    .await;
    assert_eq!(st_new2, 200);

    for _ in 0..24 {
        let (_, s_now) = send_http(addr, "GET", "/api/paper-simulator", None).await;
        if s_now["session"]["status"] == "INSUFFICIENT_BANKROLL" {
            break;
        }
        if let Some(p) = s_now["positions"]
            .as_array()
            .unwrap()
            .iter()
            .find(|p| p["status"] == "PENDING")
        {
            let rid = p["target_round_id"].as_str().unwrap();
            let pred_c = p["predicted_color"].as_str().unwrap();
            // Pick an opposite-colour digit so both colour & digit miss
            let miss_digit = if pred_c == "RED" { 1 } else { 2 };
            ts += 15000;
            let (code, _) = send_http(
                addr,
                "POST",
                "/api/observation/sync",
                Some(json!({
                    "event_name": "ROUND_SETTLED",
                    "round_id": rid,
                    "digit": miss_digit,
                    "raw_data": { "origin": "https://1x-bet-indian.com" },
                    "client_ts": ts
                })),
            )
            .await;
            assert_eq!(code, 200);
        } else {
            ts += 5000;
            next_rid_num += 1;
            let rid = format!("{}", next_rid_num);
            let _ = send_http(
                addr,
                "POST",
                "/api/observation/sync",
                Some(json!({
                    "event_name": "ROUND_ANNOUNCED",
                    "round_id": rid,
                    "observed_countdown": 15,
                    "raw_data": { "origin": "https://1x-bet-indian.com" },
                    "client_ts": ts
                })),
            )
            .await;
        }
    }
    let (_, sim_low) = send_http(addr, "GET", "/api/paper-simulator", None).await;
    assert_eq!(sim_low["session"]["status"], "INSUFFICIENT_BANKROLL");
    assert!(sim_low["session"]["available_bankroll"].as_f64().unwrap() < 30.0);
}

#[tokio::test]
async fn adv_16_openrouter_learning_and_continuous_lifecycle() {
    use axum::{routing::{get, post}, Json as AxumJson, Router as AxumRouter};
    use chroma_backend::openrouter_service::OpenRouterBridge;

    // 1. Spawn a local mocked OpenRouter gateway on 127.0.0.1:0 (no external quota spent)
    let mock_router = AxumRouter::new()
        .route(
            "/v1/usage",
            get(|| async {
                AxumJson(json!({
                    "model_id": "baidu/ernie-5.5-flash-preview:free",
                    "api_key_configured": true,
                    "provider_status": "CONNECTED",
                    "circuit_state": "CLOSED",
                    "total_requests": 2,
                    "successful_requests": 2,
                    "failed_requests": 0,
                    "rate_limit_responses": 0,
                    "requests_last_hour": 2,
                    "max_requests_per_hour": 720,
                    "average_latency_ms": 140,
                    "last_successful_call": 1700000000000_i64,
                    "usage": {
                        "prompt_tokens": 200,
                        "completion_tokens": 110,
                        "reasoning_tokens": 24,
                        "total_tokens": 310
                    }
                }))
            }),
        )
        .route(
            "/v1/research/analyze",
            post(|AxumJson(req): AxumJson<Value>| async move {
                AxumJson(json!({
                    "ok": true,
                    "provider_status": "CONNECTED",
                    "model_id": "baidu/ernie-5.5-flash-preview:free",
                    "agent_role": req["agent_role"],
                    "role_separated_same_model_notice": "Role-separated call using baidu/ernie-5.5-flash-preview:free.",
                    "latency_ms": 135,
                    "usage": {
                        "prompt_tokens": 100,
                        "completion_tokens": 60,
                        "reasoning_tokens": 12,
                        "total_tokens": 160
                    },
                    "stream_completed": true,
                    "output": {
                        "session_id": req["session_id"],
                        "target_round_id": req["target_round_id"],
                        "input_snapshot_version": req["input_snapshot_version"],
                        "model_id": "baidu/ernie-5.5-flash-preview:free",
                        "agent_role": req["agent_role"],
                        "status": "COMPLETED",
                        "findings": ["Rust forecast probabilities verified against snapshot."],
                        "hypotheses": ["Recent 20-round window shows minor parity drift."],
                        "evidence_refs": [req["target_round_id"]],
                        "alternative_explanations": ["Sampling variance under 50/50 baseline."],
                        "uncertainties": ["Moderate sample size."],
                        "recommended_tests": ["Track out-of-sample Brier skill."],
                        "validation_verdict": "PARTIALLY_SUPPORTS_ESTIMATE"
                    },
                    "error": null
                }))
            }),
        )
        .route(
            "/v1/research/challenge",
            post(|AxumJson(req): AxumJson<Value>| async move {
                AxumJson(json!({
                    "ok": true,
                    "provider_status": "CONNECTED",
                    "model_id": "baidu/ernie-5.5-flash-preview:free",
                    "agent_role": "MATHEMATICAL_CHALLENGER",
                    "role_separated_same_model_notice": "Role-separated challenger call using baidu/ernie-5.5-flash-preview:free.",
                    "latency_ms": 145,
                    "usage": {
                        "prompt_tokens": 110,
                        "completion_tokens": 70,
                        "reasoning_tokens": 18,
                        "total_tokens": 180
                    },
                    "stream_completed": true,
                    "output": {
                        "session_id": req["session_id"],
                        "target_round_id": req["target_round_id"],
                        "input_snapshot_version": req["input_snapshot_version"],
                        "model_id": "baidu/ernie-5.5-flash-preview:free",
                        "agent_role": "MATHEMATICAL_CHALLENGER",
                        "status": "COMPLETED",
                        "findings": ["Short-window drift may reflect clustering illusion."],
                        "hypotheses": ["Null 50/50 model remains competitive."],
                        "evidence_refs": [req["target_round_id"]],
                        "alternative_explanations": ["Multiple testing across 6 windows."],
                        "uncertainties": ["Insufficient sample size to claim edge."],
                        "recommended_tests": ["Diebold-Mariano significance test."],
                        "validation_verdict": "CHALLENGES_ESTIMATE"
                    },
                    "error": null
                }))
            }),
        );

    let mock_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let mock_addr = mock_listener.local_addr().unwrap();
    tokio::spawn(async move {
        let _ = axum::serve(mock_listener, mock_router).await;
    });

    let (addr, state) = spawn_test_server().await;

    // 2. Without live observations, OpenRouter dashboard stays AWAITING_PREREQUISITES
    let (st0, or0) = send_http(addr, "GET", "/api/openrouter/dashboard", None).await;
    assert_eq!(st0, 200);
    assert_eq!(or0["operating_mode"], "AWAITING_PREREQUISITES");
    assert_eq!(or0["prerequisites_met"], false);

    // 3. Seed 12 live rounds via /api/observation/sync so live stream is OBSERVED_LIVE
    for i in 0..12_i64 {
        let d = [0, 2, 4, 1, 6, 8, 3, 5, 7, 9, 2, 4][i as usize];
        let rid = format!("{}", 376139500000001_i64 + i);
        let (st, _) = send_http(
            addr,
            "POST",
            "/api/observation/sync",
            Some(json!({
                "event_name": "ROUND_SETTLED",
                "round_id": rid,
                "digit": d,
                "raw_data": { "origin": "https://1x-bet-indian.com" },
                "client_ts": 1700000000000_i64 + i * 15000
            })),
        )
        .await;
        assert_eq!(st, 200);
    }

    // Announce upcoming round to freeze a snapshot
    let (st_ann, _) = send_http(
        addr,
        "POST",
        "/api/observation/sync",
        Some(json!({
            "event_name": "ROUND_ANNOUNCED",
            "round_id": "376139500000013",
            "observed_countdown": 15,
            "raw_data": { "origin": "https://1x-bet-indian.com" },
            "client_ts": 1700000200000_i64
        })),
    )
    .await;
    assert_eq!(st_ann, 200);

    // 4. Test OpenRouterBridge directly against mock gateway: 20m learning -> continuous validation
    let bridge = OpenRouterBridge::new(
        format!("http://{}", mock_addr),
        "test-internal-key".to_string(),
        "baidu/ernie-5.5-flash-preview:free".to_string(),
        1200,
    );
    let mut rs = state.round_state.get_state();
    rs.verified_observation_count = state.db.get_total_rounds_count().unwrap_or(0);
    let dash1 = bridge.build_dashboard(&state.db, &rs).await;
    assert_eq!(dash1.prerequisites_met, true);
    assert_eq!(dash1.operating_mode, "OPENROUTER_LEARNING_PHASE");
    assert_eq!(dash1.learning_session.as_ref().unwrap().target_duration_secs, 1200);

    // Record Dataset B new observation and complete learning phase -> continuous mode
    state
        .db
        .record_learning_observation("376139500000013", Some("OBSERVATION_INTELLIGENCE"))
        .unwrap();
    let completed = state
        .db
        .complete_learning_session("20-minute mock learning complete", true)
        .unwrap()
        .unwrap();
    assert_eq!(completed.operating_mode, "OPENROUTER_CONTINUOUS_PREDICTION_MODE");
    assert_eq!(completed.new_obs_count, 1);

    // 5. Stage 1..4 Validation (Primary + Challenger) preserves Rust probabilities immutably
    let snap = state.db.get_latest_prediction_snapshot().unwrap().unwrap();
    let fc_before = chroma_backend::intelligence_orchestrator::IntelligenceOrchestrator::generate_next_colour_forecast(
        &state.db,
        Some(&snap.target_round_id),
        Some(15),
        "BETTING_OPEN",
    );
    bridge
        .validate_frozen_forecast(
            &state.db,
            &snap,
            &fc_before,
            vec!["376139500000012".to_string()],
        )
        .await;

    let validations = state.db.get_recent_ai_validations(5).unwrap();
    assert_eq!(validations.len(), 1);
    assert_eq!(validations[0].primary_verdict, "PARTIALLY_SUPPORTS_ESTIMATE");
    assert_eq!(validations[0].challenger_verdict.as_deref(), Some("CHALLENGES_ESTIMATE"));
    assert_eq!(validations[0].final_verdict, "CHALLENGES_ESTIMATE");
    assert_eq!(validations[0].disagreement_with_rust, true);
    assert_eq!(validations[0].reasoning_tokens, 30);

    // Rust forecast probabilities remain identical after AI validation
    let fc_after = chroma_backend::intelligence_orchestrator::IntelligenceOrchestrator::generate_next_colour_forecast(
        &state.db,
        Some(&snap.target_round_id),
        Some(15),
        "BETTING_OPEN",
    );
    assert!((fc_before.leading_estimate_prob - fc_after.leading_estimate_prob).abs() < 1e-9);

    // Research memory persisted
    let mem = state.db.get_openrouter_research_memory(10).unwrap();
    assert!(mem.len() >= 2);

    // 6. Operation without OpenRouter (down gateway) marks AI_VALIDATION_UNAVAILABLE but keeps paper simulator running
    let down_bridge = OpenRouterBridge::new(
        "http://127.0.0.1:1".to_string(),
        "test-internal-key".to_string(),
        "baidu/ernie-5.5-flash-preview:free".to_string(),
        1200,
    );
    let dash_down = down_bridge.build_dashboard(&state.db, &rs).await;
    assert_eq!(dash_down.usage.provider_status, "GATEWAY_UNAVAILABLE");

    let (_, sim_res) = send_http(addr, "GET", "/api/paper-simulator", None).await;
    assert_eq!(sim_res["session"]["status"], "ACTIVE");
}
