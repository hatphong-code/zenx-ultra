import { describe, expect, it } from "vitest";
import runtime from "../../../functions/outcomeLearningBaselineMigrationRuntime.js";

describe("server outcome baseline runtime", () => {
  it("matches the preserve-and-exclude migration contract", () => {
    const result = runtime.buildOutcomeLearningBaseline({ experience: { completedTrailRaces: 3, ultraCount: 2 } }, [
      { id: "old", status: "completed", outcome: { status: "finished" } },
    ], new Date("2026-07-02T00:00:00Z"));
    expect(result.baseline).toMatchObject({
      status: "ready",
      declared: { completedTrailRaces: 3, ultraCount: 2 },
      excludedOutcomeRaceIds: ["old"],
    });
  });
});
