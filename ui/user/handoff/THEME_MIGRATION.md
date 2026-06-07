# ZenX Ultra — Theme Migration (cool-teal, dark + light)

**Goal:** make every USER-facing screen obey one theme source of truth and flip
dark ⇄ light correctly. Today the shell (`Dashboard.jsx`) sets a few `--z-*` vars,
but the five feature pages hardcode hex (`#00C896`, `#1E2535`, …) and don't flip.

**Canonical palette:** the prototype's cool-teal (`handoff/src/lib/theme/tokens.js`,
ported verbatim from `zenx-theme.jsx`). **Admin keeps "Topo Atlas"** — out of scope.

---

## What's in this kit

```
src/lib/theme/tokens.js          # cool/warm × dark/light values (source of truth)
src/lib/theme/applyThemeVars.js  # tokens → --z-* CSS vars (+ --z-*-rgb triplets)
src/lib/theme/ThemeProvider.jsx  # owns dark/light, persists, writes vars; useTheme()
scripts/migrate-theme.mjs        # codemod: hardcoded hex → var(--z-*) across pages
```

---

## Step 1 — drop in the theme module

Copy `src/lib/theme/*` into the repo. No deps. `tokens.js`/`applyThemeVars.js` are
plain ESM; `ThemeProvider.jsx` is React.

## Step 2 — wrap the tree (`src/App.jsx`)

```diff
+ import { ThemeProvider } from "./lib/theme/ThemeProvider";

  return (
    <LangProvider uid={uid}>
-     <Dashboard user={user} onSignOut={handleSignOut} />
+     <ThemeProvider>
+       <Dashboard user={user} onSignOut={handleSignOut} />
+     </ThemeProvider>
    </LangProvider>
  );
```

(Admin route stays as-is — do **not** wrap `AdminApp` in `ThemeProvider`.)

## Step 3 — let the shell read the context (`src/pages/Dashboard.jsx`)

The provider now owns mode + writes the vars, so delete the local copies:

```diff
- const THEME_KEY = "zenx-ultra-theme";
- function themeTokens(mode) { /* …big object… */ }

  export default function Dashboard({ user, onSignOut }) {
-   const [themeMode, setThemeMode] = useState(() => { … localStorage … });
-   const z = themeTokens(themeMode);
+   const { mode: themeMode, toggle: toggleThemeMode } = useTheme();
```

```diff
- function toggleThemeMode() { … setThemeMode … localStorage … }
- useEffect(() => { document.body.style.background = z.bodyBg;
-   document.documentElement.style.colorScheme = z.mode; }, [z.bodyBg, z.mode]);
```

`rootStyle` no longer needs to inject `--z-*` (they're on `:root` now). Reduce it to:

```diff
- const rootStyle = { ...S.root, background: z.bg, color: z.t1,
-   "--z-bg": z.bg, "--z-card": z.card, /* …all the manual vars… */ };
+ const rootStyle = { ...S.root, background: "var(--z-bg)", color: "var(--z-t1)" };
```

Then replace remaining `z.<key>` reads in the header/nav with `var(--z-*)`
(e.g. `borderBottomColor: z.border` → `borderBottomColor: "var(--z-border)"`,
nav active `"#00C896"` → `"var(--z-accent)"`). `import { useTheme } from "../lib/theme/ThemeProvider";`

## Step 4 — run the codemod on the feature pages

```bash
node scripts/migrate-theme.mjs            # dry run: see what changes + the manual list
node scripts/migrate-theme.mjs --write    # apply (.bak backups written next to each file)
```

It rewrites literal hex + `rgba(r,g,b,a)` literals → `var(--z-*)` /
`rgba(var(--z-*-rgb), a)` in **src/pages** + **src/components** (skips **admin/**).

## Step 5 — fix the reported template-alpha sites by hand

The codemod **lists but never breaks** concatenations like:

```js
background: `${a.accentCol}12`            // ❌ becomes var(--z-accent)12 → invalid
border: `1px solid ${status.col}30`
```

Convert each to an rgb-triplet tint:

```js
background: `rgba(var(--z-accent-rgb), 0.07)`     // 0x12/255 ≈ 0.07
border: `1px solid rgba(var(--z-<tok>-rgb), 0.19)`// 0x30/255 ≈ 0.19
```

When the colour comes from a variable (`status.col`, `a.accentCol`), make that
variable hold a token **name** and tint with it, or expose a small helper:

```js
const tint = (tok, a) => `rgba(var(--z-${tok}-rgb), ${a})`;   // tint("accent", 0.12)
```

There are ~3–4 dozen of these across RacePage/TrainingPage/CoachPage — all in the
codemod's report. Hex→alpha cheat-sheet: `0d`→.05 `12`→.07 `18`→.10 `1a`→.10
`22`→.13 `28`→.16 `30`→.19 `40`→.25 `4d`→.30 `66`→.40 `80`→.50.

## Step 6 — verify

- Toggle ☀/🌙 on every tab → all surfaces, text, borders, accents flip.
- `grep -rn '#[0-9A-Fa-f]\{6\}' src/pages --exclude-dir=admin` → only intentional
  one-offs remain (chart series palettes, provider brand logos like Strava `#FC4C02`).
- Provider logos, qualification category colors, and data-series palettes are
  **meant** to stay literal — leave them.

---

## Hex → token reference

| Hardcoded (dark)            | Token            | CSS var               |
|-----------------------------|------------------|-----------------------|
| `#080C14` `#0D1622`         | bg               | `var(--z-bg)`         |
| `#1A2335`                   | card             | `var(--z-card)`       |
| `#1E2535`                   | panel            | `var(--z-panel)`      |
| `#1E2D42`                   | border           | `var(--z-border)`     |
| `#2D3A4F`                   | border-muted     | `var(--z-border-muted)` |
| `#E8F2EE`                   | t1               | `var(--z-t1)`         |
| `#C8DED8` `#CFE3DC`         | t2               | `var(--z-t2)`         |
| `#A0BEB6` `#AECEC4`         | label            | `var(--z-label)`      |
| `#7FA898` `#90B5AA`         | muted            | `var(--z-muted)`      |
| `#4A5E72` `#728E84`         | dim              | `var(--z-dim)`        |
| `#00C896`                   | accent (=green)  | `var(--z-accent)`     |
| `#6C7EF0` `#6C8EEF`         | indigo           | `var(--z-indigo)`     |
| `#8B6FD4`                   | purple           | `var(--z-purple)`     |
| `#EF9F27` `#F5A623`         | amber            | `var(--z-amber)`      |
| `#F7C940`                   | yellow           | `var(--z-yellow)`     |
| `#E05555` `#E05252`         | red              | `var(--z-red)`        |

Light-mode values for every token live in `tokens.js` and apply automatically —
you never write a light hex anywhere.

## Files to migrate (user front-end)

- `src/pages/Dashboard.jsx`  (Step 3 by hand; rest via codemod)
- `src/pages/TrainingPage.jsx`  → Overview · Week Log · Session · History
- `src/pages/RacePage.jsx`      → My Races · RSI Calc · Prediction · Checklist
- `src/pages/CoachPage.jsx`     → This Week · Chat · Plan · History
- `src/pages/GearPage.jsx`      → List · Add Shoe · Add Pole
- `src/pages/ChecklistPage.jsx`
- `src/components/**`  (SectionLabel, ScoreBar, BlockBadge, ui/*)

**Do NOT migrate:** `src/pages/admin/**` (Topo Atlas palette is intentional).

## Design reference

The prototype `ZenX Ultra Home.html` is the visual spec for each tab's **subtab
layout** in this theme — open it, toggle Tweaks to land on any subtab, match the
structure. Subtab inventories above mirror the production `mode`/`activeTab` keys.
