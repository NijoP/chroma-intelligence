import React, { useState, useEffect } from "react";
import { Activity, Radio, AlertOctagon, CheckCircle2, Clock, Terminal, Copy, Check, Play, ShieldAlert, Cpu } from "lucide-react";
import { SystemDiagnosticsPayload } from "../types";
import { fetchSystemDiagnostics, syncBrowserObservation } from "../api";

export const SystemDiagnosticsModule: React.FC = () => {
  const [diagnostics, setDiagnostics] = useState<SystemDiagnosticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [simRoundId, setSimRoundId] = useState("2026112900999");
  const [simDigit, setSimDigit] = useState(7);
  const [simStatus, setSimStatus] = useState<string | null>(null);

  const loadDiagnostics = async () => {
    try {
      const data = await fetchSystemDiagnostics();
      setDiagnostics(data);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Failed to load system diagnostics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDiagnostics();
    const interval = setInterval(loadDiagnostics, 3000);
    return () => clearInterval(interval);
  }, []);

  const bridgeSnippet = `// ==========================================
// CHROMA INTELLIGENCE 2.0: BROWSER BRIDGE ADAPTER
// Paste in Chrome DevTools Console on:
// https://indian.1xbet.com/en/slots/game/101345/color-prediction
// ==========================================
(function() {
  const CHROMA_ENDPOINT = "http://localhost:3001/api/observation/sync";
  console.log("%c[CHROMA BRIDGE] Initializing authorized observation hook...", "color: #a855f7; font-weight: bold;");

  function sendChromaEvent(eventName, payload) {
    fetch(CHROMA_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_name: eventName,
        round_id: payload.round_id || "LIVE_OBSERVED",
        countdown: payload.countdown,
        digit: payload.digit,
        color: payload.color,
        raw_data: payload,
        client_ts: Date.now()
      })
    }).catch(err => console.debug("[Chroma Bridge] Sync non-critical note:", err.message));
  }

  // Hook into WebSocket / Network responses or DOM mutations
  const originalSend = WebSocket.prototype.send;
  WebSocket.prototype.send = function(...args) {
    if (this && !this._chromaHooked) {
      this._chromaHooked = true;
      this.addEventListener("message", function(event) {
        try {
          const data = JSON.parse(event.data);
          if (data && (data.roundId || data.period || data.digit !== undefined)) {
            sendChromaEvent("ROUND_SETTLED", {
              round_id: String(data.roundId || data.period),
              digit: data.digit !== undefined ? Number(data.digit) : undefined,
              color: data.color
            });
          }
        } catch(e) {}
      });
    }
    return originalSend.apply(this, args);
  };

  console.log("%c[CHROMA BRIDGE] Active! Streaming verified events to Chroma localhost:3001", "color: #10b981; font-weight: bold;");
})();`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(bridgeSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSimulateSync = async (type: "ANNOUNCE" | "SETTLE") => {
    setSimStatus("Dispatching simulation...");
    try {
      if (type === "ANNOUNCE") {
        await syncBrowserObservation({
          event_name: "ROUND_ANNOUNCED",
          round_id: simRoundId,
          countdown: 30,
          client_ts: Date.now(),
        });
        setSimStatus(`Dispatched ROUND_ANNOUNCED for ${simRoundId}. Prediction frozen!`);
      } else {
        await syncBrowserObservation({
          event_name: "ROUND_SETTLED",
          round_id: simRoundId,
          digit: simDigit,
          client_ts: Date.now(),
        });
        setSimStatus(`Dispatched ROUND_SETTLED for ${simRoundId} (Digit ${simDigit}). Settle evaluated!`);
      }
      await loadDiagnostics();
    } catch (err: any) {
      setSimStatus(`Simulation error: ${err.message}`);
    }
  };

  const getConnectionBadge = (state: string) => {
    switch (state) {
      case "CONNECTED":
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <Radio className="w-3.5 h-3.5 animate-pulse text-emerald-400" /> CONNECTED
          </span>
        );
      case "SYNCING":
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
            <Activity className="w-3.5 h-3.5 animate-spin text-cyan-400" /> SYNCING
          </span>
        );
      case "STALE_DATA":
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
            <Clock className="w-3.5 h-3.5 text-amber-400" /> STALE DATA
          </span>
        );
      case "OBSERVATION_BLOCKED":
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" /> OBSERVATION BLOCKED
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-800 text-slate-300 border border-slate-700">
            {state}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* Top Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl -z-10" />
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="p-2 rounded-lg bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                <Activity className="w-5 h-5" />
              </div>
              <h1 className="text-xl font-bold tracking-wider text-slate-100 uppercase">
                Module 9 — System Diagnostics & Authorized Bridge
              </h1>
            </div>
            <p className="text-sm text-slate-400 max-w-2xl">
              Telemetry monitoring for live browser bridge ingestion, feed staleness detection, data integrity verification, and authorized browser session synchronization.
            </p>
          </div>
          {diagnostics && getConnectionBadge(diagnostics.connection_state)}
        </div>

        {/* Telemetry Metrics */}
        {diagnostics && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mt-6">
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
              <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Active Source</div>
              <div className="text-sm font-bold text-slate-200 font-mono mt-1 truncate" title={diagnostics.source_active}>
                {diagnostics.source_active}
              </div>
            </div>
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
              <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Rounds in Ledger</div>
              <div className="text-xl font-bold text-slate-100 font-mono mt-1">
                {diagnostics.total_rounds_in_db}
              </div>
            </div>
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
              <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Snapshots / Settled</div>
              <div className="text-xl font-bold text-cyan-400 font-mono mt-1">
                {diagnostics.total_prediction_snapshots} / {diagnostics.settled_predictions_count}
              </div>
            </div>
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
              <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Memories Logged</div>
              <div className="text-xl font-bold text-purple-400 font-mono mt-1">
                {diagnostics.total_memories_stored}
              </div>
            </div>
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
              <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Feed Status</div>
              <div className="text-sm font-bold font-mono mt-1 flex items-center gap-1.5">
                {diagnostics.is_feed_stale ? (
                  <span className="text-amber-400 flex items-center gap-1"><AlertOctagon className="w-3.5 h-3.5" /> STALE</span>
                ) : (
                  <span className="text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> HEALTHY</span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
          {error}
        </div>
      )}

      {/* Grid: Bridge Console & Live Event Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Authorized Browser Bridge */}
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg">
            <div className="flex items-center justify-between gap-2 mb-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-cyan-400" />
                <h3 className="font-semibold text-slate-200 text-sm uppercase tracking-wider">
                  Authorized Browser Bridge Adapter
                </h3>
              </div>
              <button
                onClick={copyToClipboard}
                className="flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-xs border border-slate-700 transition"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied" : "Copy Hook"}
              </button>
            </div>

            <p className="text-xs text-slate-400 mb-3 leading-relaxed">
              Because Cloudflare edge and Vue 3 host guard the game iframe with an active user session token, automated external scrapers are blocked at the perimeter. This authorized snippet safely forwards live round states directly from your active browser session to the local Chroma API.
            </p>

            <pre className="bg-slate-950 border border-slate-800 rounded p-3 text-[11px] font-mono text-cyan-300 overflow-x-auto max-h-56 leading-relaxed">
              {bridgeSnippet}
            </pre>

            {/* Test Simulation Controls */}
            <div className="mt-4 pt-4 border-t border-slate-800">
              <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-purple-400" />
                Manual Pipeline Ingestion Test
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={simRoundId}
                  onChange={(e) => setSimRoundId(e.target.value)}
                  placeholder="Round ID"
                  className="bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded px-2.5 py-1.5 font-mono w-32 focus:outline-none focus:border-cyan-500"
                />
                <input
                  type="number"
                  min="0"
                  max="9"
                  value={simDigit}
                  onChange={(e) => setSimDigit(Number(e.target.value))}
                  placeholder="Digit (0-9)"
                  className="bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded px-2.5 py-1.5 font-mono w-24 focus:outline-none focus:border-cyan-500"
                />
                <button
                  onClick={() => handleSimulateSync("ANNOUNCE")}
                  className="flex items-center gap-1 px-3 py-1.5 bg-amber-600/30 hover:bg-amber-600/50 text-amber-300 border border-amber-500/40 rounded text-xs font-medium transition"
                >
                  <Play className="w-3 h-3" /> Simulate Announce
                </button>
                <button
                  onClick={() => handleSimulateSync("SETTLE")}
                  className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 border border-emerald-500/40 rounded text-xs font-medium transition"
                >
                  <CheckCircle2 className="w-3 h-3" /> Simulate Settle
                </button>
              </div>
              {simStatus && (
                <div className="mt-2 text-xs font-mono text-slate-400 bg-slate-950 p-2 rounded border border-slate-800">
                  {simStatus}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Live Ingestion Event Stream */}
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg">
            <div className="flex items-center justify-between gap-2 mb-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-emerald-400" />
                <h3 className="font-semibold text-slate-200 text-sm uppercase tracking-wider">
                  Live Observation Stream (Recent Events)
                </h3>
              </div>
              <span className="text-xs font-mono text-slate-500">
                {diagnostics?.recent_sync_events.length || 0} events
              </span>
            </div>

            <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800 sticky top-0">
                  <tr>
                    <th className="py-2 px-2.5">Time</th>
                    <th className="py-2 px-2.5">Event</th>
                    <th className="py-2 px-2.5">Round</th>
                    <th className="py-2 px-2.5">Payload Data</th>
                    <th className="py-2 px-2.5">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {diagnostics?.recent_sync_events.slice(0, 20).map((evt, idx) => (
                    <tr key={evt.id || idx} className="hover:bg-slate-800/30 transition">
                      <td className="py-2 px-2.5 text-slate-500 text-[11px]">
                        {new Date(evt.received_at).toLocaleTimeString()}
                      </td>
                      <td className="py-2 px-2.5 font-semibold text-cyan-300">
                        {evt.event_name}
                      </td>
                      <td className="py-2 px-2.5 text-slate-300">{evt.round_id}</td>
                      <td className="py-2 px-2.5 text-slate-400 text-[11px]">
                        {evt.observed_digit !== null && evt.observed_digit !== undefined
                          ? `Digit: ${evt.observed_digit}`
                          : evt.observed_countdown !== null && evt.observed_countdown !== undefined
                          ? `Countdown: ${evt.observed_countdown}s`
                          : "—"}
                      </td>
                      <td className="py-2 px-2.5 text-slate-500 text-[11px] truncate max-w-[100px]">
                        {evt.source_type}
                      </td>
                    </tr>
                  ))}
                  {(!diagnostics?.recent_sync_events || diagnostics.recent_sync_events.length === 0) && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500 font-sans">
                        No live observation events recorded yet. Connect browser bridge or trigger a test simulation above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
