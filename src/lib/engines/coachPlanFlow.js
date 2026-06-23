export function isCurrentWeekExecutablePlan(plan, currentWeekId) {
  return Boolean(
    plan?.weekId === currentWeekId &&
    plan?.status === "active" &&
    plan?.type !== "chat_plan"
  );
}

export function coachWeekSurfaceState({
  activePlan = null,
  currentWeekId = null,
  hasDraftPlan = false,
  planMode = "new",
} = {}) {
  const hasCurrentActivePlan = isCurrentWeekExecutablePlan(activePlan, currentWeekId);
  return {
    hasCurrentActivePlan,
    showGenerateCurrentWeek: !hasCurrentActivePlan && !hasDraftPlan,
    showCurrentWeekExecution: hasCurrentActivePlan && planMode !== "replacement",
    showDraftReview: (hasCurrentActivePlan && planMode === "replacement") || (!hasCurrentActivePlan && hasDraftPlan),
    staleActivePlan: activePlan && !hasCurrentActivePlan ? activePlan : null,
  };
}
