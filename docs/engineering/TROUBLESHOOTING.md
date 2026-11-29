# Troubleshooting Guide

### 1. Port 3001 Already in Use
* **Symptom:** `os error 10048 (Only one usage of each socket address is normally permitted)`
* **Fix:** Kill existing process listening on port 3001:
  ```powershell
  Get-Process chroma-backend -ErrorAction SilentlyContinue | Stop-Process -Force
  ```

### 2. WebSocket Shows Reconnecting
* **Symptom:** Terminal banner displays red `WS RECONNECTING`.
* **Fix:** Ensure `chroma-backend.exe` is actively running and accessible at `http://127.0.0.1:3001/api/health`.

### 3. Missing C Compiler for rusqlite
* **Symptom:** `error: failed to run custom build command for libsqlite3-sys`
* **Fix:** Ensure MinGW `gcc.exe` or MSVC Build Tools are installed and available in PATH.
