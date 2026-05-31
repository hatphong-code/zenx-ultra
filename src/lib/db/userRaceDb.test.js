// src/lib/db/userRaceDb.test.js
// ZenX Ultra — userRaceDb v3.0 unit tests
// Pure helper functions (buildRaceEngineInput, buildPredictionInput) tested directly.
// Firestore ops (loadRaceWithCheckpoints, getRaceCheckpoints) tested with vi.mock.

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  buildRaceEngineInput,
  buildPredictionInput,
} from "./userRaceDb";

// ─────────────────────────────────────────────────────────────────────────────
// Mock Firebase — prevent module resolution errors
// ─────────────────────────────────────────────────────────────────────────────

vi.mock("../../firebase", () => ({
  db: {},
}));

vi.mock("firebase/firestore", () => ({
  collection:      vi.fn(),
  addDoc:          vi.fn(),
  getDocs:         vi.fn(() => Promise.resolve({ empty: true, docs: [] })),
  updateDoc:       vi.fn(),
  deleteDoc:       vi.fn(),
  doc:             vi.fn(),
  setDoc:          vi.fn(),
  getDoc:          vi.fn(),
  query:           vi.fn(),
  orderBy:         vi.fn(),
  where:           vi.fn(),
  serverTimestamp: vi.fn(() => ({ _serverTimestamp: true })),
}));

// ─────────────────────────────────────────────────────────────────────────────
// FIXTURES
// ─────────────────────────────────────────────────────────────────────────────

// Registry-linked race doc
const RACE_DOC_REGISTRY = {
  id:        "userRace123",
  eventId:   "vmm",
  editionId: "vmm_2026",
  raceId:    "vmm_100k",
  _snapshot: {
    name:          "VMM 100K",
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
  },
  environment:   { maxTempCelsius: 28, humidityPercent: 75 },
  totalCutoffHrs: 32,
  startTime:     "04:00",
  _checkpoints: [
    {
      _cpDocId: "cp1",
      code:     "TL",
      name:     "Thác Lồ",
      order:    1,
      distanceFromStartKm:  16,
      cutoffArrivalDatetime: "2026-10-17T10:00:00.000Z", // +6hrs from 04:00
      hasDroppingBag: false,
      hasServices:    true,
      lat: 22.35, lon: 103.85, elevationM: 1800,
    },
    {
      _cpDocId: "cp2",
      code:     "SL",
      name:     "Séo Mý Tỷ",
      order:    2,
      distanceFromStartKm:  35,
      cutoffArrivalDatetime: "2026-10-17T16:00:00.000Z", // +12hrs
      hasDroppingBag: true,
      hasServices:    true,
      lat: 22.41, lon: 103.90, elevationM: 2100,
    },
    {
      _cpDocId: "cp3",
      code:     "WS",
      name:     "Water Station",
      order:    3,
      distanceFromStartKm:  55,
      cutoffArrivalDatetime: "2026-10-17T22:00:00.000Z", // +18hrs
      hasDroppingBag: false,
      hasServices:    false,
      lat: null, lon: null, elevationM: null,
    },
  ],
};

// Custom (legacy) race doc — no registry link
const RACE_DOC_CUSTOM = {
  id:       "customRace456",
  isCustom: true,
  name:     "My Local Race",
  structure: {
    distanceKm:           50,
    verticalGainM:        2000,
    terrainType:          "moderate",
    checkpointCount:      4,
    altitudeMaxM:         1500,
    altitudeStartM:       200,
    nightExposurePercent: 0,
  },
  environment:   { maxTempCelsius: 25, humidityPercent: 60 },
  totalCutoffHrs: 14,
  startTime:     "06:00",
  perCpCutoffs: [
    { cpLabel: "CP1", kmMark: 15, cotHrsFromStart: 3,  hasFood: true,  isWaterOnly: false },
    { cpLabel: "CP2", kmMark: 30, cotHrsFromStart: 7,  hasFood: true,  isWaterOnly: false },
    { cpLabel: "CP3", kmMark: 42, cotHrsFromStart: 11, hasFood: false, isWaterOnly: true  },
  ],
  _checkpoints: [], // empty for custom race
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

const ENV_FEATURES = { hydrationDemandMultiplier: 1.1 };

// Simulated RSI output (from computeRSI)
const MOCK_RSI = {
  raceSeverityIndex:    72,
  thermalStressIndex:   20,
  paceRequiredMinPerKm: 19.2,
  cutoffHrsEffective:   32,
  totalCutoffHrs:       32,
  perCpAnalysis:        [],
  tightestCp:           null,
  startTime:            "04:00",
  startDate:            "2026-10-17",
};

// ─────────────────────────────────────────────────────────────────────────────
// buildRaceEngineInput
// ─────────────────────────────────────────────────────────────────────────────

describe("buildRaceEngineInput — registry race", () => {
  let input;
  beforeEach(() => {
    input = buildRaceEngineInput(RACE_DOC_REGISTRY);
  });

  it("returns { structure, environment }", () => {
    expect(input).toHaveProperty("structure");
    expect(input).toHaveProperty("environment");
  });

  it("extracts distanceKm and verticalGainM from _snapshot", () => {
    expect(input.structure.distanceKm).toBe(100);
    expect(input.structure.verticalGainM).toBe(6500);
  });

  it("extracts totalCutoffHrs from _snapshot", () => {
    expect(input.structure.totalCutoffHrs).toBe(32);
  });

  it("extracts startTime and startDate", () => {
    expect(input.structure.startTime).toBe("04:00");
    expect(input.structure.startDate).toBe("2026-10-17");
  });

  it("preserves altitude data from structure", () => {
    expect(input.structure.altitudeMaxM).toBe(3143);
    expect(input.structure.altitudeStartM).toBe(1482);
  });

  it("converts _checkpoints to perCpCutoffs format", () => {
    expect(input.structure.perCpCutoffs).toHaveLength(3);
    expect(input.structure.perCpCutoffs[0].cpLabel).toBe("TL");
    expect(input.structure.perCpCutoffs[0].kmMark).toBe(16);
  });

  it("derives cotHrsFromStart from cutoffArrivalDatetime", () => {
    // Start: 2026-10-17T04:00 UTC → CP1 cutoff 2026-10-17T10:00 = +6hrs
    expect(input.structure.perCpCutoffs[0].cotHrsFromStart).toBeCloseTo(6, 0);
    expect(input.structure.perCpCutoffs[1].cotHrsFromStart).toBeCloseTo(12, 0);
    expect(input.structure.perCpCutoffs[2].cotHrsFromStart).toBeCloseTo(18, 0);
  });

  it("water-only CP has hasFood=false, isWaterOnly=true", () => {
    const ws = input.structure.perCpCutoffs.find(cp => cp.cpLabel === "WS");
    expect(ws.hasFood).toBe(false);
    expect(ws.isWaterOnly).toBe(true);
  });

  it("hasDroppingBag propagates correctly", () => {
    const sl = input.structure.perCpCutoffs.find(cp => cp.cpLabel === "SL");
    expect(sl.hasDroppingBag).toBe(true);
  });

  it("technicalityIndex derived from terrainType 'technical' = 8", () => {
    expect(input.structure.technicalityIndex).toBe(8);
  });

  it("checkpointCount = _checkpoints.length", () => {
    expect(input.structure.checkpointCount).toBe(3);
  });
});

describe("buildRaceEngineInput — custom race (legacy)", () => {
  let input;
  beforeEach(() => {
    input = buildRaceEngineInput(RACE_DOC_CUSTOM);
  });

  it("falls back to structure fields when no _snapshot", () => {
    expect(input.structure.distanceKm).toBe(50);
    expect(input.structure.verticalGainM).toBe(2000);
  });

  it("perCpCutoffs is empty (no _checkpoints, no perCpCutoffs on the normalized form)", () => {
    // buildRaceEngineInput uses _checkpoints array (empty for custom), not perCpCutoffs
    // Custom races would have _checkpoints populated by getRaceCheckpoints legacy fallback
    expect(input.structure.perCpCutoffs).toEqual([]);
  });

  it("technicalityIndex = 5 for 'moderate' terrain", () => {
    expect(input.structure.technicalityIndex).toBe(5);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// buildPredictionInput
// ─────────────────────────────────────────────────────────────────────────────

describe("buildPredictionInput", () => {
  it("injects _distanceKm and _verticalGainM into RSI object", () => {
    const { rsi } = buildPredictionInput(
      MOCK_RSI, RACE_DOC_REGISTRY, ATHLETE_FEATURES, WEEKLY_FEATURES, ENV_FEATURES
    );
    expect(rsi._distanceKm).toBe(100);
    expect(rsi._verticalGainM).toBe(6500);
  });

  it("does not mutate original RSI object", () => {
    buildPredictionInput(MOCK_RSI, RACE_DOC_REGISTRY, ATHLETE_FEATURES, WEEKLY_FEATURES, ENV_FEATURES);
    expect(MOCK_RSI._distanceKm).toBeUndefined();
  });

  it("preserves all original RSI fields", () => {
    const { rsi } = buildPredictionInput(
      MOCK_RSI, RACE_DOC_REGISTRY, ATHLETE_FEATURES, WEEKLY_FEATURES, ENV_FEATURES
    );
    expect(rsi.raceSeverityIndex).toBe(72);
    expect(rsi.paceRequiredMinPerKm).toBe(19.2);
    expect(rsi.startDate).toBe("2026-10-17");
  });

  it("passes through athleteFeatures, weeklyFeatures, envFeatures", () => {
    const result = buildPredictionInput(
      MOCK_RSI, RACE_DOC_REGISTRY, ATHLETE_FEATURES, WEEKLY_FEATURES, ENV_FEATURES
    );
    expect(result.athleteFeatures).toBe(ATHLETE_FEATURES);
    expect(result.weeklyFeatures).toBe(WEEKLY_FEATURES);
    expect(result.envFeatures).toBe(ENV_FEATURES);
  });

  it("uses _snapshot dims when available", () => {
    const { rsi } = buildPredictionInput(
      MOCK_RSI, RACE_DOC_REGISTRY, ATHLETE_FEATURES, WEEKLY_FEATURES, ENV_FEATURES
    );
    expect(rsi._distanceKm).toBe(100);    // from _snapshot.distanceKm
    expect(rsi._verticalGainM).toBe(6500); // from _snapshot.elevationGain
  });

  it("falls back to structure fields for custom race", () => {
    const { rsi } = buildPredictionInput(
      MOCK_RSI, RACE_DOC_CUSTOM, ATHLETE_FEATURES, WEEKLY_FEATURES, ENV_FEATURES
    );
    expect(rsi._distanceKm).toBe(50);
    expect(rsi._verticalGainM).toBe(2000);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Integration: buildRaceEngineInput → RSI plumbing check
// ─────────────────────────────────────────────────────────────────────────────

describe("buildRaceEngineInput → computeRSI integration plumbing", () => {
  it("structure output can be passed directly to computeRSI without error", async () => {
    // Dynamically import computeRSI to avoid circular dep issues
    const { computeRSI } = await import("../engines/raceEngine");
    const { structure, environment } = buildRaceEngineInput(RACE_DOC_REGISTRY);

    expect(() => computeRSI(structure, environment)).not.toThrow();

    const rsi = computeRSI(structure, environment);
    expect(rsi.raceSeverityIndex).toBeGreaterThan(0);
    expect(rsi.perCpAnalysis).toHaveLength(3);
  });

  it("perCpCutoffs from registry checkpoints are correctly fed into RSI", async () => {
    const { computeRSI } = await import("../engines/raceEngine");
    const { structure, environment } = buildRaceEngineInput(RACE_DOC_REGISTRY);
    const rsi = computeRSI(structure, environment);

    // All 3 CPs should have cotHrsFromStart → valid cpPaceRequired
    rsi.perCpAnalysis.forEach(cp => {
      if (cp.cotHrsFromStart !== null) {
        expect(cp.cpPaceRequired).toBeGreaterThan(0);
      }
    });
  });
});
