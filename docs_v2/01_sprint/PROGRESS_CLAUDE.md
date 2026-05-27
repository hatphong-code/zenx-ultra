# ZENX ULTRA — PROGRESS LOG
## Maintained by Claude | Updated: 2026-05-26

---

## [Phase D2 — P1 · AI Coach API Key Fix] — DONE 2026-05-18

### Vấn đề gặp phải
- AI Coach trả về `invalid x-api-key` liên tục dù đã set secret nhiều lần
- Firebase secret có tới 3 versions ENABLED cùng lúc, function có thể đọc version cũ
- Khi pipe key qua PowerShell `Get-Content | firebase secrets:set`, key bị duplicate thành 240 ký tự
- Key cũ genuinely invalid — Last used: Never, trả về 401 kể cả khi test local

### Giải pháp đã chọn
1. Debug logging vào `functions/index.js` để expose actual error từ Anthropic response
2. Archive key cũ, tạo key mới `zenx-ultra-pro-2`
3. Set secret bằng `firebase functions:secrets:set` với prompt interactive
4. Verify key mới bằng Invoke-RestMethod trước khi deploy

### Implementation Notes
- **File bị ảnh hưởng:** `functions/index.js`
- **Secret version cuối:** version 6 (active), versions 1-5 đã destroyed
- **Model name đã sửa:** `claude-sonnet-4-20250514` → `claude-sonnet-4-5`
- **PowerShell gotcha:** `<` redirect không hoạt động; `Get-Content | pipe` duplicate key

---

## [Phase D2 — P2 · Environment Engine] — DONE 2026-05-19

### Implementation Notes
- **Files mới:** `environmentEngine.js`, `environmentDb.js`, `functions/index.js` (getWeather export)
- Mode tự động: raceDate trong 1–7 ngày → forecast, còn lại → current weather
- `envFeatures` wire vào `computePrediction()` qua param thứ 4
- **Firestore path:** `users/{uid}/environmentSnapshots/{raceId}`

---

## [Phase D2 — P5 · i18n Complete] — DONE 2026-05-20
## [Polish — Dashboard/Training/Race/Gear/Coach] — DONE 2026-05-22/23

---

## [Phase D2 — CoachPage v2] — DONE 2026-05-23
- 3 tabs: CHAT / PLAN / HISTORY
- `generatePlan` Cloud Function riêng, max_tokens 1500
- **Firestore path:** `users/{uid}/coachPlans`

---

## [Phase D2 — Landing Page + Domain] — DONE 2026-05-23
- Standalone HTML, deploy tại `zenx.asia/landing`
- Domain `zenx.asia` — registered, DNS verified, SSL active

---

## [D2 - Training Architecture Fix v2.0 + v2.1] — DONE 2026-05-24
- Auto-aggregate sessions → weekly signal
- Road/Trail split, Treadmill D+ equivalent
- **Files:** `signalEngine.js` v2, `trainingDb.js` v2, `TrainingPage.jsx` v2.1

---

## [D2 - Race Fueling Intelligence Sprint] — DONE 2026-05-24
- `FuelingPanel` + `CarryPanel` trong RacePage PREDICT tab
- `resolveFuelingProfile()` — 7-level hierarchy
- `gutProfile` trong athleteEngine
- `saveRaceFuelingOutcome()` + `getRaceHistory()` + `updateRaceStatus()` trong raceDb
- **Deployed**

---

## [D2 - Race Intelligence Sprint] — DONE 2026-05-24
- `raceEngine.js` v2.0: totalCutoffHrs, perCpAnalysis, classifyCutoffStructure
- `predictionEngine.js` v2.0: estimatedFinishHrs, cutoffSafetyMargin, perCpCutoffStatus
- `RacePage.jsx` v3.0: MY RACES | RSI CALC | PREDICTION flow
- **Deployed**

---

## [D2 - RSI CALC Tab Polish] — DONE 2026-05-25

### Implementation Notes
- Bỏ `WeatherPanel` fetch khỏi RSI CALC tab
- Thêm `EnvSnapshotReadOnly` component — read-only display từ saved snapshot
- Nếu không có snapshot → prompt "EDIT RACE TO ADD WEATHER"
- **↻ REFRESH** button dẫn về Edit form để fetch lại
- **Files:** `RacePage.jsx` v3.1

---

## [D2 - Post-Race Status Logic Sprint B1] — DONE 2026-05-25

### Implementation Notes
- `isRacePast(race)` helper — so sánh raceDate với today midnight
- `TERMINAL_STATUSES = ["completed", "cancelled", "dnf", "dns"]`
- `RaceActionPanel` component — date-aware:
  - Future race → CANCEL RACE + reason selector (injury/schedule_conflict/personal/other)
  - Past race → MARK COMPLETED + DNF + DNS buttons
  - Terminal → status badge only
- **raceDb.js** v2.2: `cancelRace()`, `markRaceDNF()`, `markRaceDNS()`
- **Files:** `RacePage.jsx` v3.1, `raceDb.js` v2.2

---

## [D2 - RaceForm UX Reorder + Multi-Day Auto] — DONE 2026-05-25

### Implementation Notes
- Field order: 1-2-3-4-5-6-8-10-7-9-11-12
- `deriveIsMultiDay(startTime, totalCutoffHrs)` — pure function
- Status dropdown: chỉ còn Target / Registered / Cancelled
- NaN fix: `!isNaN(paceRequiredMinPerKm)` guard
- **Files:** `RacePage.jsx` v3.2

---

## [D2 - Race Card UX Restructure] — DONE 2026-05-25

### Implementation Notes
- 2 rows buttons cho non-terminal race
- RSI CALC tab: race list picker khi có nhiều races
- Prediction tab: auto-load từ activeRace khi liveRSI null
- **Files:** `RacePage.jsx` v3.2

---

## [D2 - Weather Intelligence Fix] — DONE 2026-05-25

### Files
- `functions/index.js` v2.3, `environmentEngine.js` v1.1, `RacePage.jsx` v3.2

---

## [UI Polish — Full Review] — DONE 2026-05-25

### Component Changes
- **ScoreBar.jsx:** hint prop, invert prop, track 4px, label 12px
- **SectionLabel.jsx:** default 11px uppercase, group 10px, thêm panel variant
- **ErrorBanner.jsx:** 12px, ⚠ prefix, borderRadius 8
- **SaveButton.jsx:** motion.button, whileTap/whileHover, minHeight 48
- **LifecycleRing.jsx:** dominantBaseline middle, % sublabel, track #1E2D42

---

## [D2 - Post-Race Intelligence Sprint B2] — DONE 2026-05-25
- Files mới: RaceOutcomePanel.jsx
- Firestore: users/{uid}/raceOutcomes/{raceId}

---

## [D2 - Post-Race Intelligence Sprint B3] — DONE 2026-05-25
- `functions/index.js` v2.4 — thêm `generatePostRacePlan`
- `RaceOutcomePanel.jsx` v1.1 — AiRePlanPanel section

---

## [D3 - F1b · Race Template System] — DONE 2026-05-25 ⚠ SUPERSEDED
- Superseded bởi data-driven architecture (D3-S1)
- Files: raceTemplates/ folder — SẼ BỊ XÓA trong D3-S1

---

## [D3 - F2 · ChecklistPage UI v2.0] — DONE 2026-05-25
- ChecklistPage.jsx v2.0
- BTC badge / ZenX badge, priority filter, category collapse
- **Cần update lại trong D3-S3** khi engine migrate sang schema mới

---

## [D3 - F0a · Race Database Schema + Seed Data] — DONE 2026-05-25
- gearItemRegistry.js, seedRaces.js (rewrite), raceRegistryDb.js
- Seed: 5 regions, 9 events, 9 editions, 43 distance configs
- **⚠ SCHEMA NÀY SẼ BỊ REPLACE bởi D3-S1 schema v3.0**

---

## [D3 - Admin UI] — DONE 2026-05-26

### Implementation Notes
- **Files mới:**
  - `src/hooks/useAdminGuard.js` — role check từ users/{uid}.role
  - `src/lib/db/adminDb.js` — Firestore ops: regions, raceEvents, editions, users
  - `src/pages/admin/AdminPage.jsx` — fixed fullscreen overlay (z-index 1000), 5 tabs
  - `src/pages/admin/AdminRacesTab.jsx` v2 — full CRUD events/editions/distances/gear
    - Collapsible distances sorted descending by km
    - startDate + startTime per distance
    - ⊕ Duplicate edition modal (clone sang năm mới)
    - Distances inline dưới edition card (không bị push xuống dưới)
  - `src/pages/admin/AdminGearTab.jsx` — read-only gearItemRegistry viewer
  - `src/pages/admin/AdminUsersTab.jsx` — user list, role toggle
  - `src/pages/admin/AdminImportTab.jsx` — AI-powered import (3 steps: Input → Review → Import)
  - `src/pages/admin/AdminSeedTab.jsx` — browser-based seed runner
- **Dashboard.jsx:** userRole fetch, admin tab render, admin menu item
- **functions/index.js v2.5:** thêm `extractRaceData` Cloud Function
  - System prompt inject ZenX schema + known gear itemIds
  - Nhận images[] (base64) + text → Claude vision parse → ZenX JSON
  - Validate JSON trước khi return
- **Firestore rules:** raceEvents + regions public read, admin write
- **Bootstrap:** Firebase Console → users/{uid} → set role: "admin" thủ công lần đầu

### AI Import Pipeline
- Input: paste text / drop image / paste image / upload file (JPG/PNG/WEBP, max 5)
- Extract via `extractRaceData` Cloud Function → Claude Sonnet vision
- Preview: confidence score, race event, edition, distances với gear tags
- Diff check: NEW / UPDATE badge vs Firestore hiện tại
- Import: write raceEvent + edition + distances atomically

### Lưu ý cho D3-S1
- AdminRacesTab cần update để support schema v3.0 (races sub-collection thay distances map)
- AdminImportTab cần update để parse races + checkpoints
- Thêm continent/country/series layer vào Admin UI

---

## [D3 - Schema Architecture Decision] — 2026-05-26

### Vấn đề với schema hiện tại (D3-F0a)
- `regions` chỉ cover Việt Nam → không scale global
- `distances{}` embedded map → không support multi-race event (Chiang Mai = 10+ races)
- `organizer`, `website`, `difficultyTier` ở raceEvent level → sai, phải mutable per edition/race
- Không có `checkpoints` layer → raceEngine/predictionEngine chỉ dùng totalCutoffHrs
- Không có `series` layer → không group được VTS, URS, UTMB
- `distanceKey` quá simple → không capture race name riêng (Elephant 100, Chiang Dao 160)

### Schema v3.0 — LOCKED (implement trong D3-S1)

```
continents/{continentId}
  name, nameEn, order

countries/{countryCode}              ← ISO 3166-1 alpha-2
  name, nameEn, continentId

series/{seriesId}
  name, organizer, website, logoUrl, description, tags

raceEvents/{eventId}                 ← IMMUTABLE BRAND
  nameShort, nameLong
  countryCode, location
  seriesId (nullable)
  characterNotes, tags

raceEvents/{eventId}/editions/{editionId}
  displayName
  eventStartDate, eventEndDate       ← event window (có thể multi-day event)
  organizer                          ← mutable per year
  website                            ← landing page per year
  status, postponedFrom, notes

raceEvents/{eventId}/editions/{editionId}/races/{raceId}
  name                               ← "Chiang Dao 160", "Elephant 100"
  distanceKm                         ← nominal (từ BTC)
  elevationGain                      ← nominal
  totalCutoffHrs
  startDate, startTime
  startLocation, finishLocation
  terrainType, isMultiDay
  difficultyTier                     ← per race (không phải per event)
  raceCategory                       ← "20K"|"50K"|"100K"|"100M"
  runningStones (nullable)           ← UTMB points
  finalsAccess (nullable)
  mandatoryGear[]                    ← [{itemId, penaltyType, notes}]
  recommendedGear[]
  specialRules[]                     ← ["no_plastic_bottle","passport_required"]
  raceBookVersion, raceBookUpdatedAt
  dataPhase                          ← "announced"|"race_book"|"gpx_track"|"gpx_complete"

  // GPX computed fields (populated khi có GPX)
  gpxTrackUrl (nullable)             ← Firebase Storage path
  gpxStationsUrl (nullable)
  gpxDistanceKm (nullable)           ← computed từ trackpoints
  gpxElevationGain (nullable)        ← cumulative D+, không phải max-min
  gpxElevationLoss (nullable)
  gpxMinElevation, gpxMaxElevation
  gpxStartLat, gpxStartLon
  gpxFinishLat, gpxFinishLon
  gpxProcessedAt (nullable)

raceEvents/{eventId}/editions/{editionId}/races/{raceId}/checkpoints/{cpId}
  code                               ← "CP101", "A1", "W4"
  name (nullable)                    ← "Khiri Kiang Dao Garden Home"
  order                              ← sort order
  distanceFromStartKm                ← cumulative
  segmentDistanceKm                  ← từ prev CP
  segmentElevGain, segmentElevLoss   ← per segment
  cutoffArrivalDatetime (nullable)   ← ISO datetime
  cutoffDepartureDatetime (nullable)
  hasDroppingBag                     ← boolean
  hasServices                        ← boolean
  assistanceAllowed                  ← boolean
  lat, lon (nullable)                ← từ GPX stations
  elevationM (nullable)              ← từ GPX stations hoặc track
  gpxWaypointIndex (nullable)
  runningStones (nullable)           ← UTMB specific
  dataSource                         ← "manual"|"ai_parsed"|"gpx_stations"
```

### User race link — update
```
users/{uid}/races/{docId}
  eventId    ← FK raceEvents
  editionId  ← FK editions
  raceId     ← FK races  ← NEW (thay distanceKey)
  _snapshot: { name, distanceKm, elevationGain, totalCutoffHrs, startDate, startTime }
  // existing fields giữ nguyên
  status, cancelReason, raceOutcome, _staleFlags
```

### GPX Data insights từ PTS 2024
- 55km GPX: 51.2km actual, 2245m D+ cumulative (nominal: 55km, 3500m)
- 100km GPX: 102.6km actual, 4204m D+ (nominal: 100km, ~8750m seed sai)
- 182km GPX: 186.8km actual, 7302m D+ (nominal: 182km)
- PTS GPX files: trackpoints only, NO waypoints → checkpoints phải nhập riêng
- Chiang Dao 160 stations GPX: 18 waypoints đầy đủ (START, A1-A15, W4, FINISH)
- GPX source of truth cho distance/elevation, nominal dùng để display

### Race Data Lifecycle (4 phases)
```
Phase 1 — Announced: tên race, ngày, cự ly nominal, D+ nominal
Phase 2 — Race Book: checkpoints, cutoff times, segment D+/D- (AI parse từ image)
Phase 3 — GPX Track: computed distance/elevation, enrich CP với coordinates
Phase 4 — GPX Complete: stations file → CP coordinates chính xác
```

---

## Phase D3 — Sprint Plan (UPDATED 2026-05-26)

### D3-S1 — Schema Foundation (NEXT SPRINT)
**Breaking change — replace toàn bộ D3-F0a schema**

Scope:
- `src/lib/engines/seedRaces.js` v3 — schema mới, data đúng (VN + SE Asia + UTMB Asia)
- `src/lib/db/adminDb.js` v2 — continent/country/series/race/checkpoint CRUD
- `src/lib/db/raceRegistryDb.js` v2 — queries mới (getRaces, getCheckpoints...)
- `src/lib/engines/gpxParser.js` — parse track file (stats) + stations file (waypoints)
- Firebase Storage setup cho GPX files
- Migration script: convert existing editions → new schema
- Admin UI update: continent/country/series layer, races sub-collection editor
- AI Import update: Mode 2 (checkpoint import từ image), Mode 3 (GPX import)

### D3-S2 — Engine Migration (sau S1)
- `raceEngine.js` v3 — input từ race doc, per-CP cutoff analysis với checkpoints[]
- `predictionEngine.js` v3 — per-CP trajectory forecasting
- `checklistEngine.js` v3 — input từ race doc thay vì distances map
- `fuelingEngine.js` v2 — per-CP fueling strategy
- `userRaceDb.js` — link sang race doc (eventId/editionId/raceId)

### D3-S3 — User UI Migration (sau S2)
- RacePage: chọn race (event → edition → race) thay vì distanceKey
- ChecklistPage: data từ race doc mới
- RSI/Prediction per-CP display

### D3-S4 — GPX Features (sau S3)
- GPX upload trong Admin race editor
- Elevation profile chart
- CP distance/elevation enrichment từ GPX
- D3-F3: GPX Parser + Race Plan Refinement (full)
- D3-F4: PDF Export

---

## Lưu ý quan trọng cho D3-S1

1. **`distances{}` map → `races` sub-collection** là breaking change
   - User races hiện có dùng `distanceKey` → cần migration hoặc dual-support
   - Tất cả engines đang expect `edition.distances[key]` → phải update

2. **Seed data cần fix** — cự ly sai trong D3-F0a:
   - VMM: không có 42K, thêm 10K/50K/100K/100M
   - VTM: thêm 5K/10K/70K
   - VJM: không có 42K, thêm 10K/50K
   - DUT: không có 42K, thêm 5K/15K/50K/75K/100K
   - BYS: thêm 100M
   - PTS: thêm 3K

3. **Races cần thêm:**
   - VUM (Vietnam Ultra Marathon) — Mai Châu, Topas/VTS
   - MĐLT (Ma Da Legacy Trail) — Vietnam MTB Series
   - CCCT (Cu Chi City Trail) — Vietnam MTB Series
   - TNTC (Tà Năng Trail Challenge) — Unique/URS
   - CPJP (Cuc Phuong Jungle Paths) — Race Jungle
   - UTMB Asia series: Chiang Mai, Malaysia, Trans Lantau, Oman...

4. **GPX nominal vs computed:**
   - Giữ cả 2 sets: `distanceKm` (nominal) + `gpxDistanceKm` (computed)
   - Display nominal, compute với GPX numbers
   - D+ cumulative (tổng tích lũy) ≠ max elevation - min elevation

5. **`checkpoints` là sub-collection** (không phải embedded array)
   - Chiang Dao 160: 18 CPs → sub-collection hợp lý hơn
   - AI parse từ cut-off table image → Mode 2 của AdminImportTab
   - GPX stations file → enrich lat/lon/elevation


## [D3-S1 · Schema Foundation v3.0] — DONE 2026-05-26
### Implementation Notes
- Files: gearItemRegistry.js v2, seedRaces.js v3, gpxParser.js v1
- Files: adminDb.js v2, raceRegistryDb.js v2, migrateRaceSchema.js
- Files: AdminRacesTab.jsx v4, AdminImportTab.jsx v2, AdminSeedTab.jsx v2
- Files: AdminPage.jsx (db prop fix), AdminUsersTab.jsx (db prop fix)
- Files: firestore.rules (allow list for admin), storage.rules
- Seed: 6 events, 6 editions, 20 races — tested ✅
- Races tab: navigation + CRUD tested ✅
- Users tab: list + role toggle tested ✅
- Breaking change: distances{} map → races sub-collection
- Migration: distanceKey → eventId/editionId/raceId (dual-support)
- GPX parser: haversine cumulative distance, MIN_ELEV_GAIN_THRESHOLD=5m
- Admin Import: Mode 2 (checkpoint from image), Mode 3 (GPX track + stations)
- Bug fix post-deploy: AdminPage missing db prop → all tabs broken
- Bug fix post-deploy: AdminUsersTab không nhận db prop
- Bug fix post-deploy: firestore.rules allow read → allow get + allow list
### Lưu ý cho D3-S2
- D3-S2 engines cần input từ loadFullRaceDoc() thay vì edition.distances[key]
- raceEngine v3: input là race doc + checkpoints[]
- distanceKey còn trong Firestore cho đến khi D3-S3 deploy

Cảm ơn — để tôi đọc RacePage.jsx và map đầy đủ gap.Đủ data rồi. Để tôi compile migration map đầy đủ:Đủ rồi. Đây là **D3-S2 Migration Map** đầy đủ:

---

## D3-S2 Migration Map — D2 → D3 Schema

### Firestore: `users/{uid}/races/{docId}`

**D2 schema hiện tại:**
```
name                          ← tự nhập
raceDate                      ← Timestamp
status
raceOrg                       ← "vmm" | "pts" | ""
isCustom: true
totalCutoffHrs
startTime
structure: {
  distanceKm
  verticalGainM               ← D3 = elevationGain
  technicalityIndex           ← D3 = terrainType (1-10 → technical/moderate/runnable)
  nightExposurePercent
  altitudeMaxM
  altitudeStartM
  isMultiDay
  checkpointCount             ← D3 = checkpoints sub-collection
  cpFoodAvailability
  hasDropBag
  dropBags[]
  perCpCutoffs[]
}
environment: {
  avgTempCelsius
  maxTempCelsius
  humidityPercent
  windExposure
  weatherCity
  envFeatures (object)
  weatherData (object)
}
_rsi: { ...rsi, rsiVersion, computedAt }
cancelledReason / dnfReason / dnsReason
fuelingOutcome
```

**D3 schema target:**
```
eventId                       ← NEW FK
editionId                     ← NEW FK
raceId                        ← NEW FK (thay distanceKey + raceOrg)
_snapshot: { name, distanceKm, elevationGain, ... }
status
_staleFlags: { rsi, prediction, fueling }
// Giữ nguyên:
totalCutoffHrs, startTime
environment (unchanged)
_rsi (unchanged)
cancelledReason, dnfReason, dnsReason
fuelingOutcome
// Deprecated (dual-support):
name, raceOrg, isCustom, structure{}
```

---

### Fields cần xử lý trong D3-S2

| D2 Field | D3 Action | Notes |
|----------|-----------|-------|
| `name` | → `_snapshot.name` | Giữ nguyên để display |
| `raceOrg` | → `eventId` | Map "vmm"→"vmm", "pts"→"pts" |
| `structure.distanceKm` | → `_snapshot.distanceKm` | |
| `structure.verticalGainM` | → `_snapshot.elevationGain` | Rename |
| `structure.technicalityIndex` | → giữ trong structure | D3 engines dùng `terrainType` từ registry, nhưng giữ lại cho backward compat |
| `structure.checkpointCount` | → deprecated | D3 dùng checkpoints sub-collection |
| `structure.cpFoodAvailability` | → giữ | Engine vẫn cần |
| `structure.dropBags[]` | → giữ | User-specific, không phải registry |
| `raceDate` | → giữ | User-specific |
| `isCustom: true` | → xóa sau D3-S3 | |
| `distanceKey` (nếu có) | → `raceId` | Migration script đã handle |

### RacePage D3-S2 — UI thay đổi lớn nhất

**Form hiện tại:** User tự nhập `name`, `raceOrg`, `distanceKm`, `verticalGainM`...

**Form D3-S2:** 3-step picker
```
Step 1: Chọn Event (search/browse từ registry)
Step 2: Chọn Edition (year)
Step 3: Chọn Race (distance)
→ Auto-fill từ _snapshot, user chỉ nhập raceDate + status
```

**Fields user vẫn nhập thủ công (không có trong registry):**
- `raceDate` — ngày user thi đấu cụ thể
- `status` — target/registered/cancelled
- `structure.technicalityIndex` — có thể bỏ (registry có terrainType)
- `structure.nightExposurePercent` — giữ (user-specific estimate)
- `structure.altitudeMaxM / altitudeStartM` — giữ (registry chưa có)
- `structure.cpFoodAvailability` — có thể lấy từ checkpoints
- `structure.dropBags[]` — user-specific
- `environment` — từ weather fetch

---

**Kết luận cho D3-S2:** Scope khá lớn — cần split thành:
- **D3-S2a:** `userRaceDb.js` v2 + engine input migration
- **D3-S2b:** `RacePage.jsx` — UI race picker 3-step

Upload file này vào PROGRESS_CLAUDE.md khi mở chat D3-S2 để không phải phân tích lại.

## [RacePage Weather City Fix] — DONE 2026-05-26
- weatherCity: dùng event.location (city) thay vì race.startLocation (venue)
- Registry races: override từ _snapshot.location khi load saved race
- Result: CCC fetch weather tại Chamonix đúng, VHU fetch tại Lam Dong Province đúng
