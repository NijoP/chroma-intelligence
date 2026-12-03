import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchAgentMonitorDashboard,
  fetchAdvancedModels,
  fetchAuditLog,
  fetchEvidence,
  fetchLatestPrediction,
  fetchModels,
  fetchNextColourForecast,
  fetchObservationStatus,
  fetchPaperBets,
  fetchPaperSimulator,
  fetchPositionSplits,
  fetchPredictionSnapshots,
  fetchResearchMemory,
  fetchRoundState,
  fetchRoundsWithTotal,
  fetchStats,
  fetchSystemDiagnostics,
  PositionSplitSummaryResponse,
} from "../api";
import {
  AdvancedOptimizationPayload,
  AgentMonitorDashboard,
  AuditEntry,
  EvidenceCapture,
  GameRoundState,
  ModelEvaluation,
  NextColourForecast,
  ObservationStatus,
  PaperBet,
  PaperSimDashboard,
  PredictionSnapshot,
  ResearchMemoryEntry,
  Round,
  StatsSummary,
  SystemDiagnosticsPayload,
} from "../types";

export type CanonicalLiveFeedStatus =
  | "CONNECTED_FRESH"
  | "CONNECTED_IDLE"
  | "STALE"
  | "DISCONNECTED"
  | "RECONNECTING"
  | "HISTORICAL_ONLY"
  | "SOURCE_NOT_VERIFIED"
  | "NO_LIVE_DATA";

export interface ChromaLiveClockContextValue {
  roundState: GameRoundState | null;
  wsConnected: boolean;
  liveFeedStatus: CanonicalLiveFeedStatus;
  synchronizedCountdown: number | null;
  countdownTotalSecs: number | null;
  observationAgeSecs: number | null;
  currentPhase: string;
  currentRoundId: string;
  nextTargetRoundId: string;
  latestSettledRoundId: string | null;
  latestSettledDigit: number | null;
  latestSettledColor: string | null;
}

export interface ChromaDataContextValue {
  rounds: Round[];
  verifiedObservationCount: number;
  stats: StatsSummary | null;
  models: ModelEvaluation[];
  auditEntries: AuditEntry[];
  evidenceList: EvidenceCapture[];
  paperBets: PaperBet[];
  forecast: NextColourForecast | null;
  obsStatus: ObservationStatus | null;
  advancedData: AdvancedOptimizationPayload | null;
  diagnostics: SystemDiagnosticsPayload | null;
  latestSnapshot: PredictionSnapshot | null;
  snapshots: PredictionSnapshot[];
  memories: ResearchMemoryEntry[];
  splitSummary: PositionSplitSummaryResponse | null;
  paperSimDashboard: PaperSimDashboard | null;
  agentMonitorDashboard: AgentMonitorDashboard | null;
  lastDataSyncTs: number;
  stateVersion: number;
  dataSnapshotVersion: string;
  initialLoading: boolean;
  refreshAll: (reason?: string) => Promise<void>;
  refreshLedgerAndSplits: () => Promise<void>;
}

const ChromaLiveClockContext = createContext<ChromaLiveClockContextValue | undefined>(undefined);
const ChromaDataContext = createContext<ChromaDataContextValue | undefined>(undefined);

export const ChromaSyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Heavy domain data (updates atomically once per settled round / action)
  const [rounds, setRounds] = useState<Round[]>([]);
  const [verifiedObservationCount, setVerifiedObservationCount] = useState<number>(0);
  const [stats, setStats] = useState<StatsSummary | null>(null);
  const [models, setModels] = useState<ModelEvaluation[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [evidenceList, setEvidenceList] = useState<EvidenceCapture[]>([]);
  const [paperBets, setPaperBets] = useState<PaperBet[]>([]);
  const [forecast, setForecast] = useState<NextColourForecast | null>(null);
  const [obsStatus, setObsStatus] = useState<ObservationStatus | null>(null);
  const [advancedData, setAdvancedData] = useState<AdvancedOptimizationPayload | null>(null);
  const [diagnostics, setDiagnostics] = useState<SystemDiagnosticsPayload | null>(null);
  const [latestSnapshot, setLatestSnapshot] = useState<PredictionSnapshot | null>(null);
  const [snapshots, setSnapshots] = useState<PredictionSnapshot[]>([]);
  const [memories, setMemories] = useState<ResearchMemoryEntry[]>([]);
  const [splitSummary, setSplitSummary] = useState<PositionSplitSummaryResponse | null>(null);
  const [paperSimDashboard, setPaperSimDashboard] = useState<PaperSimDashboard | null>(null);
  const [agentMonitorDashboard, setAgentMonitorDashboard] = useState<AgentMonitorDashboard | null>(null);
  const [lastDataSyncTs, setLastDataSyncTs] = useState<number>(0);
  const [initialLoading, setInitialLoading] = useState<boolean>(true);

  // Real-time round state & clock tick state (isolated from heavy data tree)
  const [roundState, setRoundState] = useState<GameRoundState | null>(null);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now());

  // Monotonicity & stale-response guards
  const maxAcceptedSeqRef = useRef<number>(0);
  const maxForecastSeqRef = useRef<number>(0);
  const refreshGenRef = useRef<number>(0);
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState<number>(0);
  const inFlightRefreshRef = useRef<Promise<void> | null>(null);
  const lastVersionKeyRef = useRef<string>("");

  const acceptRoundState = useCallback((incoming: GameRoundState | null | undefined) => {
    if (!incoming) return false;
    const seq = incoming.sequence_number ?? 0;
    const prevMax = maxAcceptedSeqRef.current;
    // Accept strictly newer state, or backend reboot where sequence_number resets to low number
    const isRestart = prevMax > 20 && seq <= 10;
    if (!isRestart && seq < prevMax) {
      return false;
    }
    maxAcceptedSeqRef.current = seq;
    if (typeof incoming.server_ts === "number" && incoming.server_ts > 0) {
      setServerClockOffsetMs(incoming.server_ts - Date.now());
    }
    setRoundState(incoming);
    if (typeof incoming.verified_observation_count === "number" && incoming.verified_observation_count > 0) {
      setVerifiedObservationCount(incoming.verified_observation_count);
    }
    return true;
  }, []);

  const refreshLedgerAndSplits = useCallback(async () => {
    const gen = refreshGenRef.current;
    try {
      const [spData, snapData, memData, betsData, latestSnapData, simData, agentData] = await Promise.all([
        fetchPositionSplits().catch(() => null),
        fetchPredictionSnapshots().catch(() => null),
        fetchResearchMemory().catch(() => null),
        fetchPaperBets().catch(() => null),
        fetchLatestPrediction().catch(() => null),
        fetchPaperSimulator().catch(() => null),
        fetchAgentMonitorDashboard().catch(() => null),
      ]);
      if (gen !== refreshGenRef.current) return;
      if (spData) setSplitSummary(spData);
      if (snapData) setSnapshots(snapData);
      if (memData) setMemories(memData);
      if (betsData) setPaperBets(betsData);
      if (latestSnapData) setLatestSnapshot(latestSnapData);
      if (simData) setPaperSimDashboard(simData);
      if (agentData) setAgentMonitorDashboard(agentData);
      setLastDataSyncTs(Date.now());
    } catch (err) {
      console.error("Failed refreshing ledger/splits:", err);
    }
  }, []);

  const refreshAll = useCallback(async (_reason = "manual") => {
    const gen = ++refreshGenRef.current;
    const exec = (async () => {
      try {
        const [
          roundsPayload,
          statsData,
          modelsData,
          auditData,
          evData,
          betsData,
          rStateData,
          forecastData,
          obsData,
          advData,
          diagData,
          latestSnapData,
          snapsData,
          memData,
          spData,
          simData,
        ] = await Promise.all([
          fetchRoundsWithTotal(1000, 0, false),
          fetchStats(),
          fetchModels(),
          fetchAuditLog(),
          fetchEvidence(),
          fetchPaperBets(),
          fetchRoundState().catch(() => null),
          fetchNextColourForecast().catch(() => null),
          fetchObservationStatus().catch(() => null),
          fetchAdvancedModels().catch(() => null),
          fetchSystemDiagnostics().catch(() => null),
          fetchLatestPrediction().catch(() => null),
          fetchPredictionSnapshots().catch(() => null),
          fetchResearchMemory().catch(() => null),
          fetchPositionSplits().catch(() => null),
          fetchPaperSimulator().catch(() => null),
        ]);

        // Reject stale responses superseded by a newer refresh call
        if (gen !== refreshGenRef.current) return;

        // Enforce single authoritative observation count
        const authoritativeCount = Math.max(
          statsData?.total_rounds ?? 0,
          roundsPayload.total_count,
          rStateData?.verified_observation_count ?? 0
        );

        setRounds(roundsPayload.rounds);
        setVerifiedObservationCount(authoritativeCount);
        setStats(statsData);
        setModels(modelsData);
        setAuditEntries(auditData);
        setEvidenceList(evData);
        setPaperBets(betsData);

        if (rStateData) {
          acceptRoundState(rStateData);
        }

        if (forecastData) {
          const fcSeq = forecastData.state_sequence_number ?? 0;
          const isRestart = maxForecastSeqRef.current > 20 && fcSeq <= 10;
          if (isRestart || fcSeq >= maxForecastSeqRef.current || fcSeq === 0) {
            if (fcSeq > 0) maxForecastSeqRef.current = fcSeq;
            setForecast(forecastData);
          }
        }

        if (obsData) setObsStatus(obsData);
        if (advData) setAdvancedData(advData);
        if (diagData) setDiagnostics(diagData);
        if (latestSnapData) setLatestSnapshot(latestSnapData);
        if (snapsData) setSnapshots(snapsData);
        if (memData) setMemories(memData);
        if (spData) setSplitSummary(spData);
        if (simData) setPaperSimDashboard(simData);
        fetchAgentMonitorDashboard().then((a) => setAgentMonitorDashboard(a)).catch(() => {});

        const maxObsId = rStateData?.latest_settled_round_id || roundsPayload.rounds[0]?.round_id || "0";
        lastVersionKeyRef.current = `${authoritativeCount}:${maxObsId}:${rStateData?.current_round_id ?? ""}`;
        setLastDataSyncTs(Date.now());
      } catch (err) {
        console.error("Error synchronizing CHROMA store:", err);
      } finally {
        setInitialLoading(false);
      }
    })();

    inFlightRefreshRef.current = exec;
    await exec;
  }, [acceptRoundState]);

  // Initial load on mount
  useEffect(() => {
    refreshAll("initial_mount");
  }, [refreshAll]);

  // Single shared WebSocket subscription for the entire application
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const connectWs = () => {
      if (disposed) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws`;

      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        setWsConnected(true);
        refreshAll("ws_open");
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.event_type === "ROUND_STATE_UPDATE" && msg.payload) {
            const incoming = msg.payload as GameRoundState;
            const accepted = acceptRoundState(incoming);
            if (!accepted) return;

            const versionKey = `${incoming.verified_observation_count ?? 0}:${incoming.latest_settled_round_id ?? "0"}:${incoming.current_round_id}`;
            if (lastVersionKeyRef.current && versionKey !== lastVersionKeyRef.current) {
              // Trigger atomic refresh when state version or target round changes without interrupting ticks
              refreshAll("state_version_changed");
            }
          } else if (msg.event_type === "PREDICTION_FROZEN" && msg.payload) {
            const fc = msg.payload.forecast as NextColourForecast | undefined;
            const snap = msg.payload.snapshot as PredictionSnapshot | undefined;
            const fcSeq = msg.payload.sequence_number ?? fc?.state_sequence_number ?? 0;
            const isRestart = maxForecastSeqRef.current > 20 && fcSeq <= 10;
            if (fc && (isRestart || fcSeq >= maxForecastSeqRef.current)) {
              maxForecastSeqRef.current = fcSeq;
              setForecast(fc);
            }
            if (snap) {
              setLatestSnapshot(snap);
              setSnapshots((prev) => {
                const filtered = prev.filter((p) => p.id !== snap.id);
                return [snap, ...filtered].slice(0, 50);
              });
            }
            setLastDataSyncTs(Date.now());
          } else if (msg.event_type === "ROUND_REVEAL" || msg.event_type === "PREDICTION_SETTLED") {
            if (msg.payload?.forecast) {
              const fc = msg.payload.forecast as NextColourForecast;
              const fcSeq = fc.state_sequence_number ?? 0;
              if (fcSeq >= maxForecastSeqRef.current || (maxForecastSeqRef.current > 20 && fcSeq <= 10)) {
                if (fcSeq > 0) maxForecastSeqRef.current = fcSeq;
                setForecast(fc);
              }
            }
            refreshAll(msg.event_type);
          }
        } catch (err) {
          console.error("WS parse error:", err);
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!disposed) {
          reconnectTimer = setTimeout(connectWs, 1500);
        }
      };

      ws.onerror = () => {
        setWsConnected(false);
      };
    };

    connectWs();
    return () => {
      disposed = true;
      if (ws) ws.close();
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
  }, [acceptRoundState, refreshAll]);

  // Fallback recovery polling ONLY while WebSocket is disconnected (zero redundant polling while WS is healthy)
  useEffect(() => {
    if (wsConnected) return;
    const id = setInterval(() => {
      refreshAll("ws_disconnected_fallback");
    }, 5000);
    return () => clearInterval(id);
  }, [wsConnected, refreshAll]);

  // Single synchronized local animation timer driven ONLY by backend-authoritative monotonic deadline
  useEffect(() => {
    const id = setInterval(() => {
      setNowTickMs(Date.now());
    }, 250);
    return () => clearInterval(id);
  }, []);

  const serverAdjustedNow = nowTickMs + serverClockOffsetMs;

  const observationAgeSecs = useMemo(() => {
    if (!roundState?.observation_timestamp || roundState.observation_timestamp <= 0) {
      return null;
    }
    return Math.max(0, Math.round((serverAdjustedNow - roundState.observation_timestamp) / 1000));
  }, [roundState, serverAdjustedNow]);

  const liveFeedStatus: CanonicalLiveFeedStatus = useMemo(() => {
    if (!wsConnected && roundState !== null) {
      return "RECONNECTING";
    }
    if (!roundState) {
      return verifiedObservationCount > 0 ? "HISTORICAL_ONLY" : "NO_LIVE_DATA";
    }
    if (roundState.source_connection_status === "SOURCE_NOT_VERIFIED") {
      return "SOURCE_NOT_VERIFIED";
    }
    if (
      roundState.source_connection_status === "OBSERVED_LIVE" ||
      roundState.source_provenance === "LIVE_WEB_OBSERVED"
    ) {
      if (roundState.data_freshness === "DISCONNECTED" || roundState.live_feed_status === "DISCONNECTED") {
        return "DISCONNECTED";
      }
      if (observationAgeSecs !== null) {
        if (observationAgeSecs > 60) return "DISCONNECTED";
        if (observationAgeSecs > 35) return "STALE";
        if (observationAgeSecs > 20) return "CONNECTED_IDLE";
        return "CONNECTED_FRESH";
      }
      return (roundState.live_feed_status as CanonicalLiveFeedStatus) || "CONNECTED_FRESH";
    }
    return verifiedObservationCount > 0 ? "HISTORICAL_ONLY" : "NO_LIVE_DATA";
  }, [wsConnected, roundState, verifiedObservationCount, observationAgeSecs]);

  const synchronizedCountdown = useMemo(() => {
    const isFeedActive = liveFeedStatus === "CONNECTED_FRESH" || liveFeedStatus === "CONNECTED_IDLE";
    if (!isFeedActive || !roundState?.deadline_monotonic_ms) {
      return null;
    }
    const diffMs = roundState.deadline_monotonic_ms - serverAdjustedNow;
    return diffMs > 0 ? Math.ceil(diffMs / 1000) : 0;
  }, [liveFeedStatus, roundState, serverAdjustedNow]);

  const currentPhase = useMemo(() => {
    if (!roundState) return "AWAITING_LIVE_STREAM";
    if (synchronizedCountdown !== null) {
      if (synchronizedCountdown <= 0) return "AWAITING_LIVE_SETTLEMENT";
      if (synchronizedCountdown <= 4) return "BETTING_LOCKED";
      return "BETTING_OPEN";
    }
    return roundState.game_phase || "AWAITING_LIVE_STREAM";
  }, [roundState, synchronizedCountdown]);

  const liveClockValue: ChromaLiveClockContextValue = useMemo(
    () => ({
      roundState,
      wsConnected,
      liveFeedStatus,
      synchronizedCountdown,
      countdownTotalSecs: roundState?.countdown_total_secs ?? null,
      observationAgeSecs,
      currentPhase,
      currentRoundId: roundState?.current_round_id || forecast?.target_round_id || "AWAITING_LIVE_STREAM",
      nextTargetRoundId: roundState?.next_target_round_id || "AWAITING_LIVE_STREAM",
      latestSettledRoundId: roundState?.latest_settled_round_id ?? rounds[0]?.round_id ?? null,
      latestSettledDigit: roundState?.latest_settled_digit ?? rounds[0]?.digit ?? null,
      latestSettledColor: roundState?.latest_settled_color ?? rounds[0]?.color_display ?? null,
    }),
    [
      roundState,
      wsConnected,
      liveFeedStatus,
      synchronizedCountdown,
      observationAgeSecs,
      currentPhase,
      forecast?.target_round_id,
      rounds,
    ]
  );

  const authoritativeObsCount = Math.max(
    verifiedObservationCount,
    stats?.total_rounds ?? 0,
    forecast?.verified_observation_count ?? forecast?.sample_size_evaluated ?? 0
  );

  const dataValue: ChromaDataContextValue = useMemo(
    () => ({
      rounds,
      verifiedObservationCount: authoritativeObsCount,
      stats,
      models,
      auditEntries,
      evidenceList,
      paperBets,
      forecast,
      obsStatus,
      advancedData,
      diagnostics,
      latestSnapshot,
      snapshots,
      memories,
      splitSummary,
      paperSimDashboard,
      agentMonitorDashboard,
      lastDataSyncTs,
      stateVersion: roundState?.sequence_number ?? 0,
      dataSnapshotVersion:
        roundState?.data_snapshot_version ||
        forecast?.data_snapshot_version ||
        `SNAP_V${authoritativeObsCount}`,
      initialLoading,
      refreshAll,
      refreshLedgerAndSplits,
    }),
    [
      rounds,
      authoritativeObsCount,
      stats,
      models,
      auditEntries,
      evidenceList,
      paperBets,
      forecast,
      obsStatus,
      advancedData,
      diagnostics,
      latestSnapshot,
      snapshots,
      memories,
      splitSummary,
      paperSimDashboard,
      agentMonitorDashboard,
      lastDataSyncTs,
      roundState?.sequence_number,
      roundState?.data_snapshot_version,
      initialLoading,
      refreshAll,
      refreshLedgerAndSplits,
    ]
  );

  return (
    <ChromaDataContext.Provider value={dataValue}>
      <ChromaLiveClockContext.Provider value={liveClockValue}>
        {children}
      </ChromaLiveClockContext.Provider>
    </ChromaDataContext.Provider>
  );
};

export function useChromaData(): ChromaDataContextValue {
  const ctx = useContext(ChromaDataContext);
  if (!ctx) {
    throw new Error("useChromaData must be used inside ChromaSyncProvider");
  }
  return ctx;
}

export function useChromaLiveClock(): ChromaLiveClockContextValue {
  const ctx = useContext(ChromaLiveClockContext);
  if (!ctx) {
    throw new Error("useChromaLiveClock must be used inside ChromaSyncProvider");
  }
  return ctx;
}
