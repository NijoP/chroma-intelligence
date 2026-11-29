# ADR-003: Pure-Rust Statistical & Non-Parametric Engine

## Context
Evaluating online prediction games requires rigorous statistical methods (Wald-Wolfowitz runs tests, Pearson $\chi^2$, Wilson score intervals, Brier skill score). Heavyweight Python/ML dependencies (PyTorch, TensorFlow, Scikit-Learn) introduce huge footprint and dependency fragility.

## Decision
Implement all analytical and non-parametric algorithms directly in Rust using standard mathematical formulations.

## Consequences
* Microsecond execution latency across thousands of rounds.
* Zero external Python runtime dependencies required on user machines.
