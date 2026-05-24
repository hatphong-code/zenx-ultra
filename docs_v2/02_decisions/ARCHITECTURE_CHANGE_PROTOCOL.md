# ZENX ULTRA — ARCHITECTURE CHANGE PROTOCOL (ACP)
## Version: v1.1 | Status: Active | Last updated: 2026-05-21

> ACP định nghĩa quy trình chính thức để thay đổi kiến trúc ZenX Ultra.
> _(Formerly: Ultra Training Intelligence Architecture Change Protocol v1.0)_

---

## Mục đích

ACP đảm bảo:
- architecture consistency
- deterministic model evolution
- dataset ownership clarity
- feature-store integrity
- prediction reliability stability
- roadmap alignment
- version-history traceability

ACP áp dụng cho: engine layers, modules, datasets, feature-store features, prediction indices, model pipelines, integration interfaces.

---

## Documentation Hierarchy

Mọi thay đổi phải follow hierarchy này:

```
ZENX_CANONICAL_ROADMAP.md       ← ecosystem strategy
  └── ZENX_CANONICAL_ARCHITECTURE.md  ← shared intelligence primitives
        └── ZENX_ULTRA_MASTER.md       ← ZenX Ultra engine stack
              └── ZENX_ULTRA_ROADMAP.md  ← feature tracking
                    └── VERSION_HISTORY.md  ← release log
```

---

## Change Classification Levels

| Level | Type | Risk |
|-------|------|------|
| 1 | New Engine Layer | Medium |
| 2 | New Module | Low |
| 3 | New Intelligence Index | Low–Medium |
| 4 | Engine Order Change | **High** |
| 5 | Dataset Ownership Change | Medium |
| 6 | New Intelligence Engine Domain | **High** |

---

## Level 1 — Add New Engine Layer

**Example:** ZX-BEHAVIOR ENGINE LAYER

Steps:
1. Create layer spec: `docs/03_modules/ZX-XXXX-ENGINE-LAYER.md`
2. Update `ZENX_ULTRA_MASTER.md` — Engine Inventory section
3. Update `ZENX_ULTRA_ROADMAP.md` — add engine rollout section
4. Update `VERSION_HISTORY.md` — register expansion entry

---

## Level 2 — Add New Module

**Example:** ZX-GEAR-007

Steps:
1. Create module file: `docs/03_modules/ZX-XXXX.md`
2. Register trong `ZENX_ULTRA_MASTER.md` — Engine Inventory
3. Register trong `ZENX_ULTRA_ROADMAP.md` — assign phase
4. Update `VERSION_HISTORY.md` khi module active

---

## Level 3 — Add New Intelligence Index

**Example:** Heat Adaptation Capacity Index

Steps:
1. Update engine definition trong `ZENX_ULTRA_MASTER.md`
2. Register dataset ownership
3. Optionally create new architecture baseline snapshot

---

## Level 4 — Engine Order Change (High Risk)

**Example:** Move CONTEXT ENGINE after ENVIRONMENT ENGINE

Steps:
1. Update `ZENX_CANONICAL_ARCHITECTURE.md` — pipeline change
2. Update `ZENX_ULTRA_MASTER.md` — layer ordering
3. Generate new `ARCHITECTURE_BASELINE_vX.X.md`
4. Update `VERSION_HISTORY.md`

**Mandatory rule:** Engine order change luôn cần baseline update.

---

## Level 5 — Dataset Ownership Change

Steps:
1. Update `ZENX_ULTRA_MASTER.md` — Firestore Schema section
2. Update `ZENX_CANONICAL_ARCHITECTURE.md` nếu ảnh hưởng shared primitives
3. Update `VERSION_HISTORY.md`

---

## Level 6 — New Intelligence Engine Domain (High Risk)

**Example:** Nutrition Engine, Recovery Engine, Sleep Engine

Steps:
1. Create ADR: `docs/00_truth/ADR/ADR-XXX-new-engine-domain.md`
2. Update `ZENX_CANONICAL_ARCHITECTURE.md`
3. Create layer spec: `docs/03_modules/ZX-XXXX-ENGINE-LAYER.md`
4. Update `ZENX_ULTRA_MASTER.md`
5. Update `ZENX_ULTRA_ROADMAP.md`
6. Update `VERSION_HISTORY.md`
7. Generate new architecture baseline snapshot (recommended)

---

## Mandatory Architecture Safety Rules

Enforced across tất cả ACP levels:

- Layers phải được register trước modules
- Modules phải define inputs và outputs
- Modules phải thuộc về một registered engine layer
- Prediction logic không được bypass Context Engine
- Environment signals phải remain upstream của Race Modeling
- AI Coach Engine phải remain downstream từ Season Engine
- Derived indices phải map to dataset ownership
- Feature-store features phải map to engine ownership

Vi phạm những rules này → architecture drift risk.

---

## Architecture Drift Indicators

Dấu hiệu drift:
- Module missing từ `ZENX_ULTRA_MASTER.md`
- Module missing từ `ZENX_ULTRA_ROADMAP.md`
- Module missing từ `VERSION_HISTORY.md`
- Layer missing từ baseline snapshot
- Feature không có dataset owner
- Prediction index không có engine owner

---

## Baseline Versioning Policy

Tạo new baseline snapshot khi:
- Engine order thay đổi
- New engine được introduced
- Prediction pipeline được modified
- Dataset ownership thay đổi
- Core feature-store schema thay đổi

Naming:
```
ARCHITECTURE_BASELINE_v1.1.md
ARCHITECTURE_BASELINE_v2.0.md
```

---

## Chat Workflow (ZenX Sprint Protocol)

Mỗi architecture change thực hiện trong dedicated chat:
```
Format: [Phase] — [Module Name]
Ví dụ: P3 — Behavior Engine
```

Sau khi complete:
1. Update `PROGRESS_CLAUDE.md` — thêm entry mới
2. Update `CURRENT_SPRINT.md` — cập nhật status
3. Upload 2 files vào Project Knowledge
4. Mở chat mới cho module tiếp theo
