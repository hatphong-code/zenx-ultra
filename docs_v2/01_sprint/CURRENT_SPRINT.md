# ZENX ULTRA — CURRENT SPRINT
## Last updated: 2026-05-25

---

## PHASE D2 — Intelligence Expansion

| Module | Status | Notes |
|--------|--------|-------|
| P1 · AI Coach API Key Fix | ✅ DONE 05-18 | Key v6 active |
| P2 · Environment Engine   | ✅ DONE 05-19 | Weather → RSI + Prediction |
| P3 · Behavior Engine      | 🔲 BLOCKED | Cần 3-4 tuần data schema v2 |
| P4 · Season Engine        | 🔲 PENDING | Cần 2+ races registered |
| P5 · i18n Complete        | ✅ DONE 05-20 | Full VI/EN coverage |

## POLISH

| Module | Status |
|--------|--------|
| D2 - Polish — Dashboard Overview | ✅ DONE 2026-05-22 |
| D2 - Polish — TrainingPage       | ✅ DONE 2026-05-23 |
| D2 - Polish — RacePage           | ✅ DONE 2026-05-23 |
| D2 - Polish — GearPage           | ✅ DONE 2026-05-23 |
| D2 - Polish — CoachPage          | ✅ DONE 2026-05-23 |
| UI Polish — Full Review          | ✅ DONE 2026-05-25 |

## D2 FEATURES

| Module | Status | Notes |
|--------|--------|-------|
| D2 - CoachPage v2 (CHAT/PLAN/HISTORY)    | ✅ DONE 05-23 | |
| D2 - Landing Page zenx.asia              | ✅ DONE 05-23 | Live |
| D2 - Training Architecture Fix v2.1      | ✅ DONE 05-24 | Road/Trail/Treadmill |
| D2 - Race Fueling Intelligence           | ✅ DONE 05-24 | ⚠ pending deploy |
| D2 - Race Intelligence (Engine v2 + UX)  | ✅ DONE 05-24 | ⚠ pending deploy |
| D2 - RSI CALC Tab Polish                 | ✅ DONE 05-25 | Read-only env snapshot |
| D2 - Post-Race Status Logic (Sprint B1)  | ✅ DONE 05-25 | Cancel/DNF/DNS + date-based |
| D2 - RaceForm UX Reorder                 | ✅ DONE 05-25 | Field order + Multi-Day auto |
| D2 - Weather Intelligence Fix            | ✅ DONE 05-25 | Forecast always, real min/max |
| D2 - Post-Race Intelligence Sprint B2    | ✅ DONE 05-25 | raceOutcomes schema |
| D2 - Post-Race Intelligence Sprint B3    | ✅ DONE 05-25 | AI Coach re-plan |
| Behavior Engine (P3)                     | 🔲 BLOCKED | |
| Season Engine (P4)                       | 🔲 PENDING | |

---

## SYSTEM STATUS

| Component | Status |
|-----------|--------|
| Firebase Hosting          | ✅ Live — zenx-ultra.web.app |
| Custom Domain             | ✅ Live — zenx.asia |
| Landing Page              | ✅ Live — zenx.asia/landing |
| Cloud Functions (askCoach)    | ✅ Active |
| Cloud Functions (getWeather)  | ✅ Active — v2.3 always forecast |
| Cloud Functions (generatePlan)| ✅ Active |
| Anthropic API Key         | ✅ Valid — version 6 |
| OpenWeather API Key       | ✅ Valid — version 2 |
| Firestore + Auth          | ✅ Active |
| raceEngine.js             | ✅ v2.0 — ⚠ pending deploy |
| predictionEngine.js       | ✅ v2.0 — ⚠ pending deploy |
| fuelingEngine.js          | ✅ v1.1 — ⚠ pending deploy |
| athleteEngine.js          | ✅ v1.1 — ⚠ pending deploy |
| environmentEngine.js      | ✅ v1.1 — ⚠ pending deploy |
| raceDb.js                 | ✅ v2.2 — ⚠ pending deploy |
| RacePage.jsx              | ✅ v3.2 — ⚠ pending deploy |
| functions/index.js        | ✅ v2.3 — ⚠ pending deploy |
| ScoreBar.jsx              | ✅ UI Polish — ⚠ pending deploy |
| SectionLabel.jsx          | ✅ UI Polish — ⚠ pending deploy |
| ErrorBanner.jsx           | ✅ UI Polish — ⚠ pending deploy |
| SaveButton.jsx            | ✅ UI Polish — ⚠ pending deploy |
| LifecycleRing.jsx         | ✅ UI Polish — ⚠ pending deploy |

---

## NEXT OPTIONS

### Option A: D2 - Post-Race Intelligence Sprint B2 (next)
**Chat name:** `D2 - Post-Race Intelligence Sprint B2`
**Scope:**
- Firestore: `users/{uid}/raceOutcomes/{raceId}`
- COMPLETED checklist: finish time, injury notes, health status, fueling assessment, rating
- DNF root cause analysis form
- DNS reason capture
- RacePage: expand RaceActionPanel với full checklist UI

### Option B: Deploy D2 batch
**Files cần deploy cùng lúc:**
```
raceEngine.js
predictionEngine.js
fuelingEngine.js
athleteEngine.js
environmentEngine.js v1.1
raceDb.js v2.2
RacePage.jsx v3.2
functions/index.js v2.3
ScoreBar.jsx, SectionLabel.jsx, ErrorBanner.jsx, SaveButton.jsx, LifecycleRing.jsx
en.js / vi.js (với tất cả keys mới)
GearPage.jsx (1 line: toeScore #6C7EF0)
Dashboard.jsx (Monday banner touch target + ErrorBanner inline)
```

### Option C: D2 - Post-Race Intelligence Sprint B3
**Prerequisites:** B2 done
**Scope:** AI Coach Post-Race Re-Plan Cloud Function

### Option D: P3 — Behavior Engine (khi đủ data)
**Prerequisites:** 3–4 tuần weeklySignals schema v2

### Option E: P4 — Season Engine (khi đủ races)
**Prerequisites:** 2+ races registered/target