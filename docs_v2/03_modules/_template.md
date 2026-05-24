# ZX-XXXX — [Module Name]

## Header
```
Module:    ZX-XXXX
Name:      [Module Name]
Layer:     ZX-[ENGINE] ENGINE LAYER
Version:   v1.0
Status:    planned | in-progress | done
Owner:     Hà Phong
Updated:   YYYY-MM-DD
```

---

## Purpose
[Một câu mô tả module làm gì và tại sao cần thiết]

---

## Dependencies
- Upstream: [modules hoặc data cần trước]
- Engine file: `lib/engines/xxxEngine.js`
- DB file: `lib/db/xxxDb.js`

---

## Inputs
```
field_name    ← description, type, source
```

---

## Outputs / Signals
```
signal_name   ← description, range, consumer
```

---

## Implementation Notes
- File(s) affected:
- Key logic:
- Edge cases:

---

## Integration Targets
- Pages: [page names]
- Other engines: [engine names]
- Firestore: `users/{uid}/collection`

---

## Status Checklist
- [ ] Engine function written
- [ ] DB operations written
- [ ] UI wired
- [ ] i18n strings added (vi.js + en.js)
- [ ] Tested on production
- [ ] ZENX_ULTRA_ROADMAP.md updated
- [ ] VERSION_HISTORY.md updated
