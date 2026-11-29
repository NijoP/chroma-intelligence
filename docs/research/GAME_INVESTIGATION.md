# Live Game Investigation: 1xBet Color Prediction

## 1. Inspected Target Endpoint
* **URL:** `https://indian.1xbet.com/en/slots/game/101345/color-prediction`
* **Protocol:** HTTP/1.1 over TLS 1.3 / HTTP/3
* **Edge Proxy:** Cloudflare CDN (`CF-RAY: a623927cb9f69073-MAA`)

## 2. Reverse-Engineered Frontend Stack
* **Framework:** Vue 3 host application (`<div id="__V3_HOST_APP__">`)
* **Bundle Entrypoint:** `/sys-static/sys-v3-host-app-static/Desktop/Default/entry-160b18fc22.js`
* **Bot Challenge Platform:** Cloudflare Turnstile script (`/cdn-cgi/challenge-platform/scripts/jsd/main.js`)
* **Ad-Block Detection:** `/sys-static/shared-assets/check-ob.js`

## 3. Game Launch Flow & Encapsulation
In public guest access (`"session": false`), the inner game canvas does not load directly inside the raw HTML. It is dynamically mounted inside an isolated `<iframe>` upon authentication handshake with the game aggregation gateway. The client browser has zero authority over round outcomes or balance credit.
