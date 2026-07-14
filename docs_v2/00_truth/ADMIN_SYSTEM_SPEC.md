# ADMIN SYSTEM SPEC
## ZenX Ultra — Admin Dashboard + Config System
### Version: v0.4
### Date: 2026-05-31
### Status: `FOUNDATION` — Admin Config baseline and UI polish deployed; affiliate tracking/payment remain future work

> Last reconciled: 2026-07-03. General, Milestones and Integrations configuration exist. Permissions, DataLog, Registry and Import Profiles completion is tracked in `ZENX_CANONICAL_ROADMAP.md`; this document remains the admin-domain specification, not the current sprint board.

---

## 0. CONTEXT & SCALE ASSUMPTIONS

### Race volume (research-based)
Vietnam trail running market:
- ~20–25 trail events/year in Vietnam (VMM, VTM, VJM/VTS series + independents: DLUT, Sơn La, Cao Bằng, Langbiang, Quy Nhon...)
- Peak seasons: Sep–Dec, Jan–Mar
- Off-season: Apr–Aug (heat/rain)
- Southeast Asia expansion: Thailand, Cambodia, Indonesia — adds ~40–60 events/year
- International (UTMB, ITRA majors): ~20 key events tracked globally

**Target scale D3–D4:** ~100 race events, ~300 race distances total
**Target scale D5+:** ~500+ events across SEA + global majors

### Organization structure (not solo)
- **Race Data team:** cập nhật race data, manage checkpoints, resolve conflicts
- **Marketing/Affiliate team:** manage Gear Registry products, track affiliate clicks, revenue
- **Partner Relations team:** race organizer relationships, special offers, event updates
- **Admin/System team:** permissions, config, system health

Each team needs different Admin views and different permission levels.

---

## 1. ARCHITECTURE OVERVIEW

```
Admin Page
├── Dashboard           ← read-heavy, aggregated, action-oriented
├── Races Tab           ← existing (CRUD, Quality Panel, DataLog)
├── Gear Registry Tab   ← existing
├── Users Tab           ← existing
├── Import Tab          ← existing
├── Seed Tab            ← existing
└── Config System       ← NEW — persistent, Firestore-backed
    ├── System Config
    ├── Permissions
    ├── DataLog Config
    └── Milestone Templates
```

---

## 2. ADMIN DASHBOARD

### 2.1 Purpose
Single-screen overview cho toàn bộ race registry health.
Không đi vào từng race để tìm issue — Dashboard aggregate và surface issues lên đây.

### 2.2 Widgets (v2.0 — configurable từ Config → Dashboard tab)

Dashboard v2 dùng widget system — toggle on/off từ `adminConfig/dashboardWidgets`.
Mỗi widget serve một mục đích cụ thể, có thể tắt khi data chưa đủ.

#### Widget inventory

| Widget | Key | Data Source | Default |
|--------|-----|-------------|---------|
| Stat Cards | `statCards` | adminSummary/raceHealth | ON |
| Data Pipeline | `pipelineBar` | adminSummary/raceHealth | ON |
| Geography | `geography` | adminSummary/raceHealth | OFF |
| User Stats | `userStats` | users collection (realtime) | OFF |
| Race Calendar | `raceCalendar` | adminSummary/raceHealth | OFF |
| Contributors | `contributors` | adminSummary/recentActivity | OFF |
| Gear Registry | `gearRegistry` | gearItems collection (realtime) | OFF |
| Missing Data | `missingData` | adminSummary/raceHealth | ON |
| Milestone Alerts | `milestoneAlerts` | adminSummary/raceHealth | ON |
| Activity Stream | `activityStream` | adminSummary/recentActivity | ON |
| Affiliate Stats | `affiliateStats` | adminSummary/affiliateStats | OFF (D4+) |

#### Layout order (fixed)
```
1. Stat Cards (full-width)
2. Pipeline + Geography + UserStats (dynamic cols)
3. Race Calendar (full-width)
4. Contributors + Gear Registry + Missing Data + Milestone Alerts (dynamic cols)
5. Activity Stream (full-width, 2-column)
6. Race Health table (full-width, sortable/filterable)
```

#### Click-to-navigate (UX)
- Race Calendar card → jump Races tab + auto-select race + open drawer
- Milestone Alerts row → jump sang race
- Missing Data field → filter Race Health table by missingField + scroll + clear button
- Race Health table row → jump sang race + open drawer

#### Phase colors (locked spec)
```
Announced:    #6C8EEF  (indigo)
Race Book:    #E0A24C  (amber)
GPX Track:    #57C9BE  (teal)
GPX Complete: #9A7AE8  (purple)
```

#### Affiliate Activity (Marketing team view)
Placeholder — Phase D4+. Widget key: `affiliateStats`.

### 2.3 Performance strategy — CRITICAL

**Problem:** Naive implementation = 1 Firestore read per race per page load.
With 300 races = 300 reads on every Dashboard open. Unacceptable.

**Solution: `adminSummary` collection — aggregated docs**

```
adminSummary/raceHealth                    ← 1 doc, updated on race write
  updatedAt: ISO
  races: [{
    raceId, eventId, editionId,
    displayName,              // "UTMB® 100M"
    eventName,                // "Ultra-Trail du Mont-Blanc"
    countryCode,              // "VN" — added v2.7
    startDate,
    dataPhase,
    issueCount,               // computed: missing fields + unresolved conflicts
    conflictCount,
    unresolvedConflicts: [],  // [{ field, delta }]
    missingFields: [],        // ["qualifications", "mandatoryGear", "gpxTrack",
                              //  "checkpoints", "cutoffs", "elevationGain"]
    lastDataLogEntry: ISO,    // ts of most recent dataLog entry
    lastUpdatedBy: "admin",
    nextMilestone: {
      type: "race_book",
      expectedBy: ISO,
      daysRemaining: 62,
      overdue: false
    }
  }]

adminSummary/recentActivity               ← ring buffer, last 50 entries
  entries: [{ ts, raceId, displayName, action, field, by, note }]

adminSummary/affiliateStats               ← Phase D4+
  monthly: { clicks, estimatedConversions, topItems }
```

**Update strategy:**
- `adminSummary/raceHealth` rebuilt by Cloud Function `rebuildRaceHealth` (v2.7) `onDocumentWritten` on `raceEvents/.../races/{raceId}`
- `adminSummary/recentActivity` appended by `appendActivityEntry` (client-side, non-blocking)
- Dashboard reads **2 docs** regardless of race count

**Firestore rules (critical):**
```
match /adminSummary/{docId} {
  allow read: if isAdmin();
  allow write: if docId != "raceHealth" && isAdmin();
  // raceHealth: CF-only write. recentActivity: admin client write OK.
}
```

**display:none pattern (critical):**
`AdminDashboardTab` + `AdminRacesTab` always mounted — conditional render gây unmount race condition
khi click-to-navigate từ Dashboard sang Races tab.

---

## 3. CONFIG SYSTEM

### 3.1 Why persistent (Firestore-backed)?

**Session-only config** = settings lost on page refresh, không chia sẻ được giữa các admin accounts.
**Firestore-backed** = settings survive reload, shared across all admin accounts, auditable.

Ví dụ thực tế: Marketing manager set affiliate tracking level → Race Data admin thấy ngay, không cần redeploy.

Schema:
```
adminConfig/system               ← global system settings
adminConfig/permissions          ← role definitions
adminConfig/dataLogConfig        ← per-feature log settings
adminConfig/milestones           ← per-series milestone templates
adminConfig/dashboardWidgets     ← widget visibility config (added v0.4)
  widgets: {
    statCards: true, pipelineBar: true, missingData: true,
    milestoneAlerts: true, activityStream: true,
    contributors: false, geography: false,
    userStats: false, gearRegistry: false,
    raceCalendar: false, affiliateStats: false,
  }
```

### 3.2 System Config

```
adminConfig/system:
  defaultLanguage: "vi"
  conflictThresholds:
    distanceKm: 0.02          // 2% — configurable
    elevationGain: 0.05       // 5% — configurable
  affiliateTracking: true
  maintenanceMode: false
```

### 3.3 Permissions

```
adminConfig/permissions:
  roles:
    admin:          { all: true }
    race_data:      { races: rw, import: rw, seed: r, gear: r, users: r, config: r }
    marketing:      { gear: rw, affiliates: rw, races: r }
    partner_rel:    { races: r, dataLog: r, notes: rw }
    viewer:         { races: r, gear: r }
```

Staff management trong Config System — add/remove staff, assign role.
Không phải hardcode trong codebase.

### 3.4 DataLog Config

Trả lời câu hỏi Q4: granularity **theo feature**, với override **theo race/series** nếu cần.

```
adminConfig/dataLogConfig:
  features:
    "race.field_updated":     { enabled: true,  level: "full"    }
    "race.field_resolved":    { enabled: true,  level: "full"    }
    "race.gpx_imported":      { enabled: true,  level: "full"    }
    "race.checkpoints_written":{ enabled: true, level: "summary" }
    "race.gear_updated":      { enabled: true,  level: "summary" }
    "edition.duplicated":     { enabled: true,  level: "minimal" }
  overrides:
    "utmb_mb":                { level: "full" }   // log everything for UTMB
    "small_local_race":       { level: "minimal" }

  levels:
    full:    { logFrom: true, logTo: true, logNote: true, logBy: true }
    summary: { logFrom: false, logTo: true, logNote: true, logBy: true }
    minimal: { logFrom: false, logTo: false, logNote: false, logBy: true }
```

`appendDataLog` check config trước khi write — không cần thay đổi call sites.
Giải quyết vấn đề "tính năng mới không tự có dataLog" một cách system-level.

### 3.5 Milestone Templates (per-series)

Trả lời Q5: configurable per-series.

```
adminConfig/milestones:
  templates:
    utmb_world_series:
      - { phase: "race_book",    daysBeforeRace: 60,  priority: "high"   }
      - { phase: "gpx_track",    daysBeforeRace: 30,  priority: "high"   }
      - { phase: "gpx_complete", daysBeforeRace: 14,  priority: "medium" }
      - { type: "conflicts_resolved", daysBeforeRace: 7, priority: "critical" }
      - { type: "gear_confirmed",     daysBeforeRace: 3, priority: "high"   }
    vts_topas:
      - { phase: "race_book",    daysBeforeRace: 45,  priority: "high"   }
      - { phase: "gpx_track",    daysBeforeRace: 21,  priority: "medium" }
    default:
      - { phase: "race_book",    daysBeforeRace: 30,  priority: "medium" }
      - { phase: "gpx_track",    daysBeforeRace: 14,  priority: "medium" }
```

Dashboard tính `nextMilestone` bằng cách lookup series → template → find first incomplete phase.

---

## 4. ADDITIONAL CONFIG MANAGEMENT

Items bạn mention: "add country, series, UTMB service profiles..."
Hiện tại scattered trong Races tab. Config System gom lại:

```
Config System tabs:
├── General           — thresholds, language, maintenance
├── Milestones        — per-series templates
├── Dashboard         — widget visibility toggles (Added v0.4)
├── Permissions       — roles, staff (D4)
├── DataLog           — per-feature log config (D4)
├── Registry          — countries, continents, series (D4)
├── Import Profiles   — EVENT_SERVICE_PROFILES (D5)
└── Affiliate         — partner config, tracking (D4+)
```

---

## 5. IMPLEMENTATION PHASES

### Phase D3 ✅ COMPLETE — 2026-05-30
- [x] `adminSummary/raceHealth` Cloud Function trigger (`rebuildRaceHealth` onDocumentWritten)
- [x] `adminSummary/recentActivity` ring buffer, client-side append
- [x] Dashboard MVP: Race Health table + Milestone Alerts (`AdminDashboardTab.jsx`)
- [x] Config System MVP: General + Milestones tabs (`AdminConfigTab.jsx`)
- [x] `adminSummary` + `adminConfig` Firestore collections deployed
- [x] `firestore.rules` updated with adminSummary + adminConfig blocks
- [x] `adminSummaryDb.js` — 2-doc read pattern for Dashboard

### Phase D3 (continued) ✅ COMPLETE — 2026-05-31
- [x] Dashboard v2 Full Redesign — 11 configurable widgets (`AdminDashboardTab.jsx` v2.0)
- [x] `adminConfig/dashboardWidgets` — widget visibility config (Firestore-backed)
- [x] Config System: Dashboard tab — widget toggles UI
- [x] `rebuildRaceHealth` v2.7 — thêm `countryCode`, `checkpoints`, `cutoffs`, `gpxTrack` vào missingFields
- [x] `firestore.rules` — split adminSummary rule: raceHealth CF-only, recentActivity allow isAdmin()
- [x] `AdminApp.jsx` — display:none pattern (Dashboard + Races always mounted)
- [x] Click-to-navigate: Calendar → race, Milestone → race, Missing Data → filter table
- [x] Phase colors locked: Announced `#6C8EEF` · Race Book `#E0A24C` · GPX Track `#57C9BE` · GPX Complete `#9A7AE8`
- [x] `AdminSeedTab.jsx` — Admin Config card removed (moved to Config tab)

### Phase D4 🔄 ACTIVE — Config Tab sprint
- [ ] Config Tab — UI/UX full functionality (General, Milestones, Dashboard đã done)
- [ ] Config System: Permissions tab — role management UI, staff add/remove
- [ ] Config System: DataLog tab — per-feature log level config UI
- [ ] Config System: Registry tab — countries/continents/series management (move từ Races tab)
- [ ] Config System: Import Profiles tab — EVENT_SERVICE_PROFILES management
- [ ] Staff management UI

### Phase D5+ 🔲 FUTURE
- [x] Config System: Affiliate foundation tab — legal/partner gates, server-proxy policy, attribution defaults and partner-domain allowlist.
- [ ] Affiliate tracking + Dashboard affiliate panel (`adminSummary/affiliateStats`)
- [ ] Affiliate tracking CF proxy (accurate, bypasses ad blockers)
- [ ] Multi-language admin support

---

## 6. NON-NEGOTIABLE RULES (additions)

18. Every write to race doc must call appendDataLog — no exception.
    New admin features without dataLog entry = incomplete implementation.

19. Dashboard reads maximum 2–3 Firestore docs regardless of race count.
    Never query raw race sub-collections from Dashboard directly.

20. Config is Firestore-persistent — never session-only, never hardcoded.

21. Permissions enforced server-side (Firestore rules) AND client-side (UI).
    Client-side is UX, server-side is security.

---

## 7. DECISIONS LOCKED — 2026-05-30

1. **adminSummary rebuild strategy: FULL REBUILD**
   Cloud Function `onWrite` on `raceEvents/.../races/{raceId}` → rebuild entire
   `adminSummary/raceHealth` array. ~300 races × minimal fields = ~50ms, ~15KB doc.
   Simple, correct, no partial-update race conditions.

2. **recentActivity ring buffer: 50 ENTRIES**
   `adminSummary/recentActivity.entries[]` capped at 50.
   ~5KB per load. Rotate: shift oldest when > 50.
   Appended client-side from `appendDataLog` (non-blocking).

3. **Config System UI: SEPARATE TAB in Admin topbar**
   Ngang hàng RACES · GEAR REGISTRY · USERS · IMPORT · SEED.
   New tab: CONFIG (gear/settings icon).
   Sub-tabs: General · Permissions · DataLog · Milestones · Registry · Import Profiles.

4. **Affiliate tracking: CLIENT-SIDE, migrate D5+**
   D3–D4: redirect via client-side URL with UTM params + Firestore click log.
   D5+: Cloud Function proxy for accurate tracking (bypasses ad blockers).

5. **Dashboard widgets: CONFIGURABLE, never hardcoded — 2026-05-31**
   Widget visibility stored in `adminConfig/dashboardWidgets`.
   Admin toggle từ Config → Dashboard tab.
   New widgets ship disabled by default until data is ready.

6. **display:none over conditional render for stateful tabs — 2026-05-31**
   AdminDashboardTab + AdminRacesTab always mounted.
   Conditional render gây unmount → mất state → jumpToRace race condition.
   Trade-off: slightly more memory, but correct navigation behavior.

---

## 8. CURRENT RECONCILIATION -- 2026-07-10

Functional Admin Config baseline is implemented for General, Milestones, Dashboard,
Integrations, Permissions, DataLog, Registry, structured Import Profiles and the
Affiliate foundation surface. Affiliate tracking itself remains future work and must
use a server-side proxy after legal/partner approval.
Admin Config UI polish is standardized against the Registry/Data Utilities/Affiliate
baseline with shared tab intro cards, status pills, compact metrics and consistent
content rails. Remaining Admin work is future affiliate/admin surfaces.
