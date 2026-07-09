const RUN_TYPES = new Set(["run", "trailrun", "virtualrun", "hike", "walk"]);
const GENERIC_WORDS = new Set(["trail", "run", "race", "ultra", "marathon", "the", "and"]);

function toDate(value) {
  if (!value) return null;
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function raceDistance(race = {}) {
  return Math.max(0, Number(race._snapshot?.distanceKm ?? race.structure?.distanceKm ?? race.distanceKm ?? 0) || 0);
}

function activityDistance(activity = {}) {
  return Math.max(0, Number(activity.distanceKm ?? activity.distance ?? 0) || 0);
}

function tokens(value) {
  return new Set(String(value ?? "").toLowerCase().split(/[^a-z0-9]+/).filter(word => word.length > 2 && !GENERIC_WORDS.has(word)));
}

function nameOverlap(race, activity) {
  const a = tokens(race._snapshot?.name ?? race.name);
  const b = tokens(activity.name);
  if (!a.size || !b.size) return 0;
  const matches = [...a].filter(word => b.has(word)).length;
  return matches / Math.max(1, Math.min(a.size, b.size));
}

function candidateFor(race, activity) {
  const raceDate = toDate(race.raceDate ?? race._snapshot?.startDate);
  const activityDate = toDate(activity.startDate ?? activity.startDateLocal ?? activity.date);
  const type = String(activity.activityType ?? activity.type ?? "").toLowerCase();
  const targetKm = raceDistance(race);
  const actualKm = activityDistance(activity);
  if (!raceDate || !activityDate || !RUN_TYPES.has(type) || targetKm <= 0 || actualKm <= 0) return null;
  const dayDelta = Math.abs(Math.round((activityDate - raceDate) / 86400000));
  if (dayDelta > 2) return null;

  const ratio = actualKm / targetKm;
  const overlap = nameOverlap(race, activity);
  const durationHours = Number(activity.movingTimeSec ?? activity.durationSec ?? 0) / 3600;
  const finished = ratio >= 0.82;
  const partial = ratio >= 0.1 && ratio < 0.82;
  if (!finished && !partial) return null;

  let score = dayDelta === 0 ? 35 : dayDelta === 1 ? 25 : 10;
  score += 10;
  score += finished ? Math.max(25, 40 - Math.abs(1 - Math.min(ratio, 1.25)) * 40) : 20;
  score += Math.round(overlap * 15);
  if (durationHours >= 2) score += 5;
  score = Math.min(100, Math.round(score));

  const status = finished ? "finished" : "dnf";
  const threshold = status === "finished" ? 75 : 85;
  return {
    status,
    confidence: score,
    autoApplicable: score >= threshold,
    evidence: {
      activityId: activity.id ?? activity.derivedFromId ?? null,
      provider: activity.provider ?? activity.source ?? null,
      activityDate: activityDate.toISOString(),
      activityType: activity.activityType ?? activity.type ?? null,
      activityName: activity.name ?? null,
      distanceKm: Math.round(actualKm * 10) / 10,
      targetDistanceKm: Math.round(targetKm * 10) / 10,
      distanceRatio: Math.round(ratio * 100) / 100,
      dayDelta,
      nameOverlap: Math.round(overlap * 100) / 100,
      durationHours: Math.round(durationHours * 10) / 10,
    },
  };
}

export function inferRaceOutcome({ race, activities = [] } = {}) {
  const candidates = activities.map(activity => candidateFor(race ?? {}, activity)).filter(Boolean)
    .sort((a, b) => b.confidence - a.confidence);
  if (!candidates.length) {
    return {
      version: "race_outcome_inference_v1",
      status: null,
      confidence: 0,
      autoApplicable: false,
      reason: "no_matching_activity",
      dnsInferred: false,
      candidates: [],
    };
  }
  const best = candidates[0];
  return {
    version: "race_outcome_inference_v1",
    ...best,
    reason: best.status === "finished" ? "matching_finish_activity" : "matching_partial_race_activity",
    dnsInferred: false,
    candidates: candidates.slice(0, 3),
  };
}
