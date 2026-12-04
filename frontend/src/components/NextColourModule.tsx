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
  CompatibleDigitCandidate,
  DigitProb,
  GameRoundState,
  ModelAuditResult,
  ModuleTab,
  PaperPredictionScore,
} from "../types";
import { useChromaData, useChromaLiveClock } from "../context/ChromaSyncContext";
import { NextColourResearchPanels } from "./NextColourResearchPanels";
import { LiveKnowledgeGraph } from "./LiveKnowledgeGraph";

interface NextColourModuleProps {
  countdown: number | null;
  phase: string;
  currentRoundId: string;
  roundState?: GameRoundState | null;
  setActiveTab?: (tab: ModuleTab) => void;
}

export const NextColourModule: React.FC<NextColourModuleProps> = ({
  countdown,
  phase,
  currentRoundId,
  roundState: propRoundState,
  setActiveTab,
}) => {
  const {
    forecast,
    obsStatus,
    advancedData,
    diagnostics,
    latestSnapshot,
    verifiedObservationCount,
    initialLoading,
    lastDataSyncTs,
  } = useChromaData();
  const {
    roundState: liveRoundState,
    liveFeedStatus,
    synchronizedCountdown,
    observationAgeSecs,
  } = useChromaLiveClock();

  const roundState = liveRoundState || propRoundState || null;
  const [selectedModelId, setSelectedModelId] = useState<string>("");
  const [showObsModal, setShowObsModal] = useState(false);

  useEffect(() => {
    if (advancedData && advancedData.models_ranked.length > 0 && !selectedModelId) {
      setSelectedModelId(advancedData.models_ranked[0].model_id);
    }
  }, [advancedData, selectedModelId]);

  if ((initialLoading && !forecast) || !forecast || !advancedData) {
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
  const effectiveCountdown = synchronizedCountdown !== null ? synchronizedCountdown : countdown;
  const currentPhase = roundState?.game_phase || phase;
  const isLocked =
    currentPhase === "BETTING_LOCKED" ||
    currentPhase === "AWAITING_LIVE_SETTLEMENT" ||
    currentPhase === "ROUND_SETTLED" ||
    (effectiveCountdown !== null && effectiveCountdown !== undefined && effectiveCountdown <= 4);
  const isLiveConnected = liveFeedStatus === "CONNECTED_FRESH" || liveFeedStatus === "CONNECTED_IDLE";
  const isSourceUnverified = liveFeedStatus === "SOURCE_NOT_VERIFIED";
  const liveCount = verifiedObservationCount || forecast.sample_size_evaluated || obsStatus?.total_rounds_ingested || 0;
  const hasHistoricalArchive = liveCount > 0 && forecast.data_source === "LIVE_WEB_OBSERVED";
  const isArchiveFallback = hasHistoricalArchive && !isLiveConnected && !isSourceUnverified;
  const isNoLiveData =
    !hasHistoricalArchive &&
    (liveFeedStatus === "NO_LIVE_DATA" || forecast.data_source === "NO_LIVE_DATA");
  const isFeedStale = liveFeedStatus === "STALE" || liveFeedStatus === "DISCONNECTED";
  const isInsufficientData = (isLiveConnected || isArchiveFallback) && liveCount < 10;

  const displayCountdown =
    isLiveConnected && effectiveCountdown !== null && effectiveCountdown !== undefined && !isNoLiveData
      ? effectiveCountdown
      : null;
  const decisionWindow =
    displayCountdown !== null ? Math.max(0, displayCountdown - 4) : null;

  // Active top model
  const activeModel =
    advancedData.models_ranked.find((m) => m.model_id === selectedModelId) ||
    advancedData.models_ranked[0];

  const isModelDegraded = forecast.baseline_retained || activeModel?.status === "DEGRADED" || (activeModel?.brier_skill_score || 0) <= 0;

  // Previous settled prediction
  const prevEval: PaperPredictionScore | undefined = forecast.recent_paper_scores && forecast.recent_paper_scores.length > 0
    ? forecast.recent_paper_scores[0]
    : undefined;

  // Target Round & Snapshot ID consistency check - Active betting round is the forecast target!
  const authoritativeTargetRound = roundState?.current_round_id || forecast.target_round_id;
  const isRealRoundId = Boolean(authoritativeTargetRound && authoritativeTargetRound !== "AWAITING_LIVE_STREAM" && authoritativeTargetRound !== "AWAITING_TARGET");
  const snapshotTargetRound = latestSnapshot?.target_round_id;
  const hasTargetMismatch = !isNoLiveData && snapshotTargetRound && isRealRoundId && authoritativeTargetRound !== snapshotTargetRound;
  const hasSnapshotIdMismatch = !isNoLiveData && latestSnapshot && forecast.immutable_snapshot_token && !forecast.immutable_snapshot_token.startsWith("NO_SNAPSHOT_") && latestSnapshot.id !== forecast.immutable_snapshot_token;
  const hasPickDivergence = !isNoLiveData && latestSnapshot && !forecast.baseline_retained && latestSnapshot.leading_color !== forecast.leading_estimate;

  // Provenance formatting
  const provenance = roundState?.source_provenance || "NO_LIVE_DATA";

  const effectiveModelName =
    forecast.selected_model_name || activeModel?.model_name || "Ensemble Mixture (Stacking)";
  const effectiveDataSource =
    forecast.data_source ||
    (roundState?.source_provenance === "LIVE_WEB_OBSERVED" || roundState?.source_provenance === "LIVE_OBSERVED"
      ? "LIVE_WEB_OBSERVED"
      : roundState?.source_provenance === "MANUALLY_IMPORTED" || roundState?.source_provenance === "MANUAL_VERIFIED"
      ? "MANUALLY_IMPORTED"
      : "NO_LIVE_DATA");
  const effectiveConfidence =
    forecast.confidence_label ||
    (forecast.baseline_retained
      ? "No established edge (50/50 Baseline)"
      : `95% Wilson CI: [${((redIndicator?.ci_lower || 0.45) * 100).toFixed(1)}% - ${(
          (redIndicator?.ci_upper || 0.55) * 100
        ).toFixed(1)}%]`);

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
                  isLiveConnected
                    ? "bg-emerald-400 animate-pulse"
                    : isSourceUnverified
                    ? "bg-amber-400 animate-pulse"
                    : isFeedStale
                    ? "bg-amber-400 animate-pulse"
                    : roundState?.source_provenance === "MANUALLY_IMPORTED" || roundState?.source_provenance === "MANUAL_VERIFIED"
                    ? "bg-cyan-400 animate-pulse"
                    : "bg-slate-500"
                }`}
              />
              <span
                className={`font-bold truncate text-[11px] ${
                  isLiveConnected
                    ? "text-emerald-400"
                    : isSourceUnverified
                    ? "text-amber-400"
                    : isFeedStale
                    ? "text-amber-400"
                    : roundState?.source_provenance === "MANUALLY_IMPORTED" || roundState?.source_provenance === "MANUAL_VERIFIED"
                    ? "text-cyan-400"
                    : "text-slate-400"
                }`}
              >
                {isLiveConnected
                  ? `LIVE (${liveFeedStatus})`
                  : isSourceUnverified
                  ? "SOURCE_NOT_VERIFIED"
                  : isArchiveFallback
                  ? "HISTORICAL_ARCHIVE"
                  : isFeedStale
                  ? liveFeedStatus
                  : roundState?.source_provenance === "MANUALLY_IMPORTED" || roundState?.source_provenance === "MANUAL_VERIFIED"
                  ? "MANUALLY_IMPORTED"
                  : "NO_LIVE_DATA"}
              </span>
            </div>
            <span className="text-[10px] text-slate-500 block truncate">
              {isLiveConnected
                ? `1xbet-live-bridge (${observationAgeSecs ?? 0}s ago)`
                : isArchiveFallback
                ? `Feed paused • ${liveCount} verified • Synced ${lastDataSyncTs ? new Date(lastDataSyncTs).toLocaleTimeString() : "--"}`
                : roundState?.source_id || "Awaiting Live Observer"}
            </span>
          </div>

          {/* Tile 2: Current Observed Round (Forecast Target) */}
          <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800/80 space-y-1">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">Active Target Round</span>
            <span className="text-sm font-bold text-emerald-400 block">
              {isRealRoundId && !isNoLiveData ? `#${authoritativeTargetRound}` : "Awaiting Stream"}
            </span>
            <span className="text-[10px] text-slate-500 block">Current Betting / Forecast Target</span>
          </div>

          {/* Tile 3: Subsequent Round */}
          <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800/80 space-y-1">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">Following Round</span>
            <span className="text-sm font-bold text-slate-100 block">
              {roundState?.next_target_round_id && roundState.next_target_round_id !== "AWAITING_LIVE_STREAM" && !isNoLiveData
                ? `#${roundState.next_target_round_id}`
                : "Awaiting Stream"}
            </span>
            <span className="text-[10px] text-slate-500 block">Next Queue Round</span>
          </div>

          {/* Tile 4: Actual Countdown */}
          <div className={`p-3 rounded-lg border space-y-1 ${
            isLocked
              ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
              : displayCountdown !== null
              ? "bg-slate-950/80 border-slate-800/80 text-emerald-400"
              : "bg-slate-950/80 border-slate-800/80 text-slate-400"
          }`}>
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">
              {isLocked ? "Betting Locked" : "Game Countdown"}
            </span>
            <div className="flex items-baseline space-x-2">
              <span className="text-base font-bold">
                {displayCountdown !== null ? `${displayCountdown}s` : "UNKNOWN"}
              </span>
              <span className="text-[10px] text-slate-400 font-normal">
                {displayCountdown !== null ? "(Cutoff: T-4s)" : "(Unverified Timer)"}
              </span>
            </div>
            <span className="text-[10px] text-slate-500 block">
              {roundState?.countdown_semantics || (displayCountdown !== null ? "BETTING_CLOSING_SECS" : "AWAITING_LIVE_INGEST")}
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
      {(hasTargetMismatch || hasSnapshotIdMismatch || hasPickDivergence || roundState?.synchronization_health === "TARGET_MISMATCH") && (
        <div className="bg-rose-500/15 border border-rose-500/40 rounded-xl p-4 flex items-start space-x-3 text-rose-300 text-xs font-mono shadow-lg">
          <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-rose-200 uppercase tracking-wider block">
              CRITICAL SYNCHRONIZATION ALERT: INVARIANT VIOLATION DETECTED
            </span>
            <p className="text-slate-300">
              Authoritative Round: <span className="text-rose-300 font-bold">#{authoritativeTargetRound}</span> | 
              Snapshot Target: <span className="text-rose-300 font-bold">#{snapshotTargetRound || "N/A"}</span>
              {hasSnapshotIdMismatch && (
                <span> — ID Divergence: Forecast={forecast.immutable_snapshot_token} vs Ledger={latestSnapshot?.id}</span>
              )}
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
      {/* 2. PROMINENT RESULT: NEXT ROUND PREDICTION (SECTION 3)   */}
      {/* ========================================================= */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 rounded-2xl p-6 shadow-2xl relative overflow-hidden space-y-6">
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

        {/* Top Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div className="flex items-center space-x-3">
            <span className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <span className="text-xs font-mono font-bold tracking-widest text-slate-400 uppercase block">
                STATISTICAL ESTIMATE & OBSERVATION
              </span>
              <h2 className="text-xl font-mono font-black tracking-tight text-slate-100 uppercase">
                NEXT ROUND PREDICTION
              </h2>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-slate-800 text-slate-200 border border-slate-700 flex items-center gap-1.5">
              <span>TARGET ROUND:</span>
              <span className="text-emerald-400">{authoritativeTargetRound && !isNoLiveData ? `#${authoritativeTargetRound}` : "AWAITING STREAM"}</span>
            </span>

            <span className={`px-3 py-1 rounded-full text-xs font-mono font-bold border flex items-center gap-1.5 ${
              isNoLiveData
                ? "bg-slate-800 text-slate-400 border-slate-700"
                : isLocked
                ? "bg-rose-500/10 text-rose-300 border-rose-500/30"
                : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
            }`}>
              <Clock className="w-3.5 h-3.5" />
              <span>{displayCountdown !== null ? `${displayCountdown}s` : "UNKNOWN"}</span>
              <span className="text-[10px] opacity-75">{isNoLiveData ? "NO LIVE STREAM" : isLocked ? "LOCKED" : displayCountdown !== null ? "OPEN" : "UNVERIFIED TIMER"}</span>
            </span>
          </div>
        </div>

        {/* Previous vs Current Prediction, Probability Shift & Adaptive Reasoning (Panels B & G) */}
        {forecast.previous_prediction_diff && !isNoLiveData && (
          <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800 space-y-3 text-xs font-mono">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <span className="text-[10px] text-slate-500 uppercase block">
                  Previous Prediction (#{forecast.previous_prediction_diff.previous_round_id.slice(-4)})
                </span>
                <span className="font-bold text-slate-200 block">
                  {forecast.previous_prediction_diff.previous_predicted_color} {(forecast.previous_prediction_diff.previous_predicted_prob * 100).toFixed(2)}%
                  {forecast.previous_prediction_diff.previous_predicted_digit !== null && forecast.previous_prediction_diff.previous_predicted_digit !== undefined
                    ? ` • D${forecast.previous_prediction_diff.previous_predicted_digit}`
                    : ""}
                </span>
                <span className="text-[10px] text-slate-400 block">
                  R {((forecast.previous_prediction_diff.previous_red_prob ?? 0.5) * 100).toFixed(2)}% / G {((forecast.previous_prediction_diff.previous_green_prob ?? 0.5) * 100).toFixed(2)}%
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Actual Result</span>
                <span className={`font-bold block ${forecast.previous_prediction_diff.previous_outcome === "CORRECT" ? "text-emerald-400" : "text-rose-400"}`}>
                  D{forecast.previous_prediction_diff.actual_digit} — {forecast.previous_prediction_diff.actual_color} ({forecast.previous_prediction_diff.previous_outcome})
                </span>
                <span className="text-[10px] text-slate-500 block">
                  Last Processed: #{(forecast.last_processed_round_id || forecast.max_observed_round_id || "-").slice(-6)}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase block">
                  Current Prediction (#{forecast.previous_prediction_diff.current_target_round_id.slice(-4)})
                </span>
                <span className="font-bold text-cyan-300 block">
                  {forecast.previous_prediction_diff.current_predicted_color} {(forecast.previous_prediction_diff.current_predicted_prob * 100).toFixed(2)}% • D{forecast.previous_prediction_diff.current_predicted_digit}
                </span>
                <span className="text-[10px] text-slate-400 block">
                  R {((forecast.previous_prediction_diff.current_red_prob ?? 0.5) * 100).toFixed(2)}% / G {((forecast.previous_prediction_diff.current_green_prob ?? 0.5) * 100).toFixed(2)}%
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Probability Shift (R / G)</span>
                <span className={`font-bold block ${forecast.previous_prediction_diff.probability_delta >= 0 ? "text-emerald-400" : "text-amber-400"}`}>
                  ΔR {((forecast.previous_prediction_diff.red_prob_delta ?? 0) * 100) >= 0 ? "+" : ""}{((forecast.previous_prediction_diff.red_prob_delta ?? 0) * 100).toFixed(2)}pp / ΔG {((forecast.previous_prediction_diff.green_prob_delta ?? 0) * 100) >= 0 ? "+" : ""}{((forecast.previous_prediction_diff.green_prob_delta ?? 0) * 100).toFixed(2)}pp
                </span>
                <span className="text-[10px] text-slate-500 block">
                  Digit Engine: {forecast.selected_digit_model_name || "Adaptive"}
                </span>
              </div>
            </div>

            {forecast.adaptive_research && (
              <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                    Why Did Estimate Select {forecast.leading_estimate}? ({forecast.adaptive_research.selected_model_name})
                  </span>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    <span className={`px-2 py-0.5 rounded border font-bold ${
                      forecast.adaptive_research.signal_tier === "VALIDATED_EDGE"
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                        : forecast.adaptive_research.signal_tier === "NEAR_EQUILIBRIUM"
                        ? "bg-slate-800 text-slate-300 border-slate-700"
                        : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                    }`}>
                      {forecast.adaptive_research.signal_tier}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
                      Vote: {forecast.adaptive_research.models_picking_red}R vs {forecast.adaptive_research.models_picking_green}G
                    </span>
                  </div>
                </div>
                <ul className="space-y-0.5 text-[11px] text-slate-300 list-disc list-inside">
                  {forecast.adaptive_research.why_colour_reasons.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Low Walk-Forward Skill / Early Calibration Disclosure */}
        {(isModelDegraded || isInsufficientData) && !isNoLiveData && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs font-mono flex items-start space-x-3">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-bold block uppercase tracking-wider text-[11px]">
                {isInsufficientData
                  ? `Early Calibration Estimate (${liveCount}/10 Rounds) — Directional Pick Active`
                  : "Empirical Directional Pick Active (Low Walk-Forward BSS)"}
              </span>
              <p className="text-slate-300 leading-relaxed text-[11px]">
                {forecast.status_explanation}
              </p>
            </div>
          </div>
        )}

        {/* Central Leading Colour Showcase or Live Status Banner */}
        {isNoLiveData ? (
          <div className="p-8 rounded-2xl bg-slate-950/90 border border-slate-800 text-center space-y-4">
            <div className="inline-flex p-3.5 rounded-xl bg-slate-800/80 text-slate-300">
              <Radio className="w-8 h-8 text-slate-400" />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-mono uppercase tracking-widest text-slate-500 block font-semibold">
                OPERATIONAL OBSERVATION STATUS
              </span>
              <h3 className="text-2xl font-black font-mono text-slate-100">
                NO LIVE DATA — CONNECT AUTHORIZED WEB OBSERVER
              </h3>
            </div>
            <p className="text-xs font-mono text-slate-400 max-w-xl mx-auto leading-relaxed">
              Live probability estimation requires verified real-time round ingest from authorized 1xBet Color Prediction (Game #101345). Autonomous simulation has been permanently removed from production runtime per scientific integrity protocol.
            </p>
            <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono text-slate-300 max-w-md mx-auto flex items-center justify-between">
              <span>Target Origin: <span className="text-emerald-400">indian.1xbet.com / 1x-bet-indian.com</span></span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px]">Game #101345</span>
            </div>
            <p className="text-[11px] font-mono text-slate-500">
              Active prediction pick is suppressed
              {liveCount > 0 && liveCount < 10
                ? ` (${liveCount}/10 live rounds recorded — stay on Color Prediction tab to resume live feed).`
                : `. Theoretical Bayesian null baseline (50/50) displayed below.`}
            </p>
          </div>
        ) : isSourceUnverified ? (
          <div className="p-8 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-center space-y-3">
            <div className="inline-flex p-3 rounded-xl bg-amber-500/20 text-amber-300">
              <ShieldAlert className="w-8 h-8 text-amber-400" />
            </div>
            <h3 className="text-xl font-black font-mono text-amber-200">
              SOURCE NOT VERIFIED — ORIGIN MISMATCH
            </h3>
            <p className="text-xs font-mono text-slate-300 max-w-xl mx-auto leading-relaxed">
              Observation event origin does not match authorized game domains (indian.1xbet.com, 1x-bet-indian.com). Prediction calculations suspended until domain verification is completed.
            </p>
            <span className="text-xs font-mono text-slate-400">
              {roundState?.sync_error_details || "Host verification failed"}
            </span>
          </div>
        ) : (
          <div className="space-y-4">
            {isArchiveFallback && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs font-mono flex flex-wrap items-center justify-between gap-2">
                <span>
                  LIVE BRIDGE PAUSED (last live frame {diagnostics ? `${diagnostics.observation_age_secs.toFixed(0)}s ago` : ">35s ago"}) — Displaying estimates computed from verified Historical Live Archive ({liveCount} rounds stored), not a live streaming round.
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/30">
                  HISTORICAL ARCHIVE MODE
                </span>
              </div>
            )}

            <div className="p-6 sm:p-8 rounded-2xl bg-slate-950/80 border border-slate-800/90 shadow-inner space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center divide-y md:divide-y-0 md:divide-x divide-slate-800/80">
                {/* Primary Colour Estimate */}
                <div className="text-center space-y-2">
                  <span className="text-xs uppercase tracking-widest font-mono text-slate-500 block font-semibold">
                    ROUND DECISION — SELECTED COLOUR
                  </span>
                  <div className="flex items-center justify-center">
                    {forecast.leading_estimate === "RED" ? (
                      <div className="flex items-center space-x-3">
                        <span className="w-4 h-4 rounded-full bg-red-500 shadow-[0_0_20px_rgba(239,68,68,0.7)] animate-pulse" />
                        <span className="text-5xl font-black font-mono tracking-tight text-red-400">
                          RED
                        </span>
                        <span className="text-2xl font-bold font-mono text-slate-200">
                          {((redIndicator?.probability || 0.5) * 100).toFixed(2)}%
                        </span>
                      </div>
                    ) : forecast.leading_estimate === "GREEN" ? (
                      <div className="flex items-center space-x-3">
                        <span className="w-4 h-4 rounded-full bg-emerald-500 shadow-[0_0_20px_rgba(16,185,129,0.7)] animate-pulse" />
                        <span className="text-5xl font-black font-mono tracking-tight text-emerald-400">
                          GREEN
                        </span>
                        <span className="text-2xl font-bold font-mono text-slate-200">
                          {((greenIndicator?.probability || 0.5) * 100).toFixed(2)}%
                        </span>
                      </div>
                    ) : (
                      <span className="text-2xl font-black font-mono text-slate-200">
                        {forecast.leading_estimate}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 block">
                    Model: {forecast.selected_model_name || "Bayesian Dirichlet"} • Snap: {forecast.immutable_snapshot_token.slice(0, 18)}
                  </span>
                  {(() => {
                    const edgeMargin = Math.abs((redIndicator?.probability || 0.5) - 0.5);
                    const dmP = forecast.colour_performance?.dm_p_value ?? 1.0;
                    const highConviction = edgeMargin >= 0.015 && dmP <= 0.05;
                    return (
                      <div className="pt-1 flex justify-center">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border ${
                            highConviction
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                              : "bg-amber-500/10 text-amber-300 border-amber-500/30"
                          }`}
                        >
                          {highConviction
                            ? `HIGH CONVICTION • +${(edgeMargin * 100).toFixed(2)}% EDGE (p=${dmP.toFixed(3)})`
                            : `LOW-EDGE REGIME (${(edgeMargin * 100).toFixed(2)}% edge, p=${dmP.toFixed(3)}) — HOLD / OBSERVE`}
                        </span>
                      </div>
                    );
                  })()}
                </div>

                {/* Primary Exact Digit Estimate */}
                <div className="text-center space-y-2 pt-4 md:pt-0 md:pl-6">
                  <span className="text-xs uppercase tracking-widest font-mono text-slate-500 block font-semibold">
                    SELECTED COMPATIBLE DIGIT ({forecast.leading_estimate})
                  </span>
                  <div className="flex items-center justify-center space-x-4">
                    <span
                      className={`w-14 h-14 rounded-2xl flex items-center justify-center text-4xl font-black font-mono border ${
                        forecast.leading_estimate === "RED"
                          ? "bg-red-500/15 text-red-300 border-red-500/40"
                          : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                      }`}
                    >
                      {forecast.leading_digit ?? "-"}
                    </span>
                    <div className="text-left font-mono">
                      <span className="text-2xl font-bold text-slate-100 block">
                        {((forecast.leading_digit_prob || 0.1) * 100).toFixed(2)}%{" "}
                        <span className="text-xs text-slate-400 font-normal">(10-Digit)</span>
                      </span>
                      <span className="text-xs text-cyan-300 block">
                        {((forecast.leading_digit_conditional_prob || 0.2) * 100).toFixed(1)}% within {forecast.leading_estimate}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 block">
                    Runners-Up: #{forecast.second_best_digit ?? "-"}, #{forecast.third_best_digit ?? "-"} • {new Date(forecast.forecast_ts).toLocaleTimeString()}
                  </span>
                </div>
              </div>

              {/* Recent Live Window & Failure Audit Strip */}
              {forecast.recent_paper_scores && forecast.recent_paper_scores.length > 0 && (() => {
                const recent = forecast.recent_paper_scores;
                const won = recent.filter((s) => s.outcome === "WON").length;
                const lost = recent.length - won;
                const predRed = recent.filter((s) => s.predicted_color === "RED").length;
                const predGreen = recent.length - predRed;
                const missedOnGreen = recent.filter((s) => s.outcome !== "WON" && s.actual_color.includes("GREEN")).length;
                const missedOnRed = lost - missedOnGreen;
                const block9 = recent.slice(0, 9);
                const b9Won = block9.filter((s) => s.outcome === "WON").length;
                const b9Lost = block9.length - b9Won;
                const b9Status =
                  b9Won >= 6
                    ? "TARGET HIT (STOP-WIN)"
                    : b9Lost >= 4
                    ? "BLOCK BUSTED (4+ LOSSES — STOP-LOSS)"
                    : `NEED ${6 - b9Won} MORE IN ${9 - block9.length} LEFT`;
                const curEdge = Math.abs((redIndicator?.probability || 0.5) - 0.5);
                return (
                  <div className="pt-4 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs font-mono">
                    <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
                      <span className="text-[10px] text-slate-500 uppercase font-bold block">RECENT SETTLED ACCURACY</span>
                      <span className="text-slate-100 font-bold block">
                        {won} / {recent.length} Wins ({((won / recent.length) * 100).toFixed(1)}%)
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        OOS Colour Acc: {((forecast.colour_performance?.overall_accuracy || 0.5) * 100).toFixed(2)}%
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
                      <span className="text-[10px] text-slate-500 uppercase font-bold block">PREDICTION MIX (LOCK CHECK)</span>
                      <span className="text-slate-100 font-bold block">
                        <span className="text-red-400">RED {predRed}</span> / <span className="text-emerald-400">GREEN {predGreen}</span>
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        {predGreen === 0 || predRed === 0 ? "Single-side bias detected in window" : "Balanced sequence + regime switching"}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
                      <span className="text-[10px] text-slate-500 uppercase font-bold block">FAILURE AUDIT ({lost} LOSSES)</span>
                      <span className="text-rose-300 font-bold block">
                        Missed on GREEN: {missedOnGreen} • Missed on RED: {missedOnRed}
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        Brier: {(forecast.colour_performance?.brier_score || 0.25).toFixed(5)} (50/50 = 0.25000)
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
                      <span className="text-[10px] text-slate-500 uppercase font-bold block">9-BET TACTICAL BLOCK (6/9)</span>
                      <span className={`font-bold block ${b9Won >= 6 ? "text-emerald-400" : b9Lost >= 4 ? "text-rose-400" : "text-amber-300"}`}>
                        {b9Won}W - {b9Lost}L ({block9.length}/9) • {b9Status}
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        Rule: {curEdge >= 0.015 ? "ENTER (1u Flat)" : "SKIP (<51.5% Edge)"} • No Martingale
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Round Decision Paper Position & Research Status Bar */}
              {forecast.round_decision && (
                <div className="pt-4 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
                  <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">HYPOTHETICAL PAPER ALLOCATION</span>
                    <span className="text-slate-100 font-bold block">
                      ₹{forecast.round_decision.colour_allocation_inr} Colour + ₹{forecast.round_decision.digit_allocation_inr} Digit = ₹{forecast.round_decision.total_allocation_inr}
                    </span>
                    <span className="text-[10px] text-slate-400 block">Paper Bankroll Base: ₹{forecast.round_decision.starting_bankroll_inr}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">PATTERN RESEARCH STATUS</span>
                    <span className="text-amber-300 font-bold block">{forecast.round_decision.pattern_status}</span>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {forecast.round_decision.pattern_flags.map((flg) => (
                        <span key={flg} className="text-[9px] px-1.5 py-0.2 rounded bg-slate-950 border border-slate-800 text-slate-300">
                          {flg}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">POSITION DECISION STATUS</span>
                    <span className={`font-bold block ${
                      forecast.round_decision.position_status === "PAPER_POSITION_AVAILABLE"
                        ? "text-emerald-400"
                        : "text-amber-300"
                    }`}>
                      {isArchiveFallback ? "DATA_STALE (ARCHIVE)" : forecast.round_decision.position_status}
                    </span>
                    <span className="text-[10px] text-slate-400 block line-clamp-2" title={forecast.round_decision.decision_note}>
                      {forecast.round_decision.decision_note}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {!isNoLiveData && <LiveKnowledgeGraph forecast={forecast} />}

        {/* 3 Prominent Colour Probability Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono">
          {/* RED CARD */}
          <div className="bg-slate-950/70 border border-red-500/20 rounded-xl p-4 space-y-3 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-red-400 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                RED
              </span>
              <span className="text-xs text-slate-400">1.96x Payout</span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black text-slate-100">
                {isNoLiveData ? "50.00%" : `${((redIndicator?.probability || 0.5) * 100).toFixed(2)}%`}
              </span>
              <span className="text-xs text-slate-500">{isNoLiveData ? "Theoretical Baseline" : "Null: 50.00%"}</span>
            </div>
            <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
              <div
                className="bg-red-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, (isNoLiveData ? 0.5 : (redIndicator?.probability || 0.5)) * 100)}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-400 flex justify-between pt-1">
              <span>Digits [0, 2, 4, 6, 8]</span>
              <span className="text-slate-300">
                {isNoLiveData ? "Uniform 50.0%" : `95% CI: [${(redIndicator?.ci_lower || 0.45).toFixed(2)} - ${(redIndicator?.ci_upper || 0.55).toFixed(2)}]`}
              </span>
            </div>
          </div>

          {/* GREEN CARD */}
          <div className="bg-slate-950/70 border border-emerald-500/20 rounded-xl p-4 space-y-3 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-emerald-400 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                GREEN
              </span>
              <span className="text-xs text-slate-400">1.96x Payout</span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black text-slate-100">
                {isNoLiveData ? "50.00%" : `${((greenIndicator?.probability || 0.5) * 100).toFixed(2)}%`}
              </span>
              <span className="text-xs text-slate-500">{isNoLiveData ? "Theoretical Baseline" : "Null: 50.00%"}</span>
            </div>
            <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, (isNoLiveData ? 0.5 : (greenIndicator?.probability || 0.5)) * 100)}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-400 flex justify-between pt-1">
              <span>Digits [1, 3, 5, 7, 9]</span>
              <span className="text-slate-300">
                {isNoLiveData ? "Uniform 50.0%" : `95% CI: [${(greenIndicator?.ci_lower || 0.45).toFixed(2)} - ${(greenIndicator?.ci_upper || 0.55).toFixed(2)}]`}
              </span>
            </div>
          </div>

          {/* VIOLET CARD */}
          <div className="bg-slate-950/70 border border-purple-500/20 rounded-xl p-4 space-y-3 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-purple-400 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                VIOLET (DUAL)
              </span>
              <span className="text-xs text-purple-300 font-bold">4.50x Payout</span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black text-slate-100">
                {isNoLiveData ? "20.00%" : `${((violetIndicator?.probability || 0.2) * 100).toFixed(2)}%`}
              </span>
              <span className="text-xs text-slate-500">{isNoLiveData ? "Theoretical Baseline" : "Null: 20.00%"}</span>
            </div>
            <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
              <div
                className="bg-purple-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, (isNoLiveData ? 0.2 : (violetIndicator?.probability || 0.2)) * 100)}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-400 flex justify-between pt-1">
              <span>Digits [0, 5] (Secondary)</span>
              <span className="text-slate-300">
                {isNoLiveData ? "Uniform 20.0%" : `95% CI: [${(violetIndicator?.ci_lower || 0.15).toFixed(2)} - ${(violetIndicator?.ci_upper || 0.25).toFixed(2)}]`}
              </span>
            </div>
          </div>
        </div>

        {/* Overlapping Measure Space Banner */}
        <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs font-mono text-slate-400 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300 flex items-center gap-1.5">
              <span>Overlapping Indicator Sum: 120.0%</span>
              <span className="text-[10px] text-slate-500 font-normal">(Theoretical Baseline: 120.0%)</span>
            </span>
            <span className="text-[10px] text-cyan-400">Overlapping Measure Space</span>
          </div>
          <p className="text-[11px] text-slate-500">
            Overlapping color probabilities sum to 120% because Violet is a secondary indicator occurring simultaneously with Red (on digit 0) and Green (on digit 5). Never normalize Red + Green + Violet to 100%.
          </p>
        </div>

        {/* Metadata Footer Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-800/80 font-mono text-xs">
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">TARGET ROUND</span>
            <span className="font-bold text-emerald-400 text-sm">
              {isRealRoundId && !isNoLiveData ? `#${authoritativeTargetRound}` : "AWAITING STREAM"}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">MODEL</span>
            <span className="font-bold text-slate-200 text-xs truncate block" title={effectiveModelName}>
              {effectiveModelName}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">CONFIDENCE</span>
            <span className="font-bold text-indigo-300 text-xs truncate block" title={effectiveConfidence}>
              {effectiveConfidence}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">DATA SOURCE</span>
            <span className={`font-bold text-xs uppercase px-1.5 py-0.5 rounded inline-block ${
              effectiveDataSource === "LIVE_WEB_OBSERVED" || effectiveDataSource === "VERIFIED"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                : effectiveDataSource === "SOURCE_NOT_VERIFIED"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                : effectiveDataSource === "MANUALLY_IMPORTED" || effectiveDataSource === "IMPORTED"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                : "bg-slate-800 text-slate-300 border border-slate-700"
            }`}>
              {effectiveDataSource}
            </span>
          </div>
        </div>

        {/* Immutable Snapshot Verification Bar */}
        {!isNoLiveData && (
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-slate-400">
            <div className="flex items-center space-x-2">
              <span className="text-[10px] text-purple-400 font-bold uppercase tracking-wider">
                FROZEN SNAPSHOT:
              </span>
              <span className="text-slate-300 font-mono text-[11px] truncate max-w-[240px]" title={latestSnapshot?.id || forecast.immutable_snapshot_token}>
                {latestSnapshot?.id || forecast.immutable_snapshot_token}
              </span>
              {latestSnapshot && (
                <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                  latestSnapshot.status === "PENDING"
                    ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                    : latestSnapshot.evaluated_outcome === "CORRECT"
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                    : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                }`}>
                  {latestSnapshot.status === "SETTLED" ? (latestSnapshot.evaluated_outcome || "SETTLED") : latestSnapshot.status}
                </span>
              )}
            </div>

            {latestSnapshot && (
              <div className="flex items-center space-x-3 text-[11px]">
                <span>Frozen Pick:</span>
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
            )}
          </div>
        )}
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
                (displayCountdown !== null
                  ? `Active betting window open with ${displayCountdown}s remaining. Prediction decision cutoff at T-4s.`
                  : "Awaiting live game countdown observation from authorized browser bridge.")}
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
              Top-2 Accuracy: {activeModel ? `${(activeModel.top2_accuracy_digit * 100).toFixed(1)}%` : "—"}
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
      {/* SECTIONS C, D, E, F & RESEARCH POSITION SIMULATOR        */}
      {/* ========================================================= */}
      <NextColourResearchPanels
        forecast={forecast}
        authoritativeTargetRound={authoritativeTargetRound}
        isArchiveFallback={isArchiveFallback}
      />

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
              provenance === "LIVE_WEB_OBSERVED" || provenance === "LIVE_OBSERVED"
                ? "text-emerald-400"
                : provenance === "SOURCE_NOT_VERIFIED"
                ? "text-amber-400"
                : provenance === "MANUALLY_IMPORTED" || provenance === "MANUAL_VERIFIED"
                ? "text-cyan-400"
                : "text-slate-400"
            }`}>
              {provenance}
            </span>
            <span className="text-[10px] text-slate-500 block">
              {provenance === "LIVE_WEB_OBSERVED"
                ? "Verified 1xBet Live Stream"
                : provenance === "SOURCE_NOT_VERIFIED"
                ? "Rejected Origin"
                : "Awaiting Authorized Bridge"}
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
            <span className="text-slate-500 text-[10px] uppercase font-bold block">Observation Age</span>
            <span className="text-slate-200 font-bold block">
              {roundState && roundState.observation_timestamp > 0
                ? `${Math.max(0, Math.round((Date.now() - roundState.observation_timestamp) / 1000))}s ago`
                : "Awaiting Live Frame"}
            </span>
            <span className="text-[10px] text-slate-500 block">
              Seq #{roundState?.sequence_number || 1} • {isLiveConnected ? "Heartbeat Active" : "Bridge Standby"}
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
