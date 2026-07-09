import { describe, expect, it } from "vitest";
import { normalizeProviderActivity, providerActivationReadiness } from "./providerAdapterContract";

describe("provider adapter contract", () => {
  it("preserves raw-provider provenance and policy gating", () => {
    const activity = normalizeProviderActivity("garmin", {
      id:42, startDate:"2026-07-01T00:00:00Z", distanceM:50120, activityType:"TrailRun",
    });
    expect(activity).toMatchObject({ provider:"garmin", providerId:"42", distanceKm:50.12, aiAllowed:true });
    expect(activity.provenance.pipeline).toBe("garmin");
  });

  it("keeps an approval-gated provider inactive without approval", () => {
    expect(providerActivationReadiness("coros", { clientId:"x", clientSecret:"y" })).toMatchObject({ ready:false, blockedBy:"provider_approval" });
  });
});
