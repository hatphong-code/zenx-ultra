// src/lib/db/integration.test.js
// ZenX Ultra — D3-S3 Full Pipeline Integration Test
//
// Tests the complete chain:
//   registry checkpoints
//   → buildRaceEngineInput
//   → computeRSI
//   → buildPredictionInput
//   → computePrediction
//   → buildFuelingRaceData
//   → computeFuelingPlan
//   → normalizeRegistryGearItems
//   → computeChecklist

import { describe, it, expect, vi } from "vitest";

vi.mock("../../firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(),
  updateDoc: vi.fn(), deleteDoc: vi.fn(), doc: vi.fn(),
  setDoc: vi.fn(), getDoc: vi.fn(), query: vi.fn(),
  orderBy: vi.fn(), where: vi.fn(),
  serverTimestamp: vi.fn(() => ({})),
}));

import { buildRaceEngineInput, buildPredictionInput } from "./userRaceDb";
import { computeRSI }        from "../engines/raceEngine";
import { computePrediction } from "../engines/predictionEngine";
import { computeFuelingPlan, buildFuelingRaceData } from "../engines/fuelingEngine";
import { computeChecklist, normalizeRegistryGearItems, buildChecklistRaceData } from "../engines/checklistEngine";

// ─────────────────────────────────────────────────────────────────────────────
// FIXTURES — realistic VMM 100K scenario
// ─────────────────────────────────────────────────────────────────────────────

const RACE_WITH_CPS = {
  id:        "userRace_vmm_2026",
  eventId:   "vmm",
  editionId: "vmm_2026",
  raceId:    "vmm_100k",
  _snapshot: {
    name:          "VMM 100K 2026",
    distanceKm:    100,
    elevationGain: 6500,
    totalCutoffHrs: 32,
    startDate:     "2026-10-17",
    startTime:     "04:00",
    terrainType:   "technical",
    isMultiDay:    false,
  },
  structure: {
    altitudeMaxM:         3143,
    altitudeStartM:       1482,
    nightExposurePercent: 40,
    checkpointCount:      8,
    cpFoodAvailability:  "full",
    hasDropBag:           true,
    dropBagCpKm:          35,
  },
  environment:    { maxTempCelsius: 28, humidityPercent: 75, windExposure: "moderate" },
  totalCutoffHrs: 32,
  startTime:     "04:00",
  mandatoryGear: [
    { itemId: "headlamp",         penaltyType: "disqualification", nameEn: "Headlamp",         nameVi: "Đèn đầu",        category: "lighting",  checklistPriority: "critical", weightG: 120, description: "Min 200 lumens", descriptionVi: "Tối thiểu 200 lumens" },
    { itemId: "emergency_blanket",penaltyType: "disqualification", nameEn: "Emergency Blanket",nameVi: "Chăn cứu thương", category: "safety",    checklistPriority: "critical", weightG: 55,  description: "Mylar blanket",   descriptionVi: "Chăn giữ nhiệt" },
    { itemId: "race_vest",        penaltyType: "time_penalty",     nameEn: "Vest 12L",         nameVi: "Ba lô 12L",      category: "mandatory", checklistPriority: "critical", weightG: 250, description: "Min 12L",         descriptionVi: "Tối thiểu 12L" },
  ],
  recommendedGear: [
    { itemId: "trail_poles", penaltyType: null, nameEn: "Trail Poles", nameVi: "Gậy trail", category: "navigation", checklistPriority: "medium", weightG: 280, description: "Folding poles", descriptionVi: "Gậy gấp" },
  ],
  _checkpoints: [
    { code: "TL",  order: 1, distanceFromStartKm: 16,  cutoffArrivalDatetime: "2026-10-17T10:00:00.000Z", hasDroppingBag: false, hasServices: true,  lat: 22.35, lon: 103.85, elevationM: 1800 },
    { code: "SL",  order: 2, distanceFromStartKm: 35,  cutoffArrivalDatetime: "2026-10-17T16:00:00.000Z", hasDroppingBag: true,  hasServices: true,  lat: 22.41, lon: 103.90, elevationM: 2100 },
    { code: "HG",  order: 3, distanceFromStartKm: 55,  cutoffArrivalDatetime: "2026-10-17T22:00:00.000Z", hasDroppingBag: false, hasServices: true,  lat: null,  lon: null,   elevationM: null  },
    { code: "TS",  order: 4, distanceFromStartKm: 73,  cutoffArrivalDatetime: "2026-10-18T04:00:00.000Z", hasDroppingBag: false, hasServices: false, lat: null,  lon: null,   elevationM: null  },
    { code: "BAN", order: 5, distanceFromStartKm: 88,  cutoffArrivalDatetime: "2026-10-18T09:00:00.000Z", hasDroppingBag: false, hasServices: true,  lat: null,  lon: null,   elevationM: null  },
  ],
};

const ATHLETE_FEATURES = {
  adaptationCapacityScore: 70,
  fatigueTolerance:        65,
  experienceWeightFactor:  0.7,
  injuryRiskSensitivity:   20,
};

const WEEKLY_FEATURES = {
  overallWeeklyReadiness: 70,
  weeklyLoadDensity:      55,
  longRunReadinessScore:  65,
};

const ATHLETE_PROFILE = {
  weight:              65,
  gutProfile:          { gelTolerance: "moderate", liquidCarbsOk: true },
  raceHistory:         {},
  ultraCount:          3,
  fuelingFrequencyMin: 45,
};

const ENV_FEATURES = { hydrationDemandMultiplier: 1.1 };

const FUELING_PROFILE = {
  kcalPerHour: 220,
  hydrationMlPerHour: 500,
  gutSensitivity: "normal",
};

// ─────────────────────────────────────────────────────────────────────────────
// Full pipeline test
// ─────────────────────────────────────────────────────────────────────────────

describe("D3-S3 Full Pipeline — VMM 100K", () => {
  let engineInput, rsi, predInput, prediction, fuelingData, fuelingPlan, checklist;

  it("Step 1: buildRaceEngineInput produces valid structure", () => {
    engineInput = buildRaceEngineInput(RACE_WITH_CPS);
    expect(engineInput.structure.distanceKm).toBe(100);
    expect(engineInput.structure.totalCutoffHrs).toBe(32);
    expect(engineInput.structure.perCpCutoffs).toHaveLength(5);
    // CP cotHrsFromStart derived from datetime
    expect(engineInput.structure.perCpCutoffs[0].cotHrsFromStart).toBeCloseTo(6, 0);
  });

  it("Step 2: computeRSI produces valid RSI", () => {
    engineInput = buildRaceEngineInput(RACE_WITH_CPS);
    rsi = computeRSI(engineInput.structure, engineInput.environment);

    expect(rsi.raceSeverityIndex).toBeGreaterThan(50);  // VMM is severe
    expect(rsi.perCpAnalysis).toHaveLength(5);
    expect(rsi.tightestCp).toBeDefined();
    expect(rsi.paceRequiredMinPerKm).toBeCloseTo(19.2, 1);
  });

  it("Step 3: buildPredictionInput injects race dims correctly", () => {
    engineInput = buildRaceEngineInput(RACE_WITH_CPS);
    rsi = computeRSI(engineInput.structure, engineInput.environment);
    predInput = buildPredictionInput(rsi, RACE_WITH_CPS, ATHLETE_FEATURES, WEEKLY_FEATURES, ENV_FEATURES);

    expect(predInput.rsi._distanceKm).toBe(100);
    expect(predInput.rsi._verticalGainM).toBe(6500);
    expect(predInput.rsi.perCpAnalysis).toHaveLength(5);
  });

  it("Step 4: computePrediction produces per-CP status for all 5 CPs", () => {
    engineInput = buildRaceEngineInput(RACE_WITH_CPS);
    rsi = computeRSI(engineInput.structure, engineInput.environment);
    predInput = buildPredictionInput(rsi, RACE_WITH_CPS, ATHLETE_FEATURES, WEEKLY_FEATURES, ENV_FEATURES);
    prediction = computePrediction(
      predInput.athleteFeatures,
      predInput.weeklyFeatures,
      predInput.rsi,
      predInput.envFeatures
    );

    expect(prediction.perCpCutoffStatus).toHaveLength(5);
    expect(prediction.estimatedFinishHrs).toBeGreaterThan(0);
    expect(prediction.cpTimeline).toHaveLength(5);
    // Verify VN clock times are formatted HH:MM
    prediction.cpTimeline.forEach(entry => {
      expect(entry.estimatedVnTime).toMatch(/^\d{2}:\d{2}$/);
    });
  });

  it("Step 5: buildFuelingRaceData + computeFuelingPlan uses real CP km marks", () => {
    fuelingData = buildFuelingRaceData(RACE_WITH_CPS, { temperature: 28, humidity: 75 });
    expect(fuelingData.checkpoints).toHaveLength(5);
    expect(fuelingData.checkpoints.map(cp => cp.kmMark)).toContain(16);
    expect(fuelingData.checkpoints.map(cp => cp.kmMark)).toContain(35);
    expect(fuelingData.checkpoints.map(cp => cp.kmMark)).toContain(88);

    fuelingPlan = computeFuelingPlan(ATHLETE_PROFILE, fuelingData);
    expect(fuelingPlan.phase).toBe("2_registry_cps");
    expect(fuelingPlan.checkpoints).toHaveLength(5);
    // Water station at km 73 should have hasFood: false
    const ts = fuelingPlan.checkpoints.find(cp => cp.kmMark === 73);
    expect(ts?.hasFood).toBe(false);
  });

  it("Step 6: computeChecklist uses registry gear, not templates", () => {
    const checklistRaceData = buildChecklistRaceData(RACE_WITH_CPS);
    const registryGear = normalizeRegistryGearItems(
      RACE_WITH_CPS.mandatoryGear,
      RACE_WITH_CPS.recommendedGear,
      "vi"
    );

    checklist = computeChecklist({
      raceData:       checklistRaceData,
      athleteFeatures: ATHLETE_FEATURES,
      envFeatures:    { temperature: 28, thermalStressIndex: 2, rainCondition: "none", humidity: 75 },
      fuelingProfile:  FUELING_PROFILE,
      registryGear,
      lang: "vi",
    });

    expect(checklist.gear.templateMeta.org).toBe("registry");
    expect(checklist.gear.templateMeta.mandatoryCount).toBe(3);
    // Registry headlamp should appear
    const headlamp = checklist.gear.items.find(i => i.id === "headlamp");
    expect(headlamp).toBeDefined();
    expect(headlamp.source).toBe("registry");
    expect(headlamp.penaltyType).toBe("disqualification");
    // Engine-added items should also appear (e.g. hydration_flask)
    expect(checklist.gear.items.find(i => i.id === "hydration_flask")).toBeDefined();
    // Nutrition should have gel and water
    expect(checklist.nutrition.items.find(i => i.id === "gel_main")).toBeDefined();
    expect(checklist.nutrition.items.find(i => i.id === "water")).toBeDefined();
  });

  it("End-to-end: no engine in the pipeline throws", () => {
    expect(() => {
      const ei = buildRaceEngineInput(RACE_WITH_CPS);
      const r  = computeRSI(ei.structure, ei.environment);
      const pi = buildPredictionInput(r, RACE_WITH_CPS, ATHLETE_FEATURES, WEEKLY_FEATURES, ENV_FEATURES);
      const p  = computePrediction(pi.athleteFeatures, pi.weeklyFeatures, pi.rsi, pi.envFeatures);
      const fd = buildFuelingRaceData(RACE_WITH_CPS, { temperature: 28, humidity: 75 });
      const fp = computeFuelingPlan(ATHLETE_PROFILE, fd);
      const rd = buildChecklistRaceData(RACE_WITH_CPS);
      const rg = normalizeRegistryGearItems(RACE_WITH_CPS.mandatoryGear, RACE_WITH_CPS.recommendedGear, "vi");
      computeChecklist({ raceData: rd, athleteFeatures: ATHLETE_FEATURES, envFeatures: {}, fuelingProfile: FUELING_PROFILE, registryGear: rg });
    }).not.toThrow();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Backward compat — custom race (no registry)
// ─────────────────────────────────────────────────────────────────────────────

describe("D3-S3 Backward Compat — custom race without registry", () => {
  const CUSTOM_RACE = {
    id: "customRace",
    isCustom: true,
    _snapshot: {},
    structure: {
      distanceKm:      50,
      verticalGainM:   2000,
      terrainType:     "moderate",
      checkpointCount: 4,
    },
    environment:   { maxTempCelsius: 25, humidityPercent: 60 },
    totalCutoffHrs: 14,
    startTime:     "06:00",
    _checkpoints:  [],
    mandatoryGear:   [],
    recommendedGear: [],
  };

  it("full pipeline runs without error for custom race", () => {
    expect(() => {
      const ei = buildRaceEngineInput(CUSTOM_RACE);
      const r  = computeRSI(ei.structure, ei.environment);
      expect(r.raceSeverityIndex).toBeGreaterThan(0);
      expect(r.perCpAnalysis).toEqual([]); // no CPs → empty
    }).not.toThrow();
  });

  it("fuelingEngine falls back to phase '1_manual'", () => {
    const fd = buildFuelingRaceData(CUSTOM_RACE);
    const fp = computeFuelingPlan(ATHLETE_PROFILE, fd);
    expect(fp.phase).toBe("1_manual");
  });

  it("checklistEngine runs in engine_only mode", () => {
    const rd = buildChecklistRaceData(CUSTOM_RACE);
    const result = computeChecklist({
      raceData: rd, athleteFeatures: ATHLETE_FEATURES,
      envFeatures: {}, fuelingProfile: FUELING_PROFILE,
    });
    expect(result.gear.templateMeta.org).toBe("engine_only");
    expect(result.gear.items.length).toBeGreaterThan(0);
  });
});
