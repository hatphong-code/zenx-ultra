import { describe, expect, it } from "vitest";
import {
  applyPlanningContextToAthlete,
  extractPlanningContextBlock,
  inferPlanningContextFromUserText,
  mergeCoachPlanningContext,
  mergePlanningContextIntoPreferences,
} from "./coachChatContext";

describe("coach chat planning context", () => {
  it("captures explicit Vietnamese schedule and terrain constraints", () => {
    const context = inferPlanningContextFromUserText(
      "Tôi bận thứ 3, không chạy được. Long run vào chủ nhật. Ngày thường tối đa 60 phút và không có dốc."
    );
    expect(context.preferredLongRunDay).toBe("sun");
    expect(context.unavailableDays).toContain("tue");
    expect(context.maxWeekdayDurationMin).toBe(60);
    expect(context.terrainAccess).toBe("flat_only");
  });

  it("extracts and removes the model planning context block", () => {
    const result = extractPlanningContextBlock(`Bạn nên giữ easy.\n<PLANNING_CONTEXT>
{"preferredSessionCount":5,"verticalPreference":"more","confidence":0.9,"sources":["assistant_extraction"]}
</PLANNING_CONTEXT>`);
    expect(result.visibleText).toBe("Bạn nên giữ easy.");
    expect(result.context.preferredSessionCount).toBe(5);
    expect(result.context.verticalPreference).toBe("more");
  });

  it("merges chat intent into engine-compatible athlete and tolerance inputs", () => {
    const context = mergeCoachPlanningContext(
      { unavailableDays: ["tue"], sources: ["user_text"] },
      { preferredLongRunDay: "sun", volumePreference: "more", intensityPreference: "less", confidence: 0.8 }
    );
    const athlete = applyPlanningContextToAthlete({ trainingPreferences: {} }, context);
    const preferences = mergePlanningContextIntoPreferences({}, context);
    expect(athlete.trainingPreferences.preferredLongRunDay).toBe("sun");
    expect(preferences.volumeToleranceBias).toBe(0.04);
    expect(preferences.intensityToleranceBias).toBe(-0.08);
    expect(preferences.chatPlanningContext.unavailableDays).toEqual(["tue"]);
  });
});
