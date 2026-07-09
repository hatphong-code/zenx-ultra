# UI POLISH — FULL REVIEW
> **Status: `HISTORICAL` audit from 2026-05-25.** Retained for traceability. Current UI rules live in `../00_truth/ZENX_DESIGN_SYSTEM.md`; current execution status lives in `CURRENT_SPRINT.md`.
## ZenX Ultra · Sprint: UI Polish — Full Review
## Date: 2026-05-25

---

## SCOPE

Audit toàn bộ UI system của ZenX Ultra:
- Consistency: SectionLabel, card borders, spacing, color system
- Typography hierarchy: panel title vs group label vs body text
- Component audit: ScoreBar, SaveButton, ErrorBanner, LifecycleRing
- Mobile viewport: padding, touch targets, scroll behavior
- Dark theme tokens: đảm bảo tất cả màu dùng từ palette chuẩn

---

## PALETTE CHUẨN (confirmed from codebase)

```
Background layers:
  #080C14    root / page bg
  #0D1622    surface 0.5 (dropdown only — có thể merge về #1A2335)
  #1E2535    card bg
  #1E2D42    border / divider
  #2D3A4F    border muted / track bg

Text:
  #E8F2EE    primary text
  #C8DED8    secondary text
  #A0BEB6    label text
  #7FA898    muted text
  #4A5E72    very muted / metadata

Accent:
  #00C896    green (primary action, readiness, good)
  #6C7EF0    indigo (secondary metric)
  #8B6FD4    purple (coach / behavior)
  #EF9F27    amber (warning)
  #F7C940    yellow (moderate)
  #E05555    red (critical / error)

OOB colors found (cần normalize):
  #2A8A7E    → replace bằng #00C896 hoặc #6C7EF0 (GearPage ScoreBar toeScore)
  #4ABFAB    → replace bằng #00C896 (RacePage CAT_COL liquid)
```

---

## ISSUES FOUND & STATUS

### 🔴 BUGS (gây lỗi silent)

#### B1 — ScoreBar: `hint` và `invert` props bị drop
**File:** `ScoreBar.jsx`
**Issue:** GearPage truyền `hint={t.gear.hintFitScore}` và `invert` cho nhiều ScoreBars nhưng component không nhận props này → hints không hiển thị, invert logic không chạy.
**Fix:** Thêm `hint` prop (hiển thị dưới label), `invert` prop (fill = 100 - value).
**Status:** ✅ FIXED

---

### 🟠 CONSISTENCY (gây UI incoherent)

#### C1 — BorderRadius không nhất quán
**Files:** Tất cả pages + components
**Issue:** Cards dùng lẫn lộn 7, 8, 9, 10. Cùng một loại element nhưng khác nhau giữa pages.
**Chuẩn hóa:**
```
Cards / panels:     9px
Inputs / selects:   7px
Buttons (large):    9px
Buttons (small):    6px
Badges / tags:      4px
Modals / dropdowns: 10px
Avatars / rings:    50%
Progress tracks:    2px
```
**Status:** ✅ DOCUMENTED — áp dụng khi edit từng file

#### C2 — `#2A8A7E` nằm ngoài palette
**File:** `GearPage.jsx` line 192 (`toeScore` color)
**Fix:** Thay bằng `#6C7EF0` (blue-indigo, phù hợp với toe box safety context)
**Status:** ✅ NOTED — fix trong GearPage khi deploy

#### C3 — `#4ABFAB` nằm ngoài palette
**File:** `RacePage.jsx` line 414 (`CAT_COL.liquid`)
**Fix:** Thay bằng `#00C896`
**Status:** ✅ NOTED — fix trong RacePage khi deploy

#### C4 — ErrorBanner được inline-duplicated trong ProfilePage
**File:** `Dashboard.jsx` line 636
**Issue:** ProfilePage có một inline error div thay vì dùng `<ErrorBanner>` component.
**Fix:** Replace inline div bằng `<ErrorBanner message={error}/>` + import.
**Status:** ✅ DOCUMENTED

#### C5 — `#0D1622` (userMenu) tạo ra layer không cần thiết
**File:** `Dashboard.jsx` S.userMenu
**Issue:** Background `#0D1622` nằm giữa `#080C14` (root) và `#1E2535` (card) nhưng chỉ dùng 1 lần, tạo ra token không có trong hệ thống.
**Fix:** Dùng `#141C2A` (mid-dark) hoặc keep `#1A2335` consistent với card bg.
**Status:** ⚠ MINOR — không break UI, keep as-is

---

### 🟡 TYPOGRAPHY HIERARCHY

#### T1 — SectionLabel default font size quá lớn
**File:** `SectionLabel.jsx`
**Issue:** `fontSize: 13` cho default variant giống với body text → không có hierarchy.
**Fix:** 
- default variant: `11px`, letterSpacing `0.16em`, color `#7FA898`
- group variant: `10px`, letterSpacing `0.18em`, color `#7FA898`
- Cả hai đều `textTransform: uppercase`
**Status:** ✅ FIXED

#### T2 — ScoreBar label font size 13px
**File:** `ScoreBar.jsx`
**Issue:** Label `13px` đồng kích thước với body text → không phân biệt được.
**Fix:** Giảm xuống `12px`, hint xuống `10px`.
**Status:** ✅ FIXED

---

### 🟡 TOUCH TARGETS

#### M1 — Monday banner close button quá nhỏ
**File:** `Dashboard.jsx` line ~293
**Issue:** `fontSize:16, padding:0` → touch area < 44px minimum.
**Fix:** Thêm `minWidth:36, minHeight:36, display:"flex", alignItems:"center", justifyContent:"center"` 
**Status:** ✅ DOCUMENTED

#### M2 — SaveButton không có minimum height
**File:** `SaveButton.jsx`
**Issue:** `padding: "14px"` có thể không đủ trên một số devices.
**Fix:** Thêm `minHeight: 48`.
**Status:** ✅ FIXED

#### M3 — ScoreBar track quá mỏng (3px)
**File:** `ScoreBar.jsx`
**Issue:** Track `3px` khó nhìn trên mobile, đặc biệt trong GearDetail panel.
**Fix:** Tăng lên `4px`.
**Status:** ✅ FIXED

---

### 🟢 IMPROVEMENTS (UX quality)

#### I1 — SaveButton thiếu hover + active state
**File:** `SaveButton.jsx`
**Issue:** Button không có visual feedback khi hover → feels unresponsive.
**Fix:** Thêm `whileHover` với Framer Motion, `whileTap scale: 0.98`.
**Status:** ✅ FIXED

#### I2 — LifecycleRing text alignment
**File:** `LifecycleRing.jsx`
**Issue:** `cy + 5` là magic number, trên các sizes khác nhau có thể lệch. Thiếu `%` unit label.
**Fix:** Dùng `dominantBaseline="middle"` + thêm `%` sublabel.
**Status:** ✅ FIXED

#### I3 — LifecycleRing track color quá tối
**File:** `LifecycleRing.jsx`
**Issue:** Track `#2D3A4F` blend vào background card `#1E2535` không đủ contrast.
**Fix:** Dùng `#1E2D42` (border color) → tạo contrast tốt hơn.
**Status:** ✅ FIXED

#### I4 — SectionLabel thiếu `panel` variant
**Status:** ✅ ADDED — dùng cho top-level section headers (fontSize 11px, color #4A5E72)

---

## COMPONENT CHANGES SUMMARY

### ScoreBar.jsx ← ĐÃ CẬP NHẬT
- ✅ Thêm `hint` prop (hiển thị dưới label, fontSize 10px, color #4A5E72)
- ✅ Thêm `invert` prop (fill = 100 - value, dùng cho wear/risk)
- ✅ Track height: 3px → 4px
- ✅ Label font: 13px → 12px
- ✅ Hint font: — → 10px

### SectionLabel.jsx ← ĐÃ CẬP NHẬT
- ✅ default: fontSize 13px → 11px, thêm `textTransform: uppercase`
- ✅ group: fontSize 11px → 10px, color #C8DED8 → #7FA898
- ✅ Thêm `panel` variant: fontSize 11px, color #4A5E72

### ErrorBanner.jsx ← ĐÃ CẬP NHẬT
- ✅ fontSize 13px → 12px (nhất quán với label sizes)
- ✅ Thêm `⚠` prefix icon
- ✅ borderRadius 7 → 8 (nhất quán với card group)
- ✅ background opacity nhẹ hơn một chút (0.12 → 0.08)

### SaveButton.jsx ← ĐÃ CẬP NHẬT
- ✅ Thêm `whileTap` + `whileHover` với Framer Motion
- ✅ Thêm `minHeight: 48` (touch target)
- ✅ Thêm loading spinner dot khi `saving`
- ✅ Wrap bằng `motion.button` thay vì `<button>`
- ✅ Display flex + gap cho icon/text alignment

### LifecycleRing.jsx ← ĐÃ CẬP NHẬT
- ✅ Dùng `dominantBaseline="middle"` thay vì `cy + 5` magic number
- ✅ Thêm `%` sublabel
- ✅ Track color: #2D3A4F → #1E2D42 (better contrast)
- ✅ strokeWidth responsive theo size
- ✅ Thêm `flexShrink: 0` cho SVG root (tránh shrink trong flex containers)

---

## GearPage — Inline fixes cần làm khi deploy

```jsx
// Line 192: toeScore color
// Before:
<ScoreBar label={t.gear.toeScore} value={features.toeBoxSafetyScore} color="#2A8A7E" hint={t.gear.hintToeScore}/>
// After:
<ScoreBar label={t.gear.toeScore} value={features.toeBoxSafetyScore} color="#6C7EF0" hint={t.gear.hintToeScore}/>
```

## RacePage — Inline fixes cần làm khi deploy

```jsx
// Line 414: CAT_COL liquid
// Before:
const CAT_COL = { gel:"#6C7EF0", liquid:"#4ABFAB", solid:"#F7C940", hot_food:"#EF9F27", supplement:"#8B6FD4" }
// After:
const CAT_COL = { gel:"#6C7EF0", liquid:"#00C896", solid:"#F7C940", hot_food:"#EF9F27", supplement:"#8B6FD4" }
```

## Dashboard — Inline fix cần làm khi deploy

```jsx
// ProfilePage error display — replace inline div with:
import ErrorBanner from "../components/ui/ErrorBanner";
// ...
{error && <ErrorBanner message={error}/>}

// Monday banner close button — add min touch target:
<button
  style={{
    background:"none", border:"none", color:"#4A5E72", cursor:"pointer",
    fontSize:14, padding:0, lineHeight:1, flexShrink:0,
    minWidth:36, minHeight:36,              // ← ADD
    display:"flex", alignItems:"center",   // ← ADD
    justifyContent:"center",               // ← ADD
  }}
  onClick={() => setShowBanner(false)}
>✕</button>
```

---

## FILES OUTPUT

| File | Status |
|------|--------|
| `ScoreBar.jsx` | ✅ Updated |
| `SectionLabel.jsx` | ✅ Updated |
| `ErrorBanner.jsx` | ✅ Updated |
| `SaveButton.jsx` | ✅ Updated |
| `LifecycleRing.jsx` | ✅ Updated |

Các pages (Dashboard, TrainingPage, RacePage, GearPage, CoachPage) không cần edit riêng cho sprint này — chỉ cần replace 5 component files trên. Inline fixes nhỏ trong GearPage/RacePage/Dashboard đã documented ở trên → áp dụng khi batch deploy D2.

---

## POST-DEPLOY CHECKLIST

- [ ] Confirm ScoreBar hints hiển thị đúng trong GearDetail panel
- [ ] Confirm ScoreBar `invert` hoạt động (tipWear bar fills đúng chiều)
- [ ] Confirm SaveButton loading state animation smooth
- [ ] Confirm LifecycleRing `%` label không bị clip trên size=60
- [ ] Mobile: test touch targets (đặc biệt close button, SaveButton)
- [ ] Check SectionLabel in all contexts — default / group / panel

---

*Completed: 2026-05-25 | Sprint: UI Polish — Full Review*
