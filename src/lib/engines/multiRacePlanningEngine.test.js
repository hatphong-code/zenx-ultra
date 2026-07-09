import { describe, expect, it } from "vitest";
import { buildRacePlanningCalendar } from "./multiRacePlanningEngine";

const race = (id, status, date, km) => ({ id, status, raceDate: date, structure: { distanceKm: km } });

describe("multi-race planning calendar", () => {
  it("gives prescription authority only to primary and keeps Targets advisory", () => {
    const primary = race("r1", "registered", "2026-08-01", 100);
    const calendar = buildRacePlanningCalendar({
      races: [race("target", "target", "2026-07-15", 50), race("r2", "registered", "2026-10-01", 100), primary],
      primaryRace: primary,
      now: new Date("2026-07-01"),
    });
    expect(calendar.primary).toMatchObject({ id: "r1", trainingAuthority: "prescription" });
    expect(calendar.secondaryRegistered[0]).toMatchObject({ id: "r2", trainingAuthority: "constraint" });
    expect(calendar.advisoryTargets[0]).toMatchObject({ id: "target", trainingAuthority: "none" });
  });

  it("prevents a duplicate peak when registered races are too close", () => {
    const first = race("r1", "registered", "2026-08-01", 100);
    const calendar = buildRacePlanningCalendar({
      races: [first, race("r2", "registered", "2026-08-15", 80)],
      primaryRace: first,
      now: new Date("2026-07-01"),
    });
    expect(calendar.nextConstraint).toMatchObject({
      mode: "recovery_only",
      risk: "high",
      duplicatePeakAllowed: false,
      prescription: "no_second_peak",
    });
  });

  it("allows a new peak only after a full recovery and rebuild window", () => {
    const first = race("r1", "registered", "2026-08-01", 50);
    const calendar = buildRacePlanningCalendar({
      races: [first, race("r2", "registered", "2027-01-15", 100)],
      primaryRace: first,
      now: new Date("2026-07-01"),
    });
    expect(calendar.nextConstraint).toMatchObject({ mode: "full_rebuild", duplicatePeakAllowed: true });
  });
});
