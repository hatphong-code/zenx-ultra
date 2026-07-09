// ZenX Ultra — Race Model Engine — RSI v3.0
// v3.0 (D3-S3):
//   • normalizeFirestoreCheckpoints() — convert Firestore CP docs → perCpCutoffs[]
//   • computeRSI() signature unchanged — no breaking changes for D3-S4 migration
//   • All checkpoint data now flows through buildRaceEngineInput() in userRaceDb
//   • perCpCutoffs[] now accepts optional _lat/_lon/_elevM from registry GPX data
// v2.0: totalCutoffHrs replaces cutoffStructure label
//       cutoffPressureIndex now computed from actual pace math
//       startTime + perCpCutoffs added to schema
import { clamp } from "../utils";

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
export function computeRSI(structure = {}, environment = {}) {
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
    ({ sheltered: -5, moderate: 0, exposed: 10 }[windExposure] ?? 0)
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
    engineVersion: "rsi_v3_1",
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
    evidence: {
      hasOfficialCutoff: Number(totalCutoffHrs) > 0,
      checkpointCount: perCpAnalysis.length,
      checkpointCutoffCount: perCpAnalysis.filter(cp => cp.cotHrsFromStart != null).length,
      weatherBasis: environment?.basis ?? "reference_or_manual",
    },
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
export function classifyCutoffStructure(cutoffPressureIndex) {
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

export function deriveCotHrsFromLocalCutoff(cutoffArrivalDatetime, startDate, startTime) {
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
export function normalizeFirestoreCheckpoints(checkpoints = [], startDate, startTime) {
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
        _cpDocId:          cp._cpDocId       ?? null,
        _legacy:           cp._legacy        ?? false,
        source:            cp.source         ?? (cp._cpDocId ? "registry" : null),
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
