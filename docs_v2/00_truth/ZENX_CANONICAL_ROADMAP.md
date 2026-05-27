# ZENX — CANONICAL ROADMAP v0.6
## Last updated: 2026-05-26
### Status: Active Execution

---
artifact: ZENX_CANONICAL_ROADMAP
version: v0.6
status: canonical
phase: D3
last_updated: 2026-05-26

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
Fueling Engine              ← ZenX Ultra specific
Race Intelligence Engine    ← ZenX Ultra specific — migrate v3.0 (D3-S2)
Post-Race Engine            ← ZenX Ultra specific ✅ D2 complete
Race Database Engine        ← ZenX Ultra specific ⚠ Schema v3.0 pending D3-S1
Checklist Engine            ← ZenX Ultra specific ⚠ Migrate D3-S2
GPX Parser Engine           ← ZenX Ultra specific 🔲 D3-S1
Gear Item Registry          ← ZenX Ultra + future partner/affiliate layer
```

---

# 3. ARCHITECTURE PRINCIPLES

- Architecture-first, không feature-driven
- Deterministic engines → AI explains, engines decide
- Explainable AI: reasoning + confidence + uncertainty
- Human-centered: AI augments, không thay thế
- **Race data as global platform asset** — curated registry, không phải manual input
- **GPX as source of truth** — nominal fields cho display, GPX computed cho intelligence
- **Gear data as product catalog** — registry-first, affiliate layer added when partner ready
- **Edition = yearly instance** — race name không đổi dù bị dời, edition tracks actual dates
- **Race = individual distance within edition** — not edition itself
- **Prediction immutability** — stale flags thay vì silent re-compute
- **Race data lifecycle** — announced → race_book → gpx_track → gpx_complete

---

# 4. RACE DATABASE ARCHITECTURE v3.0 (D3-S1 — implement next)

## 4.1 Firestore Schema

```
continents/{continentId}
  name, nameEn, order
  → "asia", "europe", "africa", "north_america", "south_america", "oceania"

countries/{countryCode}              ← ISO 3166-1 alpha-2
  name, nameEn
  continentId
  → "VN", "TH", "MY", "ID", "JP", "HK", "CN", "OM"...

series/{seriesId}
  name                               ← "Vietnam Trail Series"
  organizer                          ← "Topas Travel"
  website
  logoUrl (nullable)
  description
  tags                               ← ["utmb_qualifier","international"]

raceEvents/{eventId}                 ← IMMUTABLE BRAND IDENTITY
  nameShort                          ← "VMM"
  nameLong                           ← "Vietnam Mountain Marathon"
  countryCode                        ← "VN"
  location                           ← "Sa Pa, Lào Cai"
  seriesId (nullable)                ← "vts"
  characterNotes                     ← permanent race DNA description
  tags                               ← ["mountain","technical","utmb_index"]

raceEvents/{eventId}/
  editions/{editionId}               ← YEARLY INSTANCE
    displayName                      ← "VMM 2026"
    eventStartDate                   ← first day of event window
    eventEndDate                     ← last day (multi-day events)
    organizer                        ← mutable per year
    website                          ← per-year landing page
    status                           ← announced|active|completed|cancelled
    postponedFrom (nullable)         ← original date if postponed
    notes (nullable)

  editions/{editionId}/
    races/{raceId}                   ← INDIVIDUAL RACE / DISTANCE
      name                           ← "Chiang Dao 160", "VMM 70K", "Elephant 100"
      distanceKm                     ← nominal (BTC published)
      elevationGain                  ← nominal
      totalCutoffHrs
      startDate                      ← "YYYY-MM-DD"
      startTime                      ← "HH:MM" (24h)
      startLocation (nullable)       ← "Wat Tham Chiang Dao"
      finishLocation (nullable)      ← "Chiang Mai PAO Park"
      terrainType                    ← technical|moderate|runnable
      isMultiDay
      difficultyTier                 ← B|A|S|SS (per race, not per event)
      raceCategory                   ← "5K"|"10K"|"20K"|"50K"|"100K"|"100M"|"200K+"
      runningStones (nullable)       ← UTMB running stones
      finalsAccess (nullable)        ← "utmb_top10"|null
      mandatoryGear[]                ← [{itemId, penaltyType, notes}]
      recommendedGear[]              ← [itemId]
      specialRules[]                 ← ["no_plastic_bottle","passport_required","cup_required"]
      raceBookVersion                ← "v1"
      raceBookUpdatedAt
      dataPhase                      ← "announced"|"race_book"|"gpx_track"|"gpx_complete"

      // GPX computed — populated by gpxParser.js
      gpxTrackUrl (nullable)         ← Firebase Storage: "gpx/{eventId}/{editionId}/{raceId}/track.gpx"
      gpxStationsUrl (nullable)      ← Firebase Storage: ".../stations.gpx"
      gpxDistanceKm (nullable)       ← computed cumulative from trackpoints
      gpxElevationGain (nullable)    ← cumulative D+ (NOT max-min)
      gpxElevationLoss (nullable)    ← cumulative D-
      gpxMinElevation (nullable)
      gpxMaxElevation (nullable)
      gpxStartLat, gpxStartLon (nullable)
      gpxFinishLat, gpxFinishLon (nullable)
      gpxTrackpointCount (nullable)
      gpxProcessedAt (nullable)

    races/{raceId}/
      checkpoints/{cpId}             ← sub-collection (not embedded array)
        code                         ← "CP101", "A1", "W4", "START", "FINISH"
        name (nullable)              ← "Khiri Kiang Dao Garden Home"
        order                        ← integer, for sorting
        distanceFromStartKm          ← cumulative distance
        segmentDistanceKm            ← distance from previous CP
        segmentElevGain              ← D+ for this segment
        segmentElevLoss              ← D- for this segment
        cutoffArrivalDatetime (nullable)   ← ISO: "2026-03-07T06:00:00"
        cutoffDepartureDatetime (nullable) ← ISO: "2026-03-07T07:00:00"
        hasDroppingBag               ← boolean
        hasServices                  ← boolean
        assistanceAllowed            ← boolean
        // GPS — enriched from GPX stations or track
        lat (nullable)
        lon (nullable)
        elevationM (nullable)
        gpxWaypointIndex (nullable)
        // UTMB specific
        runningStones (nullable)
        // Metadata
        dataSource                   ← "manual"|"ai_parsed"|"gpx_stations"
```

## 4.2 User Race Link — Updated

```
users/{uid}/races/{docId}
  // Link to registry
  eventId                      ← FK raceEvents/{eventId}
  editionId                    ← FK editions/{editionId}
  raceId                       ← FK races/{raceId}  ← v3.0 (replaces distanceKey)
  
  // Snapshot at time of registration (immutable)
  _snapshot: {
    name, distanceKm, elevationGain
    totalCutoffHrs, startDate, startTime
    raceCategory, terrainType
  }
  
  // User state
  status                       ← target|registered|cancelled
  cancelReason (nullable)
  
  // Stale flags (when race data changes)
  _staleFlags: {
    rsi: boolean
    prediction: boolean
    fueling: boolean
  }
  
  // Existing fields — unchanged
  environment, raceOutcome, etc.
```

## 4.3 Gear Item Registry

```
src/lib/engines/gearItemRegistry.js   ← JS file, không phải Firestore
  GEAR_ITEMS: { [id]: GearItem }
  GearItem: {
    id, name, nameVi
    category                   ← safety|navigation|clothing|hydration|nutrition|gear|medical|accessory
    defaultPenalty             ← "dsq"|"time"|null
    checklistPriority          ← critical|high|normal
    weightG (nullable)
    isConsumable
    products[]                 ← [{brand, model, priceVnd, specs, affiliateUrl, partnerId}]
  }
```

## 4.4 Race Data Lifecycle

```
Phase 1 — announced
  BTC công bố: tên race, ngày, cự ly nominal, D+ nominal
  dataPhase = "announced"
  Admin action: create raceEvent + edition + races (basic fields)

Phase 2 — race_book
  BTC publish: cut-off time table, CP list, segment stats
  dataPhase = "race_book"
  Admin action: AI Import Mode 2 — upload cut-off table image
    → Claude vision extract checkpoints[]
    → Preview → confirm → write

Phase 3 — gpx_track
  BTC release: track GPX file (trackpoints only)
  dataPhase = "gpx_track"
  Admin action: AI Import Mode 3 — upload .gpx track file
    → gpxParser compute: distance, D+, D-, elevation range, start/finish coords
    → Store to Firebase Storage
    → Enrich race doc with gpx* fields
    → Match CPs by distanceFromStartKm → enrich with lat/lon/elevationM

Phase 4 — gpx_complete
  BTC release: stations GPX (waypoints = CPs with coordinates)
  dataPhase = "gpx_complete"
  Admin action: upload .gpx stations file
    → Extract waypoints: code, name, lat, lon, elevation
    → Match to existing checkpoints by code/name
    → Overwrite lat/lon/elevationM (more accurate)
    → dataSource = "gpx_stations"
```

## 4.5 Admin Layer

```
Tầng 1 (D3-S1):  Seed script v3 + Admin UI full CRUD
Tầng 2 (D3-S1):  AI Import — Mode 1 (race), Mode 2 (checkpoints), Mode 3 (GPX)
Tầng 3 (D5+):    AI Admin Agent — crawl race websites, propose data, human review → publish
```

---

# 5. EXECUTION LOG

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
| Athlete Profile Engine | ✅ | v1.1 |
| Training Signal Engine | ✅ | v2.0 |
| Race Model Engine (RSI) | ✅ | v2.0 — migrate v3.0 in D3-S2 |
| Prediction Engine | ✅ | v2.0 — migrate v3.0 in D3-S2 |
| Gear Engine | ✅ | v1.1 |
| Scoring Engine | ✅ | v1.0 |
| AI Coach Engine | ✅ | v1.0 |
| Environment Engine | ✅ | v1.1 |
| Fueling Engine | ✅ | v1.1 — migrate v2.0 in D3-S2 |

---

## Phase D2 — Intelligence Expansion ✅ COMPLETE — 2026-05-25

| Module | Status | Date | Notes |
|--------|--------|------|-------|
| AI Coach API Key Fix | ✅ | 05-18 | Key v6 active |
| Environment Engine | ✅ | 05-19 | Weather → RSI + Prediction |
| i18n Complete | ✅ | 05-20 | Full VI/EN |
| Dashboard + All Pages Polish | ✅ | 05-22/23 | |
| CoachPage v2 | ✅ | 05-23 | CHAT/PLAN/HISTORY |
| Landing Page zenx.asia | ✅ | 05-23 | Live |
| Training Architecture v2.1 | ✅ | 05-24 | Road/Trail/Treadmill |
| Race Fueling Intelligence | ✅ | 05-24 | |
| Race Intelligence v2 | ✅ | 05-24 | raceEngine v2 + predictionEngine v2 |
| Post-Race Intelligence B1/B2/B3 | ✅ | 05-25 | Cancel/DNF/DNS + AI re-plan |
| UI Polish Full Review | ✅ | 05-25 | 5 components |
| Weather Intelligence Fix | ✅ | 05-25 | CORS + forecast min/max |

---

## Phase D3 — Pre-Race Intelligence 🔄 ACTIVE

### D3 Completed

| Module | Status | Date | Notes |
|--------|--------|------|-------|
| D3-F0a: Race DB Schema v1 | ✅ | 05-25 | ⚠ Superseded by v3.0 schema |
| D3-F1: Checklist Engine v1.0 | ✅ | 05-25 | ⚠ Migrate in D3-S2 |
| D3-F1b: Race Template System | ⚠ Superseded | 05-25 | Delete in D3-S1 |
| D3-F2: ChecklistPage UI | ✅ | 05-25 | ⚠ Update in D3-S3 |
| D3-Admin UI | ✅ | 05-26 | Full CRUD + AI Import + Seed UI |

### D3 Active — Sprint Plan

| Sprint | Module | Status | Prerequisites |
|--------|--------|--------|---------------|
| **D3-S1** | Schema Foundation v3.0 | 🔄 NEXT | — |
| D3-S2 | Engine Migration | 🔲 | D3-S1 |
| D3-S3 | User UI Migration | 🔲 | D3-S2 |
| D3-S4 | GPX Features + PDF Export | 🔲 | D3-S3 |

### D3-S1 Scope — Schema Foundation (NEXT SPRINT)

**Data Layer:**
- `seedRaces.js` v3 — schema v3.0, data đúng, include SE Asia races
- `adminDb.js` v2 — continent/country/series/race/checkpoint CRUD
- `raceRegistryDb.js` v2 — getRaces(), getCheckpoints(), getRacesByCountry()...
- `gpxParser.js` — parse track file (compute stats) + stations file (extract waypoints)
- Firebase Storage rules cho GPX files
- Migration script: existing editions.distances{} → races sub-collection

**Admin UI:**
- AdminRacesTab v4 — continent/country/series layer, races sub-collection editor
- AdminImportTab v2:
  - Mode 1: Full race import (update existing)
  - Mode 2: Checkpoint import từ cut-off table image
  - Mode 3: GPX import (track + stations)
- GPX upload UI: drag-drop, parse progress, computed stats display

**Breaking changes to handle:**
- users/{uid}/races: `distanceKey` → `raceId` (migration script)
- checklistEngine input: `edition.distances[key]` → `raceDoc`
- raceEngine/predictionEngine input: same
- raceTemplates/ folder: DELETE

### D3-S2 Scope — Engine Migration

- `raceEngine.js` v3 — RSI từ race doc + per-CP analysis với checkpoints[]
- `predictionEngine.js` v3 — per-CP cutoff safety với checkpoint cutoffDatetime
- `checklistEngine.js` v3 — input từ race doc mandatory/recommendedGear
- `fuelingEngine.js` v2 — per-CP fueling strategy
- `userRaceDb.js` v2 — link eventId/editionId/raceId

### D3-S3 Scope — User UI Migration

- RacePage: 3-step race picker (event → edition → race)
- `_staleFlags` warning banner + manual re-compute trigger
- ChecklistPage: data từ race doc v3
- RSI/Prediction: per-CP display với cutoff timeline

### D3-S4 Scope — GPX Features + PDF Export

- GPX elevation profile chart (trong race detail)
- CP timeline visualization
- D3-F3: Race Plan với GPX data (pacing strategy per segment)
- D3-F4: PDF Export (checklist + race plan)

---

## Phase D4 — Intelligence Maturity 🔲 PLANNED

| Module | Status | Notes |
|--------|--------|-------|
| Prediction Engine v4.0 | 🔲 | ML-based, train trên user outcomes |
| AI Coach v2.0 | 🔲 | Multi-turn, race week mode |
| ML Pipeline Foundation | 🔲 | Feature store |
| Garmin / Strava Integration | 🔲 | Auto-import sessions |
| Behavior Engine | 🔲 | Unblocked khi đủ data |
| Season Engine | 🔲 | Unblocked khi 2+ races |
| Admin UI — Race Book version management | 🔲 | Bump version, changelog |

---

## Phase D5+ — Platform Scale 🔲 FUTURE

| Module | Status |
|--------|--------|
| Gear Partner / Affiliate Program | 🔲 | affiliateUrl + partnerId activate |
| AI Admin Agent | 🔲 | Crawl race sites → propose → review → publish |
| ZenX Trade Alpha | 🔲 | |
| ZenX Core Shared Packages | 🔲 | |
| Monorepo Migration | 🔲 | |
| Multi-language UI (EN-first) | 🔲 | Global expansion |

---

# 6. NON-NEGOTIABLE RULES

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
11. **Race data is global platform asset** — curated registry, grows over time
12. **GPX is source of truth** — nominal for display, GPX computed for intelligence
13. **Gear registry is vocabulary** — JS file, stable definitions
14. **Edition = yearly instance** — race name không đổi dù bị dời
15. **Race = individual distance** — not edition, has its own start time / checkpoints
16. **No silent re-compute** — stale flags + user-triggered
17. **Schema changes are breaking** — migrate fully, no dual schemas in production

---

# 7. FINAL STRATEGIC DEFINITION

```
ZenX is an intelligence ecosystem
designed to help humans
perform consistently
under extreme conditions
through systems, data,
prediction, adaptation,
and disciplined execution.
```
