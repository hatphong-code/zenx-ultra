import { describe, expect, it } from "vitest";
import { rankRaceEntries, scoreRaceEntry } from "./raceEntryIntelligenceEngine";

describe("race entry intelligence", () => {
  it("labels recommendations low-confidence while APF is collecting", () => {
    expect(scoreRaceEntry({ race:{ distanceKm:50 }, apfAssessment:{ status:"collecting", score:30 } }))
      .toMatchObject({ confidence:"low", reasons:expect.arrayContaining(["apf_low_confidence"]) });
  });

  it("penalizes a large distance jump and short preparation window", () => {
    const result = scoreRaceEntry({
      race:{ distanceKm:160, elevationGain:8000, startDate:"2026-08-01" },
      apfAssessment:{ status:"active", score:50 }, experience:{ longestCompletedKm:50 }, now:new Date("2026-07-02"),
    });
    expect(result.fit).toBe("not_recommended");
    expect(result.reasons).toEqual(expect.arrayContaining(["large_distance_step", "short_preparation_window"]));
  });

  it("ranks the best fit first", () => {
    const ranked = rankRaceEntries([{ id:"100", distanceKm:100 }, { id:"50", distanceKm:50 }], { apfAssessment:{ status:"active", score:55 }, experience:{ longestCompletedKm:50 } });
    expect(ranked[0].race.id).toBe("50");
  });
});
