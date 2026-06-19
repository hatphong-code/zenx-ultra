import { describe, expect, it } from "vitest";
import { assessPlanExecution } from "./executionAssessmentEngine";

const PLAN = [
  { day: "mon", type: "easy", targetKm: 8, targetDurationMin: 55, targetVertM: 80 },
  { day: "tue", type: "easy", targetKm: 7, targetDurationMin: 48, targetVertM: 50 },
  { day: "wed", type: "strength", targetKm: 0, targetDurationMin: 40, targetVertM: 0 },
  { day: "thu", type: "rest", targetKm: 0, targetDurationMin: 0, targetVertM: 0 },
  { day: "fri", type: "easy", targetKm: 8, targetDurationMin: 55, targetVertM: 80 },
  { day: "sat", type: "long", targetKm: 18, targetDurationMin: 130, targetVertM: 600 },
  { day: "sun", type: "easy", targetKm: 6, targetDurationMin: 45, targetVertM: 120 },
];

describe("assessPlanExecution", () => {
  it("confirms capacity when the athlete completes planned work", () => {
    const assessment = assessPlanExecution({
      planItems: PLAN,
      weekId: "2026-W25",
      sessionSignals: [
        sig("2026-06-15", 8.2, 90, 55),
        sig("2026-06-16", 7.1, 60, 48),
        sig("2026-06-17", 0, 0, 40, "Strength"),
        sig("2026-06-19", 8.0, 80, 55),
        sig("2026-06-20", 18.6, 650, 135, "TrailRun"),
        sig("2026-06-21", 6.2, 130, 46),
      ],
    });

    expect(assessment.summary.capacityEvidence).toBe(true);
    expect(assessment.summary.underCapacity).toBe(false);
    expect(assessment.summary.recommendation).toBe("hold_or_progress_load");
  });

  it("treats extra work above plan as over-completion capacity evidence", () => {
    const assessment = assessPlanExecution({
      planItems: PLAN,
      weekId: "2026-W25",
      sessionSignals: [
        sig("2026-06-15", 12, 180, 80),
        sig("2026-06-20", 24, 900, 190, "TrailRun"),
      ],
    });

    expect(assessment.dayResults.find(d => d.day === "mon").status).toBe("over_completed");
    expect(assessment.dayResults.find(d => d.day === "sat").status).toBe("over_completed");
    expect(assessment.summary.capacityEvidence).toBe(true);
    expect(assessment.summary.overCompletedCount).toBe(2);
  });

  it("does not classify a missed day as inability when load is compensated the next day", () => {
    const assessment = assessPlanExecution({
      planItems: PLAN,
      weekId: "2026-W25",
      sessionSignals: [
        sig("2026-06-15", 8, 80, 55),
        // Tue missed, Wed was planned strength but athlete adds enough aerobic load.
        sig("2026-06-17", 8.5, 120, 65, "Run"),
        sig("2026-06-17", 0, 0, 35, "Strength"),
        sig("2026-06-20", 18, 600, 130, "TrailRun"),
      ],
    });

    const tue = assessment.dayResults.find(d => d.day === "tue");
    expect(tue.status).toBe("compensated");
    expect(tue.reason).toBe("compensated_load");
    expect(assessment.summary.compensatedCount).toBe(1);
    expect(assessment.summary.underCapacity).toBe(false);
    expect(assessment.summary.recommendation).toBe("hold_or_progress_load");
  });

  it("flags under-capacity only when repeated short work is not compensated", () => {
    const assessment = assessPlanExecution({
      planItems: PLAN,
      weekId: "2026-W25",
      sessionSignals: [
        sig("2026-06-15", 3, 20, 22),
        sig("2026-06-16", 2, 10, 15),
        sig("2026-06-20", 7, 100, 60, "TrailRun"),
      ],
    });

    expect(assessment.summary.underCapacity).toBe(true);
    expect(assessment.summary.underCapacityCount).toBeGreaterThanOrEqual(2);
    expect(assessment.summary.recommendation).toBe("reduce_or_hold_load");
  });

  it("assesses run and strength as separate workouts on a combined day", () => {
    const assessment = assessPlanExecution({
      planItems: [
        { workoutId: "wed_easy", day: "wed", type: "easy", targetKm: 6, targetDurationMin: 42, targetVertM: 0 },
        { workoutId: "wed_core", day: "wed", type: "strength", targetKm: 0, targetDurationMin: 30, targetVertM: 0 },
      ],
      weekId: "2026-W25",
      sessionSignals: [
        sig("2026-06-17", 6.2, 0, 43, "Run"),
        sig("2026-06-17", 0, 0, 32, "Strength"),
      ],
    });

    expect(assessment.dayResults).toHaveLength(2);
    expect(assessment.dayResults.every(item => item.status === "completed_as_planned")).toBe(true);
    expect(assessment.summary.completedOrCompensatedCount).toBe(2);
    expect(assessment.summary.support).toEqual({
      plannedCount: 1,
      completedCount: 1,
      missedCount: 0,
      adherencePct: 100,
    });
  });
});

function sig(date, distanceKm, elevationGainM, durationMin, activityType = "Run") {
  return {
    date: new Date(`${date}T08:00:00`),
    distanceKm,
    elevationGainM,
    durationSec: durationMin * 60,
    activityType,
  };
}
