import { describe, expect, it } from "vitest";
import { inferRaceOutcome } from "./raceOutcomeInferenceEngine";

const race = { id: "r1", name: "Vietnam Mountain Marathon", raceDate: "2026-09-20T00:00:00Z", structure: { distanceKm: 100 } };

describe("race outcome inference", () => {
  it("auto-infers Finished from strong same-day distance evidence", () => {
    const result = inferRaceOutcome({ race, activities: [{
      id: "strava_1", provider: "strava", name: "Vietnam Mountain Marathon 100K",
      startDate: "2026-09-20T00:30:00Z", activityType: "TrailRun", distanceKm: 98, movingTimeSec: 18 * 3600,
    }] });
    expect(result).toMatchObject({ status: "finished", autoApplicable: true, dnsInferred: false });
    expect(result.confidence).toBeGreaterThanOrEqual(75);
  });

  it("keeps a partial unrelated activity as a suggestion rather than auto-locking DNF", () => {
    const result = inferRaceOutcome({ race, activities: [{
      id: "strava_2", provider: "strava", name: "Morning training",
      startDate: "2026-09-20T06:00:00Z", activityType: "Run", distanceKm: 30, movingTimeSec: 3 * 3600,
    }] });
    expect(result).toMatchObject({ status: "dnf", autoApplicable: false, dnsInferred: false });
  });

  it("never infers DNS from missing activity", () => {
    expect(inferRaceOutcome({ race, activities: [] })).toMatchObject({
      status: null, autoApplicable: false, reason: "no_matching_activity", dnsInferred: false,
    });
  });
});
