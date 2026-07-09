import { describe, expect, it } from "vitest";
import {
  summarizeGearMatrixPreview,
  summarizeMode1Evidence,
  summarizeServiceMerge,
} from "./adminImportValidation";

describe("adminImportValidation", () => {
  it("flags low-confidence race evidence for admin review", () => {
    const summary = summarizeMode1Evidence({
      confidence: { reviewRequired: false },
      evidence: {
        sourceType: "race_book",
        sourceLabel: "Race book v1",
        fieldEvidence: [
          { field: "edition.eventStartDate", value: "2026-09-12", confidence: 0.95 },
          { field: "distances.0.elevationGain", value: 3200, confidence: 0.62, reviewRequired: true },
        ],
      },
    });

    expect(summary.sourceType).toBe("race_book");
    expect(summary.totalEvidence).toBe(2);
    expect(summary.reviewRequired).toBe(true);
    expect(summary.lowConfidenceCount).toBe(1);
    expect(summary.importantCoverage).toBe(2);
  });

  it("blocks zero-match service image merges", () => {
    expect(summarizeServiceMerge({ extracted: 3, matchedCount: 0, unmatchedRows: [{ code: "A1" }] }))
      .toMatchObject({ zeroMatchBlocked: true, healthy: false });
    expect(summarizeServiceMerge({ extracted: 3, matchedCount: 2, unmatchedRows: [{ code: "A3" }] }))
      .toMatchObject({ zeroMatchBlocked: false, warning: true });
  });

  it("summarizes gear matrix preview apply readiness", () => {
    const summary = summarizeGearMatrixPreview({
      stats: { rows: 4 },
      racePlans: [
        { race: { id: "50k" }, changes: [{ itemId: "jacket" }, { itemId: "phone" }] },
        { race: { id: "21k" }, changes: [] },
      ],
      unmappedRows: [],
    });

    expect(summary).toMatchObject({
      rows: 4,
      affectedRaceCount: 1,
      changeCount: 2,
      unmappedCount: 0,
      canApply: true,
    });
  });
});
