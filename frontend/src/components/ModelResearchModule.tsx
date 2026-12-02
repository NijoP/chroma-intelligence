import React, { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Award,
  CheckCircle,
  Coins,
  Cpu,
  FlaskConical,
  HelpCircle,
  Info,
  LineChart,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  XCircle,
} from "lucide-react";
import { ModelEvaluation, PaperBet } from "../types";

interface ModelResearchProps {
  models: ModelEvaluation[];
  paperBets: PaperBet[];
}

export const ModelResearchModule: React.FC<ModelResearchProps> = ({ models, paperBets }) => {
  const [selectedModelId, setSelectedModelId] = useState<string>("BASELINE_NULL");

  const selectedModel = models.find((m) => m.model_id === selectedModelId) || models[0];

  const totalPaperBets = paperBets.length;
  const currentBankroll = paperBets.length > 0 ? paperBets[0].bankroll_after : 10000.0;
  const totalPnL = currentBankroll - 10000.0;

  return (
    <div className="space-y-6">
      {/* Mandatory Regulatory & Scientific Banner */}
      <div className="bg-red-950/40 border border-red-500/40 rounded-lg p-4 flex items-start space-x-3">
        <AlertOctagon className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
        <div className="text-xs font-mono space-y-1">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-red-300 uppercase tracking-wider">
              PRIMARY RESEARCH STATUS: NO VALIDATED PREDICTIVE SIGNAL
            </span>
            <span className="px-1.5 py-0.2 rounded bg-red-500/20 text-red-300 text-[10px] border border-red-500/30">
              FAIL-CLOSED SAFETY GATE
            </span>
          </div>
          <p className="text-slate-300 leading-relaxed">
            In accordance with the Master Engineering Specification, no model may be considered
            useful simply because it fits historical results. Every candidate algorithm is tested on
            a strictly chronological holdout split against a theoretical Null Hypothesis baseline.
            Zero models have demonstrated statistically significant positive skill out-of-sample (p ≥ 0.05
            via paired Diebold-Mariano test). Never convert experimental estimates into real-money wagering.
          </p>
        </div>
      </div>

      {/* Model Selection Tabs & Benchmark Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {models.map((m) => {
          const isSelected = selectedModelId === m.model_id;
          const isBaseline = m.is_baseline;

          return (
            <div
              key={m.model_id}
              onClick={() => setSelectedModelId(m.model_id)}
              className={`p-4 rounded-lg border cursor-pointer transition-all ${
                isSelected
                  ? "bg-slate-850 border-emerald-500 shadow-lg"
                  : "bg-slate-900 border-slate-800 hover:border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between text-xs font-mono mb-2">
                <span className="text-slate-400 font-bold uppercase truncate max-w-[170px]">
                  {m.model_id}
                </span>
                {isBaseline ? (
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] border border-slate-700">
                    NULL BENCHMARK
                  </span>
                ) : (
                  <span className={`px-1.5 py-0.5 rounded text-[10px] border ${
                    m.validation_state === "EXPERIMENTALLY_VALIDATED"
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                      : "bg-red-500/10 text-red-400 border-red-500/20"
                  }`}>
                    {m.validation_state === "EXPERIMENTALLY_VALIDATED"
                      ? "VALIDATED"
                      : m.validation_state === "UNDERPERFORMING_BASELINE"
                      ? "DEGRADED"
                      : "UNVALIDATED"}
                  </span>
                )}
              </div>

              <h4 className="font-mono text-sm font-bold text-slate-100 mb-1">{m.model_name}</h4>
              <p className="text-[11px] text-slate-400 line-clamp-2 mb-3">{m.description}</p>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono pt-2 border-t border-slate-800">
                <div>
                  <span className="text-slate-500">OOS Brier:</span>{" "}
                  <strong className="text-slate-200">{m.out_of_sample_brier.toFixed(4)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Skill Score:</span>{" "}
                  <strong
                    className={
                      m.brier_skill_score > 0
                        ? "text-emerald-400"
                        : m.brier_skill_score < 0
                        ? "text-red-400"
                        : "text-slate-400"
                    }
                  >
                    {m.brier_skill_score.toFixed(3)}
                  </strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Deep-Dive Evaluation Panel for Selected Model */}
      {selectedModel && (
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center space-x-2">
                <FlaskConical className="w-5 h-5 text-emerald-400" />
                <h3 className="font-mono text-base font-bold text-slate-100">
                  {selectedModel.model_name}
                </h3>
              </div>
              <p className="text-xs font-mono text-slate-400 mt-1">{selectedModel.description}</p>
            </div>

            <div className="flex items-center space-x-2 text-xs font-mono">
              <span className="text-slate-400">Chronological Split:</span>
              <span className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-200">
                Train: {selectedModel.train_size} | Holdout Test: {selectedModel.test_size}
              </span>
            </div>
          </div>

          {/* Metric Comparison Table */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-mono">
            <div className="bg-slate-950 p-3.5 rounded border border-slate-800">
              <span className="text-slate-500 text-[10px]">OUT-OF-SAMPLE BRIER SCORE</span>
              <div className="text-xl font-bold text-slate-100 mt-1">
                {selectedModel.out_of_sample_brier.toFixed(4)}
              </div>
              <span className="text-[10px] text-slate-400">
                Baseline: {selectedModel.baseline_oos_brier.toFixed(4)}
              </span>
            </div>

            <div className="bg-slate-950 p-3.5 rounded border border-slate-800">
              <span className="text-slate-500 text-[10px]">MULTICLASS LOG-LOSS</span>
              <div className="text-xl font-bold text-slate-100 mt-1">
                {selectedModel.out_of_sample_log_loss.toFixed(4)}
              </div>
              <span className="text-[10px] text-slate-400">Cross-Entropy Loss</span>
            </div>

            <div className="bg-slate-950 p-3.5 rounded border border-slate-800">
              <span className="text-slate-500 text-[10px]">BRIER SKILL SCORE (BSS)</span>
              <div
                className={`text-xl font-bold mt-1 ${
                  selectedModel.brier_skill_score > 0
                    ? "text-emerald-400"
                    : selectedModel.brier_skill_score < 0
                    ? "text-red-400"
                    : "text-slate-300"
                }`}
              >
                {selectedModel.brier_skill_score.toFixed(4)}
              </div>
              <span className="text-[10px] text-slate-400">Requires BSS &gt; 0 for Edge</span>
            </div>

            <div className="bg-slate-950 p-3.5 rounded border border-slate-800">
              <span className="text-slate-500 text-[10px]">P-VALUE VS BASELINE</span>
              <div className="text-xl font-bold text-amber-400 mt-1">
                p = {selectedModel.p_value_vs_baseline.toFixed(3)}
              </div>
              <span className="text-[10px] text-slate-400">
                {selectedModel.p_value_vs_baseline >= 0.05
                  ? "Statistically Insignificant"
                  : "Statistically Significant"}
              </span>
            </div>
          </div>

          {/* Model Estimate vs Baseline Null Prior Panel */}
          {selectedModel.current_prediction && (
            <div className="bg-slate-950 border border-slate-800 rounded p-4">
              <div className="text-xs font-mono font-bold text-slate-200 mb-3 flex items-center justify-between">
                <span>Next Round (# {selectedModel.current_prediction.target_round_id}) Experimental Probabilities</span>
                <span className="text-slate-500 font-normal">Theoretical Fair Odds</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
                <div className="bg-slate-900 p-3 rounded border border-slate-800">
                  <div className="flex items-center justify-between text-red-400 mb-1">
                    <span className="font-bold">RED PROBABILITY</span>
                    <span>
                      {(selectedModel.current_prediction.prob_red * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Baseline: {(selectedModel.current_prediction.baseline_prob_red * 100).toFixed(1)}% | Fair Odds: 2.22x
                  </div>
                </div>

                <div className="bg-slate-900 p-3 rounded border border-slate-800">
                  <div className="flex items-center justify-between text-emerald-400 mb-1">
                    <span className="font-bold">GREEN PROBABILITY</span>
                    <span>
                      {(selectedModel.current_prediction.prob_green * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Baseline: {(selectedModel.current_prediction.baseline_prob_green * 100).toFixed(1)}% | Fair Odds: 2.22x
                  </div>
                </div>

                <div className="bg-slate-900 p-3 rounded border border-slate-800">
                  <div className="flex items-center justify-between text-purple-400 mb-1">
                    <span className="font-bold">VIOLET PROBABILITY</span>
                    <span>
                      {(selectedModel.current_prediction.prob_violet * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Baseline: {(selectedModel.current_prediction.baseline_prob_violet * 100).toFixed(1)}% | Fair Odds: 5.00x
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Reliability Diagram / Calibration Curve Data */}
          <div>
            <h4 className="text-xs font-mono font-bold text-slate-200 uppercase mb-3">
              Reliability Calibration Curve (Predicted Avg vs Observed Frequency)
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs font-mono">
              {selectedModel.calibration.map((bin) => (
                <div key={bin.bin_name} className="bg-slate-950 p-2.5 rounded border border-slate-800">
                  <div className="text-slate-500 text-[10px]">{bin.bin_name}</div>
                  <div className="text-slate-200 font-bold mt-1">
                    {(bin.observed_freq * 100).toFixed(1)}% Obs
                  </div>
                  <div className="text-slate-500 text-[10px]">
                    {(bin.predicted_avg * 100).toFixed(1)}% Pred (N={bin.count})
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Paper-Only Simulation Bankroll & Performance Ledger */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
          <div className="flex items-center space-x-2">
            <Coins className="w-4 h-4 text-amber-400" />
            <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wider">
              Paper Simulation Ledger (Zero Real-Money Risk)
            </h3>
          </div>
          <div className="text-xs font-mono text-slate-400">
            Total Paper Bets: <strong className="text-slate-200">{totalPaperBets}</strong> | PnL:{" "}
            <strong className={totalPnL >= 0 ? "text-emerald-400" : "text-red-400"}>
              ₹{totalPnL.toFixed(2)}
            </strong>
          </div>
        </div>

        {paperBets.length === 0 ? (
          <div className="text-center py-6 text-xs font-mono text-slate-500">
            No paper bets placed yet. Use the Live Monitor module to log hypothetical simulation stakes.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead className="bg-slate-950 text-slate-400 uppercase">
                <tr>
                  <th className="py-2.5 px-3">Round ID</th>
                  <th className="py-2.5 px-3">Model</th>
                  <th className="py-2.5 px-3">Target</th>
                  <th className="py-2.5 px-3">Stake</th>
                  <th className="py-2.5 px-3">Odds</th>
                  <th className="py-2.5 px-3">Outcome</th>
                  <th className="py-2.5 px-3">PnL</th>
                  <th className="py-2.5 px-3 text-right">Bankroll After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {paperBets.slice(0, 8).map((b) => (
                  <tr key={b.id} className="hover:bg-slate-950/40">
                    <td className="py-2.5 px-3 text-slate-300">#{b.round_id}</td>
                    <td className="py-2.5 px-3 text-slate-400">{b.model_name}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-200">{b.bet_target}</td>
                    <td className="py-2.5 px-3 text-slate-300">₹{b.stake_amount.toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-slate-400">{b.odds.toFixed(2)}x</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          b.outcome === "WON"
                            ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                            : b.outcome === "LOST"
                            ? "bg-red-500/20 text-red-400 border border-red-500/30"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {b.outcome}
                      </span>
                    </td>
                    <td
                      className={`py-2.5 px-3 font-bold ${
                        b.pnl > 0 ? "text-emerald-400" : b.pnl < 0 ? "text-red-400" : "text-slate-400"
                      }`}
                    >
                      {b.pnl > 0 ? `+₹${b.pnl.toFixed(2)}` : `₹${b.pnl.toFixed(2)}`}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-200 font-semibold">
                      ₹{b.bankroll_after.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
