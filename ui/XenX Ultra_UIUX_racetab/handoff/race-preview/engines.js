/* ZenX Ultra — Race engines bundle (pure, classic script). Auto-assembled from production sources, logic 1:1. */

// ===== utils.js =====
// ZenX Ultra — Shared utilities

function getWeekId(date = new Date()) {
  const d   = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y0  = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const wk  = Math.ceil((((d - y0) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(wk).padStart(2, "0")}`;
}

function addWeeks(date = new Date(), weeks = 0) {
  const d = new Date(date);
  d.setDate(d.getDate() + weeks * 7);
  return d;
}

function getNextWeekId(date = new Date()) {
  return getWeekId(addWeeks(date, 1));
}

function getPreviousWeekId(date = new Date()) {
  return getWeekId(addWeeks(date, -1));
}

function normalizeScore(raw, min = 0, max = 100) {
  return Math.max(0, Math.min(100, Math.round(((raw - min) / (max - min)) * 100)));
}

function toNum(v) {
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}

function clamp(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, val));
}


// ===== raceEngine.js =====
// ZenX Ultra — Race Model Engine — RSI v3.0
// v3.0 (D3-S3):
//   • normalizeFirestoreCheckpoints() — convert Firestore CP docs → perCpCutoffs[]
//   • computeRSI() signature unchanged — no breaking changes for D3-S4 migration
//   • All checkpoint data now flows through buildRaceEngineInput() in userRaceDb
//   • perCpCutoffs[] now accepts optional _lat/_lon/_elevM from registry GPX data
// v2.0: totalCutoffHrs replaces cutoffStructure label
//       cutoffPressureIndex now computed from actual pace math
//       startTime + perCpCutoffs added to schema

/**
 * computeRSI — Race Severity Index
 *
 * @param {object} structure — race course data
 *   { distanceKm, verticalGainM, technicalityIndex,
 *     totalCutoffHrs, startTime, startDate,
 *     nightExposurePercent, altitudeMaxM, altitudeStartM,
 *     isMultiDay, checkpointCount,
 *     perCpCutoffs[]  ← [{ cpLabel, kmMark, cotHrsFromStart, hasFood, isWaterOnly }]
 *   }
 * @param {object} environment — weather data
 */
function computeRSI(structure = {}, environment = {}) {
  const {
    distanceKm           = 50,
    verticalGainM        = 2000,
    technicalityIndex    = 5,
    totalCutoffHrs       = null,    // NEW — actual hours e.g. 49
    cutoffStructure      = "moderate", // legacy fallback
    startTime            = "08:00",
    startDate            = null,
    nightExposurePercent = 0,
    altitudeMaxM         = 1000,
    altitudeStartM       = 0,       // NEW — start elevation
    isMultiDay           = false,
    checkpointCount      = 5,
    perCpCutoffs         = [],      // NEW — [{cpLabel, kmMark, cotHrsFromStart, hasFood, isWaterOnly}]
  } = structure;

  const {
    maxTempCelsius = 30,
    humidityPercent = 60,
    windExposure = "moderate",
  } = environment;

  // ── Distance score ─────────────────────────────────────────────────────────
  const distScore = clamp(Math.round(
    distanceKm <= 50  ? (distanceKm / 50) * 40
    : distanceKm <= 100 ? 40 + ((distanceKm - 50)  / 50)  * 30
    : distanceKm <= 200 ? 70 + ((distanceKm - 100) / 100) * 30
    : 100
  ));

  // ── Vertical score ─────────────────────────────────────────────────────────
  const vertPer100 = (verticalGainM / Math.max(distanceKm, 1)) * 100;
  const vertScore  = clamp(Math.round(vertPer100 / 70));

  // ── Technicality ───────────────────────────────────────────────────────────
  const techScore = Math.round((technicalityIndex / 10) * 100);

  // ── Cutoff Pressure Index — v2.0 ───────────────────────────────────────────
  // If totalCutoffHrs provided: compute from actual required pace.
  // A tighter pace requirement = higher pressure.
  //
  // Reference pace bands (min/km overall including vertical):
  //   >18 min/km  → very relaxed (≤20)
  //   15-18       → relaxed      (20-40)
  //   12-15       → moderate     (40-60)
  //   10-12       → strict       (60-80)
  //   <10         → extreme      (80-100)
  let cutoffScore;
  let paceRequiredMinPerKm = null;
  let cutoffHrsEffective   = null;

  if (totalCutoffHrs && totalCutoffHrs > 0) {
    cutoffHrsEffective   = totalCutoffHrs;
    paceRequiredMinPerKm = parseFloat(
      ((totalCutoffHrs * 60) / Math.max(distanceKm, 1)).toFixed(2)
    );
    // Map pace to pressure index
    cutoffScore = clamp(Math.round(
      paceRequiredMinPerKm >= 18 ? 10
      : paceRequiredMinPerKm >= 15 ? 10 + ((18 - paceRequiredMinPerKm) / 3) * 30
      : paceRequiredMinPerKm >= 12 ? 40 + ((15 - paceRequiredMinPerKm) / 3) * 20
      : paceRequiredMinPerKm >= 10 ? 60 + ((12 - paceRequiredMinPerKm) / 2) * 20
      : 80 + Math.min(20, ((10 - paceRequiredMinPerKm) / 2) * 20)
    ));
  } else {
    // Legacy fallback — label-based
    cutoffScore = { relaxed: 20, moderate: 40, strict: 70, extreme: 100 }[cutoffStructure] ?? 40;
    // Estimate cutoff from label for downstream engines
    cutoffHrsEffective = {
      relaxed: Math.round(distanceKm / 60 * 60 * 1.5),  // rough estimate
      moderate: Math.round(distanceKm / 60 * 60 * 1.25),
      strict: Math.round(distanceKm / 60 * 60 * 1.1),
      extreme: Math.round(distanceKm / 60 * 60),
    }[cutoffStructure] ?? Math.round(distanceKm * 0.5);
    paceRequiredMinPerKm = parseFloat(
      ((cutoffHrsEffective * 60) / Math.max(distanceKm, 1)).toFixed(2)
    );
  }

  // ── Night score ────────────────────────────────────────────────────────────
  const nightScore = clamp(Math.round(nightExposurePercent * 1.5));

  // ── Altitude score ─────────────────────────────────────────────────────────
  // v2.0: use altitudeMaxM for severity, altitudeStartM for O2 baseline
  const altScore = clamp(Math.round(
    altitudeMaxM < 1000 ? 0
    : altitudeMaxM < 2000 ? ((altitudeMaxM - 1000) / 1000) * 20
    : altitudeMaxM < 3500 ? 20 + ((altitudeMaxM - 2000) / 1500) * 50
    : 70 + Math.min(30, ((altitudeMaxM - 3500) / 1500) * 30)
  ));

  // Altitude start penalty: starting high = less O2 adaptation needed
  // but starting low and climbing high = bigger shock
  const altGainFromStart = Math.max(0, altitudeMaxM - altitudeStartM);
  const altitudeShockIndex = clamp(Math.round(altGainFromStart / 50));

  // ── Multi-day bonus ────────────────────────────────────────────────────────
  const multiDayBonus = isMultiDay ? 15 : 0;

  // ── Thermal stress ─────────────────────────────────────────────────────────
  const thermalStressIndex = clamp(Math.round(
    Math.max(0, maxTempCelsius - 20) * 3 +
    (humidityPercent > 70 ? (humidityPercent - 70) * 0.5 : 0) +
    ({ sheltered: 10, moderate: 0, exposed: -5 }[windExposure] ?? 0)
  ));

  // ── Checkpoint complexity ──────────────────────────────────────────────────
  const checkpointComplexityIndex      = clamp(checkpointCount * 8);
  const verticalDistributionComplexity = clamp(Math.round((vertScore + techScore) / 2));

  // ── Per-CP cutoff analysis ─────────────────────────────────────────────────
  // Compute required pace to hit each CP COT
  // Uses paceRequiredMinPerKm as baseline pace
  const perCpAnalysis = perCpCutoffs.map(cp => {
    const { cpLabel, kmMark, cotHrsFromStart, hasFood = true, isWaterOnly = false } = cp;
    // Pace required to reach this CP within its COT
    const cpPaceRequired = cotHrsFromStart > 0
      ? parseFloat(((cotHrsFromStart * 60) / Math.max(kmMark, 1)).toFixed(2))
      : null;
    // How much tighter is this CP's pace vs overall race pace?
    const pressureRatio = (cpPaceRequired && paceRequiredMinPerKm)
      ? parseFloat((paceRequiredMinPerKm / cpPaceRequired).toFixed(2))
      : 1;
    // >1.0 = this CP is tighter than overall average → danger zone
    const isTightCutoff = pressureRatio > 1.05;

    return {
      cpLabel,
      kmMark,
      cotHrsFromStart,
      cpPaceRequired,
      pressureRatio,
      isTightCutoff,
      hasFood,
      isWaterOnly,
    };
  });

  // Tightest CP = highest pressure ratio
  const tightestCp = perCpAnalysis.length > 0
    ? perCpAnalysis.reduce((a, b) => (b.pressureRatio > a.pressureRatio ? b : a), perCpAnalysis[0])
    : null;

  // ── RSI composite ──────────────────────────────────────────────────────────
  const raceSeverityIndex = clamp(Math.round(
    distScore    * 0.25 +
    vertScore    * 0.20 +
    techScore    * 0.15 +
    cutoffScore  * 0.12 +
    nightScore   * 0.10 +
    thermalStressIndex * 0.10 +
    altScore     * 0.08 +
    multiDayBonus
  ));

  return {
    raceSeverityIndex,
    terrainTechnicalityIndex:     techScore,
    checkpointComplexityIndex,
    cutoffPressureIndex:          cutoffScore,
    cutoffStructureAuto:          classifyCutoffStructure(cutoffScore),
    nightExposureRatio:           parseFloat((nightExposurePercent / 100).toFixed(2)),
    altitudeStressIndex:          altScore,
    altitudeShockIndex,
    verticalDistributionComplexity,
    thermalStressIndex,
    // v2.0 additions
    paceRequiredMinPerKm,
    cutoffHrsEffective,
    totalCutoffHrs:               totalCutoffHrs ?? null,
    startTime,
    startDate,
    perCpAnalysis,
    tightestCp,
    _breakdown: {
      distScore, vertScore, techScore, cutoffScore,
      nightScore, altScore, altitudeShockIndex,
    },
  };
}

/**
 * classifyCutoffStructure — convert numeric cutoffPressureIndex → label
 *
 * Used by UI to display auto-classified badge instead of manual dropdown.
 * Thresholds derived from pace-to-pressure mapping in computeRSI.
 *
 * @param {number} cutoffPressureIndex — 0-100
 * @returns {"relaxed"|"moderate"|"strict"|"extreme"}
 */
function classifyCutoffStructure(cutoffPressureIndex) {
  if (cutoffPressureIndex >= 75) return "extreme";
  if (cutoffPressureIndex >= 50) return "strict";
  if (cutoffPressureIndex >= 25) return "moderate";
  return "relaxed";
}

function parseLocalDateTimeParts(value) {
  if (!value) return null;
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})(?:T|\s)?(\d{2})?:?(\d{2})?/);
  if (!m) return null;
  return {
    y: Number(m[1]),
    mo: Number(m[2]),
    d: Number(m[3]),
    h: Number(m[4] ?? 0),
    mi: Number(m[5] ?? 0),
  };
}

function localSerialMinutes(parts) {
  if (!parts) return null;
  return Date.UTC(parts.y, parts.mo - 1, parts.d, parts.h, parts.mi) / 60000;
}

function deriveCotHrsFromLocalCutoff(cutoffArrivalDatetime, startDate, startTime) {
  const cutoffParts = parseLocalDateTimeParts(cutoffArrivalDatetime);
  const startParts = parseLocalDateTimeParts(`${startDate || ""}T${startTime || "00:00"}`);
  const cutoffMins = localSerialMinutes(cutoffParts);
  const startMins = localSerialMinutes(startParts);
  if (cutoffMins == null || startMins == null) return null;
  return parseFloat(((cutoffMins - startMins) / 60).toFixed(2));
}

/**
 * normalizeFirestoreCheckpoints — D3-S3 adapter
 *
 * Converts Firestore checkpoint docs (from registry sub-collection OR
 * legacy perCpCutoffs[] stored on user race doc) into the canonical
 * `perCpCutoffs[]` format that computeRSI() consumes.
 *
 * This function is exported so RacePage / userRaceDb can use it
 * without re-importing Firestore. The normalization logic lives here
 * (in the engine) rather than in the DB layer to keep it testable.
 *
 * Input shape (Firestore registry checkpoint):
 * {
 *   code, name, order, distanceFromStartKm,
 *   cutoffArrivalDatetime,  ← ISO string or null
 *   cutoffDepartureDatetime,
 *   hasDroppingBag, hasServices, assistanceAllowed,
 *   lat, lon, elevationM,
 * }
 *
 * Output shape (raceEngine perCpCutoffs element):
 * {
 *   cpLabel, kmMark, cotHrsFromStart,
 *   hasFood, isWaterOnly, hasDroppingBag,
 *   _lat, _lon, _elevM,   ← optional, passthrough for future GPX use
 * }
 *
 * @param {Array}  checkpoints  — Firestore CP docs, sorted by order
 * @param {string} startDate    — "YYYY-MM-DD"
 * @param {string} startTime    — "HH:MM"
 * @returns {Array}             — perCpCutoffs[]
 */
function normalizeFirestoreCheckpoints(checkpoints = [], startDate, startTime) {
  if (!Array.isArray(checkpoints) || checkpoints.length === 0) return [];

  return checkpoints
    .filter(cp => cp.distanceFromStartKm != null)
    .map(cp => {
      const cotHrsFromStart = deriveCotHrsFromLocalCutoff(
        cp.cutoffArrivalDatetime,
        startDate,
        startTime
      );

      return {
        cpLabel:          cp.code ?? cp.name ?? `CP${cp.order}`,
        cpName:           cp.name ?? null,
        kmMark:           cp.distanceFromStartKm,
        segmentDistanceKm: cp.segmentDistanceKm ?? null,
        segmentElevGain:  cp.segmentElevGain ?? null,
        segmentElevLoss:  cp.segmentElevLoss ?? null,
        services:         cp.services ?? [],
        cutoffArrivalDatetime: cp.cutoffArrivalDatetime ?? null,
        cotHrsFromStart,
        hasFood:          cp.hasServices    ?? true,
        isWaterOnly:      cp.hasServices === false,
        hasDroppingBag:   cp.hasDroppingBag ?? false,
        _lat:             cp.lat            ?? null,
        _lon:             cp.lon            ?? null,
        _elevM:           cp.elevationM     ?? null,
      };
    });
}


// ===== predictionEngine.js =====
// ZenX Ultra — Prediction Engine v3.0
// v3.0 (D3-S3):
//   • No breaking API changes — input/output shape identical to v2.0
//   • _distanceKm + _verticalGainM now injected via buildPredictionInput() in userRaceDb
//     (previously caller had to manually set these on the rsi object)
//   • perCpCutoffStatus now populated from registry checkpoints (via normalizeFirestoreCheckpoints)
//   • All time math uses startDate from rsi.startDate (registry-sourced in D3-S3)
// v2.0: estimatedFinishHrs, cutoffSafetyMargin, paceRequired,
//       perCpCutoffStatus, dnfRiskCp — all now computed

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

function computePrediction(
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
  const confidenceScore =
    (hasAthlete ? 35 : 0) +
    (hasWeekly  ? 35 : 0) +
    (hasRSI     ? 15 : 0) +
    (hasCutoff  ? 15 : 0);

  return {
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

    _breakdown: { readinessScore, difficulty, estimatedPaceMinPerKm },
  };
}

// ===== environmentEngine.js =====
// ZenX Ultra — Environment Engine v1.0

// ── Parse OpenWeatherMap /weather (current) response ─────────────────────────
function parseOpenWeatherCurrent(owm) {
  const temp     = owm.main?.temp         ?? 25;
  const feelsLike= owm.main?.feels_like   ?? temp;
  const humidity = owm.main?.humidity     ?? 60;
  const windMs   = owm.wind?.speed        ?? 0;
  const windKph  = Math.round(windMs * 3.6);
  const desc     = owm.weather?.[0]?.description ?? "";
  const rain1h   = owm.rain?.["1h"]       ?? 0;
  // OWM current: temp_max = daytime high, temp_min = overnight low
  const tempMax  = owm.main?.temp_max != null
    ? Math.round(owm.main.temp_max * 10) / 10
    : Math.round((temp + 5) * 10) / 10;
  const tempMin  = owm.main?.temp_min != null
    ? Math.round(owm.main.temp_min * 10) / 10
    : Math.round((temp - 3) * 10) / 10;

  return {
    tempCelsius:      Math.round(temp * 10) / 10,
    maxTempCelsius:   tempMax,
    tempMinCelsius:   tempMin,
    feelsLikeCelsius: Math.round(feelsLike * 10) / 10,
    humidityPercent:  humidity,
    windSpeedKph:     windKph,
    description:      desc,
    precipMmPerHour:  rain1h,
    _meta: { source: "current", forecastHorizonDays: 0 },
  };
}

// ── Parse OpenWeatherMap /forecast (5d/3h) response for a target race date ───
function parseOpenWeatherForecast(owm, raceDate) {
  const list = owm.list ?? [];
  if (!list.length) return parseOpenWeatherCurrent({});

  // Find entries closest to race date (noon window)
  const raceTs = raceDate ? new Date(raceDate).getTime() : null;

  let entries = list;
  if (raceTs) {
    // Prefer entries within ±12h of race date noon
    const noonTs = raceTs + 12 * 3600 * 1000;
    const sorted = [...list].sort((a, b) =>
      Math.abs(a.dt * 1000 - noonTs) - Math.abs(b.dt * 1000 - noonTs)
    );
    entries = sorted.slice(0, 8); // use 8 closest = ~24h window
  }

  const temps     = entries.map(e => e.main?.temp    ?? 25);
  const feelsLike = entries.map(e => e.main?.feels_like ?? temps[0]);
  const humids    = entries.map(e => e.main?.humidity ?? 60);
  const winds     = entries.map(e => (e.wind?.speed ?? 0) * 3.6);
  const rains     = entries.map(e => e.rain?.["3h"] ?? 0);

  const maxTemp  = Math.round(Math.max(...temps) * 10) / 10;
  const avgTemp  = Math.round((temps.reduce((s, v) => s + v, 0) / temps.length) * 10) / 10;
  const avgHumid = Math.round(humids.reduce((s, v) => s + v, 0) / humids.length);
  const maxWind  = Math.round(Math.max(...winds));
  const totalRain= Math.round(rains.reduce((s, v) => s + v, 0) * 10) / 10;
  const avgFeels = Math.round((feelsLike.reduce((s, v) => s + v, 0) / feelsLike.length) * 10) / 10;

  // Days until race
  const now = Date.now();
  const daysUntil = raceTs ? Math.round((raceTs - now) / 86400000) : null;

  return {
    tempCelsius:      avgTemp,
    maxTempCelsius:   maxTemp,
    feelsLikeCelsius: avgFeels,
    humidityPercent:  avgHumid,
    windSpeedKph:     maxWind,
    precipMmPerHour:  totalRain / 24,
    description:      entries[0]?.weather?.[0]?.description ?? "",
    _meta: {
      source: "forecast",
      forecastHorizonDays: daysUntil,
      sampledEntries: entries.length,
    },
  };
}

// ── Compute Environment Features ─────────────────────────────────────────────
// weatherData: output of parseOpenWeatherCurrent/Forecast
// raceCtx: { altitudeMaxM, durationEstimateHours }
function computeEnvFeatures(weatherData = {}, raceCtx = {}) {
  const {
    tempCelsius      = 25,
    maxTempCelsius,
    feelsLikeCelsius,
    humidityPercent  = 60,
    windSpeedKph     = 10,
    precipMmPerHour  = 0,
  } = weatherData;

  const {
    altitudeMaxM          = 0,
    durationEstimateHours = 10,
  } = raceCtx;

  // ── Apparent temperature (Heat Index simplified) ──────────────────────────
  const apparentTempCelsius = feelsLikeCelsius
    ?? Math.round((tempCelsius + (humidityPercent / 100) * (tempCelsius - 14)) * 10) / 10;

  const effectiveMaxTemp = maxTempCelsius ?? (tempCelsius + 4);

  // ── Heat Stress Load (0–100) ──────────────────────────────────────────────
  // Based on effective max temp + apparent temp
  const tempBase  = Math.max(0, effectiveMaxTemp - 20);   // starts at 20°C
  const heatIndex = Math.max(0, apparentTempCelsius - 22);
  const heatStressLoad = clamp(Math.round(tempBase * 3.5 + heatIndex * 2));

  // ── Humidity Load (0–100) ─────────────────────────────────────────────────
  const humidityLoad = clamp(Math.round(
    humidityPercent <= 50 ? humidityPercent * 0.4
    : humidityPercent <= 70 ? 20 + (humidityPercent - 50) * 1.5
    : 50 + (humidityPercent - 70) * 2.5
  ));

  // ── Thermal Risk Band ─────────────────────────────────────────────────────
  const combinedThermal = heatStressLoad * 0.6 + humidityLoad * 0.4;
  const thermalRiskBand =
    combinedThermal >= 75 ? "extreme"  :
    combinedThermal >= 55 ? "high"     :
    combinedThermal >= 35 ? "moderate" : "low";

  // ── Hydration Demand Multiplier (1.0–2.5) ─────────────────────────────────
  // Base: 1.0 · +heat · +humidity · +altitude · +duration
  let hydration = 1.0;
  if (effectiveMaxTemp > 20) hydration += (effectiveMaxTemp - 20) * 0.025;
  if (humidityPercent  > 60) hydration += (humidityPercent  - 60) * 0.005;
  if (altitudeMaxM     > 2000) hydration += ((altitudeMaxM - 2000) / 1000) * 0.1;
  if (durationEstimateHours > 8) hydration += (durationEstimateHours - 8) * 0.015;
  const hydrationDemandMultiplier = Math.round(Math.min(2.5, hydration) * 10) / 10;

  // ── Thermal Stress Index for RSI integration (0–100) ─────────────────────
  const thermalStressIndex = clamp(Math.round(
    Math.max(0, effectiveMaxTemp - 20) * 3 +
    (humidityPercent > 70 ? (humidityPercent - 70) * 0.5 : 0) +
    (windSpeedKph > 30 ? -5 : windSpeedKph < 10 ? 5 : 0)
  ));

  // ── Precipitation Risk ────────────────────────────────────────────────────
  const precipRiskBand =
    precipMmPerHour >= 4  ? "heavy" :
    precipMmPerHour >= 1  ? "moderate" :
    precipMmPerHour > 0   ? "light" : "none";

  // ── Environmental Confidence score (0–100) ────────────────────────────────
  // Higher when data is fresh current weather vs far-out forecast
  const horizon = weatherData._meta?.forecastHorizonDays ?? 0;
  const environmentalConfidence =
    horizon === 0  ? 90 :
    horizon <= 2   ? 80 :
    horizon <= 5   ? 65 :
    horizon <= 7   ? 50 : 35;

  return {
    // Core scores
    heatStressLoad,
    humidityLoad,
    thermalStressIndex,
    thermalRiskBand,
    hydrationDemandMultiplier,
    // Derived
    apparentTempCelsius,
    precipRiskBand,
    environmentalConfidence,
    // Meta
    _source: weatherData._meta?.source ?? "manual",
  };
}

// ===== fuelingEngine.js =====
// ZenX Ultra — Fueling Intelligence Engine v2.0
// v2.0 (D3-S3):
//   • computeFuelingPlan() accepts checkpoints[] (actual km marks) in raceData
//     — falls back to even distribution if checkpoints[] not provided (legacy compat)
//   • computeCarriedFoodList() uses checkpoints[] for per-CP cpStrategy
//     — cpLabel, kmMark, hasFood, hasDroppingBag now come from registry CPs
//   • buildFuelingRaceData() — helper to normalize race doc v3 → fuelingEngine input
// Phase 1: Manual race data (distance, elevation, checkpoints count, expected time)
// Phase 2 (D3-F3): GPX import → per-segment exact computation

// ── Constants ────────────────────────────────────────────────────────────────
const KCAL_PER_KM_PER_KG     = 0.9;   // running energy cost
const KCAL_PER_M_VERT_PER_KG = 0.10;  // vertical gain cost
const MAX_GUT_ABSORPTION      = 300;   // kcal/hr — gut ceiling (conservative)
const GEL_KCAL               = 100;   // avg kcal per gel pack
const REAL_FOOD_KCAL_PER_G   = 2.5;   // avg kcal per gram real food

/**
 * resolveFuelingProfile — Hierarchy-based gel ratio resolver
 *
 * Priority:
 *   1. raceHistory.avgGelRatio    ← completed races (best signal)
 *   2. gutProfile.preferredSplit  ← user explicitly set
 *   3. gutProfile.gelTolerance    ← physiological constraint
 *   4. race.cpFoodAvailability    ← CP supply constraint
 *   5. firstTimer recommend       ← ultraCount === 0
 *   6. default 40%                ← safe fallback
 *
 * @param {object} gutProfile       — from athleteProfile.gutProfile
 * @param {object} raceHistory      — { avgGelRatio, raceCount } from completed races
 * @param {string} cpFoodAvailability — "full"|"limited"|"gel_only"
 * @param {number} ultraCount       — from experience.ultraCount
 * @returns {{ gelRatio: number, source: string, note: string }}
 */
function resolveFuelingProfile(
  gutProfile = {},
  raceHistory = {},
  cpFoodAvailability = "full",
  ultraCount = 0,
) {
  const gp = gutProfile;

  // 1. Race history — most reliable
  if (raceHistory?.avgGelRatio != null && raceHistory?.raceCount >= 1) {
    return {
      gelRatio: clamp(raceHistory.avgGelRatio),
      source:   "race_history",
      note:     `Based on ${raceHistory.raceCount} completed race(s)`,
    };
  }

  // 2. User explicitly set preferred split
  if (gp.preferredSplit != null) {
    return {
      gelRatio: clamp(gp.preferredSplit),
      source:   "athlete_preference",
      note:     "Set manually in athlete profile",
    };
  }

  // 3. Physiological constraint — cannot tolerate gel
  if (gp.gelTolerance === "none") {
    return {
      gelRatio: 0,
      source:   "gut_constraint",
      note:     "Gel intolerance — 100% real food strategy",
    };
  }

  // 4. CP supply constraint — forced gel
  if (cpFoodAvailability === "gel_only") {
    const ratio = gp.gelTolerance === "low" ? 70 : 90;
    return {
      gelRatio: ratio,
      source:   "cp_constraint",
      note:     "CP food limited — gel-heavy strategy required",
    };
  }

  // 5. First-timer — safe conservative recommend
  if (ultraCount === 0) {
    return {
      gelRatio: 40,
      source:   "first_timer_recommend",
      note:     "First ultra — recommended 40% gel for gut safety",
    };
  }

  // 6. Low tolerance without history
  if (gp.gelTolerance === "low") {
    return {
      gelRatio: 15,
      source:   "gut_tolerance",
      note:     "Low gel tolerance — conservative split",
    };
  }

  // 7. Default fallback
  return {
    gelRatio: 40,
    source:   "default",
    note:     "No race history yet — log completed races to calibrate",
  };
}

/**
 * computeFuelingPlan — Phase 1 estimate
 *
 * @param {object} athleteProfile   — { weight, gutProfile, raceHistory, ultraCount, fuelingFrequencyMin }
 * @param {object} raceData         — { distanceKm, verticalGainM, expectedFinishHrs,
 *                                      checkpointCount, maxTempCelsius, humidityPercent,
 *                                      cpFoodAvailability }
 * @returns {object}                — full fueling plan with per-checkpoint breakdown
 */
function computeFuelingPlan(athleteProfile = {}, raceData = {}) {
  const {
    weight              = 65,
    gutProfile          = {},
    raceHistory         = {},
    ultraCount          = 0,
    fuelingFrequencyMin = 45,
  } = athleteProfile;

  // Resolve gel ratio via hierarchy
  const resolved = resolveFuelingProfile(
    gutProfile,
    raceHistory,
    raceData.cpFoodAvailability ?? "full",
    ultraCount,
  );
  const avgGelRatio = resolved.gelRatio;

  const {
    distanceKm        = 50,
    verticalGainM     = 2000,
    expectedFinishHrs = null,   // if null → estimate from pace model
    checkpointCount   = 5,
    checkpoints       = [],     // v2.0: registry CP docs [{cpLabel,kmMark,cotHrsFromStart,...}]
    maxTempCelsius    = 25,
    humidityPercent   = 60,
  } = raceData;

  // ── Resolve effective checkpoint list ────────────────────────────────────────
  // v2.0: if checkpoints[] provided, use real km marks; else fall back to even split.
  const hasRegistryCps = Array.isArray(checkpoints) && checkpoints.length > 0;
  const effectiveCpCount = hasRegistryCps ? checkpoints.length : Math.max(checkpointCount, 1);

  // ── Step 1: Estimate finish time if not provided ──────────────────────────
  // Base pace model: 6 min/km road equivalent
  // Vertical penalty: +1 min per 100m gain per 10km segment
  const basePaceMinPerKm    = 6.5;
  const vertPenaltyMin      = (verticalGainM / distanceKm) * 0.08;
  const estimatedPaceMin    = basePaceMinPerKm + vertPenaltyMin;
  const estimatedFinishHrs  = expectedFinishHrs ?? parseFloat((estimatedPaceMin * distanceKm / 60).toFixed(2));

  // ── Step 2: Total energy demand ───────────────────────────────────────────
  const runningKcal  = Math.round(KCAL_PER_KM_PER_KG * weight * distanceKm);
  const verticalKcal = Math.round(KCAL_PER_M_VERT_PER_KG * weight * verticalGainM / 100);

  // Heat multiplier: +5% per degree above 25°C, humidity adds +3% above 70%
  const heatMultiplier = 1
    + Math.max(0, (maxTempCelsius - 25) * 0.05)
    + (humidityPercent > 70 ? (humidityPercent - 70) * 0.003 : 0);

  const totalEnergyDemand = Math.round((runningKcal + verticalKcal) * heatMultiplier);

  // ── Step 3: Absorbable energy (gut ceiling) ───────────────────────────────
  const absorbableKcal    = Math.round(MAX_GUT_ABSORPTION * estimatedFinishHrs);
  const energyDeficitKcal = Math.max(0, totalEnergyDemand - absorbableKcal);
  const deficitPercent    = Math.round((energyDeficitKcal / totalEnergyDemand) * 100);

  // ── Step 4: Fueling split by athlete habit ────────────────────────────────
  const gelRatio       = clamp(avgGelRatio) / 100;
  const realFoodRatio  = 1 - gelRatio;

  const gelKcalTotal       = Math.round(absorbableKcal * gelRatio);
  const realFoodKcalTotal  = Math.round(absorbableKcal * realFoodRatio);

  const gelUnitsTotal      = Math.ceil(gelKcalTotal / GEL_KCAL);
  const realFoodGramsTotal = Math.round(realFoodKcalTotal / REAL_FOOD_KCAL_PER_G);

  // Fueling events count
  const fuelingEvents = Math.floor((estimatedFinishHrs * 60) / fuelingFrequencyMin);

  // ── Step 5: Per-checkpoint breakdown ─────────────────────────────────────
  // v2.0: if registry checkpoints[] available → use real km marks.
  // Fallback: even distribution (legacy / custom races).
  const effectiveCPs  = effectiveCpCount;
  const kmPerSegment  = distanceKm / effectiveCPs;
  const hrsPerSegment = estimatedFinishHrs / effectiveCPs;
  const kcalPerSegment = Math.round(absorbableKcal / effectiveCPs);

  const checkpointRows = Array.from({ length: effectiveCPs }, (_, i) => {
    const isFinish     = i === effectiveCPs - 1;

    // v2.0: real km from registry, legacy: last item = finish at distanceKm
    const cumulativeKm = hasRegistryCps
      ? (checkpoints[i]?.kmMark ?? Math.round(kmPerSegment * (i + 1)))
      : (isFinish ? distanceKm : Math.round(kmPerSegment * (i + 1)));

    const cpLabel = hasRegistryCps
      ? (checkpoints[i]?.cpLabel ?? `CP${i + 1}`)
      : (isFinish ? "FINISH" : `CP${i + 1}`);

    // Estimate cumulative hours proportionally to km position
    const cumulativeHrs = parseFloat(
      ((cumulativeKm / distanceKm) * estimatedFinishHrs).toFixed(2)
    );

    const segmentGelUnits     = Math.ceil((kcalPerSegment * gelRatio) / GEL_KCAL);
    const segmentRealFoodG    = Math.round((kcalPerSegment * realFoodRatio) / REAL_FOOD_KCAL_PER_G);

    // Hydration: base 500ml/hr, +200ml if hot, +150ml if humid
    const hydrationMlPerHr = 500
      + (maxTempCelsius > 28 ? 200 : 0)
      + (humidityPercent > 70 ? 150 : 0);
    const segHrs = i === 0 ? cumulativeHrs : cumulativeHrs - parseFloat(
      (((hasRegistryCps ? (checkpoints[i-1]?.kmMark ?? kmPerSegment * i) : kmPerSegment * i) / distanceKm) * estimatedFinishHrs).toFixed(2)
    );
    const segmentHydrationMl = Math.round(hydrationMlPerHr * Math.max(segHrs, 0.5));

    return {
      cp:               cpLabel,
      kmMark:           cumulativeKm,
      estimatedTimeHrs: cumulativeHrs,
      kcalNeeded:       kcalPerSegment,
      gelUnits:         segmentGelUnits,
      realFoodGrams:    segmentRealFoodG,
      hydrationMl:      segmentHydrationMl,
      // v2.0: passthrough registry fields if available
      hasFood:          hasRegistryCps ? (checkpoints[i]?.hasFood ?? true) : true,
      hasDroppingBag:   hasRegistryCps ? (checkpoints[i]?.hasDroppingBag ?? false) : false,
    };
  });

  // ── Step 6: Risk flags ────────────────────────────────────────────────────
  const riskFlags = [];

  if (deficitPercent > 20)
    riskFlags.push({
      flag: "ENERGY_DEFICIT",
      severity: deficitPercent > 40 ? "warning" : "info",
      detail: `Body needs ${totalEnergyDemand} kcal — gut can absorb ~${absorbableKcal} kcal (${deficitPercent}% gap). `
        + (deficitPercent > 40
          ? "High deficit — body will burn fat reserves. Prioritize absorbable carbs, avoid heavy foods mid-race."
          : "Normal for ultras — body uses fat reserves for the deficit. Stay consistent with fueling cadence."),
    });

  if (gelRatio > 0.7)
    riskFlags.push({
      flag: "GUT_RISK",
      severity: "warning",
      detail: `${Math.round(gelRatio * 100)}% gel ratio — high GI stress risk over ${Math.round(estimatedFinishHrs)}hrs. Consider shifting toward real food.`,
    });

  if (heatMultiplier > 1.1)
    riskFlags.push({
      flag: "HEAT_DEMAND",
      severity: "info",
      detail: `Heat adds ~${Math.round((heatMultiplier - 1) * 100)}% energy demand. Hydration and electrolytes critical.`,
    });

  if (fuelingFrequencyMin > 60)
    riskFlags.push({
      flag: "FUELING_GAPS",
      severity: "info",
      detail: `Fueling every ${fuelingFrequencyMin} min may leave energy gaps on technical segments. Consider 30–45 min intervals.`,
    });

  // ── Step 7: Confidence ────────────────────────────────────────────────────
  // Phase 1 confidence lower than Phase 2 (GPX)
  const hasExpectedTime  = expectedFinishHrs !== null;
  const hasHabitData     = avgGelRatio !== 50; // non-default = real data
  const confidenceScore  = 40 + (hasExpectedTime ? 25 : 0) + (hasHabitData ? 20 : 0);
  const confidenceNote   = confidenceScore < 60
    ? "Phase 1 estimate — improve accuracy by logging expected finish time and training fueling data"
    : "Phase 1 estimate — upload GPX in pre-race phase for segment-level precision";

  return {
    // Summary
    estimatedFinishHrs,
    totalEnergyDemand,
    absorbableKcal,
    energyDeficitKcal,
    deficitPercent,

    // Totals
    gelUnitsTotal,
    realFoodGramsTotal,
    gelRatioPct:      Math.round(gelRatio * 100),
    realFoodRatioPct: Math.round(realFoodRatio * 100),
    fuelingEvents,
    fuelingFrequencyMin,

    // Per-checkpoint — v2.0: real km marks if registry CPs available
    checkpoints:    checkpointRows,
    hasRegistryCps,

    // Risk
    riskFlags,

    // Fueling profile resolution
    fuelingSource:  resolved.source,
    fuelingSrcNote: resolved.note,

    // Meta
    confidenceScore,
    confidenceNote,
    phase: hasRegistryCps ? "2_registry_cps" : "1_manual",
  };
}

// ── Carried Food Item Types ───────────────────────────────────────────────────
// Catalog of item types ZenX knows how to recommend.
// Phase 2 (D3): user can customize this list per race.
const ITEM_CATALOG = {
  gel: {
    name:      "Energy Gel",
    nameVi:    "Gel năng lượng",
    kcalEach:  100,
    weightG:   32,
    category:  "gel",
    cadenceKm: 20,   // 1 per 20km default
  },
  liquidCarbs: {
    name:      "Liquid Carbs (500ml)",
    nameVi:    "Nước carbs (500ml)",
    kcalEach:  200,
    weightG:   500,
    category:  "liquid",
    cadenceKm: 25,
  },
  solidBar: {
    name:      "Energy Bar / Lương khô",
    nameVi:    "Lương khô / thanh năng lượng",
    kcalEach:  100,
    weightG:   40,
    category:  "solid",
    cadenceKm: 20,
  },
  cracker: {
    name:      "Crackers / Bánh quy",
    nameVi:    "Bánh quy",
    kcalEach:  20,
    weightG:   15,
    category:  "solid",
    cadenceKm: null,  // snack, not cadence-based
  },
  instantNoodle: {
    name:      "Instant Noodle / Phở gói",
    nameVi:    "Mì / Phở gói",
    kcalEach:  200,
    weightG:   65,
    category:  "hot_food",
    cadenceKm: null,  // drop bag only
  },
  bcaa: {
    name:      "BCAA / Electrolytes",
    nameVi:    "BCAA / Điện giải",
    kcalEach:  0,
    weightG:   5,
    category:  "supplement",
    cadenceKm: null,
  },
};

/**
 * computeCarriedFoodList — What to carry for the race
 *
 * Builds a concrete packing list split across:
 *   vest/pack (on body), drop bag (at specific CPs)
 *
 * @param {object} fuelingPlan        — output of computeFuelingPlan()
 * @param {object} raceData           — { distanceKm, checkpointCount, checkpoints[],
 *                                       cpFoodAvailability, hasDropBag, dropBagCpKm }
 * @param {object} gutProfile         — { gelTolerance, liquidCarbsOk, realFoodRaceOk }
 * @param {object} predictionOutputs  — { perCpCutoffStatus[], cpTimeline[], estimatedPaceMinPerKm }
 * @returns {object}                  — { vest[], dropBag[], cpStrategy[], packingNotes[] }
 */
function computeCarriedFoodList(
  fuelingPlan       = {},
  raceData          = {},
  gutProfile        = {},
  predictionOutputs = {},
) {
  const {
    distanceKm        = 50,
    checkpointCount   = 5,
    checkpoints       = [],     // v2.0: registry CP docs [{cpLabel, kmMark, hasFood, hasDroppingBag}]
    cpFoodAvailability = "full",
    hasDropBag        = false,
    dropBagCpKm       = null,
    estimatedFinishHrs = fuelingPlan.estimatedFinishHrs ?? 10,
  } = raceData;

  const gelRatio      = (fuelingPlan.gelRatioPct ?? 10) / 100;
  const canUseLiquid  = gutProfile.liquidCarbsOk !== false;
  const canUseGel     = (gutProfile.gelTolerance ?? "moderate") !== "none";
  const cpHasHotFood  = cpFoodAvailability === "full";
  const cpHasSnacks   = cpFoodAvailability !== "gel_only";

  // ── Gel packs ──────────────────────────────────────────────────────────────
  // Use gelUnitsTotal from fuelingPlan directly — it's already computed correctly
  // from absorbableKcal × gelRatio / 100kcal per gel.
  // Split: ~60% in vest (between CPs), remainder in drop bag if available.
  const gelUnitsTotal  = fuelingPlan.gelUnitsTotal ?? 0;
  const gelCarried     = canUseGel && gelUnitsTotal > 0
    ? (hasDropBag ? Math.ceil(gelUnitsTotal * 0.6) : gelUnitsTotal)
    : 0;
  const gelDropBag     = hasDropBag && canUseGel
    ? Math.max(0, gelUnitsTotal - gelCarried)
    : 0;
  const gelCadenceKm   = gelCarried > 0
    ? Math.round(distanceKm / gelUnitsTotal)  // cadence over full race
    : 20;

  // ── Liquid carbs ───────────────────────────────────────────────────────────
  const liquidUnitsCarried = canUseLiquid ? 2 : 0;  // 2 soft flasks in vest
  const liquidDropBag      = hasDropBag && canUseLiquid ? 2 : 0;

  // ── Solid backup (lương khô, bánh quy) ────────────────────────────────────
  // 1 per 20km as backup — reduced if CP has full food
  const cpReliefFactor  = cpHasHotFood ? 0.4 : cpHasSnacks ? 0.6 : 1.0;
  const solidUnits      = Math.max(2, Math.ceil((distanceKm / 20) * cpReliefFactor));
  const solidVest       = hasDropBag ? Math.ceil(solidUnits * 0.6) : solidUnits;
  const solidDropBag    = hasDropBag ? Math.ceil(solidUnits * 0.4) : 0;

  // ── Crackers / light snacks ────────────────────────────────────────────────
  const crackerUnits    = cpHasSnacks ? 4 : 10;
  const crackerVest     = hasDropBag ? Math.ceil(crackerUnits * 0.6) : crackerUnits;
  const crackerDropBag  = hasDropBag ? Math.ceil(crackerUnits * 0.4) : 0;

  // ── Hot food drop bag ──────────────────────────────────────────────────────
  const hotFoodDropBag  = hasDropBag && estimatedFinishHrs > 12 ? 1 : 0;

  // ── BCAA / electrolytes ────────────────────────────────────────────────────
  // 1 per 45-60min. Cap vest at 8 — rest in drop bag if available.
  const bcaaTotal   = Math.round(estimatedFinishHrs);
  const bcaaVestMax = 8;
  const bcaaVest    = Math.min(bcaaVestMax, bcaaTotal);
  const bcaaDropBag = hasDropBag ? Math.max(0, bcaaTotal - bcaaVest) : 0;

  // ── Build item lists ───────────────────────────────────────────────────────
  const vest = [];
  const dropBag = [];

  if (canUseGel && gelCarried > 0)
    vest.push({ ...ITEM_CATALOG.gel, qty: gelCarried,
      note: `1 per ~${gelCadenceKm}km · ${gelUnitsTotal} total race` });

  if (canUseLiquid)
    vest.push({ ...ITEM_CATALOG.liquidCarbs, qty: liquidUnitsCarried,
      note: "2 soft flasks in vest — refill at CPs" });

  if (solidVest > 0)
    vest.push({ ...ITEM_CATALOG.solidBar, qty: solidVest,
      note: cpHasHotFood ? "Backup between CPs" : "Primary carried fuel" });

  if (crackerVest > 0)
    vest.push({ ...ITEM_CATALOG.cracker, qty: crackerVest,
      note: "Light snack — easy to eat on the move" });

  if (bcaaVest > 0)
    vest.push({ ...ITEM_CATALOG.bcaa, qty: bcaaVest,
      note: bcaaTotal > bcaaVestMax
        ? `${bcaaVest} in vest · ${bcaaDropBag} in drop bag`
        : `~1/hr · ${bcaaVest} packs total` });

  // Drop bag items
  if (hasDropBag) {
    if (gelDropBag > 0)
      dropBag.push({ ...ITEM_CATALOG.gel, qty: gelDropBag,
        note: `Restock at drop bag CP (km ${dropBagCpKm ?? "?"})` });

    if (liquidDropBag > 0)
      dropBag.push({ ...ITEM_CATALOG.liquidCarbs, qty: liquidDropBag,
        note: "Refill flasks at drop bag CP" });

    if (solidDropBag > 0)
      dropBag.push({ ...ITEM_CATALOG.solidBar, qty: solidDropBag,
        note: "Restock solid backup" });

    if (crackerDropBag > 0)
      dropBag.push({ ...ITEM_CATALOG.cracker, qty: crackerDropBag, note: "" });

    if (hotFoodDropBag > 0)
      dropBag.push({ ...ITEM_CATALOG.instantNoodle, qty: 1,
        note: "Hot meal at drop bag — critical for races >12hrs" });

    if (bcaaDropBag > 0)
      dropBag.push({ ...ITEM_CATALOG.bcaa, qty: bcaaDropBag,
        note: "Restock supplements" });
  }

  // ── Per-CP eating strategy ─────────────────────────────────────────────────
  // v2.0: if registry checkpoints[] provided → use real km marks + hasFood/hasDroppingBag.
  // Legacy fallback: even distribution with checkpointCount.
  //
  // Real-world ultra pattern:
  //   MAIN meal every ~30km (hot food: cơm, mì ly, trứng...)
  //   SNACK between mains every ~10km (bánh mì, khoai, cháo gói...)
  //   GEL_ONLY if CP has no food supply
  const hasRegistryCps = Array.isArray(checkpoints) && checkpoints.length > 0;
  const effectiveCpList = hasRegistryCps
    ? checkpoints
    : Array.from({ length: Math.max(checkpointCount, 1) }, (_, i) => ({
        cpLabel:        `CP${i + 1}`,
        kmMark:         Math.round((distanceKm / Math.max(checkpointCount, 1)) * (i + 1)),
        hasFood:        cpFoodAvailability !== "gel_only",
        hasDroppingBag: hasDropBag && dropBagCpKm != null
          && Math.abs(Math.round((distanceKm / Math.max(checkpointCount, 1)) * (i + 1)) - dropBagCpKm)
             < (distanceKm / Math.max(checkpointCount, 1)) / 2,
      }));

  const kmPerCP         = distanceKm / Math.max(effectiveCpList.length, 1);
  const mainMealEveryKm = 30;
  let   nextMainKm      = mainMealEveryKm;

  const { perCpCutoffStatus = [], cpTimeline = [] } = predictionOutputs;

  // Build lookup maps keyed by cpLabel for O(1) merge
  const cutoffByLabel   = {};
  const timelineByLabel = {};
  perCpCutoffStatus.forEach(cp => { cutoffByLabel[cp.cpLabel]   = cp; });
  cpTimeline.forEach(cp        => { timelineByLabel[cp.cpLabel] = cp; });

  const cpStrategy = effectiveCpList.map((cpEntry, i) => {
    const cpKm    = cpEntry.kmMark ?? Math.round(kmPerCP * (i + 1));
    const cpLabel = cpEntry.cpLabel ?? `CP${i + 1}`;

    // Registry: use actual hasFood / hasDroppingBag; Legacy: infer from cpFoodAvailability
    const cpActualHasFood  = hasRegistryCps
      ? (cpEntry.hasFood ?? true)
      : cpFoodAvailability !== "gel_only";
    const isDropBagCP = hasRegistryCps
      ? (cpEntry.hasDroppingBag ?? false)
      : (hasDropBag && dropBagCpKm != null && Math.abs(cpKm - dropBagCpKm) < kmPerCP / 2);
    const isLastCP    = i === effectiveCpList.length - 1;

    // Meal type
    let mealType;
    if (!cpActualHasFood) {
      mealType = "gel_only";
    } else if (isDropBagCP || isLastCP || cpKm >= nextMainKm) {
      mealType = "main";
      while (nextMainKm <= cpKm) nextMainKm += mainMealEveryKm;
    } else {
      mealType = "snack";
    }

    const kcalTarget    = mealType === "main" ? 450 : mealType === "snack" ? 180 : 100;
    const mainExamples  = "Cơm / mì ly / cháo nóng · trứng · thịt";
    const snackExamples = "Bánh mì / khoai luộc / cháo gói";

    const action = isDropBagCP
      ? `Restock drop bag · ${mainExamples} · check gear`
      : mealType === "main"
        ? `Sit down · ${mainExamples} · refill flasks`
        : mealType === "snack"
          ? `Quick stop · ${snackExamples} · refill water`
          : "Keep moving · take gel · refill at station";

    // COT intelligence from predictionEngine
    const cutoffInfo   = cutoffByLabel[cpLabel]   ?? null;
    const timelineInfo = timelineByLabel[cpLabel] ?? null;

    return {
      cpLabel,
      kmMark:             cpKm,
      isDropBagCP,
      mealType,
      kcalTarget,
      action,
      // COT data — null if no perCpCutoffs provided
      cotHrsFromStart:      cutoffInfo?.cotHrsFromStart    ?? null,
      estimatedTimeAtCpHrs: cutoffInfo?.estimatedTimeAtCpHrs ?? null,
      marginHrs:            cutoffInfo?.marginHrs           ?? null,
      cutoffStatus:         cutoffInfo?.cutoffStatus        ?? null,
      estimatedVnTime:      timelineInfo?.estimatedVnTime   ?? null,
      dayOffset:            timelineInfo?.dayOffset          ?? null,
    };
  });

  // ── Packing notes ──────────────────────────────────────────────────────────
  const packingNotes = [];

  if (!canUseGel)
    packingNotes.push({ type:"info", text:"Gel excluded — gut intolerance. Rely on liquid carbs + real food." });

  if (cpFoodAvailability === "gel_only")
    packingNotes.push({ type:"warning", text:"CPs only provide gel/liquid — pack more solid food than usual." });

  if (estimatedFinishHrs > 20)
    packingNotes.push({ type:"warning", text:"Race >20hrs — night segment likely. Pack extra solid food for low-appetite hours." });

  if (!hasDropBag && distanceKm > 80)
    packingNotes.push({ type:"info", text:"No drop bag — all nutrition must fit in vest. Consider asking race org about drop bag option." });

  if (cpHasHotFood)
    packingNotes.push({ type:"info", text:"BTC provides hot food at major CPs — eat main meals there, carry lighter." });

  // ── Total carried weight estimate ──────────────────────────────────────────
  const totalCarriedWeightG = vest.reduce((sum, item) => {
    return sum + (item.weightG ?? 0) * item.qty;
  }, 0);

  return {
    vest,
    dropBag,
    cpStrategy,
    packingNotes,
    totalCarriedWeightG,
    hasDropBag,
    dropBagCpKm,
    phase: hasRegistryCps ? "2_registry_cps" : "1_manual",
  };
}

/**
 * buildFuelingRaceData — D3-S3 helper
 *
 * Normalize a race doc v3 (from loadRaceWithCheckpoints) into the
 * shape expected by computeFuelingPlan() and computeCarriedFoodList().
 *
 * Call this in RacePage before passing data to fuelingEngine.
 *
 * @param {object} raceWithCps — output of loadRaceWithCheckpoints()
 * @param {object} [envFeatures] — from environmentEngine
 * @returns {object} — raceData ready for computeFuelingPlan()
 */
function buildFuelingRaceData(raceWithCps, envFeatures = {}) {
  const { _snapshot = {}, structure = {}, _checkpoints = [] } = raceWithCps;

  const distanceKm    = _snapshot.distanceKm    ?? structure.distanceKm    ?? 50;
  const verticalGainM = _snapshot.elevationGain ?? structure.verticalGainM ?? 2000;

  // Normalize _checkpoints to fuelingEngine CP format
  // (perCpCutoffs[] from raceEngine, or raw Firestore CPs)
  const checkpoints = _checkpoints.map(cp => ({
    cpLabel:        cp.code ?? cp.name ?? cp.cpLabel ?? `CP${cp.order}`,
    kmMark:         cp.distanceFromStartKm ?? cp.kmMark ?? null,
    hasFood:        cp.hasServices ?? cp.hasFood ?? true,
    hasDroppingBag: cp.hasDroppingBag ?? false,
  })).filter(cp => cp.kmMark != null);

  return {
    distanceKm,
    verticalGainM,
    checkpoints,                         // v2.0: real km marks
    checkpointCount: checkpoints.length || (structure.checkpointCount ?? 5),
    maxTempCelsius:  envFeatures.temperature ?? 25,
    humidityPercent: envFeatures.humidity    ?? 60,
    isMultiDay:      _snapshot.isMultiDay ?? structure.isMultiDay ?? false,
    cpFoodAvailability: structure.cpFoodAvailability ?? "full",
    hasDropBag:      structure.hasDropBag  ?? false,
    dropBagCpKm:     structure.dropBagCpKm ?? null,
  };
}

// ===== athleteEngine.js =====
// ZenX Ultra — Athlete Profile Engine v1.0

function computeAthleteFeatures(profile = {}) {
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

// ===== checklistEngine.js =====
/**
 * checklistEngine.js
 * ZenX Ultra — Pre-Race Checklist Engine
 * Version: v3.0
 * Phase: D3-S3 — Registry-aware gear checklist
 *
 * v3.0 changes:
 * - computeGearChecklist() now accepts registryGear param:
 *   { mandatory: [{itemId, penaltyType}], recommended: [itemId] }
 *   sourced from race doc mandatoryGear[] + recommendedGear[]
 * - resolveTemplate() dependency REMOVED — engine no longer uses raceTemplates/
 * - Registry gear items win over engine-computed items on same itemId
 * - buildChecklistRaceData() helper: normalize race doc v3 → checklistEngine input
 * - Legacy path: if registryGear not provided, engine runs in standalone mode
 *   (engine-computed items only — same behavior as v2.0 without a template match)
 * - computeChecklist() updated: raceOrg param deprecated, registryGear param added
 *
 * v2.0 changes (reference):
 * - computeGearChecklist() accepted optional raceTemplate param
 * - mergeChecklistItems() merged race-org mandatory items with engine items
 * - computeChecklist() accepted raceOrg field, resolved template automatically
 *
 * Architecture: Signal → Model → Context → Execution → Prediction → AI
 */

// No raceTemplates import in v3 — gear comes from Firestore registry via race doc

// ─────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────

const NUTRITION_CATEGORIES = {
  GEL:        "gel",
  LIQUID:     "liquid",
  SOLID:      "solid",
  HOT_FOOD:   "hot_food",
  SUPPLEMENT: "supplement",
  ELECTROLYTE:"electrolyte",
};

const GEAR_CATEGORIES = {
  MANDATORY:   "mandatory",
  SAFETY:      "safety",
  NAVIGATION:  "navigation",
  CLOTHING:    "clothing",
  FOOTWEAR:    "footwear",
  HYDRATION:   "hydration",
  RECOVERY:    "recovery",
  OPTIONAL:    "optional",
};

const PRIORITY = {
  CRITICAL: "critical",
  HIGH:     "high",
  MEDIUM:   "medium",
  LOW:      "low",
};

// ─────────────────────────────────────────────
// REGISTRY GEAR MERGE (replaces raceTemplates)
// ─────────────────────────────────────────────

/**
 * mergeChecklistItems — registry items win over engine items on same id.
 *
 * Inlined from raceTemplates/index.js — no longer an external dependency.
 *
 * @param {Array} registryItems  — from normalizeRegistryGearItems()
 * @param {Array} engineItems    — from engine-computed items
 * @returns {Array}              — merged, registry priority
 */
function mergeChecklistItems(registryItems = [], engineItems = []) {
  const registryIds = new Set(registryItems.map(i => i.id));
  const uniqueEngineItems = engineItems.filter(i => !registryIds.has(i.id));
  return [...registryItems, ...uniqueEngineItems];
}

/**
 * normalizeRegistryGearItems — convert Firestore gear item format to checklist item format.
 *
 * Input (from gearItems/{itemId} collection + race mandatoryGear[]/recommendedGear[]):
 * {
 *   itemId,         ← from mandatoryGear[] ref
 *   penaltyType,    ← normalized: "dsq"|"time"|"warn"|"weather"|"weather"|null
 *   nameEn, nameVi,
 *   category,
 *   weightG,
 *   checklistPriority,  ← "critical"|"high"|"medium"|"low"
 *   description, descriptionVi,
 *   usageContext[],
 *   isMandatory,    ← true if from mandatoryGear[], false if recommendedGear[]
 * }
 *
 * Output (checklist item format):
 * {
 *   id, category, label, quantity, unit, priority, note,
 *   isMandatory, penaltyType, condition, officialNote, weightG, source: "registry"
 * }
 *
 * @param {Array} mandatoryGear   — from race doc mandatoryGear[] (populated from gearItems)
 * @param {Array} recommendedGear — from race doc recommendedGear[] (populated from gearItems)
 * @param {string} lang           — "vi" | "en"
 * @returns {{ mandatory: Array, recommended: Array }}
 */
function normalizeRegistryGearItems(mandatoryGear = [], recommendedGear = [], lang = "vi") {
  // Normalize penaltyType: support both legacy ("disqualification"|"time_penalty") and new ("dsq"|"time"|"warn")
  const normalizePenalty = (p) => {
    if (!p) return null;
    if (p === "disqualification") return "dsq";
    if (p === "time_penalty")     return "time";
    if (p === "warning")          return "warn";
    return p; // already normalized ("dsq"|"time"|"warn"|"weather"|"weather")
  };

  const normalize = (items, isMandatory) => items
    .filter(item => item && item.itemId)
    .map(item => ({
      id:           item.itemId,
      category:     _mapGearCategory(item.category),
      label:        lang === "vi" ? (item.nameVi || item.nameEn || item.itemId) : (item.nameEn || item.itemId),
      quantity:     1,
      unit:         "pcs",
      priority:     item.checklistPriority ?? (isMandatory ? PRIORITY.CRITICAL : PRIORITY.MEDIUM),
      note:         lang === "vi" ? (item.descriptionVi || item.description || "") : (item.description || ""),
      isMandatory,
      penaltyType:  normalizePenalty(item.penaltyType),
      condition:    item.condition    ?? null,   // null | "weather" | "weather"
      officialNote: lang === "vi"
        ? (item.officialNoteVi || item.officialNote || null)
        : (item.officialNote   || null),
      weightG:      item.weightG      ?? null,
      source:       "registry",
    }));

  return {
    mandatory:   normalize(mandatoryGear,   true),
    recommended: normalize(recommendedGear, false),
  };
}

/** Map gearItems.category → GEAR_CATEGORIES keys */
function _mapGearCategory(category) {
  const MAP = {
    navigation:    GEAR_CATEGORIES.NAVIGATION,
    safety:        GEAR_CATEGORIES.SAFETY,
    clothing:      GEAR_CATEGORIES.CLOTHING,
    footwear:      GEAR_CATEGORIES.FOOTWEAR,
    hydration:     GEAR_CATEGORIES.HYDRATION,
    nutrition:     GEAR_CATEGORIES.MANDATORY,
    recovery:      GEAR_CATEGORIES.RECOVERY,
    mandatory:     GEAR_CATEGORIES.MANDATORY,
    communication: GEAR_CATEGORIES.MANDATORY,
    lighting:      GEAR_CATEGORIES.MANDATORY,
  };
  return MAP[category] ?? GEAR_CATEGORIES.OPTIONAL;
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

function estimateRaceDurationHrs(raceData, athleteFeatures, prediction = null) {
  if (prediction?.estimatedFinishHrs && !isNaN(prediction.estimatedFinishHrs)) {
    return prediction.estimatedFinishHrs;
  }

  const { distanceKm = 50, elevationGain = 2000, terrainType = "moderate" } = raceData;
  const { experienceLevel = "intermediate" } = athleteFeatures || {};

  const basePace = {
    beginner:     { runnable: 9, moderate: 11, technical: 14 },
    intermediate: { runnable: 7, moderate: 9,  technical: 12 },
    advanced:     { runnable: 6, moderate: 7.5, technical: 10 },
    elite:        { runnable: 5, moderate: 6.5, technical: 8.5 },
  };

  const terrain = terrainType || "moderate";
  const level = experienceLevel || "intermediate";
  const paceMinPerKm = (basePace[level] || basePace.intermediate)[terrain] || 9;
  const elevationPenaltyMin = (elevationGain / 10);
  const totalMin = distanceKm * paceMinPerKm + elevationPenaltyMin;

  return Math.round((totalMin / 60) * 10) / 10;
}

function hasNightSegment(raceData, estimatedDurationHrs) {
  if (raceData.isMultiDay) return true;

  const startHour = raceData.startTime
    ? parseInt(raceData.startTime.split(":")[0], 10)
    : 6;

  const endHour = (startHour + estimatedDurationHrs) % 24;

  if (estimatedDurationHrs >= 8) return true;
  if (startHour < 6 || endHour > 19 || endHour < startHour) return true;

  return false;
}

function heatStressLevel(envFeatures) {
  if (!envFeatures) return "none";
  const { thermalStressIndex, temperature } = envFeatures;

  if (thermalStressIndex >= 3 || temperature >= 35) return "high";
  if (thermalStressIndex >= 2 || temperature >= 28) return "moderate";
  if (temperature >= 22) return "low";
  return "none";
}

function roundUpQty(val, step = 5) {
  return Math.ceil(val / step) * step;
}

// ─────────────────────────────────────────────
// NUTRITION CHECKLIST (unchanged from v1.0)
// ─────────────────────────────────────────────

function computeNutritionChecklist(
  raceData,
  athleteFeatures,
  envFeatures,
  fuelingProfile,
  prediction = null
) {
  const durationHrs = estimateRaceDurationHrs(raceData, athleteFeatures, prediction);
  const heat = heatStressLevel(envFeatures);
  const isMultiDay = raceData.isMultiDay || false;
  const nightRace = hasNightSegment(raceData, durationHrs);

  const kcalPerHour = fuelingProfile?.kcalPerHour || 220;
  const hydrationMlPerHour = fuelingProfile?.hydrationMlPerHour || 500;
  const gutSensitivity = fuelingProfile?.gutSensitivity || athleteFeatures?.gutProfile?.sensitivity || "normal";

  const totalKcal = Math.round(kcalPerHour * durationHrs);
  const totalWaterMl = Math.round(hydrationMlPerHour * durationHrs);

  const distribution = {
    sensitive: { gel: 0.55, liquid: 0.30, solid: 0.10, hot_food: 0.05 },
    normal:    { gel: 0.40, liquid: 0.25, solid: 0.25, hot_food: 0.10 },
    iron:      { gel: 0.30, liquid: 0.20, solid: 0.35, hot_food: 0.15 },
  };
  const dist = distribution[gutSensitivity] || distribution.normal;

  const gelKcal   = Math.round(totalKcal * dist.gel);
  const solidKcal = Math.round(totalKcal * dist.solid);
  const hotKcal   = isMultiDay ? Math.round(totalKcal * dist.hot_food) : 0;

  const GEL_KCAL  = 100;
  const BAR_KCAL  = 200;
  const RICE_KCAL = 150;

  const gelCount  = Math.ceil(gelKcal / GEL_KCAL);
  const barCount  = Math.ceil(solidKcal / BAR_KCAL);
  const hotCount  = isMultiDay ? Math.ceil(hotKcal / RICE_KCAL) : 0;

  const carryWaterMl    = Math.min(1500, totalWaterMl);
  const electrolyteTab  = roundUpQty(Math.ceil(durationHrs / 1.5), 5);
  const heatMultiplier  = heat === "high" ? 1.3 : heat === "moderate" ? 1.15 : 1.0;
  const adjustedWaterMl = Math.round(carryWaterMl * heatMultiplier);
  const adjustedElectrolyte = heat !== "none"
    ? roundUpQty(Math.ceil(electrolyteTab * 1.2), 5)
    : electrolyteTab;

  const caffeineDoses = nightRace ? Math.ceil(durationHrs / 4) : 0;

  const items = [];

  items.push({
    id: "gel_main",
    category: NUTRITION_CATEGORIES.GEL,
    label: "Energy Gels",
    quantity: gelCount,
    unit: "gels",
    kcal: gelCount * GEL_KCAL,
    priority: PRIORITY.CRITICAL,
    note: gutSensitivity === "sensitive"
      ? "Chọn gel không caffeine, test trước race"
      : "Mix caffeinated gels từ km 30+ hoặc giờ thứ 4+",
  });

  if (barCount > 0) {
    items.push({
      id: "solid_bars",
      category: NUTRITION_CATEGORIES.SOLID,
      label: "Energy Bars / Real Food",
      quantity: barCount,
      unit: "portions",
      kcal: barCount * BAR_KCAL,
      priority: gutSensitivity === "sensitive" ? PRIORITY.MEDIUM : PRIORITY.HIGH,
      note: gutSensitivity === "sensitive"
        ? "Chuối, khoai lang, bánh gạo — tránh sữa và chất béo cao"
        : "Dates, nut bars, bánh mì, sandwiches nhỏ",
    });
  }

  if (hotCount > 0 && isMultiDay) {
    items.push({
      id: "hot_food",
      category: NUTRITION_CATEGORIES.HOT_FOOD,
      label: "Hot Meals at CP",
      quantity: hotCount,
      unit: "meals",
      kcal: hotCount * RICE_KCAL,
      priority: PRIORITY.HIGH,
      note: "Cơm, mì gói, nước dùng — ưu tiên CP lớn (km 50+)",
    });
  }

  items.push({
    id: "water",
    category: NUTRITION_CATEGORIES.LIQUID,
    label: "Water (carry capacity)",
    quantity: adjustedWaterMl,
    unit: "ml",
    priority: PRIORITY.CRITICAL,
    note: heat === "high"
      ? `Nhiệt độ cao — tăng hydration +30%. Target ${adjustedWaterMl}ml/hr`
      : `Target ${hydrationMlPerHour}ml/hr, resupply tại CPs`,
  });

  items.push({
    id: "electrolyte",
    category: NUTRITION_CATEGORIES.ELECTROLYTE,
    label: "Electrolyte Tabs / Powder",
    quantity: adjustedElectrolyte,
    unit: "tabs",
    priority: PRIORITY.HIGH,
    note: heat !== "none"
      ? "Sodium mất nhanh hơn trong nhiệt — 1 tab per 45min"
      : "1 tab per 1.5hr, uống cùng nước lạnh",
  });

  if (caffeineDoses > 0) {
    items.push({
      id: "caffeine",
      category: NUTRITION_CATEGORIES.SUPPLEMENT,
      label: "Caffeine Gels / Tabs",
      quantity: caffeineDoses,
      unit: "doses",
      priority: PRIORITY.HIGH,
      note: `Race đêm — dùng từ giờ thứ ${Math.round(durationHrs * 0.5)} trở đi`,
    });
  }

  if (gutSensitivity === "sensitive" || durationHrs > 10) {
    items.push({
      id: "anti_nausea",
      category: NUTRITION_CATEGORIES.SUPPLEMENT,
      label: "Anti-Nausea Tabs (Gừng / Zofran)",
      quantity: 3,
      unit: "tabs",
      priority: gutSensitivity === "sensitive" ? PRIORITY.HIGH : PRIORITY.MEDIUM,
      note: "Dùng khi buồn nôn bắt đầu, không đợi trầm trọng",
    });
  }

  if (heat === "high" || raceData.distanceKm >= 80) {
    items.push({
      id: "salt_tabs",
      category: NUTRITION_CATEGORIES.ELECTROLYTE,
      label: "Salt Tabs (SaltStick / similar)",
      quantity: roundUpQty(Math.ceil(durationHrs / 2), 5),
      unit: "tabs",
      priority: PRIORITY.MEDIUM,
      note: "1 tab per 2hr, đặc biệt quan trọng khi mồ hôi nhiều",
    });
  }

  return {
    items,
    meta: {
      estimatedDurationHrs: durationHrs,
      totalKcalTarget: totalKcal,
      totalWaterMlTarget: Math.round(totalWaterMl * heatMultiplier),
      gutSensitivity,
      heatLevel: heat,
      nightRace,
      isMultiDay,
    },
  };
}

// ─────────────────────────────────────────────
// GEAR CHECKLIST v2.0 — with race template merge
// ─────────────────────────────────────────────

/**
 * computeGearChecklist
 *
 * v3.0: accepts registryGear param (from race doc mandatoryGear[]/recommendedGear[])
 *       instead of raceTemplate (deprecated raceTemplates/ system).
 *
 * @param {object} raceData         — race fields
 * @param {object} athleteFeatures  — from athleteEngine
 * @param {object} envFeatures      — from environmentEngine
 * @param {object|null} registryGear — pre-normalized registry items:
 *   { mandatory: ChecklistItem[], recommended: ChecklistItem[] }
 *   Pass result of normalizeRegistryGearItems() or null for standalone mode.
 * @param {string} [lang]           — "vi" | "en"
 * @returns {{ items, meta, templateMeta }}
 */
function computeGearChecklist(raceData, athleteFeatures, envFeatures, registryGear = null, lang = "vi") {
  const { distanceKm = 50, elevationGain = 2000, terrainType = "moderate", isMultiDay = false } = raceData;
  const heat   = heatStressLevel(envFeatures);
  const rain   = envFeatures?.rainCondition || "none";
  const temp   = envFeatures?.temperature   ?? 20;

  const estimatedDurationHrs = estimateRaceDurationHrs(raceData, athleteFeatures);
  const nightRace    = hasNightSegment(raceData, estimatedDurationHrs);
  const isTechnical  = terrainType === "technical";
  const isLong       = distanceKm >= 80;

  // ── Registry gear (v3.0) ──
  // registryGear is pre-normalized from normalizeRegistryGearItems()
  // If null (custom race / legacy), engine runs standalone.
  const registryMandatory   = registryGear?.mandatory   ?? [];
  const registryRecommended = registryGear?.recommended ?? [];
  const registryIds = new Set([
    ...registryMandatory.map(i => i.id),
    ...registryRecommended.map(i => i.id),
  ]);

  const hasRegistry = registryMandatory.length > 0 || registryRecommended.length > 0;

  // Category-level dedup: if registry already has items in a safety function,
  // don't generate engine fallback for the same function.
  // Maps "safety function" → set of itemIds that cover it.
  const SAFETY_FUNCTION_COVERS = {
    survival:   new Set(["survival_blanket", "emergency_blanket"]),
    headlamp:   new Set(["headlamp", "headlamp_primary", "headlamp_backup"]),
    whistle:    new Set(["whistle"]),
    first_aid:  new Set(["first_aid_kit", "first_aid"]),
    phone:      new Set(["phone_charged", "phone"]),
    rain:       new Set(["rain_jacket", "waterproof_jacket"]),
    running_pack: new Set(["running_pack", "hydration_vest", "race_vest"]),
  };
  // Check if any registry item covers a given safety function
  const registryCoversFn = (fn) => {
    const covers = SAFETY_FUNCTION_COVERS[fn];
    if (!covers) return false;
    return [...registryIds].some(id => covers.has(id));
  };

  const engineItems = [];

  // Race vest — skip if registry covers running_pack function
  if (!registryCoversFn("running_pack")) {
    engineItems.push({
      id: "race_vest",
      category: GEAR_CATEGORIES.MANDATORY,
      label: "Trail Running Vest / Backpack",
      quantity: 1,
      unit: "pcs",
      priority: PRIORITY.CRITICAL,
      note: `Min ${isLong ? "12L" : "6L"} capacity — check race mandatory list`,
    });
  }

  // Hydration flask — always add as operational item (how to carry water)
  engineItems.push({
    id: "hydration_flask",
    category: GEAR_CATEGORIES.HYDRATION,
    label: "Soft Flask / Bottles",
    quantity: 2,
    unit: "pcs",
    priority: PRIORITY.CRITICAL,
    note: "500ml mỗi cái. Total 1L carry minimum",
  });

  // Headlamp — skip if registry covers headlamp function
  if (!registryCoversFn("headlamp")) {
    engineItems.push({
      id: "headlamp",
      category: GEAR_CATEGORIES.MANDATORY,
      label: "Headlamp + Backup Batteries",
      quantity: 1,
      unit: "set",
      priority: nightRace ? PRIORITY.CRITICAL : PRIORITY.HIGH,
      note: nightRace
        ? "Min 200 lumens — race đêm, CRITICAL. Kiểm tra pin trước start"
        : "Backup quan trọng — race có thể kéo dài vào ban đêm",
    });
  }

  // Emergency blanket — skip if registry covers survival function (survival_blanket OR emergency_blanket)
  if (!registryCoversFn("survival")) {
    engineItems.push({
      id: "emergency_blanket",
      category: GEAR_CATEGORIES.SAFETY,
      label: "Emergency Blanket",
      quantity: 1,
      unit: "pcs",
      priority: PRIORITY.CRITICAL,
      note: "Mandatory race requirement. Không bao giờ bỏ",
    });
  }

  // Whistle — skip if registry covers whistle function
  if (!registryCoversFn("whistle")) {
    engineItems.push({
      id: "whistle",
      category: GEAR_CATEGORIES.SAFETY,
      label: "Emergency Whistle",
      quantity: 1,
      unit: "pcs",
      priority: PRIORITY.CRITICAL,
      note: "6 blasts = distress signal. Attach vào vest dễ lấy",
    });
  }

  // First aid — skip if registry covers first_aid function
  if (!registryCoversFn("first_aid")) {
    engineItems.push({
      id: "first_aid",
      category: GEAR_CATEGORIES.SAFETY,
      label: "Basic First Aid Kit",
      quantity: 1,
      unit: "kit",
      priority: PRIORITY.CRITICAL,
      note: "Bandages, blister patches, antiseptic wipe, gauze",
    });
  }

  // Phone — skip if registry covers phone function
  if (!registryCoversFn("phone")) {
    engineItems.push({
      id: "phone",
      category: GEAR_CATEGORIES.MANDATORY,
      label: "Charged Phone (offline maps)",
      quantity: 1,
      unit: "pcs",
      priority: PRIORITY.CRITICAL,
      note: "Download offline maps trước — Gaia GPS / AllTrails",
    });
  }

  // Rain jacket — skip if registry covers rain function
  if (!registryCoversFn("rain")) {
    if (rain !== "none" || temp < 15) {
      engineItems.push({
        id: "rain_jacket",
        category: GEAR_CATEGORIES.CLOTHING,
        label: "Waterproof / Wind Jacket",
        quantity: 1,
        unit: "pcs",
        priority: rain === "heavy" ? PRIORITY.CRITICAL : PRIORITY.HIGH,
        note: rain === "heavy"
          ? "Mưa nặng dự báo — jacket chống thấm CRITICAL"
          : "Gió/lạnh — windproof jacket đủ. Lightweight, packable",
      });
    }
  }

  // Warm layer — skip if template covers
  if (!registryIds.has("warm_layer")) {
    if (temp < 10 || isMultiDay) {
      engineItems.push({
        id: "warm_layer",
        category: GEAR_CATEGORIES.CLOTHING,
        label: "Warm Layer (Fleece / Midlayer)",
        quantity: 1,
        unit: "pcs",
        priority: temp < 5 ? PRIORITY.CRITICAL : PRIORITY.HIGH,
        note: isMultiDay
          ? "Multi-day — nhiệt độ ban đêm giảm mạnh"
          : `Nhiệt độ ${temp}°C — chuẩn bị layer ấm`,
      });
    }
  }

  // Gloves — skip if template covers
  if (!registryIds.has("gloves")) {
    if (temp < 5 || (isMultiDay && elevationGain > 3000)) {
      engineItems.push({
        id: "gloves",
        category: GEAR_CATEGORIES.CLOTHING,
        label: "Lightweight Gloves",
        quantity: 1,
        unit: "pair",
        priority: PRIORITY.HIGH,
        note: "Đỉnh cao và ban đêm lạnh",
      });
    }
  }

  // Sun protection / cap
  if (!registryIds.has("hat_buff") && !registryIds.has("sun_protection")) {
    if (heat === "high") {
      engineItems.push({
        id: "sun_protection",
        category: GEAR_CATEGORIES.CLOTHING,
        label: "Sun Protection (hat + neck gaiter + SPF 50)",
        quantity: 1,
        unit: "set",
        priority: PRIORITY.HIGH,
        note: "UV index cao — full coverage. Wet neck gaiter để làm mát",
      });
    } else {
      engineItems.push({
        id: "cap",
        category: GEAR_CATEGORIES.CLOTHING,
        label: "Running Cap",
        quantity: 1,
        unit: "pcs",
        priority: PRIORITY.MEDIUM,
        note: "Chắn nắng cơ bản. Ventilated cap preferred",
      });
    }
  }

  // Trail shoes — always add (not covered by any org template)
  engineItems.push({
    id: "trail_shoes",
    category: GEAR_CATEGORIES.FOOTWEAR,
    label: "Trail Running Shoes",
    quantity: 1,
    unit: "pair",
    priority: PRIORITY.CRITICAL,
    note: isTechnical
      ? "Địa hình technical — đế bám tốt (Vibram/Continental). Min 4mm lug depth"
      : "Terrain moderate — balanced cushion + grip. Test đã xong trước race",
  });

  engineItems.push({
    id: "gaiters",
    category: GEAR_CATEGORIES.FOOTWEAR,
    label: "Trail Gaiters",
    quantity: 1,
    unit: "pair",
    priority: isTechnical || rain !== "none" ? PRIORITY.HIGH : PRIORITY.MEDIUM,
    note: "Ngăn đá nhỏ và bùn vào giày",
  });

  // Blister kit — skip if template covers
  if (!registryIds.has("blister_kit")) {
    if (isLong || isMultiDay) {
      engineItems.push({
        id: "blister_kit",
        category: GEAR_CATEGORIES.FOOTWEAR,
        label: "Blister Prevention Kit",
        quantity: 1,
        unit: "kit",
        priority: PRIORITY.HIGH,
        note: "Compeed patches, Leukotape, Vaseline / Body Glide",
      });
    }
  }

  // Trail poles
  if (!registryIds.has("trail_poles")) {
    if (elevationGain >= 2500 || isTechnical) {
      engineItems.push({
        id: "trail_poles",
        category: GEAR_CATEGORIES.OPTIONAL,
        label: "Trail Poles",
        quantity: 1,
        unit: "pair",
        priority: elevationGain >= 4000 ? PRIORITY.HIGH : PRIORITY.MEDIUM,
        note: elevationGain >= 4000
          ? `${elevationGain}m D+ — poles giảm tải đùi đáng kể`
          : "D+ cao vừa — poles giúp ích ở các đoạn leo",
      });
    }
  }

  // GPS watch — skip if template covers
  if (!registryIds.has("gps_watch")) {
    if (isTechnical || isLong) {
      engineItems.push({
        id: "gps_watch",
        category: GEAR_CATEGORIES.NAVIGATION,
        label: "GPS Watch (GPX loaded)",
        quantity: 1,
        unit: "pcs",
        priority: PRIORITY.HIGH,
        note: "Load GPX track trước. Battery mode: UltraTrac cho race dài",
      });
    }
  }

  // Compression socks
  if (isMultiDay || isLong) {
    engineItems.push({
      id: "compression_socks",
      category: GEAR_CATEGORIES.RECOVERY,
      label: "Compression Socks (spare pair)",
      quantity: isMultiDay ? 2 : 1,
      unit: "pairs",
      priority: PRIORITY.MEDIUM,
      note: isMultiDay
        ? "Thay socks tại CP lớn — dry feet quan trọng trong multi-day"
        : "1 pair compression socks — giúp recovery cuối race",
    });
  }

  // Anti-chafe — skip if template covers
  if (!registryIds.has("chafe_cream")) {
    if (isMultiDay || isLong) {
      engineItems.push({
        id: "chafe_cream",
        category: GEAR_CATEGORIES.RECOVERY,
        label: "Anti-Chafe Cream",
        quantity: 1,
        unit: "tube",
        priority: PRIORITY.HIGH,
        note: "Apply trước start: inner thighs, underarms, nipples, toes",
      });
    }
  }

  // Power bank — skip if template covers
  if (!registryIds.has("power_bank")) {
    if (nightRace || isLong || isMultiDay) {
      engineItems.push({
        id: "power_bank",
        category: GEAR_CATEGORIES.MANDATORY,
        label: "Power Bank",
        quantity: 1,
        unit: "pcs",
        priority: PRIORITY.HIGH,
        note: isMultiDay
          ? "Min 10.000mAh — sạc headlamp + watch qua đêm"
          : "5.000mAh đủ cho phone + watch qua 1 đêm dài",
      });
    }
  }

  // ── Merge: registry items override engine items on same id ──
  const allItems = mergeChecklistItems(
    [...registryMandatory, ...registryRecommended],
    engineItems
  );

  return {
    items: allItems,
    meta: {
      terrainType,
      isMultiDay,
      nightRace,
      rain,
      heatLevel: heat,
      distanceKm,
      elevationGain,
    },
    templateMeta: {
      org:          hasRegistry ? "registry" : "engine_only",
      orgName:      hasRegistry ? "Race Registry" : "ZenX Engine",
      distanceKey:  raceData.raceId ?? raceData.distanceKey ?? null,
      distanceLabel: `${distanceKm}km`,
      isGeneric:    !hasRegistry,
      notes:        [],
      notesVi:      [],
      kcalPerHourRequired: null,
      hydrationMinMl:      null,
      mandatoryCount:      registryMandatory.length,
      recommendedCount:    registryRecommended.length,
    },
  };
}

// ─────────────────────────────────────────────
// CONFIDENCE SCORE
// ─────────────────────────────────────────────

function computeChecklistConfidence(raceData, athleteFeatures, envFeatures, fuelingProfile, registryGear = null) {
  let score = 60;

  if (raceData?.distanceKm)     score += 5;
  if (raceData?.elevationGain)  score += 5;
  if (raceData?.terrainType)    score += 5;
  if (raceData?.cutoffTime || raceData?.totalCutoffHrs) score += 3;
  if (raceData?.startTime)      score += 3;
  // v3.0: registry gear bonus replaces raceOrg template bonus
  if (registryGear?.mandatory?.length > 0) score += 6;
  else if (registryGear?.recommended?.length > 0) score += 2;
  if (athleteFeatures?.weightKg) score += 2;
  if (athleteFeatures?.gutProfile?.sensitivity) score += 3;
  if (envFeatures?.temperature !== undefined)   score += 5;
  if (envFeatures?.rainCondition)               score += 3;
  if (fuelingProfile?.kcalPerHour)              score += 2;

  return Math.min(100, score);
}

// ─────────────────────────────────────────────
// MAIN ENTRY POINT
// ─────────────────────────────────────────────

/**
 * computeChecklist — top-level function for UI consumption.
 *
 * v3.0: accepts registryGear param from race doc mandatoryGear[]/recommendedGear[].
 *       raceOrg field deprecated — no longer used for template resolution.
 *
 * @param {object} params
 * @param {object} params.raceData         — race fields
 * @param {object} params.athleteFeatures
 * @param {object} params.envFeatures
 * @param {object} params.fuelingProfile
 * @param {object} params.prediction       — optional
 * @param {object} [params.registryGear]   — optional: pre-normalized registry gear:
 *   { mandatory: ChecklistItem[], recommended: ChecklistItem[] }
 *   from normalizeRegistryGearItems(race.mandatoryGear, race.recommendedGear)
 * @param {string} [params.lang]           — "vi" | "en"
 * @returns {ChecklistResult}
 */
function computeChecklist({
  raceData,
  athleteFeatures,
  envFeatures,
  fuelingProfile,
  prediction    = null,
  registryGear  = null,   // v3.0: replaces raceOrg template system
  lang          = "vi",
}) {
  if (!raceData) {
    return {
      nutrition:    { items: [], meta: {} },
      gear:         { items: [], meta: {}, templateMeta: {} },
      confidence:   0,
      error:        "raceData is required",
    };
  }

  const nutrition = computeNutritionChecklist(
    raceData,
    athleteFeatures,
    envFeatures,
    fuelingProfile,
    prediction
  );

  const gear = computeGearChecklist(
    raceData,
    athleteFeatures,
    envFeatures,
    registryGear,  // v3.0: registry gear items (or null for standalone mode)
    lang,
  );

  const confidence = computeChecklistConfidence(
    raceData, athleteFeatures, envFeatures, fuelingProfile, registryGear
  );

  return {
    nutrition,
    gear,
    confidence,
    templateMeta:  gear.templateMeta,
    generatedAt:   new Date().toISOString(),
    raceId:        raceData.id || null,
  };
}

// ─────────────────────────────────────────────
// D3-S3 HELPERS
// ─────────────────────────────────────────────

/**
 * buildChecklistRaceData — normalize race doc v3 → checklistEngine input shape.
 *
 * Call this in ChecklistPage / RacePage before passing to computeChecklist().
 *
 * @param {object} raceWithCps — output of loadRaceWithCheckpoints()
 * @returns {object}           — raceData for computeChecklist()
 */
function buildChecklistRaceData(raceWithCps) {
  const { _snapshot = {}, structure = {}, _checkpoints = [] } = raceWithCps;

  return {
    id:              raceWithCps.id,
    distanceKm:      _snapshot.distanceKm    ?? structure.distanceKm    ?? 50,
    elevationGain:   _snapshot.elevationGain ?? structure.verticalGainM ?? 2000,
    terrainType:     _snapshot.terrainType   ?? structure.terrainType   ?? "moderate",
    isMultiDay:      _snapshot.isMultiDay    ?? structure.isMultiDay    ?? false,
    totalCutoffHrs:  _snapshot.totalCutoffHrs ?? raceWithCps.totalCutoffHrs ?? null,
    startTime:       _snapshot.startTime     ?? raceWithCps.startTime   ?? "08:00",
    startDate:       _snapshot.startDate                                ?? null,
    raceId:          raceWithCps.raceId                                 ?? null,
    eventId:         raceWithCps.eventId                                ?? null,
    // Passthrough for engine logic
    checkpointCount: _checkpoints.length || (structure.checkpointCount ?? 5),
  };
}

// ===== qualificationBodies.js =====
// src/lib/engines/qualificationBodies.js
// Master registry of race qualification/certification bodies
// Extendable: adding a new body = adding 1 entry here. No schema change needed.
// v1.0 — D3-S2

const QUALIFICATION_BODIES = {
  utmb: {
    id: "utmb",
    name: "UTMB World Series",
    shortName: "UTMB",
    description: "Ultra-Trail du Mont-Blanc World Series — global trail running circuit",
    website: "https://utmb.world",
    logoUrl: null, // populate when asset available
    color: "#1E3A8A", // UTMB navy blue
    accentColor: "#FFFFFF",
    valueLabel: "Running Stones",
    valueUnit: "stones",
    hasNumericValue: true, // e.g. 3 Running Stones
    icon: "◆", // fallback text icon
  },
  itra: {
    id: "itra",
    name: "ITRA",
    shortName: "ITRA",
    description: "International Trail Running Association — global trail race certification",
    website: "https://itra.run",
    logoUrl: null,
    color: "#0F4C3A",
    accentColor: "#FFFFFF",
    valueLabel: "ITRA Points",
    valueUnit: "pts",
    hasNumericValue: true, // e.g. 500 ITRA points
    icon: "▲",
  },
  vts: {
    id: "vts",
    name: "Vietnam Trail Series",
    shortName: "VTS",
    description: "Vietnam Trail Series — leading trail running series in Vietnam",
    website: null,
    logoUrl: null,
    color: "#DC2626",
    accentColor: "#FFFFFF",
    valueLabel: "VTS Member",
    valueUnit: null,
    hasNumericValue: false, // membership only, no numeric value
    icon: "●",
  },
  urs: {
    id: "urs",
    name: "Ultra Running Series",
    shortName: "URS",
    description: "Ultra Running Series Vietnam",
    website: null,
    logoUrl: null,
    color: "#7C3AED",
    accentColor: "#FFFFFF",
    valueLabel: "URS Member",
    valueUnit: null,
    hasNumericValue: false,
    icon: "●",
  },
  aim: {
    id: "aim",
    name: "AIM (Association Internationale des Marathons)",
    shortName: "AIM",
    description: "International Association of Marathons and Distance Races",
    website: "https://aims-worldrunning.org",
    logoUrl: null,
    color: "#B45309",
    accentColor: "#FFFFFF",
    valueLabel: "AIM Member",
    valueUnit: null,
    hasNumericValue: false,
    icon: "●",
  },
};

// Helper: get body by id
function getQualificationBody(bodyId) {
  return QUALIFICATION_BODIES[bodyId] ?? null;
}

// Helper: get all bodies as array (for Admin UI dropdowns)
function getAllQualificationBodies() {
  return Object.values(QUALIFICATION_BODIES);
}

// Helper: format qualification label for display
// e.g. { body: "utmb", value: 3 } → "3 Running Stones"
// e.g. { body: "vts" }           → "VTS Member"
function formatQualificationLabel(qual) {
  const body = getQualificationBody(qual.body);
  if (!body) return qual.body;
  if (body.hasNumericValue && qual.value != null) {
    return `${qual.value} ${body.valueLabel}`;
  }
  return body.valueLabel;
}


// ===== qualificationSystems.js =====
// src/lib/engines/qualificationSystems.js
// Qualification systems engine — badge display + athlete aggregation
// v1.1 — D3-S2 (added aggregateAthleteQuals, QUAL_SYSTEMS, UTMB_CAT_COLOR)


// ─── CONSTANTS ────────────────────────────────────────────────────────────────

/**
 * QUAL_SYSTEMS — canonical list of supported qualification systems
 * Used for reference / iteration in UI components
 */
const QUAL_SYSTEMS = ["utmb", "itra", "atm", "tor", "wtm", "vts", "urs"];

/**
 * UTMB_CAT_COLOR — color per UTMB race category
 * Keys match raceCategory field: "20K" | "50K" | "100K" | "100M"
 */
const UTMB_CAT_COLOR = {
  "20K":  "#6C7EF0",
  "50K":  "#00C896",
  "100K": "#EF9F27",
  "100M": "#E05555",
  "200K+":"#8B6FD4",
};

// ─── BADGE DISPLAY ────────────────────────────────────────────────────────────

/**
 * getQualBadges — converts race qualifications[] → badge display objects
 *
 * @param {Array} qualifications — [{body, value, notes}]
 * @returns {Array} badges — [{system, label, subLabel, color, icon}]
 *
 * Example:
 *   { system:"utmb", label:"3 Stones", subLabel:"UTMB", color:"#1E3A8A", icon:"◆" }
 *   { system:"itra", label:"500 pts",  subLabel:"ITRA",  color:"#0F4C3A", icon:"▲" }
 *   { system:"vts",  label:"VTS",      subLabel:null,    color:"#DC2626", icon:"●" }
 */
function getQualBadges(qualifications) {
  if (!Array.isArray(qualifications) || qualifications.length === 0) return [];

  return qualifications
    .map(q => {
      const body = getQualificationBody(q.body);
      if (!body) return null;

      let label, subLabel;
      if (body.hasNumericValue && q.value != null) {
        label    = `${q.value} ${body.valueUnit}`;
        subLabel = body.shortName;
      } else {
        label    = body.shortName;
        subLabel = null;
      }

      return {
        system:   body.id,
        label,
        subLabel,
        color:    body.color,
        icon:     body.icon,
        notes:    q.notes ?? null,
      };
    })
    .filter(Boolean);
}

// ─── ATHLETE AGGREGATION ──────────────────────────────────────────────────────

/**
 * aggregateAthleteQuals — aggregate qualification data across all user's races
 *
 * Reads races from users/{uid}/races — only "completed" races contribute.
 * Qualifications sourced from race._snapshot.qualifications[].
 *
 * @param {Array} races — user race docs from Firestore
 * @returns {object} aggregated qualification data per system
 *
 * Return shape:
 * {
 *   completedRaceCount: number,
 *   utmb: { stonesTotal: number, races: [{name, stones, category, year}] },
 *   itra: { pointsMax: number,   races: [{name, points, rating, year}] },
 *   atm:  { pointsTotal: number, races: [{name, points, tier, year}] },
 *   tor:  { pointsTotal: number, races: [{name, series, points, year}] },
 *   wtm:  { count: number,       races: [{name, year}] },
 * }
 */
function aggregateAthleteQuals(races) {
  const result = {
    completedRaceCount: 0,
    utmb: { stonesTotal: 0, races: [] },
    itra: { pointsMax: 0,   races: [] },
    atm:  { pointsTotal: 0, races: [] },
    tor:  { pointsTotal: 0, races: [] },
    wtm:  { count: 0,       races: [] },
  };

  if (!Array.isArray(races)) return result;

  const completed = races.filter(r => r.status === "completed");
  result.completedRaceCount = completed.length;

  for (const race of completed) {
    const quals = race._snapshot?.qualifications ?? race.qualifications ?? [];
    if (!quals.length) continue;

    // Extract race display name + year
    const name = race._snapshot?.name ?? race.name ?? "Unknown Race";
    const year = _extractYear(race);
    const category = race._snapshot?.raceCategory ?? null;

    for (const q of quals) {
      switch (q.body) {

        case "utmb": {
          const stones = q.value ?? 0;
          if (stones > 0) {
            result.utmb.stonesTotal += stones;
            result.utmb.races.push({ name, stones, category, year });
          }
          break;
        }

        case "itra": {
          const points = q.value ?? 0;
          if (points > 0) {
            // ITRA: track max (best single race), not total
            if (points > result.itra.pointsMax) {
              result.itra.pointsMax = points;
            }
            result.itra.races.push({ name, points, rating: null, year });
          }
          break;
        }

        case "atm": {
          const points = q.value ?? 0;
          if (points > 0) {
            result.atm.pointsTotal += points;
            result.atm.races.push({ name, points, tier: null, year });
          }
          break;
        }

        case "tor": {
          const points = q.value ?? 0;
          if (points > 0) {
            result.tor.pointsTotal += points;
            result.tor.races.push({ name, series: "TOR", points, year });
          }
          break;
        }

        case "wtm": {
          result.wtm.count += 1;
          result.wtm.races.push({ name, year });
          break;
        }

        // vts, urs, aim — membership only, not shown in Dashboard qual panel
        default:
          break;
      }
    }
  }

  return result;
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function _extractYear(race) {
  try {
    if (race.raceDate?.toDate) return race.raceDate.toDate().getFullYear();
    if (race.raceDate) return new Date(race.raceDate).getFullYear();
    if (race._snapshot?.startDate) return parseInt(race._snapshot.startDate.slice(0, 4));
  } catch { /* ignore */ }
  return null;
}

/**
 * hasUtmbStones — quick check nếu race có UTMB Running Stones
 */
function hasUtmbStones(qualifications) {
  return Array.isArray(qualifications) &&
    qualifications.some(q => q.body === "utmb" && q.value != null && q.value > 0);
}

/**
 * getUtmbStones — lấy số Running Stones (null nếu không có)
 */
function getUtmbStones(qualifications) {
  return qualifications?.find(q => q.body === "utmb")?.value ?? null;
}

/**
 * getQualSummary — text summary cho AI Coach context injection
 * e.g. "UTMB World Series (3 Running Stones), VTS member"
 */
function getQualSummary(qualifications) {
  if (!Array.isArray(qualifications) || qualifications.length === 0) return null;
  return qualifications
    .map(q => {
      const body = getQualificationBody(q.body);
      if (!body) return null;
      if (body.hasNumericValue && q.value != null) {
        return `${body.name} (${q.value} ${body.valueLabel})`;
      }
      return `${body.name} member`;
    })
    .filter(Boolean)
    .join(", ");
}


// ===== userRaceDb.js (pure engine-input builders) =====
function buildRaceEngineInput(raceWithCps) {
  const { _snapshot = {}, structure = {}, environment = {}, totalCutoffHrs, startTime, _checkpoints = [] } = raceWithCps;
  const distanceKm    = _snapshot.distanceKm    ?? structure.distanceKm    ?? 50;
  const elevationGain = _snapshot.elevationGain ?? structure.verticalGainM ?? 2000;
  const cutoffHrs     = _snapshot.totalCutoffHrs ?? totalCutoffHrs         ?? null;
  const raceStartTime = _snapshot.startTime      ?? startTime              ?? "08:00";
  const raceStartDate = _snapshot.startDate                                ?? null;
  const terrainType   = _snapshot.terrainType    ?? structure.terrainType  ?? "moderate";
  const perCpCutoffs = _checkpoints
    .filter(cp => cp.distanceFromStartKm != null)
    .map(cp => {
      const cotHrsFromStart = deriveCotHrsFromLocalCutoff(cp.cutoffArrivalDatetime, raceStartDate, raceStartTime);
      return {
        cpLabel: cp.code ?? cp.name ?? `CP${cp.order}`,
        cpName: cp.name ?? null,
        kmMark: cp.distanceFromStartKm,
        segmentDistanceKm: cp.segmentDistanceKm ?? null,
        segmentElevGain: cp.segmentElevGain ?? null,
        segmentElevLoss: cp.segmentElevLoss ?? null,
        services: cp.services ?? [],
        cutoffArrivalDatetime: cp.cutoffArrivalDatetime ?? null,
        cotHrsFromStart,
        hasFood: cp.hasServices ?? true,
        isWaterOnly: cp.hasServices === false,
        hasDroppingBag: cp.hasDroppingBag ?? false,
        _lat: cp.lat ?? null, _lon: cp.lon ?? null, _elevM: cp.elevationM ?? null,
      };
    });
  const engineStructure = {
    distanceKm, verticalGainM: elevationGain,
    technicalityIndex: _technicalityFromTerrain(terrainType),
    totalCutoffHrs: cutoffHrs, startTime: raceStartTime, startDate: raceStartDate,
    nightExposurePercent: structure.nightExposurePercent ?? _estimateNightExposure(cutoffHrs, raceStartTime),
    altitudeMaxM: structure.altitudeMaxM ?? 1000,
    altitudeStartM: structure.altitudeStartM ?? 0,
    isMultiDay: _snapshot.isMultiDay ?? structure.isMultiDay ?? false,
    checkpointCount: _checkpoints.length > 0 ? _checkpoints.length : (structure.checkpointCount ?? 5),
    perCpCutoffs,
  };
  return { structure: engineStructure, environment };
}
function _technicalityFromTerrain(terrainType){ return { runnable:3, moderate:5, technical:8 }[terrainType] ?? 5; }
function _estimateNightExposure(cutoffHrs, startTime){
  if(!cutoffHrs||!startTime) return 0;
  const [h]=startTime.split(":").map(Number);
  if(cutoffHrs<8) return 0;
  if(cutoffHrs>=24) return 40;
  const overlap=Math.min(cutoffHrs,10);
  return Math.round((overlap/cutoffHrs)*100);
}
function buildPredictionInput(rsi, raceWithCps, athleteFeatures, weeklyFeatures, envFeatures = {}) {
  const { _snapshot = {}, structure = {} } = raceWithCps;
  const distanceKm = _snapshot.distanceKm ?? structure.distanceKm ?? 50;
  const elevationGain = _snapshot.elevationGain ?? structure.verticalGainM ?? 2000;
  const rsiWithDims = { ...rsi, _distanceKm: distanceKm, _verticalGainM: elevationGain };
  return { athleteFeatures, weeklyFeatures, rsi: rsiWithDims, envFeatures };
}
