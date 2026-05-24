# ZENX ULTRA — PROGRESS LOG
## Maintained by Claude | Updated: 2026-05-25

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
- **⚠ CHƯA DEPLOY**

---

## [D2 - Race Intelligence Sprint] — DONE 2026-05-24
- `raceEngine.js` v2.0: totalCutoffHrs, perCpAnalysis, classifyCutoffStructure
- `predictionEngine.js` v2.0: estimatedFinishHrs, cutoffSafetyMargin, perCpCutoffStatus
- `RacePage.jsx` v3.0: MY RACES | RSI CALC | PREDICTION flow
- **⚠ CHƯA DEPLOY**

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
  - startMinutes + cutoffHrs*60 → endMinutes → nights = floor/1440 → isMultiDay = nights >= 2
  - Xóa toggle thủ công, hiển thị read-only badge "MULTI-NIGHT / SINGLE NIGHT"
- Status dropdown: chỉ còn Target / Registered / Cancelled
- NaN fix: `!isNaN(paceRequiredMinPerKm)` guard
- **Files:** `RacePage.jsx` v3.2

---

## [D2 - Race Card UX Restructure] — DONE 2026-05-25

### Implementation Notes
- 2 rows buttons cho non-terminal race:
  - Row 1: RSI | → DỰ ĐOÁN
  - Row 2: ✎ EDIT | 🗑 DELETE
  - Row 3 (RaceActionPanel): CANCEL RACE / COMPLETED / DNF / DNS
- RSI CALC tab: race list picker khi có nhiều races, "CHANGE RACE" link
- Prediction tab: auto-load từ activeRace khi liveRSI null
- **Files:** `RacePage.jsx` v3.2

---

## [D2 - Weather Intelligence Fix] — DONE 2026-05-25

### Vấn đề
- `functions/index.js` hardcode `Access-Control-Allow-Origin: zenx-ultra.web.app` → CORS fail trên `zenx.asia`
- `parseOpenWeatherCurrent` không có `tempMax`/`tempMin` → AVG = MAX = same value
- `handleEnvFeatures` override `windExposure` từ OWM windSpeed → sai semantic (terrain vs weather)
- `envFeatures` không được persist sau save race

### Giải pháp

**CORS:** Dynamic whitelist `[zenx-ultra.web.app, zenx.asia, localhost:5173, localhost:3000]`

**Weather min/max:** `getWeather` Cloud Function luôn dùng `/forecast` endpoint:
- Race ≤ 5 ngày → entries quanh race date → actual forecast
- Race > 5 ngày → next 24h entries → real daily min/max từ data
- Response thêm `summary: { minTemp, maxTemp, avgTemp }`
- `weatherData.tempMinCelsius` = overnight low thực, `maxTempCelsius` = daytime high thực

**envFeatures persistence:**
- Lưu `envFeatures` + `weatherData` + `weatherCity` vào `race.environment` trong Firestore
- `loadRaceToForm()` restore từ `race.environment.envFeatures` → `setSavedSnapshot()` ngay lập tức
- useEffect `activeRaceId` fallback về `race.environment.envFeatures` nếu không có Firestore snapshot

**Wind:** Bỏ override `windExposure` từ weather fetch — terrain exposure ≠ weather wind speed

**weatherCity:** Lưu city name xuyên suốt form → Firestore → snapshot → restore → display badge

**Files:** `functions/index.js` v2.3, `environmentEngine.js` v1.1, `RacePage.jsx` v3.2

---

## [UI Polish — Full Review] — DONE 2026-05-25

### Component Changes
- **ScoreBar.jsx:** hint prop, invert prop, track 4px, label 12px
- **SectionLabel.jsx:** default 11px uppercase, group 10px, thêm panel variant
- **ErrorBanner.jsx:** 12px, ⚠ prefix, borderRadius 8
- **SaveButton.jsx:** motion.button, whileTap/whileHover, minHeight 48
- **LifecycleRing.jsx:** dominantBaseline middle, % sublabel, track #1E2D42

### Palette fixes
- `#4ABFAB` → `#00C896` (RacePage CAT_COL liquid)
- `#2A8A7E` → `#6C7EF0` (GearPage toeScore) — apply khi deploy

### Inline fixes pending deploy
- Dashboard.jsx: Monday banner touch target, ErrorBanner inline
- GearPage.jsx: toeScore color

---

## [D2 - Post-Race Intelligence Sprint B2] — DONE 2026-05-25
### Implementation Notes
- Files mới: RaceOutcomePanel.jsx (src/components/)
- raceDb.js: thêm saveRaceOutcome(), getRaceOutcome() + setDoc/getDoc imports
- Firestore: users/{uid}/raceOutcomes/{raceId}
- en.js/vi.js: thêm raceOutcome namespace (~30 keys mỗi file)
- RacePage.jsx: RaceOutcomePanel render sau RaceActionPanel (line 2128), import đã có sẵn
- COMPLETED: officialFinishTime + healthStatus chip + fuelingAssessment chip + injuryNotes + notes + star rating 1-5
- DNF: dnfKm + dnfRootCause (8 options) + dnfNotes
- DNS: dnsReason (4 options) + dnsNotes
- RaceOutcomePanel self-contained: load on mount, read-only summary khi saved, edit toggle
- Chỉ hiện cho status: completed / dnf / dns — không hiện cho cancelled
### Lưu ý cho Sprint B3
generatePostRacePlan Cloud Function cần đọc users/{uid}/raceOutcomes/{raceId} làm input.

---

## Phase D3 — Pre-Race Intelligence Phase (PLANNED)

Trigger: GPX available (thường 2-4 tuần trước race)

### D3-F1: checklistEngine.js
### D3-F2: ChecklistPage.jsx
### D3-F3: GPX Parser + Race Plan Refinement
### D3-F4: PDF Export