import { describe, expect, it } from "vitest";
import { detectTrainingBlock } from "./blockEngine";

describe("detectTrainingBlock", () => {
  it("does not classify completed stable weeks as recovery because a current partial week exists elsewhere", () => {
    const completedWeeks = [
      { weekId: "2026-W24", totalDistance: 50, totalVertical: 900, overallWeeklyReadiness: 55 },
      { weekId: "2026-W23", totalDistance: 43, totalVertical: 760, overallWeeklyReadiness: 58 },
      { weekId: "2026-W22", totalDistance: 48, totalVertical: 840, overallWeeklyReadiness: 60 },
    ];

    const block = detectTrainingBlock(completedWeeks, null);

    expect(block.currentBlock).not.toBe("Recovery");
    expect(block.weeklyTrend.avgKm).toBeGreaterThan(45);
  });

  it("still detects a real completed-week recovery drop", () => {
    const weeks = [
      { weekId: "2026-W24", totalDistance: 24, totalVertical: 320, overallWeeklyReadiness: 42 },
      { weekId: "2026-W23", totalDistance: 52, totalVertical: 900, overallWeeklyReadiness: 55 },
    ];

    const block = detectTrainingBlock(weeks, null);

    expect(block.currentBlock).toBe("Recovery");
  });
});
