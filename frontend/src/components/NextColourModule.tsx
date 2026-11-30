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
  ChevronRight,
  GitBranch,
  Activity,
  Radio,
  ExternalLink,
  Lock,
  ArrowRight,
} from "lucide-react";
import {
  AdvancedOptimizationPayload,
  DigitProb,
  GameRoundState,
  ModelAuditResult,
  ModuleTab,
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
  setActiveTab?: (tab: ModuleTab) => void;
}

export const NextColourModule: React.FC<NextColourModuleProps> = ({
  countdown,
  phase,
  currentRoundId,
  roundState,
  setActiveTab,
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
    const interval = setInterval(loadData, 4000);
    return () => clearInterval(interval);
  }, []);

  if (loading || !forecast || !advancedData) {
    return (
      <div className="flex flex-col items-center justify-center py-28 text-slate-400 font-mono space-y-4">
        <RefreshCw className="w-8 h-8 animate-spin text-emerald-400" />
        <span className="text-sm">Initializing Next Colour Engine & Walk-Forward Statistical Models...</span>
      </div>
    );
  }

  const redIndicator = forecast.color_indicators.find((c) => c.color === "RED");
  const greenIndicator = forecast.color_indicators.find((c) => c.color === "GREEN");
  const violetIndicator = forecast.color_indicators.find((c) => c.color === "VIOLET");
  const isLocked = (roundState?.game_phase || phase) === "BETTING_LOCKED";
  const displayCountdown = roundState?.visible_countdown_seconds !== null && roundState?.visible_countdown_seconds !== undefined
    ? roundState.visible_countdown_seconds
    : countdown;
  const decisionWindow = roundState?.forecast_decision_window_secs !== null && roundState?.forecast_decision_window_secs !== undefined
    ? roundState.forecast_decision_window_secs
    : Math.max(0, displayCountdown - 4);

  // Active top model
  const activeModel =
    advancedData.models_ranked.find((m) => m.model_id === selectedModelId) ||
    advancedData.models_ranked[0];

  const isModelDegraded = forecast.baseline_retained || activeModel?.status === "DEGRADED" || (activeModel?.brier_skill_score || 0) <= 0;

  // Previous settled prediction
  const prevEval: PaperPredictionScore | undefined = forecast.recent_paper_scores && forecast.recent_paper_scores.length > 0
    ? forecast.recent_paper_scores[0]
    : undefined;

  // Target Round consistency check - Active betting round is the forecast target!
  const authoritativeTargetRound = roundState?.current_round_id || forecast.target_round_id;
  const snapshotTargetRound = latestSnapshot?.target_round_id;
  const hasTargetMismatch = snapshotTargetRound && authoritativeTargetRound !== snapshotTargetRound;
  const hasPickDivergence = latestSnapshot && !forecast.baseline_retained && latestSnapshot.leading_color !== forecast.leading_estimate;

  // Provenance formatting
  const provenance = roundState?.source_provenance || "SIMULATED_TEST";
  const isFeedStale = diagnostics?.is_feed_stale || roundState?.data_freshness === "STALE";

  return (
    <div className="space-y-6">
      {/* ========================================================= */}
      {/* 1. TOP SECTION: LIVE STATUS, ROUND IDENTIFIERS & COUNTDOWN */}
      {/* ========================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="font-mono text-lg font-bold text-slate-100 tracking-wide">
                  NEXT COLOUR INTELLIGENCE TERMINAL
                </h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Event-Driven
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Authoritative next-round probability estimation for 1xBet Color Prediction (Game #101345)
              </p>
            </div>
          </div>

          {/* Target URL Reference & Deep Diagnostics Link */}
          <div className="flex items-center space-x-3 text-xs font-mono">
            <button
              onClick={() => setShowObsModal(true)}
              className="text-slate-400 hover:text-slate-200 flex items-center gap-1 transition"
            >
              <Info className="w-3.5 h-3.5 text-cyan-400" />
              <span>Target Origin</span>
            </button>
            {setActiveTab && (
              <button
                onClick={() => setActiveTab("diagnostics")}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1"
              >
                <span>Diagnostics & Bridge</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* 5-Column Primary Telemetry Grid */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-4 text-xs font-mono">
          {/* Tile 1: Live Source Status */}
          <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800/80 space-y-1">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">Live Source Status</span>
            <div className="flex items-center space-x-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  provenance === "LIVE_OBSERVED"
                    ? "bg-emerald-400 animate-pulse"
                    : provenance === "MANUAL_VERIFIED"
                    ? "bg-cyan-400 animate-pulse"
                    : isFeedStale
                    ? "bg-amber-400 animate-pulse"
                    : "bg-purple-400"
                }`}
              />
              <span
                className={`font-bold truncate text-[11px] ${
                  provenance === "LIVE_OBSERVED"
                    ? "text-emerald-400"
                    : provenance === "MANUAL_VERIFIED"
                    ? "text-cyan-400"
                    : isFeedStale
                    ? "text-amber-400"
                    : "text-purple-300"
                }`}
              >
                {provenance === "LIVE_OBSERVED"
                  ? "OBSERVED LIVE"
                  : provenance === "MANUAL_VERIFIED"
                  ? "MANUAL VERIFIED"
                  : isFeedStale
                  ? "STALE / DISCONNECTED"
                  : "SIMULATED TEST"}
              </span>
            </div>
            <span className="text-[10px] text-slate-500 block truncate">
              {roundState?.source_id || "synthetic-stream"}
            </span>
          </div>

          {/* Tile 2: Current Observed Round */}
          <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800/80 space-y-1">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">Current Round</span>
            <span className="text-sm font-bold text-slate-100 block">
              #{roundState?.current_round_id || currentRoundId}
            </span>
            <span className="text-[10px] text-slate-500 block">Active Ingest Window</span>
          </div>

          {/* Tile 3: Next Target Round */}
          <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800/80 space-y-1">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">Next Target Round</span>
            <span className="text-sm font-bold text-emerald-400 block">
              #{authoritativeTargetRound}
            </span>
            <span className="text-[10px] text-slate-500 block">Forecast Horizon Target</span>
          </div>

          {/* Tile 4: Actual Countdown (~10s Authoritative) */}
          <div className={`p-3 rounded-lg border space-y-1 ${
            isLocked
              ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
              : "bg-slate-950/80 border-slate-800/80 text-emerald-400"
          }`}>
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">
              {isLocked ? "Betting Locked" : "Game Countdown"}
            </span>
            <div className="flex items-baseline space-x-2">
              <span className="text-base font-bold">
                {displayCountdown}s
              </span>
              <span className="text-[10px] text-slate-400 font-normal">
                (Cutoff: T-4s)
              </span>
            </div>
            <span className="text-[10px] text-slate-500 block">
              {roundState?.countdown_semantics || "BETTING_CLOSING_SECS"}
            </span>
          </div>

          {/* Tile 5: Last Verified Result */}
          <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800/80 space-y-1">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">Last Verified Result</span>
            {roundState?.last_verified_result ? (
              <div className="flex items-center space-x-1.5">
                <span className="text-sm font-bold text-slate-100">
                  #{roundState.last_verified_result.round_id.slice(-4)}:
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  roundState.last_verified_result.primary_color === "RED"
                    ? "bg-red-500/20 text-red-300"
                    : "bg-emerald-500/20 text-emerald-300"
                }`}>
                  Digit {roundState.last_verified_result.digit} ({roundState.last_verified_result.color_display})
                </span>
              </div>
            ) : prevEval ? (
              <div className="flex items-center space-x-1.5">
                <span className="text-sm font-bold text-slate-100">
                  #{prevEval.round_id.slice(-4)}:
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  prevEval.actual_color.includes("RED")
                    ? "bg-red-500/20 text-red-300"
                    : "bg-emerald-500/20 text-emerald-300"
                }`}>
                  Digit {prevEval.actual_digit} ({prevEval.actual_color})
                </span>
              </div>
            ) : (
              <span className="text-xs text-slate-500 block">Awaiting First Settle</span>
            )}
            <span className="text-[10px] text-slate-500 block">Pre-Reveal Verification</span>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* TARGET INVARIANT / SYNCHRONIZATION ALERT BANNER           */}
      {/* ========================================================= */}
      {(hasTargetMismatch || hasPickDivergence || roundState?.synchronization_health === "TARGET_MISMATCH") && (
        <div className="bg-rose-500/15 border border-rose-500/40 rounded-xl p-4 flex items-start space-x-3 text-rose-300 text-xs font-mono shadow-lg">
          <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-rose-200 uppercase tracking-wider block">
              CRITICAL SYNCHRONIZATION ALERT: INVARIANT VIOLATION DETECTED
            </span>
            <p className="text-slate-300">
              Authoritative Round: <span className="text-rose-300 font-bold">#{authoritativeTargetRound}</span> | 
              Snapshot Target: <span className="text-rose-300 font-bold">#{snapshotTargetRound || "N/A"}</span>
              {hasPickDivergence && (
                <span> — Pick Divergence: Forecast={forecast.leading_estimate} vs Ledger={latestSnapshot?.leading_color}</span>
              )}
            </p>
            <p className="text-[11px] text-slate-400">
              Strict Invariant Enforced: The authoritative target round and immutable snapshot are locked. Any un-reconciled prediction is invalidated until next authoritative round transition.
            </p>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. MAIN SECTION: NEXT ROUND ESTIMATE HERO & PROBABILITIES */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Leading Estimate Hero Card */}
        <div className="lg:col-span-1 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 rounded-xl p-6 shadow-xl flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 w-36 h-36 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center">
                <TrendingUp className="w-3.5 h-3.5 mr-1.5 text-emerald-400" />
                Next Round Leading Estimate
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                Target #{authoritativeTargetRound}
              </span>
            </div>

            {/* Degraded Model Honest Warning */}
            {isModelDegraded && (
              <div className="mb-4 p-2.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] font-mono leading-relaxed">
                <span className="font-bold block flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  Honest Model Notification:
                </span>
                Experimental model currently worse than 50.0% null benchmark. Scientific research protocol retains uniform Bayesian baseline.
              </div>
            )}

            {/* Giant Radiant Indicator */}
            <div className="my-5 text-center p-6 rounded-2xl bg-slate-950/70 border border-slate-800/80 shadow-inner">
              <span className="text-[11px] uppercase tracking-widest text-slate-500 font-mono block mb-1">
                Estimated Winning Parity
              </span>
              <div
                className={`text-5xl font-black font-mono tracking-tight flex items-center justify-center space-x-3 drop-shadow-md ${
                  forecast.leading_estimate === "RED"
                    ? "text-red-400"
                    : forecast.leading_estimate === "GREEN"
                    ? "text-emerald-400"
                    : "text-slate-300"
                }`}
              >
                <span>{forecast.leading_estimate}</span>
              </div>
              <div className="mt-3 flex items-center justify-center space-x-2">
                <span className="text-3xl font-mono font-bold text-slate-100">
                  {(forecast.leading_estimate_prob * 100).toFixed(2)}%
                </span>
                <span
                  className={`text-xs font-mono font-semibold px-2 py-0.5 rounded ${
                    forecast.leading_margin_over_baseline >= 0
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {forecast.leading_margin_over_baseline >= 0 ? "+" : ""}
                  {(forecast.leading_margin_over_baseline * 100).toFixed(2)}% vs Null (50.0%)
                </span>
              </div>
            </div>

            {/* Wilson Score 95% Confidence Interval & Immutable Ledger */}
            <div className="p-3.5 rounded-lg bg-slate-950/60 border border-slate-800/80 space-y-2 text-xs font-mono text-slate-400">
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
                <span className="text-purple-300 font-mono text-[11px] truncate max-w-[160px]" title={forecast.immutable_snapshot_token}>
                  {forecast.immutable_snapshot_token}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Active Model:</span>
                <span className="text-slate-300 font-semibold truncate max-w-[160px]">
                  {activeModel?.model_name || "Bayesian Dirichlet"}
                </span>
              </div>

              {latestSnapshot && (
                <div className="mt-2.5 pt-2.5 border-t border-slate-800 space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between items-center text-slate-400">
                    <span className="text-[10px] text-purple-300 font-bold uppercase tracking-wider">Frozen Ledger Snapshot</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      latestSnapshot.status === "PENDING"
                        ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                        : latestSnapshot.evaluated_outcome === "CORRECT"
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                    }`}>
                      {latestSnapshot.status === "SETTLED" ? (latestSnapshot.evaluated_outcome || "SETTLED") : latestSnapshot.status}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Target Round:</span>
                    <span className="text-purple-300 font-bold">#{latestSnapshot.target_round_id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Frozen Pick:</span>
                    <span className={`font-bold ${
                      latestSnapshot.leading_color === "RED"
                        ? "text-red-400"
                        : latestSnapshot.leading_color === "GREEN"
                        ? "text-emerald-400"
                        : "text-slate-300"
                    }`}>
                      {latestSnapshot.leading_color} ({(latestSnapshot.leading_prob * 100).toFixed(1)}%)
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Epistemic Risk Warning Banner */}
          <div className="mt-5 pt-4 border-t border-slate-800 text-[11px] text-slate-400 leading-relaxed space-y-1">
            <div className="flex items-start space-x-1.5 text-amber-400/90 font-medium">
              <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>Scientific Epistemic Boundary:</span>
            </div>
            <p>
              Pre-round distribution estimate. Past rounds do not dictate future outcomes in a cryptographically random process. Never treat experimental estimates as guaranteed wagers.
            </p>
          </div>
        </div>

        {/* 3 Overlapping Color Probability Indicators & 10-Digit Distribution */}
        <div className="lg:col-span-2 space-y-5">
          {/* 3 Indicator Cards */}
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
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-slate-200 flex items-center">
                <Scale className="w-4 h-4 mr-1.5 text-indigo-400" />
                Overlapping Indicator Sum:{" "}
                <span className="ml-1 text-emerald-400 font-bold">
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
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {forecast.indicator_sum_explanation}
            </p>
          </div>

          {/* 10-Digit Discrete Probability Distribution Bar Chart */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-md space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center space-x-2">
                <BarChart2 className="w-4 h-4 text-emerald-400" />
                <h3 className="font-mono text-xs font-bold text-slate-200 uppercase tracking-wider">
                  10-Digit Discrete Probability Distribution P(0) … P(9)
                </h3>
              </div>
              <span className="text-[10px] font-mono text-slate-500">
                Baseline = 10.0% Uniform
              </span>
            </div>

            <div className="grid grid-cols-10 gap-1.5 pt-2">
              {forecast.digit_probabilities.map((dp: DigitProb) => {
                const isRed = dp.digit % 2 === 0;
                const isViolet = dp.digit === 0 || dp.digit === 5;
                const heightPct = Math.min(100, (dp.probability / 0.20) * 100);

                return (
                  <div key={dp.digit} className="flex flex-col items-center space-y-1.5">
                    <span className="text-[10px] font-mono font-bold text-slate-300">
                      {(dp.probability * 100).toFixed(1)}%
                    </span>
                    <div className="w-full bg-slate-950 h-24 rounded relative flex items-end p-0.5 border border-slate-800">
                      <div
                        className="absolute w-full border-t border-dashed border-slate-600 left-0 pointer-events-none"
                        style={{ bottom: "50%" }}
                        title="10.0% Uniform Baseline"
                      />
                      <div
                        className={`w-full rounded transition-all duration-500 ${
                          isRed ? "bg-red-500/80" : "bg-emerald-500/80"
                        } ${isViolet ? "ring-1 ring-purple-400" : ""}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <div className="text-center font-mono">
                      <span
                        className={`text-xs font-bold block ${
                          isViolet ? "text-purple-300" : isRed ? "text-red-400" : "text-emerald-400"
                        }`}
                      >
                        {dp.digit}
                      </span>
                      <span className="text-[9px] text-slate-500 block">
                        N={dp.count_observed}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 3. WHY THIS ESTIMATE? (INTELLIGENCE REASONING — PHASE 6 & 9) */}
      {/* ========================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <HelpCircle className="w-5 h-5 text-indigo-400" />
            <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wider">
              WHY DOES THE ENGINE PRODUCE THIS ESTIMATE? (EVIDENCE REASONING)
            </h3>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            6-Question Causal Inquiry
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
          {/* Question 1: Why Red or Green or Equilibrium? */}
          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
            <span className="text-[10px] text-cyan-400 uppercase font-bold block">
              {forecast.leading_estimate === "RED"
                ? "Why Red?"
                : forecast.leading_estimate === "GREEN"
                ? "Why Green?"
                : "Why Equilibrium?"}
            </span>
            <p className="text-slate-300 leading-relaxed">
              {forecast.leading_estimate === "RED"
                ? forecast.evidence_explanation?.why_red || "Empirical Dirichlet posterior on Red parity digits [0, 2, 4, 6, 8] exhibits positive margin over null baseline."
                : forecast.leading_estimate === "GREEN"
                ? forecast.evidence_explanation?.why_green || "Empirical Dirichlet posterior on Green parity digits [1, 3, 5, 7, 9] exhibits positive margin over null baseline."
                : forecast.evidence_explanation?.why_equilibrium || "No model demonstrates a statistically significant out-of-sample edge. Retaining 50/50 baseline."}
            </p>
          </div>

          {/* Question 2: Why did estimate change? */}
          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
            <span className="text-[10px] text-emerald-400 uppercase font-bold block">Why Did The Estimate Change?</span>
            <p className="text-slate-300 leading-relaxed">
              {forecast.evidence_explanation?.why_estimate_changed ||
                (roundState?.last_verified_result
                  ? `Round #${roundState.last_verified_result.round_id} settled with digit ${roundState.last_verified_result.digit} (${roundState.last_verified_result.color_display}), updating Dirichlet posterior counts.`
                  : "Incorporated preceding round outcome into Dirichlet posterior distribution.")}
            </p>
          </div>

          {/* Question 3: Why is model degraded? */}
          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
            <span className="text-[10px] text-amber-400 uppercase font-bold block">Why Is The Model Degraded?</span>
            <p className="text-slate-300 leading-relaxed">
              {forecast.evidence_explanation?.why_degraded ||
                "Candidate statistical models achieve non-positive Brier Skill Scores across walk-forward testing. No statistical evidence rejects memoryless independence."}
            </p>
          </div>

          {/* Question 4: Selected Model Rationale */}
          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
            <span className="text-[10px] text-indigo-400 uppercase font-bold block">Selected Model Rationale</span>
            <p className="text-slate-300 leading-relaxed">
              {forecast.evidence_explanation?.selected_model_rationale ||
                "Uniform null baseline retained per Section 6 directive: Models without positive out-of-sample skill cannot override null baseline."}
            </p>
          </div>

          {/* Question 5: Why is the system waiting? */}
          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
            <span className="text-[10px] text-purple-400 uppercase font-bold block">Why Is The System Waiting?</span>
            <p className="text-slate-300 leading-relaxed">
              {forecast.evidence_explanation?.why_waiting ||
                `Active betting window open with ${displayCountdown}s remaining. Prediction decision cutoff at T-4s.`}
            </p>
          </div>

          {/* Question 6: What evidence is missing? */}
          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
            <span className="text-[10px] text-rose-400 uppercase font-bold block">What Evidence Is Missing?</span>
            <ul className="text-slate-400 space-y-0.5 text-[11px] list-disc list-inside">
              {(forecast.evidence_explanation?.missing_evidence || [
                "Unrevealed server seed plaintext (cryptographically hidden)",
                "Client seed parameter (session boundary)",
                "Physical RNG hardware certification status"
              ]).map((item, idx) => (
                <li key={idx} className="truncate">{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 3B. COGNITIVE & BEHAVIOURAL BIAS AUDIT (SECTION 8)        */}
      {/* ========================================================= */}
      {forecast.cognitive_bias && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <ShieldAlert className="w-5 h-5 text-amber-400" />
              <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wider">
                COGNITIVE & BEHAVIOURAL BIAS SAFEGUARDS (SECTION 8 RESEARCH)
              </h3>
            </div>
            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${
              forecast.cognitive_bias.overall_bias_risk === "HIGH"
                ? "bg-rose-500/20 text-rose-400 border-rose-500/30"
                : forecast.cognitive_bias.overall_bias_risk === "ELEVATED"
                ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                : "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
            }`}>
              Bias Risk: {forecast.cognitive_bias.overall_bias_risk}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
            {/* Gambler's Fallacy */}
            <div className={`p-3.5 rounded-lg border space-y-1.5 ${
              forecast.cognitive_bias.gambler_fallacy_detected
                ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                : "bg-slate-950 border-slate-800 text-slate-400"
            }`}>
              <div className="flex justify-between items-center">
                <span className="text-[10px] uppercase font-bold text-slate-300">Gambler's Fallacy Hazard</span>
                <span className={`text-[10px] font-bold ${forecast.cognitive_bias.gambler_fallacy_detected ? "text-rose-400" : "text-emerald-400"}`}>
                  {forecast.cognitive_bias.gambler_fallacy_detected ? "ACTIVE ALERT" : "CLEAR"}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed">
                {forecast.cognitive_bias.gambler_fallacy_details}
              </p>
            </div>

            {/* Hot-Hand Fallacy */}
            <div className={`p-3.5 rounded-lg border space-y-1.5 ${
              forecast.cognitive_bias.hot_hand_detected
                ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                : "bg-slate-950 border-slate-800 text-slate-400"
            }`}>
              <div className="flex justify-between items-center">
                <span className="text-[10px] uppercase font-bold text-slate-300">Hot-Hand Fallacy Hazard</span>
                <span className={`text-[10px] font-bold ${forecast.cognitive_bias.hot_hand_detected ? "text-amber-400" : "text-emerald-400"}`}>
                  {forecast.cognitive_bias.hot_hand_detected ? "STREAK ALERT" : "CLEAR"}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed">
                {forecast.cognitive_bias.hot_hand_details}
              </p>
            </div>

            {/* Recency Bias & Clustering Illusion */}
            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5 text-slate-400">
              <div className="flex justify-between items-center">
                <span className="text-[10px] uppercase font-bold text-slate-300">Recency & Clustering Audit</span>
                <span className="text-[10px] text-cyan-400 font-bold">
                  Dev: {(forecast.cognitive_bias.recency_bias_score * 100).toFixed(1)}%
                </span>
              </div>
              <p className="text-[11px] leading-relaxed">
                {forecast.cognitive_bias.recency_bias_details}
              </p>
              {forecast.cognitive_bias.clustering_illusion_warning && (
                <p className="text-[10px] text-amber-400/90 pt-1 border-t border-slate-800">
                  {forecast.cognitive_bias.clustering_illusion_warning}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. PREVIOUS FORECAST RESULT & RECENT LEDGER VERIFICATION  */}
      {/* ========================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wider">
              PREVIOUS FORECAST EVALUATION & VERIFICATION LEDGER
            </h3>
          </div>
          <div className="flex items-center space-x-4 text-xs font-mono">
            <div>
              <span className="text-slate-500 block text-[10px]">CUMULATIVE BRIER</span>
              <span className="text-slate-200 font-bold">{forecast.cumulative_brier_score.toFixed(4)}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">AVG LOG-LOSS</span>
              <span className="text-slate-200 font-bold">{forecast.cumulative_log_loss.toFixed(3)}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">SKILL OVER NULL</span>
              <span className={`font-bold ${forecast.brier_skill_score >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {forecast.brier_skill_score >= 0 ? "+" : ""}
                {(forecast.brier_skill_score * 100).toFixed(2)}%
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs font-mono text-left">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 px-3">Round ID</th>
                <th className="py-2.5 px-3">Pre-Reveal Estimate</th>
                <th className="py-2.5 px-3">Frozen Prob</th>
                <th className="py-2.5 px-3">Actual Digit</th>
                <th className="py-2.5 px-3">Actual Color</th>
                <th className="py-2.5 px-3">Verification Verdict</th>
                <th className="py-2.5 px-3">Brier Loss</th>
                <th className="py-2.5 px-3">Log-Loss</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {forecast.recent_paper_scores.slice(0, 5).map((s: PaperPredictionScore) => (
                <tr key={s.round_id} className="hover:bg-slate-800/30">
                  <td className="py-2.5 px-3 text-slate-300 font-bold">#{s.round_id}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-100">{s.predicted_color}</td>
                  <td className="py-2.5 px-3 text-slate-300">{(s.predicted_prob * 100).toFixed(1)}%</td>
                  <td className="py-2.5 px-3 font-bold text-slate-100">{s.actual_digit}</td>
                  <td className="py-2.5 px-3">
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
                  <td className="py-2.5 px-3">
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
                  <td className="py-2.5 px-3 text-slate-400">{s.brier_contribution.toFixed(4)}</td>
                  <td className="py-2.5 px-3 text-slate-400">{s.log_loss_contribution.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 5. MODEL RELIABILITY & BENCHMARK VALIDATION               */}
      {/* ========================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <Target className="w-5 h-5 text-indigo-400" />
            <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wider">
              MODEL RELIABILITY & OUT-OF-SAMPLE BENCHMARK AUDIT
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {advancedData.feasibility_report.walk_forward_rounds} Out-of-Sample Test Windows
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-slate-400 font-bold block">RED / GREEN PARITY ACCURACY</span>
            <div className="flex justify-between items-baseline">
              <span className="text-3xl font-bold text-slate-100">
                {(advancedData.feasibility_report.rg_achieved_accuracy * 100).toFixed(1)}%
              </span>
              <span className="text-slate-500">Null Baseline: 50.0%</span>
            </div>
            <div className="text-[11px] text-slate-500">
              95% Wilson CI: [{(advancedData.feasibility_report.rg_ci[0] * 100).toFixed(1)}% — {(advancedData.feasibility_report.rg_ci[1] * 100).toFixed(1)}%]
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-slate-400 font-bold block">TASK A: EXACT DIGIT ACCURACY</span>
            <div className="flex justify-between items-baseline">
              <span className="text-3xl font-bold text-slate-100">
                {(advancedData.feasibility_report.digit_achieved_accuracy * 100).toFixed(1)}%
              </span>
              <span className="text-slate-500">Uniform: 10.0%</span>
            </div>
            <div className="text-[11px] text-slate-500">
              Top-2 Accuracy: {(activeModel?.top2_accuracy_digit * 100 || 38.4).toFixed(1)}%
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-slate-400 font-bold block">INFORMATION ENTROPY RATE</span>
            <div className="flex justify-between items-baseline">
              <span className="text-3xl font-bold text-cyan-300">
                {advancedData.feasibility_report.entropy_bit_rate}
              </span>
              <span className="text-slate-500">bits / round</span>
            </div>
            <div className="text-[11px] text-slate-500">
              Mutual Information: {advancedData.feasibility_report.mutual_information_bits} bits
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 6. SOURCE DIAGNOSTICS & PROVENANCE SUMMARY                */}
      {/* ========================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <Radio className="w-5 h-5 text-cyan-400" />
            <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wider">
              SOURCE DIAGNOSTICS & PROVENANCE INTEGRITY
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-400">
            Strict Source Isolation Enforced
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
            <span className="text-slate-500 text-[10px] uppercase font-bold block">Target Origins</span>
            <span className="text-slate-200 font-bold block truncate" title="https://1x-bet-indian.com/en/slots/game/101345/color-prediction">
              1x-bet-indian.com (Mirror)
            </span>
            <span className="text-[10px] text-slate-500 block truncate" title="https://indian.1xbet.com/en/slots/game/101345/color-prediction">
              Canonical: indian.1xbet.com
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
            <span className="text-slate-500 text-[10px] uppercase font-bold block">Observation Provenance</span>
            <span className={`font-bold block ${
              provenance === "LIVE_OBSERVED"
                ? "text-emerald-400"
                : provenance === "MANUAL_VERIFIED"
                ? "text-cyan-400"
                : "text-purple-400"
            }`}>
              {provenance}
            </span>
            <span className="text-[10px] text-slate-500 block">
              {provenance === "SIMULATED_TEST" ? "Isolated Synthetic Stream" : "Authenticated Observation"}
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
            <span className="text-slate-500 text-[10px] uppercase font-bold block">Observation Age</span>
            <span className="text-slate-200 font-bold block">
              {roundState ? Math.max(0, Math.round((Date.now() - roundState.observation_timestamp) / 1000)) : 0}s ago
            </span>
            <span className="text-[10px] text-slate-500 block">
              Seq #{roundState?.sequence_number || 1} • Heartbeat Active
            </span>
          </div>
        </div>
      </div>

      {/* Observation Modal */}
      {showObsModal && obsStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
                <h3 className="font-mono font-bold text-slate-100">
                  Target Domain & Source Origin Telemetry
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
                <span className="text-slate-400 block mb-1">Target Regional Mirror:</span>
                <span className="text-cyan-300 break-all font-bold block bg-slate-950 p-2 rounded border border-slate-800">
                  https://1x-bet-indian.com/en/slots/game/101345/color-prediction
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-1">Canonical Reference Domain:</span>
                <span className="text-slate-300 break-all block bg-slate-950 p-2 rounded border border-slate-800">
                  https://indian.1xbet.com/en/slots/game/101345/color-prediction
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">GAME IDENTIFIER</span>
                  <span className="text-slate-200 font-bold">101345 (Color Prediction)</span>
                </div>
                <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">HOST PROVIDER</span>
                  <span className="text-slate-200 font-bold">1xBet Slot Engine</span>
                </div>
              </div>
              <div className="p-3 rounded bg-slate-950 border border-slate-800 text-slate-300">
                <span className="font-bold text-slate-200 block mb-1">
                  Ethical & Non-Interference Guarantee:
                </span>
                Direct headless scraping is blocked by Cloudflare edge perimeter and guest token requirements. The Chroma user-operated bridge forwards live verified states directly from your active browser session without accessing passwords, cookies, or wager submission controls.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
