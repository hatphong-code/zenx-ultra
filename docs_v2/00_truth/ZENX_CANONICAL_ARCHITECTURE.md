# ZENX_CANONICAL_ARCHITECTURE.md
## ZenX Canonical Architecture
### Version: v1.1
### Status: Canonical — Updated D3 additions
### Classification: Source of Truth

---
---
artifact: ZENX_CANONICAL_ARCHITECTURE
artifact_id: ZX-D0-001
version: v1.1
status: canonical
phase: D3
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

last_updated: 2026-05-30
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
→ Model
→ Predict
→ Adapt
→ Execute
→ Feedback
→ Optimize
```

This loop governs:

- trading intelligence
- endurance intelligence
- all future ZenX domains

---

# 2. ECOSYSTEM TOPOLOGY

## 2.1 Canonical Structure

```txt
ZenX Core
    ↓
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
- fatigue modeling
- race intelligence
- adaptation systems
- recovery optimization
- race data platform (curated race registry, checkpoint data, gear registry)
- admin intelligence system (data quality, audit trail, config governance)
- checklist intelligence (mandatory gear per race, qualification systems)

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

---

# 3.9 Domain-Specific Engines (ZenX Ultra — implemented D1–D3)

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
Architecture: registry-backed — gear items are platform vocabulary, not hardcoded.

---

## Qualification Engine (v1.1)

**Purpose:** Model race qualification requirements across governing bodies.

Supports: UTMB World Series (Running Stones), ITRA, VTS, URS, AIM.
Architecture: extensible — add new body = add 1 registry entry, no schema change.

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
- append-only audit trail (dataLog sub-collection — no delete)
- aggregated race health dashboard (adminSummary — 2-doc read pattern)
- config governance (Firestore-persistent, never session-only)

Architecture principle: data governance is a first-class intelligence concern, not an admin utility.

---

# 4. CANONICAL INTELLIGENCE FLOW

## Shared Flow

```txt
Signal Engine
→ Context Engine
→ Behavior Engine
→ Prediction Engine
→ Adaptation Engine
→ Feedback Engine
→ Optimization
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

## 6.4 Race Data as Platform Asset (ZenX Ultra — D3)

Race data is a curated platform asset, not user-generated content.

Principles:

- **Field-level provenance** — every field carries source + resolvedAt + confidence
- **No auto-override** — conflicts surface to admin; canonical value is a human decision
- **Append-only audit trail** — all writes to race data are logged; no silent mutations
- **Data maturity phases** — announced → race_book → gpx_track → gpx_complete
- **Source priority hierarchy** — gpx > ai_parsed > manual (per field type)
- **User isolation** — users see canonical values only; source conflicts are admin-layer concerns

This principle applies to all future domains that maintain curated reference data.

---

## 6.5 External Data Integration & Provider Provenance (ZenX Ultra — D4-INT)

Khi ZenX ingest dữ liệu từ external API của bên thứ ba (wearable/fitness platforms), mỗi bản ghi phải mang **provider provenance** — và quyền sử dụng data được điều khiển bởi terms của *nguồn API*, không bởi nơi data được lưu.

Principles:

- **Provider = đường ống API, không phải thiết bị gốc** — một buổi chạy ghi trên Garmin nhưng kéo về qua Strava API mang `provider: "strava"`, không phải `"garmin"`. Quyền (AI/ML, display) áp theo provider của đường ống.
- **Per-provider policy là data, không hardcode** — `providerPolicy.js` mã hóa `rank` + `aiAllowed` + `attributionRequired` + `needsApproval` cho mỗi provider; là single source of truth cho cả AI-gating lẫn dedup priority. Thêm provider mới = thêm 1 entry.
- **AI/ML firewall theo provenance** — AI Coach, Prediction ML, ML Pipeline chỉ được đọc bản ghi `aiAllowed: true`. Provider có terms cấm AI/ML (vd Strava) luôn `aiAllowed: false`, dù data đã nằm trên server ZenX.
- **Canonical dedup theo priority** — cùng một activity về từ nhiều nguồn → giữ provider `rank` cao nhất làm canonical, các bản còn lại set `duplicateOf`. Dedup chạy ngầm; user không thấy logic provider.
- **Connection ≠ active sync** — giữ token connection độc lập với cờ `syncEnabled` (user-controlled). Revoke phải gọi `deauthorize` của nguồn và giữ lại lịch sử đã ingest, không xóa.
- **User không thấy tầng provider** — như race data, user chỉ thấy canonical activity; provider/dedup/aiAllowed là concern của tầng dữ liệu.

This principle applies to all future domains that ingest third-party data under source-specific usage terms.

---

# 7. AI GOVERNANCE MODEL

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

## Current State (D3 — single repo per domain)

ZenX Ultra operates as a standalone repo (`zenx-ultra`) with internal package
conventions that mirror the target monorepo structure. Migration to monorepo
is planned for D5+ when ZenX Trade reaches production parity.

The internal structure already enforces package separation:
- `src/lib/engines/` → future `packages/core/`
- `src/lib/db/` → future `packages/database/`
- `src/lib/i18n/` → future `packages/i18n/`
- `src/components/ui/` → future `packages/ui/`
- `functions/` → future shared `packages/ai/` + domain CFs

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
→
multi-domain intelligence platforms
→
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

Race data, gear registry, admin config — all mutations are traceable.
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
only `aiAllowed: true`. Usage rights are governed by the source API's terms — not by
where the data is stored. Provider identifies the API pipeline, not the origin device.
(See Section 6.5.)

---

# 15. FINAL ARCHITECTURAL DEFINITION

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
*v1.2 — D4-INT additions: External Data Integration & Provider Provenance (Section 6.5), provider-provenance non-negotiable rule (Section 14). Architecture decision session 2026-06-02 (no code).*
*v1.1 — D3 additions: ZenX Ultra domain capabilities, domain-specific engines (Section 3.9),
race data as platform asset (Section 6.4), monorepo current vs target state (Section 8.1),
expanded non-negotiable rules (Section 14). Core architecture unchanged.*