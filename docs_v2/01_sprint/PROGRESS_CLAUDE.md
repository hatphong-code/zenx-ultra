# ZENX ULTRA — PROGRESS LOG
## Maintained by Claude | Updated: 2026-06-01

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
## [D4 - Registry Ownership: Country/Series] - DONE 2026-06-02
- Config -> Registry now owns Country and Series CRUD.
- Race tab quick-add modals removed; event form links to Registry country/series editors.
- Preserved canonical difficulty tier B/A/S/SS after file recovery.
## [D4 - Race Gear Auto-save Guard] - DONE 2026-06-02
- Race Drawer GearEditor no longer writes `gear_updated` DataLog entries just by opening a race with existing gear.
- GearEditor now tracks a per-race baseline signature and only auto-saves after actual user edits.
- Clearing all mandatory/recommended gear now persists empty arrays instead of being skipped.
## [D4 - Race Quick Edit No-op Guard] - DONE 2026-06-02
- Race Quality Panel quick edit now skips writes when the submitted value equals the current race value.
- Prevents false `field_updated` DataLog/provenance entries from unchanged quick-edit saves.
## [D4 - Race Tab Responsive Layout] - DONE 2026-06-02
- Admin Races root layout now uses breakpoints instead of fixed `20% 38% 1fr` columns.
- Desktop keeps 3 panes; tablet uses Browse left with Event/Races stacked right; mobile stacks Browse/Event/Races vertically.
- Race Drawer width now adapts by viewport: full-width mobile, wider tablet drawer, existing desktop drawer.
- Event/edition/drawer helper grids now collapse or auto-fit to prevent horizontal overflow.
## [D4 - Race Tab Mobile BrowseRail Fix] - DONE 2026-06-02
- Race BrowseRail now lists only continents/countries that currently have events.
- Mobile/low-height BrowseRail scrolls as a whole so country filters cannot hide the event list.
## [D4 - DataLog System-Level Policy] - DONE 2026-06-02
- `appendDataLog()` now applies `adminConfig/dataLogConfig` feature policy with full/summary/minimal log levels.
- Admin config seed now creates a default `dataLogConfig` document when missing.
- Race Drawer save now uses DB-layer `updateRaceFieldsWithLog()` for tracked field diffs instead of UI-local log loops.
## [D4 - Race Quality Panel Lazy Load] - DONE 2026-06-02
- Race Quality Panel now loads checkpoints and DataLog only when the panel is expanded.
- Closed panel summary uses race-level fields plus existing checkpoint count to avoid subcollection reads per race card.
## [D4 - Checkpoint Editor MVP] - DONE 2026-06-02
- Added compact Checkpoint Editor inside expanded Race Quality Panel.
- Supports manual create/update/delete for order, code, name, km, cutoff, services, coordinates, and elevation.
- Single checkpoint writes now refresh race health and append DataLog entries.
## [D4 - Import Mode 2 Cutoff Duration Resolve Fix] - DONE 2026-06-02
- Mode 2 Resolve cutoff now supports elapsed-hour values such as `16hrs`, `61.5hrs`, and `73hrs`.
- Resolve prompt now appears for duration cutoffs and converts them from race start to local ISO datetime.
- Checkpoint Editor `+ CP` fixed and edit row is compact by default, with id/coords/elevation behind `More`.
## [D4 - Import Mode 2 Weekday Cutoff Resolve Polish] - DONE 2026-06-02
- Weekday cutoff parsing now normalizes whitespace and supports short/full day names without AM/PM.
- Weekday monotonic resolution now advances to the next valid weekday occurrence instead of blindly adding one day.
- Mode 2 preview formats resolved ISO cutoffs as compact `MM-DD HH:mm` while preserving full ISO for commit.
## [D4 - Import Mode 2 Services Parsing] - DONE 2026-06-02
- Mode 2 now preserves UTMB-style service counts (`+2`, `+3`, `+7`) as `serviceCount` and marks the CP as having services.
- Text service cells are preserved as `serviceRaw`; common Vietnamese/English food terms mark `hasRealFood`.
- Race CP audit/editor now displays `serviceCount` or raw services instead of reducing everything to `yes`.
## [D4 - Import Profiles Service Mapping] - DONE 2026-06-02
- Added `adminConfig/importProfiles` as the source-of-truth for import-specific service package mapping.
- Default profile maps UTMB `+2..+7` checkpoint service counts to canonical service arrays, food flags, and dropbag flags.
- Config -> Import Profiles now exposes the profile JSON for controlled edits; Import Mode 2 applies a matching profile before checkpoint import.
- Import Mode 2 creates the default `importProfiles` config doc if it is missing after deploy.
## [D4 - Import Mode 2 Thu Cutoff Resolve Bug] - DONE 2026-06-02
- Fixed false ISO detection where `Thu 5:00 AM` was skipped because the raw string contained uppercase `T`.
- Existing ISO detection now requires a full `YYYY-MM-DDTHH:mm` pattern.
## [D4 - Checkpoint Dropbag Field UI] - DONE 2026-06-02
- Checkpoint Source Audit now shows Dropbag as a separate column and summary count.
- Checkpoint Editor now supports manual `hasDroppingBag` edits with a compact `bag` checkbox.
- Dropbag remains separate from Services so race fueling/checklist engines can consume it directly.
## [D4 - GPX Elevation Gain Confidence] - DONE 2026-06-02
- GPX parser now stores D+ candidates across multiple elevation thresholds plus method/confidence metadata.
- Admin writes `gpxElevationGainMethod`, `gpxElevationGainCandidates`, and `gpxElevationGainConfidence` with GPX imports.
- Race Quality Panel treats organizer/registry D+ as canonical when GPX D+ is low-confidence, disables GPX override, and explains the threshold sensitivity.
## [D4 - GPX Track-Distance CP Coordinate Enrichment] - DONE 2026-06-02
- Track GPX imports now enrich checkpoint coordinates by interpolating along cumulative GPX distance when stations/waypoints are unavailable.
- Mode 3 reloads latest checkpoints before enrichment, so Mode 2 checkpoints can be enriched immediately after import.
- Race Drawer GPX import also applies track-distance CP enrichment and stores `gpxDistanceDeltaKm` for audit.

---

## [D4 - Import Mode 4 Gear Matrix] - DONE 2026-06-02
### Scope
- Added Import Mode 4 for official mandatory/recommended gear matrices.
- Gear Registry remains the item catalog source of truth; Mode 4 maps source text to existing `gearItems/{itemId}`.
- Race docs store only per-race requirements in `mandatoryGear[]` and `recommendedGear[]`.
### Implementation Notes
- `AdminImportTab.jsx`: Mode 4 image/text AI extraction, JSON matrix preview, race-column matching, Gear Registry alias mapping, unmapped issue blocking, apply-to-races flow.
- `functions/index.js`: `extractRaceData` now supports `mode: "gear_matrix"` with a dedicated matrix extraction prompt.
- `adminDb.js`: `updateRaceGear()` now preserves non-breaking race-specific metadata: `quantityText`, `sourceText`, `sourceImportId`, `sourceRowId`, `conditionTag`.
- `gearItemRegistry.js`: added `race_bib` and `headlamp_battery` catalog items for common official mandatory rows.
### Follow-up
- Re-seed Gear Registry after deploy so `race_bib` and `headlamp_battery` exist in Firestore.
- OCR/vision prompt can output the Mode 4 JSON schema directly.

---

## [D4 - Admin Race Data Phase Auto-Derive] - DONE 2026-06-02
### Problem
- `dataPhase` was being used like a manual checklist/status flag.
- GPX import forced `gpx_track` or `gpx_complete` from `stationsUrl`, so track-distance CP coordinate enrichment could remain stuck at `gpx_track`.
- Mode 2 checkpoint import forced `race_book`, which could downgrade races that already had GPX geometry/complete CP coordinates.
### Solution
- Added DB-layer `deriveRaceDataPhaseFromState()` / `deriveRaceDataPhase()`.
- Phase is now derived from actual state:
  - `announced`: official race summary only.
  - `race_book`: checkpoint/race-book data exists.
  - `gpx_track`: GPX track/profile geometry exists.
  - `gpx_complete`: all checkpoint coordinates are ready from GPX/station/track-distance enrichment.
- Checkpoint writes/deletes/batches/GPX enrichment and GPX import now refresh derived phase.
- UI labels changed from `GPX Complete` to `Geo Complete` while keeping enum value `gpx_complete`.
### Files
- `src/lib/db/adminDb.js`
- `src/pages/admin/AdminRacesTab.jsx`
- `src/pages/admin/AdminDashboardTab.jsx`
- `src/pages/admin/AdminConfigTab.jsx`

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
- Activity Stream showed timestamps without year and rendered the separator as `Â·`, making audit logs unclear.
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

## [D3 - RacePage GPX / Checkpoint Detail UX] - DONE 2026-06-02

### What was done
- `RacePage.jsx`: added compact checkpoint detail table inside Course Detail.
- Cutoff display now uses a short readable format:
  - ISO datetime like `2026-08-28T22:00:00` -> `Fri 22:00`
  - UTMB text time like `Fri 02:30 PM` -> `Fri 02:30 PM`
  - seconds are not shown.
- Checkpoint table now shows CP, name, km, D+, COT, official cutoff, and service.
- Table layout was tightened for mobile:
  - narrower name column
  - fixed table layout
  - vertical scroll only for checkpoint table
  - upper CP matrix keeps its own horizontal scroll.
- Duplicate START row was removed by only injecting START/FINISH when source data does not already include them.
- D+ row now uses official `segmentElevGain` from Mode 2, not GPX/elevation-profile inference.

### Bugs encountered and fixed
- Bug: `RacePage.jsx` was accidentally written in UTF-16 / bad encoding during a previous edit, causing visible mojibake on the user app.
- Fix: restored the file to clean UTF-8 and re-applied the Course Detail changes.
- Bug: D+ in the upper CP matrix was derived from elevation-profile deltas, which could differ from official timechart split gain.
- Fix: D+ now uses Mode 2 `segmentElevGain` as the source of truth.

### Implementation Notes
- Files affected:
  - `src/pages/RacePage.jsx`
- Design decision:
  - GPX elevation remains the visual source for the chart shape.
  - Official Mode 2 data remains the source for checkpoint split values, cutoff, and service display.

### Verification
- `npm.cmd test`: pass - 6 files / 128 tests.
- `npm.cmd run build`: pass.

---

## [D3 - Mode 3 GPX Track-Distance CP Coordinate Enrichment] - DONE 2026-06-02

### What was done
- `AdminImportTab.jsx`: Mode 3 now enriches checkpoint coordinates from track-only GPX files.
- `gpxParser.js`: added track-distance fallback logic for GPX files without `wpt` or `rtept`.
- `AdminRacesTab.jsx`: GPX Source Audit and Checkpoint Source Audit show:
  - GPX distance
  - GPX elevation
  - official elevation
  - trackpoint count
  - CP coordinate coverage
  - start/finish coordinates
  - checkpoint source labels such as `gpx_track #index`.

### Bugs encountered and fixed
- Bug: UTMB GPX source can be track-only, with no waypoints/routes.
- Fix: checkpoint coordinates are matched by checkpoint order + cumulative distance instead of only by name/code.

### Implementation Notes
- Files affected:
  - `src/pages/admin/AdminImportTab.jsx`
  - `src/lib/engines/gpxParser.js`
  - `src/pages/admin/AdminRacesTab.jsx`
- User result after import:
  - CP coordinates improved to `31/31`.
  - Race details no longer report missing checkpoint coordinates after Mode 3 import.

### Verification
- `npm.cmd test`: pass - 6 files / 128 tests.
- `npm.cmd run build`: pass.

---

## [D3 - RacePage My Races Primary GPX Autoload] - DONE 2026-06-02

### Problem
- My Races primary card is sorted by race priority: registered first, then nearest race date.
- Initial `activeRaceId` used the first non-terminal race from the raw Firestore list.
- Result: the top race card could render race A, while GPX/checkpoint state loaded for race B.
- Clicking RSI or Prediction called `loadRaceToForm(race A)`, so returning to My Races made GPX appear.

### Fix
- Added shared race-card sorting helpers:
  - `raceCardStatusPriority()`
  - `raceCardDateValue()`
  - `sortRaceCards()`
  - `getPrimaryRace()`
- Initial `activeRaceId` now uses the same primary race sort as the visible My Races card.
- Auto-populate effect now reloads form/CP/GPX when `activeRaceId` changes and the form is not already loaded for that race.

### Implementation Notes
- Files affected:
  - `src/pages/RacePage.jsx`
- Expected behavior:
  - First entry into My Races now loads GPX and checkpoint detail for the top primary race immediately.

### Verification
- `npm.cmd test`: pass - 6 files / 128 tests.
- `npm.cmd run build`: pass.

---

## [D4 — Admin Import Mode 2: Checkpoint Accuracy Guard] — DONE 2026-06-01

### What was done
- Mode 2 text/file parser now detects the real header row even when exported/pasted tables contain title lines before the checkpoint header.
- Mode 2 now supports vertical copied checkpoint tables where every cell is pasted on its own line, as seen in UTMB race pages copied to plain text.
- AI image and deterministic parser outputs are normalized before review/import:
  - stable checkpoint IDs,
  - numeric distance/elevation fields,
  - ordered `order` field,
  - service booleans and service arrays normalized.
- Review step now shows an accuracy summary: checkpoint count, finish km, cutoff count, and service count.
- Review step warns on missing cutoffs, finish-distance mismatch, missing distances, and distance-order errors.
- Import is blocked when checkpoint distance order is invalid.

### Verification
- `node --check functions/index.js`: pass.
- `npm.cmd run build`: pass.
- `npm.cmd test`: pass — 6 files / 128 tests.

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

## [D4 - Canonical Difficulty Tier Schema] - DONE 2026-06-02

### What was done
- `AdminRacesTab.jsx`: locked race `difficultyTier` UI options to canonical `B/A/S/SS`.
- `AdminRacesTab.jsx`: fixed Quality Panel quick edit choices, removing the mistaken size-like `S/M/L/XL/XXL` vocabulary.
- `AdminRacesTab.jsx`: normalizes legacy numeric tiers before save and display, so old `1..5` data renders as `B/A/S/SS`.
- `adminDb.js`: race create/update/upsert now normalizes `difficultyTier` before writing.
- `seedRaces.js`: mock seed writes now map legacy numeric difficulty tiers to canonical `B/A/S/SS`.

### Bug fixed
- Bug: Race Drawer used `B/A/S/SS`, while Quality Panel quick edit used apparel-like `S/M/L/XL/XXL`.
- Fix: `difficultyTier` is now one canonical race-difficulty vocabulary everywhere in the admin write path.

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

## [D4-INT — Device & Strava Integration: Architecture & Compliance Decisions] — PLANNED 2026-06-02
> Session quyết định kiến trúc (KHÔNG có code). Là spec để mở các chat build D4-INT-S1→S4.

### Vấn đề / Bối cảnh
- Cần sync data tập luyện (weeklyKm, verticalGain, longestRunDuration) thay nhập tay → feed Signal Engine.
- 4 nguồn khả dĩ: Strava, Garmin, COROS, Suunto. Khác nhau về: quyền AI/ML, chi phí, độ sâu data, cách cấp API.

### Phát hiện compliance (web-verified 2026-06-02)
- **Strava:** terms 11/2024 + 06/2026 — CẤM dùng data API cho AI/ML; chỉ hiển thị data cho chính chủ; 06/2026 thêm phí gắn vào Strava subscription (Standard Tier self-serve tới 10 athletes, sub bắt buộc từ 30/06/2026); rate limit 200/15min, 2000/ngày; cấm route qua nền tảng trung gian.
- **Garmin:** AI/ML ĐƯỢC nhưng bắt buộc attribution ("Garmin [device model]"); cần approval Developer Program (không self-serve).
- **COROS:** AI-friendly nhất (ra MCP server chính thức 05/2026); cần nộp API application + duyệt.
- **Suunto:** OAuth2 + FIT đủ samples + webhook, free, không cấm AI rõ — NHƯNG không cấp API personal use → phase 2.

### Giải pháp đã chọn (LOCKED)
- **Product strategy: device-first.** Onboarding ưu tiên Connect Garmin/COROS; Strava phụ.
- **Build order: Strava làm bootstrap** (self-serve, có ngay) để dựng + validate end-to-end pipeline; Garmin/COROS additive khi approval về.
- **Strava giữ làm fallback** (không bỏ) cho user chưa kết nối device.
- **Device-first thắng 3 trục:** rights (AI/ML OK) + cost (né paywall Strava) + DEPTH (FIT giàu hơn hẳn — HR/power/cadence/altitude theo giây, cần cho Prediction v4.0 ML). Depth là trục quyết định.
- **Canonical priority: garmin > coros > suunto > strava.**
- **AI/ML firewall:** Strava data luôn aiAllowed:false. AI Coach / Prediction ML / ML Pipeline chỉ đọc activity aiAllowed:true.

### Implementation Notes (cho chat build)
- **Data model provider-agnostic:** users/{uid}/activities/{provider_activityId} — field: provider, aiAllowed, attribution, source, dedupeKey, duplicateOf, distanceKm, movingTimeSec, elevationGainM, avgHr, startDate, syncedAt.
- **providerPolicy.js** (static, lib/integrations/): rank + aiAllowed + attributionRequired + needsApproval + paid + personalUse mỗi provider. Single source of truth cho cả AI-gating LẪN dedup priority.
  - garmin {rank:1, aiAllowed:true, attributionRequired:true, needsApproval:true}
  - coros  {rank:2, aiAllowed:true, needsApproval:true}
  - suunto {rank:3, aiAllowed:true, needsApproval:true, personalUse:false}  // phase 2
  - strava {rank:4, aiAllowed:false, paid:true}  // bootstrap + fallback
  - manual/gpx {rank:9, aiAllowed:true}  // không tham gia dedup thiết bị
- **Dedup chạy NGẦM:** cùng dedupeKey (startTime làm tròn + distanceKm dung sai) → giữ rank nhỏ nhất làm canonical, còn lại set duplicateOf. Garmin+Strava cùng buổi → Garmin canonical (aiAllowed:true). Chỉ Strava → Strava canonical (aiAllowed:false).
- **Token CF-only:** stravaTokens/{uid} rules `allow read, write: if false` (Admin SDK bypass). Client chỉ thấy users/{uid}/integrations/{provider} { connected, syncEnabled, athleteName, lastSyncAt, lastSyncStatus, syncCursor }.
- **UX:** KHÔNG báo nhẹ, KHÔNG auto-switch mode. Chỉ 1 toggle `syncEnabled` per provider trong Settings (user tự giữ A/B/cả hai). Dedup chạy ngầm bất kể toggle. BỎ ý tưởng syncMode/gap_fill.
- **Revoke:** tắt toggle Strava → gọi Strava deauthorize (token chết phía họ) + GIỮ activity Strava-only đã kéo (không xóa lịch sử), chỉ dừng kéo mới.
- **COMPLIANCE TRAP:** Garmin auto-sync sang Strava → buổi đó kéo qua Strava API vẫn là provider:"strava" (aiAllowed:false) DÙ gốc Garmin. Phải kéo trực tiếp Garmin API mới có data AI-eligible. provider = đường ống API, KHÔNG phải thiết bị gốc.
- **fitParser.js** — parse .FIT/.TCX → internal activity shape; dùng chung Garmin/COROS/Suunto (amortize). Song song gpxParser.js đã có.
- **Engine boundary:** transform activities[] → weeklySignals là PURE function (activityTransform.js); CF stravaSync lo Firestore I/O; Signal Engine KHÔNG đổi.

### Roadmap D4-INT (1 chat = 1 module)
- D4-INT-S1: Strava OAuth Connect — app reg, stravaOAuthCallback CF, token schema + firestore.rules, Connect/Disconnect UI + status.
- D4-INT-S2: Activity Sync + Dedup — stravaSync CF, transform, dedupeKey/duplicateOf, write trainingDb, "Sync now" + lastSyncAt.
- D4-INT-S3: Replace manual-log UX — TrainingPage đọc synced, manual = fallback, source provenance.
- D4-INT-S4: FIT Parser + Device Adapters — fitParser.js → Garmin → COROS; Webhooks auto-sync. Garmin thành recommended path.

### Prerequisites (BLOCKING S1)
- [ ] Strava API app registered (Client ID/Secret + callback domain = zenx-ultra.web.app via Hosting rewrite).
- [ ] Strava subscription active (giữ Standard Tier từ 30/06/2026).
- [ ] Nộp đơn Garmin Developer Program + COROS API application NGAY (duyệt mất thời gian, chạy song song).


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

### Lưu ý cho Phase tiếp theo
- AI/ML roadmap (AI Coach v2.0, Prediction v4.0 ML, ML Pipeline) phải consume Garmin/COROS/manual/GPX — KHÔNG từ Strava.
- Behavior/Season Engine (D4) cần weeklySignals tích lũy → device sync là nguồn nuôi chính.
- Đã thêm Non-Negotiable Rule #26 vào ROADMAP + ARCHITECTURE trong session này.

---
