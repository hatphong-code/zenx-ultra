import { getRacePlanningStatus } from "../domain/raceCampaign";

function jsonSafe(value) {
  return JSON.parse(JSON.stringify(value ?? null, (_key, item) => {
    if (item?.toDate instanceof Function) return item.toDate().toISOString();
    if (item instanceof Date) return item.toISOString();
    return item;
  }));
}

export function buildOfflineRaceBundle({ uid, race, prediction, fueling, carry, checkpoints = [], gear = null, environment = null, savedAt = new Date() } = {}) {
  if (!uid || !race?.id) throw new Error("uid and race are required");
  const snapshot = race._snapshot ?? {};
  const structure = race.structure ?? {};
  const registryRevision = Number(race.activeRaceAnalysisRevision ?? race.registryRevision ?? snapshot.revision ?? 1);
  return jsonSafe({
    version: "offline_race_bundle_v1",
    key: `${uid}:${race.id}`,
    uid,
    raceId: race.id,
    revision: `${registryRevision}:${race.readinessAssessmentVersion ?? race.intelligenceSummary?.assessmentVersion ?? 1}`,
    savedAt: savedAt.toISOString(),
    race: {
      name: race.name ?? snapshot.name ?? "Race",
      raceDate: race.raceDate ?? snapshot.startDate ?? null,
      startTime: race.startTime ?? snapshot.startTime ?? null,
      distanceKm: structure.distanceKm ?? snapshot.distanceKm ?? race.distanceKm ?? null,
      elevationGainM: structure.verticalGainM ?? snapshot.elevationGain ?? race.elevationGain ?? null,
      totalCutoffHrs: race.totalCutoffHrs ?? snapshot.totalCutoffHrs ?? null,
      startLocation: snapshot.startLocation ?? race.startLocation ?? null,
      commitment: getRacePlanningStatus(race),
    },
    prediction: prediction ? {
      finishProbabilityScore: prediction.finishProbabilityScore ?? null,
      estimatedFinishHrs: prediction.estimatedFinishHrs ?? null,
      estimatedPaceMinPerKm: prediction.estimatedPaceMinPerKm ?? null,
      cutoffSafetyMargin: prediction.cutoffSafetyMargin ?? null,
      perCpCutoffStatus: prediction.perCpCutoffStatus ?? [],
      cpTimeline: prediction.cpTimeline ?? [],
      calibration: prediction.calibration ?? null,
    } : null,
    fueling: fueling ? {
      gelUnitsTotal: fueling.gelUnitsTotal ?? null,
      realFoodGramsTotal: fueling.realFoodGramsTotal ?? null,
      gelRatioPct: fueling.gelRatioPct ?? null,
      fuelingFrequencyMin: fueling.fuelingFrequencyMin ?? null,
      checkpoints: fueling.checkpoints ?? [],
      fuelingLearning: fueling.fuelingLearning ?? null,
    } : null,
    carry: carry ? { vest: carry.vest ?? [], dropBag: carry.dropBag ?? [], cpStrategy: carry.cpStrategy ?? [], packingNotes: carry.packingNotes ?? [] } : null,
    checkpoints,
    gear,
    environment,
  });
}

export function assessOfflineRaceBundle(bundle, race = null, now = new Date()) {
  if (!bundle) return { status: "missing", requiresUpdate: true, reasons: ["missing"] };
  const ageHours = Math.max(0, (now - new Date(bundle.savedAt)) / 3600000);
  const currentRevision = race
    ? `${Number(race.activeRaceAnalysisRevision ?? race.registryRevision ?? race._snapshot?.revision ?? 1)}:${race.readinessAssessmentVersion ?? race.intelligenceSummary?.assessmentVersion ?? 1}`
    : bundle.revision;
  const reasons = [];
  if (currentRevision !== bundle.revision) reasons.push("race_revision_changed");
  if (ageHours > 24) reasons.push("bundle_older_than_24h");
  const weatherDate = bundle.environment?.fetchedAt ? new Date(bundle.environment.fetchedAt) : null;
  if (!weatherDate || !Number.isFinite(weatherDate.getTime()) || (now - weatherDate) / 3600000 > 24) reasons.push("weather_stale");
  return {
    status: reasons.length ? "stale" : "fresh",
    requiresUpdate: reasons.length > 0,
    reasons,
    ageHours: Math.round(ageHours * 10) / 10,
    bundleRevision: bundle.revision,
    currentRevision,
  };
}
