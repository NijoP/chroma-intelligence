(function () {
  "use strict";

  const isTopAuthorized =
    location.hostname === "indian.1xbet.com" ||
    location.hostname === "1x-bet-indian.com";
  const isIframe = window !== window.top;

  // Remain completely dormant on ordinary top-level sites.
  // Inside iframes, background.js enforces that sender.tab.url is indian.1xbet.com or 1x-bet-indian.com.
  if (!isTopAuthorized && !isIframe) return;
  if (window.__chromaMainHookInstalled) return;
  window.__chromaMainHookInstalled = true;

  const SENSITIVE_RE =
    /(token|auth|cookie|sess|pass|secret|balance|credit|wallet|uid|userid|account|email|phone|mobile)/i;

  function sanitize(value, depth) {
    if (depth > 4 || value === null || value === undefined) return value;
    if (typeof value === "string") {
      return value.length > 300 ? value.slice(0, 300) + "..." : value;
    }
    if (typeof value !== "object") return value;
    if (Array.isArray(value)) {
      return value.slice(0, 20).map((item) => sanitize(item, depth + 1));
    }
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_RE.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = sanitize(v, depth + 1);
      }
    }
    return out;
  }

  function postToRelay(eventName, payload) {
    try {
      window.postMessage(
        {
          source: "__CHROMA_MAIN_HOOK__",
          event_name: eventName,
          round_id: payload.round_id ? String(payload.round_id) : "BRIDGE_FRAME",
          countdown:
            typeof payload.countdown === "number" && !Number.isNaN(payload.countdown)
              ? payload.countdown
              : undefined,
          digit:
            typeof payload.digit === "number" &&
            Number.isInteger(payload.digit) &&
            payload.digit >= 0 &&
            payload.digit <= 9
              ? payload.digit
              : undefined,
          color: payload.color || undefined,
          frame_origin: location.origin,
          frame_url: location.href,
          is_iframe: isIframe,
          raw_data: sanitize(payload.raw_data || {}, 0),
          client_ts: Date.now(),
        },
        "*"
      );
    } catch (_) {}
  }

  function findFirstKey(obj, candidates, depth) {
    if (!obj || typeof obj !== "object" || depth > 4) return undefined;
    for (const key of candidates) {
      if (Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined && obj[key] !== null) {
        return obj[key];
      }
    }
    for (const val of Object.values(obj)) {
      if (val && typeof val === "object") {
        const nested = findFirstKey(val, candidates, depth + 1);
        if (nested !== undefined) return nested;
      }
    }
    return undefined;
  }

  let lastProbeAt = 0;
  let lastRoundTickKey = "";
  let lastSettledRound = "";

  function inspectStructuredPayload(obj, transport, endpointUrl) {
    if (!obj || typeof obj !== "object") return;

    const rawRound = findFirstKey(
      obj,
      ["roundId", "round_id", "period", "issue", "qishu", "drawId", "roundNo", "gameNo", "round"],
      0
    );
    const rawCountdown = findFirstKey(
      obj,
      ["countdown", "secondsRemaining", "remainTime", "remainSeconds", "timer", "timeLeft", "cd", "sec"],
      0
    );
    const rawDigit = findFirstKey(
      obj,
      ["digit", "openResult", "result", "winNum", "winNumber", "number", "num", "prize"],
      0
    );

    const roundId = rawRound !== undefined ? String(rawRound).replace(/[^0-9A-Za-z_-]/g, "") : "";
    const parsedDigit =
      rawDigit !== undefined && /^\d$/.test(String(rawDigit).trim())
        ? Number(String(rawDigit).trim())
        : undefined;
    const parsedCountdown =
      rawCountdown !== undefined && !Number.isNaN(Number(rawCountdown))
        ? Math.round(Number(rawCountdown))
        : undefined;

    if (roundId && parsedDigit !== undefined && lastSettledRound !== roundId) {
      lastSettledRound = roundId;
      const color = parsedDigit === 0 ? "RED+VIOLET" : parsedDigit === 5 ? "GREEN+VIOLET" : parsedDigit % 2 === 0 ? "RED" : "GREEN";
      postToRelay("ROUND_SETTLED", {
        round_id: roundId,
        digit: parsedDigit,
        color,
        raw_data: { transport, endpoint: endpointUrl, frame_keys: Object.keys(obj).slice(0, 15) },
      });
      return;
    }

    if (roundId && parsedCountdown !== undefined && parsedCountdown >= 0 && parsedCountdown <= 120) {
      const tickKey = roundId + ":" + parsedCountdown;
      if (tickKey !== lastRoundTickKey) {
        lastRoundTickKey = tickKey;
        postToRelay("COUNTDOWN_TICK", {
          round_id: roundId,
          countdown: parsedCountdown,
          raw_data: { transport, endpoint: endpointUrl },
        });
      }
      return;
    }

    // Throttled probe for non-standard schemas inside the game frame so format can be verified
    const now = Date.now();
    if (isIframe && now - lastProbeAt > 5000) {
      lastProbeAt = now;
      postToRelay("BRIDGE_PROBE", {
        round_id: roundId || "PROBE_FRAME",
        raw_data: {
          transport,
          endpoint: endpointUrl,
          keys: Array.isArray(obj) ? "array:" + obj.length : Object.keys(obj).slice(0, 20),
          sample: sanitize(obj, 0),
        },
      });
    }
  }

  function decodeAndInspectText(text, transport, endpointUrl) {
    if (!text || typeof text !== "string") return;
    let trimmed = text.trim();
    // Strip Socket.IO framing prefix like "42[...]" or "42/nsp,[...]"
    const sioMatch = trimmed.match(/^\d+(?:\/[^,]+,)?(\[.*\]|\{.*\})$/s);
    if (sioMatch) trimmed = sioMatch[1];

    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && typeof item === "object") {
              inspectStructuredPayload(item, transport, endpointUrl);
            }
          }
        } else {
          inspectStructuredPayload(parsed, transport, endpointUrl);
        }
        return;
      } catch (_) {}
    }

    const now = Date.now();
    if (isIframe && now - lastProbeAt > 5000 && trimmed.length > 0) {
      lastProbeAt = now;
      postToRelay("BRIDGE_PROBE", {
        round_id: "PROBE_TEXT",
        raw_data: { transport, endpoint: endpointUrl, text_preview: trimmed.slice(0, 180) },
      });
    }
  }

  function inspectBinary(buf, transport, endpointUrl) {
    try {
      const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
      const decoder = new TextDecoder("utf-8", { fatal: false });
      const decoded = decoder.decode(bytes);
      // Check if UTF-8 JSON or Socket.IO text is inside
      const jsonIdx = decoded.indexOf("{");
      if (jsonIdx !== -1) {
        decodeAndInspectText(decoded.slice(jsonIdx), transport + ":bin", endpointUrl);
        return;
      }
      const now = Date.now();
      if (isIframe && now - lastProbeAt > 5000 && bytes.length > 0) {
        lastProbeAt = now;
        const hexPreview = Array.from(bytes.slice(0, 32))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join(" ");
        const ascii = decoded.replace(/[^\x20-\x7e]/g, ".");
        postToRelay("BRIDGE_PROBE", {
          round_id: "PROBE_BIN",
          raw_data: {
            transport: transport + ":bin",
            endpoint: endpointUrl,
            byte_len: bytes.length,
            hex_prefix: hexPreview,
            ascii_preview: ascii.slice(0, 120),
          },
        });
      }
    } catch (_) {}
  }

  function handleWsMessageData(data, endpointUrl) {
    if (typeof data === "string") {
      decodeAndInspectText(data, "ws", endpointUrl);
    } else if (data instanceof ArrayBuffer) {
      inspectBinary(data, "ws", endpointUrl);
    } else if (ArrayBuffer.isView(data)) {
      inspectBinary(data.buffer, "ws", endpointUrl);
    } else if (typeof Blob !== "undefined" && data instanceof Blob) {
      data.arrayBuffer().then((buf) => inspectBinary(buf, "ws", endpointUrl)).catch(() => {});
    }
  }

  // Hook WebSocket constructor safely (captures sockets opened after load)
  const NativeWebSocket = window.WebSocket;
  if (NativeWebSocket && !NativeWebSocket.__chromaWrapped) {
    const HookedWebSocket = function (url, protocols) {
      const ws =
        protocols !== undefined
          ? new NativeWebSocket(url, protocols)
          : new NativeWebSocket(url);
      try {
        const wsUrl = String(url || "");
        if (!ws._chromaListenerAttached) {
          ws._chromaListenerAttached = true;
          ws.addEventListener("message", function (ev) {
            handleWsMessageData(ev.data, wsUrl);
          });
        }
      } catch (_) {}
      return ws;
    };
    HookedWebSocket.prototype = NativeWebSocket.prototype;
    HookedWebSocket.CONNECTING = NativeWebSocket.CONNECTING;
    HookedWebSocket.OPEN = NativeWebSocket.OPEN;
    HookedWebSocket.CLOSING = NativeWebSocket.CLOSING;
    HookedWebSocket.CLOSED = NativeWebSocket.CLOSED;
    HookedWebSocket.__chromaWrapped = true;
    window.WebSocket = HookedWebSocket;
  }

  // Also hook WebSocket.prototype.send for already-created instances
  const origSend = NativeWebSocket && NativeWebSocket.prototype && NativeWebSocket.prototype.send;
  if (origSend && !origSend.__chromaWrapped) {
    const wrappedSend = function (...args) {
      try {
        if (this && !this._chromaListenerAttached) {
          this._chromaListenerAttached = true;
          const wsUrl = this.url || "";
          this.addEventListener("message", function (ev) {
            handleWsMessageData(ev.data, wsUrl);
          });
        }
      } catch (_) {}
      return origSend.apply(this, args);
    };
    wrappedSend.__chromaWrapped = true;
    NativeWebSocket.prototype.send = wrappedSend;
  }

  // Passively inspect JSON fetch responses inside the game/host page
  const origFetch = window.fetch;
  if (origFetch && !origFetch.__chromaWrapped) {
    const wrappedFetch = function (input, init) {
      const reqUrl = typeof input === "string" ? input : input && input.url ? input.url : "";
      const resPromise = origFetch.apply(this, arguments);
      resPromise
        .then((res) => {
          try {
            if (!res || typeof res.clone !== "function") return;
            if (reqUrl.includes("127.0.0.1:3001") || reqUrl.includes("localhost:3001")) return;
            const ct = (res.headers && res.headers.get("content-type")) || "";
            if (ct.includes("json") || reqUrl.toLowerCase().includes("round") || reqUrl.toLowerCase().includes("game")) {
              res
                .clone()
                .text()
                .then((txt) => decodeAndInspectText(txt, "fetch", reqUrl))
                .catch(() => {});
            }
          } catch (_) {}
        })
        .catch(() => {});
      return resPromise;
    };
    wrappedFetch.__chromaWrapped = true;
    window.fetch = wrappedFetch;
  }

  // Passively inspect XHR responses
  const origXhrOpen = XMLHttpRequest.prototype.open;
  const origXhrSend = XMLHttpRequest.prototype.send;
  if (origXhrOpen && !origXhrOpen.__chromaWrapped) {
    XMLHttpRequest.prototype.open = function (method, url) {
      this._chromaUrl = typeof url === "string" ? url : "";
      return origXhrOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.open.__chromaWrapped = true;

    XMLHttpRequest.prototype.send = function () {
      if (!this._chromaHooked) {
        this._chromaHooked = true;
        this.addEventListener("load", () => {
          try {
            const url = this._chromaUrl || "";
            if (url.includes("127.0.0.1:3001") || url.includes("localhost:3001")) return;
            if (this.responseType === "" || this.responseType === "text") {
              const txt = this.responseText || "";
              if (txt.startsWith("{") || txt.startsWith("[")) {
                decodeAndInspectText(txt, "xhr", url);
              }
            }
          } catch (_) {}
        });
      }
      return origXhrSend.apply(this, arguments);
    };
  }

  // Notify relay that extension hook attached cleanly in this frame
  postToRelay("BRIDGE_ATTACHED", {
    round_id: isIframe ? "IFRAME_ATTACHED" : "TOP_ATTACHED",
    raw_data: {
      transport: "lifecycle",
      is_iframe: isIframe,
      frame_host: location.hostname,
    },
  });
})();
