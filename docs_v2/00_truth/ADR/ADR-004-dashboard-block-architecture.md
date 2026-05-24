# ADR-004 — Dashboard Modular Block Architecture Strategy

Status: accepted  
Date: 2026-04-25  
Owner: Phong  
Layer: Presentation Architecture  

---

## Context

The Ultra Training Intelligence dashboard originally used inline JSX structures
for input panels and layout rendering.

This approach created several limitations:

- duplicated UI structures
- difficult styling updates
- limited scalability for future UI modules
- weak compatibility with localization engine
- weak compatibility with context-mode switching

Future roadmap requirements include:

- Presentation Engine modularization
- Localization Engine integration
- Context Mode UI switching
- Race Goal Setup panel expansion
- AI Coach visualization panels

---

## Decision

Adopt modular block-based dashboard architecture using reusable UI components:

- FormInputBlock.jsx
- SectionBlock.jsx
- PanelCard.jsx
- ContextModeSelector.jsx

Dashboard.jsx becomes a layout orchestration layer instead of a rendering-heavy component.

---

## Consequences

Positive:

- scalable UI architecture
- consistent styling control
- localization-ready component structure
- context-mode compatible rendering pipeline
- easier onboarding for future contributors
- Presentation Engine layer alignment with ARCH_MASTER.md

Tradeoffs:

- slightly increased component abstraction complexity
- additional file structure required

---

## Future Revisit Conditions

This decision should be reviewed if:

- dashboard transitions to server-driven UI rendering
- UI layer migrates to design-system-first architecture
- mobile-native UI client replaces web dashboard