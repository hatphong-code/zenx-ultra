// src/lib/engines/predictionEngine.test.js
// ZenX Ultra — predictionEngine v3.0 unit tests

import { describe, it, expect } from "vitest";
import { computePrediction } from "./predictionEngine";

// ─────────────────────────────────────────────────────────────────────────────
// FIXTURES
// ─────────────────────────────────────────────────────────────────────────────

const ATHLETE_STRONG = {
  adaptationCapacityScore: 80,
  fatigueTolerance:        75,
  experienceWeightFactor:  0.8,
  injuryRiskSensitivity:   15,
};

const ATHLETE_WEAK = {
  adaptationCapacityScore: 30,
  fatigueTolerance:        25,
  experienceWeightFactor:  0.2,
  injuryRiskSensitivity:   70,
};

const WEEKLY_GOOD = {
  overallWeeklyReadiness: 75,
  weeklyLoadDensity:      60,
  longRunReadinessScore:  70,
};

const WEEKLY_POOR = {
  overallWeeklyReadiness: 25,
  weeklyLoadDensity:      20,
  longRunReadinessScore:  20,
};

// RSI object as output by computeRSI + buildPredictionInput (includes _distanceKm/_verticalGainM)
const RSI_100K = {
  raceSeverityIndex:    72,
  thermalStressIndex:   20,
  paceRequiredMinPerKm: 19.2,
  cutoffHrsEffective:   32,
  totalCutoffHrs:       32,
  perCpAnalysis: [
    { cpLabel: "TL-KM16",  kmMark: 16,  cotHrsFromStart: 6,  isTightCutoff: false, hasFood: true, isWaterOnly: false },
    { cpLabel: "SL-KM35",  kmMark: 35,  cotHrsFromStart: 12, isTightCutoff: false, hasFood: true, isWaterOnly: false },
    { cpLabel: "BAN-KM88", kmMark: 88,  cotHrsFromStart: 29, isTightCutoff: true,  hasFood: true, isWaterOnly: false },
    { cpLabel: "FINISH",   kmMark: 100, cotHrsFromStart: 32, isTightCutoff: false, hasFood: true, isWaterOnly: false },
  ],
  tightestCp:   { cpLabel: "BAN-KM88", kmMark: 88, cotHrsFromStart: 29, pressureRatio: 1.08 },
  startTime:    "04:00",
  startDate:    "2026-10-17",
  _distanceKm:   100,   // injected by buildPredictionInput
  _verticalGainM: 6500, // injected by buildPredictionInput
};

const RSI_50K = {
  raceSeverityIndex:    45,
  thermalStressIndex:   15,
  paceRequiredMinPerKm: 16.0,
  cutoffHrsEffective:   14,
  totalCutoffHrs:       14,
  perCpAnalysis: [],
  tightestCp:   null,
  startTime:    "05:00",
  startDate:    "2026-11-01",
  _distanceKm:   50,
  _verticalGainM: 2500,
};

const ENV_NORMAL = { hydrationDemandMultiplier: 1 };
const ENV_HOT    = { hydrationDemandMultiplier: 1.3 };

// ─────────────────────────────────────────────────────────────────────────────
// Output shape
// ─────────────────────────────────────────────────────────────────────────────

describe("computePrediction — output shape", () => {
  it("returns all required top-level fields", () => {
    const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_100K, ENV_NORMAL);

    expect(pred).toHaveProperty("finishProbabilityScore");
    expect(pred).toHaveProperty("finishProbabilityBand");
    expect(pred).toHaveProperty("estimatedPaceMinPerKm");
    expect(pred).toHaveProperty("estimatedFinishHrs");
    expect(pred).toHaveProperty("cutoffSafetyMargin");
    expect(pred).toHaveProperty("paceBuffer");
    expect(pred).toHaveProperty("perCpCutoffStatus");
    expect(pred).toHaveProperty("cpTimeline");
    expect(pred).toHaveProperty("dnfRiskCp");
    expect(pred).toHaveProperty("riskFactors");
    expect(pred).toHaveProperty("confidenceScore");
    expect(pred).toHaveProperty("_breakdown");
  });

  it("finishProbabilityScore is clamped 5-98", () => {
    const predStrong = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_50K, ENV_NORMAL);
    const predWeak   = computePrediction(ATHLETE_WEAK,   WEEKLY_POOR, RSI_100K, ENV_HOT);

    expect(predStrong.finishProbabilityScore).toBeGreaterThanOrEqual(5);
    expect(predStrong.finishProbabilityScore).toBeLessThanOrEqual(98);
    expect(predWeak.finishProbabilityScore).toBeGreaterThanOrEqual(5);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Finish probability logic
// ─────────────────────────────────────────────────────────────────────────────

describe("computePrediction — finish probability", () => {
  it("strong athlete on easy race > weak athlete on hard race", () => {
    const strong = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_50K, ENV_NORMAL).finishProbabilityScore;
    const weak   = computePrediction(ATHLETE_WEAK,   WEEKLY_POOR, RSI_100K, ENV_HOT).finishProbabilityScore;
    expect(strong).toBeGreaterThan(weak);
  });

  it("finishProbabilityBand matches score correctly", () => {
    const checkBand = (score, expected) => {
      // Create a scenario that produces approximately that score
      const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_50K, ENV_NORMAL);
      // Band logic is deterministic, test directly
      const band =
        pred.finishProbabilityScore >= 85 ? "very_high" :
        pred.finishProbabilityScore >= 70 ? "high" :
        pred.finishProbabilityScore >= 55 ? "good" :
        pred.finishProbabilityScore >= 40 ? "moderate" : "low";
      expect(pred.finishProbabilityBand).toBe(band);
    };
    checkBand(90, "very_high");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Time prediction
// ─────────────────────────────────────────────────────────────────────────────

describe("computePrediction — time prediction", () => {
  it("estimatedFinishHrs > 0", () => {
    const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_100K, ENV_NORMAL);
    expect(pred.estimatedFinishHrs).toBeGreaterThan(0);
  });

  it("cutoffSafetyMargin = totalCutoffHrs - estimatedFinishHrs", () => {
    const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_100K, ENV_NORMAL);
    const expected = parseFloat((32 - pred.estimatedFinishHrs).toFixed(2));
    expect(pred.cutoffSafetyMargin).toBeCloseTo(expected, 1);
  });

  it("weaker athlete takes longer → smaller cutoffSafetyMargin", () => {
    const strong = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_100K, ENV_NORMAL);
    const weak   = computePrediction(ATHLETE_WEAK,   WEEKLY_POOR, RSI_100K, ENV_NORMAL);
    // Strong athlete finishes faster → larger margin
    expect(strong.estimatedFinishHrs).toBeLessThan(weak.estimatedFinishHrs);
    if (strong.cutoffSafetyMargin !== null && weak.cutoffSafetyMargin !== null) {
      expect(strong.cutoffSafetyMargin).toBeGreaterThan(weak.cutoffSafetyMargin);
    }
  });

  it("cutoffSafetyMargin is null when no cutoff provided", () => {
    const rsiNoCutoff = { ...RSI_100K, totalCutoffHrs: null, cutoffHrsEffective: null };
    const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, rsiNoCutoff, ENV_NORMAL);
    expect(pred.cutoffSafetyMargin).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Per-CP cutoff status (D3-S3 core feature)
// ─────────────────────────────────────────────────────────────────────────────

describe("computePrediction — perCpCutoffStatus", () => {
  it("returns one status entry per CP in perCpAnalysis", () => {
    const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_100K, ENV_NORMAL);
    expect(pred.perCpCutoffStatus).toHaveLength(RSI_100K.perCpAnalysis.length);
  });

  it("each CP status has required fields", () => {
    const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_100K, ENV_NORMAL);
    pred.perCpCutoffStatus.forEach(cp => {
      expect(cp).toHaveProperty("cpLabel");
      expect(cp).toHaveProperty("kmMark");
      expect(cp).toHaveProperty("estimatedTimeAtCpHrs");
      expect(cp).toHaveProperty("marginHrs");
      expect(cp).toHaveProperty("cutoffStatus");
    });
  });

  it("cutoffStatus is one of: safe / watch / critical / dnf_risk / unknown", () => {
    const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_100K, ENV_NORMAL);
    const validStatuses = ["safe", "watch", "critical", "dnf_risk", "unknown"];
    pred.perCpCutoffStatus.forEach(cp => {
      expect(validStatuses).toContain(cp.cutoffStatus);
    });
  });

  it("strong athlete tends to be safe at CPs", () => {
    const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_50K, ENV_NORMAL);
    const dangerCps = pred.perCpCutoffStatus.filter(
      cp => cp.cutoffStatus === "dnf_risk" || cp.cutoffStatus === "critical"
    );
    expect(dangerCps).toHaveLength(0);
  });

  it("dnfRiskCp is null for strong athlete, may be set for weak on hard race", () => {
    const strong = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_50K, ENV_NORMAL);
    expect(strong.dnfRiskCp).toBeNull();
  });

  it("returns empty perCpCutoffStatus when no CPs", () => {
    const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_50K, ENV_NORMAL);
    expect(pred.perCpCutoffStatus).toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// cpTimeline (clock times)
// ─────────────────────────────────────────────────────────────────────────────

describe("computePrediction — cpTimeline", () => {
  it("generates timeline when startDate + startTime provided", () => {
    const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_100K, ENV_NORMAL);
    expect(pred.cpTimeline).toHaveLength(RSI_100K.perCpAnalysis.length);
    pred.cpTimeline.forEach(entry => {
      expect(entry).toHaveProperty("cpLabel");
      expect(entry).toHaveProperty("estimatedVnTime");
      expect(entry.estimatedVnTime).toMatch(/^\d{2}:\d{2}$/);
      expect(entry).toHaveProperty("dayOffset");
    });
  });

  it("returns empty cpTimeline when no startDate", () => {
    const rsiNoDate = { ...RSI_100K, startDate: null };
    const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, rsiNoDate, ENV_NORMAL);
    expect(pred.cpTimeline).toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Risk signals
// ─────────────────────────────────────────────────────────────────────────────

describe("computePrediction — risk signals", () => {
  it("tight_cutoff appears in riskFactors when margin < 3hrs", () => {
    // Use a scenario where estimated finish approaches the cutoff
    const pred = computePrediction(ATHLETE_WEAK, WEEKLY_POOR, RSI_100K, ENV_HOT);
    // Either riskFactors has tight_cutoff or cutoffSafetyMargin >= 3 (both valid)
    if (pred.cutoffSafetyMargin !== null && pred.cutoffSafetyMargin < 3) {
      expect(pred.riskFactors).toContain("tight_cutoff");
    }
  });

  it("injury_sensitivity appears when injuryRiskSensitivity > 50", () => {
    const pred = computePrediction(ATHLETE_WEAK, WEEKLY_POOR, RSI_50K, ENV_NORMAL);
    expect(pred.riskFactors).toContain("injury_sensitivity");
  });

  it("riskEscalationSignal is one of: none / watch / warning / critical", () => {
    const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_100K, ENV_NORMAL);
    expect(["none", "watch", "warning", "critical"]).toContain(pred.riskEscalationSignal);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Confidence score
// ─────────────────────────────────────────────────────────────────────────────

describe("computePrediction — confidence", () => {
  it("full data gives confidence 100", () => {
    const pred = computePrediction(ATHLETE_STRONG, WEEKLY_GOOD, RSI_100K, ENV_NORMAL);
    expect(pred.confidenceScore).toBe(100);
  });

  it("empty inputs give low confidence", () => {
    const pred = computePrediction({}, {}, {}, {});
    expect(pred.confidenceScore).toBeLessThan(30);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Defaults / no-crash
// ─────────────────────────────────────────────────────────────────────────────

describe("computePrediction — defaults", () => {
  it("handles empty inputs without throwing", () => {
    expect(() => computePrediction()).not.toThrow();
    expect(() => computePrediction({}, {}, {}, {})).not.toThrow();
  });
});
