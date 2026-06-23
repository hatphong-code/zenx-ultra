export const NORMAL_SLEEP_HOURS = 7;
export const NORMAL_STRESS_LEVEL = 5;

const round1 = value => Math.round(value * 10) / 10;

/**
 * Recovery is exception-based: an absent daily record means the athlete felt
 * normal (7h sleep, stress 5). A record may override either metric or both.
 */
export function computeWeeklyRecoveryContext(exceptions = []) {
  const byDate = new Map();
  for (const item of exceptions) {
    if (item?.dateKey) byDate.set(item.dateKey, item);
  }

  let totalSleep = NORMAL_SLEEP_HOURS * 7;
  let totalStress = NORMAL_STRESS_LEVEL * 7;
  let sleepIssueDays = 0;
  let stressIssueDays = 0;

  for (const item of byDate.values()) {
    const sleep = Number(item.sleepHours);
    const stress = Number(item.stressLevel);

    if (Number.isFinite(sleep) && sleep < NORMAL_SLEEP_HOURS) {
      totalSleep += Math.max(0, sleep) - NORMAL_SLEEP_HOURS;
      sleepIssueDays++;
    }
    if (Number.isFinite(stress) && stress > NORMAL_STRESS_LEVEL) {
      totalStress += Math.min(10, stress) - NORMAL_STRESS_LEVEL;
      stressIssueDays++;
    }
  }

  return {
    avgSleepHours: round1(totalSleep / 7),
    avgStressLevel: round1(totalStress / 7),
    recoveryIssueDays: byDate.size,
    sleepIssueDays,
    stressIssueDays,
    recoveryContextSource: "daily_exceptions",
  };
}
