import { describe, expect, it } from "vitest";
import { buildCampaignIntelligence, normalizeCampaignRace } from "./raceCampaignFlow";

const userRace = {
  id: "campaign-1",
  eventId: "event-1",
  editionId: "edition-2027",
  raceId: "race-100",
  status: "target",
  raceDate: new Date("2027-03-20T00:00:00Z"),
  _snapshot: { name: "Trail 100", distanceKm: 100, elevationGain: 5000, terrainType: "technical" },
};

describe("race campaign flow", () => {
  it("lets the latest published registry revision win over the captured compatibility snapshot", () => {
    const race = normalizeCampaignRace(userRace, { distanceKm: 102, elevationGain: 6100, revision: 4 });
    expect(race).toMatchObject({ distanceKm: 102, elevationGain: 6100, revision: 4 });
  });

  it("builds versioned race and athlete artifacts with separate ownership", () => {
    const artifact = buildCampaignIntelligence({
      userRace,
      registryRace: {
        name: "Trail 100",
        distanceKm: 100,
        elevationGain: 6000,
        terrainType: "technical",
        totalCutoffHrs: 30,
        startDate: "2027-03-20",
        startTime: "05:00",
        publicationStage: "race_book_published",
        revision: 3,
        mandatoryGear: Array.from({ length: 12 }, (_, i) => `gear-${i}`),
      },
      checkpoints: [
        { code: "CP1", distanceFromStartKm: 50, cutoffArrivalDatetime: "2027-03-20T17:00:00" },
      ],
      profile: {
        _features: { adaptationCapacityScore: 60, fatigueTolerance: 55, experienceWeightFactor: 0.3 },
        experience: { completedTrailRaces: 1, longestCompletedKm: 30 },
      },
      weeklyFeatures: { overallWeeklyReadiness: 65, longRunReadinessScore: 50, weeklyLoadDensity: 55 },
      now: new Date("2026-07-01T00:00:00Z"),
    });

    expect(artifact.source.registryRevision).toBe(3);
    expect(artifact.raceAnalysis.score).toBeGreaterThan(0);
    expect(artifact.readiness.outputs.finishProbabilityScore).toBeGreaterThan(0);
    expect(artifact.campaign.lifecycle.phase).toBe("preparation");
    expect(artifact.raceAnalysis).not.toHaveProperty("athleteFeatures");
  });
});

