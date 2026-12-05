import React, { useEffect, useState } from "react";
import {
  BarChart3,
  Brain,
  Calculator,
  Flame,
  GitBranch,
  Hash,
  HelpCircle,
  History,
  Target,
} from "lucide-react";
import {
  CompatibleDigitCandidate,
  NextColourForecast,
  PaperPositionSplit,
} from "../types";
import { controlPaperSimulator, createPositionSplit } from "../api";
import { useChromaData } from "../context/ChromaSyncContext";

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
  const { splitSummary, snapshots, paperSimDashboard, agentMonitorDashboard, refreshLedgerAndSplits } = useChromaData();
  const [simActionLoading, setSimActionLoading] = useState(false);
  const [seqWindow, setSeqWindow] = useState<5 | 10 | 20 | 50 | 100>(20);
  const [selectedDigit, setSelectedDigit] = useState<number>(forecast.leading_digit ?? 1);
  const [colourStake, setColourStake] = useState<number>(20);
  const [digitStake, setDigitStake] = useState<number>(10);
  const [startingBankroll, setStartingBankroll] = useState<number>(300);
  const [submittingSplit, setSubmittingSplit] = useState(false);
  const [splitFeedback, setSplitFeedback] = useState<string | null>(null);

  const compatList: CompatibleDigitCandidate[] = forecast.compatible_digits || [];
  const allDigits: CompatibleDigitCandidate[] = forecast.all_digits_detailed || [];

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
        colour_stake: colourStake,
        digit_stake: digitStake,
        starting_bankroll: startingBankroll,
        colour_prob_entry: forecast.leading_estimate_prob,
        digit_prob_entry: cand ? cand.probability : forecast.leading_digit_prob ?? 0.1,
        model_version: forecast.selected_model_name || "Bayesian Dirichlet Shrinkage (alpha=5)",
      });
      await refreshLedgerAndSplits();
      setSplitFeedback(
        `Logged paper split: ₹${colourStake} on ${col} + ₹${digitStake} on Digit ${cand ? cand.digit : selectedDigit} (#${authoritativeTargetRound})`
      );
    } catch (e: any) {
      setSplitFeedback(e.message || "Unable to record paper split");
    } finally {
      setSubmittingSplit(false);
    }
  };

  const ar = forecast.adaptive_research;
  const cp = forecast.colour_performance;
  const dp = forecast.digit_performance;
  const seq = forecast.sequential_patterns;
  const st = forecast.streak_intelligence;
  const pat = forecast.pattern_intelligence;
  const leaders = forecast.digit_leaders;
  const si = forecast.self_improvement;
  const q8 = forecast.reasoning_8q;

  const fullColorSeq = pat?.last_100_colors || [];
  const fullDigitSeq = seq?.last_100_digits || [];
  const colorList =
    seqWindow === 5
      ? fullColorSeq.slice(-5)
      : seqWindow === 10
      ? fullColorSeq.slice(-10)
      : seqWindow === 20
      ? pat?.last_20_colors || []
      : seqWindow === 50
      ? pat?.last_50_colors || []
      : fullColorSeq;

  const seqDigits =
    seqWindow === 5
      ? fullDigitSeq.slice(-5)
      : seqWindow === 10
      ? fullDigitSeq.slice(-10)
      : seqWindow === 20
      ? seq?.last_20_digits || []
      : seqWindow === 50
      ? seq?.last_50_digits || []
      : fullDigitSeq;

  const splits: PaperPositionSplit[] = splitSummary?.position_splits || [];
  const currentBankroll = splitSummary?.current_bankroll ?? startingBankroll;
  const netPnL = splitSummary?.net_pnl ?? 0;
  const totalReturn = splitSummary?.total_return ?? 0;
  const totalStake = splitSummary?.total_stake ?? 0;
  const colourOnlyPnL = splitSummary?.colour_only_pnl ?? 0;
  const digitOnlyPnL = splitSummary?.digit_only_pnl ?? 0;
  const maxDrawdown = splitSummary?.max_drawdown ?? 0;

  return (
    <div className="space-y-6">
      {/* ========================================================= */}
      {/* B. LIVE COLOUR SEQUENCE, STREAK & ALTERNATION OBSERVATORY */}
      {/* ========================================================= */}
      {(st || pat || seq) && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-5 font-mono">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <Flame className="w-5 h-5 text-amber-400" />
              <div>
                <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                  SECTION B — LIVE SEQUENCE, STREAK &amp; ALTERNATION INTELLIGENCE
                </h3>
                <p className="text-[11px] text-slate-400">
                  Run-length persistence vs geometric baseline (0.5^k) &amp; smoothed N-gram sequence evaluation
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1 text-xs">
              {([5, 10, 20, 50, 100] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setSeqWindow(w)}
                  className={`px-2.5 py-1 rounded border transition cursor-pointer ${
                    seqWindow === w
                      ? "bg-amber-500/20 text-amber-300 border-amber-500/40 font-bold"
                      : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"
                  }`}
                >
                  Last {w}
                </button>
              ))}
            </div>
          </div>

          {/* Multi-Window Colour Analysis (Last 5, 10, 20, 50, 100 & All History) */}
          {ar && ar.window_analyses && ar.window_analyses.length > 0 && (
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 overflow-x-auto text-[11px]">
              <span className="text-[10px] text-slate-400 uppercase font-bold block mb-2">
                Multi-Window Chronological Behaviour (Last 5, 10, 20, 50, 100 &amp; Full History)
              </span>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-500">
                    <th className="py-1 px-2">Window</th>
                    <th className="py-1 px-2">N</th>
                    <th className="py-1 px-2">RED % (Count)</th>
                    <th className="py-1 px-2">GREEN % (Count)</th>
                    <th className="py-1 px-2">Streak (Max R/G)</th>
                    <th className="py-1 px-2">Transitions RR/RG/GR/GG</th>
                    <th className="py-1 px-2">Cond P(R/G)</th>
                    <th className="py-1 px-2">95% CI (RED)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {ar.window_analyses.map((w) => (
                    <tr key={w.window_name}>
                      <td className="py-1.5 px-2 font-bold text-slate-100">{w.window_name}</td>
                      <td className="py-1.5 px-2">{w.sample_size}</td>
                      <td className="py-1.5 px-2 text-red-400">{(w.red_pct * 100).toFixed(1)}% ({w.red_count})</td>
                      <td className="py-1.5 px-2 text-emerald-400">{(w.green_pct * 100).toFixed(1)}% ({w.green_count})</td>
                      <td className="py-1.5 px-2">
                        {w.current_streak_color} x{w.current_streak_len} ({w.longest_red_streak}R/{w.longest_green_streak}G)
                      </td>
                      <td className="py-1.5 px-2 text-slate-400">
                        {w.rr_transitions}/{w.rg_transitions}/{w.gr_transitions}/{w.gg_transitions}
                      </td>
                      <td className="py-1.5 px-2 text-cyan-300">
                        {(w.conditional_next_red_prob * 100).toFixed(1)}%R / {(w.conditional_next_green_prob * 100).toFixed(1)}%G
                      </td>
                      <td className="py-1.5 px-2 text-slate-400">
                        [{(w.ci_lower_red * 100).toFixed(0)}–{(w.ci_upper_red * 100).toFixed(0)}%]
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Last 20 / 50 / 100 Colour + Digit Chips */}
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5 p-3 rounded-lg bg-slate-950 border border-slate-800">
              {seqDigits.map((d, idx) => {
                const isRed = d % 2 === 0;
                const isV = d === 0 || d === 5;
                return (
                  <span
                    key={`${idx}-${d}`}
                    title={`Round idx ${idx + 1}: Digit ${d} (${colorList[idx] || (isRed ? "RED" : "GREEN")})`}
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
          </div>

          {/* Streak KPI Row */}
          {st && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 block">ACTIVE STREAK</span>
                <span className={`text-base font-bold ${st.active_streak_color === "RED" ? "text-red-400" : "text-emerald-400"}`}>
                  {st.active_streak_color} x{st.active_streak_length}
                </span>
                <span className="text-[10px] text-slate-500 block">Base: {(st.baseline_exact_length_prob * 100).toFixed(2)}%</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 block">MAX RED / GREEN</span>
                <span className="text-base font-bold text-slate-100">
                  {st.max_red_streak}R / {st.max_green_streak}G
                </span>
                <span className="text-[10px] text-slate-500 block">Longest Runs</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 block">MEAN / MEDIAN RUN</span>
                <span className="text-base font-bold text-slate-100">
                  {st.mean_streak_length.toFixed(2)} / {st.median_streak_length.toFixed(1)}
                </span>
                <span className="text-[10px] text-slate-500 block">Geometric Exp: 2.00</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 block">P(NEXT | STREAK)</span>
                <span className="text-sm font-bold text-cyan-300">
                  R {(st.conditional_next_red_prob * 100).toFixed(1)}% / G {(st.conditional_next_green_prob * 100).toFixed(1)}%
                </span>
                <span className="text-[10px] text-slate-500 block">Peers: {st.comparable_streak_samples}</span>
              </div>
              {pat && (
                <>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <span className="text-[10px] text-slate-500 block">TRAILING PATTERN</span>
                    <span className="text-base font-bold text-amber-300">{pat.current_trailing_pattern || "-"}</span>
                    <span className="text-[10px] text-slate-500 block">Alt Len: {pat.alternating_run_length}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <span className="text-[10px] text-slate-500 block">ALTERNATION CHECK</span>
                    <span className={`text-sm font-bold ${pat.is_alternating_now ? "text-amber-400" : "text-slate-300"}`}>
                      {pat.is_alternating_now ? "ALTERNATING" : "MIXED / RUN"}
                    </span>
                    <span className="text-[10px] text-slate-500 block">Drift p={seq?.change_point_p.toFixed(2) ?? "-"}</span>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Streak Distribution vs Geometric + Named N-Gram Table */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-[11px]">
            {st && st.streak_distribution.length > 0 && (
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 overflow-x-auto">
                <span className="text-[10px] text-slate-400 uppercase font-bold block mb-2">
                  Run-Length Distribution &amp; Conditional Continuation
                </span>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500">
                      <th className="py-1 px-2">Len</th>
                      <th className="py-1 px-2">Obs</th>
                      <th className="py-1 px-2">Obs% vs Geo%</th>
                      <th className="py-1 px-2">Continue%</th>
                      <th className="py-1 px-2">Reverse%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                    {st.streak_distribution.map((b) => (
                      <tr key={b.length}>
                        <td className="py-1 px-2 font-bold">{b.length === 6 ? ">5" : `x${b.length}`}</td>
                        <td className="py-1 px-2">{b.observed_count}</td>
                        <td className="py-1 px-2">
                          {(b.observed_freq * 100).toFixed(1)}% / {(b.expected_freq_baseline * 100).toFixed(1)}%
                        </td>
                        <td className="py-1 px-2 text-emerald-400">{(b.empirical_continue_prob * 100).toFixed(1)}%</td>
                        <td className="py-1 px-2 text-amber-300">{(b.empirical_reverse_prob * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-2 text-[10px] text-slate-400">
                  Max Historical Streak (Uncapped): <strong className="text-red-400">{st.max_red_streak}R</strong> / <strong className="text-emerald-400">{st.max_green_streak}G</strong> • Continuation Binomial p = {(st.streak_p_value ?? 1.0).toFixed(3)}
                </div>
              </div>
            )}

            {pat && pat.pattern_stats.length > 0 && (
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 overflow-x-auto">
                <span className="text-[10px] text-slate-400 uppercase font-bold block mb-2">
                  Alternating &amp; Repeated Sequence N-Grams (Causal OOS + Multiple-Test Correction)
                </span>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500">
                      <th className="py-1 px-2">Pattern</th>
                      <th className="py-1 px-2">Obs</th>
                      <th className="py-1 px-2">Next R / G</th>
                      <th className="py-1 px-2">Smoothed R%</th>
                      <th className="py-1 px-2">OOS Acc (N)</th>
                      <th className="py-1 px-2">p / Adj-p</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                    {pat.pattern_stats.map((ps) => (
                      <tr key={ps.pattern}>
                        <td className="py-1 px-2 font-bold text-slate-100">{ps.pattern}</td>
                        <td className="py-1 px-2">{ps.occurrences}</td>
                        <td className="py-1 px-2">{ps.next_red_count}R / {ps.next_green_count}G</td>
                        <td className="py-1 px-2">{(ps.smoothed_next_red_prob * 100).toFixed(1)}%</td>
                        <td className={`py-1 px-2 ${ps.has_oos_edge ? "text-emerald-400 font-bold" : "text-slate-400"}`}>
                          {ps.oos_samples > 0 ? `${(ps.oos_accuracy * 100).toFixed(1)}% (${ps.oos_samples})` : "Low N"}
                        </td>
                        <td className="py-1 px-2 text-slate-400">
                          {(ps.raw_p_value ?? 1).toFixed(2)} / {(ps.adjusted_p_value ?? 1).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Model Family Comparison Matrix A..H (Panel F) */}
          {ar && ar.model_families && ar.model_families.length > 0 && (
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 overflow-x-auto text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-[10px] text-slate-400 uppercase font-bold">
                  Adaptive Colour Research Model Families (A–H Walk-Forward Comparison — Lowest OOS Brier Selected)
                </span>
                <span className="text-[10px] text-cyan-300">
                  Vote: {ar.models_picking_red} RED / {ar.models_picking_green} GREEN • Active: {ar.selected_model_name}
                </span>
              </div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-500">
                    <th className="py-1 px-2">Family</th>
                    <th className="py-1 px-2">Estimator</th>
                    <th className="py-1 px-2">Pick</th>
                    <th className="py-1 px-2">P(RED) / P(GREEN)</th>
                    <th className="py-1 px-2">OOS Acc (N)</th>
                    <th className="py-1 px-2">OOS Brier</th>
                    <th className="py-1 px-2">BSS</th>
                    <th className="py-1 px-2">DM p</th>
                    <th className="py-1 px-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {ar.model_families.map((m) => (
                    <tr key={m.model_id} className={m.is_selected ? "bg-emerald-500/10" : ""}>
                      <td className="py-1.5 px-2 font-bold text-slate-200">{m.family_code}</td>
                      <td className="py-1.5 px-2 font-bold text-slate-100">
                        {m.model_name}{" "}
                        {m.is_selected && (
                          <span className="ml-1 px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[9px]">
                            ACTIVE
                          </span>
                        )}
                      </td>
                      <td className={`py-1.5 px-2 font-bold ${m.leading_pick === "RED" ? "text-red-400" : m.leading_pick === "GREEN" ? "text-emerald-400" : "text-slate-400"}`}>
                        {m.leading_pick}
                      </td>
                      <td className="py-1.5 px-2">
                        {(m.prob_red * 100).toFixed(1)}% / {(m.prob_green * 100).toFixed(1)}%
                      </td>
                      <td className="py-1.5 px-2">
                        {(m.oos_accuracy * 100).toFixed(1)}% ({m.oos_hits}/{m.oos_evaluated})
                      </td>
                      <td className="py-1.5 px-2">{m.oos_brier.toFixed(4)}</td>
                      <td className={`py-1.5 px-2 font-bold ${m.brier_skill_score > 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {(m.brier_skill_score * 100).toFixed(2)}%
                      </td>
                      <td className="py-1.5 px-2">{m.dm_p_value.toFixed(3)}</td>
                      <td className="py-1.5 px-2 text-[10px] text-slate-400">{m.validation_status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {st && (
            <p className="text-xs text-slate-300 bg-slate-950/70 p-3 rounded-lg border border-slate-800">
              {st.streak_verdict} {seq ? `• ${seq.statistical_verdict}` : ""}
            </p>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* C. DIGIT SELECTION, LEADERS & 0-9 PROBABILITY TABLE       */}
      {/* ========================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <Hash className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wider">
                SECTION C — CONDITIONAL DIGIT SELECTION &amp; LEADER DISTINCTION
              </h3>
              <p className="text-[11px] font-mono text-slate-400">
                5 digits matching {forecast.leading_estimate} ranked by P(D | C), contrasted against raw historical frequency
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded text-[11px] font-mono bg-slate-950 border border-slate-800 text-slate-300">
            Top-3: #{forecast.leading_digit ?? "-"}, #{forecast.second_best_digit ?? "-"}, #{forecast.third_best_digit ?? "-"}
          </span>
        </div>

        {/* Distinct Role Leaders */}
        {leaders && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-[11px] font-mono">
            {[
              ["Historical Volume Leader", `Digit ${leaders.historical_volume_leader}`, "text-slate-300"],
              ["Recent-20 Volume Leader", `Digit ${leaders.recent_volume_leader}`, "text-amber-300"],
              ["Bayesian 10-Digit Leader", `Digit ${leaders.bayesian_prob_leader}`, "text-indigo-300"],
              [`Markov Leader (N=${leaders.sequential_transition_support})`, `Digit ${leaders.sequential_transition_leader}`, "text-purple-300"],
              [`Final ${forecast.leading_estimate} Pick`, `Digit ${leaders.selected_digit_candidate}`, "text-cyan-300 font-bold"],
            ].map(([lbl, val, cls]) => (
              <div key={lbl} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[9px] text-slate-500 uppercase block">{lbl}</span>
                <span className={`text-sm font-bold ${cls}`}>{val}</span>
              </div>
            ))}
          </div>
        )}

        {/* Top 5 Compatible Digits Cards */}
        {compatList.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {compatList.map((cand) => (
              <div
                key={cand.digit}
                className={`p-3.5 rounded-xl border font-mono space-y-2 ${
                  cand.rank === 1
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
                  <span className={`text-3xl font-black ${forecast.leading_estimate === "RED" ? "text-red-400" : "text-emerald-400"}`}>
                    {cand.digit}
                  </span>
                  <div className="text-right">
                    <span className="text-sm font-bold text-slate-100 block">
                      {(cand.conditional_prob_given_color * 100).toFixed(1)}%
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      Abs {(cand.probability * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="text-[10px] text-slate-400 space-y-0.5 pt-1 border-t border-slate-800/80">
                  <div className="flex justify-between">
                    <span>Hist: {cand.historical_count}</span>
                    <span>L20: {cand.recent_count_20}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Trans: {cand.transition_count_from_prev}</span>
                    <span>{(cand.transition_prob_from_prev * 100).toFixed(1)}%</span>
                  </div>
                </div>
              </div>
            ))}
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
                  <th className="py-2 px-2">Obs</th>
                  <th className="py-2 px-2">Hist %</th>
                  <th className="py-2 px-2">Recent-20</th>
                  <th className="py-2 px-2">Smoothed P(d)</th>
                  <th className="py-2 px-2">Δ Prev (pp)</th>
                  <th className="py-2 px-2">P(d | Colour)</th>
                  <th className="py-2 px-2">95% Wilson CI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {allDigits.map((d) => {
                  const isCompat = compatList.some((c) => c.digit === d.digit);
                  const dpRaw = forecast.digit_probabilities.find((x) => x.digit === d.digit);
                  const deltaPp = (dpRaw?.prob_delta_from_prev ?? 0) * 100;
                  return (
                    <tr key={d.digit} className={isCompat ? "bg-slate-950/60" : "opacity-75"}>
                      <td className="py-1.5 px-2 font-bold">
                        <span className={d.digit % 2 === 0 ? "text-red-400" : "text-emerald-400"}>{d.digit}</span>
                        {d.has_violet && <span className="text-purple-400 ml-1">+V</span>}
                      </td>
                      <td className="py-1.5 px-2">#{d.rank}</td>
                      <td className="py-1.5 px-2">{d.historical_count}</td>
                      <td className="py-1.5 px-2">{(d.historical_freq * 100).toFixed(1)}%</td>
                      <td className="py-1.5 px-2">{d.recent_count_20}</td>
                      <td className="py-1.5 px-2 font-bold text-slate-100">{(d.probability * 100).toFixed(2)}%</td>
                      <td className={`py-1.5 px-2 ${deltaPp >= 0 ? "text-emerald-400" : "text-amber-400"}`}>
                        {deltaPp >= 0 ? "+" : ""}{deltaPp.toFixed(2)}
                      </td>
                      <td className="py-1.5 px-2 text-cyan-300">{(d.conditional_prob_given_color * 100).toFixed(1)}%</td>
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

        {/* Adaptive 10-Digit Model Comparison (OOS Multiclass Brier) */}
        {forecast.digit_model_comparison && forecast.digit_model_comparison.length > 0 && (
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 overflow-x-auto text-[11px] font-mono">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] text-slate-400 uppercase font-bold">
                10-Digit Model Comparison (Walk-Forward Multiclass Brier vs 10% Uniform Baseline)
              </span>
              <span className="text-[10px] text-cyan-300">
                Active Digit Engine: {forecast.selected_digit_model_name}
              </span>
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500">
                  <th className="py-1 px-2">Estimator</th>
                  <th className="py-1 px-2">Top Digit</th>
                  <th className="py-1 px-2">Top-1 Acc</th>
                  <th className="py-1 px-2">Top-3 Acc</th>
                  <th className="py-1 px-2">Brier</th>
                  <th className="py-1 px-2">BSS</th>
                  <th className="py-1 px-2">DM p</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {forecast.digit_model_comparison.map((dm) => (
                  <tr key={dm.model_id} className={dm.is_selected ? "bg-cyan-500/10" : ""}>
                    <td className="py-1 px-2 font-bold text-slate-100">
                      {dm.model_name}{" "}
                      {dm.is_selected && (
                        <span className="ml-1 px-1 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[9px]">
                          ACTIVE
                        </span>
                      )}
                    </td>
                    <td className="py-1 px-2">D{dm.top_digit} ({(dm.top_digit_prob * 100).toFixed(1)}%)</td>
                    <td className="py-1 px-2">{(dm.oos_top1_acc * 100).toFixed(1)}% ({dm.oos_top1_hits}/{dm.oos_evaluated})</td>
                    <td className="py-1 px-2">{(dm.oos_top3_acc * 100).toFixed(1)}%</td>
                    <td className="py-1 px-2">{dm.oos_brier.toFixed(4)}</td>
                    <td className={`py-1 px-2 ${dm.brier_skill_score > 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {(dm.brier_skill_score * 100).toFixed(2)}%
                    </td>
                    <td className="py-1 px-2">{dm.dm_p_value.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* D. IMMUTABLE PREDICTION LEDGER                            */}
      {/* ========================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <History className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              SECTION D — IMMUTABLE CHRONOLOGICAL PREDICTION LEDGER
            </h3>
          </div>
          <span className="text-xs text-slate-400">Latest {snapshots.length} Frozen Forecasts</span>
        </div>

        {snapshots.length > 0 && (() => {
          const settled = snapshots.filter((s) => s.evaluated_outcome === "CORRECT" || s.evaluated_outcome === "INCORRECT");
          const wins = settled.filter((s) => s.evaluated_outcome === "CORRECT").length;
          const predRed = snapshots.filter((s) => s.leading_color === "RED").length;
          const predGreen = snapshots.length - predRed;
          const last9 = settled.slice(0, 9);
          const l9Col = last9.filter((s) => s.evaluated_outcome === "CORRECT").length;
          const l9Dig1 = last9.filter((s) => s.digit_outcome === "TOP1_HIT").length;
          const l9Dig3 = last9.filter((s) => s.digit_outcome === "TOP1_HIT" || s.digit_outcome === "TOP3_HIT").length;
          return (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-[11px]">
              <div className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">LEDGER WIN RATE</span>
                <span className="text-slate-100 font-bold">
                  {wins}/{settled.length} ({settled.length > 0 ? ((wins / settled.length) * 100).toFixed(1) : "0.0"}%)
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">PICK MIX</span>
                <span className="font-bold">
                  <span className="text-red-400">R {predRed}</span> / <span className="text-emerald-400">G {predGreen}</span>
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">LAST 9 COLOUR (6/9)</span>
                <span className={`font-bold ${l9Col >= 6 ? "text-emerald-400" : "text-amber-300"}`}>
                  {l9Col}/{last9.length}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">LAST 9 DIGIT (3/9)</span>
                <span className={`font-bold ${l9Dig1 >= 3 ? "text-cyan-300" : "text-slate-300"}`}>
                  {l9Dig1}/{last9.length} TOP1 • {l9Dig3}/{last9.length} TOP3
                </span>
              </div>
            </div>
          );
        })()}

        <div className="overflow-x-auto max-h-64 overflow-y-auto">
          <table className="w-full text-left text-[11px] border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-500 uppercase">
                <th className="py-2 px-2">Round</th>
                <th className="py-2 px-2">Colour Pick</th>
                <th className="py-2 px-2">Edge Gate</th>
                <th className="py-2 px-2">Digit Pick</th>
                <th className="py-2 px-2">Streak / Pattern</th>
                <th className="py-2 px-2">Actual</th>
                <th className="py-2 px-2">Colour Res</th>
                <th className="py-2 px-2">Digit Res</th>
                <th className="py-2 px-2">Failure / Diagnosis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {snapshots.slice(0, 20).map((s) => {
                const tagMatch = s.error_diagnosis?.match(/^\[([A-Z0-9_]+)\]/);
                const diagTag = tagMatch
                  ? tagMatch[1]
                  : s.evaluated_outcome === "INCORRECT"
                  ? Math.abs(s.leading_prob - 0.5) < 0.015
                    ? "WEAK_SIGNAL"
                    : "REGIME_MISS"
                  : s.evaluated_outcome === "CORRECT"
                  ? "CORRECT"
                  : "FROZEN";
                return (
                <tr key={s.id}>
                  <td className="py-1.5 px-2">#{s.target_round_id.slice(-6)}</td>
                  <td className="py-1.5 px-2">
                    <span className={s.leading_color === "RED" ? "text-red-400 font-bold" : "text-emerald-400 font-bold"}>
                      {s.leading_color}
                    </span>{" "}
                    ({(s.leading_prob * 100).toFixed(1)}%)
                  </td>
                  <td className="py-1.5 px-2">
                    {s.leading_prob >= 0.515 ? (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                        SIGNAL
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-amber-300 border border-slate-700">
                        LOW CONF
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 px-2">
                    {s.predicted_digit !== null && s.predicted_digit !== undefined
                      ? `#${s.predicted_digit} (${((s.predicted_digit_prob || 0.1) * 100).toFixed(1)}%)`
                      : "-"}
                  </td>
                  <td className="py-1.5 px-2 text-slate-400">
                    {s.streak_context || "-"} {s.detected_pattern ? `/ ${s.detected_pattern}` : ""}
                  </td>
                  <td className="py-1.5 px-2">
                    {s.actual_digit !== null ? `D${s.actual_digit} (${s.actual_color})` : "Pending"}
                  </td>
                  <td className={`py-1.5 px-2 font-bold ${s.evaluated_outcome === "CORRECT" ? "text-emerald-400" : s.evaluated_outcome === "INCORRECT" ? "text-rose-400" : "text-slate-400"}`}>
                    {s.evaluated_outcome || s.status}
                  </td>
                  <td className={`py-1.5 px-2 ${s.digit_outcome === "TOP1_HIT" ? "text-cyan-300 font-bold" : s.digit_outcome === "TOP3_HIT" ? "text-amber-300" : "text-slate-400"}`}>
                    {s.digit_outcome || "-"}
                  </td>
                  <td className="py-1.5 px-2 text-[10px] text-slate-400" title={s.error_diagnosis || ""}>
                    <span className={s.evaluated_outcome === "INCORRECT" ? "text-rose-300" : s.evaluated_outcome === "CORRECT" ? "text-emerald-300" : "text-slate-400"}>
                      {diagTag}
                    </span>
                  </td>
                </tr>
                );
              })}
              {snapshots.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-slate-500">
                    No frozen prediction snapshots recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================= */}
      {/* E. SELF-IMPROVEMENT ANALYTICS & SEPARATE ACCURACY         */}
      {/* ========================================================= */}
      {cp && dp && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4 font-mono">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center space-x-2">
                  <Target className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                    SECTION E1 — COLOUR PERFORMANCE (50% BASE)
                  </h3>
                </div>
                <span className="text-xs text-slate-400">N={cp.total_evaluated} OOS</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">OVERALL ({cp.total_evaluated})</span>
                  <span className="text-lg font-bold text-slate-100">{(cp.overall_accuracy * 100).toFixed(1)}%</span>
                  <span className="text-[10px] text-slate-400 block">{cp.correct}W / {cp.incorrect}L</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">LAST 20 / 50 / 100</span>
                  <span className="text-sm font-bold text-emerald-400">
                    {(cp.rolling_20_acc * 100).toFixed(0)}% / {(cp.rolling_50_acc * 100).toFixed(0)}% / {(cp.rolling_100_acc * 100).toFixed(0)}%
                  </span>
                  <span className="text-[10px] text-slate-500 block">Edge: {((cp.overall_accuracy - 0.5) * 100).toFixed(1)}%</span>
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
                  <span className="text-[10px] text-slate-400 block">DM p = {cp.dm_p_value.toFixed(3)}</span>
                </div>
              </div>
              {ar && (
                <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 text-[11px] text-slate-400">
                  {ar.evaluation_population_note}
                  {si ? ` • Live Frozen Snapshots Settled: ${si.total_snapshots_evaluated}.` : ""}
                </div>
              )}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4 font-mono">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center space-x-2">
                  <BarChart3 className="w-5 h-5 text-cyan-400" />
                  <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                    SECTION E2 — DIGIT PERFORMANCE (10% BASE)
                  </h3>
                </div>
                <span className="text-xs text-slate-400">N={dp.total_evaluated} OOS</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">TOP-1 ({dp.top1_hits}/{dp.total_evaluated})</span>
                  <span className="text-lg font-bold text-slate-100">{(dp.top1_accuracy * 100).toFixed(1)}%</span>
                  <span className="text-[10px] text-slate-400 block">vs 10.0% Base</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">LAST 20 / 50 / 100</span>
                  <span className="text-sm font-bold text-cyan-400">
                    {((dp.rolling_20_acc ?? dp.top1_accuracy) * 100).toFixed(0)}% / {((dp.rolling_50_acc ?? dp.top1_accuracy) * 100).toFixed(0)}% / {((dp.rolling_100_acc ?? dp.top1_accuracy) * 100).toFixed(0)}%
                  </span>
                  <span className="text-[10px] text-slate-500 block">Top-3: {(dp.top3_accuracy * 100).toFixed(1)}%</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">COND | COLOUR (20%)</span>
                  <span className="text-base font-bold text-slate-100">{(dp.conditional_top1_accuracy * 100).toFixed(1)}%</span>
                  <span className="text-[10px] text-slate-400 block">{dp.conditional_top1_hits}/{dp.conditional_evaluated}</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">DIGIT BRIER / LL</span>
                  <span className="text-base font-bold text-slate-100">{dp.digit_brier_score.toFixed(4)}</span>
                  <span className="text-[10px] text-slate-400 block">LL {dp.digit_log_loss.toFixed(3)}</span>
                </div>
              </div>
            </div>
          </div>

          {si && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 font-mono text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-purple-300 flex items-center gap-2 uppercase">
                  <Brain className="w-4 h-4" /> Self-Improvement &amp; Error Audit (Snapshots: N={si.total_snapshots_evaluated})
                </span>
                <span className="text-[11px] text-slate-400">
                  Both: {si.both_correct_count} • Partial: {si.partially_correct_count} • Both Miss: {si.both_incorrect_count} • Alpha: {si.recommended_regularization_alpha}
                </span>
              </div>
              <p className="text-slate-300">{si.calibration_note}</p>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* 8-QUESTION REASONING                                      */}
      {/* ========================================================= */}
      {q8 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <HelpCircle className="w-5 h-5 text-indigo-400" />
              <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wider">
                8-QUESTION QUANTITATIVE REASONING
              </h3>
            </div>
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
      {/* E3. LOSING-STREAK INTELLIGENCE (FULL CHRONOLOGICAL DB)    */}
      {/* ========================================================= */}
      {forecast.losing_streak_report && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4 font-mono">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                LOSING-STREAK INTELLIGENCE &amp; OUTCOME AUDIT (FULL LEDGER)
              </h3>
              <p className="text-[11px] text-slate-400">
                Chronological audit across all {forecast.losing_streak_report.total_settled_snapshots} settled snapshots ({forecast.losing_streak_report.colour_evaluated_count} colour / {forecast.losing_streak_report.digit_evaluated_count} digit)
              </p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300">
              Loss-Period Brier: {forecast.losing_streak_report.loss_period_brier.toFixed(4)} • Cal Err: {forecast.losing_streak_report.loss_period_calibration_error.toFixed(3)}
            </span>
          </div>

          {forecast.losing_streak_report.degradation_warning && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {forecast.losing_streak_report.degradation_warning}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-500 block">COLOUR LOSS STREAK</span>
              <span className="text-base font-bold text-rose-400">
                {forecast.losing_streak_report.current_colour_loss_streak} <span className="text-[10px] text-slate-400">/ max {forecast.losing_streak_report.longest_colour_loss_streak}</span>
              </span>
            </div>
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-500 block">DIGIT MISS STREAK</span>
              <span className="text-base font-bold text-amber-300">
                {forecast.losing_streak_report.current_digit_miss_streak} <span className="text-[10px] text-slate-400">/ max {forecast.losing_streak_report.longest_digit_miss_streak}</span>
              </span>
            </div>
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-500 block">COMBINED MISS</span>
              <span className="text-base font-bold text-slate-200">
                {forecast.losing_streak_report.current_combined_miss_streak} <span className="text-[10px] text-slate-400">/ max {forecast.losing_streak_report.longest_combined_miss_streak}</span>
              </span>
            </div>
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-500 block">A: BOTH WRONG</span>
              <span className="font-bold text-rose-400">
                {forecast.losing_streak_report.both_incorrect_count} ({(forecast.losing_streak_report.both_incorrect_pct * 100).toFixed(1)}%)
              </span>
            </div>
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-500 block">B: COL ONLY OK</span>
              <span className="font-bold text-amber-300">
                {forecast.losing_streak_report.colour_only_correct_count} ({(forecast.losing_streak_report.colour_only_correct_pct * 100).toFixed(1)}%)
              </span>
            </div>
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-500 block">C: DIG ONLY OK</span>
              <span className="font-bold text-cyan-300">
                {forecast.losing_streak_report.digit_only_correct_count} ({(forecast.losing_streak_report.digit_only_correct_pct * 100).toFixed(1)}%)
              </span>
            </div>
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-500 block">D: BOTH CORRECT</span>
              <span className="font-bold text-emerald-400">
                {forecast.losing_streak_report.both_correct_count} ({(forecast.losing_streak_report.both_correct_pct * 100).toFixed(1)}%)
              </span>
            </div>
          </div>

          <ul className="text-[11px] text-slate-400 list-disc list-inside space-y-0.5">
            {forecast.losing_streak_report.failure_diagnosis_notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      {/* ========================================================= */}
      {/* F1. AUTOMATED PERSISTENT PAPER BETTING SIMULATOR (₹300->₹1K) */}
      {/* ========================================================= */}
      {paperSimDashboard && (
        <div className="bg-slate-900 border border-emerald-500/30 rounded-xl p-5 shadow-lg space-y-4 font-mono">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                  AUTOMATED PERSISTENT PAPER BETTING SIMULATOR (₹{paperSimDashboard.session.starting_bankroll} → ₹{paperSimDashboard.session.target_bankroll})
                </h3>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                  paperSimDashboard.session.status === "ACTIVE"
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                    : paperSimDashboard.session.status === "TARGET_REACHED"
                    ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40"
                    : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                }`}>
                  {paperSimDashboard.session.status}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Auto-simulates ₹{paperSimDashboard.session.colour_stake} Colour + ₹{paperSimDashboard.session.digit_stake} Digit on every newly frozen prediction • Payout: {paperSimDashboard.session.payout_config_version} ({paperSimDashboard.session.payout_basis})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {paperSimDashboard.session.status === "ACTIVE" && (
                <button
                  type="button"
                  disabled={simActionLoading}
                  onClick={async () => { setSimActionLoading(true); await controlPaperSimulator("PAUSE"); await refreshLedgerAndSplits(); setSimActionLoading(false); }}
                  className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 cursor-pointer"
                >
                  Pause
                </button>
              )}
              {paperSimDashboard.session.status === "PAUSED" && (
                <button
                  type="button"
                  disabled={simActionLoading}
                  onClick={async () => { setSimActionLoading(true); await controlPaperSimulator("RESUME"); await refreshLedgerAndSplits(); setSimActionLoading(false); }}
                  className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 cursor-pointer"
                >
                  Resume
                </button>
              )}
              <button
                type="button"
                disabled={simActionLoading}
                onClick={async () => { setSimActionLoading(true); await controlPaperSimulator("NEW_SESSION"); await refreshLedgerAndSplits(); setSimActionLoading(false); }}
                className="px-2.5 py-1 rounded bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 cursor-pointer"
              >
                New ₹300 Session
              </button>
            </div>
          </div>

          {paperSimDashboard.stats.drawdown_warning && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {paperSimDashboard.stats.drawdown_warning}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-500 block">CURRENT BANKROLL</span>
              <span className="text-base font-bold text-emerald-400">₹{paperSimDashboard.session.current_bankroll.toFixed(2)}</span>
              <span className="text-[10px] text-slate-500 block">Target: ₹{paperSimDashboard.session.target_bankroll}</span>
            </div>
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-500 block">AVAIL / RESERVED</span>
              <span className="font-bold text-slate-100">₹{paperSimDashboard.session.available_bankroll.toFixed(0)} / ₹{paperSimDashboard.session.reserved_bankroll.toFixed(0)}</span>
              <span className="text-[10px] text-slate-500 block">Pending: {paperSimDashboard.stats.pending_count}</span>
            </div>
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-500 block">CUMULATIVE PNL</span>
              <span className={`text-base font-bold ${paperSimDashboard.stats.cumulative_pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {paperSimDashboard.stats.cumulative_pnl >= 0 ? `+₹${paperSimDashboard.stats.cumulative_pnl.toFixed(2)}` : `-₹${Math.abs(paperSimDashboard.stats.cumulative_pnl).toFixed(2)}`}
              </span>
              <span className="text-[10px] text-slate-500 block">Settled: {paperSimDashboard.stats.total_settled}</span>
            </div>
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-500 block">COLOUR / DIGIT W-L</span>
              <span className="font-bold text-slate-200">
                C {paperSimDashboard.stats.colour_wins}W-{paperSimDashboard.stats.colour_losses}L • D {paperSimDashboard.stats.digit_hits}H-{paperSimDashboard.stats.digit_misses}M
              </span>
              <span className="text-[10px] text-slate-500 block">Return: ₹{paperSimDashboard.stats.total_gross_return.toFixed(0)}</span>
            </div>
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-500 block">MAX DRAWDOWN</span>
              <span className="font-bold text-amber-400">₹{paperSimDashboard.stats.max_drawdown.toFixed(2)}</span>
              <span className="text-[10px] text-slate-500 block">Loss Streak: {paperSimDashboard.stats.current_loss_streak} (max {paperSimDashboard.stats.longest_loss_streak})</span>
            </div>
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-500 block">GOAL PROGRESS</span>
              <span className="font-bold text-cyan-300">{paperSimDashboard.stats.progress_pct.toFixed(1)}%</span>
              <div className="w-full h-1.5 bg-slate-800 rounded mt-1 overflow-hidden">
                <div className="h-full bg-cyan-400" style={{ width: `${paperSimDashboard.stats.progress_pct}%` }} />
              </div>
            </div>
          </div>

          {paperSimDashboard.positions.length > 0 && (
            <div className="overflow-x-auto max-h-60 overflow-y-auto">
              <table className="w-full text-left text-[11px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-500 uppercase">
                    <th className="py-1.5 px-2">Target</th>
                    <th className="py-1.5 px-2">Pred Col / Dig</th>
                    <th className="py-1.5 px-2">Model</th>
                    <th className="py-1.5 px-2">Actual</th>
                    <th className="py-1.5 px-2">Gross (C / D)</th>
                    <th className="py-1.5 px-2">Net</th>
                    <th className="py-1.5 px-2">Bankroll</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {paperSimDashboard.positions.slice(0, 25).map((p) => (
                    <tr key={p.id}>
                      <td className="py-1.5 px-2">#{p.target_round_id.slice(-6)}</td>
                      <td className="py-1.5 px-2">
                        <span className={p.predicted_color === "RED" ? "text-red-400 font-bold" : "text-emerald-400 font-bold"}>{p.predicted_color}</span>{" "}
                        ({(p.predicted_color_prob * 100).toFixed(1)}%) • D{p.predicted_digit} ({(p.predicted_digit_prob * 100).toFixed(1)}%)
                      </td>
                      <td className="py-1.5 px-2 text-slate-400 truncate max-w-[140px]">{p.model_version}</td>
                      <td className="py-1.5 px-2">{p.actual_digit !== null && p.actual_digit !== undefined ? `D${p.actual_digit} (${p.actual_color})` : "PENDING"}</td>
                      <td className="py-1.5 px-2">₹{p.colour_gross_return.toFixed(0)} / ₹{p.digit_gross_return.toFixed(0)}</td>
                      <td className={`py-1.5 px-2 font-bold ${p.status === "PENDING" ? "text-slate-400" : p.net_pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {p.status === "PENDING" ? "PENDING" : p.net_pnl >= 0 ? `+₹${p.net_pnl.toFixed(1)}` : `-₹${Math.abs(p.net_pnl).toFixed(1)}`}
                      </td>
                      <td className="py-1.5 px-2">₹{p.bankroll_before.toFixed(0)} → ₹{p.bankroll_after.toFixed(0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* F. PAPER PERFORMANCE & ₹20 + ₹10 TRACKER (₹300 BANKROLL)  */}
      {/* ========================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <Calculator className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                SECTION F — PAPER POSITION TRACKER (₹{colourStake} + ₹{digitStake} = ₹{colourStake + digitStake})
              </h3>
              <p className="text-[11px] text-slate-400">
                Paper-only tracker • Starting Bankroll ₹{startingBankroll} • Return vs Net Profit strictly separated • Zero loss recovery
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span>Bankroll: <strong className="text-emerald-400">₹{currentBankroll.toFixed(2)}</strong></span>
            <span>Return: <strong className="text-slate-200">₹{totalReturn.toFixed(2)} / ₹{totalStake.toFixed(0)}</strong></span>
            <span>
              Net PnL:{" "}
              <strong className={netPnL >= 0 ? "text-emerald-400" : "text-rose-400"}>
                {netPnL >= 0 ? `+₹${netPnL.toFixed(2)}` : `-₹${Math.abs(netPnL).toFixed(2)}`}
              </strong>
            </span>
            <span>Max DD: <strong className="text-amber-400">₹{maxDrawdown.toFixed(2)}</strong></span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
            <span className="text-[10px] text-slate-500 block">COLOUR-ONLY PNL</span>
            <strong className={colourOnlyPnL >= 0 ? "text-emerald-400" : "text-rose-400"}>
              {colourOnlyPnL >= 0 ? `+₹${colourOnlyPnL.toFixed(2)}` : `-₹${Math.abs(colourOnlyPnL).toFixed(2)}`}
            </strong>
          </div>
          <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
            <span className="text-[10px] text-slate-500 block">DIGIT-ONLY PNL</span>
            <strong className={digitOnlyPnL >= 0 ? "text-emerald-400" : "text-rose-400"}>
              {digitOnlyPnL >= 0 ? `+₹${digitOnlyPnL.toFixed(2)}` : `-₹${Math.abs(digitOnlyPnL).toFixed(2)}`}
            </strong>
          </div>
          <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
            <span className="text-[10px] text-slate-500 block">OUTCOME BREAKDOWN</span>
            <strong className="text-slate-200">
              {splitSummary?.wins_both ?? 0}B / {splitSummary?.wins_colour_only ?? 0}C / {splitSummary?.wins_digit_only ?? 0}D
            </strong>
          </div>
          <div className="p-2.5 rounded bg-slate-950 border border-slate-800 flex items-center gap-2">
            <div>
              <span className="text-[10px] text-slate-500 block">STAKES (₹C / ₹D / BANK)</span>
              <div className="flex items-center gap-1 mt-0.5">
                <input
                  type="number"
                  value={colourStake}
                  min={1}
                  onChange={(e) => setColourStake(Math.max(1, Number(e.target.value) || 20))}
                  className="w-12 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-slate-200 text-[11px]"
                />
                <input
                  type="number"
                  value={digitStake}
                  min={1}
                  onChange={(e) => setDigitStake(Math.max(1, Number(e.target.value) || 10))}
                  className="w-12 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-slate-200 text-[11px]"
                />
                <input
                  type="number"
                  value={startingBankroll}
                  min={50}
                  onChange={(e) => setStartingBankroll(Math.max(50, Number(e.target.value) || 300))}
                  className="w-14 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-slate-200 text-[11px]"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-950/70 p-4 rounded-xl border border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <span className="text-[10px] text-slate-500 block">PRIMARY (₹{colourStake})</span>
              <span className={`text-sm font-bold ${forecast.leading_estimate === "RED" ? "text-red-400" : "text-emerald-400"}`}>
                {forecast.leading_estimate} ({(forecast.leading_estimate_prob * 100).toFixed(1)}%)
              </span>
            </div>
            <span className="text-slate-600">+</span>
            <div>
              <span className="text-[10px] text-slate-500 block">COMPATIBLE DIGIT (₹{digitStake})</span>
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
              ? `Log Paper Position (#${authoritativeTargetRound} Archive)`
              : `Log ₹${colourStake + digitStake} Paper Position (#${authoritativeTargetRound})`}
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
                  <th className="py-1.5 px-2">Colour</th>
                  <th className="py-1.5 px-2">Digit</th>
                  <th className="py-1.5 px-2">Actual</th>
                  <th className="py-1.5 px-2">Colour PnL</th>
                  <th className="py-1.5 px-2">Digit PnL</th>
                  <th className="py-1.5 px-2">Net Combined</th>
                  <th className="py-1.5 px-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {splits.slice(0, 15).map((s) => (
                  <tr key={s.id}>
                    <td className="py-1.5 px-2">#{s.round_id.slice(-6)}</td>
                    <td className="py-1.5 px-2">{s.selected_colour} (₹{s.colour_stake})</td>
                    <td className="py-1.5 px-2">#{s.selected_digit} (₹{s.digit_stake})</td>
                    <td className="py-1.5 px-2">{s.actual_digit !== null ? `${s.actual_digit} (${s.actual_color})` : "Pending"}</td>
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

      {/* ========================================================= */}
      {/* I. GEMINI SUBAGENT — LIVE INTELLIGENCE MONITOR            */}
      {/* ========================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4 font-mono">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <Brain className="w-5 h-5 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              GEMINI SUBAGENT — LIVE INTELLIGENCE MONITOR
            </h3>
          </div>
          <span
            className={`px-2.5 py-1 rounded text-xs font-bold border ${
              agentMonitorDashboard?.is_live_online
                ? "bg-emerald-950/60 text-emerald-400 border-emerald-800"
                : "bg-slate-950 text-slate-400 border-slate-700"
            }`}
          >
            {agentMonitorDashboard?.effective_status || "MONITOR_OFFLINE"}
            {agentMonitorDashboard?.last_updated_age_secs !== null &&
            agentMonitorDashboard?.last_updated_age_secs !== undefined
              ? ` (${agentMonitorDashboard.last_updated_age_secs}s ago)`
              : ""}
          </span>
        </div>

        {agentMonitorDashboard?.latest_report ? (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-slate-950/80 border border-slate-800 rounded p-2.5">
                <div className="text-[10px] text-slate-500">LAST PROCESSED ROUND</div>
                <div className="text-slate-100 font-bold">
                  #{agentMonitorDashboard.latest_report.latest_settled_round_id.slice(-6)} (seq #{agentMonitorDashboard.latest_report.state_sequence_number})
                </div>
              </div>
              <div className="bg-slate-950/80 border border-slate-800 rounded p-2.5">
                <div className="text-[10px] text-slate-500">MONITOR VERDICT</div>
                <div className="text-cyan-300 font-bold">
                  {agentMonitorDashboard.latest_report.research_verdict}
                </div>
              </div>
              <div className="bg-slate-950/80 border border-slate-800 rounded p-2.5">
                <div className="text-[10px] text-slate-500">RUST CANDIDATE</div>
                <div className="text-slate-100 font-bold">
                  {agentMonitorDashboard.latest_report.leading_colour} / D{agentMonitorDashboard.latest_report.leading_digit}
                </div>
              </div>
              <div className="bg-slate-950/80 border border-slate-800 rounded p-2.5">
                <div className="text-[10px] text-slate-500">DATA QUALITY / REPORTS</div>
                <div className="text-slate-100 font-bold">
                  {agentMonitorDashboard.latest_report.data_quality} ({agentMonitorDashboard.total_reports} total)
                </div>
              </div>
            </div>
            <div className="bg-slate-950/60 border border-slate-800 rounded p-3 space-y-1">
              <div className="text-[10px] text-slate-500 uppercase">Current Task &amp; Findings</div>
              <div className="text-slate-300">{agentMonitorDashboard.latest_report.current_task}</div>
              {agentMonitorDashboard.latest_report.findings.map((f, idx) => (
                <div key={idx} className="text-emerald-300/90">• {f}</div>
              ))}
              {agentMonitorDashboard.latest_report.warnings.map((w, idx) => (
                <div key={idx} className="text-amber-300">⚠ {w}</div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-500">
            MONITOR OFFLINE — No native Antigravity subagent report published yet. Rust mathematical engine and paper simulator remain active.
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* J. SUSTAINED PREDICTION PERFORMANCE (70% COLOUR / 30% DIGIT) */}
      {/* ========================================================= */}
      {forecast.sustained_performance && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4 font-mono">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <Target className="w-5 h-5 text-amber-400" />
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                SUSTAINED PREDICTION PERFORMANCE (70% COLOUR / 30% EXACT DIGIT)
              </h3>
            </div>
            <span className="text-[11px] text-slate-400">
              Prospective Ledger: {forecast.sustained_performance.prospective_dataset_count} / {forecast.sustained_performance.prospective_min_target} target evaluations
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            {[
              { title: "COLOUR BENCHMARK (TARGET 70.0%)", b: forecast.sustained_performance.colour_benchmark },
              { title: "EXACT DIGIT BENCHMARK (TARGET 30.0%)", b: forecast.sustained_performance.digit_benchmark },
            ].map((item) => (
              <div key={item.title} className="bg-slate-950/70 border border-slate-800 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">{item.title}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                    item.b.status === "TARGET_MET"
                      ? "bg-emerald-950/60 text-emerald-400 border-emerald-800"
                      : item.b.status === "PERFORMANCE_UNSTABLE"
                      ? "bg-amber-950/60 text-amber-400 border-amber-800"
                      : "bg-rose-950/60 text-rose-400 border-rose-800"
                  }`}>
                    {item.b.status}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2 text-center pt-1">
                  <div className="bg-slate-900 rounded p-1.5"><div className="text-[10px] text-slate-500">L10</div><div className="text-slate-100 font-bold">{(item.b.latest_10_acc * 100).toFixed(1)}%</div></div>
                  <div className="bg-slate-900 rounded p-1.5"><div className="text-[10px] text-slate-500">L20</div><div className="text-slate-100 font-bold">{(item.b.latest_20_acc * 100).toFixed(1)}%</div></div>
                  <div className="bg-slate-900 rounded p-1.5"><div className="text-[10px] text-slate-500">L50</div><div className="text-slate-100 font-bold">{(item.b.latest_50_acc * 100).toFixed(1)}%</div></div>
                  <div className="bg-slate-900 rounded p-1.5"><div className="text-[10px] text-slate-500">L100</div><div className="text-slate-100 font-bold">{(item.b.latest_100_acc * 100).toFixed(1)}%</div></div>
                  <div className="bg-slate-900 rounded p-1.5"><div className="text-[10px] text-slate-500">ALL</div><div className="text-cyan-300 font-bold">{(item.b.overall_acc * 100).toFixed(1)}%</div></div>
                </div>
                <div className="text-[11px] text-slate-400 flex flex-wrap justify-between gap-2 pt-1">
                  <span>Hits: {item.b.correct_count}/{item.b.evaluated_count} (95% CI {(item.b.ci_95_lower * 100).toFixed(1)}%–{(item.b.ci_95_upper * 100).toFixed(1)}%)</span>
                  <span>Streaks W/L: {item.b.current_win_streak}/{item.b.current_loss_streak} (Max {item.b.longest_win_streak}/{item.b.longest_loss_streak})</span>
                </div>
                {item.title.includes("DIGIT") && (
                  <div className="text-[11px] text-slate-400">
                    Coverage: Top-2 {(item.b.top2_acc * 100).toFixed(1)}% • Top-3 {(item.b.top3_acc * 100).toFixed(1)}% • Top-5 {(item.b.top5_acc * 100).toFixed(1)}%
                  </div>
                )}
                <div className="text-[11px] text-slate-400">{item.b.status_reason}</div>
              </div>
            ))}
          </div>

          {forecast.hypothesis_tests && forecast.hypothesis_tests.length > 0 && (
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left text-[11px]">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-1.5 pr-3">Hypothesis</th>
                    <th className="py-1.5 pr-3">Statistic</th>
                    <th className="py-1.5 pr-3">p-value</th>
                    <th className="py-1.5 pr-3">Status</th>
                    <th className="py-1.5">Conclusion</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {forecast.hypothesis_tests.map((h) => (
                    <tr key={h.code}>
                      <td className="py-1.5 pr-3 text-slate-200 font-semibold">{h.code}: {h.name}</td>
                      <td className="py-1.5 pr-3">{h.statistic_name} = {h.statistic_value.toFixed(3)}</td>
                      <td className="py-1.5 pr-3">{h.p_value.toFixed(4)}</td>
                      <td className={`py-1.5 pr-3 font-bold ${h.status === "REJECTED" ? "text-amber-300" : "text-emerald-400"}`}>{h.status}</td>
                      <td className="py-1.5 text-slate-400">{h.conclusion}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* K. GAME MECHANICS, -4% HOUSE EDGE & VIOLET-ADJUSTED EV    */}
      {/* ========================================================= */}
      {forecast.game_mechanics && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4 font-mono">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <Calculator className="w-5 h-5 text-cyan-400" />
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                GAME MECHANICS, −4.00% HOUSE EDGE &amp; VIOLET-ADJUSTED EV
              </h3>
            </div>
            <span className="px-2.5 py-1 rounded text-[11px] font-bold border bg-slate-950 text-cyan-300 border-slate-700">
              {forecast.game_mechanics.rng_independence_verdict}
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-950/70 border border-slate-800 rounded p-3">
              <div className="text-[10px] text-slate-500">E[GROSS | RED]</div>
              <div className="text-base font-bold text-red-400">
                {forecast.game_mechanics.ev_red_gross.toFixed(4)}x
              </div>
              <div className="text-[10px] text-slate-500">
                Violet D0 risk: {(forecast.game_mechanics.violet_zero_prob * 100).toFixed(2)}% (1.6x)
              </div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded p-3">
              <div className="text-[10px] text-slate-500">E[GROSS | GREEN]</div>
              <div className="text-base font-bold text-emerald-400">
                {forecast.game_mechanics.ev_green_gross.toFixed(4)}x
              </div>
              <div className="text-[10px] text-slate-500">
                Violet D5 risk: {(forecast.game_mechanics.violet_five_prob * 100).toFixed(2)}% (1.6x)
              </div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded p-3">
              <div className="text-[10px] text-slate-500">E[GROSS | TOP DIGIT]</div>
              <div className="text-base font-bold text-cyan-300">
                {forecast.game_mechanics.ev_leading_digit_gross.toFixed(4)}x
              </div>
              <div className="text-[10px] text-slate-500">9.6x exact digit payout</div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded p-3">
              <div className="text-[10px] text-slate-500">HOUSE EDGE / EV LEAD</div>
              <div className="text-base font-bold text-amber-300">
                {forecast.game_mechanics.theoretical_house_edge_pct.toFixed(2)}% ({forecast.game_mechanics.ev_favoured_colour})
              </div>
              <div className="text-[10px] text-slate-500">0.9600x baseline gross return</div>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800 rounded p-3 space-y-1 text-[11px] text-slate-300">
            {forecast.game_mechanics.behavioural_guardrails.map((g, i) => (
              <div key={i}>• {g}</div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* L. DIGIT-FIRST BMA, CONDITIONAL DISTRIBUTIONS & 10x10 MATRIX */}
      {/* ========================================================= */}
      {forecast.digit_relationships && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-5 font-mono">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <GitBranch className="w-5 h-5 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                DIGIT-FIRST BMA INTELLIGENCE &amp; 10×10 TRANSITION MATRIX
              </h3>
            </div>
            <span className="px-2.5 py-1 rounded text-[11px] font-bold border bg-amber-950/60 text-amber-300 border-amber-800">
              {forecast.digit_relationships.signal_confidence_label}
            </span>
          </div>

          {/* Information-Theoretic & Regime Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-950/70 border border-slate-800 rounded p-2.5">
              <div className="text-[10px] text-slate-500">SHANNON ENTROPY H(D)</div>
              <div className="text-slate-100 font-bold">
                {forecast.digit_relationships.digit_entropy_bits.toFixed(4)} / {forecast.digit_relationships.max_entropy_bits.toFixed(4)} bits
              </div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded p-2.5">
              <div className="text-[10px] text-slate-500">MUTUAL INFO I(D_t; D_t-1)</div>
              <div className="text-cyan-300 font-bold">
                {forecast.digit_relationships.mutual_information_lag1_bits.toFixed(5)} bits
              </div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded p-2.5">
              <div className="text-[10px] text-slate-500">LAG-1 ACF (DIGIT / PARITY)</div>
              <div className="text-slate-100 font-bold">
                {forecast.digit_relationships.digit_autocorrelation_lag1.toFixed(4)} / {forecast.digit_relationships.parity_autocorrelation_lag1.toFixed(4)}
              </div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded p-2.5">
              <div className="text-[10px] text-slate-500">CHANGE-POINT Z (LAST 30)</div>
              <div className={`font-bold ${forecast.digit_relationships.regime_shift_detected ? "text-amber-300" : "text-emerald-400"}`}>
                {forecast.digit_relationships.change_point_z.toFixed(3)} ({forecast.digit_relationships.regime_shift_detected ? "SHIFT" : "STABLE"})
              </div>
            </div>
          </div>

          {/* Top 5 Digit Candidates */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-slate-400 uppercase">Top 5 Next-Digit Candidates</div>
            <div className="grid grid-cols-5 gap-2 text-xs">
              {forecast.digit_relationships.top5_digits.map((d, idx) => (
                <div key={d.digit} className="bg-slate-950/70 border border-slate-800 rounded p-2 text-center">
                  <div className="text-[10px] text-slate-500">#{idx + 1}</div>
                  <div className={`text-sm font-bold ${d.digit % 2 === 0 ? "text-red-400" : "text-emerald-400"}`}>
                    D{d.digit}
                  </div>
                  <div className="text-slate-200">{(d.probability * 100).toFixed(2)}%</div>
                </div>
              ))}
            </div>
          </div>

          {/* RED vs GREEN Conditional Digit Distributions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="bg-slate-950/70 border border-red-900/40 rounded p-3 space-y-2">
              <div className="text-[11px] font-bold text-red-400 uppercase">P(Digit | RED) — Even Digits [0,2,4,6,8]</div>
              <div className="space-y-1">
                {forecast.digit_relationships.red_conditional_digits.map((c) => (
                  <div key={c.digit} className="flex justify-between text-slate-300">
                    <span>D{c.digit} {c.digit === 0 ? "(RED+VIOLET)" : ""}</span>
                    <span>
                      {(c.conditional_prob_given_color * 100).toFixed(2)}% cond ({(c.probability * 100).toFixed(2)}% abs)
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-slate-950/70 border border-emerald-900/40 rounded p-3 space-y-2">
              <div className="text-[11px] font-bold text-emerald-400 uppercase">P(Digit | GREEN) — Odd Digits [1,3,5,7,9]</div>
              <div className="space-y-1">
                {forecast.digit_relationships.green_conditional_digits.map((c) => (
                  <div key={c.digit} className="flex justify-between text-slate-300">
                    <span>D{c.digit} {c.digit === 5 ? "(GREEN+VIOLET)" : ""}</span>
                    <span>
                      {(c.conditional_prob_given_color * 100).toFixed(2)}% cond ({(c.probability * 100).toFixed(2)}% abs)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 10x10 Digit Transition Matrix */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-slate-400 uppercase">
              10×10 Digit Transition Probability Matrix P(Next | Prev) (%)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-center text-[10px] border-collapse">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-1 px-1.5 text-left">Prev \ Next</th>
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                      <th key={d} className="py-1 px-1.5">D{d}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {forecast.digit_relationships.transition_matrix.map((row) => (
                    <tr key={row.prev_digit}>
                      <td className="py-1 px-1.5 text-left font-bold text-slate-200">
                        D{row.prev_digit} ({row.total_from_prev})
                      </td>
                      {row.probs.map((p, idx) => (
                        <td key={idx} className={`py-1 px-1.5 ${p >= 0.13 ? "text-cyan-300 font-bold" : "text-slate-400"}`}>
                          {(p * 100).toFixed(1)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top Pairs, Triplets & BMA Weights */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-[11px]">
            <div className="bg-slate-950/70 border border-slate-800 rounded p-3 space-y-1.5">
              <div className="font-bold text-slate-300 uppercase">BMA Posterior Weights (8 Digit Models)</div>
              {forecast.digit_relationships.bma_weights.map((bw) => (
                <div key={bw.model_id} className="flex justify-between text-slate-400">
                  <span className="truncate pr-2">{bw.model_name}</span>
                  <span className="text-cyan-300 font-bold">{(bw.weight * 100).toFixed(1)}% (LL {bw.oos_log_loss.toFixed(4)})</span>
                </div>
              ))}
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded p-3 space-y-1.5">
              <div className="font-bold text-slate-300 uppercase">Top Digit Pairs &amp; Triplets vs Expected</div>
              <div className="text-slate-400">
                Pairs: {forecast.digit_relationships.top_pairs.map((p) => `${p.sequence}(${p.count}/${p.expected.toFixed(1)})`).join(", ")}
              </div>
              <div className="text-slate-400">
                Triplets: {forecast.digit_relationships.top_triplets.map((t) => `${t.sequence}(${t.count}/${t.expected.toFixed(2)})`).join(", ")}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
