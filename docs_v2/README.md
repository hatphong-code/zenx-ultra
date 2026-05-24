# ZENX ULTRA — DOCUMENTATION INDEX
## Version: v2.0 | Last updated: 2026-05-21

---

## Cấu trúc thư mục

```
docs/
├── 00_truth/               ← SOURCE OF TRUTH · Không sửa tùy tiện
│   ├── ZENX_CANONICAL_ROADMAP.md        ← Ecosystem strategy (ZenX Core + Trade + Ultra)
│   ├── ZENX_CANONICAL_ARCHITECTURE.md  ← Shared intelligence primitives
│   ├── ZENX_ULTRA_MASTER.md            ← ZenX Ultra engine stack + system reference
│   └── ADR/                             ← Architecture Decision Records
│       ├── ADR-001-firestore-choice.md
│       ├── ADR-002-tailwind-ui-system.md
│       ├── ADR-003-trainingDate-doc-id.md
│       ├── ADR-004-dashboard-block-architecture.md
│       └── ADR-005-context-mode-ui-switching.md
│
├── 01_sprint/              ← WORKING FILES · Claude đọc mỗi chat
│   ├── CURRENT_SPRINT.md               ← Sprint hiện tại, status từng module
│   ├── PROGRESS_CLAUDE.md              ← Handoff log giữa các chat
│   └── ZENX_ULTRA_ROADMAP.md          ← Feature tracking + phase planning
│
├── 02_decisions/           ← IMMUTABLE · Append-only, không sửa entry cũ
│   ├── ARCHITECTURE_BASELINE_v1.0.md  ← Frozen architecture snapshot
│   ├── ARCHITECTURE_CHANGE_PROTOCOL.md ← Quy trình thay đổi kiến trúc (ACP)
│   └── VERSION_HISTORY.md             ← Release log theo version
│
├── 03_modules/             ← MODULE SPECS · Một file per engine/module
│   ├── _template.md                    ← Template cho module mới
│   ├── ZX-GEAR-ENGINE-LAYER.md        ← Full Gear Engine layer spec
│   ├── ZX-GEAR-001.md  →  ZX-GEAR-006.md
│   ├── ZX-CONTEXT-UI-001.md
│   └── ZX-PRESENTATION-003.md
│
└── _archive/               ← ARCHIVED · Không xóa, không đọc thường xuyên
    ├── blueprint/           ← V0.3, v1.0, 20260428 blueprints
    └── engineering/         ← Old CONSISTENCY_REPORT, TASK_BOARD, MODULE_REGISTRY
```

---

## Nguyên tắc đọc

| Câu hỏi | Đọc file nào |
|---------|-------------|
| ZenX ecosystem là gì? | `00_truth/ZENX_CANONICAL_ROADMAP.md` |
| Intelligence engines hoạt động thế nào? | `00_truth/ZENX_CANONICAL_ARCHITECTURE.md` |
| ZenX Ultra có những gì, deploy thế nào? | `00_truth/ZENX_ULTRA_MASTER.md` |
| Sprint hiện tại đang làm gì? | `01_sprint/CURRENT_SPRINT.md` |
| Module nào done, module nào planned? | `01_sprint/ZENX_ULTRA_ROADMAP.md` |
| Chat trước đã làm gì? | `01_sprint/PROGRESS_CLAUDE.md` |
| Tại sao kiến trúc quyết định X? | `00_truth/ADR/ADR-XXX.md` |
| Gear engine spec chi tiết? | `03_modules/ZX-GEAR-ENGINE-LAYER.md` |

---

## Claude Sprint Workflow

```
Mở chat mới → đặt tên "Phase — Module"
      ↓
Project Knowledge đã có đủ context
      ↓
Build + test + iterate
      ↓
Done → Claude nhắc export:
  PROGRESS_CLAUDE.md (thêm entry)
  CURRENT_SPRINT.md (update status)
      ↓
Upload 2 files vào Project Knowledge
      ↓
Mở chat mới cho module tiếp theo
```

---

## Module ID Convention

```
ZX-[ENGINE]-[NUMBER]

Ví dụ:
ZX-GEAR-004        ← Gear engine, module 004
ZX-TRAIN-001       ← Training signal, module 001
ZX-CORE-003        ← Core model, module 003
ZX-COACH-001       ← AI Coach, module 001
ZX-ENV-001         ← Environment, module 001
```

**Note:** Prefix cũ `UTI-` đã được replace bằng `ZX-` từ v2.0/D1.

---

## Khi thêm module mới

1. Copy `03_modules/_template.md` → đặt tên `ZX-XXXX-NNN.md`
2. Điền đầy đủ header, inputs, outputs, implementation notes
3. Update `01_sprint/ZENX_ULTRA_ROADMAP.md` — thêm vào phase tương ứng
4. Sau khi implement — update `02_decisions/VERSION_HISTORY.md`
5. Nếu thay đổi engine layer order — follow `02_decisions/ARCHITECTURE_CHANGE_PROTOCOL.md`
