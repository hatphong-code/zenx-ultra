import { describe, expect, it } from "vitest";
import { selectHomeOverviewContext } from "./homeOverviewEngine";

describe("Home overview context", () => {
  const weeks = [
    {
      weekId: "2026-W26",
      totalDistance: 12.3,
      avgSleepHours: 7,
      recoveryIssueDays: 0,
      _features: {
        overallWeeklyReadiness: 22,
        longRunReadinessScore: 41,
        verticalStressIndex: 4,
        sleepModifier: 0,
        stressModifier: 0,
      },
    },
    {
      weekId: "2026-W25",
      totalDistance: 134.7,
      totalVertical: 555,
      _features: {
        overallWeeklyReadiness: 62,
        longRunReadinessScore: 100,
        verticalStressIndex: 19,
      },
    },
  ];

  it("uses the completed week for readiness instead of partial current-week volume", () => {
    const result = selectHomeOverviewContext(weeks, "2026-W26");
    expect(result.homeReadiness).toBe(62);
    expect(result.completedWeek.weekId).toBe("2026-W25");
    expect(result.currentWeek.weekId).toBe("2026-W26");
  });

  it("reads the canonical long-run and vertical feature names", () => {
    const result = selectHomeOverviewContext(weeks, "2026-W26");
    expect(result.longRunReadiness).toBe(100);
    expect(result.verticalStress).toBe(19);
  });

  it("applies only the small current recovery exception adjustment", () => {
    const adjusted = [{
      ...weeks[0],
      recoveryIssueDays: 2,
      _features: { ...weeks[0]._features, sleepModifier: -2, stressModifier: -1 },
    }, weeks[1]];
    const result = selectHomeOverviewContext(adjusted, "2026-W26");
    expect(result.homeReadiness).toBe(59);
    expect(result.currentRecoveryAdjustment).toBe(-3);
    expect(result.recoveryIssueDays).toBe(2);
  });
});
