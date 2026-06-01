# ZENX_DESIGN_SYSTEM.md
## ZenX Ultra — User-Facing UI Canonical Spec
### Version: v1.1
### Status: Canonical — Reference for all user-facing sprints
### Scope: User-facing pages only (Dashboard, Training, Race, Gear, Coach, Checklist)
### Out of scope: Admin / Topo Atlas (`adminTokens.js` is the admin spec)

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
- Thêm actionable debt cho các drift đang thấy trong codebase: font, card bg, radius, emoji, state coverage.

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

**Endurance aesthetic** — Dark, focused, terrain-aware.
Gợi lên đêm trước race day: tối, lạnh, tập trung. Không cheerful, không gamified.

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
Border alpha:   rgba(accent_rgb, 0.15 / 0.20 / 0.25)  ← derive từ accent tương ứng, không dùng rgba(255,255,255,x) làm border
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

## 2. TYPOGRAPHY

### 2.1 Font Families

```
Display / headline:   DM Serif Display    ← Italic, race names, section titles
UI / data / body:     DM Mono             ← Metrics, numbers, labels, body text
```

**Load source:** Google Fonts (`index.html`)
```html
<link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Mono:wght@300;400;500&display=swap" rel="stylesheet">
```

### 2.2 Type Scale

| Role | Font | Size | Weight | Color | Transform |
|------|------|------|--------|-------|-----------|
| Page title | DM Serif Display italic | 22px | 400 | `#E8F2EE` | — |
| Section title | DM Serif Display | 16px | 400 | `#E8F2EE` | — |
| Metric value (large) | DM Mono | 28px | 500 | `#E8F2EE` | — |
| Metric value (medium) | DM Mono | 18px | 500 | `#E8F2EE` | — |
| Metric value (small) | DM Mono | 14px | 400 | `#C8DED8` | — |
| Body text | DM Mono | 13px | 400 | `#C8DED8` | — |
| Label (SectionLabel default) | DM Mono | 11px | 400 | `#7FA898` | UPPERCASE |
| Label (SectionLabel group) | DM Mono | 10px | 400 | `#7FA898` | UPPERCASE |
| Label (SectionLabel panel) | DM Mono | 11px | 400 | `#4A5E72` | UPPERCASE |
| ScoreBar label | DM Mono | 12px | 400 | `#A0BEB6` | — |
| ScoreBar hint | DM Mono | 10px | 400 | `#4A5E72` | — |
| ErrorBanner | DM Mono | 12px | 400 | `#E05555` | — |
| Badge / tag | DM Mono | 10px | 500 | varies | UPPERCASE |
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

- `DM Serif Display` chỉ dùng cho page title, race name, hero metric title, hoặc một section title thật sự cần premium tone.
- Không dùng serif cho body, labels, inputs, table/list rows, badges.
- `fontFamily` trong code phải là `"DM Mono", monospace`, không dùng `"monospace"` trần trong user-facing code mới.
- Trong một viewport mobile, tối đa 1 serif headline nổi bật. Nếu mọi thứ đều “premium”, không còn hierarchy.
- Không dùng `fontWeight: 700` cho label/metadata. Heavy mono làm UI noisy; dùng color + spacing để tạo hierarchy.
- Letter spacing trên uppercase label không vượt quá `0.18em`; body text không letter spacing.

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
ErrorBanner / callout:   8px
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
  fontFamily: "\"DM Mono\", monospace",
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
label:  { fontSize: 12, color: "#A0BEB6", fontFamily: "\"DM Mono\", monospace" }
hint:   { fontSize: 10, color: "#4A5E72", fontFamily: "\"DM Mono\", monospace", marginTop: 2 }
track:  { height: 4, borderRadius: 2, background: "#2D3A4F" }
fill:   { height: 4, borderRadius: 2, background: color }
value:  { fontSize: 12, color: "#E8F2EE", fontFamily: "\"DM Mono\", monospace" }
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
  background: "transparent",
  color: "#00C896",
  border: "1px solid #00C896",
  borderRadius: 9,
  minHeight: 48,          // touch target
  padding: "0 20px",
  fontFamily: "\"DM Mono\", monospace",
  fontSize: 13,
  fontWeight: 500,
  display: "flex",
  alignItems: "center",
  gap: 8,
  // Motion:
  whileTap: { scale: 0.98 },
  whileHover: { background: "rgba(0, 200, 150, 0.07)" },
}
```

**States:**
- `saving`: show spinner dot + disabled
- `disabled`: `border-color: #2D3A4F`, `color: #4A5E72`, no hover/tap

**Note — filled vs ghost distinction:**
- Ghost `#00C896` border+text → save actions, secondary confirms (SaveButton)
- Filled `#00C896` bg → primary navigation CTA only (e.g. `→ PREDICTION`, `→ CHECKLIST`)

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
  fontFamily: "\"DM Mono\", monospace",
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
  fontFamily: "\"DM Mono\", monospace",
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
  fontFamily: "\"DM Mono\", monospace",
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

### 5.9b Divider

```js
const divider = {
  height: 1,
  background: "#1E2D42",
  margin: "8px 0",
  border: "none",
}
// Muted variant (trong card, giữa rows):
const dividerMuted = {
  height: 1,
  background: "#2D3A4F",
  margin: "4px 0",
}
```

---

### 5.9c Tab Navigation Bar

**File:** `src/components/TabBar.jsx` (hoặc tương đương)

```js
container: {
  height: 48,
  background: "#080C14",
  borderTop: "1px solid #1E2D42",
  display: "flex",
  alignItems: "center",
  position: "sticky",
  bottom: 0,
  paddingBottom: "env(safe-area-inset-bottom)",
}
tab: {
  flex: 1,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 3,
  color: "#4A5E72",          // inactive
  fontFamily: "\"DM Mono\", monospace",
  fontSize: 10,
  textTransform: "uppercase",
  letterSpacing: "0.08em",
  minHeight: 48,             // touch target
}
tabActive: {
  color: "#00C896",          // active indicator: text + icon
}
// Active underline (top border on tab):
activeIndicator: {
  width: 20,
  height: 2,
  background: "#00C896",
  borderRadius: 1,
  position: "absolute",
  top: 0,
}
```

---

### 5.9d Tooltip

```js
{
  background: "#1A2335",
  border: "1px solid #1E2D42",
  borderRadius: 6,
  padding: "6px 10px",
  fontSize: 11,
  color: "#C8DED8",
  fontFamily: "\"DM Mono\", monospace",
  maxWidth: 200,
  lineHeight: 1.4,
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
  fontFamily: "\"DM Mono\", monospace",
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
│  Page content                │  ← padding 16px sides
│  (scrollable)                │
│                              │
│  ┌──────────────────────┐   │
│  │  Card / Section       │   │  ← max-width 480px, centered
│  └──────────────────────┘   │
├─────────────────────────────┤
│  Tab navigation bar          │  ← 48px height, sticky bottom
└─────────────────────────────┘
```

### 8.2 Metric Row (label + value)

```jsx
<div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"8px 0" }}>
  <span style={{ fontSize:13, color:"#A0BEB6", fontFamily:"\"DM Mono\", monospace" }}>{label}</span>
  <span style={{ fontSize:14, color:"#E8F2EE", fontFamily:"\"DM Mono\", monospace", fontWeight:500 }}>{value}</span>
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
  → Primary answer = **completion status by category** (e.g. "Mandatory: 8/12"), không phải raw item list.
  → Item list là detail (layer 5) — collapsed by default hoặc scrollable dưới status summary.

Nếu một card không phục vụ một trong các câu hỏi trên, card đó phải bị remove, collapse, hoặc chuyển xuống detail.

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
- [ ] Không có `fontFamily: "monospace"` trần trong code mới.
- [ ] Border radius thuộc canonical table.
- [ ] Touch target đạt min size.
- [ ] Loading / empty / error states đầy đủ.
- [ ] Copy đi qua `useLang()` và có cả `vi.js` + `en.js`.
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

## 18. ACTIONABLE DEBT (2026-05-31)

Những drift đang có trong codebase cần fix khi chỉnh file liên quan. Không cần mở sprint riêng nếu chưa chạm module đó.

1. **Font drift:** nhiều file dùng `"monospace"` trần → sửa thành `"DM Mono", monospace` khi edit.
2. **Card bg drift:** một số page dùng `#1E2535` cho card thay vì `#1A2335`. Canonical: `#1A2335` = card, `#1E2535` = nested panel.
3. **Radius drift:** còn `8px`/`10px` cho card-like surfaces. Chỉ giữ nếu là modal/dropdown/input theo bảng Section 4.
4. **Emoji icons:** Training/Checklist dùng emoji làm category icons. Chấp nhận tạm thời; migrate dần sang inline SVG 14–16px khi chỉnh page đó.
5. **State coverage:** audit từng page cho loading/empty/partial/error, vì đây là phần tạo cảm giác product nghiêm túc nhất.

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
| v1.1 | 2026-05-31 | Added premium UI guardrails: hierarchy, density, states, data viz, accessibility, content tone, implementation governance. Fixed SaveButton canonical style (ghost). Added ErrorBanner radius to table. Added Divider/TabBar/Tooltip specs. Added border alpha rule. Moved debt notes to §18. Added Checklist hierarchy note. |

---

*Source of truth cho user-facing UI — user-facing sprints reference file này.*
*Maintained by: Hà Thanh Phong*
*Do not modify without Founder approval*
