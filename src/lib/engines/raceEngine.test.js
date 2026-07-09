// src/lib/engines/raceEngine.test.js
// ZenX Ultra — raceEngine v3.0 unit tests
// Run: npm test

import { describe, it, expect } from "vitest";
import {
  computeRSI,
  classifyCutoffStructure,
  normalizeFirestoreCheckpoints,
} from "./raceEngine";

// ─────────────────────────────────────────────────────────────────────────────
// FIXTURES
// ─────────────────────────────────────────────────────────────────────────────

const VMM_100K = {
  distanceKm:           100,
  verticalGainM:        6500,
  technicalityIndex:    7,
  totalCutoffHrs:       32,
  startTime:            "04:00",
  startDate:            "2026-10-17",
  nightExposurePercent: 40,
  altitudeMaxM:         3143,
  altitudeStartM:       1482,
  isMultiDay:           false,
  checkpointCount:      8,
  perCpCutoffs: [
    { cpLabel: "TL-KM16",  kmMark: 16,  cotHrsFromStart: 6,   hasFood: true,  isWaterOnly: false },
    { cpLabel: "SL-KM35",  kmMark: 35,  cotHrsFromStart: 12,  hasFood: true,  isWaterOnly: false },
    { cpLabel: "HG-KM55",  kmMark: 55,  cotHrsFromStart: 18,  hasFood: true,  isWaterOnly: false },
    { cpLabel: "TS-KM73",  kmMark: 73,  cotHrsFromStart: 24,  hasFood: false, isWaterOnly: true  },
    { cpLabel: "BAN-KM88", kmMark: 88,  cotHrsFromStart: 29,  hasFood: true,  isWaterOnly: false },
    { cpLabel: "FINISH",   kmMark: 100, cotHrsFromStart: 32,  hasFood: true,  isWaterOnly: false },
  ],
};

const ENV_HOT = { maxTempCelsius: 35, humidityPercent: 80, windExposure: "exposed" };
const ENV_MILD = { maxTempCelsius: 22, humidityPercent: 60, windExposure: "moderate" };

const FIRESTORE_CHECKPOINTS = [
  {
    _cpDocId: "cp1",
    code: "TL",
    name: "Thác Lồ",
    order: 1,
    distanceFromStartKm: 16,
    cutoffArrivalDatetime: "2026-10-17T10:00:00.000Z",
    hasDroppingBag: false,
    hasServices: true,
    assistanceAllowed: true,
    lat: 22.35, lon: 103.85, elevationM: 1800,
  },
  {
    _cpDocId: "cp2",
    code: "SL",
    name: "Séo Mý Tỷ",
    order: 2,
    distanceFromStartKm: 35,
    cutoffArrivalDatetime: "2026-10-17T16:00:00.000Z",
    hasDroppingBag: true,
    hasServices: true,
    assistanceAllowed: true,
    lat: 22.41, lon: 103.90, elevationM: 2100,
  },
  {
    _cpDocId: "cp3",
    code: "WS",
    name: "Water Station",
    order: 3,
    distanceFromStartKm: 55,
    cutoffArrivalDatetime: "2026-10-17T22:00:00.000Z",
    hasDroppingBag: false,
    hasServices: false,   // water only
    assistanceAllowed: false,
    lat: null, lon: null, elevationM: null,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// computeRSI
// ─────────────────────────────────────────────────────────────────────────────

describe("computeRSI — output shape", () => {
  it("returns all required fields", () => {
    const rsi = computeRSI(VMM_100K, ENV_MILD);

    expect(rsi).toHaveProperty("raceSeverityIndex");
    expect(rsi).toHaveProperty("cutoffPressureIndex");
    expect(rsi).toHaveProperty("paceRequiredMinPerKm");
    expect(rsi).toHaveProperty("cutoffHrsEffective");
    expect(rsi).toHaveProperty("perCpAnalysis");
    expect(rsi).toHaveProperty("tightestCp");
    expect(rsi).toHaveProperty("thermalStressIndex");
    expect(rsi).toHaveProperty("altitudeStressIndex");
    expect(rsi).toHaveProperty("_breakdown");
  });

  it("raceSeverityIndex is clamped 0-100", () => {
    const rsi = computeRSI(VMM_100K, ENV_HOT);
    expect(rsi.raceSeverityIndex).toBeGreaterThanOrEqual(0);
    expect(rsi.raceSeverityIndex).toBeLessThanOrEqual(100);
  });

  it("hard race has higher RSI than easy race", () => {
    const hardRsi = computeRSI(VMM_100K, ENV_HOT).raceSeverityIndex;
    const easyRsi = computeRSI({
      distanceKm: 30, verticalGainM: 500, technicalityIndex: 2,
      totalCutoffHrs: 10, checkpointCount: 3, perCpCutoffs: [],
    }, ENV_MILD).raceSeverityIndex;
    expect(hardRsi).toBeGreaterThan(easyRsi);
  });
});

describe("computeRSI — pace math", () => {
  it("paceRequiredMinPerKm = totalCutoffHrs * 60 / distanceKm", () => {
    const rsi = computeRSI(VMM_100K, ENV_MILD);
    const expected = parseFloat(((32 * 60) / 100).toFixed(2)); // 19.2
    expect(rsi.paceRequiredMinPerKm).toBeCloseTo(expected, 1);
  });

  it("tight cutoff (9 min/km) gives higher pressure than relaxed (20 min/km)", () => {
    const tight = computeRSI({
      distanceKm: 100, verticalGainM: 3000, technicalityIndex: 5,
      totalCutoffHrs: 15, checkpointCount: 5, perCpCutoffs: [],
    }, ENV_MILD);
    const relaxed = computeRSI({
      distanceKm: 100, verticalGainM: 3000, technicalityIndex: 5,
      totalCutoffHrs: 35, checkpointCount: 5, perCpCutoffs: [],
    }, ENV_MILD);
    expect(tight.cutoffPressureIndex).toBeGreaterThan(relaxed.cutoffPressureIndex);
  });

  it("legacy cutoffStructure fallback still works (no totalCutoffHrs)", () => {
    const rsi = computeRSI({
      distanceKm: 50, verticalGainM: 2000, technicalityIndex: 5,
      cutoffStructure: "moderate", checkpointCount: 4, perCpCutoffs: [],
    }, ENV_MILD);
    expect(rsi.cutoffPressureIndex).toBeDefined();
    expect(rsi.cutoffPressureIndex).toBeGreaterThan(0);
  });
});

describe("computeRSI — perCpAnalysis", () => {
  it("returns correct count matching perCpCutoffs input", () => {
    const rsi = computeRSI(VMM_100K, ENV_MILD);
    expect(rsi.perCpAnalysis).toHaveLength(VMM_100K.perCpCutoffs.length);
  });

  it("each CP has required fields", () => {
    const rsi = computeRSI(VMM_100K, ENV_MILD);
    rsi.perCpAnalysis.forEach(cp => {
      expect(cp).toHaveProperty("cpLabel");
      expect(cp).toHaveProperty("kmMark");
      expect(cp).toHaveProperty("pressureRatio");
      expect(cp).toHaveProperty("isTightCutoff");
      expect(cp).toHaveProperty("cpPaceRequired");
    });
  });

  it("tightestCp has the highest pressureRatio", () => {
    const rsi = computeRSI(VMM_100K, ENV_MILD);
    const maxRatio = Math.max(...rsi.perCpAnalysis.map(cp => cp.pressureRatio));
    expect(rsi.tightestCp.pressureRatio).toBe(maxRatio);
  });

  it("returns empty perCpAnalysis when no CPs", () => {
    const rsi = computeRSI({
      distanceKm: 50, verticalGainM: 2000, technicalityIndex: 5,
      totalCutoffHrs: 16, checkpointCount: 4, perCpCutoffs: [],
    }, ENV_MILD);
    expect(rsi.perCpAnalysis).toEqual([]);
    expect(rsi.tightestCp).toBeNull();
  });
});

describe("computeRSI — defaults (no input)", () => {
  it("handles empty inputs without throwing", () => {
    expect(() => computeRSI()).not.toThrow();
    expect(() => computeRSI({}, {})).not.toThrow();
  });

  it("returns valid RSI with defaults", () => {
    const rsi = computeRSI();
    expect(rsi.raceSeverityIndex).toBeGreaterThanOrEqual(0);
    expect(rsi.raceSeverityIndex).toBeLessThanOrEqual(100);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// classifyCutoffStructure
// ─────────────────────────────────────────────────────────────────────────────

describe("classifyCutoffStructure", () => {
  it.each([
    [0,  "relaxed"],
    [24, "relaxed"],
    [25, "moderate"],
    [49, "moderate"],
    [50, "strict"],
    [74, "strict"],
    [75, "extreme"],
    [100,"extreme"],
  ])("score %i → %s", (score, expected) => {
    expect(classifyCutoffStructure(score)).toBe(expected);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// normalizeFirestoreCheckpoints (D3-S3 new)
// ─────────────────────────────────────────────────────────────────────────────

describe("normalizeFirestoreCheckpoints", () => {
  const START_DATE = "2026-10-17";
  const START_TIME = "04:00";

  it("converts Firestore CP docs to perCpCutoffs format", () => {
    const result = normalizeFirestoreCheckpoints(FIRESTORE_CHECKPOINTS, START_DATE, START_TIME);

    expect(result).toHaveLength(3);
    expect(result[0].cpLabel).toBe("TL");
    expect(result[0].kmMark).toBe(16);
    expect(result[1].hasDroppingBag).toBe(true);
    expect(result[2].hasFood).toBe(false);
    expect(result[2].isWaterOnly).toBe(true);
  });

  it("derives cotHrsFromStart from cutoffArrivalDatetime correctly", () => {
    const result = normalizeFirestoreCheckpoints(FIRESTORE_CHECKPOINTS, START_DATE, START_TIME);
    // Start: 2026-10-17T04:00 UTC
    // CP1 cutoff: 2026-10-17T10:00 UTC → 6 hours
    expect(result[0].cotHrsFromStart).toBeCloseTo(6, 0);
    // CP2 cutoff: 2026-10-17T16:00 UTC → 12 hours
    expect(result[1].cotHrsFromStart).toBeCloseTo(12, 0);
  });

  it("cotHrsFromStart is null when no cutoffArrivalDatetime", () => {
    const cpsNoCutoff = [
      { code: "CP1", order: 1, distanceFromStartKm: 20, hasServices: true },
    ];
    const result = normalizeFirestoreCheckpoints(cpsNoCutoff, START_DATE, START_TIME);
    expect(result[0].cotHrsFromStart).toBeNull();
  });

  it("passes through GPS coordinates", () => {
    const result = normalizeFirestoreCheckpoints(FIRESTORE_CHECKPOINTS, START_DATE, START_TIME);
    expect(result[0]._lat).toBe(22.35);
    expect(result[0]._lon).toBe(103.85);
    expect(result[0]._elevM).toBe(1800);
    // null when not provided
    expect(result[2]._lat).toBeNull();
  });

  it("preserves checkpoint provenance for logistics UI", () => {
    const result = normalizeFirestoreCheckpoints(FIRESTORE_CHECKPOINTS, START_DATE, START_TIME);
    expect(result[0]._cpDocId).toBe("cp1");
    expect(result[0].source).toBe("registry");
  });

  it("filters out CPs without distanceFromStartKm", () => {
    const cpsWithNull = [
      { code: "CP1", order: 1, distanceFromStartKm: 20, hasServices: true },
      { code: "CPX", order: 2, distanceFromStartKm: null }, // should be filtered
    ];
    const result = normalizeFirestoreCheckpoints(cpsWithNull, START_DATE, START_TIME);
    expect(result).toHaveLength(1);
  });

  it("returns [] for empty input", () => {
    expect(normalizeFirestoreCheckpoints([], START_DATE, START_TIME)).toEqual([]);
    expect(normalizeFirestoreCheckpoints(null, START_DATE, START_TIME)).toEqual([]);
    expect(normalizeFirestoreCheckpoints()).toEqual([]);
  });

  it("cotHrsFromStart is null when startDate missing", () => {
    const result = normalizeFirestoreCheckpoints(FIRESTORE_CHECKPOINTS, null, null);
    result.forEach(cp => expect(cp.cotHrsFromStart).toBeNull());
  });
});
