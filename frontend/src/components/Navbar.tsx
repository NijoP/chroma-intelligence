import React from "react";
import {
  Activity,
  BarChart3,
  Bot,
  Brain,
  Database,
  Eye,
  FileSearch,
  FlaskConical,
  History,
  Lock,
  Radio,
  Settings,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { GameRoundState, ModuleTab } from "../types";
import { useChromaLiveClock } from "../context/ChromaSyncContext";

interface NavbarProps {
  activeTab: ModuleTab;
  setActiveTab: (tab: ModuleTab) => void;
  wsConnected: boolean;
  totalRounds: number;
  roundState?: GameRoundState | null;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  wsConnected,
  totalRounds,
  roundState,
}) => {
  const { liveFeedStatus, observationAgeSecs } = useChromaLiveClock();
  const navItems: { id: ModuleTab; label: string; icon: React.ReactNode; letter: string }[] = [
    { id: "overview", label: "Overview", icon: <Activity className="w-4 h-4" />, letter: "A" },
    { id: "live", label: "Live Monitor", icon: <Radio className="w-4 h-4" />, letter: "B" },
    { id: "forecast", label: "Next Colour Intelligence", icon: <Sparkles className="w-4 h-4 text-emerald-400" />, letter: "NC" },
    { id: "memory", label: "Intelligence Memory", icon: <Brain className="w-4 h-4 text-purple-400" />, letter: "M" },
    { id: "openrouter", label: "OpenRouter AI Centre", icon: <Bot className="w-4 h-4 text-cyan-300" />, letter: "AI" },
    { id: "diagnostics", label: "Diagnostics & Bridge", icon: <Activity className="w-4 h-4 text-cyan-400" />, letter: "DG" },
    { id: "history", label: "Historical Records", icon: <History className="w-4 h-4" />, letter: "C" },
    { id: "stats", label: "Statistical Analytics", icon: <BarChart3 className="w-4 h-4" />, letter: "D" },
    { id: "models", label: "Model Research Lab", icon: <FlaskConical className="w-4 h-4" />, letter: "E" },
    { id: "fairness", label: "Fairness Verification", icon: <ShieldCheck className="w-4 h-4" />, letter: "F" },
    { id: "rea", label: "REA Explorer", icon: <FileSearch className="w-4 h-4" />, letter: "G" },
    { id: "integrity", label: "Data Integrity & Audit", icon: <Database className="w-4 h-4" />, letter: "H" },
    { id: "config", label: "Config & Logs", icon: <Settings className="w-4 h-4" />, letter: "I" },
  ];

  return (
    <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Title */}
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded bg-gradient-to-br from-emerald-500/20 via-slate-800 to-red-500/20 border border-slate-700 flex items-center justify-center">
              <Eye className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-mono text-base font-bold tracking-wider text-slate-100">
                  CHROMA<span className="text-emerald-400">.INTEL</span>
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono uppercase bg-slate-800 text-slate-400 border border-slate-700">
                  v1.0 Local
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-sans tracking-tight">
                Colour Game Observability & Statistical Research Terminal
              </p>
            </div>
          </div>

          {/* Right side stats & connection status */}
          <div className="flex items-center space-x-4">
            <div className="hidden md:flex items-center space-x-3 text-xs font-mono text-slate-400 bg-slate-900 px-3 py-1.5 rounded border border-slate-800">
              <div className="flex items-center space-x-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-slate-300">
                  {typeof window !== "undefined" &&
                  window.location.hostname !== "localhost" &&
                  window.location.hostname !== "127.0.0.1"
                    ? `LAN Server (${window.location.hostname})`
                    : "Laptop Server"}
                </span>
              </div>
              <span className="text-slate-700">|</span>
              <div>
                <span className="text-slate-500">Rounds:</span>{" "}
                <span className="text-slate-200 font-semibold">{totalRounds}</span>
              </div>
            </div>

            {/* Mobile + Desktop Rounds badge */}
            <div className="flex md:hidden items-center space-x-1.5 text-[11px] font-mono text-slate-300 bg-slate-900 px-2 py-1 rounded border border-slate-800">
              <span className="text-slate-500">N=</span>
              <span className="font-bold">{totalRounds}</span>
            </div>

            {/* Canonical Authoritative Source Status */}
            <div className="flex items-center space-x-2 text-xs font-mono px-2.5 py-1 rounded bg-slate-900 border border-slate-800">
              <span
                className={`w-2 h-2 rounded-full ${
                  liveFeedStatus === "RECONNECTING" || liveFeedStatus === "DISCONNECTED"
                    ? "bg-red-500"
                    : liveFeedStatus === "CONNECTED_FRESH" || liveFeedStatus === "CONNECTED_IDLE"
                    ? "bg-emerald-400 animate-pulse"
                    : liveFeedStatus === "STALE" || liveFeedStatus === "SOURCE_NOT_VERIFIED"
                    ? "bg-amber-400 animate-pulse"
                    : liveFeedStatus === "HISTORICAL_ONLY"
                    ? "bg-amber-400"
                    : "bg-slate-500"
                }`}
              />
              <span
                className={
                  liveFeedStatus === "RECONNECTING" || liveFeedStatus === "DISCONNECTED"
                    ? "text-red-400 font-bold"
                    : liveFeedStatus === "CONNECTED_FRESH" || liveFeedStatus === "CONNECTED_IDLE"
                    ? "text-emerald-400 font-bold"
                    : liveFeedStatus === "STALE" || liveFeedStatus === "SOURCE_NOT_VERIFIED"
                    ? "text-amber-400 font-bold"
                    : liveFeedStatus === "HISTORICAL_ONLY"
                    ? "text-amber-300 font-bold"
                    : "text-slate-400 font-bold"
                }
              >
                {liveFeedStatus === "RECONNECTING" || !wsConnected
                  ? "WS RECONNECTING"
                  : liveFeedStatus === "CONNECTED_FRESH"
                  ? "LIVE FEED (1xBet #101345)"
                  : liveFeedStatus === "CONNECTED_IDLE"
                  ? `LIVE IDLE (${observationAgeSecs ?? 0}s)`
                  : liveFeedStatus === "STALE"
                  ? `FEED STALE (${observationAgeSecs ?? 0}s)`
                  : liveFeedStatus === "DISCONNECTED"
                  ? "LIVE DISCONNECTED"
                  : liveFeedStatus === "SOURCE_NOT_VERIFIED"
                  ? "SOURCE NOT VERIFIED"
                  : roundState?.source_provenance === "MANUALLY_IMPORTED" || roundState?.source_provenance === "MANUAL_VERIFIED"
                  ? "MANUAL OBSERVED"
                  : totalRounds > 0
                  ? `HISTORICAL ARCHIVE (${totalRounds})`
                  : "NO LIVE DATA"}
              </span>
            </div>
          </div>
        </div>

        {/* Tab Navigation Row */}
        <nav className="flex space-x-1 overflow-x-auto pb-2 scrollbar-none">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center space-x-2 px-3 py-1.5 rounded-md text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "bg-slate-800 text-emerald-400 border border-emerald-500/30 shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
                }`}
              >
                <span className="text-[10px] font-mono text-slate-500 bg-slate-900/80 px-1 py-0.2 rounded border border-slate-800">
                  {item.letter}
                </span>
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
