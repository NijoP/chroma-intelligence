(function () {
  "use strict";

  const isTopAuthorized =
    location.hostname === "indian.1xbet.com" ||
    location.hostname === "1x-bet-indian.com";
  const isIframe = window !== window.top;

  // Ignore non-1xBet top pages, non-Color-Prediction paths (e.g. /en/office/), and noisy ad/KYC/analytics iframes
  if (!isTopAuthorized && !isIframe) return;
  if (isTopAuthorized && !isIframe && !/(color-prediction|\/slots\/game\/101345)/i.test(location.pathname)) {
    return;
  }
  if (
    isIframe &&
    /(doubleclick\.net|yandex\.|google|facebook|suphelper\.top|cloudflareinsights|sumsub\.com|hcaptcha|recaptcha|turnstile|intercom|zendesk|livechat)/i.test(
      location.hostname
    )
  ) {
    return;
  }
  if (window.__chromaMainHookInstalled) return;
  window.__chromaMainHookInstalled = true;

  const SENSITIVE_RE =
    /(token|auth|cookie|sess|ssokey|pass|secret|balance|credit|wallet|uid|userid|account|email|phone|mobile|sig)/i;

  function redactUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return "";
    try {
      const u = new URL(rawUrl, location.href);
      for (const k of Array.from(u.searchParams.keys())) {
        if (SENSITIVE_RE.test(k)) {
          u.searchParams.set(k, "REDACTED");
        }
      }
      return u.toString().slice(0, 300);
    } catch {
      return rawUrl
        .replace(/([?&](?:ssoKey|token|auth|sig|key|sid)=)[^&#]+/gi, "$1REDACTED")
        .slice(0, 300);
    }
  }

  function sanitize(value, depth) {
    if (depth > 8 || value === null || value === undefined) return value;
    if (typeof value === "string") {
      return value.length > 300 ? value.slice(0, 300) + "..." : value;
    }
    if (typeof value !== "object") return value;
    if (Array.isArray(value)) {
      return value.slice(0, 30).map((item) => sanitize(item, depth + 1));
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
          visibility: payload.visibility || undefined,
          frame_origin: location.origin,
          frame_url: redactUrl(location.href),
          is_iframe: isIframe,
          raw_data: sanitize(payload.raw_data || {}, 0),
          client_ts: Date.now(),
        },
        "*"
      );
    } catch (_) {}
  }

  function colorForDigit(digit) {
    if (digit === 0) return "RED+VIOLET";
    if (digit === 5) return "GREEN+VIOLET";
    return digit % 2 === 0 ? "RED" : "GREEN";
  }

  // Generic schema-less Protobuf wire-format decoder (for JILI binary WebSocket frames)
  function readVarint(bytes, pos) {
    let val = 0n;
    let shift = 0n;
    let i = pos;
    while (i < bytes.length && i - pos < 10) {
      const b = BigInt(bytes[i]);
      val |= (b & 0x7fn) << shift;
      i += 1;
      if ((b & 0x80n) === 0n) {
        const asNum = val <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(val) : val.toString();
        return { value: asNum, next: i };
      }
      shift += 7n;
    }
    return null;
  }

  function decodeProtoMessage(bytes, depth) {
    if (depth > 6 || !bytes || bytes.length === 0) return null;
    const result = {};
    let pos = 0;
    let fieldCount = 0;
    while (pos < bytes.length && fieldCount < 100) {
      const tag = readVarint(bytes, pos);
      if (!tag || typeof tag.value !== "number" || tag.value <= 0) return null;
      pos = tag.next;
      const fieldNum = tag.value >>> 3;
      const wireType = tag.value & 0x07;
      if (fieldNum === 0 || fieldNum > 1000) return null;
      const key = "f" + fieldNum;
      let val;

      if (wireType === 0) {
        const v = readVarint(bytes, pos);
        if (!v) return null;
        pos = v.next;
        val = v.value;
      } else if (wireType === 1) {
        if (pos + 8 > bytes.length) return null;
        const dv = new DataView(bytes.buffer, bytes.byteOffset + pos, 8);
        val = dv.getFloat64(0, true);
        pos += 8;
      } else if (wireType === 2) {
        const lenInfo = readVarint(bytes, pos);
        if (!lenInfo || typeof lenInfo.value !== "number" || lenInfo.value < 0) return null;
        pos = lenInfo.next;
        const len = lenInfo.value;
        if (pos + len > bytes.length) return null;
        const slice = bytes.subarray(pos, pos + len);
        pos += len;

        const nested = len >= 2 && len <= 32768 ? decodeProtoMessage(slice, depth + 1) : null;
        if (nested && Object.keys(nested).length > 0) {
          val = nested;
        } else {
          const decoded = new TextDecoder("utf-8", { fatal: false }).decode(slice);
          const printableRatio =
            decoded.length > 0
              ? (decoded.match(/[\x20-\x7e]/g) || []).length / decoded.length
              : 0;
          if (printableRatio > 0.85 && decoded.length > 0) {
            val = decoded.slice(0, 120);
          } else {
            val =
              "bytes[" +
              len +
              "]:" +
              Array.from(slice.slice(0, 24))
                .map((b) => b.toString(16).padStart(2, "0"))
                .join(" ");
          }
        }
      } else if (wireType === 5) {
        if (pos + 4 > bytes.length) return null;
        const dv = new DataView(bytes.buffer, bytes.byteOffset + pos, 4);
        val = dv.getFloat32(0, true);
        pos += 4;
      } else {
        return null;
      }

      if (Object.prototype.hasOwnProperty.call(result, key)) {
        if (Array.isArray(result[key])) {
          if (result[key].length < 25) result[key].push(val);
        } else {
          result[key] = [result[key], val];
        }
      } else {
        result[key] = val;
      }
      fieldCount += 1;
    }
    return pos === bytes.length ? result : null;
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

  let lastRoundTickKey = "";
  let lastSettledRound = "";
  let probeWindowStart = 0;
  let probeCountInWindow = 0;

  function canEmitProbe() {
    const now = Date.now();
    if (now - probeWindowStart > 60_000) {
      probeWindowStart = now;
      probeCountInWindow = 0;
    }
    if (probeCountInWindow >= 40) return false;
    probeCountInWindow += 1;
    return true;
  }

  function handleJiliProtoPacket(proto, byteLen, endpointUrl) {
    if (!proto || typeof proto !== "object") return false;
    const cleanEndpoint = redactUrl(endpointUrl);

    // Command 12 (f1 === 12): JILI Color Prediction Round Result / Settlement
    // Verified schema: f2.f8 = roundId (e.g. 375961477204093), f2.f1 = digit (omitted by proto3 when 0), f2.f9 = price
    if (proto.f1 === 12 && proto.f2 && typeof proto.f2 === "object" && proto.f2.f8 !== undefined) {
      const f2 = proto.f2;
      const roundId = String(f2.f8);
      const digit = f2.f1 !== undefined ? Number(f2.f1) : 0;
      if (Number.isInteger(digit) && digit >= 0 && digit <= 9 && lastSettledRound !== roundId) {
        lastSettledRound = roundId;
        postToRelay("ROUND_SETTLED", {
          round_id: roundId,
          digit,
          color: colorForDigit(digit),
          raw_data: {
            transport: "ws:jili-proto-12",
            endpoint: cleanEndpoint,
            price: f2.f9,
            hash_f4: f2.f4,
            hash_f6: f2.f6,
            hash_f7: f2.f7,
          },
        });
      }
      return true;
    }

    // Log any other non-ping game WS packet (e.g. f1=200 initial state or round-open/countdown) without dropping bursts
    if (cleanEndpoint.includes("/colorpred/") && canEmitProbe()) {
      postToRelay("BRIDGE_PROBE", {
        round_id: "JILI_CMD_" + (proto.f1 !== undefined ? proto.f1 : "UNKNOWN"),
        raw_data: {
          transport: "ws:proto",
          endpoint: cleanEndpoint,
          byte_len: byteLen,
          proto: sanitize(proto, 0),
        },
      });
    }
    return false;
  }

  function inspectStructuredPayload(obj, transport, endpointUrl) {
    if (!obj || typeof obj !== "object") return;

    const cleanEndpoint = redactUrl(endpointUrl);
    if (/(VIPGet|import-map|mission|loading)/i.test(cleanEndpoint)) return;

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
      postToRelay("ROUND_SETTLED", {
        round_id: roundId,
        digit: parsedDigit,
        color: colorForDigit(parsedDigit),
        raw_data: { transport, endpoint: cleanEndpoint, frame_keys: Object.keys(obj).slice(0, 15) },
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
          raw_data: { transport, endpoint: cleanEndpoint },
        });
      }
      return;
    }

    if (isIframe && canEmitProbe()) {
      postToRelay("BRIDGE_PROBE", {
        round_id: roundId || "PROBE_FRAME",
        raw_data: {
          transport,
          endpoint: cleanEndpoint,
          keys: Array.isArray(obj) ? "array:" + obj.length : Object.keys(obj).slice(0, 20),
          sample: sanitize(obj, 0),
        },
      });
    }
  }

  function decodeAndInspectText(text, transport, endpointUrl) {
    if (!text || typeof text !== "string") return;
    const cleanEndpoint = redactUrl(endpointUrl);
    if (/(import-map|\.json$|\/api\/env)/i.test(cleanEndpoint)) return;

    let trimmed = text.trim();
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
  }

  function inspectBinary(buf, transport, endpointUrl) {
    try {
      const cleanEndpoint = redactUrl(endpointUrl);
      if (/(\.bin$|VIPGet)/i.test(cleanEndpoint)) return;

      const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
      if (bytes.length <= 4) {
        if (cleanEndpoint.includes("/colorpred/")) {
          const now = Date.now();
          if (!window.__chromaLastHeartbeatAt || now - window.__chromaLastHeartbeatAt >= 12000) {
            window.__chromaLastHeartbeatAt = now;
            postToRelay("BRIDGE_HEARTBEAT", {
              round_id: "HEARTBEAT",
              raw_data: { transport, endpoint: cleanEndpoint, byte_len: bytes.length },
            });
          }
        }
        return;
      }

      const decoder = new TextDecoder("utf-8", { fatal: false });
      const decoded = decoder.decode(bytes);
      const jsonIdx = decoded.indexOf("{");
      if (jsonIdx !== -1 && (decoded.includes('":') || decoded.includes("':"))) {
        decodeAndInspectText(decoded.slice(jsonIdx), transport + ":bin", endpointUrl);
        return;
      }

      const proto = decodeProtoMessage(bytes, 0);
      if (proto && handleJiliProtoPacket(proto, bytes.length, endpointUrl)) {
        return;
      }

      if (isIframe && cleanEndpoint.includes("/colorpred/") && canEmitProbe()) {
        const hexPreview = Array.from(bytes.slice(0, 96))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join(" ");
        postToRelay("BRIDGE_PROBE", {
          round_id: "PROBE_PROTO",
          raw_data: {
            transport: transport + ":proto",
            endpoint: cleanEndpoint,
            byte_len: bytes.length,
            proto: proto || null,
            hex_prefix: hexPreview,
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
          ws.addEventListener("close", function (ev) {
            if (wsUrl.includes("prospernest") || wsUrl.includes("colorpred")) {
              postToRelay("BRIDGE_WS_CLOSED", {
                round_id: "WS_CLOSED",
                raw_data: { endpoint: redactUrl(wsUrl), code: ev.code, wasClean: ev.wasClean },
              });
            }
          });
          ws.addEventListener("error", function () {
            if (wsUrl.includes("prospernest") || wsUrl.includes("colorpred")) {
              postToRelay("BRIDGE_WS_CLOSED", {
                round_id: "WS_ERROR",
                raw_data: { endpoint: redactUrl(wsUrl), error: true },
              });
            }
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

  // Passively inspect fetch responses (JSON or binary) inside the game iframe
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
            if (ct.includes("json")) {
              res.clone().text().then((txt) => decodeAndInspectText(txt, "fetch", reqUrl)).catch(() => {});
            } else if (isIframe && (ct.includes("octet-stream") || ct.includes("protobuf") || reqUrl.includes("prospernest"))) {
              res.clone().arrayBuffer().then((buf) => inspectBinary(buf, "fetch", reqUrl)).catch(() => {});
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
            } else if (this.responseType === "arraybuffer" && this.response && isIframe && url.includes("prospernest")) {
              inspectBinary(this.response, "xhr", url);
            }
          } catch (_) {}
        });
      }
      return origXhrSend.apply(this, arguments);
    };
  }

  if (isTopAuthorized || location.hostname.includes("prospernest888.com")) {
    postToRelay("BRIDGE_ATTACHED", {
      round_id: isIframe ? "IFRAME_ATTACHED" : "TOP_ATTACHED",
      raw_data: {
        transport: "lifecycle",
        is_iframe: isIframe,
        frame_host: location.hostname,
      },
    });

    // Track tab visibility AND Windows app focus/blur honestly without fabricating observations
    const emitVisibility = (trigger) => {
      postToRelay("BRIDGE_VISIBILITY", {
        round_id: "VISIBILITY",
        visibility: document.visibilityState,
        raw_data: {
          visibility: document.visibilityState,
          has_focus: typeof document.hasFocus === "function" ? document.hasFocus() : true,
          trigger,
          is_iframe: isIframe,
        },
      });
    };
    document.addEventListener("visibilitychange", () => emitVisibility("visibilitychange"));
    window.addEventListener("blur", () => emitVisibility("window_blur"));
    window.addEventListener("focus", () => emitVisibility("window_focus"));

    // Event-driven MutationObserver inside the JILI game iframe (debounced, zero high-freq polling)
    if (isIframe && typeof MutationObserver !== "undefined") {
      let mutTimer = null;
      let lastDomSig = "";
      const inspectDom = () => {
        try {
          const text = (document.body && document.body.innerText) || "";
          const ridMatch = text.match(/\b(376\d{12})\b/);
          if (!ridMatch) return;
          const roundId = ridMatch[1];
          const sig = `${roundId}:${text.slice(0, 120)}`;
          if (sig === lastDomSig) return;
          lastDomSig = sig;
          postToRelay("BRIDGE_PROBE", {
            round_id: roundId,
            raw_data: { transport: "mutation-observer", frame_host: location.hostname },
          });
        } catch (_) {}
      };
      const startObserver = () => {
        if (!document.body) return;
        const obs = new MutationObserver(() => {
          if (mutTimer) clearTimeout(mutTimer);
          mutTimer = setTimeout(inspectDom, 250);
        });
        obs.observe(document.body, { childList: true, subtree: true, characterData: true });
      };
      if (document.body) {
        startObserver();
      } else {
        document.addEventListener("DOMContentLoaded", startObserver, { once: true });
      }
    }
  }
})();
