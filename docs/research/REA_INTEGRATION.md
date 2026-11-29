# REA Integration & CLI Tooling Guide

## 1. Tool Identity & Installed Version
* **Package:** `rea-agents` (version `6.7.0`)
* **Repository:** [github.com/morluto/rea](https://github.com/morluto/rea)
* **SDK Version:** `2.3.1` (Core, Server, Client Test)
* **CLI Capabilities:** 153 CLI commands, 207 MCP tools

## 2. Supported Ingestion Commands

### A. Web Bundle Static Reconstruction
```bash
npx rea-agents analyze-web-bundle http://127.0.0.1:9222 <targetId> --format json
```
Analyzes the host SPA module topology, chunk dependencies, and client-side framework boundaries.

### B. Environment Diagnostic Verification
```bash
npx rea-agents doctor
```
Verifies loopback CDP connections, Node.js runtime compatibility (v24.x), and active provider availability.

### C. Canonical Evidence Export & Import
```bash
# Export evidence bundle
npx rea-agents evidence-export ./evidence-bundle.json --format json

# Validate and import local evidence bundle
npx rea-agents evidence-import ./evidence-bundle.json
```
