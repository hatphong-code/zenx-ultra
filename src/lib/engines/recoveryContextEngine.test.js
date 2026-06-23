import { describe, expect, it } from "vitest";
import {
  computeWeeklyRecoveryContext,
  NORMAL_SLEEP_HOURS,
  NORMAL_STRESS_LEVEL,
} from "./recoveryContextEngine";

describe("exception-based recovery context", () => {
  it("uses the normal defaults when the athlete reports no issue", () => {
    expect(computeWeeklyRecoveryContext([])).toEqual({
      avgSleepHours: NORMAL_SLEEP_HOURS,
      avgStressLevel: NORMAL_STRESS_LEVEL,
      recoveryIssueDays: 0,
      sleepIssueDays: 0,
      stressIssueDays: 0,
      recoveryContextSource: "daily_exceptions",
    });
  });

  it("applies one poor-sleep day while keeping all other days normal", () => {
    const result = computeWeeklyRecoveryContext([
      { dateKey: "2026-06-22", sleepHours: 5 },
    ]);
    expect(result.avgSleepHours).toBe(6.7);
    expect(result.avgStressLevel).toBe(5);
    expect(result.sleepIssueDays).toBe(1);
  });

  it("applies one high-stress day without changing sleep", () => {
    const result = computeWeeklyRecoveryContext([
      { dateKey: "2026-06-23", stressLevel: 9 },
    ]);
    expect(result.avgSleepHours).toBe(7);
    expect(result.avgStressLevel).toBe(5.6);
    expect(result.stressIssueDays).toBe(1);
  });

  it("ignores values that would create a positive readiness signal", () => {
    const result = computeWeeklyRecoveryContext([
      { dateKey: "2026-06-23", sleepHours: 9, stressLevel: 2 },
    ]);
    expect(result.avgSleepHours).toBe(7);
    expect(result.avgStressLevel).toBe(5);
  });
});
