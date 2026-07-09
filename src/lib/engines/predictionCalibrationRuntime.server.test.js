import { describe, expect, it } from "vitest";
import runtime from "../../../functions/predictionCalibrationRuntime.js";

describe("server prediction calibration runtime", () => {
  it("uses the same threshold and adjustment bounds as the client", () => {
    const artifacts = [1, 2, 3].map(index => ({
      raceContext: { distanceBand: "100k" },
      performanceCalibration: { eligible: true, probabilityError: -0.2, finishTimeErrorPct: 20 + index },
    }));
    const profile = runtime.derivePredictionCalibrationProfile(artifacts);
    expect(profile).toMatchObject({
      status: "active",
      global: { probabilityAdjustmentPoints: 12, finishTimeAdjustmentPct: 15 },
      bands: { "100k": { probabilityActive: true, finishTimeActive: true } },
    });
  });
});
