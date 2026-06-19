// ZenX Ultra - Execution Assessment Engine
// Distinguishes capacity from availability. A missed planned day is not treated
// as inability when the athlete completes or compensates the load nearby.

const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DAY_INDEX = Object.fromEntries(DAY_KEYS.map((d, i) => [d, i]));
const RUN_TYPES = ["run", "trailrun", "virtualrun", "hike", "walk"];
const SUPPORT_TYPES = ["strength", "weighttraining", "crosstraining", "ride", "swim", "yoga"];

export function assessPlanExecution({
  planItems = [],
  weekId = null,
  sessionSignals = [],
  lookaheadDays = 2,
} = {}) {
  if (!planItems?.length || !weekId) return emptyAssessment();
  const monday = getWeekMonday(weekId);
  const signalsByDate = groupSignalsByDate(sessionSignals);
  const plannedByDay = {};
  for (const item of planItems) (plannedByDay[item.day] = plannedByDay[item.day] ?? []).push(item);
  const dayResults = [];
  const usedSignalsByDate = {};

  for (const item of planItems) {
    const dayDate = addDays(monday, DAY_INDEX[item.day] ?? 0);
    const key = isoDate(dayDate);
    const used = usedSignalsByDate[key] ?? new Set();
    usedSignalsByDate[key] = used;
    const available = (signalsByDate[key] ?? []).filter((_, index) => !used.has(index));
    const sameDay = item.type === "rest"
      ? available
      : available.filter(signal => isCompatibleSignal(item.type, signal.activityType));
    const selected = selectBestSignals(item, sameDay);
    for (const signal of selected) {
      const index = (signalsByDate[key] ?? []).indexOf(signal);
      if (index >= 0) used.add(index);
    }
    const targetEffort = effortScore(item);
    const sameDayEffort = sumEffort(selected);
    const direct = classifyDirect(item, selected, targetEffort, sameDayEffort);
    const compensation = direct.completed
      ? null
      : findCompensation({
          item,
          dayDate,
          signalsByDate,
          plannedByDay,
          targetEffort,
          lookaheadDays,
        });

    const finalStatus = direct.completed
      ? direct.status
      : compensation
      ? "compensated"
      : direct.status;
    const reason = classifyReason({ item, direct, compensation, sameDay, targetEffort });

    dayResults.push({
      workoutId: item.workoutId ?? `${item.day}_${item.type}`,
      day: item.day,
      type: item.type,
      focus: item.focus ?? null,
      targetKm: round1(item.targetKm),
      targetVertM: Math.round(num(item.targetVertM, 0)),
      targetEffort: round1(targetEffort),
      sameDayEffort: round1(sameDayEffort),
      status: finalStatus,
      reason,
      completionRatio: round1((direct.completed ? sameDayEffort : (compensation?.coveredEffort ?? sameDayEffort)) / Math.max(targetEffort, 1)),
      actuals: selected.map(compactSignal),
      compensation,
    });
  }

  const active = dayResults.filter(d => d.type !== "rest");
  const completed = active.filter(d => ["completed_as_planned", "over_completed", "compensated"].includes(d.status));
  const over = active.filter(d => d.status === "over_completed");
  const under = active.filter(d => d.reason === "under_capacity");
  const availability = active.filter(d => d.reason === "availability_or_schedule");
  const compensated = active.filter(d => d.status === "compensated");
  const supportBonus = dayResults.filter(d => d.type === "rest" && d.sameDayEffort > 0);
  const support = active.filter(d => ["strength", "crosstrain"].includes(d.type));
  const completedSupport = support.filter(d => ["completed_as_planned", "over_completed", "compensated"].includes(d.status));
  const missedSupport = support.filter(d => ["missed", "short"].includes(d.status));

  const capacityEvidence = completed.length >= Math.max(1, Math.ceil(active.length * 0.75)) || over.length > 0 || compensated.length > 0;
  const availabilityMiss = availability.length > under.length && compensated.length + completed.length >= under.length;
  const underCapacity = under.length >= 2 && under.length > compensated.length;

  return {
    version: "execution_assessment_v1",
    weekId,
    dayResults,
    summary: {
      plannedActiveCount: active.length,
      completedOrCompensatedCount: completed.length,
      compensatedCount: compensated.length,
      overCompletedCount: over.length,
      underCapacityCount: under.length,
      availabilityMissCount: availability.length,
      supportBonusCount: supportBonus.length,
      support: {
        plannedCount: support.length,
        completedCount: completedSupport.length,
        missedCount: missedSupport.length,
        adherencePct: support.length ? Math.round((completedSupport.length / support.length) * 100) : 100,
      },
      executionScore: active.length ? Math.round((completed.length / active.length) * 100) : 100,
      capacityEvidence,
      availabilityMiss,
      underCapacity,
      recommendation: underCapacity
        ? "reduce_or_hold_load"
        : capacityEvidence && !underCapacity
        ? "hold_or_progress_load"
        : availabilityMiss
        ? "preserve_capacity_adjust_schedule"
        : "needs_more_data",
    },
  };
}

function classifyDirect(item, sameDay, targetEffort, sameDayEffort) {
  if (item.type === "rest") {
    return sameDayEffort > 0
      ? { completed: true, status: "over_completed" }
      : { completed: true, status: "rest" };
  }
  if (!sameDay.length) return { completed: false, status: "missed" };
  const ratio = sameDayEffort / Math.max(targetEffort, 1);
  if (ratio >= 1.2) return { completed: true, status: "over_completed" };
  if (ratio >= 0.8) return { completed: true, status: "completed_as_planned" };
  return { completed: false, status: "short" };
}

function findCompensation({ item, dayDate, signalsByDate, plannedByDay, targetEffort, lookaheadDays }) {
  if (item.type === "rest" || targetEffort <= 0) return null;
  let coveredEffort = 0;
  const days = [];
  for (let i = 1; i <= lookaheadDays; i++) {
    const d = addDays(dayDate, i);
    const key = isoDate(d);
    const dayKey = DAY_KEYS[(dayDate.getDay() + i + 6) % 7];
    const planned = plannedByDay[dayKey] ?? [];
    const signals = signalsByDate[key] ?? [];
    const compatibleSignals = signals.filter(signal => isCompatibleSignal(item.type, signal.activityType));
    if (!compatibleSignals.length) continue;
    const plannedEffort = planned
      .filter(plannedItem => plannedItem.type !== "rest" && sameWorkoutFamily(plannedItem.type, item.type))
      .reduce((sum, plannedItem) => sum + effortScore(plannedItem), 0);
    const actualEffort = sumEffort(compatibleSignals);
    const extraEffort = plannedEffort > 0
      ? Math.max(0, actualEffort - plannedEffort)
      : actualEffort;
    coveredEffort += extraEffort;
    days.push({ day: dayKey, date: key, extraEffort: round1(extraEffort), actuals: compatibleSignals.map(compactSignal) });
  }
  return coveredEffort >= targetEffort * 0.75
    ? { windowDays: lookaheadDays, coveredEffort: round1(coveredEffort), days }
    : null;
}

function classifyReason({ item, direct, compensation, sameDay, targetEffort }) {
  if (item.type === "rest") return sameDay.length ? "support_bonus" : "rest";
  if (direct.completed) return "capacity_confirmed";
  if (compensation) return "compensated_load";
  if (!sameDay.length) return "availability_or_schedule";
  const actualEffort = sumEffort(sameDay);
  if (actualEffort < targetEffort * 0.65) return "under_capacity";
  return "partial_completion";
}

function effortScore(itemOrSignal) {
  const km = num(itemOrSignal.targetKm ?? itemOrSignal.distanceKm, 0);
  const vert = num(itemOrSignal.targetVertM ?? itemOrSignal.elevationGainM, 0);
  const durationMin = num(itemOrSignal.targetDurationMin, 0) || num(itemOrSignal.durationSec, 0) / 60;
  const support = isSupport(itemOrSignal.activityType ?? itemOrSignal.type) ? durationMin / 10 : 0;
  return km + vert / 100 + support;
}

function sumEffort(signals) {
  return (signals ?? []).reduce((sum, sig) => sum + effortScore(sig), 0);
}

function groupSignalsByDate(signals = []) {
  const out = {};
  for (const sig of signals) {
    const d = sigToDate(sig);
    if (!d) continue;
    const key = isoDate(d);
    (out[key] = out[key] ?? []).push(sig);
  }
  return out;
}

function compactSignal(sig) {
  return {
    date: sigToDate(sig)?.toISOString?.().slice(0, 10) ?? null,
    activityType: sig.activityType ?? null,
    distanceKm: round1(sig.distanceKm),
    elevationGainM: Math.round(num(sig.elevationGainM, 0)),
    durationMin: Math.round(num(sig.durationSec, 0) / 60),
    avgHr: sig.avgHr ?? null,
  };
}

function isSupport(type) {
  const raw = String(type ?? "").toLowerCase();
  return SUPPORT_TYPES.some(t => raw.includes(t));
}

function isCompatibleSignal(planType, activityType) {
  const raw = String(activityType ?? "").toLowerCase();
  if (planType === "strength") return raw.includes("strength") || raw.includes("weight");
  if (planType === "crosstrain") {
    return raw.includes("cross") || raw.includes("ride") || raw.includes("swim") || raw.includes("yoga");
  }
  if (["easy", "long", "tempo", "interval"].includes(planType)) {
    return RUN_TYPES.some(type => raw.includes(type));
  }
  return true;
}

function sameWorkoutFamily(a, b) {
  if (a === b) return true;
  const runTypes = new Set(["easy", "long", "tempo", "interval"]);
  return runTypes.has(a) && runTypes.has(b);
}

function selectBestSignals(item, signals) {
  if (!signals.length) return [];
  if (item.type === "rest") return signals;
  return [signals.reduce((best, signal) =>
    effortScore(signal) > effortScore(best) ? signal : best
  )];
}

function sigToDate(sig) {
  const f = sig?.date;
  if (!f) return null;
  if (f?.toDate) return f.toDate();
  if (f instanceof Date) return f;
  const d = new Date(f);
  return isNaN(d) ? null : d;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function getWeekMonday(weekId) {
  const [yearStr, wStr] = String(weekId).split("-W");
  const year = parseInt(yearStr, 10);
  const week = parseInt(wStr, 10);
  const jan4 = new Date(year, 0, 4);
  const dow = jan4.getDay() || 7;
  const mon = new Date(jan4);
  mon.setDate(jan4.getDate() - (dow - 1) + (week - 1) * 7);
  mon.setHours(0, 0, 0, 0);
  return mon;
}

function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function emptyAssessment() {
  return {
    version: "execution_assessment_v1",
    weekId: null,
    dayResults: [],
    summary: {
      plannedActiveCount: 0,
      completedOrCompensatedCount: 0,
      compensatedCount: 0,
      overCompletedCount: 0,
      underCapacityCount: 0,
      availabilityMissCount: 0,
      supportBonusCount: 0,
      support: {
        plannedCount: 0,
        completedCount: 0,
        missedCount: 0,
        adherencePct: 100,
      },
      executionScore: 0,
      capacityEvidence: false,
      availabilityMiss: false,
      underCapacity: false,
      recommendation: "needs_more_data",
    },
  };
}

function round1(v) {
  return Math.round(num(v, 0) * 10) / 10;
}

function num(v, fb = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fb;
}
