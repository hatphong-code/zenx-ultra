# ZENX — CANONICAL ROADMAP v0.9
## Last updated: 2026-05-31
### Status: Active Execution

---
artifact: ZENX_CANONICAL_ROADMAP
version: v0.9
status: canonical
phase: D3 complete → D4 active
last_updated: 2026-05-31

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
│   ├── TrainingPage.jsx              ← Signal Engine UI
│   ├── RacePage.jsx                  ← RSI + Prediction + CourseProfile (module-level)
│   ├── GearPage.jsx                  ← Shoes + Trail Poles UI
│   ├── CoachPage.jsx                 ← AI Coach (CHAT / PLAN / HISTORY)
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

**Key design:** data model provider-agnostic (`users/{uid}/activities/{provider_activityId}`); `providerPolicy.js` = single source of truth cho AI-gating + dedup priority; dedup chạy ngầm (chỉ expose `syncEnabled` toggle); AI/ML consumers chỉ đọc `aiAllowed:true`. **Compliance trap:** Garmin-qua-Strava vẫn `aiAllowed:false` — provider = đường ống API, không phải thiết bị gốc. Full spec: PROGRESS_CLAUDE.md.

---

## Phase D5+ — Platform Scale 🔲 FUTURE

| Module | Status | Notes |
|--------|--------|-------|
| GPX Features + Race Plan (D3-F3) | 🔒 LOCKED | GPX từ BTC only |
| PDF Export (D3-F4) | 🔲 | After D4 audit |
| Gear Partner / Affiliate Program | 🔲 | — |
| Affiliate tracking CF proxy (accurate) | 🔲 | Replace client-side D4 |
| AI Admin Agent (parse race book PDF) | 🔲 | — |
| ZenX Trade Alpha | 🔲 | — |
| ZenX Core Shared Packages | 🔲 | — |
| Monorepo Migration | 🔲 | — |

---

# 9. RACE DATA LIFECYCLE & CONSOLIDATION STRATEGY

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

# 10. NON-NEGOTIABLE RULES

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
26. **Integration data carries provider provenance** — mọi activity từ external API mang `provider` + `aiAllowed`; AI/ML consumers (AI Coach, Prediction ML, ML Pipeline) chỉ đọc `aiAllowed:true`; dedup theo canonical priority `garmin > coros > suunto > strava`; **Strava data luôn `aiAllowed:false`** (terms cấm AI/ML). Provider = đường ống API data đi qua, không phải thiết bị gốc.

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

*v0.9 — Admin Dashboard v2 complete, D4 Config Tab sprint active. Last updated: 2026-05-31*
