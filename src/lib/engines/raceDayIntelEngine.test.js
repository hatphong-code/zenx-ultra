import { describe, expect, it } from "vitest";
import { buildRaceDayIntelFeed, resolveRaceDayIntelRace } from "./raceDayIntelEngine";

const registered = (id, date, extra = {}) => ({ id, name: id, commitment: "registered", raceDate: date, ...extra });

describe("race-day intelligence feed", () => {
  it("selects the nearest registered race and ignores targets", () => {
    const race = resolveRaceDayIntelRace([
      { id: "target", commitment: "target", raceDate: "2026-07-05" },
      registered("later", "2026-07-12"),
      registered("nearest", "2026-07-08"),
    ], new Date("2026-07-02T10:00:00"));
    expect(race.id).toBe("nearest");
  });

  it("stays hidden outside the fourteen-day window", () => {
    expect(buildRaceDayIntelFeed({ races: [registered("r1", "2026-08-01")], now: new Date("2026-07-02") }))
      .toMatchObject({ active: false, reason: "outside_window" });
  });

  it("emits strategy lock intelligence from D-9 through D-5", () => {
    const feed = buildRaceDayIntelFeed({
      races: [registered("r1", "2026-07-09", { intelligenceSummary: { finishProbability: 72, cutoffSafetyMargin: 2.5 } })],
      now: new Date("2026-07-02"),
    });
    expect(feed).toMatchObject({ active: true, daysToRace: 7, phase: "strategy_lock" });
    expect(feed.signals).toContainEqual(expect.objectContaining({ id: "strategy_lock" }));
  });

  it("prioritizes critical race updates and readiness risk", () => {
    const feed = buildRaceDayIntelFeed({
      races: [registered("r1", "2026-07-04", {
        publicationRequiresAcknowledgement: true,
        intelligenceSummary: { finishProbability: 42 },
      })],
      now: new Date("2026-07-02"),
    });
    expect(feed.signals.slice(0, 2).map(signal => signal.id)).toEqual(["race_update", "readiness_risk"]);
  });
});
