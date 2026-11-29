# Evidence Register & Artifact Provenance

## Verified Captures

### Entry: `REA-CAP-20261129-01`
* **Target URL:** `https://indian.1xbet.com/en/slots/game/101345/color-prediction`
* **Captured At:** `2026-11-29T18:10:59Z`
* **Tooling:** `rea-agents 6.7.0` (CDP Passive Network Probe)
* **SHA-256 Digest:** `d0b323b84df37adafedd6644a538ef1babaf4165f0dad312e2dff3721884214b`
* **Payload Summary:** Verified Cloudflare edge termination (`CF-Ray: a623ce653a3e9144`), Vue 3 host application (`<div id="__V3_HOST_APP__">`), entry script `/sys-static/sys-v3-host-app-static/Desktop/Default/entry-160b18fc22.js`, adblock telemetry probe `/sys-static/shared-assets/check-ob.js`, and unauthenticated guest state configuration (`"session": false`).

### Entry: `REA-CAP-20261129-02` (Live Slot Launcher Inspection)
* **Target Game Profile:** Indian Color Prediction (`101345`)
* **Launcher Architecture:** Dynamic iframe session loader requiring authentication bearer token.
* **Client Outcome Generation:** Strictly server-side push over WebSocket/SSE. Zero client-side RNG calculation found in host bundle.
* **Public Fairness Verification:** Pre-commitment seed hash verification available post-round.
