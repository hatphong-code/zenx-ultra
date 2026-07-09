import { describe, expect, it } from "vitest";
import { computeRaceAnalysis } from "./raceAnalysisEngine";
import { computeReadinessAssessment } from "./readinessAssessmentEngine";

describe("intrinsic race analysis", () => {
  it("labels incomplete organizer data as provisional with a range", () => {
    const analysis = computeRaceAnalysis({ race: { name: "Future Trail", distanceKm: 100 } });
    expect(analysis.status).toBe("provisional");
    expect(analysis.estimatedRange[0]).toBeLessThan(analysis.estimatedRange[1]);
    expect(analysis.missingDrivers).toContain("official_cutoff");
  });

  it("does not change intrinsic RSI with athlete inputs because none are accepted", () => {
    const input = { race: { name: "Trail 50", distanceKm: 50, elevationGain: 3000, terrainType: "technical" } };
    expect(computeRaceAnalysis(input).score).toBe(computeRaceAnalysis({ ...input, athleteFeatures: { adaptationCapacityScore: 100 } }).score);
  });
});

describe("readiness assessment", () => {
  it("combines the shared analysis with athlete and training evidence", () => {
    const race = { name: "Trail 50", distanceKm: 50, elevationGain: 3000, terrainType: "technical" };
    const raceAnalysis = computeRaceAnalysis({ race });
    const assessment = computeReadinessAssessment({
      race,
      raceAnalysis,
      athleteExperience: { completedTrailRaces: 1, longestCompletedKm: 25 },
      athleteFeatures: { adaptationCapacityScore: 65, fatigueTolerance: 60, experienceWeightFactor: 0.4 },
      weeklyFeatures: { overallWeeklyReadiness: 70, longRunReadinessScore: 60, weeklyLoadDensity: 55 },
      daysToRace: 120,
    });
    expect(assessment.outputs.finishProbabilityScore).toBeGreaterThan(0);
    expect(assessment.experienceGap).toBeGreaterThan(0);
    expect(assessment.confidence).toBeLessThanOrEqual(raceAnalysis.confidence);
  });
});

