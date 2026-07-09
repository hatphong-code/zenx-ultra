const RUN_TYPES = new Set(["run", "trailrun", "virtualrun", "hike", "walk"]);
const GENERIC_WORDS = new Set(["trail", "run", "race", "ultra", "marathon", "the", "and"]);

function toDate(value) {
  if (!value) return null;
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function tokens(value) {
  return new Set(String(value || "").toLowerCase().split(/[^a-z0-9]+/).filter(word => word.length > 2 && !GENERIC_WORDS.has(word)));
}

function inferRaceOutcome(race = {}, activity = {}) {
  const raceDate = toDate(race.raceDate || race._snapshot?.startDate);
  const activityDate = toDate(activity.startDate || activity.startDateLocal || activity.date);
  const targetKm = Math.max(0, Number(race._snapshot?.distanceKm ?? race.structure?.distanceKm ?? race.distanceKm ?? 0) || 0);
  const actualKm = Math.max(0, Number(activity.distanceKm ?? activity.distance ?? 0) || 0);
  const type = String(activity.activityType || activity.type || "").toLowerCase();
  if (!raceDate || !activityDate || !RUN_TYPES.has(type) || targetKm <= 0 || actualKm <= 0) return null;
  const dayDelta = Math.abs(Math.round((activityDate - raceDate) / 86400000));
  if (dayDelta > 2) return null;
  const ratio = actualKm / targetKm;
  if (ratio < 0.1) return null;

  const raceTokens = tokens(race._snapshot?.name || race.name);
  const activityTokens = tokens(activity.name);
  const matches = [...raceTokens].filter(word => activityTokens.has(word)).length;
  const overlap = raceTokens.size && activityTokens.size ? matches / Math.max(1, Math.min(raceTokens.size, activityTokens.size)) : 0;
  const durationHours = Number(activity.movingTimeSec ?? activity.durationSec ?? 0) / 3600;
  const status = ratio >= 0.82 ? "finished" : "dnf";
  let confidence = dayDelta === 0 ? 35 : dayDelta === 1 ? 25 : 10;
  confidence += 10;
  confidence += status === "finished" ? Math.max(25, 40 - Math.abs(1 - Math.min(ratio, 1.25)) * 40) : 20;
  confidence += Math.round(overlap * 15);
  if (durationHours >= 2) confidence += 5;
  confidence = Math.min(100, Math.round(confidence));
  return {
    version: "race_outcome_inference_v1",
    status,
    confidence,
    autoApplicable: confidence >= (status === "finished" ? 75 : 85),
    reason: status === "finished" ? "matching_finish_activity" : "matching_partial_race_activity",
    dnsInferred: false,
    evidence: {
      activityId: activity.id || activity.derivedFromId || null,
      provider: activity.provider || activity.source || null,
      activityDate: activityDate.toISOString(),
      activityType: activity.activityType || activity.type || null,
      activityName: activity.name || null,
      distanceKm: Math.round(actualKm * 10) / 10,
      targetDistanceKm: Math.round(targetKm * 10) / 10,
      distanceRatio: Math.round(ratio * 100) / 100,
      dayDelta,
      nameOverlap: Math.round(overlap * 100) / 100,
      durationHours: Math.round(durationHours * 10) / 10,
    },
  };
}

async function reconcileActivityRaceOutcomes({ db, uid, activity, FieldValue, logger = console }) {
  if (!uid || !activity || activity.duplicateOf) return [];
  const racesSnap = await db.collection(`users/${uid}/races`).get();
  const results = [];
  for (const raceDoc of racesSnap.docs) {
    const race = { id: raceDoc.id, ...raceDoc.data() };
    if (race.status === "cancelled" || race.outcome?.source === "user") continue;
    if (["completed", "dnf", "dns"].includes(race.status) && !race.outcome) continue;
    const inference = inferRaceOutcome(race, activity);
    if (!inference) continue;

    let action = "unchanged";
    await db.runTransaction(async transaction => {
      const freshSnap = await transaction.get(raceDoc.ref);
      if (!freshSnap.exists) return;
      const fresh = freshSnap.data();
      if (fresh.outcome?.source === "user") return;
      if (inference.autoApplicable) {
        if (fresh.outcome?.source === "activity_inference"
          && fresh.outcome.status === inference.status
          && Number(fresh.outcome.confidence) >= inference.confidence) return;
        const historyRef = raceDoc.ref.collection("outcomeHistory").doc();
        const outcome = {
          version: "race_outcome_v1",
          status: inference.status,
          source: "activity_inference",
          confidence: inference.confidence,
          evidence: inference.evidence,
          reason: inference.reason,
          confirmedByUser: false,
          updatedAt: FieldValue.serverTimestamp(),
        };
        transaction.update(raceDoc.ref, {
          status: inference.status === "finished" ? "completed" : inference.status,
          outcome,
          outcomeInference: { ...inference, evaluatedAt: FieldValue.serverTimestamp() },
          updatedAt: FieldValue.serverTimestamp(),
        });
        transaction.set(historyRef, {
          version: "race_outcome_event_v1",
          raceId: raceDoc.id,
          previousStatus: fresh.outcome?.status || null,
          status: inference.status,
          source: "activity_inference",
          confidence: inference.confidence,
          evidence: inference.evidence,
          reason: inference.reason,
          createdAt: FieldValue.serverTimestamp(),
        });
        action = "auto_applied";
      } else if (Number(fresh.outcomeInference?.confidence || 0) < inference.confidence) {
        transaction.update(raceDoc.ref, {
          outcomeInference: { ...inference, evaluatedAt: FieldValue.serverTimestamp() },
          updatedAt: FieldValue.serverTimestamp(),
        });
        action = "suggested";
      }
    });
    if (action !== "unchanged") {
      logger.info?.("race outcome reconciled", { uid, raceId: raceDoc.id, activityId: activity.id, action, status: inference.status, confidence: inference.confidence });
      results.push({ raceId: raceDoc.id, action, inference });
    }
  }
  return results;
}

module.exports = { inferRaceOutcome, reconcileActivityRaceOutcomes };
