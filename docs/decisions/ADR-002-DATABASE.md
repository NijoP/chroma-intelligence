# ADR-002: Embedded SQLite with Append-Only Audit Trail

## Context
A persistent, local storage engine is needed that supports relational integrity, fast indexed lookups, and strict mutation auditing without requiring an external database daemon.

## Decision
We select embedded SQLite 3 managed via `rusqlite` with bundled C compilation.

## Consequences
* Zero daemon setup (single-file `chroma.db`).
* ACID transactions ensure duplicate checks and audit logs commit atomically.
