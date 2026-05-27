# ZENX ULTRA — CURRENT SPRINT
## Last updated: 2026-05-25

---

## PHASE D2 — Intelligence Expansion ✅ COMPLETE — 2026-05-25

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
| D2 - Race Fueling Intelligence           | ✅ DONE 05-24 | Deployed |
| D2 - Race Intelligence (Engine v2 + UX)  | ✅ DONE 05-24 | Deployed |
| D2 - RSI CALC Tab Polish                 | ✅ DONE 05-25 | Read-only env snapshot |
| D2 - Post-Race Status Logic (Sprint B1)  | ✅ DONE 05-25 | Cancel/DNF/DNS + date-based |
| D2 - RaceForm UX Reorder                 | ✅ DONE 05-25 | Field order + Multi-Day auto |
| D2 - Weather Intelligence Fix            | ✅ DONE 05-25 | Forecast always, real min/max |
| D2 - Post-Race Intelligence Sprint B2    | ✅ DONE 05-25 | raceOutcomes schema |
| D2 - Post-Race Intelligence Sprint B3    | ✅ DONE 05-25 | AI Coach re-plan · Deployed |
| Behavior Engine (P3)                     | 🔲 BLOCKED | Cần 3-4 tuần data |
| Season Engine (P4)                       | 🔲 PENDING | Cần 2+ races |

---

## PHASE D3 — Pre-Race Intelligence 🔄 ACTIVE

| Module | Status | Notes |
|--------|--------|-------|
| D3-F0a: Race DB Schema + Seed     | ✅ DONE 2026-05-25 | Architecture finalized |
| D3-Admin UI                       | ✅ DONE 05-26 |
| D3-S1: Schema Foundation v3.0     | ✅ DONE 05-26 |         |
| D3-F0b: RaceForm Integration      | ✅ DONE 05-26 | Prerequisites: Admin UI & F0a ✅|
| Qualifications Schema + Seed      | 🔲 NEXT | seedRaces.js + Admin editor + badges data |
| D3-F0b: Edit RaceForm Integration | 🔲 PLANNED    |
| D3-F1: Nutrition Checklist Engine | ✅ DONE  2026-05-25 | (v1.0 + v1.1 Race Template System - không cần GPX)
| D3-F2: Pre-Race Checklist Page UI | ✅ DONE  2026-05-25 | Prerequisites: F1 |
| RacePage Weather City Fix         | ✅ | 05-26 | event.location > startLocation for weather API |
| D3-F3: GPX Parser + Race Plan     | 🔒 LOCKED | GPX từ BTC 2-4 tuần trước race |
| D3-F4: PDF Export                 | 🔲 PLANNED | Prerequisites: F2 |






---

## SYSTEM STATUS

| Component | Status |
|-----------|--------|
| Firebase Hosting              | ✅ Live — zenx-ultra.web.app |
| Custom Domain                 | ✅ Live — zenx.asia |
| Landing Page                  | ✅ Live — zenx.asia/landing |
| Cloud Functions (askCoach)    | ✅ Active |
| Cloud Functions (getWeather)  | ✅ Active — v2.3 always forecast |
| Cloud Functions (generatePlan)| ✅ Active |
| Cloud Functions (generatePostRacePlan) | ✅ Active — v2.4 Sprint B3 |
| Anthropic API Key             | ✅ Valid — version 6 |
| OpenWeather API Key           | ✅ Valid — version 2 |
| Firestore + Auth              | ✅ Active |
| raceEngine.js                 | ✅ v2.0 — Deployed |
| predictionEngine.js           | ✅ v2.0 — Deployed |
| fuelingEngine.js              | ✅ v1.1 — Deployed |
| athleteEngine.js              | ✅ v1.1 — Deployed |
| environmentEngine.js          | ✅ v1.1 — Deployed |
| raceDb.js                     | ✅ v2.2 — Deployed |
| RacePage.jsx                  | ✅ v3.2 — Deployed |
| functions/index.js            | ✅ v2.4 — Deployed |
| RaceOutcomePanel.jsx          | ✅ v1.1 (B2+B3) — Deployed |
| ScoreBar.jsx                  | ✅ UI Polish — Deployed |
| SectionLabel.jsx              | ✅ UI Polish — Deployed |
| ErrorBanner.jsx               | ✅ UI Polish — Deployed |
| SaveButton.jsx                | ✅ UI Polish — Deployed |
| LifecycleRing.jsx             | ✅ UI Polish — Deployed |
| en.js / vi.js                 | ✅ B3 keys — Deployed |

---

## NEXT OPTIONS

### Option A: D3-F1 — Nutrition Checklist Engine (recommended)
**Chat name:** `D3 - Nutrition Checklist Engine`
**Scope:** `checklistEngine.js` — pre-race nutrition & gear checklist logic
**Prerequisites:** none — làm được ngay
**Template base:** `20241212_Check_list_-_Prenn_Trail_Summit.xlsx`

### Option B: P3 — Behavior Engine (khi đủ data)
**Prerequisites:** 3–4 tuần weeklySignals schema v2

### Option C: P4 — Season Engine (khi đủ races)
**Prerequisites:** 2+ races registered/target