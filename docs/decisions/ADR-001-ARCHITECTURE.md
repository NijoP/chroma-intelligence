# ADR-001: Local-First Rust and React Architecture

## Context
Online gaming observation requires sub-millisecond event handling, fast non-parametric calculations, and zero remote cloud telemetry dependencies.

## Decision
We select Rust (Axum, Tokio) for the backend service and React (Vite, TypeScript, Tailwind) for the frontend dashboard.

## Consequences
* High throughput and memory safety with zero runtime garbage collection pauses.
* Complete local data sovereignty on localhost without cloud vendor lock-in.
