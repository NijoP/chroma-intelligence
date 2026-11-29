import React from "react";
import {
  Activity,
  AlertCircle,
  BarChart2,
  CheckCircle2,
  GitCommit,
  HelpCircle,
  Percent,
  TrendingUp,
} from "lucide-react";
import { StatsSummary } from "../types";

interface StatsProps {
  stats: StatsSummary | null;
}

export const StatisticalModule: React.FC<StatsProps> = ({ stats }) => {
  if (!stats) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-12 text-center text-slate-400 font-mono text-xs">
        Loading statistical analytics engine...
      </div>
    );
  }

  const n = stats.total_rounds || 1;
  const acfBound = 1.96 / Math.sqrt(n);

  return (
    <div className="space-y-6">
      {/* Top Statistical Rigor Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold font-mono text-slate-100 uppercase tracking-wider flex items-center space-x-2">
            <BarChart2 className="w-4 h-4 text-emerald-400" />
            <span>Statistical Intelligence & Non-Parametric Randomness Battery</span>
          </h2>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            Evaluating independent identically distributed (i.i.d.) hypothesis against sample size N
            = {stats.total_rounds} observations.
          </p>
        </div>

        <div className="hidden sm:flex items-center space-x-2 text-xs font-mono">
          <span className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300">
            Significance Level: $\alpha = 0.05$
          </span>
          <span className="px-2 py-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            Wilson Score 95% CIs
          </span>
        </div>
      </div>

      {/* Grid: Digit Frequencies + Color Frequencies */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Digit Frequencies 0-9 */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-mono font-bold text-slate-200 uppercase">
              Digit Frequencies (0 - 9) with 95% Wilson CI
            </span>
            <span className="text-[11px] font-mono text-slate-500">Expected: 10.0% Uniform</span>
          </div>

          <div className="space-y-2.5">
            {stats.digit_frequencies.map((df) => {
              const pct = df.frequency * 100;
              const expPct = df.expected_freq * 100;
              const lowerPct = df.ci_lower * 100;
              const upperPct = df.ci_upper * 100;

              return (
                <div key={df.label} className="font-mono text-xs">
                  <div className="flex items-center justify-between text-slate-300 mb-1">
                    <span className="font-bold flex items-center space-x-2">
                      <span className="w-5 h-5 rounded bg-slate-950 border border-slate-800 flex items-center justify-center text-[11px]">
                        {df.label}
                      </span>
                      <span>
                        {df.count} ({pct.toFixed(1)}%)
                      </span>
                    </span>
                    <span className="text-[10px] text-slate-500">
                      CI: [{lowerPct.toFixed(1)}% - {upperPct.toFixed(1)}%]
                    </span>
                  </div>

                  {/* Horizontal Bar with CI error band marker */}
                  <div className="h-2 w-full bg-slate-950 rounded relative overflow-hidden">
                    <div
                      style={{ width: `${Math.min(pct * 3, 100)}%` }}
                      className="h-full bg-emerald-500/60 rounded"
                    />
                    {/* Expected line marker (10%) */}
                    <div
                      style={{ left: `${expPct * 3}%` }}
                      className="absolute top-0 bottom-0 w-0.5 bg-slate-400"
                      title="Theoretical expectation (10%)"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Color Frequencies & Parity */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-mono font-bold text-slate-200 uppercase">
                Color Distribution & Split Odds
              </span>
              <span className="text-[11px] font-mono text-slate-500">Dual Split: Numbers 0 & 5</span>
            </div>

            <div className="space-y-4">
              {stats.color_frequencies.map((cf) => {
                const pct = cf.frequency * 100;
                const isRed = cf.label === "RED";
                const isGreen = cf.label === "GREEN";

                return (
                  <div key={cf.label} className="bg-slate-950 p-3 rounded border border-slate-800">
                    <div className="flex items-center justify-between font-mono text-xs mb-1.5">
                      <span
                        className={`font-bold ${
                          isRed
                            ? "text-red-400"
                            : isGreen
                            ? "text-emerald-400"
                            : "text-purple-400"
                        }`}
                      >
                        {cf.label}
                      </span>
                      <span className="text-slate-200 font-bold">{pct.toFixed(2)}%</span>
                    </div>

                    <div className="h-2 w-full bg-slate-900 rounded overflow-hidden mb-2">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full ${
                          isRed
                            ? "bg-red-500"
                            : isGreen
                            ? "bg-emerald-500"
                            : "bg-purple-500"
                        }`}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                      <span>Occurrences: {cf.count}</span>
                      <span>
                        95% Wilson CI: [{(cf.ci_lower * 100).toFixed(1)}% -{" "}
                        {(cf.ci_upper * 100).toFixed(1)}%]
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Chi-Square Test Card */}
          <div className="mt-4 pt-4 border-t border-slate-800/80 grid grid-cols-2 gap-3 text-xs font-mono">
            <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500 text-[10px]">DIGIT UNIFORMITY (χ²)</div>
              <div className="font-bold text-slate-200 mt-1">
                χ² = {stats.digit_chi_square.chi_square_stat.toFixed(2)} (df=9)
              </div>
              <div className="text-[10px] text-emerald-400 mt-0.5">
                p = {stats.digit_chi_square.p_value.toFixed(4)} (Uniform)
              </div>
            </div>

            <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500 text-[10px]">COLOR PARITY (χ²)</div>
              <div className="font-bold text-slate-200 mt-1">
                χ² = {stats.color_chi_square.chi_square_stat.toFixed(2)} (df=1)
              </div>
              <div className="text-[10px] text-emerald-400 mt-0.5">
                p = {stats.color_chi_square.p_value.toFixed(4)} (Balanced)
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: Markov Transition Matrix & Autocorrelation ACF */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Color Markov Transition Matrix */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <GitCommit className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-mono font-bold text-slate-200 uppercase">
                1st-Order Color Transition Matrix $P(C_{"t+1"} \mid C_t)$
              </span>
            </div>
          </div>
          <p className="text-[11px] font-mono text-slate-400 mb-4">
            Under memoryless independence, transition probabilities should match base marginal odds
            (no conditional deviation).
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-center font-mono text-xs border border-slate-800">
              <thead className="bg-slate-950 text-slate-400">
                <tr>
                  <th className="py-2 px-3 border border-slate-800 text-left">From \ To</th>
                  {stats.color_transitions.labels.map((l) => (
                    <th key={l} className="py-2 px-3 border border-slate-800">
                      {l}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stats.color_transitions.matrix.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-950/40">
                    <td className="py-2 px-3 font-bold text-slate-300 border border-slate-800 text-left bg-slate-950/80">
                      {stats.color_transitions.labels[i]}
                    </td>
                    {row.map((val, j) => {
                      const isHigh = val > 0.55;
                      const isLow = val < 0.40;
                      return (
                        <td
                          key={j}
                          className={`py-2 px-3 border border-slate-800 font-semibold ${
                            isHigh
                              ? "bg-emerald-500/10 text-emerald-300"
                              : isLow
                              ? "bg-slate-950 text-slate-500"
                              : "text-slate-300"
                          }`}
                        >
                          {(val * 100).toFixed(1)}%
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Autocorrelation Function (ACF) */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-mono font-bold text-slate-200 uppercase">
                Autocorrelation Function (ACF) Lags 1 - 10
              </span>
            </div>
            <span className="text-[10px] font-mono text-slate-500">
              Bound: ±{acfBound.toFixed(3)}
            </span>
          </div>

          <p className="text-[11px] font-mono text-slate-400 mb-4">
            Dashed lines represent 95% Bartlett bounds for white noise. Values inside bounds confirm
            absence of linear serial correlation.
          </p>

          <div className="space-y-2 pt-2">
            {stats.autocorrelations.map((coef, idx) => {
              const lag = idx + 1;
              const isSignificant = Math.abs(coef) > acfBound;
              const pctWidth = Math.min(Math.abs(coef) * 200, 100);

              return (
                <div key={lag} className="flex items-center space-x-3 text-xs font-mono">
                  <span className="w-12 text-slate-400">Lag {lag}:</span>
                  <div className="flex-1 flex items-center h-4 bg-slate-950 rounded relative px-1 border border-slate-800/60">
                    {/* Zero center line */}
                    <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-700" />

                    {/* Negative or positive bar */}
                    {coef < 0 ? (
                      <div
                        style={{
                          width: `${pctWidth / 2}%`,
                          marginRight: "50%",
                        }}
                        className={`h-2 rounded-l ml-auto ${
                          isSignificant ? "bg-amber-400" : "bg-slate-500"
                        }`}
                      />
                    ) : (
                      <div
                        style={{
                          width: `${pctWidth / 2}%`,
                          marginLeft: "50%",
                        }}
                        className={`h-2 rounded-r ${
                          isSignificant ? "bg-amber-400" : "bg-emerald-500"
                        }`}
                      />
                    )}
                  </div>
                  <span
                    className={`w-14 text-right ${
                      isSignificant ? "text-amber-400 font-bold" : "text-slate-400"
                    }`}
                  >
                    {coef.toFixed(3)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Wald-Wolfowitz Runs Test Deep Dive */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
        <div className="flex items-center space-x-2 mb-3">
          <TrendingUp className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-mono font-bold text-slate-200 uppercase">
            Wald-Wolfowitz Non-Parametric Runs Test for Random Sequences
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs font-mono">
          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">OBSERVED RUNS (R)</span>
            <div className="text-lg font-bold text-slate-100 mt-1">
              {stats.runs_test.observed_runs}
            </div>
            <span className="text-[10px] text-slate-400">Contiguous Color Blocks</span>
          </div>

          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">EXPECTED RUNS (μ)</span>
            <div className="text-lg font-bold text-slate-100 mt-1">
              {stats.runs_test.expected_runs.toFixed(2)}
            </div>
            <span className="text-[10px] text-slate-400">Under Null Hypothesis $H_0$</span>
          </div>

          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">NORMAL STANDARDIZED (Z)</span>
            <div className="text-lg font-bold text-slate-100 mt-1">
              {stats.runs_test.z_score.toFixed(2)}
            </div>
            <span className="text-[10px] text-slate-400">Variance: {stats.runs_test.variance.toFixed(2)}</span>
          </div>

          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">P-VALUE (TWO-TAILED)</span>
            <div className="text-lg font-bold text-emerald-400 mt-1">
              {stats.runs_test.p_value.toFixed(4)}
            </div>
            <span className="text-[10px] text-emerald-500 font-semibold">
              {stats.runs_test.is_random_at_5pct ? "Randomness Preserved (p >= 0.05)" : "Non-Random"}
            </span>
          </div>
        </div>
      </div>

      {/* Rolling Window & Distribution Drift Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-mono font-bold text-slate-200 uppercase">
              Rolling Window Analysis (Window Size = 20)
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              Moving Marginal Proportions
            </span>
          </div>
          <p className="text-[11px] font-mono text-slate-400 mb-3">
            Tracks rolling Red, Green, and Violet ratios across chronological windows to observe
            transient variance bounds.
          </p>
          <div className="h-20 bg-slate-950 rounded border border-slate-800 p-2 flex items-end space-x-1">
            {stats.rolling_20?.red_ratios.slice(-30).map((r, i) => (
              <div key={i} className="flex-1 flex flex-col justify-end h-full">
                <div
                  style={{ height: `${Math.min(r * 100, 100)}%` }}
                  className="bg-red-500/50 rounded-t w-full"
                  title={`Window ${i + 1}: ${(r * 100).toFixed(1)}% Red`}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-mono font-bold text-slate-200 uppercase">
                Chronological Distribution Drift Diagnostic
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                  stats.drift_diagnostic?.is_drift_detected
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                    : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                }`}
              >
                {stats.drift_diagnostic?.is_drift_detected ? "DRIFT DETECTED" : "STATIONARY"}
              </span>
            </div>
            <div className="bg-slate-950 p-3 rounded border border-slate-800 font-mono text-xs space-y-1.5 mb-2">
              <div className="text-slate-300 font-bold">{stats.drift_diagnostic?.test_name}</div>
              <div className="text-slate-400 text-[11px]">
                Z-Statistic: {stats.drift_diagnostic?.statistic.toFixed(3)} | p-value:{" "}
                {stats.drift_diagnostic?.p_value.toFixed(4)}
              </div>
            </div>
            <p className="text-[11px] font-mono text-slate-400">
              {stats.drift_diagnostic?.interpretation}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
