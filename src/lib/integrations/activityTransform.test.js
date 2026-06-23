import { describe, expect, it } from "vitest";
import {
  activityToSessionSignal,
  buildSessionContext,
  classifyFuelingRequirement,
  inferNight,
  manualActivityToActivity,
} from "./activityTransform";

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

describe("session context semantics", () => {
  it("treats an ordinary evening run as evening, not night adaptation", () => {
    expect(inferNight("2026-06-23T20:30:00", 2)).toEqual({
      isNightSession: false,
      nightHours: 0,
      eveningSession: true,
    });
  });

  it("counts a run continuing to 03:00 as overnight exposure", () => {
    expect(inferNight("2026-06-23T22:00:00", 5)).toEqual({
      isNightSession: true,
      nightHours: 3,
      eveningSession: false,
    });
  });

  it("classifies in-session fueling by duration rather than trail surface", () => {
    expect(classifyFuelingRequirement(60 * 60)).toBe("not_required");
    expect(classifyFuelingRequirement(90 * 60)).toBe("optional");
    expect(classifyFuelingRequirement(3 * 3600)).toBe("recommended");
  });

  it("keeps provider fueling data unknown instead of false", () => {
    const signal = activityToSessionSignal({
      id: "strava_1",
      provider: "strava",
      activityType: "Run",
      startDate: "2026-06-23T13:00:00Z",
      startDateLocal: "2026-06-23T20:00:00",
      movingTimeSec: 3 * 3600,
      distanceKm: 30,
    });
    expect(signal.fuelingRequirement).toBe("recommended");
    expect(signal.fuelingDataStatus).toBe("unknown");
    expect(signal.fuelingUsed).toBeNull();
  });
});
