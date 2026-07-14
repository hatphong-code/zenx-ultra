# ZENX ? CANONICAL ROADMAP v1.6
## Last updated: 2026-07-14
### Status: Canonical ? current ledger reconciled

> Documentation precedence and status vocabulary: `SOURCE_OF_TRUTH.md`.

---
artifact: ZENX_CANONICAL_ROADMAP
version: v1.6
status: canonical
phase: D5 Race Campaign and intelligence extensions delivered ? remaining product/platform backlog
last_updated: 2026-07-14

---

# 0. CORE IDENTITY

**Brand:** ZenX
**Positioning:** Human Performance Intelligence System
**Philosophy:** Stillness in Motion ? System over Emotion
**Loop:** Measure ? Model ? Predict ? Optimize ? Adapt

---

# 0B. CURRENT DELIVERY LEDGER — AUTHORITATIVE 2026-07-14

This ledger is the current delivery truth. Later phase tables retain decomposition and historical context; if an older row conflicts with this ledger, this ledger wins and the older row must be corrected.

| Capability group | Status | Notes |
|---|---|---|
| Race Campaign lifecycle and status semantics | `DONE` | Registered-first planning, Target focus confirmation, Finished/DNF/DNS outcome context. |
| Athlete Profile v2 intelligence layer | `DONE` 2026-07-09 | Profile Center, declared/learned/effective experience, module completeness guards and engine wiring into Coach, Prediction, Fueling, Gear and Checklist. |
| Coach/Training continuity | `DONE` | Completed actuals and lineage survive race cancellation, focus and distance changes. |
| RSI / Prediction / Checklist audit | `DONE` | Evidence contracts deployed 2026-07-02. |
| Race-Day + Offline + CP check-ins | `DONE` | D-14 progressive feed, offline bundle, append-only corrections. |
| Outcome learning and calibration | `DONE` | Inference, baseline migration, calibration and fueling learning. |
| APF / Injury / Race Entry / Gear Rotation | `DONE` | D5 deterministic intelligence extensions deployed. |
| ZenX Score private data model | `DONE` | 0?1000 private projection; public/ranking disabled. |
| Race Diary | `DONE` | Private editing, immutable revisions and explicit-consent sharing. |
| Strava S1?S3 | `DONE` | OAuth, sync, dedup and signal pipeline live. |
| Device adapter production rollout | `BLOCKED_EXTERNAL` | Contract ready; provider approval and credentials required. |
| Behavior / Season / Prediction ML | `BLOCKED_DATA` | Requires representative longitudinal data. |
| Race Card drop-bag/checkpoint UX | `DONE` 2026-07-09 | Progressive filters, direct CP selection, cutoff/service/drop-bag detail and provenance. |
| App shell performance and Profile v2 polish | `DONE` 2026-07-09 | Route-level lazy loading, vendor manual chunks, Profile v2 UX/i18n polish and Dashboard Vietnamese encoding cleanup deployed. |
| Admin Config Affiliate foundation | `DONE` 2026-07-09 | `adminConfig/affiliate` readiness surface added for legal gates, server-proxy policy and partner attribution defaults; tracking proxy remains planned. |
| Admin Config UI polish | `DONE` 2026-07-10 | Config subpages standardized against Registry/Data Utilities/Affiliate with shared intro cards, status pills, compact metrics and consistent content rails. |
| AI Admin Import evidence/service-image parsing | `DONE` 2026-07-14 | Evidence-bound race extraction review and non-UTMB service-image service merge are implemented; broader fixture coverage remains ongoing as real documents are collected. |
| UI foundation and typography tokens | `DONE` / `FOUNDATION` 2026-07-14 | Two-font user-facing system, spacing/type tokens, semantic UI primitives, `SectionLabel` rule/group hierarchy and subtab readability are deployed; continue incremental migration when touching older surfaces. |
| PDF Export | `DEFERRED` | Deferred by product decision on 2026-07-09. |
| AI Coach v2 Race Week Mode | `DONE` 2026-07-09 | D-7 Registered-race activation, server evidence policy, contextual prompts and deterministic guardrails. |
| Subscription / affiliate platform | `PLANNED` | Affiliate config foundation exists; production proxy, payment, attribution and legal decisions remain. |
| D6 community/public score features | `DEFERRED` | Requires consent governance and sufficient user base. |

Status vocabulary is defined in `SOURCE_OF_TRUTH.md`.

# 0C. ROADMAP STRUCTURE ? TWO TRACKS

ZenX operates two parallel, non-conflicting roadmap tracks:

```
PRODUCT TRACK                   PLATFORM TRACK
â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€   â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
D0?D3  Intelligence Foundation  DR-0  Repository & Workspace Runtime
D4     Integration (core done; device rollout blocked)  DR-1  Package & Event Runtime
D5     Product Scale (active)    DR-2  Application Runtime (SSR direction)
D6     Network Effects          DR-3  Intelligence & Cognition Runtime
D7     Platform Monetization    DR-4  Autonomous & Governance Runtime
```

**Product Track** = user-facing features, engines, integrations ? what runners experience.
**Platform Track** = infrastructure, monorepo, runtime architecture, cognitive systems ? what makes ZenX scale to D7.

The two tracks are independent in execution but dependent in vision: Product Track features are designed to be compatible with Platform Track architecture from day one. Platform Track work does not block Product Track delivery.

**Current active track: Product Track.** Platform Track begins when monorepo migration is warranted by scale.

---

# 0D. STRATEGIC DIRECTION ? BUILD FOR THE FUTURE

```
D0?D3:  Human Performance Intelligence System        â† DONE
D4?D5:  Human Performance Intelligence Platform      â† ACTIVE
D6:     Human Performance Cognition Platform         â† PLANNED
D7:     Governed Autonomous HPE Cognition Ecosystem  â† VISION
```

Every architectural and product decision is evaluated against the D7 definition. Features built today must not require redesign to accommodate D6/D7 capabilities.

---

# 1. ECOSYSTEM STRUCTURE

```
ZenX Core
    â†“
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

## 2.2 ZenX Ultra ? Domain Engines

```
Fueling Engine              â† v1.1 ? D1, v2.0 ? D3-S3 (per-CP real km marks)
Athlete Profile Engine      â† v2.0 ? Profile Center, effective experience, completeness guard
Race Intelligence Engine    â† v2.0 ? D2, v3.0 ? D3-S3 (RSI tá»« race doc + checkpoints[])
Post-Race Engine            â† v1.0 ? D2
Checklist Engine            â† v1.0 ? D3-F1, v3.0 ? D3-S3 (registry-backed)
Qualification Engine        â† v1.0 ? D3-S2
Environment Engine          â† v1.1 ? D2
```

## 2.3 ZenX Ultra ? Data Infrastructure

```
Race Database Engine        â† v3.0 ? D3-S1 (sub-collection schema)
Gear Item Registry          â† v1.0 ? D3-Admin-Fix2 (36 items, Firestore CRUD)
Race Data Quality Panel     â† v1.0 ? D3-DataQuality (conflict detection, field-level provenance)
DataLog System              â† v1.0 ? D3-DataQuality (append-only audit trail)
Admin Dashboard             â† v2.0 ? D3-Admin-Dashboard-v2 (11 configurable widgets, click-to-navigate)
Config System               â† MVP ? D3-Admin-Dashboard (Firestore-backed, 7 sub-tabs incl. Dashboard widgets)
```

---

# 3. ARCHITECTURE PRINCIPLES

## Core principles

- Architecture-first, khÃ´ng feature-driven
- Deterministic engines ? AI explains, engines decide
- Explainable AI: reasoning + confidence + uncertainty
- Human-centered: AI augments, khÃ´ng thay tháº¿

## Data principles

- **Race data as platform asset** ? curated registry grows over time
- **Gear data as product catalog** ? registry-first, `gearItems` = global vocabulary
- **Edition = actual instance** ? race name khÃ´ng Ä‘á»•i dÃ¹ bá»‹ dá»i/postponed
- **Prediction immutability** ? every reassessment appends history; active pointers may advance
- **Versioned reassessment** ? official race revisions may trigger a new assessment, never overwrite history
- **RSI is athlete-independent** ? athlete and training evidence enter Readiness, never intrinsic severity
- **Progressive race publication** ? announced ? course ? race book ? final briefing
- **Field-level provenance** ? má»—i field cÃ³ source + resolvedAt + confidence
- **DataLog as audit trail** ? append-only, no delete, covers all write paths

## Admin principles

- **Admin as intelligence tool** ? trail-running flavored design system (Topo Atlas)
- **Qualification as race property** ? body certifies race, not athlete achievement
- **Gear list per race is data** ? mandatoryGear[]/recommendedGear[] set via Admin UI or Import
- **Admin Dashboard reads ? 3 docs** ? adminSummary aggregation, never raw sub-collection scan
- **Config is persistent** ? Firestore-backed, never session-only, never hardcoded

## Engineering principles

- Engine logic never in UI ? all compute trong `lib/engines/`
- Firestore ops never in engines ? engines lÃ  pure functions
- API keys never in client code ? luÃ´n qua Cloud Function
- Every prediction is a snapshot ? immutable, traceable
- Every async has try/catch ? no silent failures
- Every write to race doc calls appendDataLog ? no exception

---

# 4. CODEBASE STRUCTURE (v3.0 ? as deployed)

```
src/
â”œâ”€â”€ lib/
â”‚   â”œâ”€â”€ engines/
â”‚   â”‚   â”œâ”€â”€ athleteEngine.js          â† v1.1
â”‚   â”‚   â”œâ”€â”€ signalEngine.js           â† v2.0
â”‚   â”‚   â”œâ”€â”€ raceEngine.js             â† v3.0 (checkpoints[], RSI from race doc)
â”‚   â”‚   â”œâ”€â”€ predictionEngine.js       â† v3.0 (per-CP trajectory)
â”‚   â”‚   â”œâ”€â”€ fuelingEngine.js          â† v2.0 (per-CP real km marks)
â”‚   â”‚   â”œâ”€â”€ checklistEngine.js        â† v3.0 (registry-backed, drop raceTemplates)
â”‚   â”‚   â”œâ”€â”€ gearEngine.js             â† v1.1 (shoe/pole lifecycle)
â”‚   â”‚   â”œâ”€â”€ environmentEngine.js      â† v1.1
â”‚   â”‚   â”œâ”€â”€ gpxParser.js              â† v1.0 (D3-S1)
â”‚   â”‚   â”œâ”€â”€ seedRaces.js              
â”‚   â”‚   â”œâ”€â”€ gearItemRegistry.js       â† static source, 36 items (seed source)
â”‚   â”‚   â”œâ”€â”€ qualificationBodies.js    â† UTMB/ITRA/VTS/URS/AIM registry
â”‚   â”‚   â””â”€â”€ qualificationSystems.js  â† v1.1
â”‚   â”œâ”€â”€ db/
â”‚   â”‚   â”œâ”€â”€ userDb.js
â”‚   â”‚   â”œâ”€â”€ profileDb.js
â”‚   â”‚   â”œâ”€â”€ trainingDb.js
â”‚   â”‚   â”œâ”€â”€ raceDb.js
â”‚   â”‚   â”œâ”€â”€ gearDb.js
â”‚   â”‚   â”œâ”€â”€ environmentDb.js
â”‚   â”‚   â”œâ”€â”€ userRaceDb.js             â† v3.0 (loadRaceWithCheckpoints, builder helpers)
â”‚   â”‚   â”œâ”€â”€ raceRegistryDb.js         â† getRegistryRace alias + registry queries
â”‚   â”‚   â”œâ”€â”€ adminDb.js                â† CRUD + gear functions + dataLog append
â”‚   â”‚   â””â”€â”€ adminSummaryDb.js         â† NEW: adminSummary reads (2-doc pattern)
â”‚   â”œâ”€â”€ i18n/
â”‚   â”‚   â”œâ”€â”€ index.jsx
â”‚   â”‚   â”œâ”€â”€ vi.js
â”‚   â”‚   â””â”€â”€ en.js
â”‚   â””â”€â”€ utils.js
â”œâ”€â”€ components/ui/
â”‚   â”œâ”€â”€ ScoreBar.jsx                  â† v2.0 (hint + invert props, 4px track)
â”‚   â”œâ”€â”€ LifecycleRing.jsx             â† v2.0 (dominantBaseline, % label, contrast fix)
â”‚   â”œâ”€â”€ SectionLabel.jsx              â† v2.0 (panel variant, 11px hierarchy)
â”‚   â”œâ”€â”€ LangToggle.jsx
â”‚   â”œâ”€â”€ ErrorBanner.jsx               â† v2.0 (âš  prefix, 12px, opacity fix)
â”‚   â””â”€â”€ SaveButton.jsx                â† v2.0 (motion.button, minHeight 48, hover state)
â”œâ”€â”€ pages/
â”‚   â”œâ”€â”€ Dashboard.jsx                 â† Shell + Overview + Profile
â”‚   â”œâ”€â”€ TrainingPage.jsx              â† Training execution UI + Signal context
â”‚   â”œâ”€â”€ RacePage.jsx                  â† RSI + Prediction + CourseProfile (module-level)
â”‚   â”œâ”€â”€ GearPage.jsx                  â† Shoes + Trail Poles UI
â”‚   â”œâ”€â”€ CoachPage.jsx                 â† AI Coach (THIS WEEK / CHAT / PLAN / HISTORY)
â”‚   â”œâ”€â”€ ChecklistPage.jsx             â† v3.0 (registry-backed, BTC/ZenX badge)
â”‚   â”œâ”€â”€ RaceOutcomePanel.jsx          â† Post-Race Intelligence
â”‚   â””â”€â”€ admin/
â”‚       â”œâ”€â”€ AdminApp.jsx              â† Entry point (NOT AdminPage.jsx)
â”‚       â”œâ”€â”€ AdminPage.jsx             â† Shell (topbar wiring)
â”‚       â”œâ”€â”€ AdminRacesTab.jsx         â† Topo Atlas, full CRUD, Race Drawer, Gear Editor
â”‚       â”œâ”€â”€ AdminGearTab.jsx          â† v3.0, drawer-based CRUD
â”‚       â”œâ”€â”€ AdminImportTab.jsx        â† v3.0, Mode 1/2/3, deterministic parser
â”‚       â”œâ”€â”€ AdminSeedTab.jsx          â† Gear Registry seed card
â”‚       â”œâ”€â”€ AdminDashboardTab.jsx     â† v2.0: 11 widgets, click-to-navigate, configurable
â”‚       â”œâ”€â”€ AdminConfigTab.jsx        â† NEW: General + Milestones (MVP)
â”‚       â””â”€â”€ useAdminGuard.js
functions/
â””â”€â”€ index.js                          â† v2.6
    â”œâ”€â”€ askCoach                       â† AI Coach proxy
    â”œâ”€â”€ getWeather                     â† OpenWeather proxy
    â”œâ”€â”€ generatePlan                   â† Training plan gen
    â”œâ”€â”€ generatePostRacePlan           â† Post-race AI plan
    â”œâ”€â”€ extractRaceData                â† Claude vision (race book parse)
    â”œâ”€â”€ rebuildRaceHealth              â† NEW: onDocumentWritten ? rebuild adminSummary
    â””â”€â”€ appendRecentActivity           â† NEW: ring buffer 50 entries (HTTP CF)
firestore.rules                        â† gearItems + adminSummary + adminConfig blocks
```

---

# 5. FIRESTORE SCHEMA (v3.0 ? as deployed)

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
  runningStones (nullable ? synced from qualifications UTMB value)
  qualifications[]            â† [{body, value, notes}]
  mandatoryGear[]             â† [{itemId, penaltyType}]
  recommendedGear[]           â† [itemId, ...]
  specialRules[]
  dataPhase                   â† "announced"|"race_book"|"gpx_track"|"gpx_complete"
  gpxDistanceKm, gpxElevationGain (nullable)
  elevationProfile[]          â† [{d, e}] sampled from GPX (nullable)
  _fieldSources               â† {field: {source, resolvedAt, note}} provenance map

raceEvents/{eventId}/editions/{editionId}/races/{raceId}/checkpoints/{cpId}
  code, name, order, distanceFromStartKm
  cutoffArrivalDatetime, cutoffDepartureDatetime
  hasDroppingBag, hasServices, assistanceAllowed
  lat, lon, elevationM (nullable ? from GPX)
  dataSource: "manual"|"ai_parsed"|"gpx_stations"

raceEvents/{eventId}/editions/{editionId}/races/{raceId}/dataLog/{entryId}
  ts, action, field, from, to, by, note    â† append-only, no delete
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
users/{uid}/races                    â† eventId/editionId/raceId linked (v3 schema)
users/{uid}/predictions              â† immutable snapshots
users/{uid}/shoes
users/{uid}/poles
users/{uid}/coachPlans
users/{uid}/environmentSnapshots/{raceId}
users/{uid}/raceOutcomes/{raceId}    â† Post-race intelligence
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

## 5.4 Admin Collections (NEW ? D3)

```
adminSummary/raceHealth              â† rebuilt on every race write (1 doc, full array)
  races[]: {raceId, displayName, dataPhase, issueCount, conflictCount,
            missingFields[], lastDataLogEntry, nextMilestone}

adminSummary/recentActivity          â† ring buffer, 50 entries max
  entries[]: {ts, raceId, displayName, action, field, by, note}

adminConfig/system                   â† defaultLanguage, conflictThresholds, maintenanceMode
adminConfig/permissions              â† roles + staff (D4)
adminConfig/dataLogConfig            â† per-feature log levels (D4)
adminConfig/milestones               â† per-series templates (MVP ?)
```

---

# 6. ADMIN SYSTEM (D3 ? as deployed)

## Design System ? Topo Atlas (dark, default) ?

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
DASHBOARD  ?  RACES  ?  GEAR REGISTRY  ?  USERS  ?  IMPORT  ?  SEED  ?  CONFIG
```

## Admin Dashboard ? v2.0 (2026-05-31)

- `adminSummary/raceHealth` rebuilt by Cloud Function `onDocumentWritten` on `raceEvents/.../races/{raceId}`
- Full rebuild strategy ? ~300 races Ã— minimal fields â‰ˆ 50ms, ~15KB doc
- Dashboard reads **2 docs** regardless of race count
- `adminSummary/recentActivity` appended client-side from `appendDataLog` (non-blocking)
- **11 configurable widgets** ? toggled tá»« Config ? Dashboard tab, stored in `adminConfig/dashboardWidgets`
- **Click-to-navigate** ? Race Calendar, Milestone Alerts, Missing Data ? jump sang Races tab + auto-select
- **Widgets:** statCards ? pipelineBar ? geography ? userStats ? raceCalendar ? contributors ? gearRegistry ? missingData ? milestoneAlerts ? activityStream ? affiliateStats(D4+)
- **Phase colors (spec):** Announced `#6C8EEF` ? Race Book `#E0A24C` ? GPX Track `#57C9BE` ? GPX Complete `#9A7AE8`
- **display:none pattern** ? AdminDashboardTab + AdminRacesTab always mounted Ä‘á»ƒ trÃ¡nh unmount race condition

## Config System ? Locked Decisions (2026-05-30)

1. **Full rebuild** for adminSummary/raceHealth (not partial update ? no race conditions)
2. **Ring buffer 50 entries** for recentActivity
3. **CONFIG tab** = separate topbar tab, not buried in settings
4. **Affiliate tracking: client-side D3?D4**, Cloud Function proxy D5+

## Import System ? Mode Architecture

```
Mode 1: AI Vision (image ? Claude ? structured race doc)
         + schema transform: raceEvent/edition ? event/edition.id/races[]
Mode 2: Deterministic parser (CSV/TSV/HTML/text ? client-side, $0, instant)
         + UTMB service decoder: +2..+6 tier system
         + cutoff resolve: monotonic integer arithmetic, timezone-safe
         + AI Vision fallback for images
Mode 3: GPX import ? elevation profile + CP elevation/coordinate enrichment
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

- `raceEngine.js` v3: input tá»« race doc (Firestore) + checkpoints[], RSI cÃ²n dÃ¹ng race form fields
- `predictionEngine.js` v3: per-CP trajectory, requires `buildPredictionInput()` tá»« `userRaceDb`
- `fuelingEngine.js` v2: real CP km marks, `buildFuelingRaceData()` helper
- `checklistEngine.js` v3: drop `raceTemplates/`, input tá»« `buildChecklistRaceData()`, normalizeRegistryGearItems
- `userRaceDb.js` v3: `loadRaceWithCheckpoints()` + builder helpers, dual-schema support (D2 legacy + D3)

---

# 8. EXECUTION LOG

## Phase D0 ? Architecture Baseline ? COMPLETE

## Phase D1 ? ZenX Ultra Core Engines ? COMPLETE ? 2026-05

| Engine | Status | Version |
|--------|--------|---------|
| Athlete Profile Engine | ? | v1.1 |
| Training Signal Engine | ? | v2.0 |
| Race Model Engine (RSI) | ? | v2.0 |
| Prediction Engine | ? | v2.0 |
| Gear Engine | ? | v1.1 |
| AI Coach Engine | ? | v1.0 |
| Environment Engine | ? | v1.1 |
| Fueling Engine | ? | v1.1 |

---

## Phase D2 ? Intelligence Expansion ? COMPLETE ? 2026-05-25

| Module | Status | Date |
|--------|--------|------|
| AI Coach API Key Fix | ? | 05-18 |
| Environment Engine | ? | 05-19 |
| i18n Complete | ? | 05-20 |
| Dashboard/All Pages Polish | ? | 05-22/23 |
| CoachPage v2 (CHAT/PLAN/HISTORY) | ? | 05-23 |
| Landing Page zenx.asia | ? | 05-23 |
| Training Architecture v2.1 | ? | 05-24 |
| Race Fueling Intelligence | ? | 05-24 |
| Race Intelligence v2 | ? | 05-24 |
| RSI CALC Tab Polish | ? | 05-25 |
| Post-Race Intelligence B1/B2/B3 | ? | 05-25 |
| UI Polish ? Full Review (5 components) | ? | 05-25 |
| Weather Intelligence Fix | ? | 05-25 |
| RaceForm UX Reorder | ? | 05-25 |
| Behavior Engine (P3) | `BLOCKED_DATA` | Requires 3?4 representative weeks. |
| Season Engine (P4) | `BLOCKED_DATA` | Requires at least two race campaigns/outcomes. |

---

## Phase D3 ? Pre-Race Intelligence ? COMPLETE ? 2026-05-30

### D3 Schema & Data Foundation

| Module | Status | Date |
|--------|--------|------|
| D3-F0a: Race DB Schema + Seed | ? | 05-25 |
| D3-S1: Schema Foundation v3.0 | ? | 05-26 |
| D3-F0b: RaceForm Integration | ? | 05-26 |
| D3-S2: Qualifications + Data Cleanup | ? | 05-27 |
| RacePage Weather City Fix | ? | 05-26 |

### D3 Feature Modules

| Module | Status | Date |
|--------|--------|------|
| D3-F1: Checklist Engine v1.0 | ? | 05-25 |
| D3-F2: Pre-Race Checklist Page UI | ? | 05-25 |
| D3-F3: GPX Parser + Race Plan | `BLOCKED_EXTERNAL` | Requires official organizer GPX. |
| D3-F4: PDF Export | `DEFERRED` | Deferred by product decision on 2026-07-09. |

### D3 Admin Redesign (Topo Atlas)

| PR | Scope | Status | Date |
|----|-------|--------|------|
| PR1 | Token Swap | ? | 05-27 |
| PR2 | Topbar + Sidebar | ? | 05-27 |
| PR3 | Race Cards + ElevationProfile sparkline | ? | 05-27 |
| PR4 | Race Drawer | ? | 05-27 |
| PR5 | Gear/Users/Import/Seed tabs | ? | 05-27 |

### D3 Admin Fixes

| Fix | Status | Date |
|-----|--------|------|
| Fix1: Edit/Delete Event/Edition/Series | ? | 05-28 |
| Fix2: Gear Registry CRUD (AdminGearTab v3.0) | ? | 05-29 |
| Fix3: Import Mode 1 schema transform | ? | 05-28 |
| Fix3: Import Mode 2 deterministic parser | ðŸ”„ more testing | 05-28 |
| Fix3: Import Mode 2 UTMB service decoder | ? | 05-28 |
| Fix3: Import Mode 2 cutoff resolve | ? | 05-28 |
| Fix3: Import Mode 3 GPX basic flow | ? | 05-29 |
| Fix4: Race Gear Editor + GPX Inline Import | ? | 05-29 |
| Admin UX Polish (tags, search, grid) | ? | 05-29 |

### D3 Engine Migration

| Module | Status | Date | Notes |
|--------|--------|------|-------|
| D3-S3: raceEngine.js v3 | ? | 05-29 | checkpoints[], RSI from race doc |
| D3-S3: predictionEngine.js v3 | ? | 05-29 | per-CP trajectory |
| D3-S3: fuelingEngine.js v2 | ? | 05-29 | per-CP real km marks |
| D3-S3: checklistEngine.js v3 | ? | 05-29 | registry-backed |
| D3-S3: userRaceDb.js v3 | ? | 05-29 | builder helpers |
| D3-S3: 128 tests, 100% pass | ? | 05-29 | ? |
| D3-S4: User UI Migration (RacePage) | ? | 05-30 | CourseProfile module-level |
| D3-S4: ChecklistPage audit & fix | ? | 05-30 | 3 build bugs fixed |

### D3 Data Quality & Admin Intelligence

| Module | Status | Date |
|--------|--------|------|
| Race Data Quality Panel | ? | 05-30 |
| DataLog System (append-only audit trail) | ? | 05-30 |
| _fieldSources provenance map | ? | 05-30 |
| Admin Dashboard MVP | ? | 05-30 |
| Config System MVP (General + Milestones) | ? | 05-30 |
| rebuildRaceHealth Cloud Function | ? | 05-30 |
| appendRecentActivity Cloud Function | ? | 05-30 |
| adminSummary Firestore collections | ? | 05-30 |
| adminConfig Firestore collections | ? | 05-30 |

### D3 carry-over reconciliation (status as of 2026-07-09)

| Module | Status | Notes |
|--------|--------|-------|
| Import Mode 2 ? extended testing (VMM, VTM, VTS) | `PLANNED` | More real-source fixtures required. |
| Import Mode 2 ? non-UTMB service image parsing | `DONE` | Service-image extraction/merge into checkpoint services is implemented with matched/unmatched review and zero-match commit blocking; broader real-document fixture coverage remains ongoing. |
| RSI tab ? audit & fix | `DONE` 2026-07-02 | Evidence/version audit and wind exposure correction. |
| Prediction tab ? audit & fix | `DONE` 2026-07-02 | Evidence gate and uncertainty range. |
| Checklist tab ? full audit | `DONE` 2026-07-02 | Evidence-weighted confidence and provenance. |
| D3-S3 Engine: cotHrsFromStart data | `BLOCKED_DATA` | Admin must fill official `cutoffArrivalDatetime`. |
| Admin Dashboard v2 ? Full Redesign | ? DONE 05-31 | 11 widgets, click-to-navigate, UX complete |
| Race Card UX ? drop bag, interaction | `DONE` 2026-07-09 | Direct CP selection and progressive logistics detail. |
| D3-F4: PDF Export | `DEFERRED` | Deferred by product decision on 2026-07-09. |

---

## Phase D4 ? Intelligence Maturity (mixed delivery; reconciled 2026-07-09)

### D4 Engine Upgrades

| Module | Status | Notes |
|--------|--------|-------|
| RSI Tab ? audit & fix | ? DONE 07-02 | Wind exposure corrected; versioned evidence and cutoff provenance exposed |
| Prediction Tab ? audit & fix | ? DONE 07-02 | Explicit evidence gate, collecting/insufficient states and finish-time uncertainty range |
| Checklist Tab ? full audit | ? DONE 07-02 | Evidence-weighted confidence, official-vs-engine provenance and stale refresh projection |
| Prediction Engine v4.0 (ML-based) | `BLOCKED_DATA` | Requires sufficient training/outcome baseline. |
| AI Coach v2.0 (multi-turn, race week mode) | `DONE` 2026-07-09 | Existing bounded multi-turn context plus D-7 Registered-race evidence mode and deterministic execution guardrails. |
| ML Pipeline Foundation + Feature Store | `BLOCKED_DATA` | Activate only with representative data and governance. |
| Distance Change Flow (_staleFlags + re-compute) | ? DONE 07-02 | Immutable distance-change history, impacted-domain stale flags, readiness recompute and completed-training continuity |

### D4 Admin Upgrades

Current reconciliation 2026-07-07: Permissions, DataLog, Registry and structured Import Profiles are implemented in Admin Config. Config Tab remains `FOUNDATION` only because broader UI polish remains future work.

| Module | Status | Notes |
|--------|--------|-------|
| Admin Dashboard v2 ? Full Redesign | ? DONE 05-31 | 11 widgets, click-to-navigate, UX complete |
| Config Tab ? UI/UX + Full Functionality | `FOUNDATION` | General, Milestones and integrations exist; remaining tabs below. |
| Config System: Permissions tab | `PLANNED` | Role management UI, staff add/remove. |
| Config System: DataLog tab | `PLANNED` | Per-feature log config UI. |
| Config System: Registry tab | `PLANNED` | Countries/continents/series management. |
| Config System: Import Profiles tab | `PLANNED` | `EVENT_SERVICE_PROFILES` management. |

### D4 Integrations ? Device & Strava (Architecture LOCKED 2026-06-02)

**Strategy: device-first.** Garmin/COROS lÃ  primary path (rights + cost + depth). Strava = bootstrap pipeline + fallback cho user chÆ°a connect device. Canonical priority: `garmin > coros > suunto > strava`.

**Compliance matrix (web-verified 2026-06-02):**

| Nguá»“n | AI/ML | Cáº¥p API | Chi phÃ­ | Vai trÃ² ZenX |
|-------|-------|---------|---------|--------------|
| Strava | âŒ cáº¥m (11/2024) | self-serve | ðŸ’° gáº¯n Strava sub (06/2026) | bootstrap + fallback, `aiAllowed:false` |
| Garmin | ? + attribution | approval | ? | recommended path #1 |
| COROS | ? (MCP chÃ­nh thá»©c) | application | ? | recommended path #2 (tá»‡p ultra VN) |
| Suunto | ? (khÃ´ng cáº¥m rÃµ) | partner, no personal-use | ðŸ†“ | phase 2 |

| Module | Status | Notes |
|--------|--------|-------|
| D4-INT-S1: Strava OAuth Connect | `DONE` 2026-06-03 | OAuth callback, CF-only tokens, rules and Connect/Disconnect UI live. |
| D4-INT-S2: Activity Sync + Dedup | `DONE` 2026-06-03 | Sync, provider policy, dedupe and canonical activity writes live. |
| D4-INT-S3: Replace manual-log UX | `DONE` 2026-06-03 | Activity ? sessionSignal ? weeklySignal pipeline and UI live. |
| D4-INT-S4: FIT Parser + Device Adapters | `BLOCKED_EXTERNAL` | Contract ready; production OAuth/webhooks require approval and credentials. |
| Behavior Engine | `BLOCKED_DATA` | Requires 3?4 representative weeks. |
| Season Engine | `BLOCKED_DATA` | Requires at least two race campaigns/outcomes. |
| Affiliate click tracking | `PLANNED` | Server-side proxy; do not revive client-only design. |

**Key design:** data model provider-agnostic (`users/{uid}/activities/{provider_activityId}`); `providerPolicy.js` = single source of truth cho raw-provider provenance + dedup priority; dedup cháº¡y ngáº§m (chá»‰ expose `syncEnabled` toggle). Raw Garmin-qua-Strava váº«n mang provider Strava vÃ  `aiAllowed:false`. Personal single-user beta hiá»‡n cho phÃ©p ZenX-native `sessionSignals` tÆ°Æ¡ng á»©ng lÃ m Coach evidence vá»›i `aiAllowed:true`; provenance váº«n báº¯t buá»™c vÃ  exception nÃ y pháº£i Ä‘Æ°á»£c review trÆ°á»›c multi-user release. Full spec: PROGRESS_CLAUDE.md.

---

## Phase D5+ ? Product Scale (mixed delivery; reconciled 2026-07-09)

### D5 ? DONE: Coach Plan Ã— Training Loop ? COMPLETE 2026-06-07

> Carry-over tá»« D4 Training Pipeline Fix (2026-06-04).
> Canonical loop: Coach authors structured weekly plan ? active Coach plan becomes Training execution calendar ? provider/manual actuals become sessionSignals ? Training reconciles planned vs actual.
> Export vÃ o thiáº¿t bá»‹ (Garmin/COROS/Suunto) is NOT part of D5. It remains a future D4-INT-S4/device-export phase, blocked by provider approval.

| Module | Status | Notes |
|--------|--------|-------|
| Plan structure ? structured planItems JSON | ? DONE | `buildPlanSystem` PLAN_JSON block; client parse + validate; graceful fallback |
| Chat ? Plan bridge | ? DONE | Removed keyword auto-save; explicit save affordance; `generatePlan` can use recent chat context |
| Active plan store | ? DONE | `coachPlans`: weekId, status, source, planItems[], weekTargets; old active plans archived |
| `planEngine.js` | ? DONE | Pure engine: parse/strip/match planItems to sessionSignals; adherence + today/upcoming/missed/bonus |
| Weekly plan eligibility | ? DONE | No duplicate active/draft plan per week; Sunday next-week unlock after final workout; Monday 00:00 new-week unlock |
| Coach/Training role split | ? DONE | Coach = authoring/full plan explanation; Training = execution state and actuals |
| Manual session boundary | ? DONE | Training manual input restricted to Strength and Cross-train |
| Training Overview execution view | ? DONE | Shows today/next, completed/planned adherence, plan target, recent actuals only |

### D5.1 ? DONE: Flow Alignment & UX Guardrails ? COMPLETE 2026-06-07

| Module | Status | Notes |
|--------|--------|-------|
| Provider-ready execution path | ? DONE | Strava now; Garmin/COROS later use activities ? sessionSignals ? weeklySignals |
| Synced activity metric display | ? DONE | Training cards read distanceKm, movingTimeSec, elevationGainM with legacy fallbacks |
| Bottom navigation order | ? DONE | HOME ? TRAINING ? COACH ? RACE ? GEAR ? PROFILE |
| Profile hydration guard | ? DONE | Full profiles no longer trigger first-load edit wizard |
| Training tab label | ? DONE | `tabOverview` restored in i18n |

---

### D5.2?D5.3 ? DONE: Deterministic Planning & Execution Intelligence ? COMPLETE 2026-06-19

| Module | Status | Notes |
|--------|--------|-------|
| Training Block Engine | ? DONE | Completed-week-aware Base/Build/Peak/Taper/Race/Recovery detection |
| Macro Plan Engine | ? DONE | Athlete-level assessment, race-oriented multi-week trajectory and recalibration |
| Coach Planning Engine | ? DONE | Canonical macro parent ? weekly blueprint child ? planItems hierarchy |
| Execution Assessment Engine | ? DONE | Capacity vs availability, compensation, over-completion and under-capacity |
| Support Signal Model | ? DONE | Core/Strength/Cross-train duration, focus, RPE load and support indexes |
| Core/Cross-train Prescription | ? DONE | Phase-aware support decisions with high-load and pain guardrails |
| Multi-workout Adherence | ? DONE | Stable workout IDs; independent run/support matching on the same day |
| Next-week Feedback | ? DONE | Execution evidence influences subsequent weekly planning |

---

### D5.4 ? Race Campaign & Progressive Intelligence ? COMPLETE 2026-07-02

| Module | Status | Deliverable |
|---|---|---|
| D5.4-A Architecture contracts | ? DONE | RacePublication, RaceAnalysis, RaceCampaign, ReadinessAssessment |
| D5.4-B Intrinsic Race Analysis | ? DONE | Athlete-independent RSI, range/confidence/missing drivers |
| D5.4-C Campaign lifecycle | ? DONE | Commitment + derived lifecycle + adaptive preparation window |
| D5.4-D Versioned persistence | ? DONE | Published registry revisions and immutable assessments |
| D5.4-E Race UI journey | ? DONE | Journey / Preparation progressive disclosure |
| D5.4-F Downstream alignment | ? DONE | Home, Coach, Training and Checklist consume campaign artifacts |
| D5.4-G Migration | ? DONE | Dual-read backfill, observability and guarded legacy cleanup |
| D5.4-H Race-context plan continuity | ? DONE 2026-07-01 | Central idempotent reconciliation, rebase/suspend/restore state, immutable execution evidence, plan lineage and versioned activation |
| D5.4-I Multi-Race Planning Contract | ? DONE 2026-07-01 | Versioned season calendar; Primary prescription authority; secondary Registered constraints; recovery/bridge modes; Target advisory-only |

Locked rules:

- Official published race changes update canonical truth and create a new assessment when dependencies change.
- Critical changes require user acknowledgement, not user approval to become true.
- Historical race analyses and readiness assessments are immutable.
- Detailed preparation activates by evidence and adaptive lead time, not by a fixed global day threshold.
- Cancelling the planning race or changing Training Focus never erases training history. The active plan becomes `needs_rebase` or `suspended`; its successor inherits execution evidence through explicit lineage.

### D5.5 ? Post-Race Outcome Intelligence ? COMPLETE 2026-07-02

- Contextual outcome status: `finished | dnf | dns` (`completed` is deprecated).
- Activity matching across Strava/Garmin/COROS/Suunto with evidence and confidence.
- Absence of activity never hard-infers DNS; partial activity does not hard-lock DNF.
- User confirmation and override always remain available with append-only history.
- Actual-vs-prediction, experience-profile and fueling-learning updates.

Implemented foundation:

- Canonical `RaceOutcome` separated from legacy root status with `finished|dnf|dns`.
- Deterministic activity matching emits evidence, confidence and an auto-apply decision.
- Missing activity never infers DNS; ambiguous partial activity remains a suggestion.
- User outcomes have precedence and are never overwritten by later inference.
- Outcome changes append immutable history and trigger plan-context continuation to the next Registered race.
- Provider-agnostic Firestore activity trigger performs outcome reconciliation at ingestion time; opening Race is no longer required.
- Versioned post-race learning compares actual vs prediction, records probability/time calibration, derives fueling signals and recomputes experience aggregates after every outcome correction.
- Post-race transition assessment activates recovery/bridge guardrails in Macro and Weekly Coach plans while preserving locked actuals and all prior lineage.
- Outcome-learning baseline migration is dry-run-first, idempotent and admin-gated; effective experience remains `pending_baseline` until a ready v1 baseline exists.
- Prediction Calibration Consumption is active: readiness preserves raw prediction, applies bounded athlete-specific probability/time correction after at least three eligible outcomes, and uses distance-band calibration before global fallback.
- Calibration backfill and explainability are active: admin dry-run/apply fills missing historical learning safely; Race displays base-versus-personalized state, sample count and calibration provenance.
- Admin learning operations are active in Users: outcome-baseline and prediction-calibration migrations enforce dry-run-before-apply, explicit confirmation and backend authorization.
- Fueling Learning Consumption is active: canonical Finished/DNF evidence personalizes gel split and cadence with sample thresholds, severe-gut safety override, bounded changes and raw-baseline explainability.

### D5 ? Engine Extensions (no external dep)

| Module | Status | Notes |
|--------|--------|-------|
| APF Engine v1.0 (Athlete Proficiency Framework) | `DONE` 2026-07-02 | Client/server parity, explicit evidence gate, tier + subscores, cache freshness and profile persistence. |
| D5.x: Training Block Engine | `DONE` 2026-06-19 | `blockEngine.js` ? completed-week-aware phase detection; consumed by deterministic Coach planning. |
| Macro/Weekly Coach Planning | `DONE` 2026-06-19 | `macroPlanEngine.js`, `coachPlanningEngine.js`, `planEngine.js`. |
| Execution Assessment | `DONE` 2026-06-19 | Capacity/availability/compensation feedback. |
| Injury Prevention Signal (ACWR) | `DONE` 2026-07-02 | ACWR, Load Balance, recovery/injury sensitivity and bounded recommendations. |
| Gear TCO + Rotation Advisor | `DONE` 2026-07-02 | Race-aware rotation, worn-item exclusion, optional cost/km and replacement intent. |

### D5 ? Product Features

| Module | Status | Notes |
|--------|--------|-------|
| Race-Day Intelligence Feed | `DONE` 2026-07-02 | Registered-primary D-14 progressive feed. |
| Offline-First Race Day Mode | `DONE` 2026-07-02 | PWA shell, versioned IndexedDB bundle and local-first CP check-ins. |
| ZenX Score ? data model design | `DONE` 2026-07-02 | Private 0?1000 model; public/ranking governance disabled. |
| Subscription System ("TÃ´ Phá»Ÿ") | `PLANNED` | Payment gateway + Monday billing cycle; server-side billing authority. |
| Race Entry Intelligence | `DONE` 2026-07-02 | APF + experience + race demand + preparation-window fit. |
| Race Diary | `DONE` 2026-07-09 | Private editing, immutable revisions and explicit-consent share events. |

### D5 ? Existing Carry-overs

| Module | Status | Notes |
|--------|--------|-------|
| GPX Features + Race Plan (D3-F3) | `BLOCKED_EXTERNAL` | Requires official organizer GPX/race book. |
| PDF Export (D3-F4) | `DEFERRED` | Deferred by product decision on 2026-07-09. |
| Gear Partner / Affiliate Program | `PLANNED` | Server-side tracking proxy; legal/partner decisions required. |
| AI Admin Agent (parse race book PDF) | `DONE` / `FOUNDATION` | Evidence-bound extraction with admin review is implemented; broader real race-book fixture coverage remains ongoing. |

### D6 ? Network Effects (requires APF + user base)

| Module | Status | Notes |
|--------|--------|-------|
| ZenX Score ? public launch | `DEFERRED` | Requires explicit consent and D6 governance. |
| Community Cohort Benchmark | `DEFERRED` | Requires anonymous aggregation and sufficient cohort size. |
| Elite Coach Base + Copy Ultra | `DEFERRED` | Requires consent, APF and community scale. |

### D6-D7 ? Platform Monetization

| Module | Status | Notes |
|--------|--------|-------|
| Elite Monetization + Affiliate Network | ðŸ”² | % follower sub + gear purchase. Needs legal review. |
| ZenX Trade Alpha | ðŸ”² | ? |
| ZenX Core Shared Packages | ðŸ”² | ? |
| Monorepo Migration | ðŸ”² | ? |

### Business Track (non-app-layer)

| Item | Notes |
|------|-------|
| Elite-as-Stakeholder (Non-Capital Equity) | Advisory shares / phantom equity / revenue share. App data model compatible via APF + follower count. |

---

# 8B. PRODUCT IDEAS BACKLOG
## Brainstormed: 2026-06-04 | Status: Analysed, not yet scheduled

> CÃ¡c Ã½ tÆ°á»Ÿng nÃ y Ä‘Ã£ Ä‘Æ°á»£c phÃ¢n tÃ­ch Ä‘á»‘i chiáº¿u vá»›i ZenX philosophy + business model.
> Tá»«ng idea Ä‘Æ°á»£c gáº¯n phase earliest vÃ  dependency rÃµ rÃ ng.
> Khi nÃ o schedule vÃ o sprint ? move sang section 8 Execution Log vá»›i module cá»¥ thá»ƒ.

---

### GROUP A ? Core Intelligence (D5 priority, builds on existing engines)

**IDEA-06: Race-Day Intelligence Feed**
- Countdown 14 ngÃ y trÆ°á»›c race ? Intel Feed section trÃªn Dashboard
- Per-day signal: D-14 readiness snapshot, D-7 pacing lock, D-3 weather update, D-1 gear check, Race-day per-CP ETA
- Philosophy fit: "System over Emotion" ? chá»‘ng race anxiety báº±ng system
- Tech: client-side countdown tá»« `users/{uid}/races` + predictions + environmentSnapshots. Zero new infra.
- Phase: D5 | Priority: HIGH

**D5.x: Training Block Engine** _(promoted ? scheduled module, see D5 Engine Extensions above)_

**IDEA-14: Injury Prevention Signal ? Load Spike Early Warning**
- ACWR (Acute:Chronic Workload Ratio) > 1.5 = danger zone
- Input: weeklySignals + gearEngine shoe lifecycle Ã— terrain hardness
- Output: "Load balance score: 72/100. HÃ´m nay tá»‘t cho easy run, khÃ´ng pháº£i tempo." (khÃ´ng pháº£i warning alarm)
- Tech: extend `signalEngine.js` ? signalEngine Ä‘Ã£ cÃ³ load spike detection. ACWR = natural extension.
- Phase: D5 | Priority: HIGH

**IDEA-09: Gear TCO + Rotation Advisor**
- Rotation intelligence: 2-3 Ä‘Ã´i giÃ y ? suggest rotation theo terrain upcoming + lifecycle %
- TCO: track spend thá»±c táº¿, compare vá»›i cohort median khi Ä‘á»§ users
- Affiliate trigger: lifecycle > 80% ? surface affiliate link tá»± nhiÃªn (highest-intent moment)
- Tech: extend `gearEngine.js`. `affiliateUrl: null` placeholder Ä‘Ã£ sáºµn trong `gearItemRegistry.js`.
- Phase: D5 | Priority: MEDIUM (easy unlock, revenue impact)

**IDEA-13: Offline-First Race Day Mode**
- Download bundle khi cÃ³ wifi: race plan, per-CP cutoffs, pacing strategy, GPX track, CP services
- Pre-generated AI scenarios: "náº¿u Ä‘áº¿n CP3 trá»… X phÃºt ? ?"
- Manual CP check-in (khÃ´ng cáº§n GPS sync)
- Tech: Service Worker + IndexedDB. Bundle nhá» (text + pre-rendered elevation SVG).
- Phase: D5 | Priority: HIGH (table stakes cho race intelligence app ? app fail lÃºc 2AM = trust fail)

---

### GROUP B ? Growth & Network Effects (D5-D6)

**IDEA-07: ZenX Race Diary ? Structured Post-Race Storytelling**
- AI-generated race narrative tá»« data runner Ä‘Ã£ nháº­p (per-CP actual times, conditions, turning points)
- Free: private story. Premium: share-ready public link + social card (elevation + split chart)
- Elite: story featured trong "ZenX Race Chronicles" platform content
- Tech: extend `generatePostRacePlan` CF hoáº·c new CF `generateRaceDiary`. Input tá»« `raceOutcomes/{raceId}`.
- Phase: D5 | Priority: MEDIUM (viral acquisition path)

**IDEA-11: Race Entry Intelligence ? "NÃªn ÄÄƒng KÃ½ Race NÃ o?"**
- Personalized race recommendations tá»« APF tier + training history + race DB
- Scoring per race: readiness match (RSI vs difficulty), qualification match (UTMB stones/ITRA points), progression logic, BQ (gear required vs owned)
- Tech: query engine trÃªn race registry. Depends on APF (IDEA-01).
- Phase: D5-D6 | Priority: MEDIUM

**IDEA-10: Community Benchmark ? Anonymous Cohort Intelligence**
- Cohort positioning (khÃ´ng pháº£i leaderboard): "Trong nhÃ³m runner cÃ¹ng APF tier, weekly volume cá»§a báº¡n top 30%"
- Opt-in data sharing, anonymous aggregate, cohort matched theo APF tier
- Data moat: ZenX cÃ³ ultra-specific cohort data cho SEA market ? khÃ´ng app nÃ o khÃ¡c cÃ³
- Tech: Firestore aggregation job + cohort sub-collections. Requires APF (IDEA-01) + sufficient user base.
- Phase: D6 | Priority: MEDIUM

---

### GROUP C ? Platform & Monetization (D5-D7)

**IDEA-01: Athlete Proficiency Framework (APF)**
- Khung Ä‘Ã¡nh giÃ¡ trÃ¬nh Ä‘á»™ theo tier (Beginner ? Elite), align vá»›i ITRA Performance Index / UTMB Index
- Input: sessionSignals, weeklySignals, raceHistory. Output: tier label + sub-scores (endurance, speed, elevation tolerance, consistency)
- Foundation cho: IDEA-02, IDEA-03, IDEA-10, IDEA-11, IDEA-12
- Tech: pure engine `apfEngine.js`. Thiáº¿t káº¿ data model tÆ°Æ¡ng thÃ­ch tá»« D5.
- Phase: D5 | Priority: HIGH (foundation cho nhiá»u ideas khÃ¡c)

**IDEA-12: ZenX Score ? Single Public Identity Metric**
- ELO-inspired score 0-1000. TÄƒng khi finish race (scale theo difficulty), tÄƒng theo training consistency, decay cháº­m khi inactive, khÃ´ng giáº£m khi DNF.
- Trá»Ÿ thÃ nh social currency: "VMM 2025 finisher | ZenX 734"
- Long-term: race organizers dÃ¹ng ZenX Score cho seeding/wave assignment
- Tech: `zenxScoreEngine.js` + public `users/{uid}/publicProfile` sub-collection. Thiáº¿t káº¿ data model tá»« D5 dÃ¹ chÆ°a public.
- Phase: D6 | Priority: HIGH (network effect ? cÃ ng Ä‘á»ƒ muá»™n cÃ ng tá»‘n chi phÃ­ bootstrap)

**IDEA-04: Subscription Strategy ? "TÃ´ Phá»Ÿ" Pricing**
- GiÃ¡ = 1 tÃ´ phá»Ÿ/thÃ¡ng (~40-60k VNÄ). Mental anchor tá»± nhiÃªn, khÃ´ng cáº§n justify.
- Billing báº¯t Ä‘áº§u thá»© Hai tuáº§n sau ngÃ y sign-up (báº¥t ká»ƒ ngÃ y nÃ o trong tuáº§n)
- Trial window = ngÃ y sub ? Chá»§ Nháº­t trÆ°á»›c thá»© Hai billing (3-9 ngÃ y, full access)
- Rationale: dÃ¢n ultra trail táº­p T7/CN ? Ä‘Ã£ tráº£i nghiá»‡m app value trÆ°á»›c billing. SÃ¡ng thá»© Hai báº­n ? quÃªn Ã½ Ä‘á»‹nh cancel.
- Tech: `subscriptionStartDate` = next Monday. Stripe schedule first charge. Status: `"trialing"` ? `"active"`.
- Phase: D5 (payment gateway integration) | Priority: HIGH

**IDEA-02: Elite Coach Base + Copy Ultra**
- APF Elite tier + opt-in public ? unlock Elite Coach profile
- Followers xem training log, race plans. "Copy workout" ? ZenX auto-scale theo follower APF tier (khÃ´ng copy nguyÃªn xi)
- Tech: privacy permission model (granular: share race history / workouts / plans). `scaledCopy` engine. Firestore public profile sub-collection tÃ¡ch private data.
- Depends on: APF (IDEA-01), sufficient user base
- Phase: D6 | Priority: MEDIUM

**IDEA-03: Elite Monetization + Affiliate Network**
- Elite gets % khi follower sub premium + % khi follower mua gear qua affiliate links
- Multi-tier commission (cáº§n legal review theo jurisdiction)
- Affiliate tracking: server-side CF proxy (planned D5+). Elite attribution cáº§n design space giá»¯ tá»« D5.
- Depends on: IDEA-02 + Affiliate infra (D5+)
- Phase: D6-D7 | Priority: MEDIUM

**IDEA-05: Elite-as-Stakeholder (Non-Capital Equity)**
- CÃ¡c elite VÄV, professional coaches nháº­n equity/profit share dá»±a trÃªn contribution (follower growth, content quality, race results)
- Metric earn equity: APF tier + follower count + platform tenure
- **KhÃ´ng implement á»Ÿ app layer** ? legal/business decision. App chá»‰ cáº§n data model tÆ°Æ¡ng thÃ­ch (APF + follower count Ä‘Ã£ lÃ  natural outputs cá»§a IDEA-01/02)
- Phase: Pre-launch business | Priority: LEGAL/BUSINESS track

---

### Dependency Map

```
APF (IDEA-01)
    â”œâ”€â”€ Copy Ultra (IDEA-02)
    â”‚       â””â”€â”€ Elite Monetization (IDEA-03)
    â”œâ”€â”€ Cohort Benchmark (IDEA-10)
    â”œâ”€â”€ Race Entry Intel (IDEA-11)
    â””â”€â”€ ZenX Score (IDEA-12)

Subscription (IDEA-04) ? standalone, no dep
Race-Day Feed (IDEA-06) ? standalone, builds on existing
Race Diary (IDEA-07) ? standalone, builds on raceOutcomes
Training Block Engine (D5.x) ? standalone, extends signalEngine
Gear TCO/Rotation (IDEA-09) ? standalone, extends gearEngine
Community Benchmark (IDEA-10) ? needs APF + user base
Offline Mode (IDEA-13) ? standalone, race DB + predictions
Injury Prevention (IDEA-14) ? standalone, extends signalEngine
Elite Equity (IDEA-05) ? business/legal track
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
announced ? race_book ? gpx_track ? gpx_complete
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

- GPX lÃ  geometry + elevation ONLY
- KhÃ´ng cÃ³: CP names, cutoff times, services, drop bag, race rules
- Má»™t sá»‘ BTC chá»‰ dÃ¹ng GPX nhÆ° map, khÃ´ng cÃ³ elevation
- GPX khÃ´ng bao giá» lÃ  complete source of truth

## Consolidation Principle

- KhÃ´ng auto-override ? admin chá»n canonical value khi conflict
- Manual luÃ´n cÃ³ thá»ƒ override táº¥t cáº£
- Race Data Quality Panel = data governance tool, khÃ´ng pháº£i automation
- Má»—i field cáº§n: value + source + confidence
- Race data lÃ  platform asset ? accuracy lÃ  responsibility cá»§a admin
- dataPhase field enforce data completeness expectation
- User chá»‰ tháº¥y canonical values, khÃ´ng tháº¥y source conflicts

---

# 9B. PLATFORM TRACK ? DR Runtime & Cognition Infrastructure ðŸ”² FUTURE

> Platform Track khÃ´ng cÃ³ timeline cá»©ng ? execute khi product scale warranted.
> Prerequisite: Product Track D5 substantially complete + monorepo pressure rÃµ rÃ ng.
> KhÃ´ng block Product Track. Designed from day one Ä‘á»ƒ tÆ°Æ¡ng thÃ­ch.

| Module | Track | Notes |
|--------|-------|-------|
| DR-0: Repository & Workspace Runtime | ðŸ”² | Canonical repo structure, `apps/` + `packages/` topology, source-of-truth enforcement |
| DR-1: Package & Event Runtime | ðŸ”² | `core`, `types`, `event-system`, `i18n`, `ui`, `config` as first-class packages; typed event contracts; CI governance |
| DR-2: Application Runtime | ðŸ”² | Server-state-first (React Query), state ownership hierarchy, rendering as projection, SSR direction decision |
| DR-3: Intelligence & Cognition Runtime | ðŸ”² | Replay Intelligence, Confidence Runtime, Longitudinal Reasoning, AI Governance formalization, Adaptive Orchestration |
| DR-4: Autonomous & Governance Runtime | ðŸ”² | Operational Agents, Adaptive Intervention, Closed-loop Cognition, Self-healing, Autonomous Governance |

**Migration rule:** `src/lib/engines/` ? `packages/core/` is gradual and non-destructive. Existing deployed code is never broken by Platform Track work.

---

# 9C. ROADMAP RISKS

| # | Risk | Mitigation |
|---|------|------------|
| R1 | Product features outrun runtime architecture ? Copy Ultra before confidence/replay infra creates D6 tech debt | DR-1/DR-2 begins before D6 product features fully execute |
| R2 | AI features appear before Confidence Runtime ? outputs without uncertainty quantification | Every AI output must express confidence from D5; Confidence Runtime formalizes at DR-3 |
| R3 | Autonomy without governance ? any agent/automation built without explicit governance boundary | DR-4 Autonomous Governance designed before any D7 autonomous feature ships |
| R4 | Product engines duplicate cognition systems ? APF/Block reimplemented at D6 | Product engines = domain engines; D6 owns cross-domain cognition. Explicit boundary maintained. |
| R5 | Community features expose private intelligence ? ZenX Score/Copy Ultra/Cohort leak private data | Consent-scoped public profile (CANONICAL_ARCHITECTURE ?6.6) is mandatory prerequisite |

---

1. Never build feature-first
2. Never duplicate intelligence systems
3. Never couple UI with modeling engines
4. Never allow hidden architecture drift
5. Always preserve explainability
6. Always preserve deterministic validation
7. Engine logic never in UI ? all compute trong `lib/engines/`
8. Firestore ops never in engines ? engines lÃ  pure functions
9. API keys never in client code ? luÃ´n qua Cloud Function
10. Every prediction is a snapshot ? immutable, traceable
11. **Race data is platform asset** ? curated registry grows over time
12. **Gear registry is vocabulary** ? `gearItems` = global catalog, stable definitions
13. **Edition = actual instance** ? race name khÃ´ng Ä‘á»•i dÃ¹ bá»‹ dá»i
14. **No silent overwrite** ? evidence changes may append a new assessment automatically; historical assessments are immutable and critical official changes require acknowledgement
15. **Qualification is race property** ? body certifies race, not runner
16. **Admin is a tool** ? optimize for daily use, information density over decoration
17. **Gear list per race is data** ? mandatoryGear[]/recommendedGear[] set via Admin UI hoáº·c Import, khÃ´ng hardcode trong engine
18. **Every write to race doc calls appendDataLog** ? no exception, new features without dataLog = incomplete
19. **Dashboard reads ? 3 Firestore docs** ? adminSummary aggregation, never raw sub-collection scan
20. **Config is Firestore-persistent** ? never session-only, never hardcoded
21. **Permissions enforced server-side (Firestore rules) AND client-side (UI)** ? client-side is UX, server-side is security
22. **CourseProfile must be module-level component** ? never defined inside render body (React/Vite constraint)
23. **Dashboard widgets are configurable** ? never hardcode widget visibility, always read from `adminConfig/dashboardWidgets`
24. **Module-level components cannot access parent scope** ? always pass handlers as props (e.g. `onRaceClick`, `onFieldClick`)
25. **display:none over conditional render** ? for tabs that need preserved state or cross-tab navigation (AdminRacesTab, AdminDashboardTab)
26. **Integration data carries provider provenance** ? má»i raw activity tá»« external API mang `provider` + `aiAllowed`; dedup theo canonical priority `garmin > coros > suunto > strava`; raw Strava activity luÃ´n `aiAllowed:false`. Personal single-user beta permits ZenX-native `sessionSignals` as `aiAllowed:true` Coach evidence while preserving source provenance; remove or legally re-approve this exception before multi-user release.
27. **Coach authors weekly structure; Training executes it** ? full 7-day plan explanation belongs to Coach/This Week; Training/Overview shows execution state only.
28. **Manual Training input is non-provider only** ? manual Session supports Strength and Cross-train; run/GPS activities come from provider sync.
29. **Weekly plan generation is gated** ? no duplicate active/draft plan per week; Sunday next-week generation requires the final current-week workout to be completed; Monday 00:00 unlocks the new week.
30. **Device export is a separate phase** ? Coach plan export to Garmin/COROS/provider workout systems is not part of D5 Plan Loop.

---

# 11. KNOWN ARCHITECTURE NOTES

- **AdminApp.jsx is the real entry point**, not AdminPage.jsx ? architecture drift, not yet refactored
- **cotHrsFromStart data gap**: cutoffArrivalDatetime null trong nhiá»u Firestore checkpoints ? admin cáº§n fill trÆ°á»›c khi per-CP cutoff display works
- **raceTemplates/ folder** cÃ²n tá»“n táº¡i trong repo nhÆ°ng khÃ´ng cÃ²n Ä‘Æ°á»£c import (D3-S3 migration complete)
- **Import Mode 2** tested vá»›i UTMB format ? cáº§n thÃªm test vá»›i VMM/VTM/VTS formats
- **rebuildRaceHealth backfill**: cáº§n touch 1 race doc sau deploy láº§n Ä‘áº§u Ä‘á»ƒ seed adminSummary/raceHealth
- **firestore.rules adminSummary**: `raceHealth` block CF-only, `recentActivity` allow `isAdmin()` ? split rule critical for Activity Stream
- **AdminDashboardTab + AdminRacesTab**: always mounted vá»›i `display:none` ? conditional render gÃ¢y unmount race condition khi navigate
- **filterMissingField**: independent filter state, mutual exclusive vá»›i filterPhase vÃ  filterIssues
- **rebuildRaceHealth v2.7**: includes `countryCode`, `checkpoints`, `cutoffs`, `gpxTrack` in missingFields[]

---

# 12. SYSTEM STATUS ? 2026-05-31

| Component | Status |
|-----------|--------|
| Firebase Hosting | ? Live ? zenx-ultra.web.app |
| Custom Domain | `DONE` ? `ultra.zenx.asia` |
| Cloud Functions v2.7 | ? Active ? asia-southeast1 |
| Anthropic API Key | ? Valid ? version 6 |
| OpenWeather API Key | ? Valid ? version 2 |
| Firestore + Auth | ? Active |
| firestore.rules | ? gearItems + adminSummary + adminConfig deployed |
| gearItems (Firestore) | `DONE` ? registry seeded; current count must be read from production, not hard-coded here |
| seedRaces.js | ? v3.0 ? 7 events, 32 races |
| Admin Dashboard | ? v2.0 ? 11 widgets, click-to-navigate |
| adminConfig/dashboardWidgets | ? Firestore-backed widget config |
| Git | ? main synced |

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

*v1.4 -- D5.4 Race Campaign lifecycle locked: progressive organizer publication, athlete-independent RSI, versioned readiness assessments and lifecycle-driven Race UI. Last updated: 2026-07-01*

*v1.3 -- D5.3 deterministic Coach planning complete: Training Block, Macro Plan, Coach Planning and Execution Assessment engines implemented; Core/Cross-train support prescription and multi-workout adherence locked. Last updated: 2026-06-19*
*v1.1 ? D4?D7 vision extraction: Dual-track roadmap structure (0B), Strategic direction arc D0?D7 (0C), Platform Track DR-0 to DR-4 (9B), Roadmap Risks R1?R5 (9C). Session 2026-06-04.*
*v1.0 ? D4 INT complete, Product Ideas Backlog (14 ideas) integrated, D5 roadmap structured. Last updated: 2026-06-04*
