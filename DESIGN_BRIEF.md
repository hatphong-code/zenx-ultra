# DESIGN_BRIEF.md
> File này dành cho Claude Design — không phải Claude Code.
> Claude Design đọc file này để thiết kế visual đúng brand ZenX.
> Tạo mới mỗi sprint có UI, overwrite file cũ.

---

# DESIGN_BRIEF — [Tên Sprint]
Date: [YYYY-MM-DD]
Author: Claude.ai
Status: READY FOR DESIGN

---

## 1. MÀN HÌNH / COMPONENT CẦN THIẾT KẾ

| Tên | Loại | Mục đích |
|-----|------|----------|
| [VD: RacePage Picker] | New screen | [User chọn race từ registry] |
| [VD: CPTimeline] | New component | [Hiển thị checkpoint cutoff] |
| [VD: StaleFlag Banner] | Component update | [Cảnh báo prediction cũ] |

---

## 2. ZENX BRAND TOKENS — BẮT BUỘC TUÂN THỦ

### Topo Atlas (Admin + Dark screens)
```
Background:       #0A0E12
Surface:          #111822
Border:           #1E2D42
Font display:     Space Grotesk 700
Font body:        IBM Plex Sans
Font mono:        JetBrains Mono
Primary CTA:      #E27D60  (sunset)
Accent:           #F4B860  (gold)
Success:          #4FB3A9  (teal)
Warning:          #F4B860
Danger:           #E05252
Text primary:     #E8EEF4
Text secondary:   #7A9BB5
```

### Race Bib (Light screens nếu có)
```
Background:       #F1ECE2
Font display:     Archivo Black
Font body:        Manrope
Primary CTA:      #D9352A  (race red)
Accent:           #C7531C  (bib orange)
Success:          #2E6D4F  (pacer green)
```

---

## 3. USER FLOW

```
[Mô tả step by step user làm gì trên màn hình này]

VD:
Step 1 → User mở RacePage
Step 2 → Chọn Event từ search/browse
Step 3 → Chọn Edition (năm)
Step 4 → Chọn Race (cự ly)
Step 5 → Confirm → auto-fill thông tin
```

---

## 4. DATA HIỂN THỊ

```
[Liệt kê các data fields cần show trên UI]

VD:
- Event: nameShort, nameLong, location, countryCode
- Edition: displayName, eventStartDate, status
- Race: name, distanceKm, elevationGain,
        totalCutoffHrs, difficultyTier, raceCategory
        qualifications[], mandatoryGear count
```

---

## 5. TRẠNG THÁI UI CẦN XỬ LÝ

```
[Liệt kê các state khác nhau của màn hình]

VD:
- Loading state
- Empty state (chưa chọn race)
- Selected state
- Error state
- Stale flag warning state
```

---

## 6. MOBILE-FIRST CONSTRAINTS

- Thiết kế cho màn hình 390px trước
- Touch targets tối thiểu 48px
- Không dùng hover-only interactions
- Scroll tự nhiên, không trap focus

---

## 7. CONSISTENCY VỚI MÀN HÌNH ĐÃ CÓ

```
[Liệt kê patterns đang dùng cần giữ nhất quán]

VD:
- Card style: border #1E2D42, radius 12px, surface #111822
- Section labels: 11px uppercase, spacing như SectionLabel.jsx
- CTA buttons: min-height 48px, motion.button với whileTap
- Score bars: track 4px, như ScoreBar.jsx
- Error banners: 12px, ⚠ prefix, như ErrorBanner.jsx
```

---

## 8. HANDOFF CHO CLAUDE CODE

Sau khi design xong, handoff bundle cần bao gồm:
- Component specs (dimensions, spacing, colors)
- Asset exports nếu có
- Interaction notes (animation, transition)
- React component structure gợi ý

Claude Code sẽ nhận bundle này cùng với SPRINT_BRIEF.md
để implement chính xác theo design.

---

## 9. KHÔNG THUỘC DESIGN NÀY

```
[Những thứ trông có vẻ liên quan nhưng KHÔNG làm trong sprint này]

VD:
- GPX elevation profile chart → để D3-S4
- CP map visualization → để D3-S4
- PDF export layout → để D3-F4
```

---

*Maintained by: Claude.ai*
*Executed by: Claude Design*
*Handed off to: Claude Code via bundle*
