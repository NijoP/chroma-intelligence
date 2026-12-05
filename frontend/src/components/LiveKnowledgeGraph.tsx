import React from "react";
import { GitBranch, Activity, Target, AlertTriangle, CheckCircle2 } from "lucide-react";
import { NextColourForecast } from "../types";

interface LiveKnowledgeGraphProps {
  forecast: NextColourForecast;
}

export const LiveKnowledgeGraph: React.FC<LiveKnowledgeGraphProps> = ({ forecast }) => {
  const adaptive = forecast.adaptive_research;
  const redProb = forecast.color_indicators.find((c) => c.color === "RED")?.probability ?? 0.5;
  const greenProb = forecast.color_indicators.find((c) => c.color === "GREEN")?.probability ?? 0.5;
  const violetProb = forecast.color_indicators.find((c) => c.color === "VIOLET")?.probability ?? 0.2;

  const oosAcc = forecast.colour_performance?.overall_accuracy ?? 0.5;
  const dmP = forecast.colour_performance?.dm_p_value ?? 1.0;
  const expected180 = Math.round(oosAcc * 180);
  const gap180 = 120 - expected180;

  const windows = (adaptive?.window_analyses || []).filter((w) => w.window_name !== "Last 5");
  const models = (adaptive?.model_families || []).slice(0, 6);
  const patternStr = forecast.pattern_intelligence?.current_trailing_pattern || "N/A";

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
            <GitBranch className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wider">
              LIVE STATISTICAL KNOWLEDGE GRAPH
            </h2>
            <p className="text-[11px] font-mono text-slate-400">
              Real-time causal graph from {forecast.sample_size_evaluated} verified rounds → Models → Colour Targets
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-2 text-[11px] font-mono">
          <span className="px-2 py-0.5 rounded bg-red-500/10 text-red-300 border border-red-500/20">
            RED Votes: {adaptive?.models_picking_red ?? 0}
          </span>
          <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            GREEN Votes: {adaptive?.models_picking_green ?? 0}
          </span>
        </div>
      </div>

      {/* 3-Layer Knowledge Graph Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch relative">
        {/* Layer 1: Live Evidence & Regime Nodes */}
        <div className="lg:col-span-4 space-y-2.5">
          <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500 font-bold flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <span>1. LIVE EVIDENCE & REGIME NODES</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-950/90 border border-slate-800 space-y-1.5 text-xs font-mono">
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Trailing Pattern</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-bold">{patternStr}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Model Disagreement</span>
              <span className="text-slate-200 font-bold">
                {((adaptive?.model_disagreement_ratio ?? 0) * 100).toFixed(0)}%
              </span>
            </div>
          </div>
          {windows.map((w) => (
            <div
              key={w.window_name}
              className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800/80 text-xs font-mono flex items-center justify-between"
            >
              <div>
                <div className="text-slate-200 font-bold">{w.window_name} (N={w.sample_size})</div>
                <div className="text-[10px] text-slate-400">
                  Streak: {w.current_streak_color} ×{w.current_streak_len} • Cond R {(w.conditional_next_red_prob * 100).toFixed(1)}%
                </div>
              </div>
              <div className="text-right">
                <span className="text-red-400 font-bold">{(w.red_pct * 100).toFixed(1)}% R</span>
                <span className="text-slate-600 mx-1">/</span>
                <span className="text-emerald-400 font-bold">{(w.green_pct * 100).toFixed(1)}% G</span>
              </div>
            </div>
          ))}
        </div>

        {/* Layer 2: Model Inference Nodes */}
        <div className="lg:col-span-4 space-y-2.5">
          <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500 font-bold">
            2. MODEL INFERENCE EDGES (OOS WALK-FORWARD)
          </div>
          <div className="space-y-2">
            {models.map((m) => {
              const isRed = m.leading_pick === "RED";
              return (
                <div
                  key={m.model_id}
                  className={`p-2.5 rounded-lg border text-xs font-mono transition ${
                    m.is_selected
                      ? "bg-cyan-500/10 border-cyan-500/40 shadow-[0_0_12px_rgba(6,182,212,0.12)]"
                      : "bg-slate-950/80 border-slate-800/80"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-100 truncate pr-2">
                      [{m.family_code}] {m.model_name}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        isRed
                          ? "bg-red-500/20 text-red-300 border border-red-500/30"
                          : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      }`}
                    >
                      {m.leading_pick} {((isRed ? m.prob_red : m.prob_green) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                    <span>OOS Acc: {(m.oos_accuracy * 100).toFixed(2)}%</span>
                    <span>Brier: {m.oos_brier.toFixed(5)}</span>
                    <span>{m.is_selected ? "CHAMPION" : m.validation_status}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Layer 3: Target Outcome & 180-Bet Reality Node */}
        <div className="lg:col-span-4 space-y-2.5 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500 font-bold flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-emerald-400" />
              <span>3. COLOUR TARGETS & 180-BET / HR REALITY</span>
            </div>

            {/* RED / GREEN Target Nodes */}
            <div className="grid grid-cols-2 gap-2.5">
              <div
                className={`p-3 rounded-lg border font-mono text-center ${
                  forecast.leading_estimate === "RED"
                    ? "bg-red-500/15 border-red-500/40"
                    : "bg-slate-950/80 border-slate-800"
                }`}
              >
                <div className="text-[10px] text-slate-400">TARGET: RED (0,2,4,6,8)</div>
                <div className="text-2xl font-black text-red-400 mt-1">{(redProb * 100).toFixed(2)}%</div>
              </div>
              <div
                className={`p-3 rounded-lg border font-mono text-center ${
                  forecast.leading_estimate === "GREEN"
                    ? "bg-emerald-500/15 border-emerald-500/40"
                    : "bg-slate-950/80 border-slate-800"
                }`}
              >
                <div className="text-[10px] text-slate-400">TARGET: GREEN (1,3,5,7,9)</div>
                <div className="text-2xl font-black text-emerald-400 mt-1">{(greenProb * 100).toFixed(2)}%</div>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono flex justify-between items-center">
              <span className="text-slate-400">Overlapping Violet (Digits 0, 5)</span>
              <span className="text-purple-300 font-bold">{(violetProb * 100).toFixed(2)}%</span>
            </div>
          </div>

          {/* 180 Bets/Hr Feasibility Reality Box */}
          <div className="p-3.5 rounded-lg bg-slate-950 border border-amber-500/30 space-y-2 text-xs font-mono">
            <div className="flex items-center justify-between">
              <span className="text-amber-300 font-bold flex items-center gap-1.5">
                {gap180 <= 0 ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertTriangle className="w-4 h-4 text-amber-400" />}
                180 BETS / HR TARGET AUDIT
              </span>
              <span className="text-[10px] text-slate-400">p={dmP.toFixed(4)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 rounded bg-slate-900 border border-slate-800">
                <div className="text-slate-500">Required</div>
                <div className="text-slate-100 font-bold">120 / 180 (66.7%)</div>
              </div>
              <div className="p-2 rounded bg-slate-900 border border-slate-800">
                <div className="text-slate-500">Live OOS Expected</div>
                <div className="text-cyan-300 font-bold">
                  ~{expected180} / 180 ({(oosAcc * 100).toFixed(2)}%)
                </div>
              </div>
            </div>
            <div className="text-[10px] text-slate-400 leading-relaxed">
              {gap180 > 0
                ? `Gap: -${gap180} wins/hr vs 50/50 baseline. No causal feature in ${forecast.sample_size_evaluated} live rounds reaches 66.7% over 180 consecutive bets.`
                : "Live OOS accuracy currently meets 120/180 target."}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
