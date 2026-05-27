# ZENX ULTRA — CURRENT SPRINT
## Last updated: 2026-05-27

---

## PHASE D2 — Intelligence Expansion ✅ COMPLETE — 2026-05-25

---

## PHASE D3 — Pre-Race Intelligence 🔄 ACTIVE

| Module | Status | Notes |
|--------|--------|-------|
| D3-F0a: Race DB Schema + Seed | ✅ DONE 05-25 | Architecture finalized |
| D3-Admin UI | ✅ DONE 05-26 | Full CRUD, AI Import, role management |
| D3-S1: Schema Foundation v3.0 | ✅ DONE 05-26 | races sub-collection, migration script |
| D3-F0b: RaceForm Integration | ✅ DONE 05-26 | Prerequisites: Admin UI & F0a ✅ |
| D3-S2: Qualifications + Data Cleanup | ✅ DONE 05-27 | qualificationBodies, seedRaces v3, QualEditor |
| D3-S3: Engine Migration       | 🔄 NEXT |
| RacePage Weather City Fix | ✅ DONE 05-26 | event.location > startLocation |
| D3-F1: Checklist Engine v1.0 | ✅ DONE 05-25 | Pure engine, no GPX needed |
| D3-F2: Pre-Race Checklist Page UI | ✅ DONE 05-25 | BTC/ZenX badge, priority filter |
| D3-F3: GPX Parser + Race Plan | 🔒 LOCKED | GPX từ BTC 2-4 tuần trước race |
| D3-F4: PDF Export | 🔲 PLANNED | Prerequisites: F2 done ✅ |

---

## PHASE D3 — Admin Redesign (Topo Atlas) 🔄 ACTIVE

**Design system:** Topo Atlas (dark) + Race Bib (light) — from design handoff

| PR | Scope | Status |
|----|-------|--------|
| PR 1 | Token swap — replace `adminTokens.js` với dark trail tokens | ✅ DONE 05-27 |
| PR 2 | Topbar + sidebar refresh + TopoPattern component | ✅ DONE 05-27 |
| PR 3 | RaceCard + ElevationProfile sparkline | ✅ DONE 05-27 |
| PR 4 | Race drawer (inline form → slide-in panel) | ✅ DONE 05-27 |
| PR 5 | Gear / Users / Import / Seed tabs visual language | ✅ DONE 05-27 |

### Files cần upload khi bắt đầu PR 1
- `AdminPage.jsx` (bản mới nhất)
- `AdminRacesTab.jsx` (bản mới nhất)
- `adminTokens.js` (bản hiện tại — sẽ bị replace)

### Design handoff files (đã có)
- `adminTokens_topo.js` — drop-in token replacement
- `theme.jsx` — TOPO_ATLAS + RACE_BIB full spec
- `atoms.jsx` — TopoPattern, ElevationProfile, shared atoms
- `races-tab.jsx` — full Races tab implementation reference
- `other-tabs.jsx` — Gear/Users/Import/Seed sketches
- `app.jsx` — TopBar, TabButton, ZenXLogo reference
- `data.js` — mock data structure
- `README.md` — migration notes, interaction specs
- `Tất cả file để trong <../../ui/XenX Ultra (1)/design_handoff_admin_redesign>

### Key decisions từ design review
- Default variant: **Topo Atlas** (dark)
- Font: Space Grotesk (display) + IBM Plex Sans (body) + JetBrains Mono (mono/labels)
- Load fonts từ Google Fonts (tự host sau)
- Firestore CRUD logic giữ nguyên — chỉ thay presentation
- Race edit form → slide-in drawer (không còn inline trong right panel)

---

## PHASE D3-S3 — Engine Migration 🔲 PLANNED (sau Admin Redesign)

| Module | Status | Notes |
|--------|--------|-------|
| `raceEngine.js` v3 | 🔲 | Input từ race doc + checkpoints[] |
| `predictionEngine.js` v3 | 🔲 | Per-CP trajectory forecasting |
| `checklistEngine.js` v3 | 🔲 | Input từ race doc mới |
| `fuelingEngine.js` v2 | 🔲 | Per-CP fueling strategy |
| `userRaceDb.js` v2 | 🔲 | Link sang race doc (eventId/editionId/raceId) |

---

## PHASE D3-S4 — User UI Migration 🔲 PLANNED (sau S3)

| Module | Status |
|--------|--------|
| RacePage: 3-step race picker (event → edition → race) | 🔲 |
| ChecklistPage: data từ race doc mới | 🔲 |
| RSI/Prediction per-CP display | 🔲 |

---

## SYSTEM STATUS — 2026-05-27

| Component | Status |
|-----------|--------|
| Firebase Hosting | ✅ Live — zenx-ultra.web.app |
| Custom Domain | ✅ Live — zenx.asia |
| Cloud Functions (askCoach) | ✅ Active |
| Cloud Functions (getWeather) | ✅ Active v2.3 |
| Cloud Functions (generatePlan) | ✅ Active |
| Cloud Functions (generatePostRacePlan) | ✅ Active v2.4 |
| Cloud Functions (extractRaceData) | ✅ Active v2.5 |
| Anthropic API Key | ✅ Valid — version 6 |
| OpenWeather API Key | ✅ Valid — version 2 |
| Firestore + Auth | ✅ Active |
| raceEngine.js | ✅ v2.0 |
| predictionEngine.js | ✅ v2.0 |
| fuelingEngine.js | ✅ v1.1 |
| seedRaces.js | ✅ v3.0 — 7 events, 32 races |
| qualificationBodies.js | ✅ v1.0 |
| qualificationSystems.js | ✅ v1.1 |
| adminTokens.js | ✅ light theme — WILL BE REPLACED in PR 1 |
| AdminPage.jsx | ✅ v4 light — WILL BE REBUILT in PR 2 |
| AdminRacesTab.jsx | ✅ current — WILL BE REBUILT in PR 3/4 |
| Git | ✅ main synced (both machines) |