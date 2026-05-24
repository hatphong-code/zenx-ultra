# ZENX ULTRA MASTER
## Architecture & System Reference
### Version: v2.0 | Status: Active | Last updated: 2026-05-21

> **Source of truth** cho kiến trúc ZenX Ultra.
> Replaces: `ARCH_MASTER.md` + `SYSTEM_OVERVIEW.md`
> Mọi thay đổi engine layer hoặc module → update file này trước.

---

## 0. PRODUCT IDENTITY

```
Product:     ZenX Ultra
Tagline:     Intelligence for Endurance · Bền bỉ để Chinh phục
Philosophy:  System over Emotion · Stillness in Motion
URL:         https://zenx-ultra.web.app
GitHub:      https://github.com/hatphong-code/zenx-ultra
Firebase:    zenx-ultra (Blaze plan)
Stack:       React + Vite + Firebase + Framer Motion + Anthropic Claude
```

**Positioning:** Ultra-endurance intelligence platform cho trail runners. Khác biệt với road-running apps ở chỗ tập trung vào elevation-aware modeling, terrain-aware prediction, multi-day effort handling, và cutoff safety modeling.

---

## 1. CORE ARCHITECTURE PHILOSOPHY

**Intelligence pipeline:**
```
Signal → Model → Context → Execution → Prediction → AI
```

**Non-negotiable rules:**
1. Engine logic never in UI — all compute trong `lib/engines/`
2. Firestore ops never in engines — engines là pure functions
3. API keys never in client code — luôn qua Cloud Function
4. AI never bypasses deterministic engines — AI explains, engines decide
5. Every prediction is a snapshot — immutable, traceable, reproducible
6. Every async has try/catch — no silent failures

---

## 2. CODEBASE STRUCTURE

```
src/
├── lib/
│   ├── engines/          ← Pure intelligence functions
│   │   ├── athleteEngine.js
│   │   ├── signalEngine.js
│   │   ├── raceEngine.js
│   │   ├── predictionEngine.js
│   │   └── gearEngine.js
│   ├── db/               ← Firestore operations
│   │   ├── userDb.js
│   │   ├── profileDb.js
│   │   ├── trainingDb.js
│   │   ├── raceDb.js
│   │   └── gearDb.js
│   ├── i18n/             ← VI/EN strings
│   │   ├── index.jsx
│   │   ├── vi.js
│   │   └── en.js
│   └── utils.js
├── components/ui/        ← Reusable components
│   ├── ScoreBar.jsx
│   ├── LifecycleRing.jsx
│   ├── SectionLabel.jsx
│   ├── LangToggle.jsx
│   ├── ErrorBanner.jsx
│   └── SaveButton.jsx
├── pages/
│   ├── Dashboard.jsx     ← Shell + Overview + Profile
│   ├── TrainingPage.jsx  ← Signal Engine UI
│   ├── RacePage.jsx      ← RSI + Prediction UI
│   ├── GearPage.jsx      ← Shoes + Trail Poles UI
│   └── CoachPage.jsx     ← AI Coach UI
functions/
└── index.js              ← Cloud Functions: askCoach + getWeather proxy
```

---

## 3. FIRESTORE SCHEMA

```
users/{uid}                     ← User doc
users/{uid}/ultraProfile/data   ← Athlete profile + computed features
users/{uid}/trainingSessions    ← Individual sessions
users/{uid}/weeklySignals       ← Weekly aggregated signals
users/{uid}/races               ← Race entries + RSI
users/{uid}/predictions         ← Immutable prediction snapshots
users/{uid}/shoes               ← Shoe lifecycle
users/{uid}/poles               ← Trail pole lifecycle
users/{uid}/coachPlans          ← AI Coach plan history
users/{uid}/environmentSnapshots/{raceId}  ← Weather data per race
```

---

## 4. ENGINE LAYER STACK

Layer order là dependency-safe. Không layer nào được bypass upstream dependencies.

```
DATA ENGINE LAYER
    ↓
ATHLETE PROFILE ENGINE LAYER
    ↓
TRAINING SIGNAL ENGINE LAYER
    ↓
CONTEXT ENGINE LAYER
    ↓
ENVIRONMENT ENGINE LAYER
    ↓
RACE MODEL ENGINE LAYER
    ↓
PREDICTION ENGINE LAYER
    ↓
SEASON ENGINE LAYER
    ↓
CORE MODEL ENGINE LAYER
    ↓
AI COACH ENGINE LAYER
    ↓
PRESENTATION ENGINE LAYER
    ↓
UI ENGINE LAYER
    ↓
AUTH ENGINE LAYER
    ↓
INTEGRATION ENGINE LAYER
```

---

## 5. ENGINE INVENTORY — HIỆN TRẠNG

### ✅ IMPLEMENTED (Phase D1 — Complete)

| Engine | File | Status | Notes |
|--------|------|--------|-------|
| Athlete Profile Engine | `athleteEngine.js` | ✅ v1.0 | 4-step onboarding, features computed |
| Training Signal Engine | `signalEngine.js` | ✅ v1.0 | Weekly signals, readiness score |
| Race Model Engine (RSI) | `raceEngine.js` | ✅ v1.0 | Race Severity Index |
| Prediction Engine | `predictionEngine.js` | ✅ v1.0 | Rule-based finish probability |
| Gear Engine — Shoes | `gearEngine.js` | ✅ v1.1 | Lifecycle tracking, alerts |
| Gear Engine — Trail Poles | `gearEngine.js` | ✅ v1.0 | Lifecycle tracking |
| Scoring Engine | _(in athleteEngine)_ | ✅ v1.0 | Primitive scoring |
| AI Coach Engine | `functions/index.js` | ✅ v1.0 | Claude Sonnet via Cloud Function |
| Environment Engine | `functions/index.js` | ✅ v1.0 | OpenWeather, wired vào RSI + Prediction |

### 🔲 PLANNED (Phase D2+)

| Engine | Phase | Prerequisites |
|--------|-------|---------------|
| Behavior Engine | D2-P3 | 3–4 tuần weeklySignals thực tế |
| Season Engine | D2-P4 | 2+ races registered |
| Course Distance Drift Estimator | D3 | — |
| Course Confidence Score Engine | D3 | — |
| Prediction Versioning Engine | D3 | — |

---

## 6. ENGINE DETAIL

### 6.1 Training Signal Engine

**Signals captured:**
```
weeklyKm              ← Weekly distance
verticalGain          ← Elevation gain
longestRunDuration    ← Duration of longest run
strengthSessions      ← Strength training count
downhillExposure      ← Downhill training ratio
nightTraining         ← Night training exposure
fuelingRatio          ← Nutrition compliance
backToBack            ← Consecutive training days
overallWeeklyReadiness ← Composite readiness score
```

### 6.2 Core Model Engine

**Computed outputs:**
```
adaptationCapacityScore    ← Athlete's ability to adapt to load
fatigueTolerance           ← Fatigue resistance index
consistencyScore           ← Training consistency over time
footDurabilityIndex        ← Lower extremity readiness
loadSpikeIndex             ← Sudden volume increase detection
```

### 6.3 Race Model Engine — RSI

**Race Severity Index inputs:**
```
raceDistance      ← km
elevationGain     ← m
terrainType       ← technical / moderate / runnable
cutoffTime        ← hours
raceLocation      ← for environment context
```

### 6.4 Environment Engine

**Environmental signals:**
```
temperature           ← °C
humidity              ← %
rainCondition         ← none / light / heavy
thermalStressIndex    ← computed composite
hydrationMultiplier   ← demand adjustment
```

### 6.5 Prediction Engine

**Outputs:**
```
finishProbability     ← % (rule-based)
predictedFinishTime   ← HH:MM
cutoffSafetyMargin    ← hours buffer
fuelingStrategy       ← kcal/hour recommendation
confidenceScore       ← 0–100
```

### 6.6 Gear Engine

**Shoe lifecycle signals:**
```
currentKm             ← km logged
maxKm                 ← recommended max (by terrain)
warnThreshold         ← % remaining to alert
replacementAlert      ← boolean
terrainMatch          ← shoe ↔ terrain compatibility
```

### 6.7 AI Coach Engine

**Architecture:**
- Cloud Function proxy (`askCoach`) → Anthropic API
- System prompt: injects athlete profile + training signals + race context
- Response: structured coaching plan with recommendations
- History: stored in `users/{uid}/coachPlans`

---

## 7. INTELLIGENCE MODELING DOMAINS

```
Athlete Model    ← profile, physiology, history
Race Model       ← course, terrain, environment
Signal Model     ← weekly training data
Gear Model       ← shoe + pole lifecycle
Season Model     ← multi-race planning
Prediction Model ← finish probability, time, fueling
AI Coach Layer   ← explanation + recommendation
```

---

## 8. SYSTEM STATUS — 2026-05-21

| Component | Status |
|-----------|--------|
| Firebase Hosting | ✅ Live — zenx-ultra.web.app |
| Cloud Function: askCoach | ✅ Active — asia-southeast1 |
| Cloud Function: getWeather | ✅ Active — asia-southeast1 |
| Anthropic API Key | ✅ Valid |
| OpenWeather API Key | ✅ Valid |
| Firestore | ✅ Active |
| Auth — Google | ✅ Active |
| Auth — Email | ✅ Active |
| i18n VI/EN | ✅ Complete |

---

## 9. DEPLOYMENT

```powershell
# Frontend only
npm run build && firebase deploy --only hosting

# Functions only
firebase deploy --only functions

# Everything
npm run build && firebase deploy

# Update secrets
firebase functions:secrets:set ANTHROPIC_API_KEY
firebase functions:secrets:set OPENWEATHER_API_KEY
firebase deploy --only functions
```

---

## 10. ARCHITECTURE EVOLUTION HISTORY

| Version | Date | Milestone |
|---------|------|-----------|
| v1.0–v1.4 | 2026-03 | Core model engines: Readiness, Fatigue, Load Spike, Consistency, Foot Durability |
| v1.5 | 2026-04 | Presentation Engine, Architecture baseline locked, Documentation system |
| v1.6 / D1 | 2026-05-09 | ZenX rebrand, canonical architecture, full engine stack deployed |
| v2.0 / D2 | 2026-05 | Environment Engine ✅, AI Coach fix ✅, i18n complete ✅ |

---

## 11. RESPONSIBILITY

| Layer | Owner |
|-------|-------|
| All engine layers | Hà Phong |
| Architecture governance | Hà Phong |
| AI Coach prompting | Hà Phong |
| Firebase / Cloud Functions | Hà Phong |

---

## 12. FUTURE ROADMAP (high-level)

| Phase | Focus |
|-------|-------|
| D2 | Behavior Engine, Season Engine (khi đủ data) |
| D3 | Platform expansion: ZenX Trade rebrand, ZenX Core shared packages |
| D4 | Intelligence maturity: Prediction v2.0, AI Coach v2.0, ML pipeline |
| D5+ | Garmin/Strava integration, monorepo migration, multi-domain scale |
