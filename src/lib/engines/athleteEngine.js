// ZenX Ultra — Athlete Profile Engine v1.0
import { clamp } from "../utils";
import { buildProfileCompleteness, normalizeAthleteProfileV2 } from "./profileFeatureAdapter";

export function computeAthleteFeatures(profile = {}) {
  const normalized = normalizeAthleteProfileV2(profile);
  const completeness = buildProfileCompleteness(profile);
  const phy = normalized.physiology;
  const exp = normalized.experience;
  const fm  = normalized.footMorphology;
  const inj = profile.injuries       ?? [];
  const gut = normalized.gutProfile;
  const injuryProfile = normalized.injuryProfile;
  const availability = normalized.availability;
  const strengthProfile = normalized.strengthProfile;

  const h        = (phy.height ?? 170) / 100;
  const bmi      = (phy.weight ?? 65) / (h * h);
  const bmiScore = bmi >= 18 && bmi <= 26 ? 100 : bmi < 18 ? 60 : Math.max(40, 100 - (bmi - 26) * 5);

  const lvlMap   = { beginner: 0, intermediate: 20, advanced: 40, elite: 60 };
  const availabilityPenalty = availability.maxSessionsPerWeek
    ? availability.maxSessionsPerWeek <= 3 ? 8 : availability.maxSessionsPerWeek <= 4 ? 3 : 0
    : 0;
  const strengthBonus = strengthProfile.strengthAccess && strengthProfile.strengthAccess !== "none"
    ? Math.min(6, (strengthProfile.targetSessionsPerWeek ?? 0) * 2)
    : 0;
  const expScore = clamp((exp.trainingAge ?? 1) * 10 + (exp.ultraCount ?? 0) * 5 + (lvlMap[exp.level] ?? 0));

  const adaptationCapacityScore = clamp(Math.round(bmiScore * 0.3 + expScore * 0.7 + strengthBonus - availabilityPenalty));

  const lvlFatigueMap = { beginner: 0, intermediate: 15, advanced: 30, elite: 45 };
  const availabilityFatiguePenalty = availability.maxWeekdayDurationMin && availability.maxWeekdayDurationMin < 60 ? 4 : 0;
  const fatigueTolerance = clamp(30 + (exp.ultraCount ?? 0) * 4 + (lvlFatigueMap[exp.level ?? "beginner"] ?? 0) + strengthBonus - availabilityFatiguePenalty);

  const experienceWeightFactor = parseFloat(
    Math.min(1, (exp.trainingAge ?? 1) / 10 * 0.4 + Math.min(1, (exp.ultraCount ?? 0) / 10) * 0.6).toFixed(2)
  );

  const lvlInjMap  = { beginner: 30, intermediate: 20, advanced: 10, elite: 5 };
  const activeInj  = inj.filter(i => !i.recoveredAt).length;
  const injuryStatusRisk = {
    healthy: 0,
    minor_issue: 18,
    injured: 35,
    ill: 28,
  }[injuryProfile.currentStatus] ?? 0;
  const injurySensitivityRisk = {
    low: -6,
    normal: 0,
    high: 14,
  }[injuryProfile.sensitivity] ?? 0;
  const watchAreaRisk = Array.isArray(injuryProfile.watchAreas) ? Math.min(12, injuryProfile.watchAreas.length * 3) : 0;
  const injuryRiskSensitivity = clamp(activeInj * 25 + (lvlInjMap[exp.level ?? "beginner"] ?? 30) + injuryStatusRisk + injurySensitivityRisk + watchAreaRisk);

  const bodyMassImpactMultiplier = parseFloat(((phy.weight ?? 70) / 70).toFixed(2));

  const widthScore = { narrow: 85, standard: 100, wide: 75, "extra-wide": 60 }[fm.footWidth ?? "standard"] ?? 85;
  const archBonus  = { neutral: 10, flat: -5, high: 0 }[fm.archType ?? "neutral"] ?? 5;
  const footMorphologyFitIndex = clamp(widthScore + archBonus);

  // ── Gut Profile passthrough (used by fuelingEngine) ─────────────────────────
  const gutProfile = {
    gelTolerance:    gut.gelTolerance    ?? null,   // "none"|"low"|"moderate"|"high"
    realFoodRaceOk:  gut.realFoodRaceOk  ?? true,
    preferredSplit:  gut.preferredSplit  ?? null,   // % gel, null = not set
    liquidCarbsOk:   gut.liquidCarbsOk   ?? true,
    primaryFuelType: gut.primaryFuelType ?? null,   // "gel"|"real_food"|"liquid"|"mixed"
    gutIssues:       Array.isArray(gut.gutIssues) ? gut.gutIssues : [],
    sensitivity:     gut.sensitivity ?? inferGutSensitivity(gut),
  };

  return {
    adaptationCapacityScore:  Math.round(adaptationCapacityScore),
    fatigueTolerance:         Math.round(fatigueTolerance),
    experienceWeightFactor,
    injuryRiskSensitivity:    Math.round(injuryRiskSensitivity),
    bodyMassImpactMultiplier,
    weightKg: normalized.weightKg,
    experienceLevel: exp.level ?? "beginner",
    footMorphologyFitIndex:   Math.round(footMorphologyFitIndex),
    gutProfile,
    profileCompleteness: completeness,
    profileV2: {
      schemaVersion: normalized.schemaVersion,
      effectiveExperience: {
        level: exp.level ?? null,
        trainingAge: exp.trainingAge ?? null,
        ultraCount: exp.ultraCount ?? null,
        longestRace: exp.longestRace ?? null,
      },
      availability: {
        maxSessionsPerWeek: availability.maxSessionsPerWeek ?? null,
        maxWeekdayDurationMin: availability.maxWeekdayDurationMin ?? null,
        maxWeekendDurationMin: availability.maxWeekendDurationMin ?? null,
        unavailableDays: availability.unavailableDays ?? [],
      },
      injuryProfile: {
        currentStatus: injuryProfile.currentStatus ?? "healthy",
        sensitivity: injuryProfile.sensitivity ?? "normal",
        watchAreas: injuryProfile.watchAreas ?? [],
      },
      strengthProfile: {
        strengthAccess: strengthProfile.strengthAccess ?? null,
        priorityFocus: strengthProfile.priorityFocus ?? [],
        targetSessionsPerWeek: strengthProfile.targetSessionsPerWeek ?? null,
      },
    },
  };
}

function inferGutSensitivity(gut = {}) {
  const issues = Array.isArray(gut.gutIssues) ? gut.gutIssues.filter(issue => issue && issue !== "none") : [];
  if (gut.gelTolerance === "none" || issues.length >= 3) return "sensitive";
  if (gut.gelTolerance === "low" || issues.length > 0) return "moderate";
  return "normal";
}
