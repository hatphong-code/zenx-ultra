/**
 * blockEngine.js — Training Block Detection Engine
 * ZenX Ultra | Phase D5.x
 *
 * Pure engine — no Firestore, no UI imports.
 * Inputs:  weeklySignals[] (4-week rolling, newest first), raceProximityDays (nullable)
 * Outputs: { currentBlock, blockWeek, blockConfidence, blockReason, weeklyTrend }
 *
 * Blocks: Base | Build | Peak | Taper | Race | Recovery
 */

export const BLOCKS = {
  BASE:     "Base",
  BUILD:    "Build",
  PEAK:     "Peak",
  TAPER:    "Taper",
  RACE:     "Race",
  RECOVERY: "Recovery",
};

// Minimum weeks of data to produce a non-fallback result
const MIN_WEEKS = 2;

/**
 * Compute block detection from weeklySignals.
 *
 * @param {Array}  weeklySignals     - Array of weeklySignal docs, newest first.
 *                                    Each doc: { weeklyKm, verticalGain, longestRunDuration,
 *                                    overallWeeklyReadiness, weekId, sleepHours, stressLevel }
 * @param {number|null} raceProximityDays - Days until next registered race (null if no race)
 * @returns {BlockResult}
 */
export function detectTrainingBlock(weeklySignals = [], raceProximityDays = null) {
  // --- Race proximity overrides ---
  if (raceProximityDays !== null) {
    if (raceProximityDays <= 0 && raceProximityDays >= -3) {
      return buildResult(BLOCKS.RACE, 1, 1.0, "Race day / race window active", weeklySignals);
    }
    if (raceProximityDays > 0 && raceProximityDays <= 7) {
      return buildResult(BLOCKS.TAPER, 1, 0.95, `Race in ${raceProximityDays}d — final taper week`, weeklySignals);
    }
    if (raceProximityDays > 0 && raceProximityDays <= 14) {
      return buildResult(BLOCKS.TAPER, 1, 0.90, `Race in ${raceProximityDays}d — taper phase`, weeklySignals);
    }
  }

  // --- Insufficient data fallback ---
  const validWeeks = weeklySignals
    .filter(w => w && (w.weeklyKm != null || w.totalDistance != null))
    .map(normalizeWeek);
  if (validWeeks.length < MIN_WEEKS) {
    return buildResult(BLOCKS.BASE, 1, 0.4, "Insufficient training history — assuming base phase", weeklySignals);
  }

  const recent = validWeeks.slice(0, 4); // up to 4 weeks, newest first
  const [w0, w1, w2, w3] = recent;       // w0 = most recent

  // --- Recovery detection (post-race or very low week after high) ---
  if (isRecoveryWeek(w0, w1)) {
    return buildResult(BLOCKS.RECOVERY, 1, 0.85, "Sharp load drop — recovery week detected", weeklySignals);
  }

  // --- Compute trend across available weeks ---
  const trend = computeTrend(recent);

  // Taper: load dropping consistently over 2+ weeks (not sharp single-week drop)
  if (trend.kmSlope < -0.15 && trend.durationSlope < -0.10 && recent.length >= 3) {
    const blockWeek = estimateTaperWeek(recent);
    return buildResult(BLOCKS.TAPER, blockWeek, 0.75, "Progressive load reduction — taper pattern", weeklySignals);
  }

  // Build: consistent load increase — check BEFORE Peak to avoid false Peak on rising weeks
  if (trend.kmSlope > 0.10 && recent.length >= 2) {
    const blockWeek = estimateBuildWeek(recent, trend);
    return buildResult(BLOCKS.BUILD, blockWeek, 0.75, "Progressive load increase — build phase", weeklySignals);
  }

  // Peak: highest load in window AND slope has flattened (not still climbing)
  // kmSlope between -0.10 and +0.10 = plateau at top = true peak
  if (isPeakWeek(w0, recent) && Math.abs(trend.kmSlope) <= 0.10) {
    const blockWeek = 1;
    return buildResult(BLOCKS.PEAK, blockWeek, 0.80, "Volume + intensity at cycle high — peak week", weeklySignals);
  }

  // Base: low-moderate stable volume, consistent
  const avgKm = avg(recent.map(w => weekKm(w)));
  if (avgKm < 60 || trend.kmVariance < 0.15) {
    return buildResult(BLOCKS.BASE, estimateBaseWeek(recent), 0.65, "Stable low-moderate volume — base aerobic phase", weeklySignals);
  }

  // Fallback: default Build
  return buildResult(BLOCKS.BUILD, 1, 0.50, "Pattern unclear — defaulting to build", weeklySignals);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isRecoveryWeek(w0, w1) {
  if (!w0 || !w1) return false;
  const km0 = weekKm(w0);
  const km1 = weekKm(w1);
  if (km1 === 0) return false;
  const drop = (km1 - km0) / km1;
  // Sharp drop >40% from previous week AND absolute volume very low
  return drop > 0.40 && km0 < 30;
}

function isPeakWeek(w0, recent) {
  if (!w0) return false;
  const km0 = weekKm(w0);
  const maxKm = Math.max(...recent.map(w => weekKm(w)));
  const readiness = w0.overallWeeklyReadiness ?? 50;
  // Current week is the highest in 4-week window AND readiness still acceptable
  return km0 >= maxKm * 0.95 && readiness >= 45 && km0 >= 60;
}

function computeTrend(weeks) {
  // weeks: newest first; reverse for slope calc (oldest→newest)
  const kms = weeks.map(w => weekKm(w)).reverse();
  const durations = weeks.map(w => w.longestRunDuration || 0).reverse();

  return {
    kmSlope:      linearSlope(kms),
    durationSlope: linearSlope(durations),
    kmVariance:   coefficientOfVariation(kms),
  };
}

function linearSlope(values) {
  const n = values.length;
  if (n < 2) return 0;
  const meanX = (n - 1) / 2;
  const meanY = avg(values);
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - meanX) * (values[i] - meanY);
    den += (i - meanX) ** 2;
  }
  if (den === 0) return 0;
  // Normalise by meanY to get fractional slope
  return meanY > 0 ? (num / den) / meanY : 0;
}

function coefficientOfVariation(values) {
  const mean = avg(values);
  if (mean === 0) return 0;
  const std = Math.sqrt(avg(values.map(v => (v - mean) ** 2)));
  return std / mean;
}

function avg(arr) {
  if (!arr.length) return 0;
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function estimateBuildWeek(recent, trend) {
  // Estimate how many consecutive weeks of increase
  let streak = 1;
  for (let i = 0; i < recent.length - 1; i++) {
    if (weekKm(recent[i]) > weekKm(recent[i + 1])) streak++;
    else break;
  }
  return Math.min(streak, 4);
}

function estimateTaperWeek(recent) {
  let streak = 1;
  for (let i = 0; i < recent.length - 1; i++) {
    if (weekKm(recent[i]) < weekKm(recent[i + 1])) streak++;
    else break;
  }
  return Math.min(streak, 3);
}

function estimateBaseWeek(recent) {
  // Rough: count how many weeks are "stable" (variance low)
  return Math.min(recent.length, 4);
}

/**
 * @typedef {Object} BlockResult
 * @property {string}   currentBlock     - Block name
 * @property {number}   blockWeek        - Estimated week within block (1-based)
 * @property {number}   blockConfidence  - 0.0–1.0
 * @property {string}   blockReason      - Human-readable explanation (for Coach prompt)
 * @property {object}   weeklyTrend      - { avgKm, avgVertical, avgReadiness, weeksAnalysed }
 */
function buildResult(block, blockWeek, confidence, reason, weeks) {
  const valid = weeks
    .filter(w => w && (w.weeklyKm != null || w.totalDistance != null))
    .map(normalizeWeek)
    .slice(0, 4);
  return {
    currentBlock:    block,
    blockWeek:       blockWeek,
    blockConfidence: confidence,
    blockReason:     reason,
    weeklyTrend: {
      avgKm:          Math.round(avg(valid.map(w => weekKm(w)))),
      avgVertical:    Math.round(avg(valid.map(w => weekVert(w)))),
      avgReadiness:   Math.round(avg(valid.map(w => w.overallWeeklyReadiness || w._features?.overallWeeklyReadiness || 0))),
      weeksAnalysed:  valid.length,
    },
  };
}

function normalizeWeek(w) {
  return {
    ...w,
    weeklyKm: w.weeklyKm ?? w.totalDistance ?? 0,
    verticalGain: w.verticalGain ?? w.totalVertical ?? 0,
    overallWeeklyReadiness: w.overallWeeklyReadiness ?? w._features?.overallWeeklyReadiness ?? 50,
  };
}

function weekKm(w) {
  return w?.weeklyKm ?? w?.totalDistance ?? 0;
}

function weekVert(w) {
  return w?.verticalGain ?? w?.totalVertical ?? 0;
}
