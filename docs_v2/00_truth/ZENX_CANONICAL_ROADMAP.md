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
Race Intelligence Engine    ← ZenX Ultra specific v2.0
Post-Race Engine            ← ZenX Ultra specific ✅ D2
Race Database Engine        ← ZenX Ultra specific ✅ D3-S1
Checklist Engine            ← ZenX Ultra specific ✅ D3-F1
Gear Item Registry          ← ZenX Ultra specific ✅ D3-S1
Qualification Engine        ← ZenX Ultra specific ✅ D3-S2
```

---

# 3. ARCHITECTURE PRINCIPLES

- Architecture-first, không feature-driven
- Deterministic engines → AI explains, engines decide
- Explainable AI: reasoning + confidence + uncertainty
- Human-centered: AI augments, không thay thế
- **Race data as platform asset** — curated registry
- **Gear data as product catalog** — registry-first
- **Edition = instance thực tế** — race name không đổi dù bị dời
- **Prediction immutability** — stale flags thay vì silent re-compute
- **Qualification as race property** — body certification, not athlete achievement
- **Admin as intelligence tool** — trail-running flavored design system

---

# 4. RACE DATABASE ARCHITECTURE (D3-S1 — deployed)

## Firestore schema v3.0
 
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
  qualifications[]            ← [{body, value, notes}] — D3-S2
  mandatoryGear[], recommendedGear[], specialRules[]
  dataPhase                   ← "announced"|"race_book"|"gpx_track"|"gpx_complete"
  gpxDistanceKm, gpxElevationGain (nullable)
 
raceEvents/{eventId}/editions/{editionId}/races/{raceId}/checkpoints/{cpId}
  code, name, order, distanceFromStartKm
  cutoffArrivalDatetime, cutoffDepartureDatetime
  hasDroppingBag, hasServices, assistanceAllowed
  lat, lon, elevationM (nullable — from GPX)
  dataSource: "manual"|"ai_parsed"|"gpx_stations"
```
 
## Qualification Bodies Registry (D3-S2)
 
```
src/lib/engines/qualificationBodies.js
  UTMB World Series   — hasNumericValue: true  (Running Stones)
  ITRA                — hasNumericValue: true  (ITRA Points)
  VTS                 — hasNumericValue: false (membership)
  URS                 — hasNumericValue: false (membership)
  AIM                 — hasNumericValue: false (membership)
  → Extendable: add new body = add 1 entry, no schema change
```
 
## Gear Item Registry
 
```
src/lib/engines/gearItemRegistry.js
  ~28 items: identity + checklist logic + products[]
  products[]: brand, model, priceVnd, affiliateUrl (null), partnerId (null)
```
---

# 5. ADMIN DESIGN SYSTEM (D3-Admin Redesign)
 
## Two Variants
 
| Aspect | Topo Atlas (default) | Race Bib |
|--------|---------------------|----------|
| Mode | Dark | Light/Kraft |
| Page bg | `#0A0E12` | `#F1ECE2` |
| Display font | Space Grotesk 700 | Archivo Black |
| Body font | IBM Plex Sans | Manrope |
| Mono font | JetBrains Mono | JetBrains Mono |
| Primary CTA | `#E27D60` sunset | `#D9352A` race red |
| Accent | `#F4B860` gold | `#C7531C` bib orange |
| Success | `#4FB3A9` teal | `#2E6D4F` pacer green |
 
## PR Roadmap
 
```
PR 1 — Token swap:    adminTokens.js → dark trail tokens
PR 2 — Topbar/sidebar: new TopBar, ZenXLogo, TopoPattern, browse rail
PR 3 — Race cards:    ElevationProfile sparkline, stats grid, difficulty stripe
PR 4 — Race drawer:   inline form → slide-in drawer
PR 5 — Other tabs:    Gear/Users/Import/Seed visual language
```

--- 

# 6. EXECUTION LOG
 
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
| UI Polish — Full Review | ✅ | 05-25 |
| Weather Intelligence Fix | ✅ | 05-25 |
| RaceForm UX Reorder | ✅ | 05-25 |
| Behavior Engine (P3) | 🔲 BLOCKED | Cần 3-4 tuần data |
| Season Engine (P4) | 🔲 PENDING | Cần 2+ races |
 
---
 
## Phase D3 — Pre-Race Intelligence 🔄 ACTIVE
 
| Module | Status | Date |
|--------|--------|------|
| D3-F0a: Race DB Schema + Seed     | ✅ | 05-25 |
| D3-Admin UI                       | ✅ | 05-26 |
| D3-S1: Schema Foundation v3.0     | ✅ | 05-26 |
| D3-F0b: RaceForm Integration      | ✅ | 05-26 |
| D3-S2: Qualifications + Data Cleanup | ✅ | 05-27 |
| RacePage Weather City Fix         | ✅ | 05-26 |
| D3-F1: Checklist Engine v1.0      | ✅ | 05-25 |
| D3-F2: Pre-Race Checklist Page UI | ✅ | 05-25 |
| D3-Admin-PR1: Token Swap          | ✅ | 05-27 |
| D3-Admin-PR2: Topbar + Sidebar    | ✅ | 05-27 |
| D3-Admin-PR3: Race Cards + ElevProfile | ✅ | 05-27 |
| D3-Admin-PR4: Race Drawer         | ✅ | 05-27 |
| D3-Admin-PR5: Other Tabs          | ✅ | 05-27 |
| D3-Admin-Fix1: Edit/Delete Event/Edition/Series | ✅ | 05-28 |
| D3-Admin-Fix3: Import Mode 1 schema transform | ✅ | 05-28 |
| D3-Admin-Fix3: Import Mode 2 deterministic parser | 🔄 | 05-28 — in progress |
| D3-Admin-Fix3: Import Mode 2 UTMB service decoder | ✅ | 05-28 |
| D3-Admin-Fix3: Import Mode 2 cutoff resolve | ✅ | 05-28 |
| D3-Admin-Fix2: Gear Registry CRUD | 🔲 | Planned |
| D3-S3: Engine Migration | 🔲 | After Admin Fixes |
| D3-S4: User UI Migration (RacePage picker) | 🔲 | After S3 |
| D3-F3: GPX Parser + Race Plan | 🔒 LOCKED | GPX từ BTC |
| D3-F4: PDF Export | 🔲 | After F2 |
 

---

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
 
| Module | Status |
|--------|--------|
| Admin UI — Race Database (full editor) | 🔲 |
| Prediction Engine v3.0 (ML-based) | 🔲 |
| AI Coach v2.0 (multi-turn, race week mode) | 🔲 |
| ML Pipeline Foundation + Feature Store | 🔲 |
| Garmin / Strava Integration | 🔲 |
| Behavior Engine (unblocked khi đủ data) | 🔲 |
| Season Engine (unblocked khi 2+ races) | 🔲 |
| Distance Change Flow (_staleFlags + re-compute) | 🔲 |

---

# Phase D5+ — Platform Scale 🔲 FUTURE
 
| Module | Status |
|--------|--------|
| Gear Partner / Affiliate Program | 🔲 |
| AI Admin Agent (parse race book PDF) | 🔲 |
| ZenX Trade Alpha | 🔲 |
| ZenX Core Shared Packages | 🔲 |
| Monorepo Migration | 🔲 |
 

---
# 7. NON-NEGOTIABLE RULES
 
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
12. **Gear registry is vocabulary** — stable definitions
13. **Edition = actual instance** — race name không đổi dù bị dời
14. **No silent re-compute** — stale flags + user-triggered
15. **Qualification is race property** — body certifies race, not runner
16. **Admin is a tool** — optimize for daily use, information density over decoration
---
 
# 8. FINAL STRATEGIC DEFINITION
 
```
ZenX is an intelligence ecosystem
designed to help humans
perform consistently
under extreme conditions
through systems, data,
prediction, adaptation,
and disciplined execution.
```