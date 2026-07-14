# ZenX Ultra Documentation Index

Version: v2.1
Last updated: 2026-07-14

## Directory structure

```text
docs_v2/
  00_truth/      Canonical architecture, roadmap, system and design truth.
  01_sprint/     Current operational snapshot and handoff notes.
  02_decisions/  Architecture/change history and release/version log.
  03_modules/    Module-level specifications.
  04_races/      Race-specific research/planning notes.
  _archive/      Historical material. Do not treat as current instruction.
```

## Read order

1. 00_truth/SOURCE_OF_TRUTH.md
2. 01_sprint/CURRENT_SPRINT.md
3. 01_sprint/HANDOFF.md
4. Relevant canonical spec in 00_truth/ or 03_modules/

## Current baseline

As of 2026-07-14:

- Race campaign architecture, pre/post-race statuses and Registered-first training focus are live.
- AI Coach Race Week Mode, Coach plan continuity and Training execution loop are live.
- Strava OAuth/sync is live, including support activities and strength-focus update loops.
- Athlete Profile v2 is canonical.
- Admin Config baseline/polish is live across the main subpages, including Affiliate foundation.
- AI Admin Import supports evidence-bound race extraction and non-UTMB service-image merge.
- UI foundation is active: two-font tokens, spacing/type tokens, SectionLabel, semantic primitives and design-token audit.

## Precedence

Production code and deployed Firestore data are final evidence of implementation. If docs conflict with verified production behavior, update the docs.

Use statuses defined in 00_truth/SOURCE_OF_TRUTH.md: DONE, FOUNDATION, ACTIVE, PLANNED, BLOCKED_DATA, BLOCKED_EXTERNAL, DEFERRED, HISTORICAL.
