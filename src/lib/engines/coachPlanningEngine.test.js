import { describe, expect, it } from "vitest";
import { buildCoachPlanningModule } from "./coachPlanningEngine";
import { recalibrateMacroPlan } from "./macroPlanEngine";

const ATHLETE = {
  experience: { level: "Advanced" },
  trainingPreferences: { preferredLongRunDay: "sun" },
  _features: {
    adaptationCapacityScore: 82,
    fatigueTolerance: 74,
    injuryRiskSensitivity: 18,
  },
};

const WEEKLY_HISTORY = [
  { weekId: "2026-W24", totalDistance: 50, totalVertical: 900, longestRunKm: 18 },
  { weekId: "2026-W23", totalDistance: 58, totalVertical: 1500, longestRunKm: 24 },
  { weekId: "2026-W22", totalDistance: 64, totalVertical: 2400, longestRunKm: 28 },
  { weekId: "2026-W21", totalDistance: 52, totalVertical: 1300, longestRunKm: 20 },
];

const TARGET_RACE = {
  id: "ccc",
  name: "UTMB CCC",
  status: "target",
  raceDate: new Date(2026, 8, 6),
  structure: { distanceKm: 100, verticalGainM: 6100 },
};

describe("buildCoachPlanningModule", () => {
  it("builds a parent macro plan, child weekly plan, and visible timeline", () => {
    const module = buildCoachPlanningModule({
      athlete: ATHLETE,
      weekly: {
        totalDistance: 50,
        totalVertical: 900,
        _features: {
          overallWeeklyReadiness: 72,
          weeklyLoadDensity: 48,
          longRunReadinessScore: 70,
        },
      },
      weeklySignals: WEEKLY_HISTORY,
      sessionSignals: [],
      races: [TARGET_RACE],
      targetRace: TARGET_RACE,
      targetWeekId: "2026-W25",
      blockResult: { currentBlock: "Base" },
      coachPreferences: { volumeToleranceBias: 0.08, longRunToleranceBias: 0.08, verticalToleranceBias: 0.04 },
      maxWeeks: 12,
    });

    expect(module.version).toBe("coach_planning_module_v3");
    expect(module.planningCalendar.primary.id).toBe("ccc");
    expect(module.contracts.parent).toBe("macroPlan");
    expect(module.contracts.child).toBe("weeklyBlueprint");
    expect(module.macroPlan.weeks).toHaveLength(12);
    expect(module.currentMacroWeek.weekId).toBe("2026-W25");
    expect(module.weeklyBlueprint.targetWeekId).toBe("2026-W25");
    expect(module.relationship.macroTargetKm).toBeGreaterThan(0);
    expect(module.relationship.adjustedTargetKm).toBe(module.weeklyBlueprint.weekTargets.totalKm);
    expect(module.timeline.visibleWeeks.some(w => w.isCurrent)).toBe(true);
    expect(module.timeline.visibleWeeks.length).toBeGreaterThanOrEqual(3);
    expect(module.rationale.reasons.length).toBeGreaterThan(1);
  });

  it("uses chat planning intake to recalibrate both macro and weekly plans", () => {
    const weekly = {
      totalDistance: 50,
      totalVertical: 900,
      _features: {
        overallWeeklyReadiness: 72,
        weeklyLoadDensity: 48,
        longRunReadinessScore: 70,
      },
    };
    const module = buildCoachPlanningModule({
      athlete: ATHLETE,
      weekly,
      weeklySignals: [{ ...weekly, weekId: "2026-W24" }],
      sessionSignals: [],
      races: [TARGET_RACE],
      targetRace: TARGET_RACE,
      targetWeekId: "2026-W25",
      blockResult: { currentBlock: "Build" },
      planningContext: {
        preferredLongRunDay: "sun",
        volumePreference: "less",
        recoveryPreference: "more",
        unavailableDays: ["thu"],
      },
    });

    expect(module.macroPlan.revision.signals).toContain("less_volume");
    expect(module.macroPlan.revision.signals).toContain("more_recovery");
    expect(module.weeklyBlueprint.engineInputs.planningContext.unavailableDays).toEqual(["thu"]);
    expect(module.weeklyBlueprint.planItems.find(item => item.day === "thu").type).toBe("rest");
  });

  it("selects Registered before Target when the caller does not provide a primary", () => {
    const registered = { ...TARGET_RACE, id: "registered", status: "registered", name: "Registered Race" };
    const module = buildCoachPlanningModule({
      athlete: ATHLETE,
      weekly: WEEKLY_HISTORY[0],
      weeklySignals: WEEKLY_HISTORY,
      races: [TARGET_RACE, registered],
      targetWeekId: "2026-W25",
    });
    expect(module.targetRace.id).toBe("registered");
    expect(module.planningCalendar.primary.id).toBe("registered");
  });

  it("does not compound the same chat macro calibration when reusing the plan", () => {
    const planningContext = { volumePreference: "less", recoveryPreference: "more" };
    const first = buildCoachPlanningModule({
      athlete: ATHLETE,
      weekly: WEEKLY_HISTORY[0],
      weeklySignals: WEEKLY_HISTORY,
      races: [TARGET_RACE],
      targetRace: TARGET_RACE,
      targetWeekId: "2026-W25",
      planningContext,
    });
    const second = buildCoachPlanningModule({
      athlete: ATHLETE,
      weekly: WEEKLY_HISTORY[0],
      weeklySignals: WEEKLY_HISTORY,
      races: [TARGET_RACE],
      targetRace: TARGET_RACE,
      targetWeekId: "2026-W25",
      planningContext,
      macroPlanOverride: first.macroPlan,
    });

    expect(second.macroPlan.weeks.map(week => week.plannedKm))
      .toEqual(first.macroPlan.weeks.map(week => week.plannedKm));
  });

  it("explains when weekly child differs from macro parent", () => {
    const module = buildCoachPlanningModule({
      athlete: ATHLETE,
      weekly: {
        totalDistance: 70,
        totalVertical: 2200,
        _features: {
          overallWeeklyReadiness: 31,
          weeklyLoadDensity: 28,
          longRunReadinessScore: 44,
        },
      },
      weeklySignals: WEEKLY_HISTORY,
      races: [TARGET_RACE],
      targetRace: TARGET_RACE,
      targetWeekId: "2026-W25",
      blockResult: { currentBlock: "Base" },
      coachPreferences: { volumeToleranceBias: 0.08, longRunToleranceBias: 0.08 },
      maxWeeks: 12,
    });

    expect(["above_macro", "below_macro", "on_macro"]).toContain(module.relationship.adjustmentDirection);
    expect(module.rationale.summary).toContain("Macro");
    expect(module.rationale.summary.length).toBeGreaterThan(30);
    expect(module.weeklyBlueprint.engineInputs.macroWeek.weekId).toBe("2026-W25");
  });

  it("reuses an approved macro plan as the source for a later weekly child", () => {
    const original = buildCoachPlanningModule({
      athlete: ATHLETE,
      weekly: {
        totalDistance: 50,
        totalVertical: 900,
        _features: { overallWeeklyReadiness: 72, weeklyLoadDensity: 48, longRunReadinessScore: 70 },
      },
      weeklySignals: WEEKLY_HISTORY,
      races: [TARGET_RACE],
      targetRace: TARGET_RACE,
      targetWeekId: "2026-W25",
      maxWeeks: 12,
    });
    const approvedMacro = recalibrateMacroPlan(original.macroPlan, { signals: ["more_vert"] });
    const next = buildCoachPlanningModule({
      athlete: ATHLETE,
      weekly: {
        totalDistance: 52,
        totalVertical: 1100,
        _features: { overallWeeklyReadiness: 68, weeklyLoadDensity: 52, longRunReadinessScore: 66 },
      },
      weeklySignals: WEEKLY_HISTORY,
      races: [TARGET_RACE],
      targetRace: TARGET_RACE,
      targetWeekId: "2026-W26",
      macroPlanOverride: approvedMacro,
      maxWeeks: 12,
    });

    expect(next.macroPlan.version).toBe("macro_plan_v2");
    expect(next.currentMacroWeek.weekId).toBe("2026-W26");
    expect(next.currentMacroWeek.plannedVertM).toBe(approvedMacro.weeks[1].plannedVertM);
  });

  it("carries completed core execution into the next weekly support decision", () => {
    const module = buildCoachPlanningModule({
      athlete: ATHLETE,
      weekly: {
        totalDistance: 50,
        totalVertical: 900,
        _features: {
          overallWeeklyReadiness: 72,
          weeklyLoadDensity: 48,
          longRunReadinessScore: 70,
          coreSupportIndex: 15,
          coreDurationMin: 0,
          supportLoadIndex: 0,
        },
      },
      weeklySignals: WEEKLY_HISTORY,
      sessionSignals: [{
        date: new Date("2026-06-10T18:00:00"),
        activityType: "Strength",
        durationSec: 35 * 60,
        distanceKm: 0,
        strengthFocus: ["core"],
      }],
      races: [TARGET_RACE],
      targetRace: TARGET_RACE,
      targetWeekId: "2026-W25",
      activePlan: {
        weekId: "2026-W24",
        planItems: [{
          workoutId: "wed_core",
          day: "wed",
          type: "strength",
          focus: "core_stability",
          targetKm: 0,
          targetDurationMin: 30,
          targetVertM: 0,
        }],
      },
    });

    expect(module.executionAssessment.summary.support.completedCount).toBe(1);
    expect(module.weeklyBlueprint.engineInputs.supportPrescription.evidence.completedPlannedSupport).toBe(true);
    expect(module.weeklyBlueprint.planItems.some(item => item.type === "strength")).toBe(false);
  });
});
