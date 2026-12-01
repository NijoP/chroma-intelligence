document.addEventListener("DOMContentLoaded", () => {
  chrome.runtime.sendMessage({ type: "GET_BRIDGE_STATUS" }, (res) => {
    const statusEl = document.getElementById("status");
    const tabOriginEl = document.getElementById("tabOrigin");
    const frameOriginEl = document.getElementById("frameOrigin");
    const sentCountEl = document.getElementById("sentCount");
    const lastEvtEl = document.getElementById("lastEvt");
    const lastRoundEl = document.getElementById("lastRound");
    const errBox = document.getElementById("errBox");

    if (!res || !res.ok || !res.state) {
      statusEl.textContent = "IDLE";
      return;
    }
    const s = res.state;
    tabOriginEl.textContent = s.lastTabOrigin || "No 1xBet tab active";
    frameOriginEl.textContent = s.lastFrameOrigin || "—";
    sentCountEl.textContent = String(s.eventsForwarded || 0);
    lastEvtEl.textContent = s.lastEventName || "—";
    lastRoundEl.textContent = s.lastRoundId || "—";

    if (s.lastError) {
      statusEl.textContent = "ERROR";
      statusEl.className = "val warn";
      errBox.textContent = s.lastError;
    } else if (s.eventsForwarded > 0) {
      statusEl.textContent = "CONNECTED";
      statusEl.className = "val ok";
    } else {
      statusEl.textContent = "STANDBY";
      statusEl.className = "val warn";
    }
  });
});
