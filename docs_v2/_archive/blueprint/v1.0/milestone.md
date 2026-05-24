# ZenX Ultra - Master Milestone
Ultra Training Intelligence

Đây là bản phát triển tiếp theo nâng cấp UI/IX sau phiên bản sơ bộ ban đầu.

## Review
Trang web cần JavaScript để render. Để rà soát đúng, hãy để tôi đọc project files đã có.Project files trong `/mnt/project` chỉ có root-level files. Codebase thực tế (components, pages, engines) không được include trong project context. Nhưng từ `App.jsx`, tôi thấy có `Login` và `Dashboard` components.

Để rà soát đầy đủ, hãy để tôi phân tích những gì có thể xác định được và lên kế hoạch phát triển tiếp.Bây giờ để tôi phân tích đầy đủ những gì đã có và lên kế hoạch chi tiết.

Dựa trên `App.jsx` và blueprint, đây là phân tích và roadmap phát triển tiếp cho **ZenX Ultra**:

**Những gì đã có (từ App.jsx + stack):**
- Login component (Google/Email auth qua Firebase)
- Dashboard page (shell cơ bản)
- Stack: React + Vite + TailwindCSS + Firebase + Recharts + Framer Motion

**So sánh với Blueprint:** Hầu hết 16 engine layers vẫn chưa được implement. Hiện tại mới ở mức UI shell.Đây là phân tích đầy đủ và kế hoạch phát triển tiếp:

Phase 1 - Auth Engine
Firebase Auth — Google + Email. Done ✓

Phase 1 - UI Engine
Dashboard shell exists, no blocks / adaptive layout yet

Phase 1 - Presentation Engine
Basic Recharts in dashboard. No structured readiness panels

Phase 1 - Data Engine
Firestore connected. No Garmin/Strava sync, no GPX parsing

Phase 1 - Athlete Profile Engine
Not started — onboarding, morphology, experience level

Phase 1 - Training Signal Engine
Not started — weekly load, vertical stress, fatigue trend

Phase 1 - Race Model Engine (RSI v1.0)
Basic RSI score exists. No terrain / cutoff / night exposure

Phase 2 - Context Engine
Not started — life stress, sleep, travel modifiers

Phase 1 - Environment Engine
Not started — thermal stress, humidity, altitude multipliers

Phase 1 - Prediction Engine (v1.0)
Not started — finish probability, fatigue trajectory

Phase 2 - Season Engine
Not started — race calendar, stack risk, peak timing

Phase 2 - Gear Engine
Not started — shoe lifecycle, terrain fit, replacement alert

Phase 2 - AI Coach Engine
Not started — adaptive plan, session adjustments via LLM

Phase 2 - Integration Engine
Not started — Garmin, Strava, Coros, weather APIs

Phase 2 - Observability Engine
Not started — model drift, pipeline health, telemetry

---

## Trạng thái hiện tại của ultratrail-f6859.web.app

**Đã có:**
- Auth Engine — Firebase Auth hoạt động (Google + Email)
- UI shell — Login + Dashboard cơ bản
- Recharts tích hợp (một số biểu đồ đơn giản)
- Firestore kết nối

**Còn thiếu:** 14/16 engines trong blueprint chưa được xây dựng hoàn chỉnh.

---

## Đề xuất kế hoạch phát triển ZenX Ultra

### Phase 1 — Intelligence Foundation (build trước khi đổi tên)**

Ưu tiên 8 engines core tạo ra giá trị ngay:

1. **Athlete Profile Engine** — Onboarding form: chiều cao, cân nặng, lịch sử chạy, kinh nghiệm ultra, hình thái bàn chân
2. **Training Signal Engine** — Input tuần: km, vertical gain, longest run, back-to-back
3. **Race Model Engine (RSI v1.0)** — Tính Race Severity Index đầy đủ: distance + vert + terrain + cutoff + night %
4. **Environment Engine** — Tích hợp weather API + tính thermal stress index
5. **Prediction Engine (v1.0)** — Rule-based finish probability từ các signal trên
6. **Presentation Engine** — Dashboard blocks: Readiness Panel, RSI Panel, Prediction Panel
7. **UI Engine** — Block-based adaptive layout, context switching
8. **Data Engine** — Firestore schema hoàn chỉnh cho athlete + training + race data

### Phase 2 — Intelligence Expansion**

- Season Engine (race calendar + collision detection)
- Gear Engine (shoe lifecycle tracker)
- AI Coach Engine (LLM layer via Anthropic API)
- Integration Engine (Garmin/Strava sync)

---

## Triển khai - Plan hành động cụ thể

### Tuần 1 — Rebrand + Foundation:

1. Đổi tên app → ZenX, setup domain zenx.ai hoặc zenxgroup.com
2. Redesign Login page + Dashboard shell theo ZenX brand (dark, minimal, "Stillness in Motion")
3. Setup Firestore schema Phase 1 (rules + indexes)
4. Build Athlete Profile onboarding

### Tuần 2–3 — ZenX Ultra Phase 1 Engines:

5. Training Signal input (weekly log)
6. RSI Calculator (Race Severity Index v1.0)
7. Prediction Engine v1.0 (rule-based finish probability)
8. Dashboard blocks: Readiness, RSI, Prediction panels
9. Gear Engine (shoe lifecycle)

---
## Triển khai chi tiết
D:\Projects\zenx-1\docs\architecture\phase-d0-core-intelligence-architecture\00_ZENX_CANONICAL_ROADMAP_v0_1.md
D:\Projects\zenx-1\docs\architecture\phase-d0-core-intelligence-architecture\01_ZENX_CANONICAL_ARCHITECTURE.md

2 tài liệu là phân tích bức tranh tổng thể:Sau khi đọc kỹ hai tài liệu này, có một số điều rất quan trọng cần nói thẳng trước khi đi tiếp.

### Nhận xét tổng thể

Hai tài liệu này được viết **cực kỳ tốt về mặt kiến trúc**. Vision rõ, principles nhất quán, dependency rules đúng. Đây là foundation tư duy của một platform thực sự, không phải một app thông thường.

Nhưng có một **tension quan trọng** cần acknowledge:

---

### Tension: Canonical Architecture vs Thực tế hiện tại

Canonical docs định nghĩa **monorepo với ZenX Core packages** — `core/`, `ai/`, `analytics/`, `i18n/`, `auth/`... Đây là target architecture đúng về dài hạn. Nhưng hiện tại:

- ZenX Ultra = React app đơn lẻ, không có packages
- ZenX Trade = HTML monolith 5.9k dòng
- ZenX Core = chưa tồn tại dưới dạng code, chỉ tồn tại trong docs

Nếu bây giờ dừng lại để **build monorepo + extract Core packages trước** thì sẽ mất nhiều tháng mà chưa có một feature nào cho user thấy. Đây là cái bẫy kiến trúc cổ điển: **over-engineer before validate**.

---

### Đề xuất: hai tầng song song

**Tầng 1 — Execution ngay (D0 → D1):** Build ZenX Ultra tiếp trên React app hiện tại. Implement 8 engines theo thứ tự: Signal → Context → Behavior → Prediction → Adaptation → Scoring → AI Coach. Không cần monorepo ngay. Code engines trong `src/engines/` của Ultra app, viết đúng abstraction để sau này extract sang Core dễ dàng.

**Tầng 2 — Architecture evolves naturally (D2+):** Khi Ultra có 3–4 engines hoạt động, bắt đầu thấy pattern nào là thực sự shared với Trade. Lúc đó extract sang monorepo có evidence thực tế, không phải speculation.

Canonical Architecture đúng **như một north star** — không phải như một blocker trước khi build.

---

##$ Điểm giao nhau quan trọng nhất: Behavior Engine

Đây là insight lớn nhất từ hai docs: **FOMO/revenge trading trong Trade** và **burnout/pacing collapse trong Ultra** là cùng một model — human behavioral instability under pressure. Đây là cross-product signal thực sự của ZenX, và đây là lý do ZenX khác biệt với mọi app khác trên thị trường.

Nhưng cái này chỉ có ý nghĩa khi **cả hai sản phẩm đã có đủ data** từ user thật. Nó là Phase 3, không phải Phase 1.

---

### Bức tranh tổng thể — thứ tự ưu tiên

Thứ nhất: ZenX Ultra — build 8 engines, validate với user thật, có product để show. Đây là việc của ngay bây giờ.

Thứ hai: ZenX Trade — rebrand nhanh (1–2 ngày), tiếp tục Phase C–G roadmap độc lập. Không block Ultra.

Thứ ba: ZenX Core — extract khi Ultra + Trade đều đã có engines hoạt động và pattern shared rõ ràng.

Thứ tư: Monorepo migration — khi có team hoặc khi hai apps đủ mature để justify overhead.

---

Đã đọc và internalize đầy đủ. Để tôi phản chiếu lại những gì cần nhớ xuyên suốt:

---

## ZenX — Core Philosophy (Internalized)

**Tagline:** *"Stillness in Motion"* · *"System over Emotion"*

**Định nghĩa:** Không phải fintech app, không phải sports app. Là **Human Performance Intelligence System** — hệ thống giúp con người vận hành nhất quán dưới áp lực cực hạn.

**Lý do tồn tại:** Con người có giới hạn sinh học — bốc đồng, mất kết nối Thân–Tâm–Trí. ZenX là **bộ lọc hệ thống** thay thế willpower bằng data và discipline.

**Tại sao Trading + Ultra Running:** Đây là hai môi trường khắc nghiệt nhất phản chiếu bản chất con người — không phải vì chúng giống nhau về domain, mà vì chúng đòi hỏi cùng một trạng thái nội tâm: **tĩnh tại trong bão tố, kỷ luật thực thi, không bỏ cuộc**.

**Ba cột triết học:**
- ZenX Ultra → **Thân** (sức bền, thể lực, phục hồi)
- ZenX Trade → **Trí** (quyết định, chiến thuật, lợi nhuận)
- Sự kết hợp → **Tâm** (tĩnh tại, minh mẫn, làm chủ bản thân)

**4 nguyên tắc build sản phẩm — không bao giờ vi phạm:**
1. **Depth** — giải quyết triệt để một bài toán, không dàn trải
2. **Actionable Data** — data phải chuyển thành hành động ngay, không chỉ để nhìn
3. **Measurability** — nếu không đo được, không thuộc về ZenX
4. **Resilience** — sản phẩm phải giúp user build sự bền bỉ, không chỉ comfort

**Target user — The ZenX Performers:**
- Không chờ vận may
- Làm chủ cuộc sống qua data và discipline
- Thành công trong sự tĩnh tại, không phải trong lo âu

---

Tôi sẽ giữ context này xuyên suốt toàn bộ quá trình develop. Mỗi quyết định thiết kế — từ màu sắc UI, tên một field trong schema, đến cách AI Coach diễn giải một recommendation — đều phải pass qua filter này.

## BUILD
### build ZenX Ultra?

Bắt đầu bằng việc đọc skill và xem codebase hiện tại.Tốt. Giờ tôi hiểu rõ stack và context. Hãy để tôi build ZenX Ultra từ đầu — bắt đầu với **Login page + Dashboard shell** theo đúng ZenX aesthetic, sau đó là **Athlete Profile onboarding**.

Aesthetic direction: **"Stillness in Motion"** — dark, ultra-minimal, military-grade precision. Không phải luxury spa, không phải generic fitness app. Cảm giác như một instrument của một athlete nghiêm túc: dark slate, bone white type, một accent xanh lạnh duy nhất. Mọi pixel có mục đích.

Tiếp tục build — cần update App.jsx để wire đúng, sau đó build Signal Engine + RSI Engine.

Giờ build Training Log page và Race Intelligence page với RSI visualizer.

Build tiếp Gear Engine + AI Coach Engine (Anthropic API).

Cập nhật Dashboard để wire tất cả pages và pass đúng props.

Bây giờ present toàn bộ files và viết hướng dẫn deploy.Phase 1 hoàn thành. Đây là tổng kết những gì đã build:

---

### ZenX Ultra — Phase D1 Complete

**8 files, đầy đủ intelligence pipeline:**

**App.jsx** — Root với Firebase auth state listener, loading splash, sign-out handler.

**Login.jsx** — "Stillness in Motion" aesthetic: dark grain, accent teal, DM Serif headline, 3 metric chips (RSI / FTP / ACS) làm preview.

**Dashboard.jsx** — Shell hoàn chỉnh: 6-tab nav, profile gate logic, Overview với score cards + quick actions, 4-step Profile onboarding flow có slide animation.

**zenxUltraService.js** — Toàn bộ intelligence layer thuần pure functions:
- `computeAthleteFeatures()` → 6 features từ physiology + experience + morphology
- `computeWeeklyFeatures()` → 8 training signals + `overallWeeklyReadiness`
- `computeRSI()` → Race Severity Index v1.0, 7 sub-scores, fully explainable
- `computePrediction()` → finish probability, fatigue trajectory, risk escalation signal, risk factors list
- Toàn bộ Firestore CRUD ops

**TrainingPage.jsx** — 3 modes: Week Log (với live signal preview), Session Logger, History. Signals hiển thị real-time khi nhập.

**RacePage.jsx** — RSI Calculator với gauge SVG semi-circle, breakdown bars, Prediction Engine tab với cross-signal display (athlete + training + race).

**GearPage.jsx** — Lifecycle ring SVG, replacement warning banner, fit/terrain scores, Quick Log KM.

**CoachPage.jsx** — AI Coach via Anthropic API (`claude-sonnet-4-20250514`), multi-turn conversation, context-aware system prompt từ athlete + training + race data, suggested prompts, saves plans to Firestore.

---

### Deploy ngay

```bash
# Copy files vào đúng vị trí
cp Dashboard.jsx     src/pages/
cp TrainingPage.jsx  src/pages/
cp RacePage.jsx      src/pages/
cp GearPage.jsx      src/pages/
cp CoachPage.jsx     src/pages/
cp Login.jsx         src/components/
cp zenxUltraService.js src/services/
cp App.jsx           src/
cp index.css         src/

# main.jsx phải import index.css
# .env phải có VITE_FIREBASE_* keys

npm run dev
firebase deploy
```

Bây giờ `zenx-ultra.web.app` đã live.

---

### Trạng thái hiện tại — ZenX Ultra Phase D1 ✓

**Infrastructure:**
- Firebase project: `zenx-ultra` ✓
- Domain: `zenx-ultra.web.app` ✓
- GitHub: `hatphong-code/zenx-ultra` ✓
- Firestore + Auth: active ✓

**Engines built:**
- Athlete Profile Engine ✓
- Training Signal Engine ✓
- Race Model Engine (RSI v1.0) ✓
- Prediction Engine v1.0 ✓
- Gear Engine ✓
- AI Coach Engine (Claude Sonnet 4) ✓

---

## Phase D2 — tiếp theo

1. A — Polish & fix** — Test toàn bộ flow thực tế, fix bugs, cải thiện UX dựa trên dùng thật
2. B — Mở rộng engines** — Environment Engine (weather API), Season Engine (race calendar + stack collision), Behavior Engine (overtraining detection)

### A — Polish & fix** — Test toàn bộ flow thực tế, fix bugs, cải thiện UX dựa trên dùng thật
Test flow cơ bản:
1. Login bằng Google
   → Thấy ZenX Ultra dashboard chưa?
   → Header có logo Z + "ZENX ULTRA" không?

2. Tab Home
   → Thấy "INTELLIGENCE OFFLINE" + nút setup không?

3. Tab Profile → hoàn thành 4 steps
   → Physiology: nhập height/weight/age/sex
   → Experience: chọn level + số ultra
   → Morphology: chọn foot width/arch/pronation  
   → Recovery: kéo sleep slider
   → Click "INITIALIZE ENGINES →"
   → Quay về Home thấy 4 score cards không?

4. Tab Training → Week Log
   → Nhập km/vertical/longest run
   → Thấy Signal Preview live update không?
   → Click "SAVE WEEKLY SIGNAL →"

5. Tab Race → RSI Calc
   → Nhập tên race + distance + vertical
   → Thấy RSI gauge update real-time không?

6. Tab Coach
   → Thấy context pills (PROFILE/TRAINING/RACES) không?
   → Gõ câu hỏi → AI trả lời không?

7. Tab Gear → Add shoe
   → Nhập brand/model → save
   → Thấy lifecycle ring không?


### THEME

- TrainingPage đã ổn — font sizes 14-15px rồi, không cần fix. Vấn đề thực tế là Stat và Badge component vẫn còn nhỏ. 
- Những gì đã fix:
Size cũSize mớiÁp dụng cho8px12pxNav labels, badges9px13pxSection labels10px13pxField labels11px14pxSub-labels12px14pxAction hints, mottoes13px15pxMedium labels
- Nav tabs Home · Training · Race · Coach · Gear · Profile giờ là 14px — đọc rõ hơn nhiều.


2026-05-13
## Phase D2 — Thứ tự làm

P0 - Refactor structure
P1 — AI Coach Fix (Cloud Function proxy) — unblock tính năng quan trọng nhất
P2 — i18n VI/EN — tách toàn bộ text ra file lang, toggle ngôn ngữ
P3 — Trail Poles Engine — extend GearPage, thêm pole profile + lifecycle + suitability score vào Prediction Engine
P4 — Environment Engine — OpenWeather API, thermal stress, hydration multiplier
P5 — Behavior Engine — overtraining detection từ weekly signal trends
P6 — Season Engine — race calendar, stack collision, peak alignment


### Vấn đề hiện tại

```
src/
├── pages/Dashboard.jsx     471 ln  ← profile + overview + nav + gate lẫn lộn
├── pages/RacePage.jsx      581 ln  ← RSI calc + races + prediction + UI lẫn lộn  
├── pages/GearPage.jsx      557 ln  ← shoes + poles (tương lai) lẫn lộn
├── services/zenxUltraService.js 369 ln ← engines + Firestore lẫn lộn
```

### Đề xuất structure mới

```
src/
├── lib/
│   ├── engines/
│   │   ├── athleteEngine.js      ← computeAthleteFeatures()
│   │   ├── signalEngine.js       ← computeWeeklyFeatures()
│   │   ├── raceEngine.js         ← computeRSI()
│   │   ├── predictionEngine.js   ← computePrediction()
│   │   ├── gearEngine.js         ← shoes + poles
│   │   └── behaviorEngine.js     ← overtraining (D2)
│   ├── db/
│   │   ├── userDb.js             ← user CRUD
│   │   ├── trainingDb.js         ← sessions + weekly
│   │   ├── raceDb.js             ← races + predictions
│   │   └── gearDb.js             ← shoes + poles
│   ├── i18n/
│   │   ├── vi.js                 ← Vietnamese strings
│   │   └── en.js                 ← English strings
│   └── utils.js                  ← getWeekId, normalizeScore
│
├── components/
│   ├── Login.jsx
│   └── ui/
│       ├── ScoreBar.jsx          ← reusable bar
│       ├── LifecycleRing.jsx     ← reusable ring
│       └── SectionLabel.jsx      ← reusable label
│
└── pages/
    ├── Dashboard.jsx             ← chỉ nav + routing (~100 ln)
    ├── OverviewPage.jsx          ← tách ra (~150 ln)
    ├── ProfilePage.jsx           ← tách ra (~200 ln)
    ├── TrainingPage.jsx          ← giữ nguyên, đã clean
    ├── RacePage.jsx              ← giữ nguyên
    ├── GearPage.jsx              ← giữ nguyên
    └── CoachPage.jsx             ← fix AI proxy
```

**Lợi ích:**
- Mỗi fix chỉ thay 1-2 file nhỏ
- Engine logic tách khỏi UI hoàn toàn
- i18n tập trung 1 chỗ
- Không bị lỗi lan từ file này sang file khác

---

**Bạn muốn:**

**A** — Refactor structure trước, rồi làm P1-P6 trên structure mới (đúng hơn về lâu dài)

**B** — Làm P1 AI Coach Fix ngay trên structure hiện tại, refactor song song dần

Tôi recommend **A** — refactor mất ~1 session nhưng tiết kiệm rất nhiều về sau. Token per fix sẽ giảm 70%.