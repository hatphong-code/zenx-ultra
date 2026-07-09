import { inferRaceOutcome } from "../engines/raceOutcomeInferenceEngine";
import { saveRaceOutcomeInference, setRaceOutcome } from "../db/userRaceDb";

function isPast(race, now) {
  const raw = race?.raceDate ?? race?._snapshot?.startDate;
  const date = raw?.toDate ? raw.toDate() : new Date(raw);
  return Number.isFinite(date.getTime()) && date < now;
}

export async function reconcileRaceOutcomes(uid, { races = [], activities = [], now = new Date() } = {}) {
  const results = [];
  for (const race of races) {
    if (!isPast(race, now) || race.status === "cancelled") continue;
    if (race.outcome?.source === "user") {
      results.push({ raceId: race.id, action: "preserved_user_outcome" });
      continue;
    }
    if (["completed", "dnf", "dns"].includes(race.status) && !race.outcome) {
      results.push({ raceId: race.id, action: "preserved_legacy_outcome" });
      continue;
    }

    const inference = inferRaceOutcome({ race, activities });
    const previous = race.outcomeInference;
    const sameInference = previous?.status === inference.status
      && previous?.confidence === inference.confidence
      && previous?.evidence?.activityId === inference.evidence?.activityId;

    if (inference.autoApplicable) {
      if (race.outcome?.source === "activity_inference"
        && race.outcome.status === inference.status
        && Number(race.outcome.confidence) >= inference.confidence) {
        results.push({ raceId: race.id, action: "unchanged" });
        continue;
      }
      await setRaceOutcome(uid, race.id, {
        status: inference.status,
        source: "activity_inference",
        confidence: inference.confidence,
        evidence: inference.evidence,
        reason: inference.reason,
        inference,
      });
      results.push({ raceId: race.id, action: "auto_applied", inference });
    } else if (!sameInference) {
      await saveRaceOutcomeInference(uid, race.id, inference);
      results.push({ raceId: race.id, action: "suggested", inference });
    } else {
      results.push({ raceId: race.id, action: "unchanged" });
    }
  }
  return results;
}
