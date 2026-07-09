import { describe, expect, it } from "vitest";
import { applyPostRaceTransitionToWeeklyBlueprint, buildPostRaceTransitionAssessment } from "./postRaceTransitionEngine";

const fromRace = { id: "r1", status: "completed", raceDate: "2026-06-29", structure: { distanceKm: 100 }, outcome: { status: "finished", source: "user" } };
const toRace = { id: "r2", status: "registered", raceDate: "2026-08-01", structure: { distanceKm: 80 } };

describe("post-race transition engine", () => {
  it("locks recovery after a finished 100K", () => {
    const assessment = buildPostRaceTransitionAssessment({ fromRace, toRace, now: new Date("2026-07-02"), seasonBridge: { mode: "compressed_bridge", toRaceId: "r2", duplicatePeakAllowed: false } });
    expect(assessment).toMatchObject({ phase: "recovery_lock", prescribedRecoveryDays: 14, remainingRecoveryDays: 11, bridgeMode: "compressed_bridge" });
    expect(assessment.guardrails).toMatchObject({ intensityAllowed: false, longRunAllowed: false, duplicatePeakAllowed: false });
  });

  it("uses partial DNF load and health cause conservatively", () => {
    const assessment = buildPostRaceTransitionAssessment({
      fromRace: { ...fromRace, status: "dnf", outcome: { status: "dnf", evidence: { distanceRatio: 0.4 } } },
      toRace, outcomeDetails: { dnfRootCause: "health" }, now: new Date("2026-07-02"),
    });
    expect(assessment.completionRatio).toBe(0.4);
    expect(assessment.prescribedRecoveryDays).toBe(14);
  });

  it("does not invent race load for scheduling DNS", () => {
    const assessment = buildPostRaceTransitionAssessment({
      fromRace: { ...fromRace, status: "dns", outcome: { status: "dns" } }, toRace,
      outcomeDetails: { dnsReason: "scheduling" }, now: new Date("2026-07-02"),
      seasonBridge: { mode: "full_rebuild", duplicatePeakAllowed: true },
    });
    expect(assessment).toMatchObject({ raceLoad: "none", prescribedRecoveryDays: 0, phase: "normal_build" });
  });

  it("preserves locked actuals and changes only future prescription", () => {
    const assessment = buildPostRaceTransitionAssessment({ fromRace, toRace, now: new Date("2026-07-02") });
    const blueprint = {
      targetWeekId: "2026-W27",
      planItems: [
        { workoutId: "mon", day: "mon", type: "long", targetKm: 30, targetDurationMin: 240, targetVertM: 1000, locked: true },
        { workoutId: "tue", day: "tue", type: "tempo", targetKm: 12, targetDurationMin: 75, targetVertM: 200 },
        { workoutId: "fri", day: "fri", type: "interval", targetKm: 10, targetDurationMin: 60, targetVertM: 100 },
        { workoutId: "sun", day: "sun", type: "long", targetKm: 25, targetDurationMin: 210, targetVertM: 900 },
      ],
      riskFlags: [],
    };
    const adjusted = applyPostRaceTransitionToWeeklyBlueprint(blueprint, assessment, { now: new Date("2026-07-02") });
    expect(adjusted.planItems[0]).toEqual(blueprint.planItems[0]);
    expect(adjusted.planItems.find(item => item.day === "tue")).toEqual(blueprint.planItems[1]);
    expect(adjusted.planItems.find(item => item.day === "fri").type).toBe("easy");
    expect(adjusted.planItems.find(item => item.day === "sun").type).toBe("easy");
    expect(adjusted.planItems.find(item => item.day === "sun").targetKm).toBeLessThanOrEqual(8);
  });
});
