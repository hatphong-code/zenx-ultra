import { describe, expect, it } from "vitest";
import runtime from "../../../functions/raceOutcomeRuntime.js";

const { inferRaceOutcome } = runtime;

describe("server race outcome runtime", () => {
  const race = { name: "Vietnam Mountain Marathon", raceDate: "2026-09-20T00:00:00Z", structure: { distanceKm: 100 } };

  it("matches the canonical finished confidence contract", () => {
    const result = inferRaceOutcome(race, {
      id: "strava_1", provider: "strava", name: "Vietnam Mountain Marathon 100K",
      startDate: "2026-09-20T00:30:00Z", activityType: "TrailRun", distanceKm: 98, movingTimeSec: 18 * 3600,
    });
    expect(result).toMatchObject({ status: "finished", autoApplicable: true, dnsInferred: false });
  });

  it("does not auto-apply an unrelated partial run", () => {
    const result = inferRaceOutcome(race, {
      id: "strava_2", name: "Morning training", startDate: "2026-09-20T06:00:00Z",
      activityType: "Run", distanceKm: 30, movingTimeSec: 3 * 3600,
    });
    expect(result).toMatchObject({ status: "dnf", autoApplicable: false, dnsInferred: false });
  });
});
