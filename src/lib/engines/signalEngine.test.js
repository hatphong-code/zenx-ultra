import { describe, expect, it } from "vitest";
import { computeWeeklyFeatures } from "./signalEngine";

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
