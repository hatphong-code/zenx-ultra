import { describe, expect, it } from "vitest";
import { applyPredictionCalibration, derivePredictionCalibrationProfile } from "./predictionCalibrationEngine";

const artifact = (band, probabilityError, finishTimeErrorPct) => ({
  raceContext: { distanceBand: band },
  performanceCalibration: { eligible: true, probabilityError, finishTimeErrorPct },
});

describe("prediction calibration engine", () => {
  it("does not calibrate before the minimum sample threshold", () => {
    const profile = derivePredictionCalibrationProfile([artifact("100k", -0.2, 10), artifact("100k", -0.1, 8)]);
    expect(profile.status).toBe("collecting");
    expect(applyPredictionCalibration({ finishProbabilityScore: 60, estimatedFinishHrs: 20 }, profile, { distanceKm: 100 }).calibration.status)
      .toBe("not_enough_samples");
  });

  it("applies bounded distance-specific calibration while preserving raw outputs", () => {
    const profile = derivePredictionCalibrationProfile([
      artifact("100k", -0.2, 20), artifact("100k", -0.15, 18), artifact("100k", -0.1, 16),
    ]);
    const result = applyPredictionCalibration({
      finishProbabilityScore: 60, estimatedFinishHrs: 20, estimatedPaceMinPerKm: 12,
      effectiveCutoff: 30, cutoffSafetyMargin: 10,
    }, profile, { distanceKm: 100 });
    expect(result.finishProbabilityScore).toBe(72);
    expect(result.estimatedFinishHrs).toBe(23);
    expect(result.cutoffSafetyMargin).toBe(7);
    expect(result.calibration).toMatchObject({ status: "applied", probabilitySource: "distance_band", finishTimeSource: "distance_band" });
    expect(result.calibration.probabilitySamples).toBe(3);
    expect(result.rawPrediction).toMatchObject({ finishProbabilityScore: 60, estimatedFinishHrs: 20 });
  });

  it("falls back to global calibration when the race band lacks samples", () => {
    const profile = derivePredictionCalibrationProfile([
      artifact("100k", 0.1, -5), artifact("ultra_short", 0.1, -5), artifact("100_mile", 0.1, -5),
    ]);
    expect(applyPredictionCalibration({ finishProbabilityScore: 70, estimatedFinishHrs: 10 }, profile, { distanceKm: 40 }).calibration)
      .toMatchObject({ status: "applied", probabilitySource: "global" });
  });

  it("keeps checkpoint intelligence consistent with calibrated finish time", () => {
    const profile = derivePredictionCalibrationProfile([
      artifact("100k", 0, 10), artifact("100k", 0, 10), artifact("100k", 0, 10),
    ]);
    const result = applyPredictionCalibration({
      finishProbabilityScore: 70,
      estimatedFinishHrs: 20,
      estimatedPaceMinPerKm: 12,
      effectiveCutoff: 24,
      perCpCutoffStatus: [{ cpLabel: "CP1", estimatedTimeAtCpHrs: 10, cotHrsFromStart: 10.5, marginHrs: 0.5, cutoffStatus: "critical" }],
      cpTimeline: [{ cpLabel: "CP1", estimatedVnTime: "18:00", dayOffset: 0, marginHrs: 0.5, cutoffStatus: "critical" }],
    }, profile, { distanceKm: 100 });

    expect(result.perCpCutoffStatus[0]).toMatchObject({ estimatedTimeAtCpHrs: 11, marginHrs: -0.5, cutoffStatus: "dnf_risk" });
    expect(result.cpTimeline[0]).toMatchObject({ estimatedVnTime: "19:00", marginHrs: -0.5, cutoffStatus: "dnf_risk" });
    expect(result.dnfRiskCp?.cpLabel).toBe("CP1");
  });
});
