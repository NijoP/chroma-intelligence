# Intelligence Engine Overview

## Project Chroma Intelligence v1.0

### Mission & Epistemological Stance
The Chroma Intelligence Engine provides quantitative researchers with a mathematically sound evaluation environment for online color prediction games.

It operates on the fundamental principle that **historical pattern recognition cannot overcome a cryptographically secure pseudo-random number generator (CSPRNG)**. The engine is built to rigorously test, falsify, and measure whether any candidate statistical model outperforms a naive uniform baseline out-of-sample.

### Core Subsystems
1. **Game Rules Subsystem (`game_rules.rs`):** Maps numbers $0..9$ to color indicators and calculates exact overlapping probability distributions.
2. **Descriptive & Non-Parametric Subsystem (`stats.rs`):** Evaluates frequencies, streaks, Markov transitions, serial autocorrelations, and runs tests.
3. **Model Research Subsystem (`stats.rs`):** Conducts chronological holdout testing, computing Brier scores, Log Loss, and Brier Skill Scores against a fixed null hypothesis benchmark.
4. **Fairness Subsystem (`fairness.rs`):** Validates SHA-256 pre-commitments and HMAC-SHA256 deterministic outcome derivations.
