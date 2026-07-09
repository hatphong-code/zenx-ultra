import { describe, expect, it } from "vitest";
import { buildRaceCampaignBackfillPatch } from "./raceMigration";

describe("race campaign migration", () => {
  it("backfills lifecycle and preserves legacy intelligence as a read projection", () => {
    const patch = buildRaceCampaignBackfillPatch({
      status: "target",
      raceDate: "2026-12-01",
      structure: { distanceKm: 100 },
      _rsi: { raceSeverityIndex: 76 },
      _prediction: { finishProbabilityScore: 63 },
    }, { experience: { completedTrailRaces: 2, longestCompletedKm: 50 } }, new Date("2026-07-01"));

    expect(patch.commitment).toBe("target");
    expect(patch.lifecycle.phase).toBe("training");
    expect(patch.intelligenceSummary).toMatchObject({ rsi: 76, finishProbability: 63 });
    expect(patch.migration.requiresFreshAssessment).toBe(true);
  });
});

