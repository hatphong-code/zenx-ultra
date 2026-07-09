import { describe, expect, it } from "vitest";
import { computeZenxScoreModel } from "./zenxScoreEngine";

describe("ZenX Score model v1", () => {
  const weeks = Array.from({ length:4 }, (_, i) => ({ weekId:`w${i}`, totalDistance:40, sessionCount:4, planAdherencePct:80 }));
  it("activates privately with sufficient APF and training evidence", () => {
    const model = computeZenxScoreModel({ apf:{ status:"active", score:65, subScores:{ trainingConsistency:70 } }, weeklySignals:weeks });
    expect(model.status).toBe("active");
    expect(model.score).toBeGreaterThanOrEqual(0);
    expect(model.score).toBeLessThanOrEqual(1000);
    expect(model.governance.publicEligible).toBe(false);
  });
  it("collects without fabricating a public score", () => {
    const model = computeZenxScoreModel({ apf:{ status:"collecting", score:20 } });
    expect(model.status).toBe("collecting");
    expect(model.missingEvidence).toContain("active_apf");
  });
});
