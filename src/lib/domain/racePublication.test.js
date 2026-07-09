import { describe, expect, it } from "vitest";
import {
  buildRacePublication,
  computeRaceDataCompleteness,
  diffRacePublications,
  inferRacePublicationStage,
} from "./racePublication";

const announcedRace = { name: "ZenX Trail 100", distanceKm: 100, startDate: "2027-03-20" };

describe("progressive race publication", () => {
  it("keeps an early announcement provisional", () => {
    const completeness = computeRaceDataCompleteness(announcedRace, []);
    expect(inferRacePublicationStage(announcedRace, completeness)).toBe("announced");
    expect(completeness.course).toBeLessThan(60);
  });

  it("promotes evidence-rich data to race book stage", () => {
    const race = {
      ...announcedRace,
      startTime: "05:00",
      elevationGain: 6200,
      terrainType: "technical",
      gpxUrl: "https://example.test/course.gpx",
      altitudeMaxM: 2800,
      totalCutoffHrs: 30,
      mandatoryGear: [],
      recommendedGear: [],
    };
    const checkpoints = [{ distanceFromStartKm: 50, cutoffArrivalDatetime: "2027-03-20T17:00:00" }];
    expect(buildRacePublication({ race, checkpoints }).publicationStage).toBe("race_book_published");
  });

  it("marks cutoff and gear changes as requiring acknowledgement", () => {
    const previous = buildRacePublication({ race: { ...announcedRace, totalCutoffHrs: 32, mandatoryGear: [] } });
    const next = buildRacePublication({ race: { ...announcedRace, totalCutoffHrs: 30, mandatoryGear: ["jacket"] }, revision: 2 });
    expect(diffRacePublications(previous, next)).toMatchObject({
      requiresAcknowledgement: true,
      criticalFields: expect.arrayContaining(["totalCutoffHrs", "mandatoryGear"]),
    });
  });
});

