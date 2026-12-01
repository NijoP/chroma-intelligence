(function () {
  "use strict";

  const isTopAuthorized =
    location.hostname === "indian.1xbet.com" ||
    location.hostname === "1x-bet-indian.com";
  const isIframe = window !== window.top;
  if (!isTopAuthorized && !isIframe) return;

  window.addEventListener("message", function (event) {
    if (event.source !== window) return;
    const msg = event.data;
    if (!msg || msg.source !== "__CHROMA_MAIN_HOOK__") return;

    try {
      chrome.runtime.sendMessage(
        {
          type: "CHROMA_OBSERVATION",
          payload: msg,
        },
        function () {
          // Ignore chrome.runtime.lastError during page unload or service worker sleep
          void chrome.runtime.lastError;
        }
      );
    } catch (_) {}
  });
})();
