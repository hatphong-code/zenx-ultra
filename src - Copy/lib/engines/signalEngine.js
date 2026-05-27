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
  const technicalTerrainExposureScore = clamp(sessionCount * 12);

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
  const strengthSupportIndex = hadStrengthSession ? 80 : 20;

  // ── Recovery context modifiers ───────────────────────────────────────────────
  // Sleep: 8h=optimal(+10), 7h=neutral(0), 6h=warn(-8), <6=critical(-15)
  const sleepModifier = avgSleepHours >= 8 ? 10
    : avgSleepHours >= 7 ? 0
    : avgSleepHours >= 6 ? -8
    : -15;

  // Stress: 1-3=low(+5), 4-6=neutral(0), 7-8=warn(-8), 9-10=critical(-15)
  const stressModifier = avgStressLevel <= 3 ? 5
    : avgStressLevel <= 6 ? 0
    : avgStressLevel <= 8 ? -8
    : -15;

  // ── Overall Weekly Readiness ─────────────────────────────────────────────────
  // v2: sleep and stress now actively modify the score
  const baseReadiness = Math.round(
    weeklyLoadDensity       * 0.25 +
    longRunReadinessScore   * 0.25 +
    verticalStressIndex     * 0.15 +
    fuelingConsistencyScore * 0.15 +
    strengthSupportIndex    * 0.10 +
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