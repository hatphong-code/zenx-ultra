# ZenX Ultra Handoff

## Purpose
This file is the short working-state handoff for switching machines or starting a new chat.
Use it together with:
- `docs_v2/00_truth/ZENX_ULTRA_MASTER.md`
- `docs_v2/00_truth/ZENX_CANONICAL_ARCHITECTURE.md`
- `docs_v2/00_truth/ZENX_CANONICAL_ROADMAP.md`
- `docs_v2/00_truth/ZENX_DESIGN_SYSTEM.md`
- `docs_v2/00_truth/ADMIN_SYSTEM_SPEC.md`
- `docs_v2/00_truth/ADR/`
- `docs_v2/01_sprint/CURRENT_SPRINT.md`
- `docs_v2/01_sprint/PROGRESS_CLAUDE.md`
- `CLAUDE.md`
- `ZENX_CONTEXT.md`

## Last Updated
2026-06-02

## Current Focus
Deep admin and race-data workflow hardening:
- Admin Import Mode 1 / 2 / 3 accuracy.
- Admin Race Details source audit.
- User RacePage GPX, checkpoint, COT, cutoff, and service display.
- Keep sprint/progress docs updated after each completed group.

## Latest Completed Work
- Mode 3 track-only GPX can enrich checkpoint coordinates by order + cumulative distance.
- Admin Race Details now has GPX Source Audit and Checkpoint Source Audit.
- User RacePage Course Detail now has compact checkpoint table:
  - CP
  - name
  - km
  - D+
  - COT
  - official cutoff
  - service
- Cutoff display is compact:
  - `2026-08-28T22:00:00` -> `Fri 22:00`
  - `Fri 02:30 PM` -> `Fri 02:30 PM`
- Upper Course Detail D+ row uses official Mode 2 `segmentElevGain`, not GPX-derived elevation deltas.
- My Races primary card now autoloads the correct GPX/CP data on first render.
- Fixed a bad encoding regression in `RacePage.jsx`.

## Latest Verification
Most recent code checks after RacePage fixes:
- `npm.cmd test`: pass, 6 files / 128 tests.
- `npm.cmd run build`: pass.

Docs-only update after that:
- `CURRENT_SPRINT.md` updated.
- `PROGRESS_CLAUDE.md` updated.
- `HANDOFF.md` created.

## Current Known Risks
- Some older docs contain mojibake from previous encoding issues. Do not copy corrupted text into code.
- `RacePage.jsx` uses several Unicode icons and localized labels. If editing this file, ensure it stays UTF-8.
- Build warnings about Firebase dynamic/static imports and large chunks are known warnings, not current blockers.
- RacePage checkpoint table depends on Mode 2 + Mode 3 data quality:
  - Mode 2 provides CP official fields.
  - Mode 3 provides GPX/elevation/coordinates.

## Next Suggested Work
Continue deeper audit in user Race page tabs:
1. RSI tab audit and fixes.
2. Prediction tab audit and fixes.
3. Checklist tab follow-up only if new race-data changes affect checklist behavior.
4. Continue Admin Import Mode 1/2/3 edge-case testing with real UTMB/non-UTMB sources.

## How To Resume In A New Chat
Tell Codex:

```text
Continue from docs_v2/01_sprint/HANDOFF.md.
Then read CURRENT_SPRINT.md and PROGRESS_CLAUDE.md.
Only open docs_v2/00_truth files when the task touches architecture, roadmap, admin spec, or design rules.
Work sequentially and update docs after each completed group.
```

Then ask for the next task.

## Local Commands
Use these before deploy:

```powershell
npm.cmd test
npm.cmd run build
```

For hosting deploy after local pass:

```powershell
firebase deploy --only hosting
```
