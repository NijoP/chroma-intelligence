# Project Chroma Intelligence - Quick Launch Script
# Binds to localhost only (127.0.0.1)

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  PROJECT CHROMA INTELLIGENCE v1.0" -ForegroundColor Green
Write-Host "  Statistical Research & Observability Terminal" -ForegroundColor White
Write-Host "==========================================================" -ForegroundColor Cyan

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# 1. Start Private Loopback OpenRouter Gateway (127.0.0.1:3002)
Write-Host "`n[1/3] Launching Private OpenRouter Gateway (127.0.0.1:3002)..." -ForegroundColor Yellow
$GatewayProcess = Start-Process -FilePath "node" `
    -ArgumentList "dist/server.js" `
    -WorkingDirectory "$ScriptDir\services\openrouter-gateway" `
    -PassThru

Write-Host "  -> Gateway PID: $($GatewayProcess.Id) bound to http://127.0.0.1:3002" -ForegroundColor Green

# 2. Start Rust Axum Backend
Write-Host "`n[2/3] Launching Backend API & Live WebSocket (Port 3001)..." -ForegroundColor Yellow
$BackendProcess = Start-Process -FilePath "$ScriptDir\backend\target\debug\chroma-backend.exe" `
    -WorkingDirectory "$ScriptDir\backend" `
    -PassThru

Write-Host "  -> Backend PID: $($BackendProcess.Id) bound to http://127.0.0.1:3001" -ForegroundColor Green

# 3. Start Vite React Frontend
Write-Host "`n[3/3] Launching Vite Frontend Terminal (Port 5173)..." -ForegroundColor Yellow
$FrontendProcess = Start-Process -FilePath "cmd.exe" `
    -ArgumentList "/c npm run dev" `
    -WorkingDirectory "$ScriptDir\frontend" `
    -PassThru

Write-Host "  -> Frontend PID: $($FrontendProcess.Id)" -ForegroundColor Green
Write-Host "`n[SUCCESS] Chroma Intelligence is live at: http://localhost:5173" -ForegroundColor Cyan
Write-Host "Press Ctrl+C or close this window to exit.`n" -ForegroundColor Gray
