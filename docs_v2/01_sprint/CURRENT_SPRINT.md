# ZENX ULTRA — CURRENT SPRINT
## Last updated: 2026-06-02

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
| D3-S3: Engine Migration | ✅ DONE 05-29 | After Admin Fixes |
| D3-S4: User UI Migration | ✅ DONE 05-30 | Build OK, CourseProfile deployed |
| RacePage Weather City Fix | ✅ DONE 05-26 | event.location > startLocation |
| D3-F1: Checklist Engine v1.0 | ✅ DONE 05-25 | Pure engine, no GPX needed |
| D3-F2: Pre-Race Checklist Page UI | ✅ DONE 05-25 | BTC/ZenX badge, priority filter |
| D3-F3: GPX Parser + Race Plan | 🔒 LOCKED | GPX từ BTC 2-4 tuần trước race |
| D3-F4: PDF Export | 🔲 PLANNED | Prerequisites: F2 done ✅ |

---

## PHASE D3 — Admin Redesign (Topo Atlas) ✅ COMPLETE — 2026-05-27

| PR | Scope | Status |
|----|-------|--------|
| PR 1 | Token swap | ✅ DONE 05-27 |
| PR 2 | Topbar + sidebar | ✅ DONE 05-27 |
| PR 3 | Race cards + ElevationProfile | ✅ DONE 05-27 |
| PR 4 | Race drawer | ✅ DONE 05-27 |
| PR 5 | Gear/Users/Import/Seed tabs | ✅ DONE 05-27 |

---

## PHASE D3 — Admin Fixes 🔄 IN PROGRESS — 2026-05-29

| Fix | Status | Notes |
|-----|--------|-------|
| Mục 1: Edit/Delete Event, Edition, Series | ✅ DONE 05-28 | handleDeleteEvent cascade, Series modal |
| Mục 2: Gear Registry CRUD | ✅ DONE 05-29 | AdminGearTab v3.0, adminDb gear functions, firestore.rules, AdminSeedTab seed card |
| Mục 3: Import Mode 1 | ✅ DONE 05-28 | schema transform raceEvent→event |
| Mục 3: Import Mode 2 — Deterministic parser | ✅ DONE 06-01 | Header auto-detect, checkpoint normalization, review validation |
| Mục 3: Import Mode 2 — UTMB service decoder | ✅ DONE 05-28 | +2..+6 tier system |
| Mục 3: Import Mode 2 — Cutoff resolve | ✅ DONE 05-28 | monotonic, timezone-safe |
| Mục 3: Import Mode 3 GPX | ✅ DONE (basic) | Apply to Race Doc, verify flow |
| Mục 4: Race Gear Editor | ✅ DONE 05-29 | GearEditor + GPX inline import in Race Drawer |

### Import Mode 2 — còn lại
- Test với nhiều race formats (VMM, VTM, VTS, CCC timechart)
- `EVENT_SERVICE_PROFILES` mở rộng cho series khác
- Service detail từ image (icon labels) cho non-UTMB races

### Race Gear Editor — scope
- UI edit `mandatoryGear[]` và `recommendedGear[]` trong AdminRacesTab Race Drawer
- Pick từ `gearItems` Firestore registry (dropdown/search)
- Hiện tại data chỉ set qua Import Mode 1 hoặc seedRaces.js

---

## PHASE D3-S3 — Engine Migration 🔲 PLANNED (sau Admin Fixes)
D3-S3: Engine Migration + Test Suite | ✅ DONE 05-29 |

| Module | Status | Notes |
|--------|--------|-------|
| `raceEngine.js` v3 | ✅ DONE 05-29 | Input từ race doc + checkpoints[] |
| `predictionEngine.js` v3 | ✅ DONE 05-29 | Per-CP trajectory forecasting |
| `checklistEngine.js` v3 | ✅ DONE 05-29 | Input từ race doc mới |
| `fuelingEngine.js` v2 | ✅ DONE 05-29| Per-CP fueling strategy |
| `userRaceDb.js` v2 | ✅ DONE 05-29 | Link sang race doc (eventId/editionId/raceId) |

---

## PHASE D3 — Checklist 2-Source Architecture ✅ DONE 2026-06-01

### Đã hoàn thành
| Item | Status |
|------|--------|
| Gear pipeline fix (loadEnrichedGearItems) | ✅ DONE |
| gearItemRegistry v4.0 — 58 items | ✅ DONE |
| 3-tab model: MANDATORY / RACE PACK / NUTRITION | ✅ DONE |
| 4-bucket MANDATORY: DSQ / Time / Weather / BTC-Rec | ✅ DONE |
| officialNote field — schema + admin UI + display | ✅ DONE |
| condition: "weather" unified | ✅ DONE |
| Engine function-based dedup | ✅ DONE |
| GearEditor auto-save (debounce 800ms) | ✅ DONE |

### Còn lại (Admin work, không cần code)
- Re-seed Gear Registry (58 items) sau deploy


## FILES TO DEPLOY — 2026-06-01 (Checklist session)

| File | Version | Action |
|------|---------|--------|
| `gearItemRegistry.js` | v4.0 — 58 items | Deploy + **re-seed** |
| `checklistEngine.js` | function-based dedup + condition fix | Deploy |
| `AdminRacesTab.jsx` | auto-save + condition + officialNote UI | Deploy |
| `adminDb.js` | schema upgrade mandatoryGear/recommendedGear | Deploy |
| `ChecklistPage.jsx` | 3-tab, 4-bucket, officialNote display | Deploy |
| `raceRegistryDb.js` | loadEnrichedGearItems() | Deploy |
| `RacePage.jsx` | read gear from regRace not _snapshot | Deploy |


---

## PHASE D3 — Còn lại (next chats)

| Module | Status | Notes |
|--------|--------|-------|
| Race Data Quality Panel (Admin) | ✅ DONE 05-30 | Consolidation strategy + field-level source tracking |
| Admin Dashboard MVP, Config System MVP | ✅ DONE 05-30 |
| Admin Dashboard v2 — Full Redesign     | ✅ DONE 05-31 | Widget system, click-to-navigate, UX complete |
| Admin Dashboard v2.1 — Security + Aggregates + Widget Polish | ✅ DONE 05-31 | Secured appendRecentActivity, dashboardState aggregates, User Stats/Gear Registry/Race Calendar live |
| Config Tab — UX Safety + Validation | ✅ DONE 05-31 | Dirty guard, reset, partial-config defaults, General/Milestones validation |
| Config Permissions — Role Schema + Staff Assignment | ✅ DONE 05-31 | adminConfig/permissions, role-based Admin UI, Firestore rules + CF guard |
| Admin Dashboard Activity Stream — Timestamp + Actor UI | ✅ DONE 05-31 | Full-year timestamp, readable labels, actor email + role, mojibake cleanup |
| Admin Import Hardening — Auth + Mode 2 Write Path | ✅ DONE 05-31 | extractRaceData requires import:write; client sends Firebase ID token; Mode 2 uses writeAiCheckpoints |
| Admin Import Mode 1 — Country + Edition Schema | ✅ DONE 06-01 | AI prompt returns countryCode + eventStartDate; client normalizes country/edition, creates known country docs, guards China→CN vs Switzerland→CH |
| Admin Import/Seed Permissions — UI Gate + Dry Run | ✅ DONE 05-31 | Import write actions gated; fake Recent imports removed; Seed dry-run wired; seed writes require seed:write |
| Admin Seed Tab — Data Utilities + Export/Backup v1 | ✅ DONE 06-01 | Reframed as mock/test seed + registry tools + migration; added JSON export and pre-migration backup downloads |
| Admin Import Mode 3 — Track-distance CP coordinates | ✅ DONE 06-02 | Track-only GPX enriches checkpoint coordinates by order + distance; admin GPX audit shows CP coord coverage |
| RacePage Course Detail — CP audit table | ✅ DONE 06-02 | User race card shows GPX profile, compact checkpoint table, COT, official cutoff, services, and vertical split data |
| RacePage My Races — Primary GPX autoload | ✅ DONE 06-02 | activeRaceId now follows primary race sort so first My Races render loads correct GPX/CP data |
| Race Card UX — drop bag, interaction | 🔲 PLANNED | |
| RSI tab — audit & fix | 🔲 PLANNED | |
| Prediction tab — audit & fix | 🔲 PLANNED | |
| Checklist tab — audit & fix | 🔲 PLANNED | Priority |
| D3-S3 Engine: cotHrsFromStart data | 🔲 BLOCKED | Cần admin fill cutoffArrivalDatetime |
| D3-F4: PDF Export | 🔲 PLANNED | After Checklist |

---

## PHASE D4-INT — Device & Strava Integration 🔲 PLANNED (Architecture LOCKED 2026-06-02)

> Strategy: **device-first** (Garmin/COROS primary). Strava = bootstrap pipeline + fallback.
> Canonical priority: `garmin > coros > suunto > strava`. AI/ML firewall: Strava luôn `aiAllowed:false`.
> Full decisions + schema: PROGRESS_CLAUDE.md → entry "[D4-INT … Architecture & Compliance Decisions]".

| Module | Status | Notes |
|--------|--------|-------|
| D4-INT-S1: Strava OAuth Connect | ✅ DONE 06-03, mở khoá S2| stravaOAuthCallback CF, token schema (CF-only) + rules, Connect/Disconnect UI. **Blocked: prereqs** |
| D4-INT-S2: Activity Sync + Dedup | 🔲 PLANNED | stravaSync CF, providerPolicy.js, dedupeKey/duplicateOf, write trainingDb |
| D4-INT-S3: Replace manual-log UX | 🔲 PLANNED | TrainingPage đọc synced; manual = fallback; syncEnabled toggle |
| D4-INT-S4: FIT Parser + Device Adapters | 🔲 PLANNED | fitParser.js → Garmin → COROS; Webhooks. Garmin = recommended path |

### Prerequisites (BLOCKING S1)
- [ ] Strava API app registered — Client ID/Secret + callback domain `zenx-ultra.web.app` (Hosting rewrite)
- [ ] Strava subscription active (giữ Standard Tier từ 30/06/2026)
- [ ] Nộp đơn Garmin Developer Program + COROS API application (chạy song song, duyệt mất thời gian)

### Locked decisions (tóm tắt)
- Data model provider-agnostic: `users/{uid}/activities/{provider_activityId}` + `provider`/`aiAllowed`/`dedupeKey`/`duplicateOf`
- `providerPolicy.js` = single source of truth cho AI-gating + dedup priority
- Dedup chạy NGẦM; chỉ expose `syncEnabled` toggle per provider (không báo nhẹ, không auto-switch)
- Revoke → gọi Strava `deauthorize`, giữ history Strava-only
- Compliance trap: Garmin-qua-Strava vẫn `aiAllowed:false` → muốn AI phải kéo trực tiếp Garmin API

### NEXT OPTIONS sau khi prereqs xong
1. Mở chat **"D4-INT-S1 — Strava OAuth Connect"** → bắt đầu bằng spec CF + schema (không code trước sign-off)
2. Song song: clear deploy backlog 06-01 (re-seed gear 58 + nhóm file Checklist session) trước khi mở scope mới

---

## SYSTEM STATUS — 2026-05-31

| Component | Status |
|-----------|--------|
| Firebase Hosting | ✅ Live — zenx-ultra.web.app |
| Custom Domain | ✅ Live — zenx.asia |
| Cloud Functions (askCoach) | ✅ Active |
| Cloud Functions (getWeather) | ✅ Active v2.3 |
| Cloud Functions (generatePlan) | ✅ Active |
| Cloud Functions (generatePostRacePlan) | ✅ Active v2.4 |
| Cloud Functions (extractRaceData) | ✅ Active — ELEVATION RULES updated |
| Cloud Functions (appendRecentActivity) | ✅ Active — Firebase ID token + admin role required |
| Cloud Functions (dashboard aggregates) | ✅ Active — userStats, gearRegistry, rebuildDashboardAggregates |
| Anthropic API Key | ✅ Valid — version 6 |
| OpenWeather API Key | ✅ Valid — version 2 |
| Firestore + Auth | ✅ Active |
| firestore.rules | ✅ adminSummary/adminConfig/gearItems deployed |
| AdminDashboardTab.jsx | ✅ v2.1 — aggregate-backed widgets, dynamic Gear Registry chart |
| AdminConfigTab.jsx | ✅ v2.1 — aggregate rebuild + widget config |
| AdminGearTab.jsx | ✅ v3.0 — CRUD via drawer, Firestore-backed |
| AdminImportTab.jsx | ✅ v3.0 — deterministic parser, UTMB decoder |
| AdminRacesTab.jsx | ✅ Topo Atlas — edit/delete Event/Edition/Series |
| AdminSeedTab.jsx | ✅ Gear Registry seed card added |
| adminDb.js | ✅ gear CRUD functions appended |
| raceEngine.js | ✅ v2.0 |
| predictionEngine.js | ✅ v2.0 |
| seedRaces.js | ✅ v3.0 — 7 events, 32 races |
| gearItems (Firestore) | ✅ 36 items seeded |
| Git | ✅ main synced |
| gearItems (Firestore) | ⚠ 48 items — cần re-seed 58 |
| checklistEngine.js | ✅ v4.0 — 2-source, function dedup |
| gearItemRegistry.js | ✅ v4.0 — 58 items |
| AdminRacesTab.jsx | ✅ auto-save gear, officialNote, condition |
| ChecklistPage.jsx | ✅ 3-tab, 4-bucket, BTC/ZENX source split |
| Checklist tab — audit & fix → ✅ DONE 06-01
