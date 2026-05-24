# Ultra Training Intelligence — Architecture Change Protocol (ACP)

Version: v1.0
Status: Active Governance Protocol
Last updated: 2026-04-28
Maintainer: Hà Phong + Architecture Mentor

---

# Purpose

Architecture Change Protocol (ACP) defines the official process for introducing any structural change to the Ultra Training Intelligence platform.

ACP ensures:

• architecture consistency
• deterministic model evolution
• dataset ownership clarity
• feature-store integrity
• prediction reliability stability
• roadmap alignment
• version-history traceability

ACP applies to:

engine layers
modules
datasets
feature-store features
prediction indices
model pipelines
integration interfaces

---

# Architecture Governance Layers

Ultra Training Intelligence architecture documentation hierarchy:

Master Blueprint
→ ARCHITECTURE_BASELINE
→ ARCH_MASTER
→ FEATURE_ROADMAP
→ VERSION_HISTORY
→ MODULE_REGISTRY

Changes must follow this hierarchy.

---

# Change Classification Levels

Architecture modifications are grouped into six levels:

Level 1 — New Engine Layer
Level 2 — New Module
Level 3 — New Intelligence Index
Level 4 — Engine Order Change
Level 5 — Dataset Ownership Change
Level 6 — New Intelligence Engine Domain

Each level has its own required workflow.

---

# Level 1 — Add New Engine Layer

Example:

UTI-GEAR ENGINE LAYER

Required Steps:

1. Create layer spec file

/docs/layers/UTI-XXXX-ENGINE-LAYER.md

2. Register layer

node scripts/register-layer-from-spec.js UTI-XXXX-ENGINE-LAYER

3. Run consistency validation

node scripts/check-layer-consistency.js

4. Update FEATURE_ROADMAP.md

Add engine rollout section

5. Update VERSION_HISTORY.md

Register architecture expansion entry

Optional:

Update Master Blueprint if ecosystem scope expands

---

# Level 2 — Add New Module

Example:

UTI-GEAR-007

Required Steps:

1. Create module file

/docs/modules/UTI-XXXX.md

2. Register module in ARCH_MASTER.md

Add module definition

3. Register module in FEATURE_ROADMAP.md

Assign execution version

4. Run documentation sync

node scripts/update-docs.js

Optional:

Update VERSION_HISTORY.md after activation

---

# Level 3 — Add New Intelligence Index

Example:

Heat Adaptation Capacity Index

Required Steps:

1. Update CORE MODEL ENGINE definition

ARCH_MASTER.md

2. Register dataset ownership

Master Blueprint

3. Register feature-store ownership

SYSTEM_OVERVIEW.md

Optional:

Create next architecture baseline snapshot

ARCHITECTURE_BASELINE_vX.X.md

---

# Level 4 — Engine Order Change (High Risk)

Example:

Move CONTEXT ENGINE after ENVIRONMENT ENGINE

Required Steps:

1. Update Master Blueprint

Reflect reasoning pipeline change

2. Update ARCH_MASTER.md

Update layer ordering

3. Run architecture consistency validation

node scripts/check-architecture-consistency.js

4. Generate new architecture baseline snapshot

ARCHITECTURE_BASELINE_vX.X.md

Mandatory rule:

Engine order change always requires baseline update

---

# Level 5 — Dataset Ownership Change

Example:

Move Gear dataset from Context Engine → Gear Engine

Required Steps:

1. Update Master Blueprint dataset architecture

2. Update SYSTEM_OVERVIEW.md

3. Update ARCH_MASTER.md

4. Run documentation sync

node scripts/update-docs.js

---

# Level 6 — Introduce New Intelligence Engine Domain

Example:

Nutrition Engine
Recovery Engine
Sleep Engine
Injury Risk Engine

Required Steps:

1. Create ADR decision

/docs/ADR/ADR-XXX-new-engine-domain.md

2. Update Master Blueprint

Add ecosystem capability

3. Create layer spec file

/docs/layers/UTI-XXXX-ENGINE-LAYER.md

4. Register layer

node scripts/register-layer-from-spec.js UTI-XXXX-ENGINE-LAYER

5. Update FEATURE_ROADMAP.md

Assign rollout version

6. Update VERSION_HISTORY.md

Register architecture expansion entry

7. Generate new architecture baseline snapshot (recommended)

ARCHITECTURE_BASELINE_vX.X.md

---

# Mandatory Architecture Safety Rules

Rules enforced across all ACP levels:

Layers must be registered before modules
Modules must define inputs and outputs
Modules must belong to a registered engine layer
Prediction logic cannot bypass Context Engine
Environment signals must remain upstream of Race Modeling
AI Coach Engine must remain downstream from Season Engine
Derived indices must map to dataset ownership
Feature-store features must map to engine ownership

Violating these rules creates architecture drift risk.

---

# Documentation Sync Commands

Standard ACP execution commands:

node scripts/update-docs.js
node scripts/check-architecture-consistency.js
node scripts/check-layer-consistency.js
node scripts/check-doc-consistency.js

Run after each architecture change.

---

# Architecture Drift Prevention Strategy

Architecture drift indicators:

module missing from ARCH_MASTER
module missing from FEATURE_ROADMAP
module missing from VERSION_HISTORY
layer missing from baseline snapshot
feature without dataset owner
prediction index without engine owner

Resolution:

Run consistency scripts
Update missing documentation layer
Regenerate reports

---

# Architecture Baseline Versioning Policy

Create new baseline snapshot when:

engine order changes
new engine introduced
prediction pipeline modified
dataset ownership changes
core feature-store schema changes

Naming format:

ARCHITECTURE_BASELINE_v1.1.md
ARCHITECTURE_BASELINE_v1.5.md
ARCHITECTURE_BASELINE_v2.0.md

---

# End of Architecture Change Protocol v1.0

