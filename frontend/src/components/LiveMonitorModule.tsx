import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Coins,
  History,
  Lock,
  Radio,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { createPaperBet } from "../api";
import { PaperBet, Round, GameRoundState } from "../types";
import { useChromaLiveClock } from "../context/ChromaSyncContext";

interface LiveMonitorProps {
  countdown: number | null;
  phase: string;
  currentRoundId: string;
  latestRound: Round | null;
  paperBets: PaperBet[];
  onBetPlaced: () => void;
  roundState?: GameRoundState | null;
}

export const LiveMonitorModule: React.FC<LiveMonitorProps> = ({
  countdown,
  phase,
  currentRoundId,
  latestRound,
  paperBets,
  onBetPlaced,
  roundState,
}) => {
  const [selectedTarget, setSelectedTarget] = useState<string>("GREEN");
  const [stake, setStake] = useState<number>(100);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const { liveFeedStatus, countdownTotalSecs, observationAgeSecs } = useChromaLiveClock();

  const hasLiveCountdown =
    countdown !== null &&
    countdown !== undefined &&
    (liveFeedStatus === "CONNECTED_FRESH" || liveFeedStatus === "CONNECTED_IDLE");
  const isLocked = phase === "BETTING_LOCKED" || phase === "ROUND_SETTLED";
  const ringDenominator = Math.max(countdownTotalSecs || countdown || 10, 1);

  const handlePlacePaperBet = async () => {
    if (isLocked) {
      setFeedback("Betting window is locked for this round.");
      return;
    }
    setIsSubmitting(true);
    setFeedback(null);
    try {
      await createPaperBet(currentRoundId, "MANUAL_PAPER_SIM", selectedTarget, stake);
      setFeedback(`Paper simulation bet of ₹${stake} on ${selectedTarget} submitted successfully.`);
      onBetPlaced();
    } catch (err: any) {
      setFeedback(`Error: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentBankroll = paperBets.length > 0 ? paperBets[0].bankroll_after : 10000.0;

  return (
    <div className="space-y-6">
      {/* State Machine Flow Diagram */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
        <div className="text-xs font-mono text-slate-400 mb-3 uppercase tracking-wider flex items-center space-x-2">
          <Radio className="w-4 h-4 text-emerald-400" />
          <span>Observed Round State Machine Lifecycle</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs font-mono">
          <div
            className={`p-2.5 rounded border ${
              phase === "BETTING_OPEN" && hasLiveCountdown && (countdown ?? 0) > 8
                ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-400"
                : "bg-slate-950 border-slate-800 text-slate-500"
            }`}
          >
            <div className="font-bold">1. INIT</div>
            <div className="text-[10px] text-slate-400">Hash Pre-Commit</div>
          </div>

          <div
            className={`p-2.5 rounded border ${
              phase === "BETTING_OPEN"
                ? "bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-sm"
                : "bg-slate-950 border-slate-800 text-slate-500"
            }`}
          >
            <div className="font-bold">2. OPEN</div>
            <div className="text-[10px] text-slate-400">Window T-10s</div>
          </div>

          <div
            className={`p-2.5 rounded border ${
              phase === "BETTING_LOCKED"
                ? "bg-amber-500/20 border-amber-500 text-amber-300 shadow-sm"
                : "bg-slate-950 border-slate-800 text-slate-500"
            }`}
          >
            <div className="font-bold">3. LOCKED</div>
            <div className="text-[10px] text-slate-400">Cutoff T-4s</div>
          </div>

          <div
            className={`p-2.5 rounded border ${
              phase === "ROUND_SETTLED"
                ? "bg-purple-500/20 border-purple-500 text-purple-300 shadow-sm"
                : "bg-slate-950 border-slate-800 text-slate-500"
            }`}
          >
            <div className="font-bold">4. REVEAL</div>
            <div className="text-[10px] text-slate-400">RNG Plaintext</div>
          </div>

          <div className="p-2.5 rounded border bg-slate-950 border-slate-800 text-slate-400">
            <div className="font-bold">5. SETTLE</div>
            <div className="text-[10px] text-slate-500">Ledger Persist</div>
          </div>
        </div>
      </div>

      {/* Main Grid: Active Round Monitor + Paper Bet Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Circular Countdown & Active Round Inspection */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-lg p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-6">
              <div>
                <span className="text-xs font-mono text-slate-400 uppercase">Active Round ID</span>
                <div className="text-xl font-bold font-mono text-slate-100 flex items-center space-x-2">
                  <span>#{roundState?.current_round_id || currentRoundId}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-xs uppercase font-mono ${
                      isLocked
                        ? "bg-red-500/20 text-red-400 border border-red-500/30"
                        : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                    }`}
                  >
                    {roundState?.game_phase || phase}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] uppercase font-mono border ${
                      liveFeedStatus === "CONNECTED_FRESH" || liveFeedStatus === "CONNECTED_IDLE"
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                        : liveFeedStatus === "SOURCE_NOT_VERIFIED" || liveFeedStatus === "STALE"
                        ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                        : liveFeedStatus === "HISTORICAL_ONLY"
                        ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                        : "bg-slate-800 text-slate-400 border-slate-700"
                    }`}
                  >
                    {liveFeedStatus}
                    {observationAgeSecs !== null ? ` (${observationAgeSecs}s ago)` : ""}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <span className="text-xs font-mono text-slate-400 uppercase">Virtual Bankroll</span>
                <div className="text-xl font-bold font-mono text-emerald-400">
                  ₹{currentBankroll.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            {/* Countdown Display Centerpiece */}
            <div className="flex flex-col items-center justify-center my-8">
              <div className="relative w-44 h-44 flex items-center justify-center">
                {/* SVG Progress Circle */}
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="88"
                    cy="88"
                    r="72"
                    stroke="currentColor"
                    strokeWidth="8"
                    className="text-slate-800"
                    fill="transparent"
                  />
                  <circle
                    cx="88"
                    cy="88"
                    r="72"
                    stroke="currentColor"
                    strokeWidth="8"
                    className={`transition-all duration-1000 ${
                      !hasLiveCountdown ? "text-slate-700" : (countdown ?? 0) <= 4 ? "text-amber-500" : "text-emerald-500"
                    }`}
                    fill="transparent"
                    strokeDasharray={452.39}
                    strokeDashoffset={
                      hasLiveCountdown
                        ? 452.39 * (1 - Math.min(1, Math.max(0, (countdown ?? 0) / ringDenominator)))
                        : 452.39
                    }
                    strokeLinecap="round"
                  />
                </svg>

                <div className="absolute flex flex-col items-center">
                  <span className="text-4xl font-mono font-bold text-slate-100">
                    {hasLiveCountdown ? (
                      <>
                        {countdown}
                        <span className="text-sm font-normal text-slate-500">s</span>
                      </>
                    ) : (
                      <span className="text-xl text-slate-400">UNKNOWN</span>
                    )}
                  </span>
                  <span
                    className={`text-[10px] font-mono tracking-wider uppercase font-semibold ${
                      !hasLiveCountdown ? "text-slate-500" : (countdown ?? 0) <= 4 ? "text-amber-400" : "text-emerald-400"
                    }`}
                  >
                    {!hasLiveCountdown
                      ? roundState?.countdown_semantics || "UNVERIFIED TIMER"
                      : isLocked
                      ? "CUTOFF SEALED"
                      : "OBSERVING"}
                  </span>
                </div>
              </div>

              <p className="mt-4 text-xs font-mono text-slate-400 text-center max-w-sm">
                Outcome generation is strictly server-side. Pre-commitment SHA-256 hash is verified
                upon round settlement.
              </p>
            </div>
          </div>

          {/* Latest Settled Round Card */}
          {latestRound && (
            <div className="bg-slate-950 border border-slate-800 rounded p-4 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div
                  className={`w-10 h-10 rounded flex items-center justify-center text-lg font-bold font-mono ${
                    latestRound.primary_color === "RED"
                      ? "bg-red-500/20 text-red-400 border border-red-500/30"
                      : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                  }`}
                >
                  {latestRound.digit ?? "-"}
                </div>
                <div>
                  <div className="text-xs font-mono text-slate-400">
                    Settled Round #{latestRound.round_id}
                  </div>
                  <div className="text-sm font-mono font-bold text-slate-200">
                    {latestRound.color_display}
                  </div>
                </div>
              </div>

              <div className="text-right text-xs font-mono text-slate-500">
                <div>Hash Verification:</div>
                <div className="text-emerald-400 font-semibold truncate max-w-[150px]">
                  {latestRound.evidence_ref}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Col: Paper-Only Bet Simulator (No Real Money) */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 pb-3 border-b border-slate-800 mb-4">
              <Coins className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-semibold font-mono text-slate-200 uppercase tracking-wider">
                Paper-Only Simulation Slip
              </h2>
            </div>

            {/* Mandatory Warning Notice */}
            <div className="bg-amber-500/10 border border-amber-500/30 rounded p-3 mb-4 flex items-start space-x-2">
              <ShieldAlert className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
              <p className="text-[11px] font-mono text-amber-300 leading-tight">
                <strong>PAPER TEST HARNESS ONLY.</strong> No real money or live bets can be placed.
                Used solely to evaluate theoretical drawdowns under game house edge.
              </p>
            </div>

            {/* Color Selectors */}
            <div className="space-y-3 mb-4">
              <label className="text-xs font-mono text-slate-400">Target Selection:</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTarget("GREEN")}
                  className={`py-2 px-3 rounded text-xs font-mono font-bold border transition-colors cursor-pointer ${
                    selectedTarget === "GREEN"
                      ? "bg-emerald-500 text-slate-950 border-emerald-400"
                      : "bg-slate-950 text-emerald-400 border-slate-800 hover:border-emerald-500/50"
                  }`}
                >
                  GREEN (1.96x)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTarget("VIOLET")}
                  className={`py-2 px-3 rounded text-xs font-mono font-bold border transition-colors cursor-pointer ${
                    selectedTarget === "VIOLET"
                      ? "bg-purple-500 text-slate-950 border-purple-400"
                      : "bg-slate-950 text-purple-400 border-slate-800 hover:border-purple-500/50"
                  }`}
                >
                  VIOLET (4.5x)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTarget("RED")}
                  className={`py-2 px-3 rounded text-xs font-mono font-bold border transition-colors cursor-pointer ${
                    selectedTarget === "RED"
                      ? "bg-red-500 text-slate-950 border-red-400"
                      : "bg-slate-950 text-red-400 border-slate-800 hover:border-red-500/50"
                  }`}
                >
                  RED (1.96x)
                </button>
              </div>

              {/* Number Buttons 0-9 */}
              <div className="mt-2">
                <span className="text-[11px] font-mono text-slate-500">Or Exact Number (9.0x):</span>
                <div className="grid grid-cols-5 gap-1.5 mt-1">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setSelectedTarget(`NUMBER_${num}`)}
                      className={`py-1.5 rounded text-xs font-mono font-bold border cursor-pointer ${
                        selectedTarget === `NUMBER_${num}`
                          ? "bg-slate-200 text-slate-950 border-white"
                          : "bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Stake Input */}
            <div className="space-y-1.5 mb-4">
              <label className="text-xs font-mono text-slate-400">Simulation Stake (₹):</label>
              <input
                type="number"
                value={stake}
                onChange={(e) => setStake(Math.max(10, Number(e.target.value)))}
                min="10"
                step="10"
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 text-sm font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {feedback && (
              <div className="text-xs font-mono text-emerald-400 bg-emerald-500/10 p-2.5 rounded border border-emerald-500/30 mb-4">
                {feedback}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={isLocked || isSubmitting}
            onClick={handlePlacePaperBet}
            className={`w-full py-2.5 rounded font-mono text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              isLocked
                ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                : "bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md"
            }`}
          >
            {isLocked ? "Betting Window Locked" : `Log Paper Simulation (₹${stake})`}
          </button>
        </div>
      </div>
    </div>
  );
};
