function planTime(plan) {
  return plan?.activatedAt?.toDate?.()?.getTime?.()
    ?? plan?.generatedAt?.toDate?.()?.getTime?.()
    ?? new Date(plan?.activatedAt ?? plan?.generatedAt ?? 0).getTime()
    ?? 0;
}

export function normalizePlanHistory(plans = []) {
  return plans
    .filter(plan => (
      plan?.weekId &&
      plan.status === "archived" &&
      plan.type !== "chat_plan" &&
      plan.source !== "chat" &&
      plan.planItems?.length
    ))
    .map(plan => ({
      ...plan,
      lineageId: plan.lineageId ?? plan.id,
      planVersion: Math.max(1, Number(plan.planVersion) || 1),
    }))
    .sort((a, b) => (
      String(b.weekId).localeCompare(String(a.weekId)) ||
      Number(b.planVersion) - Number(a.planVersion) ||
      planTime(b) - planTime(a)
    ));
}
