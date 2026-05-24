# ADR-002 — Tailwind as Primary UI Styling System

Status: accepted  
Date: 2026-04-25  
Owner: Phong  
Layer: Presentation Architecture  

---

## Context

Ultra Training Intelligence dashboard requires:

- fast UI iteration speed
- consistent styling across components
- reusable UI building blocks
- compatibility with context-mode rendering
- compatibility with localization engine
- scalable component-based architecture

Initial styling approaches considered:

- traditional CSS stylesheets
- CSS modules only
- Tailwind utility-first styling system
- hybrid Tailwind + component-level CSS modules

Future roadmap requirements include:

- Presentation Engine modularization
- context-aware UI rendering modes
- multi-language UI support
- dashboard block-level abstraction
- AI Coach visualization panels

---

## Decision

Adopt Tailwind CSS as the primary styling system.

Use hybrid styling strategy:

Tailwind handles:

- layout
- spacing
- typography
- responsive behavior
- theme switching readiness

CSS modules handle:

- component identity styling
- reusable card styling
- chart styling
- theme token overrides

Global theme definitions handled via:

theme.css

---

## Consequences

Positive:

- rapid UI development speed
- consistent spacing and typography
- easier component reuse
- localization-ready layout structure
- context-mode compatible styling pipeline
- reduced CSS duplication risk
- scalable Presentation Engine alignment

Tradeoffs:

- utility-class verbosity in JSX
- learning curve for contributors unfamiliar with Tailwind
- dependency on Tailwind build tooling

---

## Future Revisit Conditions

This decision should be reviewed if:

- dashboard migrates to a design-system-first architecture
- native mobile UI replaces web dashboard
- enterprise branding system requires token-driven styling engine