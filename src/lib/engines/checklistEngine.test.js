// src/lib/engines/checklistEngine.test.js
// ZenX Ultra — checklistEngine v3.0 unit tests

import { describe, it, expect } from "vitest";
import {
  computeChecklist,
  computeGearChecklist,
  normalizeRegistryGearItems,
  mergeChecklistItems,
  buildChecklistRaceData,
  computeChecklistConfidence,
} from "./checklistEngine";

// ─────────────────────────────────────────────────────────────────────────────
// FIXTURES
// ─────────────────────────────────────────────────────────────────────────────

// Raw gear items as stored in Firestore gearItems collection
// (populated by race.mandatoryGear[] + race.recommendedGear[] after registry lookup)
const MANDATORY_GEAR_ITEMS = [
  {
    itemId:           "headlamp",
    penaltyType:      "disqualification",
    nameEn:           "Headlamp",
    nameVi:           "Đèn đầu",
    category:         "lighting",
    weightG:          120,
    checklistPriority:"critical",
    description:      "Min 200 lumens, with spare batteries",
    descriptionVi:    "Tối thiểu 200 lumens, có pin dự phòng",
    usageContext:     ["night", "mandatory"],
  },
  {
    itemId:           "emergency_blanket",
    penaltyType:      "disqualification",
    nameEn:           "Emergency Blanket",
    nameVi:           "Chăn cứu thương",
    category:         "safety",
    weightG:          55,
    checklistPriority:"critical",
    description:      "Mylar survival blanket",
    descriptionVi:    "Chăn giữ nhiệt khẩn cấp",
    usageContext:     ["safety", "mandatory"],
  },
  {
    itemId:           "race_vest",
    penaltyType:      "time_penalty",
    nameEn:           "Trail Running Vest (12L)",
    nameVi:           "Ba lô chạy trail (12L)",
    category:         "mandatory",
    weightG:          250,
    checklistPriority:"critical",
    description:      "Min 12L, must carry mandatory gear",
    descriptionVi:    "Tối thiểu 12L, phải đựng được gear bắt buộc",
    usageContext:     ["mandatory"],
  },
];

const RECOMMENDED_GEAR_ITEMS = [
  {
    itemId:           "trail_poles",
    penaltyType:      null,
    nameEn:           "Trail Poles",
    nameVi:           "Gậy trail",
    category:         "navigation",
    weightG:          280,
    checklistPriority:"medium",
    description:      "Carbon or aluminum folding poles",
    descriptionVi:    "Gậy carbon hoặc nhôm gấp",
    usageContext:     ["technical", "long"],
  },
  {
    itemId:           "compression_socks",
    penaltyType:      null,
    nameEn:           "Compression Socks",
    nameVi:           "Vớ nén",
    category:         "recovery",
    weightG:          80,
    checklistPriority:"low",
    description:      "Post-race recovery",
    descriptionVi:    "Phục hồi sau race",
    usageContext:     ["recovery"],
  },
];

const RACE_DATA_100K = {
  id:            "race123",
  distanceKm:    100,
  elevationGain: 6500,
  terrainType:   "technical",
  isMultiDay:    false,
  totalCutoffHrs: 32,
  startTime:     "04:00",
  startDate:     "2026-10-17",
  checkpointCount: 8,
};

const ATHLETE_FEATURES = {
  weightKg: 65,
  gutProfile: { sensitivity: "normal" },
  experienceLevel: "intermediate",
};

const ENV_HOT_RAIN = {
  temperature:   32,
  thermalStressIndex: 3,
  rainCondition: "light",
  humidity:      80,
};

const ENV_MILD = {
  temperature:   20,
  thermalStressIndex: 1,
  rainCondition: "none",
  humidity:      60,
};

const FUELING_PROFILE = {
  kcalPerHour:         220,
  hydrationMlPerHour:  500,
  gutSensitivity:      "normal",
};

// Simulated raceWithCps
const RACE_WITH_CPS = {
  id:      "race123",
  raceId:  "vmm_100k",
  eventId: "vmm",
  _snapshot: {
    distanceKm:    100,
    elevationGain: 6500,
    terrainType:   "technical",
    isMultiDay:    false,
    totalCutoffHrs: 32,
    startTime:     "04:00",
    startDate:     "2026-10-17",
  },
  structure: {},
  _checkpoints: [
    { code: "TL",  order: 1, distanceFromStartKm: 16, hasServices: true  },
    { code: "SL",  order: 2, distanceFromStartKm: 35, hasServices: true  },
    { code: "HG",  order: 3, distanceFromStartKm: 55, hasServices: true  },
    { code: "BAN", order: 5, distanceFromStartKm: 88, hasServices: true  },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// normalizeRegistryGearItems (D3-S3 new)
// ─────────────────────────────────────────────────────────────────────────────

describe("normalizeRegistryGearItems", () => {
  it("converts mandatory items to checklist format", () => {
    const { mandatory } = normalizeRegistryGearItems(MANDATORY_GEAR_ITEMS, [], "vi");
    expect(mandatory).toHaveLength(3);

    const headlamp = mandatory.find(i => i.id === "headlamp");
    expect(headlamp).toBeDefined();
    expect(headlamp.label).toBe("Đèn đầu");
    expect(headlamp.priority).toBe("critical");
    expect(headlamp.isMandatory).toBe(true);
    expect(headlamp.penaltyType).toBe("disqualification");
    expect(headlamp.source).toBe("registry");
  });

  it("converts recommended items correctly", () => {
    const { recommended } = normalizeRegistryGearItems([], RECOMMENDED_GEAR_ITEMS, "vi");
    expect(recommended).toHaveLength(2);

    const poles = recommended.find(i => i.id === "trail_poles");
    expect(poles.isMandatory).toBe(false);
    expect(poles.penaltyType).toBeNull();
  });

  it("uses English labels when lang='en'", () => {
    const { mandatory } = normalizeRegistryGearItems(MANDATORY_GEAR_ITEMS, [], "en");
    const headlamp = mandatory.find(i => i.id === "headlamp");
    expect(headlamp.label).toBe("Headlamp");
    expect(headlamp.note).toBe("Min 200 lumens, with spare batteries");
  });

  it("handles empty arrays without throwing", () => {
    expect(() => normalizeRegistryGearItems([], [], "vi")).not.toThrow();
    const result = normalizeRegistryGearItems([], [], "vi");
    expect(result.mandatory).toEqual([]);
    expect(result.recommended).toEqual([]);
  });

  it("filters out items with no itemId", () => {
    const badItems = [{ nameEn: "Mystery Item" }, ...MANDATORY_GEAR_ITEMS.slice(0, 1)];
    const { mandatory } = normalizeRegistryGearItems(badItems, [], "vi");
    expect(mandatory).toHaveLength(1);
  });

  it("weightG is preserved", () => {
    const { mandatory } = normalizeRegistryGearItems(MANDATORY_GEAR_ITEMS, [], "vi");
    const blanket = mandatory.find(i => i.id === "emergency_blanket");
    expect(blanket.weightG).toBe(55);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// mergeChecklistItems
// ─────────────────────────────────────────────────────────────────────────────

describe("mergeChecklistItems", () => {
  const registryItems = [
    { id: "headlamp", label: "Đèn đầu — BTC spec", source: "registry" },
    { id: "race_vest", label: "Ba lô 12L — BTC spec", source: "registry" },
  ];
  const engineItems = [
    { id: "headlamp",          label: "Headlamp (engine)" },   // same id → should be overridden
    { id: "hydration_flask",   label: "Soft Flask" },           // unique → should be included
    { id: "trail_shoes",       label: "Trail Shoes" },           // unique → should be included
  ];

  it("registry items win on same id", () => {
    const merged = mergeChecklistItems(registryItems, engineItems);
    const headlamp = merged.find(i => i.id === "headlamp");
    expect(headlamp.source).toBe("registry");
    expect(headlamp.label).toContain("BTC spec");
  });

  it("engine-only items are included", () => {
    const merged = mergeChecklistItems(registryItems, engineItems);
    expect(merged.find(i => i.id === "hydration_flask")).toBeDefined();
    expect(merged.find(i => i.id === "trail_shoes")).toBeDefined();
  });

  it("total count = registry + non-overlapping engine items", () => {
    const merged = mergeChecklistItems(registryItems, engineItems);
    // 2 registry + 2 engine-only (hydration_flask + trail_shoes, headlamp excluded)
    expect(merged).toHaveLength(4);
  });

  it("handles empty registry gracefully", () => {
    const merged = mergeChecklistItems([], engineItems);
    expect(merged).toHaveLength(engineItems.length);
  });

  it("handles empty engine items gracefully", () => {
    const merged = mergeChecklistItems(registryItems, []);
    expect(merged).toHaveLength(registryItems.length);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// computeGearChecklist — with registry gear
// ─────────────────────────────────────────────────────────────────────────────

describe("computeGearChecklist — with registryGear", () => {
  const { mandatory, recommended } = normalizeRegistryGearItems(
    MANDATORY_GEAR_ITEMS,
    RECOMMENDED_GEAR_ITEMS,
    "vi"
  );
  const registryGear = { mandatory, recommended };

  it("returns items array with items from both registry and engine", () => {
    const result = computeGearChecklist(RACE_DATA_100K, ATHLETE_FEATURES, ENV_MILD, registryGear);
    expect(result.items.length).toBeGreaterThan(mandatory.length);
  });

  it("registry item labels appear in output", () => {
    const result = computeGearChecklist(RACE_DATA_100K, ATHLETE_FEATURES, ENV_MILD, registryGear);
    const headlamp = result.items.find(i => i.id === "headlamp");
    expect(headlamp).toBeDefined();
    expect(headlamp.source).toBe("registry");
    expect(headlamp.penaltyType).toBe("disqualification");
  });

  it("engine does NOT duplicate registry-covered items", () => {
    const result = computeGearChecklist(RACE_DATA_100K, ATHLETE_FEATURES, ENV_MILD, registryGear);
    const headlamps = result.items.filter(i => i.id === "headlamp");
    expect(headlamps).toHaveLength(1);  // only 1, not duplicated
  });

  it("templateMeta.org is 'registry' when registryGear provided", () => {
    const result = computeGearChecklist(RACE_DATA_100K, ATHLETE_FEATURES, ENV_MILD, registryGear);
    expect(result.templateMeta.org).toBe("registry");
    expect(result.templateMeta.mandatoryCount).toBe(3);
    expect(result.templateMeta.recommendedCount).toBe(2);
  });

  it("hydration_flask always added by engine (operational item)", () => {
    const result = computeGearChecklist(RACE_DATA_100K, ATHLETE_FEATURES, ENV_MILD, registryGear);
    expect(result.items.find(i => i.id === "hydration_flask")).toBeDefined();
  });
});

describe("computeGearChecklist — standalone (no registry)", () => {
  it("works without registryGear (backward compat)", () => {
    const result = computeGearChecklist(RACE_DATA_100K, ATHLETE_FEATURES, ENV_MILD, null);
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.templateMeta.org).toBe("engine_only");
    expect(result.templateMeta.isGeneric).toBe(true);
  });

  it("rain jacket added when rain is 'light'", () => {
    const result = computeGearChecklist(RACE_DATA_100K, ATHLETE_FEATURES, ENV_HOT_RAIN, null);
    expect(result.items.find(i => i.id === "rain_jacket")).toBeDefined();
  });

  it("trail poles added for high elevation gain", () => {
    const result = computeGearChecklist(RACE_DATA_100K, ATHLETE_FEATURES, ENV_MILD, null);
    expect(result.items.find(i => i.id === "trail_poles")).toBeDefined();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// computeChecklist — top-level
// ─────────────────────────────────────────────────────────────────────────────

describe("computeChecklist", () => {
  const registryGear = normalizeRegistryGearItems(MANDATORY_GEAR_ITEMS, RECOMMENDED_GEAR_ITEMS, "vi");

  it("returns nutrition + gear + confidence + templateMeta", () => {
    const result = computeChecklist({
      raceData:       RACE_DATA_100K,
      athleteFeatures: ATHLETE_FEATURES,
      envFeatures:    ENV_MILD,
      fuelingProfile: FUELING_PROFILE,
      registryGear,
    });

    expect(result).toHaveProperty("nutrition");
    expect(result).toHaveProperty("gear");
    expect(result).toHaveProperty("confidence");
    expect(result).toHaveProperty("templateMeta");
    expect(result).toHaveProperty("generatedAt");
    expect(result.nutrition.items.length).toBeGreaterThan(0);
    expect(result.gear.items.length).toBeGreaterThan(0);
  });

  it("confidence is higher with registry gear than without", () => {
    const withRegistry = computeChecklist({
      raceData: RACE_DATA_100K, athleteFeatures: ATHLETE_FEATURES,
      envFeatures: ENV_MILD, fuelingProfile: FUELING_PROFILE,
      registryGear,
    });
    const withoutRegistry = computeChecklist({
      raceData: RACE_DATA_100K, athleteFeatures: ATHLETE_FEATURES,
      envFeatures: ENV_MILD, fuelingProfile: FUELING_PROFILE,
    });
    expect(withRegistry.confidence).toBeGreaterThan(withoutRegistry.confidence);
  });

  it("returns error shape when raceData is null", () => {
    const result = computeChecklist({ raceData: null });
    expect(result.error).toBeDefined();
    expect(result.confidence).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// buildChecklistRaceData (D3-S3 helper)
// ─────────────────────────────────────────────────────────────────────────────

describe("buildChecklistRaceData", () => {
  it("extracts fields from _snapshot", () => {
    const data = buildChecklistRaceData(RACE_WITH_CPS);
    expect(data.distanceKm).toBe(100);
    expect(data.elevationGain).toBe(6500);
    expect(data.terrainType).toBe("technical");
    expect(data.totalCutoffHrs).toBe(32);
    expect(data.startTime).toBe("04:00");
  });

  it("checkpointCount matches _checkpoints length", () => {
    const data = buildChecklistRaceData(RACE_WITH_CPS);
    expect(data.checkpointCount).toBe(4);
  });

  it("preserves raceId and eventId", () => {
    const data = buildChecklistRaceData(RACE_WITH_CPS);
    expect(data.raceId).toBe("vmm_100k");
    expect(data.eventId).toBe("vmm");
  });
});
