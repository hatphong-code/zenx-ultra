# ZENX_DESIGN_SYSTEM.md
## ZenX Ultra — User-Facing UI Canonical Spec
### Version: v1.4
### Status: Canonical — Reference for all user-facing sprints
### Scope: User-facing pages only (Dashboard, Training, Race, Gear, Coach, Checklist)
### Out of scope: Admin / Topo Atlas (`adminTokens.js` is the admin spec)

> Last reconciled: 2026-07-03. Implementation status belongs to `ZENX_CANONICAL_ROADMAP.md` and `../01_sprint/CURRENT_SPRINT.md`; this file defines visual and interaction rules only.

### Race logistics interaction

- Keep the default Race Card compact; checkpoint logistics expand only by direct CP selection or an explicit detail action.
- Use horizontal checkpoint selection plus All/Drop Bag/Cutoff filters instead of rendering every logistics field at once.
- Surface registry provenance beside selected checkpoint detail.
- Drop-bag markers use the purple logistics accent; they do not replace status or safety colors.
- Preparation/Race Week/Race Day may raise logistics prominence, but early training remains course/readiness-first.

---

## v1.1 UPDATE SUMMARY

v1.1 nâng spec từ token/component reference thành một UI operating system chặt chẽ hơn cho ZenX Ultra.
Trọng tâm của bản này là giảm drift khi triển khai, tăng cảm giác premium, và buộc mỗi màn hình phải có hierarchy rõ.

### What Changed

- Thêm design principles mới: **Operational premium** và **Calm authority**.
- Chuẩn hóa alpha/tint rules để không phát sinh màu ngoài palette.
- Bổ sung typography usage rules, đặc biệt yêu cầu `"DM Mono", monospace` thay vì `"monospace"` trần trong code mới.
- Bổ sung density rules để card/data không bị noisy.
- Thêm specs cho Empty State, Loading/Skeleton, Modal/Bottom Sheet, Toast/Inline Feedback.
- Thêm page-level hierarchy cho Dashboard, Training, Race, Gear, Coach, Checklist.
- Thêm responsive rules cho mobile, compact mobile, desktop và analytical pages.
- Thêm data visualization rules và risk semantics để chart/score không đảo nghĩa màu.
- Thêm state model bắt buộc: loading, empty, partial data, success, warning, error.
- Thêm accessibility & trust rules: contrast, aria-label, focus state, unit clarity.
- Thêm content & microcopy rules để tone sản phẩm ngắn, chắc, không gamified.
- Thêm implementation governance checklist và design debt rule.
- Thêm current review notes cho các drift đang thấy trong codebase: font, card bg, radius, emoji, SaveButton, state coverage.

### v1.2 Changes (2026-06-02)

- **Font thứ ba confirmed:** `Hanken Grotesk` chính thức vào type system làm `sans` — narrative/body text role.
- **Light mode shipped:** warm-light + cool-dark là 2 shipped configs. Light = warm/light, Dark = cool/dark.
- **Mode/palette coupling intentional:** User chỉ toggle Light/Dark — palette follow mode. Warm-dark và cool-light không tồn tại trong shipped config.
- **New components:** `ZGauge` (large radial readiness), `ZLoadChart`, `ZElevation` specs added.
- **Theme system documented:** `buildZ()` + `Z` token object pattern added to §1.

### v1.3 Changes (2026-06-03)

- **ZenX Theme completion pass:** reconciled the 4 concept files (`zenx-theme.jsx`, `zenx-atoms.jsx`, `zenx-home.jsx`, `ZenX Ultra Home.html`) with the production Dashboard implementation.
- **Theme authority clarified:** concept files define the full prototype token matrix; production currently ships the same contract through `themeTokens(mode)` in `src/pages/Dashboard.jsx`.
- **Prototype-only combos documented:** `warm/dark` and `cool/light` may remain in `zenx-theme.jsx` for exploration, but shipped user UI must expose only Light = warm/light and Dark = cool/dark.
- **Dashboard Home canonical pattern added:** user Home must start with context, a primary readiness/focus answer, evidence metrics, then actions/detail.
- **Implementation gaps updated:** current debt now includes i18n hardcoded copy, direct `"monospace"` usage, and replacing the temporary inline production gauge with the full concept-grade `ZGauge` pattern.

### v1.4 Changes (2026-06-08)

- **Two-theme product model locked:** ZenX Ultra ships exactly two user-facing themes: **Dark = cool/dark** and **Light = warm/light**.
- **No brown dark theme:** `warm/dark` is not a shipped product theme and must not be reachable from the production theme toggle.
- **Runtime authority updated:** `src/lib/theme/tokens.js` exposes the canonical `theme(mode)` mapping: `theme("dark") -> buildTokens("cool", "dark")`, `theme("light") -> buildTokens("warm", "light")`.
- **CSS variable bridge updated:** production UI must apply tokens through `applyThemeVars(mode, target, "brand")`; `"brand"` resolves the two-theme product mapping.
- **Dashboard bridge updated:** Dashboard reads `theme(themeMode)` and mirrors the same tokens into root inline CSS variables so Home, shell, and migrated pages share one visual contract.

### v1.1 Product Bar

Một UI change chỉ đạt chuẩn ZenX Ultra khi:

1. User hiểu màn hình đang trả lời câu hỏi gì trong 3 giây đầu.
2. Metric chính nổi bật hơn evidence phụ.
3. Risk/ready semantics nhất quán giữa pages.
4. Không có visual decision chỉ để trang trí.
5. Empty/loading/error states không làm sản phẩm cảm giác dang dở.
6. Mobile 360px vẫn đọc được, chạm được, không overflow ngang.

---

## 0. DESIGN PHILOSOPHY

**Stillness in Motion** — UI phải yên tĩnh, không gây anxiety.
Data-dense nhưng không noisy. Metrics xuất hiện khi cần, ẩn khi không cần.

**System over Emotion** — UI không decoration-first.
Mọi visual decision phải phục vụ information hierarchy, không phải "trông đẹp".

**Endurance aesthetic** — Focused, terrain-aware, not gamified.
Night mode gợi lên đêm trước race day: tối, lạnh, tập trung. Day mode chuyển sang alpenglow/stone: ấm hơn, thoáng hơn, nhưng vẫn operational. Không cheerful, không gamified.

**Operational premium** — UI phải tạo cảm giác một cockpit đáng tin cậy.
ZenX Ultra không chỉ “đẹp”; nó phải giúp runner ra quyết định nhanh hơn, ít nghi ngờ hơn, và tin vào hệ thống hơn.

**Calm authority** — Mọi màn hình phải có một câu trả lời chính.
Nếu user mở một page mà không biết nên chú ý vào đâu trong 3 giây đầu, hierarchy của page đó chưa đạt.

---

## 1. COLOR SYSTEM

### 1.1 Background Layers (z-stack từ dưới lên)

```
#080C14    page bg / root               ← Tuyệt đối không đặt content trực tiếp lên đây
#1A2335    surface (card bg)            ← Alias: S.card, cardBg
#1E2535    surface alt (panel bg)       ← Dùng cho nested panels trong card
#1E2D42    border / divider             ← Alias: S.border
#2D3A4F    border muted / track bg     ← Dùng cho progress track, muted divider
```

**Rule:** Không dùng `#0D1622` (intermediate layer) — chỉ giữ lại nếu dropdown cần
contrast riêng. Nếu cần mid-dark layer, dùng `#141C2A`.

### 1.2 Text Scale

```
#E8F2EE    text-primary     ← Headings, values, critical labels
#C8DED8    text-secondary   ← Body text, descriptions
#A0BEB6    text-label       ← Form labels, section sublabels
#7FA898    text-muted       ← Metadata, timestamps, helper text
#4A5E72    text-dim         ← Placeholders, disabled, footnotes
```

### 1.3 Accent Palette

```
#00C896    green            ← Primary action, readiness, "good" state, CTA
#6C7EF0    indigo           ← Secondary metric, safety, informational
#8B6FD4    purple           ← Coach / AI / behavior layer
#EF9F27    amber            ← Warning, caution, moderate risk
#F7C940    yellow           ← Moderate state (middle of range)
#E05555    red              ← Critical / error / high risk / DNF risk
```

### 1.4 OOB Colors — FORBIDDEN

```
#2A8A7E    → REPLACE với #00C896 hoặc #6C7EF0
#4ABFAB    → REPLACE với #00C896
```

Không được dùng màu nào ngoài palette trên trong user-facing code.
Khi cần màu mới → report lên, không tự thêm.

### 1.4.1 Alpha / Tint Rules

Alpha colors được phép dùng nhưng phải derive từ palette chuẩn.
Không tạo RGB mới chỉ để làm tint.

```
Green tint:     rgba(0, 200, 150, 0.07 / 0.10 / 0.14 / 0.20)
Indigo tint:    rgba(108, 126, 240, 0.08 / 0.12 / 0.20)
Purple tint:    rgba(139, 111, 212, 0.08 / 0.12 / 0.20)
Amber tint:     rgba(239, 159, 39, 0.08 / 0.12 / 0.20)
Red tint:       rgba(224, 85, 85, 0.08 / 0.12 / 0.25)
Root overlay:   rgba(8, 12, 20, 0.80 / 0.95)
Ghost hover:    rgba(255, 255, 255, 0.04) only
```

**Rule:** `#fff` / `#FFFFFF` không dùng cho user-facing dark UI, trừ tiny critical badge text trên red bg
(`BTC`, `DSQ`) khi contrast cần tuyệt đối.

### 1.5 Semantic Color Mapping

| Context | Color |
|---------|-------|
| Readiness score high (>70) | `#00C896` |
| Readiness score mid (40–70) | `#F7C940` |
| Readiness score low (<40) | `#E05555` |
| RSI severity | `#EF9F27` |
| DNF / cutoff risk | `#E05555` |
| Prediction confidence | `#6C7EF0` |
| Coach / AI output | `#8B6FD4` |
| Gear wear warning | `#EF9F27` |
| Gear critical / replace | `#E05555` |
| Primary CTA | `#00C896` |
| Disabled state | `#2D3A4F` bg + `#4A5E72` text |

---

### 1.6 Theme System (v1.4 canonical)

This v1.4 block is authoritative. If older v1.2/v1.3 notes below mention Day/Night or prototype combinations, interpret them through this shipped product mapping:

```
Dark  = cool palette . dark mode
Light = warm palette . light mode
```

ZenX Ultra has exactly two user-facing themes. There is no third brown/dark product theme. `warm/dark` may exist only as internal concept history or visual QA material, but it must not be exposed by the app toggle.

#### Shipped Theme Mapping

```js
theme("dark")  // buildTokens("cool", "dark")
theme("light") // buildTokens("warm", "light")
```

`buildTokens(palette, mode)` is a lower-level token builder for QA/exploration. Production user UI should use `theme(mode)` or the `"brand"` CSS variable bridge, not arbitrary palette/mode combinations.

#### Dark Theme - Cool/Dark

```
ACCENT:        #00C896
BG:            #080C14
CARD:          #1A2335
PANEL:         #1E2535
BORDER:        #1E2D42
BORDER_MUTED:  #2D3A4F
bodyBg:        radial/cool dark cockpit gradient
Text ramp:     #E8F2EE -> #728E84
Status colors: teal/indigo/purple/amber/red dark cockpit set
```

Dark is the precision cockpit: cool navy surfaces, teal readiness energy, high-contrast white text, and restrained neon accents.

#### Light Theme - Warm/Light

```
ACCENT:        #C7531C
BG:            #F3ECDE
CARD:          #FCF8F0
PANEL:         #F7F0E2
BORDER:        #E2D5BD
BORDER_MUTED:  #ECE2CE
bodyBg:        warm light alpenglow gradient
Text ramp:     #201910 -> #8A7A58
Status colors: darkened teal/indigo/purple/amber/red for light contrast
```

Light is the warm trail/alpenglow variant: cream surfaces, burnt orange brand accent, soft earth borders, and still-operational hierarchy.

#### Runtime Contract

```js
const PALETTE = "brand"

applyThemeVars(themeMode, document.documentElement, PALETTE)
themeVarStyle(themeMode, PALETTE)
```

`"brand"` means:

```
dark  -> cool/dark
light -> warm/light
```

The root CSS variable bridge must keep these variables aligned across app shell, pages, and components:

```
--z-accent
--z-bg
--z-body-bg
--z-card
--z-panel
--z-border
--z-border-muted
--z-text
--z-muted
--z-muted-2
--z-green
--z-blue
--z-purple
--z-amber
--z-yellow
--z-red
```

#### Production Source Files

- `src/lib/theme/tokens.js` is the canonical token source.
- `src/lib/theme/applyThemeVars.js` is the canonical CSS variable bridge.
- `src/lib/theme/ThemeProvider.jsx` owns user theme state and applies `"brand"`.
- `src/pages/Dashboard.jsx` must read the same `theme(themeMode)` mapping for inline page styles.

ZenX Ultra shipped với 2 themes, coupled theo Light/Dark toggle:

```
Dark (default) = cool palette · dark mode
Light          = warm palette · light mode
```

**Coupling là intentional — không expose warm-dark hay cool-light trong shipped config.**

`zenx-theme.jsx` may keep the full 2×2 token matrix for design exploration:

| Palette | Mode | Status |
|---------|------|--------|
| cool | dark | **Shipped Dark** |
| warm | light | **Shipped Light** |
| cool | light | Prototype-only / visual QA |
| warm | dark | Prototype-only / visual QA |

Prototype-only combos must not be reachable from the production user toggle unless this spec is updated.

#### Dark — Cool Dark (default)
```
ACCENT:        #00C896  (emerald)
BG:            #080C14
CARD:          #1A2335
bodyBg:        radial-gradient dark cool (xem zenx-theme.jsx)
Text ramp:     #E8F2EE → #4A5E72  (same as §1.2)
Status colors: ZSTATUS_DARK (same as §1.3)
```

#### Light — Warm Light
```
ACCENT:        #C7531C  (burnt trail-orange)
BG:            #F3ECDE
CARD:          #FCF8F0
PANEL:         #F7F0E2
BORDER:        #E2D5BD
BORDER_MUTED:  #ECE2CE
bodyBg:        radial-gradient warm light (xem zenx-theme.jsx)
Text ramp:     #201910 → #8A7A58  (inverted dark ramp — warm earth tones)
Status colors: ZSTATUS_LIGHT (darkened versions — see below)
```

#### Light Mode Status Colors
```
GREEN:   #0E9E78   (darkened emerald — sufficient contrast on light bg)
INDIGO:  #4F5FD6
PURPLE:  #6E54C0
AMBER:   #C77B12
YELLOW:  #C99A06
RED:     #C8443F
```

**Implementation pattern (`zenx-theme.jsx`):**
```js
// Build full token set for given combo
const Z = buildZ("cool", "dark")   // Dark (default)
const Z = buildZ("warm", "light")  // Light

// Re-skin entire app: Object.assign(Z, buildZ(palette, mode))
// Every component reading off Z re-renders with new tokens automatically.
```

**Production bridge (`src/pages/Dashboard.jsx`):**
```js
const THEME_KEY = "zenx-ultra-theme"
const z = themeTokens(themeMode) // "dark" => cool/dark, "light" => warm/light

// Root exports tokens as CSS variables so inline styles can read them:
// --z-bg, --z-card, --z-panel, --z-border, --z-border-muted,
// --z-t1, --z-t2, --z-label, --z-muted, --z-dim, --z-accent
```

**Source files checked for theme contract:**
- `ui/user/zenx-theme.jsx` — full token recipe and `buildZ()`.
- `ui/user/zenx-atoms.jsx` — shared atom defaults reading from `Z`.
- `ui/user/zenx-home.jsx` — cockpit Home composition, legacy Day/Night persistence prototype, readiness hierarchy.
- `ui/user/ZenX Ultra Home.html` — font loading, body background, React/Babel prototype shell.
- `src/pages/Dashboard.jsx` — production bridge implementing the shipped Light/Dark toggle.
- `src/index.css` — production font import must include Hanken Grotesk.

**Rule:** Semantic color keys (`Z.GREEN`, `Z.RED`, etc.) giữ nguyên tên giữa 2 themes.
Chỉ giá trị hex thay đổi. Code không cần biết mode — đọc `Z.GREEN` luôn trả về đúng màu cho mode hiện tại.

**Rule:** Production code may use CSS variables instead of a mutable `Z` object, but variable names must map 1:1 to the same semantic roles. Do not invent new theme concepts such as `surface2`, `brandSecondary`, or arbitrary neutral ramps without updating this section.

---

## 2. TYPOGRAPHY

### 2.1 Font Families

```
Display / headline:   Noto Serif Display    ← Italic, race names, hero titles, premium section titles
Narrative / body:     Hanken Grotesk      ← Paragraphs, coach output, reason text, descriptions
UI / data / labels:   DM Mono             ← Metrics, numbers, labels, badges, buttons, inputs
```

**Three-font rule:**
- `Z.serif` → emotional anchor, 1 per viewport
- `Z.sans` → readable prose (anything > 2 lines of flowing text)
- `Z.mono` → data, structural labels, controls, badges, inputs; first-level subtabs use `Z.subtab`

**Code references:**
```js
Z.serif = "'Noto Serif Display', Georgia, serif"
Z.sans  = "'Hanken Grotesk', system-ui, sans-serif"
Z.mono  = "'DM Mono', ui-monospace, monospace"
Z.subtab = "ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', monospace"
```

**Load source:** Google Fonts (`src/index.css`)
```css
@import url('https://fonts.googleapis.com/css2?family=Noto+Serif+Display:ital,wght@0,400;0,600;0,700;0,800;1,400;1,600;1,700;1,800&family=DM+Mono:ital,wght@0,300;0,400;0,500;1,300&family=Hanken+Grotesk:wght@400;500;600;700&display=swap');
```

### 2.2 Type Scale

| Role | Font | Size | Weight | Color | Transform |
|------|------|------|--------|-------|-----------|
| Page title | Noto Serif Display | 28px | 800 | `#E8F2EE` | — |
| Section title | Noto Serif Display | 16px | 400 | `#E8F2EE` | — |
| Metric value (large) | DM Mono | 28px | 500 | `#E8F2EE` | — |
| Metric value (medium) | DM Mono | 18px | 500 | `#E8F2EE` | — |
| Metric value (small) | DM Mono | 14px | 400 | `#C8DED8` | — |
| Body text (short, ≤2 lines) | DM Mono | 13px | 400 | `#C8DED8` | — |
| Narrative / paragraph (>2 lines) | Hanken Grotesk | 13px | 400 | `#C8DED8` | — |
| Coach / AI output | Hanken Grotesk | 12px | 400 | `#C8DED8` | — |
| Reason / explanation text | Hanken Grotesk | 11.5px | 400 | `#C8DED8` | — |
| Label (SectionLabel default) | DM Mono | 11px | 400 | `#7FA898` | UPPERCASE |
| Label (SectionLabel group) | DM Mono | 10px | 400 | `#7FA898` | UPPERCASE |
| Label (SectionLabel panel) | DM Mono | 11px | 400 | `#4A5E72` | UPPERCASE |
| ScoreBar label | DM Mono | 12px | 400 | `#A0BEB6` | — |
| ScoreBar hint | DM Mono | 10px | 400 | `#4A5E72` | — |
| ErrorBanner | DM Mono | 12px | 400 | `#E05555` | — |
| Badge / tag | DM Mono | 10px | 500 | varies | UPPERCASE |
| Subtab label | System monospace stack | 11px | 700 | varies | UPPERCASE |
| Placeholder | DM Mono | 13px | 400 | `#4A5E72` | — |
| Button (large) | DM Mono | 13px | 500 | `#080C14` | — |
| Button (small) | DM Mono | 12px | 500 | varies | — |

### 2.3 Line Height & Letter Spacing

```
Body text:          lineHeight 1.5
Metric values:      lineHeight 1.2
Section labels:     lineHeight 1, letterSpacing 0.16em (default) / 0.18em (group)
Buttons:            lineHeight 1
```

### 2.4 Typography Usage Rules

- `Noto Serif Display` chỉ dùng cho page title, race name, hero metric title, hoặc một section title thật sự cần premium tone.
- Không dùng serif cho body, labels, inputs, table/list rows, badges.
- `fontFamily` trong code phải là `"DM Mono", monospace`, không dùng `"monospace"` trần trong user-facing code mới. Subtab labels là ngoại lệ theo section 2.5.
- Trong một viewport mobile, tối đa 1 serif headline nổi bật. Nếu mọi thứ đều “premium”, không còn hierarchy.
- Không dùng `fontWeight: 700` cho label/metadata thông thường. Subtab labels là ngoại lệ theo section 2.5; dùng color + spacing để tạo hierarchy.
- Letter spacing trên uppercase label không vượt quá `0.18em`; body text không letter spacing.

### 2.5 Subtab Typography Exception

Subtab labels and first-level page navigation labels use the system monospace stack instead of `DM Mono`. This is intentional: Vietnamese diacritics remain clearer at small uppercase sizes in system monospace.

```js
const Z_SUBTAB_FONT = "ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', monospace";

const Z_SUBTAB_STYLE = {
  fontFamily: Z_SUBTAB_FONT,
  textTransform: "uppercase",
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.10em",
  lineHeight: 1.2,
  WebkitFontSmoothing: "antialiased",
  textRendering: "geometricPrecision",
};
```

First-level page subtabs use an underline style, not pill/segmented containers:

```js
const Z_SUBTAB_WRAP = {
  display: "flex",
  borderBottom: "1px solid var(--z-border)",
};

const Z_SUBTAB_BUTTON = {
  ...Z_SUBTAB_STYLE,
  background: "transparent",
  border: "none",
  borderBottom: "2px solid transparent",
  padding: "10px 0",
};
```

Active state sets `color: var(--z-accent)` and `borderBottomColor: var(--z-accent)`. Inactive state sets `color: var(--z-muted)`. Use pill/segmented containers only for compact filters, toggles, and status chips, not first-level page subtabs.

Apply this to first-level page subtabs such as Training, Coach, Race, Gear, and Checklist. Keep `DM Mono` / `var(--z-font-mono)` for metrics, badges, inputs, data labels, and short data rows.

---

## 3. SPACING SYSTEM

### 3.1 Base Unit

`4px` base unit. Tất cả spacing là bội số của 4.

```
4   → micro gap (icon ↔ label)
8   → tight (within a field group)
12  → default internal padding
16  → card padding, section gap
20  → section padding (larger)
24  → between sections
32  → between major panels
48  → page-level sections
```

### 3.2 Card Padding

```
Card outer padding:         16px (all sides)
Card inner group padding:   12px
Nested panel padding:       12px
```

### 3.3 Page Layout

```
Page padding (mobile):      16px horizontal
Page padding (desktop):     24px horizontal
Max content width:          480px (single-column focus)
```

### 3.4 Density Rules

- Mỗi card chỉ nên có một primary readout. Các metric phụ đi vào rows, badges, hoặc collapsed details.
- Không đặt quá 3 accent colors trong một card. Nếu nhiều hơn, chuyển bớt sang muted text hoặc split card.
- Không nest card trong card quá 1 level. Nested content dùng `panelStyle`, không tạo thêm shadow/card framing.
- Khoảng cách giữa các repeated rows: `8px` vertical. Khoảng cách giữa groups trong card: `12–16px`.
- Empty/loading/error states phải giữ cùng height rhythm với content thật để tránh layout shift.

---

## 4. BORDER RADIUS SYSTEM

**Canonical table — không được dùng giá trị khác:**

```
Cards / panels:          9px
Inputs / selects:        7px
Buttons (large):         9px
Buttons (small):         6px
Badges / tags:           4px
Modals / dropdowns:      10px
Tooltips:                6px
Avatars / rings:         50%
Progress tracks:         2px
ScoreBar track:          2px
ScoreBar fill:           2px
```

---

## 5. COMPONENT SPECS

### 5.1 SectionLabel

**File:** `src/components/ui/SectionLabel.jsx`

```jsx
// Variants:
// default → section titles (11px, #7FA898, uppercase, letterSpacing 0.16em)
// group   → sub-group labels (10px, #7FA898, uppercase, letterSpacing 0.18em)
// panel   → top-level panel headers (11px, #4A5E72, uppercase, letterSpacing 0.16em)

// Usage:
<SectionLabel>WEEKLY LOAD</SectionLabel>             // default
<SectionLabel variant="group">Tempo Runs</SectionLabel>
<SectionLabel variant="panel">Race Intelligence</SectionLabel>
```

**Style spec:**
```js
{
  fontFamily: "DM Mono",
  textTransform: "uppercase",
  // default:
  fontSize: 11, letterSpacing: "0.16em", color: "#7FA898",
  // group:
  fontSize: 10, letterSpacing: "0.18em", color: "#7FA898",
  // panel:
  fontSize: 11, letterSpacing: "0.16em", color: "#4A5E72",
}
```

---

### 5.2 ScoreBar

**File:** `src/components/ui/ScoreBar.jsx`

**Props:**
```
label    string           ← required
value    number (0–100)   ← required
color    string           ← accent color (default #00C896)
hint     string           ← optional sub-label below bar
invert   boolean          ← fill = 100 - value (wear/risk bars)
```

**Style spec:**
```js
label:  { fontSize: 12, color: "#A0BEB6", fontFamily: "DM Mono" }
hint:   { fontSize: 10, color: "#4A5E72", fontFamily: "DM Mono", marginTop: 2 }
track:  { height: 4, borderRadius: 2, background: "#2D3A4F" }
fill:   { height: 4, borderRadius: 2, background: color }
value:  { fontSize: 12, color: "#E8F2EE", fontFamily: "DM Mono" }
```

---

### 5.3 SaveButton

**File:** `src/components/ui/SaveButton.jsx`

**Props:**
```
onClick    fn
saving     boolean     ← loading state
disabled   boolean
label      string      ← defaults to save string from i18n
```

**Style spec:**
```js
{
  background: "#00C896",
  color: "#080C14",
  borderRadius: 9,
  minHeight: 48,          // touch target
  padding: "0 20px",
  fontFamily: "DM Mono",
  fontSize: 13,
  fontWeight: 500,
  display: "flex",
  alignItems: "center",
  gap: 8,
  // Motion:
  whileTap: { scale: 0.98 },
  whileHover: { opacity: 0.92 },
}
```

**States:**
- `saving`: show spinner dot + disabled
- `disabled`: `background: #2D3A4F`, `color: #4A5E72`, no hover/tap

---

### 5.4 ErrorBanner

**File:** `src/components/ui/ErrorBanner.jsx`

**Props:**
```
message    string    ← required
```

**Style spec:**
```js
{
  background: "rgba(224, 85, 85, 0.08)",
  border: "1px solid rgba(224, 85, 85, 0.2)",
  borderRadius: 8,
  padding: "10px 14px",
  fontSize: 12,
  color: "#E05555",
  fontFamily: "DM Mono",
  display: "flex",
  gap: 8,
  // prefix: "⚠"
}
```

---

### 5.5 LifecycleRing

**File:** `src/components/ui/LifecycleRing.jsx`

**Props:**
```
value     number (0–100)   ← required
size      number            ← default 80
color     string            ← default #00C896
```

**Style spec:**
```
track:          stroke #1E2D42 (not #2D3A4F — better contrast)
strokeWidth:    responsive theo size (size/12, min 3)
text center:    dominantBaseline="middle" (không dùng cy+5 magic number)
sublabel:       "%" shown below main value
flexShrink:     0 (tránh shrink trong flex containers)
```

---

### 5.6 Card

**No dedicated component** — inline style pattern. Dùng nhất quán:

```js
const cardStyle = {
  background: "#1A2335",
  border: "1px solid #1E2D42",
  borderRadius: 9,
  padding: 16,
}
const panelStyle = {
  background: "#1E2535",
  border: "1px solid #1E2D42",
  borderRadius: 9,
  padding: 12,
}
```

---

### 5.7 Badge / Tag

```js
{
  background: "rgba(108, 126, 240, 0.12)",  // adjust per color
  color: "#6C7EF0",                          // adjust per context
  border: "1px solid rgba(108, 126, 240, 0.2)",
  borderRadius: 4,
  padding: "2px 7px",
  fontSize: 10,
  fontFamily: "DM Mono",
  fontWeight: 500,
  textTransform: "uppercase",
  letterSpacing: "0.08em",
}
```

**Color variants:**
```
green (readiness):    #00C896
indigo (info):        #6C7EF0
purple (AI/coach):    #8B6FD4
amber (warning):      #EF9F27
red (risk):           #E05555
```

---

### 5.8 Input / Select

```js
{
  background: "#1A2335",
  border: "1px solid #1E2D42",
  borderRadius: 7,
  padding: "10px 12px",
  color: "#E8F2EE",
  fontFamily: "DM Mono",
  fontSize: 13,
  outline: "none",
  // focus:
  borderColor: "#6C7EF0",
}
```

**Placeholder:** `color: #4A5E72`

---

### 5.9 Close / Icon Button

Minimum touch target 36×36px:
```js
{
  background: "none",
  border: "none",
  color: "#4A5E72",
  cursor: "pointer",
  minWidth: 36,
  minHeight: 36,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: 6,
  // hover: color #A0BEB6
}
```

---

### 5.10 Empty State

Empty state phải yên tĩnh, không marketing, không illustration lớn.

```js
{
  background: "#1E2535",
  border: "1px dashed #2D3A4F",
  borderRadius: 9,
  padding: "24px 16px",
  textAlign: "center",
  color: "#7FA898",
  fontFamily: "DM Mono",
  fontSize: 13,
  lineHeight: 1.5,
}
```

**Copy rule:** 1 dòng trạng thái + 1 action nếu có. Không giải thích dài.

---

### 5.11 Loading / Skeleton

Skeleton dùng khi data page-level hoặc card-level chưa sẵn sàng.

```js
{
  background: "#1E2535",
  borderRadius: 6,
  opacity: 0.65,
}
```

**Rules:**
- Skeleton không dùng shimmer loop mạnh. Nếu cần pulse, opacity `0.45 → 0.7`, duration `1.2s`, respect reduced motion.
- Loading text dùng `#7FA898`, không dùng green trừ khi action đang thành công.
- Không show spinner full-screen nếu page có thể render shell + skeleton.

---

### 5.12 Modal / Bottom Sheet

Modal dùng cho destructive confirm, focused form, hoặc selection list ngắn. Mobile ưu tiên bottom sheet.

```js
overlay: {
  background: "rgba(8, 12, 20, 0.72)",
  backdropFilter: "blur(8px)",
}
dialog: {
  background: "#1A2335",
  border: "1px solid #1E2D42",
  borderRadius: 10,
  padding: 16,
  maxWidth: 440,
}
```

**Rules:**
- Modal title: serif only if modal is strategic/high-level. Operational modal dùng DM Mono 13–14px.
- Primary action nằm dưới cùng, full width trên mobile.
- Destructive action dùng red border/tint, không dùng filled red trừ khi không thể nhầm.

---

### 5.13 Toast / Inline Feedback

Ưu tiên inline feedback trong context. Toast chỉ dùng cho kết quả action không cần user xử lý.

| Type | Color | Behavior |
|------|-------|----------|
| Saved / synced | `#00C896` | Auto-dismiss 2s |
| Warning | `#EF9F27` | Stay until route/action changes |
| Error | `#E05555` | Prefer `ErrorBanner`; toast only for background errors |

---

### 5.14 ZGauge (Large Radial Readiness)

**File:** `src/components/ui/ZGauge.jsx` (hoặc inline trong page)

**Props:**
```
value    number (0–100)   ← required
size     number            ← default 132
color    string            ← từ band() hoặc Z.GREEN
label    string            ← readiness band label (READY / WATCH / AT RISK)
```

**Style spec:**
```js
strokeWidth:    9 (fixed cho size 132; responsive: sw = size / 14.7)
track:          stroke Z.BORDER
fill:           stroke color, strokeLinecap "round"
center value:   fontSize 34, fontFamily Z.mono, fontWeight 500, color Z.T1
sublabel "/100": fontSize 10, color Z.DIM, letterSpacing "0.1em"
band label:     fontSize 10, color = color, letterSpacing "0.14em", marginTop 3
```

**Usage context:** Primary readiness answer card (§8.5 layer 2). Không dùng ở nơi khác — chỉ 1 ZGauge per page.

---

### 5.15 ZLoadChart (Weekly Load Bar + Readiness Line)

**Purpose:** Training load 8-week overview — bar (km) + overlay line (readiness).

**Data shape:**
```js
weeks: [{ label: "W13", km: 52, readiness: 70 }, ...]  // 8 items
```

**Style spec:**
```js
viewBox:        "0 0 312 118"
bars:           width 18, rx 2, current week = Z.GREEN filled, prior = za(Z.GREEN, 0.22)
readiness line: stroke Z.INDIGO, strokeWidth 1.6
grid lines:     za(Z.BORDER_MUTED, 0.45), strokeWidth 1 (at 25/50/75%)
x-axis labels:  fontSize 8.5, fontFamily Z.mono, color Z.DIM (Z.MUTED for current)
```

**Rule:** Chart không standalone — luôn đi kèm 3 MiniStat (km, D+, ACWR) và block note bên dưới.

---

### 5.16 ZElevation (Race Profile + Risk Zone + Checkpoints)

**Purpose:** Race elevation với risk boundary và checkpoint markers.

**Data shape:**
```js
profile:     [{ d: km, e: elevation }, ...]
cps:         [{ code: "CP1", km: 22, e: 2480 }, ...]
riskFromKm:  number  ← km từ đó risk zone bắt đầu (thường sau cutoff pressure point)
```

**Style spec:**
```js
viewBox:        "0 0 312 94"
area fill:      gradient za(Z.INDIGO, 0.32→0.02) cho normal zone
risk fill:      gradient za(Z.RED, 0.30→0.02) clipped từ riskFromKm
profile line:   stroke Z.INDIGO, strokeWidth 1.4
risk boundary:  stroke za(Z.RED, 0.5), strokeWidth 1, strokeDasharray "2 2"
CP dot:         r 2.6, fill Z.BG, stroke Z.MUTED (Z.RED nếu km >= riskFromKm)
CP label:       fontSize 7.5, fontFamily Z.mono
```

**Rule:** Luôn đi kèm risk callout box (⚠ amber/red border) bên dưới chart, không standalone.

---

## 6. MOTION SYSTEM

**Library:** Framer Motion (already in deps)

### 6.1 Page Load

```js
// Standard fade-in for page sections
const fadeIn = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25, ease: "easeOut" }
}
// Stagger children: delay 0.05s per item
```

### 6.2 Card / Panel Entrance

```js
{ initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2 } }
```

### 6.3 Button Interactions

```js
whileTap:   { scale: 0.98 }
whileHover: { opacity: 0.92 }  // for CTA buttons
// or
whileHover: { background: "rgba(255,255,255,0.04)" }  // for ghost buttons
```

### 6.4 Score / Metric Animation

```js
// Bar fill: spring
transition: { type: "spring", stiffness: 120, damping: 20 }
// Number count-up: handled via animate library or CSS counter
```

### 6.5 Rules

- Không dùng animation trên thông tin critical (error states, cutoff warnings)
- Duration tối đa: 300ms cho UI elements, 500ms cho page transitions
- Không autoplay loop animations (gây distraction)
- Reduced motion: respect `prefers-reduced-motion`

---

## 7. ICON SYSTEM

**Source:** Unicode + inline SVG. Không dùng icon library nặng.

```
✓   → success / completed
⚠   → warning / ErrorBanner prefix
✕   → close / dismiss
→   → navigation / forward
←   → back
↑↓  → sort
+   → add
−   → remove
```

**SVG icons:** inline, width/height = 14–16px, fill = currentColor.

---

## 8. LAYOUT PATTERNS

### 8.1 Page Shell

```
┌─────────────────────────────┐
│  Tab navigation bar          │  ← 48px height, sticky top
├─────────────────────────────┤
│  Page content                │  ← padding 16px sides
│  (scrollable)                │
│                              │
│  ┌──────────────────────┐   │
│  │  Card / Section       │   │  ← max-width 480px, centered
│  └──────────────────────┘   │
└─────────────────────────────┘
```

### 8.2 Metric Row (label + value)

```jsx
<div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"8px 0" }}>
  <span style={{ fontSize:13, color:"#A0BEB6", fontFamily:"DM Mono" }}>{label}</span>
  <span style={{ fontSize:14, color:"#E8F2EE", fontFamily:"DM Mono", fontWeight:500 }}>{value}</span>
</div>
```

### 8.3 Score Group (label + ScoreBar)

```jsx
<div style={{ display:"flex", flexDirection:"column", gap:6 }}>
  <ScoreBar label={label} value={score} color={color} hint={hint} />
</div>
```

### 8.4 Section Block

```jsx
<div style={{ display:"flex", flexDirection:"column", gap:16 }}>
  <SectionLabel>{title}</SectionLabel>
  {/* content */}
</div>
```

### 8.5 Page-Level Information Hierarchy

Mỗi page user-facing phải follow cùng một rhythm:

```
1. Context line        current race / week / mode / data freshness
2. Primary answer      readiness, risk, next action, or key status
3. Evidence            2–4 supporting metrics
4. Control             edit/save/filter/action
5. Detail              history, raw lists, advanced diagnostics
```

**Rules:**
- Dashboard: trả lời “hôm nay user nên chú ý gì?”
- Training: trả lời “training block hiện tại đang build hay đang risk?”
- Race: trả lời “race execution risk nằm ở đâu?”
- Gear: trả lời “món nào cần thay/kiểm tra trước?”
- Coach: trả lời “khuyến nghị nào dựa trên context nào?”
- Checklist: trả lời “còn thiếu gì để không DNS/DNF vì chuẩn bị?”

Nếu một card không phục vụ một trong các câu hỏi trên, card đó phải bị remove, collapse, hoặc chuyển xuống detail.

### 8.5.1 Dashboard Home Canonical Pattern

Home is the product cockpit. It must answer: **"Hôm nay runner nên chú ý gì?"**

Required order:

1. **Context line:** greeting, athlete name, active/setup state, date/week or sync freshness.
2. **Primary focus card:** one directive headline, short reason text, one readiness gauge.
3. **Signal strip:** 3–4 supporting signals only; use icons sparingly and keep labels short.
4. **Engine evidence:** 2×2 score cards or equivalent compact evidence block.
5. **Training/Race/Gear/Coach summaries:** include only if data exists and each block has one clear primary readout.
6. **Quick actions:** log training, calculate RSI, ask Coach, check Gear.

Style rules:

- `ZGauge`/readiness gauge appears once on Home. Size may be 92px in tight production shell, but full concept target is 132px.
- Focus card uses `Z.CARD`/`--z-card`, `Z.BORDER`/`--z-border`, radius 9, padding 16.
- Long reason text uses `Z.sans` / Hanken Grotesk. Metrics, labels, badges, and bottom nav use `Z.mono` / DM Mono; first-level subtabs use `Z.subtab`.
- Bottom nav active color follows `Z.ACCENT` / `--z-accent`, not hardcoded green. Inactive nav uses `Z.MUTED`.
- Light/Dark toggle persists under `zenx-ultra-theme`.
- Hardcoded concept copy is allowed only inside `ui/user/*` prototypes. Production Home copy must move through `useLang()` before ship.

### 8.6 Responsive Rules

```
Mobile base:          360–480px, single column
Compact mobile:       <360px, reduce horizontal padding to 12px only if needed
Tablet / desktop:     content remains max 480px unless page is map/chart-heavy
Wide analytical page: max 720px only for Race charts / checkpoint tables
```

**Rules:**
- Không scale font bằng viewport width.
- Không để metric row wrap value xuống dòng trừ khi value là text dài; khi cần, label wrap trước, value giữ right-align.
- Sticky bottom actions phải có safe-area padding: `paddingBottom: "calc(16px + env(safe-area-inset-bottom))"`.
- Horizontal scroll chỉ được dùng cho tables/charts có domain reason; form/card content không horizontal scroll.

---

## 9. TOUCH TARGET RULES

| Element | Min size |
|---------|----------|
| Primary CTA (SaveButton) | 48px height |
| Tab bar items | 48px height |
| Close / icon buttons | 36×36px |
| Toggle / checkbox | 36×36px touch area |
| List row (tappable) | 44px height |
| Input fields | 44px height |

Không dùng `padding:0` trên interactive elements khi không có explicit min-height/width.

---

## 10. DATA VISUALIZATION RULES

ZenX Ultra là data product; chart và score UI phải giải thích được quyết định, không chỉ hiển thị số.

### 10.1 Chart Surfaces

```js
chartBg:      "#1E2535"
axis:         "#4A5E72"
grid:         "rgba(45, 58, 79, 0.45)"
label:        "#7FA898"
value:        "#E8F2EE"
```

**Rules:**
- Chart không dùng rainbow palette. Tối đa 3 data colors trên một chart.
- Grid lines mảnh và muted; data line luôn nổi hơn grid.
- Trục không cần đầy đủ nếu card đã có context; ưu tiên readable labels ở các điểm quyết định.
- Mọi score/risk chart phải có threshold visible hoặc legend text rõ.

### 10.2 Risk Semantics

Màu không được đảo nghĩa giữa pages.

| Meaning | Color |
|---------|-------|
| Good / ready / complete | `#00C896` |
| Informational / confidence / support | `#6C7EF0` |
| Adaptive / AI / behavior | `#8B6FD4` |
| Warning / monitor | `#EF9F27` |
| Mid-range neutral score | `#F7C940` |
| Critical / stop / replace / DNF | `#E05555` |

**Rule:** Với risk bars, label phải nói rõ chiều tốt/xấu nếu value có thể gây hiểu nhầm.
Ví dụ: `Cutoff risk: 72` dùng red; `Safety margin: 72` dùng green/indigo tùy context.

---

## 11. STATE MODEL

Mọi user-facing module phải define đủ 6 state trước khi ship:

| State | UI Requirement |
|-------|----------------|
| Loading | Shell + skeleton, không blank page |
| Empty | Empty state yên tĩnh + next action nếu có |
| Partial data | Show what is known + muted note về missing context |
| Success | Content chính, không toast nếu không có action |
| Warning | Amber inline callout, không block user nếu vẫn actionable |
| Error | `ErrorBanner`, message ngắn, không dump technical error |

**Rule:** Không để state fallback bằng `null` nếu user không hiểu chuyện gì đang xảy ra.

---

## 12. ACCESSIBILITY & TRUST

- Text contrast phải đủ đọc trên mobile OLED ngoài trời; không dùng `#4A5E72` cho nội dung cần quyết định.
- Không dùng màu làm tín hiệu duy nhất. Risk/ready states cần label text hoặc icon kèm theo.
- Interactive element phải có `aria-label` nếu chỉ hiển thị icon.
- Focus state không được bị remove. Default focus: border `#6C7EF0` hoặc outline `1px solid #6C7EF0`.
- Error message phải nằm gần field/action gây lỗi.
- Time/date/distance phải có unit rõ (`km`, `m D+`, `h`, `min/km`, `ml`, `kcal`).

---

## 13. CONTENT & MICROCOPY

Tone của ZenX Ultra: ngắn, chắc, không motivational, không “coach cheerleading”.

**Do:**
- `Low readiness — reduce intensity today`
- `Cutoff margin narrowing after CP4`
- `Shoe lifecycle critical: replace before race`

**Don't:**
- `Great job! You're crushing it!`
- `Oops, something went wrong`
- `Amazing performance unlocked`

**Rules:**
- Primary message tối đa 1 câu.
- Helper text tối đa 2 dòng trên mobile.
- Không dùng dấu chấm than trong operational UI.
- Coach output có thể dài hơn, nhưng phải có summary/action trước detail.

---

## 14. IMPLEMENTATION GOVERNANCE

### 14.1 Review Checklist

Trước khi merge user-facing UI change:

- [ ] Không có color ngoài palette / alpha rules.
- [ ] Light/Dark dùng token semantic (`Z.*` hoặc `--z-*`), không hardcode green cho active/nav/logo khi accent phải đổi theo mode.
- [ ] Không có `fontFamily: "monospace"` trần trong code mới; subtab labels use the canonical system monospace stack from section 2.5.
- [ ] Font import production có đủ Noto Serif Display, DM Mono, Hanken Grotesk.
- [ ] Border radius thuộc canonical table.
- [ ] Touch target đạt min size.
- [ ] Loading / empty / error states đầy đủ.
- [ ] Copy đi qua `useLang()` và có cả `vi.js` + `en.js`.
- [ ] Concept-only files (`ui/user/*`) không được xem là production source of truth nếu app thật (`src/*`) chưa được cập nhật.
- [ ] Mobile width 360px không overflow ngang.
- [ ] Reduced motion được tôn trọng với animation không cần thiết.

### 14.2 Design Debt Rule

Nếu cần phá spec để ship nhanh:

1. Comment ngay trong PR hoặc sprint note.
2. Ghi rõ lý do domain/technical.
3. Thêm entry vào backlog với file + rule bị phá.

Không âm thầm thêm pattern mới vào user-facing UI.

---

## 15. DARK THEME TOKENS — INLINE REFERENCE

Dùng trong mọi component. Không import từ file riêng — inline trong style object.

```js
// Page bg
const BG = "#080C14"
// Card bg
const CARD = "#1A2335"
// Panel (nested)
const PANEL = "#1E2535"
// Border
const BORDER = "#1E2D42"
// Border muted / track
const BORDER_MUTED = "#2D3A4F"

// Text
const TEXT_PRIMARY = "#E8F2EE"
const TEXT_SECONDARY = "#C8DED8"
const TEXT_LABEL = "#A0BEB6"
const TEXT_MUTED = "#7FA898"
const TEXT_DIM = "#4A5E72"

// Accents
const GREEN = "#00C896"
const INDIGO = "#6C7EF0"
const PURPLE = "#8B6FD4"
const AMBER = "#EF9F27"
const YELLOW = "#F7C940"
const RED = "#E05555"
```

---

## 16. I18N RULES

- Tuyệt đối không hardcode string trong UI — mọi text qua `useLang()` và `t.*`
- String mới phải thêm vào cả `vi.js` và `en.js` cùng lúc
- Không dùng English string trong `vi.js` (kể cả fallback)
- Format số: dùng `toLocaleString()` với locale aware (km, m, h, min)

---

## 17. INLINE FIX BACKLOG (từ UI_POLISH_AUDIT — chưa apply)

Các fix nhỏ này cần apply khi chỉnh sửa file liên quan:

### GearPage.jsx
```jsx
// Line 192 — toeScore color
// Before: color="#2A8A7E"
// After:  color="#6C7EF0"
```

### RacePage.jsx
```jsx
// Line ~414 — CAT_COL liquid
// Before: liquid:"#4ABFAB"
// After:  liquid:"#00C896"
```

### Dashboard.jsx
```jsx
// ProfilePage error display — replace inline div với:
{error && <ErrorBanner message={error}/>}

// Monday banner close button — thêm touch target:
// minWidth:36, minHeight:36, display:"flex", alignItems:"center", justifyContent:"center"
```

---

## 18. CURRENT REVIEW NOTES (2026-06-08)

Những điểm cần ưu tiên để UI đạt chuẩn premium hơn:

1. **Theme bridge is now two-theme canonical:** production theme naming is Dark = cool/dark and Light = warm/light. Any remaining hardcoded colors or legacy Day/Night naming should be normalized to `theme(mode)`, CSS variables, and the `"brand"` bridge when editing those pages.
2. **Font implementation drift:** many user-facing files still use `"monospace"` directly. New code must use `"DM Mono", ui-monospace, monospace` or a theme token (`Z.mono` / CSS variable-derived equivalent), except first-level subtab labels which use the canonical system monospace stack from section 2.5 for Vietnamese clarity.
3. **I18N drift in new Home focus copy:** concept copy can be hardcoded in `ui/user/*`, but production Dashboard focus labels/directives/reasons must move into `vi.js` and `en.js` before final ship.
4. **Gauge parity:** production Home currently uses a compact inline `ReadinessGauge` (92px) based on the concept `ZGauge`. If Home becomes the canonical shipped cockpit, extract/align it with the full `ZGauge` spec or document the compact variant.
5. **Card bg drift:** audit cũ ghi `#1E2535` là card bg, spec canonical hiện chọn `#1A2335` cho card và `#1E2535` cho nested panel. Khi edit page, normalize theo spec này.
6. **Radius drift:** code hiện còn nhiều `8px`/`10px` cho card-like surfaces. Chỉ giữ nếu là modal/dropdown/input theo bảng radius.
7. **Emoji usage:** Training/Checklist đang dùng emoji làm category icons. Chấp nhận tạm thời, nhưng UI premium hơn nên migrate dần sang inline SVG 14–16px hoặc text badges.
8. **SaveButton visual mismatch:** implementation hiện dùng ghost green button, trong khi spec mô tả filled CTA. Cần quyết định một canonical style khi chỉnh component tiếp theo; đề xuất giữ filled CTA cho primary save, ghost chỉ dùng secondary action.
9. **State coverage:** cần audit từng page cho loading/empty/partial/error, vì đây là phần tạo cảm giác product nghiêm túc nhất.

---

## 19. KHÔNG THUỘC DESIGN SYSTEM NÀY

- Admin / Topo Atlas → `adminTokens.js`
- Elevation profile chart → RacePage domain
- GPX map visualization → D3-F3
- PDF export layout → D3-F4
- Landing page (zenx.asia) → separate marketing spec

---

## 20. VERSION HISTORY

| Version | Date | Changes |
|---------|------|---------|
| v1.0 | 2026-05-31 | Initial canonical spec — compiled from UI_POLISH_AUDIT + CLAUDE.md + codebase |
| v1.1 | 2026-05-31 | Added premium UI guardrails: hierarchy, density, states, data viz, accessibility, content tone, implementation governance |
| v1.2 | 2026-06-02 | Added Hanken Grotesk (Z.sans) to type system. Added light mode tokens (Light = warm/light). Documented mode/palette coupling as intentional. Added §1.6 Theme System (buildZ pattern). Added ZGauge §5.14, ZLoadChart §5.15, ZElevation §5.16 specs. |
| v1.3 | 2026-06-03 | Reconciled 4 user concept files with production Dashboard theme bridge. Clarified shipped vs prototype-only theme combos, CSS variable bridge, Dashboard Home canonical pattern, and current ZenX Theme completion gaps. |
| v1.4 | 2026-06-08 | Locked the latest ZenX Ultra product theme model: Dark = cool/dark, Light = warm/light. Documented that warm/dark is not a shipped brown dark theme, and updated runtime authority around `theme(mode)`, `applyThemeVars(..., "brand")`, and Dashboard token mirroring. |

---

*Source of truth cho user-facing UI — user-facing sprints reference file này.*
*Maintained by: Hà Thanh Phong*
*Do not modify without Founder approval*
