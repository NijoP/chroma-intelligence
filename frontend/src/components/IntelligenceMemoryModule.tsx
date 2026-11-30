import React, { useState, useEffect } from "react";
import { Brain, CheckCircle2, XCircle, AlertTriangle, RefreshCw, Filter, Layers, Database, History } from "lucide-react";
import { ResearchMemoryEntry, PredictionSnapshot } from "../types";
import { fetchResearchMemory, fetchPredictionSnapshots } from "../api";

export const IntelligenceMemoryModule: React.FC = () => {
  const [memories, setMemories] = useState<ResearchMemoryEntry[]>([]);
  const [snapshots, setSnapshots] = useState<PredictionSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string>("ALL");
  const [selectedMemory, setSelectedMemory] = useState<ResearchMemoryEntry | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [mems, snaps] = await Promise.all([
        fetchResearchMemory(),
        fetchPredictionSnapshots(),
      ]);
      setMemories(mems);
      setSnapshots(snaps);
      if (mems.length > 0 && !selectedMemory) {
        setSelectedMemory(mems[0]);
      }
    } catch (err: any) {
      setError(err.message || "Failed to load intelligence memory");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const filteredMemories = memories.filter((m) => {
    if (filterType === "ALL") return true;
    return m.memory_type === filterType;
  });

  const getMemoryBadge = (type: string) => {
    switch (type) {
      case "SUCCESS_ANALYSIS":
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> SUCCESS</span>;
      case "FAILURE_DIAGNOSIS":
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center gap-1"><XCircle className="w-3 h-3" /> FAILURE DIAGNOSIS</span>;
      case "REGIME_SHIFT":
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> REGIME SHIFT</span>;
      case "CALIBRATION_UPDATE":
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center gap-1"><Brain className="w-3 h-3" /> CALIBRATION</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-slate-700 text-slate-300">{type}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl -z-10" />
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="p-2 rounded-lg bg-purple-500/20 text-purple-400 border border-purple-500/30">
                <Brain className="w-5 h-5" />
              </div>
              <h1 className="text-xl font-bold tracking-wider text-slate-100 uppercase">
                Module 8 — Research Memory & Lifecycle Learning
              </h1>
            </div>
            <p className="text-sm text-slate-400 max-w-2xl">
              Persistent repository of model evaluations, failure analyses, Bayesian calibration updates, and prediction settlement audits. Preserves institutional empirical memory across system restarts.
            </p>
          </div>
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-purple-400" : ""}`} />
            Refresh Ledger
          </button>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
            <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Total Memories</div>
            <div className="text-2xl font-bold text-slate-100 font-mono mt-1">{memories.length}</div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
            <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Prediction Snapshots</div>
            <div className="text-2xl font-bold text-slate-100 font-mono mt-1">{snapshots.length}</div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
            <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Settled Forecasts</div>
            <div className="text-2xl font-bold text-emerald-400 font-mono mt-1">
              {snapshots.filter((s) => s.status === "SETTLED").length}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
            <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Pending Freeze</div>
            <div className="text-2xl font-bold text-amber-400 font-mono mt-1">
              {snapshots.filter((s) => s.status === "PENDING").length}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
          {error}
        </div>
      )}

      {/* Main Content: Memory Explorer & Settlement Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Memory Stream */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-purple-400" />
                <h3 className="font-semibold text-slate-200 text-sm uppercase tracking-wider">
                  Persistent Diagnostic Stream
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-slate-500" />
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="bg-slate-950 border border-slate-700 text-slate-300 text-xs rounded px-2.5 py-1 focus:outline-none focus:border-purple-500"
                >
                  <option value="ALL">All Categories ({memories.length})</option>
                  <option value="SUCCESS_ANALYSIS">Success Analysis</option>
                  <option value="FAILURE_DIAGNOSIS">Failure Diagnosis</option>
                  <option value="REGIME_SHIFT">Regime Shift</option>
                  <option value="CALIBRATION_UPDATE">Calibration Update</option>
                </select>
              </div>
            </div>

            {filteredMemories.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-sm">
                No research memories recorded matching this filter.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                {filteredMemories.map((m) => {
                  const isSelected = selectedMemory?.id === m.id;
                  return (
                    <div
                      key={m.id}
                      onClick={() => setSelectedMemory(m)}
                      className={`p-3.5 rounded-lg border cursor-pointer transition text-left ${
                        isSelected
                          ? "bg-purple-950/20 border-purple-500/50 shadow-md"
                          : "bg-slate-950/60 border-slate-800/80 hover:border-slate-700 hover:bg-slate-800/30"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          {getMemoryBadge(m.memory_type)}
                          <span className="text-xs font-mono font-medium text-slate-400">
                            Round {m.round_id}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-slate-500">
                          {new Date(m.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-slate-200 line-clamp-1">
                        {m.headline}
                      </div>
                      {m.brier_impact !== null && (
                        <div className="mt-2 flex items-center gap-3 text-xs text-slate-400 font-mono">
                          <span>Brier Loss: <span className="text-slate-200">{m.brier_impact.toFixed(4)}</span></span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Selected Memory Detail */}
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg h-full flex flex-col">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-800">
              <Layers className="w-4 h-4 text-cyan-400" />
              <h3 className="font-semibold text-slate-200 text-sm uppercase tracking-wider">
                Memory Inspector & Analysis
              </h3>
            </div>

            {selectedMemory ? (
              <div className="space-y-4 flex-1 flex flex-col text-left">
                <div>
                  <div className="text-xs text-slate-500 uppercase tracking-wider">Entry Identifier</div>
                  <div className="text-xs font-mono text-purple-400 mt-0.5 break-all">{selectedMemory.id}</div>
                </div>

                <div>
                  <div className="text-xs text-slate-500 uppercase tracking-wider">Target Round & Timing</div>
                  <div className="text-sm font-mono text-slate-200 mt-0.5">
                    Round #{selectedMemory.round_id} • {new Date(selectedMemory.timestamp).toLocaleString()}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-slate-500 uppercase tracking-wider">Classification</div>
                  <div className="mt-1">{getMemoryBadge(selectedMemory.memory_type)}</div>
                </div>

                <div>
                  <div className="text-xs text-slate-500 uppercase tracking-wider">Diagnosis Headline</div>
                  <div className="text-sm font-medium text-slate-200 mt-1 bg-slate-950 p-2.5 rounded border border-slate-800">
                    {selectedMemory.headline}
                  </div>
                </div>

                <div className="flex-1 flex flex-col">
                  <div className="text-xs text-slate-500 uppercase tracking-wider mb-1">Raw Payload & Metrics</div>
                  <pre className="flex-1 bg-slate-950 border border-slate-800 rounded p-3 text-[11px] font-mono text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                    {(() => {
                      try {
                        return JSON.stringify(JSON.parse(selectedMemory.detail_json), null, 2);
                      } catch {
                        return selectedMemory.detail_json;
                      }
                    })()}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="py-20 text-center text-slate-500 text-sm">
                Select an entry from the diagnostic stream to view detailed post-mortem and Bayesian parameters.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Section: Prediction Snapshots Ledger */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-800">
          <Database className="w-4 h-4 text-emerald-400" />
          <h3 className="font-semibold text-slate-200 text-sm uppercase tracking-wider">
            Prediction Lifecycle Ledger (Pre-Freeze vs Post-Settlement)
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Round ID</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Frozen Estimate</th>
                <th className="py-2.5 px-3">Prob</th>
                <th className="py-2.5 px-3">Actual Outcome</th>
                <th className="py-2.5 px-3">Evaluation</th>
                <th className="py-2.5 px-3">Brier Loss</th>
                <th className="py-2.5 px-3">Diagnosis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {snapshots.slice(0, 15).map((s) => (
                <tr key={s.id} className="hover:bg-slate-800/30 transition">
                  <td className="py-2.5 px-3 text-slate-200 font-semibold">{s.target_round_id}</td>
                  <td className="py-2.5 px-3">
                    {s.status === "PENDING" ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                        PENDING
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        SETTLED
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className={s.leading_color === "RED" ? "text-rose-400 font-semibold" : s.leading_color === "GREEN" ? "text-emerald-400 font-semibold" : "text-purple-400 font-semibold"}>
                      {s.leading_color}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">{(s.leading_prob * 100).toFixed(1)}%</td>
                  <td className="py-2.5 px-3">
                    {s.actual_digit !== null ? (
                      <span className="font-semibold text-slate-200">
                        Digit {s.actual_digit} ({s.actual_color})
                      </span>
                    ) : (
                      <span className="text-slate-600 italic">Awaiting reveal</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    {s.evaluated_outcome === "CORRECT" ? (
                      <span className="text-emerald-400 font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> CORRECT
                      </span>
                    ) : s.evaluated_outcome === "INCORRECT" ? (
                      <span className="text-rose-400 font-bold flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> INCORRECT
                      </span>
                    ) : (
                      <span className="text-slate-600">—</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    {s.brier_loss !== null ? s.brier_loss.toFixed(4) : "—"}
                  </td>
                  <td className="py-2.5 px-3 text-slate-400 font-sans text-xs max-w-xs truncate" title={s.error_diagnosis || ""}>
                    {s.error_diagnosis || "—"}
                  </td>
                </tr>
              ))}
              {snapshots.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500 font-sans">
                    No prediction snapshots have been created yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
