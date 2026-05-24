# ZX-GEAR ENGINE LAYER

## Header
```
Layer:     ZX-GEAR ENGINE LAYER
Version:   v1.1
Status:    Partially implemented (ZX-GEAR-004, ZX-GEAR-005 done)
Owner:     Hà Phong
Updated:   2026-05-21
Engine file: lib/engines/gearEngine.js
DB file:     lib/db/gearDb.js
```

---

## Purpose

Provide footwear intelligence, lifecycle prediction, terrain matching, và gear recommendation cho ZenX Ultra platform.

---

## Module Registry

| Module | Name | Status |
|--------|------|--------|
| ZX-GEAR-001 | Foot Morphology Profile Module | 🔲 Planned |
| ZX-GEAR-002 | Shoe Fit Recommendation Engine | 🔲 Planned |
| ZX-GEAR-003 | Terrain-Shoe Matching Engine | 🔲 Planned |
| ZX-GEAR-004 | Shoe Lifecycle Tracking Engine | ✅ Done |
| ZX-GEAR-005 | Gear Replacement Predictor | ✅ Done |
| ZX-GEAR-006 | Brand Integration Interface | 🔲 D4+ |

---

## ZX-GEAR-001 — Foot Morphology Profile Module

**Status:** Planned | **Phase:** D3

**Inputs:**
```
foot_length_left    ← mm
foot_length_right   ← mm
foot_width_class    ← narrow | standard | wide | extra-wide
arch_type           ← flat | neutral | high
toe_shape           ← egyptian | roman | greek
heel_width          ← narrow | standard | wide
pronation           ← supination | neutral | overpronation
```

**Impact:** shoe sizing accuracy, downhill safety, blister prevention

**Note:** Foot width, arch type, và pronation đã được collect trong athlete profile onboarding. Cần expand thêm foot_length và toe_shape.

---

## ZX-GEAR-002 — Shoe Fit Recommendation Engine

**Status:** Planned | **Phase:** D3

**Inputs:**
```
foot_morphology_profile   ← from ZX-GEAR-001
terrain_type              ← from race model
race_distance             ← km
vertical_gain             ← m
weather_condition         ← from environment engine
```

**Outputs:**
```
recommended_model         ← shoe model string
size_offset               ← +0 | +0.5 | +1 (half sizes)
toe_box_suitability       ← score 0–100
```

---

## ZX-GEAR-003 — Terrain-Shoe Matching Engine

**Status:** Planned | **Phase:** D3

**Inputs:**
```
terrain_technicality    ← 1–5 scale
mud_exposure_pct        ← %
rock_exposure_pct       ← %
downhill_pct            ← %
```

**Outputs:**
```
outsole_recommendation    ← grippy | balanced | fast
lug_depth_class           ← low | medium | deep
toe_protection_required   ← boolean
```

---

## ZX-GEAR-004 — Shoe Lifecycle Tracking Engine ✅

**Status:** Done | **Version:** v1.1

**Inputs:**
```
currentKm         ← km logged on this shoe
verticalGain      ← total elevation accumulation
terrainType       ← trail | road | mixed
runnerWeight      ← kg (from profile)
```

**Outputs:**
```
remainingKmEstimate    ← km left
wearClassification     ← good | moderate | worn | replace
replacementAlert       ← boolean (threshold configurable)
lifecyclePercent       ← 0–100%
```

**Firestore:** `users/{uid}/shoes/{shoeId}`

**UI:** GearPage.jsx — Shoe tab

---

## ZX-GEAR-005 — Gear Replacement Predictor ✅

**Status:** Done (integrated into ZX-GEAR-004)

**Additional multipliers applied:**
```
runner_weight_multiplier    ← heavier runner = faster wear
terrain_multiplier          ← technical terrain = faster wear
downhill_multiplier         ← downhill volume = faster wear
temperature_exposure        ← heat degrades cushion faster
```

**Outputs:**
```
replacement_warning         ← alert when < threshold km remain
race_safety_recommendation  ← "replace before [race name]"
```

**Firestore:** `users/{uid}/poles/{poleId}` (same pattern for trail poles)

---

## ZX-GEAR-006 — Brand Integration Interface

**Status:** Planned | **Phase:** D4+

**Inputs:**
```
shoe_metadata     ← brand, model, release year
brand_dataset     ← curated brand DB
```

**Outputs:**
```
affiliate_recommendation    ← monetization readiness
brand_analytics             ← aggregate usage data
```

**Note:** Cần business decision về affiliate partnerships trước khi implement.

---

## Layer Dependencies

```
ATHLETE PROFILE ENGINE    ← runner weight, foot data
  ↓
ZX-GEAR ENGINE
  ↓
PREDICTION ENGINE         ← foot durability index input
PRESENTATION ENGINE       ← GearPage.jsx
```
