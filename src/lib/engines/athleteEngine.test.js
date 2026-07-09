import { describe, expect, it } from "vitest";
import { computeAthleteFeatures } from "./athleteEngine";
import { buildFuelingAthleteInput, buildProfileCompleteness, normalizeAthleteProfileV2 } from "./profileFeatureAdapter";

describe("computeAthleteFeatures", () => {
  it("keeps legacy profile compatibility", () => {
    const features = computeAthleteFeatures({
      physiology: { height: 170, weight: 65, age: 35, sex: "male" },
      experience: { level: "intermediate", trainingAge: 4, ultraCount: 2, longestRace: 70 },
      footMorphology: { footWidth: "standard", archType: "neutral", pronation: "neutral" },
      gutProfile: { gelTolerance: "moderate", liquidCarbsOk: true, realFoodRaceOk: true },
    });

    expect(features.adaptationCapacityScore).toBeGreaterThan(0);
    expect(features.fatigueTolerance).toBeGreaterThan(0);
    expect(features.weightKg).toBe(65);
    expect(features.experienceLevel).toBe("intermediate");
    expect(features.gutProfile).toMatchObject({
      gelTolerance: "moderate",
      sensitivity: "normal",
    });
  });

  it("uses effective experience without overwriting declared profile semantics", () => {
    const features = computeAthleteFeatures({
      physiology: { height: 170, weight: 65 },
      experienceDeclared: { level: "advanced", trainingAge: 8, ultraCount: 5, longestRace: 100 },
      experienceEffective: { level: "intermediate", trainingAge: 4, ultraCount: 2, longestRace: 50 },
    });

    expect(features.profileV2.effectiveExperience).toMatchObject({
      level: "intermediate",
      trainingAge: 4,
      ultraCount: 2,
    });
    expect(features.experienceWeightFactor).toBeLessThan(0.7);
  });

  it("raises injury sensitivity from v2 injury profile", () => {
    const healthy = computeAthleteFeatures({
      experience: { level: "advanced", trainingAge: 6, ultraCount: 4 },
      injuryProfile: { currentStatus: "healthy", sensitivity: "low", watchAreas: [] },
    });
    const injured = computeAthleteFeatures({
      experience: { level: "advanced", trainingAge: 6, ultraCount: 4 },
      injuryProfile: { currentStatus: "injured", sensitivity: "high", watchAreas: ["knee", "achilles"] },
    });

    expect(injured.injuryRiskSensitivity).toBeGreaterThan(healthy.injuryRiskSensitivity);
    expect(injured.profileV2.injuryProfile.watchAreas).toEqual(["knee", "achilles"]);
  });

  it("passes gut issues and strength/availability context through features", () => {
    const features = computeAthleteFeatures({
      experience: { level: "intermediate", trainingAge: 3, ultraCount: 1 },
      availability: { maxSessionsPerWeek: 3, maxWeekdayDurationMin: 45, unavailableDays: ["mon"] },
      strengthProfile: { strengthAccess: "gym", priorityFocus: ["core", "calves"], targetSessionsPerWeek: 2 },
      gutProfile: { gelTolerance: "low", gutIssues: ["nausea"], primaryFuelType: "mixed" },
    });

    expect(features.gutProfile.sensitivity).toBe("moderate");
    expect(features.profileV2.availability.maxSessionsPerWeek).toBe(3);
    expect(features.profileV2.strengthProfile.priorityFocus).toEqual(["core", "calves"]);
    expect(features.profileCompleteness.missing).toContain("foot_gear");
  });

  it("normalizes profile v2 into stable engine input", () => {
    const profile = {
      physiology: { weight: 72, height: 174, age: 39 },
      experienceDeclared: { level: "beginner", trainingAge: 1, ultraCount: 0 },
      experienceEffective: { level: "advanced", trainingAge: 7, ultraCount: 4, longestRace: 100 },
      availability: { maxSessionsPerWeek: "5", unavailableDays: ["mon"] },
      gutProfile: { gelTolerance: "low", gutIssues: ["nausea"] },
    };

    const normalized = normalizeAthleteProfileV2(profile);
    expect(normalized.weightKg).toBe(72);
    expect(normalized.experience.level).toBe("advanced");
    expect(normalized.availability.maxSessionsPerWeek).toBe(5);
    expect(normalized.gutProfile.sensitivity).toBe("moderate");

    const fuelingInput = buildFuelingAthleteInput(profile, { fuelingFrequencyMin: 40 });
    expect(fuelingInput).toMatchObject({ weight: 72, ultraCount: 4, fuelingFrequencyMin: 40 });
  });

  it("reports profile completeness for engine confidence guards", () => {
    const completeness = buildProfileCompleteness({
      physiology: { height: 170, weight: 65, age: 35 },
      experienceEffective: { level: "intermediate", trainingAge: 4 },
      availability: { maxSessionsPerWeek: 5 },
      injuryProfile: { currentStatus: "healthy" },
    });

    expect(completeness.score).toBeGreaterThan(50);
    expect(completeness.complete).toContain("availability");
    expect(completeness.missing).toContain("fueling_gut");
  });
});
