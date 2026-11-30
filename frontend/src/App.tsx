import React, { useEffect, useState, useRef } from "react";
import {
  fetchAuditLog,
  fetchEvidence,
  fetchModels,
  fetchPaperBets,
  fetchRoundState,
  fetchRounds,
  fetchStats,
} from "./api";
import { ConfigLogsModule } from "./components/ConfigLogsModule";
import { DataIntegrityModule } from "./components/DataIntegrityModule";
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
import {
  AuditEntry,
  EvidenceCapture,
  GameRoundState,
  ModelEvaluation,
  ModuleTab,
  PaperBet,
  Round,
  StatsSummary,
} from "./types";

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ModuleTab>("overview");
  const [rounds, setRounds] = useState<Round[]>([]);
  const [stats, setStats] = useState<StatsSummary | null>(null);
  const [models, setModels] = useState<ModelEvaluation[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [evidenceList, setEvidenceList] = useState<EvidenceCapture[]>([]);
  const [paperBets, setPaperBets] = useState<PaperBet[]>([]);
  const [roundState, setRoundState] = useState<GameRoundState | null>(null);

  // WebSocket Live Monitor State
  const [wsConnected, setWsConnected] = useState(false);
  const [countdown, setCountdown] = useState<number>(30);
  const [phase, setPhase] = useState<string>("BETTING_OPEN");
  const [currentRoundId, setCurrentRoundId] = useState<string>("2026112900121");
  const wsRef = useRef<WebSocket | null>(null);

  const loadData = async () => {
    try {
      const [roundsData, statsData, modelsData, auditData, evData, betsData, rStateData] =
        await Promise.all([
          fetchRounds(200, 0, false),
          fetchStats(),
          fetchModels(),
          fetchAuditLog(),
          fetchEvidence(),
          fetchPaperBets(),
          fetchRoundState().catch(() => null),
        ]);

      setRounds(roundsData);
      setStats(statsData);
      setModels(modelsData);
      setAuditEntries(auditData);
      setEvidenceList(evData);
      setPaperBets(betsData);
      if (rStateData) {
        setRoundState(rStateData);
        if (rStateData.visible_countdown_seconds !== null && rStateData.visible_countdown_seconds !== undefined) {
          setCountdown(rStateData.visible_countdown_seconds);
        }
        setPhase(rStateData.game_phase);
        setCurrentRoundId(rStateData.current_round_id);
      }
    } catch (err) {
      console.error("Error loading application state:", err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // WebSocket connection handler
  useEffect(() => {
    let ws: WebSocket;
    let reconnectTimeout: any;

    const connectWs = () => {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const host =
        window.location.port === "5173"
          ? "127.0.0.1:3001"
          : window.location.host;
      const wsUrl = `${protocol}//${host}/ws`;

      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.event_type === "ROUND_STATE_UPDATE") {
            setRoundState(msg.payload);
            if (msg.payload.visible_countdown_seconds !== null && msg.payload.visible_countdown_seconds !== undefined) {
              setCountdown(msg.payload.visible_countdown_seconds);
            }
            setPhase(msg.payload.game_phase);
            if (msg.payload.current_round_id) {
              setCurrentRoundId(msg.payload.current_round_id);
            }
          } else if (msg.event_type === "TICK_COUNTDOWN") {
            setCountdown(msg.payload.seconds_remaining);
            setPhase(msg.payload.phase);
            if (msg.payload.round_id) {
              setCurrentRoundId(msg.payload.round_id);
            }
          } else if (msg.event_type === "ROUND_REVEAL") {
            setPhase("ROUND_SETTLED");
            setCountdown(0);
            loadData();
          }
        } catch (e) {
          console.error("WS parse error:", e);
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        reconnectTimeout = setTimeout(connectWs, 2000);
      };

      ws.onerror = () => {
        setWsConnected(false);
      };
    };

    connectWs();

    return () => {
      if (ws) ws.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, []);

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
        totalRounds={rounds.length}
        roundState={roundState}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === "overview" && (
          <OverviewModule
            stats={stats}
            recentRounds={rounds}
            setActiveTab={setActiveTab}
          />
        )}

        {activeTab === "live" && (
          <LiveMonitorModule
            countdown={roundState?.visible_countdown_seconds ?? countdown}
            phase={roundState?.game_phase ?? phase}
            currentRoundId={roundState?.current_round_id ?? currentRoundId}
            latestRound={rounds[0] || null}
            paperBets={paperBets}
            onBetPlaced={loadData}
            roundState={roundState}
          />
        )}

        {activeTab === "forecast" && (
          <NextColourModule
            countdown={roundState?.visible_countdown_seconds ?? countdown}
            phase={roundState?.game_phase ?? phase}
            currentRoundId={roundState?.current_round_id ?? currentRoundId}
            roundState={roundState}
            setActiveTab={setActiveTab}
          />
        )}

        {activeTab === "memory" && <IntelligenceMemoryModule />}

        {activeTab === "diagnostics" && <SystemDiagnosticsModule roundState={roundState} />}

        {activeTab === "history" && (
          <HistoricalModule rounds={rounds} onRoundUpdated={loadData} />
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
          <span>Project Chroma Intelligence &copy; 2026 | Local-First Research Terminal</span>
          <span className="text-[11px] text-slate-600">
            Strictly Non-Commercial Observation | Mathematical Independence Guarantees Apply
          </span>
        </div>
      </footer>
    </div>
  );
};

export default App;
