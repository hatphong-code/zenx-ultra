import { describe, expect, it } from "vitest";
import {
  calculatePrepLeadDays,
  computeExperienceGap,
  deriveRaceCampaignLifecycle,
  deriveTrailExperience,
  getRacePlanningStatus,
  resolvePrimaryRace,
  resolvePlanningRace,
  orderPreRaceCampaigns,
} from "./raceCampaign";

describe("race campaign domain", () => {
  it("derives experience from completed races and longest distance", () => {
    expect(deriveTrailExperience({ completedTrailRaces: 0, longestCompletedKm: 0 }).tier).toBe("interested");
    expect(deriveTrailExperience({ completedTrailRaces: 4, longestCompletedKm: 55 }).tier).toBe("developing");
    expect(computeExperienceGap({ completedTrailRaces: 0 }, { distanceKm: 100 })).toBe(100);
  });

  it("opens preparation earlier for a severe first 100 miler", () => {
    const beginner = calculatePrepLeadDays({
      race: { distanceKm: 160 },
      raceAnalysis: { score: 88 },
      athleteExperience: { completedTrailRaces: 0, longestCompletedKm: 0 },
      mandatoryGearCount: 15,
    });
    const veteran = calculatePrepLeadDays({
      race: { distanceKm: 50 },
      raceAnalysis: { score: 55 },
      athleteExperience: { completedTrailRaces: 20, longestCompletedKm: 170 },
    });
    expect(beginner).toBeGreaterThan(veteran);
    expect(beginner).toBeLessThanOrEqual(90);
  });

  it("uses publication evidence as a preparation trigger", () => {
    expect(deriveRaceCampaignLifecycle({
      commitment: "registered",
      raceDate: "2026-10-01",
      now: new Date("2026-07-01"),
      publicationStage: "race_book_published",
      prepLeadDays: 30,
    }).phase).toBe("preparation");
  });

  it("resolves one shared primary race rule", () => {
    const races = [
      { id: "target", status: "target", raceDate: "2026-08-01" },
      { id: "registered", status: "registered", raceDate: "2026-09-01" },
    ];
    expect(resolvePrimaryRace(races, new Date("2026-07-01")).id).toBe("registered");
  });

  it("orders every registered race before targets, nearest first within status", () => {
    const races = [
      { id:"t1", status:"target", raceDate:"2026-08-01" },
      { id:"r2", status:"registered", raceDate:"2026-10-01" },
      { id:"r1", status:"registered", raceDate:"2026-09-01" },
      { id:"t2", status:"target", raceDate:"2026-07-15" },
    ];
    expect(orderPreRaceCampaigns(races, { now:new Date("2026-07-01") }).map(r => r.id)).toEqual(["r1","r2","t2","t1"]);
  });

  it("requires target confirmation only when no registered race exists", () => {
    const races = [
      { id:"near", status:"target", raceDate:"2026-08-01" },
      { id:"focus", status:"target", raceDate:"2026-10-01" },
    ];
    expect(resolvePlanningRace(races, { now:new Date("2026-07-01") })).toMatchObject({ race:{id:"near"}, needsConfirmation:true });
    expect(resolvePlanningRace(races, { now:new Date("2026-07-01"), focusRaceId:"focus" })).toMatchObject({ race:{id:"focus"}, needsConfirmation:false });
  });

  it("lets registered priority override a previously confirmed target", () => {
    const races = [
      { id:"old-focus", status:"target", raceDate:"2026-07-15" },
      { id:"registered", status:"registered", raceDate:"2026-09-01" },
    ];
    expect(resolvePlanningRace(races, { now:new Date("2026-07-03T15:00:00+07:00"), focusRaceId:"old-focus" }))
      .toMatchObject({ race:{ id:"registered" }, source:"registered_priority", needsConfirmation:false });
  });

  it("treats current status as authoritative over legacy commitment", () => {
    const races = [
      { id:"legacy-registered", status:"registered", commitment:"target", raceDate:"2026-09-01" },
      { id:"confirmed-target", status:"target", commitment:"target", raceDate:"2026-08-01" },
    ];
    expect(getRacePlanningStatus(races[0])).toBe("registered");
    expect(resolvePlanningRace(races, { now:new Date("2026-07-01"), focusRaceId:"confirmed-target" }))
      .toMatchObject({ race:{ id:"legacy-registered" }, source:"registered_priority", needsConfirmation:false });
  });

  it("keeps a registered race eligible throughout race day", () => {
    const resolution = resolvePlanningRace([
      { id:"race-today", status:"registered", raceDate:"2026-07-03T00:00:00+07:00" },
      { id:"future-target", status:"target", raceDate:"2026-08-01T00:00:00+07:00" },
    ], { now:new Date("2026-07-03T15:00:00+07:00") });
    expect(resolution).toMatchObject({ race:{ id:"race-today" }, needsConfirmation:false });
  });

  it("excludes Finished races from pre-race planning", () => {
    const resolution = resolvePlanningRace([
      { id:"finished", status:"finished", commitment:"registered", raceDate:"2026-07-03" },
      { id:"next-target", status:"target", raceDate:"2026-08-01" },
    ], { now:new Date("2026-07-03") });
    expect(resolution).toMatchObject({ race:{ id:"next-target" }, needsConfirmation:true });
  });
});
