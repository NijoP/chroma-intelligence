import React, { useState } from "react";
import {
  CheckCircle2,
  Copy,
  Hash,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { verifyFairness } from "../api";
import { FairnessVerificationResult } from "../types";

export const FairnessModule: React.FC = () => {
  const [serverSeed, setServerSeed] = useState(
    "server_seed_entropy_2026112900001_2331"
  );
  const [seedHash, setSeedHash] = useState(
    "b8da075ec58a9e223bfb3543b5930263f9e43ea3f2bf83f60879a83eb9e35fbb"
  );
  const [clientSeed, setClientSeed] = useState("client_entropy_session_a1");
  const [roundId, setRoundId] = useState("2026112900001");
  const [result, setResult] = useState<FairnessVerificationResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleVerify = async () => {
    setIsLoading(true);
    try {
      const res = await verifyFairness(serverSeed, seedHash, clientSeed, roundId);
      setResult(res);
    } catch (err: any) {
      alert(`Verification request failed: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadSample = () => {
    setServerSeed("server_seed_entropy_2026112900001_2331");
    setSeedHash("b8da075ec58a9e223bfb3543b5930263f9e43ea3f2bf83f60879a83eb9e35fbb");
    setClientSeed("client_entropy_session_a1");
    setRoundId("2026112900001");
    setResult(null);
  };

  return (
    <div className="space-y-6">
      {/* Provably Fair Cryptographic Explainer */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
        <div className="flex items-center space-x-2 pb-3 border-b border-slate-800 mb-3">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <h2 className="text-sm font-semibold font-mono text-slate-100 uppercase tracking-wider">
            Provably Fair SHA-256 / HMAC-SHA256 Cryptographic Verification Lab
          </h2>
        </div>
        <p className="text-xs font-mono text-slate-400 leading-relaxed">
          In games implementing Provably Fair verification, the outcome is deterministically sealed
          prior to betting commencement. The operator commits to a cryptographic hash H =
          SHA256(ServerSeed). Once the round completes and bets close, the secret
          server seed is revealed. Because SHA-256 is mathematically pre-image resistant, the server
          cannot alter the outcome post-betting without causing an immediate hash mismatch.
        </p>
      </div>

      {/* Main Verification Input Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4 font-mono text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <span className="font-bold text-slate-200 uppercase">Verification Parameters</span>
            <button
              onClick={handleLoadSample}
              className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center space-x-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Load Verified Sample</span>
            </button>
          </div>

          <div>
            <label className="text-slate-400 block mb-1">
              Revealed Server Seed (Plaintext Pre-Image):
            </label>
            <input
              type="text"
              value={serverSeed}
              onChange={(e) => setServerSeed(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-emerald-500 font-mono text-xs"
            />
          </div>

          <div>
            <label className="text-slate-400 block mb-1">
              Pre-Committed Server Seed Hash (SHA-256):
            </label>
            <input
              type="text"
              value={seedHash}
              onChange={(e) => setSeedHash(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-emerald-500 font-mono text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400 block mb-1">Client Seed:</label>
              <input
                type="text"
                value={clientSeed}
                onChange={(e) => setClientSeed(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-emerald-500 font-mono text-xs"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Round ID / Nonce:</label>
              <input
                type="text"
                value={roundId}
                onChange={(e) => setRoundId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-emerald-500 font-mono text-xs"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={handleVerify}
            className="w-full mt-2 py-2.5 rounded font-mono text-xs font-bold uppercase tracking-wider bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors shadow-md cursor-pointer"
          >
            {isLoading ? "Computing SHA-256 & HMAC..." : "Execute Cryptographic Audit"}
          </button>
        </div>

        {/* Verification Result Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 pb-2 border-b border-slate-800 mb-4">
              <Hash className="w-4 h-4 text-emerald-400" />
              <h3 className="font-mono text-xs font-bold text-slate-200 uppercase tracking-wider">
                Cryptographic Audit Result
              </h3>
            </div>

            {result ? (
              <div className="space-y-4 font-mono text-xs">
                {/* Hash Match Status Banner */}
                <div
                  className={`p-3 rounded border flex items-center space-x-3 ${
                    result.hash_matches
                      ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-400"
                      : "bg-red-500/10 border-red-500/40 text-red-400"
                  }`}
                >
                  {result.hash_matches ? (
                    <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 flex-shrink-0" />
                  )}
                  <div>
                    <div className="font-bold">
                      {result.hash_matches
                        ? "HASH PRE-COMMITMENT INTEGRITY VERIFIED"
                        : "INTEGRITY VIOLATION / HASH MISMATCH"}
                    </div>
                    <div className="text-[10px] opacity-80 mt-0.5">
                      {result.hash_matches
                        ? "The revealed server seed mathematically reproduces the pre-committed SHA-256 hash."
                        : "Calculated hash does not match the published pre-commitment hash."}
                    </div>
                  </div>
                </div>

                {/* Outcome derivation pills */}
                {result.derived_number !== null && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-950 p-3 rounded border border-slate-800">
                      <span className="text-slate-500 text-[10px]">DERIVED NUMBER</span>
                      <div className="text-xl font-bold text-slate-100 mt-1">
                        {result.derived_number}
                      </div>
                    </div>
                    <div className="bg-slate-950 p-3 rounded border border-slate-800">
                      <span className="text-slate-500 text-[10px]">DERIVED COLOR</span>
                      <div className="text-xl font-bold text-emerald-400 mt-1">
                        {result.derived_color}
                      </div>
                    </div>
                  </div>
                )}

                {/* Audit details block */}
                <div>
                  <span className="text-slate-500 text-[10px] block mb-1">
                    EXECUTION AUDIT LOG:
                  </span>
                  <pre className="bg-slate-950 p-3 rounded border border-slate-800 text-[11px] text-slate-300 font-mono whitespace-pre-wrap leading-relaxed overflow-x-auto">
                    {result.audit_details}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="text-center py-16 text-slate-500 font-mono text-xs">
                Enter seed parameters and click "Execute Cryptographic Audit" to run SHA-256 and HMAC
                derivation.
              </div>
            )}
          </div>

          <div className="text-[11px] font-mono text-slate-500 pt-3 border-t border-slate-800/80">
            Provably Fair formulas: H = SHA256(ServerSeed) | Result = HMAC(ServerSeed, ClientSeed:RoundID) mod 10
          </div>
        </div>
      </div>
    </div>
  );
};
