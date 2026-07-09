import { describe, expect, it } from "vitest";
import { buildCheckpointScenario, buildRaceDayCheckin, buildRaceDayCheckinCorrection } from "./raceDayExecutionEngine";

const bundle = {
  uid: "u1", raceId: "r1",
  race: { raceDate: "2026-07-05", startTime: "06:00" },
  checkpoints: [{ cpLabel: "CP1", kmMark: 25, cotHrsFromStart: 5 }],
  prediction: { perCpCutoffStatus: [{ cpLabel: "CP1", estimatedTimeAtCpHrs: 4, cotHrsFromStart: 5 }] },
};

describe("race-day checkpoint execution", () => {
  it("classifies an athlete ahead of ETA", () => {
    expect(buildRaceDayCheckin({ bundle, cpLabel: "CP1", checkedAt: new Date("2026-07-05T09:30:00") }))
      .toMatchObject({ elapsedHours: 3.5, deltaToEtaHours: 0.5, cutoffMarginHours: 1.5, status: "ahead", syncStatus: "pending" });
  });

  it("surfaces cutoff risk when arrival is after COT", () => {
    expect(buildRaceDayCheckin({ bundle, cpLabel: "CP1", checkedAt: new Date("2026-07-05T11:30:00") }).status).toBe("cutoff_risk");
  });

  it("builds an actionable scenario for the next checkpoint", () => {
    const extended = {
      ...bundle,
      checkpoints: [...bundle.checkpoints, { cpLabel:"CP2", kmMark:50, cotHrsFromStart:9 }],
      prediction: { perCpCutoffStatus: [
        ...bundle.prediction.perCpCutoffStatus,
        { cpLabel:"CP2", estimatedTimeAtCpHrs:8.5, cotHrsFromStart:9, marginHrs:0.5 },
      ] },
    };
    const checkin = buildRaceDayCheckin({ bundle:extended, cpLabel:"CP1", checkedAt:new Date("2026-07-05T10:15:00") });
    expect(buildCheckpointScenario({ bundle:extended, checkins:[checkin] })).toMatchObject({ nextCp:"CP2", status:"critical", action:"controlled_push" });
  });

  it("creates an append-only correction that references the original", () => {
    const original = buildRaceDayCheckin({ bundle, cpLabel:"CP1", checkedAt:new Date("2026-07-05T09:30:00") });
    expect(buildRaceDayCheckinCorrection({ bundle, originalCheckin:original, correctedAt:new Date("2026-07-05T09:45:00") }))
      .toMatchObject({ version:"race_day_checkin_correction_v1", originalCheckinId:original.id, elapsedHours:3.75, syncStatus:"pending" });
  });
});
