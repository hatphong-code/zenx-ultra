# ZENX — CANONICAL ROADMAP v1.3
## Last updated: 2026-06-19
### Status: Active Execution

---
artifact: ZENX_CANONICAL_ROADMAP
version: v1.3
status: canonical
phase: D5.3 deterministic Coach planning complete → remaining D5 engine extensions → D7 platform vision locked
last_updated: 2026-06-19

---

# 0. CORE IDENTITY

**Brand:** ZenX
**Positioning:** Human Performance Intelligence System
**Philosophy:** Stillness in Motion · System over Emotion
**Loop:** Measure → Model → Predict → Optimize → Adapt

---

# 0B. ROADMAP STRUCTURE — TWO TRACKS

ZenX operates two parallel, non-conflicting roadmap tracks:

```
PRODUCT TRACK                   PLATFORM TRACK
─────────────────────────────   ─────────────────────────────
D0–D3  Intelligence Foundation  DR-0  Repository & Workspace Runtime
D4     Integration (active)     DR-1  Package & Event Runtime
D5     Product Scale            DR-2  Application Runtime (SSR direction)
D6     Network Effects          DR-3  Intelligence & Cognition Runtime
D7     Platform Monetization    DR-4  Autonomous & Governance Runtime
```

**Product Track** = user-facing features, engines, integrations — what runners experience.
**Platform Track** = infrastructure, monorepo, runtime architecture, cognitive systems — what makes ZenX scale to D7.

The two tracks are independent in execution but dependent in vision: Product Track features are designed to be compatible with Platform Track architecture from day one. Platform Track work does not block Product Track delivery.

**Current active track: Product Track.** Platform Track begins when monorepo migration is warranted by scale.

---

# 0C. STRATEGIC DIRECTION — BUILD FOR THE FUTURE

```
D0–D3:  Human Performance Intelligence System        ← DONE
D4–D5:  Human Performance Intelligence Platform      ← ACTIVE
D6:     Human Performance Cognition Platform         ← PLANNED
D7:     Governed Autonomous HPE Cognition Ecosystem  ← VISION
```

Every architectural and product decision is evaluated against the D7 definition. Features built today must not require redesign to accommodate D6/D7 capabilities.

---

# 1. ECOSYSTEM STRUCTURE

```
ZenX Core
    ↓
ZenX Trade    ZenX Ultra
```

---

# 2. CANONICAL INTELLIGENCE ENGINES

## 2.1 Shared Engines (ZenX Core)

```
Signal Engine
Context Engine
Behavior Engine
Prediction Engine
Adaptation Engine
AI Coach Engine
Feedback Engine
Scoring Engine
```

## 2.2 ZenX Ultra — Domain Engines

```
Fueling Engine              ← v1.1 ✅ D1, v2.0 ✅ D3-S3 (per-CP real km marks)
Race Intelligence Engine    ← v2.0 ✅ D2, v3.0 ✅ D3-S3 (RSI từ race doc + checkpoints[])
Post-Race Engine            ← v1.0 ✅ D2
Checklist Engine            ← v1.0 ✅ D3-F1, v3.0 ✅ D3-S3 (registry-backed)
Qualification Engine        ← v1.0 ✅ D3-S2
Environment Engine          ← v1.1 ✅ D2
```

## 2.3 ZenX Ultra — Data Infrastructure

```
Race Database Engine        ← v3.0 ✅ D3-S1 (sub-collection schema)
Gear Item Registry          ← v1.0 ✅ D3-Admin-Fix2 (36 items, Firestore CRUD)
Race Data Quality Panel     ← v1.0 ✅ D3-DataQuality (conflict detection, field-level provenance)
DataLog System              ← v1.0 ✅ D3-DataQuality (append-only audit trail)
Admin Dashboard             ← v2.0 ✅ D3-Admin-Dashboard-v2 (11 configurable widgets, click-to-navigate)
Config System               ← MVP ✅ D3-Admin-Dashboard (Firestore-backed, 7 sub-tabs incl. Dashboard widgets)
```

---

# 3. ARCHITECTURE PRINCIPLES

## Core principles

- Architecture-first, không feature-driven
- Deterministic engines → AI explains, engines decide
- Explainable AI: reasoning + confidence + uncertainty
- Human-centered: AI augments, không thay thế

## Data principles

- **Race data as platform asset** — curated registry grows over time
- **Gear data as product catalog** — registry-first, `gearItems` = global vocabulary
- **Edition = actual instance** — race name không đổi dù bị dời/postponed
- **Prediction immutability** — stale flags thay vì silent re-compute
- **No silent re-compute** — stale flags + user-triggered only
- **Field-level provenance** — mỗi field có source + resolvedAt + confidence
- **DataLog as audit trail** — append-only, no delete, covers all write paths

## Admin principles

- **Admin as intelligence tool** — trail-running flavored design system (Topo Atlas)
- **Qualification as race property** — body certifies race, not athlete achievement
- **Gear list per race is data** — mandatoryGear[]/recommendedGear[] set via Admin UI or Import
- **Admin Dashboard reads ≤ 3 docs** — adminSummary aggregation, never raw sub-collection scan
- **Config is persistent** — Firestore-backed, never session-only, never hardcoded

## Engineering principles

- Engine logic never in UI — all compute trong `lib/engines/`
- Firestore ops never in engines — engines là pure functions
- API keys never in client code — luôn qua Cloud Function
- Every prediction is a snapshot — immutable, traceable
- Every async has try/catch — no silent failures
- Every write to race doc calls appendDataLog — no exception

---

# 4. CODEBASE STRUCTURE (v3.0 — as deployed)

```
src/
├── lib/
│   ├── engines/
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
│   ├── db/
│   │   ├── userDb.js
│   │   ├── profileDb.js
│   │   ├── trainingDb.js
│   │   ├── raceDb.js
│   │   ├── gearDb.js
│   │   ├── environmentDb.js
│   │   ├── userRaceDb.js             ← v3.0 (loadRaceWithCheckpoints, builder helpers)
│   │   ├── raceRegistryDb.js         ← getRegistryRace alias + registry queries
│   │   ├── adminDb.js                ← CRUD + gear functions + dataLog append
│   │   └── adminSummaryDb.js         ← NEW: adminSummary reads (2-doc pattern)
│   ├── i18n/
│   │   ├── index.jsx
│   │   ├── vi.js
│   │   └── en.js
│   └── utils.js
├── components/ui/
│   ├── ScoreBar.jsx                  ← v2.0 (hint + invert props, 4px track)
│   ├── LifecycleRing.jsx             ← v2.0 (dominantBaseline, % label, contrast fix)
│   ├── SectionLabel.jsx              ← v2.0 (panel variant, 11px hierarchy)
│   ├── LangToggle.jsx
│   ├── ErrorBanner.jsx               ← v2.0 (⚠ prefix, 12px, opacity fix)
│   └── SaveButton.jsx                ← v2.0 (motion.button, minHeight 48, hover state)
├── pages/
│   ├── Dashboard.jsx                 ← Shell + Overview + Profile
│   ├── TrainingPage.jsx              ← Training execution UI + Signal context
│   ├── RacePage.jsx                  ← RSI + Prediction + CourseProfile (module-level)
│   ├── GearPage.jsx                  ← Shoes + Trail Poles UI
│   ├── CoachPage.jsx                 ← AI Coach (THIS WEEK / CHAT / PLAN / HISTORY)
│   ├── ChecklistPage.jsx             ← v3.0 (registry-backed, BTC/ZenX badge)
│   ├── RaceOutcomePanel.jsx          ← Post-Race Intelligence
│   └── admin/
│       ├── AdminApp.jsx              ← Entry point (NOT AdminPage.jsx)
│       ├── AdminPage.jsx             ← Shell (topbar wiring)
│       ├── AdminRacesTab.jsx         ← Topo Atlas, full CRUD, Race Drawer, Gear Editor
│       ├── AdminGearTab.jsx          ← v3.0, drawer-based CRUD
│       ├── AdminImportTab.jsx        ← v3.0, Mode 1/2/3, deterministic parser
│       ├── AdminSeedTab.jsx          ← Gear Registry seed card
│       ├── AdminDashboardTab.jsx     ← v2.0: 11 widgets, click-to-navigate, configurable
│       ├── AdminConfigTab.jsx        ← NEW: General + Milestones (MVP)
│       └── useAdminGuard.js
functions/
└── index.js                          ← v2.6
    ├── askCoach                       ← AI Coach proxy
    ├── getWeather                     ← OpenWeather proxy
    ├── generatePlan                   ← Training plan gen
    ├── generatePostRacePlan           ← Post-race AI plan
    ├── extractRaceData                ← Claude vision (race book parse)
    ├── rebuildRaceHealth              ← NEW: onDocumentWritten → rebuild adminSummary
    └── appendRecentActivity           ← NEW: ring buffer 50 entries (HTTP CF)
firestore.rules                        ← gearItems + adminSummary + adminConfig blocks
```

---

# 5. FIRESTORE SCHEMA (v3.0 — as deployed)

## 5.1 Race Registry (platform asset)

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
  runningStones (nullable — synced from qualifications UTMB value)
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

## 5.2 Gear Item Registry

```
gearItems/{itemId}
  nameEn, nameVi, category
  weightG, isConsumable, checklistPriority
  description, descriptionVi
  usageContext[]
  products[]: {id, brand, model, priceVnd, affiliateUrl, partnerId, notes}
```

## 5.3 User Collections

```
users/{uid}
users/{uid}/ultraProfile/data
users/{uid}/trainingSessions
users/{uid}/weeklySignals
users/{uid}/races                    ← eventId/editionId/raceId linked (v3 schema)
users/{uid}/predictions              ← immutable snapshots
users/{uid}/shoes
users/{uid}/poles
users/{uid}/coachPlans
users/{uid}/environmentSnapshots/{raceId}
users/{uid}/raceOutcomes/{raceId}    ← Post-race intelligence
```

### 5.3.1 D5.1 Coach/Training Loop Collections

```
users/{uid}/coachPlans/{planId}
  weekId
  status: "draft" | "active" | "archived"
  source: "plan_tab" | "chat_plan"
  planItems[]: workoutId, day, type, focus, targets, intensity, note
  weekTargets

users/{uid}/trainingSessions/{sessionId}
  Manual non-provider sessions only:
    activityType: "strength" | "cross_train"

users/{uid}/activities/{activityId}
  Provider activities: Strava now; Garmin/COROS later

users/{uid}/sessionSignals/{signalId}
  Normalized execution facts used for weeklySignals and plan adherence
```

## 5.4 Admin Collections (NEW — D3)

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

# 6. ADMIN SYSTEM (D3 — as deployed)

## Design System — Topo Atlas (dark, default) ✅

| Aspect | Value |
|--------|-------|
| Page bg | `#0A0E12` |
| Display font | Space Grotesk 700 |
| Body font | IBM Plex Sans |
| Mono font | JetBrains Mono |
| Primary CTA | `#E27D60` sunset |
| Accent | `#F4B860` gold |
| Success | `#4FB3A9` teal |

## Admin Tab Structure

```
Admin topbar:
DASHBOARD  ·  RACES  ·  GEAR REGISTRY  ·  USERS  ·  IMPORT  ·  SEED  ·  CONFIG
```

## Admin Dashboard — v2.0 (2026-05-31)

- `adminSummary/raceHealth` rebuilt by Cloud Function `onDocumentWritten` on `raceEvents/.../races/{raceId}`
- Full rebuild strategy — ~300 races × minimal fields ≈ 50ms, ~15KB doc
- Dashboard reads **2 docs** regardless of race count
- `adminSummary/recentActivity` appended client-side from `appendDataLog` (non-blocking)
- **11 configurable widgets** — toggled từ Config → Dashboard tab, stored in `adminConfig/dashboardWidgets`
- **Click-to-navigate** — Race Calendar, Milestone Alerts, Missing Data → jump sang Races tab + auto-select
- **Widgets:** statCards · pipelineBar · geography · userStats · raceCalendar · contributors · gearRegistry · missingData · milestoneAlerts · activityStream · affiliateStats(D4+)
- **Phase colors (spec):** Announced `#6C8EEF` · Race Book `#E0A24C` · GPX Track `#57C9BE` · GPX Complete `#9A7AE8`
- **display:none pattern** — AdminDashboardTab + AdminRacesTab always mounted để tránh unmount race condition

## Config System — Locked Decisions (2026-05-30)

1. **Full rebuild** for adminSummary/raceHealth (not partial update — no race conditions)
2. **Ring buffer 50 entries** for recentActivity
3. **CONFIG tab** = separate topbar tab, not buried in settings
4. **Affiliate tracking: client-side D3–D4**, Cloud Function proxy D5+

## Import System — Mode Architecture

```
Mode 1: AI Vision (image → Claude → structured race doc)
         + schema transform: raceEvent/edition → event/edition.id/races[]
Mode 2: Deterministic parser (CSV/TSV/HTML/text → client-side, $0, instant)
         + UTMB service decoder: +2..+6 tier system
         + cutoff resolve: monotonic integer arithmetic, timezone-safe
         + AI Vision fallback for images
Mode 3: GPX import → elevation profile + CP elevation/coordinate enrichment
         + track-distance CP coordinate fallback for track-only GPX
         + Apply to Race Doc flow
         + Inline import in Race Drawer (DrawerGpxImport)
```

---

# 7. ENGINE VERSIONS (as deployed 2026-05-30)

| Engine | File | Version | Phase |
|--------|------|---------|-------|
| Athlete Profile Engine | `athleteEngine.js` | v1.1 | D1 |
| Training Signal Engine | `signalEngine.js` | v2.0 | D1 |
| Race Model Engine (RSI) | `raceEngine.js` | v3.0 | D3-S3 |
| Prediction Engine | `predictionEngine.js` | v3.0 | D3-S3 |
| Fueling Engine | `fuelingEngine.js` | v2.0 | D3-S3 |
| Checklist Engine | `checklistEngine.js` | v3.0 | D3-S3 |
| Gear Engine | `gearEngine.js` | v1.1 | D1 |
| Environment Engine | `environmentEngine.js` | v1.1 | D2 |
| AI Coach Engine | `functions/index.js` | v1.0 | D1 |
| Post-Race Engine | `RaceOutcomePanel.jsx` + CF | v1.1 | D2 |
| Plan Matching Engine | `planEngine.js` | v1.0 | D5 |

### Engine version history notes

- `raceEngine.js` v3: input từ race doc (Firestore) + checkpoints[], RSI còn dùng race form fields
- `predictionEngine.js` v3: per-CP trajectory, requires `buildPredictionInput()` từ `userRaceDb`
- `fuelingEngine.js` v2: real CP km marks, `buildFuelingRaceData()` helper
- `checklistEngine.js` v3: drop `raceTemplates/`, input từ `buildChecklistRaceData()`, normalizeRegistryGearItems
- `userRaceDb.js` v3: `loadRaceWithCheckpoints()` + builder helpers, dual-schema support (D2 legacy + D3)

---

# 8. EXECUTION LOG

## Phase D0 — Architecture Baseline ✅ COMPLETE

## Phase D1 — ZenX Ultra Core Engines ✅ COMPLETE — 2026-05

| Engine | Status | Version |
|--------|--------|---------|
| Athlete Profile Engine | ✅ | v1.1 |
| Training Signal Engine | ✅ | v2.0 |
| Race Model Engine (RSI) | ✅ | v2.0 |
| Prediction Engine | ✅ | v2.0 |
| Gear Engine | ✅ | v1.1 |
| AI Coach Engine | ✅ | v1.0 |
| Environment Engine | ✅ | v1.1 |
| Fueling Engine | ✅ | v1.1 |

---

## Phase D2 — Intelligence Expansion ✅ COMPLETE — 2026-05-25

| Module | Status | Date |
|--------|--------|------|
| AI Coach API Key Fix | ✅ | 05-18 |
| Environment Engine | ✅ | 05-19 |
| i18n Complete | ✅ | 05-20 |
| Dashboard/All Pages Polish | ✅ | 05-22/23 |
| CoachPage v2 (CHAT/PLAN/HISTORY) | ✅ | 05-23 |
| Landing Page zenx.asia | ✅ | 05-23 |
| Training Architecture v2.1 | ✅ | 05-24 |
| Race Fueling Intelligence | ✅ | 05-24 |
| Race Intelligence v2 | ✅ | 05-24 |
| RSI CALC Tab Polish | ✅ | 05-25 |
| Post-Race Intelligence B1/B2/B3 | ✅ | 05-25 |
| UI Polish — Full Review (5 components) | ✅ | 05-25 |
| Weather Intelligence Fix | ✅ | 05-25 |
| RaceForm UX Reorder | ✅ | 05-25 |
| Behavior Engine (P3) | 🔲 BLOCKED | Cần 3-4 tuần data |
| Season Engine (P4) | 🔲 PENDING | Cần 2+ races |

---

## Phase D3 — Pre-Race Intelligence ✅ COMPLETE — 2026-05-30

### D3 Schema & Data Foundation

| Module | Status | Date |
|--------|--------|------|
| D3-F0a: Race DB Schema + Seed | ✅ | 05-25 |
| D3-S1: Schema Foundation v3.0 | ✅ | 05-26 |
| D3-F0b: RaceForm Integration | ✅ | 05-26 |
| D3-S2: Qualifications + Data Cleanup | ✅ | 05-27 |
| RacePage Weather City Fix | ✅ | 05-26 |

### D3 Feature Modules

| Module | Status | Date |
|--------|--------|------|
| D3-F1: Checklist Engine v1.0 | ✅ | 05-25 |
| D3-F2: Pre-Race Checklist Page UI | ✅ | 05-25 |
| D3-F3: GPX Parser + Race Plan | 🔒 LOCKED | GPX từ BTC 2-4 tuần trước race |
| D3-F4: PDF Export | 🔲 PLANNED | D4 |

### D3 Admin Redesign (Topo Atlas)

| PR | Scope | Status | Date |
|----|-------|--------|------|
| PR1 | Token Swap | ✅ | 05-27 |
| PR2 | Topbar + Sidebar | ✅ | 05-27 |
| PR3 | Race Cards + ElevationProfile sparkline | ✅ | 05-27 |
| PR4 | Race Drawer | ✅ | 05-27 |
| PR5 | Gear/Users/Import/Seed tabs | ✅ | 05-27 |

### D3 Admin Fixes

| Fix | Status | Date |
|-----|--------|------|
| Fix1: Edit/Delete Event/Edition/Series | ✅ | 05-28 |
| Fix2: Gear Registry CRUD (AdminGearTab v3.0) | ✅ | 05-29 |
| Fix3: Import Mode 1 schema transform | ✅ | 05-28 |
| Fix3: Import Mode 2 deterministic parser | 🔄 more testing | 05-28 |
| Fix3: Import Mode 2 UTMB service decoder | ✅ | 05-28 |
| Fix3: Import Mode 2 cutoff resolve | ✅ | 05-28 |
| Fix3: Import Mode 3 GPX basic flow | ✅ | 05-29 |
| Fix4: Race Gear Editor + GPX Inline Import | ✅ | 05-29 |
| Admin UX Polish (tags, search, grid) | ✅ | 05-29 |

### D3 Engine Migration

| Module | Status | Date | Notes |
|--------|--------|------|-------|
| D3-S3: raceEngine.js v3 | ✅ | 05-29 | checkpoints[], RSI from race doc |
| D3-S3: predictionEngine.js v3 | ✅ | 05-29 | per-CP trajectory |
| D3-S3: fuelingEngine.js v2 | ✅ | 05-29 | per-CP real km marks |
| D3-S3: checklistEngine.js v3 | ✅ | 05-29 | registry-backed |
| D3-S3: userRaceDb.js v3 | ✅ | 05-29 | builder helpers |
| D3-S3: 128 tests, 100% pass | ✅ | 05-29 | — |
| D3-S4: User UI Migration (RacePage) | ✅ | 05-30 | CourseProfile module-level |
| D3-S4: ChecklistPage audit & fix | ✅ | 05-30 | 3 build bugs fixed |

### D3 Data Quality & Admin Intelligence

| Module | Status | Date |
|--------|--------|------|
| Race Data Quality Panel | ✅ | 05-30 |
| DataLog System (append-only audit trail) | ✅ | 05-30 |
| _fieldSources provenance map | ✅ | 05-30 |
| Admin Dashboard MVP | ✅ | 05-30 |
| Config System MVP (General + Milestones) | ✅ | 05-30 |
| rebuildRaceHealth Cloud Function | ✅ | 05-30 |
| appendRecentActivity Cloud Function | ✅ | 05-30 |
| adminSummary Firestore collections | ✅ | 05-30 |
| adminConfig Firestore collections | ✅ | 05-30 |

### D3 Còn lại (carry to D4)

| Module | Status | Notes |
|--------|--------|-------|
| Import Mode 2 — extended testing (VMM, VTM, VTS) | 🔄 | more formats |
| Import Mode 2 — non-UTMB service image parsing | 🔲 | icon labels |
| RSI tab — audit & fix | 🔲 | D4 priority |
| Prediction tab — audit & fix | 🔲 | D4 priority |
| Checklist tab — full audit | 🔲 | D4 priority |
| D3-S3 Engine: cotHrsFromStart data | 🔲 BLOCKED | Cần admin fill cutoffArrivalDatetime |
| Admin Dashboard v2 — Full Redesign | ✅ DONE 05-31 | 11 widgets, click-to-navigate, UX complete |
| Race Card UX — drop bag, interaction | 🔲 | — |
| D3-F4: PDF Export | 🔲 | D4 |

---

## Phase D4 — Intelligence Maturity 🔲 PLANNED

### D4 Engine Upgrades

| Module | Status | Notes |
|--------|--------|-------|
| RSI Tab — audit & fix | 🔲 | D3 carry-over |
| Prediction Tab — audit & fix | 🔲 | D3 carry-over |
| Checklist Tab — full audit | 🔲 | D3 carry-over |
| Prediction Engine v4.0 (ML-based) | 🔲 | After baseline data |
| AI Coach v2.0 (multi-turn, race week mode) | 🔲 | — |
| ML Pipeline Foundation + Feature Store | 🔲 | — |
| Distance Change Flow (_staleFlags + re-compute) | 🔲 | — |

### D4 Admin Upgrades

| Module | Status | Notes |
|--------|--------|-------|
| Admin Dashboard v2 — Full Redesign | ✅ DONE 05-31 | 11 widgets, click-to-navigate, UX complete |
| Config Tab — UI/UX + Full Functionality | 🔄 ACTIVE | General, Milestones, Dashboard widgets, Permissions(D4), DataLog(D4) |
| Config System: Permissions tab | 🔲 | role management UI, staff add/remove |
| Config System: DataLog tab | 🔲 | per-feature log config UI |
| Config System: Registry tab | 🔲 | countries/continents/series management |
| Config System: Import Profiles tab | 🔲 | EVENT_SERVICE_PROFILES management |

### D4 Integrations — Device & Strava (Architecture LOCKED 2026-06-02)

**Strategy: device-first.** Garmin/COROS là primary path (rights + cost + depth). Strava = bootstrap pipeline + fallback cho user chưa connect device. Canonical priority: `garmin > coros > suunto > strava`.

**Compliance matrix (web-verified 2026-06-02):**

| Nguồn | AI/ML | Cấp API | Chi phí | Vai trò ZenX |
|-------|-------|---------|---------|--------------|
| Strava | ❌ cấm (11/2024) | self-serve | 💰 gắn Strava sub (06/2026) | bootstrap + fallback, `aiAllowed:false` |
| Garmin | ✅ + attribution | approval | — | recommended path #1 |
| COROS | ✅ (MCP chính thức) | application | — | recommended path #2 (tệp ultra VN) |
| Suunto | ✅ (không cấm rõ) | partner, no personal-use | 🆓 | phase 2 |

| Module | Status | Notes |
|--------|--------|-------|
| D4-INT-S1: Strava OAuth Connect | 🔲 | stravaOAuthCallback CF, token CF-only + rules, Connect/Disconnect UI |
| D4-INT-S2: Activity Sync + Dedup | 🔲 | stravaSync CF, `providerPolicy.js`, dedupeKey/duplicateOf |
| D4-INT-S3: Replace manual-log UX | 🔲 | TrainingPage đọc synced; manual fallback; syncEnabled toggle |
| D4-INT-S4: FIT Parser + Device Adapters | 🔲 | `fitParser.js` → Garmin → COROS; Webhooks auto-sync |
| Behavior Engine (unblocked khi đủ data) | 🔲 | 3-4 tuần weeklySignals — nuôi bằng device sync |
| Season Engine (unblocked khi 2+ races) | 🔲 | — |
| Affiliate click tracking (client-side) | 🔲 | gear products[] flow |

**Key design:** data model provider-agnostic (`users/{uid}/activities/{provider_activityId}`); `providerPolicy.js` = single source of truth cho raw-provider provenance + dedup priority; dedup chạy ngầm (chỉ expose `syncEnabled` toggle). Raw Garmin-qua-Strava vẫn mang provider Strava và `aiAllowed:false`. Personal single-user beta hiện cho phép ZenX-native `sessionSignals` tương ứng làm Coach evidence với `aiAllowed:true`; provenance vẫn bắt buộc và exception này phải được review trước multi-user release. Full spec: PROGRESS_CLAUDE.md.

---

## Phase D5+ — Platform Scale 🔲 FUTURE

### D5 — DONE: Coach Plan × Training Loop ✅ COMPLETE 2026-06-07

> Carry-over từ D4 Training Pipeline Fix (2026-06-04).
> Canonical loop: Coach authors structured weekly plan → active Coach plan becomes Training execution calendar → provider/manual actuals become sessionSignals → Training reconciles planned vs actual.
> Export vào thiết bị (Garmin/COROS/Suunto) is NOT part of D5. It remains a future D4-INT-S4/device-export phase, blocked by provider approval.

| Module | Status | Notes |
|--------|--------|-------|
| Plan structure — structured planItems JSON | ✅ DONE | `buildPlanSystem` PLAN_JSON block; client parse + validate; graceful fallback |
| Chat → Plan bridge | ✅ DONE | Removed keyword auto-save; explicit save affordance; `generatePlan` can use recent chat context |
| Active plan store | ✅ DONE | `coachPlans`: weekId, status, source, planItems[], weekTargets; old active plans archived |
| `planEngine.js` | ✅ DONE | Pure engine: parse/strip/match planItems to sessionSignals; adherence + today/upcoming/missed/bonus |
| Weekly plan eligibility | ✅ DONE | No duplicate active/draft plan per week; Sunday next-week unlock after final workout; Monday 00:00 new-week unlock |
| Coach/Training role split | ✅ DONE | Coach = authoring/full plan explanation; Training = execution state and actuals |
| Manual session boundary | ✅ DONE | Training manual input restricted to Strength and Cross-train |
| Training Overview execution view | ✅ DONE | Shows today/next, completed/planned adherence, plan target, recent actuals only |

### D5.1 — DONE: Flow Alignment & UX Guardrails ✅ COMPLETE 2026-06-07

| Module | Status | Notes |
|--------|--------|-------|
| Provider-ready execution path | ✅ DONE | Strava now; Garmin/COROS later use activities → sessionSignals → weeklySignals |
| Synced activity metric display | ✅ DONE | Training cards read distanceKm, movingTimeSec, elevationGainM with legacy fallbacks |
| Bottom navigation order | ✅ DONE | HOME → TRAINING → COACH → RACE → GEAR → PROFILE |
| Profile hydration guard | ✅ DONE | Full profiles no longer trigger first-load edit wizard |
| Training tab label | ✅ DONE | `tabOverview` restored in i18n |

---

### D5.2–D5.3 — DONE: Deterministic Planning & Execution Intelligence ✅ COMPLETE 2026-06-19

| Module | Status | Notes |
|--------|--------|-------|
| Training Block Engine | ✅ DONE | Completed-week-aware Base/Build/Peak/Taper/Race/Recovery detection |
| Macro Plan Engine | ✅ DONE | Athlete-level assessment, race-oriented multi-week trajectory and recalibration |
| Coach Planning Engine | ✅ DONE | Canonical macro parent → weekly blueprint child → planItems hierarchy |
| Execution Assessment Engine | ✅ DONE | Capacity vs availability, compensation, over-completion and under-capacity |
| Support Signal Model | ✅ DONE | Core/Strength/Cross-train duration, focus, RPE load and support indexes |
| Core/Cross-train Prescription | ✅ DONE | Phase-aware support decisions with high-load and pain guardrails |
| Multi-workout Adherence | ✅ DONE | Stable workout IDs; independent run/support matching on the same day |
| Next-week Feedback | ✅ DONE | Execution evidence influences subsequent weekly planning |

---

### D5 — Engine Extensions (no external dep)

| Module | Status | Notes |
|--------|--------|-------|
| APF Engine v1.0 (Athlete Proficiency Framework) | 🔲 | `apfEngine.js` — tier system, foundation cho D6 features |
| D5.x: Training Block Engine | ✅ DONE 06-19 | `blockEngine.js` — completed-week-aware phase detection; consumed by deterministic Coach planning |
| Macro/Weekly Coach Planning | ✅ DONE 06-19 | `macroPlanEngine.js`, `coachPlanningEngine.js`, `planEngine.js` |
| Execution Assessment | ✅ DONE 06-19 | `executionAssessmentEngine.js` — capacity/availability/compensation feedback |
| Injury Prevention Signal (ACWR) | 🔲 | extend `signalEngine.js` — ACWR + Load Balance Score |
| Gear TCO + Rotation Advisor | 🔲 | extend `gearEngine.js` — affiliate trigger tại lifecycle > 80% |

### D5 — Product Features

| Module | Status | Notes |
|--------|--------|-------|
| Race-Day Intelligence Feed | 🔲 | 14-day countdown Intel Feed on Dashboard — zero new infra |
| Offline-First Race Day Mode | 🔲 | Service Worker + IndexedDB race bundle |
| ZenX Score — data model design | 🔲 | Design `zenxScoreEngine.js` schema từ D5 dù chưa public |
| Subscription System ("Tô Phở") | 🔲 | Payment gateway + Monday billing cycle |
| Race Entry Intelligence | 🔲 | Personalized race recommendations từ APF + registry |
| Race Diary (AI Post-Race Narrative) | 🔲 | extend `generatePostRacePlan` CF → shareable story |

### D5 — Existing Carry-overs

| Module | Status | Notes |
|--------|--------|-------|
| GPX Features + Race Plan (D3-F3) | 🔒 LOCKED | GPX từ BTC only |
| PDF Export (D3-F4) | 🔲 | After D4 audit |
| Gear Partner / Affiliate Program | 🔲 | Affiliate tracking CF proxy (replace client-side D4) |
| AI Admin Agent (parse race book PDF) | 🔲 | — |

### D6 — Network Effects (requires APF + user base)

| Module | Status | Notes |
|--------|--------|-------|
| ZenX Score — public launch | 🔲 | ELO 0-1000, social currency, race seeding potential |
| Community Cohort Benchmark | 🔲 | Anonymous, APF-matched cohort positioning |
| Elite Coach Base + Copy Ultra | 🔲 | Depends on APF + community scale |

### D6-D7 — Platform Monetization

| Module | Status | Notes |
|--------|--------|-------|
| Elite Monetization + Affiliate Network | 🔲 | % follower sub + gear purchase. Needs legal review. |
| ZenX Trade Alpha | 🔲 | — |
| ZenX Core Shared Packages | 🔲 | — |
| Monorepo Migration | 🔲 | — |

### Business Track (non-app-layer)

| Item | Notes |
|------|-------|
| Elite-as-Stakeholder (Non-Capital Equity) | Advisory shares / phantom equity / revenue share. App data model compatible via APF + follower count. |

---

# 8B. PRODUCT IDEAS BACKLOG
## Brainstormed: 2026-06-04 | Status: Analysed, not yet scheduled

> Các ý tưởng này đã được phân tích đối chiếu với ZenX philosophy + business model.
> Từng idea được gắn phase earliest và dependency rõ ràng.
> Khi nào schedule vào sprint → move sang section 8 Execution Log với module cụ thể.

---

### GROUP A — Core Intelligence (D5 priority, builds on existing engines)

**IDEA-06: Race-Day Intelligence Feed**
- Countdown 14 ngày trước race → Intel Feed section trên Dashboard
- Per-day signal: D-14 readiness snapshot, D-7 pacing lock, D-3 weather update, D-1 gear check, Race-day per-CP ETA
- Philosophy fit: "System over Emotion" — chống race anxiety bằng system
- Tech: client-side countdown từ `users/{uid}/races` + predictions + environmentSnapshots. Zero new infra.
- Phase: D5 | Priority: HIGH

**D5.x: Training Block Engine** _(promoted — scheduled module, see D5 Engine Extensions above)_

**IDEA-14: Injury Prevention Signal — Load Spike Early Warning**
- ACWR (Acute:Chronic Workload Ratio) > 1.5 = danger zone
- Input: weeklySignals + gearEngine shoe lifecycle × terrain hardness
- Output: "Load balance score: 72/100. Hôm nay tốt cho easy run, không phải tempo." (không phải warning alarm)
- Tech: extend `signalEngine.js` — signalEngine đã có load spike detection. ACWR = natural extension.
- Phase: D5 | Priority: HIGH

**IDEA-09: Gear TCO + Rotation Advisor**
- Rotation intelligence: 2-3 đôi giày → suggest rotation theo terrain upcoming + lifecycle %
- TCO: track spend thực tế, compare với cohort median khi đủ users
- Affiliate trigger: lifecycle > 80% → surface affiliate link tự nhiên (highest-intent moment)
- Tech: extend `gearEngine.js`. `affiliateUrl: null` placeholder đã sẵn trong `gearItemRegistry.js`.
- Phase: D5 | Priority: MEDIUM (easy unlock, revenue impact)

**IDEA-13: Offline-First Race Day Mode**
- Download bundle khi có wifi: race plan, per-CP cutoffs, pacing strategy, GPX track, CP services
- Pre-generated AI scenarios: "nếu đến CP3 trễ X phút → …"
- Manual CP check-in (không cần GPS sync)
- Tech: Service Worker + IndexedDB. Bundle nhỏ (text + pre-rendered elevation SVG).
- Phase: D5 | Priority: HIGH (table stakes cho race intelligence app — app fail lúc 2AM = trust fail)

---

### GROUP B — Growth & Network Effects (D5-D6)

**IDEA-07: ZenX Race Diary — Structured Post-Race Storytelling**
- AI-generated race narrative từ data runner đã nhập (per-CP actual times, conditions, turning points)
- Free: private story. Premium: share-ready public link + social card (elevation + split chart)
- Elite: story featured trong "ZenX Race Chronicles" platform content
- Tech: extend `generatePostRacePlan` CF hoặc new CF `generateRaceDiary`. Input từ `raceOutcomes/{raceId}`.
- Phase: D5 | Priority: MEDIUM (viral acquisition path)

**IDEA-11: Race Entry Intelligence — "Nên Đăng Ký Race Nào?"**
- Personalized race recommendations từ APF tier + training history + race DB
- Scoring per race: readiness match (RSI vs difficulty), qualification match (UTMB stones/ITRA points), progression logic, BQ (gear required vs owned)
- Tech: query engine trên race registry. Depends on APF (IDEA-01).
- Phase: D5-D6 | Priority: MEDIUM

**IDEA-10: Community Benchmark — Anonymous Cohort Intelligence**
- Cohort positioning (không phải leaderboard): "Trong nhóm runner cùng APF tier, weekly volume của bạn top 30%"
- Opt-in data sharing, anonymous aggregate, cohort matched theo APF tier
- Data moat: ZenX có ultra-specific cohort data cho SEA market — không app nào khác có
- Tech: Firestore aggregation job + cohort sub-collections. Requires APF (IDEA-01) + sufficient user base.
- Phase: D6 | Priority: MEDIUM

---

### GROUP C — Platform & Monetization (D5-D7)

**IDEA-01: Athlete Proficiency Framework (APF)**
- Khung đánh giá trình độ theo tier (Beginner → Elite), align với ITRA Performance Index / UTMB Index
- Input: sessionSignals, weeklySignals, raceHistory. Output: tier label + sub-scores (endurance, speed, elevation tolerance, consistency)
- Foundation cho: IDEA-02, IDEA-03, IDEA-10, IDEA-11, IDEA-12
- Tech: pure engine `apfEngine.js`. Thiết kế data model tương thích từ D5.
- Phase: D5 | Priority: HIGH (foundation cho nhiều ideas khác)

**IDEA-12: ZenX Score — Single Public Identity Metric**
- ELO-inspired score 0-1000. Tăng khi finish race (scale theo difficulty), tăng theo training consistency, decay chậm khi inactive, không giảm khi DNF.
- Trở thành social currency: "VMM 2025 finisher | ZenX 734"
- Long-term: race organizers dùng ZenX Score cho seeding/wave assignment
- Tech: `zenxScoreEngine.js` + public `users/{uid}/publicProfile` sub-collection. Thiết kế data model từ D5 dù chưa public.
- Phase: D6 | Priority: HIGH (network effect — càng để muộn càng tốn chi phí bootstrap)

**IDEA-04: Subscription Strategy — "Tô Phở" Pricing**
- Giá = 1 tô phở/tháng (~40-60k VNĐ). Mental anchor tự nhiên, không cần justify.
- Billing bắt đầu thứ Hai tuần sau ngày sign-up (bất kể ngày nào trong tuần)
- Trial window = ngày sub → Chủ Nhật trước thứ Hai billing (3-9 ngày, full access)
- Rationale: dân ultra trail tập T7/CN → đã trải nghiệm app value trước billing. Sáng thứ Hai bận → quên ý định cancel.
- Tech: `subscriptionStartDate` = next Monday. Stripe schedule first charge. Status: `"trialing"` → `"active"`.
- Phase: D5 (payment gateway integration) | Priority: HIGH

**IDEA-02: Elite Coach Base + Copy Ultra**
- APF Elite tier + opt-in public → unlock Elite Coach profile
- Followers xem training log, race plans. "Copy workout" → ZenX auto-scale theo follower APF tier (không copy nguyên xi)
- Tech: privacy permission model (granular: share race history / workouts / plans). `scaledCopy` engine. Firestore public profile sub-collection tách private data.
- Depends on: APF (IDEA-01), sufficient user base
- Phase: D6 | Priority: MEDIUM

**IDEA-03: Elite Monetization + Affiliate Network**
- Elite gets % khi follower sub premium + % khi follower mua gear qua affiliate links
- Multi-tier commission (cần legal review theo jurisdiction)
- Affiliate tracking: server-side CF proxy (planned D5+). Elite attribution cần design space giữ từ D5.
- Depends on: IDEA-02 + Affiliate infra (D5+)
- Phase: D6-D7 | Priority: MEDIUM

**IDEA-05: Elite-as-Stakeholder (Non-Capital Equity)**
- Các elite VĐV, professional coaches nhận equity/profit share dựa trên contribution (follower growth, content quality, race results)
- Metric earn equity: APF tier + follower count + platform tenure
- **Không implement ở app layer** — legal/business decision. App chỉ cần data model tương thích (APF + follower count đã là natural outputs của IDEA-01/02)
- Phase: Pre-launch business | Priority: LEGAL/BUSINESS track

---

### Dependency Map

```
APF (IDEA-01)
    ├── Copy Ultra (IDEA-02)
    │       └── Elite Monetization (IDEA-03)
    ├── Cohort Benchmark (IDEA-10)
    ├── Race Entry Intel (IDEA-11)
    └── ZenX Score (IDEA-12)

Subscription (IDEA-04) — standalone, no dep
Race-Day Feed (IDEA-06) — standalone, builds on existing
Race Diary (IDEA-07) — standalone, builds on raceOutcomes
Training Block Engine (D5.x) — standalone, extends signalEngine
Gear TCO/Rotation (IDEA-09) — standalone, extends gearEngine
Community Benchmark (IDEA-10) — needs APF + user base
Offline Mode (IDEA-13) — standalone, race DB + predictions
Injury Prevention (IDEA-14) — standalone, extends signalEngine
Elite Equity (IDEA-05) — business/legal track
```

### Prioritized Execution Order

| Phase | Ideas | Rationale |
|-------|-------|-----------|
| D5 (engine extensions) | IDEA-14, Training Block Engine (D5.x), IDEA-01 | Pure engine work, no external dep, high value |
| D5 (product features) | IDEA-06, IDEA-13, IDEA-04 | Retention + trust + revenue unlock |
| D5 (medium effort) | IDEA-09, IDEA-07 | Affiliate unlock + viral acquisition |
| D6 (network effects) | IDEA-12, IDEA-11, IDEA-10 | Require user base + APF foundation |
| D6-D7 (platform) | IDEA-02, IDEA-03 | Require community scale |
| Business track | IDEA-05 | Legal/structural, not app-layer |

---

## Data Maturity Phases

```
announced → race_book → gpx_track → gpx_complete
```

## Field-level Source Priority

```
distanceKm:    gpx > ai_parsed > manual
elevationGain: gpx > ai_parsed > manual
cpName:        manual > ai_parsed     (GPX does not provide reliable names)
cutoffTime:    manual > ai_parsed     (GPX does not provide cutoff)
services:      manual > ai_parsed     (GPX does not provide services)
elevM at CP:   gpx > ai_parsed
lat/lon at CP: gpx_track > gpx_waypoint > ai_parsed/manual
```

## RacePage Course Data Display

- GPX/elevation profile is the visual source for course shape.
- Mode 2 checkpoint data is the source for CP name, km, segment D+, COT, official cutoff, and services.
- Mode 3 checkpoint data is the source for CP coordinates/elevation when available.
- Upper CP matrix D+ must use `segmentElevGain`, not GPX-derived elevation deltas.
- Cutoff display should be compact: `Fri 22:00` or `Fri 02:30 PM`; no seconds.
- My Races primary card must load CP/GPX data for the same race selected by primary-card sorting.

## GPX Limitations

- GPX là geometry + elevation ONLY
- Không có: CP names, cutoff times, services, drop bag, race rules
- Một số BTC chỉ dùng GPX như map, không có elevation
- GPX không bao giờ là complete source of truth

## Consolidation Principle

- Không auto-override — admin chọn canonical value khi conflict
- Manual luôn có thể override tất cả
- Race Data Quality Panel = data governance tool, không phải automation
- Mỗi field cần: value + source + confidence
- Race data là platform asset — accuracy là responsibility của admin
- dataPhase field enforce data completeness expectation
- User chỉ thấy canonical values, không thấy source conflicts

---

# 9B. PLATFORM TRACK — DR Runtime & Cognition Infrastructure 🔲 FUTURE

> Platform Track không có timeline cứng — execute khi product scale warranted.
> Prerequisite: Product Track D5 substantially complete + monorepo pressure rõ ràng.
> Không block Product Track. Designed from day one để tương thích.

| Module | Track | Notes |
|--------|-------|-------|
| DR-0: Repository & Workspace Runtime | 🔲 | Canonical repo structure, `apps/` + `packages/` topology, source-of-truth enforcement |
| DR-1: Package & Event Runtime | 🔲 | `core`, `types`, `event-system`, `i18n`, `ui`, `config` as first-class packages; typed event contracts; CI governance |
| DR-2: Application Runtime | 🔲 | Server-state-first (React Query), state ownership hierarchy, rendering as projection, SSR direction decision |
| DR-3: Intelligence & Cognition Runtime | 🔲 | Replay Intelligence, Confidence Runtime, Longitudinal Reasoning, AI Governance formalization, Adaptive Orchestration |
| DR-4: Autonomous & Governance Runtime | 🔲 | Operational Agents, Adaptive Intervention, Closed-loop Cognition, Self-healing, Autonomous Governance |

**Migration rule:** `src/lib/engines/` → `packages/core/` is gradual and non-destructive. Existing deployed code is never broken by Platform Track work.

---

# 9C. ROADMAP RISKS

| # | Risk | Mitigation |
|---|------|------------|
| R1 | Product features outrun runtime architecture — Copy Ultra before confidence/replay infra creates D6 tech debt | DR-1/DR-2 begins before D6 product features fully execute |
| R2 | AI features appear before Confidence Runtime — outputs without uncertainty quantification | Every AI output must express confidence from D5; Confidence Runtime formalizes at DR-3 |
| R3 | Autonomy without governance — any agent/automation built without explicit governance boundary | DR-4 Autonomous Governance designed before any D7 autonomous feature ships |
| R4 | Product engines duplicate cognition systems — APF/Block reimplemented at D6 | Product engines = domain engines; D6 owns cross-domain cognition. Explicit boundary maintained. |
| R5 | Community features expose private intelligence — ZenX Score/Copy Ultra/Cohort leak private data | Consent-scoped public profile (CANONICAL_ARCHITECTURE §6.6) is mandatory prerequisite |

---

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
11. **Race data is platform asset** — curated registry grows over time
12. **Gear registry is vocabulary** — `gearItems` = global catalog, stable definitions
13. **Edition = actual instance** — race name không đổi dù bị dời
14. **No silent re-compute** — stale flags + user-triggered only
15. **Qualification is race property** — body certifies race, not runner
16. **Admin is a tool** — optimize for daily use, information density over decoration
17. **Gear list per race is data** — mandatoryGear[]/recommendedGear[] set via Admin UI hoặc Import, không hardcode trong engine
18. **Every write to race doc calls appendDataLog** — no exception, new features without dataLog = incomplete
19. **Dashboard reads ≤ 3 Firestore docs** — adminSummary aggregation, never raw sub-collection scan
20. **Config is Firestore-persistent** — never session-only, never hardcoded
21. **Permissions enforced server-side (Firestore rules) AND client-side (UI)** — client-side is UX, server-side is security
22. **CourseProfile must be module-level component** — never defined inside render body (React/Vite constraint)
23. **Dashboard widgets are configurable** — never hardcode widget visibility, always read from `adminConfig/dashboardWidgets`
24. **Module-level components cannot access parent scope** — always pass handlers as props (e.g. `onRaceClick`, `onFieldClick`)
25. **display:none over conditional render** — for tabs that need preserved state or cross-tab navigation (AdminRacesTab, AdminDashboardTab)
26. **Integration data carries provider provenance** — mọi raw activity từ external API mang `provider` + `aiAllowed`; dedup theo canonical priority `garmin > coros > suunto > strava`; raw Strava activity luôn `aiAllowed:false`. Personal single-user beta permits ZenX-native `sessionSignals` as `aiAllowed:true` Coach evidence while preserving source provenance; remove or legally re-approve this exception before multi-user release.
27. **Coach authors weekly structure; Training executes it** — full 7-day plan explanation belongs to Coach/This Week; Training/Overview shows execution state only.
28. **Manual Training input is non-provider only** — manual Session supports Strength and Cross-train; run/GPS activities come from provider sync.
29. **Weekly plan generation is gated** — no duplicate active/draft plan per week; Sunday next-week generation requires the final current-week workout to be completed; Monday 00:00 unlocks the new week.
30. **Device export is a separate phase** — Coach plan export to Garmin/COROS/provider workout systems is not part of D5 Plan Loop.

---

# 11. KNOWN ARCHITECTURE NOTES

- **AdminApp.jsx is the real entry point**, not AdminPage.jsx — architecture drift, not yet refactored
- **cotHrsFromStart data gap**: cutoffArrivalDatetime null trong nhiều Firestore checkpoints — admin cần fill trước khi per-CP cutoff display works
- **raceTemplates/ folder** còn tồn tại trong repo nhưng không còn được import (D3-S3 migration complete)
- **Import Mode 2** tested với UTMB format — cần thêm test với VMM/VTM/VTS formats
- **rebuildRaceHealth backfill**: cần touch 1 race doc sau deploy lần đầu để seed adminSummary/raceHealth
- **firestore.rules adminSummary**: `raceHealth` block CF-only, `recentActivity` allow `isAdmin()` — split rule critical for Activity Stream
- **AdminDashboardTab + AdminRacesTab**: always mounted với `display:none` — conditional render gây unmount race condition khi navigate
- **filterMissingField**: independent filter state, mutual exclusive với filterPhase và filterIssues
- **rebuildRaceHealth v2.7**: includes `countryCode`, `checkpoints`, `cutoffs`, `gpxTrack` in missingFields[]

---

# 12. SYSTEM STATUS — 2026-05-31

| Component | Status |
|-----------|--------|
| Firebase Hosting | ✅ Live — zenx-ultra.web.app |
| Custom Domain | ✅ Live — zenx.asia |
| Cloud Functions v2.7 | ✅ Active — asia-southeast1 |
| Anthropic API Key | ✅ Valid — version 6 |
| OpenWeather API Key | ✅ Valid — version 2 |
| Firestore + Auth | ✅ Active |
| firestore.rules | ✅ gearItems + adminSummary + adminConfig deployed |
| gearItems (Firestore) | ✅ 36 items seeded |
| seedRaces.js | ✅ v3.0 — 7 events, 32 races |
| Admin Dashboard | ✅ v2.0 — 11 widgets, click-to-navigate |
| adminConfig/dashboardWidgets | ✅ Firestore-backed widget config |
| Git | ✅ main synced |

---

# 13. FINAL STRATEGIC DEFINITION

```
ZenX is an intelligence ecosystem
designed to help humans
perform consistently
under extreme conditions
through systems, data,
prediction, adaptation,
and disciplined execution.
```

---

*v1.2 -- D5.1 Coach Plan -> Training Execution Loop locked: D5 Plan Loop complete, Training manual input restricted to Strength/Cross-train, provider sync owns run/GPS actuals, weekly plan eligibility and device-export boundary added. Last updated: 2026-06-07*

*v1.3 -- D5.3 deterministic Coach planning complete: Training Block, Macro Plan, Coach Planning and Execution Assessment engines implemented; Core/Cross-train support prescription and multi-workout adherence locked. Last updated: 2026-06-19*
*v1.1 — D4–D7 vision extraction: Dual-track roadmap structure (0B), Strategic direction arc D0→D7 (0C), Platform Track DR-0 to DR-4 (9B), Roadmap Risks R1–R5 (9C). Session 2026-06-04.*
*v1.0 — D4 INT complete, Product Ideas Backlog (14 ideas) integrated, D5 roadmap structured. Last updated: 2026-06-04*
