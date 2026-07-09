import { assessPlanExecution } from "./executionAssessmentEngine";

const COMPLETED = new Set(["completed_as_planned", "over_completed", "compensated"]);

function num(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function round1(value) {
  return Math.round(num(value) * 10) / 10;
}

export function planTargetRaceId(plan) {
  return plan?.targetRaceId
    ?? plan?.planningModule?.targetRace?.id
    ?? plan?.planningModule?.macroPlan?.targetRace?.id
    ?? null;
}

export function buildPlanContinuitySnapshot({
  activePlan,
  sessionSignals = [],
  transition = null,
  now = new Date(),
} = {}) {
  if (!activePlan?.id) return null;

  const execution = assessPlanExecution({
    planItems: activePlan.planItems ?? [],
    weekId: activePlan.weekId,
    sessionSignals,
  });
  const completed = (execution.dayResults ?? []).filter(result => COMPLETED.has(result.status));
  const actuals = completed.flatMap(result => result.actuals ?? []);
  const seasonBridge = activePlan.planningModule?.planningCalendar?.bridges
    ?.find(bridge => bridge.toRaceId === transition?.toRaceId) ?? null;

  return {
    version: "plan_continuity_v1",
    lineageId: activePlan.lineageId ?? activePlan.id,
    parentPlanId: activePlan.id,
    parentVersion: Math.max(1, num(activePlan.planVersion) || 1),
    nextVersion: Math.max(1, num(activePlan.planVersion) || 1) + 1,
    inheritedAt: now instanceof Date ? now.toISOString() : String(now),
    fromRaceId: planTargetRaceId(activePlan),
    toRaceId: transition?.toRaceId ?? null,
    transition: transition ? {
      reason: transition.reason ?? "race_context_changed",
      fromRaceId: transition.fromRaceId ?? planTargetRaceId(activePlan),
      toRaceId: transition.toRaceId ?? null,
      detectedAt: transition.detectedAt ?? null,
    } : null,
    seasonBridge,
    evidence: {
      source: "recorded_training_actuals",
      completedWorkoutIds: completed.map(result => result.workoutId).filter(Boolean),
      completedCount: completed.length,
      plannedActiveCount: execution.summary?.plannedActiveCount ?? 0,
      executionScore: execution.summary?.executionScore ?? 0,
      recommendation: execution.summary?.recommendation ?? "needs_more_data",
      distanceKm: round1(actuals.reduce((sum, actual) => sum + num(actual.distanceKm), 0)),
      elevationGainM: Math.round(actuals.reduce((sum, actual) => sum + num(actual.elevationGainM), 0)),
      durationMin: Math.round(actuals.reduce((sum, actual) => sum + num(actual.durationMin), 0)),
    },
    executionAssessment: execution,
  };
}

export function buildRaceContextTransition({
  activePlan,
  reason = "race_context_changed",
  fromRaceId = null,
  toRaceId = null,
  now = new Date(),
} = {}) {
  if (!activePlan?.id) return null;
  const currentRaceId = planTargetRaceId(activePlan);
  if (toRaceId && currentRaceId === toRaceId) return null;
  return {
    version: "race_context_transition_v1",
    reason,
    fromRaceId: fromRaceId ?? currentRaceId,
    toRaceId: toRaceId ?? null,
    detectedAt: now instanceof Date ? now.toISOString() : String(now),
    status: toRaceId ? "needs_rebase" : "suspended",
  };
}

export function decidePlanContextReconciliation({
  activePlan,
  desiredRaceId = null,
  needsConfirmation = false,
  reason = "planning_race_reconciled",
} = {}) {
  if (!activePlan?.id) return { action: "none", reason: "no_active_plan" };

  const currentRaceId = planTargetRaceId(activePlan);
  const desired = needsConfirmation ? null : (desiredRaceId ?? null);
  const state = activePlan.contextState ?? { status: "active" };

  if (!currentRaceId && !desired) {
    return { action: "none", reason: "no_race_context" };
  }

  if (desired && desired === currentRaceId) {
    return ["needs_rebase", "suspended"].includes(state.status)
      ? { action: "restore", desiredRaceId: desired, reason: "planning_race_restored" }
      : { action: "none", reason: "planning_race_unchanged" };
  }

  const nextStatus = desired ? "needs_rebase" : "suspended";
  if (state.status === nextStatus && (state.toRaceId ?? null) === desired) {
    return { action: "none", reason: "transition_already_recorded" };
  }

  return {
    action: "transition",
    change: {
      reason,
      fromRaceId: currentRaceId,
      toRaceId: desired,
    },
  };
}
