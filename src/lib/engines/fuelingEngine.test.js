// src/lib/engines/fuelingEngine.test.js
// ZenX Ultra — fuelingEngine v2.0 unit tests

import { describe, it, expect } from "vitest";
import {
  computeFuelingPlan,
  computeCarriedFoodList,
  buildFuelingRaceData,
  resolveFuelingProfile,
} from "./fuelingEngine";

// ─────────────────────────────────────────────────────────────────────────────
// FIXTURES
// ─────────────────────────────────────────────────────────────────────────────

const ATHLETE_NORMAL = {
  weight:              65,
  gutProfile:          { gelTolerance: "moderate", liquidCarbsOk: true, realFoodRaceOk: true },
  raceHistory:         {},
  ultraCount:          3,
  fuelingFrequencyMin: 45,
};

const ATHLETE_GEL_SENSITIVE = {
  weight:              58,
  gutProfile:          { gelTolerance: "low", sensitivity: "sensitive", liquidCarbsOk: true },
  raceHistory:         {},
  ultraCount:          1,
  fuelingFrequencyMin: 30,
};

// v2.0: registry checkpoints with real km marks
const REGISTRY_CHECKPOINTS = [
  { cpLabel: "TL",  kmMark: 16,  hasFood: true,  hasDroppingBag: false },
  { cpLabel: "SL",  kmMark: 35,  hasFood: true,  hasDroppingBag: true  },
  { cpLabel: "HG",  kmMark: 55,  hasFood: true,  hasDroppingBag: false },
  { cpLabel: "TS",  kmMark: 73,  hasFood: false, hasDroppingBag: false },
  { cpLabel: "BAN", kmMark: 88,  hasFood: true,  hasDroppingBag: false },
];

const RACE_DATA_V2 = {
  distanceKm:         100,
  verticalGainM:      6500,
  expectedFinishHrs:  22,
  checkpoints:        REGISTRY_CHECKPOINTS,    // v2.0
  checkpointCount:    5,
  maxTempCelsius:     28,
  humidityPercent:    75,
  cpFoodAvailability: "full",
  hasDropBag:         true,
  dropBagCpKm:        35,
};

const RACE_DATA_LEGACY = {
  distanceKm:         50,
  verticalGainM:      2000,
  expectedFinishHrs:  10,
  checkpointCount:    4,   // legacy: no checkpoints[]
  maxTempCelsius:     25,
  humidityPercent:    60,
};

// Simulated raceWithCps (output of loadRaceWithCheckpoints)
const RACE_WITH_CPS = {
  id: "race123",
  _snapshot: {
    distanceKm:    100,
    elevationGain: 6500,
    terrainType:   "technical",
    isMultiDay:    false,
  },
  structure: {
    cpFoodAvailability: "full",
    hasDropBag:         true,
    dropBagCpKm:        35,
  },
  _checkpoints: [
    { code: "TL", order: 1, distanceFromStartKm: 16, hasServices: true,  hasDroppingBag: false },
    { code: "SL", order: 2, distanceFromStartKm: 35, hasServices: true,  hasDroppingBag: true  },
    { code: "HG", order: 3, distanceFromStartKm: 55, hasServices: true,  hasDroppingBag: false },
    { code: "TS", order: 4, distanceFromStartKm: 73, hasServices: false, hasDroppingBag: false },
    { code: "BAN",order: 5, distanceFromStartKm: 88, hasServices: true,  hasDroppingBag: false },
  ],
};

const PREDICTION_OUTPUTS = {
  perCpCutoffStatus: [
    { cpLabel: "TL",  kmMark: 16, cotHrsFromStart: 6,  estimatedTimeAtCpHrs: 3.5,  marginHrs: 2.5, cutoffStatus: "safe"  },
    { cpLabel: "SL",  kmMark: 35, cotHrsFromStart: 12, estimatedTimeAtCpHrs: 7.0,  marginHrs: 5.0, cutoffStatus: "safe"  },
    { cpLabel: "HG",  kmMark: 55, cotHrsFromStart: 18, estimatedTimeAtCpHrs: 11.5, marginHrs: 6.5, cutoffStatus: "safe"  },
    { cpLabel: "TS",  kmMark: 73, cotHrsFromStart: 24, estimatedTimeAtCpHrs: 15.5, marginHrs: 8.5, cutoffStatus: "safe"  },
    { cpLabel: "BAN", kmMark: 88, cotHrsFromStart: 29, estimatedTimeAtCpHrs: 19.0, marginHrs: 10,  cutoffStatus: "safe"  },
  ],
  cpTimeline: [
    { cpLabel: "TL",  estimatedVnTime: "07:30", dayOffset: 0, marginHrs: 2.5, cutoffStatus: "safe" },
    { cpLabel: "SL",  estimatedVnTime: "11:00", dayOffset: 0, marginHrs: 5.0, cutoffStatus: "safe" },
    { cpLabel: "HG",  estimatedVnTime: "15:30", dayOffset: 0, marginHrs: 6.5, cutoffStatus: "safe" },
    { cpLabel: "TS",  estimatedVnTime: "19:30", dayOffset: 0, marginHrs: 8.5, cutoffStatus: "safe" },
    { cpLabel: "BAN", estimatedVnTime: "23:00", dayOffset: 0, marginHrs: 10,  cutoffStatus: "safe" },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// resolveFuelingProfile
// ─────────────────────────────────────────────────────────────────────────────

describe("resolveFuelingProfile", () => {
  it("race history wins over all other signals", () => {
    const result = resolveFuelingProfile(
      { preferredSplit: 70 },
      { avgGelRatio: 30, raceCount: 2 },
      "full", 5
    );
    expect(result.gelRatio).toBe(30);
    expect(result.source).toBe("race_history");
  });

  it("first timer gets 40% recommendation", () => {
    const result = resolveFuelingProfile({}, {}, "full", 0);
    expect(result.gelRatio).toBe(40);
    expect(result.source).toBe("first_timer_recommend");
  });

  it("gel intolerance → 0% gel ratio", () => {
    const result = resolveFuelingProfile({ gelTolerance: "none" }, {}, "full", 3);
    expect(result.gelRatio).toBe(0);
    expect(result.source).toBe("gut_constraint");
  });

  it("gel_only CP forces high gel ratio", () => {
    const result = resolveFuelingProfile({}, {}, "gel_only", 3);
    expect(result.gelRatio).toBeGreaterThanOrEqual(70);
    expect(result.source).toBe("cp_constraint");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// computeFuelingPlan — output shape
// ─────────────────────────────────────────────────────────────────────────────

describe("computeFuelingPlan — output shape", () => {
  it("accepts full athlete profile v2 as fueling input", () => {
    const plan = computeFuelingPlan({
      physiology: { weight: 72 },
      experienceEffective: { level: "advanced", trainingAge: 7, ultraCount: 4 },
      gutProfile: { gelTolerance: "low", gutIssues: ["nausea"], liquidCarbsOk: true },
      fuelingFrequencyMin: 40,
    }, RACE_DATA_V2);
    const lighterPlan = computeFuelingPlan({ ...ATHLETE_NORMAL, weight: 65 }, RACE_DATA_V2);

    expect(plan.gelRatioPct).toBeLessThan(40);
    expect(plan.fuelingFrequencyMin).toBe(40);
    expect(plan.totalEnergyDemand).toBeGreaterThan(lighterPlan.totalEnergyDemand);
  });

  it("returns all required fields", () => {
    const plan = computeFuelingPlan(ATHLETE_NORMAL, RACE_DATA_V2);

    expect(plan).toHaveProperty("estimatedFinishHrs");
    expect(plan).toHaveProperty("totalEnergyDemand");
    expect(plan).toHaveProperty("absorbableKcal");
    expect(plan).toHaveProperty("gelUnitsTotal");
    expect(plan).toHaveProperty("checkpoints");
    expect(plan).toHaveProperty("riskFlags");
    expect(plan).toHaveProperty("confidenceScore");
    expect(plan).toHaveProperty("hasRegistryCps");
    expect(plan).toHaveProperty("phase");
  });

  it("uses expectedFinishHrs when provided", () => {
    const plan = computeFuelingPlan(ATHLETE_NORMAL, RACE_DATA_V2);
    expect(plan.estimatedFinishHrs).toBe(22);
  });

  it("applies post-race fueling learning while preserving the raw baseline", () => {
    const plan = computeFuelingPlan({
      ...ATHLETE_NORMAL,
      fuelingFrequencyMin: 45,
      fuelingLearningProfile: {
        version: "fueling_learning_v1",
        status: "active",
        sampleCount: 3,
        targetGelRatioPct: 50,
        gelRatioAdjustmentPoints: -15,
        fuelingFrequencyAdjustmentMin: -10,
      },
    }, RACE_DATA_V2);
    expect(plan).toMatchObject({
      gelRatioPct: 35,
      fuelingFrequencyMin: 35,
      fuelingSource: "post_race_learning",
      fuelingLearning: { status: "applied", sampleCount: 3 },
      rawFuelingBaseline: { fuelingFrequencyMin: 45 },
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// computeFuelingPlan — v2.0: registry checkpoints
// ─────────────────────────────────────────────────────────────────────────────

describe("computeFuelingPlan — registry checkpoints (v2.0)", () => {
  it("phase is '2_registry_cps' when checkpoints[] provided", () => {
    const plan = computeFuelingPlan(ATHLETE_NORMAL, RACE_DATA_V2);
    expect(plan.phase).toBe("2_registry_cps");
    expect(plan.hasRegistryCps).toBe(true);
  });

  it("phase is '1_manual' when no checkpoints[]", () => {
    const plan = computeFuelingPlan(ATHLETE_NORMAL, RACE_DATA_LEGACY);
    expect(plan.phase).toBe("1_manual");
    expect(plan.hasRegistryCps).toBe(false);
  });

  it("checkpoint km marks match registry when checkpoints[] provided", () => {
    const plan = computeFuelingPlan(ATHLETE_NORMAL, RACE_DATA_V2);
    const cpKms = plan.checkpoints.map(cp => cp.kmMark);
    expect(cpKms).toContain(16);
    expect(cpKms).toContain(35);
    expect(cpKms).toContain(88);
  });

  it("last checkpoint kmMark is the last registry CP's km (not distanceKm)", () => {
    const plan = computeFuelingPlan(ATHLETE_NORMAL, RACE_DATA_V2);
    const last = plan.checkpoints[plan.checkpoints.length - 1];
    // Last registry CP is BAN at km 88 — engine does NOT add a synthetic FINISH row
    expect(last.kmMark).toBe(88);
  });

  it("hasFood from registry propagates to checkpoint rows", () => {
    const plan = computeFuelingPlan(ATHLETE_NORMAL, RACE_DATA_V2);
    // TS at km 73 has hasFood: false in REGISTRY_CHECKPOINTS
    const tsCP = plan.checkpoints.find(cp => cp.kmMark === 73);
    expect(tsCP).toBeDefined();
    expect(tsCP.hasFood).toBe(false);
  });

  it("hasDroppingBag from registry propagates to checkpoint rows", () => {
    const plan = computeFuelingPlan(ATHLETE_NORMAL, RACE_DATA_V2);
    const slCP = plan.checkpoints.find(cp => cp.kmMark === 35);
    expect(slCP?.hasDroppingBag).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// computeCarriedFoodList — cpStrategy
// ─────────────────────────────────────────────────────────────────────────────

describe("computeCarriedFoodList — cpStrategy", () => {
  const plan = computeFuelingPlan(ATHLETE_NORMAL, RACE_DATA_V2);

  it("cpStrategy has one entry per registry CP", () => {
    const list = computeCarriedFoodList(plan, RACE_DATA_V2, ATHLETE_NORMAL.gutProfile, PREDICTION_OUTPUTS);
    expect(list.cpStrategy).toHaveLength(REGISTRY_CHECKPOINTS.length);
  });

  it("water-only CP gets mealType gel_only", () => {
    const list = computeCarriedFoodList(plan, RACE_DATA_V2, ATHLETE_NORMAL.gutProfile, PREDICTION_OUTPUTS);
    // TS at km 73 has hasFood: false
    const tsStrategy = list.cpStrategy.find(cp => cp.kmMark === 73);
    expect(tsStrategy?.mealType).toBe("gel_only");
  });

  it("drop bag CP marked correctly", () => {
    const list = computeCarriedFoodList(plan, RACE_DATA_V2, ATHLETE_NORMAL.gutProfile, PREDICTION_OUTPUTS);
    const dropBagCp = list.cpStrategy.find(cp => cp.isDropBagCP);
    expect(dropBagCp).toBeDefined();
    expect(dropBagCp.kmMark).toBe(35);
  });

  it("COT data from predictionOutputs merges into cpStrategy", () => {
    const list = computeCarriedFoodList(plan, RACE_DATA_V2, ATHLETE_NORMAL.gutProfile, PREDICTION_OUTPUTS);
    const tlStrategy = list.cpStrategy.find(cp => cp.cpLabel === "TL");
    expect(tlStrategy?.cotHrsFromStart).toBe(6);
    expect(tlStrategy?.marginHrs).toBe(2.5);
    expect(tlStrategy?.estimatedVnTime).toBe("07:30");
  });

  it("vest and dropBag arrays are populated", () => {
    const list = computeCarriedFoodList(plan, RACE_DATA_V2, ATHLETE_NORMAL.gutProfile, PREDICTION_OUTPUTS);
    expect(list.vest.length).toBeGreaterThan(0);
    expect(list.dropBag.length).toBeGreaterThan(0); // hasDropBag: true
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// buildFuelingRaceData (D3-S3 helper)
// ─────────────────────────────────────────────────────────────────────────────

describe("buildFuelingRaceData", () => {
  it("extracts distanceKm and verticalGainM from _snapshot", () => {
    const data = buildFuelingRaceData(RACE_WITH_CPS);
    expect(data.distanceKm).toBe(100);
    expect(data.verticalGainM).toBe(6500);
  });

  it("normalizes _checkpoints to fueling format", () => {
    const data = buildFuelingRaceData(RACE_WITH_CPS);
    expect(data.checkpoints).toHaveLength(5);
    expect(data.checkpoints[0]).toMatchObject({
      cpLabel: "TL",
      kmMark: 16,
      hasFood: true,
      hasDroppingBag: false,
    });
  });

  it("filters out checkpoints with null kmMark", () => {
    const raceWithNullKm = {
      ...RACE_WITH_CPS,
      _checkpoints: [
        { code: "CP1", order: 1, distanceFromStartKm: 20, hasServices: true },
        { code: "CPX", order: 2, distanceFromStartKm: null },
      ],
    };
    const data = buildFuelingRaceData(raceWithNullKm);
    expect(data.checkpoints).toHaveLength(1);
  });

  it("applies env temperature and humidity", () => {
    const env = { temperature: 35, humidity: 85 };
    const data = buildFuelingRaceData(RACE_WITH_CPS, env);
    expect(data.maxTempCelsius).toBe(35);
    expect(data.humidityPercent).toBe(85);
  });

  it("falls back to defaults for missing env", () => {
    const data = buildFuelingRaceData(RACE_WITH_CPS);
    expect(data.maxTempCelsius).toBe(25);
    expect(data.humidityPercent).toBe(60);
  });
});
