# ZenX Design System - User-Facing UI Canonical Spec

Version: v2.0
Status: Canonical
Last reconciled: 2026-07-14
Scope: User-facing pages only - Dashboard, Training, Race, Gear, Coach, Checklist, Profile, Login/Strava surfaces.
Out of scope: Admin / Topo Atlas; see ADMIN_SYSTEM_SPEC.md and src/pages/admin/adminTokens.js.

## 1. Principles

- Stillness in Motion: calm interface, strong hierarchy, no decorative noise.
- System over Emotion: UI communicates evidence and state before motivation.
- Operational premium: cockpit-like, precise, mobile-first.
- Progressive disclosure: show what the athlete needs at the current phase; avoid full-detail overload.
- Data never lies: semantic colors must not invert meaning between dark/light themes.

## 2. Canonical runtime

Design tokens live in:

- src/lib/theme/tokens.js
- src/lib/theme/applyThemeVars.js
- fallback root vars in src/index.css

New user-facing UI must use CSS variables and shared primitives. Hard-coded user-facing fonts, spacing and hex colors are regressions unless explicitly allowlisted by npm run audit:design.

## 3. Fonts

ZenX Ultra uses a two-font system.

| Role | Token | Font |
|---|---|---|
| Display/page title/race name | --z-font-display | Noto Serif Display |
| Body/UI/data/labels/controls | --z-font-body | Hanken Grotesk |

Compatibility aliases may exist during migration:

- --z-font-serif -> display
- --z-font-sans -> body
- --z-font-mono -> body

Do not introduce DM Mono, a raw monospace stack, or another third user-facing font in new code.

## 4. Type tokens

Use runtime tokens:

- --z-text-xs
- --z-text-sm
- --z-text-md
- --z-text-base
- --z-text-lg
- --z-text-xl
- --z-text-2xl
- --z-text-3xl

Tracking tokens:

- --z-tracking-tight
- --z-tracking-normal
- --z-tracking-wide
- --z-tracking-caps
- --z-tracking-label

Section/group labels use --z-tracking-label. Body/prose should not use decorative letter spacing.

## 5. Spacing tokens

Use the --z-space-* scale.

| Token | px |
|---|---:|
| --z-space-0 | 0 |
| --z-space-05 | 2 |
| --z-space-1 | 4 |
| --z-space-15 | 6 |
| --z-space-2 | 8 |
| --z-space-25 | 10 |
| --z-space-3 | 12 |
| --z-space-35 | 14 |
| --z-space-4 | 16 |
| --z-space-5 | 24 |
| --z-space-6 | 32 |
| --z-space-7 | 40 |
| --z-space-8 | 48 |
| --z-space-9 | 56 |
| --z-space-10 | 64 |

Use --z-card-pad and --z-section-gap for card and major section rhythm.

## 6. Color semantics

Use semantic tokens:

- Neutrals: --z-bg, --z-card, --z-panel, --z-border, --z-border-muted
- Text: --z-t1, --z-t2, --z-label, --z-muted, --z-dim
- Accent/status: --z-accent, --z-green, --z-indigo, --z-purple, --z-amber, --z-yellow, --z-red
- Brand/provider/qualification tokens are exposed as --z-brand-* and --z-qual-*

Dark theme is cool/dark. Light theme is warm/light. Do not expose warm-dark or cool-light as shipped user-facing modes unless product explicitly changes theme strategy.

## 7. SectionLabel

File: src/components/ui/SectionLabel.jsx

Canonical usage:

```jsx
<SectionLabel>ENGINE SCORES</SectionLabel>
<SectionLabel variant="rule">7-DAY STRUCTURE</SectionLabel>
<SectionLabel variant="group">RACE GEAR ROTATION</SectionLabel>
```

Variants:

| Variant | Usage | Visual |
|---|---|---|
| default / rule | section-level labels | text + thin inline accent-gradient rule |
| group | in-card subgroup labels | marker-left accent bar + neutral text |
| panel | larger top-level panel section when needed | same typography family, stronger hierarchy |
| underline | experimental fallback only | not active standard |

Rules:

- Font: --z-font-body, weight 800.
- Tracking: --z-tracking-label.
- Text: neutral --z-t1.
- group marker uses --z-accent.
- Do not recolor group-label text for semantic meaning. Use badges, helper text or scorebars instead.

## 8. First-level subtabs

First-level page subtabs use underline navigation, not pill/segmented containers.

Applies to:

- Training: Overview / Weekly Log / Session / History
- Coach: This Week / Chat / Plan / History
- Race journey/prep tabs
- Gear tabs
- Checklist first-level tabs if present

Rules:

- Active text and underline: --z-accent.
- Inactive text: --z-label.
- Font: --z-font-body.
- Uppercase, weight 700, tokenized spacing.
- Pills/segmented controls are reserved for filters, toggles and compact secondary choices.

## 9. Shared primitives

Prefer shared primitives from src/components/ui:

- SectionLabel
- Kicker
- MetricLabel
- MetricValue
- CardTitle
- HelperText
- ActionText
- StatusBadge
- Button
- TabBar
- ZCard
- EmptyState

Avoid page-local replacements for section labels, tab labels, badges, card shells and repeated metric patterns.

## 10. Mobile-first rules

- Design for 390px first.
- Use one primary answer per viewport.
- Keep cards scannable; avoid dense multi-column detail on mobile.
- Touch targets should be comfortable; avoid hover-only behavior.
- Landscape mobile must remain navigable and scrollable.

## 11. Race page information architecture

Race page has two phases:

1. Journey/training/readiness: race selection, RSI/Prediction/Coach training focus.
2. Preparation: gear, checklist and detailed logistics closer to race day.

Do not surface every checklist/gear/logistics detail immediately after race selection. Timing and context determine prominence.

## 12. Verification

Before deploy for UI work:

```bash
npm run audit:design
npm run check:encoding
npm run build
```

Design-token audit must pass unless a deliberate allowlist update is part of the task.

## 13. Changelog

| Version | Date | Notes |
|---|---|---|
| v2.0 | 2026-07-14 | Reconciled production design system: two-font UI, tokenized spacing/type, SectionLabel rule/group hierarchy, inactive subtab contrast, strict design-token audit. |
