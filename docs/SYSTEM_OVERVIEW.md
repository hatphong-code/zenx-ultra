# Ultra Training Intelligence — System Overview

Version: v1.6 (architecture baseline)
Status: Active Architecture Reference
Maintainer: Hà Phong

--------------------------------------------------

PROJECT PURPOSE

Ultra Training Intelligence is a trail-running–specific training intelligence platform designed to:

• evaluate training readiness
• model race difficulty
• predict execution feasibility
• generate fueling strategies
• support long-term season planning
• enable adaptive coaching recommendations

The system is built around a layered architecture combining:

training signals
race metadata
environmental conditions
execution modeling
prediction engines
AI-assisted coaching logic


--------------------------------------------------

SYSTEM ARCHITECTURE PHILOSOPHY

Ultra Training Intelligence differs from road-running platforms.

Key differences:

• elevation-aware modeling
• terrain-aware prediction
• weather-sensitive execution logic
• multi-day effort handling
• recovery-window estimation
• course uncertainty correction
• cutoff safety modeling
• fueling timeline intelligence

The architecture therefore follows:

Signal → Model → Context → Execution → Prediction → AI


--------------------------------------------------

ARCHITECTURE LAYER STACK

The system consists of the following major engine layers.


CORE MODEL ENGINE LAYER

Computes fundamental training readiness signals.

Includes:

Readiness Score Engine
Fatigue Detection Engine
Load Spike Detector
Training Consistency Engine
Foot Durability Index
Course Distance Drift Estimator
Course Confidence Score Engine


TRAINING SIGNAL ENGINE LAYER

Captures primary training input signals.

Includes:

Weekly Distance
Elevation Gain
Longest Run Duration
Strength Sessions
Downhill Exposure
Night Training Exposure
Fueling Ratio
Back-to-back Training


RACE MODELING ENGINE LAYER

Captures race goal parameters.

Includes:

Race Distance
Elevation Gain
Terrain Type
Race Location
Race Season Window
Weather Modeling


ENVIRONMENT ENGINE LAYER

Models environmental constraints.

Includes:

Temperature Model
Humidity Model
Rain Condition Model
Day–Night Temperature Delta Model


CONTEXT ENGINE LAYER

Controls UI and prediction emphasis modes.

Includes:

Auto Mode
Race Week Mode
Fatigue Alert Mode
Heat Warning Mode
Competition Taper Mode


OFFICIAL RACE DATA ENGINE LAYER

Provides structured race metadata ingestion.

Includes:

Race Metadata Dataset Engine
Course Profile Engine
Climate Dataset Engine
Course Reliability Index Engine


RACE EXECUTION ENGINE LAYER

Transforms prediction inputs into execution feasibility logic.

Includes:

Race Severity Index (RSI)
Course Distance Drift Model
Cutoff Safety Model
Fueling Timeline Model


SEASON ENGINE LAYER

Controls long-term planning feasibility.

Includes:

Race Stack Risk Model
Recovery Window Model
Training Phase Allocation Model


PERSONAL PROFILE ENGINE LAYER

Stores athlete baseline parameters.

Includes:

Height
Weight
Gender
Race History Dataset
Last Race Timestamp


AUTHENTICATION ENGINE LAYER

Controls identity and access.

Includes:

Google Login
Email Login
Phone OTP Login
Facebook Login


PREDICTION VERSIONING ENGINE LAYER

Tracks prediction reliability evolution.

Includes:

Prediction Drift Attribution Engine
Execution Drift Attribution Engine
Confidence Score Adjustment Engine


AI COACH ENGINE LAYER (FUTURE)

Generates adaptive training insights.

Includes:

Training Recommendation Engine
Recovery Suggestion Engine
Race Strategy Advisor
Adaptive Plan Generator


--------------------------------------------------

DATA FLOW MODEL

System pipeline:

User Inputs
↓
Training Signals
↓
Race Metadata
↓
Environment Signals
↓
Core Model Engines
↓
Context Engine
↓
Execution Engine
↓
Prediction Engine
↓
AI Coach Engine


--------------------------------------------------

CORE OUTPUT SIGNALS

The system produces:

Readiness Score
Fatigue Warning Status
Load Spike Alert
Foot Durability Index
Race Severity Index
Course Confidence Score
Cutoff Safety Margin
Fueling Strategy Timeline
Season Stack Risk Level


--------------------------------------------------

UNCERTAINTY MODELING CAPABILITY

Ultra Training Intelligence explicitly models uncertainty.

Sources:

course distance drift
GPX smoothing error
checkpoint variability
weather volatility
terrain technical difficulty

Handled via:

Course Distance Drift Estimator
Course Confidence Score Engine
Execution Drift Attribution Engine


--------------------------------------------------

SEASON-AWARE INTELLIGENCE MODEL

Unlike road-running apps, the platform supports:

multi-month recovery modeling
multi-race stacking feasibility
season phase allocation logic
ultra-distance fatigue persistence tracking


--------------------------------------------------

PROFILE-DEPENDENT MODEL ADAPTATION

Predictions adjust dynamically using:

height
weight
gender
race history
last ultra race timestamp


--------------------------------------------------

OFFICIAL RACE DATA PIPELINE

Race metadata can originate from:

manual user entry
official race datasets
future race metadata scraper engine


--------------------------------------------------

VERSION EVOLUTION STRATEGY

Architecture evolves incrementally.

v1.x

training intelligence foundation


v2.x

race modeling expansion
environment modeling
authentication system


v3.x

device integration layer

Garmin
Strava
Coros


v5.x

AI coaching layer


--------------------------------------------------

DOCUMENTATION SOURCE OF TRUTH

Architecture reference:

ARCH_MASTER.md


Execution roadmap:

FEATURE_ROADMAP.md


Release tracking:

VERSION_HISTORY.md


Module registry:

MODULE_REGISTRY.md


Live progress snapshot:

PROJECT_STATUS.md


Execution tracking:

TASK_BOARD.md


--------------------------------------------------

ARCHITECTURE STATUS

Baseline architecture alignment:

PASS

Documentation mapping consistency:

PASS

Module registry synchronization:

PASS

Automation readiness:

Docs Automation v2 active
Docs Automation v3 pending