# ZENX ULTRA — PRODUCT ROADMAP
## Version: v2.0 | Status: Active | Last updated: 2026-05-21

> **Working roadmap** — dùng cùng với `CURRENT_SPRINT.md` và `PROGRESS_CLAUDE.md`.
> Replaces: `FEATURE_ROADMAP.md` + `PROJECT_STATUS.md`
> Module ID prefix: `ZX-` (thay thế `UTI-` cũ)

---

## PHASE D1 — Foundation ✅ COMPLETE

### Infrastructure ✅
- Firebase project: zenx-ultra (Blaze)
- Domain: zenx-ultra.web.app
- GitHub: hatphong-code/zenx-ultra
- Firebase Auth: Google + Email
- Firestore: active
- Cloud Functions: deployed (asia-southeast1)
- Anthropic API: integrated via Cloud Function proxy

### Features Live ✅

| Module ID | Feature | Engine | Status |
|-----------|---------|--------|--------|
| ZX-AUTH-001 | Google Login | Auth Engine | ✅ Done |
| ZX-AUTH-002 | Email Login | Auth Engine | ✅ Done |
| ZX-PROFILE-001 | Athlete Profile Onboarding (4 steps) | Athlete Profile Engine | ✅ Done |
| ZX-PROFILE-002 | Computed athlete features | Athlete Profile Engine | ✅ Done |
| ZX-TRAIN-001 | Weekly Distance | Training Signal Engine | ✅ Done |
| ZX-TRAIN-002 | Vertical Gain | Training Signal Engine | ✅ Done |
| ZX-TRAIN-003 | Longest Run Duration | Training Signal Engine | ✅ Done |
| ZX-TRAIN-004 | Strength Sessions | Training Signal Engine | ✅ Done |
| ZX-TRAIN-005 | Downhill Exposure | Training Signal Engine | ✅ Done |
| ZX-TRAIN-006 | Night Training | Training Signal Engine | ✅ Done |
| ZX-TRAIN-007 | Fueling Ratio | Training Signal Engine | ✅ Done |
| ZX-TRAIN-008 | Back-to-Back Training | Training Signal Engine | ✅ Done |
| ZX-CORE-001 | Readiness Score Engine | Core Model Engine | ✅ Done |
| ZX-CORE-002 | Fatigue Detection Engine | Core Model Engine | ✅ Done |
| ZX-CORE-003 | Load Spike Detection | Core Model Engine | ✅ Done |
| ZX-CORE-004 | Training Consistency Engine | Core Model Engine | ✅ Done |
| ZX-CORE-005 | Foot Durability Index | Core Model Engine | ✅ Done |
| ZX-RACE-001 | Race Severity Index (RSI) | Race Model Engine | ✅ Done |
| ZX-RACE-002 | Race Management | Race Model Engine | ✅ Done |
| ZX-PREDICT-001 | Finish Probability v1.0 | Prediction Engine | ✅ Done |
| ZX-PREDICT-002 | Predicted Finish Time | Prediction Engine | ✅ Done |
| ZX-GEAR-004 | Shoe Lifecycle Tracking | Gear Engine | ✅ Done |
| ZX-GEAR-005 | Trail Pole Lifecycle Tracking | Gear Engine | ✅ Done |
| ZX-COACH-001 | AI Coach — Claude Sonnet | AI Coach Engine | ✅ Done |
| ZX-I18N-001 | VI/EN toggle — full wiring | Localization Engine | ✅ Done |
| ZX-UI-001 | ZenX Carbon Pro dark theme | Presentation Engine | ✅ Done |
| ZX-UI-002 | Mobile-first responsive layout | Presentation Engine | ✅ Done |

---

## PHASE D2 — Intelligence Expansion 🔄 IN PROGRESS

| Sprint | Module | Status | Notes |
|--------|--------|--------|-------|
| P1 | AI Coach API Key Fix | ✅ Done | Key version 6 active |
| P2 | Environment Engine | ✅ Done | Weather fetch, wired vào RSI + Prediction |
| P3 | Behavior Engine | 🔲 Blocked | Cần 3–4 tuần weeklySignals thực tế |
| P4 | Season Engine | 🔲 Pending | Cần 2+ races registered |
| P5 | i18n Complete | ✅ Done | Dashboard + CoachPage + tất cả pages |

### P3 · Behavior Engine — Overtraining Detection
**Prerequisites:** weeklySignals history ≥ 3 tuần
**New file:** `lib/engines/behaviorEngine.js`
**Intelligence signals:**
```
load_spike_index          ← sudden weekly km increase > 15%
recovery_neglect_score    ← consecutive high-load weeks
compliance_trend          ← session count dropping vs plan
fatigue_accumulation      ← overallWeeklyReadiness declining
```
**Deliverables:**
- Behavior risk score (0–100)
- Alert banner trên Dashboard khi risk > 70

### P4 · Season Engine
**Prerequisites:** 2+ races với status "registered" hoặc "target"
**New file:** `lib/engines/seasonEngine.js`
**New Firestore:** `users/{uid}/seasons/{seasonId}`
**Intelligence:**
```
stack_collision_risk    ← gap < 4 tuần giữa 2 races RSI cao
peak_alignment_score    ← training peaks align với A-race
recovery_spacing        ← adequate recovery giữa races
season_rsi_total        ← cumulative season difficulty
```

---

## PHASE D3 — Platform Expansion 📋 PLANNED

### ZenX Trade — Rebrand
- Firebase project: `zenx-trade`
- GitHub repo: `zenx-trade`
- Deploy: zenx-trade.web.app
- Rebrand HTML monolith từ hptrading-mylife.web.app

### ZenX Core — Shared Package Extraction
**When:** Sau khi Ultra + Trade đều có mature engines
```
packages/core/   ← engine abstractions, event contracts
packages/ui/     ← shared design tokens, components
packages/auth/   ← shared Firebase auth
```
Monorepo với Turborepo hoặc nx.

### P6 · Garmin / Strava Integration
**Status:** Not started | **Priority:** Low
- OAuth flow via Cloud Function
- Map Garmin/Strava activity fields to ZenX session schema
- Deduplication logic

---

## PHASE D4 — Intelligence Maturity 📋 PLANNED

### Prediction Engine v2.0
- Probabilistic finish probability (Monte Carlo)
- Historical dropout dataset integration
- Terrain-response modeling

### AI Coach v2.0
- Proactive weekly plan generation (không chỉ Q&A)
- Adaptive plan adjustment based on signal changes
- Race execution strategy generator
- Fueling protocol builder

### ML Pipeline
- Feature store với derived intelligence primitives
- Model drift detection
- A/B testing: rule-based vs ML predictions

---

## BACKLOG — Không có phase cụ thể

| Item | Notes |
|------|-------|
| Course Distance Drift Estimator | Cần race data thực tế |
| Course Confidence Score Engine | Cần race data thực tế |
| Prediction Versioning Engine | Khi prediction logic đủ mature |
| PWA + Firestore offline | Khi có bandwidth |
| Push notifications (FCM) | Khi có user base |
| Phone OTP Login | Auth Engine expansion |
| Facebook Login | Auth Engine expansion |

---

## GEAR ENGINE — MODULE DETAIL

### Implemented Modules

| Module | Status |
|--------|--------|
| ZX-GEAR-004 Shoe Lifecycle Tracking Engine | ✅ Done |
| ZX-GEAR-005 Gear Replacement Predictor | ✅ Done (built into Lifecycle) |

### Planned Modules (D3+)

| Module | Notes |
|--------|-------|
| ZX-GEAR-001 Foot Morphology Profile Module | Cần profile expansion |
| ZX-GEAR-002 Shoe Fit Recommendation Engine | Cần shoe database |
| ZX-GEAR-003 Terrain-Shoe Matching Engine | Cần terrain data |
| ZX-GEAR-006 Brand Integration Interface | D4+ |

---

## SUCCESS METRICS

Tất cả metrics phải **measurable** — ZenX philosophy: "if you can't measure it, it doesn't belong."

| Metric | Target | Measure |
|--------|--------|---------|
| Profile completion rate | > 80% signups | Firestore: onboardingCompleted |
| Weekly signal logging | ≥ 1x/week per active user | weeklySignals count |
| AI Coach sessions | ≥ 2x/week per active user | coachPlans count |
| Prediction accuracy | < 15% error on finish time | Race results vs prediction |
| Gear replacement compliance | Track post-alert behavior | shoe/pole replacement timing |

---

## KNOWN ISSUES

| Issue | Status | Fix |
|-------|--------|-----|
| No data validation on profile inputs | Open | Add min/max checks |
| No offline support | Backlog | PWA + Firestore offline |
| No push notifications | Backlog | FCM integration |
