import { describe, expect, it } from "vitest";
import { buildHomeActions, selectUpcomingRace } from "./homeActionEngine";

const now = new Date("2026-06-29T08:00:00+07:00");

describe("Home contextual actions", () => {
  it("offers logging only for unmatched support work scheduled today", () => {
    const actions = buildHomeActions({
      now,
      currentWeekId: "2026-W27",
      adherence: { dayResults: [
        { workoutId: "run", day: "mon", type: "easy", status: "today" },
        { workoutId: "core", day: "mon", type: "strength", status: "today", targetDurationMin: 40, focus: "core_stability" },
        { workoutId: "cross", day: "mon", type: "crosstrain", status: "done", targetDurationMin: 30 },
      ] },
    });

    expect(actions.supportActions).toEqual([expect.objectContaining({
      workoutId: "core",
      planType: "strength",
      durationMin: 40,
      date: "2026-06-29",
    })]);
  });

  it("prefers an RSI refresh when the nearest race RSI is stale", () => {
    const actions = buildHomeActions({
      now,
      currentWeekId: "2026-W27",
      races: [{
        id: "race-1",
        name: "VMM 100",
        raceDate: new Date("2026-08-15T00:00:00+07:00"),
        status: "registered",
        _rsi: { raceSeverityIndex: 72 },
        _staleFlags: { rsi: true },
      }],
    });

    expect(actions.nextActions[0]).toMatchObject({ kind: "race_rsi", raceId: "race-1", raceName: "VMM 100", rsi: 72 });
  });

  it("offers the live prediction for a ready race inside twelve weeks", () => {
    const actions = buildHomeActions({
      now,
      currentWeekId: "2026-W27",
      races: [{
        id: "race-1",
        name: "VMM 100",
        raceDate: new Date("2026-08-15T00:00:00+07:00"),
        status: "target",
        _rsi: { raceSeverityIndex: 72 },
      }],
    });

    expect(actions.nextActions[0]).toMatchObject({ kind: "race_prediction", raceId: "race-1", rsi: 72 });
  });

  it("ignores races outside the twelve-week horizon", () => {
    expect(selectUpcomingRace([{ raceDate: new Date("2026-12-01"), status: "target" }], now)).toBeNull();
  });

  it("creates a recovery-focused coach prompt at low readiness", () => {
    const actions = buildHomeActions({ now, currentWeekId: "2026-W27", homeReadiness: 43 });
    expect(actions.nextActions.at(-1)).toEqual({ kind: "coach_recovery", currentWeekId: "2026-W27" });
  });
});
