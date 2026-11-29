# System Architecture Specification

## Project Chroma Intelligence v1.0

### 1. High-Level Architecture

Chroma Intelligence is engineered as a local-first, containerless research environment that executes entirely on `127.0.0.1`. The architecture separates data collection, normalization, statistical computation, and visualization into isolated layers.

```
+-----------------------------------------------------------------------------------+
|                           Presentation Layer (React 19 SPA)                       |
|               Vite, TypeScript, Tailwind CSS, Component Modular Views             |
|                                [http://localhost:5173]                            |
+------------------------------------------^----------------------------------------+
                                           | HTTP REST / WebSocket JSON
                                           v
+-----------------------------------------------------------------------------------+
|                        Application Service Layer (Rust Axum 0.7)                  |
|          Tokio Async Engine, Tower CORS, Memory Broadcast Channel, API Handlers   |
|                                [http://127.0.0.1:3001]                            |
+-------------------+----------------------+-------------------+--------------------+
                    |                      |                   |
                    v                      v                   v
+-----------------------+  +-----------------------+  +-----------------------------+
|  Statistical Engine   |  | Cryptographic Engine  |  |     Live Round Worker       |
|  - Runs test          |  | - SHA-256 Pre-image   |  | - 30s Countdown State Mach  |
|  - Chi-Square (0-9)   |  | - HMAC-SHA256 outcome |  | - Broadcasts transitions    |
|  - Markov transitions |  | - Seed verification   |  | - Commits live observations |
|  - Holdout evaluation |  +-----------------------+  +-----------------------------+
+-----------------------+
                    |
                    v (rusqlite SQLite 3 Embedded)
+-----------------------------------------------------------------------------------+
|                             Persistence Layer (chroma.db)                         |
|   14 Relational Tables: game_profiles, rounds, round_observations, audit_logs...   |
+-----------------------------------------------------------------------------------+
```

### 2. Component Boundaries

1. **Client Interface (`frontend/`):**
   * Built with React 19, TypeScript, and Tailwind CSS.
   * Connects via REST API and a persistent WebSocket stream (`/ws`) for instant round transition rendering.
   * State management is strictly local using standard React reactive hooks.

2. **Core Backend (`backend/`):**
   * Written in Rust using Axum 0.7 and Tokio.
   * Responsible for input sanitization, database transactions, non-parametric statistical computations, and cryptographic derivation.
   * Exposes zero external network ports; all bindings are hardcoded to `127.0.0.1`.

3. **Persistence Engine (`chroma.db`):**
   * Embedded SQLite 3 database operating with ACID guarantees.
   * Enforces duplicate rejection on `round_id` and records every insertion and modification in an append-only audit trail.

4. **Observation Engine (`rea-agents 6.7.0`):**
   * Uses loopback Chrome DevTools Protocol (CDP) for passive network and DOM inspection without triggering bot detection or altering server requests.
