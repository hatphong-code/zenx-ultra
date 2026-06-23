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
