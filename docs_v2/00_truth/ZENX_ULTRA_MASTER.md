# ZENX ULTRA MASTER
## Architecture & System Reference
### Version: v3.0 | Status: Active | Last updated: 2026-05-30

> **Source of truth** cho kiến trúc ZenX Ultra.
> Replaces: `ARCH_MASTER.md` + `SYSTEM_OVERVIEW.md`
> Mọi thay đổi engine layer hoặc module → update file này trước.

---

## 0. PRODUCT IDENTITY

```
Product:     ZenX Ultra
Tagline:     Intelligence for Endurance · Bền bỉ để Chinh phục
Philosophy:  System over Emotion · Stillness in Motion
URL:         https://zenx-ultra.web.app / https://zenx.asia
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
7. Every write to race doc calls appendDataLog — no exception
8. Admin Dashboard reads ≤ 3 Firestore docs — never raw sub-collection scan
9. Config is Firestore-persistent — never session-only, never hardcoded
10. CourseProfile must be module-level component — never inside render body

---

## 2. CODEBASE STRUCTURE (v3.0 — as deployed 2026-05-30)

```
src/
├── lib/
│   ├── engines/          ← Pure intelligence functions
│   │   ├── athleteEngine.js          ← v1.1
│   │   ├── signalEngine.js           ← v2.0
│   │   ├── raceEngine.js             ← v3.0 (checkpoints[], RSI from race doc)
│   │   ├── predictionEngine.js       ← v3.0 (per-CP trajectory)
│   │   ├── fuelingEngine.js          ← v2.0 (per-CP real km marks)
│   │   ├── checklistEngine.js        ← v3.0 (registry-backed, drop raceTemplates)
│   │   ├── gearEngine.js             ← v1.1 (shoe/pole lifecycle)
│   │   ├── environmentEngine.js      ← v1.1
│   │   ├── gpxParser.js              ← v1.0 (D3-S1)
│   │   ├── seedRaces.js              
│   │   ├── gearItemRegistry.js       ← static source, 36 items (seed source)
│   │   ├── qualificationBodies.js    ← UTMB/ITRA/VTS/URS/AIM registry
│   │   └── qualificationSystems.js  ← v1.1
│   ├── db/               ← Firestore operations
│   │   ├── userDb.js
│   │   ├── profileDb.js
│   │   ├── trainingDb.js
│   │   ├── raceDb.js
│   │   ├── gearDb.js
│   │   ├── environmentDb.js
│   │   ├── userRaceDb.js             ← v3.0 (loadRaceWithCheckpoints, builder helpers)
│   │   ├── raceRegistryDb.js         ← getRegistryRace alias + registry queries
│   │   ├── adminDb.js                ← CRUD + gear functions + dataLog append
│   │   └── adminSummaryDb.js         ← adminSummary reads (2-doc pattern)
│   ├── i18n/             ← VI/EN strings
│   │   ├── index.jsx
│   │   ├── vi.js
│   │   └── en.js
│   └── utils.js
├── components/ui/        ← Reusable components
│   ├── ScoreBar.jsx                  ← v2.0 (hint + invert props, 4px track)
│   ├── LifecycleRing.jsx             ← v2.0 (dominantBaseline, % label, contrast fix)
│   ├── SectionLabel.jsx              ← v2.0 (panel variant, 11px hierarchy)
│   ├── LangToggle.jsx
│   ├── ErrorBanner.jsx               ← v2.0 (⚠ prefix, 12px, opacity fix)
│   └── SaveButton.jsx                ← v2.0 (motion.button, minHeight 48, hover state)
├── pages/
│   ├── Dashboard.jsx     ← Shell + Overview + Profile
│   ├── TrainingPage.jsx  ← Signal Engine UI
│   ├── RacePage.jsx      ← RSI + Prediction + CourseProfile (module-level)
│   ├── GearPage.jsx      ← Shoes + Trail Poles UI
│   ├── CoachPage.jsx     ← AI Coach (CHAT / PLAN / HISTORY)
│   ├── ChecklistPage.jsx ← v3.0 (registry-backed, BTC/ZenX badge)
│   ├── RaceOutcomePanel.jsx  ← Post-Race Intelligence
│   └── admin/
│       ├── AdminApp.jsx              ← Entry point (NOT AdminPage.jsx)
│       ├── AdminPage.jsx             ← Shell (topbar wiring)
│       ├── AdminRacesTab.jsx         ← Topo Atlas, full CRUD, Race Drawer, Gear Editor
│       ├── AdminGearTab.jsx          ← v3.0, drawer-based CRUD
│       ├── AdminImportTab.jsx        ← v3.0, Mode 1/2/3, deterministic parser
│       ├── AdminSeedTab.jsx          ← Gear Registry seed card
│       ├── AdminDashboardTab.jsx     ← Race Health table, Milestone Alerts
│       ├── AdminConfigTab.jsx        ← General + Milestones MVP
│       └── useAdminGuard.js
functions/
└── index.js              ← Cloud Functions v2.6
    ├── askCoach           ← AI Coach proxy
    ├── getWeather         ← OpenWeather proxy
    ├── generatePlan       ← Training plan gen
    ├── generatePostRacePlan  ← Post-race AI plan
    ├── extractRaceData    ← Claude vision (race book parse)
    ├── rebuildRaceHealth  ← onDocumentWritten → rebuild adminSummary
    └── appendRecentActivity  ← ring buffer 50 entries (HTTP CF)
firestore.rules            ← gearItems + adminSummary + adminConfig blocks
```

---

## 3. FIRESTORE SCHEMA (v3.0 — as deployed)

### Race Registry (platform asset)

```
continents/{continentId}
countries/{countryCode}
series/{seriesId}

raceEvents/{eventId}
  nameShort, nameLong, countryCode, location, seriesId, tags

raceEvents/{eventId}/editions/{editionId}
  displayName, eventStartDate, eventEndDate
  organizer, website, status, postponedFrom, notes

raceEvents/{eventId}/editions/{editionId}/races/{raceId}
  name, distanceKm, elevationGain, totalCutoffHrs
  startDate, startTime, terrainType, isMultiDay
  difficultyTier, raceCategory
  runningStones (nullable — synced from UTMB qualification value)
  qualifications[]            ← [{body, value, notes}]
  mandatoryGear[]             ← [{itemId, penaltyType}]
  recommendedGear[]           ← [itemId, ...]
  specialRules[]
  dataPhase                   ← "announced"|"race_book"|"gpx_track"|"gpx_complete"
  gpxDistanceKm, gpxElevationGain (nullable)
  elevationProfile[]          ← [{d, e}] sampled from GPX (nullable)
  _fieldSources               ← {field: {source, resolvedAt, note}} provenance map

raceEvents/{eventId}/editions/{editionId}/races/{raceId}/checkpoints/{cpId}
  code, name, order, distanceFromStartKm
  cutoffArrivalDatetime, cutoffDepartureDatetime
  hasDroppingBag, hasServices, assistanceAllowed
  lat, lon, elevationM (nullable — from GPX)
  dataSource: "manual"|"ai_parsed"|"gpx_stations"

raceEvents/{eventId}/editions/{editionId}/races/{raceId}/dataLog/{entryId}
  ts, action, field, from, to, by, note    ← append-only, no delete
```

### Gear Item Registry

```
gearItems/{itemId}
  nameEn, nameVi, category
  weightG, isConsumable, checklistPriority
  description, descriptionVi
  usageContext[]
  products[]: {id, brand, model, priceVnd, affiliateUrl, partnerId, notes}
```

### User Collections

```
users/{uid}                          ← User doc
users/{uid}/ultraProfile/data        ← Athlete profile + computed features
users/{uid}/trainingSessions         ← Individual sessions
users/{uid}/weeklySignals            ← Weekly aggregated signals
users/{uid}/races                    ← Race entries (v3: eventId/editionId/raceId linked)
users/{uid}/predictions              ← Immutable prediction snapshots
users/{uid}/shoes                    ← Shoe lifecycle
users/{uid}/poles                    ← Trail pole lifecycle
users/{uid}/coachPlans               ← AI Coach plan history
users/{uid}/environmentSnapshots/{raceId}  ← Weather data per race
users/{uid}/raceOutcomes/{raceId}    ← Post-race intelligence
```

### Admin Collections

```
adminSummary/raceHealth              ← rebuilt on every race write (1 doc, full array)
  races[]: {raceId, displayName, dataPhase, issueCount, conflictCount,
            missingFields[], lastDataLogEntry, nextMilestone}

adminSummary/recentActivity          ← ring buffer, 50 entries max
  entries[]: {ts, raceId, displayName, action, field, by, note}

adminConfig/system                   ← defaultLanguage, conflictThresholds, maintenanceMode
adminConfig/permissions              ← roles + staff (D4)
adminConfig/dataLogConfig            ← per-feature log levels (D4)
adminConfig/milestones               ← per-series templates (MVP ✅)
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

### ✅ IMPLEMENTED

| Engine | File | Version | Phase | Notes |
|--------|------|---------|-------|-------|
| Athlete Profile Engine | `athleteEngine.js` | v1.1 | D1 | 4-step onboarding, features computed |
| Training Signal Engine | `signalEngine.js` | v2.0 | D1 | Weekly signals, readiness score |
| Race Model Engine (RSI) | `raceEngine.js` | v3.0 | D3-S3 | Checkpoints[], RSI from race doc |
| Prediction Engine | `predictionEngine.js` | v3.0 | D3-S3 | Per-CP trajectory forecasting |
| Fueling Engine | `fuelingEngine.js` | v2.0 | D3-S3 | Per-CP real km marks |
| Checklist Engine | `checklistEngine.js` | v3.0 | D3-S3 | Registry-backed, drop raceTemplates |
| Gear Engine — Shoes | `gearEngine.js` | v1.1 | D1 | Lifecycle tracking, alerts |
| Gear Engine — Trail Poles | `gearEngine.js` | v1.1 | D1 | Lifecycle tracking |
| Environment Engine | `environmentEngine.js` | v1.1 | D2 | OpenWeather, wired vào RSI + Prediction |
| Qualification Engine | `qualificationSystems.js` | v1.1 | D3-S2 | UTMB/ITRA/VTS/URS/AIM |
| AI Coach Engine | `functions/index.js` | v1.0 | D1 | Claude Sonnet via Cloud Function |
| Post-Race Engine | `RaceOutcomePanel.jsx` + CF | v1.1 | D2 | AI re-plan after race |
| Scoring Engine | _(in athleteEngine)_ | v1.0 | D1 | Primitive scoring |

### 🔲 PLANNED

| Engine | Phase | Prerequisites |
|--------|-------|---------------|
| Behavior Engine | D4 | 3–4 tuần weeklySignals thực tế |
| Season Engine | D4 | 2+ races registered |
| Prediction Engine v4.0 (ML-based) | D4 | Baseline data collected |
| AI Coach v2.0 (multi-turn, race week mode) | D4 | — |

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

### 6.3 Race Model Engine — RSI (v3.0)

**Race Severity Index inputs:**
```
raceDistance      ← km (from race doc)
elevationGain     ← m (from race doc)
terrainType       ← technical / moderate / runnable
cutoffTime        ← hours
checkpoints[]     ← per-CP cutoff datetimes + distance marks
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

### 6.5 Prediction Engine (v3.0)

**Outputs:**
```
finishProbability       ← % (rule-based)
predictedFinishTime     ← HH:MM
cutoffSafetyMargin      ← hours buffer
fuelingStrategy         ← kcal/hour recommendation
confidenceScore         ← 0–100
perCpTrajectory[]       ← per-CP estimated arrival + cutoff delta
```

### 6.6 Fueling Engine (v2.0)

**Per-CP fueling strategy:**
```
checkpoints[]           ← real km marks from race doc
fuelingPlanPerCp[]      ← {cpName, kmMark, kcalTarget, fluidTarget}
totalKcalRequired       ← race-level estimate
```

### 6.7 Gear Engine

**Shoe lifecycle signals:**
```
currentKm             ← km logged
maxKm                 ← recommended max (by terrain)
warnThreshold         ← % remaining to alert
replacementAlert      ← boolean
terrainMatch          ← shoe ↔ terrain compatibility
```

### 6.8 AI Coach Engine

**Architecture:**
- Cloud Function proxy (`askCoach`) → Anthropic API (claude-sonnet-4-5)
- System prompt: injects athlete profile + training signals + race context
- Response: structured coaching plan with recommendations
- History: stored in `users/{uid}/coachPlans`
- Post-race variant: `generatePostRacePlan` — uses race outcome + AI re-plan

### 6.9 Checklist Engine (v3.0)

**Architecture:**
- Input: `buildChecklistRaceData()` từ `userRaceDb` (registry-backed)
- Gear items: lookup từ `gearItems` Firestore (normalizeRegistryGearItems)
- Fallback: custom race form fields nếu không có registry link
- Output: priority-sorted checklist với BTC/ZenX badge per item

---

## 7. INTELLIGENCE MODELING DOMAINS

```
Athlete Model    ← profile, physiology, history
Race Model       ← course, terrain, checkpoints, environment
Signal Model     ← weekly training data
Gear Model       ← shoe + pole lifecycle
Season Model     ← multi-race planning (planned D4)
Prediction Model ← finish probability, time, per-CP trajectory, fueling
Checklist Model  ← mandatory/recommended gear per race (registry-backed)
AI Coach Layer   ← explanation + recommendation + post-race re-plan
Admin Model      ← race data quality, data lifecycle, audit trail
```

---

## 8. ADMIN SYSTEM

### Design System — Topo Atlas (dark, default)

```
Page bg:       #0A0E12
Display font:  Space Grotesk 700
Body font:     IBM Plex Sans
Mono font:     JetBrains Mono
Primary CTA:   #E27D60 (sunset)
Accent:        #F4B860 (gold)
Success:       #4FB3A9 (teal)
```

### Tab Structure

```
DASHBOARD · RACES · GEAR REGISTRY · USERS · IMPORT · SEED · CONFIG
```

### Import System — Mode Architecture

```
Mode 1: AI Vision      image → Claude extractRaceData → structured race doc
Mode 2: Deterministic  CSV/TSV/HTML/text → client-side parser ($0, instant)
                       + UTMB service decoder: +2..+6 tier system
                       + cutoff resolve: monotonic integer arithmetic, timezone-safe
Mode 3: GPX import     elevation profile + CP elevation/coordinate enrichment
                       + track-distance CP coordinate fallback for track-only GPX
                       + Apply to Race Doc flow
                       + Inline import in Race Drawer
```

### Race Data Lifecycle

```
announced → race_book → gpx_track → gpx_complete
```

### Field-level Source Priority

```
distanceKm:    gpx > ai_parsed > manual
elevationGain: gpx > ai_parsed > manual
cpName:        manual > ai_parsed   (GPX does not provide reliable names)
cutoffTime:    manual > ai_parsed   (GPX does not provide cutoff)
services:      manual > ai_parsed   (GPX does not provide services)
elevM at CP:   gpx > ai_parsed
lat/lon at CP: gpx_track > gpx_waypoint > ai_parsed/manual
```

### User RacePage Course Data Display

RacePage Course Detail must show source-backed race data, not inferred placeholders:

- GPX/elevation profile: visual course shape.
- Mode 2 checkpoint fields: CP name, km, segment D+, COT, official cutoff, services.
- Mode 3 checkpoint fields: CP coordinates/elevation when available.
- Upper CP matrix D+ uses `segmentElevGain` from Mode 2.
- Cutoff display is compact: `Fri 22:00` or `Fri 02:30 PM`; seconds are not shown.
- My Races primary card must load CP/GPX data for the same race selected by primary-card sorting.

---

## 9. SYSTEM STATUS — 2026-05-30

| Component | Status |
|-----------|--------|
| Firebase Hosting | ✅ Live — zenx-ultra.web.app |
| Custom Domain | ✅ Live — zenx.asia |
| Cloud Functions v2.6 | ✅ Active — asia-southeast1 |
| CF: askCoach | ✅ Active |
| CF: getWeather | ✅ Active |
| CF: generatePlan | ✅ Active |
| CF: generatePostRacePlan | ✅ Active |
| CF: extractRaceData | ✅ Active — ELEVATION RULES updated |
| CF: rebuildRaceHealth | ✅ Active — onDocumentWritten trigger |
| CF: appendRecentActivity | ✅ Active — HTTP CF, ring buffer 50 |
| Anthropic API Key | ✅ Valid — version 6 |
| OpenWeather API Key | ✅ Valid — version 2 |
| Firestore + Auth | ✅ Active |
| Auth — Google | ✅ Active |
| Auth — Email | ✅ Active |
| firestore.rules | ✅ gearItems + adminSummary + adminConfig deployed |
| i18n VI/EN | ✅ Complete |
| gearItems (Firestore) | ✅ 36 items seeded |
| seedRaces.js | ✅ v3.0 — 7 events, 32 races |
| AdminDashboardTab | ✅ MVP deployed |
| AdminConfigTab | ✅ MVP deployed (General + Milestones) |
| Git | ✅ main synced |

---

## 10. DEPLOYMENT

```powershell
# Frontend only
npm run build && firebase deploy --only hosting

# Functions only
firebase deploy --only functions

# Everything
npm run build && firebase deploy

# Firestore rules only
firebase deploy --only firestore:rules

# Update secrets
firebase functions:secrets:set ANTHROPIC_API_KEY
firebase functions:secrets:set OPENWEATHER_API_KEY
firebase deploy --only functions
```

---

## 11. ARCHITECTURE EVOLUTION HISTORY

| Version | Date | Milestone |
|---------|------|-----------|
| v1.0–v1.4 | 2026-03 | Core model engines: Readiness, Fatigue, Load Spike, Consistency, Foot Durability |
| v1.5 | 2026-04 | Presentation Engine, Architecture baseline locked, Documentation system |
| v1.6 / D1 | 2026-05-09 | ZenX rebrand, canonical architecture, full engine stack deployed |
| v2.0 / D2 | 2026-05-25 | Environment Engine, AI Coach fix, i18n complete, Post-Race Intelligence, UI Polish |
| v3.0 / D3 | 2026-05-30 | Race DB v3.0, Admin Topo Atlas, Engine Migration (S3/S4), Race Data Quality Panel, DataLog System, Admin Dashboard MVP, Config System MVP |

---

## 12. KNOWN ARCHITECTURE NOTES

- **AdminApp.jsx is the real entry point**, not AdminPage.jsx — architecture drift, not yet refactored
- **cotHrsFromStart data gap**: cutoffArrivalDatetime null trong nhiều Firestore checkpoints — admin cần fill trước khi per-CP cutoff display works
- **raceTemplates/ folder** còn tồn tại trong repo nhưng không còn được import (D3-S3 migration complete)
- **Import Mode 2** tested với UTMB format — cần thêm test với VMM/VTM/VTS formats
- **rebuildRaceHealth backfill**: cần touch 1 race doc sau deploy lần đầu để seed adminSummary/raceHealth
- **D4-INT integration layer (PLANNED, chưa deploy)**: provider-agnostic activity ingest. Files dự kiến — `lib/integrations/providerPolicy.js` (rank + aiAllowed + dedup priority), `lib/integrations/fitParser.js` (.FIT/.TCX → activity, dùng chung Garmin/COROS/Suunto), `lib/integrations/activityTransform.js` (pure: activities[] → weeklySignals), CF `stravaOAuthCallback` + `stravaSync`, `stravaTokens/{uid}` (CF-only), `users/{uid}/integrations/{provider}`, `users/{uid}/activities/{provider_activityId}`. **Rule #26 (provider provenance)** áp dụng. Strava luôn `aiAllowed:false`. Spec đầy đủ: PROGRESS_CLAUDE.md + ROADMAP §D4 Integrations.

---

## 13. RESPONSIBILITY

| Layer | Owner |
|-------|-------|
| All engine layers | Hà Phong |
| Architecture governance | Hà Phong |
| AI Coach prompting | Hà Phong |
| Firebase / Cloud Functions | Hà Phong |
| Race data curation | Race Data team |
| Gear Registry / Affiliate | Marketing team |

---

## 14. FUTURE ROADMAP (high-level)

| Phase | Focus |
|-------|-------|
| D4 | Intelligence maturity: RSI/Prediction/Checklist audit, Prediction v4.0 ML, AI Coach v2.0, Config System full (Permissions + DataLog tabs), Behavior Engine (unblocked). **D4-INT: device-first integration** (Garmin/COROS primary, Strava bootstrap+fallback) — S1 OAuth → S2 Sync+Dedup → S3 Replace-log UX → S4 FIT parser + device adapters |
| D5+ | GPX Race Plan (D3-F3), PDF Export, Affiliate program, ZenX Trade Alpha, ZenX Core shared packages, Monorepo migration |
