// ZenX Ultra — Training Signal Engine v2.0
// Changelog v2.0:
//   - avgSleepHours + avgStressLevel now wired into overallWeeklyReadiness
//   - nightTotalHours replaces boolean hadNightRun (boolean kept for compat)
//   - gelRatio + fuelingTrailSessionCount captured from session aggregation
//   - legFatigueFromStrength computed from strength session focus
import { clamp } from "../utils";

export function computeWeeklyFeatures(sig = {}) {
  const {
    totalDistance         = 0,
    totalVertical         = 0,
    longestRunKm          = 0,
    sessionCount          = 0,
    runSessionCount       = sessionCount,
    strengthSessionCount  = 0,
    strengthDurationMin   = 0,
    coreDurationMin       = 0,
    crossTrainSessionCount = 0,
    crossTrainDurationMin = 0,
    crossTrainLoad        = 0,
    hadBackToBack         = false,
    hadNightRun           = false,   // kept for backward compat
    nightTotalHours       = 0,       // NEW — sum of night duration hours
    hadStrengthSession    = false,
    fuelingConsistency    = 0,       // legacy fallback
    fuelingTrailSessions  = 0,       // NEW — trail sessions with fueling logged
    trailSessionCount     = 0,       // NEW — total trail sessions (run + trail terrain)
    avgGelRatio           = 50,      // NEW — average gel% across fueled sessions
    legFatigueLoad        = 0,       // NEW — from strength focus (legs/full_body)
    avgSleepHours         = 7,       // NOW ACTIVE — was captured but ignored in v1
    avgStressLevel        = 5,       // NOW ACTIVE — was captured but ignored in v1
  } = sig;

  // ── Core load scores ────────────────────────────────────────────────────────
  const weeklyLoadDensity       = clamp(Math.round(
    (totalDistance / 120) * 60 + (totalVertical / 3000) * 40
  ));
  const verticalStressIndex     = clamp(Math.round(totalVertical / 30));
  const longRunReadinessScore   = clamp(Math.round((longestRunKm / 30) * 100));
  const technicalTerrainExposureScore = clamp(trailSessionCount * 20);

  // ── Modifier scores ─────────────────────────────────────────────────────────
  const backToBackExposureScore = hadBackToBack ? 75 : 0;

  // Night: hours-based scoring (more nuanced than boolean)
  // 0h=0, 1h=40, 2h=60, 3h=75, 4h+=90
  const effectiveNightHours       = nightTotalHours > 0 ? nightTotalHours : (hadNightRun ? 1 : 0);
  const nightRunAdaptationScore   = clamp(Math.round(
    effectiveNightHours === 0 ? 0
    : effectiveNightHours <= 1 ? 40
    : effectiveNightHours <= 2 ? 60
    : effectiveNightHours <= 3 ? 75
    : 90
  ));

  // ── Fueling score ────────────────────────────────────────────────────────────
  // v2: computed from trail session fueling compliance, not manual slider
  const fuelingConsistencyScore = trailSessionCount > 0
    ? clamp(Math.round((fuelingTrailSessions / trailSessionCount) * 100))
    : clamp(Math.round(fuelingConsistency)); // legacy fallback

  // Real food ratio derived from gelRatio
  const realFoodRatio = 100 - avgGelRatio;

  // ── Strength score ───────────────────────────────────────────────────────────
  const strengthSupportIndex = hadStrengthSession
    ? clamp(Math.round(45 + Math.min(strengthDurationMin, 90) * 0.4 + Math.min(strengthSessionCount, 2) * 10))
    : 20;
  const coreSupportIndex = coreDurationMin > 0
    ? clamp(Math.round(35 + Math.min(coreDurationMin, 90) * 0.55))
    : 15;
  const crossTrainSupportIndex = crossTrainDurationMin > 0
    ? clamp(Math.round(25 + Math.min(crossTrainDurationMin, 180) * 0.28))
    : 10;
  const supportLoadIndex = clamp(Math.round(
    Math.min(strengthDurationMin, 120) * 0.25 +
    Math.min(crossTrainLoad, 900) / 18
  ));

  // ── Recovery context modifiers ───────────────────────────────────────────────
  // Recovery is a low-weight, penalty-only context signal.
  // 7h sleep and stress 5 are neutral. Better values never add readiness.
  const sleepModifier = avgSleepHours >= 7 ? 0
    : avgSleepHours >= 6.5 ? -1
    : avgSleepHours >= 6 ? -2
    : avgSleepHours >= 5.5 ? -3
    : -4;

  const stressModifier = avgStressLevel <= 5 ? 0
    : avgStressLevel <= 6 ? -1
    : avgStressLevel <= 7 ? -2
    : avgStressLevel <= 8 ? -3
    : -4;

  // ── Overall Weekly Readiness ─────────────────────────────────────────────────
  // v2: sleep and stress now actively modify the score
  const baseReadiness = Math.round(
    weeklyLoadDensity       * 0.25 +
    longRunReadinessScore   * 0.25 +
    verticalStressIndex     * 0.15 +
    fuelingConsistencyScore * 0.15 +
    strengthSupportIndex    * 0.10 +
    crossTrainSupportIndex  * 0.05 +
    (hadNightRun || nightTotalHours > 0 ? 5 : 0) +
    (hadBackToBack ? 5 : 0)
  );
  const overallWeeklyReadiness = clamp(baseReadiness + sleepModifier + stressModifier);

  return {
    // Core
    weeklyLoadDensity,
    verticalStressIndex,
    longRunReadinessScore,
    backToBackExposureScore,
    nightRunAdaptationScore,
    nightTotalHours: effectiveNightHours,
    fuelingConsistencyScore,
    strengthSupportIndex,
    coreSupportIndex,
    crossTrainSupportIndex,
    supportLoadIndex,
    runSessionCount,
    strengthSessionCount,
    strengthDurationMin,
    coreDurationMin,
    crossTrainSessionCount,
    crossTrainDurationMin,
    technicalTerrainExposureScore,
    // New v2
    avgGelRatio,
    realFoodRatio,
    legFatigueLoad:  clamp(legFatigueLoad),
    sleepModifier,
    stressModifier,
    // Final
    overallWeeklyReadiness,
  };
}
