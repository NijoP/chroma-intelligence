import React, { useState, useEffect } from "react";
import {
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  Clock,
  Lock,
  ArrowUpRight,
  TrendingUp,
  AlertTriangle,
  Info,
  CheckCircle2,
  XCircle,
  Hash,
  Layers,
  BarChart2,
  Scale,
  RefreshCw,
} from "lucide-react";
import {
  ColorIndicatorProb,
  DigitProb,
  NextColourForecast,
  ObservationStatus,
  PaperPredictionScore,
} from "../types";
import { fetchNextColourForecast, fetchObservationStatus } from "../api";

interface NextColourModuleProps {
  countdown: number;
  phase: string;
  currentRoundId: string;
}

export const NextColourModule: React.FC<NextColourModuleProps> = ({
  countdown,
  phase,
  currentRoundId,
}) => {
  const [forecast, setForecast] = useState<NextColourForecast | null>(null);
  const [obsStatus, setObsStatus] = useState<ObservationStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [showObsModal, setShowObsModal] = useState(false);

  const loadForecastData = async () => {
    try {
      const [fData, oData] = await Promise.all([
        fetchNextColourForecast(),
        fetchObservationStatus(),
      ]);
      setForecast(fData);
      setObsStatus(oData);
    } catch (err) {
      console.error("Failed to load forecast data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadForecastData();
    const interval = setInterval(loadForecastData, 5000);
    return () => clearInterval(interval);
  }, []);

  if (loading || !forecast) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-400 font-mono">
        <RefreshCw className="w-6 h-6 animate-spin mr-3 text-emerald-400" />
        Computing next round probability distribution...
      </div>
    );
  }

  const redIndicator = forecast.color_indicators.find((c) => c.color === "RED");
  const greenIndicator = forecast.color_indicators.find((c) => c.color === "GREEN");
  const violetIndicator = forecast.color_indicators.find((c) => c.color === "VIOLET");

  const isLocked = phase === "BETTING_LOCKED";

  // Tri-State Research Status Styles
  const getStatusBadge = () => {
    switch (forecast.research_intelligence_state) {
      case "VALIDATED_EXPERIMENTAL_MODEL":
        return {
          bg: "bg-emerald-500/10 border-emerald-500/30 text-emerald-400",
          icon: <ShieldCheck className="w-4 h-4 text-emerald-400" />,
          label: "GREEN: VALIDATED EXPERIMENTAL MODEL",
          sub: "OOS Brier Skill Score > 0 (p < 0.05)",
        };
      case "RESEARCH_IN_PROGRESS":
        return {
          bg: "bg-amber-500/10 border-amber-500/30 text-amber-400",
          icon: <AlertTriangle className="w-4 h-4 text-amber-400" />,
          label: "YELLOW: RESEARCH IN PROGRESS",
          sub: "Sample size N < 50, null hypothesis unrejected",
        };
      default:
        return {
          bg: "bg-slate-800/80 border-slate-700 text-slate-300",
          icon: <ShieldAlert className="w-4 h-4 text-slate-400" />,
          label: "GREY: NO VALIDATED PREDICTIVE SIGNAL",
          sub: "Fail-closed default: Past rounds do not statistically predict RNG",
        };
    }
  };

  const statusBadge = getStatusBadge();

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
                  NEXT COLOUR INTELLIGENCE & FORECAST
                </h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-slate-800 text-slate-400 border border-slate-700">
                  Pre-Reveal Model
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Target Round:{" "}
                <span className="font-mono font-semibold text-emerald-400">
                  #{forecast.target_round_id}
                </span>{" "}
                • Bayesian Dirichlet-Multinomial & 10-Digit Distribution
              </p>
            </div>
          </div>
        </div>

        {/* Status Badges */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Live Observation State Pill */}
          <button
            onClick={() => setShowObsModal(true)}
            className="flex items-center space-x-2 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20"
          >
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span>OBSERVATION: SESSION TOKEN BOUNDARY</span>
            <Info className="w-3.5 h-3.5 ml-1 text-amber-400/80" />
          </button>

          {/* Research Status Tri-State Badge */}
          <div
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg border text-xs font-mono ${statusBadge.bg}`}
          >
            {statusBadge.icon}
            <div>
              <span className="font-semibold block">{statusBadge.label}</span>
              <span className="text-[10px] opacity-80 block">{statusBadge.sub}</span>
            </div>
          </div>

          {/* Phase & Freeze Countdown */}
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
              <span className="text-base font-bold">
                {countdown}s remaining
              </span>
            </div>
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
                Holdout Split 70/30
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
          </div>

          {/* Epistemic Risk Warning Banner */}
          <div className="mt-5 pt-4 border-t border-slate-800 text-[11px] text-slate-400 leading-relaxed space-y-1">
            <div className="flex items-start space-x-1.5 text-amber-400/90 font-medium">
              <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>Scientific Epistemic Boundary:</span>
            </div>
            <p>
              Pre-round distribution estimate. Past rounds do not dictate future outcomes in a cryptographically random process. Never assume guaranteed winning.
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

          {/* Overlapping Probabilities Explanation Banner */}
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
                Overlapping Space
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {forecast.indicator_sum_explanation}
            </p>
          </div>
        </div>
      </div>

      {/* 3. 10-Digit Distribution Bar Chart */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="font-mono text-sm font-bold text-slate-100 flex items-center">
              <BarChart2 className="w-4 h-4 mr-2 text-emerald-400" />
              10-Digit Discrete Probability Distribution P(0) … P(9)
            </h3>
            <p className="text-xs text-slate-400">
              Individual digit probabilities strictly sum to 1.00 (100.0%). Reference uniform line = 10.0%.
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

      {/* 4. Model Forecast Comparison Matrix */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="font-mono text-sm font-bold text-slate-100 flex items-center">
              <Layers className="w-4 h-4 mr-2 text-indigo-400" />
              Pre-Reveal Model Comparison Matrix
            </h3>
            <p className="text-xs text-slate-400">
              Evaluating candidate algorithms against the null hypothesis using out-of-sample Brier Skill Score.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs font-mono text-left">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 px-3">Model Architecture</th>
                <th className="py-2.5 px-3">P(Red)</th>
                <th className="py-2.5 px-3">P(Green)</th>
                <th className="py-2.5 px-3">P(Violet)</th>
                <th className="py-2.5 px-3">Leading Pick</th>
                <th className="py-2.5 px-3">OOS Brier</th>
                <th className="py-2.5 px-3">Skill Score (BSS)</th>
                <th className="py-2.5 px-3">Validation Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {forecast.models_comparison.map((m) => (
                <tr key={m.model_id} className="hover:bg-slate-800/30">
                  <td className="py-2.5 px-3 font-semibold text-slate-200">
                    {m.model_name}
                  </td>
                  <td className="py-2.5 px-3 text-red-400">{(m.prob_red * 100).toFixed(1)}%</td>
                  <td className="py-2.5 px-3 text-emerald-400">{(m.prob_green * 100).toFixed(1)}%</td>
                  <td className="py-2.5 px-3 text-purple-400">{(m.prob_violet * 100).toFixed(1)}%</td>
                  <td className="py-2.5 px-3 font-bold text-slate-100">{m.leading_pick}</td>
                  <td className="py-2.5 px-3 text-slate-300">{m.oos_brier.toFixed(4)}</td>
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
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] uppercase font-semibold ${
                        m.status === "VALIDATED_EXPERIMENTAL_MODEL"
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                          : m.status === "BENCHMARK"
                          ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/30"
                          : "bg-slate-800 text-slate-400 border border-slate-700"
                      }`}
                    >
                      {m.status.replace(/_/g, " ")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Paper Prediction Scoring & Calibration Ledger */}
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
