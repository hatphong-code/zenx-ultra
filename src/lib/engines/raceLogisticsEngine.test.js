import { describe, expect, it } from "vitest";
import { deriveRaceLogistics, filterRaceLogistics } from "./raceLogisticsEngine";

describe("race logistics", () => {
  const checkpoints = [
    { _cpDocId:"cp1", cpLabel:"CP1", kmMark:20, cotHrsFromStart:5, hasFood:true },
    { _cpDocId:"cp2", cpLabel:"CP2", kmMark:42, cutoffArrivalDatetime:"2026-09-01T18:00:00", hasDroppingBag:true, services:["medical"] },
  ];
  it("summarizes official checkpoint and drop-bag evidence", () => {
    const result = deriveRaceLogistics({ checkpoints, lifecyclePhase:"preparation" });
    expect(result.summary).toMatchObject({ checkpointCount:2, dropBagCount:1, cutoffCoveragePct:100, officialRegistryCount:2 });
    expect(result.detailPriority).toBe("high");
  });
  it("filters drop-bag checkpoints without inventing one", () => {
    const { rows } = deriveRaceLogistics({ checkpoints });
    expect(filterRaceLogistics(rows, "drop_bag").map(row => row.label)).toEqual(["CP2"]);
    expect(rows[1].services).toContain("drop_bag");
  });
  it("marks legacy checkpoint provenance explicitly", () => {
    const result = deriveRaceLogistics({ checkpoints:[{ _legacy:true, cpLabel:"CP", kmMark:10 }] });
    expect(result.rows[0].provenance).toBe("legacy");
  });
});
