import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const require = createRequire(import.meta.url);
const { computeZenxScoreModel } = require("../../../functions/zenxScoreRuntime");
describe("ZenX Score server runtime", () => {
  it("keeps the production projection private", () => {
    const weeks = Array.from({length:4},()=>({totalDistance:30,sessionCount:3}));
    const result = computeZenxScoreModel({apf:{status:"active",score:55,subScores:{trainingConsistency:60}},weeklySignals:weeks});
    expect(result.status).toBe("active");
    expect(result.visibility).toBe("private");
  });
});
