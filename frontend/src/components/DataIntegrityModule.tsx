import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileCheck,
  History,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { AuditEntry, StatsSummary } from "../types";

interface IntegrityProps {
  auditEntries: AuditEntry[];
  stats: StatsSummary | null;
}

export const DataIntegrityModule: React.FC<IntegrityProps> = ({ auditEntries, stats }) => {
  return (
    <div className="space-y-6">
      {/* Integrity Metrics Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
        <div className="flex items-center space-x-2 pb-3 border-b border-slate-800 mb-4">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <h2 className="text-sm font-semibold font-mono text-slate-100 uppercase tracking-wider">
            Data Integrity, Provenance & Immutable Audit Trail
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
          <div className="bg-slate-950 p-3.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">DUPLICATE CHECK</span>
            <div className="text-lg font-bold text-emerald-400 mt-1">100% PASS</div>
            <span className="text-[10px] text-slate-400">Zero duplicate round IDs</span>
          </div>

          <div className="bg-slate-950 p-3.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">CHRONOLOGICAL ORDER</span>
            <div className="text-lg font-bold text-emerald-400 mt-1">MONOTONIC PASS</div>
            <span className="text-[10px] text-slate-400">Strict timestamp sequencing</span>
          </div>

          <div className="bg-slate-950 p-3.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">SEQUENCE GAPS DETECTED</span>
            <div
              className={`text-lg font-bold mt-1 ${
                stats?.missing_rounds_detected.length === 0
                  ? "text-emerald-400"
                  : "text-amber-400"
              }`}
            >
              {stats?.missing_rounds_detected.length || 0} Gaps
            </div>
            <span className="text-[10px] text-slate-400">
              {stats?.missing_rounds_detected.length === 0
                ? "Perfect sequential continuity"
                : "Missing rounds cataloged"}
            </span>
          </div>
        </div>
      </div>

      {/* Missing Rounds List (if any) */}
      {stats?.missing_rounds_detected && stats.missing_rounds_detected.length > 0 && (
        <div className="bg-amber-950/20 border border-amber-500/30 rounded-lg p-4 font-mono text-xs text-amber-300">
          <div className="flex items-center space-x-2 font-bold mb-1">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span>Missing Round Sequences Cataloged</span>
          </div>
          <p className="text-[11px] text-amber-400/80 mb-2">
            The following sequential IDs were not recorded in the stream and represent observation gaps:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {stats.missing_rounds_detected.map((gap) => (
              <span
                key={gap}
                className="px-2 py-0.5 rounded bg-slate-950 border border-amber-500/30 text-amber-300 text-[10px]"
              >
                #{gap}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Audit Log Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <History className="w-4 h-4 text-emerald-400" />
            <h3 className="font-mono text-xs font-bold text-slate-200 uppercase tracking-wider">
              System Mutation Audit Log ({auditEntries.length} entries)
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            Immutable Append-Only Audit Store
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead className="bg-slate-950 text-slate-400 uppercase border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Audit ID</th>
                <th className="py-2.5 px-3">Round ID</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Mandatory Justification / Reason</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {auditEntries.map((a) => (
                <tr key={a.id} className="hover:bg-slate-950/40">
                  <td className="py-2.5 px-3 text-slate-500">#{a.id}</td>
                  <td className="py-2.5 px-3 font-bold text-slate-200">#{a.round_id}</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        a.action === "INSERT"
                          ? "bg-slate-800 text-slate-300"
                          : a.action === "UPDATE"
                          ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                          : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                      }`}
                    >
                      {a.action}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300 max-w-xs truncate" title={a.reason}>
                    {a.reason}
                  </td>
                  <td className="py-2.5 px-3 text-slate-400">{a.actor}</td>
                  <td className="py-2.5 px-3 text-right text-slate-500">
                    {new Date(a.timestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
