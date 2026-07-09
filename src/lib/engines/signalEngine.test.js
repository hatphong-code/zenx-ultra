import { describe, expect, it } from "vitest";
import { computeInjuryPreventionSignal, computeWeeklyFeatures } from "./signalEngine";

describe("support training signals", () => {
  it("models core and cross-train without inflating terrain exposure", () => {
    const features = computeWeeklyFeatures({
      sessionCount: 5,
      runSessionCount: 2,
      trailSessionCount: 0,
      hadStrengthSession: true,
      strengthSessionCount: 1,
      strengthDurationMin: 40,
      coreDurationMin: 30,
      crossTrainSessionCount: 1,
      crossTrainDurationMin: 60,
      crossTrainLoad: 360,
    });

    expect(features.technicalTerrainExposureScore).toBe(0);
    expect(features.coreSupportIndex).toBeGreaterThan(15);
    expect(features.crossTrainSupportIndex).toBeGreaterThan(10);
    expect(features.supportLoadIndex).toBeGreaterThan(0);
  });
});

describe("injury prevention signal", () => {
  it("requires at least two chronic-load weeks", () => {
    expect(computeInjuryPreventionSignal([{ totalDistance:50 }, { totalDistance:45 }]).status).toBe("insufficient_data");
  });

  it("detects a high acute load spike", () => {
    const result = computeInjuryPreventionSignal([
      { totalDistance:100, totalVertical:3000 },
      { totalDistance:45, totalVertical:1000 },
      { totalDistance:50, totalVertical:1000 },
      { totalDistance:48, totalVertical:1200 },
    ]);
    expect(result.status).toBe("high");
    expect(result.acwr).toBeGreaterThan(1.5);
    expect(result.recommendation).toBe("reduce_intensity");
  });

  it("keeps a stable load balanced", () => {
    const result = computeInjuryPreventionSignal([
      { totalDistance:50, totalVertical:1000 },
      { totalDistance:48, totalVertical:1000 },
      { totalDistance:52, totalVertical:900 },
    ]);
    expect(result).toMatchObject({ status:"balanced", recommendation:"proceed_as_planned" });
  });
});

describe("low-weight recovery context", () => {
  const training = {
    totalDistance: 60,
    totalVertical: 1500,
    longestRunKm: 25,
    trailSessionCount: 2,
    fuelingTrailSessions: 2,
    hadStrengthSession: true,
    strengthDurationMin: 45,
  };

  it("keeps 7h sleep and stress 5 neutral", () => {
    const result = computeWeeklyFeatures({
      ...training,
      avgSleepHours: 7,
      avgStressLevel: 5,
    });
    expect(result.sleepModifier).toBe(0);
    expect(result.stressModifier).toBe(0);
  });

  it("does not reward extra sleep or unusually low stress", () => {
    const normal = computeWeeklyFeatures(training);
    const better = computeWeeklyFeatures({
      ...training,
      avgSleepHours: 9,
      avgStressLevel: 2,
    });
    expect(better.sleepModifier).toBe(0);
    expect(better.stressModifier).toBe(0);
    expect(better.overallWeeklyReadiness).toBe(normal.overallWeeklyReadiness);
  });

  it("caps the combined recovery penalty at eight points", () => {
    const normal = computeWeeklyFeatures(training);
    const poor = computeWeeklyFeatures({
      ...training,
      avgSleepHours: 3,
      avgStressLevel: 10,
    });
    expect(poor.sleepModifier + poor.stressModifier).toBe(-8);
    expect(normal.overallWeeklyReadiness - poor.overallWeeklyReadiness).toBe(8);
  });

  it("makes a single exception day only a small weekly adjustment", () => {
    const result = computeWeeklyFeatures({
      ...training,
      avgSleepHours: 6.7,
      avgStressLevel: 5.6,
    });
    expect(result.sleepModifier + result.stressModifier).toBe(-2);
  });
});

describe("fueling evidence semantics", () => {
  it("keeps weeks without fueling-eligible sessions neutral and not required", () => {
    const result = computeWeeklyFeatures({
      totalDistance: 30,
      longestRunKm: 12,
      trailSessionCount: 3,
      fuelingEligibleSessionCount: 0,
    });
    expect(result.fuelingStatus).toBe("not_required");
    expect(result.fuelingConsistencyScore).toBeNull();
  });

  it("keeps missing provider fueling data unknown instead of scoring zero", () => {
    const result = computeWeeklyFeatures({
      totalDistance: 100,
      longestRunKm: 35,
      fuelingEligibleSessionCount: 1,
      fuelingObservedSessionCount: 0,
    });
    expect(result.fuelingStatus).toBe("unknown");
    expect(result.fuelingConsistencyScore).toBeNull();
  });

  it("scores only explicitly observed eligible sessions", () => {
    const result = computeWeeklyFeatures({
      fuelingEligibleSessionCount: 3,
      fuelingObservedSessionCount: 2,
      fueledEligibleSessionCount: 1,
    });
    expect(result.fuelingStatus).toBe("observed");
    expect(result.fuelingConsistencyScore).toBe(50);
  });
});
