# ZX-CONTEXT-UI-001 — Performance Mode Selector Panel

## Header
```
Module:    ZX-CONTEXT-UI-001
Layer:     ZX-CONTEXT ENGINE LAYER
Version:   v1.5
Status:    planned
Phase:     D3
Owner:     Hà Phong
Updated:   2026-05-21
```

---

## Purpose

Cho phép user manually select system context mode, ảnh hưởng đến UI theme, panel priority, alert visibility, và training recommendation tone.

---

## Supported Modes

```
auto               ← system decides based on signals
normal             ← standard mode
race_week          ← within 7 days of a registered race
fatigue_alert      ← when fatigue score > threshold
heat_warning       ← when temperature > 32°C
competition_taper  ← 2–3 weeks before A-race
```

---

## Impacts When Mode Active

| Mode | UI Change | Engine Behavior |
|------|-----------|----------------|
| `race_week` | Red accent | Prediction prominent, recovery emphasized |
| `fatigue_alert` | Orange accent | Training load warnings front-and-center |
| `heat_warning` | Heat palette | Hydration recommendations prioritized |
| `competition_taper` | Taper visual | Load reduction suggestions |

---

## Future: Auto-switching Logic

Automatic mode switching based on:
- fatigue score threshold
- race proximity (days to next race)
- environment temperature
- training readiness score

---

## Implementation Notes

- File: `lib/engines/contextEngine.js` (to be created)
- UI: New panel in Dashboard Overview
- Firestore: `users/{uid}/ultraProfile/data.contextMode`
- i18n: strings cần thêm vào `vi.js` + `en.js`

---

## Status Checklist
- [ ] Engine function written
- [ ] Auto-switching logic
- [ ] UI panel in Dashboard
- [ ] i18n strings added
- [ ] Tested
- [ ] ZENX_ULTRA_ROADMAP.md updated
