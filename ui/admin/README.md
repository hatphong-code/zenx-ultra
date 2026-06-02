# Handoff — ZenX Admin Redesign

## Overview

A redesign of the ZenX (ultra-trail running app) admin panel. The current admin at `src/pages/admin/` uses a mixed light-content / dark-chrome layout that feels generic and crowded — particularly the Races tab where the race-edit form fights the race list for space in a 4-column layout.

This handoff delivers a **trail-running flavored** admin in two variants (Topo Atlas — dark; Race Bib — light/kraft-paper) with:

- A **3-pane Races layout** with the race edit/create form moved to a **side drawer** so it stops competing with the race list
- **Race cards** with inline elevation profile sparklines, difficulty stripe, and key stats grid
- A **topographic contour ambient pattern** under panels, sized and colored from the theme
- Reworked **Gear / Users / Import / Seed** tabs at visual parity
- A consolidated **theme system** (one source of truth for color/type/spacing) replacing the current per-component style sprawl

## About the Design Files

The files in this bundle are **design references** created as a React-in-HTML prototype loaded through Babel. They are not production code — Firestore, auth, real CRUD handlers, persistence, and the existing admin routing are all mocked or stubbed.

Your job is to **recreate these designs inside the existing ZenX codebase** (Vite + React + Firebase) — reusing real Firestore hooks, real `<AdminApp />` shell, real CRUD helpers — while adopting the visual language, layout structure, and interaction patterns shown here.

The HTML prototype is at `Admin Redesign.html`. Open it in a browser to interact with it; toggle the **Tweaks** panel (bottom-right) to switch between the two variants.

## Fidelity

**High-fidelity** for the Races tab (target for the first PR).
**High-fidelity visuals, sketch-level interactivity** for Gear / Users / Import / Seed tabs — the visuals, type, color, layout are pixel-correct, but most controls are non-functional and would need to be wired to existing logic. The current code for those tabs already has the right CRUD wiring; the work is mainly applying the new visual language.

Final colors, typography, spacing, and shadows in this bundle are authoritative — copy them exactly.

---

## Variants

The design supports two visual variants. **Default is Topo Atlas**; Race Bib is an alternative for users who prefer light UI.

| Aspect       | Topo Atlas (default)               | Race Bib                            |
|--------------|------------------------------------|-------------------------------------|
| Mode         | Dark                               | Light                               |
| Page bg      | `#0A0E12` (deep midnight)          | `#F1ECE2` (kraft paper)             |
| Surface      | `#11171E`                          | `#FBF8F1`                           |
| Sidebar      | `#0C1116`                          | `#1A1814` (dark for contrast)       |
| Display font | Space Grotesk 700                  | Archivo Black 400                   |
| Body font    | IBM Plex Sans                      | Manrope                             |
| Mono font    | JetBrains Mono                     | JetBrains Mono                      |
| Primary CTA  | `#E27D60` (sunset)                 | `#D9352A` (race red)                |
| Accent       | `#F4B860` (alpenglow gold)         | `#C7531C` (bib orange)              |
| Success      | `#4FB3A9` (glacier teal)           | `#2E6D4F` (pacer green)             |

Wire variant selection through the existing tweak/theme pref or a user setting. Default = Topo Atlas.

---

## Design Tokens

### Colors — Topo Atlas (canonical names below; map to your `ADMIN_COLORS` exports)

| Token              | Hex / rgba                       | Use                                            |
|--------------------|----------------------------------|------------------------------------------------|
| `bg`               | `#0A0E12`                        | page background                                |
| `bgInk`            | `#070A0D`                        | outermost / behind everything                  |
| `surface`          | `#11171E`                        | panels, race cards, drawer                     |
| `surfaceAlt`       | `#161D26`                        | alt panel surface, drawer header               |
| `surfaceRaised`    | `#1A222D`                        | hover / raised cards                           |
| `surfaceInset`     | `#0D1217`                        | inputs, embedded stat tiles, log boxes         |
| `sidebarBg`        | `#0C1116`                        | left rail, topbar                              |
| `border`           | `#1E2731`                        | most borders                                   |
| `borderStrong`     | `#2A3540`                        | hover border, sidebar separator                |
| `ink`              | `#EAEFE9`                        | headings (cream summit)                        |
| `inkMuted`         | `#9FAEA7`                        | body text, secondary copy                      |
| `inkSubtle`        | `#5C6E73`                        | labels, captions                               |
| `inkFaint`         | `#3C4853`                        | disabled, dividers in text                     |
| `summit`           | `#F4B860`                        | alpenglow gold — primary accent, highlights    |
| `summitBg`         | `rgba(244,184,96,0.10)`          | summit accent tint                             |
| `summitBorder`     | `rgba(244,184,96,0.30)`          | summit accent border                           |
| `trail`            | `#E27D60`                        | sunset orange — primary CTA, admin badge       |
| `trailBg`          | `rgba(226,125,96,0.10)`          | trail tint                                     |
| `trailBorder`      | `rgba(226,125,96,0.30)`          | trail border                                   |
| `glacier`          | `#4FB3A9`                        | success, completed, glacier teal               |
| `glacierBg`        | `rgba(79,179,169,0.10)`          | glacier tint                                   |
| `glacierBorder`    | `rgba(79,179,169,0.30)`          | glacier border                                 |
| `sky`              | `#7FA2C8`                        | info blue, UTMB qualifier, announced status    |
| `skyBg`            | `rgba(127,162,200,0.10)`         |                                                |
| `skyBorder`        | `rgba(127,162,200,0.30)`         |                                                |
| `blood`            | `#C25450`                        | danger, delete, sign-out                       |
| `bloodBg`          | `rgba(194,84,80,0.12)`           |                                                |
| `bloodBorder`      | `rgba(194,84,80,0.30)`           |                                                |
| `purple`           | `#A78BC9`                        | series, AI/coach                               |

Race Bib equivalents are in `theme.jsx` (the `RACE_BIB` object). Same token names, different values.

### Typography

- **Display** (`Space Grotesk` 700, letter-spacing `-0.01em`): used for headings 15–28 px, big numeric stats. Use this for **anything that should feel like a race banner**.
- **Body** (`IBM Plex Sans` 400/500/600): all paragraph text, table cells, button labels, descriptions. 12–14 px.
- **Mono** (`JetBrains Mono` 400/500/600): all labels/kickers (uppercase, letter-spacing `0.14–0.18em`), IDs, dates, file paths, race-card meta. **All caption-style text uses mono** — this is the strongest visual rhythm in the design.

Sizes used:
- 9 px mono uppercase — kickers, table headers
- 10 px mono uppercase — labels, badges, buttons-secondary
- 11 px mono — meta lines, breadcrumbs, IDs
- 12 px body — most text
- 13 px body — input text, button labels
- 14 px body — list rows
- 15 px display — sub-headings
- 17 px display — long event name
- 18 px display — large stat numbers
- 20 px display — race name
- 22 px display — section title, event short name
- 28 px display — page title

### Spacing

`4, 6, 8, 10, 12, 14, 16, 20, 24, 32` — no other values used. Grid gutters between panels: `1px` (the border).

### Radius

`3 (pill), 4 (badge), 5 (small btn), 6 (button, input), 8 (stat tile), 10 (card), 12 (large card)`.

### Shadow

```
sm:  0 1px 0 rgba(255,255,255,0.02), 0 8px 24px rgba(0,0,0,0.25)   (dark)
sm:  0 1px 0 rgba(0,0,0,0.04), 0 4px 16px rgba(0,0,0,0.04)         (light)
modal: -24px 0 60px rgba(0,0,0,0.55)   (drawer)
```

---

## Layout — Global Shell

```
┌──────────────────────────────────────────────────────────────┐
│  Topbar — 60 px high, sidebar bg, topo pattern beneath       │
│  [ZenX logo + Admin pill]  …spacer…  [tabs]  [avatar][out]   │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  Tab content fills remaining viewport                        │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

### Topbar

- Height `60 px`, padding `0 20px`, background `sidebarBg`, border-bottom `1px solid #1A2128` (dark variant).
- Behind everything: `<TopoPattern>` SVG at 40% opacity (see Components section).
- **Left:** `<ZenXLogo />` — inline SVG (4-peak topographic motif using `summit` + `trail` colors) + "ZenX" wordmark in display font 18 px 800. Followed by a small "ADMIN" pill: `9 px mono uppercase`, `trail` color on `trailBg` with `trailBorder`.
- **Right cluster (margin-left: auto):** 5 tab buttons → vertical divider → avatar circle (30 px, linear-gradient `summit → trail`) → Sign-out button (mono uppercase, `blood` color, border `bloodBorder`).
- **Tab button:** 7 × 10 padding, mono 10 px uppercase, `inkSubtle` text, icon left. Active: background `trailBg`, border `trail/55`, color `trail`. Hover (inactive): color brightens to `#C9D4D2`.
  - Two of five tabs use `summit` color instead of `trail` for active state: **Import** and **Seed** (these are "operations" tabs, visually subordinate).

---

## Screen 1 — Races Tab (PRIMARY)

3-column layout. Total available width split as `260px / 1fr / 1.6fr` (min-width-driven).

```
┌──────────┬────────────────┬──────────────────────────────┐
│ BROWSE   │ EVENT          │ RACES                        │
│ RAIL     │ DETAIL +       │ for selected edition         │
│          │ EDITIONS       │                              │
└──────────┴────────────────┴──────────────────────────────┘
```

When Add/Edit Race is triggered, a **drawer slides in from the right** over the Races column (z-index 60, overlay 50, width `min(620px, 70%)`).

### 1a — Browse Rail (left, 260 px)

Background `sidebarBg`. Topo pattern at 50% opacity underneath.

- **Header** (padded `14px 16px 10px`, border-bottom `#1A2128`):
  - Kicker: "Atlas" (mono 10 px uppercase, `summit` at 60% opacity)
  - Title: "Race Registry" (display 18 px 700, `ink`)
- **Continent picker** — 2-column wrap of buttons, padding `12px 12px 8px`, gap 4 px:
  - Each: flex 1, border `#1A2128` (or `summitBorder` active), background `summitBg` active, padding `8 × 10`, radius 6.
  - Left: continent name (body 11 px 600). Right: count (mono 10 px, dim).
  - Disabled (count === 0): opacity 0.35, `cursor: not-allowed`.
- **Search** — full-width input with magnifying glass icon, mono 11 px placeholder "filter events…", background `#070A0D`, border `#1A2128`.
- **Events list** — scroll area:
  - Section label "Events · N" (mono 9 px uppercase, `summit/45`).
  - Each event row: padding `8 × 12`, gap 10, left flag/code stack (32 px wide), then `{nameShort + ★ if flagship}` (display 13 px 700) and `{location}` (body 11 px) underneath.
  - Active row: linear-gradient `summit/22 → transparent`, `border-left: 2px solid summit`, name color = `summit`.
  - Below the list: dashed-border "+ New Event" button, mono 10 px uppercase, `inkSubtle`.

### 1b — Event Detail Pane (middle, 1fr)

Background `surface`, border-right `border`.

- **Header** (padding `16px 20px 14px`, border-bottom `border`):
  - Kicker "Event" + display 22 px event short name + optional flagship pill (`9 px mono uppercase`, "★ Flagship", `summitBg`/`summitBorder`/`summit`).
  - Right: ghost "Edit" button (12 px body 600, border `border`, icon left).
- **Body** (scrollable):
  - Long name (display 17 px 600).
  - Location row: pin icon + "Đà Lạt, Lâm Đồng · VN" (body 12 px `inkMuted`).
  - Character notes (if present): left-bordered quote block — padding `10 × 12`, `border-left: 2px solid summitBorder`, background `surfaceInset`, body 13 px `inkMuted` 1.55 line-height.
  - Tags row: pill chips, mono 10 px, background `surfaceInset`, border `border`, `inkMuted`.
- **Editions section** (border-top, padding `12px 20px 8px`):
  - Header: kicker "Editions · N" + ghost "+ New" button.
  - Each edition card (`8px` gap between):
    - Inactive: background `surfaceAlt`, border `border`.
    - Active: background `summit/10`, border `summitBorder`, plus a 3 px summit left-edge bar absolutely positioned at `-1px`.
    - Top row: display 15 px display name + status pill (color from `getStatusColor`).
    - Date line: mono 11 px `inkMuted`, "2027-01-09 → 2027-01-10 · Topas Travel".
    - **Expanded actions** (only on active edition): top-border dashed `border`, three ghost buttons (Clone / Edit) + website link in mono 10 px right-aligned (`glacier` color, "↗ vhu.run").

### 1c — Races Pane (right, 1.6fr)

Background `bg`. Topo pattern at 40% opacity.

- **Sticky-ish header** (`16px 24px 14px`, border-bottom `border`, background `surface/80` with `backdrop-filter: blur(8px)`):
  - Kicker "VHU 2027 · Races" (mono 10 px uppercase).
  - Title row: display 22 px "4 races" + mono 12 px "198.6 km total · ↑ up to 5,500 m".
  - Right: primary CTA "Add Race" (background `trail`, dark `ink` text, plus icon, padding `7 × 14`).
- **Body** (scrollable, padding `16px 24px 32px`): stack of `<RaceCard>` (see Components).

### 1d — Race Drawer (overlay)

Triggered by Add Race or per-card Edit.

- Overlay: `inset: 0`, `background: rgba(7,10,13,0.7)`, `backdrop-filter: blur(2px)`, fade-in 0.2 s.
- Drawer: anchored top-right-bottom, width `min(620px, 70%)`, background `surface`, `border-left: 1px solid borderStrong`, shadow `-24px 0 60px rgba(0,0,0,0.55)`, slide-in from right 0.25 s `cubic-bezier(0.2,0.7,0.2,1)`.
- **Drawer header**: padding `18 × 24`, background `surfaceAlt`, border-bottom `border`. Kicker "Edit Race" / "New Race" + display 22 px race name. Right: × close button (icon button, `surfaceInset` bg).
- **Body** (scrollable, padding `20 × 24`): grouped form sections, each preceded by a kicker.
  - **Basics**: 2-col grid — Race name (full width), Distance/Elev/Cutoff (with `km`/`m`/`hrs` suffix in mono), Category (select).
  - **Schedule**: Start date + Start time, checkbox "Multi-day race".
  - **Classification**: Difficulty (4-button segmented `B / A / S / SS`, each colored by `getDifficultyColor`, active fills, inactive shows `surfaceInset`), Terrain (select).
  - **Qualifications**: card-style group on `surfaceInset` background — UTMB Running Stones select (0–6) + ITRA points select. When UTMB stones > 0, show an info banner: `skyBg` / `skyBorder` / `sky` text, body 12 px, stone glyph + "X Running Stones — qualifies for UTMB World Series entry".
  - **Data phase**: 4-button row — Announced / Race book / GPX track / Complete. Each button shows a 12 px display title in its phase color (`getPhaseColor`) and a body 10 px description below. Active: tinted bg + colored border.
- **Footer**: padding `14 × 24`, background `surfaceAlt`, border-top `border`. Left (edit mode only): danger Delete button. Right: ghost Cancel + primary "Save Changes" / "Create Race".

---

## Screen 2 — Gear Registry Tab

Single scrolling content area, padding `20px 32px 40px`, topo pattern at 30 % beneath.

- **Header row**: kicker "Gear Registry" + display 28 px `${count} items across the registry`. Right: primary "+ New Item" button.
- **Category filter pills**: row of segmented mono-uppercase chips — `all / safety / hydration / navigation / clothing / nutrition / gear`. Active: `summit` background, `0A0E12` text. Inactive: `surfaceAlt` background, `border` border, `inkMuted`.
- **Cards grid**: `repeat(auto-fill, minmax(340px, 1fr))`, gap 12.

Each `<GearCard>`:
- Background `surface`, border `border`, radius 10, padding `14 × 16`.
- Top row: name (display 15 px) + Vietnamese name (body 12 px `inkMuted`) on the left; category pill on the right (color from category → palette: safety = `trail`, hydration = `sky`, navigation = `purple`, clothing = `glacier`, nutrition = `summit`, gear = `inkMuted`).
- **Stat row** (border-top + border-bottom, padding `8px 0`, gap 16): three `<Stat2>` columns — Weight `${g}g` / Consumable Yes-No / Priority colored by tier (critical = `blood`, high = `summit`, medium = `glacier`).
- **Products section**: kicker "Products · N" + stacked product rows:
  - Each row: padding `6 × 10`, `surfaceInset` background, border `border`, radius 6, gap 8.
  - Cells: brand (body 12 px 600) + model (body 12 px `inkMuted`) → flex spacer → price `${k}₫` (mono 11 px) → "↗ link" / "no link" pill (glacier / inkSubtle).

---

## Screen 3 — Users Tab

Single content area, padding `20px 32px 40px`.

- **Header**: kicker "People" + display 28 px `${count} users · ${admins} admins`. Right: search input (280 px wide, magnifying glass prefix).
- **Table card**: background `surface`, border `border`, radius 10, overflow hidden.
  - **Header row** (`surfaceAlt`, border-bottom, padding `10 × 18`): grid `1fr 110 110 90 90 130`, mono 9 px uppercase column labels.
  - **Data rows** (border-bottom `border`, padding `12 × 18`, same grid):
    - First cell: avatar (34 px, `linear-gradient(135deg, summit40, trail40)`, initials in display 13 px 700) + name (body 13 px 600) + email (mono 11 px subtle).
    - Role cell: `Admin` pill (`trail`) or `User` pill (`inkMuted`).
    - Joined date: mono 11 px.
    - Races count: mono 12 px 600, right-aligned.
    - Last seen: mono 11 px subtle, right-aligned.
    - Action: ghost "Make Admin" or danger "Demote" button, right-aligned.

---

## Screen 4 — Import Tab

Single content area, max-width 1100, padding `20px 32px 40px`.

- **Header**: kicker "AI Ingestion" + display 28 px "Drop a poster. Get a race." + 14 px body subtitle explaining the 3 modes.
- **Mode selector** — 3 cards (grid `1fr 1fr 1fr`, gap 10):
  - Each card: padding `14 × 16`, radius 10, background `surfaceAlt` (inactive) or `surface` (active), border `border` or mode color, active gets `box-shadow: 0 0 0 3px ${color}25`.
  - Top: 32 px icon tile (color-tinted bg + 55-alpha border) + kicker "Mode 01/02/03" in mode color.
  - Body: display 15 px name + body 12 px description.
  - **Mode 01 — Race Import** (color `summit`, icon `flag`): "Posters, race sheets → event + edition + races"
  - **Mode 02 — Checkpoint Table** (color `trail`, icon `clock`): "Cut-off table images → checkpoints with cutoffs"
  - **Mode 03 — GPX Track / Stations** (color `glacier`, icon `mountain`): "Track file → distance & D+ · Stations → CP coords"
- **Workbench** — 2-column card (border `border`, radius 12, divider between):
  - **Left — Input**:
    - Kicker "Input"
    - Dropzone: `border: 2px dashed borderStrong`, radius 10, padding `40 × 20`, background `surfaceInset`. Centered: 48 × 48 icon tile + display 15 px "Drop a race file" + body 12 px subtitle + "browse files" filled button.
    - Textarea labeled "Or paste race announcement" (or "Notes" for mode 3): min-height 100, `surfaceInset` bg, border `border`, radius 6.
    - **CTA**: large primary button "Extract with Claude" with spark icon.
  - **Right — Recent imports**:
    - Kicker "Recent imports"
    - Stack of import rows: `surfaceInset` bg, `border-left: 3px solid statusColor`, padding `10 × 12`. Each shows: 28 px icon tile (kind icon) + label (body 12 px 600) + meta `${ago} · ${items} items` (mono 10 px) + status pill (success = `glacier`, review = `summit`, error = `blood`).
    - Below: info banner with 💡 emoji — `skyBg` / `skyBorder` / `sky` text, body 12 px, tip about poster quality.

---

## Screen 5 — Seed Tab

Single content area, max-width 1100, padding `20px 32px 40px`.

- **Header**: kicker "Operations" + display 28 px "Seed & Migrations".
- **Summary tiles row** — 6 tiles (`repeat(6, 1fr)`, gap 8):
  - Each: background `surface`, border `border`, `border-top: 3px solid ${accent}`, radius 8, padding `14 × 16`.
  - Kicker label + display 28 px count.
  - Order + colors: Continents/`summit`, Countries/`glacier`, Series/`purple`, Events/`sky`, Editions/`trail`, Races/`summit`.
- **Two-column action cards** — `grid: 1.3fr 1fr`, gap 16:
  - **Left — Seed v3 card** (large, padding 20):
    - Header: 36 px database-icon tile (`glacierBg` / `glacierBorder` / `glacier`) + display 16 px "Seed v3 · Schema v3.0" + body 12 px description.
    - Warning banner: `summitBg` / `summitBorder` / `summit` text, body 12 px — "⚠ Heads up. Existing docs with same IDs will be merged."
    - Button row: primary "Run Seed v3" (database icon) + ghost "Dry Run" + ghost "Download backup".
    - **Log output area** (appears when seed runs): `surfaceInset` bg, border `border`, radius 8, padding `12 × 14`, mono 11 px 1.7 line-height, max-height 220, scroll. Lines starting `✓` colored `glacier`; `✗` colored `blood`; else `inkMuted`. While running, append a pulsing `▌` caret in `summit`.
  - **Right — Migration card** (padding 20):
    - Header: 36 px arrow-up icon tile (`trailBg` / `trailBorder` / `trail`) + display 16 px "Schema Migration" + body 12 px "D3-F0a → D3-S1".
    - Body 12 px description with inline mono code-style spans for field names (`distanceKey` in `summit`, `eventId / editionId / raceId` in `glacier`).
    - Inset stat box: "Last dry run · 2h ago" header + summary line — `1,284 migratable · 17 need review · 62 already done`, each count in its own color (`glacier`, `summit`, `inkSubtle`).
    - Button row: ghost "Dry Run" + summit-colored "Run Migration".
- **Health footer** (mt 16, border `border`, radius 10, padding `12 × 18`):
  - Pulse dot (`glacier`) + "Firestore · zenx-prod · 2 min ago" / divider / "Region: asia-southeast1" / divider / "Functions: healthy".

---

## Components

### `<TopoPattern>` — Background ambient SVG

A repeating-pattern SVG of concentric ellipses simulating topographic contour lines. Drawn at 4 randomized peak clusters inside an `800 × 600` pattern tile, with `userSpaceOnUse`. Two stroke weights alternate (`stroke` and `strokeBold`) for visual depth. Stroke color: `rgba(244,184,96,0.06)` dark / `rgba(160,120,60,0.07)` light. Used behind the topbar, browse rail, races pane, and content areas at 30–50 % opacity. **Pointer-events: none** so it never intercepts clicks.

See `atoms.jsx` for the full implementation — copy it.

### `<ElevationProfile>` — Sparkline

Inline SVG line+area chart of a `number[]` profile. Min/max normalize to fit `width × height`. Line uses 1.5 px stroke; area uses a linear gradient `${color} 0.35 alpha → 0.02 alpha`. Strokeline + fillpath are pre-computed. Used in race cards (full-width via `viewBox="0 0 400 56" preserveAspectRatio="none"`).

### `<DiffBadge>` — Difficulty tier badge

Square pill, 22 × 22 (small) / 28 × 28 (large), radius 4. Background = `getDifficultyColor(tier)`, text = dark `#0A0E12` (dark variant) or white. Display font 800. Tiers: B (glacier), A (sky), S (summit), SS (trail).

### `<Pill>` — Generic metadata badge

Inline-flex, padding `2 × 8`, radius 3, mono 10 px 600 uppercase, letter-spacing `0.06em`. If a color is passed: background = `${color}1A` or the rgba passed, border = `${color}22`, color text. The `mono` prop switches off uppercase and changes the font.

### `<Kicker>` — Caption / section label

Mono 10 px 600 uppercase, letter-spacing `0.18em`, `inkSubtle` by default. The single most-used type style.

### `<Stat>` — Numeric data cell

Used in the race card's stat grid (3 or 4 cells, separated by 1 px `border` background to create internal dividers). Cells: `surface` background, padding `8 × 12`. Label = mono 9 px uppercase 0.14 letter-spacing `inkSubtle`. Value = display 18 px 700, baseline-aligned with optional unit (mono 11 px `inkMuted`). Per-cell color override possible (e.g. elev gain in `summit`, cutoff in `trail`).

### `<RaceCard>` — The hero element

Outer: `surface` background, `border` border, radius 10, margin-bottom 12, padding `16 × 20 × 16 × 22`, plus a **3 px left edge stripe** absolutely positioned and colored by `getDifficultyColor(tier)`. On hover, border becomes `borderStrong`.

Layout (top to bottom):
1. **Title row**: `<DiffBadge>` + race name (display 20 px 700) on left; phase pill + small "Edit" button on right. Below the name: race id in mono 11 px `inkSubtle`.
2. **Stats row** (4-column grid with 1 px gap on `border` background, radius 8, overflow hidden, outer `border` border): Distance / Elev gain (summit) / Cutoff (trail) / Category (mono).
   - Note: when prototype was tested at narrow widths, this can collapse to 3 columns with Category moved to the pills row below. Decide based on container width — at the production minimum of 1200 px viewport, 4 columns works.
3. **Elevation profile box** (`surfaceInset` bg, border `border`, radius 8, padding `10 × 14 × 6`): kicker "Elevation profile" + range mono 10 px on the right (`min–max m · N CPs`), then the SVG sparkline full-width below.
4. **Meta pills row** (gap 6, wrap): clock+start datetime pill (border-inset variant), terrain pill, qualification pills (UTMB shows stone icon + "N stones" in sky; ITRA in glacier; etc.), spacer, right-aligned mono 10 px "N CPs · N gear items".

### Buttons

- **Primary** (`<Btn variant="primary">`): background `trail`, text dark `#0A0E12`, transparent border. The CTA.
- **Summit**: background `summit`, dark text — used for "Run Migration" and "Run Seed".
- **Glacier**: background `glacier`, dark text — used for "Success" style positive actions.
- **Danger**: background `bloodBg`, color `blood`, border `bloodBorder` — Delete, Sign-out.
- **Ghost**: transparent bg, `inkMuted` text, border `border` — secondary actions, "Dry Run", per-row Edit.
- **Filled**: `surfaceAlt` bg, `ink` text, border `border` — "browse files" inside dropzone.
- **Outline**: transparent bg, `ink` text, border `borderStrong` — rare.

All buttons: radius 6, sizes sm/md/lg (`5×10 / 7×14 / 10×18` padding; `11/12/13 px`), body font 600, letter-spacing `0.02em`. Hover: `filter: brightness(1.08)`. Active (mousedown): `transform: translateY(1px)`.

### Inputs / Selects

- Input: `surfaceInset` bg, `border` border, radius 6, padding `8 × 10`, body 13 px, `ink` color. Optional `prefix` (mono 12 px `inkSubtle` left) and `suffix` (mono 11 px `inkSubtle` right). Date/time pickers: `filter: invert(0.6) opacity(0.6)` on the calendar indicator.
- Select: same chrome, native `<select>`, no custom popover.

### Icon system

The prototype uses inline SVG via the `I.*` object in `atoms.jsx`. Replace with your existing icon library (e.g. lucide-react) — these are the names + closest lucide equivalents:

| Prototype `I.*`  | lucide / heroicons equivalent | Used for                                  |
|------------------|-------------------------------|-------------------------------------------|
| `mountain`       | `mountain`                    | Logo, mode-3 icon, migration arrow source |
| `flag`           | `flag`                        | Races tab, mode-1                         |
| `pin`            | `map-pin`                     | Event location                            |
| `clock`          | `clock`                       | Cutoff, schedule                          |
| `arrowUp`        | `arrow-up`                    | Elev gain prefix, migration               |
| `plus`           | `plus`                        | Add/new                                   |
| `x`              | `x`                           | Close drawer                              |
| `edit`           | `pencil` / `edit-2`           | Edit                                      |
| `copy`           | `copy`                        | Clone edition                             |
| `trash`          | `trash-2`                     | Delete                                    |
| `search`         | `search`                      | Filter                                    |
| `chevR / chevD`  | `chevron-right / -down`       | Disclosure                                |
| `globe`          | `globe`                       | (unused in MVP)                           |
| `stone`          | custom diamond                | UTMB stones                               |
| `upload`         | `upload`                      | Import dropzone                           |
| `database`       | `database`                    | Seed                                      |
| `user`           | `user`                        | Users tab                                 |
| `gear`           | `settings`                    | Gear tab                                  |
| `spark`          | `sparkles`                    | AI / Extract                              |

---

## Interactions & Behavior

- **Continent click** in browse rail → filters events list, sets event to the first match. Disabled continents (count 0) don't respond.
- **Event search** → live filters the events list (case-insensitive on `nameShort`, `nameLong`, `location`).
- **Event click** → loads event detail in middle pane; auto-selects the first edition.
- **Edition click** → swaps the races shown in the right pane; expanded actions row appears on the selected edition.
- **"+ Add Race"** or per-card **"Edit"** → opens the right-side drawer. Drawer slides in from right (0.25 s `cubic-bezier(0.2,0.7,0.2,1)`); overlay fades in (0.2 s).
- **Drawer close** triggers on: × button, overlay click, Cancel button, Save button (after save). Use both `animation` and `animation-fill-mode: both` so screenshots/print don't break.
- **Drawer Difficulty segmented control** → updates `form.difficultyTier`, recolors the elevation profile preview if you choose to show one in the drawer.
- **UTMB stones select** → if value > 0, the info banner appears with the stone count.
- **Phase pill** in drawer → 4 buttons, the selected one tints to its phase color.
- **Tab switching** (topbar) → instant; no animation. Persist last-active tab in URL/localStorage if possible.
- **Tweak panel** (variant switcher) → toggle via the global Tweaks toolbar. Persists `variant: "topo" | "bib"` and `showTopo: boolean` to localStorage / user prefs. Default `variant = "topo"`.
- **Hover**: `RaceCard` border darkens to `borderStrong`. Tab buttons brighten text color. Buttons get `brightness(1.08)`.

### Animation primitives

```css
@keyframes zenx-fade-in { from { opacity: 0 } to { opacity: 1 } }
@keyframes zenx-slide-in { from { transform: translateX(40px); opacity: 0 } to { transform: translateX(0); opacity: 1 } }
@keyframes zenx-pulse { 0% { transform: scale(1); opacity: 0.7 } 70% { transform: scale(2); opacity: 0 } 100% { transform: scale(2.2); opacity: 0 } }
```

Used for: drawer slide, overlay fade, status dots (pulse).

---

## State Management

Mostly local component state — no global store changes needed.

- `AdminApp` continues to own auth gate + tab routing.
- `RacesTab` owns: `continent`, `eventId`, `editionId`, `search` (text), `drawer` (`null | {mode, race}`).
- `RaceDrawer` owns its draft form state. On Save, call existing `saveRaceAdmin(db, eventId, editionId, race)` from current code. On Delete, existing `deleteRaceAdmin(...)`.
- Theme variant lives in user prefs or `localStorage` — pass down via context (mirror the `ThemeContext` pattern in `theme.jsx`).

Existing Firestore wiring in `AdminRacesTab.jsx` (`getRaceEvents`, `getEditionsForEvent`, `getRacesForEdition`) remains valid — only the presentation changes.

---

## Migration Notes

Comparing the old admin (`admin/AdminRacesTab.jsx`, 694 lines) to this design:

| Old                                              | New                                             |
|--------------------------------------------------|-------------------------------------------------|
| 4-column: browse / event / races + form         | 3-column + drawer                              |
| Light surface, mixed dark sidebar               | Two-variant system (dark default)              |
| Inline race-form competing with race list       | Side drawer over races column                  |
| Plain text stats per race                       | Bordered stat grid + inline elevation profile  |
| No ambient texture                              | Topo contour pattern (subtle)                  |
| Generic system fonts                            | Space Grotesk / IBM Plex / JetBrains Mono      |
| Mixed cool blues/greens                         | Trail palette (gold / teal / sunset)           |

Reuse existing CRUD helpers from `adminDb.js` — don't reinvent. Replace `adminTokens.js` with the values above (a drop-in version is at `reference/adminTokens.topo.js`).

---

## Files in this bundle

| File                          | What it is                                                     |
|-------------------------------|----------------------------------------------------------------|
| `Admin Redesign.html`         | Entry point — open in browser to interact with the prototype.  |
| `theme.jsx`                   | Both variant definitions (Topo Atlas + Race Bib) and helpers.  |
| `atoms.jsx`                   | All shared components (TopoPattern, ElevationProfile, Btn, …). |
| `races-tab.jsx`               | Full Races tab implementation (drawer included).               |
| `other-tabs.jsx`              | Gear / Users / Import / Seed sketches.                         |
| `app.jsx`                     | App shell + topbar + tab routing + Tweaks panel wiring.        |
| `data.js`                     | Mock data (Vietnam/UTMB races) — replace with Firestore.       |
| `tweaks-panel.jsx`            | Tweak panel helper (the variant switcher UI).                  |
| `reference/adminTokens.topo.js` | A "drop-in" rewrite of the existing `adminTokens.js`         |
|                                 | with the new dark trail tokens — for a fast token-only       |
|                                 | retrofit if a full layout migration is deferred.             |

## Assets

No external image assets — all visuals are SVG or CSS gradients.

The `<ZenXLogo>` component in `app.jsx` is a 4-peak topographic motif drawn in SVG; this is original artwork and can be used as a placeholder until a designed mark is provided.

Fonts loaded from Google Fonts:
- Space Grotesk (400, 500, 600, 700)
- IBM Plex Sans (400, 500, 600, 700)
- JetBrains Mono (400, 500, 600, 700)
- Archivo Black (400) — Race Bib variant only
- Manrope (400, 500, 600, 700) — Race Bib variant only

For production, self-host these or import via the existing font-loading mechanism.

---

## Recommended PR slice

1. **PR 1 — Token swap.** Replace `adminTokens.js` with the dark trail tokens (see `reference/adminTokens.topo.js`). Add Google Fonts. Verify no regressions visually — the existing UI now looks dark and trail-flavored without layout changes.
2. **PR 2 — Topbar + sidebar refresh.** Adopt the new topbar (logo, tabs, admin pill, sign-out) and browse rail style. Topo pattern component lands here.
3. **PR 3 — Race card + elevation profile.** Lift `<RaceCard>` and `<ElevationProfile>` into the existing Races tab. Stats grid replaces the per-race line.
4. **PR 4 — Race drawer.** Move the inline race form into a right-side drawer. Reuse existing form fields + Firestore handlers.
5. **PR 5 — Remaining tabs.** Gear / Users / Import / Seed get the new visual language.

Splitting it this way keeps each PR small and reversible.
