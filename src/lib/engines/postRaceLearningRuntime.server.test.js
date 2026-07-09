import { describe, expect, it } from "vitest";
import runtime from "../../../functions/postRaceLearningRuntime.js";

const { buildPostRaceLearningArtifact, deriveOutcomeExperienceAggregate, resolveExperienceLearning } = runtime;

describe("server post-race learning runtime", () => {
  it("matches actual versus prediction", () => {
    const race = {
      id: "r1", status: "completed", outcome: { status: "finished", source: "user" },
      structure: { distanceKm: 100 }, intelligenceSummary: { estimatedFinishHrs: 20, finishProbability: 70 },
    };
    const artifact = buildPostRaceLearningArtifact({
      race,
      outcomeDetails: { officialFinishTime: "22:30", fuelingAssessment: "good" },
      allRaces: [race],
    });
    expect(artifact.performanceCalibration).toMatchObject({
      actualFinishHours: 22.5, finishTimeErrorHours: 2.5, finishTimeErrorPct: 12.5, probabilityError: -0.3,
    });
    expect(artifact.experienceAggregate.completedTrailRaces).toBe(1);
  });

  it("recomputes aggregates instead of incrementing counters", () => {
    expect(deriveOutcomeExperienceAggregate([
      { status: "completed", outcome: { status: "finished" }, structure: { distanceKm: 50 } },
      { status: "dnf", outcome: { status: "dnf" }, structure: { distanceKm: 100 } },
    ])).toMatchObject({ completedTrailRaces: 1, dnfCount: 1, finishRate: 50, longestCompletedKm: 50 });
  });

  it("does not activate effective counters before baseline readiness", () => {
    const races = [{ id: "new", status: "completed", outcome: { status: "finished" }, structure: { distanceKm: 50 } }];
    expect(resolveExperienceLearning({}, races)).toMatchObject({
      baselineReady: false, activation: "pending_baseline", effectiveExperience: null,
    });
  });

  it("adds only post-baseline outcomes to declared experience", () => {
    const races = [
      { id: "old", status: "completed", outcome: { status: "finished" }, structure: { distanceKm: 100 } },
      { id: "new", status: "completed", outcome: { status: "finished" }, structure: { distanceKm: 50 } },
    ];
    const learning = resolveExperienceLearning({
      outcomeLearningBaseline: {
        version: "outcome_learning_baseline_v1", status: "ready",
        declared: { completedTrailRaces: 4, ultraCount: 3, longestCompletedKm: 100 },
        excludedOutcomeRaceIds: ["old"],
      },
    }, races);
    expect(learning.effectiveExperience).toEqual({ completedTrailRaces: 5, ultraCount: 4, longestCompletedKm: 100 });
  });
});
