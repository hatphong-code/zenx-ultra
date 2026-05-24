// ZenX Ultra — Fueling Intelligence Engine v1.0
// Phase 1: Manual race data (distance, elevation, checkpoints count, expected time)
// Phase 2 (D3): GPX import → per-segment exact computation
import { clamp } from "../utils";

// ── Constants ────────────────────────────────────────────────────────────────
const KCAL_PER_KM_PER_KG     = 0.9;   // running energy cost
const KCAL_PER_M_VERT_PER_KG = 0.10;  // vertical gain cost
const MAX_GUT_ABSORPTION      = 300;   // kcal/hr — gut ceiling (conservative)
const GEL_KCAL               = 100;   // avg kcal per gel pack
const REAL_FOOD_KCAL_PER_G   = 2.5;   // avg kcal per gram real food

/**
 * computeFuelingPlan — Phase 1 estimate
 *
 * @param {object} athleteProfile   — { weight, height, avgGelRatio, fuelingFrequency }
 * @param {object} raceData         — { distanceKm, verticalGainM, expectedFinishHrs,
 *                                      checkpointCount, maxTempCelsius, humidityPercent }
 * @returns {object}                — full fueling plan with per-checkpoint breakdown
 */
export function computeFuelingPlan(athleteProfile = {}, raceData = {}) {
  const {
    weight              = 65,
    avgGelRatio         = 50,   // % gel vs real food from training habit
    fuelingFrequencyMin = 45,   // minutes between fueling events
  } = athleteProfile;

  const {
    distanceKm        = 50,
    verticalGainM     = 2000,
    expectedFinishHrs = null,   // if null → estimate from pace model
    checkpointCount   = 5,
    maxTempCelsius    = 25,
    humidityPercent   = 60,
  } = raceData;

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

  // ── Step 5: Per-checkpoint breakdown (Phase 1 — even distribution) ────────
  // Effective checkpoints = count + 1 (finish line)
  const effectiveCPs  = Math.max(checkpointCount, 1);
  const kmPerSegment  = distanceKm / effectiveCPs;
  const hrsPerSegment = estimatedFinishHrs / effectiveCPs;
  const kcalPerSegment = Math.round(absorbableKcal / effectiveCPs);

  const checkpoints = Array.from({ length: effectiveCPs }, (_, i) => {
    const cpNumber     = i + 1;
    const isFinish     = cpNumber === effectiveCPs;
    const cumulativeKm = Math.round(kmPerSegment * cpNumber);
    const cumulativeHrs = parseFloat((hrsPerSegment * cpNumber).toFixed(2));

    const segmentGelUnits     = Math.ceil((kcalPerSegment * gelRatio) / GEL_KCAL);
    const segmentRealFoodG    = Math.round((kcalPerSegment * realFoodRatio) / REAL_FOOD_KCAL_PER_G);

    // Hydration: base 500ml/hr, +200ml if hot, +150ml if humid
    const hydrationMlPerHr = 500
      + (maxTempCelsius > 28 ? 200 : 0)
      + (humidityPercent > 70 ? 150 : 0);
    const segmentHydrationMl = Math.round(hydrationMlPerHr * hrsPerSegment);

    return {
      cp:               isFinish ? "FINISH" : `CP${cpNumber}`,
      kmMark:           cumulativeKm,
      estimatedTimeHrs: cumulativeHrs,
      kcalNeeded:       kcalPerSegment,
      gelUnits:         segmentGelUnits,
      realFoodGrams:    segmentRealFoodG,
      hydrationMl:      segmentHydrationMl,
    };
  });

  // ── Step 6: Risk flags ────────────────────────────────────────────────────
  const riskFlags = [];

  if (deficitPercent > 20)
    riskFlags.push({
      flag: "ENERGY_DEFICIT",
      severity: "warning",
      detail: `Body needs ${totalEnergyDemand} kcal — gut can absorb ~${absorbableKcal} kcal (${deficitPercent}% deficit). Prioritize absorbable foods.`,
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

    // Per-checkpoint
    checkpoints,

    // Risk
    riskFlags,

    // Meta
    confidenceScore,
    confidenceNote,
    phase: "1_manual",
  };
}
