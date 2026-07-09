import { describe, expect, it } from "vitest";
import { buildRaceDistanceChange } from "./raceDistanceChangeEngine";

describe("race distance change", () => {
  it("creates an impact event without discarding completed work", () => {
    const event = buildRaceDistanceChange({
      raceId:"r1",
      previous:{ structure:{ distanceKm:50, verticalGainM:2500 }, raceId:"50k" },
      next:{ structure:{ distanceKm:100, verticalGainM:5000 }, raceId:"100k" },
    });
    expect(event.changedFields).toContain("distanceKm");
    expect(event.impactedDomains).toContain("coach_plan");
    expect(event.continuity.preserveCompletedTraining).toBe(true);
  });

  it("returns null when the race variant is unchanged", () => {
    expect(buildRaceDistanceChange({ previous:{ distanceKm:50 }, next:{ distanceKm:50 } })).toBeNull();
  });
});
