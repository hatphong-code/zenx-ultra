function num(value, fallback = null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const { buildPredictionCalibrationSamples, derivePredictionCalibrationProfile, raceDistanceBand } = require("./predictionCalibrationRuntime");

function statusOf(race = {}) {
  if (race.outcome?.status) return race.outcome.status;
  if (race.status === "completed") return "finished";
  return ["dnf", "dns"].includes(race.status) ? race.status : null;
}

function distanceKm(race = {}) {
  return Math.max(0, num(race._snapshot?.distanceKm ?? race.structure?.distanceKm ?? race.distanceKm, 0));
}

function parseFinishDurationHours(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const match = String(value || "").trim().match(/^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?$/);
  if (!match) return null;
  return Number(match[1]) + Number(match[2]) / 60 + Number(match[3] || 0) / 3600;
}

function deriveOutcomeExperienceAggregate(races = []) {
  const rows = races.map(race => ({ race, status: statusOf(race) })).filter(row => row.status);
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

function buildPostRaceLearningArtifact({ race = {}, outcomeDetails = {}, activity = null, allRaces = [] } = {}) {
  const status = statusOf(race);
  if (!status) return null;
  const predictedHours = num(race.intelligenceSummary?.estimatedFinishHrs ?? race._prediction?.estimatedFinishHrs);
  const predictedProbability = num(race.intelligenceSummary?.finishProbability ?? race._prediction?.finishProbabilityScore);
  const activitySeconds = num(activity?.movingTimeSec ?? activity?.durationSec);
  const actualHours = parseFinishDurationHours(outcomeDetails.officialFinishTime)
    ?? (activitySeconds != null ? activitySeconds / 3600 : null)
    ?? num(race.outcome?.evidence?.durationHours);
  const comparableTime = status === "finished" && predictedHours != null && actualHours != null;
  const errorHours = comparableTime ? Math.round((actualHours - predictedHours) * 100) / 100 : null;
  const predictedProbabilityEligible = status !== "dns" && predictedProbability != null;
  const actualFinishLabel = status === "finished" ? 1 : status === "dnf" ? 0 : null;
  const fuelingDetail = race.fuelingOutcome || {};
  const fuelingAssessment = outcomeDetails.fuelingAssessment || null;
  return {
    version: "post_race_learning_v1",
    raceId: race.id || null,
    raceContext: {
      distanceKm: distanceKm(race),
      distanceBand: raceDistanceBand(distanceKm(race)),
    },
    outcome: { status, source: race.outcome?.source || "legacy", confidence: race.outcome?.confidence ?? null },
    performanceCalibration: {
      eligible: status !== "dns",
      predictedFinishHours: predictedHours,
      actualFinishHours: actualHours,
      finishTimeComparable: comparableTime,
      finishTimeErrorHours: errorHours,
      finishTimeErrorPct: comparableTime && predictedHours > 0 ? Math.round((errorHours / predictedHours) * 1000) / 10 : null,
      direction: errorHours == null ? null : errorHours > 0 ? "slower_than_predicted" : errorHours < 0 ? "faster_than_predicted" : "on_prediction",
      predictedFinishProbability: predictedProbability,
      actualFinishLabel,
      probabilityError: predictedProbabilityEligible ? Math.round(((predictedProbability / 100) - actualFinishLabel) * 1000) / 1000 : null,
    },
    fuelingLearning: {
      signal: fuelingAssessment ? (["excellent", "good"].includes(fuelingAssessment) ? "positive" : "negative")
        : outcomeDetails.dnfRootCause === "fueling" || race.dnfReason === "fueling_failure" ? "negative" : "unknown",
      assessment: fuelingAssessment,
      rootCause: outcomeDetails.dnfRootCause || race.dnfReason || null,
      rating: num(outcomeDetails.rating),
      gelRatioPct: num(fuelingDetail.gelRatioPct),
      gutIssues: fuelingDetail.gutIssues || null,
      realFoodOk: fuelingDetail.realFoodOk ?? null,
      liquidCarbsUsed: fuelingDetail.liquidCarbsUsed ?? null,
    },
    experienceAggregate: deriveOutcomeExperienceAggregate(allRaces),
  };
}

function resolveExperienceLearning(experience = {}, allRaces = []) {
  const baseline = experience.outcomeLearningBaseline || null;
  const baselineReady = baseline?.version === "outcome_learning_baseline_v1" && baseline?.status === "ready";
  const excludedIds = new Set(baseline?.excludedOutcomeRaceIds || []);
  const learnedAggregate = deriveOutcomeExperienceAggregate(allRaces.filter(item => !excludedIds.has(item.id)));
  const declared = baseline?.declared || {};
  return {
    baseline,
    baselineReady,
    learnedAggregate,
    activation: baselineReady ? "active" : "pending_baseline",
    effectiveExperience: baselineReady ? {
      completedTrailRaces: num(declared.completedTrailRaces, 0) + learnedAggregate.finishedTrailRaces,
      ultraCount: num(declared.ultraCount, 0) + learnedAggregate.finishedUltraRaces,
      longestCompletedKm: Math.max(num(declared.longestCompletedKm, 0), learnedAggregate.longestCompletedKm),
    } : null,
  };
}

async function persistPostRaceLearning({ db, uid, raceId, artifactId, FieldValue, logger = console }) {
  const racesSnap = await db.collection(`users/${uid}/races`).get();
  const allRaces = racesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  const race = allRaces.find(item => item.id === raceId);
  if (!race || !statusOf(race)) return null;
  const [detailsSnap, profileSnap] = await Promise.all([
    db.doc(`users/${uid}/raceOutcomes/${raceId}`).get(),
    db.doc(`users/${uid}/ultraProfile/data`).get(),
  ]);
  const evidenceActivityId = race.outcome?.evidence?.activityId;
  const activitySnap = evidenceActivityId ? await db.doc(`users/${uid}/activities/${evidenceActivityId}`).get() : null;
  const artifact = buildPostRaceLearningArtifact({
    race,
    outcomeDetails: detailsSnap.exists ? detailsSnap.data() : {},
    activity: activitySnap?.exists ? { id: activitySnap.id, ...activitySnap.data() } : null,
    allRaces,
  });
  if (!artifact) return null;

  const profile = profileSnap.exists ? profileSnap.data() : {};
  const experience = profile.experience || {};
  const aggregate = artifact.experienceAggregate;
  const learning = resolveExperienceLearning(experience, allRaces);
  const { baseline, baselineReady, learnedAggregate, effectiveExperience } = learning;
  artifact.experienceBaseline = baseline;
  artifact.effectiveLearningAggregate = learnedAggregate;
  artifact.effectiveExperience = effectiveExperience;
  artifact.learningActivation = learning.activation;
  const calibrationSamples = [
    ...buildPredictionCalibrationSamples(allRaces.filter(item => item.id !== raceId)),
    artifact,
  ];
  const predictionCalibration = derivePredictionCalibrationProfile(calibrationSamples);

  const batch = db.batch();
  const learningRef = db.doc(`users/${uid}/races/${raceId}/learningArtifacts/${artifactId}`);
  const raceRef = db.doc(`users/${uid}/races/${raceId}`);
  const profileRef = db.doc(`users/${uid}/ultraProfile/data`);
  const calibrationRef = db.doc(`users/${uid}/predictionCalibration/current`);
  batch.set(learningRef, { ...artifact, immutable: true, createdAt: FieldValue.serverTimestamp() });
  batch.update(raceRef, {
    activeLearningArtifactId: artifactId,
    learningSummary: {
      performanceCalibration: artifact.performanceCalibration,
      raceContext: artifact.raceContext,
      fuelingLearning: artifact.fuelingLearning,
      experienceAggregate: aggregate,
      effectiveLearningAggregate: learnedAggregate,
      learningActivation: artifact.learningActivation,
      computedAt: FieldValue.serverTimestamp(),
    },
    updatedAt: FieldValue.serverTimestamp(),
  });
  batch.set(calibrationRef, {
    ...predictionCalibration,
    sampleRaceIds: calibrationSamples.map(sample => sample.raceId).filter(Boolean),
    updatedAt: FieldValue.serverTimestamp(),
  });
  if (profileSnap.exists && baselineReady) {
    batch.update(profileRef, {
      "experience.outcomeAggregate": aggregate,
      "experience.effectiveLearningAggregate": learnedAggregate,
      "experience.outcomeLearningActivation": "active",
      "experience.completedTrailRaces": effectiveExperience.completedTrailRaces,
      "experience.ultraCount": effectiveExperience.ultraCount,
      "experience.longestCompletedKm": effectiveExperience.longestCompletedKm,
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else if (profileSnap.exists) {
    batch.update(profileRef, {
      "experience.outcomeAggregate": aggregate,
      "experience.effectiveLearningAggregate": learnedAggregate,
      "experience.outcomeLearningActivation": "pending_baseline",
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else {
    batch.set(profileRef, {
      experience: {
        outcomeAggregate: aggregate,
        effectiveLearningAggregate: learnedAggregate,
        outcomeLearningActivation: "pending_baseline",
      },
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
  }
  await batch.commit();
  logger.info?.("post-race learning persisted", { uid, raceId, artifactId, status: artifact.outcome.status });
  return artifact;
}

module.exports = {
  buildPostRaceLearningArtifact,
  deriveOutcomeExperienceAggregate,
  parseFinishDurationHours,
  persistPostRaceLearning,
  resolveExperienceLearning,
};
