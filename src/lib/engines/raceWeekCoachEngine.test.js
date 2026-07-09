import { describe, expect, it } from "vitest";
import { buildRaceWeekCoachMode, raceWeekCoachPrompts, resolveRaceWeekRace } from "./raceWeekCoachEngine";

const now = new Date("2026-07-03T09:00:00+07:00");

describe("race week coach mode", () => {
  it("activates only for the nearest registered race inside seven days", () => {
    const races = [
      { id:"target", status:"target", raceDate:"2026-07-04T06:00:00+07:00" },
      { id:"later", status:"registered", raceDate:"2026-07-10T06:00:00+07:00" },
      { id:"nearest", status:"registered", raceDate:"2026-07-06T06:00:00+07:00" },
    ];
    expect(resolveRaceWeekRace(races, now)?.race.id).toBe("nearest");
    expect(buildRaceWeekCoachMode({ races, now })).toMatchObject({ active:true, raceId:"nearest", daysUntil:3, phase:"final_checks" });
  });

  it("keeps canonical plan and intensity guardrails locked", () => {
    const mode = buildRaceWeekCoachMode({
      races:[{ id:"race", commitment:"registered", raceDate:"2026-07-04T06:00:00+07:00" }],
      activePlan:{ planItems:[{}] },
      now,
    });
    expect(mode.guardrails).toEqual(expect.objectContaining({ buildFitness:false, rewriteCanonicalPlan:false, addUnplannedIntensity:false, athleteHealthOverride:true }));
    expect(mode.planAvailable).toBe(true);
    expect(raceWeekCoachPrompts(mode, "vi")).toHaveLength(3);
  });

  it("stays inactive outside the race-week window", () => {
    expect(buildRaceWeekCoachMode({ races:[{ status:"registered", raceDate:"2026-07-20" }], now })).toMatchObject({ active:false, reason:"outside_window" });
  });
});
