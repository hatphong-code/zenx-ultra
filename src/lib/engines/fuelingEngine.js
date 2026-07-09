// ZenX Ultra — Fueling Intelligence Engine v2.0
// v2.0 (D3-S3):
//   • computeFuelingPlan() accepts checkpoints[] (actual km marks) in raceData
//     — falls back to even distribution if checkpoints[] not provided (legacy compat)
//   • computeCarriedFoodList() uses checkpoints[] for per-CP cpStrategy
//     — cpLabel, kmMark, hasFood, hasDroppingBag now come from registry CPs
//   • buildFuelingRaceData() — helper to normalize race doc v3 → fuelingEngine input
// Phase 1: Manual race data (distance, elevation, checkpoints count, expected time)
// Phase 2 (D3-F3): GPX import → per-segment exact computation
import { clamp } from "../utils";
import { buildFuelingAthleteInput } from "./profileFeatureAdapter";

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
export function resolveFuelingProfile(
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
export function computeFuelingPlan(athleteProfile = {}, raceData = {}) {
  const normalizedAthlete = buildFuelingAthleteInput(athleteProfile, athleteProfile);
  const {
    weight              = 65,
    gutProfile          = {},
    raceHistory         = {},
    ultraCount          = 0,
    fuelingFrequencyMin = 45,
    fuelingLearningProfile = null,
  } = normalizedAthlete;

  // Resolve gel ratio via hierarchy
  const resolved = resolveFuelingProfile(
    gutProfile,
    raceHistory,
    raceData.cpFoodAvailability ?? "full",
    ultraCount,
  );
  const learningActive = fuelingLearningProfile?.status === "active";
  const learnedTarget = learningActive ? fuelingLearningProfile.targetGelRatioPct : null;
  const avgGelRatio = clamp(
    (learnedTarget ?? resolved.gelRatio)
    + (learningActive ? Number(fuelingLearningProfile.gelRatioAdjustmentPoints ?? 0) : 0)
  );
  const frequencyAdjustmentMin = learningActive
    ? Math.max(-10, Math.min(0, Number(fuelingLearningProfile.fuelingFrequencyAdjustmentMin ?? 0)))
    : 0;
  const effectiveFuelingFrequencyMin = Math.max(30, fuelingFrequencyMin + frequencyAdjustmentMin);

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
  const fuelingEvents = Math.floor((estimatedFinishHrs * 60) / effectiveFuelingFrequencyMin);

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

  if (effectiveFuelingFrequencyMin > 60)
    riskFlags.push({
      flag: "FUELING_GAPS",
      severity: "info",
      detail: `Fueling every ${effectiveFuelingFrequencyMin} min may leave energy gaps on technical segments. Consider 30–45 min intervals.`,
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
    fuelingFrequencyMin: effectiveFuelingFrequencyMin,

    // Per-checkpoint — v2.0: real km marks if registry CPs available
    checkpoints:    checkpointRows,
    hasRegistryCps,

    // Risk
    riskFlags,

    // Fueling profile resolution
    fuelingSource:  learningActive ? "post_race_learning" : resolved.source,
    fuelingSrcNote: learningActive
      ? `Personalized from ${fuelingLearningProfile.sampleCount} post-race fueling record(s)`
      : resolved.note,
    fuelingLearning: {
      status: learningActive ? "applied" : "collecting",
      profileVersion: fuelingLearningProfile?.version ?? null,
      sampleCount: fuelingLearningProfile?.sampleCount ?? 0,
      gelRatioAdjustmentPoints: learningActive ? fuelingLearningProfile.gelRatioAdjustmentPoints ?? 0 : 0,
      fuelingFrequencyAdjustmentMin: learningActive ? fuelingLearningProfile.fuelingFrequencyAdjustmentMin ?? 0 : 0,
    },
    rawFuelingBaseline: {
      gelRatioPct: resolved.gelRatio,
      fuelingFrequencyMin,
      source: resolved.source,
    },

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
export function computeCarriedFoodList(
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
export function buildFuelingRaceData(raceWithCps, envFeatures = {}) {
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
