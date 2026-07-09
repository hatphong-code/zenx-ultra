import { describe, expect, it } from "vitest";
import runtime from "../../../functions/apfRuntime.js";

describe("server APF runtime", () => {
  it("matches the activation gate", () => {
    const weeks = Array.from({ length:4 }, () => ({ totalDistance:50, totalVertical:1000, longestRunKm:22, sessionCount:4 }));
    expect(runtime.computeApfAssessment({ weeklySignals:weeks, sessions:[{ activityType:"run", terrainType:"road", distanceKm:20, movingTimeSec:7000 }] }).status).toBe("active");
  });
});
