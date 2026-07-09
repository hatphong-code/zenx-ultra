function n(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function buildRaceDistanceChange({ raceId = null, previous = {}, next = {}, source = "user_edit" } = {}) {
  const before = {
    distanceKm:n(previous._snapshot?.distanceKm ?? previous.structure?.distanceKm ?? previous.distanceKm),
    elevationGain:n(previous._snapshot?.elevationGain ?? previous.structure?.verticalGainM ?? previous.elevationGain),
    raceVariantId:previous.raceId ?? null,
  };
  const after = {
    distanceKm:n(next._snapshot?.distanceKm ?? next.structure?.distanceKm ?? next.distanceKm),
    elevationGain:n(next._snapshot?.elevationGain ?? next.structure?.verticalGainM ?? next.elevationGain),
    raceVariantId:next.raceId ?? previous.raceId ?? null,
  };
  const changedFields = Object.keys(after).filter(key => before[key] !== after[key]);
  if (!changedFields.length) return null;
  return {
    version:"race_distance_change_v1",
    raceId,
    source,
    before,
    after,
    changedFields,
    impactedDomains:["rsi", "prediction", "fueling", "checklist", "coach_plan"],
    continuity:{ preserveCompletedTraining:true, preserveOutcomeHistory:true, preserveChecklistProgress:true },
  };
}
