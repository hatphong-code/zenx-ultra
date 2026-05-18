// ZenX Ultra — Training Signal Engine v1.0
import { clamp } from "../utils";

export function computeWeeklyFeatures(sig = {}) {
  const {
    totalDistance = 0, totalVertical = 0, longestRunKm = 0,
    sessionCount = 0, hadBackToBack = false, hadNightRun = false,
    hadStrengthSession = false, fuelingConsistency = 0,
  } = sig;

  const weeklyLoadDensity             = clamp(Math.round((totalDistance / 120) * 60 + (totalVertical / 3000) * 40));
  const verticalStressIndex           = clamp(Math.round(totalVertical / 30));
  const longRunReadinessScore         = clamp(Math.round((longestRunKm / 30) * 100));
  const backToBackExposureScore       = hadBackToBack ? 75 : 0;
  const nightRunAdaptationScore       = hadNightRun   ? 70 : 0;
  const fuelingConsistencyScore       = clamp(Math.round(fuelingConsistency));
  const strengthSupportIndex          = hadStrengthSession ? 80 : 20;
  const technicalTerrainExposureScore = clamp(sessionCount * 12);

  const overallWeeklyReadiness = Math.round(
    weeklyLoadDensity       * 0.25 +
    longRunReadinessScore   * 0.25 +
    verticalStressIndex     * 0.15 +
    fuelingConsistencyScore * 0.15 +
    strengthSupportIndex    * 0.10 +
    (hadNightRun    ? 5 : 0) +
    (hadBackToBack  ? 5 : 0)
  );

  return {
    weeklyLoadDensity, verticalStressIndex, longRunReadinessScore,
    backToBackExposureScore, nightRunAdaptationScore,
    fuelingConsistencyScore, strengthSupportIndex,
    technicalTerrainExposureScore, overallWeeklyReadiness,
  };
}
