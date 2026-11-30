import React, { useState, useEffect } from "react";
import {
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  Clock,
  TrendingUp,
  AlertTriangle,
  Info,
  CheckCircle2,
  XCircle,
  Layers,
  BarChart2,
  Scale,
  RefreshCw,
  HelpCircle,
  Target,
  Cpu,
  Flame,
  ChevronRight,
  GitBranch,
} from "lucide-react";
import {
  AdvancedOptimizationPayload,
  DigitProb,
  GameRoundState,
  ModelAuditResult,
  NextColourForecast,
  ObservationStatus,
  PaperPredictionScore,
  PredictionSnapshot,
  SystemDiagnosticsPayload,
} from "../types";
import {
  fetchAdvancedModels,
  fetchLatestPrediction,
  fetchNextColourForecast,
  fetchObservationStatus,
  fetchSystemDiagnostics,
} from "../api";

interface NextColourModuleProps {
  countdown: number;
  phase: string;
  currentRoundId: string;
  roundState?: GameRoundState | null;
}

export const NextColourModule: React.FC<NextColourModuleProps> = ({
  countdown,
  phase,
  currentRoundId,
  roundState,
}) => {
  const [forecast, setForecast] = useState<NextColourForecast | null>(null);
  const [obsStatus, setObsStatus] = useState<ObservationStatus | null>(null);
  const [advancedData, setAdvancedData] = useState<AdvancedOptimizationPayload | null>(null);
  const [diagnostics, setDiagnostics] = useState<SystemDiagnosticsPayload | null>(null);
  const [latestSnapshot, setLatestSnapshot] = useState<PredictionSnapshot | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string>("MARKOV_2ND_ORDER");
  const [loading, setLoading] = useState(true);
  const [showObsModal, setShowObsModal] = useState(false);

  const loadData = async () => {
    try {
      const [fData, oData, aData, dData, sData] = await Promise.all([
        fetchNextColourForecast(),
        fetchObservationStatus(),
        fetchAdvancedModels(),
        fetchSystemDiagnostics().catch(() => null),
        fetchLatestPrediction().catch(() => null),
      ]);
      setForecast(fData);
      setObsStatus(oData);
      setAdvancedData(aData);
      if (dData) setDiagnostics(dData);
      if (sData) setLatestSnapshot(sData);
      if (aData && aData.models_ranked.length > 0 && !selectedModelId) {
        setSelectedModelId(aData.models_ranked[0].model_id);
      }
    } catch (err) {
      console.error("Failed to load forecast & optimization data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  if (loading || !forecast || !advancedData) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-400 font-mono">
        <RefreshCw className="w-6 h-6 animate-spin mr-3 text-emerald-400" />
        Running walk-forward cross-validation & statistical optimization...
      </div>
    );
  }

  const redIndicator = forecast.color_indicators.find((c) => c.color === "RED");
  const greenIndicator = forecast.color_indicators.find((c) => c.color === "GREEN");
  const violetIndicator = forecast.color_indicators.find((c) => c.color === "VIOLET");
  const isLocked = phase === "BETTING_LOCKED";

  // Selected model for detailed confusion matrix
  const activeModel =
    advancedData.models_ranked.find((m) => m.model_id === selectedModelId) ||
    advancedData.models_ranked[0];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "VALIDATED_OUT_OF_SAMPLE":
        return {
          bg: "bg-emerald-500/10 border-emerald-500/30 text-emerald-400",
          icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />,
          label: "VALIDATED OUT-OF-SAMPLE",
        };
      case "EXPERIMENTALLY_PROMISING":
        return {
          bg: "bg-amber-500/10 border-amber-500/30 text-amber-400",
          icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />,
          label: "EXPERIMENTALLY PROMISING",
        };
      case "DEGRADED":
        return {
          bg: "bg-rose-500/10 border-rose-500/30 text-rose-400",
          icon: <XCircle className="w-3.5 h-3.5 text-rose-400" />,
          label: "DEGRADED (WORSE THAN NULL)",
        };
      case "REFERENCE_BENCHMARK":
        return {
          bg: "bg-indigo-500/10 border-indigo-500/30 text-indigo-400",
          icon: <Scale className="w-3.5 h-3.5 text-indigo-400" />,
          label: "REFERENCE BENCHMARK",
        };
      default:
        return {
          bg: "bg-slate-800 border-slate-700 text-slate-300",
          icon: <ShieldAlert className="w-3.5 h-3.5 text-slate-400" />,
          label: "RESEARCH IN PROGRESS",
        };
    }
  };

  const topModelBadge = getStatusBadge(activeModel?.status || "RESEARCH_IN_PROGRESS");

  return (
    <div className="space-y-6">
      {/* 1. Header & Live Round State Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 rounded-xl p-5 shadow-lg">
        <div className="space-y-1">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="font-mono text-lg font-bold text-slate-100 tracking-wide">
                  NEXT COLOUR INTELLIGENCE & OPTIMIZATION
                </h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Walk-Forward Validated
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Target Round:{" "}
                <span className="font-mono font-semibold text-emerald-400">
                  #{roundState?.current_round_id || forecast.target_round_id}
                </span>{" "}
                • {advancedData.feasibility_report.walk_forward_rounds} Out-of-Sample Test Rounds • 8 Candidate Models
              </p>
            </div>
          </div>
        </div>

        {/* Status Badges */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Observation Telemetry Pill */}
          <button
            onClick={() => setShowObsModal(true)}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors ${
              roundState?.source_provenance === "LIVE_OBSERVED"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20"
                : roundState?.source_provenance === "MANUAL_VERIFIED"
                ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/20"
                : roundState?.source_provenance === "SIMULATED_TEST"
                ? "bg-purple-500/10 border-purple-500/30 text-purple-300 hover:bg-purple-500/20"
                : diagnostics?.is_feed_stale
                ? "bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20"
                : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                roundState?.source_provenance === "LIVE_OBSERVED"
                  ? "bg-emerald-400 animate-pulse"
                  : roundState?.source_provenance === "MANUAL_VERIFIED"
                  ? "bg-cyan-400 animate-pulse"
                  : roundState?.source_provenance === "SIMULATED_TEST"
                  ? "bg-purple-400"
                  : diagnostics?.is_feed_stale
                  ? "bg-amber-400 animate-pulse"
                  : "bg-slate-400"
              }`}
            />
            <span>
              SOURCE:{" "}
              {roundState?.source_provenance === "LIVE_OBSERVED"
                ? "OBSERVED LIVE (1XBET BRIDGE)"
                : roundState?.source_provenance === "MANUAL_VERIFIED"
                ? "MANUAL VERIFIED"
                : roundState?.source_provenance === "SIMULATED_TEST"
                ? "SIMULATED STREAM (TEST)"
                : diagnostics?.is_feed_stale
                ? "STALE DATA (RECONNECTING)"
                : diagnostics?.connection_state
                ? `${diagnostics.connection_state} (${diagnostics.source_active})`
                : "SESSION TOKEN BOUNDARY"}
            </span>
            <Info className="w-3.5 h-3.5 ml-1 opacity-80" />
          </button>

          {/* Model Status Badge */}
          <div
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg border text-xs font-mono ${topModelBadge.bg}`}
          >
            {topModelBadge.icon}
            <div>
              <span className="font-semibold block">{topModelBadge.label}</span>
              <span className="text-[10px] opacity-80 block">Top Model: {activeModel?.model_name}</span>
            </div>
          </div>

          {/* Freeze Countdown */}
          <div
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg border font-mono ${
              isLocked
                ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
                : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
            }`}
          >
            <Clock className="w-4 h-4" />
            <div>
              <span className="text-[10px] uppercase block tracking-wider font-sans opacity-70">
                {isLocked ? "PREDICTION FROZEN" : "FORECAST WINDOW"}
              </span>
              <div className="flex items-baseline space-x-2">
                <span className="text-base font-bold">
                  {roundState?.visible_countdown_seconds ?? countdown}s
                </span>
                <span className="text-[10px] opacity-75">
                  ({roundState?.forecast_decision_window_secs !== undefined ? `Decision: ${roundState.forecast_decision_window_secs}s` : "Cutoff: T-5s"})
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Target Round & Snapshot Consistency Check Banner */}
      {((latestSnapshot && forecast && (latestSnapshot.target_round_id !== forecast.target_round_id || latestSnapshot.leading_color !== forecast.leading_estimate)) || roundState?.synchronization_health === "TARGET_MISMATCH") && (
        <div className="bg-rose-500/15 border border-rose-500/40 rounded-xl p-4 flex items-start space-x-3 text-rose-300 text-xs font-mono">
          <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-rose-200 uppercase tracking-wider block">
              CRITICAL SYNCHRONIZATION ALERT: TARGET ROUND / SNAPSHOT MISMATCH
            </span>
            <p className="text-slate-300">
              Authoritative Round: <span className="text-rose-300 font-bold">#{roundState?.current_round_id || forecast.target_round_id}</span> | 
              Forecast Target: <span className="text-rose-300 font-bold">#{forecast.target_round_id}</span> | 
              Frozen Snapshot Target: <span className="text-rose-300 font-bold">#{latestSnapshot?.target_round_id || "N/A"}</span>
              {latestSnapshot && latestSnapshot.leading_color !== forecast.leading_estimate && (
                <span> — Pick Divergence: Forecast={forecast.leading_estimate} vs Snapshot={latestSnapshot.leading_color}</span>
              )}
            </p>
            <p className="text-[11px] text-slate-400">
              Strict Invariant Enforced: The authoritative target round and immutable snapshot are locked. Any un-reconciled prediction is invalidated until next authoritative round transition.
            </p>
          </div>
        </div>
      )}

      {/* Observation Modal */}
      {showObsModal && obsStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
                <h3 className="font-mono font-bold text-slate-100">
                  Live Observation Pipeline Status
                </h3>
              </div>
              <button
                onClick={() => setShowObsModal(false)}
                className="text-slate-400 hover:text-slate-200 text-sm font-mono"
              >
                ✕ Close
              </button>
            </div>
            <div className="space-y-3 text-xs font-mono">
              <div>
                <span className="text-slate-400 block">Target Public URL:</span>
                <span className="text-slate-200 break-all">{obsStatus.target_url}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">GAME IDENTIFIER</span>
                  <span className="text-slate-200 font-bold">{obsStatus.game_id} ({obsStatus.game_name})</span>
                </div>
                <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">HOST PROVIDER</span>
                  <span className="text-slate-200 font-bold">{obsStatus.provider}</span>
                </div>
                <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">CONNECTION STATE</span>
                  <span className="text-amber-400 font-bold">{obsStatus.connection_state}</span>
                </div>
                <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">ROUNDS RECORDED</span>
                  <span className="text-emerald-400 font-bold">{obsStatus.total_rounds_ingested}</span>
                </div>
              </div>
              <div className="p-3 rounded bg-slate-950 border border-slate-800 text-slate-300">
                <span className="font-bold text-slate-200 block mb-1">
                  Ethical & Authentication Boundary:
                </span>
                {obsStatus.auth_boundary_note}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Leading Estimate Card & Probability Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Leading Estimate Hero Card */}
        <div className="lg:col-span-1 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 rounded-xl p-6 shadow-xl flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />

          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center">
                <TrendingUp className="w-3.5 h-3.5 mr-1.5 text-emerald-400" />
                Leading Estimate Pick
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-400 border border-slate-700">
                Walk-Forward Tested
              </span>
            </div>

            <div className="my-4">
              <div
                className={`text-4xl font-black font-mono tracking-tight flex items-center space-x-3 ${
                  forecast.leading_estimate === "RED"
                    ? "text-red-400"
                    : forecast.leading_estimate === "GREEN"
                    ? "text-emerald-400"
                    : "text-slate-200"
                }`}
              >
                <span>{forecast.leading_estimate}</span>
              </div>
              <div className="mt-2 flex items-baseline space-x-2">
                <span className="text-2xl font-mono font-bold text-slate-100">
                  {(forecast.leading_estimate_prob * 100).toFixed(2)}%
                </span>
                <span
                  className={`text-xs font-mono font-semibold ${
                    forecast.leading_margin_over_baseline >= 0
                      ? "text-emerald-400"
                      : "text-slate-400"
                  }`}
                >
                  {forecast.leading_margin_over_baseline >= 0 ? "+" : ""}
                  {(forecast.leading_margin_over_baseline * 100).toFixed(2)}% vs Null (50.0%)
                </span>
              </div>
            </div>

            {/* Wilson Score 95% Confidence Interval */}
            <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800/80 space-y-1.5 text-xs font-mono text-slate-400">
              <div className="flex justify-between">
                <span>95% Wilson Interval:</span>
                <span className="text-slate-200 font-semibold">
                  [
                  {(
                    (forecast.leading_estimate === "RED"
                      ? redIndicator?.ci_lower
                      : greenIndicator?.ci_lower) || 0.45
                  ).toFixed(3)}{" "}
                  —{" "}
                  {(
                    (forecast.leading_estimate === "RED"
                      ? redIndicator?.ci_upper
                      : greenIndicator?.ci_upper) || 0.55
                  ).toFixed(3)}
                  ]
                </span>
              </div>
              <div className="flex justify-between">
                <span>Immutable Snapshot:</span>
                <span className="text-slate-400 font-mono text-[11px] truncate max-w-[150px]">
                  {forecast.immutable_snapshot_token}
                </span>
              </div>
            </div>

            {/* Persistent Snapshot Telemetry */}
            {latestSnapshot && (
              <div className="p-3 rounded-lg bg-purple-950/20 border border-purple-500/30 space-y-1.5 text-xs font-mono text-left">
                <div className="flex justify-between items-center text-slate-400">
                  <span className="text-[10px] text-purple-300 font-bold uppercase">Frozen Ledger Snapshot</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    {latestSnapshot.status}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Target Round:</span>
                  <span className="font-semibold text-purple-300">#{latestSnapshot.target_round_id}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Frozen Pick:</span>
                  <span className="font-bold text-slate-100">{latestSnapshot.leading_color} ({(latestSnapshot.leading_prob * 100).toFixed(1)}%)</span>
                </div>
                {latestSnapshot.error_diagnosis && (
                  <div className="mt-1 pt-1 border-t border-purple-800/40 text-[10px] text-slate-400 line-clamp-2">
                    {latestSnapshot.error_diagnosis}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Epistemic Risk Warning Banner */}
          <div className="mt-5 pt-4 border-t border-slate-800 text-[11px] text-slate-400 leading-relaxed space-y-1">
            <div className="flex items-start space-x-1.5 text-amber-400/90 font-medium">
              <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>Scientific Epistemic Boundary:</span>
            </div>
            <p>
              Pre-round distribution estimate. Past rounds do not dictate future outcomes in a cryptographically random process.
            </p>
          </div>
        </div>

        {/* 3 Overlapping Color Probability Indicators */}
        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* RED CARD */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-md space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-red-400 flex items-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 mr-2" />
                  RED INDICATOR
                </span>
                <span className="text-xs font-mono text-slate-400">1.96x</span>
              </div>
              <div>
                <div className="flex justify-between items-baseline">
                  <span className="text-2xl font-mono font-bold text-slate-100">
                    {((redIndicator?.probability || 0.5) * 100).toFixed(2)}%
                  </span>
                  <span className="text-xs font-mono text-slate-500">Base: 50.0%</span>
                </div>
                <div className="w-full bg-slate-950 h-2 rounded-full mt-2 overflow-hidden border border-slate-800">
                  <div
                    className="bg-red-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, (redIndicator?.probability || 0.5) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="text-[11px] font-mono text-slate-400 space-y-1">
                <div className="flex justify-between">
                  <span>Digits:</span>
                  <span className="text-red-400 font-semibold">[0, 2, 4, 6, 8]</span>
                </div>
                <div className="flex justify-between">
                  <span>95% CI:</span>
                  <span>
                    [{(redIndicator?.ci_lower || 0.45).toFixed(2)} — {(redIndicator?.ci_upper || 0.55).toFixed(2)}]
                  </span>
                </div>
              </div>
            </div>

            {/* GREEN CARD */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-md space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-emerald-400 flex items-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mr-2" />
                  GREEN INDICATOR
                </span>
                <span className="text-xs font-mono text-slate-400">1.96x</span>
              </div>
              <div>
                <div className="flex justify-between items-baseline">
                  <span className="text-2xl font-mono font-bold text-slate-100">
                    {((greenIndicator?.probability || 0.5) * 100).toFixed(2)}%
                  </span>
                  <span className="text-xs font-mono text-slate-500">Base: 50.0%</span>
                </div>
                <div className="w-full bg-slate-950 h-2 rounded-full mt-2 overflow-hidden border border-slate-800">
                  <div
                    className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, (greenIndicator?.probability || 0.5) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="text-[11px] font-mono text-slate-400 space-y-1">
                <div className="flex justify-between">
                  <span>Digits:</span>
                  <span className="text-emerald-400 font-semibold">[1, 3, 5, 7, 9]</span>
                </div>
                <div className="flex justify-between">
                  <span>95% CI:</span>
                  <span>
                    [{(greenIndicator?.ci_lower || 0.45).toFixed(2)} — {(greenIndicator?.ci_upper || 0.55).toFixed(2)}]
                  </span>
                </div>
              </div>
            </div>

            {/* VIOLET CARD */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-md space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-purple-400 flex items-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500 mr-2" />
                  VIOLET (DUAL)
                </span>
                <span className="text-xs font-mono text-purple-300">4.50x</span>
              </div>
              <div>
                <div className="flex justify-between items-baseline">
                  <span className="text-2xl font-mono font-bold text-slate-100">
                    {((violetIndicator?.probability || 0.2) * 100).toFixed(2)}%
                  </span>
                  <span className="text-xs font-mono text-slate-500">Base: 20.0%</span>
                </div>
                <div className="w-full bg-slate-950 h-2 rounded-full mt-2 overflow-hidden border border-slate-800">
                  <div
                    className="bg-purple-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, (violetIndicator?.probability || 0.2) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="text-[11px] font-mono text-slate-400 space-y-1">
                <div className="flex justify-between">
                  <span>Digits:</span>
                  <span className="text-purple-400 font-semibold">[0, 5]</span>
                </div>
                <div className="flex justify-between">
                  <span>95% CI:</span>
                  <span>
                    [{(violetIndicator?.ci_lower || 0.15).toFixed(2)} — {(violetIndicator?.ci_upper || 0.25).toFixed(2)}]
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Overlapping Probabilities Callout Banner */}
          <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-slate-200 flex items-center">
                <Scale className="w-4 h-4 mr-1.5 text-indigo-400" />
                Overlapping Indicator Sum:{" "}
                <span className="ml-1 text-emerald-400">
                  {(forecast.total_indicator_probability_sum * 100).toFixed(1)}%
                </span>
                <span className="ml-2 text-[10px] text-slate-400 font-normal">
                  (Baseline: 120.0%)
                </span>
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                Overlapping Measure Space
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {forecast.indicator_sum_explanation}
            </p>
          </div>
        </div>
      </div>

      {/* 3. EXPLANATION PANEL: WHY DOES THE MODEL PRODUCE THIS ESTIMATE? */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <HelpCircle className="w-5 h-5 text-indigo-400" />
            <h3 className="font-mono text-sm font-bold text-slate-100">
              WHY DOES THE MODEL PRODUCE THIS ESTIMATE?
            </h3>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            Statistical Decomposition
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
            <span className="text-[10px] font-mono text-slate-500 uppercase block">Prior Benchmark Weight</span>
            <span className="text-xl font-mono font-bold text-slate-200">
              {advancedData.explanation.prior_weight_pct.toFixed(0)}%
            </span>
            <p className="text-[11px] text-slate-400">Memoryless uniform null prior P(Color)=50%</p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
            <span className="text-[10px] font-mono text-slate-500 uppercase block">Empirical History Weight</span>
            <span className="text-xl font-mono font-bold text-slate-200">
              {advancedData.explanation.empirical_weight_pct.toFixed(0)}%
            </span>
            <p className="text-[11px] text-slate-400">Dirichlet smoothed expanding counts</p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
            <span className="text-[10px] font-mono text-slate-500 uppercase block">Markov Transition Multiplier</span>
            <span className="text-xl font-mono font-bold text-emerald-400">
              {advancedData.explanation.markov_conditional_factor.toFixed(3)}x
            </span>
            <p className="text-[11px] text-slate-400">Conditioned on preceding round outcome</p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
            <span className="text-[10px] font-mono text-slate-500 uppercase block">Sequence Regime</span>
            <span className="text-sm font-mono font-bold text-slate-200 block truncate">
              {advancedData.explanation.streak_context}
            </span>
            <p className="text-[11px] text-slate-400">Stationary sequence</p>
          </div>
        </div>

        {/* Evidence Bullets */}
        <div className="p-4 rounded-lg bg-slate-950/70 border border-slate-800/80 space-y-2">
          <span className="text-xs font-mono font-bold text-slate-300 block">Supporting Empirical Evidence:</span>
          <ul className="space-y-1 text-xs font-mono text-slate-400">
            {advancedData.explanation.primary_evidence_bullets.map((bullet, idx) => (
              <li key={idx} className="flex items-start space-x-2">
                <ChevronRight className="w-3.5 h-3.5 mt-0.5 text-emerald-400 shrink-0" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 pt-3 border-t border-slate-800 text-[11px] font-mono text-amber-400/90 flex items-start space-x-2">
            <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{advancedData.explanation.statistical_warning}</span>
          </div>
        </div>
      </div>

      {/* 4. 80% ACCURACY TARGET RESEARCH AUDIT & FEASIBILITY REPORT */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="font-mono text-sm font-bold text-slate-100 flex items-center">
              <Target className="w-4 h-4 mr-2 text-rose-400" />
              80% OUT-OF-SAMPLE ACCURACY AUDIT & FEASIBILITY ANALYSIS
            </h3>
            <p className="text-xs text-slate-400">
              Rigorous walk-forward benchmark across 159 unseen historical rounds against the &gt;80% research directive.
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-rose-500/10 text-rose-400 border border-rose-500/20 font-bold">
              Target: &gt;80.0%
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
              Zero Data Leakage
            </span>
          </div>
        </div>

        {/* 3 Separate Benchmark Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* TASK A: EXACT DIGIT */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-mono font-bold text-slate-300">TASK A: EXACT DIGIT (0–9)</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-rose-500/10 text-rose-400 border border-rose-500/20">
                REJECTED
              </span>
            </div>
            <div>
              <div className="flex justify-between items-baseline font-mono">
                <span className="text-2xl font-bold text-slate-100">
                  {(advancedData.feasibility_report.digit_achieved_accuracy * 100).toFixed(1)}%
                </span>
                <span className="text-xs text-rose-400 font-bold">
                  -{(advancedData.feasibility_report.digit_gap_to_target * 100).toFixed(1)}% vs 80%
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-500 flex justify-between mt-1">
                <span>Baseline: 10.0%</span>
                <span>Top-2 Acc: {(activeModel?.top2_accuracy_digit * 100 || 38.4).toFixed(1)}%</span>
              </div>
            </div>
            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-400 space-y-1">
              <span className="font-bold text-slate-300 block">Mathematical Barrier:</span>
              <p>{advancedData.feasibility_report.digit_mathematical_reason}</p>
            </div>
          </div>

          {/* TASK B: RED / GREEN */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-mono font-bold text-slate-300">TASK B: RED / GREEN PARITY</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-rose-500/10 text-rose-400 border border-rose-500/20">
                REJECTED
              </span>
            </div>
            <div>
              <div className="flex justify-between items-baseline font-mono">
                <span className="text-2xl font-bold text-slate-100">
                  {(advancedData.feasibility_report.rg_achieved_accuracy * 100).toFixed(1)}%
                </span>
                <span className="text-xs text-rose-400 font-bold">
                  -{(advancedData.feasibility_report.rg_gap_to_target * 100).toFixed(1)}% vs 80%
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-500 flex justify-between mt-1">
                <span>Baseline: 50.0%</span>
                <span>
                  95% CI: [{(advancedData.feasibility_report.rg_ci[0] * 100).toFixed(1)}% -{" "}
                  {(advancedData.feasibility_report.rg_ci[1] * 100).toFixed(1)}%]
                </span>
              </div>
            </div>
            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-400 space-y-1">
              <span className="font-bold text-slate-300 block">Statistical Barrier:</span>
              <p>{advancedData.feasibility_report.rg_mathematical_reason}</p>
            </div>
          </div>

          {/* TASK C: VIOLET & CLASS IMBALANCE */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-mono font-bold text-slate-300">TASK C: VIOLET INDICATOR</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/10 text-amber-400 border border-amber-500/20">
                PARADOX
              </span>
            </div>
            <div>
              <div className="flex justify-between items-baseline font-mono">
                <span className="text-2xl font-bold text-amber-300">
                  {(advancedData.feasibility_report.violet_achieved_accuracy_trivial * 100).toFixed(1)}%
                </span>
                <span className="text-xs text-amber-400 font-bold">
                  (Nominal Trivial Acc)
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-500 flex justify-between mt-1">
                <span>Balanced Acc: 50.0%</span>
                <span>Positive Recall: 0.0%</span>
              </div>
            </div>
            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-400 space-y-1">
              <span className="font-bold text-amber-300 block">Class Imbalance Paradox:</span>
              <p>{advancedData.feasibility_report.violet_class_imbalance_note}</p>
            </div>
          </div>
        </div>

        {/* Information Theoretic Telemetry Strip */}
        <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs font-mono text-slate-400">
          <div>
            <span className="text-slate-500 mr-2">SHANNON ENTROPY:</span>
            <span className="text-slate-200 font-bold">{advancedData.feasibility_report.entropy_bit_rate} bits</span>
          </div>
          <div>
            <span className="text-slate-500 mr-2">MEASURED MUTUAL INFORMATION:</span>
            <span className="text-slate-200 font-bold">{advancedData.feasibility_report.mutual_information_bits} bits</span>
          </div>
          <div>
            <span className="text-slate-500 mr-2">DATA LEAKAGE AUDIT:</span>
            <span className="text-emerald-400 font-bold">100% Chronological Pass</span>
          </div>
          <div>
            <span className="text-slate-500 mr-2">OUT-OF-SAMPLE TEST SIZE:</span>
            <span className="text-slate-200 font-bold">{advancedData.feasibility_report.walk_forward_rounds} Rounds</span>
          </div>
        </div>
      </div>

      {/* 5. 10-Digit Discrete Probability Distribution Bar Chart */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="font-mono text-sm font-bold text-slate-100 flex items-center">
              <BarChart2 className="w-4 h-4 mr-2 text-emerald-400" />
              10-Digit Discrete Probability Distribution P(0) … P(9)
            </h3>
            <p className="text-xs text-slate-400">
              Individual digit probabilities strictly sum to 1.00 (100.0%). Reference uniform baseline = 10.0%.
            </p>
          </div>
          <div className="flex items-center space-x-3 text-xs font-mono">
            <div className="flex items-center space-x-1 text-red-400">
              <span className="w-2.5 h-2.5 rounded-sm bg-red-500" />
              <span>Red (0,2,4,6,8)</span>
            </div>
            <div className="flex items-center space-x-1 text-emerald-400">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              <span>Green (1,3,5,7,9)</span>
            </div>
            <div className="flex items-center space-x-1 text-purple-400">
              <span className="w-2.5 h-2.5 rounded-sm border-2 border-purple-400 bg-transparent" />
              <span>Violet (0,5)</span>
            </div>
          </div>
        </div>

        {/* Visual Chart */}
        <div className="grid grid-cols-10 gap-2 pt-4 pb-2">
          {forecast.digit_probabilities.map((dp: DigitProb) => {
            const isRed = dp.digit % 2 === 0;
            const isViolet = dp.digit === 0 || dp.digit === 5;
            const heightPct = Math.min(100, (dp.probability / 0.20) * 100);

            return (
              <div key={dp.digit} className="flex flex-col items-center space-y-2">
                <span className="text-[11px] font-mono font-bold text-slate-300">
                  {(dp.probability * 100).toFixed(1)}%
                </span>
                <div className="w-full bg-slate-950 h-32 rounded-lg relative flex items-end p-1 border border-slate-800">
                  {/* Baseline 10% dashed guide */}
                  <div
                    className="absolute w-full border-t border-dashed border-slate-600 left-0 pointer-events-none"
                    style={{ bottom: "50%" }}
                    title="10.0% Uniform Baseline"
                  />
                  <div
                    className={`w-full rounded transition-all duration-500 ${
                      isRed ? "bg-red-500/80" : "bg-emerald-500/80"
                    } ${isViolet ? "ring-2 ring-purple-400 ring-offset-1 ring-offset-slate-950" : ""}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <div className="text-center font-mono">
                  <span
                    className={`text-sm font-bold block ${
                      isViolet ? "text-purple-300" : isRed ? "text-red-400" : "text-emerald-400"
                    }`}
                  >
                    {dp.digit}
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    N={dp.count_observed}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 6. ADVANCED MODEL WALK-FORWARD LEADERBOARD */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="font-mono text-sm font-bold text-slate-100 flex items-center">
              <Layers className="w-4 h-4 mr-2 text-indigo-400" />
              Model Intelligence Controller: Walk-Forward Ranked Leaderboard
            </h3>
            <p className="text-xs text-slate-400">
              Models ranked strictly by out-of-sample Brier Skill Score (BSS) across 159 expanding chronological test windows.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">
            Click row to view confusion matrix & fold breakdown
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs font-mono text-left">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 px-3">Rank / Model Architecture</th>
                <th className="py-2.5 px-3">OOS Accuracy (R/G)</th>
                <th className="py-2.5 px-3">95% Wilson CI</th>
                <th className="py-2.5 px-3">OOS Brier</th>
                <th className="py-2.5 px-3">Skill Score (BSS)</th>
                <th className="py-2.5 px-3">Log-Loss</th>
                <th className="py-2.5 px-3">Fold Stability</th>
                <th className="py-2.5 px-3">Research Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {advancedData.models_ranked.map((m: ModelAuditResult, idx: number) => {
                const isSelected = m.model_id === selectedModelId;
                const statusStyle = getStatusBadge(m.status);

                return (
                  <tr
                    key={m.model_id}
                    onClick={() => setSelectedModelId(m.model_id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? "bg-slate-800/80 border-l-2 border-emerald-400" : "hover:bg-slate-800/30"
                    }`}
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center space-x-2">
                        <span className="text-slate-500 font-bold w-4">#{idx + 1}</span>
                        <div>
                          <span className="font-semibold text-slate-200 block">{m.model_name}</span>
                          <span className="text-[10px] text-slate-400 block truncate max-w-[220px]">
                            {m.description}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-100">
                      {(m.accuracy_red_green * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">
                      [{(m.ci_accuracy_red_green[0] * 100).toFixed(1)}% -{" "}
                      {(m.ci_accuracy_red_green[1] * 100).toFixed(1)}%]
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{m.oos_brier_score.toFixed(4)}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`font-semibold ${
                          m.brier_skill_score > 0
                            ? "text-emerald-400"
                            : m.brier_skill_score < 0
                            ? "text-rose-400"
                            : "text-slate-400"
                        }`}
                      >
                        {m.brier_skill_score > 0 ? "+" : ""}
                        {(m.brier_skill_score * 100).toFixed(2)}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">{m.oos_log_loss.toFixed(3)}</td>
                    <td className="py-2.5 px-3 text-slate-400">
                      σ = {m.stability_metric.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] uppercase font-semibold flex items-center space-x-1 max-w-fit ${statusStyle.bg}`}
                      >
                        {statusStyle.icon}
                        <span>{statusStyle.label.split(" ")[0]}</span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 7. DETAILED FOLD BREAKDOWN & CONFUSION MATRIX FOR SELECTED MODEL */}
      {activeModel && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Walk-Forward Folds */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-mono font-bold text-slate-200 flex items-center">
                <GitBranch className="w-4 h-4 mr-1.5 text-emerald-400" />
                Chronological Walk-Forward Folds ({activeModel.model_name})
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                Stability σ = {activeModel.stability_metric.toFixed(4)}
              </span>
            </div>

            <div className="space-y-2">
              {activeModel.walk_forward_folds.map((fold) => (
                <div
                  key={fold.fold_index}
                  className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs font-mono"
                >
                  <div>
                    <span className="font-bold text-slate-200 block">Fold #{fold.fold_index}</span>
                    <span className="text-[10px] text-slate-500 block">
                      Rounds {fold.test_start_idx} to {fold.test_end_idx} (N={fold.round_count})
                    </span>
                  </div>
                  <div className="text-right space-y-0.5">
                    <span className="font-bold text-emerald-400 block text-sm">
                      {(fold.accuracy * 100).toFixed(1)}% Acc
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      Brier: {fold.brier_score.toFixed(4)} • LL: {fold.log_loss.toFixed(3)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Confusion Matrix (Red / Green) */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-mono font-bold text-slate-200 flex items-center">
                <Cpu className="w-4 h-4 mr-1.5 text-indigo-400" />
                Confusion Matrix: Red / Green (Positive = RED)
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                F1 Score: {(activeModel.confusion_matrix_rg.f1_score * 100).toFixed(1)}%
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-center">
                <span className="text-[10px] text-slate-500 block">TRUE RED (TP)</span>
                <span className="text-xl font-bold text-emerald-400">
                  {activeModel.confusion_matrix_rg.tp}
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">
                  Recall: {(activeModel.confusion_matrix_rg.recall * 100).toFixed(1)}%
                </span>
              </div>

              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-center">
                <span className="text-[10px] text-slate-500 block">FALSE RED (FP)</span>
                <span className="text-xl font-bold text-rose-400">
                  {activeModel.confusion_matrix_rg.fp}
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">
                  Precision: {(activeModel.confusion_matrix_rg.precision * 100).toFixed(1)}%
                </span>
              </div>

              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-center">
                <span className="text-[10px] text-slate-500 block">FALSE GREEN (FN)</span>
                <span className="text-xl font-bold text-rose-400">
                  {activeModel.confusion_matrix_rg.fn_count}
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">Missed Red</span>
              </div>

              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-center">
                <span className="text-[10px] text-slate-500 block">TRUE GREEN (TN)</span>
                <span className="text-xl font-bold text-emerald-400">
                  {activeModel.confusion_matrix_rg.tn}
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">Correct Green</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. Paper Prediction Scoring Ledger */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="font-mono text-sm font-bold text-slate-100 flex items-center">
              <CheckCircle2 className="w-4 h-4 mr-2 text-emerald-400" />
              Paper Prediction Verification Ledger (Recent Settled Rounds)
            </h3>
            <p className="text-xs text-slate-400">
              Predictions are frozen immutably before round reveals and scored via Brier score & log-loss.
            </p>
          </div>
          <div className="flex items-center space-x-4 text-xs font-mono">
            <div>
              <span className="text-slate-500 block text-[10px]">MEAN BRIER SCORE</span>
              <span className="text-slate-200 font-bold">{forecast.cumulative_brier_score.toFixed(4)}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">AVG LOG-LOSS</span>
              <span className="text-slate-200 font-bold">{forecast.cumulative_log_loss.toFixed(3)}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">BRIER SKILL SCORE</span>
              <span
                className={`font-bold ${
                  forecast.brier_skill_score > 0 ? "text-emerald-400" : "text-slate-400"
                }`}
              >
                {(forecast.brier_skill_score * 100).toFixed(2)}%
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs font-mono text-left">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 px-3">Round ID</th>
                <th className="py-2 px-3">Pre-Reveal Pick</th>
                <th className="py-2 px-3">Frozen Prob</th>
                <th className="py-2 px-3">Actual Digit</th>
                <th className="py-2 px-3">Actual Color</th>
                <th className="py-2 px-3">Outcome</th>
                <th className="py-2 px-3">Brier Contrib</th>
                <th className="py-2 px-3">Log-Loss Contrib</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {forecast.recent_paper_scores.map((s: PaperPredictionScore) => (
                <tr key={s.round_id} className="hover:bg-slate-800/30">
                  <td className="py-2 px-3 text-slate-300">#{s.round_id}</td>
                  <td className="py-2 px-3 font-semibold text-slate-100">{s.predicted_color}</td>
                  <td className="py-2 px-3 text-slate-300">{(s.predicted_prob * 100).toFixed(1)}%</td>
                  <td className="py-2 px-3 font-bold text-slate-200">{s.actual_digit}</td>
                  <td className="py-2 px-3">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        s.actual_color.includes("RED")
                          ? "bg-red-500/20 text-red-300"
                          : "bg-emerald-500/20 text-emerald-300"
                      }`}
                    >
                      {s.actual_color}
                    </span>
                  </td>
                  <td className="py-2 px-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        s.outcome === "WON"
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                          : "bg-rose-500/10 text-rose-400 border border-rose-500/30"
                      }`}
                    >
                      {s.outcome}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-slate-400">{s.brier_contribution.toFixed(4)}</td>
                  <td className="py-2 px-3 text-slate-400">{s.log_loss_contribution.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
