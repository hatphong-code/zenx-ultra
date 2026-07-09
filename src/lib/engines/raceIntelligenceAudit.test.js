import { describe, expect, it } from "vitest";
import { computeRSI } from "./raceEngine";
import { computePrediction } from "./predictionEngine";
import { computeChecklist } from "./checklistEngine";

describe("race intelligence audit contracts", () => {
  it("treats exposed wind as more stressful than sheltered wind", () => {
    const course = { distanceKm:50, verticalGainM:2000, totalCutoffHrs:15 };
    const exposed = computeRSI(course, { maxTempCelsius:30, humidityPercent:75, windExposure:"exposed" });
    const sheltered = computeRSI(course, { maxTempCelsius:30, humidityPercent:75, windExposure:"sheltered" });
    expect(exposed.thermalStressIndex).toBeGreaterThan(sheltered.thermalStressIndex);
    expect(exposed.evidence.hasOfficialCutoff).toBe(true);
  });

  it("keeps prediction uncertainty explicit when evidence is absent", () => {
    const prediction = computePrediction({}, {}, {}, {});
    expect(prediction.status).toBe("insufficient_data");
    expect(prediction.missingEvidence).toContain("athlete_profile");
    expect(prediction.estimatedFinishRangeHrs).toHaveLength(2);
  });

  it("does not claim official checklist readiness without official gear", () => {
    const checklist = computeChecklist({ raceData:{ distanceKm:50 } });
    expect(checklist.status).not.toBe("official_ready");
    expect(checklist.missingEvidence).toContain("official_mandatory_gear");
  });
});
