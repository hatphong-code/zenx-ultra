// ZenX Ultra — Prediction Engine v3.0
// v3.0 (D3-S3):
//   • No breaking API changes — input/output shape identical to v2.0
//   • _distanceKm + _verticalGainM now injected via buildPredictionInput() in userRaceDb
//     (previously caller had to manually set these on the rsi object)
//   • perCpCutoffStatus now populated from registry checkpoints (via normalizeFirestoreCheckpoints)
//   • All time math uses startDate from rsi.startDate (registry-sourced in D3-S3)
// v2.0: estimatedFinishHrs, cutoffSafetyMargin, paceRequired,
//       perCpCutoffStatus, dnfRiskCp — all now computed
import { clamp } from "../utils";

/**
 * estimatePace — derive expected moving pace (min/km) from athlete + race data
 *
 * Base pace model (trail running):
 *   Flat road elite: 5 min/km → ultra with vertical: +0.5-1.5 min/km
 *   Vertical penalty: Naismith rule — +1hr per 600m gain (≈ +1 min/km per 100m D+/10km)
 *   Fitness adjustment: readiness 100 → base pace, readiness 50 → +20%, readiness 0 → +50%
 *   RSI adjustment: higher severity → slower pace
 */
function estimatePace(readinessScore, raceSeverityIndex, distanceKm, verticalGainM) {
  // Base trail ultra pace: 9 min/km at median fitness/difficulty
  const basePace = 9.0;

  // Vertical penalty: Naismith — 1hr per 600m gain
  // = verticalGainM/600 hours extra = verticalGainM/600*60 min extra
  // distributed over distanceKm → min/km penalty
  const vertPenalty = (verticalGainM / 600 * 60) / Math.max(distanceKm, 1);

  // Fitness modifier: readiness 100 = -15%, readiness 0 = +40%
  const fitnessMod = 1 + (0.4 - (readinessScore / 100) * 0.55);

  // RSI modifier: severity 100 = +25%, severity 0 = -5%
  const rsiMod = 1 + (raceSeverityIndex / 100) * 0.30 - 0.05;

  const estimatedPace = (basePace + vertPenalty) * fitnessMod * rsiMod;
  return parseFloat(Math.max(6, estimatedPace).toFixed(2));
}

export function computePrediction(
  athleteFeatures = {},
  weeklyFeatures  = {},
  rsi             = {},
  envFeatures     = {}
) {
  const {
    adaptationCapacityScore = 50,
    fatigueTolerance        = 50,
    experienceWeightFactor  = 0.5,
    injuryRiskSensitivity   = 30,
  } = athleteFeatures;

  const {
    overallWeeklyReadiness  = 40,
    weeklyLoadDensity       = 40,
    longRunReadinessScore   = 40,
  } = weeklyFeatures;

  const {
    raceSeverityIndex    = 50,
    thermalStressIndex   = 20,
    paceRequiredMinPerKm = null,  // from raceEngine v2.0
    cutoffHrsEffective   = null,  // from raceEngine v2.0
    totalCutoffHrs       = null,
    perCpAnalysis        = [],    // from raceEngine v2.0
    tightestCp           = null,
    startTime            = "08:00",
    startDate            = null,
    // raw race data needed for pace estimation
    _distanceKm          = 50,
    _verticalGainM       = 2000,
  } = rsi;

  const { hydrationDemandMultiplier = 1 } = envFeatures;

  // ── Readiness composite ────────────────────────────────────────────────────
  const readinessScore = Math.round(
    adaptationCapacityScore * 0.30 +
    overallWeeklyReadiness  * 0.35 +
    longRunReadinessScore   * 0.20 +
    fatigueTolerance        * 0.15
  );

  // ── Difficulty composite ───────────────────────────────────────────────────
  const difficulty = Math.round(
    raceSeverityIndex  * 0.70 +
    thermalStressIndex * 0.30 +
    (hydrationDemandMultiplier - 1) * 20
  );

  // ── Finish probability ─────────────────────────────────────────────────────
  const finishProbabilityScore = clamp(Math.round(
    50 +
    (readinessScore - 50) * 0.8 +
    (50 - difficulty)     * 0.5 +
    experienceWeightFactor * 15 -
    injuryRiskSensitivity  * 0.2
  ), 5, 98);

  const finishProbabilityBand =
    finishProbabilityScore >= 85 ? "very_high" :
    finishProbabilityScore >= 70 ? "high"      :
    finishProbabilityScore >= 55 ? "good"      :
    finishProbabilityScore >= 40 ? "moderate"  : "low";

  // ── Estimated finish time — v2.0 ──────────────────────────────────────────
  const estimatedPaceMinPerKm = estimatePace(
    readinessScore, raceSeverityIndex, _distanceKm, _verticalGainM
  );
  const estimatedFinishHrs = parseFloat(
    (estimatedPaceMinPerKm * _distanceKm / 60).toFixed(2)
  );

  // ── Cutoff safety margin — v2.0 ───────────────────────────────────────────
  const effectiveCutoff    = totalCutoffHrs ?? cutoffHrsEffective;
  const cutoffSafetyMargin = effectiveCutoff
    ? parseFloat((effectiveCutoff - estimatedFinishHrs).toFixed(2))
    : null;

  // Pace buffer: how many min/km slower can athlete go and still finish?
  const paceBuffer = (effectiveCutoff && _distanceKm)
    ? parseFloat(((effectiveCutoff * 60 / _distanceKm) - estimatedPaceMinPerKm).toFixed(2))
    : null;

  // ── Per-CP cutoff status — v2.0 ───────────────────────────────────────────
  // For each CP with a COT, estimate if athlete will be ahead or behind cutoff.
  const perCpCutoffStatus = perCpAnalysis.map(cp => {
    const { cpLabel, kmMark, cotHrsFromStart, cpPaceRequired,
            isTightCutoff, hasFood, isWaterOnly } = cp;

    // Estimated time to reach this CP at athlete's pace
    const estimatedTimeAtCpHrs = parseFloat(
      (estimatedPaceMinPerKm * kmMark / 60).toFixed(2)
    );

    // Margin at this CP: positive = ahead of cutoff, negative = DNF risk
    const marginHrs = cotHrsFromStart
      ? parseFloat((cotHrsFromStart - estimatedTimeAtCpHrs).toFixed(2))
      : null;

    const cutoffStatus =
      marginHrs === null   ? "unknown"  :
      marginHrs > 2        ? "safe"     :
      marginHrs > 0.5      ? "watch"    :
      marginHrs > 0        ? "critical" : "dnf_risk";

    return {
      cpLabel,
      kmMark,
      cotHrsFromStart,
      estimatedTimeAtCpHrs,
      marginHrs,
      cutoffStatus,
      isTightCutoff,
      hasFood,
      isWaterOnly,
    };
  });

  // DNF risk CP = first CP where marginHrs < 0
  const dnfRiskCp = perCpCutoffStatus.find(cp => cp.cutoffStatus === "dnf_risk") ?? null;
  const criticalCp = perCpCutoffStatus.find(cp => cp.cutoffStatus === "critical") ?? null;
  const tightestCutoffCp = perCpCutoffStatus
    .filter(cp => cp.marginHrs !== null)
    .reduce((a, b) => (b.marginHrs < a.marginHrs ? b : a), perCpCutoffStatus[0] ?? {});

  // ── Estimated VN arrival time per CP ──────────────────────────────────────
  // Parse startTime "HH:MM" + startDate → compute VN clock time at each CP
  let cpTimeline = [];
  if (startDate && startTime) {
    const [sh, sm] = startTime.split(":").map(Number);
    const startMs  = new Date(`${startDate}T${startTime}:00`).getTime();

    cpTimeline = perCpCutoffStatus.map(cp => {
      const arrivalMs  = startMs + cp.estimatedTimeAtCpHrs * 3600 * 1000;
      const arrivalDt  = new Date(arrivalMs);
      const hh = String(arrivalDt.getHours()).padStart(2, "0");
      const mm = String(arrivalDt.getMinutes()).padStart(2, "0");
      const dayOffset  = Math.floor(cp.estimatedTimeAtCpHrs / 24);
      return {
        cpLabel:         cp.cpLabel,
        estimatedVnTime: `${hh}:${mm}`,
        dayOffset,       // 0 = race day, 1 = day+1, etc.
        marginHrs:       cp.marginHrs,
        cutoffStatus:    cp.cutoffStatus,
      };
    });
  }

  // ── Fatigue trajectory ─────────────────────────────────────────────────────
  const fatigueTrajectoryCurrent = clamp(
    Math.round(100 - readinessScore + weeklyLoadDensity * 0.3)
  );
  const fatigueTrajectoryRaceDay = clamp(
    Math.round(fatigueTrajectoryCurrent + difficulty * 0.4)
  );

  // ── Risk signals ───────────────────────────────────────────────────────────
  const riskEscalationSignal =
    finishProbabilityScore < 35 || injuryRiskSensitivity > 70 ? "critical" :
    finishProbabilityScore < 50 || fatigueTrajectoryRaceDay > 80 ? "warning" :
    finishProbabilityScore < 65 ? "watch" : "none";

  const riskFactors = [
    raceSeverityIndex       > 75  && "high_race_severity",
    thermalStressIndex      > 60  && "heat_stress",
    longRunReadinessScore   < 50  && "insufficient_long_run",
    injuryRiskSensitivity   > 50  && "injury_sensitivity",
    weeklyLoadDensity       < 30  && "low_training_volume",
    fatigueTrajectoryRaceDay > 80 && "high_race_day_fatigue",
    cutoffSafetyMargin !== null && cutoffSafetyMargin < 3 && "tight_cutoff",
    dnfRiskCp !== null            && `dnf_risk_at_${dnfRiskCp.cpLabel}`,
  ].filter(Boolean);

  // ── Confidence ─────────────────────────────────────────────────────────────
  const hasAthlete  = Object.keys(athleteFeatures).length > 2;
  const hasWeekly   = Object.keys(weeklyFeatures).length  > 2;
  const hasRSI      = Object.keys(rsi).length             > 2;
  const hasCutoff   = effectiveCutoff !== null;
  const profileCompleteness = athleteFeatures.profileCompleteness ?? null;
  const profilePenalty = Number(profileCompleteness?.confidencePenalty ?? 0);
  const confidenceScore =
    Math.max(0, (hasAthlete ? 35 : 0) - profilePenalty) +
    (hasWeekly  ? 35 : 0) +
    (hasRSI     ? 15 : 0) +
    (hasCutoff  ? 15 : 0);

  const missingEvidence = [
    !hasAthlete && "athlete_profile",
    !hasWeekly && "recent_training",
    !hasRSI && "race_analysis",
    !hasCutoff && "official_cutoff",
    ...(profileCompleteness?.missing ?? []).map(item => `profile_${item}`),
  ].filter(Boolean);
  const status = !hasAthlete || !hasRSI ? "insufficient_data" : !hasWeekly ? "collecting" : "active";
  const uncertaintyPct = status === "active" ? Math.max(6, Math.round((100 - confidenceScore) * .35)) : 25;

  return {
    engineVersion: "prediction_v3_1",
    status,
    missingEvidence,
    // Core outputs
    finishProbabilityScore,
    finishProbabilityBand,

    // Time prediction — v2.0
    estimatedPaceMinPerKm,
    estimatedFinishHrs,
    cutoffSafetyMargin,
    paceBuffer,
    effectiveCutoff,

    // Per-CP intelligence — v2.0
    perCpCutoffStatus,
    cpTimeline,
    dnfRiskCp,
    criticalCp,
    tightestCutoffCp,

    // Fatigue
    fatigueTrajectoryCurrent,
    fatigueTrajectoryRaceDay,

    // Risk
    riskEscalationSignal,
    riskFactors,
    confidenceScore,
    estimatedFinishRangeHrs: [
      parseFloat(Math.max(0, estimatedFinishHrs * (1 - uncertaintyPct / 100)).toFixed(2)),
      parseFloat((estimatedFinishHrs * (1 + uncertaintyPct / 100)).toFixed(2)),
    ],
    evidence: { hasAthlete, hasWeekly, hasRSI, hasOfficialCutoff:hasCutoff, uncertaintyPct, profileCompleteness },

    _breakdown: { readinessScore, difficulty, estimatedPaceMinPerKm },
  };
}
