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