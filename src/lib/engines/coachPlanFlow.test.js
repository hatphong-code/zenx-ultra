import { describe, expect, it } from "vitest";
import { coachWeekSurfaceState, isCurrentWeekExecutablePlan } from "./coachPlanFlow";

describe("Coach current-week plan flow", () => {
  it("does not treat last week's active plan as this week's executable plan", () => {
    const stale = { id: "w25", weekId: "2026-W25", status: "active", type: "structured_plan" };

    expect(isCurrentWeekExecutablePlan(stale, "2026-W26")).toBe(false);
    expect(coachWeekSurfaceState({
      activePlan: stale,
      currentWeekId: "2026-W26",
    })).toMatchObject({
      hasCurrentActivePlan: false,
      showGenerateCurrentWeek: true,
      showCurrentWeekExecution: false,
      showDraftReview: false,
      staleActivePlan: stale,
    });
  });

  it("shows execution and replacement review only for the current week", () => {
    const current = { id: "w26", weekId: "2026-W26", status: "active", type: "structured_plan" };

    expect(coachWeekSurfaceState({
      activePlan: current,
      currentWeekId: "2026-W26",
    }).showCurrentWeekExecution).toBe(true);
    expect(coachWeekSurfaceState({
      activePlan: current,
      currentWeekId: "2026-W26",
      planMode: "replacement",
    }).showDraftReview).toBe(true);
  });
});
