import { getAthleteProfile, getPredictionCalibration } from "../db/profileDb";
import { getRecentWeeklySignals } from "../db/trainingDb";
import { getEnvironmentSnapshot } from "../db/environmentDb";
import { getRegistryRace } from "../db/raceRegistryDb";
import { loadRaceWithCheckpoints } from "../db/userRaceDb";
import { appendReadinessAssessment } from "../db/raceCampaignDb";
import { computeRaceAnalysis } from "../engines/raceAnalysisEngine";
import { computeReadinessAssessment } from "../engines/readinessAssessmentEngine";
import {
  calculatePrepLeadDays,
  deriveRaceCampaignLifecycle,
  deriveTrailExperience,
  getRacePlanningStatus,
} from "../domain/raceCampaign";

function dateOnly(value) {
  if (!value) return null;
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : null;
}

export function normalizeCampaignRace(userRace = {}, registryRace = null) {
  const snapshot = userRace._snapshot ?? {};
  const structure = userRace.structure ?? {};
  const source = registryRace ?? {};
  return {
    name: source.name ?? snapshot.name ?? userRace.name ?? "",
    distanceKm: source.distanceKm ?? snapshot.distanceKm ?? structure.distanceKm ?? null,
    elevationGain: source.elevationGain ?? snapshot.elevationGain ?? structure.verticalGainM ?? null,
    terrainType: source.terrainType ?? snapshot.terrainType ?? structure.terrainType ?? null,
    technicalityIndex: source.technicalityIndex ?? structure.technicalityIndex ?? null,
    totalCutoffHrs: source.totalCutoffHrs ?? snapshot.totalCutoffHrs ?? userRace.totalCutoffHrs ?? null,
    startDate: source.startDate ?? snapshot.startDate ?? dateOnly(userRace.raceDate),
    startTime: source.startTime ?? snapshot.startTime ?? userRace.startTime ?? "08:00",
    nightExposurePercent: source.nightExposurePercent ?? structure.nightExposurePercent ?? 0,
    altitudeMaxM: source.altitudeMaxM ?? structure.altitudeMaxM ?? null,
    altitudeStartM: source.altitudeStartM ?? structure.altitudeStartM ?? null,
    isMultiDay: source.isMultiDay ?? structure.isMultiDay ?? false,
    raceCategory: source.raceCategory ?? snapshot.raceCategory ?? null,
    mandatoryGear: source.mandatoryGear,
    recommendedGear: source.recommendedGear,
    publicationStage: source.publicationStage ?? userRace.publicationStage ?? null,
    revision: source.revision ?? source.publicationRevision ?? userRace.registryRevision ?? 1,
    gpxUrl: source.gpxUrl ?? null,
    elevationProfile: source.elevationProfile ?? null,
    organizer: source.organizer ?? userRace.raceOrg ?? null,
    website: source.website ?? null,
    startLocation: source.startLocation ?? snapshot.startLocation ?? null,
    finishLocation: source.finishLocation ?? snapshot.finishLocation ?? null,
  };
}

export function buildCampaignIntelligence({
  userRace,
  registryRace = null,
  checkpoints = [],
  profile = {},
  weeklyFeatures = {},
  environmentSnapshot = null,
  predictionCalibration = null,
  now = new Date(),
  triggeredBy = "manual",
} = {}) {
  if (!userRace) throw new Error("userRace is required");
  const race = normalizeCampaignRace(userRace, registryRace);
  const raceAnalysis = {
    ...computeRaceAnalysis({ race, checkpoints }),
    revision: race.revision,
  };
  const experience = deriveTrailExperience({
    ...profile.experience,
    completedTrailRaces: profile.experience?.completedTrailRaces ?? profile.experience?.ultraCount,
    longestCompletedKm: profile.experience?.longestCompletedKm ?? profile.experience?.longestRaceKm,
  });
  const prepLeadDays = calculatePrepLeadDays({
    race,
    raceAnalysis,
    athleteExperience: experience,
    mandatoryGearCount: race.mandatoryGear?.length ?? 0,
  });
  const commitment = getRacePlanningStatus(userRace);
  const lifecycle = {
    ...deriveRaceCampaignLifecycle({
      commitment,
      raceDate: userRace.raceDate ?? race.startDate,
      status: userRace.status,
      publicationStage: raceAnalysis.publicationStage,
      prepLeadDays,
      now,
    }),
    prepLeadDays,
    publicationStage: raceAnalysis.publicationStage,
  };
  const readiness = computeReadinessAssessment({
    raceAnalysis,
    race,
    athleteFeatures: profile._features ?? {},
    athleteExperience: experience,
    weeklyFeatures,
    conditions: environmentSnapshot?.envFeatures ?? {},
    daysToRace: lifecycle.daysToRace,
    evidenceAsOf: weeklyFeatures.computedAt ?? weeklyFeatures.weekEnd ?? null,
    predictionCalibration,
  });
  const previousRevision = Number(userRace.activeRaceAnalysisRevision ?? userRace.registryRevision ?? 0);
  const registryRevisionAdvanced = !!userRace.eventId && Number(race.revision) > previousRevision;

  return {
    artifactVersion: "1.0",
    triggeredBy,
    campaign: { commitment, lifecycle },
    source: {
      type: userRace.eventId ? "registry" : "custom",
      eventId: userRace.eventId ?? null,
      editionId: userRace.editionId ?? null,
      raceId: userRace.raceId ?? null,
      registryRevision: race.revision,
    },
    inputVersions: {
      registryRevision: race.revision,
      athleteProfileRevision: profile.updatedAt ?? null,
      weeklySignalRevision: weeklyFeatures.computedAt ?? weeklyFeatures.weekId ?? null,
      environmentRevision: environmentSnapshot?.fetchedAt ?? null,
    },
    changeAwareness: {
      registryRevisionAdvanced,
      previousRevision: previousRevision || null,
      currentRevision: race.revision,
      changedFields: registryRace?.publicationChangedFields ?? [],
      criticalFields: registryRace?.publicationCriticalFields ?? [],
      requiresAcknowledgement: registryRevisionAdvanced && registryRace?.publicationRequiresAcknowledgement === true,
    },
    normalizedRace: race,
    raceAnalysis,
    readiness,
  };
}

export async function recomputeRaceCampaign(uid, campaignId, { triggeredBy = "manual", now = new Date() } = {}) {
  const userRace = await loadRaceWithCheckpoints(uid, campaignId);
  if (!userRace) throw new Error("Race campaign not found");

  const [profile, weekly, environment, registryRace, predictionCalibration] = await Promise.all([
    getAthleteProfile(uid).catch(() => null),
    getRecentWeeklySignals(uid, 1).then(items => items[0] ?? null).catch(() => null),
    getEnvironmentSnapshot(uid, campaignId).catch(() => null),
    userRace.eventId && userRace.editionId && userRace.raceId
      ? getRegistryRace(userRace.eventId, userRace.editionId, userRace.raceId).catch(() => null)
      : Promise.resolve(null),
    getPredictionCalibration(uid).catch(() => null),
  ]);

  const artifact = buildCampaignIntelligence({
    userRace,
    registryRace,
    checkpoints: userRace._checkpoints ?? [],
    profile: profile ?? {},
    weeklyFeatures: weekly?._features ?? {},
    environmentSnapshot: environment,
    predictionCalibration,
    now,
    triggeredBy,
  });
  const assessmentId = await appendReadinessAssessment(uid, campaignId, artifact);
  return { assessmentId, ...artifact };
}
