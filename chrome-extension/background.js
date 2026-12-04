"use strict";

const CHROMA_SYNC_URL = "http://127.0.0.1:3001/api/observation/sync";
const AUTHORIZED_TOP_ORIGINS = new Set([
  "https://indian.1xbet.com",
  "https://1x-bet-indian.com",
]);
const STORAGE_KEY = "chroma_bridge_persisted_v1";
const MAX_SEEN_IDS = 250;
const MAX_RETRY_QUEUE = 50;

const defaultState = () => ({
  eventsForwarded: 0,
  eventsRejected: 0,
  eventsDeduplicated: 0,
  lastTabOrigin: null,
  lastFrameOrigin: null,
  lastEventName: null,
  lastRoundId: null,
  lastBackendCode: null,
  lastError: null,
  lastUpdatedAt: null,
  tabVisibility: "unknown",
  seenEventIds: [],
  retryQueue: [],
});

let bridgeState = defaultState();
let stateLoadedPromise = null;

function ensureLoaded() {
  if (!stateLoadedPromise) {
    stateLoadedPromise = new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_KEY], (res) => {
        if (res && res[STORAGE_KEY]) {
          bridgeState = { ...defaultState(), ...res[STORAGE_KEY] };
        }
        resolve(bridgeState);
      });
    });
  }
  return stateLoadedPromise;
}

function saveState() {
  try {
    chrome.storage.local.set({ [STORAGE_KEY]: bridgeState });
  } catch (_) {}
}

function redactSensitiveParams(rawUrl) {
  try {
    const u = new URL(rawUrl);
    for (const k of Array.from(u.searchParams.keys())) {
      if (/(token|auth|cookie|sess|ssokey|pass|secret|uid|sig|key)/i.test(k)) {
        u.searchParams.set(k, "REDACTED");
      }
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

function getOriginSafe(rawUrl) {
  try {
    return new URL(rawUrl).origin;
  } catch {
    return "";
  }
}

async function deliverPayload(body, allowQueue = true) {
  try {
    const res = await fetch(CHROMA_SYNC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    bridgeState.lastBackendCode = res.status;
    if (res.ok) {
      bridgeState.eventsForwarded += 1;
      bridgeState.lastError = null;
      saveState();
      return true;
    }
    const errTxt = await res.text().catch(() => "");
    bridgeState.eventsRejected += 1;
    bridgeState.lastError = `HTTP ${res.status}: ${errTxt.slice(0, 120)}`;
    saveState();
    return false;
  } catch (err) {
    bridgeState.lastError = `Backend unreachable (${CHROMA_SYNC_URL}): ${err.message}`;
    if (allowQueue && bridgeState.retryQueue.length < MAX_RETRY_QUEUE) {
      bridgeState.retryQueue.push(body);
    }
    saveState();
    return false;
  }
}

async function flushRetryQueue() {
  await ensureLoaded();
  if (!bridgeState.retryQueue || bridgeState.retryQueue.length === 0) return;
  const pending = [...bridgeState.retryQueue];
  bridgeState.retryQueue = [];
  saveState();
  for (let i = 0; i < pending.length; i += 1) {
    const ok = await deliverPayload(pending[i], false);
    if (!ok) {
      bridgeState.retryQueue = pending.slice(i);
      saveState();
      break;
    }
  }
}

function ensureAlarm() {
  try {
    chrome.alarms.get("chroma-heartbeat", (alarm) => {
      if (!alarm) {
        chrome.alarms.create("chroma-heartbeat", { periodInMinutes: 0.5 });
      }
    });
  } catch (_) {}
}

chrome.runtime.onInstalled.addListener(() => {
  ensureLoaded().then(() => ensureAlarm());
});

chrome.runtime.onStartup.addListener(() => {
  ensureLoaded().then(() => ensureAlarm());
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== "chroma-heartbeat") return;
  await ensureLoaded();
  await flushRetryQueue();
  if (
    bridgeState.lastTabOrigin &&
    AUTHORIZED_TOP_ORIGINS.has(bridgeState.lastTabOrigin) &&
    bridgeState.lastUpdatedAt &&
    Date.now() - bridgeState.lastUpdatedAt < 10 * 60 * 1000
  ) {
    const hb = {
      event_name: "BRIDGE_HEARTBEAT",
      round_id: String(bridgeState.lastRoundId || "HEARTBEAT"),
      raw_data: {
        origin: bridgeState.lastTabOrigin,
        href: bridgeState.lastFrameOrigin || bridgeState.lastTabOrigin,
        event_id: `hb_${Date.now()}`,
        source_ts: Date.now(),
        received_ts: Date.now(),
        tab_visibility: bridgeState.tabVisibility,
        bridge: "chrome-mv3-extension-v1.1",
      },
      client_ts: Date.now(),
    };
    await deliverPayload(hb, false);
  }
});

ensureLoaded().then(() => ensureAlarm());

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return false;

  if (message.type === "GET_BRIDGE_STATUS") {
    ensureLoaded().then((st) => sendResponse({ ok: true, state: st }));
    return true;
  }

  if (message.type !== "CHROMA_OBSERVATION") return false;

  ensureLoaded().then(async () => {
    const tabUrl = sender && sender.tab && sender.tab.url ? sender.tab.url : "";
    const tabOrigin = getOriginSafe(tabUrl);

    if (!AUTHORIZED_TOP_ORIGINS.has(tabOrigin)) {
      bridgeState.eventsRejected += 1;
      bridgeState.lastError = `Ignored non-authorized tab origin: ${tabOrigin || "unknown"}`;
      saveState();
      sendResponse({ ok: false, ack: "REJECTED_ORIGIN" });
      return;
    }
    if (!/(color-prediction|\/slots\/game\/101345)/i.test(tabUrl)) {
      bridgeState.eventsRejected += 1;
      bridgeState.lastError = `Ignored non-game 1xBet tab path: ${redactSensitiveParams(tabUrl).slice(0, 80)}`;
      saveState();
      sendResponse({ ok: false, ack: "REJECTED_PATH" });
      return;
    }

    const p = message.payload || {};
    const eventName = p.event_name || "BRIDGE_PROBE";
    const roundId = String(p.round_id || "BRIDGE_FRAME");
    const eventId =
      p.event_id ||
      `${eventName}:${roundId}:${typeof p.digit === "number" ? p.digit : ""}:${
        typeof p.countdown === "number" ? p.countdown : ""
      }`;

    if (eventName === "BRIDGE_VISIBILITY") {
      bridgeState.tabVisibility = p.visibility || "unknown";
      bridgeState.tabHasFocus = p.raw_data && typeof p.raw_data.has_focus === "boolean" ? p.raw_data.has_focus : true;
      saveState();
      // Also forward visibility/focus transition to Rust backend so SQLite & dashboard track BACKGROUND/PAUSED accurately
    }

    // Deduplicate identical settled/probe events locally (preserving countdown ticks)
    if (eventName === "ROUND_SETTLED" || eventName === "ROUND_ANNOUNCED") {
      if (bridgeState.seenEventIds.includes(eventId)) {
        bridgeState.eventsDeduplicated += 1;
        saveState();
        sendResponse({ ok: true, ack: "DEDUPLICATED" });
        return;
      }
      bridgeState.seenEventIds.push(eventId);
      if (bridgeState.seenEventIds.length > MAX_SEEN_IDS) {
        bridgeState.seenEventIds = bridgeState.seenEventIds.slice(-MAX_SEEN_IDS);
      }
    }

    const rawFrameUrl = sender && sender.url ? sender.url : p.frame_url || tabUrl;
    const frameUrl = redactSensitiveParams(rawFrameUrl);
    const frameOrigin = getOriginSafe(frameUrl);
    const receivedTs = Date.now();

    bridgeState.lastTabOrigin = tabOrigin;
    bridgeState.lastFrameOrigin = frameOrigin;
    bridgeState.lastEventName = eventName;
    bridgeState.lastRoundId = roundId;
    bridgeState.lastUpdatedAt = receivedTs;
    saveState();

    const body = {
      event_name: eventName,
      round_id: roundId,
      countdown: typeof p.countdown === "number" ? p.countdown : undefined,
      digit: typeof p.digit === "number" ? p.digit : undefined,
      color: p.color || undefined,
      raw_data: {
        ...(p.raw_data || {}),
        game_id: "101345",
        provider: "1xBet / JILI Color Prediction",
        origin: tabOrigin,
        href: frameUrl,
        frame_origin: frameOrigin,
        frame_url: frameUrl,
        is_iframe: Boolean(p.is_iframe),
        event_id: eventId,
        source_ts: p.client_ts || receivedTs,
        received_ts: receivedTs,
        tab_visibility: bridgeState.tabVisibility,
        has_focus: typeof bridgeState.tabHasFocus === "boolean" ? bridgeState.tabHasFocus : true,
        bridge: "chrome-mv3-extension-v1.1",
      },
      client_ts: p.client_ts || receivedTs,
    };

    const ok = await deliverPayload(body, true);
    sendResponse({ ok, ack: ok ? "DELIVERED" : "QUEUED_RETRY", event_id: eventId });
  });

  return true;
});
