import { describe, expect, it } from "vitest";
import { buildWeeklyPlanBlueprint, dedupeSessionSignals, matchPlanToActuals } from "./planEngine";

const ATHLETE_STRONG = {
  experience: { level: "Intermediate" },
  _features: {
    adaptationCapacityScore: 82,
    fatigueTolerance: 74,
    injuryRiskSensitivity: 18,
  },
};

const ATHLETE_RISKY = {
  experience: { level: "Intermediate" },
  _features: {
    adaptationCapacityScore: 45,
    fatigueTolerance: 42,
    injuryRiskSensitivity: 76,
  },
};

const WEEKLY_STABLE = {
  totalDistance: 50,
  totalVertical: 900,
  _features: {
    overallWeeklyReadiness: 72,
    weeklyLoadDensity: 58,
    longRunReadinessScore: 70,
  },
};

const WEEKLY_FATIGUED = {
  totalDistance: 64,
  totalVertical: 1200,
  _features: {
    overallWeeklyReadiness: 28,
    weeklyLoadDensity: 82,
    longRunReadinessScore: 30,
  },
};

const WEEKLY_LOW_READINESS_ONLY = {
  totalDistance: 50,
  totalVertical: 900,
  _features: {
    overallWeeklyReadiness: 31,
    weeklyLoadDensity: 28,
    longRunReadinessScore: 44,
  },
};

describe("buildWeeklyPlanBlueprint", () => {
  it("builds a deterministic build-week frame inside progression guardrails", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Build" },
      targetWeekId: "2026-W25",
    });

    expect(blueprint.targetWeekId).toBe("2026-W25");
    expect(blueprint.riskLevel).toBe("normal");
    expect(blueprint.weekTargets.totalKm).toBeGreaterThan(50);
    expect(blueprint.weekTargets.totalKm).toBeLessThanOrEqual(56);
    expect(blueprint.planItems).toHaveLength(8);
    expect(blueprint.planItems.filter(item => item.day === "wed")).toHaveLength(2);
    expect(blueprint.planItems.some(item => item.type === "tempo")).toBe(true);
    expect(blueprint.guardrails.allowHighIntensity).toBe(true);
  });

  it("deloads and removes quality intensity when readiness or injury risk is high", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_RISKY,
      weekly: WEEKLY_FATIGUED,
      blockResult: { currentBlock: "Build" },
      targetWeekId: "2026-W25",
    });

    expect(blueprint.riskLevel).toBe("high");
    expect(blueprint.riskFlags).toContain("readiness_below_35");
    expect(blueprint.riskFlags).toContain("high_injury_risk");
    expect(blueprint.weekTargets.totalKm).toBeLessThan(64);
    expect(blueprint.guardrails.allowHighIntensity).toBe(false);
    expect(blueprint.planItems.some(item => item.type === "tempo" || item.type === "interval")).toBe(false);
  });

  it("keeps ultra base volume viable when readiness is low but injury load is controlled", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_LOW_READINESS_ONLY,
      blockResult: { currentBlock: "Base" },
      targetWeekId: "2026-W25",
    });

    expect(blueprint.riskLevel).toBe("moderate");
    expect(blueprint.riskFlags).toContain("readiness_below_35");
    expect(blueprint.weekTargets.totalKm).toBeGreaterThanOrEqual(49);
    expect(blueprint.weekTargets.totalKm).toBeLessThanOrEqual(50.5);
    expect(blueprint.guardrails.allowHighIntensity).toBe(false);
    expect(blueprint.planItems.some(item => item.type === "tempo" || item.type === "interval")).toBe(false);
  });

  it("locks current-week completed activities into the generated plan frame", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Build" },
      targetWeekId: "2026-W25",
      sessionSignals: [{
        date: new Date(2026, 5, 15),
        distanceKm: 12.687,
        elevationGainM: 83,
        durationSec: 5940,
        activityType: "Run",
      }],
    });

    const monday = blueprint.planItems.find(item => item.day === "mon");
    expect(monday.type).toBe("easy");
    expect(monday.targetKm).toBe(12.7);
    expect(monday.targetVertM).toBe(83);
    expect(monday.note).toContain("Completed before plan generation");
    expect(blueprint.lockedActuals).toEqual([
      expect.objectContaining({ day: "mon", actualKm: 12.7 }),
    ]);
    expect(blueprint.weekTargets.totalKm).toBeGreaterThanOrEqual(blueprint.guardrails.minWeeklyKm - 0.5);
    expect(blueprint.weekTargets.totalKm).toBeLessThanOrEqual(blueprint.guardrails.maxWeeklyKm + 0.5);
  });

  it("uses athlete tolerance memory to raise viable volume within guardrails", () => {
    const baseline = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Build" },
      targetWeekId: "2026-W25",
    });
    const calibrated = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Build" },
      targetWeekId: "2026-W25",
      coachPreferences: { volumeToleranceBias: 0.04, longRunToleranceBias: 0.02 },
    });

    expect(calibrated.weekTargets.totalKm).toBeGreaterThan(baseline.weekTargets.totalKm);
    expect(calibrated.weekTargets.totalKm).toBeLessThanOrEqual(56);
    expect(calibrated.weekTargets.longRunKm).toBeGreaterThan(baseline.weekTargets.longRunKm);
    expect(calibrated.engineInputs.coachPreferences.feedbackCount).toBe(0);
  });

  it("lets too-easy feedback lift controlled moderate-risk plans", () => {
    const baseline = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_LOW_READINESS_ONLY,
      blockResult: { currentBlock: "Base" },
      targetWeekId: "2026-W25",
    });
    const calibrated = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_LOW_READINESS_ONLY,
      blockResult: { currentBlock: "Base" },
      targetWeekId: "2026-W25",
      coachPreferences: { volumeToleranceBias: 0.08, longRunToleranceBias: 0.02 },
    });

    expect(baseline.riskLevel).toBe("moderate");
    expect(calibrated.riskLevel).toBe("moderate");
    expect(calibrated.weekTargets.totalKm).toBeGreaterThan(baseline.weekTargets.totalKm + 1);
    expect(calibrated.weekTargets.totalKm).toBeLessThanOrEqual(54);
  });

  it("preserves longer long-run intent when early-week actuals are locked", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Build" },
      targetWeekId: "2026-W25",
      coachPreferences: { volumeToleranceBias: 0.08, longRunToleranceBias: 0.08 },
      sessionSignals: [{
        date: new Date(2026, 5, 15),
        distanceKm: 15.6,
        elevationGainM: 83,
        durationSec: 5940,
        activityType: "Run",
      }],
    });

    const saturday = blueprint.planItems.find(item => item.day === "sat");
    expect(saturday.type).toBe("long");
    expect(saturday.targetKm).toBeGreaterThanOrEqual(15);
    expect(saturday.targetKm).toBeLessThanOrEqual(blueprint.weekTargets.totalKm * 0.40);
    expect(saturday.targetDurationMin).toBeGreaterThanOrEqual(120);
    expect(blueprint.weekTargets.totalKm).toBeGreaterThan(52);
  });

  it("bases ultra-trail long runs on race target and completed long-run history", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_LOW_READINESS_ONLY,
      blockResult: { currentBlock: "Base" },
      targetRace: { name: "Ultra Trail 100K", structure: { distanceKm: 100, verticalGainM: 4500 }, status: "target" },
      targetWeekId: "2026-W25",
      sessionSignals: [{
        date: new Date(2026, 5, 15),
        distanceKm: 15.6,
        elevationGainM: 83,
        durationSec: 5940,
        activityType: "TrailRun",
      }],
    });

    const saturday = blueprint.planItems.find(item => item.day === "sat");
    expect(saturday.type).toBe("long");
    expect(saturday.targetKm).toBeGreaterThanOrEqual(15);
    expect(saturday.targetKm).toBeLessThanOrEqual(blueprint.weekTargets.totalKm * 0.36);
    expect(saturday.targetDurationMin).toBeGreaterThanOrEqual(120);
    expect(saturday.targetDurationMin).toBeLessThanOrEqual(240);
    expect(blueprint.engineInputs.longRunModel.raceDistanceKm).toBe(100);
    expect(blueprint.engineInputs.longRunModel.previousLongRunKm).toBe(15.6);
    expect(blueprint.engineInputs.longRunModel.effortKm).toBeGreaterThan(saturday.targetKm);
  });

  it("uses intensity feedback to suppress quality work without cutting volume", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Build" },
      targetWeekId: "2026-W25",
      coachPreferences: { intensityToleranceBias: -0.1 },
    });

    expect(blueprint.riskLevel).toBe("normal");
    expect(blueprint.guardrails.allowHighIntensity).toBe(false);
    expect(blueprint.planItems.some(item => item.type === "tempo" || item.type === "interval")).toBe(false);
    expect(blueprint.weekTargets.totalKm).toBeGreaterThan(50);
  });

  it("respects chat-captured unavailable days by moving the planned session", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Build" },
      targetWeekId: "2026-W25",
      planningContext: { unavailableDays: ["thu"], preferredSessionCount: 5 },
    });

    expect(blueprint.planItems.find(item => item.day === "thu").type).toBe("rest");
    expect(blueprint.planItems.some(item => item.note?.includes("Moved from THU"))).toBe(true);
    expect(blueprint.engineInputs.planningContext.unavailableDays).toEqual(["thu"]);
  });

  it("turns user-reported pain into a safety guardrail instead of progression", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Build" },
      targetWeekId: "2026-W25",
      planningContext: { currentPainOrIllness: "Đau gối phải sau buổi downhill." },
    });

    expect(blueprint.riskLevel).toBe("high");
    expect(blueprint.riskFlags).toContain("user_reported_pain_or_illness");
    expect(blueprint.guardrails.allowHighIntensity).toBe(false);
  });

  it("uses rolling load baseline when the last completed week understates recent training", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_LOW_READINESS_ONLY,
      blockResult: { currentBlock: "Base", weeklyTrend: { avgKm: 62, avgVertical: 1200, weeksAnalysed: 4 } },
      targetRace: { name: "Ultra Trail 100K", structure: { distanceKm: 100, verticalGainM: 4500 }, status: "target" },
      targetWeekId: "2026-W25",
      sessionSignals: [{
        date: new Date(2026, 5, 15),
        distanceKm: 15.6,
        elevationGainM: 83,
        durationSec: 5940,
        activityType: "TrailRun",
      }],
    });

    const easyRuns = blueprint.planItems.filter(item => item.type === "easy" && item.day !== "mon");
    expect(blueprint.engineInputs.baselineKm).toBeGreaterThan(50);
    expect(blueprint.weekTargets.totalKm).toBeGreaterThan(55);
    expect(Math.min(...easyRuns.map(item => item.targetKm))).toBeGreaterThanOrEqual(6.5);
  });

  it("uses completed 4-week rolling history as the primary load baseline instead of one low week", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: {
        totalDistance: 20,
        totalVertical: 300,
        _features: {
          overallWeeklyReadiness: 68,
          weeklyLoadDensity: 34,
          longRunReadinessScore: 64,
        },
      },
      weeklySignals: [
        { weekId: "2026-W27", totalDistance: 20, totalVertical: 300, longestRunKm: 8 },
        { weekId: "2026-W26", totalDistance: 58, totalVertical: 1200, longestRunKm: 22 },
        { weekId: "2026-W25", totalDistance: 54, totalVertical: 1100, longestRunKm: 20 },
        { weekId: "2026-W24", totalDistance: 50, totalVertical: 900, longestRunKm: 18 },
      ],
      blockResult: { currentBlock: "Base" },
      targetRace: { name: "VTM 70K", structure: { distanceKm: 70, verticalGainM: 2470 }, status: "registered" },
      targetWeekId: "2026-W28",
    });

    expect(blueprint.engineInputs.loadBaselineSources.weeklyWeeksAnalysed).toBe(4);
    expect(blueprint.engineInputs.baselineKm).toBeGreaterThan(44);
    expect(blueprint.weekTargets.totalKm).toBeGreaterThan(44);
    expect(blueprint.weekTargets.totalKm).toBeLessThan(60);
  });

  it("does not turn low long-run readiness alone into a high-risk weekly deload", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: {
        totalDistance: 56.8,
        totalVertical: 900,
        _features: {
          overallWeeklyReadiness: 31,
          weeklyLoadDensity: 28,
          longRunReadinessScore: 20,
        },
      },
      blockResult: { currentBlock: "Base" },
      targetRace: { name: "Ultra Trail 100K", structure: { distanceKm: 100, verticalGainM: 4500 }, status: "target" },
      targetWeekId: "2026-W25",
      coachPreferences: { volumeToleranceBias: 0.08, longRunToleranceBias: 0.08 },
      sessionSignals: [{
        date: new Date(2026, 5, 15),
        distanceKm: 15.6,
        elevationGainM: 83,
        durationSec: 5940,
        activityType: "TrailRun",
      }],
    });

    const easyRuns = blueprint.planItems.filter(item => item.type === "easy" && item.day !== "mon");
    const saturday = blueprint.planItems.find(item => item.day === "sat");
    const sunday = blueprint.planItems.find(item => item.day === "sun");
    const tuesday = blueprint.planItems.find(item => item.day === "tue");
    const thursday = blueprint.planItems.find(item => item.day === "thu");
    const friday = blueprint.planItems.find(item => item.day === "fri");
    expect(blueprint.riskLevel).toBe("moderate");
    expect(blueprint.riskFlags).toContain("low_long_run_readiness");
    expect(blueprint.weekTargets.totalKm).toBeGreaterThan(56);
    expect(blueprint.weekTargets.totalVertM).toBeGreaterThan(1000);
    expect(blueprint.engineInputs.verticalModel.raceVertPerKm).toBe(45);
    expect(blueprint.planItems.some(item => item.type === "crosstrain")).toBe(false);
    expect(Math.min(...easyRuns.map(item => item.targetKm))).toBeGreaterThanOrEqual(5.5);
    expect(new Set(easyRuns.map(item => item.targetKm)).size).toBeGreaterThan(1);
    expect(friday.type).toBe("rest");
    expect(thursday.targetKm).toBeGreaterThan(tuesday.targetKm);
    expect(saturday.targetVertM).toBeGreaterThan(sunday.targetVertM);
    expect(sunday.targetVertM).toBeGreaterThan(tuesday.targetVertM);
    expect(saturday.note).toContain("treadmill 12-18%");
    expect(sunday.note).toContain("D+ top-up");
  });

  it("ignores stale recovery block classification when the completed baseline week is not a deload", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: {
        totalDistance: 50,
        totalVertical: 900,
        _features: {
          overallWeeklyReadiness: 31,
          weeklyLoadDensity: 28,
          longRunReadinessScore: 20,
        },
      },
      blockResult: { currentBlock: "Recovery" },
      targetRace: { name: "UTMB CCC", structure: { distanceKm: 100, verticalGainM: 6100 }, status: "target" },
      targetWeekId: "2026-W25",
      coachPreferences: { volumeToleranceBias: 0.08, longRunToleranceBias: 0.08, verticalToleranceBias: 0.08 },
      sessionSignals: [{
        date: new Date(2026, 5, 15),
        distanceKm: 15.6,
        elevationGainM: 83,
        durationSec: 5940,
        activityType: "TrailRun",
      }],
    });

    expect(blueprint.block).toBe("Base");
    expect(blueprint.weekTargets.totalKm).toBeGreaterThan(49);
    expect(blueprint.weekTargets.totalVertM).toBeGreaterThan(1000);
    expect(blueprint.planItems.some(item => item.type === "crosstrain")).toBe(false);
  });

  it("places the long run on the athlete's preferred long-run day", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: {
        ...ATHLETE_STRONG,
        trainingPreferences: { preferredLongRunDay: "sun" },
      },
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Base" },
      targetRace: { name: "UTMB CCC", structure: { distanceKm: 100, verticalGainM: 6100 }, status: "target" },
      targetWeekId: "2026-W25",
      coachPreferences: { volumeToleranceBias: 0.08, longRunToleranceBias: 0.08, verticalToleranceBias: 0.08 },
    });

    const saturday = blueprint.planItems.find(item => item.day === "sat");
    const sunday = blueprint.planItems.find(item => item.day === "sun");

    expect(blueprint.engineInputs.preferredLongRunDay).toBe("sun");
    expect(sunday.type).toBe("long");
    expect(sunday.targetKm).toBe(blueprint.weekTargets.longRunKm);
    expect(saturday.type).not.toBe("long");
    expect(saturday.targetVertM).toBeGreaterThan(0);
  });

  it("uses macro week strategy as the weekly target while preserving readiness guardrails", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Base" },
      targetRace: { name: "UTMB CCC", structure: { distanceKm: 100, verticalGainM: 6100 }, status: "target" },
      targetWeekId: "2026-W25",
      macroWeek: {
        weekId: "2026-W25",
        macroWeek: 5,
        phase: "Build",
        block: "Build",
        plannedKm: 61,
        plannedVertM: 2100,
        longRunKm: 20,
      },
      levelAssessment: {
        selfDeclaredLevel: "intermediate",
        inferredLevel: "advanced",
        planningLevel: "advanced",
        confidence: 78,
        mismatch: "under_declared",
      },
    });

    expect(blueprint.block).toBe("Build");
    expect(blueprint.weekTargets.totalKm).toBeGreaterThan(58);
    expect(blueprint.weekTargets.totalVertM).toBeGreaterThan(1800);
    expect(blueprint.engineInputs.macroWeek.phase).toBe("Build");
    expect(blueprint.engineInputs.levelAssessment.planningLevel).toBe("advanced");
  });

  it("treats compensated or over-completed execution as capacity evidence for the next plan", () => {
    const baseline = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Base" },
      targetWeekId: "2026-W25",
    });
    const adjusted = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Base" },
      targetWeekId: "2026-W25",
      executionAssessment: {
        weekId: "2026-W24",
        summary: {
          executionScore: 86,
          capacityEvidence: true,
          compensatedCount: 1,
          overCompletedCount: 1,
          underCapacity: false,
          availabilityMiss: false,
          recommendation: "hold_or_progress_load",
        },
      },
    });

    expect(adjusted.weekTargets.totalKm).toBeGreaterThan(baseline.weekTargets.totalKm);
    expect(adjusted.engineInputs.executionAssessment.adjustmentBias.volume).toBeGreaterThan(0);
  });

  it("rebases weekly target when early locked actuals would otherwise squeeze remaining ultra runs", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: {
        ...ATHLETE_STRONG,
        trainingPreferences: { preferredLongRunDay: "sun" },
      },
      weekly: WEEKLY_LOW_READINESS_ONLY,
      blockResult: { currentBlock: "Base" },
      targetRace: { name: "UTMB CCC", structure: { distanceKm: 100, verticalGainM: 6100 }, status: "target" },
      targetWeekId: "2026-W25",
      sessionSignals: [
        {
          date: new Date(2026, 5, 15),
          distanceKm: 15.6,
          elevationGainM: 83,
          durationSec: 5940,
          activityType: "Run",
        },
        {
          date: new Date(2026, 5, 16),
          distanceKm: 18,
          elevationGainM: 19,
          durationSec: 7200,
          activityType: "TrailRun",
        },
      ],
    });

    const thu = blueprint.planItems.find(item => item.day === "thu");
    const fri = blueprint.planItems.find(item => item.day === "fri");
    const sat = blueprint.planItems.find(item => item.day === "sat");
    const sun = blueprint.planItems.find(item => item.day === "sun");

    expect(blueprint.weekTargets.totalKm).toBeGreaterThan(56);
    expect(thu.targetKm).toBeGreaterThanOrEqual(5.5);
    expect(fri.type === "rest" || fri.targetKm >= 5.5).toBe(true);
    expect(sat.targetKm).toBeGreaterThanOrEqual(5.5);
    expect(sun.type).toBe("long");
    expect(sun.targetKm).toBeGreaterThanOrEqual(10);
  });

  it("consolidates mid-week low remaining volume instead of creating micro-run workouts", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: {
        totalDistance: 40,
        totalVertical: 500,
        _features: {
          overallWeeklyReadiness: 24,
          weeklyLoadDensity: 82,
          longRunReadinessScore: 30,
        },
      },
      blockResult: { currentBlock: "Base" },
      targetRace: { name: "VTM 70K", structure: { distanceKm: 70, verticalGainM: 2470 }, status: "registered" },
      targetWeekId: "2026-W28",
      macroWeek: {
        weekId: "2026-W28",
        phase: "Base",
        block: "Base",
        plannedKm: 20.2,
        plannedVertM: 247,
        longRunKm: 7,
      },
      sessionSignals: [{
        date: new Date("2026-07-06T06:00:00"),
        distanceKm: 10.2,
        elevationGainM: 16,
        durationSec: 70 * 60,
        activityType: "Run",
      }],
    });

    const runItems = blueprint.planItems.filter(item => item.targetKm > 0);
    const unlockedRuns = runItems.filter(item => !item.locked);

    expect(blueprint.weekTargets.totalKm).toBeGreaterThanOrEqual(17.5);
    expect(blueprint.weekTargets.totalKm).toBeLessThanOrEqual(21.5);
    expect(runItems.find(item => item.day === "mon")?.locked).toBe(true);
    expect(unlockedRuns.length).toBeLessThanOrEqual(2);
    expect(Math.min(...unlockedRuns.map(item => item.targetKm))).toBeGreaterThanOrEqual(3);
    expect(blueprint.planItems.some(item => item.targetKm > 0 && item.targetKm < 1)).toBe(false);
  });

  it("makes too-easy and longer-long-run feedback materially affect guarded low-volume plans", () => {
    const args = {
      athlete: ATHLETE_STRONG,
      weekly: {
        totalDistance: 40,
        totalVertical: 500,
        _features: {
          overallWeeklyReadiness: 24,
          weeklyLoadDensity: 82,
          longRunReadinessScore: 30,
        },
      },
      blockResult: { currentBlock: "Base" },
      targetRace: { name: "VTM 70K", structure: { distanceKm: 70, verticalGainM: 2470 }, status: "registered" },
      targetWeekId: "2026-W28",
      macroWeek: {
        weekId: "2026-W28",
        phase: "Base",
        block: "Base",
        plannedKm: 20.2,
        plannedVertM: 247,
        longRunKm: 7,
      },
      sessionSignals: [{
        date: new Date("2026-07-06T06:00:00"),
        distanceKm: 10.2,
        elevationGainM: 16,
        durationSec: 70 * 60,
        activityType: "Run",
      }],
    };
    const baseline = buildWeeklyPlanBlueprint(args);
    const adjusted = buildWeeklyPlanBlueprint({
      ...args,
      coachPreferences: {
        volumeToleranceBias: 0.10,
        longRunToleranceBias: 0.08,
        lastFeedbackReason: "too_easy+prefer_longer_long_run",
        feedbackCount: 1,
      },
    });

    expect(baseline.riskLevel).toBe("high");
    expect(adjusted.riskLevel).toBe("moderate");
    expect(adjusted.engineInputs.guardedPositiveReview).toBe(true);
    expect(adjusted.weekTargets.totalKm).toBeGreaterThan(baseline.weekTargets.totalKm + 5);
    expect(adjusted.weekTargets.totalKm).toBeLessThanOrEqual(30);
    expect(adjusted.weekTargets.longRunKm).toBeGreaterThan(baseline.weekTargets.longRunKm + 2);
    expect(adjusted.planItems.some(item => item.targetKm > 0 && item.targetKm < 1)).toBe(false);
  });

  it("makes too-easy plus longer-long-run feedback visibly change a rebased replacement plan", () => {
    const baseArgs = {
      athlete: {
        ...ATHLETE_STRONG,
        trainingPreferences: { preferredLongRunDay: "sun" },
      },
      weekly: WEEKLY_LOW_READINESS_ONLY,
      blockResult: { currentBlock: "Base" },
      targetRace: { name: "UTMB CCC", structure: { distanceKm: 100, verticalGainM: 6100 }, status: "target" },
      targetWeekId: "2026-W25",
      sessionSignals: [
        { date: new Date(2026, 5, 15), distanceKm: 15.6, elevationGainM: 83, durationSec: 5940, activityType: "Run" },
        { date: new Date(2026, 5, 16), distanceKm: 18, elevationGainM: 19, durationSec: 7200, activityType: "TrailRun" },
      ],
    };
    const baseline = buildWeeklyPlanBlueprint(baseArgs);
    const adjusted = buildWeeklyPlanBlueprint({
      ...baseArgs,
      coachPreferences: { volumeToleranceBias: 0.10, longRunToleranceBias: 0.08 },
    });

    const baseSunday = baseline.planItems.find(item => item.day === "sun");
    const adjustedSunday = adjusted.planItems.find(item => item.day === "sun");

    expect(adjusted.weekTargets.totalKm).toBeGreaterThan(baseline.weekTargets.totalKm + 1);
    expect(adjustedSunday.targetKm).toBeGreaterThan(baseSunday.targetKm);
  });

  it("reduces only when execution evidence shows repeated uncompensated under-capacity", () => {
    const baseline = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Base" },
      targetWeekId: "2026-W25",
    });
    const adjusted = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Base" },
      targetWeekId: "2026-W25",
      executionAssessment: {
        weekId: "2026-W24",
        summary: {
          executionScore: 35,
          capacityEvidence: false,
          compensatedCount: 0,
          overCompletedCount: 0,
          underCapacity: true,
          availabilityMiss: false,
          recommendation: "reduce_or_hold_load",
        },
      },
    });

    expect(adjusted.weekTargets.totalKm).toBeLessThan(baseline.weekTargets.totalKm);
    expect(adjusted.engineInputs.executionAssessment.adjustmentBias.volume).toBeLessThan(0);
  });
});

describe("multi-workout day adherence", () => {
  it("canonicalizes a legacy rest placeholder beside a completed workout", () => {
    const planItems = [
      { workoutId: "mon_rest", day: "mon", type: "rest", targetKm: 0, targetDurationMin: 0, targetVertM: 0 },
      { workoutId: "tue_easy", day: "tue", type: "easy", targetKm: 17, targetDurationMin: 118, targetVertM: 68 },
      { workoutId: "mon_easy", day: "mon", type: "easy", targetKm: 12.3, targetDurationMin: 111, targetVertM: 13 },
    ];
    const result = matchPlanToActuals(planItems, "2026-W26", [
      {
        derivedFromId: "strava_mon",
        date: new Date("2026-06-22T13:00:00Z"),
        activityType: "Run",
        distanceKm: 12.288,
        durationSec: 111 * 60,
        elevationGainM: 13,
      },
    ]);

    expect(result.dayResults.map(item => item.workoutId)).toEqual(["mon_easy", "tue_easy"]);
    expect(result.dayResults[0].status).toBe("done");
    expect(result.dayResults.some(item => item.status === "bonus")).toBe(false);
    expect(result.weekSummary.totalActualKm).toBe(12.3);
  });

  it("matches an easy run and core session independently on the same day", () => {
    const planItems = [
      { workoutId: "wed_easy", day: "wed", type: "easy", targetKm: 6, targetDurationMin: 42, targetVertM: 0 },
      { workoutId: "wed_core", day: "wed", type: "strength", targetKm: 0, targetDurationMin: 30, targetVertM: 0, focus: "core_stability" },
    ];
    const result = matchPlanToActuals(planItems, "2026-W25", [
      { date: new Date("2026-06-17T07:00:00"), activityType: "Run", distanceKm: 6.1, durationSec: 43 * 60 },
      { date: new Date("2026-06-17T18:00:00"), activityType: "Strength", distanceKm: 0, durationSec: 32 * 60, strengthFocus: ["core"] },
    ]);

    expect(result.dayResults).toHaveLength(2);
    expect(result.dayResults.find(item => item.workoutId === "wed_easy")?.status).toBe("done");
    expect(result.dayResults.find(item => item.workoutId === "wed_core")?.status).toBe("done");
    expect(result.weekSummary.completedCount).toBe(2);
  });

  it("aggregates split same-day run activities into one planned workout fulfillment", () => {
    const planItems = [
      { workoutId: "wed_easy_vert", day: "wed", type: "easy", targetKm: 10, targetDurationMin: 75, targetVertM: 200 },
    ];
    const result = matchPlanToActuals(planItems, "2026-W25", [
      {
        derivedFromId: "strava_distance",
        date: new Date("2026-06-17T07:00:00"),
        activityType: "Run",
        distanceKm: 10,
        durationSec: 60 * 60,
        elevationGainM: 30,
      },
      {
        derivedFromId: "strava_vert_topup",
        date: new Date("2026-06-17T18:00:00"),
        activityType: "Hike",
        distanceKm: 2,
        durationSec: 35 * 60,
        elevationGainM: 180,
      },
    ]);

    const workout = result.dayResults[0];
    expect(workout.status).toBe("done");
    expect(workout.actualKm).toBe(12);
    expect(workout.actualVertM).toBe(210);
    expect(workout.actualDurationMin).toBe(95);
    expect(workout.actuals).toHaveLength(2);
    expect(workout.fulfillment).toMatchObject({
      mode: "split_activity",
      activityCount: 2,
      activityIds: ["strava_distance", "strava_vert_topup"],
      hasElevationData: true,
    });
    expect(result.weekSummary.completedCount).toBe(1);
    expect(result.weekSummary.totalActualKm).toBe(12);
  });

  it("keeps a vertical-target workout short when split activities do not cover D+", () => {
    const result = matchPlanToActuals([
      { workoutId: "wed_easy_vert", day: "wed", type: "easy", targetKm: 10, targetDurationMin: 75, targetVertM: 200 },
    ], "2026-W25", [
      { derivedFromId: "run", date: new Date("2026-06-17T07:00:00"), activityType: "Run", distanceKm: 10.5, durationSec: 65 * 60, elevationGainM: 40 },
      { derivedFromId: "walk", date: new Date("2026-06-17T18:00:00"), activityType: "Walk", distanceKm: 1, durationSec: 20 * 60, elevationGainM: 30 },
    ]);

    expect(result.dayResults[0].actualKm).toBe(11.5);
    expect(result.dayResults[0].actualVertM).toBe(70);
    expect(result.dayResults[0].status).toBe("short");
    expect(result.weekSummary.completedCount).toBe(0);
  });

  it("does not let a run complete a planned core or cross-train workout", () => {
    const planItems = [
      { workoutId: "wed_core", day: "wed", type: "strength", targetKm: 0, targetDurationMin: 30, targetVertM: 0 },
      { workoutId: "wed_cross", day: "wed", type: "crosstrain", targetKm: 0, targetDurationMin: 40, targetVertM: 0 },
    ];
    const result = matchPlanToActuals(planItems, "2026-W25", [
      { date: new Date("2026-06-17T07:00:00"), activityType: "Run", distanceKm: 8, durationSec: 55 * 60 },
    ]);

    expect(result.dayResults.every(item => item.status === "missed")).toBe(true);
    expect(result.weekSummary.completedCount).toBe(0);
  });
});

describe("duplicate session signal protection", () => {
  it("deduplicates the same activity across duplicate signal documents", () => {
    const activity = {
      date: new Date("2026-06-22T06:00:00"),
      activityType: "Run",
      distanceKm: 12,
      durationSec: 75 * 60,
      elevationGainM: 120,
      avgHr: 142,
    };
    const signals = [
      { ...activity, derivedFromId: "strava_123" },
      { ...activity, derivedFromId: "legacy_copy_123" },
    ];

    expect(dedupeSessionSignals(signals)).toHaveLength(1);
  });

  it("locks a duplicated current-week actual only once", () => {
    const activity = {
      date: new Date("2026-06-22T06:00:00"),
      activityType: "Run",
      distanceKm: 12,
      durationSec: 75 * 60,
      elevationGainM: 120,
      avgHr: 142,
    };
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Base" },
      targetWeekId: "2026-W26",
      sessionSignals: [
        { ...activity, derivedFromId: "strava_123" },
        { ...activity, derivedFromId: "legacy_copy_123" },
      ],
    });

    const mondayActuals = blueprint.planItems.filter(item => item.day === "mon" && item.locked);
    expect(mondayActuals).toHaveLength(1);
    expect(mondayActuals[0].targetKm).toBe(12);
    expect(blueprint.lockedActuals.filter(item => item.day === "mon")).toHaveLength(1);
  });
});

describe("support-work prescription", () => {
  it.each([
    ["Base", 40],
    ["Build", 35],
    ["Peak", 20],
  ])("adds phase-appropriate core work in %s when recent core support is missing", (phase, durationMin) => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: {
        ...WEEKLY_STABLE,
        _features: {
          ...WEEKLY_STABLE._features,
          coreSupportIndex: 15,
          coreDurationMin: 0,
          strengthDurationMin: 0,
          supportLoadIndex: 0,
        },
      },
      macroWeek: { weekId: "2026-W25", phase, block: phase, plannedKm: 52, plannedVertM: 900 },
      targetWeekId: "2026-W25",
    });

    const core = blueprint.planItems.find(item => item.type === "strength");
    expect(core?.focus).toBe("core_stability");
    expect(core?.targetDurationMin).toBe(durationMin);
    expect(blueprint.engineInputs.supportPrescription.reason).toMatch(/core/);
  });

  it("uses low-impact cross-training in an authoritative Recovery macro week", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      macroWeek: { weekId: "2026-W25", phase: "Recovery", block: "Recovery", plannedKm: 38, plannedVertM: 500 },
      targetWeekId: "2026-W25",
    });

    expect(blueprint.block).toBe("Recovery");
    expect(blueprint.planItems.some(item => item.type === "crosstrain")).toBe(true);
    expect(blueprint.engineInputs.supportPrescription.reason).toBe("recovery_low_impact_aerobic");
  });

  it("does not stack more core or cross-training on top of high support load", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: {
        ...WEEKLY_STABLE,
        _features: {
          ...WEEKLY_STABLE._features,
          supportLoadIndex: 82,
          coreSupportIndex: 80,
          crossTrainSupportIndex: 78,
          strengthDurationMin: 110,
          coreDurationMin: 55,
          crossTrainDurationMin: 160,
        },
      },
      macroWeek: { weekId: "2026-W25", phase: "Build", block: "Build", plannedKm: 52, plannedVertM: 900 },
      targetWeekId: "2026-W25",
    });

    expect(blueprint.riskFlags).toContain("high_support_load");
    expect(blueprint.planItems.some(item => ["strength", "crosstrain"].includes(item.type))).toBe(false);
    expect(blueprint.engineInputs.supportPrescription.reason).toBe("high_support_load_blocks_additional_support");
  });

  it("blocks prescriptive support sessions when pain or illness is reported", () => {
    const blueprint = buildWeeklyPlanBlueprint({
      athlete: ATHLETE_STRONG,
      weekly: WEEKLY_STABLE,
      blockResult: { currentBlock: "Recovery" },
      planningContext: { currentPainOrIllness: "Đau gối phải." },
      targetWeekId: "2026-W25",
    });

    expect(blueprint.planItems.some(item => ["strength", "crosstrain"].includes(item.type))).toBe(false);
    expect(blueprint.engineInputs.supportPrescription.reason).toBe("pain_or_illness_blocks_prescriptive_support");
  });
});
