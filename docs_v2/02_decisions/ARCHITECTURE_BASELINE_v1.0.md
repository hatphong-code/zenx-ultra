# ZENX ULTRA — ARCHITECTURE BASELINE SNAPSHOT
## Version: v1.0 | Baseline Date: 2026-04-27
## Status: FROZEN · DO NOT MODIFY

> File này là frozen checkpoint của kiến trúc ZenX Ultra tại thời điểm v1.0.
> Không được sửa đổi. Muốn tạo baseline mới → tạo file `ARCHITECTURE_BASELINE_v1.1.md`.
>
> _(Formerly: Ultra Training Intelligence Architecture Baseline v1.0)_

---

## Canonical Engine Layer Stack (Frozen)

```
1.  DATA ENGINE LAYER
2.  ATHLETE PROFILE ENGINE LAYER
3.  TRAINING SIGNAL ENGINE LAYER
4.  CONTEXT ENGINE LAYER
5.  ENVIRONMENT ENGINE LAYER
6.  RACE MODEL ENGINE LAYER
7.  PREDICTION ENGINE LAYER
8.  SEASON ENGINE LAYER
9.  CORE MODEL ENGINE LAYER
10. AI COACH ENGINE LAYER
11. PRESENTATION ENGINE LAYER
12. UI ENGINE LAYER
13. AUTH ENGINE LAYER
14. INTEGRATION ENGINE LAYER
15. OBSERVABILITY ENGINE LAYER
16. GEAR ENGINE LAYER
```

Layer order là intentional và dependency-safe.
Không layer nào được bypass upstream dependencies.

---

## Intelligence Modeling Domains (Frozen)

```
Athlete Model
Race Model
Environment Model
Gear Model
Season Model
Prediction Model
AI Coach Layer
```

Đây là canonical ZenX Ultra reasoning graph.

---

## Intelligence Flow Pipeline (Frozen)

```
DATA ENGINE
  → ATHLETE PROFILE ENGINE
  → TRAINING SIGNAL ENGINE
  → CONTEXT ENGINE
  → ENVIRONMENT ENGINE
  → RACE MODEL ENGINE
  → PREDICTION ENGINE
  → SEASON ENGINE
  → AI COACH ENGINE
  → PRESENTATION ENGINE
  → UI ENGINE
```

Deterministic modeling phải precede AI reasoning layers.

---

## Dataset Architecture Layers (Frozen)

```
Personal Athlete Dataset Layer
Training Signal Dataset Layer
Race Dataset Layer
Environment Dataset Layer
Gear Dataset Layer
Season Dataset Layer
Intelligence Feature Store Layer
```

Đây là canonical intelligence inputs cho tất cả prediction engines.

---

## Feature Store Schema Domains (Frozen)

```
Athlete Modeling Features
Training Signal Features
Race Modeling Features
Environment Modeling Features
Gear Intelligence Features
Season Planning Features
Prediction Confidence Features
```

---

## Architectural Constraints (Frozen)

1. Engine logic không được đặt trong UI components
2. Firestore operations không được đặt trong engine logic
3. AI reasoning không được bypass deterministic engine outputs
4. Mọi prediction phải là immutable snapshot với timestamp
5. Mọi AI recommendation phải có reasoning + confidence + uncertainty

---

## Future Baseline Versions

Khi tạo baseline mới:
- File mới: `ARCHITECTURE_BASELINE_v1.1.md`
- File này giữ nguyên, không sửa
- Document delta trong VERSION_HISTORY.md
