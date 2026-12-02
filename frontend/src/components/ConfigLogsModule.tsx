import React from "react";
import {
  CheckCircle,
  Copy,
  Download,
  HardDrive,
  Lock,
  Power,
  Server,
  Settings,
  Shield,
  Terminal,
} from "lucide-react";
import { Round } from "../types";

interface ConfigProps {
  rounds: Round[];
}

export const ConfigLogsModule: React.FC<ConfigProps> = ({ rounds }) => {
  const exportJson = () => {
    const dataStr =
      "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(rounds, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `chroma_dataset_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const exportCsv = () => {
    const headers = [
      "round_id",
      "digit",
      "primary_color",
      "secondary_color",
      "color_display",
      "observation_ts",
      "source_id",
      "evidence_ref",
      "verification_status",
    ];
    const rows = rounds.map((r) => [
      r.round_id,
      r.digit ?? "",
      r.primary_color,
      r.secondary_color ?? "",
      r.color_display,
      r.observation_ts,
      r.source_id,
      r.evidence_ref,
      r.verification_status,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", encodedUri);
    downloadAnchor.setAttribute("download", `chroma_dataset_${Date.now()}.csv`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="space-y-6">
      {/* System Security & Localhost Status */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
        <div className="flex items-center space-x-2 pb-3 border-b border-slate-800 mb-4">
          <Lock className="w-5 h-5 text-emerald-400" />
          <h2 className="text-sm font-semibold font-mono text-slate-100 uppercase tracking-wider">
            System Topology, Localhost Isolation & Security Guardrails
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-mono">
          <div className="bg-slate-950 p-3.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">NETWORK BOUNDARY</span>
            <div className="text-slate-200 font-bold mt-1">Self-Hosted LAN Server (0.0.0.0:3001)</div>
            <span className="text-[10px] text-emerald-400">Accessible on Wi-Fi &amp; Tailscale</span>
          </div>

          <div className="bg-slate-950 p-3.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">BACKEND SERVICE</span>
            <div className="text-slate-200 font-bold mt-1">Rust Axum 0.7</div>
            <span className="text-[10px] text-slate-400">Native Binary (x86_64)</span>
          </div>

          <div className="bg-slate-950 p-3.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">PERSISTENCE ENGINE</span>
            <div className="text-slate-200 font-bold mt-1">SQLite 3 (chroma.db)</div>
            <span className="text-[10px] text-slate-400">ACID Append-Only Audit</span>
          </div>

          <div className="bg-slate-950 p-3.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">REA ENGINE INTEGRATION</span>
            <div className="text-slate-200 font-bold mt-1">rea-agents 6.7.0</div>
            <span className="text-[10px] text-emerald-400">Authorized Observation</span>
          </div>
        </div>
      </div>

      {/* Export Dataset Section */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
        <div className="flex items-center space-x-2 pb-3 border-b border-slate-800 mb-4">
          <HardDrive className="w-4 h-4 text-emerald-400" />
          <h3 className="font-mono text-xs font-bold text-slate-200 uppercase tracking-wider">
            Dataset Export & Archival ({rounds.length} Total Records)
          </h3>
        </div>

        <p className="text-xs font-mono text-slate-400 mb-4">
          Export the complete verified historical observation series and cryptographic provenance
          metadata for reproducible offline research in Python, R, or Julia.
        </p>

        <div className="flex items-center space-x-3 font-mono text-xs">
          <button
            onClick={exportJson}
            className="flex items-center space-x-2 px-4 py-2 rounded bg-slate-950 border border-slate-800 hover:border-emerald-500 text-slate-200 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Export Complete Dataset (JSON)</span>
          </button>

          <button
            onClick={exportCsv}
            className="flex items-center space-x-2 px-4 py-2 rounded bg-slate-950 border border-slate-800 hover:border-emerald-500 text-slate-200 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Export Flat Table (CSV)</span>
          </button>
        </div>
      </div>

      {/* REA CLI Quick Command Reference */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
        <div className="flex items-center space-x-2 pb-3 border-b border-slate-800 mb-4">
          <Terminal className="w-4 h-4 text-emerald-400" />
          <h3 className="font-mono text-xs font-bold text-slate-200 uppercase tracking-wider">
            REA CLI Commands Reference (v6.7.0)
          </h3>
        </div>

        <div className="space-y-3 font-mono text-xs">
          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <div className="text-slate-400 font-bold mb-1">Inspect Target Bundle:</div>
            <code className="text-emerald-300">
              npx rea-agents analyze-web-bundle http://127.0.0.1:9222 &lt;targetId&gt; --format json
            </code>
          </div>

          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <div className="text-slate-400 font-bold mb-1">Verify Environment Health:</div>
            <code className="text-emerald-300">npx rea-agents doctor</code>
          </div>

          <div className="bg-slate-950 p-3 rounded border border-slate-800">
            <div className="text-slate-400 font-bold mb-1">Export Evidence Bundle:</div>
            <code className="text-emerald-300">
              npx rea-agents evidence-export ./chroma-evidence.json --format json
            </code>
          </div>
        </div>
      </div>
    </div>
  );
};
