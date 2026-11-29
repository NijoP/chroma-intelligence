# Installation & Setup Guide

## System Prerequisites
* **Operating System:** Windows 10/11, macOS, or Linux
* **Rust Toolchain:** `rustc 1.80+` and `cargo`
* **Node.js:** `v20.0+` (tested on Node `v24.21.0`)
* **Git:** Installed and configured in PATH

## Quick Start (Windows PowerShell)

```powershell
# Clone the repository
git clone https://github.com/NijoP/chroma-intelligence.git
cd chroma-intelligence

# Launch the unified startup script
.\start.ps1
```

The script will automatically initialize the SQLite persistence layer, launch the Axum backend on `http://127.0.0.1:3001`, and open the Vite dashboard on `http://localhost:5173`.
