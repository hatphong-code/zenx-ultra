/**
 * checklistEngine.js
 * ZenX Ultra — Pre-Race Checklist Engine
 * Version: v3.0
 * Phase: D3-S3 — Registry-aware gear checklist
 *
 * v3.0 changes:
 * - computeGearChecklist() now accepts registryGear param:
 *   { mandatory: [{itemId, penaltyType}], recommended: [itemId] }
 *   sourced from race doc mandatoryGear[] + recommendedGear[]
 * - resolveTemplate() dependency REMOVED — engine no longer uses raceTemplates/
 * - Registry gear items win over engine-computed items on same itemId
 * - buildChecklistRaceData() helper: normalize race doc v3 → checklistEngine input
 * - Legacy path: if registryGear not provided, engine runs in standalone mode
 *   (engine-computed items only — same behavior as v2.0 without a template match)
 * - computeChecklist() updated: raceOrg param deprecated, registryGear param added
 *
 * v2.0 changes (reference):
 * - computeGearChecklist() accepted optional raceTemplate param
 * - mergeChecklistItems() merged race-org mandatory items with engine items
 * - computeChecklist() accepted raceOrg field, resolved template automatically
 *
 * Architecture: Signal → Model → Context → Execution → Prediction → AI
 */

// No raceTemplates import in v3 — gear comes from Firestore registry via race doc

// ─────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────

const NUTRITION_CATEGORIES = {
  GEL:        "gel",
  LIQUID:     "liquid",
  SOLID:      "solid",
  HOT_FOOD:   "hot_food",
  SUPPLEMENT: "supplement",
  ELECTROLYTE:"electrolyte",
};

const GEAR_CATEGORIES = {
  MANDATORY:   "mandatory",
  SAFETY:      "safety",
  NAVIGATION:  "navigation",
  CLOTHING:    "clothing",
  FOOTWEAR:    "footwear",
  HYDRATION:   "hydration",
  RECOVERY:    "recovery",
  OPTIONAL:    "optional",
};

const PRIORITY = {
  CRITICAL: "critical",
  HIGH:     "high",
  MEDIUM:   "medium",
  LOW:      "low",
};

// ─────────────────────────────────────────────
// REGISTRY GEAR MERGE (replaces raceTemplates)
// ─────────────────────────────────────────────

/**
 * mergeChecklistItems — registry items win over engine items on same id.
 *
 * Inlined from raceTemplates/index.js — no longer an external dependency.
 *
 * @param {Array} registryItems  — from normalizeRegistryGearItems()
 * @param {Array} engineItems    — from engine-computed items
 * @returns {Array}              — merged, registry priority
 */
export function mergeChecklistItems(registryItems = [], engineItems = []) {
  const registryIds = new Set(registryItems.map(i => i.id));
  const uniqueEngineItems = engineItems.filter(i => !registryIds.has(i.id));
  return [...registryItems, ...uniqueEngineItems];
}

/**
 * normalizeRegistryGearItems — convert Firestore gear item format to checklist item format.
 *
 * Input (from gearItems/{itemId} collection + race mandatoryGear[]/recommendedGear[]):
 * {
 *   itemId,         ← from mandatoryGear[] ref
 *   penaltyType,    ← normalized: "dsq"|"time"|"warn"|"weather"|"weather"|null
 *   nameEn, nameVi,
 *   category,
 *   weightG,
 *   checklistPriority,  ← "critical"|"high"|"medium"|"low"
 *   description, descriptionVi,
 *   usageContext[],
 *   isMandatory,    ← true if from mandatoryGear[], false if recommendedGear[]
 * }
 *
 * Output (checklist item format):
 * {
 *   id, category, label, quantity, unit, priority, note,
 *   isMandatory, penaltyType, condition, officialNote, weightG, source: "registry"
 * }
 *
 * @param {Array} mandatoryGear   — from race doc mandatoryGear[] (populated from gearItems)
 * @param {Array} recommendedGear — from race doc recommendedGear[] (populated from gearItems)
 * @param {string} lang           — "vi" | "en"
 * @returns {{ mandatory: Array, recommended: Array }}
 */
export function normalizeRegistryGearItems(mandatoryGear = [], recommendedGear = [], lang = "vi") {
  // Normalize penaltyType: support both legacy ("disqualification"|"time_penalty") and new ("dsq"|"time"|"warn")
  const normalizePenalty = (p) => {
    if (!p) return null;
    if (p === "disqualification") return "dsq";
    if (p === "time_penalty")     return "time";
    if (p === "warning")          return "warn";
    return p; // already normalized ("dsq"|"time"|"warn"|"weather"|"weather")
  };

  const normalize = (items, isMandatory) => items
    .filter(item => item && item.itemId)
    .map(item => ({
      id:           item.itemId,
      category:     _mapGearCategory(item.category),
      label:        lang === "vi" ? (item.nameVi || item.nameEn || item.itemId) : (item.nameEn || item.itemId),
      quantity:     1,
      unit:         "pcs",
      priority:     item.checklistPriority ?? (isMandatory ? PRIORITY.CRITICAL : PRIORITY.MEDIUM),
      note:         lang === "vi" ? (item.descriptionVi || item.description || "") : (item.description || ""),
      isMandatory,
      penaltyType:  normalizePenalty(item.penaltyType),
      condition:    item.condition    ?? null,   // null | "weather" | "weather"
      officialNote: lang === "vi"
        ? (item.officialNoteVi || item.officialNote || null)
        : (item.officialNote   || null),
      weightG:      item.weightG      ?? null,
      source:       "registry",
    }));

  return {
    mandatory:   normalize(mandatoryGear,   true),
    recommended: normalize(recommendedGear, false),
  };
}

/** Map gearItems.category → GEAR_CATEGORIES keys */
function _mapGearCategory(category) {
  const MAP = {
    navigation:    GEAR_CATEGORIES.NAVIGATION,
    safety:        GEAR_CATEGORIES.SAFETY,
    clothing:      GEAR_CATEGORIES.CLOTHING,
    footwear:      GEAR_CATEGORIES.FOOTWEAR,
    hydration:     GEAR_CATEGORIES.HYDRATION,
    nutrition:     GEAR_CATEGORIES.MANDATORY,
    recovery:      GEAR_CATEGORIES.RECOVERY,
    mandatory:     GEAR_CATEGORIES.MANDATORY,
    communication: GEAR_CATEGORIES.MANDATORY,
    lighting:      GEAR_CATEGORIES.MANDATORY,
  };
  return MAP[category] ?? GEAR_CATEGORIES.OPTIONAL;
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

function estimateRaceDurationHrs(raceData, athleteFeatures, prediction = null) {
  if (prediction?.estimatedFinishHrs && !isNaN(prediction.estimatedFinishHrs)) {
    return prediction.estimatedFinishHrs;
  }

  const { distanceKm = 50, elevationGain = 2000, terrainType = "moderate" } = raceData;
  const { experienceLevel = "intermediate" } = athleteFeatures || {};

  const basePace = {
    beginner:     { runnable: 9, moderate: 11, technical: 14 },
    intermediate: { runnable: 7, moderate: 9,  technical: 12 },
    advanced:     { runnable: 6, moderate: 7.5, technical: 10 },
    elite:        { runnable: 5, moderate: 6.5, technical: 8.5 },
  };

  const terrain = terrainType || "moderate";
  const level = experienceLevel || "intermediate";
  const paceMinPerKm = (basePace[level] || basePace.intermediate)[terrain] || 9;
  const elevationPenaltyMin = (elevationGain / 10);
  const totalMin = distanceKm * paceMinPerKm + elevationPenaltyMin;

  return Math.round((totalMin / 60) * 10) / 10;
}

function hasNightSegment(raceData, estimatedDurationHrs) {
  if (raceData.isMultiDay) return true;

  const startHour = raceData.startTime
    ? parseInt(raceData.startTime.split(":")[0], 10)
    : 6;

  const endHour = (startHour + estimatedDurationHrs) % 24;

  if (estimatedDurationHrs >= 8) return true;
  if (startHour < 6 || endHour > 19 || endHour < startHour) return true;

  return false;
}

function heatStressLevel(envFeatures) {
  if (!envFeatures) return "none";
  const { thermalStressIndex, temperature } = envFeatures;

  if (thermalStressIndex >= 3 || temperature >= 35) return "high";
  if (thermalStressIndex >= 2 || temperature >= 28) return "moderate";
  if (temperature >= 22) return "low";
  return "none";
}

function roundUpQty(val, step = 5) {
  return Math.ceil(val / step) * step;
}

// ─────────────────────────────────────────────
// NUTRITION CHECKLIST (unchanged from v1.0)
// ─────────────────────────────────────────────

export function computeNutritionChecklist(
  raceData,
  athleteFeatures,
  envFeatures,
  fuelingProfile,
  prediction = null
) {
  const durationHrs = estimateRaceDurationHrs(raceData, athleteFeatures, prediction);
  const heat = heatStressLevel(envFeatures);
  const isMultiDay = raceData.isMultiDay || false;
  const nightRace = hasNightSegment(raceData, durationHrs);

  const kcalPerHour = fuelingProfile?.kcalPerHour || 220;
  const hydrationMlPerHour = fuelingProfile?.hydrationMlPerHour || 500;
  const gutSensitivity = fuelingProfile?.gutSensitivity || athleteFeatures?.gutProfile?.sensitivity || "normal";

  const totalKcal = Math.round(kcalPerHour * durationHrs);
  const totalWaterMl = Math.round(hydrationMlPerHour * durationHrs);

  const distribution = {
    sensitive: { gel: 0.55, liquid: 0.30, solid: 0.10, hot_food: 0.05 },
    normal:    { gel: 0.40, liquid: 0.25, solid: 0.25, hot_food: 0.10 },
    iron:      { gel: 0.30, liquid: 0.20, solid: 0.35, hot_food: 0.15 },
  };
  const dist = distribution[gutSensitivity] || distribution.normal;

  const gelKcal   = Math.round(totalKcal * dist.gel);
  const solidKcal = Math.round(totalKcal * dist.solid);
  const hotKcal   = isMultiDay ? Math.round(totalKcal * dist.hot_food) : 0;

  const GEL_KCAL  = 100;
  const BAR_KCAL  = 200;
  const RICE_KCAL = 150;

  const gelCount  = Math.ceil(gelKcal / GEL_KCAL);
  const barCount  = Math.ceil(solidKcal / BAR_KCAL);
  const hotCount  = isMultiDay ? Math.ceil(hotKcal / RICE_KCAL) : 0;

  const carryWaterMl    = Math.min(1500, totalWaterMl);
  const electrolyteTab  = roundUpQty(Math.ceil(durationHrs / 1.5), 5);
  const heatMultiplier  = heat === "high" ? 1.3 : heat === "moderate" ? 1.15 : 1.0;
  const adjustedWaterMl = Math.round(carryWaterMl * heatMultiplier);
  const adjustedElectrolyte = heat !== "none"
    ? roundUpQty(Math.ceil(electrolyteTab * 1.2), 5)
    : electrolyteTab;

  const caffeineDoses = nightRace ? Math.ceil(durationHrs / 4) : 0;

  const items = [];

  items.push({
    id: "gel_main",
    category: NUTRITION_CATEGORIES.GEL,
    label: "Energy Gels",
    quantity: gelCount,
    unit: "gels",
    kcal: gelCount * GEL_KCAL,
    priority: PRIORITY.CRITICAL,
    note: gutSensitivity === "sensitive"
      ? "Chọn gel không caffeine, test trước race"
      : "Mix caffeinated gels từ km 30+ hoặc giờ thứ 4+",
  });

  if (barCount > 0) {
    items.push({
      id: "solid_bars",
      category: NUTRITION_CATEGORIES.SOLID,
      label: "Energy Bars / Real Food",
      quantity: barCount,
      unit: "portions",
      kcal: barCount * BAR_KCAL,
      priority: gutSensitivity === "sensitive" ? PRIORITY.MEDIUM : PRIORITY.HIGH,
      note: gutSensitivity === "sensitive"
        ? "Chuối, khoai lang, bánh gạo — tránh sữa và chất béo cao"
        : "Dates, nut bars, bánh mì, sandwiches nhỏ",
    });
  }

  if (hotCount > 0 && isMultiDay) {
    items.push({
      id: "hot_food",
      category: NUTRITION_CATEGORIES.HOT_FOOD,
      label: "Hot Meals at CP",
      quantity: hotCount,
      unit: "meals",
      kcal: hotCount * RICE_KCAL,
      priority: PRIORITY.HIGH,
      note: "Cơm, mì gói, nước dùng — ưu tiên CP lớn (km 50+)",
    });
  }

  items.push({
    id: "water",
    category: NUTRITION_CATEGORIES.LIQUID,
    label: "Water (carry capacity)",
    quantity: adjustedWaterMl,
    unit: "ml",
    priority: PRIORITY.CRITICAL,
    note: heat === "high"
      ? `Nhiệt độ cao — tăng hydration +30%. Target ${adjustedWaterMl}ml/hr`
      : `Target ${hydrationMlPerHour}ml/hr, resupply tại CPs`,
  });

  items.push({
    id: "electrolyte",
    category: NUTRITION_CATEGORIES.ELECTROLYTE,
    label: "Electrolyte Tabs / Powder",
    quantity: adjustedElectrolyte,
    unit: "tabs",
    priority: PRIORITY.HIGH,
    note: heat !== "none"
      ? "Sodium mất nhanh hơn trong nhiệt — 1 tab per 45min"
      : "1 tab per 1.5hr, uống cùng nước lạnh",
  });

  if (caffeineDoses > 0) {
    items.push({
      id: "caffeine",
      category: NUTRITION_CATEGORIES.SUPPLEMENT,
      label: "Caffeine Gels / Tabs",
      quantity: caffeineDoses,
      unit: "doses",
      priority: PRIORITY.HIGH,
      note: `Race đêm — dùng từ giờ thứ ${Math.round(durationHrs * 0.5)} trở đi`,
    });
  }

  if (gutSensitivity === "sensitive" || durationHrs > 10) {
    items.push({
      id: "anti_nausea",
      category: NUTRITION_CATEGORIES.SUPPLEMENT,
      label: "Anti-Nausea Tabs (Gừng / Zofran)",
      quantity: 3,
      unit: "tabs",
      priority: gutSensitivity === "sensitive" ? PRIORITY.HIGH : PRIORITY.MEDIUM,
      note: "Dùng khi buồn nôn bắt đầu, không đợi trầm trọng",
    });
  }

  if (heat === "high" || raceData.distanceKm >= 80) {
    items.push({
      id: "salt_tabs",
      category: NUTRITION_CATEGORIES.ELECTROLYTE,
      label: "Salt Tabs (SaltStick / similar)",
      quantity: roundUpQty(Math.ceil(durationHrs / 2), 5),
      unit: "tabs",
      priority: PRIORITY.MEDIUM,
      note: "1 tab per 2hr, đặc biệt quan trọng khi mồ hôi nhiều",
    });
  }

  return {
    items,
    meta: {
      estimatedDurationHrs: durationHrs,
      totalKcalTarget: totalKcal,
      totalWaterMlTarget: Math.round(totalWaterMl * heatMultiplier),
      gutSensitivity,
      heatLevel: heat,
      nightRace,
      isMultiDay,
    },
  };
}

// ─────────────────────────────────────────────
// GEAR CHECKLIST v2.0 — with race template merge
// ─────────────────────────────────────────────

/**
 * computeGearChecklist
 *
 * v3.0: accepts registryGear param (from race doc mandatoryGear[]/recommendedGear[])
 *       instead of raceTemplate (deprecated raceTemplates/ system).
 *
 * @param {object} raceData         — race fields
 * @param {object} athleteFeatures  — from athleteEngine
 * @param {object} envFeatures      — from environmentEngine
 * @param {object|null} registryGear — pre-normalized registry items:
 *   { mandatory: ChecklistItem[], recommended: ChecklistItem[] }
 *   Pass result of normalizeRegistryGearItems() or null for standalone mode.
 * @param {string} [lang]           — "vi" | "en"
 * @returns {{ items, meta, templateMeta }}
 */
export function computeGearChecklist(raceData, athleteFeatures, envFeatures, registryGear = null, lang = "vi") {
  const { distanceKm = 50, elevationGain = 2000, terrainType = "moderate", isMultiDay = false } = raceData;
  const heat   = heatStressLevel(envFeatures);
  const rain   = envFeatures?.rainCondition || "none";
  const temp   = envFeatures?.temperature   ?? 20;

  const estimatedDurationHrs = estimateRaceDurationHrs(raceData, athleteFeatures);
  const nightRace    = hasNightSegment(raceData, estimatedDurationHrs);
  const isTechnical  = terrainType === "technical";
  const isLong       = distanceKm >= 80;

  // ── Registry gear (v3.0) ──
  // registryGear is pre-normalized from normalizeRegistryGearItems()
  // If null (custom race / legacy), engine runs standalone.
  const registryMandatory   = registryGear?.mandatory   ?? [];
  const registryRecommended = registryGear?.recommended ?? [];
  const registryIds = new Set([
    ...registryMandatory.map(i => i.id),
    ...registryRecommended.map(i => i.id),
  ]);

  const hasRegistry = registryMandatory.length > 0 || registryRecommended.length > 0;

  // Category-level dedup: if registry already has items in a safety function,
  // don't generate engine fallback for the same function.
  // Maps "safety function" → set of itemIds that cover it.
  const SAFETY_FUNCTION_COVERS = {
    survival:   new Set(["survival_blanket", "emergency_blanket"]),
    headlamp:   new Set(["headlamp", "headlamp_primary", "headlamp_backup"]),
    whistle:    new Set(["whistle"]),
    first_aid:  new Set(["first_aid_kit", "first_aid"]),
    phone:      new Set(["phone_charged", "phone"]),
    rain:       new Set(["rain_jacket", "waterproof_jacket"]),
    running_pack: new Set(["running_pack", "hydration_vest", "race_vest"]),
  };
  // Check if any registry item covers a given safety function
  const registryCoversFn = (fn) => {
    const covers = SAFETY_FUNCTION_COVERS[fn];
    if (!covers) return false;
    return [...registryIds].some(id => covers.has(id));
  };

  const engineItems = [];

  // Race vest — skip if registry covers running_pack function
  if (!registryCoversFn("running_pack")) {
    engineItems.push({
      id: "race_vest",
      category: GEAR_CATEGORIES.MANDATORY,
      label: "Trail Running Vest / Backpack",
      quantity: 1,
      unit: "pcs",
      priority: PRIORITY.CRITICAL,
      note: `Min ${isLong ? "12L" : "6L"} capacity — check race mandatory list`,
    });
  }

  // Hydration flask — always add as operational item (how to carry water)
  engineItems.push({
    id: "hydration_flask",
    category: GEAR_CATEGORIES.HYDRATION,
    label: "Soft Flask / Bottles",
    quantity: 2,
    unit: "pcs",
    priority: PRIORITY.CRITICAL,
    note: "500ml mỗi cái. Total 1L carry minimum",
  });

  // Headlamp — skip if registry covers headlamp function
  if (!registryCoversFn("headlamp")) {
    engineItems.push({
      id: "headlamp",
      category: GEAR_CATEGORIES.MANDATORY,
      label: "Headlamp + Backup Batteries",
      quantity: 1,
      unit: "set",
      priority: nightRace ? PRIORITY.CRITICAL : PRIORITY.HIGH,
      note: nightRace
        ? "Min 200 lumens — race đêm, CRITICAL. Kiểm tra pin trước start"
        : "Backup quan trọng — race có thể kéo dài vào ban đêm",
    });
  }

  // Emergency blanket — skip if registry covers survival function (survival_blanket OR emergency_blanket)
  if (!registryCoversFn("survival")) {
    engineItems.push({
      id: "emergency_blanket",
      category: GEAR_CATEGORIES.SAFETY,
      label: "Emergency Blanket",
      quantity: 1,
      unit: "pcs",
      priority: PRIORITY.CRITICAL,
      note: "Mandatory race requirement. Không bao giờ bỏ",
    });
  }

  // Whistle — skip if registry covers whistle function
  if (!registryCoversFn("whistle")) {
    engineItems.push({
      id: "whistle",
      category: GEAR_CATEGORIES.SAFETY,
      label: "Emergency Whistle",
      quantity: 1,
      unit: "pcs",
      priority: PRIORITY.CRITICAL,
      note: "6 blasts = distress signal. Attach vào vest dễ lấy",
    });
  }

  // First aid — skip if registry covers first_aid function
  if (!registryCoversFn("first_aid")) {
    engineItems.push({
      id: "first_aid",
      category: GEAR_CATEGORIES.SAFETY,
      label: "Basic First Aid Kit",
      quantity: 1,
      unit: "kit",
      priority: PRIORITY.CRITICAL,
      note: "Bandages, blister patches, antiseptic wipe, gauze",
    });
  }

  // Phone — skip if registry covers phone function
  if (!registryCoversFn("phone")) {
    engineItems.push({
      id: "phone",
      category: GEAR_CATEGORIES.MANDATORY,
      label: "Charged Phone (offline maps)",
      quantity: 1,
      unit: "pcs",
      priority: PRIORITY.CRITICAL,
      note: "Download offline maps trước — Gaia GPS / AllTrails",
    });
  }

  // Rain jacket — skip if registry covers rain function
  if (!registryCoversFn("rain")) {
    if (rain !== "none" || temp < 15) {
      engineItems.push({
        id: "rain_jacket",
        category: GEAR_CATEGORIES.CLOTHING,
        label: "Waterproof / Wind Jacket",
        quantity: 1,
        unit: "pcs",
        priority: rain === "heavy" ? PRIORITY.CRITICAL : PRIORITY.HIGH,
        note: rain === "heavy"
          ? "Mưa nặng dự báo — jacket chống thấm CRITICAL"
          : "Gió/lạnh — windproof jacket đủ. Lightweight, packable",
      });
    }
  }

  // Warm layer — skip if template covers
  if (!registryIds.has("warm_layer")) {
    if (temp < 10 || isMultiDay) {
      engineItems.push({
        id: "warm_layer",
        category: GEAR_CATEGORIES.CLOTHING,
        label: "Warm Layer (Fleece / Midlayer)",
        quantity: 1,
        unit: "pcs",
        priority: temp < 5 ? PRIORITY.CRITICAL : PRIORITY.HIGH,
        note: isMultiDay
          ? "Multi-day — nhiệt độ ban đêm giảm mạnh"
          : `Nhiệt độ ${temp}°C — chuẩn bị layer ấm`,
      });
    }
  }

  // Gloves — skip if template covers
  if (!registryIds.has("gloves")) {
    if (temp < 5 || (isMultiDay && elevationGain > 3000)) {
      engineItems.push({
        id: "gloves",
        category: GEAR_CATEGORIES.CLOTHING,
        label: "Lightweight Gloves",
        quantity: 1,
        unit: "pair",
        priority: PRIORITY.HIGH,
        note: "Đỉnh cao và ban đêm lạnh",
      });
    }
  }

  // Sun protection / cap
  if (!registryIds.has("hat_buff") && !registryIds.has("sun_protection")) {
    if (heat === "high") {
      engineItems.push({
        id: "sun_protection",
        category: GEAR_CATEGORIES.CLOTHING,
        label: "Sun Protection (hat + neck gaiter + SPF 50)",
        quantity: 1,
        unit: "set",
        priority: PRIORITY.HIGH,
        note: "UV index cao — full coverage. Wet neck gaiter để làm mát",
      });
    } else {
      engineItems.push({
        id: "cap",
        category: GEAR_CATEGORIES.CLOTHING,
        label: "Running Cap",
        quantity: 1,
        unit: "pcs",
        priority: PRIORITY.MEDIUM,
        note: "Chắn nắng cơ bản. Ventilated cap preferred",
      });
    }
  }

  // Trail shoes — always add (not covered by any org template)
  engineItems.push({
    id: "trail_shoes",
    category: GEAR_CATEGORIES.FOOTWEAR,
    label: "Trail Running Shoes",
    quantity: 1,
    unit: "pair",
    priority: PRIORITY.CRITICAL,
    note: isTechnical
      ? "Địa hình technical — đế bám tốt (Vibram/Continental). Min 4mm lug depth"
      : "Terrain moderate — balanced cushion + grip. Test đã xong trước race",
  });

  engineItems.push({
    id: "gaiters",
    category: GEAR_CATEGORIES.FOOTWEAR,
    label: "Trail Gaiters",
    quantity: 1,
    unit: "pair",
    priority: isTechnical || rain !== "none" ? PRIORITY.HIGH : PRIORITY.MEDIUM,
    note: "Ngăn đá nhỏ và bùn vào giày",
  });

  // Blister kit — skip if template covers
  if (!registryIds.has("blister_kit")) {
    if (isLong || isMultiDay) {
      engineItems.push({
        id: "blister_kit",
        category: GEAR_CATEGORIES.FOOTWEAR,
        label: "Blister Prevention Kit",
        quantity: 1,
        unit: "kit",
        priority: PRIORITY.HIGH,
        note: "Compeed patches, Leukotape, Vaseline / Body Glide",
      });
    }
  }

  // Trail poles
  if (!registryIds.has("trail_poles")) {
    if (elevationGain >= 2500 || isTechnical) {
      engineItems.push({
        id: "trail_poles",
        category: GEAR_CATEGORIES.OPTIONAL,
        label: "Trail Poles",
        quantity: 1,
        unit: "pair",
        priority: elevationGain >= 4000 ? PRIORITY.HIGH : PRIORITY.MEDIUM,
        note: elevationGain >= 4000
          ? `${elevationGain}m D+ — poles giảm tải đùi đáng kể`
          : "D+ cao vừa — poles giúp ích ở các đoạn leo",
      });
    }
  }

  // GPS watch — skip if template covers
  if (!registryIds.has("gps_watch")) {
    if (isTechnical || isLong) {
      engineItems.push({
        id: "gps_watch",
        category: GEAR_CATEGORIES.NAVIGATION,
        label: "GPS Watch (GPX loaded)",
        quantity: 1,
        unit: "pcs",
        priority: PRIORITY.HIGH,
        note: "Load GPX track trước. Battery mode: UltraTrac cho race dài",
      });
    }
  }

  // Compression socks
  if (isMultiDay || isLong) {
    engineItems.push({
      id: "compression_socks",
      category: GEAR_CATEGORIES.RECOVERY,
      label: "Compression Socks (spare pair)",
      quantity: isMultiDay ? 2 : 1,
      unit: "pairs",
      priority: PRIORITY.MEDIUM,
      note: isMultiDay
        ? "Thay socks tại CP lớn — dry feet quan trọng trong multi-day"
        : "1 pair compression socks — giúp recovery cuối race",
    });
  }

  // Anti-chafe — skip if template covers
  if (!registryIds.has("chafe_cream")) {
    if (isMultiDay || isLong) {
      engineItems.push({
        id: "chafe_cream",
        category: GEAR_CATEGORIES.RECOVERY,
        label: "Anti-Chafe Cream",
        quantity: 1,
        unit: "tube",
        priority: PRIORITY.HIGH,
        note: "Apply trước start: inner thighs, underarms, nipples, toes",
      });
    }
  }

  // Power bank — skip if template covers
  if (!registryIds.has("power_bank")) {
    if (nightRace || isLong || isMultiDay) {
      engineItems.push({
        id: "power_bank",
        category: GEAR_CATEGORIES.MANDATORY,
        label: "Power Bank",
        quantity: 1,
        unit: "pcs",
        priority: PRIORITY.HIGH,
        note: isMultiDay
          ? "Min 10.000mAh — sạc headlamp + watch qua đêm"
          : "5.000mAh đủ cho phone + watch qua 1 đêm dài",
      });
    }
  }

  // ── Merge: registry items override engine items on same id ──
  const allItems = mergeChecklistItems(
    [...registryMandatory, ...registryRecommended],
    engineItems
  );

  return {
    items: allItems,
    meta: {
      terrainType,
      isMultiDay,
      nightRace,
      rain,
      heatLevel: heat,
      distanceKm,
      elevationGain,
    },
    templateMeta: {
      org:          hasRegistry ? "registry" : "engine_only",
      orgName:      hasRegistry ? "Race Registry" : "ZenX Engine",
      distanceKey:  raceData.raceId ?? raceData.distanceKey ?? null,
      distanceLabel: `${distanceKm}km`,
      isGeneric:    !hasRegistry,
      notes:        [],
      notesVi:      [],
      kcalPerHourRequired: null,
      hydrationMinMl:      null,
      mandatoryCount:      registryMandatory.length,
      recommendedCount:    registryRecommended.length,
    },
  };
}

// ─────────────────────────────────────────────
// CONFIDENCE SCORE
// ─────────────────────────────────────────────

export function computeChecklistConfidence(raceData, athleteFeatures, envFeatures, fuelingProfile, registryGear = null) {
  let score = 15;

  if (raceData?.distanceKm)     score += 10;
  if (raceData?.elevationGain)  score += 8;
  if (raceData?.terrainType)    score += 7;
  if (raceData?.cutoffTime || raceData?.totalCutoffHrs) score += 5;
  if (raceData?.startTime)      score += 5;
  // v3.0: registry gear bonus replaces raceOrg template bonus
  if (registryGear?.mandatory?.length > 0) score += 20;
  else if (registryGear?.recommended?.length > 0) score += 7;
  if (athleteFeatures?.weightKg) score += 3;
  if (athleteFeatures?.gutProfile?.sensitivity) score += 5;
  if (athleteFeatures?.profileCompleteness?.complete?.includes("foot_gear")) score += 4;
  if (athleteFeatures?.profileCompleteness?.complete?.includes("injury_health")) score += 3;
  if (envFeatures?.temperature !== undefined)   score += 5;
  if (envFeatures?.rainCondition)               score += 3;
  if (fuelingProfile?.kcalPerHour)              score += 4;

  return Math.min(100, score);
}

// ─────────────────────────────────────────────
// MAIN ENTRY POINT
// ─────────────────────────────────────────────

/**
 * computeChecklist — top-level function for UI consumption.
 *
 * v3.0: accepts registryGear param from race doc mandatoryGear[]/recommendedGear[].
 *       raceOrg field deprecated — no longer used for template resolution.
 *
 * @param {object} params
 * @param {object} params.raceData         — race fields
 * @param {object} params.athleteFeatures
 * @param {object} params.envFeatures
 * @param {object} params.fuelingProfile
 * @param {object} params.prediction       — optional
 * @param {object} [params.registryGear]   — optional: pre-normalized registry gear:
 *   { mandatory: ChecklistItem[], recommended: ChecklistItem[] }
 *   from normalizeRegistryGearItems(race.mandatoryGear, race.recommendedGear)
 * @param {string} [params.lang]           — "vi" | "en"
 * @returns {ChecklistResult}
 */
export function computeChecklist({
  raceData,
  athleteFeatures,
  envFeatures,
  fuelingProfile,
  prediction    = null,
  registryGear  = null,   // v3.0: replaces raceOrg template system
  lang          = "vi",
}) {
  if (!raceData) {
    return {
      nutrition:    { items: [], meta: {} },
      gear:         { items: [], meta: {}, templateMeta: {} },
      confidence:   0,
      error:        "raceData is required",
    };
  }

  const nutrition = computeNutritionChecklist(
    raceData,
    athleteFeatures,
    envFeatures,
    fuelingProfile,
    prediction
  );

  const gear = computeGearChecklist(
    raceData,
    athleteFeatures,
    envFeatures,
    registryGear,  // v3.0: registry gear items (or null for standalone mode)
    lang,
  );

  const confidence = computeChecklistConfidence(
    raceData, athleteFeatures, envFeatures, fuelingProfile, registryGear
  );

  const missingEvidence = [
    !raceData?.distanceKm && "distance",
    !raceData?.elevationGain && "elevation_gain",
    !raceData?.terrainType && "terrain_type",
    !raceData?.totalCutoffHrs && "official_cutoff",
    !(registryGear?.mandatory?.length > 0) && "official_mandatory_gear",
    envFeatures?.temperature === undefined && "race_conditions",
  ].filter(Boolean);

  return {
    version: "checklist_v3_1",
    nutrition,
    gear,
    confidence,
    status: confidence >= 80 ? "official_ready" : confidence >= 55 ? "provisional" : "collecting",
    missingEvidence,
    provenance: {
      officialGear: registryGear?.mandatory?.length > 0,
      engineFallback: true,
      predictionUsed: Boolean(prediction),
    },
    templateMeta:  gear.templateMeta,
    generatedAt:   new Date().toISOString(),
    raceId:        raceData.id || null,
  };
}

// ─────────────────────────────────────────────
// D3-S3 HELPERS
// ─────────────────────────────────────────────

/**
 * buildChecklistRaceData — normalize race doc v3 → checklistEngine input shape.
 *
 * Call this in ChecklistPage / RacePage before passing to computeChecklist().
 *
 * @param {object} raceWithCps — output of loadRaceWithCheckpoints()
 * @returns {object}           — raceData for computeChecklist()
 */
export function buildChecklistRaceData(raceWithCps) {
  const { _snapshot = {}, structure = {}, _checkpoints = [] } = raceWithCps;

  return {
    id:              raceWithCps.id,
    distanceKm:      _snapshot.distanceKm    ?? structure.distanceKm    ?? 50,
    elevationGain:   _snapshot.elevationGain ?? structure.verticalGainM ?? 2000,
    terrainType:     _snapshot.terrainType   ?? structure.terrainType   ?? "moderate",
    isMultiDay:      _snapshot.isMultiDay    ?? structure.isMultiDay    ?? false,
    totalCutoffHrs:  _snapshot.totalCutoffHrs ?? raceWithCps.totalCutoffHrs ?? null,
    startTime:       _snapshot.startTime     ?? raceWithCps.startTime   ?? "08:00",
    startDate:       _snapshot.startDate                                ?? null,
    raceId:          raceWithCps.raceId                                 ?? null,
    eventId:         raceWithCps.eventId                                ?? null,
    // Passthrough for engine logic
    checkpointCount: _checkpoints.length || (structure.checkpointCount ?? 5),
  };
}
