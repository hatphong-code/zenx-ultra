# ZENX ULTRA — PROGRESS LOG
## Historical append-only record | Current checkpoint: 2026-07-07

> **Status: `HISTORICAL`.** This file preserves implementation chronology. Older `PLANNED`, `ACTIVE` or unchecked rows describe their state at that time and must not be used as current truth. Use `../00_truth/SOURCE_OF_TRUTH.md` and `CURRENT_SPRINT.md` for current status.

## [Admin Config DataLog Completion] -- DONE 2026-07-07
- Reopened prior Admin Config carry-over and unlocked the DataLog tab.
- Added UI for feature enablement, per-level field retention flags and override key management.
- Saves to `adminConfig/dataLogConfig`, which is already consumed by `appendDataLog()` without changing existing race-write call sites.
- Verification: production build passed, encoding check passed, targeted regression passed (`raceEngine`, `activityTransform`).

## [Admin Config Import Profile Editor] -- DONE 2026-07-07
- Replaced the active Import Profiles surface with a structured editor for profile metadata, match rules and service-count package rows.
- Preserved advanced JSON fallback and kept the existing `adminConfig/importProfiles` schema used by Import Mode 2.
- Verification: production build passed, encoding check passed, targeted regression passed (`raceEngine`, `activityTransform`).

## [AI Admin Race-book + Service Image Import] -- DONE 2026-07-07
- Mode 1 race extraction prompt now requires field-level evidence and review flags for dates, distances, elevation, cutoff, country and organizer fields.
- Added `extractRaceData` mode `service_image` for non-UTMB checkpoint service icon/table extraction.
- Admin Import Mode 2 now exposes `SERVICE IMAGE`, merges aid/food/drop-bag/support services into existing checkpoints and defaults to non-replace merge to protect distance/cutoff data.
- Added service-image merge summary and zero-match commit blocking to prevent silent AI service imports when CP codes/names do not align.
- Verification: `node --check functions/index.js`, production build and targeted regression passed.

## [AI Admin Import Review Hardening] -- DONE 2026-07-07
- Added `adminImportValidation` utilities and regression tests for Mode 1 evidence summary, service-image merge health and Gear Matrix apply readiness.
- Mode 1 review now surfaces source/evidence/review/low-confidence counts before the raw JSON.
- Gear Matrix preview now surfaces affected races, total changes, unmapped rows and apply readiness.
- Dashboard Missing Data rows now include next-action hints to route admin work toward Race drawer, Gear Matrix, Import Mode 2 or Import Mode 3.
- Verification: targeted regression passed (3 files / 39 tests), production build and encoding check passed.

---

## [Phase D2 — P1 · AI Coach API Key Fix] — DONE 2026-05-18
- Firebase secret duplicate issue (PowerShell pipe), key v6 active
- Model name fix: `claude-sonnet-4-20250514` → `claude-sonnet-4-5`
- Files: `functions/index.js`
---

## [Phase D2 — P2 · Environment Engine] — DONE 2026-05-19
- Files: `environmentEngine.js`, `environmentDb.js`, `functions/index.js`
- `envFeatures` wire vào `computePrediction()` qua param thứ 4
- Firestore: `users/{uid}/environmentSnapshots/{raceId}`
---

## [Phase D2 — P5 · i18n Complete] — DONE 2026-05-20
## [Polish — Dashboard/Training/Race/Gear/Coach] — DONE 2026-05-22/23
## [Phase D2 — CoachPage v2] — DONE 2026-05-23
## [Phase D2 — Landing Page zenx.asia] — DONE 2026-05-23
## [D2 - Training Architecture Fix v2.1] — DONE 2026-05-24
## [D2 - Race Fueling Intelligence] — DONE 2026-05-24
## [D2 - Race Intelligence Sprint] — DONE 2026-05-24
## [D2 - RSI CALC Tab Polish] — DONE 2026-05-25
## [D2 - Post-Race Status Logic B1/B2/B3] — DONE 2026-05-25
## [D2 - RaceForm UX Reorder] — DONE 2026-05-25
## [D2 - Weather Intelligence Fix] — DONE 2026-05-25
## [UI Polish — Full Review — 5 components] — DONE 2026-05-25
## [D3-S3 · Engine Migration] — DONE 2026-05-29
## [D3-S4 · User UI Migration] — DONE 2026-05-30
## [Race Data Quality Panel] — DONE 2026-05-30
## [Admin Dashboard MVP + Config System MVP] — DONE 2026-05-30
## [Admin Dashboard v2 Full Redesign] — DONE 2026-05-31
## [Admin Dashboard v2.1 Security + Aggregates] — DONE 2026-05-31
## [Config Tab UX Safety + Validation] — DONE 2026-05-31
## [Config Permissions Role Schema] — DONE 2026-05-31
## [Admin Dashboard Activity Stream] — DONE 2026-05-31
## [Admin Import Hardening] — DONE 2026-05-31
## [Admin Import Mode 1 Country + Edition Schema] — DONE 2026-06-01
## [Admin Import/Seed Permissions] — DONE 2026-05-31
## [Admin Seed Tab Data Utilities + Export] — DONE 2026-06-01
## [D4 - Checkpoint Writes Refresh Race Health] — DONE 2026-06-01
## [D4 - Race Upsert Preserves GPX] — DONE 2026-06-01
## [D4 - Admin Responsive Overflow Fix v2 + v3] — DONE 2026-06-01
## [D4 - Config Registry Geography Source of Truth] — DONE 2026-06-01
## [D4 - Config Registry UX Polish] — DONE 2026-06-01
## [D4-INT-S1 — Strava OAuth Connect] — DONE 2026-06-03
## [D4-INT-S2 — Activity Sync + Dedup] — DONE 2026-06-03
## [D4 - Training Pipeline Fix] — DONE 2026-06-04
## [UI Migration — Font Baseline + Primitives + Profile/Gear/Training] — IN PROGRESS 2026-06-10
## [D5.2 - Coach Plan Draft/Active Flow + Engine Guardrails] - DONE 2026-06-16
## [D5.3 - Deterministic Coach Planning + Core/Cross-train Completion] - DONE 2026-06-19

---

## [Documentation checkpoint — Race Campaign + D5 intelligence completion] — DONE 2026-07-03

- Race Campaign lifecycle, Registered-first planning, contextual outcomes and plan continuity deployed.
- RSI, Prediction and Checklist evidence audits deployed.
- Distance Change creates immutable lineage and preserves completed training.
- Race-Day feed, offline bundle, checkpoint check-ins and append-only corrections deployed.
- Outcome inference, outcome-learning baseline, calibration backfill and fueling learning deployed.
- APF v1, Injury Prevention, Race Entry Intelligence, Gear Rotation/TCO and private ZenX Score model deployed.
- Race Diary supports private editing, immutable revisions and explicit-consent sharing.
- Strava S1–S3 are complete; device adapter contract is ready, while production Garmin/COROS/Suunto remain provider-gated.
- Verification: 51 test files / 285 tests passed; build and encoding checks passed; Firestore Rules deployed.

---

## [Race Card checkpoint/drop-bag interaction] — DONE 2026-07-03

- Added normalized `race_logistics_v1` checkpoint projection with explicit provenance.
- CP dots now open the selected checkpoint directly.
- Logistics detail supports All, Drop Bag and Cutoff filters plus coverage summary.
- Selected detail exposes organizer services, drop-bag availability and cutoff without inventing missing fields.
- Logistics prominence follows Race Campaign lifecycle; early phases remain course/readiness-first.
- Course detail and checklist preview now own separate UI state.
- Technical tables are opt-in, empty filters no longer show an unrelated checkpoint, and CP controls use larger touch targets.
- Verification: 52 test files / 289 tests passed; production build and encoding checks passed.

---

## [AI Coach v2 Race Week Mode] — DONE 2026-07-03

- Activates only for the nearest upcoming Registered race from D-7 through race day.
- Extends the server-owned Coach evidence bundle with phase, plan availability, preparation completeness, organizer acknowledgement and weather provenance.
- Locks deterministic taper/execution policy: no missed-volume chase, unplanned intensity or AI rewrite of canonical plans.
- Adds phase-aware Coach banner and prompts for taper, final checks, race eve and race day.
- Retains sanitized bounded multi-turn context and authentication boundary.
- Verification: 53 test files / 293 tests passed; build and encoding checks passed; `askCoach` and hosting deployed.
- Registered-first follow-up hardening: stale Target focus cannot override Registered; same-day races remain eligible through race day; Finished is terminal; Coach review fallbacks reuse canonical resolution.
- Follow-up verification: 53 test files / 296 tests passed.

---

## [Coach Plan Micro-Run + Review Feedback Guardrail] — DONE 2026-07-07

- Root cause: when generating/reviewing a current-week plan after actual activities were already locked, the remaining weekly volume could be scaled across too many run days, creating 0.x km workouts.
- Root cause follow-up: a single low completed week could still dominate weekly blueprint baseline because rolling history was not passed into `planEngine.js`, and the old baseline cap was anchored to last week.
- `planEngine.js` now uses fewer run days for low active-session plans and consolidates tiny unlocked runs into fewer meaningful sessions.
- Added regression coverage for a mid-week low-volume case with a locked ~10km run; remaining sessions must not include 0.x km micro-runs.
- Fixed review calibration so explicit "too easy / longer long run" feedback can move heuristic high-risk, non-injury plans into guarded moderate mode; hard pain/illness and injury-risk guardrails remain non-overridable.
- Added regression coverage proving the feedback raises both weekly volume and long-run distance without creating micro-runs or uncontrolled jumps.
- `coachPlanningEngine.js` now passes completed weekly history into the weekly blueprint, and `planEngine.js` uses rolling 4-week history as the primary load baseline.
- Added regression coverage proving one low week does not collapse load when the completed 4-week history remains stable.
- Verification: `npm test -- --run src/lib/engines/planEngine.test.js src/lib/engines/coachPlanningEngine.test.js` PASS — 41 tests; `npm test -- --run` PASS — 53 files / 299 tests; production build and encoding checks passed.

---

## [Strava Support Activity Ingestion] — DONE 2026-07-07

- Root cause: Strava sync filtered every activity with `distance === 0`, so WeightTraining/Yoga/Workout were discarded before entering `activities` or `sessionSignals`.
- Shared activity transform and active `stravaSync` Cloud Function now keep supported non-distance Strava activities.
- Active `stravaSync` includes a 14-day support lookback so Sync Now can recover recent zero-distance support sessions that older syncs filtered out after the cursor had already advanced.
- Strava WeightTraining maps to ZenX `Strength`; Yoga and Workout are retained for display and support/cross-train context where applicable.
- Session signal transform already preserves non-distance support activities; added regression coverage for zero-distance Strava Strength becoming a valid `strava_derived` support signal.
- Training Session tab copy now reflects that provider-synced Strength/Core may exist, while manual entry remains useful for focus enrichment or fallback.
- Verification: `npm test -- --run src/lib/integrations/activityTransform.test.js` PASS — 8 tests; `npm test -- --run` PASS — 53 files / 301 tests; `node --check functions/index.js`, production build and encoding checks passed.
- Deployment: `functions:stravaSync` and hosting deployed; `https://ultra.zenx.asia` served `index-CtDcY6u3.js` with HTTP 200.

---

## [D5.3 - Deterministic Coach Planning + Core/Cross-train Completion] - DONE 2026-06-19

### Completion audit scope
- Traced the full Coach Plan loop from weekly support signals through Core/Cross-train prescription, multi-workout scheduling, actual matching, adherence, execution assessment and next-week adjustment.
- Verified Base, Build, Peak and Recovery behavior instead of checking render-only behavior.

### Engine completion
- `signalEngine.js` now models `coreSupportIndex`, `crossTrainSupportIndex` and `supportLoadIndex`.
- `trainingDb.js` weekly aggregation preserves Strength/Core/Cross-train session counts, duration, focus and RPE-derived load from both manual sessions and normalized sessionSignals.
- `blockEngine.js` protects completed-week classification from partial current-week distortion.
- `macroPlanEngine.js` builds race-oriented multi-week phases and supports deterministic recalibration.
- `coachPlanningEngine.js` establishes the canonical parent/child contract:
  - parent: macro plan;
  - child: weekly blueprint;
  - grandchild: planItems.
- `planEngine.js` now produces an explicit `supportPrescription`:
  - Base: fill missing Core, normally 40 minutes;
  - Build: Core support, normally 35 minutes;
  - Peak: short Core maintenance, normally 20 minutes;
  - Recovery: low-impact Cross-train when recent support load permits;
  - high support load: do not stack additional support work;
  - current pain/illness: block prescriptive Core/Cross-train.
- Authoritative macro phases are preserved; a true macro Recovery week is no longer downgraded by tactical stale-block cleanup.

### Execution and adherence completion
- Stable `workoutId` is carried through parse, generation, persistence and matching.
- Multiple `planItems` may share a day.
- Run, Core/Strength and Cross-train actuals are matched independently and cannot consume the same activity twice.
- Support completion uses duration thresholds rather than distance.
- `executionAssessmentEngine.js` records support planned/completed/missed/adherence separately.
- Completed support execution can satisfy next-week maintenance evidence; missed support can preserve a support prescription.
- Capacity, availability, compensated load and repeated under-capacity remain distinct signals.

### Files completed or extended
- `src/lib/engines/planEngine.js`
- `src/lib/engines/signalEngine.js`
- `src/lib/engines/blockEngine.js`
- `src/lib/engines/macroPlanEngine.js`
- `src/lib/engines/coachPlanningEngine.js`
- `src/lib/engines/executionAssessmentEngine.js`
- `src/lib/db/trainingDb.js`
- `src/lib/integrations/activityTransform.js`
- `src/pages/CoachPage.jsx`
- `src/pages/TrainingPage.jsx`
- corresponding Vitest suites and Firestore rules

### Verification
- `npm test -- --reporter=verbose` PASS — 13 test files, 150 tests.
- `npm run build` PASS.

- `git diff --check` PASS.
- No commit/deploy was made during this audit; the working tree still contains the broader Coach planning work in progress.

---

## [D5.2 - Coach Plan Draft/Active Flow + Engine Guardrails] - DONE 2026-06-16

### Problems
- Coach > This Week showed a `PLAN ->` button on the active current-week plan. This was misleading because the athlete was already viewing the official active week.
- Generated plans were saved before activation. The product needed a clearer distinction between draft plans and official weekly plans.
- User needed a way to discard a generated plan draft before activation when the volume or structure looked wrong.
- The plan engine treated `readiness < 35` as high risk by itself. For an ultra athlete with low injury risk, high adaptation, and controlled load density, this created an overly light deload plan.
- Mid-week plan generation needed to include completed activities from the target week as locked actuals.

### Solution
- Removed the `PLAN ->` action from the active week card in Coach > This Week.
- Added `Delete Draft` in Coach > Plan for non-activated draft plans.
- Kept the canonical lifecycle explicit: `draft -> active -> archived`.
- Active plans are not deleted directly from This Week. To replace an active plan, generate/review a new draft and activate it.
- Adjusted plan engine risk classification:
  - low readiness alone => moderate risk: no quality intensity, controlled deload;
  - high injury risk, very low readiness, or low readiness combined with high load density/low long-run readiness => high risk deload.
- Current-week completed `sessionSignals` are locked into the generated blueprint through `lockedActuals` and fixed plan items before distributing remaining volume.

### Files changed
- `src/pages/CoachPage.jsx`
- `src/lib/db/trainingDb.js`
- `src/lib/engines/planEngine.js`
- `src/lib/engines/planEngine.test.js`

### Verification
- `npm.cmd run test -- --run src/lib/engines/planEngine.test.js` PASS -- 4 tests
- `npm.cmd run test -- --run` PASS -- 5 files, 100 tests
- `npm.cmd run build` PASS
- Firebase Hosting deployed: `https://zenx-ultra.web.app`
- Commit: `59ac94d Refine coach plan review flow`

---

## [UI Migration — Font Baseline + Primitives + Profile/Gear/Training] — IN PROGRESS 2026-06-10
### Vấn đề gặp phải
- User-facing UI had strong visual direction, but code-level styling was fragmented across pages.
- `body` defaulted to mono, making normal body/UI copy feel too terminal-like and less readable in Vietnamese.
- `src/components/ui/index.js` contained JSX while using `.js`; once imported as a barrel, Vite import analysis failed.
- First-level subtabs were mostly aligned visually, but primitive support was missing.
- Profile/Gear/Training still duplicated page header, tab, metric card, setting row, and empty state styles.
- Gear item labels used emoji/text-symbol icons, which can break font rendering and conflict with the new typography standard.

### Giải pháp đã chọn
- Set global body font to `var(--z-font-sans)` / Hanken Grotesk.
- Keep `DM Mono` reserved for tabs, labels, metrics, and data-like UI.
- Added `src/components/ui/primitives.jsx` for JSX primitives:
  - `PageHeader`
  - `TabBar`
  - `ZCard`
  - `MetricCard`
  - `Button`
  - `EmptyState`
  - `SettingRow`
- Converted `src/components/ui/index.js` into a pure JS barrel export.
- Migrated Training header + subtabs to `PageHeader` + `TabBar`.
- Migrated Gear header + subtabs + add button + empty state to primitives.
- Migrated Profile stat cards + settings list to `MetricCard` + `SettingRow`.
- Reduced StravaConnect visual clutter: sync status moved to header, auto-sync becomes a setting row, Disconnect becomes a lighter secondary action.
- Added planned provider cards for Garmin, COROS, Suunto, and Apple Health under Devices & sync.
- Migrated RacePage page header and first-level subtabs to shared `PageHeader` + `TabBar`.
- Normalized RacePage top-level race actions with shared `Button` and `EmptyState`, removing edit/delete glyph labels from those action rows.
- Cleaned RacePage race list card presentation: calmer borders, clearer race names, less emoji/text-symbol metadata, and more consistent primary/secondary card hierarchy.
- Cleaned RSI tab read-only summary: moved race summary and RSI block onto shared `ZCard`, converted missing weather state to shared `EmptyState`.
- Cleaned Prediction tab presentation: moved env/signal surfaces toward shared card styling while leaving prediction/fueling/carry calculations untouched.
- Kept RSI/Predict engine flow, form logic, and status outcome panels untouched in this pass.

### Files changed
- `src/index.css`
- `src/components/ui/primitives.jsx`
- `src/components/ui/index.js`
- `src/components/ui/SectionLabel.jsx`
- `src/components/ui/ScoreBar.jsx`
- `src/components/ui/SaveButton.jsx`
- `src/components/ui/ErrorBanner.jsx`
- `src/components/ui/LifecycleRing.jsx`
- `src/components/StravaConnect.jsx`
- `src/pages/Dashboard.jsx`
- `src/pages/TrainingPage.jsx`
- `src/pages/GearPage.jsx`
- `src/pages/RacePage.jsx`

### Locked decisions
- User-facing app has exactly two themes: Dark = cool/dark, Light = warm/light.
- First-level subtabs use underline tabs, not segmented/pill containers.
- Pills/chips are reserved for status, filters, and small toggles.
- Body/UI copy defaults to Hanken Grotesk; mono is not the global app font.
- Avoid emoji/text-symbol icons in product UI where font rendering can break.
- JSX primitives must live in `.jsx`; `index.js` remains a barrel.

### Verification
- `npm.cmd run build` PASS
- `npm.cmd test` PASS -- 4 files, 96 tests
- RacePage header/tabs/action sprint: `npm.cmd run build` PASS; `npm.cmd test` PASS -- 4 files, 96 tests
- RacePage deeper card/body sprint: `npm.cmd run build` PASS; `npm.cmd test` PASS -- 4 files, 96 tests

### Next
- RacePage visual QA in browser remains useful once browser automation is available.
- Continue tab-by-tab cleanup with the same rule: visual presentation changes stay separate from engine/data-flow changes.

---

## [D2 - Post-Race Intelligence Sprint B2] — DONE 2026-05-25
- Files mới: RaceOutcomePanel.jsx
- Firestore: users/{uid}/raceOutcomes/{raceId}

## [D2 - Post-Race Intelligence Sprint B3] — DONE 2026-05-25
- `functions/index.js` v2.4 — thêm `generatePostRacePlan`
- `RaceOutcomePanel.jsx` v1.1 — AiRePlanPanel section

---

## [D3 - F1b · Race Template System] — DONE 2026-05-25 ⚠ SUPERSEDED
## [D3 - F2 · ChecklistPage UI v2.0] — DONE 2026-05-25
## [D3 - F0a · Race Database Schema + Seed Data] — DONE 2026-05-25

---

## [D3 - Admin UI] — DONE 2026-05-26
- Files: `useAdminGuard.js`, `adminDb.js`, `AdminPage.jsx`, `AdminRacesTab.jsx` v2
- `functions/index.js` v2.5: `extractRaceData` Cloud Function (Claude vision)

---

## [D3-S1 · Schema Foundation v3.0] — DONE 2026-05-26
- Breaking change: `distances{}` map → `races` sub-collection
- Migration: `distanceKey` → `eventId/editionId/raceId` (dual-support)

---

## [D3-S2 · Qualifications + Data Cleanup] — DONE 2026-05-27
- `qualificationBodies.js`, `qualificationSystems.js` v1.1
- `seedRaces.js` v3 — 7 events, 32 races

---

## [D3-Admin-PR1 · Token Swap] — DONE 2026-05-27
## [D3-Admin-PR2 · Topbar + Sidebar] — DONE 2026-05-27
## [D3-Admin-PR3 · Race Cards + ElevationProfile] — DONE 2026-05-27
## [D3-Admin-PR4 · Race Drawer] — DONE 2026-05-27
## [D3-Admin-PR5 · Other Tabs] — DONE 2026-05-27

---

## [D3-Admin Fixes · Mục 1 — Edit/Delete Event, Edition, Series] — DONE 2026-05-28
### Implementation Notes
- `AdminRacesTab.jsx`: `handleDeleteEvent` (cascade delete), `handleDeleteEdition`
- Edition cards: ✎ Edit button + delete icon
- Event panel header: delete icon (ghost, hover red)
- Series modal: add/edit/delete via "+ Manage series" link trong event form
- `adminDb.js`: removed duplicate block (adminDb_additions.js append bug)

---

## [D3-Admin Fixes · Mục 3 — Import Tab Mode 1] — DONE 2026-05-28
### Implementation Notes
- Mode 1 schema transform: CF returns `raceEvent/edition.editionId/distances[]`
  → transform to `event/edition.id/races[]` trước khi gọi `writeAiImport`
- `AdminImportTab.jsx`: `handleImport` auto-detect và convert schema

---

## [D3-Admin Fixes · Import Tab Mode 2 Overhaul] — IN PROGRESS 2026-05-28
### Implementation Notes — Phase 1 (Deterministic Parser)
- **Architecture**: CSV/HTML/TSV/Text → deterministic parser (client-side, $0, instant)
  Image → AI Vision (Cloud Function, unchanged)
- **`detectDelimiter()`**: auto-detect tab/comma/spaces/pipe (từ DeepSeek)
- **`scoreHeaderLine()`**: any row có thể là header, scored (từ DeepSeek)
- **`HEADER_FIELD_MAP`**: merged alias list — segment vs cumulative elevation detection
  - `"from last CP/WS"`, `"from prev"`, `"inter"` → `segmentElevGain` direct
  - `"cumulative"`, `"total"` → `cumulativeElevGain`
  - bare `"Elevation Gain"` → `autoDetectElevationType()` (monotonic check)
- **`parseServicesField()`**: conservative — `+N` count-only cho unknown events
- **`EVENT_SERVICE_PROFILES`**: UTMB tier decoder
  - `+2` → `[drink_supply, wc, organisation_bus]`
  - `+3` → `[aid_station, naak, medical, wc]`
  - `+4` → `[aid_station, naak, medical, wc, organisation_bus]`
  - `+5` → `[aid_station_warm_meal, naak, medical, rest_area, wc, organisation_bus]`
  - `+6` → `[...+5, drop_bag]`
  - `+7` → `[...+6, drop_bag]`
  - Keywords: `utmb|ccc|occ|mcc|tds|ptl|sur`
- **`resolveCutoffDatetimes()`**: pure integer arithmetic (no timezone issues)
  - Monotonic algorithm: `"10:00"` → `2026-10-17T10:00:00`
  - Multi-day: `"00:00"` FINISH → `2026-10-18T00:00:00`
  - START cutoff → null (race start time ≠ barrier)
  - `datetime-local` input pre-fill từ `race.startDate + race.startTime`
- **Review UI**: badge `⚡ DETERMINISTIC` / `AI VISION`, Resolve panel với Skip option
### Files
- `AdminImportTab.jsx` — rebuilt Mode2Import, 1700 lines
- `functions/index.js` — ELEVATION RULES trong AI prompt, mode param, detectMediaType
### Còn lại (next chats)
- Mode 2 text/file: test với nhiều race formats (VMM, VTM, VTS...)
- Mode 3 GPX: verify Apply to Race Doc flow
- Service detail từ image (icon labels) cho non-UTMB races
- `EVENT_SERVICE_PROFILES` mở rộng cho các series khác

---

## [D3-Admin Fixes · UI & UX Polish] — DONE 2026-05-29
### Implementation Notes
- Files: AdminRacesTab.jsx
- Event/Edition ID locked khi edit (Firestore ID immutable)
- Search filter thêm e.id
- Sidebar: SHORT · Long Name display, truncate
- Grid ratio: 260px 1fr 480px → 20% 38% 1fr, right panel minWidth:0
- New Event button → header (ngang Race Registry)
- Tags editor: paste support, normalizeTags() helper, comma/Enter/paste
- Add Country modal: saveCountryAdmin, normalize id lowercase
- Country code case-sensitive bug fix (load → lowercase)

---

## [D3-Admin Fixes · Mục 2 — Gear Registry CRUD] — DONE 2026-05-29
### Vấn đề gặp phải
- firestore.rules thiếu gearItems block — file local chưa bao giờ có block này
- Nhiều lần deploy nhưng deploy nhầm file cũ không có gearItems
### Giải pháp
- Thêm gearItems block vào đúng file firestore.rules trong project
- deploy --only firestore:rules
### Implementation Notes
- Files: AdminGearTab.jsx v3.0, adminDb.js (gear functions appended)
- firestore.rules: thêm gearItems block (read: true, write: isAdmin())
- AdminSeedTab.jsx: thêm Gear Registry card + handleSeedGear()
- Seed 36 items từ gearItemRegistry.js vào Firestore ✅
- CRUD hoạt động: create, edit, delete, add product ✅
### Lưu ý kiến trúc
- mandatoryGear[] và recommendedGear[] per race hiện chỉ set qua Import Mode 1 hoặc seedRaces.js
- UI edit trực tiếp trong Race Drawer chưa có → Race Gear Editor (Mục 4, planned)
- Gear Registry (gearItems collection) = vocabulary/catalog, tách biệt với race gear lists

---

## [D3-Admin-Fix4 · Race Gear Editor + GPX Inline Import] — DONE 2026-05-29
### Implementation Notes
- Files: AdminRacesTab.jsx, adminDb.js, gpxParser.js, AdminImportTab.jsx
- GearEditor: mandatory/recommended tabs, search catalog, penalty selector
- DrawerGpxImport: drop zone → parse → sparkline preview → Apply to Race
- gpxParser: thêm sampleElevationProfile() + elevationProfile field vào parseTrackFile
- adminDb: updateRaceGpxData thêm elevationProfile field
- RaceCard: hiện real GPX elevation profile thay vì synthetic
- RaceCard footer: "XM · YR gear", cutoff "46h 45m", CPs/gear cùng inkMuted
- Cutoff input: dual h/m fields thay vì decimal

---

## D3-S2 Migration Map (reference cho D3-S3+)

### user race doc D2 → D3 schema
- `name` → `_snapshot.name`
- `raceOrg` → `eventId`
- `structure.distanceKm` → `_snapshot.distanceKm`
- `structure.verticalGainM` → `_snapshot.elevationGain`
- `structure.checkpointCount` → deprecated (D3 dùng checkpoints sub-collection)
- `distanceKey` → `raceId` (migration script đã handle)
### D3-S3 scope (next after Admin Fixes)
- `userRaceDb.js` v2 + engine input migration
- `RacePage.jsx` — UI race picker 3-step (event → edition → race)
- `raceEngine.js` v3: input từ race doc + checkpoints[]
- `predictionEngine.js` v3: per-CP trajectory
- `checklistEngine.js` v3: input từ race doc mới

## [D3-S3 · Engine Migration] — DONE 2026-05-29
### Vấn đề gặp phải
- checklistEngine phụ thuộc raceTemplates/ — cần replace bằng gear registry
- fuelingEngine dùng checkpointCount even-distribution — cần real km marks
- predictionEngine cần _distanceKm/_verticalGainM inject từ ngoài
- Test: cotHrsFromStart sai 7h do timezone (local vs UTC)
- Test: last registry CP bị override thành distanceKm=100 (wrong)
### Giải pháp
- userRaceDb: loadRaceWithCheckpoints + buildRaceEngineInput + buildPredictionInput
- raceEngine: normalizeFirestoreCheckpoints (export)
- fuelingEngine v2: checkpoints[] real km marks, buildFuelingRaceData
- checklistEngine v3: drop raceTemplates, normalizeRegistryGearItems, buildChecklistRaceData
- Fix timezone: thêm Z suffix khi parse startDate+startTime → UTC consistent
- Fix last CP: chỉ override kmMark=distanceKm trong legacy mode
### Files
- raceEngine.js v3, predictionEngine.js v3, fuelingEngine.js v2
- checklistEngine.js v3, userRaceDb.js v3
- 6 test files, 128 tests, 100% pass
### Lưu ý cho D3-S4
- RacePage: dùng loadRaceWithCheckpoints() + builder helpers
- Calling pattern documented trong chat
- raceTemplates/ folder còn tồn tại nhưng không còn được import

---
## [D3-S4 · User UI Migration] — IN PROGRESS 2026-05-29
### Đã làm
- RacePage.jsx: thêm imports D3-S3 builders, state _checkpoints + _registryGear
- loadRaceToForm() → async, load checkpoints + registry gear sau khi populate form
- Engine useEffect: branch hasRegistryCps → builder helpers / legacy form path
- ChecklistPage.jsx: fix 3 lỗi build (duplicate races, raceData, resolveTemplate)
- Deploy thành công, không còn build errors
### Vấn đề còn lại (cần audit D3-S4 tiếp)
- Chưa verify engines nhận đúng data trong runtime (chỉ verify build)
- ChecklistPage: cần test với registry race có mandatoryGear vs custom race
- RacePage fueling CP plan: cần verify checkpoints[] truyền đúng
- Per-CP cutoff status trong Prediction tab: chưa test với real CPs
- _registryGear normalize timing: gọi trong loadRaceToForm nhưng lang có thể chưa đúng
- useEffect deps có thể gây re-render thừa
### Files
- RacePage.jsx (5 changes), ChecklistPage.jsx (3 bug fixes)
### Next chat scope
- Upload: RacePage.jsx, ChecklistPage.jsx (current deployed versions)
- Audit runtime behavior, fix bugs found
- Test checklist với registry race + custom race
- Verify per-CP data flow end-to-end
---

## [D3-S4 · User UI Migration — Audit & Fix] — DONE 2026-05-30

### Vấn đề gặp phải
- D3-S4 partial apply: _checkpoints/_registryGear state không có trong deployed file
- normalizeFirestoreCheckpoints thiếu startDate/startTime → cotHrsFromStart = null
- CourseProfile dùng useState bên trong render body → React is not defined (Vite JSX transform)
- race.totalCutoffHrs bị global replace → totalCutoffHrs is not defined crash
- CP dots: position:relative override position:absolute → dots trượt xuống
- Elevation priority ngược (CP sparse trước GPX full sau) → chart flat
- COT null: cutoffArrivalDatetime = null trong Firestore (data issue, không phải code)
- D+ per segment sai: dùng net elevM difference thay vì cumulative gain

### Giải pháp
- Extract CourseProfile ra module scope (trước export default RacePage)
- Move showDetail state lên RacePage level (courseDetailOpen)
- Targeted replace race.totalCutoffHrs chỉ trong CourseProfile scope
- Fix normalizeFirestoreCheckpoints call với _sdDate/_sdTime (mirror userRaceDb pattern)
- Pre-convert Firestore Timestamps → ISO string trước khi truyền vào normalizeFirestoreCheckpoints
- Đảo elevation priority: GPX full profile (getRegistryRace) → CP _elevM fallback
- fmtCutoff helper: 46.75h → "46h 45m"
- Altitude range: Math.min/max từ _elevationProfile (pattern từ AdminRacesTab)
- D+ row: segGainFromProfile() interpolate từ elevationProfile array

### Files: RacePage.jsx (40+ changes), raceRegistryDb.js (+getRegistryRace alias)

### Lưu ý kiến trúc — QUAN TRỌNG
- CourseProfile phải là module-level component, không được define trong render body
- Mọi pattern từ AdminRacesTab nên được reuse trực tiếp thay vì viết lại
- normalizeFirestoreCheckpoints cần startDate/startTime để tính cotHrsFromStart
- COT null là data issue: cutoffArrivalDatetime chưa được fill trong Firestore checkpoints
- D+ per segment cần GPX profile interpolation, không phải CP elevM difference

---

## [D3 — Race Data Quality Panel + DataLog System] — DONE 2026-05-30
### Implementation
- RaceQualityPanel: conflict detection (±2%/±5%), completeness checks, CP issues
- _fieldSources map: provenance per field (source + resolvedAt + note)
- dataLog sub-collection: append-only audit trail, Firestore rules enforce no delete
- Full write path coverage: 8 call sites trong adminDb.js
- Quick Edit Fields: inline edit distanceKm/elevationGain/cutoff với log
- Drawer save logging: diff 11 tracked fields, log each change
- Bug fixes: Firestore rules dataLog, stale UI reload (externalLogVersion), UTC→local time
### Admin System Spec
- ADMIN_SYSTEM_SPEC.md v0.2 — decisions locked
- Dashboard: adminSummary aggregated docs (2 reads), Race Health table, Milestone Alerts
- Config System: persistent Firestore-backed, 6 sub-tabs
- 4 architectural decisions locked
### Files changed
- adminDb.js, AdminRacesTab.jsx, firestore.rules

---

## [D3 — Admin Dashboard MVP + Config System MVP] — DONE 2026-05-30
### Vấn đề gặp phải
- rebuildRaceHealth cần firebase-admin initializeApp (chưa có trong index.js cũ)
- Dashboard performance: naive = 300 reads/load → solution: 2-doc subscription
### Giải pháp đã chọn
- Full rebuild strategy (locked): onDocumentWritten → rebuild toàn bộ raceHealth array
- Ring buffer 50 entries cho recentActivity (client append via HTTP CF)
- Config tab dùng Firestore-backed adminConfig/* (không session-only)
### Implementation Notes
- Files mới: adminSummaryDb.js, AdminDashboardTab.jsx, AdminConfigTab.jsx
- index.js: v2.6 — thêm rebuildRaceHealth + appendRecentActivity
- functions/package.json: cần thêm firebase-admin dependency
- Seed: AdminSeedTab cần thêm Config card (hướng dẫn trong INTEGRATION_GUIDE.md)
- AdminPage.jsx: cần wire 2 tab mới + jumpToRace state
- firestore.rules: cần thêm adminSummary + adminConfig blocks
### Lưu ý cho Phase tiếp theo
- rebuildRaceHealth cần backfill: touch 1 race doc sau khi deploy để seed adminSummary/raceHealth
- Locked tabs (D4): Permissions + DataLog
- Dashboard affiliate panel: D4+

### Note quan trọng
- AdminApp.jsx là entry point thực tế, không phải AdminPage.jsx — đây là architecture drift chưa được document
- adminSummaryDb.js import path sai (../firebase → ../../firebase)
- rebuildRaceHealth trigger thiếu region → deploy nhầm us-central1
- firestore.rules cần deploy riêng sau hosting
---

## [D3 — Admin Dashboard v2 Full Redesign] — DONE 2026-05-31

### Vấn đề gặp phải
- Prop mismatch: `onJumpToRace` vs `onNavigateToRace` (AdminApp dùng `onNavigateToRace`)
- Build errors: `seedAdminConfig`, `loadAllAdminConfig`, `saveAdminConfig` bị drop khỏi adminSummaryDb.js khi rewrite
- `saveAdminConfig` thiếu `merge` param — AdminConfigTab gọi với 3 args
- Scroll bị block: root `minHeight:"100%"` không hoạt động trong parent `overflow:hidden`
- Grid overflow: table đẩy layout ra ngoài viewport
- Firestore rules `adminSummary`: `allow write: if false` block toàn bộ client-side writes → `appendActivityEntry` silent fail → Activity Stream chỉ có 1 entry
- `RaceCalendar` dùng `handleWidgetNav` trực tiếp trong closure → `is not defined` error (module-level component không access được function trong component scope)
- `AdminDashboardTab` conditional render → unmount khi tab switch → `onNavigateToRace` callback race condition
- `MilestoneRow` dùng `useState` cho hover nhưng là module-level function
- Geography hiện `??` do `countryCode` null trên eventDocs chưa được rebuild

### Giải pháp
- `firestore.rules`: split rule — `raceHealth` block CF-only, `recentActivity` allow `isAdmin()`
- `AdminApp.jsx`: cả `AdminDashboardTab` + `AdminRacesTab` dùng `display:none` thay vì conditional render — tránh unmount/remount khi switch tab
- `RaceCalendar`: thêm `onRaceClick` prop, pass `handleWidgetNav` từ render
- `MilestoneRow`: bỏ `useState`, dùng `onMouseEnter/Leave` DOM trực tiếp
- `GeographyPanel`: `COUNTRY_NAMES` lookup (25 countries), badge style, filter empty countryCode
- `index.js` rebuildRaceHealth: thêm `countryCode`, `checkpoints`, `cutoffs`, `gpxTrack` vào missingFields
- Filter mutual exclusivity: phase/issues/missingField loại trừ nhau

### Implementation Notes — Files
- `AdminDashboardTab.jsx` v2.0 — full redesign
- `AdminConfigTab.jsx` — Dashboard widgets tab (11 widgets, Available Now / Planned sections)
- `adminSummaryDb.js` v2.0 — realtime subscriptions, seedAdminConfig, loadAllAdminConfig, saveAdminConfig(merge)
- `AdminSeedTab.jsx` — remove Admin Config card (logic moved to Config tab)
- `AdminApp.jsx` — display:none pattern cho Dashboard + Races tab
- `AdminRacesTab.jsx` — jumpToRace timing fix: onJumpHandled sau khi setPendingJump
- `firestore.rules` — adminSummary write rule fix
- `index.js` v2.7 — rebuildRaceHealth: countryCode + expanded missingFields

### Widgets implemented (configurable từ Config → Dashboard)
- `statCards` — 4 stat cards với sparkline + delta
- `pipelineBar` — stacked phase distribution bar
- `geography` — country bar chart với names + badges
- `userStats` — Total/Active30d/7d + country breakdown (realtime)
- `raceCalendar` — timeline by month, click-to-navigate
- `contributors` — top editors từ recentActivity ring buffer
- `gearRegistry` — donut chart by category + stats (realtime)
- `missingData` — dot heatmap per field, click-to-filter Race Health table
- `milestoneAlerts` — flat header, always open, overdue/upcoming summary, click-to-navigate
- `activityStream` — 2-col full-width, dot + action label design, relative time
- `affiliateStats` — placeholder D4+

### UX — Click-to-navigate
- Race Calendar card → jump sang Races tab + auto-select race + open drawer
- Milestone Alerts row → jump sang race
- Missing Data field → filter Race Health table by missingField + scroll + clear button
- Race Health table row → jump sang race (existed)

### Phase colors chuẩn (từ spec)
- Announced: `#6C8EEF` | Race Book: `#E0A24C` | GPX Track: `#57C9BE` | GPX Complete: `#9A7AE8`

### Lưu ý kiến trúc
- `AdminApp.jsx` display:none pattern: Dashboard + Races always mounted — performance trade-off nhưng cần thiết cho jumpToRace flow
- `filterMissingField` là filter độc lập với `filterPhase` và `filterIssues` — 3 loại trừ nhau
- `rebuildRaceHealth` cần touch 1 race sau deploy để rebuild với countryCode mới

---

## [D4 - Admin Import Hardening: Auth + Mode 2 Write Path] - DONE 2026-05-31
### Implementation Notes
- `extractRaceData` now requires a Firebase ID token and `import:write` admin permission before calling Anthropic.
- `AdminImportTab.jsx` sends the current Firebase ID token for Mode 1 race extraction and Mode 2 checkpoint image extraction.
- Mode 2 checkpoint import now uses `writeAiCheckpoints(...)`, preserving replace behavior, DataLog integration, and dataPhase handling.
- Import write actions are UI-gated: AI extraction requires `import:write`; commits require `import:write` + `races:write`.
- Static fake "Recent imports" data was removed and replaced with a clear import audit empty state.
- `AdminSeedTab.jsx` now gates seed/gear/migration writes behind `seed:write`.
- Seed v3 Dry Run is wired to `runSeedV3(..., { dryRun: true })`.
### Verification
- `node --check functions/index.js` PASS
- `npm.cmd run build` PASS
- `npm.cmd test` PASS - 6 files / 128 tests

---

## [D4 - Admin Seed Tab: Data Utilities + Export/Backup v1] - DONE 2026-06-01
### Implementation Notes
- Reframed Seed tab as Data Utilities for bootstrap/test data while real production race data is still being collected.
- Renamed Seed v3 UI to Mock Race Seed and clarified that it writes simulated registry data.
- Renamed Gear Registry card to Gear Registry Seed and clarified that it does not touch race data.
- Added Export / Backup v1 with local JSON downloads for race registry, gear registry, admin config, and pre-migration backup.
- Restore/import remains intentionally disabled; CSV template import remains future scope.
### Verification
- `npm.cmd run build` PASS
- `npm.cmd test` PASS - 6 files / 128 tests

---

## [D3 — Admin Dashboard v2.1 · Security + Aggregates + Widget Polish] — DONE 2026-05-31

### What was done
- `.gitignore`: ignore `*.env`, `serviceAccountKey.json`, nested service account keys, and archived `api.key` files.
- Removed tracked secret files: `serviceAccountKey.json`, `_code_backup/serviceAccountKey.json`, `docs_v2/_archive/api.key`.
- `functions/index.js`: added Firebase ID token + admin-role guard, secured `appendRecentActivity`, added `userStats` / `gearRegistry` aggregate triggers, and added admin-only `rebuildDashboardAggregates`.
- `adminSummaryDb.js`: added `dashboardState` subscription, widget config mirroring, merge-safe `saveAdminConfig`, and `rebuildDashboardAggregatesAdmin`.
- `AdminConfigTab.jsx`: added aggregate rebuild action and moved User Stats, Gear Registry, Race Calendar into Available Now.
- `AdminDashboardTab.jsx`: dashboard now reads `adminSummary/dashboardState` for aggregate-backed widgets; restored `RaceCalendar`; rendered User Stats, Race Calendar, and Gear Registry from aggregate docs.
- Gear Registry widget: replaced fixed-category assumptions with data-driven category listing and donut chart; total is the denominator; all categories render dynamically.
- Removed debug/dead-code residue from `AdminGearTab.jsx`, `AdminImportTab.jsx`, and empty `src/pages/RaceOutcomePanel.jsx`.

### Bugs encountered and fixed
- Firebase service account key and archived API key were tracked in repo -> removed from working tree and user revoked the exposed Firebase service account key in Google Cloud.
- `appendRecentActivity` was public CORS-only -> now requires Firebase ID token and `users/{uid}.role === "admin"`.
- Dashboard config drift between `adminConfig/dashboardWidgets` and `adminSummary/dashboardState` -> save/rebuild now mirror widget config into `dashboardState`.
- `RaceCalendar is not defined` runtime crash after cleanup -> restored module-level `RaceCalendar` component and kept click navigation intact.
- User Stats and Gear Registry toggles were enabled but did not show -> Dashboard now consumes aggregate `dashboardState` data instead of raw collection scans.
- Race Calendar was blocked in Config -> moved to available widgets after confirming aggregate-safe rendering.
- Gear Registry donut showed a dark gap and missed categories -> removed category cap/Other logic; chart now uses all categories.
- Gear Registry category list spacing was visually tight -> adjusted list/divider spacing for better card balance.

### Decisions made during implementation
- `adminSummary/dashboardState` is the dashboard aggregate/config mirror doc.
- Dashboard widgets must not scan raw `users` or `gearItems`; they consume aggregate docs only.
- `Rebuild Aggregates` is an admin-only HTTP function protected by Firebase Auth and Firestore admin role.
- Gear Registry chart is data-driven: no fixed category count, no hardcoded maximum, no assumption that 8 categories is final.

### Verification
- `node --check functions/index.js`: pass.
- `npm.cmd test`: pass — 6 files / 128 tests.
- `npm.cmd run build`: pass.
- User deployed functions/hosting and confirmed Dashboard, Config, User Stats, Gear Registry, and Race Calendar are working.

### Notes for next sprint
- If the repository was pushed before secret removal, purge git history or rotate any affected downstream credentials.
- Bundle chunk-size warning still exists; handle later with route-level code splitting.
- Affiliate Stats still needs real aggregate docs before enabling.

---

## [D4 — Config Tab UX Safety + Validation] — DONE 2026-05-31

### What was done
- `AdminConfigTab.jsx`: added dirty-state tracking per Config sub-tab.
- Added unsaved-change guard when switching Config sub-tabs and browser refresh/close guard via `beforeunload`.
- Added `Reset` action and disabled save when there are no changes.
- General tab now initializes from safe defaults when `adminConfig/system` is missing instead of staying in Loading state.
- Milestones tab now initializes from default templates when `adminConfig/milestones` is missing instead of staying in Loading state.
- Dashboard tab now re-syncs local form state when Firestore config changes.
- Added validation for General thresholds and Milestone templates.
- `adminSummaryDb.js`: `seedAdminConfig()` now preserves existing config docs and seeds only missing docs.
- `CURRENT_SPRINT.md`: logged Config Tab UX Safety + Validation as DONE.

### Bugs / risks fixed
- Partial config docs could leave individual tabs stuck in Loading.
- Admin could switch Config sub-tabs and silently lose unsaved local edits.
- Save button was active even when nothing changed.
- Seed action could overwrite existing config docs during partial-config recovery.
- Milestone templates accepted invalid days, invalid ids, duplicate phases, and invalid priorities.

### Verification
- `node --check functions/index.js`: pass.
- `npm.cmd run build`: pass.
- `npm.cmd test`: pass — 6 files / 128 tests.

### Next
- Permissions tab: role schema + staff assignment + server/client enforcement.
- DataLog tab: feature-level log config and `appendDataLog` consumption.

---

## [D4 — Config Permissions · Role Schema + Staff Assignment] — DONE 2026-05-31

### What was done
- `AdminConfigTab.jsx`: unlocked Permissions sub-tab for admins with `config: write`.
- Added default role schema: `admin`, `race_data`, `marketing`, `partner_rel`, `viewer`.
- Added role permission matrix for `dashboard`, `races`, `gear`, `users`, `import`, `seed`, `config`, `activity`.
- Added staff assignment UI that updates `users/{uid}.role` and stores a staff snapshot in `adminConfig/permissions.staff`.
- `seedAdminConfig()`: now seeds missing `adminConfig/permissions` without overwriting existing config.
- `useAdminGuard.js`: now loads `adminConfig/permissions`, exposes `role`, `permissions`, and `can(area, level)`.
- `AdminApp.jsx`: filters top-level tabs by role permissions and shows staff role badge for non-admin staff.
- `AdminUsersTab.jsx`: disables role mutation for users without `users: write`.
- `functions/index.js`: Cloud Function auth guard now checks role permissions, not only `role === "admin"`.
- `firestore.rules`: added `hasPermission(area, level)` and enforced role-based writes for races, gear, users, dashboard summary, activity, and config reads.

### Security fixes
- Closed role escalation path: users can no longer update their own `role` field.
- `adminConfig` writes remain admin-only; staff roles can read config only when their role grants it.
- `appendRecentActivity` now accepts any role with `activity: write`.
- `rebuildDashboardAggregates` now requires `dashboard: write`.

### Verification
- `node --check functions/index.js`: pass.
- `npm.cmd run build`: pass.
- `npm.cmd test`: pass — 6 files / 128 tests.

### Limitation
- Firebase CLI is not installed locally, so `firestore.rules` syntax was reviewed manually but not validated by CLI in this session.

### Next
- DataLog Config tab: feature-level log policy + `appendDataLog` consumption.

---

## [D4 — DataLog Actor Tracking Fix] — DONE 2026-05-31

### What was done
- `adminDb.js`: `appendDataLog()` now resolves actor from `auth.currentUser.email || displayName || uid`.
- `adminDb.js`: `appendActivityEntry()` receives the same resolved actor, so Dashboard Activity Stream and Contributors use the actual editor.
- `AdminRacesTab.jsx`: removed hardcoded `by: "admin"` from manual note logging.
- `firestore.rules`: `adminSummary/recentActivity` write now requires `activity: write`; `adminSummary/dashboardState` remains `dashboard: write`.

### Bug fixed
- Staff role edits worked, but dataLog/recentActivity still showed `admin`, so Contributors could not attribute work to `race_data` users.
- Role `race_data` had `activity: write`, but recentActivity writes were still gated by `dashboard: write`.

### Verification
- `npm.cmd run build`: pass.
- `npm.cmd test`: pass — 6 files / 128 tests.

### Deploy note
- Requires deploy of hosting and firestore rules. Existing old Activity Stream entries remain `admin`; new edits after deploy should show the signed-in account.

---

## [D4 — Dashboard Activity Stream Timestamp + Mojibake Cleanup] — DONE 2026-05-31

### What was done
- `AdminDashboardTab.jsx`: Activity Stream timestamps now show full local timestamp as `YYYY-MM-DD HH:mm`.
- Replaced Activity Stream field/actor separators with ASCII `-` so admin logs do not render mojibake.
- Cleaned visible mojibake glyphs in Dashboard status, milestone alerts, filters, table fallbacks, and widget descriptions.
- `CURRENT_SPRINT.md`: logged Activity Stream timestamp + actor UI polish as DONE.

### Bug fixed
- Activity Stream showed timestamps without year and rendered the separator as `·`, making audit logs unclear.
- Some Dashboard UI glyphs rendered as mojibake in production.

### Verification
- `node --check functions/index.js`: pass.
- `npm.cmd run build`: pass.
- `npm.cmd test`: pass — 6 files / 128 tests.

---

## [D4 — Admin Import Mode 1: Country + Edition Schema] — DONE 2026-06-01

### What was done
- `extractRaceData` race prompt now asks for `raceEvent.countryCode`, `raceEvent.countryName`, `edition.eventStartDate`, and `edition.eventEndDate`.
- Prompt now explicitly maps China/Great Wall to `CN` and warns not to use `CH` for China.
- Mode 1 import now normalizes the Cloud Function result before Firestore write:
  - maps country names/codes against existing `countries` docs,
  - prioritizes strong text aliases such as `China` / `Great Wall` before trusting an AI-returned two-letter code,
  - writes `event.countryCode` when resolved,
  - creates a minimal known country doc when needed, so Atlas continent grouping works,
  - converts old `edition.currentRaceDate` into schema field `edition.eventStartDate`,
  - creates stable `edition.id` and race IDs from normalized slugs.
- This fixes new Mode 1 imports where the event appeared without country/continent grouping and the edition was not visible in Race tab because it lacked `eventStartDate`.

### Notes
- Continent remains derived through `countries/{countryCode}.continentId`; Mode 1 does not directly write continent docs.
- Unknown countries should be handled later by the dedicated Registry/country management flow.

---

## [D4 - Admin Import Mode 1: Country Registry Source] - DONE 2026-06-01

### What was done
- `AdminImportTab.jsx`: removed the hardcoded `KNOWN_COUNTRIES` fallback from Mode 1 import normalization.
- `AdminImportTab.jsx`: removed the hardcoded country alias list from `buildCountryMatcher()`.
- Country resolution now uses the Firestore `countries` registry only, including optional `aliases` from country docs for future Registry-managed matching.
- AI-returned `countryCode` and `continentId` are stripped from the raw event payload unless `countryCode` is resolved against the registry, so Mode 1 cannot silently create unregistered country metadata.

### Bugs encountered and fixed
- Bug: 2-letter country codes could be substring-matched inside country names after removing aliases, e.g. `CH` inside `China`.
- Fix: 2-letter keys now require exact match; fuzzy contains matching applies only to keys longer than 2 characters.

### Decisions made during implementation
- Decision: countries collection is the only source of truth for Mode 1 country metadata.
- Decision: unknown countries should not be auto-created by Import Mode 1; they belong in the dedicated Registry flow.

### Notes for next sprint
- Registry tab should support country aliases, e.g. event-specific hints such as "Great Wall" -> `CN`, without reintroducing Import-tab hardcode.
- If an imported event lacks a country after this change, add or update the country/alias in Registry first, then re-import or edit the event.

### Verification
- `npm.cmd run build`: pass.
- `npm.cmd test`: pass - 6 files / 128 tests.

---

## [D4 - Import Country Matcher + Registry Sort] - DONE 2026-06-01

### What was done
- `AdminImportTab.jsx`: country matcher now uses phrase-boundary matching instead of raw substring matching.
- `AdminConfigTab.jsx`: Countries table headers `Code` and `Country` are sortable ascending/descending.

### Bugs encountered and fixed
- Bug: MUT text matched `India` because `Indian Ocean` contains the substring `india`.
- Fix: country names and aliases must match as full phrases/word boundaries, so `South Africa` matches but `India` does not match `Indian`.

### Verification
- `npm.cmd run build`: pass.
- `npm.cmd test`: pass - 6 files / 128 tests.

---

## [D4 - Admin Responsive Overflow Fix] - DONE 2026-06-01

### What was done
- `AdminApp.jsx`: topbar now scrolls horizontally instead of clipping nav/actions on narrow browser widths.
- `AdminDashboardTab.jsx`: dynamic widget rows now use `minmax(0, 1fr)` so cards can shrink inside the grid.
- `AdminDashboardTab.jsx`: Milestone Alerts card now has `minWidth: 0` and hidden overflow to prevent row overflow.
- `AdminConfigTab.jsx`: Registry layout and table columns were tightened for narrower browser widths.
- `AdminConfigTab.jsx`: Registry search/filter controls can wrap instead of forcing the editor panel to overlap.

### Bugs encountered and fixed
- Bug: Config -> Registry Geography Database overlapped the editor panel when the browser width was narrowed.
- Bug: Dashboard Milestone Alerts card could push outside the row.
- Bug: Admin top menu clipped Sign Out / App actions at narrower widths.

### Verification
- `npm.cmd run build`: pass.
- `npm.cmd test`: pass - 6 files / 128 tests.

---

## [D4 - Checkpoint Writes Refresh Race Health] - DONE 2026-06-01

### What was done
- `adminDb.js`: added `touchRaceDataQuality()` to update parent race metadata after checkpoint changes.
- `saveCheckpointAdmin()` now touches the parent race after a checkpoint save.
- `deleteCheckpointAdmin()` now touches the parent race after a checkpoint delete.
- `batchSaveCheckpoints()` now touches the parent race after batch checkpoint writes/replacements.
- `enrichCheckpointsWithGpx()` now touches the parent race after GPX station enrichment.
- `writeAiCheckpoints()` now includes checkpoint/data-quality touch fields in its existing parent race update, avoiding a duplicate raceHealth trigger.

### Bug fixed
- Bug: `adminSummary/raceHealth` rebuilds from race doc writes, but checkpoint count/cutoff completeness depends on checkpoint subcollections. Checkpoint-only writes could leave Dashboard Missing Data and Milestone issue counts stale.
- Fix: every checkpoint write path now updates parent race metadata (`checkpointUpdatedAt`, `dataQualityUpdatedAt`, `dataQualityTouchReason`) so the existing `rebuildRaceHealth` race-doc trigger runs.

### Verification
- `npm.cmd run build`: pass.
- `npm.cmd test`: pass - 6 files / 128 tests.

---

## [D4 - Race Upsert Preserves GPX] - DONE 2026-06-01

### What was done
- `adminDb.js`: split race writes into `createRaceAdmin()`, `updateRaceAdmin()`, and `upsertRaceAdmin()`.
- `createRaceAdmin()` is now the only path that applies nullable GPX/default computed fields to a new race doc.
- `updateRaceAdmin()` only writes the provided patch and never re-applies GPX defaults.
- `saveRaceAdmin()` remains backward-compatible but now delegates to `upsertRaceAdmin()`.
- `writeAiImport()` now uses `upsertRaceAdmin()` for imported races, so Mode 1 re-imports do not wipe existing GPX data.

### Bug fixed
- Bug: `saveRaceAdmin()` always merged GPX nullable defaults before data, so updating or re-importing an existing race could reset `gpxDistanceKm`, `gpxElevationGain`, `elevationProfile`, and related GPX metadata to `null`.
- Fix: defaults are create-only; existing race updates preserve computed/imported GPX fields unless the caller explicitly patches those fields.

### Verification
- `npm.cmd run build`: pass.
- `npm.cmd test`: pass - 6 files / 128 tests.

---

## [D4 - Admin Responsive Overflow Fix v3] - DONE 2026-06-01

### What was done
- `AdminApp.jsx`: tightened topbar spacing further for smartphone landscape widths.
- `AdminApp.jsx`: shortened the top navigation label from `Gear Registry` to `Gear`.
- `AdminConfigTab.jsx`: narrowed the Config side nav below 980px and constrained the right content with `minWidth: 0` plus hidden horizontal overflow.
- `AdminSeedTab.jsx`: changed Data Utilities stat tiles and utility cards from fixed column counts to responsive `auto-fit/minmax` grids.
- `AdminSeedTab.jsx`: allowed action button rows to wrap and constrained export buttons inside their card.

### Bugs encountered and fixed
- Bug: Data Utilities still forced a four-column card grid and six-column stat row, creating horizontal overflow inside Config on narrow browser widths.
- Bug: Admin topbar still spent too much width on label spacing and the `Gear Registry` label.

### Verification
- `npm.cmd run build`: pass.
- `npm.cmd test`: pass - 6 files / 128 tests.

---

## [D4 - Admin Responsive Overflow Fix v2] - DONE 2026-06-01

### What was done
- `AdminApp.jsx`: moved Admin role badge below the ZenX logo to reduce topbar width.
- `AdminApp.jsx`: removed Seed from top navigation; Seed/Data Utilities now lives under Config.
- `AdminApp.jsx`: changed Sign Out to an icon-only action and tightened nav spacing.
- `AdminConfigTab.jsx`: added Config -> Data Utilities tab that renders the existing Seed/Data Utilities screen.
- `AdminConfigTab.jsx`: Registry now switches to a single-column stacked layout below 1180px viewport width, preventing editor/database overlap.
- `AdminConfigTab.jsx`: Config side nav narrows below 980px.

### Bugs encountered and fixed
- Bug: topbar horizontal scrollbar still appeared on narrowed browser widths.
- Bug: Config -> Registry right editor could still overlap Geography Database at tablet/phone landscape widths.

### Verification
- `npm.cmd run build`: pass.
- `npm.cmd test`: pass - 6 files / 128 tests.
- `npm.cmd test`: pass - 6 files / 128 tests.

---

## [D4 - Config Registry: Geography Source of Truth] - DONE 2026-06-01

### What was done
- `AdminConfigTab.jsx`: unlocked Config -> Registry and added Geography Database management.
- Added CRUD UI for continents with `id`, `name`, `nameEn`, and display `order`.
- Added CRUD UI for countries with ISO alpha-2 `code`, `name`, `nameEn`, `continentId`, and comma-separated `aliases`.
- Added "Seed Geography Baseline" to merge-write baseline continents and current race-market countries, including `CN` aliases for Great Wall and `CH` for Switzerland.
- `adminDb.js`: added `deleteContinentAdmin()` and `deleteCountryAdmin()`.
- `AdminImportTab.jsx`: Mode 1 now sends the Firestore country registry to `extractRaceData` as `knownCountries`.
- `functions/index.js`: race extraction prompt now uses `knownCountries` as the country source of truth and instructs AI to return only registry codes or `null`.
- `AdminRacesTab.jsx`: quick country add/edit now writes uppercase ISO country codes and supports aliases, keeping it compatible with Registry data.

### Bugs encountered and fixed
- Bug: Import Mode 1 previously depended on hardcoded country hints in the prompt and in client normalization.
- Fix: Country extraction now uses the editable Firestore registry as bounded context, then client-side normalization validates the AI result against the same registry before writing.
- Bug: Races tab quick country modal saved lowercase country document IDs.
- Fix: quick country save now normalizes to uppercase ISO alpha-2 codes.

### Decisions made during implementation
- Decision: Config -> Registry is the correct home for Continent/Country/Country Code because it is global, finite, and shared by Admin Races and Import.
- Decision: Races tab remains a consumer with a quick add path, but the main management surface is Config -> Registry.
- Decision: `aliases` belong on country docs so event-specific hints like "Great Wall" can guide AI without reintroducing Import-tab hardcode.

### Notes for next sprint
- Registry can later expand to Series management and Import Profiles in the same Config area.
- If country data changes, update Registry first; Mode 1 import will automatically use the updated bounded country list.
- MUT test showed country did not resolve because `ZA` was not in the baseline registry; baseline now includes South Africa and broader trail-market countries.
- Mode 1 client normalization now also checks `raceEvent.characterNotes` and confidence notes, so country names extracted into event descriptions can still resolve against Registry.

### Verification
- `node --check functions/index.js`: pass.
- `npm.cmd run build`: pass.
- `npm.cmd test`: pass - 6 files / 128 tests.

---

## [D4 - Config Registry: UX Polish] - DONE 2026-06-01

### What was done
- `AdminConfigTab.jsx`: moved Registry database view to the primary left area and made editors a sticky right-side panel.
- Added country search by code, country name, continent, and aliases.
- Added continent filter and visible result count for the country table.
- Country table now has bounded scroll so long registry lists do not push the entire page.
- Delete actions were toned down visually to reduce accidental-destructive emphasis.
- Registry baseline now uses `north_america` and `south_america` instead of adding a duplicate `americas` continent.
- Continents list is now a clear table with Code, Full name, and Countries columns.
- Registry sidebar is more compact: intro, baseline seed, and a Continent/Country editor switch; only the active editor is shown.

### Bugs encountered and fixed
- Bug: baseline geography could create `americas` while existing seed data already had `north_america` and `south_america`.
- Fix: baseline now aligns to the existing continent taxonomy and maps Americas countries to North/South America.

### Decisions made during implementation
- Registry is a data-management screen, so the searchable dataset should be primary; edit forms should support the selected row instead of dominating the layout.

### Verification
- `npm.cmd run build`: pass.


---

## [D3 — Checklist Tab Audit & Fix] — DONE 2026-06-01
### Vấn đề gặp phải
- BTC badge không hiện do `_source === "template"` ≠ `"registry"`
- `+TIME` badge hardcoded tiếng Anh, không i18n
- `useEffect` checklist thiếu `lang` trong deps
- Dead import `SectionLabel`
- `_penalty` normalize không handle underscore separator
### Giải pháp
- Surgical str_replace, 1 file duy nhất
### Implementation Notes
- Files bị ảnh hưởng: `ChecklistPage.jsx`
- Bug critical: `"template"` là tàn dư D3-F1b, chưa update khi migrate sang registry pattern

---

## [D3 — Checklist Gear Pipeline Fix] — DONE 2026-06-01
### Vấn đề gặp phải
- `mandatoryGear/recommendedGear` từ `_snapshot` chỉ là raw refs `{itemId, penaltyType}`
- `checklistEngine.normalizeRegistryGearItems()` cần enriched objects có `nameEn/category/priority`
- Bước join với `gearItems` catalog hoàn toàn thiếu → 0 registry items hiện trong checklist
- `_snapshot` không bao giờ chứa `mandatoryGear` — chỉ lưu scalar fields
### Giải pháp
- `raceRegistryDb.js`: thêm `loadEnrichedGearItems()` — 1 Firestore read, join in-memory
- `RacePage.jsx`: `loadCheckpointsForRace()` gọi enrich + đọc gear từ `regRace` (không phải `_snapshot`)
### Implementation Notes
- Files: `raceRegistryDb.js`, `RacePage.jsx`
- `loadEnrichedGearItems` là DB-layer function — đúng kiến trúc
- Fallback graceful nếu enrich fail → engine-only mode

---

## [D3 — Checklist 3-Tab Model + nameEn Fix] — DONE 2026-06-01
### Vấn đề gặp phải
- Item labels vẫn hiện `itemId` thô: `gearItemRegistry.js` dùng `name:` nhưng engine đọc `nameEn:`
- Tab model 2-tab (Gear/Nutrition) không phản ánh mental model runner
- `normalizeRegistryGearItems()` bị skip hoàn toàn trong pipeline
### Giải pháp
- `gearItemRegistry.js` v3.0: rename tất cả `name:` → `nameEn:` (48 items), re-seed
- `ChecklistPage.jsx`: 3-tab model MANDATORY | RACE PACK | NUTRITION
- Default tab → MANDATORY; RACE PACK tab màu cam; NUTRITION tab màu teal
- `normalizeRegistryGearItems()` được gọi đúng trước `computeChecklist()`
### Implementation Notes
- Files: `gearItemRegistry.js`, `ChecklistPage.jsx`
- `CATEGORY_HEADER_COLOR` map: DSQ=đỏ, Time=cam, Weather=indigo

---

## [D3 — Checklist 2-Source Architecture] — DONE 2026-06-01
### Vấn đề gặp phải
- BTC mandatory và BTC recommended không được phân biệt với ZenX engine items
- `recommendedGear: [itemId]` flat array, không có `officialNote`, không có source clarity
- Admin không thể paste official note từ race org document
- Drawer đóng khi click ngoài → mất gear changes chưa save
### Giải pháp — Mental model 2 sources, 4 buckets
- **Source 1 BTC**: mandatory (DSQ/Time/Weather) + recommended — tất cả từ race org
- **Source 2 ZenX**: engine-computed items — không lưu Firestore, compute at runtime
### Implementation Notes
- Files: `adminDb.js`, `AdminRacesTab.jsx`, `ChecklistPage.jsx`, `checklistEngine.js`
- **Schema upgrade**: `mandatoryGear [{itemId, penaltyType, condition, officialNote, officialNoteVi}]`
  `recommendedGear [{itemId, officialNote, officialNoteVi}]` — backward compatible với legacy strings
- **4 buckets MANDATORY tab**: `btc_dsq` | `btc_time` | `btc_weather` | `btc_rec`
- **officialNote** hiện dưới item label với border teal — trực tiếp từ tài liệu BTC
- **condition**: `null` = always | `"weather"` = BTC kích hoạt khi thời tiết xấu
- **Auto-save gear**: `useEffect` debounce 800ms → `updateRaceGear()` Firestore mỗi khi gear thay đổi
  Status indicator: "Saving gear…" → "✓ Gear saved" (tự ẩn 2s) → "⚠ Gear save failed"
- **GearEditor**: condition selector (Always/⚡ Weather), `✎` note button expand inline
- **OfficialNote textarea**: background `#0D1117`, text `#E8F2EE` — readable dark theme
- **Engine dedup**: `registryCoversFn()` — function-based check (survival, headlamp, whistle, first_aid, phone, rain, running_pack). Nếu registry có `survival_blanket` → engine không generate `emergency_blanket`

---

## [D3 — gearItemRegistry v4.0 — 58 items] — DONE 2026-06-01
### Vấn đề gặp phải
- 10 items missing từ UTMB/MUT/Kosci mandatory lists
- Condition `"weather_hot"/"weather_cold"` nên là unified `"weather"`
- Sunglasses/protective_eyewear là 2 items tách biệt (UTMB Additional List items 4 và 5)
### Implementation Notes
- Files: `gearItemRegistry.js` v4.0 (58 items, was 48)
- 10 items mới: `long_leg_trousers`, `warm_layer_2nd`, `warm_layer_3rd`, `spare_warm_clothing`,
  `saharan_cap`, `neck_gaiter_extra`, `cap_running`, `protective_eyewear`, `knife_scissors`, `repair_kit`
- Condition unified: `"weather_hot"/"weather_cold"` → `"weather"` toàn bộ
- Cần re-seed Gear Registry sau deploy
### Lưu ý
- Sau re-seed: Admin update UTMB mandatory list — đổi `gloves` → `warm_gloves`,
  thêm `long_leg_trousers` + `cap_running`, set condition "⚡ Weather" cho weather-conditional items
- Điền officialNote từ MUT Runner Guide và UTMB official docs cho items quan trọng


---

### D3 checklist tab audit and fix
- Checklist Tab Audit & Fix (5 bugs)
- Checklist Gear Pipeline Fix (loadEnrichedGearItems)
- Checklist 3-Tab Model + nameEn Fix
- Checklist 2-Source Architecture (schema + 4 buckets + auto-save)
- gearItemRegistry v4.0 — 58 items

---

## [D3 — Checklist Tab UI Polish] — DONE 2026-06-01
### Vấn đề gặp phải
- Note không hiển thị: raceRegistryDb.loadEnrichedGearItems() drop condition/officialNote/officialNoteVi
- Weather count = 0: condition:"weather" bị short-circuit bởi _penalty:"dsq" trong bucket routing
- tagSource() không encode condition → downstream mất field
- Filter CRITICAL/HIGH không có nghĩa với checklist mental model
- "1 pcs" thừa, ALL CAPS nặng, filled badge boxes cồng kềnh
- TemplateBanner duplicate thông tin race name
- CategorySection không auto-open khi filter thay đổi

### Giải pháp
- raceRegistryDb.js: forward condition/officialNote/officialNoteVi từ race ref
- tagSource(): encode condition:"weather" → _penalty:"weather_cond" tại nguồn
- isWeather check _penalty only, weather_cond takes priority over DSQ/Time bucket
- Filter: ALL / BASIC KIT / WEATHER KIT (mandatory) | ALL / ESSENTIAL / OPTIONAL (race pack)
- Sentence case labels, inline plain-text tags right-aligned, no filled boxes
- TemplateBanner: return null hoàn toàn
- key={cat-priorityFilter} force remount CategorySection khi filter đổi → auto-open

### Files bị ảnh hưởng
- ChecklistPage.jsx (primary)
- raceRegistryDb.js (gear enrichment fix)

---

# PHASE D4-INT — Device & Strava Integration 🔲 PLANNED (Architecture LOCKED 2026-06-02)

> Strategy: **device-first** (Garmin/COROS primary). Strava = bootstrap pipeline + fallback.
> Canonical priority: `garmin > coros > suunto > strava`. AI/ML firewall: Strava luôn `aiAllowed:false`.
> Full decisions + schema: PROGRESS_CLAUDE.md → entry "[D4-INT … Architecture & Compliance Decisions]".

| Module | Status | Notes |
|--------|--------|-------|
| D4-INT-S1: Strava OAuth Connect | ✅ DONE 06-03, mở khoá S2| stravaOAuthCallback CF, token schema (CF-only) + rules, Connect/Disconnect UI. **Blocked: prereqs** |
| D4-INT-S2: Activity Sync + Dedup | ✅ DONE 06-03 | stravaSync CF, providerPolicy.js, dedupeKey/duplicateOf, write trainingDb |
| D4-INT-S3: Replace manual-log UX | 🔲 PLANNED | TrainingPage đọc synced; manual = fallback; syncEnabled toggle |
| D4-INT-S4: FIT Parser + Device Adapters | 🔲 PLANNED | fitParser.js → Garmin → COROS; Webhooks. Garmin = recommended path |


## [D4-INT-S1 — Strava OAuth Connect] — DONE 2026-06-03
### Vấn đề gặp phải
- App không có /settings route → dùng tab navigation setTab("profile")
- t() là object không phải function → t.integrations.strava.key
- Client Secret cũ (pre-rotate) trong Secret Manager → token exchange 401
- Hosting rewrite phải deploy trước khi callback hoạt động
### Giải pháp đã chọn
- Server-side nonce (stravaOAuthState/{nonce}, TTL 10 phút) chống CSRF
- Hosting rewrite /strava/callback → stravaOAuthCallback (trước catch-all **)
- CF redirect về /?strava=... ; Dashboard useEffect detect param → setTab("profile")
### Implementation Notes
- Files: functions/index.js, integrationDb.js (NEW), StravaConnect.jsx (NEW),
  Dashboard.jsx, firestore.rules, firebase.json, en.js, vi.js
- stravaTokens/{uid}: rules if false (CF-only)
- users/{uid}/integrations/strava: owner read, chỉ update syncEnabled
- Disconnect: deauthorize best-effort → xóa token → flip flags, giữ history
### Lưu ý cho S2
- Sync sẽ ghi lastSyncAt/syncCursor vào integration doc
- aiAllowed:false gắn per-activity qua providerPolicy.js
- Node.js 20 deprecated 30/04/2026 → nâng nodejs22 trước 30/10/2026

---

## [D4-INT-S2 — Activity Sync + Dedup] — ✅ DONE 2026-06-03

### Implementation Notes
- Files: providerPolicy.js (NEW), activityTransform.js (NEW), stravaSync CF (inline trong index.js), StravaConnect.jsx (S2 rewrite — nhận prop uid, dùng shared db/auth), integrationDb.js additions, firestore.rules (activities), en.js/vi.js
- Bug trail quan trọng cho S3: StravaConnect phải nhận prop uid (không phải user), import db/auth từ ../firebase (không getFirestore()); CF connect tên là stravaConnectStart trả authorizeUrl
dedupeKey: YYYYMMDD_HHMM_<dist×0.1>; Strava cadence ×2; aiAllowed:false ở transform layer
- Verified: 400 activities synced thành công, listener real-time OK
- Strava cadence × 2 (one-foot → steps/min)
- MAX_PAGES=5 per CF call, hasMore flag for progressive sync
- aiAllowed:false guaranteed at transform layer, not caller
### Lưu ý cho S3
- getActivities() available in integrationDb — TrainingPage reads from here
- syncEnabled toggle already in StravaConnect, just needs TrainingPage to respect it
- Composite indexes must be deployed before TrainingPage queries activities

---

## [D4-INT-S3 — Replace Manual-Log UX] — DONE 2026-06-03
 
### Vấn đề gặp phải
- Sprint brief gốc dùng `aiAllowedDev: true` + `import.meta.env.DEV` để bypass Strava AI firewall → vi phạm chính kiến trúc đã LOCKED (Strava luôn `aiAllowed:false`) và tạo prod data pollution (dev writes vào prod Firestore → `_features` từ Strava vào signal pipeline)
- `integrationDb.js` (S2 final) có duplicate import (`doc`, `getDoc` khai báo 2 lần) → build error
- Dynamic import `await import("./activityTransform.js")` trong `writeActivityBatch` — path sai, Vite không resolve được → production build lỗi
- `useRef` sử dụng trong TrainingPage nhưng không có trong React import → runtime crash
### Giải pháp đã chọn
Architecture mới tách rõ 3 tầng:
```
activities/{id}         provider raw, aiAllowed:false, display only
      ↓  activityToSessionSignal()
sessionSignals/{id}     ZenX-native, aiAllowed:true, AI-eligible
      ↓  aggregateWeekFromSessionSignals()
weeklySignals/{weekId}  _features → Signal Engine → Prediction → AI Coach
```
- `sessionSignals` không copy Strava data — là ZenX domain object được transform từ activity (infer surface/night, drop provenance, aiAllowed:true)
- Firewall vẫn tuyệt đối: Strava `aiAllowed:false` ở mọi nơi, không có `aiAllowedDev` flag
- `buildSessionContext()` pure formatter → CoachPage enriches system prompt với 28-day session granularity trước khi gọi CF (CF không đổi)
### Implementation Notes
 
**Files bị ảnh hưởng:**
- `src/lib/integrations/activityTransform.js` — thêm `activityToSessionSignal()`, `activityToSessionSignals()`, `buildSessionContext()`; private helpers: `inferSurface()`, `inferNight()`, `deriveSource()`, `isoWeekIdFromLocal()`
- `src/lib/db/integrationDb.js` — fix duplicate import; remove dynamic import (path bug); thêm `getActivitiesForDisplay()`, `writeSessionSignals()` (idempotent, 60-day window), `getSessionSignalsRecent()`
- `src/lib/db/trainingDb.js` — thêm `aggregateWeekFromSessionSignals()`, `writeWeeklySignalsFromSessionSignals()` (merge rule: manualOverride:true → skip)
- `src/pages/TrainingPage.jsx` — Activity History section + filter pills 7D/4W/ALL (default 7D); backfill logic `useRef` guard (1 lần/session, 60 ngày); WeekCard i=0 defaultExpanded; MANUAL SESSIONS section; source badge
- `src/pages/CoachPage.jsx` — +2 imports; `Promise.all` thêm `getSessionSignalsRecent(db, uid, 28)`; `buildSystem` + `buildPlanSystem` thêm RECENT TRAINING SESSIONS block
- `src/lib/i18n/en.js` + `vi.js` — 6 strings mới: activityHistory, noActivities, connectToSync, sourceBadgeDisplay, activityBackfill, manualSessionsLabel
- `firestore.rules` — thêm `sessionSignals/{signalId}` rule trong `users/{userId}` block
- `firestore.indexes.json` — thêm composite index `activities: duplicateOf ASC + startDate DESC`
**Logic quan trọng:**
- `activityToSessionSignal`: docId = `derivedFromId` = activity.id → idempotent write tuyệt đối
- `writeSessionSignals`: chỉ process 60 ngày gần nhất để limit write volume; batch 400 ops
- `aggregateWeekFromSessionSignals`: fields fueling/strength/gelRatio → neutral defaults (0/false/50); không invent data
- `writeWeeklySignalsFromSessionSignals`: merge:true → preserve sleepHours/stressLevel từ manual form
- `buildSessionContext`: group by weekId, weekly summary + up to 7 session rows/week; handles Firestore Timestamp, JS Date, ISO string
- TrainingPage backfill: rollup tất cả weekIds có trong 60-day window (max 8 tuần), không chỉ tuần hiện tại
- Activity History filter: client-side, no re-fetch; cutoff calc bằng timestamp comparison
**Edge cases:**
- Firestore index `activities/duplicateOf+startDate` cần build (~2 phút) trước khi query chạy được → catch `failed-precondition` + `"building"` message → silent warning, không crash
- `sessionSignals/date` single-field index: Firestore tự tạo khi query lần đầu
- HR display: `Math.round(act.avgHr)` vì Strava trả float
### Lưu ý cho S4 (FIT Parser + Device Adapters)
- `sessionSignals` collection đã sẵn sàng nhận Garmin/COROS data — chỉ cần thêm adapter trong `activityTransform.js`
- `CoachPage` đã wired, không cần thay đổi khi Garmin về
- `StravaConnect.handleSync()` nên gọi `writeSessionSignals` sau mỗi sync thành công (hiện chỉ chạy ở TrainingPage mount)
- Garmin activities sẽ có `aiAllowed:true` natively → không cần sessionSignal transform cho AI firewall, nhưng vẫn transform để chuẩn hoá schema (surface, nightHours inference)

---

## [D4-INT — Admin Integrations Tab] — DONE 2026-06-04
### Implementation Notes
- Files: `AdminConfigTab.jsx` — thêm `IntegrationsTab` component + entry trong CONFIG_TABS
- Firestore: `adminConfig/integrations` doc (self-contained, không qua loadAllAdminConfig)
- 4 provider cards: Garmin → COROS → Suunto → Strava (theo providerPolicy rank order)
- Mỗi card: rank badge, AI badge, phase, status, 2 checkboxes (credentialsConfigured + platformEnabled), dev portal link
- Toggle saves ngay lập tức via setDoc merge:true — no save bar
- Strava defaults: credentialsConfigured:true, platformEnabled:true
- `can("config","write")` gated — read-only nếu thiếu permission
- Firestore rule: `adminConfig/{docId}` đã cover sẵn — không cần thêm rule
### Lưu ý cho S4
- Khi Garmin/COROS approval về: check "Credentials configured" → toggle "Platform enabled" tại tab này
- S4 đọc `adminConfig/integrations` để quyết định show connect button cho user

## [D4-INT — Header Auto-sync + Provider Pill] — DONE 2026-06-04
### Implementation Notes
- Files: `Dashboard.jsx`, `LangToggle.jsx`
- Auto-sync flow: app mount → getDoc integrations/strava → nếu connected + syncEnabled + lastSyncAt > 15 phút → gọi stravaSync CF tự động
- `autoSyncedRef` guard: 1 lần/session, throttle 15 phút từ Firestore lastSyncAt
- `ProviderSyncPill` component: shows provider logo (18px circle) + spinning green ring khi syncing + pulse-out ring khi done
- `PROVIDER_LOGO` map: strava/garmin/coros — forward-compatible, chỉ thêm logo khi provider live
- Header cleanup: bỏ •ACTIVE pill (redundant), bỏ viền ☀ và VI/EN (ghost controls)
- Unify header pill borderRadius: 12 → 20, themeBtn border removed
- Strava logo: 22px → 18px, SVG icon 14px → 12px
- `fmtSyncAge()` helper: relative time display (just now / Xm ago / Xh ago)

---

## [D4 - Training Pipeline Fix] — DONE 2026-06-04
### Vấn đề gặp phải
- Week Log preview = 0 khi chỉ có Strava data (aggregate từ manual sessions only)
- Manual sessions không vào AI pipeline (trainingSessions ≠ activities collection)
- Save button disabled khi không có manual session — không thể save sleep/stress context
- History tab: 2 list riêng biệt cho cùng khái niệm "session lịch sử"
### Giải pháp đã chọn
- refreshPreview đọc từ sessionSignals (unified) → fallback manual
- addTrainingSession ghi song song: trainingSessions + activities/manual_<id> + sessionSignals/manual_<id>
- saveWeeklyContext() mới cho context-only save (sleep/stress) khi không có session
- History tab: unified list — synced compact + manual detailed, 1 section
- Session tab: context banner khi Run + Strava connected
- Admin: aiAllowedOverride toggle cho Strava (groundwork)
### Files bị ảnh hưởng
- activityTransform.js: manualActivityToActivity(), NON_DISTANCE_TYPES filter, manual enrichment fields
- trainingDb.js: addTrainingSession pipeline write, aggregateWeekFromSessionSignals (Strength support), saveWeeklyContext()
- TrainingPage.jsx: refreshPreview, doSaveWeek, History unified, Session banner
- AdminConfigTab.jsx: aiAllowedOverride toggle + INT_DEFAULTS
- en.js + vi.js: 3 strings mới
### Lưu ý cho D5
- Training Plan (planned vs actual loop) là module riêng — mở chat mới
- Strava aiAllowedOverride: CF stravaSync cần đọc adminConfig/integrations.strava.aiAllowedOverride trước khi write activities

---
---

## [D5 — Coach Plan × Training Loop] — DONE 2026-06-07

### Vấn đề gặp phải
- `coachPlans` chỉ lưu text blob (`type:"structured_plan"` nhưng không có structure) → loop planned vs actual bất khả thi
- Silent keyword auto-save trong `send()`: chỉ chạy khi user message chứa "kế hoạch"/"plan"/"tuần tới", lỗi bị nuốt, không có UI feedback → "lưu nhưng giờ không thấy nữa"
- `generatePlan()` bỏ qua hoàn toàn chat history → bridge Chat→Plan không tồn tại
- Không có active plan store → Training Plan không có gì để đọc
- Date +1 ngày trong sessionSignals: `activityTransform` dùng `startDateLocal` (no tz suffix) → CF/Node.js parse as UTC → +7h offset → evening runs hiện sai ngày
- `writeWeeklySignalsFromSessionSignals` skip khi `manualOverride:true` → weeklySignal đông cứng sau lần save đầu, không cập nhật khi Strava sync thêm activity
- Dashboard/Weekly Signal History hiển thị stale data (28.2km thay vì 38.2km) do đọc saved weeklySignal cũ
- Future plan days hiện "MISSED" sai (chưa đến ngày)
- Rest day không hiện activity nếu user có chạy hôm đó

### Giải pháp đã chọn
- `buildPlanSystem` yêu cầu AI output `<PLAN_JSON>` block cuối response; client parse + validate; graceful fallback nếu parse fail
- Xóa keyword auto-save; thêm explicit "Lưu thành Plan tuần" button (≥4 messages); `generatePlan()` inject last 6 chat messages làm context
- `coachPlans` schema mới: `planItems[]`, `weekTargets`, `status` (draft/active/archived), `source` (chat/plan_tab)
- `saveActivePlan()` + `getActivePlan()` trong trainingDb (no composite index — simple equality query)
- `planEngine.js` pure: `parsePlanItems`, `stripPlanJson`, `matchPlanToActuals` → adherence per-day + weekly summary
- Date fix: `activityTransform` dùng `activity.startDate` (UTC với Z suffix) → timezone-agnostic mọi environment
- `writeWeeklySignalsFromSessionSignals` không còn skip manualOverride: merge live activity metrics + preserve user sleep/stress context
- Dashboard: `liveWeekAgg` state → fetch live aggregate for current week → recompute features với saved context → hiển thị 38.2km đúng
- TrainingPage History tab: `useEffect` khi switch sang "history" → trigger `writeWeeklySignalsFromSessionSignals(currentWeekId)` → re-read
- planEngine `upcoming`/`today`/`missed` 3-state: future → upcoming, hôm nay chưa có activity → today (pulsing dot), qua ngày không có → missed
- Rest day + actuals → `status:"bonus"` (+ Xkm, màu teal)
- CoachPage: expandable PlanItemRow (target/actual detail, intensity badge)
- Dashboard: Today's Activity card từ active plan, 12-week chart, Y-axis km labels adaptive
- ZLoadChart: tickStep responsive (5/10/20/40/60 theo data range), YLABEL_W=18 tight
- Theme fix: hardcoded `#E8F2EE` → `var(--z-t1)` trong Today's Activity + WeekStat numbers

### Implementation Notes
**Files bị ảnh hưởng:**
- `src/lib/engines/planEngine.js` — **NEW**: parsePlanItems, stripPlanJson, matchPlanToActuals (upcoming/today/bonus/missed), getWeekMonday
- `src/lib/db/trainingDb.js` — +saveActivePlan, +getActivePlan, saveWeeklyContext (live re-agg), writeWeeklySignalsFromSessionSignals (merge even with manualOverride)
- `src/pages/CoachPage.jsx` — THIS WEEK tab, CHAT/PLAN tab, expandable PlanItemRow, Chat→Plan bridge, structured plan schema, upcoming/today/bonus colors, Interval → purple #9B6FD4
- `src/pages/Dashboard.jsx` — liveWeekAgg, Today's Activity card, 12-week chart, Y-axis labels, getActivePlan, theme fix var(--z-t1)
- `src/pages/TrainingPage.jsx` — Activity History date fix (startDate > startDateLocal), History tab refresh on switch, History excludes active plan
- `src/lib/integrations/activityTransform.js` — date fix: `dateSource = activity.startDate ?? startLocal`
- `src/lib/i18n/vi.js` + `en.js` — D5 strings: chatSavePlan, planActivate, planDays/planTypes objects, adherenceTitle, tabWeek, weekNoActivePlan, etc.
- `ZENX_ULTRA_MASTER.md` — BLOCK ENGINE dep: `depends on Signal + APF` → `depends on Signal only (APF optional)`; D5.x annotation
- `ZENX_CANONICAL_ROADMAP.md` — D5 ACTIVE module block; IDEA-08 promoted → D5.x Training Block Engine; backlog cleaned

**Logic quan trọng:**
- `<PLAN_JSON>` block: AI appends valid JSON at end of plan response; `stripPlanJson()` removes it for display; full response stored in Firestore for re-parsing
- `getActivePlan`: single `where("status","==","active")` + `limit(1)` — no orderBy → no composite index needed
- `matchPlanToActuals`: `todayMidnight.getTime() === dayDate.getTime()` → exact today comparison; rest + actuals → bonus (not counted in adherence denominator change)
- Date fix: `new Date(activity.startDate)` where startDate = "2026-06-01T12:00:00Z" → timezone-agnostic in CF (UTC) and browser (Vietnam) → always Jun 1

**Edge cases:**
- Parse fail on PLAN_JSON → `planItems: null`, plan saves as text-only, no loop matching until re-generate
- `getActivePlan` returns null → THIS WEEK tab shows "Generate Plan →" CTA
- `liveWeekAgg` async fetch race in Dashboard: renders with saved signal first, updates when live fetch resolves
- Rest day bonus không tính vào `plannedActiveCount` → adherence% unaffected
- `today` status chỉ đúng cho 1 ngày → dot pulse chỉ hiện đúng hôm nay

### Lưu ý cho D5.x (Training Block Engine)
- `blockEngine.js` — input: `weeklySignals` 4-week rolling; không cần APF (APF optional cho threshold calibration)
- Output: `currentBlock` = "Base" | "Build" | "Peak" | "Taper" | "Race" | "Recovery"
- Feed `currentBlock` vào Coach system prompt (block-aware recommendations)
- Schema export-ready cho Garmin/COROS workout push = D4-INT-S4 (chờ device API approval)
- `StravaConnect.handleSync()` nên gọi `writeSessionSignals` sau mỗi sync (hiện chỉ ở TrainingPage mount)

---

## [D5.1 -- Coach/Training Flow Alignment + Training Overview Cleanup] -- DONE 2026-06-07

### Problems found
- Coach/This Week and Training/Overview were overlapping responsibilities.
- Training Overview duplicated the full 7-day plan from Coach, but with less context, then also showed raw activity feed and load trend.
- Weekly plan generation did not yet enforce the product rule: no duplicate plan for a target week; Sunday unlock only after the final previous-week workout is complete; Monday 00:00 unlock for the new week.
- Manual Session still allowed/assumed run-like input, but the canonical future data path is provider sync for GPS/run activities.
- Bottom nav order did not match the desired information architecture.
- Profile page could open the edit wizard on first load despite a complete existing profile.
- Training first subtab label could render blank when `tabOverview` was missing from i18n.
- Synced activity display used legacy fields (`distance`, `movingTime`, `totalElevationGain`) and could miss canonical provider fields (`distanceKm`, `movingTimeSec`, `elevationGainM`).

### Decisions
- Coach is the weekly plan-authoring surface.
- Training is the weekly execution surface.
- Coach/This Week keeps the full 7-day structure, adherence detail, and plan explanation.
- Training/Overview should only show what the athlete needs now: week execution status, today/next planned session, plan target summary, and recent actuals.
- Manual Session is restricted to Strength and Cross-train.
- Run/GPS activities are synced from providers: Strava now; Garmin/COROS later through the same normalized pipeline.
- Future export is a separate phase: Coach plan -> provider/device app -> athlete watch.

### Implementation Notes
- `src/lib/utils.js`
  - Added week helpers for current/next/previous week flow.
- `src/lib/db/trainingDb.js`
  - Added `getPlansForWeek()`.
  - `saveActivePlan()` archives older active plans before activating the new one.
  - `getActivePlan()` returns the latest active plan client-side without requiring a composite index.
- `src/lib/engines/planEngine.js`
  - Added final-workout completion helper used by Coach eligibility.
- `src/pages/CoachPage.jsx`
  - Added plan target week state.
  - Refreshes current weekly signals from sessionSignals before loading plan context.
  - Added weekly plan eligibility gate:
    - block if target week already has active/draft plan;
    - on Sunday, require current plan's final workout to be completed before generating next week;
    - after Monday 00:00, allow the new week.
  - Plan generation stores the resolved target `weekId`.
- `src/pages/TrainingPage.jsx`
  - Loads active plan and recent sessionSignals for adherence matching.
  - Manual Session accepts only Strength and Cross-train.
  - Overview now renders an execution card:
    - `THIS WEEK EXECUTION`;
    - completed/planned + adherence percent;
    - today and next planned session only;
    - plan target summary;
    - recent actuals limited to the latest 3 days.
  - Removed load trend from Overview; trend/history belongs in History/Week Log.
  - Synced activity metrics now read `distanceKm`, `movingTimeSec`, `elevationGainM` with legacy fallbacks.
- `src/pages/Dashboard.jsx`
  - Bottom nav order changed to HOME -> TRAINING -> COACH -> RACE -> GEAR -> PROFILE.
  - Profile hydration guard prevents false first-load onboarding/edit flow.
- `src/lib/i18n/en.js`, `src/lib/i18n/vi.js`
  - Added/restored `training.tabOverview`.
- `docs_v2/03_modules/ZX-COACH-TRAINING-LOOP-D5.md`
  - Added D5 contract doc for Coach -> Training weekly plan loop.

### Flow after D5.1
1. Coach reads profile + training history + optional chat context.
2. Coach resolves the eligible target week.
3. Coach creates a structured weekly plan only if no active/draft plan exists for that target week.
4. The active Coach plan becomes Training's current execution calendar.
5. Strava/Garmin/COROS activities and manual Strength/Cross-train sessions become sessionSignals.
6. Training matches actuals against planItems for adherence and execution status.
7. Later phase: export Coach plan into provider/device workout systems.

### Verification
- `npm.cmd run build` PASS
- `npm.cmd test` PASS -- 4 files, 96 tests

---

## [Session — zenx.asia Infrastructure + Investor Materials + Athlete Landing] — DONE 2026-06-10

### Vấn đề gặp phải
- `firebase.json` cũ của zenx-asia dùng SPA rewrites (copy từ React app) → cần strip rewrite rule cho static landing
- Nav trong `deck.html` không responsive → Market + Investors links còn sót sau regex replace
- PPTX: pptxgenjs không chấp nhận 8-digit hex màu (alpha suffix) → phải strip về 6-digit
- PPTX slide 4: pipeline bar đè lên headline (y coordinate conflict)
- Mobile drawer: `<nav>` tag conflict với CSS → đổi thành `<div>`, thêm `display:flex; flex-direction:column`
- `history.back()` về AthleteHero thay vì Login → fix bằng `target="_blank"` + `window.close()`

### Giải pháp đã chọn
- Static hosting: bỏ `rewrites` block trong `firebase.json`, giữ `"public":"public"` + `ignore`
- Nav fix: dùng Python regex thay vì string replace để handle whitespace
- PPTX alpha colors: Python regex strip 2-char alpha suffix toàn bộ file trước khi run
- Deck HTML responsive: `@media 768px` + `480px`, grid `auto-fit minmax`, nav hamburger drawer
- Drawer: `<div class="nav-drawer-links">` + `display:flex !important; flex-direction:column !important`
- Legal links: `target="_blank"` + `window.close()` — user đọc xong đóng tab về Login Google

### Implementation Notes

**Files ảnh hưởng — zenx-asia project (D:\Projects\zenx\public\):**
- `index.html` — marketing landing (bỏ System Status, Market, Business Model, Investor, Competitor sections)
- `deck.html` — investor HTML deck (12 slides + responsive + hamburger drawer)
- `favicon.svg` — confirmed correct, linked trong index.html
- `firebase.json` — static hosting config (no SPA rewrites)
- `.firebaserc` — project: zenx-asia
- `privacy.html` — Privacy Policy (Singapore, PDPA+GDPR)
- `terms.html` — Terms of Service (Singapore, AI advisory disclaimer)

**Files ảnh hưởng — zenx-ultra project (React app):**
- `src/App.jsx` — thêm `showHero` state + AthleteHero import + conditional render
- `src/components/Login.jsx` — thêm `skipHero` prop + hero screen Option A + legal links
- `src/components/AthleteHero.jsx` — NEW file, community-focused pre-auth landing

**Output assets:**
- `ZenX_Ultra_Investor_Deck_2026.pptx` — 12 slides pptxgenjs
- `ZenX_Ultra_Investor_Deck_2026.pdf` — LibreOffice convert

### Logic quan trọng
- AthleteHero nhận `onEnter` prop → `App.jsx` set `showHero=false` → render `<Login skipHero />`
- `Login.jsx` với `skipHero=true`: `useState(!skipHero)` = `useState(false)` → bỏ qua hero screen
- `Login.jsx` standalone (không qua AthleteHero): `useState(true)` → hiện hero screen Option A trước
- PPTX Z mark: favicon SVG base64-encoded, embedded trực tiếp qua `sl.addImage({ data: svgB64 })`

### Edge cases
- DNS propagation: TXT record host phải là `@` không phải `zenx.asia` (Namecheap tự append domain)
- 8-digit hex trong pptxgenjs: bất kỳ alpha suffix nào đều fail → strip toàn bộ về 6-digit
- `<nav>` element trong drawer conflict với global `nav` CSS selector → dùng `<div>` thay thế

### Lưu ý cho Phase tiếp theo
- `privacy.html` + `terms.html` nằm trong `ultra.zenx.asia` public/ — cần update links khi domain thay đổi
- Khi có logo chính thức (transparent PNG), swap vào `deck.html` slide 1 và PPTX — layout không đổi
- `AthleteHero.jsx` stats (100+, 47, D5) cần update thủ công khi traction tăng
- blockEngine.js là next priority — prerequisites đã đủ (D5 Plan Loop ✅)
## [Session — Coach Plan Flow + Recovery Exceptions] — DONE 2026-06-23

### Product decisions

- Normal recovery defaults are fixed at 7 hours sleep and stress 5/10.
- No check-in means the athlete felt normal; it is not treated as missing data.
- Users record only abnormal days: insufficient sleep and/or unusually high stress.
- Sleeping more than 7 hours and stress below 5 do not create a readiness bonus.
- Sleep/stress are low-weight context. Their combined weekly readiness penalty is capped at 8 points.

### Implementation

- Added `recoveryContextEngine.js` to aggregate daily exceptions into a seven-day weekly context.
- Added Firestore `recoveryCheckins/{dateKey}` persistence and weekly-signal synchronization.
- Replaced mandatory weekly sleep/stress sliders with an issue-only daily form and removable issue history.
- Updated Signal Engine modifiers and Coach prompts with the exception-based, penalty-only contract.
- Corrected Home to read weekly `avgSleepHours`.
- Included the W26 Coach Plan routing, duplicate-actual prevention, and Home -> Coach Chat fixes in the same release.

### Verification

- `npm.cmd test` PASS — 15 files, 162 tests.
- `npm.cmd run build` PASS.

### Home load insight correction — 2026-06-29

- Removed the static “down week after W18 peak (96 km)” copy from Home.
- Home now identifies the current ISO week as in progress and compares only the two latest completed weekly signals.
- Empty calendar placeholders are excluded from trend selection.
- The trend is descriptive (higher/lower/stable), not an unsupported claim that a deload was intentional.
- For the current W27 example, the insight reports W26 at 70 km, 48% below W25 at 134.7 km.

### Verification

- `npm test -- --run src/lib/engines/homeOverviewEngine.test.js` PASS — 7 tests.
- `npm run check:encoding` PASS.
- `npm run build` PASS.

### Home contextual actions — 2026-06-29

- Removed the four static Dashboard shortcuts that duplicated bottom navigation.
- Today's Plan now supports multiple same-day workouts instead of rendering only the first item.
- Unmatched Strength/Core/Cross-train work shows a nearby action that opens Training / Session with date, type, duration and core focus prefilled.
- The lower Dashboard section is now “Next Suggestions”, limited to:
  - the nearest active race within 12 weeks, opening the exact RSI or live Prediction tab;
  - a deterministic Coach suggestion with an editable, unsent prompt.
- Gear, recovery check-in and plan generation are intentionally excluded.
- Added navigation intents for Training session drafts, Race entity/tab selection and Coach chat drafts.
- Prediction remains live-computed in the current race architecture, so Home says “View updated prediction” rather than claiming a persisted prediction is missing.

### Verification

- `npm test -- --run` PASS — 17 files, 182 tests.
- `npm run check:encoding` PASS.
- `npm run build` PASS.
- Local browser smoke test PASS — app loaded without console warnings/errors; authenticated athlete flow remains covered by deterministic tests.

### Coach Chat Sprint 1 — precision foundation — 2026-06-29

- Moved Coach system instructions and athlete evidence assembly from `CoachPage.jsx` to the authenticated Cloud Function.
- `askCoach` now requires a Firebase ID token, validates message history and enforces per-user rolling and daily request limits.
- Added server-owned `coach-evidence-v1` with:
  - completed-week baseline and provisional current-week live session rollup;
  - Active Plan today/next-48-hour items and server-side adherence matching;
  - recent trend, session provenance, target race, freshness and missing-data metadata.
- Locked personal-beta policy to `aiAllowed:true` for all ZenX session signals while retaining source provenance.
- Claude response is constrained by JSON Schema: answer, intent, assessment/confidence, evidence, actions, uncertainty, follow-up, safety and planning context.
- Coach UI now renders evidence/freshness chips, recommended actions, uncertainty and safety escalation.
- Removed client-owned Chat system prompt and the misleading “Save Chat as Weekly Plan” bridge.
- Chat is available with an athlete profile even before the first completed training week; missing evidence is explicit.

### Verification

- `node --check functions/coachRuntime.js` PASS.
- `node --check functions/index.js` PASS.
- `npm test -- --run` PASS — 18 files, 186 tests.
- `npm run check:encoding` PASS.
- `npm run build` PASS.

### Fueling + overnight correction — 2026-06-23

- Root cause: all trail sessions were used as the fueling denominator, while provider nutrition absence was converted to `fuelingUsed:false`.
- New fueling states:
  - `<75 min`: `not_required`;
  - `75–149 min`: `optional`;
  - `>=150 min`: `recommended`;
  - provider has no nutrition field: `unknown`.
- Only explicitly observed, recommended-duration sessions can produce a fueling compliance score.
- `unknown` and `not_required` are readiness-neutral and render as `N/A`, not zero.
- Ordinary breakfast/lunch/dinner and everyday athlete nutrition are assumed normal and are not inferred from activity files.
- Root cause for W25 `NIGHT 16.1h`: every session starting after 20:00 was classified as night.
- New overnight rule: an evening workout is normal. A session counts as overnight adaptation only when it overlaps 02:00–05:00 local time for at least 30 minutes; reported hours are the 00:00–05:00 overlap.
- Session-signal backfill is idempotent, so reopening Training refreshes recent activities and weekly rollups with the corrected semantics.

### Verification after correction

- `npm.cmd test` PASS — 15 files, 169 tests.
- `npm.cmd run build` PASS.

### Home intelligence correction — 2026-06-23

- Root cause: Home recomputed `overallWeeklyReadiness` from the incomplete current week, so low early-week volume produced a false AT RISK score.
- Home now separates three contexts:
  - latest completed week: readiness basis, long-run readiness and vertical stress;
  - current week: live distance/vertical progress, sleep and recovery exceptions;
  - active Coach Plan: today's prescribed workout and block directive.
- Current recovery exceptions may adjust completed-week readiness only through the bounded sleep/stress modifiers.
- Fixed stale fallback field reads: `longRunReadinessScore` and `verticalStressIndex` are now canonical.
- Removed static profile `recoveryQuality` from the Home daily strip; it now shows current-week recovery issue days.
- Renamed Today's Activity to Today's Plan.
- Sync age in the greeting now uses the same live timestamp as the provider pill.
- Training-load readiness trend excludes the incomplete current week.

### Verification

- `npm.cmd test` PASS — 16 files, 172 tests.
- `npm.cmd run build` PASS.

### Coach W26 ordering + duplicate Monday presentation — 2026-06-23

- Confirmed the 12.288 km activity was completed on Monday, June 22, 2026 and correctly matched the locked Monday Easy item.
- Root cause: the saved plan also contained a stale Monday Rest placeholder. Adherence rendered the actual as both a Rest-day bonus and a completed Easy workout.
- `matchPlanToActuals()` now canonicalizes all saved/legacy plans before matching:
  - active workout removes same-day Rest;
  - rows sort Monday through Sunday;
  - same-day multi-workouts remain adjacent and follow run → strength → cross-train order.
- Coach This Week now renders canonical adherence rows directly instead of the raw persisted item order.
- Existing active plans are corrected at read/render time; no destructive data migration is required.

### Verification

- `npm.cmd test` PASS — 16 files, 173 tests.
- `npm.cmd run build` PASS.

### Home locale + 12-week rolling window — 2026-06-23

- Home now reuses Coach's `localizePlanNote()` for Today's Plan, so structured plan notes follow the selected language.
- The chart series is generated from ISO week IDs rather than only existing completed documents.
- The 12-week window always ends at the current week:
  - W26 displays 12.3 km from Monday, June 22, 2026;
  - an empty current week still displays its week label with 0 km.
- Current-week readiness is intentionally `null` in the chart until completion; the readiness line therefore ends at W25 while the km bars continue through W26.
- Removed synthetic fallback training history from the production Home chart.

### Verification

- `npm.cmd test` PASS — 16 files, 175 tests.
- `npm.cmd run build` PASS.
