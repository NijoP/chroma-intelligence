use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::db::Database;
use crate::models::{
    AgentStatusSummary, AiValidationRecord, GameRoundState, NextColourForecast,
    OpenRouterDashboard, OpenRouterResearchMemoryRow, OpenRouterUsageMetrics, PredictionSnapshot,
};

#[derive(Debug, Clone, Deserialize)]
pub struct GatewayHealthResponse {
    pub status: String,
    pub model_id: String,
    pub provider_status: String,
    pub api_key_configured: bool,
    pub circuit_state: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct GatewayUsageResponse {
    pub model_id: String,
    pub api_key_configured: bool,
    pub provider_status: String,
    pub circuit_state: String,
    pub total_requests: i64,
    pub successful_requests: i64,
    pub failed_requests: i64,
    pub rate_limit_responses: i64,
    pub requests_last_hour: i64,
    pub max_requests_per_hour: i64,
    pub average_latency_ms: i64,
    pub last_successful_call: Option<i64>,
    pub usage: GatewayTokenUsage,
}

#[derive(Debug, Clone, Deserialize)]
pub struct GatewayTokenUsage {
    pub prompt_tokens: i64,
    pub completion_tokens: i64,
    pub reasoning_tokens: i64,
    pub total_tokens: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct GatewayResearchOutput {
    pub session_id: String,
    pub target_round_id: String,
    pub input_snapshot_version: String,
    pub model_id: String,
    pub agent_role: String,
    pub status: String,
    pub findings: Vec<String>,
    pub hypotheses: Vec<String>,
    pub evidence_refs: Vec<String>,
    pub alternative_explanations: Vec<String>,
    pub uncertainties: Vec<String>,
    pub recommended_tests: Vec<String>,
    pub validation_verdict: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct GatewayResearchEnvelope {
    pub ok: bool,
    pub provider_status: String,
    pub model_id: String,
    pub agent_role: String,
    pub role_separated_same_model_notice: String,
    pub latency_ms: i64,
    pub usage: GatewayTokenUsage,
    pub stream_completed: bool,
    pub output: Option<GatewayResearchOutput>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct GatewayCallPayload {
    pub session_id: String,
    pub target_round_id: String,
    pub input_snapshot_version: String,
    pub agent_role: String,
    pub known_observation_ids: Vec<String>,
    pub context: Value,
}

#[derive(Clone)]
pub struct OpenRouterBridge {
    pub base_url: String,
    pub internal_key: String,
    pub default_model_id: String,
    pub learning_duration_secs: i64,
    http: reqwest::Client,
}

impl OpenRouterBridge {
    pub fn from_env() -> Self {
        let host = std::env::var("OPENROUTER_GATEWAY_HOST").unwrap_or_else(|_| "127.0.0.1".to_string());
        let port = std::env::var("OPENROUTER_GATEWAY_PORT").unwrap_or_else(|_| "3002".to_string());
        let base_url = format!("http://{}:{}", host, port);
        let internal_key = std::env::var("CHROMA_INTERNAL_SERVICE_KEY")
            .unwrap_or_else(|_| "chroma-local-internal-key".to_string());
        let default_model_id = std::env::var("OPENROUTER_MODEL")
            .unwrap_or_else(|_| "baidu/ernie-5.5-flash-preview:free".to_string());
        let learning_mins: i64 = std::env::var("OPENROUTER_LEARNING_MINUTES")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(20);
        Self::new(base_url, internal_key, default_model_id, learning_mins * 60)
    }

    pub fn new(
        base_url: String,
        internal_key: String,
        default_model_id: String,
        learning_duration_secs: i64,
    ) -> Self {
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(28))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());
        Self {
            base_url,
            internal_key,
            default_model_id,
            learning_duration_secs: learning_duration_secs.max(1),
            http,
        }
    }

    pub async fn fetch_usage(&self) -> Result<GatewayUsageResponse, String> {
        let url = format!("{}/v1/usage", self.base_url);
        let resp = self
            .http
            .get(&url)
            .header("x-chroma-internal-key", &self.internal_key)
            .timeout(Duration::from_secs(3))
            .send()
            .await
            .map_err(|e| format!("Gateway unreachable: {}", e))?;

        if !resp.status().is_success() {
            return Err(format!("Gateway usage HTTP {}", resp.status()));
        }
        resp.json::<GatewayUsageResponse>()
            .await
            .map_err(|e| format!("Invalid gateway usage JSON: {}", e))
    }

    pub async fn call_agent(
        &self,
        db: &Database,
        endpoint: &str,
        payload: &GatewayCallPayload,
    ) -> Result<GatewayResearchEnvelope, String> {
        let url = format!("{}{}", self.base_url, endpoint);
        let resp = self
            .http
            .post(&url)
            .header("x-chroma-internal-key", &self.internal_key)
            .json(payload)
            .send()
            .await
            .map_err(|e| format!("Gateway request failed: {}", e))?;

        if !resp.status().is_success() {
            return Err(format!("Gateway returned HTTP {}", resp.status()));
        }

        let env = resp
            .json::<GatewayResearchEnvelope>()
            .await
            .map_err(|e| format!("Invalid gateway response JSON: {}", e))?;

        let rl_status = match env.provider_status.as_str() {
            "RATE_LIMITED" => "RATE_LIMITED",
            "CONNECTED" => "OK",
            _ => "UNAVAILABLE",
        };
        let _ = db.update_ai_model_metrics(
            &env.model_id,
            env.ok,
            env.latency_ms,
            env.usage.prompt_tokens,
            env.usage.completion_tokens,
            env.usage.reasoning_tokens,
            rl_status,
        );

        if env.ok {
            if let Some(out) = &env.output {
                let now = chrono::Utc::now().timestamp_millis();
                let rejected = if out.validation_verdict == "CHALLENGES_ESTIMATE" {
                    out.alternative_explanations.clone()
                } else {
                    Vec::new()
                };
                let _ = db.insert_openrouter_research_memory(&OpenRouterResearchMemoryRow {
                    id: 0,
                    session_id: out.session_id.clone(),
                    target_round_id: out.target_round_id.clone(),
                    snapshot_version: out.input_snapshot_version.clone(),
                    agent_role: out.agent_role.clone(),
                    findings: out.findings.clone(),
                    hypotheses: out.hypotheses.clone(),
                    rejected_hypotheses: rejected,
                    evidence_refs: out.evidence_refs.clone(),
                    alternative_explanations: out.alternative_explanations.clone(),
                    recommended_tests: out.recommended_tests.clone(),
                    validation_verdict: out.validation_verdict.clone(),
                    limitations: out.uncertainties.clone(),
                    created_at: now,
                });
                let _ = db.record_learning_observation(&out.target_round_id, Some(&out.agent_role));
            }
        }

        Ok(env)
    }

    pub async fn build_dashboard(
        &self,
        db: &Database,
        round_state: &GameRoundState,
    ) -> OpenRouterDashboard {
        let usage_res = self.fetch_usage().await;
        let (gateway_reachable, usage_metrics) = match usage_res {
            Ok(u) => (
                true,
                OpenRouterUsageMetrics {
                    provider_status: u.provider_status,
                    gateway_reachable: true,
                    api_key_configured: u.api_key_configured,
                    model_id: u.model_id,
                    circuit_state: u.circuit_state,
                    requests_last_hour: u.requests_last_hour,
                    max_requests_per_hour: u.max_requests_per_hour,
                    total_requests: u.total_requests,
                    successful_requests: u.successful_requests,
                    failed_requests: u.failed_requests,
                    rate_limit_responses: u.rate_limit_responses,
                    average_latency_ms: u.average_latency_ms,
                    last_successful_call: u.last_successful_call,
                    prompt_tokens: u.usage.prompt_tokens,
                    completion_tokens: u.usage.completion_tokens,
                    reasoning_tokens: u.usage.reasoning_tokens,
                    total_tokens: u.usage.total_tokens,
                },
            ),
            Err(_) => (
                false,
                OpenRouterUsageMetrics {
                    provider_status: "GATEWAY_UNAVAILABLE".to_string(),
                    gateway_reachable: false,
                    api_key_configured: false,
                    model_id: self.default_model_id.clone(),
                    circuit_state: "UNKNOWN".to_string(),
                    requests_last_hour: 0,
                    max_requests_per_hour: 720,
                    total_requests: 0,
                    successful_requests: 0,
                    failed_requests: 0,
                    rate_limit_responses: 0,
                    average_latency_ms: 0,
                    last_successful_call: None,
                    prompt_tokens: 0,
                    completion_tokens: 0,
                    reasoning_tokens: 0,
                    total_tokens: 0,
                },
            ),
        };

        let mut notes = Vec::new();
        if !gateway_reachable {
            notes.push("Private OpenRouter gateway (127.0.0.1:3002) is not reachable.".to_string());
        } else if !usage_metrics.api_key_configured {
            notes.push("OPENROUTER_API_KEY is not configured in the server environment.".to_string());
        } else if usage_metrics.provider_status != "CONNECTED" {
            notes.push(format!("OpenRouter provider status is {}.", usage_metrics.provider_status));
        }

        if round_state.source_connection_status != "OBSERVED_LIVE" {
            notes.push(format!(
                "Browser observation bridge is {} (requires OBSERVED_LIVE for 20-minute learning).",
                round_state.source_connection_status
            ));
        }
        if round_state.verified_observation_count == 0 {
            notes.push("No verified live rounds observed yet.".to_string());
        }

        let prerequisites_met = gateway_reachable
            && usage_metrics.api_key_configured
            && usage_metrics.provider_status == "CONNECTED"
            && round_state.source_connection_status == "OBSERVED_LIVE"
            && round_state.verified_observation_count > 0;

        // Auto-advance learning session if timer reached target_duration_secs (1200s) and prerequisites hold
        let mut session = db.get_latest_learning_session().unwrap_or(None);
        if let Some(ref s) = session {
            if s.operating_mode == "OPENROUTER_LEARNING_PHASE"
                && s.status == "ACTIVE"
                && s.elapsed_secs >= s.target_duration_secs
                && prerequisites_met
            {
                let summary = format!(
                    "20-minute live learning completed ({} new observations). Transitioned to continuous T+1 AI validation.",
                    s.new_obs_count
                );
                session = db.complete_learning_session(&summary, false).unwrap_or(session);
            }
        } else if prerequisites_met {
            session = db
                .start_learning_session(round_state.verified_observation_count, self.learning_duration_secs)
                .ok();
        }

        let operating_mode = match &session {
            Some(s) => s.operating_mode.clone(),
            None => {
                if prerequisites_met {
                    "OPENROUTER_LEARNING_PHASE".to_string()
                } else {
                    "AWAITING_PREREQUISITES".to_string()
                }
            }
        };

        let memory = db.get_openrouter_research_memory(30).unwrap_or_default();
        let roles = [
            ("OBSERVATION_INTELLIGENCE", "Agent A — Observation Intelligence"),
            ("PATTERN_RESEARCH", "Agent B — Pattern Research"),
            ("MATHEMATICAL_CHALLENGER", "Agent C — Mathematical Challenger"),
            ("PERFORMANCE_AUDITOR", "Agent D — Performance Auditor"),
            ("INTELLIGENCE_COORDINATOR", "Agent E — Intelligence Coordinator"),
        ];

        // Do not display an agent as active until at least one request has completed successfully
        let agent_statuses = roles
            .iter()
            .map(|(role, label)| {
                let matching: Vec<&OpenRouterResearchMemoryRow> =
                    memory.iter().filter(|m| m.agent_role == *role).collect();
                AgentStatusSummary {
                    role: (*role).to_string(),
                    label: (*label).to_string(),
                    active: !matching.is_empty(),
                    last_completed_at: matching.first().map(|m| m.created_at),
                    last_verdict: matching.first().map(|m| m.validation_verdict.clone()),
                    total_runs: matching.len() as i64,
                }
            })
            .collect();

        OpenRouterDashboard {
            operating_mode,
            prerequisites_met,
            prerequisite_notes: notes,
            usage: usage_metrics,
            registry: db.get_ai_model_registry().unwrap_or_default(),
            learning_session: session,
            agent_statuses,
            recent_validations: db.get_recent_ai_validations(20).unwrap_or_default(),
            research_memory: memory,
            self_healing_issues: db.get_self_healing_issues(20).unwrap_or_default(),
        }
    }

    pub fn run_self_healing_checks(
        db: &Database,
        forecast: &NextColourForecast,
        round_state: &GameRoundState,
    ) {
        let cond_sum: f64 = forecast
            .compatible_digits
            .iter()
            .map(|c| c.conditional_prob_given_color)
            .sum();
        if !forecast.compatible_digits.is_empty() && (cond_sum - 1.0).abs() > 1e-3 {
            let _ = db.log_self_healing_issue(
                "CONDITIONAL_PROB_DRIFT",
                "HIGH",
                &format!("Conditional digit probabilities summed to {:.6} instead of 1.0", cond_sum),
                Some("Detected during automated forecast coherence check."),
                Some("Re-normalize conditional digit vector within selected colour parity."),
            );
        }

        if let Some(streak) = &forecast.losing_streak_report {
            if streak.loss_period_brier > 0.255 && streak.total_settled_snapshots >= 50 {
                let _ = db.log_self_healing_issue(
                    "MODEL_DEGRADATION_BRIER",
                    "MEDIUM",
                    &format!(
                        "Loss-period Brier score {:.4} exceeds 0.255 baseline threshold.",
                        streak.loss_period_brier
                    ),
                    Some("Automatic degradation monitor flagged elevated out-of-sample Brier loss."),
                    Some("Trigger offline causal walk-forward comparison across alternative window lengths."),
                );
            }
        }

        if round_state.synchronization_health != "SYNCHRONIZED"
            && round_state.source_connection_status == "OBSERVED_LIVE"
        {
            let _ = db.log_self_healing_issue(
                "ROUND_SYNC_WARNING",
                "MEDIUM",
                &format!(
                    "Synchronization health is {} ({})",
                    round_state.synchronization_health,
                    round_state
                        .sync_error_details
                        .as_deref()
                        .unwrap_or("no details")
                ),
                Some("Observed live stream reported sync irregularity."),
                Some("Preserve frozen snapshot integrity and wait for next verified round transition."),
            );
        }
    }

    pub async fn validate_frozen_forecast(
        &self,
        db: &Database,
        snap: &PredictionSnapshot,
        forecast: &NextColourForecast,
        known_round_ids: Vec<String>,
    ) {
        let session_id = db
            .get_latest_learning_session()
            .ok()
            .flatten()
            .map(|s| s.id)
            .unwrap_or_else(|| "CONTINUOUS".to_string());

        let context = json!({
            "target_round_id": snap.target_round_id,
            "latest_settled_round_id": snap.max_observed_round_id,
            "observation_count": forecast.verified_observation_count,
            "selected_colour": snap.leading_color,
            "selected_colour_prob": snap.leading_prob,
            "selected_digit": snap.predicted_digit,
            "selected_digit_prob": snap.predicted_digit_prob,
            "colour_model": snap.model_version,
            "digit_model": forecast.selected_digit_model_name,
            "losing_streak": forecast.losing_streak_report.as_ref().map(|r| r.current_colour_loss_streak),
        });

        let primary_payload = GatewayCallPayload {
            session_id: session_id.clone(),
            target_round_id: snap.target_round_id.clone(),
            input_snapshot_version: snap.data_snapshot_id.clone(),
            agent_role: "INTELLIGENCE_COORDINATOR".to_string(),
            known_observation_ids: known_round_ids.clone(),
            context: context.clone(),
        };

        let now = chrono::Utc::now().timestamp_millis();
        match self.call_agent(db, "/v1/research/analyze", &primary_payload).await {
            Ok(env) if env.ok && env.output.is_some() => {
                let primary = env.output.unwrap();
                let mut challenger_verdict: Option<String> = None;
                let mut challenger_findings: Vec<String> = Vec::new();
                let mut total_latency = env.latency_ms;
                let mut total_prompt = env.usage.prompt_tokens;
                let mut total_completion = env.usage.completion_tokens;
                let mut total_reasoning = env.usage.reasoning_tokens;

                // Stage 3: Role-separated Challenger review when primary isn't already INSUFFICIENT_EVIDENCE or periodically
                let run_challenger = primary.validation_verdict != "INSUFFICIENT_EVIDENCE"
                    || (snap.creation_ts % 5 == 0);
                if run_challenger {
                    let chal_payload = GatewayCallPayload {
                        session_id,
                        target_round_id: snap.target_round_id.clone(),
                        input_snapshot_version: snap.data_snapshot_id.clone(),
                        agent_role: "MATHEMATICAL_CHALLENGER".to_string(),
                        known_observation_ids: known_round_ids,
                        context,
                    };
                    if let Ok(c_env) = self.call_agent(db, "/v1/research/challenge", &chal_payload).await {
                        total_latency += c_env.latency_ms;
                        total_prompt += c_env.usage.prompt_tokens;
                        total_completion += c_env.usage.completion_tokens;
                        total_reasoning += c_env.usage.reasoning_tokens;
                        if let Some(c_out) = c_env.output {
                            challenger_verdict = Some(c_out.validation_verdict);
                            challenger_findings = c_out.findings;
                        }
                    }
                }

                let final_verdict = match challenger_verdict.as_deref() {
                    Some("CHALLENGES_ESTIMATE") => "CHALLENGES_ESTIMATE".to_string(),
                    _ => primary.validation_verdict.clone(),
                };
                let disagreement = final_verdict == "CHALLENGES_ESTIMATE";

                let _ = db.upsert_ai_validation_record(&AiValidationRecord {
                    id: 0,
                    snapshot_id: snap.id.clone(),
                    target_round_id: snap.target_round_id.clone(),
                    input_snapshot_version: snap.data_snapshot_id.clone(),
                    model_id: env.model_id,
                    primary_verdict: primary.validation_verdict,
                    primary_findings: primary.findings,
                    challenger_verdict,
                    challenger_findings,
                    final_verdict,
                    disagreement_with_rust: disagreement,
                    role_separated_notice: env.role_separated_same_model_notice,
                    latency_ms: total_latency,
                    prompt_tokens: total_prompt,
                    completion_tokens: total_completion,
                    reasoning_tokens: total_reasoning,
                    created_at: now,
                });
            }
            Ok(env) => {
                let _ = db.upsert_ai_validation_record(&AiValidationRecord {
                    id: 0,
                    snapshot_id: snap.id.clone(),
                    target_round_id: snap.target_round_id.clone(),
                    input_snapshot_version: snap.data_snapshot_id.clone(),
                    model_id: env.model_id,
                    primary_verdict: "AI_VALIDATION_UNAVAILABLE".to_string(),
                    primary_findings: vec![env.error.unwrap_or_else(|| "OpenRouter unavailable".to_string())],
                    challenger_verdict: None,
                    challenger_findings: Vec::new(),
                    final_verdict: "AI_VALIDATION_UNAVAILABLE".to_string(),
                    disagreement_with_rust: false,
                    role_separated_notice: env.role_separated_same_model_notice,
                    latency_ms: env.latency_ms,
                    prompt_tokens: 0,
                    completion_tokens: 0,
                    reasoning_tokens: 0,
                    created_at: now,
                });
            }
            Err(err) => {
                let _ = db.upsert_ai_validation_record(&AiValidationRecord {
                    id: 0,
                    snapshot_id: snap.id.clone(),
                    target_round_id: snap.target_round_id.clone(),
                    input_snapshot_version: snap.data_snapshot_id.clone(),
                    model_id: self.default_model_id.clone(),
                    primary_verdict: "AI_VALIDATION_UNAVAILABLE".to_string(),
                    primary_findings: vec![err],
                    challenger_verdict: None,
                    challenger_findings: Vec::new(),
                    final_verdict: "AI_VALIDATION_UNAVAILABLE".to_string(),
                    disagreement_with_rust: false,
                    role_separated_notice: "Gateway unavailable; Rust mathematical forecast preserved.".to_string(),
                    latency_ms: 0,
                    prompt_tokens: 0,
                    completion_tokens: 0,
                    reasoning_tokens: 0,
                    created_at: now,
                });
            }
        }
    }
}

pub fn spawn_background_validation(
    db: Database,
    snap: PredictionSnapshot,
    forecast: NextColourForecast,
    round_state: GameRoundState,
) {
    tokio::spawn(async move {
        let bridge = OpenRouterBridge::from_env();
        OpenRouterBridge::run_self_healing_checks(&db, &forecast, &round_state);
        let _ = db.record_learning_observation(&snap.max_observed_round_id, None);
        let recent_ids: Vec<String> = db
            .get_rounds(50, 0, false)
            .unwrap_or_default()
            .into_iter()
            .map(|r| r.round_id)
            .collect();
        bridge
            .validate_frozen_forecast(&db, &snap, &forecast, recent_ids)
            .await;
    });
}
