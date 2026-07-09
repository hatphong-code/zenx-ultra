function num(value, fallback = null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function outcomeStatus(race = {}) {
  if (race.outcome?.status) return race.outcome.status;
  if (race.status === "completed") return "finished";
  return ["dnf", "dns"].includes(race.status) ? race.status : null;
}

function distanceKm(race = {}) {
  return Math.max(0, num(race._snapshot?.distanceKm ?? race.structure?.distanceKm ?? race.distanceKm, 0));
}

export function parseFinishDurationHours(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const match = String(value ?? "").trim().match(/^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?$/);
  if (!match) return null;
  return Number(match[1]) + Number(match[2]) / 60 + Number(match[3] ?? 0) / 3600;
}

export function deriveOutcomeExperienceAggregate(races = []) {
  const rows = races.map(race => ({ race, status: outcomeStatus(race) })).filter(row => row.status);
  const finished = rows.filter(row => row.status === "finished");
  const dnf = rows.filter(row => row.status === "dnf");
  const dns = rows.filter(row => row.status === "dns");
  const started = finished.length + dnf.length;
  return {
    version: "outcome_experience_aggregate_v1",
    finishedTrailRaces: finished.length,
    finishedUltraRaces: finished.filter(row => distanceKm(row.race) > 42.195).length,
    completedTrailRaces: finished.length,
    dnfCount: dnf.length,
    dnsCount: dns.length,
    startedRaceCount: started,
    scheduledRaceCount: rows.length,
    finishRate: started ? Math.round((finished.length / started) * 100) : null,
    longestCompletedKm: Math.max(0, ...finished.map(row => distanceKm(row.race))),
    totalCompletedKm: Math.round(finished.reduce((sum, row) => sum + distanceKm(row.race), 0) * 10) / 10,
  };
}

export function buildPostRaceLearningArtifact({ race = {}, outcomeDetails = {}, activity = null, allRaces = [] } = {}) {
  const status = outcomeStatus(race);
  if (!status) return null;
  const predictedHours = num(race.intelligenceSummary?.estimatedFinishHrs ?? race._prediction?.estimatedFinishHrs);
  const predictedProbability = num(race.intelligenceSummary?.finishProbability ?? race._prediction?.finishProbabilityScore);
  const activitySeconds = num(activity?.movingTimeSec ?? activity?.durationSec);
  const actualHours = parseFinishDurationHours(outcomeDetails.officialFinishTime)
    ?? (activitySeconds != null ? activitySeconds / 3600 : null)
    ?? num(race.outcome?.evidence?.durationHours);
  const comparableTime = status === "finished" && predictedHours != null && actualHours != null;
  const errorHours = comparableTime ? Math.round((actualHours - predictedHours) * 100) / 100 : null;
  const errorPct = comparableTime && predictedHours > 0 ? Math.round((errorHours / predictedHours) * 1000) / 10 : null;
  const probabilityEligible = status !== "dns" && predictedProbability != null;
  const actualFinishLabel = status === "finished" ? 1 : status === "dnf" ? 0 : null;
  const probabilityError = probabilityEligible
    ? Math.round(((predictedProbability / 100) - actualFinishLabel) * 1000) / 1000
    : null;
  const fuelingAssessment = outcomeDetails.fuelingAssessment ?? null;
  const fuelingSignal = fuelingAssessment
    ? (["excellent", "good"].includes(fuelingAssessment) ? "positive" : "negative")
    : outcomeDetails.dnfRootCause === "fueling" || race.dnfReason === "fueling_failure" ? "negative" : "unknown";

  return {
    version: "post_race_learning_v1",
    raceId: race.id ?? null,
    outcome: { status, source: race.outcome?.source ?? "legacy", confidence: race.outcome?.confidence ?? null },
    performanceCalibration: {
      eligible: status !== "dns",
      predictedFinishHours: predictedHours,
      actualFinishHours: actualHours,
      finishTimeComparable: comparableTime,
      finishTimeErrorHours: errorHours,
      finishTimeErrorPct: errorPct,
      direction: errorHours == null ? null : errorHours > 0 ? "slower_than_predicted" : errorHours < 0 ? "faster_than_predicted" : "on_prediction",
      predictedFinishProbability: predictedProbability,
      actualFinishLabel,
      probabilityError,
    },
    fuelingLearning: {
      signal: fuelingSignal,
      assessment: fuelingAssessment,
      rootCause: outcomeDetails.dnfRootCause ?? race.dnfReason ?? null,
      rating: num(outcomeDetails.rating),
      gelRatioPct: num(race.fuelingOutcome?.gelRatioPct),
      gutIssues: race.fuelingOutcome?.gutIssues ?? null,
      realFoodOk: race.fuelingOutcome?.realFoodOk ?? null,
      liquidCarbsUsed: race.fuelingOutcome?.liquidCarbsUsed ?? null,
    },
    experienceAggregate: deriveOutcomeExperienceAggregate(allRaces),
  };
}
