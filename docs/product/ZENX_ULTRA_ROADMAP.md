# ZENX ULTRA — CANONICAL ROADMAP
## Version: v1.0 | Status: Active | Last updated: 2026-05-17

---

## PROJECT IDENTITY

**Product:** ZenX Ultra — Intelligence for Endurance  
**Tagline:** Bền bỉ để Chinh phục  
**Philosophy:** System over Emotion · Stillness in Motion  
**URL:** https://zenx-ultra.web.app  
**GitHub:** https://github.com/hatphong-code/zenx-ultra  
**Firebase:** zenx-ultra (Blaze plan)  
**Stack:** React + Vite + Firebase + Framer Motion + Anthropic Claude

---

## CURRENT STATE — Phase D1 ✓ COMPLETE

### Infrastructure ✓
- Firebase project: zenx-ultra (Blaze)
- Domain: zenx-ultra.web.app
- GitHub: hatphong-code/zenx-ultra
- Firebase Auth: Google + Email
- Firestore: active
- Cloud Functions: deployed (asia-southeast1)
- Anthropic API: integrated via Cloud Function proxy

### Codebase Structure ✓
```
src/
├── lib/
│   ├── engines/          ← Pure intelligence functions
│   │   ├── athleteEngine.js
│   │   ├── signalEngine.js
│   │   ├── raceEngine.js
│   │   ├── predictionEngine.js
│   │   └── gearEngine.js
│   ├── db/               ← Firestore operations
│   │   ├── userDb.js
│   │   ├── profileDb.js
│   │   ├── trainingDb.js
│   │   ├── raceDb.js
│   │   └── gearDb.js
│   ├── i18n/             ← VI/EN strings
│   │   ├── index.jsx
│   │   ├── vi.js
│   │   └── en.js
│   └── utils.js
├── components/ui/        ← Reusable components
│   ├── ScoreBar.jsx
│   ├── LifecycleRing.jsx
│   ├── SectionLabel.jsx
│   ├── LangToggle.jsx
│   ├── ErrorBanner.jsx
│   └── SaveButton.jsx
├── pages/
│   ├── Dashboard.jsx     ← Shell + Overview + Profile
│   ├── TrainingPage.jsx  ← Signal Engine UI
│   ├── RacePage.jsx      ← RSI + Prediction UI
│   ├── GearPage.jsx      ← Shoes + Trail Poles UI
│   └── CoachPage.jsx     ← AI Coach UI
functions/
└── index.js              ← Cloud Function: askCoach proxy
```

### Engines Built ✓
| Engine | Version | Status |
|--------|---------|--------|
| Athlete Profile Engine | v1.0 | ✓ Active |
| Training Signal Engine | v1.0 | ✓ Active |
| Race Model Engine (RSI) | v1.0 | ✓ Active |
| Prediction Engine | v1.0 | ✓ Rule-based |
| Gear Engine — Shoes | v1.1 | ✓ Active |
| Gear Engine — Trail Poles | v1.0 | ✓ Active |
| Scoring Engine | v1.0 | ✓ Primitive |
| AI Coach Engine | v1.0 | ⚠ Needs API key update |

### Firestore Collections ✓
```
users/{uid}                    ← User doc
users/{uid}/ultraProfile/data  ← Athlete profile + features
users/{uid}/trainingSessions   ← Individual sessions
users/{uid}/weeklySignals      ← Weekly aggregated signals
users/{uid}/races              ← Race entries + RSI
users/{uid}/predictions        ← Immutable prediction snapshots
users/{uid}/shoes              ← Shoe lifecycle
users/{uid}/poles              ← Trail pole lifecycle
users/{uid}/coachPlans         ← AI Coach plan history
```

### Features Live ✓
- Login (Google Auth)
- Athlete Profile onboarding (4 steps)
- Weekly Signal logging + live preview
- Session logging
- RSI Calculator (Race Severity Index v1.0)
- Finish Probability Prediction v1.0
- Race management
- Shoe lifecycle tracking
- Trail Pole lifecycle tracking
- AI Coach (Claude Sonnet 4) — pending API key
- i18n VI / EN toggle
- ZenX Carbon Pro dark theme
- Mobile-first responsive

---

## PHASE D2 — Intelligence Expansion

### P1 · AI Coach API Key Fix
**Status:** Blocked — needs new Anthropic API key  
**Effort:** 5 minutes  
**Action:**
```powershell
firebase functions:secrets:set ANTHROPIC_API_KEY
firebase deploy --only functions
```
**Unblocks:** Full AI Coach functionality

---

### P2 · Environment Engine
**Status:** Not started  
**Priority:** High — improves Prediction accuracy  
**Dependencies:** OpenWeather API key (free tier)

**What it does:**
- Fetch race-day weather forecast via OpenWeather API
- Compute thermal stress index, humidity load, hydration multiplier
- Feed into Prediction Engine → more accurate finish probability

**Implementation plan:**
- Add `environmentEngine.js` to `lib/engines/`
- Add `environmentDb.js` to `lib/db/`
- Add weather fetch Cloud Function (avoid CORS)
- Add weather panel to RacePage
- Wire env features into `computePrediction()`

**New Firestore collection:**
```
users/{uid}/environmentSnapshots/{raceId}
```

**New features in UI:**
- Weather card in Race → RSI Calc tab
- Thermal stress bar in RSI breakdown
- Hydration demand indicator

---

### P3 · Behavior Engine — Overtraining Detection
**Status:** Not started  
**Priority:** Medium — needs 3-4 weeks of real user data first  
**Dependencies:** weeklySignals history (min 3 weeks)

**What it does:**
- Analyze 4-6 week training trend
- Detect: load spike, recovery neglect, compliance drop, fatigue accumulation
- Output: overtraining risk score (0-100), alert signals
- Feed into: Dashboard warnings, AI Coach context

**Intelligence signals to track:**
```
load_spike_index          ← sudden weekly km increase > 15%
recovery_neglect_score    ← consecutive high-load weeks
compliance_trend          ← session count dropping vs plan
fatigue_accumulation      ← overallWeeklyReadiness declining
hrv_trend (future)        ← when device integration available
```

**Implementation plan:**
- Add `behaviorEngine.js` to `lib/engines/`
- Reads last 6 weeklySignals, computes trend
- Add BehaviorPanel to Dashboard Overview
- Alert banner when overtraining risk > 70

---

### P4 · Season Engine
**Status:** Not started  
**Priority:** Medium — needs 2+ races registered  
**Dependencies:** races collection with 2+ entries

**What it does:**
- Race calendar visualization
- Stack collision detection (RSI gap analysis between races)
- Peak alignment windows
- Recovery spacing validation
- Season risk score

**Key intelligence:**
```
stack_collision_risk     ← gap < 4 weeks between high-RSI races
peak_alignment_score     ← training peaks align with A-race
recovery_spacing         ← adequate recovery between races
season_rsi_total         ← cumulative season difficulty
```

**Implementation plan:**
- Add `seasonEngine.js` to `lib/engines/`
- Add `seasonDb.js` to `lib/db/`
- New SeasonPage or tab in RacePage
- Calendar view with RSI color coding
- Collision warnings

**New Firestore collection:**
```
users/{uid}/seasons/{seasonId}
```

---

### P5 · i18n — Wire Complete
**Status:** Infrastructure done, partial wiring  
**Priority:** Low — do after features stable  
**Effort:** ~2-3 hours

**Remaining work:**
- Wire Login.jsx (hardcoded strings)
- Wire remaining hardcoded text in RacePage, GearPage
- Add language to user preferences in Firestore
- Sync lang preference across devices

---

### P6 · Garmin / Strava Integration
**Status:** Not started  
**Priority:** Low — manual entry sufficient for now  
**Dependencies:** OAuth setup, API credentials

**What it does:**
- Auto-import training sessions from Garmin Connect / Strava
- Auto-populate weekly signals
- GPX route analysis for terrain detection

**Implementation plan:**
- OAuth flow via Cloud Function
- Map Garmin/Strava activity fields to ZenX session schema
- Deduplication logic

---

## PHASE D3 — Platform Expansion

### ZenX Trade — Rebrand
**Status:** Exists as hptrading-mylife.web.app  
**Action needed:**
- Create Firebase project: `zenx-trade`
- Create GitHub repo: `zenx-trade`
- Rebrand HTML monolith: header, colors, ZenX logo
- Deploy to zenx-trade.web.app

**Architecture:** Keep HTML monolith, host separately.  
React rewrite only when bandwidth allows.

---

### ZenX Core — Shared Package Extraction
**Status:** Planned (post D2)  
**When:** After Ultra + Trade both have mature engines

**What to extract:**
- `packages/core/` ← engine abstractions, event contracts
- `packages/ui/` ← shared design tokens, components
- `packages/auth/` ← shared Firebase auth
- Monorepo with Turborepo or nx

---

### Cross-product Behavior Signal
**Status:** Planned (D3+)  
**What:** Physical energy from Ultra feeds trading performance in Trade  
**Example:** Low recovery week → Trade alerts "high emotional risk period"

---

## PHASE D4 — Intelligence Maturity

### Prediction Engine v2.0
- Probabilistic finish probability (Monte Carlo)
- Historical dropout dataset integration
- Terrain-response modeling

### AI Coach v2.0
- Proactive weekly plan generation (not just Q&A)
- Adaptive plan adjustment based on signal changes
- Race execution strategy generator
- Fueling protocol builder

### ML Pipeline (future)
- Feature store with derived intelligence primitives
- Model drift detection
- A/B testing for rule vs ML predictions

---

## NON-NEGOTIABLE ARCHITECTURE RULES

1. **Engine logic never in UI** — all compute in `lib/engines/`
2. **Firestore ops never in engines** — engines are pure functions
3. **API keys never in client code** — always via Cloud Function
4. **Every async has try/catch** — no silent failures
5. **Error messages must be specific** — not generic "something went wrong"
6. **AI never bypasses deterministic engines** — AI explains, engines decide
7. **Every prediction is a snapshot** — immutable, traceable, reproducible

---

## DEPLOYMENT COMMANDS

```powershell
# Frontend only
npm run build && firebase deploy --only hosting

# Functions only
firebase deploy --only functions

# Firestore rules only
firebase deploy --only firestore:rules

# Everything
npm run build && firebase deploy

# Update API key
firebase functions:secrets:set ANTHROPIC_API_KEY
firebase deploy --only functions
```

---

## KNOWN ISSUES

| Issue | Status | Fix |
|-------|--------|-----|
| AI Coach invalid API key | Open | Update ANTHROPIC_API_KEY secret |
| i18n incomplete wiring | Open | P5 backlog |
| No data validation on profile inputs | Open | Add min/max checks |
| No offline support | Backlog | PWA + Firestore offline |
| No push notifications | Backlog | FCM integration |

---

## SUCCESS METRICS (per ZenX philosophy)

All metrics must be **measurable** — "if you can't measure it, it doesn't belong to ZenX."

| Metric | Target | How to measure |
|--------|--------|----------------|
| Profile completion rate | > 80% of signups | Firestore: onboardingCompleted |
| Weekly signal logging | ≥ 1x/week per active user | weeklySignals count |
| AI Coach sessions | ≥ 2x/week per active user | coachPlans count |
| Prediction accuracy | < 15% error on finish time | Race results vs prediction |
| Gear replacement compliance | Track post-alert behavior | shoe/pole replacement timing |
