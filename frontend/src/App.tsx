import React, { useEffect, useState } from "react";
import { ConfigLogsModule } from "./components/ConfigLogsModule";
import { DataIntegrityModule } from "./components/DataIntegrityModule";
import { DryRunPanel } from "./components/DryRunPanel";
import { FairnessModule } from "./components/FairnessModule";
import { HistoricalModule } from "./components/HistoricalModule";
import { IntelligenceMemoryModule } from "./components/IntelligenceMemoryModule";
import { LiveMonitorModule } from "./components/LiveMonitorModule";
import { ModelResearchModule } from "./components/ModelResearchModule";
import { Navbar } from "./components/Navbar";
import { NextColourModule } from "./components/NextColourModule";
import { OverviewModule } from "./components/OverviewModule";
import { ReaExplorerModule } from "./components/ReaExplorerModule";
import { StatisticalModule } from "./components/StatisticalModule";
import { SystemDiagnosticsModule } from "./components/SystemDiagnosticsModule";
import { ChromaSyncProvider, useChromaData, useChromaLiveClock } from "./context/ChromaSyncContext";
import { ModuleTab } from "./types";

const AuthoritativeSyncBar: React.FC = () => {
  const { verifiedObservationCount, lastDataSyncTs, stateVersion, dataSnapshotVersion } = useChromaData();
  const {
    roundState,
    synchronizedCountdown,
    currentPhase,
    currentRoundId,
    latestSettledRoundId,
    latestSettledDigit,
    latestSettledColor,
    liveFeedStatus,
    observationAgeSecs,
  } = useChromaLiveClock();

  const statusColor =
    liveFeedStatus === "CONNECTED_FRESH"
      ? "text-emerald-400"
      : liveFeedStatus === "CONNECTED_IDLE"
      ? "text-emerald-300"
      : liveFeedStatus === "STALE" || liveFeedStatus === "RECONNECTING"
      ? "text-amber-400"
      : liveFeedStatus === "HISTORICAL_ONLY"
      ? "text-amber-300"
      : "text-rose-400";

  return (
    <div className="bg-slate-900/70 border-b border-slate-800/80 text-[11px] font-mono text-slate-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            FEED: <strong className={statusColor}>{liveFeedStatus}</strong>
            {roundState?.bridge_activity_state && (
              <span className={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                roundState.bridge_activity_state === "ACTIVE"
                  ? "bg-emerald-950/60 text-emerald-300 border-emerald-800"
                  : roundState.bridge_activity_state === "BACKGROUND"
                  ? "bg-cyan-950/60 text-cyan-300 border-cyan-800"
                  : roundState.bridge_activity_state === "PAUSED" || roundState.bridge_activity_state === "STALE"
                  ? "bg-amber-950/60 text-amber-300 border-amber-800"
                  : "bg-rose-950/60 text-rose-300 border-rose-800"
              }`}>
                {roundState.bridge_activity_state}
              </span>
            )}
            {observationAgeSecs !== null && (
              <span className="text-slate-500"> ({observationAgeSecs}s ago)</span>
            )}
          </span>
          <span className="text-slate-700">|</span>
          <span>
            OBS COUNT: <strong className="text-slate-100">{verifiedObservationCount}</strong>
          </span>
          <span className="text-slate-700">|</span>
          <span>
            SETTLED:{" "}
            <strong className="text-slate-200">
              {latestSettledRoundId ? `#${latestSettledRoundId.slice(-6)}` : "--"}
            </strong>
            {latestSettledDigit !== null && (
              <span
                className={`ml-1 font-bold ${
                  latestSettledColor?.includes("RED") ? "text-red-400" : "text-emerald-400"
                }`}
              >
                D{latestSettledDigit} ({latestSettledColor})
              </span>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            TARGET:{" "}
            <strong className="text-emerald-400">
              {currentRoundId && currentRoundId !== "AWAITING_LIVE_STREAM"
                ? `#${currentRoundId.slice(-6)}`
                : "AWAITING"}
            </strong>
          </span>
          <span className="text-slate-700">|</span>
          <span>
            TIMER:{" "}
            <strong
              className={
                synchronizedCountdown === null
                  ? "text-slate-400"
                  : synchronizedCountdown <= 4
                  ? "text-amber-400"
                  : "text-emerald-400"
              }
            >
              {synchronizedCountdown !== null ? `${synchronizedCountdown}s` : "UNKNOWN"}
            </strong>{" "}
            <span className="text-slate-500">({currentPhase})</span>
          </span>
          <span className="hidden lg:inline text-slate-700">|</span>
          <span className="hidden lg:inline text-slate-500" title={dataSnapshotVersion}>
            VER: v{stateVersion} • {lastDataSyncTs > 0 ? new Date(lastDataSyncTs).toLocaleTimeString() : "--"}
          </span>
        </div>
      </div>
    </div>
  );
};

const AppShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ModuleTab>("overview");
  const {
    rounds,
    verifiedObservationCount,
    stats,
    models,
    auditEntries,
    evidenceList,
    paperBets,
    refreshAll,
  } = useChromaData();
  const {
    roundState,
    wsConnected,
    synchronizedCountdown,
    currentPhase,
    currentRoundId,
  } = useChromaLiveClock();

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const tabs: ModuleTab[] = [
        "overview",
        "live",
        "forecast",
        "memory",
        "diagnostics",
        "history",
        "stats",
        "models",
        "fairness",
        "rea",
        "integrity",
        "config",
      ];
      const keyNum = parseInt(e.key, 10);
      if (keyNum >= 1 && keyNum <= 9) {
        setActiveTab(tabs[keyNum - 1]);
      } else if (e.key === "0") {
        setActiveTab("config");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-slate-950">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        wsConnected={wsConnected}
        totalRounds={verifiedObservationCount}
        roundState={roundState}
      />

      <AuthoritativeSyncBar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4">
        {/* Contextual sub-view pills for grouped sections */}
        {(activeTab === "forecast" || activeTab === "live") && (
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            <button onClick={() => setActiveTab("forecast")} className={`px-3 py-1 rounded border ${activeTab === "forecast" ? "bg-emerald-950/60 text-emerald-300 border-emerald-700" : "bg-slate-900 text-slate-400 border-slate-800"}`}>
              Next Colour &amp; Digit Intelligence
            </button>
            <button onClick={() => setActiveTab("live")} className={`px-3 py-1 rounded border ${activeTab === "live" ? "bg-emerald-950/60 text-emerald-300 border-emerald-700" : "bg-slate-900 text-slate-400 border-slate-800"}`}>
              Live Monitor
            </button>
          </div>
        )}
        {(activeTab === "stats" || activeTab === "history" || activeTab === "rea") && (
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            <button onClick={() => setActiveTab("stats")} className={`px-3 py-1 rounded border ${activeTab === "stats" ? "bg-amber-950/60 text-amber-300 border-amber-700" : "bg-slate-900 text-slate-400 border-slate-800"}`}>
              Statistical Analytics
            </button>
            <button onClick={() => setActiveTab("history")} className={`px-3 py-1 rounded border ${activeTab === "history" ? "bg-amber-950/60 text-amber-300 border-amber-700" : "bg-slate-900 text-slate-400 border-slate-800"}`}>
              Historical Records
            </button>
            <button onClick={() => setActiveTab("rea")} className={`px-3 py-1 rounded border ${activeTab === "rea" ? "bg-amber-950/60 text-amber-300 border-amber-700" : "bg-slate-900 text-slate-400 border-slate-800"}`}>
              REA Explorer
            </button>
          </div>
        )}
        {(activeTab === "integrity" || activeTab === "diagnostics" || activeTab === "fairness" || activeTab === "config") && (
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            <button onClick={() => setActiveTab("integrity")} className={`px-3 py-1 rounded border ${activeTab === "integrity" ? "bg-rose-950/60 text-rose-300 border-rose-700" : "bg-slate-900 text-slate-400 border-slate-800"}`}>
              Integrity Audit
            </button>
            <button onClick={() => setActiveTab("diagnostics")} className={`px-3 py-1 rounded border ${activeTab === "diagnostics" ? "bg-rose-950/60 text-rose-300 border-rose-700" : "bg-slate-900 text-slate-400 border-slate-800"}`}>
              Bridge Diagnostics
            </button>
            <button onClick={() => setActiveTab("fairness")} className={`px-3 py-1 rounded border ${activeTab === "fairness" ? "bg-rose-950/60 text-rose-300 border-rose-700" : "bg-slate-900 text-slate-400 border-slate-800"}`}>
              Fairness Verification
            </button>
            <button onClick={() => setActiveTab("config")} className={`px-3 py-1 rounded border ${activeTab === "config" ? "bg-rose-950/60 text-rose-300 border-rose-700" : "bg-slate-900 text-slate-400 border-slate-800"}`}>
              Config &amp; Logs
            </button>
          </div>
        )}

        {activeTab === "overview" && (
          <div className="space-y-6">
            <DryRunPanel />
            <OverviewModule
              stats={stats}
              recentRounds={rounds}
              setActiveTab={setActiveTab}
            />
          </div>
        )}

        {activeTab === "live" && (
          <LiveMonitorModule
            countdown={synchronizedCountdown}
            phase={currentPhase}
            currentRoundId={currentRoundId}
            latestRound={rounds[0] || null}
            paperBets={paperBets}
            onBetPlaced={() => refreshAll("paper_bet_created")}
            roundState={roundState}
          />
        )}

        {activeTab === "forecast" && (
          <NextColourModule
            countdown={synchronizedCountdown}
            phase={currentPhase}
            currentRoundId={currentRoundId}
            roundState={roundState}
            setActiveTab={setActiveTab}
          />
        )}

        {activeTab === "memory" && <IntelligenceMemoryModule />}

        {activeTab === "diagnostics" && <SystemDiagnosticsModule roundState={roundState} />}

        {activeTab === "history" && (
          <HistoricalModule rounds={rounds} onRoundUpdated={() => refreshAll("round_updated")} />
        )}

        {activeTab === "stats" && <StatisticalModule stats={stats} />}

        {activeTab === "models" && (
          <ModelResearchModule models={models} paperBets={paperBets} />
        )}

        {activeTab === "fairness" && <FairnessModule />}

        {activeTab === "rea" && <ReaExplorerModule evidenceList={evidenceList} />}

        {activeTab === "integrity" && (
          <DataIntegrityModule auditEntries={auditEntries} stats={stats} />
        )}

        {activeTab === "config" && <ConfigLogsModule rounds={rounds} />}
      </main>

      <footer className="border-t border-slate-900 bg-slate-950/80 py-4 text-center text-xs font-mono text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Project Chroma Intelligence &copy; 2026 | Authoritative State Sync Engine</span>
          <span className="text-[11px] text-slate-600">
            Strictly Non-Commercial Observation | Mathematical Independence Guarantees Apply
          </span>
        </div>
      </footer>
    </div>
  );
};

export const App: React.FC = () => (
  <ChromaSyncProvider>
    <AppShell />
  </ChromaSyncProvider>
);

export default App;
