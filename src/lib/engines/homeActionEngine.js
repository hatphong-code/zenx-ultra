const SUPPORT_TYPES = new Set(["strength", "crosstrain"]);
const TERMINAL_RACE_STATUSES = new Set(["completed", "cancelled", "dnf", "dns"]);

function asDate(value) {
  if (!value) return null;
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function raceName(race) {
  return race?.name ?? race?._snapshot?.name ?? "Race";
}

function localDateKey(value) {
  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function selectUpcomingRace(races = [], now = new Date(), horizonDays = 84) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + horizonDays);

  return races
    .filter(race => race && !TERMINAL_RACE_STATUSES.has(race.status))
    .map(race => ({ race, date: asDate(race.raceDate ?? race._snapshot?.startDate) }))
    .filter(item => item.date && item.date >= start && item.date <= end)
    .sort((a, b) => a.date - b.date)[0] ?? null;
}

export function buildHomeActions({
  adherence,
  races = [],
  currentWeekId,
  completedWeeks = [],
  homeReadiness = 50,
  now = new Date(),
} = {}) {
  const supportActions = (adherence?.dayResults ?? [])
    .filter(item => SUPPORT_TYPES.has(item.type) && item.status === "today")
    .map(item => ({
      kind: "support_log",
      workoutId: item.workoutId ?? `${item.day}-${item.type}`,
      planType: item.type,
      durationMin: Number(item.targetDurationMin ?? 0),
      focus: item.focus ?? null,
      date: localDateKey(now),
    }));

  const upcoming = selectUpcomingRace(races, now);
  let raceAction = null;
  if (upcoming) {
    const { race, date } = upcoming;
    const daysUntil = Math.max(0, Math.ceil((date - new Date(now).setHours(0, 0, 0, 0)) / 86400000));
    const rsiMissing = !Number.isFinite(Number(race?._rsi?.raceSeverityIndex));
    const rsiStale = race?._staleFlags?.rsi === true;
    raceAction = {
      kind: rsiMissing || rsiStale ? "race_rsi" : "race_prediction",
      raceId: race.id,
      raceName: raceName(race),
      daysUntil,
      rsi: Number.isFinite(Number(race?._rsi?.raceSeverityIndex))
        ? Math.round(Number(race._rsi.raceSeverityIndex))
        : null,
    };
  }

  const activeToday = (adherence?.dayResults ?? []).find(item => item.status === "today" && item.type !== "rest");
  const completed = completedWeeks
    .filter(week => week?.weekId && week.weekId < currentWeekId)
    .sort((a, b) => b.weekId.localeCompare(a.weekId));
  let coachAction;
  if (homeReadiness < 45) {
    coachAction = { kind: "coach_recovery", currentWeekId };
  } else if (activeToday) {
    coachAction = { kind: "coach_today", currentWeekId, planType: activeToday.type };
  } else if (completed.length >= 2) {
    coachAction = {
      kind: "coach_load",
      currentWeekId,
      latestWeekId: completed[0].weekId,
      latestKm: Number(completed[0].totalDistance ?? 0),
      previousWeekId: completed[1].weekId,
      previousKm: Number(completed[1].totalDistance ?? 0),
    };
  } else if (upcoming) {
    coachAction = { kind: "coach_race", currentWeekId, raceName: raceName(upcoming.race) };
  } else {
    coachAction = { kind: "coach_week", currentWeekId };
  }

  return {
    supportActions,
    nextActions: [raceAction, coachAction].filter(Boolean).slice(0, 2),
  };
}
