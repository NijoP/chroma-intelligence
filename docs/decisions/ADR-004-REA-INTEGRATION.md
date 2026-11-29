# ADR-004: REA Reverse-Engineering Tooling Standard

## Context
Investigating live public web applications requires verified application graphs, bundle analysis, and network frame observations without triggering bot countermeasures or violating service boundaries.

## Decision
Integrate with the official REA (`rea-agents 6.7.0`) CLI suite in passive loopback CDP observation mode.

## Consequences
* Reproducible static bundle analysis and network metadata extraction.
* Strict isolation from live transaction mutation.
