// ZenX Ultra - Macro Plan Engine
// Pure deterministic layer for athlete level assessment and race-oriented
// multi-week training trajectories. No Firestore or UI imports.

import { getRacePlanningStatus } from "../domain/raceCampaign";

const LEVELS = ["beginner", "intermediate", "advanced", "elite"];

export function assessAthleteLevel({
  athlete = null,
  weeklySignals = [],
  sessionSignals = [],
  races = [],
  raceOutcomes = [],
} = {}) {
  const selfDeclaredLevel = normalizeLevel(athlete?.experience?.level);
  const completedRaces = normalizeCompletedRaces(races, raceOutcomes);
  const trainingStats = summarizeTrainingHistory(weeklySignals, sessionSignals);
  const raceScore = scoreRaceHistory(completedRaces);
  const trainingScore = scoreTrainingHistory(trainingStats);
  const declaredScore = selfDeclaredLevel ? levelIndex(selfDeclaredLevel) : null;

  const evidenceWeight = raceScore.weight + trainingScore.weight;
  const evidenceScore = evidenceWeight > 0
    ? ((raceScore.score * raceScore.weight) + (trainingScore.score * trainingScore.weight)) / evidenceWeight
    : declaredScore ?? 1;
  const inferredLevel = scoreToLevel(evidenceScore);
  const confidence = clamp(Math.round((evidenceWeight / 6) * 100), 15, 95);
  const planningScore = confidence >= 55
    ? evidenceScore
    : declaredScore == null
    ? evidenceScore
    : (evidenceScore * 0.55) + (declaredScore * 0.45);
  const planningLevel = scoreToLevel(planningScore);
  const mismatch = declaredScore == null
    ? "unknown"
    : Math.abs(Math.round(planningScore) - declaredScore) >= 1
    ? planningScore > declaredScore ? "under_declared" : "over_declared"
    : "aligned";

  return {
    version: "level_assessment_v1",
    selfDeclaredLevel: selfDeclaredLevel ?? "unknown",
    inferredLevel,
    planningLevel,
    confidence,
    mismatch,
    score: {
      race: round1(raceScore.score),
      training: round1(trainingScore.score),
      evidence: round1(evidenceScore),
      planning: round1(planningScore),
    },
    basis: {
      completedRaceCount: completedRaces.length,
      maxCompletedRaceKm: round1(Math.max(0, ...completedRaces.map(r => r.distanceKm))),
      maxCompletedRaceVertM: Math.max(0, ...completedRaces.map(r => r.verticalGainM)),
      dnfCount: completedRaces.filter(r => r.status === "dnf").length,
      avgWeeklyKm: trainingStats.avgWeeklyKm,
      peakWeeklyKm: trainingStats.peakWeeklyKm,
      avgWeeklyVertM: trainingStats.avgWeeklyVertM,
      peakLongRunKm: trainingStats.peakLongRunKm,
      weeksAnalysed: trainingStats.weeksAnalysed,
    },
    flags: buildLevelFlags(selfDeclaredLevel, planningLevel, confidence, completedRaces, trainingStats),
  };
}

export function buildMacroPlan({
  athlete = null,
  weeklySignals = [],
  sessionSignals = [],
  races = [],
  targetRace = null,
  levelAssessment = null,
  startWeekId = null,
  maxWeeks = 16,
} = {}) {
  const race = normalizeRaceTarget(targetRace ?? selectTargetRace(races));
  const start = startWeekId ?? getWeekId(new Date());
  const weeksToRace = race?.raceDate ? Math.max(1, Math.ceil((startOfDay(race.raceDate) - getWeekMonday(start)) / 604800000)) : maxWeeks;
  const totalWeeks = clamp(Math.min(maxWeeks, weeksToRace), 4, maxWeeks);
  const level = levelAssessment ?? assessAthleteLevel({ athlete, weeklySignals, sessionSignals, races });
  const trainingStats = summarizeTrainingHistory(weeklySignals, sessionSignals);
  const baselineKm = chooseMacroBaselineKm(trainingStats, level.planningLevel, athlete);
  const baselineVertM = chooseMacroBaselineVert(trainingStats, race, baselineKm);
  const raceDemand = computeRaceDemand(race);
  const peakTargets = computePeakTargets({ baselineKm, baselineVertM, race, level: level.planningLevel, totalWeeks });
  const preferredLongRunDay = normalizeLongRunDay(athlete?.trainingPreferences?.preferredLongRunDay);
  const weeks = buildMacroWeeks({
    startWeekId: start,
    totalWeeks,
    baselineKm,
    baselineVertM,
    peakKm: peakTargets.peakKm,
    peakVertM: peakTargets.peakVertM,
    race,
    preferredLongRunDay,
  });

  return {
    version: "macro_plan_v1",
    status: "active",
    startWeekId: start,
    targetRace: race,
    planningLevel: level.planningLevel,
    levelAssessment: level,
    horizon: {
      totalWeeks,
      weeksToRace,
      cappedToWeeks: maxWeeks,
    },
    strategy: {
      baselineKm,
      baselineVertM,
      peakWeeklyKm: peakTargets.peakKm,
      peakWeeklyVertM: peakTargets.peakVertM,
      raceDemand,
      preferredLongRunDay,
      principles: [
        "weekly_plan_is_tactical_slice",
        "race_specific_vertical_progression",
        "weekend_long_run_anchor",
        "recovery_every_fourth_week",
        "taper_before_race",
      ],
    },
    weeks,
  };
}

export function getMacroWeekForWeekId(macroPlan, weekId) {
  return macroPlan?.weeks?.find(w => w.weekId === weekId) ?? null;
}

export function recalibrateMacroPlan(macroPlan, { signals = [], note = "" } = {}) {
  if (!macroPlan?.weeks?.length) throw new Error("macroPlan with weeks is required");
  const selected = new Set((signals ?? []).filter(Boolean));
  const volumeFactor = clamp(
    1 + (selected.has("more_volume") ? 0.08 : 0) - (selected.has("less_volume") ? 0.08 : 0),
    0.88,
    1.12
  );
  const verticalFactor = clamp(
    1 + (selected.has("more_vert") ? 0.15 : 0) - (selected.has("less_vert") ? 0.12 : 0),
    0.82,
    1.20
  );
  const longRunFactor = clamp(
    1 + (selected.has("longer_long_runs") ? 0.10 : 0) - (selected.has("shorter_long_runs") ? 0.10 : 0),
    0.85,
    1.15
  );
  const sourceWeeks = macroPlan.weeks.map(week => ({ ...week }));
  const taperCount = selected.has("longer_taper") ? Math.min(3, Math.max(2, sourceWeeks.length >= 10 ? 2 : 1)) : null;
  const taperStart = taperCount ? sourceWeeks.length - taperCount : -1;

  const weeks = sourceWeeks.map((week, index) => {
    let phase = week.phase;
    let factor = 1;
    if (selected.has("more_recovery") && index > 0 && index < sourceWeeks.length - 2 && ((index + 1) % 3 === 0)) {
      phase = "Recovery";
      factor = 0.82;
    }
    if (taperCount && index >= taperStart) {
      phase = "Taper";
      const taperIndex = index - taperStart;
      factor = taperCount === 3 ? [0.78, 0.62, 0.45][taperIndex] : [0.68, 0.46][taperIndex];
    }
    const plannedKm = round1(num(week.plannedKm, 0) * volumeFactor * factor);
    const plannedVertM = Math.round(num(week.plannedVertM, 0) * verticalFactor * factor);
    const phaseLongShare = phase === "Taper" ? 0.27 : phase === "Recovery" ? 0.28 : phase === "Peak" ? 0.38 : 0.34;
    const longRunKm = round1(Math.min(plannedKm * 0.42, Math.max(plannedKm * phaseLongShare, num(week.longRunKm, 0) * longRunFactor * factor)));
    return {
      ...week,
      phase,
      block: phase,
      plannedKm,
      plannedVertM,
      longRunKm,
      longRunVertM: Math.round(num(week.longRunVertM, 0) * verticalFactor * factor),
      focus: macroFocus(phase, macroPlan.targetRace),
    };
  });

  const peakWeeklyKm = round1(Math.max(...weeks.map(week => num(week.plannedKm, 0))));
  const peakWeeklyVertM = Math.round(Math.max(...weeks.map(week => num(week.plannedVertM, 0))));
  return {
    ...macroPlan,
    version: "macro_plan_v2",
    revision: {
      signals: [...selected],
      note: String(note ?? "").slice(0, 500),
      revisedAt: new Date().toISOString(),
      parentVersion: macroPlan.version ?? "macro_plan_v1",
    },
    strategy: {
      ...(macroPlan.strategy ?? {}),
      peakWeeklyKm,
      peakWeeklyVertM,
    },
    weeks,
  };
}

function buildMacroWeeks({ startWeekId, totalWeeks, baselineKm, baselineVertM, peakKm, peakVertM, race, preferredLongRunDay }) {
  const weeks = [];
  const taperWeeks = totalWeeks >= 10 ? 2 : 1;
  const peakWeekIndex = Math.max(1, totalWeeks - taperWeeks - 1);
  for (let i = 0; i < totalWeeks; i++) {
    const weekNo = i + 1;
    const weekId = addWeeks(startWeekId, i);
    let phase = "Base";
    let factor;
    if (i >= totalWeeks - taperWeeks) {
      phase = "Taper";
      const taperStep = i - (totalWeeks - taperWeeks);
      factor = taperStep === 0 ? 0.72 : 0.48;
    } else if ((weekNo % 4) === 0 && i < peakWeekIndex) {
      phase = "Recovery";
      factor = 0.78;
    } else {
      const progress = peakWeekIndex <= 0 ? 1 : i / peakWeekIndex;
      phase = progress > 0.72 ? "Peak" : progress > 0.28 ? "Build" : "Base";
      factor = 1 + progress * ((peakKm / Math.max(baselineKm, 1)) - 1);
    }

    const plannedKm = round1(clamp(baselineKm * factor, baselineKm * 0.72, peakKm));
    const vertProgress = peakWeekIndex <= 0 ? 1 : Math.min(1, i / peakWeekIndex);
    const verticalSpecificity = race?.verticalGainM ? 0.78 + (vertProgress * 0.22) : 0.65;
    const plannedVertM = Math.round(clamp(
      baselineVertM * factor * verticalSpecificity,
      baselineVertM * 0.65,
      peakVertM
    ));
    const longRunShare = phase === "Taper" ? 0.28 : phase === "Recovery" ? 0.27 : phase === "Peak" ? 0.36 : 0.32;
    weeks.push({
      macroWeek: weekNo,
      weekId,
      phase,
      block: phase,
      plannedKm,
      plannedVertM,
      longRunKm: round1(plannedKm * longRunShare),
      longRunVertM: Math.round(plannedVertM * (phase === "Peak" ? 0.55 : 0.48)),
      preferredLongRunDay,
      focus: macroFocus(phase, race),
    });
  }
  return weeks;
}

function scoreRaceHistory(races) {
  if (!races.length) return { score: 1, weight: 0 };
  let best = 0;
  let finishCount = 0;
  let dnfCount = 0;
  for (const race of races) {
    const distance = race.distanceKm;
    const vert = race.verticalGainM;
    const effort = distance + vert / 100;
    const raceScore = effort >= 190 ? 3
      : effort >= 105 ? 2.55
      : effort >= 65 ? 2.1
      : effort >= 35 ? 1.45
      : 0.9;
    best = Math.max(best, raceScore);
    if (race.status === "completed") finishCount++;
    if (race.status === "dnf") dnfCount++;
  }
  const consistency = finishCount >= 5 ? 0.35 : finishCount >= 3 ? 0.22 : finishCount >= 1 ? 0.08 : 0;
  const dnfPenalty = dnfCount > finishCount ? 0.25 : dnfCount > 0 ? 0.08 : 0;
  return { score: clamp(best + consistency - dnfPenalty, 0, 3), weight: clamp(1 + races.length * 0.7, 1, 3) };
}

function scoreTrainingHistory(stats) {
  if (!stats.weeksAnalysed) return { score: 1, weight: 0 };
  const kmScore = stats.peakWeeklyKm >= 100 ? 3
    : stats.peakWeeklyKm >= 70 ? 2.45
    : stats.peakWeeklyKm >= 45 ? 1.75
    : stats.peakWeeklyKm >= 25 ? 1.05
    : 0.55;
  const vertScore = stats.peakWeeklyVertM >= 4500 ? 3
    : stats.peakWeeklyVertM >= 2500 ? 2.35
    : stats.peakWeeklyVertM >= 1000 ? 1.65
    : stats.peakWeeklyVertM >= 400 ? 1.0
    : 0.55;
  const longRunScore = stats.peakLongRunKm >= 38 ? 3
    : stats.peakLongRunKm >= 26 ? 2.35
    : stats.peakLongRunKm >= 16 ? 1.55
    : stats.peakLongRunKm >= 8 ? 0.9
    : 0.45;
  return {
    score: (kmScore * 0.45) + (vertScore * 0.3) + (longRunScore * 0.25),
    weight: clamp(stats.weeksAnalysed / 2, 0.5, 3),
  };
}

function summarizeTrainingHistory(weeklySignals = [], sessionSignals = []) {
  const weeks = (weeklySignals ?? [])
    .map(w => ({
      km: num(w.totalDistance ?? w.weeklyKm, 0),
      vertM: num(w.totalVertical ?? w.verticalGain, 0),
      longRunKm: num(w.longestRunKm, 0),
    }))
    .filter(w => w.km > 0);

  if (!weeks.length && sessionSignals?.length) {
    const byWeek = new Map();
    for (const sig of sessionSignals) {
      const d = sigToDate(sig);
      if (!d) continue;
      const weekId = getWeekId(d);
      const row = byWeek.get(weekId) ?? { km: 0, vertM: 0, longRunKm: 0 };
      const km = num(sig.distanceKm, 0);
      row.km += km;
      row.vertM += num(sig.elevationGainM, 0);
      row.longRunKm = Math.max(row.longRunKm, km);
      byWeek.set(weekId, row);
    }
    weeks.push(...byWeek.values());
  }

  const recent = weeks.slice(0, 12);
  const weeksAnalysed = recent.length;
  return {
    weeksAnalysed,
    avgWeeklyKm: round1(avg(recent.map(w => w.km))),
    peakWeeklyKm: round1(Math.max(0, ...recent.map(w => w.km))),
    avgWeeklyVertM: Math.round(avg(recent.map(w => w.vertM))),
    peakWeeklyVertM: Math.round(Math.max(0, ...recent.map(w => w.vertM))),
    peakLongRunKm: round1(Math.max(0, ...recent.map(w => w.longRunKm))),
  };
}

function normalizeCompletedRaces(races = [], outcomes = []) {
  const outcomeByRace = new Map((outcomes ?? []).map(o => [o.raceId ?? o.id, o]));
  return (races ?? [])
    .filter(r => ["completed", "dnf"].includes(r.status) || outcomeByRace.has(r.id))
    .map(r => {
      const out = outcomeByRace.get(r.id) ?? {};
      const snap = r._snapshot ?? {};
      const structure = r.structure ?? {};
      return {
        id: r.id,
        status: out.status ?? r.status,
        distanceKm: num(snap.distanceKm ?? structure.distanceKm ?? r.distanceKm, 0),
        verticalGainM: num(snap.elevationGain ?? structure.verticalGainM ?? r.verticalGainM, 0),
        officialFinishTime: out.officialFinishTime ?? r.officialFinishTime ?? null,
      };
    })
    .filter(r => r.distanceKm > 0 || r.verticalGainM > 0);
}

function chooseMacroBaselineKm(stats, planningLevel, athlete) {
  const observed = stats.avgWeeklyKm || stats.peakWeeklyKm * 0.8;
  const fallback = { beginner: 24, intermediate: 42, advanced: 62, elite: 85 }[planningLevel] ?? 38;
  if (!observed) return fallback;
  return round1(clamp(Math.max(observed, fallback * 0.75), fallback * 0.65, Math.max(fallback * 1.25, stats.peakWeeklyKm * 0.92)));
}

function chooseMacroBaselineVert(stats, race, baselineKm) {
  const observed = stats.avgWeeklyVertM || stats.peakWeeklyVertM * 0.75;
  const raceRate = race?.distanceKm ? num(race.verticalGainM, 0) / race.distanceKm : 25;
  const fallback = baselineKm * Math.max(12, Math.min(55, raceRate * 0.45));
  return Math.round(clamp(Math.max(observed, fallback), fallback * 0.65, Math.max(fallback * 1.5, stats.peakWeeklyVertM * 0.9 || fallback)));
}

function computePeakTargets({ baselineKm, baselineVertM, race, level, totalWeeks }) {
  const raceKm = num(race?.distanceKm, 0);
  const raceVert = num(race?.verticalGainM, 0);
  const levelCap = { beginner: 1.2, intermediate: 1.32, advanced: 1.45, elite: 1.58 }[level] ?? 1.3;
  const horizonCap = 1 + Math.min(0.45, Math.max(0, totalWeeks - 4) * 0.035);
  const raceKmNeed = raceKm >= 100 ? 75 : raceKm >= 80 ? 62 : raceKm >= 50 ? 48 : raceKm >= 42 ? 45 : 34;
  const raceVertNeed = raceVert ? raceVert * (raceKm >= 100 ? 0.48 : 0.42) : baselineVertM * 1.25;
  return {
    peakKm: round1(clamp(Math.max(baselineKm * Math.min(levelCap, horizonCap), raceKmNeed * 0.82), baselineKm, Math.max(baselineKm * levelCap, raceKmNeed))),
    peakVertM: Math.round(clamp(Math.max(baselineVertM * Math.min(levelCap + 0.1, horizonCap + 0.08), raceVertNeed * 0.55), baselineVertM, Math.max(baselineVertM * (levelCap + 0.2), raceVertNeed))),
  };
}

function computeRaceDemand(race) {
  if (!race) return { category: "unknown", distanceKm: 0, verticalGainM: 0, vertPerKm: 0 };
  const vertPerKm = race.distanceKm ? race.verticalGainM / race.distanceKm : 0;
  return {
    category: race.distanceKm >= 100 ? "ultra_100k_plus" : race.distanceKm > 42 ? "ultra" : race.distanceKm >= 21 ? "endurance" : "short",
    distanceKm: race.distanceKm,
    verticalGainM: race.verticalGainM,
    vertPerKm: round1(vertPerKm),
  };
}

function macroFocus(phase, race) {
  if (phase === "Taper") return "reduce fatigue while preserving rhythm";
  if (phase === "Recovery") return "absorb load and keep aerobic consistency";
  if (phase === "Peak") return race?.verticalGainM ? "race-specific vertical endurance and long-run specificity" : "highest sustainable endurance load";
  if (phase === "Build") return race?.verticalGainM ? "progress volume and climbing durability" : "progress aerobic volume";
  return "aerobic foundation and durable frequency";
}

function selectTargetRace(races = []) {
  return races.find(r => getRacePlanningStatus(r) === "registered")
    ?? races.find(r => getRacePlanningStatus(r) === "target")
    ?? races[0]
    ?? null;
}

function normalizeRaceTarget(race) {
  if (!race) return null;
  const snap = race._snapshot ?? {};
  const structure = race.structure ?? {};
  const date = toDate(race.raceDate ?? snap.startDate);
  return {
    id: race.id ?? null,
    name: race.name ?? snap.name ?? "",
    status: race.status ?? "",
    raceDate: date,
    distanceKm: round1(num(snap.distanceKm ?? structure.distanceKm ?? race.distanceKm, 0)),
    verticalGainM: Math.round(num(snap.elevationGain ?? structure.verticalGainM ?? race.verticalGainM, 0)),
  };
}

function buildLevelFlags(selfLevel, planningLevel, confidence, races, stats) {
  const flags = [];
  if (confidence < 45) flags.push("needs_more_data");
  if (selfLevel && levelIndex(planningLevel) > levelIndex(selfLevel)) flags.push("self_level_understated");
  if (selfLevel && levelIndex(planningLevel) < levelIndex(selfLevel)) flags.push("self_level_overstated");
  if (races.some(r => r.distanceKm >= 100 && r.status === "completed")) flags.push("hundred_k_finisher");
  if (stats.peakWeeklyVertM >= 2500) flags.push("vertical_adapted");
  return flags;
}

function normalizeLevel(level) {
  const raw = String(level ?? "").toLowerCase();
  if (raw.includes("elite")) return "elite";
  if (raw.includes("advanced")) return "advanced";
  if (raw.includes("intermediate")) return "intermediate";
  if (raw.includes("beginner") || raw.includes("new")) return "beginner";
  return null;
}

function scoreToLevel(score) {
  if (score >= 2.75) return "elite";
  if (score >= 1.85) return "advanced";
  if (score >= 0.85) return "intermediate";
  return "beginner";
}

function levelIndex(level) {
  return Math.max(0, LEVELS.indexOf(level));
}

function getWeekId(d = new Date()) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function addWeeks(weekId, offset) {
  const monday = getWeekMonday(weekId);
  monday.setDate(monday.getDate() + offset * 7);
  return getWeekId(monday);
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

function normalizeLongRunDay(day) {
  return ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].includes(day) ? day : "sat";
}

function sigToDate(sig) {
  return toDate(sig?.date);
}

function toDate(value) {
  if (!value) return null;
  if (value?.toDate) return value.toDate();
  if (value instanceof Date) return value;
  const d = new Date(value);
  return isNaN(d) ? null : d;
}

function startOfDay(date) {
  const d = toDate(date);
  if (!d) return null;
  d.setHours(0, 0, 0, 0);
  return d;
}

function avg(values) {
  const nums = values.filter(v => Number.isFinite(v));
  return nums.length ? nums.reduce((sum, v) => sum + v, 0) / nums.length : 0;
}

function round1(v) {
  return Math.round(num(v, 0) * 10) / 10;
}

function num(v, fb = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fb;
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}
