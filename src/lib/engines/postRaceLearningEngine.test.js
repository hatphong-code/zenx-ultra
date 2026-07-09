import { describe, expect, it } from "vitest";
import { buildPostRaceLearningArtifact, deriveOutcomeExperienceAggregate, parseFinishDurationHours } from "./postRaceLearningEngine";

describe("post-race learning engine", () => {
  it("compares actual finish time with the immutable prediction snapshot", () => {
    const artifact = buildPostRaceLearningArtifact({
      race: {
        id: "r1", status: "completed", outcome: { status: "finished", source: "user" },
        structure: { distanceKm: 100 }, intelligenceSummary: { estimatedFinishHrs: 20, finishProbability: 70 },
      },
      outcomeDetails: { officialFinishTime: "22:30", fuelingAssessment: "good" },
      allRaces: [],
    });
    expect(artifact.performanceCalibration).toMatchObject({
      actualFinishHours: 22.5, finishTimeErrorHours: 2.5, finishTimeErrorPct: 12.5,
      direction: "slower_than_predicted", probabilityError: -0.3,
    });
    expect(artifact.fuelingLearning.signal).toBe("positive");
  });

  it("recomputes experience so a user override reverses prior counters", () => {
    const races = [
      { status: "completed", outcome: { status: "finished" }, structure: { distanceKm: 100 } },
      { status: "dnf", outcome: { status: "dnf" }, structure: { distanceKm: 160 } },
      { status: "dns", outcome: { status: "dns" }, structure: { distanceKm: 50 } },
    ];
    expect(deriveOutcomeExperienceAggregate(races)).toMatchObject({
      completedTrailRaces: 1, finishedUltraRaces: 1, dnfCount: 1, dnsCount: 1, startedRaceCount: 2,
      finishRate: 50, longestCompletedKm: 100,
    });
    races[0] = { ...races[0], status: "dnf", outcome: { status: "dnf" } };
    expect(deriveOutcomeExperienceAggregate(races)).toMatchObject({ completedTrailRaces: 0, dnfCount: 2, longestCompletedKm: 0 });
  });

  it("excludes DNS from performance calibration", () => {
    const artifact = buildPostRaceLearningArtifact({
      race: { id: "r1", status: "dns", outcome: { status: "dns" }, intelligenceSummary: { finishProbability: 80 } },
      allRaces: [],
    });
    expect(artifact.performanceCalibration).toMatchObject({ eligible: false, actualFinishLabel: null, probabilityError: null });
  });

  it("parses long ultra durations", () => {
    expect(parseFinishDurationHours("46:30:00")).toBe(46.5);
  });
});
