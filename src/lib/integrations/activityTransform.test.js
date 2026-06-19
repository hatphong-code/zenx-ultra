import { describe, expect, it } from "vitest";
import { activityToSessionSignal, buildSessionContext, manualActivityToActivity } from "./activityTransform";

describe("manual support activity pipeline", () => {
  it("normalizes a JS Date and preserves core metadata", () => {
    const activity = manualActivityToActivity({
      date: new Date(2026, 5, 18),
      activityType: "strength",
      duration: 35,
      perceivedEffort: 6,
      strengthFocus: ["core"],
    }, "core-1");
    const signal = activityToSessionSignal({ ...activity, id: "manual_core-1" });

    expect(activity.startDate).toBe("2026-06-18T00:00:00.000Z");
    expect(signal.date).toBeInstanceOf(Date);
    expect(Number.isNaN(signal.date.getTime())).toBe(false);
    expect(signal.activityType).toBe("Strength");
    expect(signal.strengthFocus).toEqual(["core"]);
  });

  it("includes support focus and RPE in coach context", () => {
    const text = buildSessionContext([{
      weekId: "2026-W25",
      date: new Date("2026-06-18T00:00:00.000Z"),
      activityType: "Strength",
      distanceKm: 0,
      elevationGainM: 0,
      durationSec: 35 * 60,
      strengthFocus: ["core"],
      perceivedEffort: 6,
    }]);

    expect(text).toContain("focus:core");
    expect(text).toContain("RPE:6");
  });
});
