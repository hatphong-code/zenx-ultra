// ZenX Ultra — Athlete Profile Engine v1.0
import { clamp } from "../utils";

export function computeAthleteFeatures(profile = {}) {
  const phy = profile.physiology     ?? {};
  const exp = profile.experience     ?? {};
  const fm  = profile.footMorphology ?? {};
  const inj = profile.injuries       ?? [];
  const gut = profile.gutProfile     ?? {};

  const h        = (phy.height ?? 170) / 100;
  const bmi      = (phy.weight ?? 65) / (h * h);
  const bmiScore = bmi >= 18 && bmi <= 26 ? 100 : bmi < 18 ? 60 : Math.max(40, 100 - (bmi - 26) * 5);

  const lvlMap   = { beginner: 0, intermediate: 20, advanced: 40, elite: 60 };
  const expScore = clamp((exp.trainingAge ?? 1) * 10 + (exp.ultraCount ?? 0) * 5 + (lvlMap[exp.level] ?? 0));

  const adaptationCapacityScore = Math.round(bmiScore * 0.3 + expScore * 0.7);

  const lvlFatigueMap = { beginner: 0, intermediate: 15, advanced: 30, elite: 45 };
  const fatigueTolerance = clamp(30 + (exp.ultraCount ?? 0) * 4 + (lvlFatigueMap[exp.level ?? "beginner"] ?? 0));

  const experienceWeightFactor = parseFloat(
    Math.min(1, (exp.trainingAge ?? 1) / 10 * 0.4 + Math.min(1, (exp.ultraCount ?? 0) / 10) * 0.6).toFixed(2)
  );

  const lvlInjMap  = { beginner: 30, intermediate: 20, advanced: 10, elite: 5 };
  const activeInj  = inj.filter(i => !i.recoveredAt).length;
  const injuryRiskSensitivity = clamp(activeInj * 25 + (lvlInjMap[exp.level ?? "beginner"] ?? 30));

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
  };

  return {
    adaptationCapacityScore:  Math.round(adaptationCapacityScore),
    fatigueTolerance:         Math.round(fatigueTolerance),
    experienceWeightFactor,
    injuryRiskSensitivity:    Math.round(injuryRiskSensitivity),
    bodyMassImpactMultiplier,
    footMorphologyFitIndex:   Math.round(footMorphologyFitIndex),
    gutProfile,
  };
}