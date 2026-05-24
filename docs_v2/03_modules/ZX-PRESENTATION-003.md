# ZX-PRESENTATION-003 — Reusable Input Rendering Module

## Header
```
Module:    ZX-PRESENTATION-003
Layer:     ZX-PRESENTATION ENGINE LAYER
Version:   v1.5
Status:    done
Phase:     D1
Owner:     Hà Phong
Updated:   2026-05-21
File:      src/components/ui/
```

---

## Purpose

Cung cấp standardized, reusable input components cho tất cả forms trong ZenX Ultra. Đảm bảo consistent UX và styling across pages.

---

## Components

| Component | File | Status |
|-----------|------|--------|
| ScoreBar | `ScoreBar.jsx` | ✅ Done |
| LifecycleRing | `LifecycleRing.jsx` | ✅ Done |
| SectionLabel | `SectionLabel.jsx` | ✅ Done |
| LangToggle | `LangToggle.jsx` | ✅ Done |
| ErrorBanner | `ErrorBanner.jsx` | ✅ Done |
| SaveButton | `SaveButton.jsx` | ✅ Done |

---

## Usage Pattern

```jsx
import ScoreBar from '@/components/ui/ScoreBar'
import { useLang } from '@/lib/i18n'

// In page component:
const { t } = useLang()
<ScoreBar value={score} label={t.scores.readiness} />
```

---

## Design System

- Theme: ZenX Carbon Pro (dark)
- Primary accent: `#00C896`
- Background: `#0A1628` / `#0D1F35`
- Error: `#FF4D4D`
- All components follow mobile-first responsive layout
