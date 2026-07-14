# ZENX ULTRA — VERSION HISTORY
## Classification: Append-only · Do not modify past entries

---

## v1.0 — 2026-03 (est.)
**Readiness modeling core**

Modules introduced:
- `ZX-CORE-001` Readiness Score Engine — baseline athlete preparedness từ weekly training load signals

---

## v1.1
**Fatigue awareness modeling**

Modules introduced:
- `ZX-CORE-002` Fatigue Detection Engine — early signs of overtraining risk và fatigue accumulation

---

## v1.2
**Training load spike protection**

Modules introduced:
- `ZX-CORE-003` Load Spike Detection Engine — sudden training volume increases, injury risk reduction

---

## v1.3
**Training consistency intelligence**

Modules introduced:
- `ZX-CORE-004` Training Consistency Engine — longitudinal stability of training behavior

---

## v1.4
**Foot durability modeling**

Modules introduced:
- `ZX-CORE-005` Foot Durability Index — structural readiness of lower extremities for ultra-distance

---

## v1.5 — 2026-04-27
**Architecture milestone · Presentation Engine + Documentation System**

Architecture baseline locked. Prediction-platform architecture formalized.

New engine layers:
- Athlete Profile Engine Layer
- Race History Engine Layer
- Prediction Versioning Engine Layer
- Environment Engine Layer
- Data Intelligence Engine Layer
- Documentation Engine Layer

Modules introduced:
- `ZX-PRESENTATION-001` PanelCard Component
- `ZX-PRESENTATION-002` SectionBlock Component
- `ZX-PRESENTATION-003` FormInputBlock Component
- `ZX-PRESENTATION-004` ContextModeSelector Component
- `ZX-DOC-001` Module Registry Engine
- `ZX-DOC-002` Task Board Engine
- `ZX-DOC-003` Project Status Engine
- `ZX-DOC-004` ADR Registry Engine

---

## v2.0 / D1 — 2026-05-09
**ZenX Rebrand · Canonical Architecture · Full Engine Stack Deployed**

Platform renamed: Ultra Training Intelligence Platform → **ZenX Ultra**.
Module ID prefix: `UTI-` → `ZX-`

Full stack deployed to production:

Engines live:
- Athlete Profile Engine v1.0
- Training Signal Engine v1.0
- Race Model Engine (RSI) v1.0
- Prediction Engine v1.0 (rule-based)
- Gear Engine — Shoes v1.1
- Gear Engine — Trail Poles v1.0
- Scoring Engine v1.0 (primitive)

Infrastructure live:
- Firebase Auth: Google + Email
- Firestore: all collections active
- Cloud Functions: asia-southeast1
- Anthropic API: Claude Sonnet via proxy

AI Coach Engine v1.0 integrated (Claude Sonnet 4).

Canonical documents created:
- `ZENX_CANONICAL_ROADMAP.md`
- `ZENX_CANONICAL_ARCHITECTURE.md`

---

## v2.1 / D2-P1 — 2026-05
**AI Coach API Key Fix**

- Anthropic API key rotated, version 6 active
- AI Coach fully operational

---

## v2.2 / D2-P2 — 2026-05
**Environment Engine**

New Cloud Function: `getWeather` (asia-southeast1)
OpenWeather API integrated.

Signals added:
```
temperature, humidity, rainCondition
thermalStressIndex, hydrationMultiplier
```

Wired into RSI Calculator và Prediction Engine.
New Firestore: `users/{uid}/environmentSnapshots/{raceId}`

---

## v2.3 / D2-P5 — 2026-05-20
**i18n Complete**

All pages fully wired với VI/EN toggle:
- Dashboard + Overview + Profile
- TrainingPage, RacePage, GearPage
- CoachPage

`vi.js` và `en.js` updated. Zero hardcoded strings.

---

## v5.0 / D5 UI Foundation + Profile/Race/Coach Polish — 2026-07-14

Implemented and deployed:

- Race campaign pre/post-race status semantics and Registered-first training focus.
- Coach/Training continuity across race cancellation, focus-race changes and race-distance changes.
- Coach plan generation load-baseline hardening: rolling 4-week baseline, meaningful low-volume consolidation and guarded feedback response.
- Strava support activities retained for display and support-load signals; Dashboard/Training History strength-focus update flow.
- Athlete Profile v2 as canonical Profile tab with declared/learned/effective layers and completeness guards.
- Admin Config baseline/polish across General, Milestones, Dashboard, Permissions, Integrations, DataLog, Registry, Import Profiles and Affiliate foundation.
- AI Admin Import evidence-bound race extraction and non-UTMB service-image checkpoint service merge.
- User-facing UI foundation: two-font token system, semantic primitives, `SectionLabel` rule/group hierarchy, inactive subtab contrast and strict design-token audit.

Deferred/blocked:

- PDF Export remains `DEFERRED`.
- Garmin/COROS/Suunto adapters remain `BLOCKED_EXTERNAL`.
- Behavior/Season/Prediction ML remain `BLOCKED_DATA`.
- Affiliate tracking/payment remain `PLANNED` pending legal/partner/payment decisions and server-side proxy.

---

## PLANNED

### v2.4 / D2-P3 — Behavior Engine
- Prerequisite: 3–4 tuần weeklySignals data
- Overtraining detection, behavior risk score

### v2.5 / D2-P4 — Season Engine
- Prerequisite: 2+ races registered
- Multi-race conflict detection, season periodization

### v3.x / D3 — Platform Expansion
- ZenX Trade rebrand
- ZenX Core shared package extraction
- Garmin/Strava integration

### v4.x / D4 — Intelligence Maturity
- Prediction Engine v2.0 (Monte Carlo)
- AI Coach v2.0 (proactive planning)
- ML pipeline foundation
