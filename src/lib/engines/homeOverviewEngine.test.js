import { describe, expect, it } from "vitest";
import { buildHomeLoadInsight, buildHomeWeekSeries, selectHomeOverviewContext } from "./homeOverviewEngine";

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

describe("Home 12-week chart series", () => {
  it("always ends with the current week and keeps partial readiness unscored", () => {
    const series = buildHomeWeekSeries([
      { weekId: "2026-W25", totalDistance: 134.7, _features: { overallWeeklyReadiness: 62 } },
      { weekId: "2026-W26", totalDistance: 12.3, _features: { overallWeeklyReadiness: 22 } },
    ], "2026-W26", 12);

    expect(series).toHaveLength(12);
    expect(series.at(-1)).toMatchObject({
      weekId: "2026-W26",
      label: "26",
      km: 12.3,
      readiness: null,
      current: true,
    });
    expect(series.at(-2).readiness).toBe(62);
  });

  it("includes an empty current week even before the first activity", () => {
    const series = buildHomeWeekSeries([], "2026-W26", 12);
    expect(series.at(-1)).toMatchObject({ weekId: "2026-W26", km: 0, readiness: null });
  });
});

describe("Home load insight", () => {
  it("compares the two latest completed weeks instead of using a stale hard-coded peak", () => {
    const series = buildHomeWeekSeries([
      { weekId: "2026-W25", totalDistance: 134.7 },
      { weekId: "2026-W26", totalDistance: 70 },
      { weekId: "2026-W27", totalDistance: 0 },
    ], "2026-W27", 12);

    expect(buildHomeLoadInsight(series, "2026-W27")).toMatchObject({
      currentWeekId: "2026-W27",
      currentKm: 0,
      latest: { weekId: "2026-W26", km: 70 },
      previous: { weekId: "2026-W25", km: 134.7 },
      deltaPct: -48,
      trend: "down",
    });
  });

  it("does not treat empty calendar placeholders as completed training weeks", () => {
    const series = buildHomeWeekSeries([
      { weekId: "2026-W24", totalDistance: 64 },
      { weekId: "2026-W27", totalDistance: 0 },
    ], "2026-W27", 12);

    const insight = buildHomeLoadInsight(series, "2026-W27");
    expect(insight.latest.weekId).toBe("2026-W24");
    expect(insight.previous).toBeNull();
    expect(insight.trend).toBe("unknown");
  });
});
