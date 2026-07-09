import { describe, expect, it } from "vitest";
import { deriveFuelingLearningProfile } from "./fuelingLearningEngine";

describe("fueling learning profile", () => {
  it("keeps one ordinary observation in collecting state", () => {
    const profile = deriveFuelingLearningProfile([
      { id: "r1", outcome: { status: "finished" }, fuelingOutcome: { gelRatioPct: 45, gutIssues: "none" } },
    ]);
    expect(profile).toMatchObject({ status: "collecting", sampleCount: 1, ratioSampleCount: 1 });
  });

  it("activates after two ratio observations and uses their mean", () => {
    const profile = deriveFuelingLearningProfile([
      { id: "r1", outcome: { status: "finished" }, fuelingOutcome: { gelRatioPct: 40, gutIssues: "none" } },
      { id: "r2", outcome: { status: "finished" }, fuelingOutcome: { gelRatioPct: 50, gutIssues: "none" } },
    ]);
    expect(profile).toMatchObject({ status: "active", targetGelRatioPct: 45, gelRatioAdjustmentPoints: 0 });
  });

  it("applies an immediate bounded safety reduction after severe gut issues", () => {
    const profile = deriveFuelingLearningProfile([
      { id: "r1", outcome: { status: "dnf" }, fuelingOutcome: { gelRatioPct: 60, gutIssues: "severe" } },
    ]);
    expect(profile).toMatchObject({ status: "active", severeGutCount: 1, gelRatioAdjustmentPoints: -15 });
  });

  it("excludes DNS from fueling learning", () => {
    const profile = deriveFuelingLearningProfile([
      { id: "r1", outcome: { status: "dns" }, fuelingOutcome: { gelRatioPct: 60, gutIssues: "severe" } },
    ]);
    expect(profile).toMatchObject({ status: "collecting", sampleCount: 0 });
  });
});
