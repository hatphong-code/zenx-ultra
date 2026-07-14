# ZENX ULTRA MASTER
## Architecture & System Reference
### Version: v5.0 | Status: Active | Last updated: 2026-07-14

> **Source of truth** cho kiến trúc ZenX Ultra.
> Replaces: `ARCH_MASTER.md` + `SYSTEM_OVERVIEW.md`
> Mọi thay đổi engine layer hoặc module → update file này trước.
> Documentation precedence and status vocabulary: `SOURCE_OF_TRUTH.md`.

## 2026-07-14 Reconciliation Note

The latest verified baseline is maintained in `SOURCE_OF_TRUTH.md`, `ZENX_CANONICAL_ROADMAP.md`, `CURRENT_SPRINT.md` and `HANDOFF.md`.

Current production deltas since the older v4.x master sections:

- Athlete Profile v2 is canonical and feeds Coach, Prediction, Fueling, Gear and Checklist through declared/learned/effective layers.
- AI Coach Race Week Mode, Coach/Training continuity and Strava support-activity handling are live.
- Admin Config baseline/polish is live, including DataLog, Registry, structured Import Profiles and Affiliate foundation.
- AI Admin Import supports evidence-bound race extraction and non-UTMB service-image merge.
- User-facing UI uses the two-font tokenized design system, shared primitives, `SectionLabel` rule/group hierarchy and strict design audit.

Older tables below remain useful system reference, but if they conflict with this reconciliation note or `SOURCE_OF_TRUTH.md`, the newer documents win.

---

## 0. PRODUCT IDENTITY

```
Product:     ZenX Ultra
Tagline:     Intelligence for Endurance · Bền bỉ để Chinh phục
Philosophy:  System over Emotion · Stillness in Motion
URL:         https://ultra.zenx.asia / https://zenx-ultra.web.app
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

### User Collections — D5/D6 additions (mixed status)

> Private APF and ZenX Score v1 are implemented under `users/{uid}/ultraProfile/data`. The public profile and subscription collections below remain `DEFERRED`/`PLANNED` and require explicit consent or billing authority.

```
users/{uid}/publicProfile            ← opt-in only, written on consent; deleted on revoke
  apfTier, zenxScore, raceHistory[], sharedWorkouts (booleans per dimension)
  referralCode                        ← Elite attribution code
  zenxScoreHistory[]                  ← [{score, delta, ts, reason}]

users/{uid}/subscriptions/current    ← subscription state
  status: "trialing"|"active"|"expired"|"cancelled"
  subscriptionStartDate               ← always a Monday
  trialEndDate                        ← subscriptionStartDate - 1 day
  referredByEliteUid                  ← nullable, set at sign-up if referral
  plan: "monthly"|"annual"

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
APF ENGINE LAYER              ← D5 implemented — depends on Signal + Race + Core
    ↓
BLOCK ENGINE LAYER            ← D5.3 implemented — depends on Signal only
    ↓
ZENX SCORE ENGINE LAYER       ← D5 private model implemented / D6 public deferred
    ↓
OFFLINE BUNDLE ENGINE LAYER   ← D5 implemented — depends on Prediction + Checklist + Race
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

## 4.1 RACE CAMPAIGN ARCHITECTURE — D5.4

Race intelligence follows two independent timelines:

- Organizer publication maturity: announced → course → race book → final briefing.
- Athlete journey: considering → target/registered → training → preparation → race week → outcome.

Canonical artifact boundaries:

| Artifact | Owner | Cadence | Athlete-specific |
|---|---|---|---|
| RacePublication | Admin registry | each publish | No |
| RaceAnalysis / RSI | Race engine | each published revision | No |
| RaceCampaign | User | one race attempt | Yes |
| ReadinessAssessment | Prediction pipeline | periodic/evidence change | Yes |
| PrepBundle | Preparation pipeline | prep/race-week changes | Yes |

`RaceAnalysis` stores uncertainty (`estimatedRange`, `confidence`, `missingDrivers`)
when organizer data is incomplete. Weather forecasts never modify intrinsic RSI.
Official revisions create new dependent assessments without mutating historical
artifacts. Race UI exposes Journey first and progressively activates Preparation.

The current `users/{uid}/races` schema remains a compatibility read model during
D5.4 migration; new contracts use Race Campaign terminology.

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
| AI Coach Race Week Mode | `raceWeekCoachEngine.js` + `functions/coachRuntime.js` | v1.0 | D4 | D-7 Registered-race mode; taper/execution guardrails; bounded multi-turn evidence |
| Training Block Engine | `blockEngine.js` | v1.0 | D5.3 | Completed-week-aware periodization phase detection |
| Macro Plan Engine | `macroPlanEngine.js` | v1.0 | D5.3 | Athlete level + race-oriented multi-week trajectory |
| Coach Planning Engine | `coachPlanningEngine.js` | v1.0 | D5.3 | Macro parent → weekly blueprint → planItems |
| Weekly Plan Engine | `planEngine.js` | v2.0 | D5.3 | Deterministic weekly targets, support prescription and adherence |
| Execution Assessment Engine | `executionAssessmentEngine.js` | v1.0 | D5.3 | Capacity, availability, compensation and next-week evidence |
| Post-Race Engine | `RaceOutcomePanel.jsx` + CF | v1.1 | D2 | AI re-plan after race |
| Scoring Engine | _(in athleteEngine)_ | v1.0 | D1 | Primitive scoring |

### 🔲 PLANNED

| Engine | File | Phase | Prerequisites |
|--------|------|-------|---------------|
| Behavior Engine | `behaviorEngine.js` | D4 | 3–4 tuần weeklySignals thực tế |
| Season Engine | `seasonEngine.js` | D4 | 2+ races registered |
| Prediction Engine v4.0 (ML-based) | `predictionEngine.js` | D4 | Baseline data collected |
| APF Engine | `apfEngine.js` | D5 | sessionSignals + raceHistory (D4-S2+ data) |
| ZenX Score Engine | `zenxScoreEngine.js` | D5 (data model) / D6 (public) | APF Engine |
| Offline Bundle Engine | `offlineBundleEngine.js` | D5 | predictionEngine + checklistEngine + race DB |
| Injury Prevention Engine (ACWR) | _(extend signalEngine)_ | D5 | weeklySignals + gearEngine |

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
- Authenticated Cloud Function orchestrator (`askCoach`) → Anthropic API (claude-sonnet-4-5)
- Server-owned evidence bundle: athlete features, completed/current week, live session rollup, Active Plan today/next-48h/adherence, race and data quality
- Client sends messages, language and planning constraints only; it cannot supply or override the system prompt
- Structured response: answer + assessment + evidence + actions + uncertainty + safety + planning context
- Response: explanation/editor layer over deterministic planning outputs
- Chat transcript is session-local in Sprint 1; executable plan drafts alone belong in `users/{uid}/coachPlans`.
- Post-race variant: `generatePostRacePlan` — uses race outcome + AI re-plan
- AI must not replace canonical macro targets, weekly targets, `planItems`, support prescription or engine guardrails.
- Personal-beta exception: all ZenX session signals are AI-eligible during single-user testing; provenance must remain available before multi-user release policy is finalized.

### 6.9 Checklist Engine (v3.0)

**Architecture:**
- Input: `buildChecklistRaceData()` từ `userRaceDb` (registry-backed)
- Gear items: lookup từ `gearItems` Firestore (normalizeRegistryGearItems)
- Fallback: custom race form fields nếu không có registry link
- Output: priority-sorted checklist với BTC/ZenX badge per item

### 6.10 APF Engine (v1.0 — implemented D5)

**Athlete Proficiency Framework:**
```
Input:  sessionSignals, weeklySignals, raceHistory, predictionEngine outputs
Output: apfTier (Beginner → Intermediate → Advanced → Expert → Elite)
        apfSubScores: {endurance, speed, elevationTolerance, trainingConsistency, experience}
        tierDelta (progression delta vs. previous period)
```
- Pure client/server engine pair with parity tests; Firestore persistence is handled only by the weekly-signal runtime trigger
- Tier framework aligns với ITRA Performance Index + UTMB Index làm reference anchors
- Sub-scores independently computable; APF tier là weighted composite
- Output stored under `users/{uid}/ultraProfile/data` as `apfAssessment`, `apfTier`, `apfScore` and `apfSubScores` on weeklySignal write
- **Foundation engine** cho: ZenX Score, Copy Ultra, Cohort Benchmark, Race Entry Intel, Elite attribution

### 6.11 Training Block Engine (v1.0 — implemented D5.3)

**Periodization Phase Detection:**
```
Input:  weeklySignals (4-week rolling), race proximity from users/{uid}/races
Output: currentBlock: "Base" | "Build" | "Peak" | "Taper" | "Race" | "Recovery"
        blockWeek: integer (e.g. 3 of 4)
        blockConfidence: 0–100
```
- Pure engine `blockEngine.js`; no APF hard dependency.
- Uses completed weekly history so a partial current week does not create a false Recovery classification.
- `currentBlock` feeds macro/weekly deterministic planning and Coach explanation context.

### 6.11A Deterministic Coach Planning Stack (implemented D5.3)

```txt
macroPlanEngine
  -> coachPlanningEngine
  -> planEngine weeklyBlueprint
  -> planItems
  -> executionAssessmentEngine
  -> next weeklyBlueprint
```

- `macroPlanEngine.js`: athlete level assessment, race demand, Base/Build/Peak/Recovery/Taper trajectory and plan recalibration.
- `coachPlanningEngine.js`: canonical parent/child relationship between macro plan and tactical weekly blueprint.
- `planEngine.js`: weekly volume/vertical/long-run targets, locked actuals, schedule constraints and Core/Cross-train support prescription.
- `executionAssessmentEngine.js`: separates capacity from availability, recognizes compensated load and supplies next-week adjustment evidence.
- AI/Haiku edits and explains the blueprint; deterministic engine outputs remain canonical.

### 6.11B Core/Cross-train Support Contract

- Core and Cross-train are first-class `planItems`, each with stable `workoutId`.
- Multiple workouts may share one day and are matched independently.
- Base/Build fill missing Core; Peak uses short maintenance; Recovery may use low-impact Cross-train.
- High support load or current pain/illness blocks additional prescriptive support.
- Weekly signal inputs include support duration/load/index fields without inflating running metrics.
- `engineInputs.supportPrescription` exposes decision, reason and evidence for replay/audit.

### 6.12 ZenX Score Engine (v1.0 — private model implemented D5 / public deferred D6)

**Private performance projection:**
```
Input:  active APF, weekly execution/adherence, race outcomes, load-balance context
Output: zenxScoreModel: {score: 0–1000, components, evidence,
        missingEvidence, progressionDelta, governance}
```
- Stored privately at `users/{uid}/ultraProfile/data.zenxScoreModel`
- Activation requires active APF and at least four completed training weeks; otherwise collecting or explicit stale cache
- `publicEligible:false` and `rankingEligible:false` are locked for v1
- Public display, cohort comparison and organizer use are deferred to D6 and require explicit consent/governance

### 6.13 Offline Bundle Engine (v1.0 — implemented D5)

**Pre-computed Race Day Bundle:**
```
Input:  users/{uid}/races/{raceId} (active race), linked predictions,
        checklist, environmentSnapshots, CP cutoffs
Output: offline bundle JSON — cached via Service Worker + IndexedDB
```
- Bundle generation là pure transform — không có live Firestore reads khi race
- Pre-generated AI scenarios: "nếu đến CP-N trễ X phút → …" computed tại bundle gen time
- Bundle scope: text + pre-rendered elevation SVG — không có binary assets, không có real-time deps
- Manual CP check-in → IndexedDB local → sync Firestore khi có connectivity
- Race Day Mode auto-activate khi `raceStartDate - now() <= 24h`

---

## 7. INTELLIGENCE MODELING DOMAINS

```
Athlete Model         ← profile, physiology, history
Race Model            ← course, terrain, checkpoints, environment
Signal Model          ← weekly training data (sessionSignals → weeklySignals)
Gear Model            ← shoe + pole lifecycle, TCO, rotation advice
Season Model          ← longitudinal season learning blocked pending 2+ race outcomes
Prediction Model      ← finish probability, time, per-CP trajectory, fueling
Checklist Model       ← mandatory/recommended gear per race (registry-backed)
AI Coach Layer        ← explanation + recommendation + post-race re-plan
Admin Model           ← race data quality, data lifecycle, audit trail
Integration Model     ← provider-agnostic activity ingest, aiAllowed firewall (D4)
APF Model             ← implemented D5; tier + five sub-scores + evidence gate
Block Model           ← implemented D5.3; periodization + block-aware coaching
Score Model           ← private 0-1000 projection implemented; public identity deferred D6
Offline Model         ← implemented D5; versioned race-day bundle + CP check-ins
Community Model       ← cohort benchmarks, Copy Ultra, Elite Coach (planned D6)
Subscription Model    ← Monday billing, trial window, Elite attribution (planned D5)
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

## 9. SYSTEM STATUS — 2026-06-04

| Component | Status |
|-----------|--------|
| Firebase Hosting | ✅ Live — zenx-ultra.web.app |
| Custom Domain | ✅ Live — zenx.asia |
| Cloud Functions v2.7 | ✅ Active — asia-southeast1 |
| CF: askCoach | ✅ Active — sessionSignals context wired |
| CF: getWeather | ✅ Active v2.3 |
| CF: generatePlan | ✅ Active |
| CF: generatePostRacePlan | ✅ Active v2.4 |
| CF: extractRaceData | ✅ Active |
| CF: rebuildRaceHealth | ✅ Active — onDocumentWritten trigger |
| CF: appendRecentActivity | ✅ Active — ring buffer 50 |
| CF: stravaOAuthCallback | ✅ Active — D4-INT-S1 |
| CF: stravaSync | ✅ Active — D4-INT-S2 |
| Anthropic API Key | ✅ Valid — version 6 |
| OpenWeather API Key | ✅ Valid — version 2 |
| Firestore + Auth | ✅ Active |
| Auth — Google | ✅ Active |
| Auth — Email | ✅ Active |
| firestore.rules | ✅ sessionSignals + activities rules deployed |
| firestore.indexes.json | ✅ activities composite index deployed |
| i18n VI/EN | ✅ Complete |
| gearItems (Firestore) | ✅ 58 items seeded |
| seedRaces.js | ✅ v3.0 — 7 events, 32 races |
| providerPolicy.js | ✅ Raw-provider provenance policy; personal-beta ZenX session signals are Coach-eligible |
| activityTransform.js | ✅ sessionSignal transform + buildSessionContext |
| integrationDb.js | ✅ session signal functions |
| trainingDb.js | ✅ v2.1 + weeklySignals from sessionSignals |
| sessionSignals collection | ✅ Live — backfill 60d |
| weeklySignals (from sessions) | ✅ Live — 8 tuần rollup |
| activities collection | ✅ Live — Strava synced |
| AdminDashboardTab | ✅ v2.0 — 11 widgets, click-to-navigate |
| AdminConfigTab | ✅ Integrations tab added — 4 provider cards |
| Dashboard.jsx | ✅ Auto-sync on mount, ProviderSyncPill |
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
| v4.0 / D4-INT | 2026-06-04 | Strava OAuth + Activity Sync + sessionSignals pipeline + Activity History UI + ProviderSyncPill + Admin Integrations Config. Product Ideas Backlog (14 ideas) analysed + locked into roadmap. Architecture updated: APF Engine, Block Engine, ZenX Score Engine, Offline Bundle Engine declared. User Public Profile + Subscription data model added to Firestore schema. |
| v4.1 | 2026-06-04 | D4–D7 vision extraction from extension docs: Extended Runtime-Cognition Loop, Platform Evolution Arc (D0→D7), Platform Track DR-0 to DR-4 (separate from Product Track), Future Engine Map (Runtime/Intelligence/Autonomous), Roadmap Risks R1–R5, 7 extended non-negotiable rules. Two extension files retired — essence absorbed into canonical documents. |
| v4.2 | 2026-06-04 | Block Engine dependency corrected: D5.x, depends on Signal only (APF optional). PRED-01–PRED-04 architecture notes added (data threshold gate, road-as-trail-foundation model, cache under threshold, prediction history as first-class output). Synced from uploaded source-of-truth. |
| v4.7 | 2026-07-03 | Reconciled with production: Race Campaign lifecycle/continuity, outcome learning/calibration, APF, Injury Prevention, Race Entry, Gear Rotation/TCO, Race-Day Offline, private ZenX Score and editable revisioned Race Diary. Remaining work classified as planned, data-blocked, external-blocked or deferred. |

---

## 12. KNOWN ARCHITECTURE NOTES

- **AdminApp.jsx is the real entry point**, not AdminPage.jsx — architecture drift, not yet refactored
- **cotHrsFromStart data gap**: cutoffArrivalDatetime null trong nhiều Firestore checkpoints — admin cần fill trước khi per-CP cutoff display works
- **raceTemplates/ folder** còn tồn tại trong repo nhưng không còn được import (D3-S3 migration complete)
- **Import Mode 2** tested với UTMB format — cần thêm test với VMM/VTM/VTS formats
- **rebuildRaceHealth backfill**: cần touch 1 race doc sau deploy lần đầu để seed adminSummary/raceHealth
- **firestore.rules adminSummary**: `raceHealth` block CF-only, `recentActivity` allow `isAdmin()` — split rule critical for Activity Stream
- **D4-INT DEPLOYED**: `stravaOAuthCallback` + `stravaSync` CFs live. `providerPolicy.js` = AI/ML firewall. `sessionSignals` backfill 60d done. `weeklySignals` 8 tuần live. D4-S4 (FIT Parser + Device Adapters) blocked pending Garmin/COROS approval.
- **APF Engine dependency chain**: APF v1 is deployed. Race Entry Intelligence and the private ZenX Score model now consume it; Copy Ultra and Cohort Benchmark remain deferred to D6.
- **ZenX Score governance**: private model v1 is deployed under `ultraProfile`; no public score, ranking or organizer API is permitted without a separate consent/governance decision.
- **Subscription Monday rule**: `subscriptionStartDate` luôn là Monday tiếp theo sau sign-up. Logic này phải nằm server-side (CF), không client-side. `referredByEliteUid` phải được capture tại sign-up time — không thể backfill.
- **Public profile là sub-collection**: `users/{uid}/publicProfile` được write chỉ khi consent active. Revoke = delete document, không flip flag.
- **[PRED-01] Data threshold gate**: APF activates with at least four loaded weeks plus one road long-run anchor. Prediction exposes athlete/training/race/cutoff evidence and labels sparse results `collecting` or `insufficient_data`; caches must carry freshness and low-confidence metadata.
- **[PRED-02] Road là foundation của trail — không tách model**: Prediction Engine không split road vs. trail thành independent models. Road long run (HM/FM) = aerobic anchor point bắt buộc. Formula direction: `Road HM/FM baseline + vert/km tolerance + elevation gain capacity + terrain hardness history + longest time-on-feet → Ultra Race Prediction`. Thiếu road long run data = incomplete fitness picture, phải flag. Runner không comfortable HM training run → insufficient aerobic base cho 50K — APF Engine phải detect và surface. Xem CANONICAL_ARCHITECTURE §6.8 PRED-02.
- **[PRED-03] Prediction cache khi under-threshold**: Hiển thị cached last-valid prediction với staleness label (e.g. "Based on training from 6 weeks ago"). Không block UI. Resume uploads + cross threshold → recalculate + clear staleness.
- **[PRED-04] Prediction history là first-class output**: `predictionHistory[]` thiết kế vào Prediction Engine output schema từ D5, song song với `zenxScoreHistory[]`. Daily resolution cho 1M, weekly median cho 3M/6M. Minimum 2 data points để render trend chart.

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

| Phase | Track | Focus |
|-------|-------|-------|
| D4 remaining | Product | Device rollout `BLOCKED_EXTERNAL`; Config completion `PLANNED`; Behavior `BLOCKED_DATA`. |
| D5 — delivered engine extensions | Product | APF, Training Block, Injury Prevention, Gear Rotation/TCO and private ZenX Score model are `DONE`. |
| D5 — delivered product features | Product | Race-Day feed, Offline Mode, Race Entry Intelligence and Race Diary are `DONE`; Subscription remains `PLANNED`. |
| D5 — next product sequence | Product | Race Card interaction and AI Coach v2 Race Week Mode are `DONE`; PDF Export is `DEFERRED`; Admin Config completion is next. |
| D5 — platform carry-over | Product | GPX Race Plan `BLOCKED_EXTERNAL`; affiliate proxy and AI Admin parser `PLANNED`. |
| D6 — Network Effects | Product | Public ZenX Score, Cohort Benchmark, Elite Coach and Copy Ultra are `DEFERRED`. |
| D6–D7 — Monetization | Product | Elite Monetization + Affiliate Network, ZenX Trade Alpha. |
| DR-0–DR-2 | Platform | Repository/Workspace runtime, Package & Event runtime, Application runtime (server-state-first). |
| DR-3 | Platform | Replay Intelligence, Confidence Runtime, Longitudinal Reasoning, AI Governance formalization. |
| DR-4 | Platform | Operational Agents, Adaptive Intervention, Self-healing, Autonomous Governance. |
| D7+ | Both | ZenX Core Shared Packages, Monorepo, Governed Autonomous HPE Cognition Ecosystem. |

---

## 15. PLATFORM EVOLUTION ARC

```
D0–D3:  Human Performance Intelligence System        ← DONE
D4–D5:  Human Performance Intelligence Platform      ← ACTIVE
D6:     Human Performance Cognition Platform         ← PLANNED
D7:     Governed Autonomous HPE Cognition Ecosystem  ← VISION
```

**Build for the future, not for current scale.** Every engine, schema, and module decision is evaluated against the D7 definition. Correctness over shortcuts.

---

## 16. NON-NEGOTIABLE RULES — EXTENDED

> Rules 1–26 in ZENX_CANONICAL_ARCHITECTURE.md. Extended rules below for MASTER reference.

- **UI is never operational truth** — computation inside UI components forbidden; projections only
- **Client state is ephemeral only** — useState/Zustand for interaction state only; never for intelligence outputs
- **Intelligence is replay-derived** — every engine output must be reconstructable from source events; unreplayable = untrustworthy
- **Confidence is mandatory** — no engine output without uncertainty; fake certainty is forbidden
- **AI augments, never owns** — AI Coach explains and recommends; never overrides deterministic engines
- **Governance supersedes autonomy** — all future autonomous systems have human override path; governance cannot be suspended
- **Build for D7** — architecture decisions evaluated against D7 vision, not current user count

---

## 13. D5.1 CANONICAL UPDATE -- Coach Plan -> Training Execution Loop

Status: DONE 2026-06-07.

### Product Contract

- Coach is the weekly plan-authoring surface.
- Training is the weekly execution surface.
- Coach/This Week owns the full 7-day plan explanation, adherence detail, and structure.
- Training/Overview must not duplicate the full Coach plan viewer. It shows execution state only: today/next planned session, completed/planned adherence, plan target summary, and recent actuals.
- Manual Training sessions are limited to Strength and Cross-train.
- Run/GPS activities must come from provider sync: Strava now; Garmin/COROS later.
- Device export is a later phase: Coach plan -> provider/device app -> athlete watch.

### Canonical Data Flow

```
Provider APIs
  Strava now; Garmin/COROS later
        |
        v
users/{uid}/activities/{activityId}
        |
        v
users/{uid}/sessionSignals/{signalId}
        |
        v
users/{uid}/weeklySignals/{weekId}
        |
        v
Coach context + plan generation
        |
        v
users/{uid}/coachPlans/{planId}
  weekId, status, planItems[], weekTargets, source
        |
        v
Training Overview execution state
```

### Firestore Additions / Clarifications

```
users/{uid}/coachPlans/{planId}
  weekId: "YYYY-Www"
  status: "draft" | "active" | "archived"
  contextState.status: "active" | "needs_rebase" | "suspended" | "superseded"
  lineageId, parentPlanId, planVersion, continuity
  source: "plan_tab" | "chat_plan"
  planItems[]:
    workoutId, day, type, focus,
    targetKm, targetDurationMin, targetVertM, intensity, note
  weekTargets:
    totalKm, sessionCount, longRunKm

users/{uid}/races/{raceId}
  commitment: "target" | "registered" | "cancelled"
  outcome:
    status: "finished" | "dnf" | "dns"
    source, confidence, evidence, confirmedByUser
  outcomeHistory/{eventId}: append-only
  learningArtifacts/{artifactId}: immutable actual-vs-prediction and experience learning
  post-race transition: outcome_confirmed -> recovery_lock -> bridge_build -> normal_build

users/{uid}/predictionCalibration/current
  version: "prediction_calibration_v1"
  status: "collecting" | "active"
  global + bands: sample counts and bounded probability/time adjustments
  minimumSamples: 3

users/{uid}/trainingSessions/{sessionId}
  Manual non-provider sessions only:
    activityType: "strength" | "cross_train"
```

### Plan Eligibility Rules

- A week can have only one active/draft weekly plan.
- If today is Sunday, next week's plan can be created only after the final workout of the current active plan is completed.
- If it is Monday 00:00 or later, the current week's plan can be created if no active/draft plan exists for that week.
- Eligibility applies whether the plan uses AI chat context or no chat context.

### Updated Component Roles

| Component | Canonical Role |
|-----------|----------------|
| `CoachPage.jsx` | Plan authoring, plan explanation, full 7-day structure, weekly eligibility gate |
| `TrainingPage.jsx` | Execution dashboard, manual Strength/Cross-train logging, provider actuals display |
| `trainingDb.js` | Plan persistence, active-plan archive, week lookup, weekly signal rollup |
| `planEngine.js` | Pure plan parsing/matching helpers; no Firestore or UI dependency |
| `Dashboard.jsx` | Shell/nav order HOME -> TRAINING -> COACH -> RACE -> GEAR -> PROFILE |

### Architecture History Addendum

| Version | Date | Milestone |
|---------|------|-----------|
| v4.4 / D5.1 | 2026-06-07 | Coach Plan -> Training Execution Loop locked. Manual sessions restricted to Strength/Cross-train. Training Overview converted to execution dashboard. Weekly plan eligibility gate added. |
| v4.5 / D5.3 | 2026-06-19 | Deterministic macro/weekly Coach planning, Training Block and Execution Assessment engines implemented. Core/Cross-train support prescription and multi-workout adherence locked. |
| v4.7 / D5.4-H | 2026-07-01 | Race-context transition and plan continuity implemented. Completed execution is inherited; only future prescription is rebased. |

