// ZenX Ultra — Prediction Engine v1.0
import { clamp } from "../utils";

export function computePrediction(
  athleteFeatures = {},
  weeklyFeatures  = {},
  rsi             = {},
  envFeatures     = {}
) {
  const {
    adaptationCapacityScore = 50, fatigueTolerance = 50,
    experienceWeightFactor  = 0.5, injuryRiskSensitivity = 30,
  } = athleteFeatures;

  const {
    overallWeeklyReadiness = 40, weeklyLoadDensity = 40, longRunReadinessScore = 40,
  } = weeklyFeatures;

  const { raceSeverityIndex = 50, thermalStressIndex = 20 } = rsi;
  const { hydrationDemandMultiplier = 1 } = envFeatures;

  const readinessScore = Math.round(
    adaptationCapacityScore * 0.30 + overallWeeklyReadiness * 0.35 +
    longRunReadinessScore   * 0.20 + fatigueTolerance        * 0.15
  );

  const difficulty = Math.round(
    raceSeverityIndex  * 0.70 + thermalStressIndex * 0.30 +
    (hydrationDemandMultiplier - 1) * 20
  );

  const finishProbabilityScore = clamp(Math.round(
    50 + (readinessScore - 50) * 0.8 + (50 - difficulty) * 0.5 +
    experienceWeightFactor * 15 - injuryRiskSensitivity * 0.2
  ), 5, 98);

  const finishProbabilityBand =
    finishProbabilityScore >= 85 ? "very_high" :
    finishProbabilityScore >= 70 ? "high"      :
    finishProbabilityScore >= 55 ? "good"      :
    finishProbabilityScore >= 40 ? "moderate"  : "low";

  const fatigueTrajectoryCurrent = clamp(Math.round(100 - readinessScore + weeklyLoadDensity * 0.3));
  const fatigueTrajectoryRaceDay = clamp(Math.round(fatigueTrajectoryCurrent + difficulty * 0.4));

  const riskEscalationSignal =
    finishProbabilityScore < 35 || injuryRiskSensitivity > 70 ? "critical" :
    finishProbabilityScore < 50 || fatigueTrajectoryRaceDay > 80 ? "warning" :
    finishProbabilityScore < 65 ? "watch" : "none";

  const riskFactors = [
    raceSeverityIndex    > 75 && "high_race_severity",
    thermalStressIndex   > 60 && "heat_stress",
    longRunReadinessScore < 50 && "insufficient_long_run",
    injuryRiskSensitivity > 50 && "injury_sensitivity",
    weeklyLoadDensity    < 30 && "low_training_volume",
    fatigueTrajectoryRaceDay > 80 && "high_race_day_fatigue",
  ].filter(Boolean);

  const hasAthlete = Object.keys(athleteFeatures).length > 2;
  const hasWeekly  = Object.keys(weeklyFeatures).length  > 2;
  const hasRSI     = Object.keys(rsi).length             > 2;
  const confidenceScore = (hasAthlete ? 40 : 0) + (hasWeekly ? 40 : 0) + (hasRSI ? 20 : 0);

  return {
    finishProbabilityScore, finishProbabilityBand,
    fatigueTrajectoryCurrent, fatigueTrajectoryRaceDay,
    riskEscalationSignal, riskFactors, confidenceScore,
    _breakdown: { readinessScore, difficulty },
  };
}
