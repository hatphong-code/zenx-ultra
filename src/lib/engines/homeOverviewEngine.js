import { clamp } from "../utils";

const feature = week => week?._features ?? {};

export function selectHomeOverviewContext(weeks = [], currentWeekId) {
  const currentWeek = weeks.find(week => week?.weekId === currentWeekId) ?? null;
  const completedWeek = weeks.find(week => week?.weekId && week.weekId < currentWeekId) ?? null;
  const completedFeatures = feature(completedWeek);
  const currentFeatures = feature(currentWeek);

  const baselineReadiness = Number(
    completedFeatures.overallWeeklyReadiness
    ?? completedWeek?.overallWeeklyReadiness
    ?? 50
  );
  const currentRecoveryAdjustment =
    Number(currentFeatures.sleepModifier ?? 0)
    + Number(currentFeatures.stressModifier ?? 0);

  return {
    currentWeek,
    completedWeek,
    homeReadiness: clamp(Math.round(baselineReadiness + currentRecoveryAdjustment)),
    longRunReadiness: Number(
      completedFeatures.longRunReadinessScore
      ?? completedWeek?.longRunReadinessScore
      ?? 0
    ),
    verticalStress: Number(
      completedFeatures.verticalStressIndex
      ?? completedWeek?.verticalStressIndex
      ?? 0
    ),
    avgSleepHours: Number(currentWeek?.avgSleepHours ?? 7),
    recoveryIssueDays: Number(currentWeek?.recoveryIssueDays ?? 0),
    currentRecoveryAdjustment,
  };
}

function weekIdFromDate(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function weekMonday(weekId) {
  const match = String(weekId ?? "").match(/^(\d{4})-W(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const week = Number(match[2]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  jan4.setUTCDate(jan4.getUTCDate() - jan4Day + 1 + (week - 1) * 7);
  return jan4;
}

export function buildHomeWeekSeries(weeks = [], currentWeekId, count = 12) {
  const currentMonday = weekMonday(currentWeekId);
  if (!currentMonday) return [];
  const byWeek = new Map(weeks.filter(Boolean).map(week => [week.weekId, week]));

  return Array.from({ length: count }, (_, index) => {
    const date = new Date(currentMonday);
    date.setUTCDate(date.getUTCDate() - (count - 1 - index) * 7);
    const weekId = weekIdFromDate(date);
    const source = byWeek.get(weekId);
    const features = source?._features ?? {};
    return {
      weekId,
      label: weekId.slice(-2).replace(/^0/, ""),
      km: Number(source?.totalDistance ?? source?.distanceKm ?? 0),
      readiness: weekId === currentWeekId
        ? null
        : Number.isFinite(Number(features.overallWeeklyReadiness ?? source?.readiness))
          ? Number(features.overallWeeklyReadiness ?? source?.readiness)
          : null,
      current: weekId === currentWeekId,
      hasData: Boolean(source),
    };
  });
}

export function buildHomeLoadInsight(series = [], currentWeekId) {
  const current = series.find(week => week?.weekId === currentWeekId)
    ?? { weekId: currentWeekId, km: 0, current: true, hasData: false };
  const completed = series
    .filter(week => week?.hasData && week.weekId < currentWeekId)
    .sort((a, b) => b.weekId.localeCompare(a.weekId));
  const latest = completed[0] ?? null;
  const previous = completed[1] ?? null;
  const deltaPct = latest && previous && Number(previous.km) > 0
    ? Math.round(((Number(latest.km) - Number(previous.km)) / Number(previous.km)) * 100)
    : null;

  return {
    currentWeekId,
    currentKm: Number(current.km ?? 0),
    latest,
    previous,
    deltaPct,
    trend: deltaPct == null ? "unknown" : deltaPct > 5 ? "up" : deltaPct < -5 ? "down" : "stable",
  };
}
