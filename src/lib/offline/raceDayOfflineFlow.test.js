import { describe, expect, it } from "vitest";
import { buildOfflineRaceBundle, assessOfflineRaceBundle } from "./raceBundle";
import { buildCheckpointScenario, buildRaceDayCheckin, buildRaceDayCheckinCorrection } from "../engines/raceDayExecutionEngine";

describe("offline race-day workflow", () => {
  it("builds, executes and corrects a versioned bundle without network state", () => {
    const race = { id:"r1", registryRevision:2, name:"Test Ultra", raceDate:"2026-07-05", startTime:"06:00", structure:{ distanceKm:50 } };
    const bundle = buildOfflineRaceBundle({
      uid:"u1", race,
      checkpoints:[{ cpLabel:"CP1", kmMark:20, cotHrsFromStart:5 }, { cpLabel:"CP2", kmMark:40, cotHrsFromStart:9 }],
      prediction:{ perCpCutoffStatus:[
        { cpLabel:"CP1", estimatedTimeAtCpHrs:4, cotHrsFromStart:5 },
        { cpLabel:"CP2", estimatedTimeAtCpHrs:8, cotHrsFromStart:9 },
      ] },
      savedAt:new Date("2026-07-05T00:00:00"),
    });
    expect(assessOfflineRaceBundle(bundle, race, new Date("2026-07-05T01:00:00")).bundleRevision).toBe("2:1");
    const original = buildRaceDayCheckin({ bundle, cpLabel:"CP1", checkedAt:new Date("2026-07-05T10:30:00") });
    expect(buildCheckpointScenario({ bundle, checkins:[original] }).nextCp).toBe("CP2");
    const correction = buildRaceDayCheckinCorrection({ bundle, originalCheckin:original, correctedAt:new Date("2026-07-05T10:00:00") });
    expect(correction.originalCheckinId).toBe(original.id);
    expect(buildCheckpointScenario({ bundle, checkins:[correction] })).toMatchObject({ nextCp:"CP2", status:"watch" });
  });
});
