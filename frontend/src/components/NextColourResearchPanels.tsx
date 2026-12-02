import React, { useEffect, useState } from "react";
import {
  BarChart3,
  Calculator,
  GitBranch,
  Hash,
  HelpCircle,
  Target,
} from "lucide-react";
import {
  CompatibleDigitCandidate,
  NextColourForecast,
  PaperPositionSplit,
} from "../types";
import { createPositionSplit, fetchPositionSplits } from "../api";

interface NextColourResearchPanelsProps {
  forecast: NextColourForecast;
  authoritativeTargetRound: string;
  isArchiveFallback: boolean;
}

export const NextColourResearchPanels: React.FC<NextColourResearchPanelsProps> = ({
  forecast,
  authoritativeTargetRound,
  isArchiveFallback,
}) => {
  const [seqWindow, setSeqWindow] = useState<20 | 50 | 100>(20);
  const [splits, setSplits] = useState<PaperPositionSplit[]>([]);
  const [maxDrawdown, setMaxDrawdown] = useState<number>(0);
  const [selectedDigit, setSelectedDigit] = useState<number>(forecast.leading_digit ?? 1);
  const [submittingSplit, setSubmittingSplit] = useState(false);
  const [splitFeedback, setSplitFeedback] = useState<string | null>(null);

  const loadSplits = async () => {
    try {
      const data = await fetchPositionSplits();
      setSplits(data.position_splits || []);
      setMaxDrawdown(data.max_drawdown || 0);
    } catch (_) {}
  };

  useEffect(() => {
    loadSplits();
    const id = setInterval(loadSplits, 5000);
    return () => clearInterval(id);
  }, []);

  const compatList: CompatibleDigitCandidate[] = forecast.compatible_digits || [];
  const allDigits: CompatibleDigitCandidate[] = forecast.all_digits_detailed || [];

  // Keep selected digit compatible with leading colour automatically when colour flips
  useEffect(() => {
    if (compatList.length > 0 && !compatList.some((c) => c.digit === selectedDigit)) {
      setSelectedDigit(compatList[0].digit);
    }
  }, [forecast.leading_estimate, forecast.leading_digit]);

  const handleRecordSplit = async () => {
    const col = forecast.leading_estimate;
    if (col !== "RED" && col !== "GREEN") return;
    setSubmittingSplit(true);
    setSplitFeedback(null);
    try {
      const cand = compatList.find((c) => c.digit === selectedDigit) || compatList[0];
      await createPositionSplit({
        round_id: authoritativeTargetRound || forecast.target_round_id,
        selected_colour: col,
        selected_digit: cand ? cand.digit : selectedDigit,
        colour_stake: 20,
        digit_stake: 10,
        colour_prob_entry: forecast.leading_estimate_prob,
        digit_prob_entry: cand ? cand.probability : forecast.leading_digit_prob ?? 0.1,
        model_version: forecast.selected_model_name || "Bayesian Dirichlet Shrinkage (alpha=5)",
      });
      await loadSplits();
      setSplitFeedback(
        `Recorded paper split: ₹20 on ${col} + ₹10 on Digit ${cand ? cand.digit : selectedDigit} for #${authoritativeTargetRound}`
      );
    } catch (e: any) {
      setSplitFeedback(e.message || "Unable to record paper split");
    } finally {
      setSubmittingSplit(false);
    }
  };

  const cp = forecast.colour_performance;
  const dp = forecast.digit_performance;
  const seq = forecast.sequential_patterns;
  const q8 = forecast.reasoning_8q;

  const seqDigits =
    seqWindow === 20
      ? seq?.last_20_digits || []
      : seqWindow === 50
      ? seq?.last_50_digits || []
      : seq?.last_100_digits || [];

  const settledSplits = splits.filter((s) => s.status === "SETTLED");
  const totalSplitPnL = settledSplits.reduce((acc, s) => acc + s.combined_pnl, 0);
  const currentBankroll = settledSplits[0]?.bankroll_after ?? 10000;

  return (
    <div className="space-y-6">
      {/* ========================================================= */}
      {/* SECTION C: DIGIT INTELLIGENCE & 5 COMPATIBLE CANDIDATES   */}
      {/* ========================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <Hash className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wider">
                SECTION C — CONDITIONAL &amp; FULL 0–9 DIGIT INTELLIGENCE
              </h3>
              <p className="text-[11px] font-mono text-slate-400">
                5 digits compatible with {forecast.leading_estimate} ranked by P(D | C) and Dirichlet-Markov shrinkage
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded text-[11px] font-mono bg-slate-950 border border-slate-800 text-slate-300">
            Top-3 Candidates: #{forecast.leading_digit ?? "-"}, #{forecast.second_best_digit ?? "-"}, #{forecast.third_best_digit ?? "-"}
          </span>
        </div>

        {/* Top 5 Compatible Digits Cards */}
        {compatList.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {compatList.map((cand) => {
              const isBest = cand.rank === 1;
              return (
                <div
                  key={cand.digit}
                  className={`p-3.5 rounded-xl border font-mono space-y-2 ${
                    isBest
                      ? "bg-cyan-500/10 border-cyan-500/40 shadow-md"
                      : "bg-slate-950/70 border-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 font-bold">
                      RANK #{cand.rank}
                    </span>
                    {cand.has_violet && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-bold">
                        +VIOLET
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span
                      className={`text-3xl font-black ${
                        forecast.leading_estimate === "RED" ? "text-red-400" : "text-emerald-400"
                      }`}
                    >
                      {cand.digit}
                    </span>
                    <div className="text-right">
                      <span className="text-sm font-bold text-slate-100 block">
                        {(cand.conditional_prob_given_color * 100).toFixed(1)}%
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        P(d|{forecast.leading_estimate[0]}) • Abs {(cand.probability * 100).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 space-y-0.5 pt-1 border-t border-slate-800/80">
                    <div className="flex justify-between">
                      <span>Hist: {cand.historical_count} ({(cand.historical_freq * 100).toFixed(1)}%)</span>
                      <span>L20: {cand.recent_count_20}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Trans: {cand.transition_count_from_prev}</span>
                      <span>{(cand.transition_prob_from_prev * 100).toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Complete 0-9 Table */}
        {allDigits.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-[11px] border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 uppercase">
                  <th className="py-2 px-2">Digit</th>
                  <th className="py-2 px-2">Rank</th>
                  <th className="py-2 px-2">Obs Count</th>
                  <th className="py-2 px-2">Hist Freq</th>
                  <th className="py-2 px-2">Recent-20</th>
                  <th className="py-2 px-2">Smoothed P(d)</th>
                  <th className="py-2 px-2">P(d | Colour)</th>
                  <th className="py-2 px-2">Prev→d</th>
                  <th className="py-2 px-2">95% Wilson CI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {allDigits.map((d) => {
                  const isCompat = compatList.some((c) => c.digit === d.digit);
                  return (
                    <tr key={d.digit} className={isCompat ? "bg-slate-950/60" : "opacity-75"}>
                      <td className="py-1.5 px-2 font-bold">
                        <span className={d.digit % 2 === 0 ? "text-red-400" : "text-emerald-400"}>
                          {d.digit}
                        </span>
                        {d.has_violet && <span className="text-purple-400 ml-1">+V</span>}
                      </td>
                      <td className="py-1.5 px-2">#{d.rank}</td>
                      <td className="py-1.5 px-2">{d.historical_count}</td>
                      <td className="py-1.5 px-2">{(d.historical_freq * 100).toFixed(1)}%</td>
                      <td className="py-1.5 px-2">{d.recent_count_20} ({(d.recent_freq_20 * 100).toFixed(0)}%)</td>
                      <td className="py-1.5 px-2 font-bold text-slate-100">{(d.probability * 100).toFixed(2)}%</td>
                      <td className="py-1.5 px-2 text-cyan-300">{(d.conditional_prob_given_color * 100).toFixed(1)}%</td>
                      <td className="py-1.5 px-2">
                        {d.transition_count_from_prev} ({(d.transition_prob_from_prev * 100).toFixed(1)}%)
                      </td>
                      <td className="py-1.5 px-2 text-slate-400">
                        [{(d.ci_lower * 100).toFixed(1)}% - {(d.ci_upper * 100).toFixed(1)}%]
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* SECTION D: SEQUENTIAL PATTERN OBSERVATORY                 */}
      {/* ========================================================= */}
      {seq && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <GitBranch className="w-5 h-5 text-purple-400" />
              <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wider">
                SECTION D — SEQUENTIAL PATTERN OBSERVATORY
              </h3>
            </div>
            <div className="flex items-center space-x-1 font-mono text-xs">
              {([20, 50, 100] as const).map((w) => (
                <button
                  key={w}
                  onClick={() => setSeqWindow(w)}
                  className={`px-2.5 py-1 rounded border transition cursor-pointer ${
                    seqWindow === w
                      ? "bg-purple-500/20 text-purple-300 border-purple-500/40 font-bold"
                      : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"
                  }`}
                >
                  Last {w}
                </button>
              ))}
            </div>
          </div>

          {/* Digit Sequence Strip */}
          <div className="flex flex-wrap gap-1.5 p-3 rounded-lg bg-slate-950 border border-slate-800 font-mono">
            {seqDigits.map((d, idx) => {
              const isRed = d % 2 === 0;
              const isV = d === 0 || d === 5;
              return (
                <span
                  key={`${idx}-${d}`}
                  className={`w-7 h-7 rounded flex items-center justify-center text-xs font-bold border ${
                    isRed
                      ? "bg-red-500/15 text-red-300 border-red-500/30"
                      : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  } ${isV ? "ring-1 ring-purple-400" : ""}`}
                >
                  {d}
                </span>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <span className="text-[10px] text-slate-500 uppercase font-bold block">Digit Repeats &amp; ACF</span>
              <span className="text-slate-200 font-bold block">
                Repeats: {seq.consecutive_digit_repeats} (Exp: {seq.expected_digit_repeats.toFixed(1)})
              </span>
              <span className="text-[11px] text-slate-400 block">
                Ljung-Box Q(5): {seq.ljung_box_q.toFixed(2)} (p = {seq.ljung_box_p.toFixed(3)})
              </span>
              <span className="text-[10px] text-slate-500 block">
                ACF[1..5]: {seq.digit_acf_lags.map((v) => v.toFixed(2)).join(", ")}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <span className="text-[10px] text-slate-500 uppercase font-bold block">Change-Point Check</span>
              <span className={`font-bold block ${seq.change_point_detected ? "text-amber-400" : "text-emerald-400"}`}>
                {seq.change_point_detected ? "REGIME SHIFT DETECTED" : "STATIONARY SEQUENCE"}
              </span>
              <span className="text-[11px] text-slate-400 block">
                Half-Split |Z| = {seq.change_point_z.toFixed(3)} (p = {seq.change_point_p.toFixed(3)})
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <span className="text-[10px] text-slate-500 uppercase font-bold block">Top Repeated Transitions</span>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {seq.top_repeated_transitions.slice(0, 6).map((tr, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300"
                    title={`${tr.count}/${tr.total_from_prev} from digit ${tr.prev_digit}`}
                  >
                    {tr.prev_digit}→{tr.next_digit}: {tr.count}/{tr.total_from_prev} ({(tr.conditional_prob * 100).toFixed(0)}%)
                  </span>
                ))}
                {seq.top_repeated_transitions.length === 0 && (
                  <span className="text-slate-500 text-[11px]">No repeated pair with N≥5 support yet.</span>
                )}
              </div>
            </div>
          </div>

          <p className="text-xs font-mono text-slate-300 bg-slate-950/70 p-3 rounded-lg border border-slate-800">
            {seq.statistical_verdict}
          </p>
        </div>
      )}

      {/* ========================================================= */}
      {/* SECTION E: INDEPENDENT COLOUR vs DIGIT ACCURACY           */}
      {/* ========================================================= */}
      {cp && dp && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Independent Colour Metrics */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4 font-mono">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Target className="w-5 h-5 text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                  SECTION E1 — COLOUR ACCURACY (50% BASE)
                </h3>
              </div>
              <span className="text-xs text-slate-400">OOS N={cp.total_evaluated}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 block">OVERALL OOS</span>
                <span className="text-lg font-bold text-slate-100">{(cp.overall_accuracy * 100).toFixed(1)}%</span>
                <span className="text-[10px] text-slate-400 block">{cp.correct}W / {cp.incorrect}L</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 block">ROLLING 20/50/100</span>
                <span className="text-sm font-bold text-emerald-400">
                  {(cp.rolling_20_acc * 100).toFixed(0)}% / {(cp.rolling_50_acc * 100).toFixed(0)}% / {(cp.rolling_100_acc * 100).toFixed(0)}%
                </span>
                <span className="text-[10px] text-slate-500 block">Null: 50.0%</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 block">COLOUR BRIER / BSS</span>
                <span className="text-base font-bold text-slate-100">{cp.brier_score.toFixed(4)}</span>
                <span className={`text-[10px] block ${cp.brier_skill_score > 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  BSS: {(cp.brier_skill_score * 100).toFixed(2)}%
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 block">LOG-LOSS / DM P</span>
                <span className="text-base font-bold text-slate-100">{cp.log_loss.toFixed(4)}</span>
                <span className="text-[10px] text-slate-400 block">
                  DM p = {cp.dm_p_value.toFixed(3)} • Cal MAE {(cp.calibration_error * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          {/* Independent Digit Metrics */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4 font-mono">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <BarChart3 className="w-5 h-5 text-cyan-400" />
                <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                  SECTION E2 — DIGIT ACCURACY (10% BASE)
                </h3>
              </div>
              <span className="text-xs text-slate-400">OOS N={dp.total_evaluated}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 block">TOP-1 EXACT (vs 10%)</span>
                <span className="text-lg font-bold text-slate-100">{(dp.top1_accuracy * 100).toFixed(1)}%</span>
                <span className="text-[10px] text-slate-400 block">{dp.top1_hits}/{dp.total_evaluated}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 block">TOP-2 / TOP-3 (vs 30%)</span>
                <span className="text-sm font-bold text-cyan-400">
                  {(dp.top2_accuracy * 100).toFixed(1)}% / {(dp.top3_accuracy * 100).toFixed(1)}%
                </span>
                <span className="text-[10px] text-slate-500 block">{dp.top3_hits} Top-3 hits</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 block">COND | COLOUR (vs 20%)</span>
                <span className="text-base font-bold text-slate-100">{(dp.conditional_top1_accuracy * 100).toFixed(1)}%</span>
                <span className="text-[10px] text-slate-400 block">{dp.conditional_top1_hits}/{dp.conditional_evaluated}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 block">DIGIT BRIER / LL</span>
                <span className="text-base font-bold text-slate-100">{dp.digit_brier_score.toFixed(4)}</span>
                <span className="text-[10px] text-slate-400 block">
                  LL {dp.digit_log_loss.toFixed(3)} • DM p={dp.dm_p_value.toFixed(3)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* SECTION F: 8-QUESTION MATHEMATICAL REASONING              */}
      {/* ========================================================= */}
      {q8 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <HelpCircle className="w-5 h-5 text-indigo-400" />
              <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wider">
                SECTION F — 8-QUESTION MATHEMATICAL REASONING
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              Non-Arbitrary Quantitative Explanation
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
            {[
              ["1. Why Colour Selected", q8.why_colour_selected],
              ["2. Why Digit Selected", q8.why_digit_selected],
              ["3. Influencing Data", q8.influencing_observations],
              ["4. Sequential Evidence", q8.sequential_evidence],
              ["5. Model Architecture", q8.model_used],
              ["6. Null Baselines", q8.theoretical_baseline],
              ["7. Uncertainty & Intervals", q8.uncertainty_assessment],
              ["8. Out-of-Sample Skill", q8.out_of_sample_skill_summary],
            ].map(([title, body]) => (
              <div key={title} className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                <span className="text-[10px] text-indigo-400 uppercase font-bold block">{title}</span>
                <p className="text-slate-300 leading-relaxed text-[11px]">{body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* SECTION 8: RESEARCH POSITION SIMULATOR (₹20 + ₹10 SPLIT)  */}
      {/* ========================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <Calculator className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                PAPER RESEARCH POSITION SIMULATOR (₹20 COLOUR + ₹10 EXACT DIGIT)
              </h3>
              <p className="text-[11px] text-slate-400">
                Read-only empirical payout simulator • Colour 1.96x (1.47x dual) &amp; Digit 9.0x • Zero auto-betting or stake escalation
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-400">
              Bankroll: <strong className="text-emerald-400">₹{currentBankroll.toFixed(2)}</strong>
            </span>
            <span className="text-slate-400">
              Net PnL:{" "}
              <strong className={totalSplitPnL >= 0 ? "text-emerald-400" : "text-rose-400"}>
                {totalSplitPnL >= 0 ? `+₹${totalSplitPnL.toFixed(2)}` : `-₹${Math.abs(totalSplitPnL).toFixed(2)}`}
              </strong>
            </span>
            <span className="text-slate-400">
              Max DD: <strong className="text-amber-400">₹{maxDrawdown.toFixed(2)}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-950/70 p-4 rounded-xl border border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <span className="text-[10px] text-slate-500 block">PRIMARY (₹20)</span>
              <span
                className={`text-sm font-bold ${
                  forecast.leading_estimate === "RED" ? "text-red-400" : "text-emerald-400"
                }`}
              >
                {forecast.leading_estimate} ({(forecast.leading_estimate_prob * 100).toFixed(1)}%)
              </span>
            </div>

            <span className="text-slate-600">+</span>

            <div>
              <span className="text-[10px] text-slate-500 block">COMPATIBLE DIGIT (₹10)</span>
              <div className="flex items-center gap-1.5 mt-0.5">
                {compatList.map((c) => (
                  <button
                    key={c.digit}
                    onClick={() => setSelectedDigit(c.digit)}
                    className={`px-2.5 py-1 rounded text-xs font-bold border transition cursor-pointer ${
                      selectedDigit === c.digit
                        ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/50"
                        : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
                    }`}
                  >
                    {c.digit} ({(c.conditional_prob_given_color * 100).toFixed(0)}%)
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            onClick={handleRecordSplit}
            disabled={submittingSplit || (forecast.leading_estimate !== "RED" && forecast.leading_estimate !== "GREEN")}
            className="px-4 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold text-xs transition cursor-pointer disabled:opacity-50"
          >
            {submittingSplit
              ? "Recording..."
              : isArchiveFallback
              ? `Log Paper Split (#${authoritativeTargetRound} Archive)`
              : `Log ₹30 Paper Split (#${authoritativeTargetRound})`}
          </button>
        </div>

        {splitFeedback && (
          <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded px-3 py-2">
            {splitFeedback}
          </div>
        )}

        {splits.length > 0 && (
          <div className="overflow-x-auto max-h-56 overflow-y-auto">
            <table className="w-full text-left text-[11px] border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 uppercase">
                  <th className="py-1.5 px-2">Round</th>
                  <th className="py-1.5 px-2">Colour (₹20)</th>
                  <th className="py-1.5 px-2">Digit (₹10)</th>
                  <th className="py-1.5 px-2">Actual</th>
                  <th className="py-1.5 px-2">Colour PnL</th>
                  <th className="py-1.5 px-2">Digit PnL</th>
                  <th className="py-1.5 px-2">Combined</th>
                  <th className="py-1.5 px-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {splits.slice(0, 15).map((s) => (
                  <tr key={s.id}>
                    <td className="py-1.5 px-2">#{s.round_id.slice(-6)}</td>
                    <td className="py-1.5 px-2">
                      {s.selected_colour} ({(s.colour_prob_entry * 100).toFixed(0)}%)
                    </td>
                    <td className="py-1.5 px-2">
                      #{s.selected_digit} ({(s.digit_prob_entry * 100).toFixed(1)}%)
                    </td>
                    <td className="py-1.5 px-2">
                      {s.actual_digit !== null ? `${s.actual_digit} (${s.actual_color})` : "Pending"}
                    </td>
                    <td className={`py-1.5 px-2 ${s.colour_pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {s.colour_pnl >= 0 ? `+₹${s.colour_pnl.toFixed(2)}` : `-₹${Math.abs(s.colour_pnl).toFixed(2)}`}
                    </td>
                    <td className={`py-1.5 px-2 ${s.digit_pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {s.digit_pnl >= 0 ? `+₹${s.digit_pnl.toFixed(2)}` : `-₹${Math.abs(s.digit_pnl).toFixed(2)}`}
                    </td>
                    <td className={`py-1.5 px-2 font-bold ${s.combined_pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {s.combined_pnl >= 0 ? `+₹${s.combined_pnl.toFixed(2)}` : `-₹${Math.abs(s.combined_pnl).toFixed(2)}`}
                    </td>
                    <td className="py-1.5 px-2">{s.status}</td>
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
