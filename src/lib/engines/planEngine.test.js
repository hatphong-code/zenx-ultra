import { describe, expect, it } from "vitest";
import { buildWeeklyPlanBlueprint } from "./planEngine";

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
    expect(blueprint.planItems).toHaveLength(7);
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
    expect(blueprint.weekTargets.totalKm).toBeGreaterThanOrEqual(44);
    expect(blueprint.weekTargets.totalKm).toBeLessThanOrEqual(46);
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
});
