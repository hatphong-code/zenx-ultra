/**
 * checklistEngine.js
 * ZenX Ultra — Pre-Race Checklist Engine
 * Version: v2.0
 * Phase: D3-F1b — Race Template System integrated
 *
 * Pure function engine. No Firestore ops. No UI logic.
 * All inputs come from upstream engines (athlete, race, env, fueling).
 *
 * v2.0 changes:
 * - computeGearChecklist() now accepts optional raceTemplate param
 * - mergeChecklistItems() merges race-org mandatory items with engine items
 * - computeChecklist() accepts raceOrg field, resolves template automatically
 * - Template items always win on id conflict
 * - Engine items fill gaps not covered by template
 *
 * Architecture: Signal → Model → Context → Execution → Prediction → AI
 */

import { resolveTemplate, mergeChecklistItems } from "./raceTemplates/index.js";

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
 * @param {object} raceData           — race fields including optional raceOrg
 * @param {object} athleteFeatures    — from athleteEngine
 * @param {object} envFeatures        — from environmentEngine
 * @param {object|null} raceTemplate  — optional: pre-resolved { template, distanceConfig }
 *                                       if null, resolves from raceData.raceOrg automatically
 * @returns {{ items, meta, templateMeta }}
 */
export function computeGearChecklist(raceData, athleteFeatures, envFeatures, raceTemplate = null) {
  const { distanceKm = 50, elevationGain = 2000, terrainType = "moderate", isMultiDay = false } = raceData;
  const heat   = heatStressLevel(envFeatures);
  const rain   = envFeatures?.rainCondition || "none";
  const temp   = envFeatures?.temperature   ?? 20;

  const estimatedDurationHrs = estimateRaceDurationHrs(raceData, athleteFeatures);
  const nightRace    = hasNightSegment(raceData, estimatedDurationHrs);
  const isTechnical  = terrainType === "technical";
  const isLong       = distanceKm >= 80;

  // ── Resolve template ──
  const resolved = raceTemplate || resolveTemplate(raceData);
  const { template, distanceConfig, isGeneric } = resolved;
  const templateMandatory   = distanceConfig?.mandatoryItems   || [];
  const templateRecommended = distanceConfig?.recommendedItems || [];

  // ── Engine-computed items (conditional) ──
  // Engine SKIPS items already covered by template mandatory list
  const templateIds = new Set(templateMandatory.map(i => i.id));

  const engineItems = [];

  // Race vest — skip if template covers it
  if (!templateIds.has("race_vest")) {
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

  // Headlamp — skip if template covers
  if (!templateIds.has("headlamp")) {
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

  // Emergency blanket — skip if template covers
  if (!templateIds.has("emergency_blanket")) {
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

  // Whistle — skip if template covers
  if (!templateIds.has("whistle")) {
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

  // First aid — skip if template covers
  if (!templateIds.has("first_aid")) {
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

  // Phone — skip if template covers
  if (!templateIds.has("phone")) {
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

  // Rain jacket — skip if template covers
  if (!templateIds.has("rain_jacket")) {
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
  if (!templateIds.has("warm_layer")) {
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
  if (!templateIds.has("gloves")) {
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
  if (!templateIds.has("hat_buff") && !templateIds.has("sun_protection")) {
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
  if (!templateIds.has("blister_kit")) {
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
  if (!templateIds.has("trail_poles")) {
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
  if (!templateIds.has("gps_watch")) {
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
  if (!templateIds.has("chafe_cream")) {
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
  if (!templateIds.has("power_bank")) {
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

  // ── Merge: template items override engine items on same id ──
  const allItems = mergeChecklistItems(
    [...templateMandatory, ...templateRecommended],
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
      org:          template?.org || "generic",
      orgName:      template?.orgName || "Generic",
      distanceKey:  resolved.distanceKey,
      distanceLabel: distanceConfig?.label || "",
      isGeneric,
      notes:        distanceConfig?.notes   || [],
      notesVi:      distanceConfig?.notesVi || [],
      kcalPerHourRequired: template?.kcalPerHourRequired || null,
      hydrationMinMl:      distanceConfig?.hydrationMinMl || null,
    },
  };
}

// ─────────────────────────────────────────────
// CONFIDENCE SCORE
// ─────────────────────────────────────────────

export function computeChecklistConfidence(raceData, athleteFeatures, envFeatures, fuelingProfile) {
  let score = 60;

  if (raceData?.distanceKm)     score += 5;
  if (raceData?.elevationGain)  score += 5;
  if (raceData?.terrainType)    score += 5;
  if (raceData?.cutoffTime)     score += 3;
  if (raceData?.startTime)      score += 3;
  if (raceData?.raceOrg)        score += 4;  // v2.0: bonus for having org template
  if (athleteFeatures?.weightKg) score += 2;
  if (athleteFeatures?.gutProfile?.sensitivity) score += 3;
  if (envFeatures?.temperature !== undefined)   score += 5;
  if (envFeatures?.rainCondition)               score += 3;
  if (fuelingProfile?.kcalPerHour)              score += 2;

  return Math.min(100, score);
}

// ─────────────────────────────────────────────
// MAIN ENTRY POINT
// ─────────────────────────────────────────────

/**
 * computeChecklist — top-level function for UI consumption.
 *
 * @param {object} params
 * @param {object} params.raceData         — must include raceOrg for template system
 * @param {object} params.athleteFeatures
 * @param {object} params.envFeatures
 * @param {object} params.fuelingProfile
 * @param {object} params.prediction       — optional
 * @returns {ChecklistResult}
 */
export function computeChecklist({
  raceData,
  athleteFeatures,
  envFeatures,
  fuelingProfile,
  prediction = null,
}) {
  if (!raceData) {
    return {
      nutrition:    { items: [], meta: {} },
      gear:         { items: [], meta: {}, templateMeta: {} },
      confidence:   0,
      error:        "raceData is required",
    };
  }

  // Resolve template once — pass to gear engine to avoid double resolution
  const resolvedTemplate = resolveTemplate(raceData);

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
    resolvedTemplate   // ← pass resolved template
  );

  const confidence = computeChecklistConfidence(
    raceData, athleteFeatures, envFeatures, fuelingProfile
  );

  return {
    nutrition,
    gear,
    confidence,
    templateMeta:  gear.templateMeta,
    generatedAt:   new Date().toISOString(),
    raceId:        raceData.id || null,
  };
}