# ZenX Ultra — Theme Implementation Handoff

Complete kit to migrate the **user front-end** to one canonical cool-teal theme
(dark + light) that actually flips. Produced by Claude.ai (design) for Claude Code
(implementation), per `DESIGN_BRIEF.md`.

## Read first
- **`THEME_MIGRATION.md`** — the step-by-step playbook (App wrap → Dashboard edits →
  codemod → manual fixups → verify) + full hex→token table + file checklist.

## Drop-in source (`src/lib/theme/`)
- `tokens.js` — canonical cool/warm × dark/light values (source of truth, ported
  from the prototype's `zenx-theme.jsx`). Cool is the brand default.
- `applyThemeVars.js` — writes every token as `--z-*` (+ `--z-*-rgb` for tints).
- `ThemeProvider.jsx` — owns dark/light (persists `zenx-ultra-theme`), exposes `useTheme()`.

## Codemod (`scripts/migrate-theme.mjs`)
```bash
node scripts/migrate-theme.mjs            # dry run + manual-fixup report
node scripts/migrate-theme.mjs --write    # apply (.bak backups)
```
Rewrites literal hex / `rgba()` → `var(--z-*)` across `src/pages` + `src/components`,
**skips `admin/`**, and lists the `${col}30` template-alpha sites for manual conversion.

## Proof it works (`_sample/`)
Ran the exact transform on your real pages:
- `CoachPage.before.jsx` → `CoachPage.after.jsx` — **161** auto-replacements, **0** manual.
- `GearPage.before.jsx` → `GearPage.after.jsx` — **51** auto, **5** manual (all `${statusColor}NN`, listed).
Diff them to see precisely what the codemod does before running it on the repo.

## Scope
- **In:** Dashboard shell + Training / Race / Coach / Gear / Checklist pages + shared `ui/` components.
- **Out:** `src/pages/admin/**` (Topo Atlas palette stays), provider brand logos
  (Strava `#FC4C02` etc.), and intentional data-series palettes (training-type /
  qualification-category colors).

## Visual spec
`ZenX Ultra Home.html` (the prototype) is the reference for each tab's **subtab
layout** in this theme. Subtab keys mirror production (`mode` / `activeTab`):
- Training: `training` · `log` · `session` · `history`
- Race: `races` · `rsi` · `predict` · `checklist`
- Coach: `week` · `chat` · `plan` · `history`
- Gear: `list` · `addShoe` · `addPole`
