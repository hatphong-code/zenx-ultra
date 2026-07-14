# ZenX Ultra Handoff

Last updated: 2026-07-14
Status: current operational handoff

## Read order

1. `docs_v2/00_truth/SOURCE_OF_TRUTH.md`
2. `docs_v2/01_sprint/CURRENT_SPRINT.md`
3. The relevant canonical spec in `docs_v2/00_truth/`
4. `docs_v2/01_sprint/PROGRESS_CLAUDE.md` only when historical implementation context is required

## Current state

The Race Campaign architecture, D5 intelligence extensions, Race Card logistics, AI Coach v2 Race Week Mode and Athlete Profile v2 engine wiring are complete. No product sprint is currently active.

Latest shipped group:

- RSI, Prediction and Checklist evidence audit.
- Distance Change lineage and stale-domain refresh.
- APF, Injury Prevention, Race Entry Intelligence and Gear Rotation/TCO.
- Private ZenX Score data model.
- Race-Day offline/check-in hardening.
- Outcome learning/calibration/fueling loop.
- Editable private Race Diary with immutable revisions and explicit-consent sharing.
- Progressive Race Card logistics with direct CP selection, drop-bag/cutoff filters and provenance.
- AI Coach Race Week Mode with D-7 Registered-race activation, server evidence and taper/execution guardrails.
- Coach plan generation no longer creates 0.x km micro-run workouts when current-week actuals are locked and remaining volume is low.
- Explicit Coach review feedback such as "too easy" and "longer long run" now materially adjusts guarded non-injury plans within bounded caps.
- Coach weekly load baseline is rolling-4-week first; a single low trail week remains a context/risk signal, not the main capacity baseline.
- Strava WeightTraining/Yoga/Workout with zero distance now sync as valid support activities and can flow into sessionSignals/weekly support metrics. Active sync includes a 14-day support lookback so recently missed zero-distance support sessions can be recovered by Sync Now.
- Admin Config DataLog tab is unlocked and writes `adminConfig/dataLogConfig` for feature enablement, log-level definitions and overrides.
- Admin Config Import Profiles now has a structured editor for metadata, match rules and service-count packages, while preserving advanced JSON fallback.
- AI Admin Import now supports evidence-bound race extraction review and a `SERVICE IMAGE` checkpoint mode that merges non-UTMB service icons into existing checkpoints without replacing distance/cutoff data.
- Service-image review now shows matched/unmatched rows and blocks commit when no extracted service row matches a checkpoint.
- AI Admin Import now has tested review summary utilities for Mode 1 evidence, service-image merge health and Gear Matrix apply readiness.
- Dashboard Missing Data rows include next-action hints such as Import Mode 2, Import Mode 3, Gear Matrix or Race drawer.
- Athlete Profile v2 is now the canonical Profile tab. It preserves declared pre-ZenX experience, separates learned/effective experience, exposes Profile Completeness Guards and feeds Coach, Prediction, Fueling, Gear and Checklist through normalized features.
- Legacy inline Profile code was removed from `Dashboard.jsx`; Profile routes to `src/pages/ProfilePage.jsx`.
- Profile v2 UI/UX polish is deployed: module save returns to Profile context, engine score cards use a compact 2x2 layout, detail metric grids separate label/value, and enum/status labels are localized.
- Dashboard Vietnamese encoding cleanup is deployed for header date, Strava sync age, Today Plan status chips, theme toggle and Race-Day Intelligence copy.
- App shell bundle optimization is deployed: `App`, Dashboard tabs and Admin tabs lazy-load, with manual vendor chunks for Firebase, React and motion. The production build no longer emits the >500KB chunk warning.
- Admin Config now includes an Affiliate foundation tab backed by `adminConfig/affiliate`: legal gate, partner-program gate, server-proxy tracking mode, attribution window, commission default and partner-domain allowlist. This is a config surface only; production affiliate tracking remains future work.
- Design-system foundation is active: the app uses canonical two-font/spacing tokens, `SectionLabel` is the single section-label component, and semantic typography/card/action/status primitives are exported from `src/components/ui` for incremental migration. Dashboard, Training and Profile have begun moving typography hotspots onto these primitives without changing engine behavior.
- Second UI foundation pass is deployed: Race, Coach, Gear and Admin now have initial primitive migration at safe hotspots, including Gear cards/detail panels and Admin dashboard stat primitives.
- Third UI foundation pass refined Coach execution/full-plan/cycle text semantics and Gear race-rotation card wrappers; no engine/data behavior changed.
- UI foundation gate is now strict by default: `npm run audit:design` fails on hard-coded font/spacing regressions, and Admin Dashboard now consumes admin tokens/primitives for palette, font and key card structures instead of maintaining a page-local design island.
- Front-end runtime color usage is now token-gated as well: Dashboard, Training, Coach, Race, Gear, Profile, Checklist, Login and Strava integration surfaces consume semantic CSS variables for brand/qualification/activity colors; inline hex color regressions fail `npm run audit:design` outside token/admin/legacy sources.
- ProfilePage typography is further normalized: the Profile v2 style object now references canonical `--z-text-*` tokens for font sizes, reducing page-local typography drift without changing Profile engine/data behavior.
- Dashboard typography is further normalized: Dashboard shell, overview cards, qualification cards, race-week helpers, signal cards and strength nudges now reference canonical `--z-text-*` tokens for font sizes without changing dashboard data behavior.
- GearPage typography is further normalized: field helpers, list/detail cards and race-rotation text now use canonical `--z-text-*` font-size tokens without changing gear rotation/TCO logic.
- In-card Group Label is now standardized: use `SectionLabel variant="group"` for marker-left subgroup labels inside cards/panels. Gear, Race and Training use this shared pattern; page-level section labels remain the default `SectionLabel`.
- Coach Plan tab now follows the same group-label direction for Race Plan, Plan Architecture, Full Plan Intelligence, Full Plan Control and full-plan review labels; the duplicate ZenX mark was removed from the Coach page header.
- In-card Group Label color rule: leave `SectionLabel variant="group"` uncolored. The marker is theme accent; text is neutral `--z-t1`. Use badges/scorebars/helper text for semantic status colors instead of coloring group labels.
- `SectionLabel` readability pass: labels now use the canonical body/UI font with heavier weight across default, panel and group variants, while page titles keep the display font.
- `SectionLabel` rhythm pass: label tracking is now driven by `--z-tracking-label`, and default/group/panel label spacing was tightened to reduce the visual gap between labels and their cards after the font change.
- Section-level labels are standardized on `SectionLabel variant="rule"` / default: a thin inline accent-gradient rule with the text. In-card subgroup labels use `variant="group"` with the marker-left accent. `variant="underline"` remains available only as an experimental fallback, not the active standard.
- Dashboard focus/intelligence labels and Profile panel/module section headers have been migrated to shared `SectionLabel`; continue future cleanup by replacing remaining page-local uppercase labels only when they represent section/group labels, not badges/tabs/metadata.
- First-level user-facing subtabs use `--z-label` for inactive text and keep active text/underline on `--z-accent`; this applies to shared `TabBar` surfaces and the Coach subtab bar.

## Next planned product scope

1. Continue Admin Config UI polish and future affiliate/admin surfaces.
2. Broader AI Admin parser fixtures as more real race-book/service-image documents are collected.
3. PDF Export is deferred until product reactivation.
4. Continue incremental UI primitive migration only when older surfaces are touched; keep it separate from engine/logic changes and preserve the strict design-token gate.

Do not restart RSI, Prediction, Checklist or Strava S1?S3 work from old roadmap rows; those items are complete.

## Verification

- 53 test files / 301 tests passed.
- Production build, design audit and encoding checks passed; latest build uses route-level lazy chunks and vendor manual chunks.
- Firestore Rules deployed.
- Latest hosting deploy completed on 2026-07-14 for `https://ultra.zenx.asia`.

## Resume prompt

```text
Read docs_v2/00_truth/SOURCE_OF_TRUTH.md and docs_v2/01_sprint/CURRENT_SPRINT.md.
Continue only the active or next approved scope; treat old sprint briefs and progress entries as historical.
```
