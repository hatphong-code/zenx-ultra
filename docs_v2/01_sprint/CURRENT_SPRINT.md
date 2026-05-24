# ZENX ULTRA — CURRENT SPRINT
## Last updated: 2026-05-24

---

## PHASE D2 — Intelligence Expansion

| Module | Status | Notes |
|--------|--------|-------|
| P1 · AI Coach API Key Fix | ✅ DONE 05-18 | Key mới active, Coach hoạt động |
| P2 · Environment Engine   | ✅ DONE 05-19 | Weather fetch, env features, wired vào RSI + Prediction |
| P3 · Behavior Engine      | 🔲 BLOCKED | Cần 3-4 tuần data thực tế (schema v2) |
| P4 · Season Engine        | 🔲 PENDING | Cần 2+ races registered |
| P5 · i18n Complete        | ✅ DONE 05-20 | Dashboard + CoachPage wired, vi.js + en.js updated |

## POLISH

| Module | Status |
|--------|--------|
| D2 - Polish — Dashboard Overview | ✅ DONE 2026-05-22 |
| D2 - Polish — TrainingPage | ✅ DONE 2026-05-23 |
| D2 - Polish — RacePage | ✅ DONE 2026-05-23 |
| D2 - Polish — GearPage | ✅ DONE 2026-05-23 |
| D2 - Polish — CoachPage | ✅ DONE 2026-05-23 |

## D2 FEATURES

| Module | Status |
|--------|--------|
| D2 - CoachPage v2 (CHAT/PLAN/HISTORY) | ✅ DONE 2026-05-23 |
| D2 - Landing Page zenx.asia | ✅ DONE 2026-05-23 |
| D2 - Training Architecture Fix | ✅ DONE 2026-05-24 | Session schema v2.1: Road/Trail split, Uphill Training group, Treadmill D+ equiv |

---

## SYSTEM STATUS

| Component | Status |
|-----------|--------|
| Firebase Hosting | ✅ Live — zenx-ultra.web.app |
| Custom Domain | ✅ Live — zenx.asia (DNS verified, SSL active) |
| Landing Page | ✅ Live — zenx.asia/landing |
| Cloud Functions (askCoach) | ✅ Active — asia-southeast1 |
| Cloud Functions (getWeather) | ✅ Active — asia-southeast1 |
| Cloud Functions (generatePlan) | ✅ Active — asia-southeast1 |
| Anthropic API Key | ✅ Valid — version 6 |
| OpenWeather API Key | ✅ Valid — version 2 |
| Firestore | ✅ Active |
| Auth (Google + Email) | ✅ Active |
| AI Coach | ✅ Working |
| Environment Engine | ✅ Working |
| i18n VI/EN | ✅ Complete |
| Training Architecture v2 | ✅ Built — pending deploy |
| Fueling Engine v1 | ✅ Built — pending wire to RacePage |

---

## NEXT OPTIONS

### Option A: D2 - Race Fueling Display
**Chat name:** `D2 - Race Fueling Display`
**Prerequisites:** `fuelingEngine.js` done ✅, RacePage.jsx, raceDb.js, athleteEngine.js
**Deliverables:**
- Wire fuelingEngine vào RacePage
- Hiển thị fueling plan per checkpoint dưới Prediction section
- Input: weight từ profile, avgGelRatio từ weeklySignals, raceData từ form
- Output: kcal demand, gel units, real food grams, per-CP breakdown, risk flags

### Option B: Deploy D2
**Prerequisites:** về đến máy tính
**Steps:**
firebase deploy --only functions
npm run build
firebase deploy --only hosting

**Note:** TrainingPage v2 thay đổi Firestore schema — sessions giờ có activityType,
runSubType, nightDurationHours, fuelingUsed, gelRatio, strengthFocus.
Old sessions vẫn đọc được (backward compat qua defaults).

### Option C: P3 — Behavior Engine (khi đủ data)
**Chat name:** `P3 — Behavior Engine`
**Prerequisites:**
- Cần 3–4 tuần weeklySignals với schema v2 (có gelRatio, nightTotalHours, legFatigueLoad)
- Upload: signalEngine.js v2, trainingDb.js v2, Dashboard.jsx
**Deliverables:**
- Overtraining detection (load spike, recovery neglect, fatigue accumulation)
- Behavior risk score (0–100)
- Alert banner trên Dashboard khi risk > 70

### Option D: P4 — Season Engine (khi đủ races)
**Chat name:** `P4 — Season Engine`
**Prerequisites:** 2+ races với status "registered" hoặc "target"
**Deliverables:**
- Season periodization logic (peak → taper → race → recovery)
- Season readiness score
- Multi-race conflict detection

### Option E: D3 — Pre-Race Intelligence (GPX)
**Chat name:** `D3 - GPX Parser + Race Preparation Engine`
**Prerequisites:**
- BTC release file GPX (thường 2–4 tuần trước race)
- fuelingEngine.js v1 đã wire vào RacePage
**Deliverables:**
- GPX Parser Engine: waypoints → checkpoint positions, elevation per segment, gradient %
- Race Plan Refinement: upgrade Phase 1 estimates → exact per-CP plan
- Fueling Plan v2: kcal per segment (exact), gel/real food per CP, hydration per segment
- AI Coach Race Week Briefing: segment-by-segment narrative, risk segments, fueling schedule

### Option F: ZenX Trade — Alpha Planning
**Chat name:** `ZenX Trade — Architecture`
**When:** Sau khi D2 fully deployed và stable