import React, { useState } from "react";
import {
  CheckCircle2,
  Code2,
  Cpu,
  FileCode,
  FileSearch,
  Globe,
  HelpCircle,
  Layers,
  Lock,
  Search,
  Server,
  Shield,
  Terminal,
} from "lucide-react";
import { EvidenceCapture } from "../types";

interface ReaExplorerProps {
  evidenceList: EvidenceCapture[];
}

export const ReaExplorerModule: React.FC<ReaExplorerProps> = ({ evidenceList }) => {
  const [selectedEvId, setSelectedEvId] = useState<string>(
    evidenceList[0]?.id || "REA-CAP-20261129-01"
  );

  const selectedEvidence =
    evidenceList.find((e) => e.id === selectedEvId) || evidenceList[0];

  return (
    <div className="space-y-6">
      {/* REA CLI Environment Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
              <Terminal className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-mono text-sm font-bold text-slate-100">
                  REA (Reverse Engineer Anything) Engine
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-400 text-xs font-mono border border-slate-700">
                  v6.7.0 Authenticated
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Catalog: 153 CLI Commands | 207 MCP Tools | Loopback CDP Analysis Mode
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 text-xs font-mono">
            <span className="px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300">
              Host: win32 x64 (Node 24.21.0)
            </span>
            <span className="px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              CDP Passive Capture
            </span>
          </div>
        </div>

        {/* Target Dossier */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
          <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">INSPECTED TARGET</span>
            <div className="text-slate-200 font-semibold truncate mt-0.5">
              indian.1xbet.com
            </div>
          </div>
          <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">EDGE CDN / TLS</span>
            <div className="text-slate-200 font-semibold mt-0.5">Cloudflare (H3 / TLS 1.3)</div>
          </div>
          <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">CLIENT FRAMEWORK</span>
            <div className="text-slate-200 font-semibold mt-0.5">Vue 3 Host SPA (__V3_HOST_APP__)</div>
          </div>
          <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px]">GAME CONTAINER</span>
            <div className="text-slate-200 font-semibold mt-0.5">Session-Gated Dynamic Iframe</div>
          </div>
        </div>
      </div>

      {/* Epistemological Classification Matrix (Facts vs Unknowns) */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
        <h3 className="font-mono text-xs font-bold text-slate-200 uppercase tracking-wider mb-4 flex items-center space-x-2">
          <Layers className="w-4 h-4 text-emerald-400" />
          <span>Epistemological Classification Matrix (Evidence Provenance)</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-mono">
          {/* Category 1: Direct Observations */}
          <div className="bg-slate-950 p-3.5 rounded border border-emerald-500/30 flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-1.5 text-emerald-400 font-bold mb-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>DIRECT OBSERVATIONS</span>
              </div>
              <ul className="text-slate-300 space-y-1.5 text-[11px] list-disc list-inside">
                <li>Cloudflare CDN edge with CF-Ray headers.</li>
                <li>Vue 3 desktop host bundle with SSR hydration markers.</li>
                <li>Ad-blocking probe script at <code>check-ob.js</code>.</li>
                <li>Public unauthenticated state loads in guest mode (session: false).</li>
              </ul>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-800 text-[10px] text-emerald-500 font-semibold">
              STATUS: 100% VERIFIED
            </div>
          </div>

          {/* Category 2: Evidence-Supported Conclusions */}
          <div className="bg-slate-950 p-3.5 rounded border border-blue-500/30 flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-1.5 text-blue-400 font-bold mb-2">
                <Shield className="w-4 h-4" />
                <span>SUPPORTED CONCLUSIONS</span>
              </div>
              <ul className="text-slate-300 space-y-1.5 text-[11px] list-disc list-inside">
                <li>Game engine is encapsulated in an isolated iframe.</li>
                <li>Client application contains no client-side outcome RNG.</li>
                <li>Betting window cutoff is enforced strictly server-side.</li>
                <li>Historical display array is purely visual.</li>
              </ul>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-800 text-[10px] text-blue-400 font-semibold">
              STATUS: STRONGLY SUPPORTED
            </div>
          </div>

          {/* Category 3: Inferences */}
          <div className="bg-slate-950 p-3.5 rounded border border-amber-500/30 flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-1.5 text-amber-400 font-bold mb-2">
                <FileCode className="w-4 h-4" />
                <span>INFERENCES</span>
              </div>
              <ul className="text-slate-300 space-y-1.5 text-[11px] list-disc list-inside">
                <li>WebSocket stream handles live state synchronization.</li>
                <li>Aggregator routes balance transactions to wallet ledger.</li>
                <li>Dual color split on 0 & 5 accounts for primary house edge.</li>
              </ul>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-800 text-[10px] text-amber-400 font-semibold">
              STATUS: PLAUSIBLE ARCHITECTURE
            </div>
          </div>

          {/* Category 4: Unknowns */}
          <div className="bg-slate-950 p-3.5 rounded border border-red-500/30 flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-1.5 text-red-400 font-bold mb-2">
                <HelpCircle className="w-4 h-4" />
                <span>UNKNOWN INFORMATION</span>
              </div>
              <ul className="text-slate-300 space-y-1.5 text-[11px] list-disc list-inside">
                <li>Underlying server RNG hardware/entropy source.</li>
                <li>Operator real-time risk/liability balancing parameters.</li>
                <li>Unrevealed future server seed pre-images.</li>
              </ul>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-800 text-[10px] text-red-400 font-semibold">
              STATUS: BLACK-BOX SERVER SIDE
            </div>
          </div>
        </div>
      </div>

      {/* Raw Captured Evidence JSON Viewer */}
      {selectedEvidence && (
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
            <div className="flex items-center space-x-2">
              <Code2 className="w-4 h-4 text-emerald-400" />
              <span className="font-mono text-xs font-bold text-slate-200 uppercase">
                Captured Evidence Bundle: {selectedEvidence.id}
              </span>
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              SHA-256: {selectedEvidence.hash_sha256.slice(0, 24)}...
            </span>
          </div>

          <p className="text-xs font-mono text-slate-400 mb-3">
            {selectedEvidence.extracted_summary}
          </p>

          <pre className="bg-slate-950 p-4 rounded border border-slate-800 text-xs font-mono text-emerald-300 overflow-x-auto max-h-60">
            {selectedEvidence.raw_evidence_json}
          </pre>
        </div>
      )}
    </div>
  );
};
