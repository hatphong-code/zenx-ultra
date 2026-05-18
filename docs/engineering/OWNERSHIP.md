# Ultra Training Intelligence Ownership Model

Purpose:

Define responsibility boundaries across architecture layers,
modules, and decision domains within the Ultra Training Intelligence platform.

This document enables:

- team onboarding clarity
- module responsibility tracking
- architecture governance consistency
- scalable contributor collaboration


--------------------------------------------------
ARCHITECTURE LAYER OWNERSHIP
--------------------------------------------------

Presentation Engine Layer

Owner:
Hà Phong

Scope:

Dashboard UI components
FormInputBlock.jsx
SectionBlock.jsx
PanelCard.jsx
ContextModeSelector.jsx


Context Engine Layer

Owner:
Hà Phong

Scope:

Performance Mode Selector
Context-aware UI switching
Training readiness context logic


Race Engine Layer

Owner:
Hà Phong

Scope:

Race goal modeling
Elevation modeling
Terrain modeling
Season modeling
Weather modeling


RDATA Engine Layer

Owner:
Hà Phong

Scope:

Official race metadata database
Race scraper engine
Climate dataset modeling
Cutoff modeling


Localization Engine Layer

Owner:
Hà Phong

Scope:

Language preference persistence
Multi-language UI rendering pipeline


Authentication Engine Layer

Owner:
Hà Phong

Scope:

Google login
Email login
Phone OTP login
Facebook login


Integration Engine Layer

Owner:
Hà Phong

Scope:

Garmin integration
Strava integration
Coros integration


AI Coach Engine Layer

Owner:
Hà Phong

Scope:

Training recommendation engine
Recovery suggestion engine
Race strategy advisor
Adaptive training generator


--------------------------------------------------
MODULE OWNERSHIP
--------------------------------------------------

UTI-PRESENTATION-003

Reusable Input Rendering Module

Owner:
Hà Phong


UTI-CONTEXT-UI-001

Performance Mode Selector Panel

Owner:
Hà Phong


UTI-UI-005

Localization Engine Module

Owner:
Hà Phong


--------------------------------------------------
DECISION OWNERSHIP (ADR)
--------------------------------------------------

ADR-001 Firestore database selection

Owner:
Hà Phong


ADR-002 Tailwind styling system

Owner:
Hà Phong


ADR-003 trainingDate document ID strategy

Owner:
Hà Phong


ADR-004 dashboard modular block architecture

Owner:
Hà Phong


--------------------------------------------------
FUTURE MULTI-CONTRIBUTOR MODEL
--------------------------------------------------

When additional contributors join:

Each architecture layer must have:

Primary owner
Secondary reviewer

Example:

Presentation Engine

Primary:
UI engineer

Reviewer:
Architecture lead