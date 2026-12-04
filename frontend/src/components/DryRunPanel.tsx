import React, { useCallback, useEffect, useState } from "react";
import { Activity, Clock, Play, Square, CheckCircle2 } from "lucide-react";
import { controlDryRun, fetchDryRunStatus } from "../api";
import { DryRunSessionReport } from "../types";

export const DryRunPanel: React.FC = () => {
  const [session, setSession] = useState<DryRunSessionReport | null>(null);
  const [durationMins, setDurationMins] = useState<number>(120);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await fetchDryRunStatus();
      setSession(s);
    } catch (_) {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  const handleControl = async (action: "START" | "STOP" | "COMPLETE") => {
    setBusy(true);
    try {
      const s = await controlDryRun(action, durationMins);
      setSession(s);
    } finally {
      setBusy(false);
    }
  };

  const fmtTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4 font-mono">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center space-x-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              1–2 HOUR DRY-RUN PIPELINE VALIDATION
            </h3>
            {session && (
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                session.status === "ACTIVE"
                  ? "bg-emerald-950/60 text-emerald-400 border-emerald-800"
                  : session.status === "COMPLETED"
                  ? "bg-cyan-950/60 text-cyan-300 border-cyan-800"
                  : "bg-slate-950 text-slate-400 border-slate-700"
              }`}>
                {session.status}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Validates live bridge uptime, background-tab delivery, latency, and frozen-ledger completeness (not proof of edge).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={durationMins}
            onChange={(e) => setDurationMins(Number(e.target.value))}
            disabled={busy || session?.status === "ACTIVE"}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
          >
            <option value={60}>1 Hour (60m)</option>
            <option value={90}>1.5 Hours (90m)</option>
            <option value={120}>2 Hours (120m)</option>
          </select>
          <button
            onClick={() => handleControl("START")}
            disabled={busy}
            className="px-3 py-1 rounded text-xs bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-800 flex items-center space-x-1"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Start Dry Run</span>
          </button>
          {session?.status === "ACTIVE" && (
            <>
              <button
                onClick={() => handleControl("COMPLETE")}
                disabled={busy}
                className="px-2.5 py-1 rounded text-xs bg-cyan-950/70 hover:bg-cyan-900/70 text-cyan-300 border border-cyan-800 flex items-center space-x-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Finalize Report</span>
              </button>
              <button
                onClick={() => handleControl("STOP")}
                disabled={busy}
                className="px-2.5 py-1 rounded text-xs bg-rose-950/70 hover:bg-rose-900/70 text-rose-300 border border-rose-800 flex items-center space-x-1"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            </>
          )}
        </div>
      </div>

      {session ? (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-slate-950/70 border border-slate-800 rounded p-2.5">
              <div className="text-[10px] text-slate-500">ELAPSED / REMAINING</div>
              <div className="text-slate-100 font-bold">{fmtTime(session.elapsed_secs)}</div>
              <div className="text-[10px] text-slate-500">Left: {fmtTime(session.remaining_secs)}</div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded p-2.5">
              <div className="text-[10px] text-slate-500">OBS / COMPLETENESS</div>
              <div className="text-emerald-400 font-bold">
                {session.verified_obs_collected} ({session.data_completeness_pct.toFixed(1)}%)
              </div>
              <div className="text-[10px] text-slate-500">
                Missing est: {session.missing_rounds_estimated} • Dup: {session.duplicate_events_count}
              </div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded p-2.5">
              <div className="text-[10px] text-slate-500">LATENCY / BG EVENTS</div>
              <div className="text-cyan-300 font-bold">
                {session.avg_ingestion_latency_ms.toFixed(0)} ms avg
              </div>
              <div className="text-[10px] text-slate-500">
                Max {session.max_ingestion_latency_ms} ms • BG {session.background_tab_events}
              </div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded p-2.5">
              <div className="text-[10px] text-slate-500">COLOUR / DIGIT ACC</div>
              <div className="text-slate-100 font-bold">
                {(session.colour_accuracy * 100).toFixed(1)}% / {(session.digit_top1_accuracy * 100).toFixed(1)}%
              </div>
              <div className="text-[10px] text-slate-500">
                Preds: {session.predictions_settled}/{session.predictions_generated} settled
              </div>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800 rounded p-2.5 text-[11px] text-slate-300 space-y-0.5">
            <div className="text-amber-300 flex items-center space-x-1">
              <Activity className="w-3.5 h-3.5" />
              <span>{session.disclaimer}</span>
            </div>
            {session.identified_notes.map((n, i) => (
              <div key={i} className="text-slate-400">• {n}</div>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-xs text-slate-500">
          No dry-run session started yet. Click <strong>Start Dry Run</strong> to begin a 1–2 hour pipeline validation test.
        </div>
      )}
    </div>
  );
};
