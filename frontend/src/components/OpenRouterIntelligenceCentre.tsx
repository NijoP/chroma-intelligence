import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import { controlOpenRouter, fetchOpenRouterDashboard } from "../api";
import { OpenRouterDashboard } from "../types";

export const OpenRouterIntelligenceCentre: React.FC = () => {
  const [dashboard, setDashboard] = useState<OpenRouterDashboard | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchOpenRouterDashboard();
      setDashboard(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load OpenRouter status");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);

  const handleAction = async (
    action: "START_LEARNING" | "COMPLETE_LEARNING" | "RESET_LEARNING" | "TRIGGER_RESEARCH" | "CHECK_HEALTH"
  ) => {
    setBusy(true);
    try {
      const updated = await controlOpenRouter(action);
      setDashboard(updated);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  if (loading && !dashboard) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-8 text-center font-mono text-sm text-slate-400">
        Loading OPENROUTER INTELLIGENCE CENTRE...
      </div>
    );
  }

  const u = dashboard?.usage;
  const session = dashboard?.learning_session;
  const primaryModel = dashboard?.registry?.[0];

  const statusBadge = (status: string) => {
    if (status === "CONNECTED" || status === "SUPPORTS_ESTIMATE") {
      return "bg-emerald-950/60 text-emerald-400 border-emerald-800/70";
    }
    if (status === "PARTIALLY_SUPPORTS_ESTIMATE" || status === "RATE_LIMITED" || status === "INSUFFICIENT_EVIDENCE") {
      return "bg-amber-950/60 text-amber-400 border-amber-800/70";
    }
    return "bg-rose-950/60 text-rose-400 border-rose-800/70";
  };

  const formatMmSs = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Bot className="w-5 h-5 text-cyan-400" />
            <h2 className="text-lg font-mono font-bold text-slate-100 tracking-wide">
              OPENROUTER INTELLIGENCE CENTRE
            </h2>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-800 text-cyan-300 border border-slate-700">
              {dashboard?.operating_mode || "AWAITING_PREREQUISITES"}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Server-side OpenRouter AI reasoning, 20-minute live learning &amp; role-separated validation using{" "}
            <span className="font-mono text-slate-200">{u?.model_id || "baidu/ernie-5.5-flash-preview:free"}</span>.
            Rust probabilities remain authoritative.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleAction("CHECK_HEALTH")}
            disabled={busy}
            className="px-3 py-1.5 rounded text-xs font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center space-x-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
            <span>Check Health</span>
          </button>
          <button
            onClick={() => handleAction("START_LEARNING")}
            disabled={busy}
            className="px-3 py-1.5 rounded text-xs font-mono bg-cyan-950/70 hover:bg-cyan-900/70 text-cyan-300 border border-cyan-800/70 flex items-center space-x-1.5 disabled:opacity-50"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Start 20m Learning</span>
          </button>
          <button
            onClick={() => handleAction("TRIGGER_RESEARCH")}
            disabled={busy}
            className="px-3 py-1.5 rounded text-xs font-mono bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-800/70 flex items-center space-x-1.5 disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run AI Validation</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-950/40 border border-rose-800/70 rounded-lg p-3 text-xs font-mono text-rose-300">
          {error}
        </div>
      )}

      {/* Prerequisites Warning */}
      {dashboard && !dashboard.prerequisites_met && dashboard.prerequisite_notes.length > 0 && (
        <div className="bg-amber-950/30 border border-amber-800/60 rounded-lg p-4 space-y-1.5">
          <div className="flex items-center space-x-2 text-xs font-mono font-bold text-amber-300">
            <AlertTriangle className="w-4 h-4" />
            <span>OPENROUTER PREREQUISITES STATUS — CORE FORECAST &amp; PAPER SIMULATOR REMAIN ACTIVE</span>
          </div>
          <ul className="text-xs text-amber-200/80 list-disc list-inside space-y-0.5 font-mono">
            {dashboard.prerequisite_notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Row 1: Provider Status, Model Status, Usage & Learning Timer */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Provider Status */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span>PROVIDER STATUS</span>
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div className={`inline-block px-2 py-1 rounded text-xs font-mono font-bold border ${statusBadge(u?.provider_status || "GATEWAY_UNAVAILABLE")}`}>
            {u?.provider_status || "GATEWAY_UNAVAILABLE"}
          </div>
          <div className="text-[11px] font-mono text-slate-400 space-y-0.5 pt-1">
            <div>Gateway Loopback: <span className="text-slate-200">{u?.gateway_reachable ? "REACHABLE (127.0.0.1:3002)" : "OFFLINE"}</span></div>
            <div>API Key Configured: <span className="text-slate-200">{u?.api_key_configured ? "YES (SERVER-ONLY)" : "NO"}</span></div>
            <div>Circuit Breaker: <span className="text-slate-200">{u?.circuit_state || "UNKNOWN"}</span></div>
          </div>
        </div>

        {/* Model Status */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span>MODEL REGISTRY</span>
            <Cpu className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-xs font-mono font-bold text-slate-100 truncate" title={primaryModel?.model_id}>
            {primaryModel?.display_name || "Baidu ERNIE 5.5 Flash Preview"}
          </div>
          <div className="text-[11px] font-mono text-slate-400 space-y-0.5">
            <div className="truncate">ID: <span className="text-cyan-300">{u?.model_id}</span></div>
            <div>Last Success: <span className="text-slate-200">{u?.last_successful_call ? new Date(u.last_successful_call).toLocaleTimeString() : "Never"}</span></div>
            <div>Avg Latency: <span className="text-slate-200">{u?.average_latency_ms ?? 0} ms</span></div>
          </div>
        </div>

        {/* Usage Management */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span>USAGE &amp; QUOTA</span>
            <Sparkles className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-mono font-bold text-slate-100">
            {u?.total_tokens ?? 0} <span className="text-xs font-normal text-slate-400">tokens</span>
          </div>
          <div className="text-[11px] font-mono text-slate-400 space-y-0.5">
            <div>Completion / Reasoning: <span className="text-slate-200">{u?.completion_tokens ?? 0} / {u?.reasoning_tokens ?? 0}</span></div>
            <div>Req/hr Budget: <span className="text-slate-200">{u?.requests_last_hour ?? 0} / {u?.max_requests_per_hour ?? 720}</span></div>
            <div>Total / Failed / 429: <span className="text-slate-200">{u?.total_requests ?? 0} / {u?.failed_requests ?? 0} / {u?.rate_limit_responses ?? 0}</span></div>
          </div>
        </div>

        {/* 20-Minute Learning Timer */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span>20-MINUTE LEARNING</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-lg font-mono font-bold text-slate-100">
            {session ? formatMmSs(session.remaining_secs) : "20:00"}{" "}
            <span className="text-xs font-normal text-slate-400">remaining</span>
          </div>
          <div className="text-[11px] font-mono text-slate-400 space-y-0.5">
            <div>Session Status: <span className="text-slate-200">{session?.status || "NOT_STARTED"}</span></div>
            <div>New Live Obs: <span className="text-emerald-300">{session?.new_obs_count ?? 0}</span> (Start: {session?.starting_obs_count ?? 0})</div>
            <div>Interruptions: <span className="text-slate-200">{session?.data_interruptions ?? 0}</span></div>
          </div>
        </div>
      </div>

      {/* 5 Agent Statuses */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
        <h3 className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider mb-3">
          Multi-Agent Analytical Roles (Role-Separated Calls on {u?.model_id})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {(dashboard?.agent_statuses || []).map((ag) => (
            <div key={ag.role} className="bg-slate-950/70 border border-slate-800 rounded p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold text-slate-200">{ag.label}</span>
                {ag.active ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                Status: <span className={ag.active ? "text-emerald-400" : "text-slate-500"}>{ag.active ? "ACTIVE" : "IDLE"}</span>
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                Runs: <span className="text-slate-200">{ag.total_runs}</span>
                {ag.last_verdict && <span className="ml-2 text-cyan-300">{ag.last_verdict}</span>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent T+1 AI Validations */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
        <h3 className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider mb-3">
          Prediction Validation Ledger (Rust Forecast vs ERNIE Primary &amp; Challenger)
        </h3>
        {dashboard && dashboard.recent_validations.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Target Round</th>
                  <th className="py-2 pr-3">Primary Verdict</th>
                  <th className="py-2 pr-3">Challenger Verdict</th>
                  <th className="py-2 pr-3">Final Verdict</th>
                  <th className="py-2 pr-3">Latency / Tokens</th>
                  <th className="py-2">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {dashboard.recent_validations.map((v) => (
                  <tr key={v.id} className="text-slate-300">
                    <td className="py-2 pr-3 text-cyan-300">#{v.target_round_id.slice(-6)}</td>
                    <td className="py-2 pr-3">{v.primary_verdict}</td>
                    <td className="py-2 pr-3">{v.challenger_verdict || "--"}</td>
                    <td className="py-2 pr-3">
                      <span className={`px-1.5 py-0.5 rounded border text-[10px] ${statusBadge(v.final_verdict)}`}>
                        {v.final_verdict}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-slate-400">
                      {v.latency_ms}ms / {v.completion_tokens}t
                    </td>
                    <td className="py-2 text-slate-400 max-w-md truncate" title={v.primary_findings.join(" | ")}>
                      {v.primary_findings[0] || v.role_separated_notice}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs font-mono text-slate-500">
            No OpenRouter prediction validations recorded yet. Rust forecasts and paper simulator operate independently.
          </p>
        )}
      </div>

      {/* Research Memory & Self-Healing Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3">
          <div className="flex items-center space-x-2 text-xs font-mono font-bold text-slate-300 uppercase">
            <ShieldAlert className="w-4 h-4 text-purple-400" />
            <span>OpenRouter Research Memory &amp; Hypotheses</span>
          </div>
          {dashboard && dashboard.research_memory.length > 0 ? (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {dashboard.research_memory.slice(0, 8).map((m) => (
                <div key={m.id} className="bg-slate-950/70 border border-slate-800 rounded p-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-cyan-300">{m.agent_role}</span>
                    <span className="text-slate-500">#{m.target_round_id.slice(-6)} • {m.validation_verdict}</span>
                  </div>
                  {m.findings[0] && <div className="text-slate-300">{m.findings[0]}</div>}
                  {m.hypotheses[0] && <div className="text-slate-400 font-mono text-[11px]">Hypothesis: {m.hypotheses[0]}</div>}
                  {m.rejected_hypotheses.length > 0 && (
                    <div className="text-rose-300 font-mono text-[11px]">Rejected: {m.rejected_hypotheses[0]}</div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs font-mono text-slate-500">No OpenRouter research memory entries persisted yet.</p>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3">
          <div className="flex items-center space-x-2 text-xs font-mono font-bold text-slate-300 uppercase">
            <Wrench className="w-4 h-4 text-amber-400" />
            <span>Self-Healing &amp; Model Degradation Diagnostics</span>
          </div>
          {dashboard && dashboard.self_healing_issues.length > 0 ? (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {dashboard.self_healing_issues.slice(0, 8).map((iss) => (
                <div key={iss.id} className="bg-slate-950/70 border border-slate-800 rounded p-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-amber-300 font-bold">{iss.issue_type} ({iss.severity})</span>
                    <span className="text-slate-500">{iss.verification_status}</span>
                  </div>
                  <div className="text-slate-300">{iss.details}</div>
                  {iss.candidate_fix && <div className="text-slate-400 font-mono text-[11px]">Action: {iss.candidate_fix}</div>}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs font-mono text-slate-500">No open degradation or coherence anomalies logged.</p>
          )}
        </div>
      </div>
    </div>
  );
};
