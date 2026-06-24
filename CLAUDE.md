# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**ZenX Ultra** — Intelligence for Endurance
A race-aware training platform for ultra trail runners, built with React + Vite + Firebase.

- **Type**: Full-stack web application (SPA + Cloud Functions)
- **Frontend**: React 18 + Vite + Framer Motion
- **Backend**: Firebase (Firestore + Cloud Functions)
- **Language**: JavaScript (no TypeScript)
- **Deployment**: Firebase Hosting + Cloud Functions (asia-southeast1)

## Commands

### Development
- `npm run dev` — Start dev server (http://localhost:5173)
- `npm run build` — Production build (outputs to `dist/`)
- `npm run preview` — Preview production build locally

### Cloud Functions
Located in `functions/` directory:
- `npm install` (from `functions/`) — Install function dependencies
- Functions deploy via Firebase CLI (requires `firebase-admin` ^12.0.0, `firebase-functions` ^6.0.0)

### Environment
- Copy `.env` for Firebase credentials (already in repo, configured for `zenx-ultra` project)
- Dev server: `http://localhost:5173` and `http://localhost:3000` are CORS-allowed
- Production: `https://zenx-ultra.web.app` and `https://zenx.asia`

## Architecture

### High-Level Structure

```
src/
├── main.jsx                    ← Entry point (React DOM root)
├── App.jsx                     ← Root router logic (auth check, layout dispatch)
├── firebase.js                 ← Firebase SDK initialization
├── components/                 ← Reusable UI primitives + page layouts
│   ├── ui/                    ← Design system (ScoreBar, LifecycleRing, SaveButton, etc.)
│   ├── Login.jsx              ← Auth entry page
│   └── RaceOutcomePanel.jsx
├── pages/                     ← Main dashboard + feature pages
│   ├── Dashboard.jsx          ← Root hub (nav tabs: overview, training, race, coach, gear, profile)
│   ├── TrainingPage.jsx       ← Weekly load + session history
│   ├── RacePage.jsx           ← Race registration, RSI, prediction, fueling
│   ├── CoachPage.jsx          ← Claude-powered coaching via Cloud Functions
│   ├── GearPage.jsx           ← Gear registry + race loadout planning
│   ├── ChecklistPage.jsx      ← Pre-race checklists
│   └── admin/                 ← Admin-only tools (role: "admin" required)
│       ├── AdminApp.jsx           ← ACTIVE root admin layout (Topo Atlas) — entry point, NOT AdminPage.jsx
│       ├── AdminPage.jsx          ← ORPHANED — superseded by AdminApp.jsx, do not use
│       ├── AdminRacesTab.jsx      ← Race registry CRUD (continent/country/series/event/edition/race)
│       ├── AdminGearTab.jsx       ← Gear item registry CRUD (Firestore-backed, drawer-based)
│       ├── AdminUsersTab.jsx      ← Active — user list + role toggle (dark theme)
│       ├── AdminImportTab.jsx     ← AI-powered import (text/image → ZenX schema via Claude vision)
│       ├── AdminSeedTab.jsx       ← Browser-based seed runner with progress callback
│       ├── AdminDashboardTab.jsx  ← v2.1: 11 widgets, aggregate-backed, dynamic Gear Registry chart
│       ├── AdminConfigTab.jsx     ← v2.1: General, Milestones, Dashboard, dirty guard, reset, validation
│       ├── QualificationEditor.jsx ← Active — add/remove qualifications per race
│       └── adminTokens.js         ← Topo Atlas dark design tokens — ACTIVE
├── lib/
│   ├── db/                    ← Firestore CRUD operations (one file per domain)
│   │   ├── adminDb.js         ← Admin CRUD + appendDataLog (all race writes)
│   │   ├── adminSummaryDb.js  ← adminSummary reads/writes (2-doc Dashboard pattern)
│   │   ├── raceRegistryDb.js  ← Race registry queries + getRegistryRace
│   │   └── userRaceDb.js      ← v3.0: loadRaceWithCheckpoints + builder helpers
│   ├── engines/               ← Business logic — pure functions, no Firestore ops
│   ├── i18n/                  ← Translations (vi, en) + LangProvider context
│   └── utils.js               ← Shared helpers (getWeekId, normalizeScore, clamp, etc.)
└── services/
    └── zenxUltraService.js    ← Legacy service layer (mirrors db/ functions)

functions/
├── index.js                   ← Cloud Functions (askCoach, generatePlan, getWeather, extractRaceData)
└── package.json
```

### Data Flow & Key Patterns

#### Authentication & User Onboarding
- `App.jsx` watches `onAuthStateChanged()` → sets `user` state
- `ensureUserDoc()` creates base user record on first login
- User redirected to Dashboard if authenticated, Login if not
- Admin route (`/admin`) checks `role === "admin"` via `useAdminGuard()` hook

#### Race Intelligence Pipeline
1. **User inputs race structure** (distance, elevation, cutoff time, checkpoint details)
2. **RSI (Race Severity Index) computed** via `computeRSI(structure, environment)`
   - Scores: distance, vertical gain, technicality, cutoff pressure, weather exposure
   - Used to estimate race difficulty on 0-100 scale
3. **Athlete features resolved** via `computeAthleteFeatures(profile)`
   - Adaptation capacity, fatigue tolerance, injury risk, foot morphology fit
4. **Weekly signals aggregated** via `getRecentWeeklySignals()` + `computeWeeklyFeatures()`
   - Readiness, load density, fatigue state over last 8 weeks
5. **Prediction generated** via `computePrediction(athleteFeatures, weeklyFeatures, rsi, envFeatures)`
   - Estimated finish time, DNF risk score, pace recommendations
6. **Fueling plan calculated** via `computeFuelingPlan()`
   - Caloric needs, gel vs. real food split, CP strategy
7. **Results saved** to `/users/{uid}/races/{raceId}` with `_rsi`, `_prediction`, `_fueling` metadata

#### Coaching Intelligence
- `CoachPage` calls Cloud Function `askCoach()` with claude-sonnet-4-5
- System prompt includes: athlete profile, race context, weekly signals, RSI
- Streaming response (not yet implemented in UI, but endpoint ready)

#### Weather Integration
- `RacePage` calls `getWeather()` Cloud Function
- Queries OpenWeather API using race city + date
- Returns min/max temps, humidity, wind for race day planning

#### Multi-Language Support
- `LangProvider` context (vi, en translations)
- Language preference synced to Firestore on user's first interaction
- Lazy-loaded translation JSON (doesn't block startup)

### Database Schema (Firestore)

**Public collections** (admin-managed):
- `/continents/{docId}` — Geographic data
- `/countries/{docId}` — Country metadata
- `/series/{docId}` — Race series (UTMB, VTS, URS, etc.)
- `/raceEvents/{eventId}` — Immutable brand (nameShort, nameLong, countryCode, location)
- `/raceEvents/{eventId}/editions/{editionId}` — Annual instance (organizer, website, status)
- `/raceEvents/{eventId}/editions/{editionId}/races/{raceId}` — Individual race (distanceKm, elevationGain, cutoff, gear, qualifications)
- `/raceEvents/{eventId}/editions/{editionId}/races/{raceId}/checkpoints/{cpId}` — CP data (cutoff times, services, coordinates)

**User collections** (auth-required):
- `/users/{uid}` — Base user doc (email, displayName, preferences, role, products)
- `/users/{uid}/ultraProfile/data` — Athlete profile (physiology, experience, injuries, gut profile, qualifications)
- `/users/{uid}/trainingSessions/{sessionId}` — Training logs (GPX, HR, pace data)
- `/users/{uid}/weeklySignals/{weekId}` — Aggregated weekly metrics (load, readiness, fatigue)
- `/users/{uid}/races/{raceId}` — User's race entries (eventId, editionId, raceId, _snapshot, environment, _rsi, _prediction, _fueling, status, outcome)

**Admin collections** (admin-only):
- `/adminSummary/raceHealth` — aggregated race health (rebuilt by CF on every race write)
- `/adminSummary/recentActivity` — ring buffer 50 entries (appended client-side by appendDataLog)
- `/adminConfig/system` — global system settings (language, conflict thresholds)
- `/adminConfig/milestones` — per-series milestone templates
- `/adminConfig/dashboardWidgets` — widget visibility config for Admin Dashboard

**Firestore Rules**: Admin can write to public collections. Users own their data (read/write own docs).
`adminSummary/raceHealth` is CF-only write. `adminSummary/recentActivity` allows isAdmin() write.
See `firestore.rules` for exact ACLs.

### Key Engines

**raceEngine.js**
- `computeRSI()` — Race Severity Index (distance, vertical, technicality, cutoff pressure, weather)
- `classifyCutoffStructure()` — Categorize cutoff difficulty
- Checkpoint-level cutoff pressure computation

**athleteEngine.js**
- `computeAthleteFeatures()` — Derives scalar scores from profile (BMI, training age, ultra count, level, injuries, foot morphology)
- Used upstream by prediction + fueling engines

**predictionEngine.js**
- `computePrediction()` — Estimated finish time, DNF risk, pace requirements per checkpoint
- `estimatePace()` — Trail ultra pace model (base + vertical penalty + fitness mod + RSI mod)

**fuelingEngine.js**
- `resolveFuelingProfile()` — Hierarchy-based gel ratio (race history → user preference → physiology → default)
- `computeFuelingPlan()` — Caloric needs + CP strategy
- `computeCarriedFoodList()` — Specific food items for carry capacity planning

**qualificationSystems.js**
- `getQualBadges()` — UTMB, ITRA, ATM, TOR, WTM, VTS, URS badge display
- `aggregateAthleteQuals()` — Counts qualifications by system
- Color mapping per UTMB category (20K, 50K, 100K, 100M)

**qualificationBodies.js**
- Master registry: UTMB, ITRA, VTS, URS, AIM
- `getQualificationBody()`, `getAllQualificationBodies()`, `formatQualificationLabel()`
- Extendable: add new body = add 1 entry, no schema change

**environmentEngine.js**
- `computeEnvFeatures()` — Weather impact on performance (temp, humidity, wind)
- `parseOpenWeatherCurrent()` / `parseOpenWeatherForecast()` — API response parsing

**gearItemRegistry.js**
- ~36 gear items with identity, checklist logic, and products[] (seeded to Firestore gearItems collection)
- products[]: brand, model, priceVnd, affiliateUrl, partnerId

**seedRaces.js**
- `runSeedV3(db, logCallback)` — Seed race registry to Firestore
- `getSeedSummary()` — Stats for AdminSeedTab display

**gpxParser.js**
- Parse GPX track file (haversine cumulative distance, D+ with MIN_ELEV_GAIN_THRESHOLD=5m)
- Parse GPX stations file (extract waypoints for checkpoint coordinates)

### Design System

**Colors** (defined in `src/components/ui/index.js`):
- Background: `#080C14` (dark navy)
- Surface: `#1E2535` (slightly lighter)
- Accent: `#00C896` (teal — discipline)
- Warning: `#EF9F27`, Danger: `#E05555`, Purple: `#8B6FD4`, Indigo: `#6C7EF0`
- Text: primary `#E8F2EE`, body `#C8DED8`, label `#A0BEB6`, dim `#7FA898`

**Admin Design System** (Topo Atlas — dark trail, defined in `adminTokens.js`):
- Background: `#0A0E12`, Surface: `#111822`, Border: `#1E2D42`
- Primary CTA: `#E27D60` (sunset), Accent: `#F4B860` (gold), Success: `#4FB3A9` (teal)
- Font display: Space Grotesk 700, Body: IBM Plex Sans, Mono: JetBrains Mono

**Fonts** (user-facing):
- Display headlines: Noto Serif Display
- UI/data: DM Mono (monospace)
- Loaded from Google Fonts (`src/index.css`)

**Reusable Components** (`src/components/ui/`):
- `ScoreBar` — Animated progress bar (0-100 scale), hint + invert props
- `LifecycleRing` — SVG circular progress indicator
- `SaveButton` — motion.button with whileTap/whileHover, minHeight 48px
- `ErrorBanner` — 12px, ⚠ prefix, borderRadius 8
- `SectionLabel` — 11px uppercase default, group/panel variants
- `ToggleChip`, `OptionGrid` — Form controls
- `TabBar` — Tab navigation
- `Badge` — Label badges

**Animations** via Framer Motion:
- Fade-in/scale on page load
- Smooth transitions on metric updates
- No heavy animations (performance first)

### Admin System

Admin users have `role === "admin"` in `/users/{uid}`.
Bootstrap: Firebase Console → users/{uid} → set `role: "admin"` manually on first setup.

**Admin UI flow** (AdminPage.jsx → tab routing):
- `AdminRacesTab` — Full CRUD for continent/country/series/event/edition/race/checkpoint hierarchy. Race Drawer (slide-in panel). ElevationProfile sparkline. QualificationEditor integrated.
- `AdminGearTab` — Read-only gearItemRegistry viewer
- `AdminUsersTab` — User list + role toggle
- `AdminImportTab` — AI-powered import pipeline (3 modes: text paste / image upload → Claude vision → ZenX schema preview → Firestore write)
- `AdminSeedTab` — Browser-based seed runner with progress callback
- `QualificationEditor` — Add/remove qualifications per race (UTMB stones, ITRA points, VTS/URS/AIM membership)

**extractRaceData Cloud Function** — Claude Sonnet vision parses race book images → ZenX JSON schema.

### Cloud Functions (functions/index.js)

**Node 20 runtime**, deployed to `asia-southeast1`.

1. **askCoach** — POST `/askCoach` — Proxies to claude-sonnet-4-5. Body: `{ messages, system, max_tokens }`
2. **generatePlan** — POST `/generatePlan` — Extended generation for training plans. Body: `{ system, messages, max_tokens }`
3. **getWeather** — GET `/getWeather?city=<city>&raceDate=<YYYY-MM-DD>` — OpenWeather 5-day forecast
4. **extractRaceData** — POST `/extractRaceData` — Claude vision parse race book image → ZenX JSON
5. **rebuildRaceHealth** — onDocumentWritten trigger on `raceEvents/.../races/{raceId}` → rebuilds `adminSummary/raceHealth` (full rebuild, ~300 races max)
6. **generatePostRacePlan** — POST `/generatePostRacePlan` — AI post-race re-planning
7. **appendRecentActivity** — HTTP CF, Firebase ID token + admin role required — appends to recentActivity ring buffer
8. **rebuildDashboardAggregates** — aggregates userStats, gearRegistry stats for Dashboard widgets

All require secrets: `ANTHROPIC_API_KEY`, `OPENWEATHER_API_KEY` (set via Firebase secrets, never in client code).

CORS allowed origins: `https://zenx-ultra.web.app`, `https://zenx.asia`, `http://localhost:5173`, `http://localhost:3000`.

## Development Notes

### Adding a New Engine
1. Create `src/lib/engines/newEngine.js`
2. Export pure functions (deterministic, no side effects, no Firestore ops)
3. Import shared utils (`clamp`, `toNum`) from `src/lib/utils.js`
4. Write JSDoc comments for public functions
5. Import in pages/components where needed

### Adding a New Page
1. Create `src/pages/NewPage.jsx`
2. Import in `Dashboard.jsx` nav items
3. Use `useLang()` for translations
4. Import DB functions from `src/lib/db/`
5. Follow tab layout pattern (SectionLabel, ScoreBar, SaveButton)

### Translations
- Edit `src/lib/i18n/vi.js` and `src/lib/i18n/en.js`
- Access via `const { t } = useLang()`

### Firestore Operations
- All CRUD in `src/lib/db/` files (one per domain: userDb, profileDb, userRaceDb, trainingDb, etc.)
- Use `serverTimestamp()` for `createdAt`, `updatedAt`
- User data always under `/users/{uid}/...` (enforced by rules)

### Common Pitfalls
- **Firestore latency**: Always handle async/await in useEffect; store state separately from Firestore
- **Auth context**: User may be `undefined` (loading), `null` (logged out), or authenticated object
- **RSI computation**: Requires both `structure` (race data) and `environment` (weather) objects
- **Prediction accuracy**: Only as good as athlete's weekly signal data; DNF risk assumes 8+ weeks history
- **API keys**: Never in client code — always via Cloud Function secrets
- **Admin tokens**: `adminTokens.js` uses Topo Atlas dark palette — do not mix with user-facing design tokens
- **AdminApp.jsx is the real entry point**, not AdminPage.jsx — architecture drift, do not use AdminPage.jsx
- **display:none pattern**: AdminDashboardTab + AdminRacesTab always mounted — never use conditional render for these tabs (causes jumpToRace race condition)
- **appendDataLog**: every write to race doc must call this — no exception, or Activity Stream will be incomplete
- **adminSummary/raceHealth**: CF-only write — never write from client, use appendActivityEntry for recentActivity only
- **appendRecentActivity**: secured via Firebase ID token + admin role check — not open endpoint
- **Config tab dirty guard**: AdminConfigTab has unsaved changes detection — do not navigate away without saving

---

## 5. ABOUT THE FOUNDER & HOW TO WORK

The Founder is not a developer but is the architect of this entire system.
Every engine, schema, and principle in ZenX exists for a specific architectural reason — nothing is arbitrary.

**When receiving a SPRINT_BRIEF:**
- Execute exactly as briefed — do not "improve" based on your own judgment
- If you see a problem or conflict → report it, do not self-fix
- If the brief is unclear → ask once before starting, never mid-sprint

**When encountering an architectural decision outside the brief:**
STOP. Report immediately. Wait for instruction. Do not self-decide even if it seems obvious.

---

## 6. PRE-SPRINT RITUAL — MANDATORY

Read in this order:
1. `ZENX_CANONICAL_ROADMAP.md` — understand the full picture
2. `PROGRESS_CLAUDE.md` — know what has been done
3. `SPRINT_BRIEF.md` — know what needs to be done

Then confirm by summarizing:
- What this sprint accomplishes
- Which files will change
- Most critical constraints
- Definition of done

Wait for Founder confirmation → begin implementation.

---

## 7. PROBLEM-HANDLING

| Situation | Action |
|-----------|--------|
| Build error | Self-fix, no need to ask |
| Bug discovered | Self-fix, log in report |
| Logic conflict | Prioritize schema v3.0 and ROADMAP |
| Uncertain about implementation | Choose the approach most aligned with ROADMAP, note in report |
| Architectural decision outside brief | STOP, report immediately, wait |

---

## 8. CODE QUALITY — NON-NEGOTIABLE

```
No placeholders
No TODO in deployed code
No forgotten console.log
No redundant comments like "// this is for..."
No dead code
No API keys in client code
Engine logic never in UI components
Firestore ops never in engines
Build must pass before deploy
```

Code must be clean as if a senior engineer will review it today.

---

## 9. SCALE & FUTURE

ZenX Ultra is one domain in the ZenX ecosystem:

```
ZenX Core
  ↓
ZenX Ultra    ZenX Trade    [future domains]
```

Signal Engine, Behavior Engine, Prediction Engine will be reused for ZenX Trade and other verticals.

**Every engine must be written as a standalone module:**
- Do not hardcode ultra running assumptions into engine core logic
- Input/output must be generic enough for other domains
- UI layer may change — engine logic must be durable

---

## 10. POST-SPRINT — MANDATORY

Append to `PROGRESS_CLAUDE.md` using this exact format:

```markdown
[Sprint · Sprint Name] — DONE YYYY-MM-DD

## What was done
- File A: what changed, why
- File B: what changed, why

## Bugs encountered and fixed
- Bug: description → Fix: solution

## Decisions made during implementation
- Decision → choice made → reasoning

## Notes for next sprint
- What the next sprint needs to know before starting
```

**Rules for writing PROGRESS:**
- No vague summaries
- Someone reading this 6 months later must understand WHY, not just WHAT
- Append only — never delete or edit existing entries
- Do not end the session without completing this

---

## 11. ZENX PHILOSOPHY APPLIED TO CODE

**Stillness in Motion:**
Complex logic inside, simple interface outside.
Users don't need to know how many engines are running.

**System over Emotion:**
Do not refactor because something "feels cleaner."
Do not add features because they seem "cool."
Only change when there is a clear architectural reason in the ROADMAP.

**Measure → Model → Predict → Optimize → Adapt:**
This is not just a product philosophy —
it is the approach to every technical problem.
Understand the problem first, model the solution, predict the impact,
optimize the implementation, adapt if results differ from expectations.

**Explainability is a core value:**
No black boxes — in AI or in code.
Every output must be traceable to its input and the logic that produced it.

---

*Maintained by: Founder — Ha Thanh Phong*
*Last updated: 2026-05-31 — D3 complete, D4 Config Tab sprint active*
*Do not modify without Founder approval*