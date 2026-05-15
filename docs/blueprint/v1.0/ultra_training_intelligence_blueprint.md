# Ultra Training Intelligence — Master Blueprint

Version: v1.0 (Architecture Baseline Edition)
Status: Active Architecture Baseline
Last updated: 2026-04-27
Maintainer: Hà Phong + Architecture Mentor

Purpose:
Provide a complete architectural, strategic, and product-level snapshot of the Ultra Training Intelligence platform from inception to current state.

---

# 1. Vision

Ultra Training Intelligence (UTI) is a next‑generation endurance training intelligence platform designed specifically for ultra trail runners.

Unlike traditional running apps (Garmin Connect, Strava, TrainingPeaks), UTI focuses on:

• terrain-aware training
• race severity modeling
• multi-day fatigue management
• environmental adaptation
• season-level strategy
• AI-assisted planning
• gear intelligence

Goal:

Build the world's first Ultra Trail Native Intelligence Platform.

---

# 2. Mission

Deliver personalized race-aware training intelligence that helps athletes:

• train safer
• race smarter
• recover better
• choose correct races
• choose correct equipment
• avoid overtraining
• maximize finish probability

---

# 3. Target Users

Primary:

Ultra trail runners (50K → 200K+)

Secondary:

• trail beginners entering ultra distance
• coaches
• race organizers
• endurance researchers

Future ecosystem users:

• gear brands
• nutrition companies
• race timing providers
• event organizers

---

# 4. Core Product Philosophy

UTI is NOT a logging platform.

UTI is a decision-support intelligence system.

Principles:

1. Model the athlete
2. Model the race
3. Model the environment
4. Model fatigue accumulation
5. Model season structure
6. Predict risk
7. Optimize adaptation

---

# 5. Platform Differentiation

Compared to traditional platforms:

Strava → social
Garmin → device sync
TrainingPeaks → coach workflow

UTI → intelligence engine

Core advantages:

• Race Severity Index
• Race Stack Risk Model
• Season Engine
• Terrain-aware planning
• Gear lifecycle modeling
• Environmental adaptation engine

---

# 6. System Architecture Overview

Canonical engine stack:

1. DATA ENGINE LAYER
2. ATHLETE PROFILE ENGINE LAYER
3. TRAINING SIGNAL ENGINE LAYER
4. CONTEXT ENGINE LAYER
5. ENVIRONMENT ENGINE LAYER
6. RACE MODEL ENGINE LAYER
7. PREDICTION ENGINE LAYER
8. SEASON ENGINE LAYER
9. CORE MODEL ENGINE LAYER
10. AI COACH ENGINE LAYER
11. PRESENTATION ENGINE LAYER
12. UI ENGINE LAYER
13. AUTH ENGINE LAYER
14. INTEGRATION ENGINE LAYER
15. OBSERVABILITY ENGINE LAYER
16. GEAR ENGINE LAYER

Architecture philosophy:

Layered intelligence pipeline

Athlete → Signals → Context → Environment → Race → Prediction → Season → Coaching

---

# 7. Core Intelligence Models

Implemented / designed:

Race Severity Index (RSI)
Race Thermal Stress Model
Race Stack Risk Model
Season Load Structure Model
Adaptive Plan Generator

Future models:

Fueling Intelligence Engine
Injury Probability Engine
Sleep Recovery Engine
Hydration Loss Model

---

# 8. Gear Intelligence Layer

Purpose:

Provide footwear intelligence and lifecycle prediction.

Modules:

UTI-GEAR-001 Foot Morphology Profile
UTI-GEAR-002 Shoe Fit Recommendation Engine
UTI-GEAR-003 Terrain Matching Engine
UTI-GEAR-004 Shoe Lifecycle Tracker
UTI-GEAR-005 Replacement Predictor
UTI-GEAR-006 Brand Integration Interface

Strategic importance:

Gear intelligence enables monetization partnerships.

---

# 9. AI Strategy

Architecture:

Hybrid AI model

Rules engine (deterministic)
+
LLM reasoning layer (adaptive)

Responsibilities:

Explain
recommend
adapt
predict

Outputs:

adaptiveWeeklyPlan
riskProtectionOverrides
sessionAdjustmentSignals
planConfidenceScore

---

# 10. Race Planning Engine (Real‑World Based)

Derived from:

Prenn Trail Summit 100KM race dataset

Capabilities:

checkpoint fueling planning
segment pacing modeling
vertical distribution strategy
thermal variation adaptation
multi‑day fatigue handling

Future output:

Personalized Race Execution Plan Generator

---

# 11. Data Sources

Primary:

Garmin
Strava
Coros
GPX routes
race elevation files
weather APIs

Secondary:

manual athlete inputs
nutrition strategy
sleep patterns
shoe usage tracking

---

# 12. Frontend Stack

Framework:

Vite
TailwindCSS
Block-based dashboard architecture

Design principles:

modular
context-aware
adaptive UI
performance-first rendering

---

# 13. Backend Stack

Planned architecture:

Firebase (initial)
Firestore
Cloud Functions

Future scalable architecture:

microservice migration ready
AI inference service separation
analytics pipeline layer

---

# 14. Database Strategy

Phase 1:

Firestore document model

Phase 2:

Hybrid:

Firestore + analytical warehouse

Phase 3:

Feature store for ML models

---

# 15. Authentication Strategy

Supported:

Google Login
Email Login
OTP Login

Future:

device identity sync
coach access delegation
multi-profile switching

---

# 16. Integration Strategy

External integrations:

Garmin
Strava
Coros
Race organizers
Weather providers
Gear brands

---

# 17. Documentation Architecture

Maintained files:

ARCH_MASTER.md
FEATURE_ROADMAP.md
VERSION_HISTORY.md
MODULE_REGISTRY.md
CONSISTENCY_REPORT.md
ARCH_LAYER_SNAPSHOT.md
SYSTEM_OVERVIEW.md

Automation scripts:

register-layer-from-spec.js
register-module.js
update-docs.js
check-layer-consistency.js
check-architecture-consistency.js

---

# 18. Documentation Automation Philosophy

Architecture is code.

Docs are synchronized automatically.

Consistency enforced by scripts.

Drift detection enabled.

Layer integrity protected.

---

# 19. Version Evolution Strategy

Example:

v1.0
foundation engines

v1.5
presentation + context

v1.6
prediction versioning
RSI model

v2.x
race modeling expansion
localization

v3.x
integration ecosystem

v5.x
AI coach maturity

---

# 20. Monetization Strategy

Revenue channels:

subscription users
race organizer partnerships
gear affiliate engine
brand analytics platform
premium coaching intelligence

Future:

race recommendation marketplace
gear recommendation engine
nutrition optimization subscriptions

---

# 21. Software Development Lifecycle Model

Approach:

Architecture-first
Model-driven
Layer-validated
Module-registered
Doc-synchronized

Pipeline:

Layer definition
Module definition
Architecture registration
Roadmap alignment
Version tracking
Consistency validation

---

# 22. Strategic Expansion Directions

Future intelligence engines:

Nutrition Engine
Sleep Engine
Biomechanics Engine
Injury Prevention Engine
Heat Adaptation Engine

---

# 23. Long-Term Vision

UTI becomes:

Operating system for ultra endurance athletes.

Platform connecting:

athletes
races
brands
coaches
research

into one intelligence ecosystem.

---

# 24. System Intelligence Map (Core Modeling Graph)

Ultra Training Intelligence is structured around multiple interacting intelligence domains:

Athlete Model

Represents physiological profile, training readiness, fatigue tolerance, morphology, and experience level.

Inputs:

training history
race history
recovery indicators
body metrics
foot morphology

Outputs:

adaptation capacity score
fatigue tolerance index
injury sensitivity signals

---

Race Model

Represents structural race difficulty independent from athlete readiness.

Inputs:

distance
vertical gain
terrain technicality
temperature variation
cutoff structure
multi‑day exposure

Outputs:

Race Severity Index (RSI)
thermal stress index
technical exposure index
checkpoint complexity index

---

Environment Model

Captures real‑world external stress multipliers.

Inputs:

weather forecast
humidity
altitude
wind exposure
day/night cycle

Outputs:

environment load multiplier
heat stress score
cold stress score
hydration demand multiplier

---

Gear Model

Captures footwear suitability and lifecycle readiness.

Inputs:

foot morphology
terrain profile
shoe mileage
vertical exposure accumulation

Outputs:

fit suitability score
terrain compatibility score
replacement prediction
race readiness flag

---

Season Model

Captures macro‑level race scheduling intelligence.

Inputs:

race calendar
RSI stack
recovery windows
training blocks

Outputs:

season risk score
peak timing alignment
stack collision detection
adaptation spacing validation

---

Prediction Model

Transforms signals into future readiness estimation.

Inputs:

training signals
context multipliers
environment signals
race severity
season load

Outputs:

finish probability
fatigue trajectory
performance envelope prediction
risk escalation alerts

---

AI Coach Layer

Provides explanation and adaptive recommendations.

Inputs:

prediction outputs
season structure
athlete readiness
gear readiness

Outputs:

weekly plan suggestions
session adjustments
fueling suggestions
race execution strategy

---

# 25. Intelligence Flow Pipeline

Canonical flow:

DATA ENGINE
→ ATHLETE PROFILE ENGINE
→ TRAINING SIGNAL ENGINE
→ CONTEXT ENGINE
→ ENVIRONMENT ENGINE
→ RACE MODEL ENGINE
→ PREDICTION ENGINE
→ SEASON ENGINE
→ AI COACH ENGINE
→ PRESENTATION ENGINE

This pipeline ensures deterministic modeling precedes AI reasoning.

---

# 26. Module Dependency Philosophy

Modules are designed with directional dependencies:

Athlete modules feed Signal modules
Signal modules feed Context modules
Context modules feed Prediction modules
Prediction modules feed Season modules
Season modules feed AI Coach modules

This prevents circular architecture drift.

---

# 27. Architecture Governance Rules

To maintain long‑term scalability:

Layers must be registered before modules
Modules must define input/output
Modules must map to roadmap versions
Modules must appear in VERSION_HISTORY when activated
Scripts validate consistency automatically

These rules allow the platform to scale safely to hundreds of modules.

---

# 28. Platform Positioning Statement

Ultra Training Intelligence is positioned as:

The first race‑aware endurance intelligence operating system designed specifically for ultra trail athletes.

It integrates:

athlete modeling
race modeling
environment modeling
season modeling
gear modeling
AI coaching

into a unified intelligence stack.

---

# 29. Module Interaction Matrix (Layer-to-Layer Intelligence Flow)

This matrix defines how major intelligence layers exchange signals across the platform.

DATA ENGINE

Feeds:

Athlete Profile Engine
Training Signal Engine
Environment Engine
Gear Engine

---

ATHLETE PROFILE ENGINE

Feeds:

Training Signal Engine
Prediction Engine
Gear Engine
AI Coach Engine

Provides:

physiology baseline
experience level
adaptation capacity
morphology data

---

TRAINING SIGNAL ENGINE

Feeds:

Context Engine
Prediction Engine
Season Engine

Provides:

load structure
fatigue trend
compliance signals
training density metrics

---

CONTEXT ENGINE

Feeds:

Prediction Engine
AI Coach Engine
Presentation Engine

Provides:

life stress modifiers
travel impact
sleep disruption context
training feasibility modifiers

---

ENVIRONMENT ENGINE

Feeds:

Race Model Engine
Prediction Engine
AI Coach Engine
Gear Engine

Provides:

thermal exposure
humidity load
altitude stress
hydration multiplier

---

RACE MODEL ENGINE

Feeds:

Prediction Engine
Season Engine
AI Coach Engine
Gear Engine

Provides:

Race Severity Index (RSI)
technical exposure score
vertical distribution model
cutoff pressure index

---

GEAR ENGINE

Feeds:

Prediction Engine
AI Coach Engine
Presentation Engine
Integration Engine

Provides:

fit suitability score
terrain compatibility score
shoe lifecycle readiness
replacement alerts

---

PREDICTION ENGINE

Feeds:

Season Engine
AI Coach Engine
Presentation Engine

Provides:

finish probability
fatigue trajectory
performance envelope forecast
risk escalation alerts

---

SEASON ENGINE

Feeds:

AI Coach Engine
Presentation Engine

Provides:

race stack risk score
season structure validation
peak alignment windows
recovery spacing logic

---

AI COACH ENGINE

Feeds:

Presentation Engine
UI Engine
Integration Engine

Provides:

adaptive weekly structure
session adjustment logic
fueling guidance
race execution strategy

---

PRESENTATION ENGINE

Feeds:

UI Engine

Provides:

structured dashboards
training readiness panels
race intelligence visualization
gear lifecycle indicators

---

UI ENGINE

Feeds:

End User Interaction Layer

Provides:

interactive dashboard blocks
context switching controls
adaptive layout rendering

---

AUTH ENGINE

Feeds:

All secure services

Provides:

identity validation
profile ownership
multi-device session continuity

---

INTEGRATION ENGINE

Feeds:

External Ecosystem

Provides:

Garmin sync
Strava sync
Coros sync
Race organizer interface
Gear brand interface

---

OBSERVABILITY ENGINE

Feeds:

Architecture Governance

Provides:

model drift detection
data integrity alerts
pipeline health monitoring
performance telemetry

---

# 30. Intelligence Dependency Safety Rules

To maintain long-term scalability and correctness:

Prediction Engine must never bypass Context Engine.
Season Engine must always consume Prediction outputs.
AI Coach Engine must remain downstream from Season Engine.
Gear Engine must remain upstream of AI Coach recommendation layer.
Environment Engine must remain upstream of Race Model Engine.

These rules prevent hidden architecture drift.

---

# 31. Platform Scaling Readiness Statement

Ultra Training Intelligence architecture is designed to scale from:

single-athlete intelligence assistant

→ to

multi-athlete coaching platform

→ to

race organizer analytics partner system

→ to

global endurance intelligence infrastructure

without redesigning its core modeling stack.

---

# 32. Data Strategy Architecture (AI-Native Platform Data Layer)

Ultra Training Intelligence is designed as a data-first endurance intelligence platform.

This section defines the canonical dataset structure powering all modeling engines.

---

# 32.1 Personal Athlete Data Layer

Purpose:

Provide baseline physiological and morphology-aware personalization.

Core attributes:

height
weight
sex
experience level
injury history
training age
race history
foot morphology
sleep pattern baseline

Feeds:

Athlete Profile Engine
Prediction Engine
Gear Engine
Season Engine
AI Coach Engine

Strategic importance:

Enables true individualized modeling instead of generic endurance templates.

---

# 32.2 Training Signal Dataset Layer

Purpose:

Capture dynamic adaptation signals from weekly training structure.

Signals:

weekly distance
vertical gain
longest run duration
back-to-back exposure
night training exposure
fueling strategy consistency
strength sessions
technical terrain exposure

Feeds:

Training Signal Engine
Context Engine
Prediction Engine
Season Engine

Strategic importance:

Forms the adaptive backbone of readiness estimation.

---

# 32.3 Race Dataset Layer

Purpose:

Represent structural race difficulty independent from athlete capability.

Attributes:

distance
vertical gain
terrain classification
technicality index
checkpoint distribution
cutoff pressure
multi-day exposure
night exposure percentage
thermal window
humidity window
altitude exposure

Feeds:

Race Model Engine
Race Severity Index Engine
Prediction Engine
Season Engine
AI Coach Engine

Strategic importance:

Creates the foundation of race-aware intelligence.

This dataset becomes a long-term competitive moat.

---

# 32.4 Environment Dataset Layer

Purpose:

Model external stress multipliers affecting performance safety and outcome.

Attributes:

historical climate windows
race-day forecast windows
humidity exposure
wind exposure
thermal swing day/night
altitude gain distribution
rain probability

Feeds:

Environment Engine
Prediction Engine
Thermal Stress Model
Gear Engine
AI Coach Engine

Strategic importance:

Allows predictive adaptation instead of reactive correction.

---

# 32.5 Gear Dataset Layer

Purpose:

Enable footwear intelligence and lifecycle prediction modeling.

Attributes:

shoe geometry
midsole resilience curves
outsole lug depth
terrain compatibility
toe-box structure
heel stability
per-shoe mileage accumulation
vertical exposure accumulation

Feeds:

Gear Engine
Prediction Engine
AI Coach Engine
Brand Integration Engine

Strategic importance:

Supports equipment safety intelligence and ecosystem monetization.

---

# 32.6 Season Dataset Layer

Purpose:

Capture macro-structure race scheduling intelligence across long horizons.

Attributes:

race calendar
RSI stack structure
recovery spacing
peak alignment windows
training block sequencing

Feeds:

Season Engine
Prediction Engine
AI Coach Engine

Strategic importance:

Transforms isolated race planning into season-level strategy optimization.

---

# 32.7 Intelligence Feature Store Layer

Purpose:

Centralized derived feature storage supporting deterministic and AI reasoning layers.

Derived features include:

Race Severity Index (RSI)
Thermal Stress Index
Fatigue Tolerance Index
Adaptation Capacity Score
Terrain Compatibility Score
Shoe Lifecycle Score
Season Collision Risk Score
Finish Probability Score
Recovery Window Confidence Score

Feeds:

Prediction Engine
Season Engine
AI Coach Engine
Future ML pipelines

Strategic importance:

Transforms raw endurance data into reusable intelligence primitives.

This layer enables scalable machine learning integration without redesigning core architecture.

---

# 32.8 Dataset Ownership Mapping

Dataset responsibility by engine layer:

Athlete Profile Engine owns athlete baseline datasets
Training Signal Engine owns adaptation signals
Race Model Engine owns structural race datasets
Environment Engine owns climate multipliers
Gear Engine owns equipment lifecycle datasets
Season Engine owns race calendar structure datasets
Prediction Engine consumes all derived feature layers
AI Coach Engine consumes prediction outputs and season structure

This ownership model prevents dataset ambiguity and architecture drift.

---

# 32.9 Long-Term Data Moat Strategy

Ultra Training Intelligence accumulates specialized datasets unavailable in traditional running platforms:

ultra-distance fatigue adaptation curves
vertical gain exposure tolerance datasets
terrain technicality response datasets
multi-day race thermal stress response datasets
shoe lifecycle vs terrain interaction datasets
season stacking risk datasets

These datasets create defensible long-term platform intelligence advantage.

---

# 33. Feature Store Schema Map (Engine-Level Intelligence Feature Registry)

Purpose:

Define reusable derived intelligence features and their ownership across modeling engines.

This schema ensures prediction stability, AI-coach explainability, and long-term ML readiness.

---

# 33.1 Athlete Modeling Feature Set

Owned by:

Athlete Profile Engine

Features:

adaptation_capacity_score
fatigue_tolerance_index
experience_weight_factor
injury_risk_sensitivity
body_mass_impact_multiplier
foot_morphology_fit_index

Consumed by:

Prediction Engine
Season Engine
Gear Engine
AI Coach Engine

---

# 33.2 Training Signal Feature Set

Owned by:

Training Signal Engine

Features:

weekly_load_density
vertical_stress_index
long_run_readiness_score
back_to_back_exposure_score
night_running_adaptation_score
fueling_consistency_score
strength_support_index
technical_terrain_exposure_score

Consumed by:

Context Engine
Prediction Engine
Season Engine
AI Coach Engine

---

# 33.3 Race Modeling Feature Set

Owned by:

Race Model Engine

Features:

race_severity_index
terrain_technicality_index
checkpoint_complexity_index
cutoff_pressure_index
night_exposure_ratio
altitude_stress_index
vertical_distribution_complexity

Consumed by:

Prediction Engine
Season Engine
Gear Engine
AI Coach Engine

---

# 33.4 Environment Modeling Feature Set

Owned by:

Environment Engine

Features:

thermal_stress_index
humidity_load_index
wind_resistance_multiplier
rain_risk_factor
day_night_temperature_swing_index
hydration_demand_multiplier

Consumed by:

Race Model Engine
Prediction Engine
Gear Engine
AI Coach Engine

---

# 33.5 Gear Intelligence Feature Set

Owned by:

Gear Engine

Features:

fit_suitability_score
terrain_compatibility_score
shoe_lifecycle_remaining_score
replacement_warning_level
lug_depth_requirement_index
toe_box_safety_score

Consumed by:

Prediction Engine
AI Coach Engine
Presentation Engine
Integration Engine

---

# 33.6 Season Modeling Feature Set

Owned by:

Season Engine

Features:

season_collision_risk_score
peak_alignment_confidence
recovery_spacing_confidence
training_block_balance_score
race_stack_pressure_index

Consumed by:

Prediction Engine
AI Coach Engine
Presentation Engine

---

# 33.7 Prediction Engine Output Feature Set

Owned by:

Prediction Engine

Features:

finish_probability_score
fatigue_trajectory_projection
performance_envelope_range
risk_escalation_signal
adaptation_projection_curve

Consumed by:

Season Engine
AI Coach Engine
Presentation Engine

---

# 33.8 AI Coach Feature Consumption Layer

Owned by:

AI Coach Engine

Consumes features from:

Athlete Profile Engine
Training Signal Engine
Race Model Engine
Environment Engine
Gear Engine
Season Engine
Prediction Engine

Produces:

adaptive_weekly_structure
session_adjustment_recommendations
race_execution_strategy
fueling_strategy_guidance
gear_selection_recommendations

---

# 33.9 Feature Store Governance Rules

All derived features must:

have deterministic upstream ownership
map to exactly one engine layer
be version-trackable
be explainable in AI outputs
remain reusable across modules

This enables stable evolution from rule-based intelligence toward ML-assisted modeling.

---

# 34. Model Versioning Strategy (Deterministic → ML Evolution Framework)

Purpose:

Ensure safe evolution of intelligence models without breaking prediction consistency for existing users.

Ultra Training Intelligence adopts a progressive model-versioning architecture where deterministic rule-based engines evolve into hybrid ML-assisted engines over time.

---

# 34.1 Versioning Principles

All intelligence models must:

have explicit version identifiers
support backward compatibility where required
be traceable in prediction outputs
remain explainable to users
be reproducible from stored datasets

Example:

RSI v1.0
RSI v1.1
RSI v2.0 (ML-assisted)

---

# 34.2 Race Severity Index (RSI) Version Path

RSI v1.0

Deterministic structure:

race distance
vertical gain
terrain type
checkpoint spacing
night exposure
thermal window

RSI v1.5

Adds:

technical terrain weighting
humidity multiplier
altitude stress index

RSI v2.0

Adds:

historical dropout datasets
runner performance clustering
terrain-response modeling

---

# 34.3 Thermal Stress Model Version Path

Thermal v1.0

average race temperature window

Thermal v1.5

adds:

day-night temperature swing
humidity exposure
wind exposure

Thermal v2.0

adds:

multi-day exposure accumulation
heat-adaptation response dataset

---

# 34.4 Prediction Engine Version Path

Prediction v1.0

rule-based readiness estimation

Prediction v1.5

context-aware fatigue projection

Prediction v2.0

probabilistic finish prediction

Prediction v3.0

ML-assisted performance envelope modeling

---

# 34.5 Season Engine Version Path

Season v1.0

stack spacing heuristic logic

Season v1.5

RSI-weighted collision detection

Season v2.0

probabilistic season optimization

---

# 34.6 Gear Intelligence Model Version Path

Gear v1.0

mileage-based replacement prediction

Gear v1.5

terrain-adjusted lifecycle modeling

Gear v2.0

runner-weight adaptive wear prediction

Gear v3.0

brand dataset–integrated lifecycle analytics

---

# 34.7 AI Coach Model Version Path

AI Coach v1.0

rule-guided recommendation layer

AI Coach v1.5

context-aware adaptive suggestions

AI Coach v2.0

prediction-driven planning assistant

AI Coach v3.0

hybrid reasoning + ML personalization layer

---

# 34.8 Model Governance Rules

Every model update must:

update VERSION_HISTORY.md
reference impacted modules
preserve explainability layer
record dataset dependency changes
trigger consistency validation scripts

This ensures long-term stability as intelligence models evolve with real athlete datasets.

---

# END OF CHECKPOINT DOCUMENT

