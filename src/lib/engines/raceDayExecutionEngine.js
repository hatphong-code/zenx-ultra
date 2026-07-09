function dateValue(value) {
  if (!value) return null;
  if (typeof value === "object" && Number.isFinite(value.seconds)) return new Date(value.seconds * 1000);
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function safeId(value) {
  return String(value ?? "cp").replace(/[^a-zA-Z0-9_-]/g, "_");
}

export function buildRaceDayCheckin({ bundle, cpLabel, checkedAt = new Date() } = {}) {
  if (!bundle?.uid || !bundle?.raceId || !cpLabel) throw new Error("bundle and checkpoint are required");
  const date = dateValue(bundle.race?.raceDate);
  const time = String(bundle.race?.startTime ?? "00:00");
  const [hours, minutes] = time.split(":").map(Number);
  const start = date ? new Date(date.getFullYear(), date.getMonth(), date.getDate(), hours || 0, minutes || 0) : null;
  const actual = dateValue(checkedAt) ?? new Date();
  const elapsedHours = start ? Math.round(((actual - start) / 3600000) * 100) / 100 : null;
  const prediction = (bundle.prediction?.perCpCutoffStatus ?? []).find(cp => cp.cpLabel === cpLabel) ?? {};
  const checkpoint = (bundle.checkpoints ?? []).find(cp => cp.cpLabel === cpLabel) ?? {};
  const eta = Number(prediction.estimatedTimeAtCpHrs);
  const cutoff = Number(prediction.cotHrsFromStart ?? checkpoint.cotHrsFromStart);
  const deltaToEtaHours = elapsedHours != null && Number.isFinite(eta) ? Math.round((eta - elapsedHours) * 100) / 100 : null;
  const cutoffMarginHours = elapsedHours != null && Number.isFinite(cutoff) ? Math.round((cutoff - elapsedHours) * 100) / 100 : null;
  const status = cutoffMarginHours != null && cutoffMarginHours <= 0 ? "cutoff_risk"
    : deltaToEtaHours == null ? "recorded"
    : deltaToEtaHours >= 0.25 ? "ahead"
    : deltaToEtaHours >= -0.25 ? "on_plan"
    : "behind";
  const id = `${bundle.uid}:${bundle.raceId}:${safeId(cpLabel)}`;
  return {
    version: "race_day_checkin_v1",
    id,
    uid: bundle.uid,
    raceId: bundle.raceId,
    cpLabel,
    kmMark: checkpoint.kmMark ?? prediction.kmMark ?? null,
    checkedAt: actual.toISOString(),
    elapsedHours,
    estimatedTimeAtCpHrs: Number.isFinite(eta) ? eta : null,
    cotHrsFromStart: Number.isFinite(cutoff) ? cutoff : null,
    deltaToEtaHours,
    cutoffMarginHours,
    status,
    syncStatus: "pending",
  };
}

export function buildCheckpointScenario({ bundle, checkins = [] } = {}) {
  const checkpoints = bundle?.checkpoints ?? [];
  if (!checkpoints.length) return null;
  const byLabel = new Map(checkins.map(checkin => [checkin.cpLabel, checkin]));
  const completedIndexes = checkpoints.map((cp, index) => byLabel.has(cp.cpLabel) ? index : -1).filter(index => index >= 0);
  const lastIndex = completedIndexes.length ? Math.max(...completedIndexes) : -1;
  const next = checkpoints[lastIndex + 1];
  if (!next) return { status: "finished_checkpoints", action: "continue_to_finish", nextCp: null };
  const last = lastIndex >= 0 ? byLabel.get(checkpoints[lastIndex].cpLabel) : null;
  const prediction = (bundle.prediction?.perCpCutoffStatus ?? []).find(cp => cp.cpLabel === next.cpLabel) ?? {};
  const nextCutoff = Number(prediction.cotHrsFromStart ?? next.cotHrsFromStart);
  const nextEta = Number(prediction.estimatedTimeAtCpHrs);
  const elapsed = Number(last?.elapsedHours);
  const currentKm = Number(last?.kmMark ?? 0);
  const nextKm = Number(next.kmMark);
  const hoursToCutoff = Number.isFinite(elapsed) && Number.isFinite(nextCutoff) ? Math.round((nextCutoff - elapsed) * 100) / 100 : null;
  const requiredPaceMinPerKm = hoursToCutoff > 0 && nextKm > currentKm
    ? Math.round((hoursToCutoff * 60 / (nextKm - currentKm)) * 10) / 10
    : null;
  const projectedMargin = Number.isFinite(elapsed) && Number.isFinite(nextEta) && Number.isFinite(nextCutoff)
    ? Math.round((nextCutoff - (elapsed + Math.max(0, nextEta - Number(last?.estimatedTimeAtCpHrs ?? 0)))) * 100) / 100
    : prediction.marginHrs ?? null;
  const status = projectedMargin != null && projectedMargin <= 0 ? "cutoff_risk"
    : projectedMargin != null && projectedMargin < 0.5 ? "critical"
    : projectedMargin != null && projectedMargin < 2 ? "watch"
    : "on_plan";
  return {
    version: "checkpoint_scenario_v1",
    status,
    action: status === "cutoff_risk" ? "safety_decision" : status === "critical" ? "controlled_push" : status === "watch" ? "protect_stops" : "hold_plan",
    nextCp: next.cpLabel,
    nextKm: Number.isFinite(nextKm) ? nextKm : null,
    hoursToCutoff,
    requiredPaceMinPerKm,
    projectedMargin,
  };
}

export function buildRaceDayCheckinCorrection({ bundle, originalCheckin, correctedAt = new Date(), reason = "manual_correction" } = {}) {
  if (!originalCheckin?.id) throw new Error("original check-in is required");
  const effective = buildRaceDayCheckin({ bundle, cpLabel: originalCheckin.cpLabel, checkedAt: correctedAt });
  const correctionTime = dateValue(correctedAt) ?? new Date();
  return {
    ...effective,
    version: "race_day_checkin_correction_v1",
    id: `${originalCheckin.id}:correction:${correctionTime.getTime()}`,
    originalCheckinId: originalCheckin.id,
    correctedAt: correctionTime.toISOString(),
    reason,
    syncStatus: "pending",
  };
}
