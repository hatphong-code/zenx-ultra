# CLAUDE.md

Guidance for Claude Code / Codex when working in this repository.

Last updated: 2026-07-14

## Project overview

ZenX Ultra is a race-aware training and intelligence platform for ultra trail runners.

- Frontend: React 18 + Vite + Framer Motion.
- Backend: Firebase Hosting, Firestore, Cloud Functions.
- Language: JavaScript.
- Production: `https://ultra.zenx.asia`.
- Firebase project: `zenx-ultra`.

## Commands

```bash
npm run dev
npm run build
npm run audit:design
npm run check:encoding
firebase deploy --only hosting
```

Cloud Functions live under `functions/`. Deploy functions only when a task explicitly changes backend/function behavior.

## Read order before meaningful work

1. `docs_v2/00_truth/SOURCE_OF_TRUTH.md`
2. `docs_v2/01_sprint/CURRENT_SPRINT.md`
3. `docs_v2/01_sprint/HANDOFF.md`
4. Relevant canonical spec under `docs_v2/00_truth/` or `docs_v2/03_modules/`

Archived docs and old sprint briefs are historical unless explicitly reactivated.

## Current product baseline

Implemented and deployed:

- Race campaign architecture and Registered-first training focus.
- Pre-race statuses: Target, Registered, Cancelled.
- Post-race outcomes: Finished, DNF, DNS; system inference is assistive and user-overridable.
- AI Coach Race Week Mode from D-7 for nearest Registered race.
- Coach/Training continuity across cancellation, focus-race changes and race-distance changes.
- Strava OAuth/sync, including support activities such as Strength/WeightTraining/Yoga/Workout.
- Strength focus update flow from Dashboard and Training History.
- Athlete Profile v2 with declared/learned/effective layers and completeness guards.
- Admin Config foundation and polish across General, Milestones, Dashboard, Permissions, Integrations, DataLog, Registry, Import Profiles and Affiliate foundation.
- AI Admin Import evidence-bound parsing and non-UTMB service-image merge.
- UI foundation: two-font design system, shared tokens/primitives, `SectionLabel`, strict design-token audit.

Deferred/blocked:

- PDF Export: deferred by product decision.
- Garmin/COROS/Suunto adapters: blocked by provider approval/credentials.
- Behavior/Season/ML feature store: blocked by representative longitudinal data.
- Production affiliate/payment: requires legal, partner and payment decisions.

## Architecture rules

- Engine logic never belongs in UI components.
- Firestore operations never belong in pure engine modules.
- Cloud/API secrets never belong in client code.
- AI may explain/recommend but must not override deterministic engine ownership.
- Race/Coach/Training changes must preserve already completed training data.
- User data lives under `/users/{uid}` and is protected by Firestore rules.

## Important source areas

```text
src/
  App.jsx
  pages/
    Dashboard.jsx
    TrainingPage.jsx
    RacePage.jsx
    CoachPage.jsx
    GearPage.jsx
    ProfilePage.jsx
    admin/
  components/
    ui/
  lib/
    db/
    engines/
    i18n/
functions/
  index.js
docs_v2/
```

## UI foundation rules

User-facing app:

- Fonts: `Noto Serif Display` for display/page titles; `Hanken Grotesk` for body/UI/data/labels.
- Use CSS tokens from `src/lib/theme/tokens.js` and runtime vars from `applyThemeVars.js`.
- Use `SectionLabel` for section/group labels:
  - default / `variant="rule"`: section-level label with thin inline accent-gradient rule.
  - `variant="group"`: in-card marker-left group label.
  - `variant="underline"`: experimental fallback only.
- First-level subtabs use underline navigation: active `--z-accent`, inactive `--z-label`.
- New UI must pass `npm run audit:design`.

Admin:

- Use Admin/Topo Atlas primitives and tokens.
- Do not migrate Admin to the user-facing theme unless explicitly requested.

## Verification baseline

For frontend/UI work:

```bash
npm run audit:design
npm run check:encoding
npm run build
```

Deploy hosting only after build passes and the user requested or expects production testing.

## Worktree rules

- Preserve user changes.
- Do not run destructive git commands unless explicitly requested.
- Commit messages should describe the actual shipped change.
- Keep docs updated when behavior/design/architecture changes.

## Quality bar

- No placeholders in deployed code.
- No TODOs for active behavior.
- No accidental console logs.
- No mojibake in newly edited docs or UI copy.
- No new hard-coded user-facing font/spacing/color regressions.

---

Canonical truth lives in `docs_v2/00_truth`; this file is an execution guide.
