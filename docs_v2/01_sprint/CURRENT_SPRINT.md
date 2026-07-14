# ZenX Ultra ? Current Sprint

Last updated: 2026-07-14
Status: `DONE` — Athlete Profile v2 engine wiring and legacy Profile cleanup
Canonical precedence: `../00_truth/SOURCE_OF_TRUTH.md`

## Objective

Deliver a deterministic D-7 Race Week Coach mode that protects taper and execution while preserving canonical plan ownership and safety boundaries.

## Current production baseline

| Capability | Status | Production contract |
|---|---|---|
| Race Campaign lifecycle | `DONE` | Registered-first planning; Target focus confirmation; contextual before/after-race statuses. |
| Athlete Profile v2 | `DONE` | Profile Center, declared/learned/effective experience, completeness guards and normalized engine wiring. |
| Plan continuity | `DONE` | Cancellation, focus-race and distance changes preserve completed actuals and lineage. |
| RSI / Prediction / Checklist audit | `DONE` | Intrinsic race severity, evidence-gated prediction and official-vs-engine checklist provenance. |
| Race-Day Intelligence | `DONE` | D-14 progressive feed, offline bundle, local-first CP check-ins and immutable corrections. |
| Outcome and learning loop | `DONE` | Finished/DNF/DNS inference, user override, baseline migration, calibration and fueling learning. |
| APF v1 | `DONE` | Four loaded weeks plus road long-run anchor gate; tier, subscores, confidence and stale cache. |
| Injury Prevention | `DONE` | ACWR and Load Balance advisory signal; no injury diagnosis. |
| Race Entry Intelligence | `DONE` | APF + experience + race demand + preparation-window advisory fit. |
| Gear Rotation/TCO | `DONE` | Race-aware primary/backup, worn-item exclusion and optional cost/km. |
| ZenX Score v1 data model | `DONE` | Private 0?1000 model; public/ranking eligibility disabled. |
| Race Diary | `DONE` | Private generated seed, athlete edits, immutable revisions and explicit-consent sharing. |
| Race Card logistics | `DONE` | Direct CP selection, All/Drop Bag/Cutoff filters, lifecycle prominence and provenance. |
| AI Coach v2 Race Week Mode | `DONE` | Nearest Registered race at D-7; bounded multi-turn evidence, contextual prompts and non-overridable plan guardrails. |
| Strava integration | `DONE` | OAuth, sync, normalized activities, dedup and session/weekly signal pipeline. |
| App shell performance | `DONE` | Dashboard/Admin/Profile routes lazy-load through split chunks; production build no longer emits the >500KB chunk warning. |
| Profile v2 polish | `DONE` | Profile Center, module detail grids, declared/learned/effective layers, status pills and i18n/encoding cleanup are deployed. |
| Admin Config UI polish | `DONE` | Config navigation plus General, Milestones, Dashboard, Permissions, Integrations, DataLog, Import Profiles and Affiliate surfaces share the same status/header/card rhythm. |
| Design system foundation | `FOUNDATION` | Canonical two-font typography tokens, spacing tokens, `SectionLabel`, semantic text primitives and card/action/status primitives are available for incremental page migration. |
| Garmin/COROS/Suunto adapters | `BLOCKED_EXTERNAL` | Normalization contract exists; production OAuth/webhooks require approvals and credentials. |

## Completed sprint tasks

- Added deterministic activation for the nearest upcoming Registered race from D-7 through race day.
- Added server-owned `raceWeek` evidence for preparation, organizer acknowledgement, weather provenance and current-plan availability.
- Locked taper/execution policy: no missed-volume chase, unplanned intensity or AI rewrite of canonical plans.
- Added phase-aware UI banner and contextual prompts for taper, final checks, race eve and race day.
- Preserved bounded 20-message multi-turn context and prompt-injection boundary.
- Hardened Registered-first resolution: stale Target focus cannot override it, race-day eligibility is day-based, and Finished is terminal.
- Hardened Coach plan generation so low remaining weekly volume after locked actuals is consolidated into meaningful sessions instead of 0.x km micro-runs.
- Hardened Coach review calibration so explicit "too easy / longer long run" feedback can lift guarded non-injury plans without overriding pain/injury safety guardrails.
- Hardened Coach load baseline so weekly plans use completed rolling 4-week history first; one low trail week no longer collapses planned load by itself.
- Hardened Strava sync so zero-distance support activities such as WeightTraining/Yoga/Workout are retained for display, sessionSignals and weekly support-load calculations; active sync now includes a 14-day support lookback to recover recent support sessions skipped by older zero-distance filtering.
- Reopened prior Admin Config carry-over and completed the DataLog Config UI: feature enablement, log levels and override management backed by `adminConfig/dataLogConfig`.
- Completed the Admin Config Import Profiles editor with structured profile metadata, matching rules, service-count package editing and advanced JSON fallback.
- Hardened AI Admin import: Mode 1 race extraction now requests field-level evidence/review flags, and Mode 2 supports non-UTMB service-image extraction/merge for aid, food, drop-bag and support icons.
- Hardened service-image merge review with matched/unmatched row summary and zero-match commit blocking to protect checkpoint data quality.
- Added AI Admin import validation utilities/regression tests, Mode 1 evidence summary, Gear Matrix apply-readiness summary, and Missing Data next-action hints.
- Delivered Athlete Profile v2 as the canonical Profile tab, with modules for athlete overview, availability, injury/health, fueling/gut, foot/gear, strength, devices, privacy and learned intelligence.
- Wired Profile v2 into deterministic engines through normalized features: Coach Planning, Prediction confidence, Fueling, Gear and Checklist.
- Added Profile Completeness Guard UI in Profile, Coach Engine Context and Race Prediction confidence display.
- Removed legacy inline Profile implementation from `Dashboard.jsx`; Profile now routes to `src/pages/ProfilePage.jsx`.
- Polished Profile v2 UI/UX: saving a module returns to Profile context, engine score cards use a 2x2 layout, module detail grids separate label/value clearly, and Profile i18n localizes enum/status values.
- Cleaned Dashboard Vietnamese display for header date, Strava sync age, Today Plan status chips, theme toggle and Race-Day Intelligence copy.
- Split production bundles by lazy-loading app shell routes, Dashboard tabs and Admin tabs, with manual vendor chunks for Firebase, React and motion.
- Added Admin Config Affiliate foundation surface with activation gates, server-proxy tracking policy, attribution defaults and partner-domain allowlist; production tracking remains gated by legal approval and proxy implementation.
- Polished Admin Config navigation with tab-level Live/Ops/Planned badges, active-tab summary and config health counters.
- Standardized Admin Config subpage layout against the Registry/Data Utilities/Affiliate baseline: shared intro cards, status pills, compact metrics, wider content rails and consistent spacing for General, Milestones, Dashboard, Permissions, Integrations, DataLog and Import Profiles.
- Added the design-system foundation for app-wide UI cleanup: `SectionLabel` is the single section-label source of truth; semantic typography primitives (`Kicker`, `MetricLabel`, `CardTitle`, `HelperText`, `ActionText`, `MetricValue`) and card/action/status primitives are now available through `src/components/ui`.
- Started incremental migration of Dashboard, Training and Profile typography hotspots onto semantic primitives while preserving production layout and engine logic.
- Continued UI foundation migration across Race, Coach, Gear and Admin: Race context/offline strips, Coach engine context, Gear cards/detail panels and Admin dashboard stat primitives now use shared semantic UI/admin primitives where safe.
- Third UI foundation pass refined Coach execution/full-plan/cycle text semantics and Gear race-rotation card wrappers while keeping all engine behavior unchanged.
- Hardened the UI foundation gate: design-token audit is strict by default, Admin Dashboard palette/fonts now resolve through `adminTokens`, and key Admin Dashboard cards use shared admin primitives instead of page-local card/font definitions.
- Extended the front-end UI token gate beyond typography/spacing: active athlete-facing runtime surfaces now use semantic CSS variables for brand/qualification/activity colors, and `npm run audit:design` fails on new inline hex colors outside token sources.
- Continued Profile v2 UI foundation cleanup: ProfilePage style definitions now use canonical `--z-text-*` typography tokens instead of page-local numeric font sizes.
- Continued Dashboard UI foundation cleanup: Dashboard typography hot spots and the main shell/style object now reference canonical `--z-text-*` tokens instead of page-local numeric font sizes.
- Continued Gear UI foundation cleanup: GearPage field helpers, gear cards/detail panels and race-rotation text now reference canonical `--z-text-*` typography tokens instead of page-local numeric font sizes.
- Standardized the In-card Group Label pattern: `SectionLabel variant="group"` is now the canonical marker-left label for subgroups inside cards/panels across Gear, Race and Training, with brighter default text for readability.
- Continued Coach Plan UI cleanup: removed the duplicate ZenX mark from the AI Coach page header and moved key Plan-tab subgroup labels onto the shared `SectionLabel variant="group"` pattern.
- Locked In-card Group Label color semantics: marker uses theme `--z-accent`, text remains neutral `--z-t1`; group labels should not override text color for status/action meaning.
- Adjusted `SectionLabel` typography for readability across light/dark themes: section and in-card group labels now use the canonical UI/body font at heavier weight instead of the display serif.
- Tuned `SectionLabel` rhythm after the font change: label tracking now uses a dedicated token and default label-to-card spacing is tighter so section labels stay airy without creating extra vertical gaps.
- Standardized section-level `SectionLabel` on the thin inline accent-gradient rule; `group` remains the marker-left in-card subgroup label, while `underline` is retained only as an experimental fallback.
- Continued user-facing label cleanup: Dashboard in-card focus/intelligence labels now use `SectionLabel variant="group"`, and Profile panel/module section headers now use the shared section-level rule label.
- Tuned first-level subtab readability: inactive tab labels now use semantic `--z-label` instead of muted text, making them brighter on dark theme and stronger on light theme while preserving the active tab style.

## Next approved product sequence

The next items remain `PLANNED` until explicitly activated.

1. Continue future affiliate/admin surfaces after product/legal decisions.
2. Broader AI Admin parser fixtures with more real race-book/service-image documents as they are collected.
3. PDF Export remains `DEFERRED` until reactivated by product decision.
4. Continue incremental migration from page-local inline typography/card styles to shared UI primitives only when new UI work touches an older surface; the active gate now prevents new hard-coded font/spacing regressions.

## Blocked/deferred work

| Capability | Status | Unblock condition |
|---|---|---|
| Behavior Engine | `BLOCKED_DATA` | At least 3?4 weeks of representative weekly signals. |
| Season Engine | `BLOCKED_DATA` | At least two meaningful race campaigns/outcomes. |
| Prediction ML v4 / Feature Store | `BLOCKED_DATA` | Sufficient training and outcome baseline; deterministic model remains canonical meanwhile. |
| Per-CP cutoff completeness | `BLOCKED_DATA` | Admin fills missing official `cutoffArrivalDatetime`. |
| GPX Race Plan | `BLOCKED_EXTERNAL` | Official organizer GPX/race book. |
| Device adapters | `BLOCKED_EXTERNAL` | Provider approval and credentials. |
| Subscription / affiliate monetization | `PLANNED` | Product, payment, legal and attribution decisions. |
| ZenX Score public / cohort / Copy Ultra | `DEFERRED` | D6 governance, consent and sufficient user base. |

## Verification baseline

- Tests: 53 files, 301 passed.
- Build: production build passed; latest deployment split routes into lazy chunks and no longer emits the Vite >500KB chunk warning.
- Design audit: passed.
- Encoding check: passed.
- Firestore Rules: compiled and deployed.
- Production: `https://ultra.zenx.asia`, latest hosting deploy completed on 2026-07-14.

Known non-blocking technical debt:

- `firebase-functions` dependency upgrade is deferred because the latest version may include breaking changes.
