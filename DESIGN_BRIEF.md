# DESIGN_BRIEF.md

Template for visual/product design handoff. This file is not the canonical design system; canonical rules live in docs_v2/00_truth/ZENX_DESIGN_SYSTEM.md.

Last updated: 2026-07-14

# DESIGN BRIEF - [Sprint / Surface Name]

Date: [YYYY-MM-DD]
Author: [Designer / AI]
Status: READY FOR IMPLEMENTATION

## 1. Scope

| Item | Type | Purpose |
|---|---|---|
| [Screen/component] | New / update | [Why this exists] |

## 2. Required user flow

```text
Step 1 -> ...
Step 2 -> ...
Step 3 -> ...
```

## 3. Data shown

List every field the UI needs to display, including fallback/empty states.

```text
- fieldName: source, format, fallback
```

## 4. States

- Loading
- Empty
- Ready
- Error
- Permission/blocked
- Dirty/unsaved if relevant

## 5. ZenX user-facing design rules

Use current user-facing tokens:

- Display font: var(--z-font-display) -> Noto Serif Display.
- Body/UI font: var(--z-font-body) -> Hanken Grotesk.
- Do not introduce a third user-facing font.
- Use spacing tokens --z-space-*; no hard-coded spacing in new UI.
- Use text tokens --z-text-*; no numeric local font sizes unless justified.
- Use semantic color tokens --z-*; no inline hex colors in user-facing surfaces.

Canonical components:

- Section-level label: SectionLabel default / variant="rule".
- In-card group label: SectionLabel variant="group".
- First-level subtabs: shared TabBar or the Coach equivalent; active --z-accent, inactive --z-label.
- Cards/buttons/status: prefer shared primitives from src/components/ui.

## 6. Admin design rules

Admin uses Topo Atlas via Admin primitives/tokens:

- src/pages/admin/adminTokens.js
- src/pages/admin/AdminPrimitives.jsx

Do not mix user-facing theme tokens into Admin surfaces unless an existing Admin primitive does so intentionally.

## 7. Mobile-first constraints

- Design at 390px first.
- Touch targets should be comfortable for mobile use.
- No hover-only interaction.
- Avoid trapped scroll areas unless the page explicitly requires them.
- Landscape mobile must remain navigable.

## 8. Handoff requirements

The implementation handoff must include:

- Exact component hierarchy.
- Data contract and source.
- Copy/i18n requirements.
- Interaction notes.
- Known out-of-scope items.

## 9. Out of scope

```text
- [Thing that looks related but is not part of this sprint]
```

Canonical reference: docs_v2/00_truth/ZENX_DESIGN_SYSTEM.md
