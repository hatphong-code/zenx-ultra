# ZENX — CANONICAL ROADMAP v0.3
## Last updated: 2026-05-24
### Status: Active Execution

---
artifact: ZENX_CANONICAL_ROADMAP
version: v0.3
status: canonical
phase: D2
last_updated: 2026-05-24

---

# 0. CORE IDENTITY

**Brand:** ZenX  
**Positioning:** Human Performance Intelligence System  
**Philosophy:** Stillness in Motion · System over Emotion  
**Loop:** Measure → Model → Predict → Optimize → Adapt

---

# 1. ECOSYSTEM STRUCTURE

```
ZenX Core
    ↓
ZenX Trade    ZenX Ultra
```

---

# 2. CANONICAL INTELLIGENCE ENGINES

```
Signal Engine
Context Engine
Behavior Engine
Prediction Engine
Adaptation Engine
AI Coach Engine
Feedback Engine
Scoring Engine
Fueling Engine         ← ZenX Ultra specific
Race Intelligence Engine ← ZenX Ultra specific v2.0
Post-Race Engine       ← ZenX Ultra specific (D2-PR, planned)
```

---

# 3. ARCHITECTURE PRINCIPLES

- Architecture-first, không feature-driven
- Deterministic engines → AI explains, engines decide
- Explainable AI: reasoning + confidence + uncertainty
- Human-centered: AI augments, không thay thế

---

# 4. EXECUTION LOG

## Phase D0 — Architecture Baseline ✅ COMPLETE

| Artifact | Status |
|----------|--------|
| ZENX_CANONICAL_ROADMAP | ✅ Done |
| ZENX_CANONICAL_ARCHITECTURE | ✅ Done |
| ZENX_ULTRA_MASTER | ✅ Done |

---

## Phase D1 — ZenX Ultra Core Engines ✅ COMPLETE — 2026-05

| Engine | Status | Version |
|--------|--------|---------|
| Athlete Profile Engine | ✅ | v1.1 (+ gutProfile) |
| Training Signal Engine | ✅ | v2.0 |
| Race Model Engine (RSI) | ✅ | v2.0 |
| Prediction Engine | ✅ | v2.0 |
| Gear Engine | ✅ | v1.1 |
| Scoring Engine | ✅ | v1.0 |
| AI Coach Engine | ✅ | v1.0 |
| Environment Engine | ✅ | v1.0 |
| Fueling Engine | ✅ | v1.1 |

---

## Phase D2 — Intelligence Expansion 🔄 IN PROGRESS

| Module | Status | Date | Notes |
|--------|--------|------|-------|
| AI Coach API Key Fix | ✅ Done | 05-18 | |
| Environment Engine | ✅ Done | 05-19 | |
| i18n Complete | ✅ Done | 05-20 | |
| Dashboard Polish | ✅ Done | 05-22 | |
| All Pages Polish | ✅ Done | 05-23 | |
| CoachPage v2 | ✅ Done | 05-23 | CHAT/PLAN/HISTORY |
| Landing Page zenx.asia | ✅ Done | 05-23 | Live |
| Training Architecture v2.1 | ✅ Done | 05-24 | Road/Trail/Treadmill |
| Race Fueling Intelligence | ✅ Done | 05-24 | ⚠ pending deploy |
| Race Intelligence v2 | ✅ Done | 05-24 | ⚠ pending deploy |
| RSI CALC Tab Polish | 🔲 Next | — | Small sprint |
| **Post-Race Intelligence** | 🔲 Next | — | **Hạng mục lớn — 3 sprints** |
| Behavior Engine (P3) | 🔲 Blocked | — | Cần 3-4 tuần data |
| Season Engine (P4) | 🔲 Pending | — | Cần 2+ races |

### ⚠ Pending Deploy (cùng 1 batch)
```
raceEngine.js v2.0       → totalCutoffHrs, perCpAnalysis, classifyCutoffStructure
predictionEngine.js v2.0 → estimatedFinishHrs, cutoffSafetyMargin, perCpCutoffStatus
fuelingEngine.js v1.1    → computeCarriedFoodList, resolveFuelingProfile
athleteEngine.js v1.1    → gutProfile passthrough
raceDb.js v2.1           → updateRace, deleteRace, saveRaceFuelingOutcome, getRaceHistory
RacePage.jsx v3.0        → MY RACES | RSI CALC | PREDICTION flow, RaceForm component
en.js / vi.js            → ~60 keys mới tổng cộng
```

### Post-Race Intelligence (D2-PR) — 3 Sprints

**Sprint B1: Race Status Logic + Pre-Race Cancel**
- Pre-race: "CANCEL RACE" + reason (injury / schedule_conflict / personal)
- Post-race: COMPLETED / DNF / DNS với date-based display logic
- Firestore: `race.cancelledReason`, `race.status` expanded schema

**Sprint B2: Post-Race Checklist**
- COMPLETED: finish time, injury notes, health status, fueling assessment, rating
- DNF root cause: training_volume / pace / fueling / health / weather / gear / mental / cutoff
- DNS reason: injury / illness / personal / scheduling
- Firestore: `users/{uid}/raceOutcomes/{raceId}`

**Sprint B3: AI Coach Post-Race Re-Plan**
- Input: raceOutcome → AI generates recovery timeline + return-to-training
- Next race planning recommendation
- Cloud Function: `generatePostRacePlan`
- Firestore: `users/{uid}/coachPlans` (type: "post_race_recovery")

---

## Phase D3 — Pre-Race Intelligence 🔒 PARTIALLY LOCKED

| Module | Status | Prerequisites |
|--------|--------|---------------|
| D3-F1: Nutrition Checklist Engine | 🔲 Next after D2 deploy | — |
| D3-F2: Pre-Race Checklist UI | 🔲 Planned | F1 |
| D3-F3: GPX Parser + Race Plan Refinement | 🔒 Locked | GPX from BTC |
| D3-F4: PDF Export | 🔲 Planned | F2 |

**Note:** D3-F1/F2 không cần GPX → có thể làm ngay sau D2 deploy.
GPX thường từ BTC 2–4 tuần trước race.
Template base: `20241212_Check_list_-_Prenn_Trail_Summit.xlsx`

---

## Phase D4 — Intelligence Maturity 🔲 PLANNED

| Module | Status | Notes |
|--------|--------|-------|
| Prediction Engine v3.0 | 🔲 Planned | ML-based |
| AI Coach v2.0 | 🔲 Planned | Multi-turn, race week mode |
| ML Pipeline Foundation | 🔲 Planned | Feature store |
| Garmin / Strava Integration | 🔲 Planned | Auto-import sessions |
| Behavior Engine | 🔲 Planned | Unblocked khi đủ data |
| Season Engine | 🔲 Planned | Unblocked khi 2+ races |

---

## Phase D5+ — Platform Scale 🔲 FUTURE

| Module | Status |
|--------|--------|
| ZenX Trade Alpha | 🔲 Future |
| ZenX Core Shared Packages | 🔲 Future |
| Monorepo Migration | 🔲 Future |

---

# 5. NON-NEGOTIABLE RULES

1. Never build feature-first
2. Never duplicate intelligence systems
3. Never couple UI with modeling engines
4. Never allow hidden architecture drift
5. Always preserve explainability
6. Always preserve deterministic validation
7. Engine logic never in UI — all compute trong `lib/engines/`
8. Firestore ops never in engines — engines là pure functions
9. API keys never in client code — luôn qua Cloud Function
10. Every prediction is a snapshot — immutable, traceable

---

# 6. FINAL STRATEGIC DEFINITION

```
ZenX is an intelligence ecosystem
designed to help humans
perform consistently
under extreme conditions
through systems, data,
prediction, adaptation,
and disciplined execution.
```