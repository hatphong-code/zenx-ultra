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
    let status;
    if (item.targetKm === 0) {
      status = "done";
    } else if (deviation !== null && deviation < -20) {
      status = "short";   // did less than 80% of target
    } else if (deviation !== null && deviation > 20) {
      status = "over";    // exceeded by >20% (flag, not failure)
      completedCount++;
    } else {
      status = "done";
      completedCount++;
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
  return ["done", "over"].includes(result?.status);
}
