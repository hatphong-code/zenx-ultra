import { describe, expect, it } from "vitest";
import { buildPlanContinuitySnapshot, buildRaceContextTransition, decidePlanContextReconciliation } from "./planContinuityEngine";

const activePlan = {
  id: "plan-v1",
  weekId: "2026-W27",
  status: "active",
  planVersion: 1,
  planningModule: { targetRace: { id: "race-a" } },
  planItems: [
    { workoutId: "easy-1", day: "mon", type: "easy", targetKm: 10 },
    { workoutId: "long-1", day: "sun", type: "long", targetKm: 20 },
  ],
};

describe("plan continuity", () => {
  it("marks a changed race context for rebase without deleting the active plan", () => {
    expect(buildRaceContextTransition({ activePlan, toRaceId: "race-b", reason: "focus_changed" }))
      .toMatchObject({ status: "needs_rebase", fromRaceId: "race-a", toRaceId: "race-b" });
  });

  it("suspends race-specific prescription when no successor race exists", () => {
    expect(buildRaceContextTransition({ activePlan, toRaceId: null, reason: "registered_race_cancelled" }))
      .toMatchObject({ status: "suspended", fromRaceId: "race-a", toRaceId: null });
  });

  it("inherits completed execution evidence into the next plan version", () => {
    const transition = buildRaceContextTransition({ activePlan, toRaceId: "race-b" });
    const snapshot = buildPlanContinuitySnapshot({
      activePlan,
      transition,
      now: new Date("2026-07-01T00:00:00Z"),
      sessionSignals: [{ date: new Date("2026-06-29T06:00:00"), activityType: "Run", distanceKm: 10, durationSec: 3600 }],
    });
    expect(snapshot).toMatchObject({ lineageId: "plan-v1", parentPlanId: "plan-v1", nextVersion: 2 });
    expect(snapshot.evidence.completedWorkoutIds).toContain("easy-1");
    expect(snapshot.evidence.distanceKm).toBe(10);
  });

  it("carries the matching multi-race bridge into the successor lineage", () => {
    const planWithCalendar = {
      ...activePlan,
      planningModule: {
        ...activePlan.planningModule,
        planningCalendar: { bridges: [{ fromRaceId: "race-a", toRaceId: "race-b", mode: "compressed_bridge" }] },
      },
    };
    const transition = buildRaceContextTransition({ activePlan: planWithCalendar, toRaceId: "race-b" });
    expect(buildPlanContinuitySnapshot({ activePlan: planWithCalendar, transition }).seasonBridge)
      .toMatchObject({ fromRaceId: "race-a", toRaceId: "race-b", mode: "compressed_bridge" });
  });

  it("does nothing when a secondary race changes but the planning race stays the same", () => {
    expect(decidePlanContextReconciliation({ activePlan, desiredRaceId: "race-a" }))
      .toEqual({ action: "none", reason: "planning_race_unchanged" });
  });

  it("is idempotent for an already-recorded transition", () => {
    const transitioning = {
      ...activePlan,
      contextState: { status: "needs_rebase", fromRaceId: "race-a", toRaceId: "race-b" },
    };
    expect(decidePlanContextReconciliation({ activePlan: transitioning, desiredRaceId: "race-b" }))
      .toEqual({ action: "none", reason: "transition_already_recorded" });
  });

  it("restores the active context when focus returns to the plan's original race", () => {
    const suspended = { ...activePlan, contextState: { status: "suspended", toRaceId: null } };
    expect(decidePlanContextReconciliation({ activePlan: suspended, desiredRaceId: "race-a" }))
      .toMatchObject({ action: "restore", desiredRaceId: "race-a" });
  });

  it("keeps a general training plan active when there is no race context", () => {
    const generalPlan = { id: "general", status: "active", planItems: [] };
    expect(decidePlanContextReconciliation({ activePlan: generalPlan, desiredRaceId: null }))
      .toEqual({ action: "none", reason: "no_race_context" });
  });
});
