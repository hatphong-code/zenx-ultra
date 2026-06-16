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
  long:       ["TrailRun", "Run", "Hike"],
  easy:       ["Run", "TrailRun", "Walk", "Hike"],
  tempo:      ["Run", "TrailRun"],
  interval:   ["Run", "TrailRun"],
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

    const planItems = raw.planItems.map(item => ({
      day:              validateDay(item.day),
      type:             validateType(item.type),
      targetKm:         toNum(item.targetKm, 0),
      targetDurationMin: toNum(item.targetDurationMin, 0),
      targetVertM:      toNum(item.targetVertM, 0),
      intensity:        validateIntensity(item.intensity),
      note:             String(item.note ?? "").slice(0, 200),
    }));

    // Ensure we have all 7 days (pad missing ones as rest)
    const present = new Set(planItems.map(i => i.day));
    for (const day of DAY_KEYS) {
      if (!present.has(day)) {
        planItems.push({ day, type: "rest", targetKm: 0, targetDurationMin: 0, targetVertM: 0, intensity: "none", note: "" });
      }
    }
    // Sort mon→sun
    planItems.sort((a, b) => DAY_INDEX[a.day] - DAY_INDEX[b.day]);

    const weekTargets = raw.weekTargets
      ? {
          totalKm:      toNum(raw.weekTargets.totalKm, 0),
          totalVertM:   toNum(raw.weekTargets.totalVertM, 0),
          sessionCount: toNum(raw.weekTargets.sessionCount, 0),
          longRunKm:    toNum(raw.weekTargets.longRunKm, 0),
        }
      : deriveWeekTargets(planItems);

    return { planItems, weekTargets };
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
  blockResult = null,
  targetWeekId = null,
  sessionSignals = [],
} = {}) {
  const features = weekly?._features ?? {};
  const athleteFeatures = athlete?._features ?? {};
  const block = blockResult?.currentBlock ?? "Base";
  const rule = BLOCK_RULES[block] ?? BLOCK_RULES.Base;

  const lastWeekKm = round1(num(weekly?.totalDistance ?? weekly?.weeklyKm, 0));
  const lastWeekVertM = Math.round(num(weekly?.totalVertical ?? weekly?.verticalGain, 0));
  const readiness = clamp(num(features.overallWeeklyReadiness ?? weekly?.overallWeeklyReadiness, 50), 0, 100);
  const loadDensity = clamp(num(features.weeklyLoadDensity ?? weekly?.weeklyLoadDensity, 50), 0, 100);
  const longRunReadiness = clamp(num(features.longRunReadinessScore ?? weekly?.longRunReadinessScore, 50), 0, 100);
  const injuryRisk = clamp(num(athleteFeatures.injuryRiskSensitivity, 35), 0, 100);
  const adaptation = clamp(num(athleteFeatures.adaptationCapacityScore, 50), 0, 100);
  const fatigueTolerance = clamp(num(athleteFeatures.fatigueTolerance, 50), 0, 100);

  const riskFlags = [];
  if (readiness < 35) riskFlags.push("readiness_below_35");
  if (injuryRisk >= 70) riskFlags.push("high_injury_risk");
  if (loadDensity >= 75) riskFlags.push("high_load_density");
  if (longRunReadiness < 35) riskFlags.push("low_long_run_readiness");

  const criticalReadiness =
    readiness < 25 ||
    (readiness < 35 && (loadDensity >= 75 || longRunReadiness < 35));
  const riskLevel = riskFlags.includes("high_injury_risk") || criticalReadiness
    ? "high"
    : riskFlags.length > 0
    ? "moderate"
    : "normal";

  const maxIncrease = riskLevel === "high"
    ? -0.25
    : riskLevel === "moderate"
    ? adaptation >= 75 && fatigueTolerance >= 65 && injuryRisk < 50 ? -0.10 : -0.15
    : adaptation >= 75 && fatigueTolerance >= 65
    ? 0.12
    : 0.08;
  const minDelta = riskLevel === "high" ? -0.45 : riskLevel === "moderate" ? -0.15 : -0.10;
  const volumeDelta = clamp(rule.volumeDelta, minDelta, maxIncrease);
  const baselineKm = lastWeekKm > 0 ? lastWeekKm : defaultWeeklyKm(athlete);
  const targetKm = round1(Math.max(12, baselineKm * (1 + volumeDelta)));
  const targetVertM = Math.round(lastWeekVertM > 0 ? lastWeekVertM * (1 + volumeDelta) : targetKm * 18);

  const activeSessionCount = riskLevel === "high"
    ? 4
    : block === "Build" || block === "Peak"
    ? 6
    : 5;
  const longRunShare = riskLevel === "high"
    ? Math.min(rule.longRunShare, 0.25)
    : longRunReadiness < 45
    ? Math.min(rule.longRunShare, 0.28)
    : rule.longRunShare;
  const longRunKm = round1(Math.max(6, targetKm * longRunShare));
  const qualityType = riskLevel === "normal" ? rule.quality : "none";

  const lockedItems = buildLockedActualItems(sessionSignals, targetWeekId);
  const planItems = fitPlanAroundLockedItems(distributePlanItems({
    targetKm,
    targetVertM,
    longRunKm,
    activeSessionCount,
    qualityType,
    includeStrength: rule.strength && riskLevel !== "high",
    includeCrosstrain: rule.crosstrain || riskLevel === "high",
    riskLevel,
    block,
  }), lockedItems, targetKm, targetVertM);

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
      readiness,
      loadDensity,
      longRunReadiness,
      injuryRisk,
      adaptation,
      fatigueTolerance,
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

  const monday = getWeekMonday(weekId);

  // Build date → signals[] map
  const sigMap = {};
  for (const sig of sessionSignals) {
    const d = sigToDate(sig);
    if (!d) continue;
    const k = isoDate(d);
    (sigMap[k] = sigMap[k] ?? []).push(sig);
  }

  let completedCount     = 0;
  let plannedActiveCount = 0;

  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);

  const dayResults = planItems.map(item => {
    const offset  = DAY_INDEX[item.day] ?? 0;
    const dayDate = new Date(monday);
    dayDate.setDate(monday.getDate() + offset);
    const key     = isoDate(dayDate);
    const actuals = sigMap[key] ?? [];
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

    if (!actuals.length) {
      const isToday  = dayDate.getTime() === todayMidnight.getTime();
      const status   = isFuture ? "upcoming" : isToday ? "today" : "missed";
      return { ...item, actuals, status, deviation: null, actualKm: null };
    }

    // Best match: prefer type-compatible activity, break ties by distance
    const best = actuals.reduce((a, b) =>
      (typeScore(b.activityType, item.type) + (b.distanceKm ?? 0) * 0.01) >
      (typeScore(a.activityType, item.type) + (a.distanceKm ?? 0) * 0.01) ? b : a
    );

    const actualKm  = best.distanceKm ?? 0;
    const deviation = item.targetKm > 0
      ? Math.round(((actualKm - item.targetKm) / item.targetKm) * 100)
      : null;

    // Completion threshold: ±20% on km target; or just "done" if no km target
    completedCount++;
    let status;
    if (item.targetKm === 0) {
      status = "done";
    } else if (deviation !== null && deviation < -20) {
      status = "short";   // did less than 80% of target
    } else if (deviation !== null && deviation > 20) {
      status = "over";    // exceeded by >20% (flag, not failure)
    } else {
      status = "done";
    }

    return { ...item, actuals: [best], status, deviation, actualKm };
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
  activeSessionCount,
  qualityType,
  includeStrength,
  includeCrosstrain,
  riskLevel,
  block,
}) {
  const runDays = activeSessionCount >= 6
    ? ["tue", "wed", "thu", "fri", "sat", "sun"]
    : ["tue", "wed", "fri", "sat", "sun"];
  const strengthDay = includeStrength ? "wed" : null;
  const crosstrainDay = includeCrosstrain ? "fri" : null;
  const qualityDay = qualityType === "none" ? null : "thu";
  const easyRunDays = runDays.filter(day =>
    day !== "sat" && day !== qualityDay && day !== strengthDay && day !== crosstrainDay
  );
  const nonRunKm = Math.max(0, targetKm - longRunKm);
  const qualityKm = qualityDay ? round1(Math.max(6, targetKm * 0.16)) : 0;
  const easyBudget = Math.max(0, nonRunKm - qualityKm);
  const easyKm = easyRunDays.length ? round1(easyBudget / easyRunDays.length) : 0;
  const vertPerKm = targetKm > 0 ? targetVertM / targetKm : 18;

  return DAY_KEYS.map(day => {
    if (day === "mon") {
      return planItem(day, "rest", 0, 0, 0, "none", "Full rest or mobility. Protect freshness before loading.");
    }
    if (day === strengthDay) {
      return planItem(day, "strength", 0, 40, 0, "moderate", "Strength: hips, calves, posterior chain, trunk stability.");
    }
    if (day === crosstrainDay) {
      return planItem(day, "crosstrain", 0, 35, 0, "low", "Low-impact aerobic cross-train. Keep it conversational.");
    }
    if (day === "sat") {
      return planItem(day, "long", longRunKm, durationFor(longRunKm, "long"), Math.round(longRunKm * vertPerKm), "low", longNote(riskLevel, block));
    }
    if (day === qualityDay) {
      const type = qualityType === "sharpen" ? "interval" : "tempo";
      return planItem(day, type, qualityKm, durationFor(qualityKm, type), Math.round(qualityKm * vertPerKm), "moderate", qualityNote(type));
    }
    if (runDays.includes(day)) {
      return planItem(day, "easy", easyKm, durationFor(easyKm, "easy"), Math.round(easyKm * vertPerKm), "low", "Easy aerobic run. Keep HR controlled and finish fresh.");
    }
    return planItem(day, "rest", 0, 0, 0, "none", "Rest or short mobility only.");
  });
}

function buildLockedActualItems(sessionSignals = [], weekId = null) {
  if (!weekId || !sessionSignals?.length) return [];
  const monday = getWeekMonday(weekId);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  const byDay = new Map();
  for (const sig of sessionSignals) {
    const d = sigToDate(sig);
    if (!d || d < monday || d > sunday) continue;
    const day = DAY_KEYS[d.getDay() === 0 ? 6 : d.getDay() - 1];
    const prev = byDay.get(day) ?? [];
    prev.push(sig);
    byDay.set(day, prev);
  }

  return [...byDay.entries()].map(([day, signals]) => {
    const best = signals.reduce((a, b) => (num(b.distanceKm, 0) > num(a.distanceKm, 0) ? b : a), signals[0]);
    const totalKm = round1(signals.reduce((sum, sig) => sum + num(sig.distanceKm, 0), 0));
    const totalVert = Math.round(signals.reduce((sum, sig) => sum + num(sig.elevationGainM, 0), 0));
    const totalDurationMin = Math.round(signals.reduce((sum, sig) => sum + num(sig.durationSec, 0) / 60, 0));
    const type = inferPlanTypeFromSignal(best, totalKm);
    return planItem(
      day,
      type,
      type === "strength" || type === "crosstrain" ? 0 : totalKm,
      totalDurationMin,
      totalVert,
      type === "rest" ? "none" : type === "tempo" || type === "interval" ? "moderate" : "low",
      "Completed before plan generation; locked into this week's plan."
    );
  });
}

function fitPlanAroundLockedItems(planItems, lockedItems, targetKm, targetVertM) {
  if (!lockedItems.length) return planItems;
  const lockedByDay = new Map(lockedItems.map(item => [item.day, item]));
  const merged = planItems.map(item => lockedByDay.get(item.day) ?? item);
  const lockedKm = lockedItems.reduce((sum, item) => sum + num(item.targetKm, 0), 0);
  const unlockedRunItems = merged.filter(item => !lockedByDay.has(item.day) && num(item.targetKm, 0) > 0);
  const unlockedKm = unlockedRunItems.reduce((sum, item) => sum + num(item.targetKm, 0), 0);
  const remainingKm = Math.max(0, targetKm - lockedKm);
  const kmScale = unlockedKm > 0 ? remainingKm / unlockedKm : 1;

  const lockedVert = lockedItems.reduce((sum, item) => sum + num(item.targetVertM, 0), 0);
  const unlockedVert = unlockedRunItems.reduce((sum, item) => sum + num(item.targetVertM, 0), 0);
  const remainingVert = Math.max(0, targetVertM - lockedVert);
  const vertScale = unlockedVert > 0 ? remainingVert / unlockedVert : kmScale;

  return merged.map(item => {
    if (lockedByDay.has(item.day) || num(item.targetKm, 0) <= 0) return item;
    const targetKmScaled = round1(item.targetKm * kmScale);
    return {
      ...item,
      targetKm: targetKmScaled,
      targetDurationMin: Math.round(durationFor(targetKmScaled, item.type)),
      targetVertM: Math.round(item.targetVertM * vertScale),
    };
  });
}

function inferPlanTypeFromSignal(sig, totalKm) {
  const activityType = String(sig?.activityType ?? "").toLowerCase();
  if (activityType.includes("strength") || activityType.includes("weight")) return "strength";
  if (activityType.includes("cross") || activityType.includes("ride") || activityType.includes("swim") || activityType.includes("yoga")) return "crosstrain";
  if (totalKm >= 18) return "long";
  return "easy";
}

function planItem(day, type, targetKm, targetDurationMin, targetVertM, intensity, note) {
  return { day, type, targetKm: round1(targetKm), targetDurationMin: Math.round(targetDurationMin), targetVertM, intensity, note };
}

function durationFor(km, type) {
  const pace = type === "long" ? 7.5 : type === "tempo" || type === "interval" ? 6.2 : 6.8;
  return km > 0 ? km * pace : 0;
}

function qualityNote(type) {
  return type === "interval"
    ? "Short controlled pickups. Keep mechanics clean; stop before strain."
    : "Controlled tempo block. Moderate effort, no racing.";
}

function longNote(riskLevel, block) {
  if (riskLevel === "high") return "Reduced long run. Keep effort easy; cut short if soreness rises.";
  if (block === "Peak") return "Specific endurance validation. Stay aerobic and avoid late surges.";
  return "Long aerobic progression. Steady effort, fuel early.";
}

function defaultWeeklyKm(athlete) {
  const level = String(athlete?.experience?.level ?? "").toLowerCase();
  if (level.includes("advanced") || level.includes("elite")) return 55;
  if (level.includes("intermediate")) return 38;
  return 24;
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

function typeScore(activityType, planType) {
  return (TYPE_COMPAT[planType] ?? []).includes(activityType) ? 10 : 0;
}

function validateDay(v)       { return DAY_KEYS.includes(v) ? v : "mon"; }
function validateType(v)      { return VALID_TYPES.includes(v) ? v : "easy"; }
function validateIntensity(v) { return VALID_INTENSITY.includes(v) ? v : "low"; }
function toNum(v, fb)         { const n = parseFloat(v); return isNaN(n) ? fb : n; }

function deriveWeekTargets(planItems) {
  return {
    totalKm:      Math.round(planItems.reduce((s, i) => s + (i.targetKm ?? 0), 0) * 10) / 10,
    totalVertM:   Math.round(planItems.reduce((s, i) => s + (i.targetVertM ?? 0), 0)),
    sessionCount: planItems.filter(i => i.type !== "rest").length,
    longRunKm:    Math.max(0, ...planItems.filter(i => i.type === "long").map(i => i.targetKm ?? 0)),
  };
}

function emptyAdherence(planItems) {
  return {
    dayResults:  (planItems ?? []).map(i => ({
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
  const result = adherence.dayResults.find(d => d.day === lastDay);
  return ["done", "over", "short"].includes(result?.status);
}
