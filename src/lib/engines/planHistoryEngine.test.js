import { describe, expect, it } from "vitest";
import { normalizePlanHistory } from "./planHistoryEngine";

describe("plan history lineage", () => {
  it("keeps every archived version from the same training week", () => {
    const history = normalizePlanHistory([
      { id: "v1", weekId: "2026-W27", status: "archived", planVersion: 1, planItems: [{}] },
      { id: "v2", weekId: "2026-W27", status: "archived", planVersion: 2, lineageId: "v1", parentPlanId: "v1", planItems: [{}] },
      { id: "draft", weekId: "2026-W27", status: "draft", planItems: [{}] },
    ]);
    expect(history.map(plan => plan.id)).toEqual(["v2", "v1"]);
    expect(history.every(plan => plan.lineageId === "v1")).toBe(true);
  });

  it("filters chat and empty artifacts from canonical plan history", () => {
    expect(normalizePlanHistory([
      { id: "chat", weekId: "2026-W27", status: "archived", type: "chat_plan", planItems: [{}] },
      { id: "empty", weekId: "2026-W27", status: "archived", planItems: [] },
    ])).toEqual([]);
  });
});
