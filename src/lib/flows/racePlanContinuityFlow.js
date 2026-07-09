import { getActivePlan, markActivePlanContextTransition, restoreActivePlanContext } from "../db/trainingDb";
import { resolvePlanningRace } from "../domain/raceCampaign";
import { decidePlanContextReconciliation } from "../engines/planContinuityEngine";

export async function reconcileActivePlanRaceContext(uid, {
  races = [],
  focusRaceId = null,
  reason = "planning_race_reconciled",
} = {}) {
  const activePlan = await getActivePlan(uid);
  const resolution = resolvePlanningRace(races, { focusRaceId });
  if (!activePlan) return { activePlan: null, resolution, action: "none" };

  const decision = decidePlanContextReconciliation({
    activePlan,
    desiredRaceId: resolution.race?.id ?? null,
    needsConfirmation: resolution.needsConfirmation,
    reason,
  });

  if (decision.action === "restore") {
    await restoreActivePlanContext(uid, activePlan.id, decision.desiredRaceId);
    return {
      activePlan: { ...activePlan, contextState: { status: "active", toRaceId: decision.desiredRaceId, reason: decision.reason } },
      resolution,
      action: "restore",
    };
  }

  if (decision.action === "transition") {
    const result = await markActivePlanContextTransition(uid, decision.change);
    return {
      activePlan: result ? { ...activePlan, contextState: result.transition } : activePlan,
      resolution,
      action: result ? "transition" : "none",
    };
  }

  return { activePlan, resolution, action: "none" };
}
