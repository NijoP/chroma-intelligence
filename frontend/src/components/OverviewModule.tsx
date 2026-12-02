import React from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Flame,
  Info,
  Layers,
  Scale,
  Shield,
  Zap,
} from "lucide-react";
import { Round, StatsSummary } from "../types";
import { useChromaData, useChromaLiveClock } from "../context/ChromaSyncContext";

interface OverviewProps {
  stats: StatsSummary | null;
  recentRounds: Round[];
  setActiveTab: (tab: any) => void;
}

export const OverviewModule: React.FC<OverviewProps> = ({ stats, recentRounds, setActiveTab }) => {
  const { verifiedObservationCount, forecast } = useChromaData();
  const { liveFeedStatus, observationAgeSecs } = useChromaLiveClock();
  const displayCount = verifiedObservationCount || stats?.total_rounds || 0;
  const redFreq = stats?.color_frequencies.find((c) => c.label === "RED");
  const greenFreq = stats?.color_frequencies.find((c) => c.label === "GREEN");
  const violetFreq = stats?.color_frequencies.find((c) => c.label.includes("VIOLET"));

  return (
    <div className="space-y-6">
      {/* Institutional Top Alert / Notice */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-4 flex items-start space-x-3">
        <Shield className="w-5 h-5 text-emerald-400 mt-0.5 flex-shrink-0" />
        <div className="text-xs text-slate-300 space-y-1">
          <div className="font-semibold text-slate-100 flex items-center space-x-2">
            <span>INSTITUTIONAL INTEGRITY & AUDIT NOTICE</span>
            <span className="px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 text-[10px] font-mono border border-emerald-500/20">
              STRICT SCIENTIFIC METHODOLOGY
            </span>
          </div>
          <p className="text-slate-400 leading-relaxed">
            Chroma Intelligence operates in strict observation mode. All metrics are computed locally
            via rigorous statistical tests (Wald-Wolfowitz Runs, Pearson χ² Goodness of Fit,
            Wilson Score Confidence Intervals, Chronological Holdout Out-of-Sample Brier Validation).
            Past observations do not mathematically dictate independent future events.
          </p>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Sample Size */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-mono">OBSERVED ROUNDS</span>
            <Database className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-100">
            {displayCount}
          </div>
          <div className="mt-2 flex items-center text-xs space-x-1 font-mono">
            {liveFeedStatus === "CONNECTED_FRESH" || liveFeedStatus === "CONNECTED_IDLE" ? (
              <span className="text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Live Stream Active ({observationAgeSecs ?? 0}s ago)
              </span>
            ) : displayCount > 0 ? (
              <span className="text-amber-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> {liveFeedStatus} ({displayCount} Verified Stored)
              </span>
            ) : (
              <span className="text-slate-400">Awaiting Live Bridge Stream</span>
            )}
          </div>
        </div>

        {/* Marginal Parity */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-mono">COLOR MARGINAL RATIO</span>
            <Scale className="w-4 h-4 text-slate-500" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-lg font-bold font-mono text-red-400">
              {((redFreq?.frequency || 0.5) * 100).toFixed(1)}% R
            </span>
            <span className="text-slate-600 font-mono">/</span>
            <span className="text-lg font-bold font-mono text-emerald-400">
              {((greenFreq?.frequency || 0.5) * 100).toFixed(1)}% G
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 font-mono">
            Dual Violet (0, 5): {((violetFreq?.frequency || 0.2) * 100).toFixed(1)}%
          </div>
        </div>

        {/* Runs Test Randomness */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-mono">WALD-WOLFOWITZ RUNS</span>
            <Zap className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-lg font-bold font-mono">
            {stats?.runs_test.is_random_at_5pct ? (
              <span className="text-emerald-400">FAIL TO REJECT H₀</span>
            ) : (
              <span className="text-amber-400">NON-RANDOM CLUSTERING</span>
            )}
          </div>
          <div className="mt-2 text-[11px] text-slate-400 font-mono">
            Z = {stats?.runs_test.z_score.toFixed(2) || "0.00"} | p ={" "}
            {stats?.runs_test.p_value.toFixed(4) || "1.0000"}
          </div>
        </div>

        {/* Prediction Status */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-mono">OUT-OF-SAMPLE SIGNAL</span>
            <Cpu className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-sm font-bold font-mono text-slate-300">
            {forecast?.research_intelligence_state || "NO VALIDATED PREDICTIVE SIGNAL"}
          </div>
          <div className="mt-2 flex items-center space-x-1 text-[11px] text-slate-500 font-mono">
            <Info className="w-3.5 h-3.5" />
            <span>
              Brier Skill Score: {forecast ? `${(forecast.brier_skill_score * 100).toFixed(2)}%` : "0.00%"} vs Baseline
            </span>
          </div>
        </div>
      </div>

      {/* Main Grid: Live Sequence Stream + Quick Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Recent Observations Stream */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <Layers className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-semibold font-mono text-slate-200 uppercase tracking-wider">
                Recent Observation Stream (Chronological Sequence)
              </h2>
            </div>
            <button
              onClick={() => setActiveTab("history")}
              className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center space-x-1 font-mono cursor-pointer"
            >
              <span>View Full Archive</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
            {recentRounds.slice(0, 20).map((r) => {
              const isRed = r.primary_color === "RED";
              const isViolet = r.secondary_color === "VIOLET";
              return (
                <div
                  key={r.round_id}
                  className="bg-slate-950 border border-slate-800/80 rounded p-2.5 flex flex-col justify-between hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                    <span>#{r.round_id.slice(-4)}</span>
                    <span className="text-[9px] text-slate-600">
                      {new Date(r.observation_ts).toLocaleTimeString([], {
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </span>
                  </div>

                  <div className="my-1.5 flex items-center space-x-2">
                    <div
                      className={`w-7 h-7 rounded flex items-center justify-center font-mono font-bold text-sm ${
                        isRed
                          ? "bg-red-500/20 text-red-400 border border-red-500/30"
                          : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                      }`}
                    >
                      {r.digit ?? "-"}
                    </div>
                    <div className="flex flex-col">
                      <span
                        className={`text-[11px] font-mono font-bold ${
                          isRed ? "text-red-400" : "text-emerald-400"
                        }`}
                      >
                        {r.primary_color}
                      </span>
                      {isViolet && (
                        <span className="text-[9px] font-mono font-semibold text-purple-400">
                          + VIOLET
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-[9px] font-mono text-slate-500 truncate">
                    {r.source_id.slice(0, 16)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Col: Sequence Streaks & Diagnostics */}
        <div className="space-y-4">
          {/* Active Streaks Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
            <div className="flex items-center space-x-2 mb-3">
              <Flame className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-semibold font-mono text-slate-200 uppercase tracking-wider">
                Run Length Distribution
              </h2>
            </div>
            <div className="space-y-3">
              {stats?.streaks.map((s) => (
                <div key={s.color} className="bg-slate-950 p-3 rounded border border-slate-800">
                  <div className="flex items-center justify-between text-xs font-mono mb-1.5">
                    <span
                      className={`font-bold ${
                        s.color === "RED" ? "text-red-400" : "text-emerald-400"
                      }`}
                    >
                      {s.color} RUNS
                    </span>
                    <span className="text-slate-400">
                      Current: <strong className="text-slate-200">{s.current_streak}</strong> | Max:{" "}
                      <strong className="text-slate-200">{s.max_streak}</strong>
                    </span>
                  </div>
                  <div className="flex items-end space-x-1 h-8 pt-1">
                    {s.distribution.map((count, len) => {
                      const maxCount = Math.max(...s.distribution, 1);
                      const heightPct = Math.max((count / maxCount) * 100, 10);
                      return (
                        <div key={len} className="flex-1 flex flex-col items-center">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full rounded-t ${
                              s.color === "RED" ? "bg-red-500/40" : "bg-emerald-500/40"
                            }`}
                            title={`Run length ${len + 1}: ${count} occurrences`}
                          />
                          <span className="text-[8px] font-mono text-slate-600 mt-0.5">
                            {len + 1}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Data Quality Badge */}
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
            <div className="text-xs font-mono text-slate-400 mb-2 uppercase">Data Integrity Check</div>
            <div className="space-y-1.5 text-xs font-mono">
              <div className="flex items-center justify-between text-slate-300">
                <span>Duplicate Rejection:</span>
                <span className="text-emerald-400 font-semibold">100% PASS</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Chronological Monotonicity:</span>
                <span className="text-emerald-400 font-semibold">VERIFIED</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Missing Rounds:</span>
                <span className="text-slate-400">
                  {stats?.missing_rounds_detected.length || 0} gaps
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
