"use strict";

const CHROMA_SYNC_URL = "http://127.0.0.1:3001/api/observation/sync";
const AUTHORIZED_TOP_ORIGINS = new Set([
  "https://indian.1xbet.com",
  "https://1x-bet-indian.com",
]);

const bridgeState = {
  eventsForwarded: 0,
  eventsRejected: 0,
  lastTabOrigin: null,
  lastFrameOrigin: null,
  lastEventName: null,
  lastRoundId: null,
  lastBackendCode: null,
  lastError: null,
  lastUpdatedAt: null,
};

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

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return false;

  if (message.type === "GET_BRIDGE_STATUS") {
    sendResponse({ ok: true, state: bridgeState });
    return false;
  }

  if (message.type !== "CHROMA_OBSERVATION") return false;

  const tabUrl = sender && sender.tab && sender.tab.url ? sender.tab.url : "";
  const tabOrigin = getOriginSafe(tabUrl);

  // Strict enforcement: only forward frames belonging to an authorized 1xBet Color Prediction tab.
  if (!AUTHORIZED_TOP_ORIGINS.has(tabOrigin)) {
    bridgeState.eventsRejected += 1;
    bridgeState.lastError = `Ignored non-authorized tab origin: ${tabOrigin || "unknown"}`;
    return false;
  }
  if (!/(color-prediction|\/slots\/game\/101345)/i.test(tabUrl)) {
    bridgeState.eventsRejected += 1;
    bridgeState.lastError = `Ignored non-game 1xBet tab path: ${redactSensitiveParams(tabUrl).slice(0, 80)}`;
    return false;
  }

  const p = message.payload || {};
  const rawFrameUrl = sender && sender.url ? sender.url : p.frame_url || tabUrl;
  const frameUrl = redactSensitiveParams(rawFrameUrl);
  const frameOrigin = getOriginSafe(frameUrl);

  bridgeState.lastTabOrigin = tabOrigin;
  bridgeState.lastFrameOrigin = frameOrigin;
  bridgeState.lastEventName = p.event_name || "BRIDGE_PROBE";
  bridgeState.lastRoundId = p.round_id || null;
  bridgeState.lastUpdatedAt = Date.now();

  const body = {
    event_name: p.event_name || "BRIDGE_PROBE",
    round_id: String(p.round_id || "BRIDGE_FRAME"),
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
      bridge: "chrome-mv3-extension",
    },
    client_ts: p.client_ts || Date.now(),
  };

  fetch(CHROMA_SYNC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
    .then(async (res) => {
      bridgeState.lastBackendCode = res.status;
      if (res.ok) {
        bridgeState.eventsForwarded += 1;
        bridgeState.lastError = null;
      } else {
        const errTxt = await res.text().catch(() => "");
        bridgeState.eventsRejected += 1;
        bridgeState.lastError = `HTTP ${res.status}: ${errTxt.slice(0, 120)}`;
      }
    })
    .catch((err) => {
      bridgeState.eventsRejected += 1;
      bridgeState.lastError = `Backend unreachable (${CHROMA_SYNC_URL}): ${err.message}`;
    });

  return false;
});
