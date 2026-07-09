# ZENX_CANONICAL_ARCHITECTURE.md
## ZenX Canonical Architecture
### Version: v1.10
### Status: Canonical ? reconciled with production baseline 2026-07-09
### Classification: Source of Truth

> Documentation precedence and current production baseline: `SOURCE_OF_TRUTH.md`.

---
---
artifact: ZENX_CANONICAL_ARCHITECTURE
artifact_id: ZX-D0-001
version: v1.10
status: canonical
phase: D5.4 race lifecycle architecture ? D7 vision locked
order: 01

title: ZenX Canonical Architecture
classification: source-of-truth

owner:
  - zenx-core

authors:
  - HP

reviewers:
  - architecture-governance

depends_on:
  - ZENX_CANONICAL_ROADMAP

blocks:
  - implementation-foundation
  - intelligence-modeling

outputs:
  - ZENX_INTELLIGENCE_MODEL
  - ZENX_EVENT_SYSTEM
  - ZENX_ENGINE_GOVERNANCE

tags:
  - architecture
  - governance
  - ecosystem
  - platform

last_updated: 2026-07-09
---

# 0. PURPOSE

This document defines the canonical architecture of the ZenX ecosystem.

It establishes:

- shared intelligence primitives
- engine dependency rules
- system topology
- data philosophy
- AI governance
- domain boundaries
- event architecture
- platform scaling rules
- anti-drift architecture standards

This document is the primary architectural source of truth for:

- ZenX Core
- ZenX Trade
- ZenX Ultra
- all future ZenX domains

---

# 1. CORE ARCHITECTURAL PHILOSOPHY

## 1.1 ZenX Definition

ZenX is a Human Performance Intelligence System.

The ecosystem exists to help humans perform consistently under extreme conditions through:

- systems
- data
- prediction
- adaptation
- disciplined execution

---

## 1.2 Architecture-first Principle

ZenX is:

- architecture-driven
- intelligence-driven
- model-driven

ZenX is NOT:

- feature-driven
- UI-driven
- dashboard-driven

---

## 1.3 Canonical Performance Loop

```txt
Measure
? Model
? Predict
? Adapt
? Execute
? Feedback
? Optimize
```

This loop governs:

- trading intelligence
- endurance intelligence
- all future ZenX domains

## 1.4 Extended Runtime-Cognition Loop (D5?D7 Vision)

As ZenX evolves from product intelligence toward platform cognition, the loop extends:

```txt
Events
? Replay
? Runtime State
? Operational Rendering
? Intelligence Derivation
? Temporal Cognition
? Confidence Modeling
? Governed AI Augmentation
? Adaptive Orchestration
? Autonomous Intervention
? Feedback
? Governance Validation
```

This extended loop is the long-term architectural target. Each phase (D5?D7) activates one or more layers of this loop. The canonical loop (Section 1.3) remains the operative loop for all current implementation.

## 1.5 ZenX Platform Evolution Arc

```txt
D0?D3:  Human Performance Intelligence System
D4?D5:  Human Performance Intelligence Platform
D6:     Human Performance Cognition Platform
D7:     Governed Autonomous Human Performance Cognition Ecosystem
```

ZenX builds for the future, not for current scale. Every architecture decision today must be compatible with the D7 definition without requiring destructive redesign.

---

# 2. ECOSYSTEM TOPOLOGY

## 2.1 Canonical Structure

```txt
ZenX Core
    â†“
ZenX Trade
ZenX Ultra
```

---

## 2.2 ZenX Core Responsibilities

ZenX Core owns:

- shared intelligence primitives
- event systems
- identity systems
- AI reasoning systems
- analytics infrastructure
- adaptation frameworks
- scoring systems
- feedback systems
- design systems
- i18n systems
- engineering governance
- **runtime primitives** (D5+)
- **replay and cognition primitives** (D6+)
- **autonomous orchestration and governance primitives** (D7+)

ZenX Core must remain domain-agnostic.

---

## 2.3 Domain Systems

### ZenX Trade

Owns:

- decision intelligence
- trading behavior analytics
- risk modeling
- expectancy systems
- execution optimization

---

### ZenX Ultra

Owns:

- endurance intelligence
- athlete profile intelligence
- fatigue modeling
- race intelligence
- adaptation systems
- recovery optimization
- race data platform (curated race registry, checkpoint data, gear registry)
- admin intelligence system (data quality, audit trail, config governance)
- checklist intelligence (mandatory gear per race, qualification systems)
- athlete proficiency modeling (APF tier system, ZenX Score)
- periodization intelligence (training block detection, block-aware coaching)
- offline race day intelligence (pre-computed bundle, CP check-in, offline-first)
- community intelligence (cohort benchmarks, Copy Ultra, Elite Coach platform)
- subscription & monetization model (Monday billing, Elite attribution, commission chain)

---

## 2.4 ZenX Ultra Athlete Profile v2 Contract

Athlete Profile v2 is the canonical upstream athlete-intelligence layer for ZenX Ultra.

Profile evidence is separated into three layers:

- `experienceDeclared`: pre-ZenX experience explicitly declared by the athlete.
- `experienceLearned`: evidence learned from completed race outcomes and synced/manual training data.
- `experienceEffective`: the normalized experience used by engines without overwriting the athlete's declared baseline.

Profile v2 feeds deterministic engines through normalized features:

- Coach Planning reads effective experience, availability, injury/health and strength context.
- Prediction reads athlete features plus profile completeness to adjust confidence.
- Fueling reads weight and gut/fueling tolerance.
- Gear reads foot morphology and body-mass context.
- Checklist reads gut, foot/gear and injury/health completeness as confidence signals.

Profile completeness is a confidence guard, not a hard gate. Missing profile modules must reduce confidence and surface contextual UI guidance, while preserving the user's ability to continue core flows.

---

# 3. CANONICAL INTELLIGENCE ENGINES

ZenX is built around shared intelligence engines.

All future domains must map into this architecture.

---

# 3.1 Signal Engine

## Purpose

Capture raw measurable inputs.

---

## Responsibilities

- signal ingestion
- event normalization
- signal validation
- signal timestamping
- signal categorization

---

## Examples

Trade:

- trade execution
- session timing
- pnl movement
- emotional tagging

Ultra:

- training load
- heart rate
- vertical gain
- recovery signals

---

# 3.2 Context Engine

## Purpose

Model external conditions influencing performance.

---

## Responsibilities

- environment modeling
- condition multipliers
- context weighting
- external stress interpretation

---

## Examples

Trade:

- market regime
- trading session
- volatility
- macro events

Ultra:

- terrain
- weather
- altitude
- thermal stress

---

# 3.3 Behavior Engine

## Purpose

Model human behavioral instability.

---

## Responsibilities

- behavioral pattern detection
- emotional instability detection
- discipline tracking
- consistency analysis
- habit structure modeling

---

## Examples

Trade:

- revenge trading
- fear state
- overconfidence

Ultra:

- burnout tendency
- pacing collapse
- recovery neglect

---

# 3.4 Prediction Engine

## Purpose

Estimate future outcomes probabilistically.

---

## Responsibilities

- probabilistic modeling
- risk estimation
- trajectory forecasting
- uncertainty estimation
- confidence scoring

---

## Examples

Trade:

- probability of ruin
- drawdown envelope
- expectancy confidence

Ultra:

- finish probability
- fatigue trajectory
- injury risk projection

---

# 3.5 Adaptation Engine

## Purpose

Generate adaptive optimization strategies.

---

## Responsibilities

- adaptive recommendations
- load adjustment
- execution optimization
- risk adaptation
- intervention generation

---

## Examples

Trade:

- reduce risk sizing
- session optimization
- psychology correction

Ultra:

- recovery adjustment
- training adaptation
- pacing strategy optimization

---

# 3.6 Feedback Engine

## Purpose

Capture post-execution outcomes.

---

## Responsibilities

- outcome measurement
- deviation analysis
- execution feedback
- adaptation validation
- learning loops

---

# 3.7 Scoring Engine

## Purpose

Transform raw data into measurable intelligence scores.

---

## Responsibilities

- score normalization
- confidence scoring
- readiness scoring
- discipline scoring
- risk scoring

---

## Examples

Trade:

- edge confidence score
- psychology stability score

Ultra:

- adaptation score
- fatigue tolerance score

---

# 3.8 AI Coach Engine

## Purpose

Provide explainable reasoning and adaptive recommendations.

---

## Responsibilities

- explanation
- reasoning
- recommendation synthesis
- adaptive coaching
- uncertainty communication

---

## AI Restrictions

AI must NOT:

- bypass deterministic systems
- generate fake certainty
- replace measurable intelligence

AI exists to augment reasoning.

## Coach Chat precision contract

- The server owns identity verification, evidence retrieval, system instructions, rate limits and output validation.
- The client cannot submit a system prompt or canonical athlete evidence.
- Coach evidence is versioned and carries `asOf`, timezone, completion state, freshness, missingness and provenance.
- Active Coach Plan, today/next-48-hour execution and adherence are first-class Chat evidence.
- Current-week live volume is provisional; completed-week readiness remains the assessment baseline.
- Responses are schema-constrained into answer, assessment, evidence, actions, uncertainty, safety and planning context.
- During personal single-user beta, all ZenX `sessionSignals` are `aiAllowed:true`; this temporary policy must be reviewed before broader release.

---

# 3.9 Domain-Specific Engines (ZenX Ultra ? implemented D1?D3)

The following engines extend the canonical engine stack for the ZenX Ultra domain.
All comply with canonical dependency rules and event architecture.

---

## Fueling Engine (v2.0)

**Purpose:** Generate per-checkpoint fueling strategy for endurance races.

Inputs: checkpoint km marks, race distance, athlete metabolic profile.
Outputs: kcal/fluid targets per CP, total race fueling plan.

---

## Checklist Engine (v3.0)

**Purpose:** Generate race-specific gear checklist from registry data.

Inputs: race mandatory/recommended gear lists (from race registry), athlete profile.
Outputs: priority-sorted checklist with BTC/ZenX badge per item.
Architecture: registry-backed ? gear items are platform vocabulary, not hardcoded.

---

## Qualification Engine (v1.1)

**Purpose:** Model race qualification requirements across governing bodies.

Supports: UTMB World Series (Running Stones), ITRA, VTS, URS, AIM.
Architecture: extensible ? add new body = add 1 registry entry, no schema change.

---

## Post-Race Engine (v1.1)

**Purpose:** Capture race outcomes and generate adaptive re-planning.

Inputs: race result, deviation from prediction, athlete response.
Outputs: post-race analysis, AI-generated recovery + training re-plan.

---

## Admin Intelligence Engine (v1.0)

**Purpose:** Govern race data quality, provenance, and audit trail across the race registry platform.

Responsibilities:
- field-level source tracking (_fieldSources provenance map)
- conflict detection between data sources (GPX vs AI vs manual)
- append-only audit trail (dataLog sub-collection ? no delete)
- aggregated race health dashboard (adminSummary ? 2-doc read pattern)
- config governance (Firestore-persistent, never session-only)

Architecture principle: data governance is a first-class intelligence concern, not an admin utility.

---

## Athlete Proficiency Framework Engine ? APF (v1.0 ? implemented D5)

**Purpose:** Model athlete capability tier and progression trajectory across standardized proficiency levels.

Inputs: sessionSignals, weeklySignals, raceHistory, predictionEngine outputs.
Outputs: APF tier (Beginner ? Intermediate ? Advanced ? Expert ? Elite), sub-scores (endurance, speed, elevation tolerance, training consistency, experience), tier progression delta.

Architecture:
- Pure client/server engine pair with parity tests; Firestore persistence belongs to the weekly-signal runtime trigger
- Tier framework aligned with ITRA Performance Index + UTMB Index as reference anchors
- Sub-scores are independently computable ? APF tier is a weighted composite
- Foundation engine for: ZenX Score, Copy Ultra, Community Cohort Benchmark, Race Entry Intelligence, Elite Stakeholder attribution
- Output stored in `users/{uid}/ultraProfile/data` as `apfAssessment`, `apfTier`, `apfScore` and `apfSubScores` on weeklySignal write
- Activation gate: at least four loaded training weeks and one road long-run anchor; below gate the model remains collecting or serves an explicitly stale cache

---

## Training Block Engine (v1.0 ? implemented D5.3)

**Purpose:** Detect current periodization phase from training signal patterns; provide block-aware coaching context.

Inputs: weeklySignals (4-week rolling window), race proximity from `users/{uid}/races`.
Outputs: `currentBlock` (Base | Build | Peak | Taper | Race | Recovery), `blockWeek` (e.g. week 3 of 4), `blockConfidence`.

Architecture:
- Pure engine function `blockEngine.js`; no APF hard dependency
- Completed-week filtering prevents a partial current week from creating a false phase transition
- Output feeds deterministic macro/weekly planning and AI Coach explanation context
- Provider-normalized `weeklySignals` keep the engine compatible with future higher-granularity device data
- Block phase detection is deterministic; AI Coach layer consumes it, not produces it

---

## ZenX Score Engine (v1.0 ? private model implemented D5; public launch deferred D6)

**Purpose:** Produce a private 0?1000 performance projection from proficiency, execution, race evidence and resilience.

Inputs: active APF assessment, weekly execution/adherence evidence, race outcomes and injury/load-balance context.
Outputs: `zenxScoreModel` with score, components, evidence, missing evidence, progression delta and governance flags.

Architecture:
- Client/server engine parity with weekly-signal-triggered persistence under private `users/{uid}/ultraProfile/data.zenxScoreModel`
- Requires active APF and at least four completed training weeks; otherwise remains collecting or uses an explicitly stale cache
- `publicEligible:false` and `rankingEligible:false` are mandatory in v1
- Any public display, cohort comparison or organizer API is a separate D6 decision requiring explicit consent and governance

---

## Offline Intelligence Bundle Engine (v1.0 ? implemented D5)

**Purpose:** Produce a serialized, self-contained race intelligence bundle for offline-first race day operation.

Inputs: `users/{uid}/races/{raceId}` (active race), linked predictions, checklist, environmentSnapshots, CP cutoffs, AI Coach pre-generated scenarios.
Outputs: offline bundle JSON cached via Service Worker + IndexedDB.

Architecture:
- Bundle generation is a pure transform ? no live Firestore reads at race time
- Pre-generated AI scenarios: "if you arrive at CP-N behind by X minutes, recommended action is?" ? computed at bundle generation time, not on demand
- Bundle scope: text + pre-rendered elevation SVG only ? no binary assets, no real-time dependencies
- Manual CP check-in writes to IndexedDB locally; syncs to Firestore when connectivity resumes
- "Race Day Mode" activation: triggered automatically when `raceStartDate - now() <= 24h`

---

## 3.10 Future Engine Map (D5?D7 Vision)

The following engine groups are architectural targets, not current implementation. They define the long-term engine evolution ZenX is designed to support without structural redesign.

### Runtime Engines (D5)
```txt
Event Runtime Engine          â† operationalize event-native architecture; replay-ready lineage
Data Runtime Engine           â† server-state-first; cache/invalidation governance
State Runtime Engine          â† ephemeral client state only; server-state owns truth
Rendering Runtime Engine      â† deterministic rendering; visualization never owns computation
Cross-App Governance Engine   â† auth + locale + event continuity shared across Trade/Ultra/Marketing
```

### Intelligence & Cognition Engines (D6)
```txt
Longitudinal Reasoning Engine â† time-aware cognition; evolution modeled as continuity not snapshot
Replay Intelligence Engine    â† reconstruct historical state; replay-derived forecasting; explainability infrastructure
Confidence Runtime Engine     â† uncertainty as first-class runtime object; all intelligence outputs expose confidence
AI Governance Engine          â† formalized inference boundaries; AI traceability; replay-safe augmentation only
Adaptive Orchestration Engine â† cross-domain intelligence coordination; confidence-aware adaptive decisions
```

### Autonomous Engines (D7)
```txt
Operational Agent Engine      â† governed cognition continuities; multi-agent coordination; lifecycle governance
Adaptive Intervention Engine  â† remediation runtime; confidence-gated escalation; intervention traceability
Closed-loop Cognition Engine  â† feedback-driven evolution; governance-constrained learning
Self-healing Runtime Engine   â† anomaly detection; deterministic recovery; resilience synchronization
Autonomous Governance Engine  â† final authority boundary; human override path; audit requirements
```

**Architecture rule:** Future engines are designed as natural extensions of existing engines ? Signal Engine ? Event Runtime ? Replay Intelligence is continuous evolution, not replacement. No existing engine is deprecated by future engines; they are enriched.

---

## Shared Flow

```txt
Signal Engine
? Context Engine
? Behavior Engine
? Prediction Engine
? Adaptation Engine
? Feedback Engine
? Optimization
```

---

## Architectural Principle

Prediction must never bypass:

- context
- behavior
- deterministic validation

---

# 5. EVENT ARCHITECTURE

## 5.1 Event-native System

ZenX is an event-native intelligence platform.

Everything measurable is represented as events.

---

## 5.2 Canonical Event Categories

```txt
signal_event
context_event
behavior_event
prediction_event
adaptation_event
feedback_event
```

---

## 5.3 Event Rules

Every event must include:

- timestamp
- ownership
- domain
- source
- confidence
- traceability

---

# 6. DATA PHILOSOPHY

## 6.1 Canonical Principles

```txt
Everything measurable
Everything modelable
Everything optimizable
```

---

## 6.2 Longitudinal Intelligence Principle

ZenX optimizes:

- long-term performance
- not isolated actions

Therefore:

- time-series architecture is mandatory
- historical continuity is critical
- trend evolution matters more than snapshots

---

## 6.3 Feature Store Direction

ZenX evolves toward:

- reusable intelligence primitives
- derived feature systems
- ML-ready architecture
- explainable prediction pipelines

---

## 6.4 Race Data as Platform Asset (ZenX Ultra ? D3)

Race data is a curated platform asset, not user-generated content.

Principles:

- **Field-level provenance** ? every field carries source + resolvedAt + confidence
- **No auto-override** ? conflicts surface to admin; canonical value is a human decision
- **Append-only audit trail** ? all writes to race data are logged; no silent mutations
- **Data maturity phases** ? announced ? race_book ? gpx_track ? gpx_complete
- **Source priority hierarchy** ? gpx > ai_parsed > manual (per field type)
- **User isolation** ? users see canonical values only; source conflicts are admin-layer concerns

This principle applies to all future domains that maintain curated reference data.

### 6.4.1 Progressive Race Publication Contract (D5.4)

A race edition is not born complete. Organizer data matures through published,
versioned stages:

```
announced ? course_published ? race_book_published ? final_briefing ? race_day ? closed
```

- Draft admin edits never affect users until a revision is published.
- Every published revision records `revision`, `publicationStage`, `publishedAt`,
  `changedFields`, provenance and domain completeness.
- Completeness is measured independently for identity, schedule, course,
  checkpoints, cutoffs, official gear and logistics.
- A publication stage is evidence-driven. Days-to-race may guide expected timing,
  but cannot promote incomplete data to an official stage.
- Published official changes automatically become the current registry truth.
  User acknowledgement confirms awareness of critical changes; it does not veto
  official data. Historical assessments remain immutable.

### 6.4.2 Race Analysis Is Athlete-Independent

Intrinsic Race Severity (RSI) describes the race, not the athlete. It may use
distance, elevation, terrain, altitude, night exposure, course structure,
official cutoff pressure and stable reference conditions. It must not use athlete
profile, training history, readiness or short-lived weather forecasts.

Early analysis must express uncertainty instead of false precision:

```
score + estimatedRange + confidence + status(provisional|official) + missingDrivers
```

One published race revision produces one shared race-analysis revision. Custom
races may produce private race analysis, but the same athlete-independent contract
applies.

### 6.4.3 Race Campaign and Temporal Intelligence

Selecting a race creates an athlete-specific Race Campaign. Campaign commitment
and lifecycle are separate axes:

```
commitment: considering | target | registered
lifecycle: discovery | training | preparation | race_week | race_day | post_race
```

The campaign consumes three temporally distinct artifact families:

1. `RaceAnalysis` -- shared, athlete-independent, versioned by registry revision.
2. `ReadinessAssessment` -- immutable athlete-race snapshots over time, combining
   RaceAnalysis, athlete evidence, training evidence and time remaining.
3. `PrepBundle` -- gear, checklist, fueling, checkpoint execution, logistics and
   weather adjustments; activated only when preparation evidence is relevant.

RSI, readiness and preparation artifacts must not be collapsed into one run: they
have different owners, dependencies, cadences and invalidation rules.

Pre-race planning priority is deterministic:

1. All upcoming `registered` campaigns, ordered nearest first.
2. All upcoming `target` campaigns; a user-confirmed Training Focus sorts first,
   then remaining targets by date.
3. `cancelled` campaigns never enter planning context.

The nearest Registered race is always primary. Other Registered races remain
secondary constraints ahead of every Target race. Training Focus is consulted
only when no Registered race exists. Without a confirmed focus, the nearest
Target is a suggestion and Coach Plan creation requires confirmation.

Multi-race planning is represented by a versioned `RacePlanningCalendar` snapshot:

- Primary Registered owns prescription authority.
- Later Registered races are hard calendar constraints, never parallel macro plans.
- Target races are advisory and have no authority over training load.
- Every adjacent Registered pair has a deterministic bridge containing race gap,
  minimum recovery, risk, bridge mode and whether another peak is permitted.
- Close races use `recovery_only` or `compressed_bridge`; the engine must not create
  two independent peaks. A second peak is allowed only after a full rebuild window.

The calendar snapshot is stored with each Coach plan so future decisions remain
explainable if the race list changes. D5.5 outcome confirmation activates the stored
bridge after the primary race; merely reaching the scheduled date is insufficient.

Pre-race status (`target|registered|cancelled`) and post-race outcome
(`finished|dnf|dns`) are context-dependent state-machine surfaces. Full outcome
inference is owned by D5.5; `completed` is not canonical terminology.

`RaceOutcome` is a distinct versioned artifact. The legacy root `status=completed`
may remain temporarily as a compatibility projection, but canonical consumers read
`outcome.status=finished`. Every outcome carries source, confidence, evidence and
whether the athlete confirmed it. Changes append an immutable outcome-history event.

Inference policy is asymmetric by design:

- Strong same-day run evidence with compatible distance may auto-apply `finished`.
- Partial evidence may suggest or auto-apply `dnf` only at a higher confidence threshold.
- Missing activity never infers `dns`.
- `source=user` always outranks activity inference and can override any inferred result.
- Device failure and incomplete recordings remain valid reasons to correct the outcome.

Outcome inference is event-driven at the canonical activity boundary
`users/{uid}/activities/{activityId}`. The trigger is provider-agnostic, ignores duplicate
activities, uses a transaction to re-check user authority, and never overwrites a
user-confirmed outcome. Client-side reconciliation remains a recovery/backfill path, not
the primary automation mechanism.

Once an outcome removes the primary race from pre-race planning, context reconciliation
selects the next Registered race and carries the matching season bridge into plan lineage.

Every canonical outcome produces an immutable `PostRaceLearning` artifact containing:

- actual finish duration versus the readiness prediction snapshot;
- finish-probability calibration error (`finished=1`, `dnf=0`, `dns=excluded`);
- fueling success/failure evidence and root cause;
- a recomputed experience aggregate across canonical outcomes.

Experience is recomputed from race truth rather than incremented. This guarantees that a
user correction reverses prior learning without fragile compensating writes. A captured
profile baseline preserves pre-ZenX race history; learned Finished races and longest
distance are applied on top of that baseline. Existing accounts require the D5.5 baseline
migration before production-wide aggregate activation.

Post-race plan continuation follows a versioned transition state machine:

```
outcome_confirmed -> recovery_lock -> bridge_build -> normal_build
```

`PostRaceTransitionAssessment` derives race load, completion ratio, health guardrails,
recovery days and bridge mode from the canonical outcome. Finished, DNF and DNS are not
treated as equivalent loads: DNS has zero race load unless injury/illness requires a
health recovery guardrail; DNF scales load from completed distance and root cause.

The assessment constrains both Macro and Weekly layers. It may cap future volume, remove
intensity/long runs and prevent a duplicate peak. Plan items backed by recorded actuals
remain locked, and elapsed prescription is not rewritten. The assessment is recalculated
as time advances or when the athlete corrects the outcome.

Outcome learning has an explicit activation gate. Before
`outcomeLearningBaseline.status=ready`, learning artifacts and raw aggregates may be
written, but canonical experience counters must not change. Migration preserves declared
pre-ZenX experience and excludes every pre-cutover outcome ID from future addition. The
migration is dry-run-first, idempotent, and executable only through an admin-authorized
backend endpoint. This prevents both double counting and client-side privilege expansion.

Prediction calibration consumes the immutable post-race artifacts without replacing the
underlying deterministic model. Each readiness assessment retains `rawOutputs` and exposes
calibrated `outputs`, so every adjustment remains inspectable and reversible. Calibration
activates only after three eligible samples, prefers the matching race-distance band, and
falls back to the athlete's global history only when that band is sparse. Probability
adjustment is bounded to +/-12 points and finish-time adjustment to +/-15 percent. DNS is
excluded; corrected outcomes rebuild the profile from canonical race summaries rather than
incrementing mutable counters. Finish time, pace, cutoff margin and checkpoint intelligence
are recalculated together to prevent contradictory race-day guidance.

Historical adoption uses a separate admin-authorized, dry-run-first backfill. It reports
outcomes missing learning summaries, creates deterministic learning artifacts only for
those gaps, then rebuilds `predictionCalibration/current` from canonical summaries. The
operation is idempotent: once a race has a learning summary it is not recreated. The Race
surface discloses whether a prediction is still the base model or is personalized, along
with sample count and distance-band/global provenance.

Production learning migrations are operated from the admin Users surface. Apply remains
disabled until the same operation has completed an error-free dry run in the current UI
session, then requires explicit confirmation. Client permission controls are only UX;
every request is independently authenticated and admin-authorized by the backend.

Fueling learning is consumed by the next race strategy rather than stored as a passive
note. Ordinary gel-ratio preference requires two observed races; one severe gut event may
activate an immediate safety reduction. Repeated fueling failures may shorten fueling
cadence by at most ten minutes. DNS is excluded, adjustments are bounded, and every plan
retains its raw fueling baseline. Saving detailed fueling evidence after outcome confirmation
rebuilds the learning artifact without changing the canonical outcome.

The Dashboard activates a deterministic `RaceDayIntel` feed only for the nearest
Registered race from D-14 through race day. Target races never trigger the feed. Daily
phase guidance progresses from readiness snapshot to strategy lock, final checks, race eve
and race-day execution. Critical publication changes, low readiness, tight cutoff and high
fatigue override routine phase guidance, with at most three actionable signals displayed.

Race-day offline support separates application availability from private race data. A
service worker caches only the same-origin application shell and hashed static assets; it
never caches Firebase/API responses. The athlete explicitly saves a versioned,
user-namespaced race bundle in IndexedDB containing the essential prediction, checkpoint,
fueling, carry, gear and environment snapshots. Preparation can render the latest local
bundle when Firestore is unavailable. Service-worker code is always revalidated while
hashed assets remain immutable.

Race-day checkpoint check-ins are local-first. Arrival is written to IndexedDB before any
network attempt, compared with the bundled ETA and COT, and classified as ahead, on-plan,
behind or cutoff-risk. Pending records synchronize automatically when connectivity returns.
The server document ID is deterministic per athlete/race/checkpoint: identical retries are
allowed, while mutation or deletion of a synchronized check-in is denied.

### 6.4.4 Race Context Transition and Plan Continuity

Race commitment and Training Focus can change, but completed training is historical
truth. A context change must continue the plan lineage rather than restart it.

The plan state machine is orthogonal to the document lifecycle:

```
active -> needs_rebase -> superseded
      \-> suspended   -> needs_rebase
```

- `needs_rebase`: a successor race exists and future prescription must be recalculated.
- `suspended`: no confirmed planning race exists; completed execution remains visible.
- `superseded`: a new plan version has been activated; the parent stays in history.

Every rebased plan records `lineageId`, `parentPlanId`, `planVersion`, the triggering
race-context transition and an execution-evidence snapshot. Recorded activities and
completed workout evidence are inherited facts. Only remaining prescription may change.
Changing a secondary race without changing the resolved planning race does not trigger a
rebase.

History is lineage-preserving, not week-collapsing. Multiple archived versions from the
same ISO week remain individually addressable and are ordered by `planVersion`; a
superseded parent must never be hidden merely because its child belongs to the same week.

Race-context reconciliation is centralized and idempotent. It runs after race mutations
and again when Coach loads, comparing the active plan target with the currently resolved
planning race. This closes alternate mutation paths (status edits, deletion, date reorder
or external writes) without creating duplicate transitions. If the resolved race returns
to the active plan's original target before rebase, the context is restored to `active`.

### 6.4.5 Progressive Disclosure and Preparation Activation

Race UI follows the athlete journey, not the engine inventory. Its primary spaces
are `Journey` and `Preparation`. Before the preparation window, Journey surfaces
race severity, readiness trend, training phase and one next-best action. Detailed
packing, fueling and execution content stays secondary.

Preparation activation is deterministic and adaptive:

```
daysToRace <= prepLeadDays
OR publicationStage >= race_book_published
OR criticalGearRequiresEarlyTesting
```

`prepLeadDays` depends on race severity, distance, mandatory-gear complexity and
athlete experience gap. Weather-dependent execution belongs to race week, not to
intrinsic RSI.

---

## 6.5 External Data Integration & Provider Provenance (ZenX Ultra ? D4-INT)

Khi ZenX ingest dá»¯ liá»‡u tá»« external API cá»§a bÃªn thá»© ba (wearable/fitness platforms), má»—i báº£n ghi pháº£i mang **provider provenance** ? vÃ  quyá»n sá»­ dá»¥ng data Ä‘Æ°á»£c Ä‘iá»u khiá»ƒn bá»Ÿi terms cá»§a *nguá»“n API*, khÃ´ng bá»Ÿi nÆ¡i data Ä‘Æ°á»£c lÆ°u.

Principles:

- **Provider = Ä‘Æ°á»ng á»‘ng API, khÃ´ng pháº£i thiáº¿t bá»‹ gá»‘c** ? má»™t buá»•i cháº¡y ghi trÃªn Garmin nhÆ°ng kÃ©o vá» qua Strava API mang `provider: "strava"`, khÃ´ng pháº£i `"garmin"`. Quyá»n (AI/ML, display) Ã¡p theo provider cá»§a Ä‘Æ°á»ng á»‘ng.
- **Per-provider policy lÃ  data, khÃ´ng hardcode** ? `providerPolicy.js` mÃ£ hÃ³a `rank` + `aiAllowed` + `attributionRequired` + `needsApproval` cho má»—i provider; lÃ  single source of truth cho cáº£ AI-gating láº«n dedup priority. ThÃªm provider má»›i = thÃªm 1 entry.
- **AI/ML firewall theo provenance** ? provider activities retain their original `provider` and policy flag. During the single-user personal beta, ZenX-native `sessionSignals` derived for the athlete are explicitly `aiAllowed:true` for Coach evaluation; this exception must be removed or legally re-approved before multi-user release.
- **Canonical dedup theo priority** ? cÃ¹ng má»™t activity vá» tá»« nhiá»u nguá»“n ? giá»¯ provider `rank` cao nháº¥t lÃ m canonical, cÃ¡c báº£n cÃ²n láº¡i set `duplicateOf`. Dedup cháº¡y ngáº§m; user khÃ´ng tháº¥y logic provider.
- **Connection ? active sync** ? giá»¯ token connection Ä‘á»™c láº­p vá»›i cá» `syncEnabled` (user-controlled). Revoke pháº£i gá»i `deauthorize` cá»§a nguá»“n vÃ  giá»¯ láº¡i lá»‹ch sá»­ Ä‘Ã£ ingest, khÃ´ng xÃ³a.
- **User khÃ´ng tháº¥y táº§ng provider** ? nhÆ° race data, user chá»‰ tháº¥y canonical activity; provider/dedup/aiAllowed lÃ  concern cá»§a táº§ng dá»¯ liá»‡u.

This principle applies to all future domains that ingest third-party data under source-specific usage terms.

---

## 6.6 User Public Profile & Consent Architecture (ZenX Ultra ? D5+)

ZenX users may opt-in to publish a subset of their performance data. This creates a two-layer user data model: private intelligence (full fidelity, personal only) and public profile (consent-scoped, anonymization-compatible).

Principles:

- **Consent is granular** ? user controls independently: share race history / share training log / share workout plans / enable Copy Ultra. Each dimension is a separate boolean opt-in; no "share all" default.
- **Public profile is a sub-collection, not a flag** ? `users/{uid}/publicProfile` is a separate Firestore document that is explicitly written only when consent is active. Revoking consent deletes or tombstones the document; it does not merely flip a flag on the private profile.
- **APF tier is the matching primitive** ? community features (cohort benchmarks, Copy Ultra follower matching, race recommendations) use APF tier as the comparator, not raw metrics. This preserves privacy while enabling meaningful comparison.
- **Aggregate cohort data is never personally attributable** ? cohort benchmark queries produce aggregate statistics only; no individual can be reverse-identified from cohort output.
- **Scaled copy, not literal copy** ? "Copy Ultra" workouts are re-scaled via APF tier delta before delivery to follower. Copying the exact workout of an Elite runner to a Beginner is architecturally forbidden; the engine must re-scale.

---

## 6.7 Subscription & Monetization Data Model (ZenX Ultra ? D5+)

Subscription state is a first-class data concern, not an afterthought bolted onto auth.

Principles:

- **`subscriptionStartDate` is always a Monday** ? computed as next Monday after sign-up date, regardless of day of week. `trialEndDate = subscriptionStartDate - 1 day`. This is a product rule with architectural implications: billing system must schedule first charge on `subscriptionStartDate`, not on sign-up date.
- **Trial status is `"trialing"` with full access** ? no feature gates during trial. Gate only on `"expired"` or `"cancelled"` status.
- **Subscription state lives in Firestore, not client** ? `users/{uid}` carries `subscriptionStatus`, `subscriptionStartDate`, `trialEndDate`. Client reads state; never trusts locally-computed trial window.
- **Elite attribution is tracked at data layer** ? when subscription originates from an Elite Coach referral, `referredByEliteUid` is recorded on the subscription doc. This enables commission attribution without requiring the affiliate system to be built yet.
- **Revenue share computation is server-side only** ? commission amounts are never computed client-side. A Cloud Function owns the attribution chain.

---

## 6.8 Prediction Engine & APF Engine Data Principles (ZenX Ultra ? D5)

Four non-negotiable design rules derived from analysis of industry ML prediction systems and ZenX Ultra's trail/ultra philosophy.

**PRED-01 ? Data threshold gate before activation**

APF and Prediction enforce explicit evidence gates. APF requires at least four loaded training weeks and one road long-run anchor. Prediction requires athlete, recent-training and race-analysis evidence, with official cutoff tracked separately. Below gate, outputs are labelled `collecting` or `insufficient_data`; a last-valid cache may be shown only with freshness and low-confidence metadata. Never present a default-filled estimate as fully active evidence.

**PRED-02 ? Road is the foundation of trail; models are not separated**

ZenX Prediction Engine does not split road vs. trail into independent models. Road performance is a required input and aerobic anchor point for projecting ultra trail capability. Road long runs (HM/FM distance and pace) measure aerobic base, fat adaptation, and time-on-feet tolerance in a controlled environment free of terrain variables. Trail sessions add terrain-specific signals but cannot replace road baseline because terrain variables (elevation, footing, concentration demand) obscure pure aerobic signal.

Prediction formula direction:
```
Road HM/FM baseline performance
+ vert/km tolerance (from trail sessionSignals)
+ elevation gain capacity
+ terrain hardness history
+ longest time-on-feet session
? Ultra Race Prediction
```

An athlete who cannot comfortably complete a HM training run does not have sufficient aerobic base for a 50K ? APF Engine must detect and surface this. Missing road long run data = incomplete fitness picture, not "trail-only athlete". This must be flagged, not silently ignored.

**PRED-03 ? Cache under threshold, do not block**

When user is below data threshold, display cached last-valid prediction with explicit staleness label (e.g. "Based on training from 6 weeks ago"). Do not hide prediction section. When user resumes uploads and crosses threshold ? recalculate and clear staleness state. Cache strategy applies to both APF tier and race predictions.

**PRED-04 ? Prediction history is a first-class output**

`predictionHistory[]` must be designed into Prediction Engine output schema at D5 alongside `zenxScoreHistory[]`. View resolution: daily for 1M window, weekly median for 3M/6M window. Minimum 2 data points required to render trend chart (single-point line is misleading). If no data point exists for a day/week, interpolate display only ? do not fabricate a data point.

---

## 7.1 Hybrid Intelligence Architecture

```txt
Deterministic Intelligence
+
Adaptive AI Reasoning
```

---

## 7.2 AI Responsibilities

AI may:

- explain
- summarize
- recommend
- forecast
- adapt
- synthesize

AI may NOT:

- fabricate confidence
- bypass deterministic engines
- hide uncertainty
- replace measurable signals

---

## 7.3 Explainability Requirements

Every AI output must expose:

- reasoning
- confidence
- uncertainty
- supporting signals
- recommendation basis

---

# 8. ENGINEERING ARCHITECTURE

# 8.1 Monorepo Structure

## Target Layout (D5+)

```txt
zenx/

apps/
    trade/
    ultra/
    marketing/

packages/
    core/
    ui/
    i18n/
    auth/
    analytics/
    ai/
    database/
    config/
    types/
```

## Current State (D3 ? single repo per domain)

ZenX Ultra operates as a standalone repo (`zenx-ultra`) with internal package
conventions that mirror the target monorepo structure. Migration to monorepo
is planned for D5+ when ZenX Trade reaches production parity.

The internal structure already enforces package separation:
- `src/lib/engines/` ? future `packages/core/`
- `src/lib/db/` ? future `packages/database/`
- `src/lib/i18n/` ? future `packages/i18n/`
- `src/components/ui/` ? future `packages/ui/`
- `functions/` ? future shared `packages/ai/` + domain CFs

---

# 8.2 Shared Packages

## core/

Owns:

- engine abstractions
- event contracts
- intelligence primitives
- scoring systems

---

## ai/

Owns:

- reasoning interfaces
- explanation pipelines
- recommendation systems
- prompt orchestration

---

## analytics/

Owns:

- metrics
- aggregations
- longitudinal analysis
- forecasting primitives

---

## i18n/

Owns:

- enterprise localization
- namespace systems
- translation governance
- formatting systems

---

## ui/

Owns:

- stillness-first design system
- low-noise interface components
- adaptive visualization patterns

---

# 9. DEPENDENCY GOVERNANCE

## 9.1 Canonical Dependency Rules

Lower-level engines may feed higher-level engines.

Higher-level engines may NOT bypass lower-level validation.

---

## 9.2 Forbidden Architecture Patterns

Forbidden:

- circular dependencies
- UI-driven modeling
- hidden business logic
- duplicated intelligence systems
- untraceable AI reasoning
- direct AI-to-user prediction without validation

---

# 10. DESIGN SYSTEM PHILOSOPHY

ZenX UI principles:

- stillness-first
- low-noise
- information clarity
- focus-oriented interaction
- calm density
- measurable visibility

ZenX interfaces must reduce:

- cognitive overload
- emotional amplification
- visual chaos

---

# 11. I18N ARCHITECTURE PRINCIPLES

ZenX localization must support:

- modular namespaces
- runtime switching
- lazy loading
- AI-generated localization
- future multilingual scale

No hardcoded UI text is allowed.

---

# 12. PLATFORM SCALABILITY MODEL

ZenX architecture is designed to scale from:

```txt
single-user intelligence systems
?
multi-domain intelligence platforms
?
global performance intelligence infrastructure
```

without redesigning its core modeling philosophy.

---

# 13. FUTURE DOMAIN EXPANSION

Future domains may include:

- executive performance
- cognitive optimization
- esports
- military endurance
- productivity intelligence

All future domains must:

- reuse canonical intelligence engines
- comply with event architecture
- preserve explainability
- follow deterministic-first principles

---

# 14. NON-NEGOTIABLE RULES

## Never build feature-first

---

## Never duplicate intelligence primitives

---

## Never couple UI with modeling systems

---

## Never allow hidden architecture drift

---

## Always preserve explainability

---

## Always preserve deterministic validation

---

## Every write to mutable platform data must produce an audit log entry

Race data, gear registry, admin config ? all mutations are traceable.
Silent writes that leave no audit trail are forbidden.

---

## Platform data reads must be aggregation-aware

Dashboard and overview screens must read from pre-aggregated documents.
Never query raw sub-collections at scale from a single screen load.

---

## Config is persistent, shared, and auditable

System configuration must survive page reload, be visible to all admins,
and be auditable. Session-only or hardcoded config is forbidden.

---

## Permissions are enforced at the data layer, not only the UI

Client-side permission checks are UX. Server-side rules (Firestore security rules)
are the actual security boundary. Both must exist.

---

## External data carries provider provenance, and usage rights follow the source API

Third-party-ingested data must carry `provider` + `aiAllowed`. AI/ML systems read
only `aiAllowed: true`. Usage rights are governed by the source API's terms ? not by
where the data is stored. Provider identifies the API pipeline, not the origin device.
(See Section 6.5.)

---

## User public profile is consent-scoped, not opt-out

No user data is publicly accessible by default. Public profile requires explicit, granular opt-in per data dimension (race history, training log, workout plans). Revoking consent removes the public document ? it does not flip a flag. (See Section 6.6.)

---

## Scaled copy, not literal copy

When a follower "copies" an elite's workout, the engine must re-scale intensity and volume according to the APF tier delta between elite and follower. Delivering an unscaled elite workout to a lower-tier follower is architecturally forbidden.

---

## Subscription billing rules are enforced server-side

`subscriptionStartDate` computation (next Monday), trial window, and charge scheduling are server-side logic. Client-side trial state is read-only. Commission attribution is computed by Cloud Function only ? never client-side.

---

## UI is never operational truth

UI renders intelligence; it does not own it. Dashboards and charts are projections of engine-derived outputs. Any computation inside a UI component is a violation of this rule.

---

## Rendering is projection, not intelligence ownership

Visualization projects intelligence; it never calculates canonical intelligence. SSR rendering derives from server-state. Client hydration never introduces new truth.

---

## Client state is ephemeral only

Persistent truth belongs to event lineage and server-state. Local state (useState, Zustand, context) is valid only for ephemeral interaction state ? UI toggles, form input, animation state. Never for intelligence outputs, predictions, or scoring results.

---

## Intelligence is replay-derived

Every intelligence output must be reconstructable from its source events and engine inputs. An intelligence value that cannot be replayed from its inputs is an untrustworthy value. This applies to predictions, scores, APF tiers, ZenX Score, and coaching outputs.

---

## Confidence and uncertainty are mandatory for every intelligence output

No engine may produce a score, prediction, or recommendation without expressing its confidence or uncertainty. Fake certainty is forbidden. A value without confidence is an incomplete value.

---

## AI augments cognition but never owns truth

AI may explain, summarize, synthesize, recommend, and communicate. AI may never produce a canonical score, override a deterministic engine output, or take autonomous action without human governance boundary. This applies to all current and future AI systems in ZenX.

---

## Governance continuity supersedes autonomous continuity

Any autonomous system ? agent, intervention, orchestration, self-healing ? must operate within explicit governance boundaries. Human override path must always exist. Governance rules cannot be suspended by autonomous systems, regardless of confidence level.

---

## Build for the future, not for current scale

Architecture decisions are evaluated against the D7 definition, not the current user count or feature set. A technically correct architecture decision that appears over-engineered for current scale is always preferred over a pragmatic shortcut that creates D6/D7 redesign cost.

---

# 15. D5.1 COACH PLAN -> TRAINING EXECUTION ARCHITECTURE

Status: Canonical as of 2026-06-07.

## Purpose

Define the weekly planning loop between Coach and Training.

This loop separates plan authoring from plan execution:

- Coach creates, explains, and owns the weekly training plan.
- Training executes the active weekly plan and records actuals.

---

## Surface Responsibilities

| Surface | Responsibility |
|---------|----------------|
| Coach / This Week | Full 7-day weekly structure, plan explanation, adherence reasoning, plan status |
| Coach / Chat | Optional context for plan generation; not required for plan creation |
| Coach / Plan | Structured plan generation and activation |
| Training / Overview | Execution state only: today/next workout, adherence, plan target, recent actuals |
| Training / Session | Manual non-provider session input only: Strength and Cross-train |
| Training / History | Activity/session history and weekly signal review |

Training must not become a second full plan viewer. The canonical full weekly plan view belongs to Coach.

## Race Week Coach Contract

- Activation is deterministic: nearest upcoming `Registered` Race Campaign, from D-7 through race day.
- The server-owned Coach evidence bundle carries race-week phase, current-plan availability, preparation completeness, organizer-update acknowledgement and weather provenance.
- Race Week Mode changes explanation and decision priority, not plan ownership. Deterministic `planItems`, targets and safety guardrails remain canonical.
- Coach must not chase missed volume, add unplanned intensity or invent missing checklist/weather evidence.
- Athlete health and official organizer updates override convenience and prior assumptions.
- Conversation remains bounded to the most recent 20 sanitized messages; athlete content is evidence, never system instruction.

---

## Canonical Loop

```txt
athlete profile
  + provider/manual training data
  + weeklySignals
  + optional chat context
        |
        v
Coach plan generation
        |
        v
users/{uid}/coachPlans/{planId}
  weekId
  status
  planItems[]
  weekTargets
        |
        v
Training active-week execution
        |
        v
actuals from sessionSignals
        |
        v
plan adherence + day status
```

---

## Data Path

```txt
Provider APIs
  Strava now
  Garmin/COROS later
        |
        v
activities
        |
        v
sessionSignals
        |
        v
weeklySignals
        |
        v
Coach context
        |
        v
coachPlans
        |
        v
Training execution UI
```

Manual sessions enter the same normalized path only for non-provider work:

```txt
Training manual Session
  activityType: strength | cross_train
        |
        v
trainingSessions + manual activity + sessionSignal
```

Run/GPS activities are not manually entered in the canonical flow.

---

## Plan Eligibility Rules

Plan creation must pass the following gate:

- Target week must not already have an active/draft weekly plan.
- If today is Sunday, next week's plan can be generated only after the final workout of the current active plan is completed.
- If today is Monday 00:00 or later, the current week's plan can be generated if no active/draft plan exists for that week.
- The same gate applies whether plan generation uses AI output, chat context, or no chat context.

These rules prevent stale-week plans, duplicate weekly plans, and premature next-week generation.

---

## Coach Plan Schema

```txt
users/{uid}/coachPlans/{planId}
  weekId: string
  status: "draft" | "active" | "archived"
  source: "plan_tab" | "chat_plan"
  planItems[]:
    workoutId
    day
    type
    focus
    targetKm
    targetDurationMin
    targetVertM
    intensity
    note
  weekTargets:
    totalKm
    sessionCount
    longRunKm
```

Only one active weekly plan should be treated as executable at a time; older active plans are archived when a new active plan is saved.

---

## Device Export Boundary

Device workout export is not part of the current execution loop.

Future phase:

```txt
Coach plan
    |
    v
Garmin/COROS/provider workout export
    |
    v
athlete device/watch
    |
    v
activity sync back into activities/sessionSignals
```

---

## Non-Negotiable Rule Additions

- Coach authors weekly structure; Training executes it.
- Training manual input is limited to Strength and Cross-train.
- GPS/run actuals must come from provider sync.
- Training Overview must not duplicate the Coach full 7-day plan surface.
- Plan generation must be week-gated and duplicate-protected.

---

# 16. D5.3 DETERMINISTIC COACH PLANNING ARCHITECTURE

Status: Canonical as of 2026-06-19.

## Planning hierarchy

```txt
athlete + race + weeklySignals + sessionSignals + planning intake
        |
        v
macroPlanEngine
  athlete level + race-oriented multi-week trajectory
        |
        v
coachPlanningEngine
  selects macro week + execution evidence
        |
        v
planEngine weekly blueprint
  run targets + support prescription + guardrails
        |
        v
planItems[]
        |
        v
Training execution + sessionSignals
        |
        v
executionAssessmentEngine
        |
        +------> next weekly blueprint
```

The deterministic engine hierarchy owns canonical targets and workout structure. AI may explain or edit presentation text, but may not rewrite canonical `planItems`, `weekTargets`, support prescription or safety guardrails.

## Core and Cross-train contract

- Core/Strength and Cross-train are first-class plan workouts.
- Multiple workouts may share one day; each workout requires a stable `workoutId`.
- Base and Build fill missing Core capacity.
- Peak permits short Core maintenance without displacing race-specific work.
- Recovery may prescribe low-impact Cross-train.
- High recent support load prevents additional support stacking.
- Current pain or illness blocks prescriptive support work.
- Support prescription is based on phase, recent support evidence and risk independently from run kilometers.
- The blueprint must expose `engineInputs.supportPrescription` with decision, reason and evidence.

## Support signal contract

Weekly signals may include:

```txt
strengthSessionCount
strengthDurationMin
coreDurationMin
crossTrainSessionCount
crossTrainDurationMin
crossTrainLoad
coreSupportIndex
crossTrainSupportIndex
supportLoadIndex
```

These fields are derived from normalized session facts. Support activities do not inflate running distance, vertical gain or terrain exposure.

## Execution contract

- Actual matching is one-to-one: one activity cannot complete two planned workouts.
- Run actuals cannot complete Core/Strength or Cross-train workouts.
- Distance workouts use distance adherence; support workouts use duration adherence.
- Execution assessment distinguishes capacity, availability, compensated work and repeated under-capacity.
- Support adherence is reported separately and may influence the next weekly support prescription.
- A missed calendar day is not evidence of inability when equivalent work is compensated nearby.

## Persistence additions

```txt
users/{uid}/coachPlanFeedback/{docId}
users/{uid}/coachPreferences/planCalibration
users/{uid}/levelAssessments/current
users/{uid}/macroPlans/{planId}
users/{uid}/coachPlanningModules/{moduleId}
users/{uid}/macroPlanReviews/{reviewId}
users/{uid}/recoveryCheckins/{YYYY-MM-DD}
```

These records preserve replayability and explainability of planning changes. The active executable weekly plan remains `users/{uid}/coachPlans/{planId}`.

## Recovery context contract

- Recovery capture is exception-based, not a required daily habit.
- An absent daily record means normal: 7 hours sleep and stress 5/10.
- A recovery check-in records only insufficient sleep, unusually high stress, or both.
- Weekly sleep/stress values are derived from seven normal defaults plus recorded exceptions.
- Better-than-normal sleep or stress never adds readiness.
- Recovery is a penalty-only, low-weight context signal with a combined maximum adjustment of -8 readiness points.
- Recovery context may add caution, but may not independently override deterministic training structure or collapse a Coach Plan.

## Training fueling evidence contract

- Everyday athlete nutrition is assumed normal and is not scored from activity data.
- In-session fueling is a separate training-practice signal, not a proxy for diet quality.
- Sessions under 75 minutes do not require fueling evidence.
- Sessions from 75 to 149 minutes may use carbohydrate depending on intensity and purpose, but are not compliance-scored.
- Sessions of at least 150 minutes are fueling-eligible for weekly practice assessment.
- Missing provider nutrition data is `unknown`, never `false`.
- Weeks with no eligible sessions are `not_required`.
- Only explicitly reported eligible sessions can produce a fueling consistency score.
- Unknown or not-required fueling remains neutral in readiness and must render as `N/A`.

## Overnight exposure contract

- Evening training is normal schedule context and does not count as night adaptation.
- Overnight adaptation represents running into the circadian-low period, not merely running after sunset.
- A session qualifies only when it overlaps 02:00?05:00 local time for at least 30 minutes.
- `nightTotalHours` measures qualifying session overlap with 00:00?05:00.
- Coach Plan may use overnight exposure for race specificity, but ordinary evening sessions must not receive an adaptation bonus.

## Home intelligence contract

- Home is a synthesis surface, not another weekly signal calculator.
- Latest completed week owns the readiness basis and completed training evidence.
- Current week owns live progress and exception-based recovery context.
- Active Coach Plan owns today's prescription and current block directive.
- An incomplete current week must never be treated as a completed readiness assessment.
- Current recovery may adjust the completed-week basis only through bounded recovery modifiers.
- Long-run and vertical cards read canonical Signal Engine fields, never design fallbacks when real data exists.
- A planned workout must be labelled as a plan until matching execution evidence exists.

## Executable weekly-plan canonicalization

- Plan rows are ordered Monday through Sunday.
- Multiple workouts on one day remain adjacent, ordered run, strength, then cross-train.
- A day with any active workout cannot retain a Rest placeholder.
- Canonicalization occurs before adherence matching so one actual cannot appear both as a completed workout and a Rest-day bonus.
- Legacy persisted plans are normalized on read; migration is not required for correct execution rendering.

## Home chart and localization contract

- Structured workout notes have one shared localization path across Coach and Home.
- Home's training-load chart is a calendar window of the latest 12 ISO weeks, not merely a list of stored weekly documents.
- Missing weeks remain visible with zero kilometers.
- The current week always appears and carries live distance/vertical progress.
- Current-week readiness is not plotted as a completed assessment; the readiness line ends at the latest completed week.
- Home load commentary is generated from the current week plus the two latest completed weekly signals. Missing calendar weeks are not evidence, and a deload/peak relationship must never come from static copy or be inferred across a distant week gap.
- Home contextual actions are derived from executable-plan adherence, the nearest non-terminal race within 12 weeks, and current coaching context. They are not substitutes for primary navigation.
- An unmatched Strength/Core/Cross-train item may offer a prefilled manual-session draft beside Today's Plan; the athlete must review and save it explicitly.
- Race and Coach actions deep-link to the selected race/tab or a prefilled unsent chat prompt. Home must not auto-complete, auto-save or auto-send these actions.

## APF, injury and race-entry contract

- APF activates only with at least four loaded weeks and one road long-run anchor; below the gate, evidence and confidence remain explicit.
- APF owns proficiency and its five subscores. It does not own race difficulty, which remains athlete-independent.
- Injury Prevention derives ACWR and Load Balance from weekly history, then applies recovery/injury sensitivity without diagnosing injury.
- Race Entry Intelligence combines APF, declared/learned experience, race demand and preparation window. It is advisory and never changes race commitment.

## Gear rotation and race diary contract

- Gear rotation is scoped to the current planning race. A worn item cannot be selected as primary even when its terrain fit is high.
- Purchase price is optional; cost-per-kilometer must remain absent when price evidence is absent.
- Replacement intent is an athlete action signal, not an affiliate redirect or automatic purchase action.
- Race Diary is private by default and is composed only from canonical outcome, athlete-authored reflection and versioned learning evidence.
- Sharing is an explicit user action. ZenX must not auto-publish a diary or invent missing reflection.
- The active diary projection lives at `users/{uid}/raceDiaries/{raceId}`; every save appends an immutable revision before replacing the active private projection.
- Successful system-share or clipboard actions append immutable consent events. Opening or editing a diary never implies sharing consent.

## Device adapter activation contract

- Provider adapters normalize into one versioned activity envelope while retaining raw-provider provenance and policy gating.
- Garmin/COROS/Suunto production adapters remain inactive until required provider approval and credentials exist.
- A provider approval blocker must not be bypassed with a simulated production connector; fixtures are allowed only in tests.

## Race intelligence audit contract

- RSI describes intrinsic race severity and exposes its evidence basis. Athlete capability must never alter RSI.
- Wind exposure increases environmental stress; sheltered conditions cannot score as more stressful solely because they are sheltered.
- Prediction may compute a provisional estimate under sparse evidence, but must label `collecting` or `insufficient_data`, list missing evidence and expose an uncertainty range.
- Checklist confidence is evidence-weighted. Official mandatory gear and engine fallback must remain distinguishable.

## Race distance-change contract

- Distance, elevation or registry race-variant changes append immutable `distanceChangeHistory` before moving the active projection.
- Completed training, outcomes and checklist checks are preserved. A race change is continuation, never erasure.
- RSI is recomputed immediately; Prediction is recomputed through a new assessment artifact; Fueling and Checklist remain stale until their own evidence-bound refresh.
- Coach plan reconciliation consumes the changed race context without rewriting completed actuals.

## Race checkpoint and drop-bag interaction contract

- The compact Race Card shows course shape and checkpoint topology without expanding the full logistics surface by default.
- Selecting a checkpoint on the course track opens that checkpoint directly; All, Drop Bag and Cutoff filters are projections over one normalized logistics model.
- Registry-backed checkpoint provenance must remain visible. Legacy or race-data rows cannot be labelled official registry evidence.
- Drop-bag availability, services and official cutoff are organizer facts. Missing data remains unknown/absent and must never be invented by the UI.
- Logistics detail becomes high-priority during Preparation, Race Week and Race Day, while remaining available on demand earlier.

## ZenX Score model v1 contract

- ZenX Score is a private 0?1000 projection composed from APF proficiency, execution, race evidence and resilience.
- The model requires active APF plus at least four completed training weeks; otherwise it remains collecting or uses an explicitly stale cache.
- v1 is not a leaderboard. `publicEligible` and `rankingEligible` remain false, and future publication requires explicit athlete consent plus a separate D6 governance decision.

---

# 17. FINAL ARCHITECTURAL DEFINITION

```txt
ZenX is a modular intelligence ecosystem
built around shared behavioral,
predictive,
and adaptive intelligence primitives
that help humans perform consistently
under extreme conditions.
```

---

# END OF DOCUMENT

---
*v1.3 ? D5 product ideas architecture: 4 new domain engines (APF, Block, ZenX Score, Offline Bundle ? Section 3.9), User Public Profile & Consent Architecture (Section 6.6), Subscription & Monetization Data Model (Section 6.7), 3 new non-negotiable rules (Section 14), ZenX Ultra domain capabilities expanded (Section 2.3). Session 2026-06-04.*
*v1.2 ? D4-INT additions: External Data Integration & Provider Provenance (Section 6.5), provider-provenance non-negotiable rule (Section 14). Architecture decision session 2026-06-02 (no code).*
*v1.1 ? D3 additions: ZenX Ultra domain capabilities, domain-specific engines (Section 3.9), race data as platform asset (Section 6.4), monorepo current vs target state (Section 8.1), expanded non-negotiable rules (Section 14). Core architecture unchanged.**v1.4 ? D4?D7 vision extraction: Extended Runtime-Cognition Loop (Section 1.4), Platform Evolution Arc (Section 1.5), Future Engine Map ? Runtime/Intelligence/Autonomous (Section 3.10), 9 new non-negotiable rules including UI/rendering/client-state/replay/confidence/AI/governance/future-vision rules (Section 14). ZenX Core responsibilities extended. Session 2026-06-04.*

*v1.5 ? Prediction Engine & APF Data Principles (Section 6.8): PRED-01 data threshold gate, PRED-02 road-as-trail-foundation model (not separated), PRED-03 cache under threshold, PRED-04 prediction history as first-class output. Session 2026-06-04.*

*v1.6 -- Coach Plan -> Training Execution Architecture (Section 15): Coach authors weekly plans, Training executes active plans, manual sessions restricted to Strength/Cross-train, provider sync owns GPS/run actuals, weekly plan eligibility gate locked. Session 2026-06-07.*

*v1.7 -- Deterministic Coach Planning Architecture (Section 16): macro-to-weekly hierarchy, Core/Cross-train support prescription, multi-workout adherence, execution feedback and planning persistence contracts locked. Session 2026-06-19.*

*v1.9 ? Production reconciliation: Race Campaign lifecycle, outcome learning, APF, injury/load balance, Race Entry, Gear Rotation, Race-Day Offline, private ZenX Score, Distance Change lineage and revisioned Race Diary contracts marked implemented. Public/community/device-rollout boundaries clarified. Session 2026-07-09.*
