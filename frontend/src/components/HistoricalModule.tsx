import React, { useState } from "react";
import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Filter,
  History,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { updateRound } from "../api";
import { Round } from "../types";
import { useChromaData } from "../context/ChromaSyncContext";

interface HistoricalProps {
  rounds: Round[];
  onRoundUpdated: () => void;
}

export const HistoricalModule: React.FC<HistoricalProps> = ({ rounds, onRoundUpdated }) => {
  const { verifiedObservationCount } = useChromaData();
  const [searchTerm, setSearchTerm] = useState("");
  const [colorFilter, setColorFilter] = useState<string>("ALL");
  const [editingRound, setEditingRound] = useState<Round | null>(null);
  const [editDigit, setEditDigit] = useState<number>(0);
  const [editReason, setEditReason] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Pagination
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const filtered = rounds.filter((r) => {
    const matchesSearch =
      r.round_id.includes(searchTerm) ||
      r.source_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.evidence_ref.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesColor =
      colorFilter === "ALL" ||
      r.primary_color === colorFilter ||
      (colorFilter === "VIOLET" && r.secondary_color === "VIOLET");
    return matchesSearch && matchesColor;
  });

  const totalPages = Math.ceil(filtered.length / pageSize) || 1;
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleOpenEdit = (round: Round) => {
    setEditingRound(round);
    setEditDigit(round.digit ?? 0);
    setEditReason("");
    setFeedback(null);
  };

  const handleSaveCorrection = async () => {
    if (!editingRound) return;
    if (!editReason.trim()) {
      setFeedback("Mandatory audit reason is required for any historical record correction.");
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      await updateRound(editingRound.round_id, {
        digit: editDigit,
        reason: editReason,
      });
      setEditingRound(null);
      onRoundUpdated();
    } catch (err: any) {
      setFeedback(`Update failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search & Filters */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by Round ID, Source, Hash..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="w-full bg-slate-950 border border-slate-800 rounded pl-9 pr-3 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center space-x-2 w-full md:w-auto">
          <span className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-400 font-semibold">
            Verified Total: {verifiedObservationCount || rounds.length}
          </span>
          <Filter className="w-4 h-4 text-slate-500" />
          <span className="text-xs font-mono text-slate-400">Color Filter:</span>
          {["ALL", "RED", "GREEN", "VIOLET"].map((c) => (
            <button
              key={c}
              onClick={() => {
                setColorFilter(c);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded text-xs font-mono cursor-pointer transition-colors ${
                colorFilter === c
                  ? "bg-slate-800 text-emerald-400 border border-emerald-500/30"
                  : "bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Main Historical Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase">
              <tr>
                <th className="py-3 px-4">Round ID</th>
                <th className="py-3 px-4">Digit</th>
                <th className="py-3 px-4">Color Outcome</th>
                <th className="py-3 px-4">Observation Timestamp</th>
                <th className="py-3 px-4">Source Provenance</th>
                <th className="py-3 px-4">Evidence Hash</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {paginated.map((r) => {
                const isRed = r.primary_color === "RED";
                const isViolet = r.secondary_color === "VIOLET";
                return (
                  <tr key={r.round_id} className="hover:bg-slate-850/50 transition-colors">
                    <td className="py-3 px-4 font-bold text-slate-200">#{r.round_id}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded font-bold text-xs ${
                          isRed
                            ? "bg-red-500/20 text-red-400 border border-red-500/30"
                            : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                        }`}
                      >
                        {r.digit ?? "-"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center space-x-1.5">
                        <span
                          className={`font-semibold ${
                            isRed ? "text-red-400" : "text-emerald-400"
                          }`}
                        >
                          {r.primary_color}
                        </span>
                        {isViolet && (
                          <span className="px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-400 border border-purple-500/30 text-[10px]">
                            + VIOLET
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-400">
                      {new Date(r.observation_ts).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-[11px]">
                        {r.source_id}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                      {r.evidence_ref}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center space-x-1 text-emerald-400 text-[11px]">
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span className="capitalize">{r.verification_status}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleOpenEdit(r)}
                        className="inline-flex items-center space-x-1 text-slate-400 hover:text-emerald-400 transition-colors p-1 rounded hover:bg-slate-800 cursor-pointer"
                        title="Audit / Correct Record"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span className="text-[11px]">Audit</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
          <div>
            Showing {(page - 1) * pageSize + 1} to{" "}
            {Math.min(page * pageSize, filtered.length)} of {filtered.length} entries
          </div>
          <div className="flex items-center space-x-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="p-1 rounded bg-slate-900 border border-slate-800 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-850 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span>
              Page {page} of {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1 rounded bg-slate-900 border border-slate-800 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-850 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Audit Correction Modal */}
      {editingRound && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2">
                <Edit3 className="w-4 h-4 text-emerald-400" />
                <h3 className="font-mono text-sm font-bold text-slate-200">
                  Audit Correction: Round #{editingRound.round_id}
                </h3>
              </div>
              <button
                onClick={() => setEditingRound(null)}
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400 font-mono leading-relaxed">
              Modifying an established historical observation triggers an immutable entry in the
              system audit log. A clear scientific justification is required.
            </p>

            <div className="space-y-3 font-mono text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Digit Value (0 - 9):</label>
                <input
                  type="number"
                  min="0"
                  max="9"
                  value={editDigit}
                  onChange={(e) => setEditDigit(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">
                  Mandatory Audit Reason / Evidence Reference:
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Verified CDP screen frame mismatch at timestamp 1795975871..."
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {feedback && (
              <div className="text-xs font-mono text-red-400 bg-red-500/10 p-2.5 rounded border border-red-500/30">
                {feedback}
              </div>
            )}

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingRound(null)}
                className="px-4 py-2 rounded text-xs font-mono bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSaveCorrection}
                className="px-4 py-2 rounded text-xs font-mono font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer"
              >
                {isSubmitting ? "Logging Audit..." : "Commit Correction"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
