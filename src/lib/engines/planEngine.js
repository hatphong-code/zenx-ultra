// ZenX Ultra — Plan Engine v1.0
// Responsibilities:
//   1. parsePlanItems(responseText)         → { planItems, weekTargets } | null
//   2. stripPlanJson(responseText)          → display-safe text (JSON block removed)
//   3. matchPlanToActuals(items, wId, sigs) → AdherenceResult
//
// Pure functions — NO Firestore, NO UI imports.

// ── Constants ─────────────────────────────────────────────────────────────────

const DAY_KEYS  = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DAY_INDEX = Object.fromEntries(DAY_KEYS.map((d, i) => [d, i]));

const VALID_TYPES = ["easy", "long", "tempo", "interval", "strength", "rest", "crosstrain"];
const VALID_INTENSITY = ["low", "moderate", "high", "none"];

const BLOCK_RULES = {
  Base:     { volumeDelta: 0.04, quality: "none",     longRunShare: 0.30, strength: true,  crosstrain: false },
  Build:    { volumeDelta: 0.08, quality: "tempo",    longRunShare: 0.32, strength: true,  crosstrain: false },
  Peak:     { volumeDelta: 0.02, quality: "tempo",    longRunShare: 0.34, strength: false, crosstrain: false },
  Taper:    { volumeDelta: -0.25, quality: "sharpen", longRunShare: 0.28, strength: false, crosstrain: false },
  Race:     { volumeDelta: -0.45, quality: "none",    longRunShare: 0.20, strength: false, crosstrain: false },
  Recovery: { volumeDelta: -0.50, quality: "none",    longRunShare: 0.24, strength: false, crosstrain: true },
};

// Strava/Garmin activityType → planItem type compatibility
const TYPE_COMPAT = {
  long:       ["TrailRun", "Run", "VirtualRun", "Treadmill", "Hike", "StairStepper"],
  easy:       ["Run", "TrailRun", "VirtualRun", "Treadmill", "Walk", "Hike", "StairStepper"],
  tempo:      ["Run", "TrailRun", "VirtualRun", "Treadmill"],
  interval:   ["Run", "TrailRun", "VirtualRun", "Treadmill"],
  strength:   ["Strength", "WeightTraining"],
  crosstrain: ["CrossTraining", "Ride", "Swim", "Walk", "Yoga"],
  rest:       [],
};

// ── 1. Parse planItems from AI response ───────────────────────────────────────

/**
 * Extracts structured planItems from AI response text.
 * AI is instructed (via buildPlanSystem) to embed a <PLAN_JSON>...</PLAN_JSON> block.
 *
 * Returns null on failure — callers MUST handle gracefully (text-only fallback).
 *
 * @param  {string}   responseText
 * @returns {{ planItems: PlanItem[], weekTargets: WeekTargets } | null}
 */
export function parsePlanItems(responseText) {
  if (!responseText) return null;
  try {
    const match = responseText.match(/<PLAN_JSON>([\s\S]*?)<\/PLAN_JSON>/);
    if (!match) return null;

    const raw = JSON.parse(match[1].trim());
    if (!raw.planItems || !Array.isArray(raw.planItems)) return null;

    const planItems = raw.planItems.map((item, index) => ({
      workoutId:        normalizeWorkoutId(item.workoutId, item.day, item.type, index),
      day:              validateDay(item.day),
      type:             validateType(item.type),
      targetKm:         toNum(item.targetKm, 0),
      targetDurationMin: toNum(item.targetDurationMin, 0),
      targetVertM:      toNum(item.targetVertM, 0),
      intensity:        validateIntensity(item.intensity),
      note:             String(item.note ?? "").slice(0, 200),
      ...(item.focus ? { focus: String(item.focus).slice(0, 80) } : {}),
    }));

    // Ensure we have all 7 days (pad missing ones as rest)
    const present = new Set(planItems.map(i => i.day));
    for (const day of DAY_KEYS) {
      if (!present.has(day)) {
        planItems.push(planItem(day, "rest", 0, 0, 0, "none", ""));
      }
    }
    // Sort mon→sun
    const canonicalPlanItems = sortPlanItems(planItems);

    const weekTargets = raw.weekTargets
      ? {
          totalKm:      toNum(raw.weekTargets.totalKm, 0),
          totalVertM:   toNum(raw.weekTargets.totalVertM, 0),
          sessionCount: toNum(raw.weekTargets.sessionCount, 0),
          longRunKm:    toNum(raw.weekTargets.longRunKm, 0),
        }
      : deriveWeekTargets(canonicalPlanItems);

    return { planItems: canonicalPlanItems, weekTargets };
  } catch {
    return null;
  }
}

/**
 * Remove the <PLAN_JSON>…</PLAN_JSON> block so the human-readable plan
 * can be displayed without raw JSON leaking into the UI.
 */
export function stripPlanJson(responseText) {
  if (!responseText) return responseText;
  return responseText.replace(/<PLAN_JSON>[\s\S]*?<\/PLAN_JSON>/g, "").trim();
}

export function buildWeeklyPlanBlueprint({
  athlete = null,
  weekly = null,
  weeklySignals = [],
  blockResult = null,
  targetRace = null,
  targetWeekId = null,
  sessionSignals = [],
  coachPreferences = null,
  macroWeek = null,
  levelAssessment = null,
  executionAssessment = null,
  planningContext = null,
} = {}) {
  const uniqueSessionSignals = dedupeSessionSignals(sessionSignals);
  const features = weekly?._features ?? {};
  const athleteFeatures = athlete?._features ?? {};
  const lastWeekKm = round1(num(weekly?.totalDistance ?? weekly?.weeklyKm, 0));
  const lastWeekVertM = Math.round(num(weekly?.totalVertical ?? weekly?.verticalGain, 0));
  const macroBlock = macroWeek?.block ?? macroWeek?.phase ?? null;
  const block = normalizePlanningBlock(macroBlock ?? blockResult?.currentBlock, lastWeekKm, Boolean(macroBlock));
  const rule = BLOCK_RULES[block] ?? BLOCK_RULES.Base;
  const sessionBaseline = getSessionWeeklyBaseline(uniqueSessionSignals, targetWeekId);
  const weeklyHistoryBaseline = getWeeklyHistoryBaseline(weeklySignals, targetWeekId);
  const trendKm = num(blockResult?.weeklyTrend?.avgKm, 0);
  const trendVertM = num(blockResult?.weeklyTrend?.avgVertical, 0);
  const baselineKm = chooseLoadBaselineKm({
    lastWeekKm,
    weeklyAvgKm: weeklyHistoryBaseline.avgKm,
    trendKm,
    sessionAvgKm: sessionBaseline.avgKm,
    athlete,
  });
  const baselineVertM = Math.max(lastWeekVertM, weeklyHistoryBaseline.avgVertM, trendVertM, sessionBaseline.avgVertM);
  const readiness = clamp(num(features.overallWeeklyReadiness ?? weekly?.overallWeeklyReadiness, 50), 0, 100);
  const loadDensity = clamp(num(features.weeklyLoadDensity ?? weekly?.weeklyLoadDensity, 50), 0, 100);
  const longRunReadiness = clamp(num(features.longRunReadinessScore ?? weekly?.longRunReadinessScore, 50), 0, 100);
  const supportLoad = clamp(num(features.supportLoadIndex ?? weekly?.supportLoadIndex, 0), 0, 100);
  const coreSupport = clamp(num(features.coreSupportIndex ?? weekly?.coreSupportIndex, 15), 0, 100);
  const crossTrainSupport = clamp(num(features.crossTrainSupportIndex ?? weekly?.crossTrainSupportIndex, 10), 0, 100);
  const strengthDurationMin = Math.max(0, num(features.strengthDurationMin ?? weekly?.strengthDurationMin, 0));
  const coreDurationMin = Math.max(0, num(features.coreDurationMin ?? weekly?.coreDurationMin, 0));
  const crossTrainDurationMin = Math.max(0, num(features.crossTrainDurationMin ?? weekly?.crossTrainDurationMin, 0));
  const injuryRisk = clamp(num(athleteFeatures.injuryRiskSensitivity, 35), 0, 100);
  const adaptation = clamp(num(athleteFeatures.adaptationCapacityScore, 50), 0, 100);
  const fatigueTolerance = clamp(num(athleteFeatures.fatigueTolerance, 50), 0, 100);
  const calibration = normalizeCoachPreferences(coachPreferences);
  const executionBias = executionAdjustmentBias(executionAssessment);
  const raceTarget = normalizeRaceTarget(targetRace);
  const isTrailUltraTarget = Boolean(num(raceTarget?.distanceKm, 0) > 42 || num(raceTarget?.verticalGainM, 0) >= 1500);
  const preferredLongRunDay = normalizeLongRunDay(athlete?.trainingPreferences?.preferredLongRunDay);
  const intake = normalizePlanningContext(planningContext ?? coachPreferences?.chatPlanningContext);

  const riskFlags = [];
  if (readiness < 35) riskFlags.push("readiness_below_35");
  if (injuryRisk >= 70) riskFlags.push("high_injury_risk");
  if (intake.currentPainOrIllness) riskFlags.push("user_reported_pain_or_illness");
  if (loadDensity >= 75) riskFlags.push("high_load_density");
  if (longRunReadiness < 35) riskFlags.push("low_long_run_readiness");
  if (supportLoad >= 75) riskFlags.push("high_support_load");

  const positiveReviewFeedback = hasPositivePlanReviewFeedback(calibration);
  const hardSafetyGuardrail =
    injuryRisk >= 70 ||
    Boolean(intake.currentPainOrIllness);
  const criticalReadiness =
    readiness < 25 ||
    (readiness < 35 && loadDensity >= 75) ||
    Boolean(intake.currentPainOrIllness);

  const resilientAthlete = adaptation >= 75 && fatigueTolerance >= 65 && injuryRisk < 50;
  const explicitPositiveReview = hasExplicitPositivePlanReviewFeedback(calibration);
  const guardedPositiveReview =
    positiveReviewFeedback &&
    explicitPositiveReview &&
    resilientAthlete &&
    !hardSafetyGuardrail;
  const riskLevel = hardSafetyGuardrail || (criticalReadiness && !guardedPositiveReview)
    ? "high"
    : riskFlags.length > 0
    ? "moderate"
    : "normal";
  const controlledModerateRisk = riskLevel === "moderate" && resilientAthlete && (loadDensity < 65 || guardedPositiveReview);
  const feedbackProgressOverride = calibration.volumeToleranceBias > 0.06 || calibration.longRunToleranceBias > 0.04;
  const maxIncrease = riskLevel === "high"
    ? -0.25
    : riskLevel === "moderate"
    ? controlledModerateRisk
      ? guardedPositiveReview ? 0.12 : (calibration.volumeToleranceBias > 0 ? 0.08 : 0)
      : feedbackProgressOverride ? 0.03 : resilientAthlete ? -0.10 : -0.15
    : resilientAthlete
    ? 0.14
    : 0.10;
  const minDelta = riskLevel === "high" ? -0.45 : riskLevel === "moderate" ? (guardedPositiveReview ? -0.05 : -0.15) : -0.10;
  const volumeDelta = clamp(rule.volumeDelta + calibration.volumeToleranceBias + executionBias.volume, minDelta, maxIncrease);
  const tacticalTargetKm = round1(Math.max(12, baselineKm * (1 + volumeDelta)));
  const macroPlannedKm = num(macroWeek?.plannedKm, 0);
  const rawTargetKm = chooseWeeklyTargetFromMacro(tacticalTargetKm, macroWeek, riskLevel);
  const targetKm = guardedPositiveReview && macroPlannedKm > 0
    ? round1(clamp(
        rawTargetKm,
        macroPlannedKm * 1.08,
        macroPlannedKm * (1.22 + Math.max(0, calibration.volumeToleranceBias) * 0.8)
      ))
    : rawTargetKm;
  const vertDelta = clamp(volumeDelta + calibration.verticalToleranceBias + executionBias.vertical, minDelta, maxIncrease + 0.04);
  const verticalModel = computeVerticalTarget({
    targetKm,
    baselineVertM,
    vertDelta,
    raceTarget,
    block,
    riskLevel,
    calibration,
  });
  const targetVertM = chooseWeeklyVertFromMacro(verticalModel.targetVertM, macroWeek, riskLevel);
  const recentLongRunKm = getRecentLongestRunKm(uniqueSessionSignals);
  const previousLongRunKm = Math.max(num(weekly?.longestRunKm, 0), recentLongRunKm);

  const preferredSessionCount = intake.preferredSessionCount;
  const activeSessionCount = riskLevel === "high"
    ? 4
    : preferredSessionCount
    ? clamp(preferredSessionCount, 4, 6)
    : block === "Build" || block === "Peak"
    ? 6
    : isTrailUltraTarget && riskLevel !== "high"
    ? 6
    : calibration.volumeToleranceBias >= 0.08 && riskLevel === "normal"
    ? 6
    : 5;
  const longRunModel = computeLongRunTarget({
    targetKm,
    targetVertM,
    rule,
    riskLevel,
    block,
    athlete,
    raceTarget,
    previousLongRunKm,
    longRunReadiness,
    calibration,
  });
  const longRunKm = longRunModel.longRunKm;
  const qualityType = riskLevel === "normal" && calibration.intensityToleranceBias > -0.08 ? rule.quality : "none";
  const supportPrescription = buildSupportPrescription({
    block,
    riskLevel,
    supportLoad,
    coreSupport,
    crossTrainSupport,
    strengthDurationMin,
    coreDurationMin,
    crossTrainDurationMin,
    currentPainOrIllness: intake.currentPainOrIllness,
    executionAssessment,
  });

  const lockedItems = buildLockedActualItems(uniqueSessionSignals, targetWeekId);
  const fittedPlanItems = fitPlanAroundLockedItems(distributePlanItems({
    targetKm,
    targetVertM,
    longRunKm,
    longRunDurationMin: longRunModel.durationMin,
    activeSessionCount,
    qualityType,
    includeStrength: supportPrescription.includeCore,
    includeCrosstrain: supportPrescription.includeCrosstrain,
    strengthDurationMin: supportPrescription.coreDurationMin,
    crosstrainDurationMin: supportPrescription.crosstrainDurationMin,
    riskLevel,
    block,
    raceTarget,
    verticalModel,
    longRunDay: preferredLongRunDay,
  }), lockedItems, targetKm, targetVertM, {
    preserveLongRun: (calibration.longRunToleranceBias > 0 || num(raceTarget?.distanceKm, 0) > 42 || num(raceTarget?.verticalGainM, 0) >= 1500) && riskLevel !== "high",
    preserveMeaningfulUltraRuns: isTrailUltraTarget && riskLevel !== "high" && !(guardedPositiveReview && targetKm < 35),
    preferredLongRunDay,
    calibration,
  });
  const planItems = applyPlanningScheduleConstraints(fittedPlanItems, intake, lockedItems);

  return {
    version: "engine_blueprint_v1",
    targetWeekId,
    block,
    riskLevel,
    riskFlags,
    guardrails: {
      maxWeeklyKm: round1(targetKm * 1.05),
      minWeeklyKm: round1(targetKm * 0.95),
      maxLongRunKm: round1(longRunKm * 1.05),
      allowHighIntensity: qualityType !== "none" && riskLevel === "normal",
      preferredIntensity: riskLevel === "high" ? "low" : "low_to_moderate",
    },
    engineInputs: {
      lastWeekKm,
      lastWeekVertM,
      baselineKm,
      baselineVertM,
      loadBaselineSources: {
        lastWeekKm,
        weeklyAvgKm: weeklyHistoryBaseline.avgKm,
        trendKm,
        sessionAvgKm: sessionBaseline.avgKm,
        weeksAnalysed: Math.max(weeklyHistoryBaseline.weeksAnalysed, sessionBaseline.weeksAnalysed),
        weeklyWeeksAnalysed: weeklyHistoryBaseline.weeksAnalysed,
        sessionWeeksAnalysed: sessionBaseline.weeksAnalysed,
      },
      readiness,
      loadDensity,
      longRunReadiness,
      supportLoad,
      coreSupport,
      crossTrainSupport,
      strengthDurationMin,
      coreDurationMin,
      crossTrainDurationMin,
      supportPrescription,
      injuryRisk,
      adaptation,
      fatigueTolerance,
      profileCompleteness: athleteFeatures.profileCompleteness ?? null,
      coachPreferences: calibration,
      positiveReviewFeedback,
      guardedPositiveReview,
      planningContext: intake,
      raceTarget,
      verticalModel,
      preferredLongRunDay,
      previousLongRunKm,
      longRunModel,
      macroWeek: macroWeek ? {
        weekId: macroWeek.weekId ?? null,
        macroWeek: macroWeek.macroWeek ?? null,
        phase: macroWeek.phase ?? null,
        plannedKm: num(macroWeek.plannedKm, 0),
        plannedVertM: num(macroWeek.plannedVertM, 0),
        longRunKm: num(macroWeek.longRunKm, 0),
      } : null,
      levelAssessment: levelAssessment ? {
        selfDeclaredLevel: levelAssessment.selfDeclaredLevel ?? null,
        inferredLevel: levelAssessment.inferredLevel ?? null,
        planningLevel: levelAssessment.planningLevel ?? null,
        confidence: levelAssessment.confidence ?? null,
        mismatch: levelAssessment.mismatch ?? null,
      } : null,
      executionAssessment: executionAssessment ? {
        weekId: executionAssessment.weekId ?? null,
        executionScore: executionAssessment.summary?.executionScore ?? null,
        capacityEvidence: executionAssessment.summary?.capacityEvidence ?? false,
        compensatedCount: executionAssessment.summary?.compensatedCount ?? 0,
        overCompletedCount: executionAssessment.summary?.overCompletedCount ?? 0,
        underCapacity: executionAssessment.summary?.underCapacity ?? false,
        availabilityMiss: executionAssessment.summary?.availabilityMiss ?? false,
        recommendation: executionAssessment.summary?.recommendation ?? null,
        support: executionAssessment.summary?.support ?? null,
        adjustmentBias: executionBias,
      } : null,
    },
    lockedActuals: lockedItems.map(item => ({
      day: item.day,
      type: item.type,
      actualKm: item.targetKm,
      actualDurationMin: item.targetDurationMin,
      actualVertM: item.targetVertM,
    })),
    planItems,
    weekTargets: deriveWeekTargets(planItems),
  };
}

// ── 2. Match plan items to actual sessionSignals ──────────────────────────────

/**
 * For each planItem, finds matching sessionSignals on the corresponding
 * calendar day of weekId's week.
 *
 * Returns per-day adherence + weekly summary.
 * Graceful: returns emptyAdherence if inputs are missing/empty.
 *
 * @param  {PlanItem[]}  planItems
 * @param  {string}      weekId        "2026-W24"
 * @param  {object[]}    sessionSignals Firestore docs
 * @returns {AdherenceResult}
 */
export function matchPlanToActuals(planItems, weekId, sessionSignals) {
  if (!planItems?.length) return emptyAdherence(planItems);
  if (!sessionSignals?.length) return emptyAdherence(planItems);
  const uniqueSessionSignals = dedupeSessionSignals(sessionSignals);

  const monday = getWeekMonday(weekId);

  // Build date → signals[] map
  const sigMap = {};
  for (const [signalIndex, sig] of uniqueSessionSignals.entries()) {
    const d = sigToDate(sig);
    if (!d) continue;
    const k = isoDate(d);
    (sigMap[k] = sigMap[k] ?? []).push({ ...sig, _matchId: signalIndex });
  }

  let completedCount     = 0;
  let plannedActiveCount = 0;

  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);

  const usedSignalIds = new Set();
  // Canonicalize legacy/saved plans before matching. If a day contains an
  // active workout, a stale Rest placeholder for that day is removed.
  const normalizedItems = sortPlanItems(planItems);
  const dayResults = normalizedItems.map(item => {
    const offset  = DAY_INDEX[item.day] ?? 0;
    const dayDate = new Date(monday);
    dayDate.setDate(monday.getDate() + offset);
    const key     = isoDate(dayDate);
    const actuals = (sigMap[key] ?? []).filter(sig => !usedSignalIds.has(sig._matchId));
    const isFuture = dayDate > todayMidnight;

    if (item.type === "rest") {
      if (actuals.length > 0) {
        const best = actuals.reduce((a, b) =>
          (b.distanceKm ?? 0) > (a.distanceKm ?? 0) ? b : a
        );
        return { ...item, actuals: [best], status: "bonus",
                 deviation: null, actualKm: best.distanceKm ?? 0 };
      }
      return { ...item, actuals, status: "rest", deviation: null, actualKm: null };
    }

    plannedActiveCount++;

    const compatibleActuals = actuals.filter(sig => typeScore(sig.activityType, item.type) > 0);
    if (!compatibleActuals.length) {
      const isToday  = dayDate.getTime() === todayMidnight.getTime();
      const status   = isFuture ? "upcoming" : isToday ? "today" : "missed";
      return { ...item, actuals, status, deviation: null, actualKm: null };
    }

    // Best match: prefer type-compatible activity, break ties by distance
    const fulfillment = buildWorkoutFulfillment(item, compatibleActuals);
    fulfillment.signals.forEach(sig => usedSignalIds.add(sig._matchId));

    const actualKm = fulfillment.distanceKm;
    const actualVertM = fulfillment.elevationGainM;
    const actualDurationMin = fulfillment.durationMin;
    const deviation = item.targetKm > 0
      ? Math.round(((actualKm - item.targetKm) / item.targetKm) * 100)
      : null;

    // Completion threshold: ±20% on distance, or 75% of duration for support work.
    const status = classifyFulfillmentStatus(item, fulfillment, deviation);
    if (status === "done" || status === "over") completedCount++;

    return {
      ...item,
      actuals: fulfillment.signals.map(stripMatchId),
      fulfillment: {
        version: "workout_fulfillment_v1",
        mode: fulfillment.signals.length > 1 ? "split_activity" : "single_activity",
        activityCount: fulfillment.signals.length,
        activityIds: fulfillment.signals
          .map(sig => sig.derivedFromId ?? sig.activityId ?? sig.providerActivityId ?? null)
          .filter(Boolean),
        hasElevationData: fulfillment.hasElevationData,
      },
      status,
      deviation,
      actualKm,
      actualVertM,
      actualDurationMin,
    };
  });

  const adherencePct = plannedActiveCount > 0
    ? Math.round((completedCount / plannedActiveCount) * 100)
    : 0;

  const totalActualKm = dayResults
    .reduce((s, d) => s + (d.actualKm ?? 0), 0);

  return {
    dayResults,
    weekSummary: {
      adherencePct,
      completedCount,
      plannedActiveCount,
      missedCount:    plannedActiveCount - completedCount,
      totalActualKm:  Math.round(totalActualKm * 10) / 10,
    },
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function distributePlanItems({
  targetKm,
  targetVertM,
  longRunKm,
  longRunDurationMin = null,
  activeSessionCount,
  qualityType,
  includeStrength,
  includeCrosstrain,
  strengthDurationMin = 40,
  crosstrainDurationMin = 35,
  riskLevel,
  block,
  raceTarget = null,
  verticalModel = null,
  longRunDay = "sat",
}) {
  const isTrailUltra = Boolean(num(raceTarget?.distanceKm, 0) > 42 || num(raceTarget?.verticalGainM, 0) >= 1500);
  const preferredLongRunDay = normalizeLongRunDay(longRunDay);
  const baseRunDays = activeSessionCount >= 6
    ? ["tue", "wed", "thu", "fri", "sat", "sun"]
    : activeSessionCount <= 4
    ? ["tue", "thu", "sat", "sun"]
    : ["tue", "wed", "fri", "sat", "sun"];
  const runDays = baseRunDays.includes(preferredLongRunDay)
    ? baseRunDays
    : [...baseRunDays, preferredLongRunDay].sort((a, b) => DAY_INDEX[a] - DAY_INDEX[b]);
  const strengthDay = includeStrength ? "wed" : null;
  const crosstrainDay = includeCrosstrain ? "fri" : null;
  const qualityDay = qualityType === "none" ? null : "thu";
  const verticalTopupDay = preferredLongRunDay === "sun" ? "sat" : "sun";
  const easyRunDays = runDays.filter(day =>
    day !== preferredLongRunDay && day !== qualityDay
  );
  const nonRunKm = Math.max(0, targetKm - longRunKm);
  const qualityKm = qualityDay ? round1(Math.max(6, targetKm * 0.16)) : 0;
  const easyBudget = Math.max(0, nonRunKm - qualityKm);
  const vertPerKm = targetKm > 0 ? targetVertM / targetKm : 18;
  const easyKmByDay = allocateEasyKmByDay(easyBudget, easyRunDays, isTrailUltra);
  const verticalPlan = allocateVerticalByWorkout({
    targetVertM,
    vertPerKm,
    longRunKm,
    qualityKm,
    easyKm: easyRunDays.length ? round1(easyBudget / easyRunDays.length) : 0,
    easyRunDays,
    qualityDay,
    isTrailUltra,
    longRunDay: preferredLongRunDay,
    verticalTopupDay,
  });

  const primaryItems = DAY_KEYS.map(day => {
    if (day === "mon") {
      return planItem(day, "rest", 0, 0, 0, "none", "Full rest or mobility. Protect freshness before loading.");
    }
    if (day === preferredLongRunDay) {
      return planItem(day, "long", longRunKm, longRunDurationMin ?? durationFor(longRunKm, "long"), verticalPlan[preferredLongRunDay] ?? Math.round(longRunKm * vertPerKm), "low", longNote(riskLevel, block, isTrailUltra));
    }
    if (day === qualityDay) {
      const type = qualityType === "sharpen" ? "interval" : "tempo";
      return planItem(day, type, qualityKm, durationFor(qualityKm, type), verticalPlan[day] ?? Math.round(qualityKm * vertPerKm), "moderate", qualityNote(type, isTrailUltra));
    }
    if (runDays.includes(day)) {
      const dayKm = easyKmByDay[day] ?? 0;
      return planItem(day, "easy", dayKm, durationFor(dayKm, "easy"), verticalPlan[day] ?? Math.round(dayKm * vertPerKm), "low", easyNote(day, verticalPlan[day] ?? 0, isTrailUltra));
    }
    return planItem(day, "rest", 0, 0, 0, "none", "Rest or short mobility only.");
  });
  const supportItems = [];
  if (strengthDay) {
    supportItems.push(planItem(
      strengthDay,
      "strength",
      0,
      strengthDurationMin,
      0,
      "moderate",
      "Core and strength support: trunk stability, hips, calves, posterior chain.",
      { focus: "core_stability" }
    ));
  }
  if (crosstrainDay) {
    supportItems.push(planItem(
      crosstrainDay,
      "crosstrain",
      0,
      crosstrainDurationMin,
      0,
      "low",
      "Low-impact aerobic cross-train. Keep it conversational.",
      { focus: "low_impact_aerobic" }
    ));
  }
  return sortPlanItems([...rebalanceRunDistance(primaryItems, targetKm), ...supportItems]);
}

function rebalanceRunDistance(items, targetKm) {
  const currentKm = round1(items.reduce((sum, item) => sum + num(item.targetKm, 0), 0));
  const diff = round1(targetKm - currentKm);
  if (Math.abs(diff) < 0.05) return items;
  const candidates = items
    .filter(item => num(item.targetKm, 0) > 0 && item.type !== "long")
    .sort((a, b) => num(b.targetKm, 0) - num(a.targetKm, 0));
  const target = candidates[0] ?? items.find(item => item.type === "long");
  if (!target) return items;
  return items.map(item => item === target
    ? {
        ...item,
        targetKm: round1(Math.max(0, num(item.targetKm, 0) + diff)),
        targetDurationMin: Math.round(durationFor(Math.max(0, num(item.targetKm, 0) + diff), item.type)),
      }
    : item
  );
}

function buildLockedActualItems(sessionSignals = [], weekId = null) {
  if (!weekId || !sessionSignals?.length) return [];
  const monday = getWeekMonday(weekId);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  const byWorkout = new Map();
  for (const sig of sessionSignals) {
    const d = sigToDate(sig);
    if (!d || d < monday || d > sunday) continue;
    const day = DAY_KEYS[d.getDay() === 0 ? 6 : d.getDay() - 1];
    const type = inferPlanTypeFromSignal(sig, num(sig.distanceKm, 0));
    const key = `${day}:${type}`;
    const prev = byWorkout.get(key) ?? [];
    prev.push(sig);
    byWorkout.set(key, prev);
  }

  return [...byWorkout.entries()].map(([key, signals]) => {
    const [day, type] = key.split(":");
    const best = signals.reduce((a, b) => (num(b.distanceKm, 0) > num(a.distanceKm, 0) ? b : a), signals[0]);
    const totalKm = round1(signals.reduce((sum, sig) => sum + num(sig.distanceKm, 0), 0));
    const totalVert = Math.round(signals.reduce((sum, sig) => sum + num(sig.elevationGainM, 0), 0));
    const totalDurationMin = Math.round(signals.reduce((sum, sig) => sum + num(sig.durationSec, 0) / 60, 0));
    return planItem(
      day,
      type,
      type === "strength" || type === "crosstrain" ? 0 : totalKm,
      totalDurationMin,
      totalVert,
      type === "rest" ? "none" : type === "tempo" || type === "interval" ? "moderate" : "low",
      "Completed before plan generation; locked into this week's plan.",
      {
        focus: type === "strength" && Array.isArray(best.strengthFocus)
          ? best.strengthFocus.join("+")
          : null,
        locked: true,
      }
    );
  });
}

function fitPlanAroundLockedItems(planItems, lockedItems, targetKm, targetVertM, options = {}) {
  if (!lockedItems.length) return planItems;
  const lockedByKey = new Map(lockedItems.map(item => [workoutTypeKey(item), item]));
  const plannedKeys = new Set(planItems.map(workoutTypeKey));
  const merged = [
    ...planItems.map(item => lockedByKey.get(workoutTypeKey(item)) ?? item),
    ...lockedItems.filter(item => !plannedKeys.has(workoutTypeKey(item))),
  ];
  const isLocked = item => lockedByKey.has(workoutTypeKey(item));
  const lockedKm = lockedItems.reduce((sum, item) => sum + num(item.targetKm, 0), 0);
  const lockedVert = lockedItems.reduce((sum, item) => sum + num(item.targetVertM, 0), 0);
  const adjustedTargets = adjustTargetsForLockedActuals({
    merged,
    isLocked,
    targetKm,
    targetVertM,
    lockedKm,
    lockedVert,
    options,
  });
  const remainingKm = Math.max(0, adjustedTargets.targetKm - lockedKm);
  const remainingVert = Math.max(0, adjustedTargets.targetVertM - lockedVert);

  const longItem = options.preserveLongRun
    ? merged.find(item => !isLocked(item) && item.type === "long" && num(item.targetKm, 0) > 0)
    : null;
  const longRunFeedback = normalizeCoachPreferences(options.calibration).longRunToleranceBias > 0.04;
  const longRunReserveKm = longRunFeedback ? 3 : 8;
  const longRunRemainingShare = longRunFeedback ? 0.70 : 1;
  const preserveLongRun = Boolean(longItem && remainingKm >= Math.min(num(longItem.targetKm, 0), remainingKm * longRunRemainingShare) + longRunReserveKm);
  const protectedLongKm = preserveLongRun
    ? round1(Math.min(num(longItem.targetKm, 0), remainingKm * longRunRemainingShare))
    : 0;
  const protectedLongVert = preserveLongRun
    ? Math.round(num(longItem.targetVertM, 0) * (protectedLongKm / Math.max(num(longItem.targetKm, 0), 1)))
    : 0;

  const unlockedRunItems = merged.filter(item =>
    !isLocked(item) &&
    num(item.targetKm, 0) > 0 &&
    !(preserveLongRun && item.day === longItem.day)
  );
  const unlockedKm = unlockedRunItems.reduce((sum, item) => sum + num(item.targetKm, 0), 0);
  const unlockedVert = unlockedRunItems.reduce((sum, item) => sum + num(item.targetVertM, 0), 0);
  const kmScale = unlockedKm > 0 ? Math.max(0, remainingKm - protectedLongKm) / unlockedKm : 1;
  const vertScale = unlockedVert > 0 ? remainingVert / unlockedVert : kmScale;
  const remainingUnprotectedVert = Math.max(0, remainingVert - protectedLongVert);
  const unprotectedVertScale = unlockedVert > 0 ? remainingUnprotectedVert / unlockedVert : kmScale;

  const scaled = merged.map(item => {
    if (isLocked(item) || num(item.targetKm, 0) <= 0) return item;
    if (preserveLongRun && item.day === longItem.day) {
      return {
        ...item,
        targetKm: protectedLongKm,
        targetDurationMin: Math.round(durationFor(protectedLongKm, item.type)),
        targetVertM: protectedLongVert,
      };
    }
    const targetKmScaled = round1(item.targetKm * kmScale);
    return {
      ...item,
      targetKm: targetKmScaled,
      targetDurationMin: Math.round(durationFor(targetKmScaled, item.type)),
      targetVertM: Math.round(item.targetVertM * (preserveLongRun ? unprotectedVertScale : vertScale)),
    };
  });
  const consolidated = consolidateTinyRunWorkouts(scaled, {
    isLocked,
    preferredLongRunDay: options.preferredLongRunDay ?? "sat",
  });

  return options.preserveMeaningfulUltraRuns
    ? sortPlanItems(preserveMeaningfulUltraRunShape(consolidated, isLocked, options.preferredLongRunDay ?? "sat"))
    : sortPlanItems(consolidated);
}

function consolidateTinyRunWorkouts(items, { isLocked = () => false, preferredLongRunDay = "sat" } = {}) {
  const unlockedRuns = items.filter(item =>
    !isLocked(item) &&
    ["easy", "long", "tempo", "interval"].includes(item.type) &&
    num(item.targetKm, 0) > 0
  );
  const tinyRuns = unlockedRuns.filter(item => isTinyRunWorkout(item));
  if (!tinyRuns.length) return items;
  const stableRuns = unlockedRuns.filter(item => !tinyRuns.includes(item));
  if (stableRuns.length) {
    const tinyKmBudget = round1(tinyRuns.reduce((sum, item) => sum + num(item.targetKm, 0), 0));
    const tinyVertBudget = Math.round(tinyRuns.reduce((sum, item) => sum + num(item.targetVertM, 0), 0));
    const preferredLong = normalizeLongRunDay(preferredLongRunDay);
    const priority = { [preferredLong]: 0, sun: 1, sat: 2, thu: 3, tue: 4, wed: 5, fri: 6 };
    if (tinyKmBudget >= 3.5) {
      const keepTiny = [...tinyRuns].sort((a, b) =>
        (priority[a.day] ?? 9) - (priority[b.day] ?? 9)
          || num(b.targetKm, 0) - num(a.targetKm, 0)
      )[0];
      return items.map(item => {
        if (!tinyRuns.includes(item)) return item;
        if (item === keepTiny) {
          return {
            ...item,
            targetKm: tinyKmBudget,
            targetDurationMin: Math.round(durationFor(tinyKmBudget, item.type)),
            targetVertM: tinyVertBudget,
            note: `${item.note ?? ""} Tiny runs consolidated into this meaningful easy session.`.trim(),
          };
        }
        return planItem(item.day, "rest", 0, 0, 0, "none", "Rest or mobility. Tiny run volume consolidated into a meaningful session.");
      });
    }
    const receivers = [...stableRuns]
      .sort((a, b) => {
        const typeScoreA = a.type === "long" ? -3 : a.type === "tempo" || a.type === "interval" ? -1 : 0;
        const typeScoreB = b.type === "long" ? -3 : b.type === "tempo" || b.type === "interval" ? -1 : 0;
        return typeScoreA - typeScoreB
          || (priority[a.day] ?? 9) - (priority[b.day] ?? 9)
          || num(b.targetKm, 0) - num(a.targetKm, 0);
      })
      .slice(0, Math.min(stableRuns.length, tinyKmBudget >= 4 ? 2 : 1));
    const receiverDays = new Set(receivers.map(item => item.day));
    const totalReceiverKm = receivers.reduce((sum, item) => sum + num(item.targetKm, 0), 0);
    let usedKm = 0;
    let usedVert = 0;
    const boosted = new Map(receivers.map((item, index) => {
      const last = index === receivers.length - 1;
      const share = totalReceiverKm > 0 ? num(item.targetKm, 0) / totalReceiverKm : 1 / receivers.length;
      const addKm = last ? round1(tinyKmBudget - usedKm) : round1(tinyKmBudget * share);
      const addVert = last ? Math.max(0, tinyVertBudget - usedVert) : Math.round(tinyVertBudget * share);
      usedKm += addKm;
      usedVert += addVert;
      const km = round1(num(item.targetKm, 0) + addKm);
      return [item.day, {
        ...item,
        targetKm: km,
        targetDurationMin: Math.round(durationFor(km, item.type)),
        targetVertM: Math.round(num(item.targetVertM, 0) + addVert),
        note: `${item.note ?? ""} Tiny runs consolidated into this meaningful session.`.trim(),
      }];
    }));
    return items.map(item => {
      if (tinyRuns.includes(item)) {
        return planItem(item.day, "rest", 0, 0, 0, "none", "Rest or mobility. Tiny run volume consolidated into a meaningful session.");
      }
      if (receiverDays.has(item.day)) return boosted.get(item.day) ?? item;
      return item;
    });
  }

  const kmBudget = round1(unlockedRuns.reduce((sum, item) => sum + num(item.targetKm, 0), 0));
  const vertBudget = Math.round(unlockedRuns.reduce((sum, item) => sum + num(item.targetVertM, 0), 0));
  if (kmBudget < 3.5) {
    return items.map(item => tinyRuns.includes(item)
      ? planItem(item.day, "rest", 0, 0, 0, "none", "Rest or mobility. Remaining volume is too small for a meaningful run.")
      : item
    );
  }

  const preferredLong = normalizeLongRunDay(preferredLongRunDay);
  const priority = { [preferredLong]: 0, sun: 1, sat: 2, thu: 3, tue: 4, wed: 5, fri: 6 };
  const keepCount = clamp(
    Math.floor(kmBudget / 5),
    1,
    Math.min(unlockedRuns.length, kmBudget < 12 ? 2 : 3)
  );
  const keepers = [...unlockedRuns]
    .sort((a, b) => {
      const typeScoreA = a.type === "long" ? -3 : a.type === "tempo" || a.type === "interval" ? -1 : 0;
      const typeScoreB = b.type === "long" ? -3 : b.type === "tempo" || b.type === "interval" ? -1 : 0;
      return typeScoreA - typeScoreB
        || (priority[a.day] ?? 9) - (priority[b.day] ?? 9)
        || num(b.targetKm, 0) - num(a.targetKm, 0);
    })
    .slice(0, keepCount);
  const keeperDays = new Set(keepers.map(item => item.day));
  const keeperWeights = keepers.map(item =>
    item.type === "long" ? 1.45 : item.type === "tempo" || item.type === "interval" ? 1.15 : 1
  );
  const totalWeight = keeperWeights.reduce((sum, value) => sum + value, 0);
  let usedKm = 0;
  let usedVert = 0;
  const redistributed = new Map(keepers.map((item, index) => {
    const last = index === keepers.length - 1;
    const km = last ? round1(kmBudget - usedKm) : round1(kmBudget * (keeperWeights[index] / totalWeight));
    const vert = last ? Math.max(0, vertBudget - usedVert) : Math.round(vertBudget * (keeperWeights[index] / totalWeight));
    usedKm += km;
    usedVert += vert;
    return [item.day, {
      ...item,
      targetKm: km,
      targetDurationMin: Math.round(durationFor(km, item.type)),
      targetVertM: vert,
      note: `${item.note ?? ""} Remaining low-volume runs consolidated to avoid meaningless micro-workouts.`.trim(),
    }];
  }));

  return items.map(item => {
    if (!unlockedRuns.includes(item)) return item;
    if (keeperDays.has(item.day)) return redistributed.get(item.day) ?? item;
    return planItem(item.day, "rest", 0, 0, 0, "none", "Rest or mobility. Volume consolidated into fewer meaningful sessions.");
  });
}

function isTinyRunWorkout(item) {
  const km = num(item.targetKm, 0);
  if (km <= 0) return false;
  if (item.type === "long") return km < 6;
  if (item.type === "tempo" || item.type === "interval") return km < 4;
  return km < 3;
}

function adjustTargetsForLockedActuals({ merged, isLocked, targetKm, targetVertM, lockedKm, lockedVert, options }) {
  if (!options.preserveMeaningfulUltraRuns) {
    return { targetKm, targetVertM };
  }
  const unlockedRuns = merged.filter(item =>
    !isLocked(item) &&
    num(item.targetKm, 0) > 0
  );
  if (!unlockedRuns.length) return { targetKm, targetVertM };

  const preferredLongRunDay = normalizeLongRunDay(options.preferredLongRunDay ?? "sat");
  const calibration = normalizeCoachPreferences(options.calibration);
  const longRun = unlockedRuns.find(item => item.type === "long" && item.day === preferredLongRunDay)
    ?? unlockedRuns.find(item => item.type === "long");
  const easyRuns = unlockedRuns.filter(item => item.type === "easy");
  const minEasyKm = 5.5;
  const longRunLift = calibration.longRunToleranceBias > 0 ? 1 + calibration.longRunToleranceBias * 2.5 : 1;
  const minLongKm = longRun ? Math.max(10, Math.min(num(longRun.targetKm, 0) * longRunLift, 26)) : 0;
  const feedbackVolumeLiftKm = calibration.volumeToleranceBias > 0 ? calibration.volumeToleranceBias * 18 : 0;
  const minRemainingKm = round1(
    easyRuns.length * minEasyKm +
    (longRun ? minLongKm : 0) +
    unlockedRuns
      .filter(item => item.type !== "easy" && item.type !== "long")
      .reduce((sum, item) => sum + Math.min(num(item.targetKm, 0), 7), 0)
  );
  const targetFloorKm = round1(lockedKm + minRemainingKm + feedbackVolumeLiftKm);
  const adjustedKm = Math.max(targetKm, targetFloorKm);

  const minRemainingVert = Math.round(unlockedRuns.reduce((sum, item) => {
    if (item.type === "long") return sum + Math.max(num(item.targetVertM, 0), minLongKm * 18);
    if (item.type === "easy") return sum + Math.max(num(item.targetVertM, 0), minEasyKm * 8);
    return sum + num(item.targetVertM, 0);
  }, 0));
  const targetFloorVert = lockedVert + minRemainingVert;
  const adjustedVert = Math.max(targetVertM, targetFloorVert);

  return { targetKm: round1(adjustedKm), targetVertM: Math.round(adjustedVert) };
}

function preserveMeaningfulUltraRunShape(items, isLocked, preferredLongRunDay = "sat") {
  const longRunDay = normalizeLongRunDay(preferredLongRunDay);
  const topupDay = longRunDay === "sun" ? "sat" : "sun";
  const easyRuns = items.filter(item =>
    item.type === "easy" &&
    !isLocked(item) &&
    num(item.targetKm, 0) > 0
  );
  const tinyRuns = easyRuns.filter(item => item.targetKm < 5.5);
  const smallestEasyKm = Math.min(...easyRuns.map(item => item.targetKm));
  const shouldConsolidate = easyRuns.length >= 3 && (tinyRuns.length >= 1 || smallestEasyKm < 7);
  if (!shouldConsolidate || easyRuns.length < 3) return items;

  const dropOrder = ["fri", "tue", "thu", "sun", "sat"].filter(day => day !== topupDay);
  const dropDay = dropOrder.find(day => easyRuns.some(item => item.day === day));
  if (!dropDay) return items;

  const redistributedRuns = easyRuns.filter(item => item.day !== dropDay);
  if (redistributedRuns.length < 2) return items;

  const kmBudget = round1(easyRuns.reduce((sum, item) => sum + num(item.targetKm, 0), 0));
  const vertBudget = Math.round(easyRuns.reduce((sum, item) => sum + num(item.targetVertM, 0), 0));
  const weights = { tue: 0.33, thu: 0.38, fri: 0.25, sat: topupDay === "sat" ? 0.29 : 0.20, sun: topupDay === "sun" ? 0.29 : 0.20 };
  const vertWeights = { tue: 0.25, thu: 0.30, fri: 0.20, sat: topupDay === "sat" ? 0.45 : 0.20, sun: topupDay === "sun" ? 0.45 : 0.20 };
  const totalWeight = redistributedRuns.reduce((sum, item) => sum + (weights[item.day] ?? 0.33), 0);
  const totalVertWeight = redistributedRuns.reduce((sum, item) => sum + (vertWeights[item.day] ?? 0.33), 0);
  const minimumKm = kmBudget >= redistributedRuns.length * 5.5 ? 5.5 : 0;
  const weightedKmBudget = Math.max(0, kmBudget - minimumKm * redistributedRuns.length);
  let usedKm = 0;
  let usedVert = 0;

  const byDay = new Map(redistributedRuns.map((item, idx) => {
    const last = idx === redistributedRuns.length - 1;
    const weightedKm = last ? round1(weightedKmBudget - usedKm) : round1(weightedKmBudget * ((weights[item.day] ?? 0.33) / totalWeight));
    const km = round1(minimumKm + weightedKm);
    const vert = last ? Math.max(0, vertBudget - usedVert) : Math.round(vertBudget * ((vertWeights[item.day] ?? 0.33) / totalVertWeight));
    usedKm += weightedKm;
    usedVert += vert;
    return [item.day, {
      ...item,
      targetKm: km,
      targetDurationMin: Math.round(durationFor(km, item.type)),
      targetVertM: vert,
      note: easyNote(item.day, vert, true),
    }];
  }));

  return items.map(item => {
    if (item.day === dropDay) {
      return planItem(item.day, "rest", 0, 0, 0, "none", "Rest or mobility. Volume consolidated into more meaningful ultra-specific runs.");
    }
    return byDay.get(item.day) ?? item;
  });
}

function applyPlanningScheduleConstraints(planItems, planningContext, lockedItems = []) {
  const unavailable = new Set(planningContext?.unavailableDays ?? []);
  if (!unavailable.size) return planItems;
  const lockedDays = new Set((lockedItems ?? []).map(item => item.day));
  const next = planItems.map(item => ({ ...item }));

  for (const day of unavailable) {
    const sourceIndexes = next
      .map((item, index) => ({ item, index }))
      .filter(({ item }) =>
      item.day === day &&
      item.type !== "rest" &&
      !lockedDays.has(item.day)
      )
      .map(({ index }) => index);
    if (!sourceIndexes.length) continue;
    const targetIndex = next.findIndex(item =>
      item.type === "rest" &&
      !unavailable.has(item.day) &&
      !lockedDays.has(item.day)
    );
    if (targetIndex < 0) continue;

    const target = next[targetIndex];
    const sources = sourceIndexes.map(index => next[index]);
    next[sourceIndexes[0]] = {
      ...target,
      day,
      workoutId: `${day}_rest`,
      note: `Rest day reserved from athlete availability. ${target.note ?? ""}`.trim(),
    };
    next[targetIndex] = {
      ...sources[0],
      day: target.day,
      note: `${sources[0].note ?? ""} Moved from ${day.toUpperCase()} to respect athlete availability.`.trim(),
    };
    for (let i = 1; i < sources.length; i++) {
      next[sourceIndexes[i]] = {
        ...sources[i],
        day: target.day,
        note: `${sources[i].note ?? ""} Moved from ${day.toUpperCase()} to respect athlete availability.`.trim(),
      };
    }
  }
  return sortPlanItems(next);
}

function inferPlanTypeFromSignal(sig, totalKm) {
  const activityType = String(sig?.activityType ?? "").toLowerCase();
  if (activityType.includes("strength") || activityType.includes("weight")) return "strength";
  if (activityType.includes("cross") || activityType.includes("ride") || activityType.includes("swim") || activityType.includes("yoga")) return "crosstrain";
  if (totalKm >= 18) return "long";
  return "easy";
}

function planItem(day, type, targetKm, targetDurationMin, targetVertM, intensity, note, extras = {}) {
  return {
    workoutId: extras.workoutId ?? `${day}_${type}`,
    day,
    type,
    targetKm: round1(targetKm),
    targetDurationMin: Math.round(targetDurationMin),
    targetVertM,
    intensity,
    note,
    ...(extras.focus ? { focus: extras.focus } : {}),
    ...(extras.locked ? { locked: true } : {}),
  };
}

function durationFor(km, type) {
  const pace = type === "long" ? 7.5 : type === "tempo" || type === "interval" ? 6.2 : 6.8;
  return km > 0 ? km * pace : 0;
}

function qualityNote(type, isTrailUltra = false) {
  if (isTrailUltra) {
    return type === "interval"
      ? "Controlled hill pickups. Use runnable climbs or treadmill 12-18%; keep mechanics clean."
      : "Aerobic hill tempo. Accumulate D+ without racing; treadmill 12-18% is acceptable.";
  }
  return type === "interval"
    ? "Short controlled pickups. Keep mechanics clean; stop before strain."
    : "Controlled tempo block. Moderate effort, no racing.";
}

function easyNote(day, targetVertM, isTrailUltra = false) {
  if (isTrailUltra && day === "sun" && targetVertM >= 100) {
    return "Easy trail / D+ top-up. Hike climbs if needed; treadmill 12-18% or extra time-on-feet is acceptable.";
  }
  if (isTrailUltra && targetVertM >= 80) {
    return "Easy aerobic run with gentle climbing. Keep HR controlled; D+ can be treadmill 12-18%.";
  }
  return "Easy aerobic run. Keep HR controlled and finish fresh.";
}

function allocateEasyKmByDay(easyBudget, easyRunDays, isTrailUltra = false) {
  if (!easyRunDays.length) return {};
  if (!isTrailUltra) {
    const even = easyRunDays.length ? round1(easyBudget / easyRunDays.length) : 0;
    return Object.fromEntries(easyRunDays.map(day => [day, even]));
  }

  const weights = { tue: 0.24, thu: 0.30, fri: 0.20, sun: 0.26 };
  const totalWeight = easyRunDays.reduce((sum, day) => sum + (weights[day] ?? 0.25), 0);
  let used = 0;
  return Object.fromEntries(easyRunDays.map((day, idx) => {
    const last = idx === easyRunDays.length - 1;
    const km = last ? round1(easyBudget - used) : round1(easyBudget * ((weights[day] ?? 0.25) / totalWeight));
    used += km;
    return [day, km];
  }));
}

function longNote(riskLevel, block, isTrailUltra = false) {
  if (riskLevel === "high") return "Reduced long run. Keep effort easy; cut short if soreness rises.";
  if (isTrailUltra) return "Race-specific long run with D+. Prefer trail; treadmill 12-18% or added time-on-feet can replace missing climbing.";
  if (block === "Peak") return "Specific endurance validation. Stay aerobic and avoid late surges.";
  return "Long aerobic progression. Steady effort, fuel early.";
}

function allocateVerticalByWorkout({
  targetVertM,
  vertPerKm,
  longRunKm,
  qualityKm,
  easyKm,
  easyRunDays,
  qualityDay,
  isTrailUltra,
  longRunDay = "sat",
  verticalTopupDay = "sun",
}) {
  if (!isTrailUltra) {
    const rows = {};
    for (const day of DAY_KEYS) {
      if (day === longRunDay) rows[day] = Math.round(longRunKm * vertPerKm);
      else if (day === qualityDay) rows[day] = Math.round(qualityKm * vertPerKm);
      else if (easyRunDays.includes(day)) rows[day] = Math.round(easyKm * vertPerKm);
      else rows[day] = 0;
    }
    return rebalanceVertical(rows, targetVertM);
  }

  const rows = Object.fromEntries(DAY_KEYS.map(day => [day, 0]));
  const hasTopup = easyRunDays.includes(verticalTopupDay);
  const hasQuality = Boolean(qualityDay);
  rows[longRunDay] = Math.round(targetVertM * 0.50);
  if (hasTopup) rows[verticalTopupDay] = Math.round(targetVertM * 0.22);
  if (hasQuality) rows[qualityDay] = Math.round(targetVertM * 0.14);

  const remainingDays = easyRunDays.filter(day => day !== verticalTopupDay);
  const assigned = Object.values(rows).reduce((sum, v) => sum + v, 0);
  const remaining = Math.max(0, targetVertM - assigned);
  const perEasy = remainingDays.length ? Math.floor(remaining / remainingDays.length) : 0;
  for (const day of remainingDays) rows[day] += perEasy;

  return rebalanceVertical(rows, targetVertM);
}

function rebalanceVertical(rows, targetVertM) {
  const total = Object.values(rows).reduce((sum, v) => sum + v, 0);
  const diff = Math.round(targetVertM - total);
  if (diff !== 0) {
    const key = Object.entries(rows).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "sat";
    rows[key] = Math.max(0, rows[key] + diff);
  }
  return rows;
}

function computeVerticalTarget({
  targetKm,
  baselineVertM,
  vertDelta,
  raceTarget,
  block,
  riskLevel,
  calibration,
}) {
  const raceDistanceKm = num(raceTarget?.distanceKm, 0);
  const raceVertM = num(raceTarget?.verticalGainM, 0);
  const raceVertPerKm = raceDistanceKm > 0 ? raceVertM / raceDistanceKm : 0;
  const isTrailUltra = raceDistanceKm > 42 || raceVertM >= 1500;
  const baselineTarget = baselineVertM > 0 ? baselineVertM * (1 + vertDelta) : targetKm * 18;

  if (!isTrailUltra || raceVertPerKm <= 0) {
    return {
      targetVertM: Math.round(baselineTarget),
      raceVertPerKm: round1(raceVertPerKm),
      specificityFactor: 0,
      raceSpecificVertM: 0,
      progressionCapM: Math.round(baselineTarget),
    };
  }

  const specificityFactor = block === "Peak"
    ? 0.90
    : block === "Build"
    ? 0.72
    : block === "Taper"
    ? 0.50
    : block === "Race"
    ? 0.35
    : 0.58;
  const feedbackSpecificity = Math.max(0, calibration.verticalToleranceBias) * 1.5;
  const raceSpecificVertM = targetKm * raceVertPerKm * clamp(specificityFactor + feedbackSpecificity, 0.45, 0.95);
  const progressionCapM = baselineVertM > 0
    ? baselineVertM * (riskLevel === "high" ? 1.05 : calibration.verticalToleranceBias > 0 ? 1.45 : 1.30)
    : raceSpecificVertM;
  const targetVertM = Math.round(Math.min(Math.max(baselineTarget, raceSpecificVertM), progressionCapM));

  return {
    targetVertM,
    raceVertPerKm: round1(raceVertPerKm),
    specificityFactor: round1(specificityFactor + feedbackSpecificity),
    raceSpecificVertM: Math.round(raceSpecificVertM),
    progressionCapM: Math.round(progressionCapM),
  };
}

function computeLongRunTarget({
  targetKm,
  targetVertM,
  rule,
  riskLevel,
  block,
  athlete,
  raceTarget,
  previousLongRunKm,
  longRunReadiness,
  calibration,
}) {
  const raceDistanceKm = num(raceTarget?.distanceKm, 0);
  const isUltraTarget = raceDistanceKm > 42;
  const isTrailUltra = isUltraTarget || num(raceTarget?.verticalGainM, 0) >= 1500;
  const beginner = isBeginnerAthlete(athlete);
  const vertPerKm = targetKm > 0 ? num(targetVertM, 0) / targetKm : 0;
  const effortPerKm = 1 + Math.max(0, vertPerKm) / 100;
  const trailEffortPaceMin = isTrailUltra ? 7.5 : 7.0;

  const baseShare = riskLevel === "high"
    ? 0.25
    : block === "Peak"
    ? isTrailUltra ? 0.36 : 0.40
    : block === "Build"
    ? isTrailUltra ? 0.34 : 0.36
    : isTrailUltra ? 0.32 : rule.longRunShare;
  const feedbackShare = Math.max(0, calibration.longRunToleranceBias);
  const weeklyShareMax = riskLevel === "high"
    ? 0.32
    : isTrailUltra
    ? block === "Peak" ? 0.40 : feedbackShare > 0 ? 0.38 : 0.35
    : feedbackShare > 0 ? 0.45 : 0.40;
  const shareTarget = targetKm * clamp(baseShare + feedbackShare, 0.30, weeklyShareMax);

  const raceCap = raceDistanceKm <= 0
    ? Infinity
    : raceDistanceKm <= 21.5
    ? 18
    : raceDistanceKm <= 43
    ? 32
    : raceDistanceKm <= 80
    ? 34
    : raceDistanceKm <= 120
    ? 42
    : 48;
  const raceFloor = raceDistanceKm <= 0
    ? 0
    : raceDistanceKm <= 21.5
    ? 12
    : raceDistanceKm <= 43
    ? 18
    : isTrailUltra
    ? Math.min(24, raceDistanceKm * 0.28)
    : Math.min(22, raceDistanceKm * 0.25);

  const previous = num(previousLongRunKm, 0);
  const progressionStep = riskLevel === "high"
    ? 0
    : longRunReadiness < 35
    ? 2
    : calibration.longRunToleranceBias > 0 || calibration.volumeToleranceBias > 0
    ? isTrailUltra ? 6 : 4
    : isTrailUltra ? 4 : 3;
  const progressionCap = previous > 0
    ? previous + progressionStep
    : beginner
    ? 12
    : calibration.longRunToleranceBias > 0
    ? isTrailUltra ? 24 : 20
    : isTrailUltra
    ? 22
    : raceDistanceKm >= 40
    ? 24
    : 16;

  const tofMaxMin = riskLevel === "high" ? 180 : block === "Peak" ? 240 : isTrailUltra ? 210 : 240;
  const tofTargetMin = isTrailUltra
    ? raceDistanceKm <= 55 ? 190 : block === "Peak" ? 220 : 200
    : raceDistanceKm <= 21.5 ? 110 : raceDistanceKm <= 43 ? 190 : 210;
  const tofTargetKm = tofTargetMin / (trailEffortPaceMin * effortPerKm);
  const tofCapKm = tofMaxMin / (trailEffortPaceMin * effortPerKm);

  const weeklyMin = targetKm * (riskLevel === "high" ? 0.22 : beginner ? 0.24 : isTrailUltra ? 0.30 : 0.30);
  const weeklyMax = targetKm * weeklyShareMax;
  const raw = Math.max(weeklyMin, shareTarget, Math.min(raceFloor, progressionCap));
  const capped = Math.min(Math.max(raw, Math.min(tofTargetKm, progressionCap)), weeklyMax, raceCap, progressionCap, tofCapKm);
  const floor = beginner ? 8 : raceDistanceKm > 42 ? 14 : raceDistanceKm > 21.5 ? 14 : 8;
  const longRunKm = round1(Math.max(floor, capped));
  const longRunVertM = Math.round(longRunKm * vertPerKm);
  const effortKm = round1(longRunKm + longRunVertM / 100);
  const durationMin = Math.round(effortKm * trailEffortPaceMin);

  return {
    longRunKm,
    durationMin,
    targetVertM: longRunVertM,
    effortKm,
    effortPerKm: round1(effortPerKm),
    targetShare: round1((longRunKm / Math.max(targetKm, 1)) * 100) / 100,
    previousLongRunKm: round1(previous),
    raceDistanceKm: round1(raceDistanceKm),
    raceCap,
    raceFloor: round1(raceFloor),
    weeklyMin: round1(weeklyMin),
    weeklyMax: round1(weeklyMax),
    tofTargetMin,
    tofMaxMin,
    tofTargetKm: round1(tofTargetKm),
    tofCapKm: round1(tofCapKm),
    progressionCap: round1(progressionCap),
  };
}

function normalizeRaceTarget(race) {
  if (!race) return null;
  const structure = race.structure ?? {};
  const snap = race._snapshot ?? {};
  const distanceKm = num(snap.distanceKm ?? structure.distanceKm ?? race.distanceKm ?? race._distanceKm, 0);
  const verticalGainM = num(snap.elevationGain ?? structure.verticalGainM ?? race.verticalGainM ?? race._verticalGainM, 0);
  if (!distanceKm && !verticalGainM) return null;
  return {
    name: race.name ?? snap.name ?? "",
    distanceKm: round1(distanceKm),
    verticalGainM: Math.round(verticalGainM),
    status: race.status ?? "",
  };
}

function getRecentLongestRunKm(sessionSignals = []) {
  return round1((sessionSignals ?? []).reduce((max, sig) => {
    const type = String(sig?.activityType ?? "").toLowerCase();
    const isRun = type.includes("run") || type.includes("trail") || type.includes("hike");
    return isRun ? Math.max(max, num(sig.distanceKm, 0)) : max;
  }, 0));
}

function isBeginnerAthlete(athlete) {
  const level = String(athlete?.experience?.level ?? "").toLowerCase();
  const trainingAge = num(athlete?.experience?.trainingAge, 0);
  const ultraCount = num(athlete?.experience?.ultraCount, 0);
  return level.includes("beginner") || (trainingAge > 0 && trainingAge < 1.5 && ultraCount === 0);
}

function chooseLoadBaselineKm({ lastWeekKm, weeklyAvgKm, trendKm, sessionAvgKm, athlete }) {
  const fallback = defaultWeeklyKm(athlete);
  const rollingPrimary = Math.max(num(weeklyAvgKm, 0), num(sessionAvgKm, 0), num(trendKm, 0));
  if (rollingPrimary > 0) {
    const floor = Math.max(fallback, rollingPrimary * 0.85);
    const ceiling = Math.max(rollingPrimary * 1.10, num(lastWeekKm, 0) * 1.25, fallback);
    return round1(clamp(rollingPrimary, floor, ceiling));
  }

  const candidates = [lastWeekKm].filter(v => num(v, 0) > 0);
  if (!candidates.length) return fallback;
  const maxObserved = Math.max(...candidates);
  const last = num(lastWeekKm, 0) || maxObserved;
  const jumpCap = last * 1.25;
  return round1(Math.min(Math.max(maxObserved, fallback), jumpCap));
}

function getWeeklyHistoryBaseline(weeklySignals = [], targetWeekId = null) {
  const rows = (weeklySignals ?? [])
    .filter(week => week?.weekId && week.weekId !== targetWeekId)
    .map(week => ({
      weekId: String(week.weekId),
      km: num(week.totalDistance ?? week.weeklyKm, 0),
      vertM: num(week.totalVertical ?? week.verticalGain, 0),
    }))
    .filter(row => row.km > 0)
    .sort((a, b) => b.weekId.localeCompare(a.weekId))
    .slice(0, 4);
  if (!rows.length) return { avgKm: 0, avgVertM: 0, weeksAnalysed: 0 };
  return {
    avgKm: round1(rows.reduce((sum, row) => sum + row.km, 0) / rows.length),
    avgVertM: Math.round(rows.reduce((sum, row) => sum + row.vertM, 0) / rows.length),
    weeksAnalysed: rows.length,
  };
}

function chooseWeeklyTargetFromMacro(tacticalTargetKm, macroWeek, riskLevel) {
  const planned = num(macroWeek?.plannedKm, 0);
  if (planned <= 0) return tacticalTargetKm;
  if (riskLevel === "high") return round1(Math.min(tacticalTargetKm, planned * 0.88));
  if (riskLevel === "moderate") return round1(clamp(planned, tacticalTargetKm * 0.92, tacticalTargetKm * 1.06));
  return round1(clamp(planned, tacticalTargetKm * 0.90, tacticalTargetKm * 1.12));
}

function chooseWeeklyVertFromMacro(tacticalVertM, macroWeek, riskLevel) {
  const planned = num(macroWeek?.plannedVertM, 0);
  if (planned <= 0) return tacticalVertM;
  if (riskLevel === "high") return Math.round(Math.min(tacticalVertM, planned * 0.85));
  if (riskLevel === "moderate") return Math.round(clamp(planned, tacticalVertM * 0.85, tacticalVertM * 1.45));
  return Math.round(clamp(planned, tacticalVertM * 0.80, tacticalVertM * 1.80));
}

function getSessionWeeklyBaseline(sessionSignals = [], targetWeekId = null) {
  const targetMonday = targetWeekId ? getWeekMonday(targetWeekId) : null;
  const weeks = new Map();
  for (const sig of sessionSignals ?? []) {
    const d = sigToDate(sig);
    if (!d) continue;
    if (targetMonday && d >= targetMonday) continue;
    const monday = dateWeekMonday(d);
    const key = isoDate(monday);
    const prev = weeks.get(key) ?? { km: 0, vertM: 0 };
    prev.km += num(sig.distanceKm, 0);
    prev.vertM += num(sig.elevationGainM, 0);
    weeks.set(key, prev);
  }
  const rows = [...weeks.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 4)
    .map(([, row]) => row)
    .filter(row => row.km > 0);
  if (!rows.length) return { avgKm: 0, avgVertM: 0, weeksAnalysed: 0 };
  return {
    avgKm: round1(rows.reduce((sum, row) => sum + row.km, 0) / rows.length),
    avgVertM: Math.round(rows.reduce((sum, row) => sum + row.vertM, 0) / rows.length),
    weeksAnalysed: rows.length,
  };
}

function dateWeekMonday(date) {
  const d = new Date(date);
  const day = d.getDay() || 7;
  d.setDate(d.getDate() - (day - 1));
  d.setHours(0, 0, 0, 0);
  return d;
}

function defaultWeeklyKm(athlete) {
  const level = String(athlete?.experience?.level ?? "").toLowerCase();
  if (level.includes("advanced") || level.includes("elite")) return 55;
  if (level.includes("intermediate")) return 38;
  return 24;
}

function normalizePlanningBlock(block, lastWeekKm, authoritative = false) {
  if (!authoritative && block === "Recovery" && lastWeekKm >= 30) return "Base";
  return block ?? "Base";
}

function normalizeLongRunDay(day) {
  return DAY_KEYS.includes(day) ? day : "sat";
}

function normalizeCoachPreferences(preferences) {
  const raw = preferences?.planCalibration ?? preferences ?? {};
  return {
    volumeToleranceBias: clamp(num(raw.volumeToleranceBias, 0), -0.10, 0.10),
    intensityToleranceBias: clamp(num(raw.intensityToleranceBias, 0), -0.12, 0.08),
    longRunToleranceBias: clamp(num(raw.longRunToleranceBias, 0), -0.05, 0.08),
    verticalToleranceBias: clamp(num(raw.verticalToleranceBias, 0), -0.08, 0.08),
    feedbackCount: Math.max(0, Math.round(num(raw.feedbackCount, 0))),
    lastFeedbackReason: String(raw.lastFeedbackReason ?? ""),
  };
}

function hasPositivePlanReviewFeedback(calibration = {}) {
  const reason = String(calibration.lastFeedbackReason ?? "");
  return calibration.volumeToleranceBias > 0.06 ||
    calibration.longRunToleranceBias > 0.04 ||
    reason.includes("too_easy") ||
    reason.includes("prefer_longer_long_run") ||
    reason.includes("need_more_vert");
}

function hasExplicitPositivePlanReviewFeedback(calibration = {}) {
  const reason = String(calibration.lastFeedbackReason ?? "");
  return reason.includes("too_easy") ||
    reason.includes("prefer_longer_long_run") ||
    reason.includes("need_more_vert");
}

function normalizePlanningContext(context) {
  const raw = context && typeof context === "object" ? context : {};
  const unavailableDays = Array.isArray(raw.unavailableDays)
    ? [...new Set(raw.unavailableDays.filter(day => DAY_KEYS.includes(day)))]
    : [];
  return {
    preferredLongRunDay: DAY_KEYS.includes(raw.preferredLongRunDay) ? raw.preferredLongRunDay : null,
    unavailableDays,
    preferredSessionCount: Number.isFinite(Number(raw.preferredSessionCount))
      ? clamp(Math.round(Number(raw.preferredSessionCount)), 2, 7)
      : null,
    maxWeekdayDurationMin: Number.isFinite(Number(raw.maxWeekdayDurationMin))
      ? clamp(Math.round(Number(raw.maxWeekdayDurationMin)), 20, 240)
      : null,
    maxWeekendDurationMin: Number.isFinite(Number(raw.maxWeekendDurationMin))
      ? clamp(Math.round(Number(raw.maxWeekendDurationMin)), 30, 600)
      : null,
    terrainAccess: ["hills", "treadmill", "flat_only", "mixed"].includes(raw.terrainAccess) ? raw.terrainAccess : null,
    strengthAccess: ["gym", "home", "none"].includes(raw.strengthAccess) ? raw.strengthAccess : null,
    currentPainOrIllness: typeof raw.currentPainOrIllness === "string" && raw.currentPainOrIllness.trim()
      ? raw.currentPainOrIllness.trim().slice(0, 240)
      : null,
    goalNote: typeof raw.goalNote === "string" && raw.goalNote.trim() ? raw.goalNote.trim().slice(0, 240) : null,
  };
}

function executionAdjustmentBias(executionAssessment) {
  const summary = executionAssessment?.summary;
  if (!summary) return { volume: 0, vertical: 0 };
  if (summary.underCapacity) return { volume: -0.04, vertical: -0.03 };
  if (summary.capacityEvidence && (summary.overCompletedCount > 0 || summary.compensatedCount > 0)) {
    return { volume: 0.03, vertical: 0.02 };
  }
  if (summary.capacityEvidence) return { volume: 0.01, vertical: 0.01 };
  if (summary.availabilityMiss) return { volume: 0, vertical: 0 };
  return { volume: 0, vertical: 0 };
}

function buildSupportPrescription({
  block,
  riskLevel,
  supportLoad,
  coreSupport,
  crossTrainSupport,
  strengthDurationMin,
  coreDurationMin,
  crossTrainDurationMin,
  currentPainOrIllness,
  executionAssessment,
}) {
  const phase = BLOCK_RULES[block] ? block : "Base";
  const highSupportLoad = supportLoad >= 75 || strengthDurationMin >= 100 || crossTrainDurationMin >= 150;
  const moderateSupportLoad = supportLoad >= 55;
  const coreMissing = coreDurationMin < 20 || coreSupport < 45;
  const coreEstablished = coreDurationMin >= 45 || coreSupport >= 70;
  const crossEstablished = crossTrainDurationMin >= 75 || crossTrainSupport >= 65;
  const execution = executionAssessment?.summary?.support ?? null;
  const completedPlannedSupport = num(execution?.completedCount, 0) > 0;
  const missedPlannedSupport = num(execution?.missedCount, 0) > 0 && !completedPlannedSupport;
  const effectiveCoreEstablished = coreEstablished || completedPlannedSupport;
  const painGuardrail = Boolean(currentPainOrIllness);

  let includeCore = false;
  let includeCrosstrain = false;
  let prescribedCoreDurationMin = 0;
  let prescribedCrosstrainDurationMin = 0;
  let reason = "phase_does_not_require_support";

  if (painGuardrail) {
    reason = "pain_or_illness_blocks_prescriptive_support";
  } else if (highSupportLoad) {
    reason = "high_support_load_blocks_additional_support";
  } else if (riskLevel === "high" && !moderateSupportLoad) {
    includeCrosstrain = true;
    prescribedCrosstrainDurationMin = 30;
    reason = "high_run_risk_low_impact_substitution";
  } else if (phase === "Recovery") {
    includeCrosstrain = !crossEstablished && !moderateSupportLoad;
    prescribedCrosstrainDurationMin = includeCrosstrain ? 35 : 0;
    reason = includeCrosstrain ? "recovery_low_impact_aerobic" : "recovery_support_already_sufficient";
  } else if (phase === "Base" || phase === "Build") {
    includeCore = !effectiveCoreEstablished || missedPlannedSupport;
    prescribedCoreDurationMin = includeCore
      ? coreMissing ? (phase === "Base" ? 40 : 35) : 25
      : 0;
    reason = includeCore ? (coreMissing ? "core_deficit" : "core_maintenance") : "core_support_already_sufficient";
  } else if (phase === "Peak") {
    includeCore = coreMissing && !moderateSupportLoad;
    prescribedCoreDurationMin = includeCore ? 20 : 0;
    reason = includeCore ? "peak_core_maintenance" : "peak_prioritizes_run_specificity";
  }

  return {
    includeCore,
    includeCrosstrain,
    coreDurationMin: prescribedCoreDurationMin,
    crosstrainDurationMin: prescribedCrosstrainDurationMin,
    reason,
    evidence: {
      phase,
      supportLoad,
      coreSupport,
      crossTrainSupport,
      previousStrengthDurationMin: Math.round(strengthDurationMin),
      previousCoreDurationMin: Math.round(coreDurationMin),
      previousCrossTrainDurationMin: Math.round(crossTrainDurationMin),
      completedPlannedSupport,
      missedPlannedSupport,
      highSupportLoad,
    },
  };
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function round1(v) {
  return Math.round(num(v, 0) * 10) / 10;
}

function num(v, fb = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fb;
}

export function getWeekMonday(weekId) {
  const [yearStr, wStr] = weekId.split("-W");
  const year  = parseInt(yearStr);
  const week  = parseInt(wStr);
  const jan4  = new Date(year, 0, 4);
  const dow   = jan4.getDay() || 7;
  const mon   = new Date(jan4);
  mon.setDate(jan4.getDate() - (dow - 1) + (week - 1) * 7);
  mon.setHours(0, 0, 0, 0);
  return mon;
}

function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function sigToDate(sig) {
  const f = sig.date;
  if (!f) return null;
  if (f?.toDate) return f.toDate();
  if (f instanceof Date) return f;
  const d = new Date(f);
  return isNaN(d) ? null : d;
}

function buildWorkoutFulfillment(item, compatibleActuals = []) {
  const signals = [...compatibleActuals].sort((a, b) => matchQuality(b, item) - matchQuality(a, item));
  const distanceKm = round1(signals.reduce((sum, sig) => sum + num(sig.distanceKm, 0), 0));
  const elevationGainM = Math.round(signals.reduce((sum, sig) => sum + num(sig.elevationGainM, 0), 0));
  const durationSec = Math.round(signals.reduce((sum, sig) => sum + num(sig.durationSec ?? sig.movingTimeSec, 0), 0));
  const movingTimeSec = Math.round(signals.reduce((sum, sig) => sum + num(sig.movingTimeSec ?? sig.durationSec, 0), 0));
  const hasElevationData = signals.some(sig => sig.elevationGainM != null || sig.totalElevationGain != null);
  return {
    signals,
    distanceKm,
    elevationGainM,
    durationSec,
    movingTimeSec,
    durationMin: Math.round(durationSec / 60),
    hasElevationData,
  };
}

function classifyFulfillmentStatus(item, fulfillment, distanceDeviation) {
  if (item.targetKm === 0) {
    const durationRatio = fulfillment.durationMin / Math.max(num(item.targetDurationMin, 0), 1);
    return durationRatio >= 0.75 ? (durationRatio > 1.25 ? "over" : "done") : "short";
  }

  const distanceShort = distanceDeviation !== null && distanceDeviation < -20;
  const distanceOver = distanceDeviation !== null && distanceDeviation > 20;
  const targetVertM = num(item.targetVertM, 0);
  const shouldEvaluateVert = targetVertM > 0 && fulfillment.hasElevationData;
  const vertRatio = shouldEvaluateVert ? fulfillment.elevationGainM / Math.max(targetVertM, 1) : null;
  const vertShort = vertRatio !== null && vertRatio < 0.8;
  const vertOver = vertRatio !== null && vertRatio > 1.2;

  if (distanceShort || vertShort) return "short";
  if (distanceOver || vertOver) return "over";
  return "done";
}

function typeScore(activityType, planType) {
  const raw = String(activityType ?? "").toLowerCase();
  return (TYPE_COMPAT[planType] ?? []).some(type => String(type).toLowerCase() === raw) ? 10 : 0;
}

export function dedupeSessionSignals(sessionSignals = []) {
  const seen = new Set();
  const unique = [];
  for (const signal of sessionSignals ?? []) {
    const keys = sessionSignalIdentities(signal);
    if (keys.some(key => seen.has(key))) continue;
    keys.forEach(key => seen.add(key));
    unique.push(signal);
  }
  return unique;
}

function sessionSignalIdentities(signal) {
  const sourceId = signal?.derivedFromId ?? signal?.activityId ?? signal?.providerActivityId ?? null;
  const date = sigToDate(signal);
  const timestamp = date && !isNaN(date) ? date.getTime() : String(signal?.date ?? "");
  const metricKey = [
    "metrics",
    timestamp,
    String(signal?.activityType ?? "").toLowerCase(),
    round1(num(signal?.distanceKm, 0)),
    Math.round(num(signal?.durationSec, 0)),
    Math.round(num(signal?.elevationGainM, 0)),
    Math.round(num(signal?.avgHr, 0)),
    Array.isArray(signal?.strengthFocus) ? [...signal.strengthFocus].sort().join("+") : "",
  ].join(":");
  return sourceId ? [`source:${sourceId}`, metricKey] : [metricKey];
}

function matchQuality(signal, item) {
  const distanceScore = num(signal.distanceKm, 0) * 0.01;
  const durationMin = num(signal.durationSec, 0) / 60;
  const durationTarget = Math.max(num(item.targetDurationMin, 0), 1);
  const durationScore = Math.min(durationMin / durationTarget, 2);
  return typeScore(signal.activityType, item.type) + durationScore + distanceScore;
}

function stripMatchId(signal) {
  const { _matchId, ...rest } = signal;
  return rest;
}

function normalizeWorkoutId(value, day, type, index) {
  const raw = String(value ?? "").trim();
  return raw || `${validateDay(day)}_${validateType(type)}_${index}`;
}

function withWorkoutIds(items = []) {
  return items.map((item, index) => ({
    ...item,
    workoutId: normalizeWorkoutId(item.workoutId, item.day, item.type, index),
  }));
}

function workoutTypeKey(item) {
  return `${item.day}:${item.type}`;
}

function sortPlanItems(items = []) {
  const typeOrder = { easy: 0, long: 0, tempo: 0, interval: 0, strength: 1, crosstrain: 2, rest: 3 };
  const normalized = withWorkoutIds(items);
  const activeDays = new Set(normalized.filter(item => item.type !== "rest").map(item => item.day));
  return normalized
    .filter(item => item.type !== "rest" || !activeDays.has(item.day))
    .sort((a, b) =>
    DAY_INDEX[a.day] - DAY_INDEX[b.day] ||
    (typeOrder[a.type] ?? 9) - (typeOrder[b.type] ?? 9)
    );
}

function validateDay(v)       { return DAY_KEYS.includes(v) ? v : "mon"; }
function validateType(v)      { return VALID_TYPES.includes(v) ? v : "easy"; }
function validateIntensity(v) { return VALID_INTENSITY.includes(v) ? v : "low"; }
function toNum(v, fb)         { const n = parseFloat(v); return isNaN(n) ? fb : n; }

function deriveWeekTargets(planItems) {
  const longRuns = planItems
    .filter(i => i.type === "long")
    .sort((a, b) => DAY_INDEX[a.day] - DAY_INDEX[b.day]);
  const displayLongRun = longRuns[longRuns.length - 1] ?? null;
  return {
    totalKm:      Math.round(planItems.reduce((s, i) => s + (i.targetKm ?? 0), 0) * 10) / 10,
    totalVertM:   Math.round(planItems.reduce((s, i) => s + (i.targetVertM ?? 0), 0)),
    sessionCount: planItems.filter(i => i.type !== "rest").length,
    longRunKm:    displayLongRun?.targetKm ?? 0,
  };
}

function emptyAdherence(planItems) {
  const canonicalItems = sortPlanItems(planItems ?? []);
  return {
    dayResults:  canonicalItems.map(i => ({
      ...i, actuals: [], actualKm: null,
      status: i.type === "rest" ? "rest" : "no_data",
      deviation: null,
    })),
    weekSummary: {
      adherencePct: 0, completedCount: 0,
      plannedActiveCount: 0, missedCount: 0, totalActualKm: 0,
    },
  };
}

export function getLastActivePlanDay(planItems) {
  if (!planItems?.length) return null;
  const activeItems = planItems
    .filter(item => item.type !== "rest")
    .sort((a, b) => DAY_INDEX[a.day] - DAY_INDEX[b.day]);
  return activeItems[activeItems.length - 1]?.day ?? null;
}

export function isPlanFinalWorkoutCompleted(planItems, weekId, sessionSignals) {
  const lastDay = getLastActivePlanDay(planItems);
  if (!lastDay) return true;
  const adherence = matchPlanToActuals(planItems, weekId, sessionSignals);
  const finalWorkouts = adherence.dayResults.filter(d => d.day === lastDay && d.type !== "rest");
  return finalWorkouts.length > 0 && finalWorkouts.every(result =>
    ["done", "over", "short"].includes(result?.status)
  );
}
