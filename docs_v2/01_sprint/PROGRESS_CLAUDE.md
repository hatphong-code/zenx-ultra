# ZENX ULTRA — PROGRESS LOG
## Maintained by Claude | Updated: 2026-05-23

---

## [Phase D2 — P1 · AI Coach API Key Fix] — DONE 2026-05-18

### Vấn đề gặp phải
- AI Coach trả về `invalid x-api-key` liên tục dù đã set secret nhiều lần
- Firebase secret có tới 3 versions ENABLED cùng lúc, function có thể đọc version cũ
- Khi pipe key qua PowerShell `Get-Content | firebase secrets:set`, key bị duplicate thành 240 ký tự
- Key cũ (`sk-ant-api03-iSM...GAAA`) được tạo trên Anthropic Console nhưng **genuinely invalid** — Last used: Never, trả về 401 kể cả khi test local bằng Invoke-RestMethod

### Giải pháp đã chọn
1. Thêm debug logging vào `functions/index.js` để expose actual error từ Anthropic response
2. Xác nhận key invalid bằng Invoke-RestMethod trực tiếp từ local machine
3. Archive key cũ trên console.anthropic.com, tạo key mới `zenx-ultra-pro-2`
4. Set secret bằng `firebase functions:secrets:set` với prompt interactive (không dùng file/pipe)
5. Verify key mới bằng Invoke-RestMethod trước khi deploy → nhận response thành công

### Implementation Notes
- **File bị ảnh hưởng:** `functions/index.js`
- **Debug logging đã thêm:** log key length, prefix, HTTP status, raw response từ Anthropic
- **Secret version cuối:** version 6 (active), versions 1-5 đã destroyed
- **Model name đã sửa:** `claude-sonnet-4-20250514` → `claude-sonnet-4-5` (model string cũ không tồn tại)
- **Content-Length header** đã thêm vào request để tránh potential issues
- **PowerShell gotcha:** `<` redirect không hoạt động trong PowerShell; `Get-Content | pipe` duplicate key; chỉ dùng interactive prompt

### Edge Cases
- Key hợp lệ về format (`sk-ant-api03-...`, 107 ký tự) nhưng vẫn có thể invalid nếu tạo từ account chưa có billing hoặc key bị revoke
- Luôn verify key bằng direct API call trước khi set vào Firebase secret
- Firebase CLI tự động redeploy và destroy stale version khi confirm "Yes" trong prompt

### Lưu ý cho Phase tiếp theo
- Debug logging trong `functions/index.js` nên **giữ lại** cho production — giúp diagnose nhanh nếu key expire
- Model string Anthropic thay đổi thường xuyên — dùng `claude-haiku-4-5` hoặc `claude-sonnet-4-5` (không có date suffix)
- AI Coach hiện hoạt động ổn định, context load đúng (PROFILE + TRAINING + RACES pills đều active)
- Sẵn sàng cho P2 — Environment Engine

---

## [Phase D2 — P2 · Environment Engine] — DONE 2026-05-19

### Vấn đề gặp phải
- RacePage đã có WeatherPanel UI và import sẵn nhưng thiếu 3 backend pieces: engine, db, cloud function
- `askCoach` cũ deploy dạng callable function → khi redeploy dạng `onRequest` bị lỗi "Changing from callable to HTTPS not allowed"

### Giải pháp đã chọn
1. Build `environmentEngine.js` với đầy đủ parse + compute logic
2. Build `environmentDb.js` cho Firestore collection `environmentSnapshots`
3. Merge `getWeather` vào `functions/index.js` hiện có (không tạo file mới)
4. Delete `askCoach` cũ bằng `firebase functions:delete` rồi redeploy cả hai functions

### Implementation Notes
- **Files mới:**
  - `src/lib/engines/environmentEngine.js` — `parseOpenWeatherCurrent`, `parseOpenWeatherForecast`, `computeEnvFeatures`
  - `src/lib/db/environmentDb.js` — `saveEnvironmentSnapshot`, `getEnvironmentSnapshot`
  - `functions/index.js` — thêm `getWeather` export
- **Secret mới:** `OPENWEATHER_API_KEY` (version 2 active)
- **Logic quan trọng:**
  - Mode tự động: raceDate trong 1–7 ngày → forecast, còn lại → current weather
  - `computeEnvFeatures` output: `heatStressLoad`, `humidityLoad`, `thermalRiskBand`, `hydrationDemandMultiplier`, `thermalStressIndex`, `environmentalConfidence`
  - Weather data auto-populate form fields (maxTemp, humidity, windExposure) trong RacePage
  - `envFeatures` wire vào `computePrediction()` qua param thứ 4
- **Firestore path:** `users/{uid}/environmentSnapshots/{raceId}`
- **CORS:** restricted to `https://zenx-ultra.web.app`

### Edge Cases
- OWM forecast chỉ có 5 ngày (3h intervals) — race > 7 ngày fallback về current weather
- `daysUntil` null khi không có raceDate — UI hiển thị "CURRENT WEATHER · used as race baseline"
- `askCoach` type conflict: phải delete trước khi redeploy nếu đổi từ callable → onRequest

### Lưu ý cho Phase tiếp theo
- P3 — Behavior Engine bị BLOCKED, cần 3–4 tuần data thực tế
- P4 — Season Engine cần 2+ races registered
- Xem xét P5 — i18n Complete (không có dependency) nếu muốn làm ngay
- `environmentEngine.js` có thể mở rộng sau: UV index, altitude oxygen reduction, cold stress

---

## [Phase D2 — P5 · i18n Complete] — DONE 2026-05-20

### Vấn đề gặp phải
- i18n infrastructure đã có sẵn (LangProvider, useLang, vi.js, en.js) nhưng nhiều strings còn hardcoded
- Toggle logic bị hiểu nhầm: toggle hiển thị **ngôn ngữ đích** (sẽ chuyển sang), không phải ngôn ngữ hiện tại — "EN" = đang ở VI mode
- Scope nhỏ hơn dự kiến: Login.jsx và GearPage.jsx đã clean hoàn toàn

### Giải pháp đã chọn
Audit từng file, wire hardcoded strings vào `t.*` keys, thêm keys mới vào cả `vi.js` + `en.js`

### Implementation Notes
- **Files bị ảnh hưởng:** `Dashboard.jsx`, `CoachPage.jsx`, `vi.js`, `en.js`
- **Keys mới thêm vào `vi.js` + `en.js`:**
  - `overview.engineLocked`, `overview.requiresProfile`
  - `profile.editingProfile`, `profile.cancelEdit`, `profile.saving`, `profile.saveChanges`, `profile.editBtn`, `profile.engineScores`, `profile.adaptation`, `profile.fatigueTol`, `profile.expFactor`, `profile.injRisk`
  - `userMenu` — section mới: `profile`, `switchAccount`, `signOut`
  - `coach.ctxProfile`, `coach.ctxTraining`, `coach.ctxRaces`, `coach.versionLabel`
  - `coach.greetNoProfile`, `coach.greetNoTraining`, `coach.greetReady` (function)

### Lưu ý cho Phase tiếp theo
- P3 — Behavior Engine: vẫn BLOCKED, cần 3–4 tuần data thực tế
- P4 — Season Engine: vẫn PENDING, cần 2+ races registered
- Khi thêm feature mới: luôn thêm keys vào cả `vi.js` + `en.js` cùng lúc, không hardcode string

## [Polish — Dashboard Overview] — DONE 2026-05-22
### Vấn đề gặp phải
- Score cards không có context, chỉ hiện số trần
- Quick Actions không phân biệt visual
- Không có training summary trên Dashboard
- verticalGain null → hiện "—m+" xấu

### Giải pháp đã chọn
- Thêm scoreStatus() với 3 ngưỡng: OPTIMAL/WATCH/CRITICAL
- Thêm hint text mô tả ý nghĩa từng score
- Thêm icon + accentCol riêng cho từng Quick Action
- Thêm Weekly Snapshot block fetch getRecentWeeklySignals(uid,1)
- Fix unit ẩn khi value null

### Implementation Notes
- Files bị ảnh hưởng: Dashboard.jsx, vi.js, en.js
- Import mới: getRecentWeeklySignals từ trainingDb.js
- Logic quan trọng: INJ.RISK dùng invert=true (thấp = tốt)
- Edge cases: verticalGain có thể null nếu user không log

### Lưu ý cho Phase tiếp theo
- Weekly Snapshot sẽ phong phú hơn khi có Behavior Engine (P3)

## [Polish — TrainingPage] — DONE 2026-05-23

### Vấn đề gặp phải
- Score trong history cards chỉ hiện số trần, không có OPTIMAL/WATCH/CRITICAL context
- Không có trend indicator giữa các tuần
- Signal breakdown không visible trong history
- Session cards: verticalGain null → hiện `undefinedm`; date là Firestore Timestamp → không format được
- Session type không có visual differentiation (icon/màu)
- Tab mode id bug: `" log"` có trailing space → mode comparison lỗi

### Giải pháp đã chọn
- Tách WeekCard thành component riêng với expand/collapse signal detail
- Thêm scoreStatus() helper
- Thêm TrendArrow component so sánh score[i] vs score[i+1]
- Thêm SESSION_TYPES map với icon + color per type
- Thêm fmtDate() handle cả Firestore Timestamp lẫn ISO string

### Implementation Notes
- Files bị ảnh hưởng: `TrainingPage.jsx`, `vi.js`, `en.js`
- 13 i18n keys mới
- TrendArrow: diff < 3 → neutral arrow
- RPE color thresholds: ≥8 đỏ / ≥6 vàng / <6 xanh

## [Polish — RacePage] — DONE 2026-05-23
### Implementation Notes
- Files bị ảnh hưởng: RacePage.jsx, SectionLabel.jsx, ScoreBar.jsx, en.js, vi.js
- RSI + Prediction labels → t.race.rsi* / t.race.pred* keys (17 keys mới)
- Race cards: severity label màu, colored tags, date display, null guard, click → loadRaceToForm()
- SectionLabel: variant="group" — left accent bar #00C896

## [Polish — GearPage] — DONE 2026-05-23
### Implementation Notes
- Files bị ảnh hưởng: GearPage.jsx, vi.js, en.js
- lifecycleStatus() helper: GOOD (>40%) / WORN (>15%) / REPLACE (≤15%)
- warnCol fix: replace_now → #E05555
- 7 i18n hint keys mới

## [Polish — CoachPage] — DONE 2026-05-23
### Vấn đề gặp phải
- httpsCallable mismatch: function là onRequest nhưng client dùng httpsCallable
- Request key sai: client gửi systemPrompt nhưng function đọc system
- Response parse sai: client đọc result.data.text thay vì data.content[0].text

### Giải pháp đã chọn
- Chuyển từ httpsCallable sang fetch() trực tiếp
- Fix request body: { system, messages }
- Fix response parse: data.content[0].text

### Implementation Notes
- Files bị ảnh hưởng: CoachPage.jsx, functions/index.js, vi.js, en.js
- COACH_URL: https://asia-southeast1-zenx-ultra.cloudfunctions.net/askCoach
- 2 i18n keys mới: coach.errorProxy, coach.shiftEnterHint

---

## [Phase D2 — CoachPage v2] — DONE 2026-05-23

### Vấn đề gặp phải
- CoachPage chỉ có 1 tab CHAT — không có structured plan generation
- Không có history lưu trữ các plans đã generate
- Dashboard không có prompt đầu tuần mới
- TrainingPage không có trigger sang Coach sau khi save

### Giải pháp đã chọn
- Thêm 3 tabs: CHAT / PLAN / HISTORY
- `generatePlan` Cloud Function riêng với system prompt enforce architecture rules
- Auto-save plan vào Firestore `users/{uid}/coachPlans`
- Monday banner trên Dashboard + post-save trigger trên TrainingPage

### Implementation Notes
- **Files bị ảnh hưởng:** `CoachPage.jsx`, `Dashboard.jsx`, `TrainingPage.jsx`, `functions/index.js`, `vi.js`, `en.js`
- **Cloud Function mới:** `generatePlan` — separate endpoint, max_tokens 1500
- **System prompt rule:** AI cite engine output cụ thể, không tự tính scores, không override engine
- **Plan output format:** 7-day structure + ENGINE ASSESSMENT + RISK FLAGS + KEY METRICS + COACH NOTE
- **Firestore path:** `users/{uid}/coachPlans` — có type field "structured_plan"
- **Monday banner:** hiện thứ Hai nếu có profile + training data, màu purple #8B6FD4
- **Coach trigger:** xuất hiện sau khi save weekly signal, navigate sang tab PLAN
- **20+ i18n keys mới:** tabChat/tabPlan/tabHistory, planTitle, planGenerate, planGenerating, historyTitle, mondayBanner.*, coachTrigger.*

### Edge Cases
- Plan tab disabled nếu không có profile + training context
- Plan auto-save chạy async — không block UI nếu Firestore lỗi
- History dùng getDocs query riêng, chỉ load khi switch sang tab HISTORY

### Lưu ý cho Phase tiếp theo
- P3 Behavior Engine: vẫn BLOCKED, cần thêm vài tuần data thực tế
- Khi có đủ data → Behavior Engine sẽ enrich plan generation với risk context

---

## [Phase D2 — Landing Page + Domain] — DONE 2026-05-23

### Vấn đề gặp phải
- Không có public-facing page cho investor và user
- zenx-ultra.web.app là app React — không có marketing/investor landing

### Giải pháp đã chọn
- Build standalone HTML landing page — không phụ thuộc React build
- Deploy tại `zenx-ultra.web.app/landing` và domain riêng `zenx.asia`
- VI/EN language toggle với Google Fonts support đầy đủ Vietnamese

### Implementation Notes
- **File:** `zenx-ultra-landing.html` — standalone, zero dependencies ngoài Google Fonts
- **Font:** Playfair Display (headlines) + Inconsolata (body/mono) — cả hai support Vietnamese natively
- **Sections:** Hero · Problem (real Dalat Ultra Trail data) · What is ZenX · 8 Engines · Roadmap D0→D4 · Moat · Status · Founder Story · Featured Athlete · Traction · Market · Investor · CTA
- **Real data sử dụng:**
  - Dalat Ultra Trail 2026 finish rates: 50% (100km Pro), 62% (100km), 44% (75km)
  - Founder race record verified từ Strava: Prenn 22:09 Top 1 · DLUT 22:19 · Brăh Yàng 14:50
  - 5 real testimonials: Hà Thanh Phong · Trần Hồng Quân · Hà Thị Hậu · Phạm Ngọc Đức · Nguyễn Thanh Đạm
  - Hà Thị Hậu race résumé: Western States 6th · UTMB CCC 4th · 8× 1st Female
- **Funding stages:** Pre-Seed $50K (NOW) → Seed $300K (Q3-Q4 2026) → Series A $2M+ (2027) → Vision 2028+
- **Murakami philosophy:** 3 quotes mapped trực tiếp vào ZenX engines
- **i18n:** JavaScript S{} object · data-i18n attributes · DOMContentLoaded toggle · localStorage persist
- **Domain:** `zenx.asia` — registered Namecheap $5.18/yr · DNS verified · Firebase Hosting custom domain
- **Deploy path:** `dist/landing.html` sau `npm run build`

### Edge Cases
- Firebase rewrite rule `** → /index.html` không intercept static files — `landing.html` trong dist/ serve đúng
- Font cần internet để load từ Google Fonts — nếu offline fallback về Georgia + Courier New
- VI strings dùng Unicode escapes trong JS để tránh encoding issues khi write qua bash/sed

### Lưu ý cho Phase tiếp theo
- Thay `contact@zenx.app` → email thực trước khi share với investor
- Khi có testimonials thật từ CCTC Facebook group → update 3 quote cards
- `ultra.zenx.asia` subdomain có thể add sau khi `zenx.asia` fully verified
- Landing page hoàn toàn independent — update không cần rebuild React app

## [D2 - Training Architecture Fix] — DONE 2026-05-24

### Vấn đề gặp phải
- Session và Weekly hoạt động hoàn toàn độc lập — không có liên kết dữ liệu
- User phải nhập tay lại toàn bộ weekly (totalKm, vertical...) dù đã log từng session
- Weekly form nhận avgSleepHours + avgStressLevel nhưng signalEngine.js v1 bỏ qua hoàn toàn
- Session type là flat list, không phân biệt activity type (run/strength/cross_train)
- Night run chỉ là boolean — không capture được số giờ chạy đêm
- Fueling là weekly slider thủ công — không liên kết với session thực tế, không phân biệt trail vs road
- Không có khái niệm gel ratio / real food ratio — quan trọng cho race fueling planning
- Strength session không có focus field — engine không thể tính leg fatigue load
- Không có Fueling Intelligence Engine cho race planning

### Giải pháp đã chọn
**Hướng A — Auto-aggregate**: Sessions là source of truth.
Weekly signal được tự động tính từ sessions trong tuần.
Weekly form chỉ còn context fields (sleep, stress) do user nhập tay.
Fueling capture ở cấp session (trail only) → aggregate lên weekly → feed vào race fueling plan.

### Implementation Notes

**Files bị ảnh hưởng:**
- `src/lib/engines/signalEngine.js` → v2.0
- `src/lib/engines/fuelingEngine.js` → NEW v1.0
- `src/lib/db/trainingDb.js` → v2.0
- `src/pages/TrainingPage.jsx` → v2.0
- `src/lib/i18n/en.js` → +14 keys mới
- `src/lib/i18n/vi.js` → +14 keys mới

**signalEngine.js v2.0 — logic quan trọng:**
- `avgSleepHours` giờ tính vào readiness: ≥8h=+10, 7h=0, 6h=-8, <6h=-15
- `avgStressLevel` giờ tính vào readiness: ≤3=+5, 4–6=0, 7–8=-8, 9–10=-15
- `nightTotalHours` thay thế boolean hadNightRun: 1h=40pts, 2h=60, 3h=75, 4h+=90
- `fuelingConsistencyScore` v2: computed từ (fuelingTrailSessions / trailSessionCount) × 100
  thay vì manual slider — fallback về legacy nếu không có trail data
- `avgGelRatio` + `realFoodRatio` là outputs mới cho race fueling planning
- `legFatigueLoad` từ strength focus: legs=80, full_body=60, core/upper=20

**trainingDb.js v2.0 — logic quan trọng:**
- `aggregateWeekFromSessions(uid, weekId)`:
  - Parse weekId "2026-W21" → Monday/Sunday bounds (ISO 8601)
  - Query sessions trong range bằng where("date", ">=", monday)
  - Strength sessions: extract strengthFocus → legFatigueLoad, không cộng vào distance
  - Cross-train sessions: bỏ qua distance/vertical
  - Back-to-back detection: sort dates → check consecutive calendar days (diffDays === 1)
  - Trail fueling: isTrailTerrain() = trail_easy | trail_technical | mountain | mixed
  - gelRatioSum / gelRatioCount → avgGelRatio (default 50 nếu không có data)
  - Returns null nếu không có sessions trong tuần
- `saveWeeklySignal` nhận aggregated data + context, merge rồi save

**TrainingPage.jsx v2.0 — logic quan trọng:**
- Session form: Activity type (Run / Strength / Cross-train) → conditional fields
- Run: sub-type selector (Easy/Tempo/Interval/Long Run/Vertical/Recovery) thay thế flat TYPE dropdown
- Night modifier: Chip toggle → AnimatePresence reveal nightDurationHours slider (0.5–12h step 0.5)
- Fueling: chỉ render khi `isTrailTerrain(terrain) && activityType === "run"` — không show cho road/strength
- Fueling flow: fuelingUsed chip → AnimatePresence reveal gelRatio slider + fuelingFrequency select
- gelRatio slider display: "GEL 30% · REAL 70%" — dual label real-time
- Strength: MultiChip component cho focus (Legs/Core/Upper/Full Body) — multi-select
- Week Log tab: xóa toàn bộ manual input fields (totalKm, vertical, longestRun, sessionCount, chips)
  → chỉ còn Sleep slider + Stress slider + auto-aggregated preview card
- `refreshPreview()` useCallback: gọi aggregateWeekFromSessions mỗi khi context thay đổi
  hoặc sau khi save session — live preview không cần manual input
- SaveButton disabled nếu preview === null (không có sessions trong tuần)

**fuelingEngine.js v1.0 — logic quan trọng:**
- Phase 1 (manual): kcal = (weight × distance × 0.9) + (weight × vertical/100 × 0.10) × heatMultiplier
- Heat multiplier: +5% per °C above 25°C, +0.3% per % humidity above 70%
- Gut ceiling: 300 kcal/hr × expectedFinishHrs = absorbableKcal
- energyDeficitKcal = max(0, totalEnergyDemand - absorbableKcal)
- Split: gelKcal = absorbable × gelRatio%, realFoodKcal = absorbable × realFoodRatio%
- gelUnitsTotal = ceil(gelKcal / 100), realFoodGrams = realFoodKcal / 2.5
- Per-checkpoint: phân bổ đều (Phase 1) — checkpoints = even distribution of distance/time/kcal
- Hydration per segment: 500ml/hr base + 200ml if temp>28 + 150ml if humidity>70
- Risk flags: ENERGY_DEFICIT (deficit>20%), GUT_RISK (gelRatio>70%), HEAT_DEMAND, FUELING_GAPS
- Confidence: 40 base + 25 if expectedFinishHrs provided + 20 if gelRatio non-default
- Phase field = "1_manual" → Phase 2 (D3) sẽ là "2_gpx"
- **Chưa wire vào RacePage** — file ready, cần separate sprint

**Edge cases:**
- `aggregateWeekFromSessions` returns null nếu không có sessions → Week Log hiển thị
  "noSessionsYet" message và SaveButton bị disable
- `getWeekBounds()` dùng Jan 4 method (ISO 8601 week 1 = week containing Jan 4)
  — đúng cho năm bắt đầu bằng thứ 5 trở đi
- Fueling freq "adhoc" không hiện badge "/Xmin" trong history card
- Session save: nightDurationHours chỉ lưu khi nightRunning === true
- gelRatio / fuelingFrequency chỉ lưu khi fuelingUsed === true — null nếu không dùng
- Strength session không contribute vào totalDistance, totalVertical, longestRunKm
- Cross-train không contribute vào running metrics
- avgGelRatio default = 50 khi chưa có training fueling data → fuelingEngine dùng 50/50 split
- hadNightRun backward compat: nếu nightTotalHours = 0 nhưng hadNightRun = true → effectiveNightHours = 1

### Lưu ý cho Phase tiếp theo
- **fuelingEngine.js cần được wire vào RacePage** — hiển thị fueling plan per checkpoint
  dưới RSI + Prediction section. Cần: athleteProfile.weight, avgGelRatio từ weeklySignals,
  raceData từ form hiện tại. Sprint riêng: "D2 - Race Fueling Display"
- **D3 Pre-Race Intelligence (GPX)** — đã document architecture, locked cho đến khi
  BTC release GPX file (thường 2–4 tuần trước race). Phase 2 fuelingEngine sẽ upgrade
  từ even-distribution → per-segment exact computation từ GPX elevation profile
- **Behavior Engine (P3)** vẫn BLOCKED — cần 3–4 tuần weeklySignals thực tế với
  schema v2 mới (có gelRatio, nightTotalHours, legFatigueLoad)
- **Season Engine (P4)** vẫn PENDING — cần 2+ races registered
- Khi thêm feature mới: luôn check isTrailTerrain() trước khi show fueling fields
- Model string Anthropic: dùng claude-sonnet-4-5 hoặc claude-haiku-4-5 (không có date suffix)

## [D2 - Training Architecture Fix v2.1 — Session Schema Refinement] — DONE 2026-05-24

### Vấn đề gặp phải
- Session type là flat list, không phản ánh đúng thực tế: Road vs Trail là 2 loại hoàn toàn khác nhau
- Trail không cần sub-type intensity (Easy/Tempo...) vì terrain type + distance + D+ đã mô tả đủ session
- "Vertical" sub-type nằm chung với Easy/Tempo/Interval — không đúng về mặt conceptual
- Treadmill không thể tính D+ thực — cần gradient% → D+ equivalent
- Fueling hiển thị cho tất cả terrain kể cả road — không đúng thực tế

### Giải pháp đã chọn
Tách Run thành 2 surface riêng biệt: Road và Trail.
Road: sub-type intensity + nhóm Uphill Training riêng (Vert / Treadmill).
Trail: terrain type (Easy/Technical/Mixed) + D+ + modifiers + fueling.

### Implementation Notes

**Files bị ảnh hưởng:**
- `src/pages/TrainingPage.jsx` → v2.1
- `src/lib/i18n/en.js` → +8 keys
- `src/lib/i18n/vi.js` → +8 keys

**Schema mới:**
Run
└─ runSurface: road | trail
Road
└─ roadSubType: easy | tempo | interval | long_run | recovery | vert | treadmill
└─ Vert: verticalGain D+ (m) — user nhập thực tế
└─ Treadmill: maxGradient (%) → verticalGainEquiv auto-computed
D+ eq = distance(km) × gradient(%) / 100 × 1000
Trail
└─ trailTerrain: trail_easy | trail_technical | mixed
└─ verticalGain D+ (m)
└─ nightRunning + nightDurationHours
└─ backToBack
└─ fuelingUsed → gelRatio% + fuelingFrequency

**UI layout quan trọng:**
- Road: 2 nhóm tách biệt
  - "RUN TYPE": Easy / Tempo / Interval / Long Run / Recovery
  - "UPHILL TRAINING": ⛰️ Vert / 🏃 Treadmill
- Uphill label màu #8B6FD4 — visual differentiation
- D+ field: chỉ hiện khi Trail hoặc Vert
- Gradient field: chỉ hiện khi Treadmill
- D+ equivalent preview: real-time dưới gradient field
- Fueling section: chỉ hiện khi Trail

**Logic quan trọng:**
- `isTreadmill` là derived flag: `sess.roadSubType === "treadmill"` — không phải state toggle
- `isUphillSession = isVertSession || isTreadmill` — control D+/gradient fields
- `verticalGainEquiv` lưu riêng, `verticalGain` = equiv value để aggregate vào weekly signal
- History card: Treadmill hiện `GRAD X%` + `D+ eq. ~Xm`; Vert hiện `D+ Xm`

**Edge cases:**
- Treadmill với distance=0 hoặc gradient=0 → verticalGainEquiv = 0, không crash
- Backward compat: sessions cũ có `runSubType` + `terrain` vẫn render được
  (ROAD_SUBTYPES fallback, TRAIL_TERRAINS fallback về trail_easy)
- Sessions cũ không có `runSurface` → default "road", không break history

### Lưu ý cho Phase tiếp theo
- `trainingDb.js` aggregation dùng `isTrailSurface(s)` = `s.runSurface === "trail"`
  — sessions cũ không có runSurface sẽ không được count là trail session (đúng behavior)
- Treadmill D+ equivalent được aggregate vào `totalVertical` weekly — AI Coach và
  Prediction Engine sẽ thấy vertical load từ treadmill sessions
- Khi build Behavior Engine (P3): leg fatigue từ Vert + Treadmill sessions cần
  weight cao hơn road easy/tempo vì eccentric load lớn hơn

## Phase D3 — Pre-Race Intelligence Phase
  
  Trigger: GPX available (thường 2-4 tuần trước race)
  
  GPX Parser Engine
    └─ Parse waypoints → checkpoint positions (km)
    └─ Parse elevation profile → gain per segment
    └─ Compute gradient % per segment
    └─ Terrain difficulty scoring per segment
  
  Race Plan Refinement Engine  
    └─ Upgrade Phase 1 estimates → exact per-CP plan
    └─ Pacing strategy per segment (gradient-aware)
    └─ Cutoff safety margin per CP (not just overall)
    └─ Night segment identification (cross-ref nightExposure%)
  
  Fueling Plan v2 (GPX-enhanced)
    └─ kcal demand per segment (exact elevation)
    └─ Gel units + real food per CP (exact)
    └─ Hydration per segment (weather × gradient)
    └─ "Drop bag" recommendation nếu CP cho phép
  
  AI Coach — Race Week Briefing
    └─ Segment-by-segment race narrative
    └─ Risk segments (high gain + heat + night overlap)
    └─ Fueling reminder schedule (HH:MM based on pace)

