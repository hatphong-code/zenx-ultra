# ZENX ULTRA — PROGRESS LOG
## Maintained by Claude | Updated: 2026-05-29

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