import { describe, expect, it } from "vitest";
import migration from "../../../scripts/migrateOutcomeLearningBaseline.cjs";

const { buildOutcomeLearningBaseline } = migration;

describe("outcome learning baseline migration", () => {
  it("preserves declared experience and excludes existing outcomes from future addition", () => {
    const result = buildOutcomeLearningBaseline({
      experience: { completedTrailRaces: 4, ultraCount: 3, longestCompletedKm: 100 },
    }, [
      { id: "old-finish", status: "completed", outcome: { status: "finished" } },
      { id: "old-dnf", status: "dnf", outcome: { status: "dnf" } },
      { id: "future", status: "registered" },
    ], new Date("2026-07-02T00:00:00Z"));
    expect(result.baseline).toMatchObject({
      status: "ready",
      strategy: "preserve_declared_exclude_prebaseline_outcomes",
      declared: { completedTrailRaces: 4, ultraCount: 3, longestCompletedKm: 100 },
      excludedOutcomeRaceIds: ["old-dnf", "old-finish"],
    });
  });

  it("recovers the original declared values from the legacy lazy baseline", () => {
    const result = buildOutcomeLearningBaseline({
      experience: {
        completedTrailRaces: 6,
        outcomeLearningBaseline: { completedTrailRaces: 4, ultraCount: 3, longestCompletedKm: 100 },
      },
    }, []);
    expect(result.baseline.declared.completedTrailRaces).toBe(4);
    expect(result.warnings).toContain("recovered_legacy_lazy_baseline");
  });

  it("is idempotent once the baseline is ready", () => {
    const ready = { version: "outcome_learning_baseline_v1", status: "ready", declared: {} };
    expect(buildOutcomeLearningBaseline({ experience: { outcomeLearningBaseline: ready } }, [])).toEqual({
      action: "skip", baseline: ready, reason: "already_ready",
    });
  });
});
