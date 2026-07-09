import { describe, expect, it } from "vitest";
import { computeApfAssessment } from "./apfEngine";

const weeks = Array.from({ length:4 }, (_, index) => ({ weekId:`w${index}`, totalDistance:55, totalVertical:1400, longestRunKm:24, sessionCount:4 }));

describe("APF engine", () => {
  it("remains collecting without a road aerobic anchor", () => {
    const result = computeApfAssessment({ weeklySignals:weeks, sessions:[{ activityType:"trail_run", terrainType:"trail", distanceKm:25, movingTimeSec:10000 }] });
    expect(result).toMatchObject({ status:"collecting", dataFreshness:{ confidence:"low" } });
    expect(result.missingEvidence).toContain("road_long_run_anchor");
  });

  it("activates after four weeks and one road long run", () => {
    const result = computeApfAssessment({ weeklySignals:weeks, sessions:[{ activityType:"run", terrainType:"road", distanceKm:21, movingTimeSec:7200 }] });
    expect(result.status).toBe("active");
    expect(result.evidence).toMatchObject({ completedWeeks:4, roadLongRuns:1 });
    expect(["beginner","intermediate","advanced","expert","elite"]).toContain(result.tier);
  });

  it("preserves the last active assessment when evidence drops below threshold", () => {
    const previous = { status:"active", score:68, tier:"advanced", subScores:{ endurance:70 } };
    expect(computeApfAssessment({ previous, weeklySignals:[], sessions:[] })).toMatchObject({ status:"stale_cache", score:68, tier:"advanced", dataFreshness:{ cached:true } });
  });
});
