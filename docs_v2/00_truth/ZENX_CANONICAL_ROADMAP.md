# ZENX — CANONICAL ROADMAP v0.5
## Last updated: 2026-05-25
### Status: Active Execution

---
artifact: ZENX_CANONICAL_ROADMAP
version: v0.5
status: canonical
phase: D3
last_updated: 2026-05-25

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
Post-Race Engine            ← ZenX Ultra specific ✅ D2 complete
Race Database Engine        ← ZenX Ultra specific ✅ D3-F0 (architecture finalized)
Checklist Engine            ← ZenX Ultra specific ✅ D3-F1 (rewrite pending F0 deploy)
Gear Item Registry          ← ZenX Ultra + future partner/affiliate layer
```

---

# 3. ARCHITECTURE PRINCIPLES

- Architecture-first, không feature-driven
- Deterministic engines → AI explains, engines decide
- Explainable AI: reasoning + confidence + uncertainty
- Human-centered: AI augments, không thay thế
- **Race data as platform asset** — curated registry, không phải manual input
- **Gear data as product catalog** — registry-first, affiliate layer added when partner ready
- **Edition = instance thực tế** — race name không đổi dù bị dời, edition tracks actual date
- **Prediction immutability** — stale flags thay vì silent re-compute khi user thay đổi cự ly

---

# 4. RACE DATABASE ARCHITECTURE (D3-F0 — finalized)

## Firestore schema

```
regions/{regionId}
  name, nameEn, order

raceEvents/{raceId}
  nameLong, nameShort, regionId, location
  organizer, orgCode, website
  typicalMonth, difficultyTier, tags
  terrainDescription, characterNotes

raceEvents/{raceId}/editions/{editionId}
  editionId:        "vmm_2025"        ← year của edition gốc, KHÔNG đổi dù bị dời
  displayName:      "VMM 2025"
  announcedDate:    "2025-09-18"      ← ngày BTC announce ban đầu
  currentRaceDate:  "2026-03-15"      ← ngày race thực tế, update khi dời
  status:           "active"          ← announced | active | cancelled | completed
  postponedFrom:    "2025-09-18"      ← null nếu không bị dời
  notes:            "Dời do thời tiết"
  distances: {
    "50k": {
      distanceKm:      51.2           ← actual route, có thể khác baseline
      elevationGain:   3150
      totalCutoffHrs:  15.5
      mandatoryGear: [
        { itemId: "headlamp", penaltyType: "dsq" },
        { itemId: "jacket",   penaltyType: "dsq" },
      ]
      recommendedGear: ["pole","gaiter"]
      raceBookVersion: "v3"
      raceBookUpdatedAt: timestamp
    }
  }
```

## Gear Item Registry

```
src/lib/engines/gearItemRegistry.js   ← JS file, không phải Firestore
  ~28 items: identity + checklist logic + products[]
  products[]: brand, model, priceVnd, specs, affiliateUrl (null), partnerId (null)
  Partner layer activated khi có deal — không cần code change
```

## Resolve flow (checklistEngine)

```
Edition.distances[distanceKey].mandatoryGear[]
  → lookup itemId trong gearItemRegistry
  → merge engine-generated items (isMultiDay, terrainType, env)
  → return structured checklist
  (không còn template files per race)
```

## Distance change flow (user đổi cự ly)

```
User edit distanceKey (VD: 100k → 100m)
  → save _previousDistance + changedAt
  → set _staleFlags: { rsi, prediction, fueling } = true
  → show warning banner
  → user trigger re-compute manually
  → new snapshots created, stale flags cleared
  → AI Coach notified (context changed)
```

---

# 5. ADMIN LAYER ROADMAP

```
Tầng 1 (hiện tại):   seed script       → developer chạy tay
Tầng 2 (D4):         Admin UI          → ZenX team cập nhật race book / edition
Tầang 3 (D5+):       AI Admin agent    → crawl/parse race book PDF
                                        → propose data changes
                                        → human review → publish
                                        → raceBookVersion tăng tự động
```

---

# 6. EXECUTION LOG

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
| Environment Engine | ✅ | v1.1 |
| Fueling Engine | ✅ | v1.1 |

---

## Phase D2 — Intelligence Expansion ✅ COMPLETE — 2026-05-25

| Module | Status | Date | Notes |
|--------|--------|------|-------|
| AI Coach API Key Fix | ✅ Done | 05-18 | Key v6 active |
| Environment Engine | ✅ Done | 05-19 | Weather → RSI + Prediction |
| i18n Complete | ✅ Done | 05-20 | Full VI/EN coverage |
| Dashboard Polish | ✅ Done | 05-22 | |
| All Pages Polish | ✅ Done | 05-23 | |
| CoachPage v2 | ✅ Done | 05-23 | CHAT/PLAN/HISTORY |
| Landing Page zenx.asia | ✅ Done | 05-23 | Live |
| Training Architecture v2.1 | ✅ Done | 05-24 | Road/Trail/Treadmill |
| Race Fueling Intelligence | ✅ Done | 05-24 | Deployed |
| Race Intelligence v2 | ✅ Done | 05-24 | Deployed |
| RSI CALC Tab Polish | ✅ Done | 05-25 | Read-only env snapshot |
| Post-Race Intelligence B1 | ✅ Done | 05-25 | Cancel/DNF/DNS + date-based |
| Post-Race Intelligence B2 | ✅ Done | 05-25 | raceOutcomes schema |
| Post-Race Intelligence B3 | ✅ Done | 05-25 | AI Coach re-plan · Deployed |
| UI Polish — Full Review | ✅ Done | 05-25 | 5 components updated |
| Weather Intelligence Fix | ✅ Done | 05-25 | CORS + forecast min/max |
| RaceForm UX Reorder | ✅ Done | 05-25 | Field order + Multi-Day auto |
| Behavior Engine (P3) | 🔲 Blocked | — | Cần 3-4 tuần data schema v2 |
| Season Engine (P4) | 🔲 Pending | — | Cần 2+ races registered |

---

## Phase D3 — Pre-Race Intelligence 🔄 ACTIVE

| Module | Status | Date | Notes |
|--------|--------|------|-------|
| D3-F1: Checklist Engine v1.0 | ✅ Done | 05-25 | Pure engine, no GPX needed |
| D3-F1b: Race Template System | ⚠ Superseded | 05-25 | Replaced by data-driven architecture |
| D3-F2: ChecklistPage UI v1 | ✅ Done | 05-25 | BTC/ZenX badge, priority filter |
| **D3-F0a: Race DB Schema + Seed** | 🔄 Active | — | Architecture finalized, implement |
| **D3-F0b: RaceForm Integration** | 🔲 Next | — | Prerequisites: F0a |
| **D3-F0c: ChecklistEngine Rewrite** | 🔲 Next | — | Data-driven, bỏ template files |
| D3-F3: GPX Parser + Race Plan | 🔒 Locked | — | GPX từ BTC 2-4 tuần trước race |
| D3-F4: PDF Export | 🔲 Planned | — | Prerequisites: F0c + F2 |

### D3-F0a scope (current sprint)
- `gearItemRegistry.js` — ~28 items, products[], affiliate-ready
- `seedRaces.js` — rewrite: editions collection, mandatoryGear as object[]
- `racesDb.js` — getEditions(), getActiveEdition(), getEditionWithGear()
- Xóa `raceTemplates/` folder (vmm.js, prenn.js, bys.js, generic.js, index.js, templateSchema.js)

### D3-F0b scope (next)
- RaceForm: region → race → edition → distance picker
- `distanceKey` field trong race doc
- `buildRaceFormPrefill()` wire vào form state
- `_staleFlags` schema trong race doc (prep for distance change flow)

### D3-F0c scope (after F0b)
- Rewrite `checklistEngine.js` v3.0
- Input: editionDoc.distances[key] + gearItemRegistry + athlete + env
- Remove: all orgCode → template imports
- Update: ChecklistPage.jsx data shape

---

## Phase D4 — Intelligence Maturity 🔲 PLANNED

| Module | Status | Notes |
|--------|--------|-------|
| Admin UI — Race Database | 🔲 Planned | Edit editions, mandatory gear, race book version |
| Prediction Engine v3.0 | 🔲 Planned | ML-based |
| AI Coach v2.0 | 🔲 Planned | Multi-turn, race week mode |
| ML Pipeline Foundation | 🔲 Planned | Feature store |
| Garmin / Strava Integration | 🔲 Planned | Auto-import sessions |
| Behavior Engine | 🔲 Planned | Unblocked khi đủ data |
| Season Engine | 🔲 Planned | Unblocked khi 2+ races |
| Distance Change Flow | 🔲 Planned | _staleFlags + warning banner + re-compute trigger |

---

## Phase D5+ — Platform Scale 🔲 FUTURE

| Module | Status |
|--------|--------|
| Gear Partner / Affiliate Program | 🔲 Future | affiliateUrl + partnerId activate |
| AI Admin Agent | 🔲 Future | Parse race book PDF → propose → review → publish |
| ZenX Trade Alpha | 🔲 Future |
| ZenX Core Shared Packages | 🔲 Future |
| Monorepo Migration | 🔲 Future |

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
12. **Gear registry is vocabulary** — JS file, stable definitions, không thay đổi theo giải
13. **Edition = actual instance** — race name không đổi dù bị dời
14. **No silent re-compute** — stale flags + user-triggered khi data thay đổi lớn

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