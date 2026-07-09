import { describe, expect, it } from "vitest";
import runtime from "../../../functions/predictionCalibrationBackfillRuntime.js";

const { canonicalOutcomeStatus, inspectCalibrationBackfill } = runtime;

describe("prediction calibration backfill runtime", () => {
  it("recognizes canonical and legacy outcomes but not pre-race commitments", () => {
    expect(canonicalOutcomeStatus({ outcome: { status: "finished" } })).toBe("finished");
    expect(canonicalOutcomeStatus({ status: "completed" })).toBe("finished");
    expect(canonicalOutcomeStatus({ status: "registered" })).toBeNull();
  });

  it("reports outcome races that do not yet have learning summaries", () => {
    const result = inspectCalibrationBackfill([
      {
        id: "learned",
        outcome: { status: "finished" },
        learningSummary: {
          raceContext: { distanceBand: "100k" },
          performanceCalibration: { eligible: true, probabilityError: -0.1, finishTimeErrorPct: 8 },
        },
      },
      { id: "missing", outcome: { status: "dnf" } },
      { id: "future", commitment: "registered" },
    ]);

    expect(result).toMatchObject({ outcomeRaceCount: 2, sampleCount: 1, missingLearningRaceIds: ["missing"] });
    expect(result.profile.status).toBe("collecting");
  });
});
