import { describe, expect, it } from "vitest";
import { assessOfflineRaceBundle, buildOfflineRaceBundle } from "./raceBundle";

describe("offline race bundle", () => {
  it("keeps only race-day essentials and a deterministic revision", () => {
    const bundle = buildOfflineRaceBundle({
      uid: "u1",
      race: { id: "r1", name: "Ultra", registryRevision: 4, structure: { distanceKm: 100 }, secret: "omit" },
      prediction: { finishProbabilityScore: 72, estimatedFinishHrs: 20, internal: "omit" },
      checkpoints: [{ cpLabel: "CP1", kmMark: 25 }],
      savedAt: new Date("2026-07-02T00:00:00Z"),
    });
    expect(bundle).toMatchObject({ version: "offline_race_bundle_v1", key: "u1:r1", revision: "4:1", race: { distanceKm: 100 }, prediction: { finishProbabilityScore: 72 } });
    expect(bundle.race.secret).toBeUndefined();
    expect(bundle.prediction.internal).toBeUndefined();
  });

  it("marks a bundle stale when race revision advances", () => {
    const bundle = buildOfflineRaceBundle({ uid:"u1", race:{ id:"r1", registryRevision:2 }, savedAt:new Date("2026-07-02T00:00:00Z") });
    expect(assessOfflineRaceBundle(bundle, { id:"r1", registryRevision:3 }, new Date("2026-07-02T01:00:00Z")))
      .toMatchObject({ status:"stale", requiresUpdate:true, reasons:expect.arrayContaining(["race_revision_changed"]) });
  });
});
