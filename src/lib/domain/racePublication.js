export const RACE_PUBLICATION_STAGES = Object.freeze([
  "announced",
  "course_published",
  "race_book_published",
  "final_briefing",
  "race_day",
  "closed",
]);

const STAGE_RANK = Object.freeze(
  Object.fromEntries(RACE_PUBLICATION_STAGES.map((stage, index) => [stage, index]))
);

const CRITICAL_FIELDS = new Set([
  "startDate",
  "startTime",
  "distanceKm",
  "elevationGain",
  "totalCutoffHrs",
  "terrainType",
  "checkpoints",
  "mandatoryGear",
]);

function present(value) {
  return value !== null && value !== undefined && value !== "";
}

function percentage(values) {
  if (!values.length) return 0;
  return Math.round((values.filter(Boolean).length / values.length) * 100);
}

export function publicationStageRank(stage) {
  return STAGE_RANK[stage] ?? -1;
}

export function isPublicationStageAtLeast(stage, threshold) {
  return publicationStageRank(stage) >= publicationStageRank(threshold);
}

export function computeRaceDataCompleteness(race = {}, checkpoints = []) {
  const cpRows = Array.isArray(checkpoints) ? checkpoints : [];
  const checkpointsWithDistance = cpRows.filter(cp => present(cp.distanceFromStartKm ?? cp.kmMark));
  const checkpointsWithCutoff = cpRows.filter(cp => present(cp.cutoffArrivalDatetime ?? cp.cotHrsFromStart));
  const checkpointsWithServices = cpRows.filter(cp =>
    Array.isArray(cp.services) || present(cp.hasServices) || present(cp.hasFood)
  );

  return {
    identity: percentage([
      present(race.name),
      present(race.distanceKm),
      present(race.raceCategory),
    ]),
    schedule: percentage([
      present(race.startDate),
      present(race.startTime),
    ]),
    course: percentage([
      present(race.distanceKm),
      present(race.elevationGain),
      present(race.terrainType),
      present(race.gpxUrl) || (Array.isArray(race.elevationProfile) && race.elevationProfile.length > 2),
      present(race.altitudeMaxM),
    ]),
    checkpoints: cpRows.length === 0
      ? 0
      : Math.round((
          checkpointsWithDistance.length / cpRows.length * 0.6 +
          checkpointsWithServices.length / cpRows.length * 0.4
        ) * 100),
    cutoffs: percentage([
      present(race.totalCutoffHrs),
      cpRows.length > 0 && checkpointsWithCutoff.length === cpRows.length,
    ]),
    officialGear: percentage([
      Array.isArray(race.mandatoryGear),
      Array.isArray(race.recommendedGear),
    ]),
    logistics: percentage([
      present(race.startLocation),
      present(race.finishLocation),
      present(race.organizer),
      present(race.website),
    ]),
  };
}

export function inferRacePublicationStage(race = {}, completeness = computeRaceDataCompleteness(race)) {
  if (RACE_PUBLICATION_STAGES.includes(race.publicationStage)) return race.publicationStage;
  const legacyStage = {
    race_book: "race_book_published",
    gpx_track: "course_published",
    gpx_complete: "race_book_published",
  }[race.dataPhase];
  if (legacyStage) return legacyStage;
  if (race.status === "completed" || race.status === "closed") return "closed";
  if (race.finalBriefingPublishedAt) return "final_briefing";
  if (completeness.cutoffs >= 50 && completeness.officialGear >= 50) return "race_book_published";
  if (completeness.course >= 60) return "course_published";
  return "announced";
}

export function buildRacePublication({ race = {}, checkpoints = [], revision = 1, publishedAt = null } = {}) {
  const completeness = computeRaceDataCompleteness(race, checkpoints);
  return {
    revision: Math.max(1, Number(revision) || 1),
    publicationStage: inferRacePublicationStage(race, completeness),
    completeness,
    publishedAt: publishedAt ?? new Date().toISOString(),
    race,
    checkpoints,
  };
}

function comparableSnapshot(publication = {}) {
  const race = publication.race ?? publication;
  const checkpoints = publication.checkpoints ?? [];
  return {
    startDate: race.startDate ?? null,
    startTime: race.startTime ?? null,
    distanceKm: race.distanceKm ?? null,
    elevationGain: race.elevationGain ?? null,
    totalCutoffHrs: race.totalCutoffHrs ?? null,
    terrainType: race.terrainType ?? null,
    checkpoints: checkpoints.map(cp => ({
      code: cp.code ?? cp.cpLabel ?? null,
      km: cp.distanceFromStartKm ?? cp.kmMark ?? null,
      cutoff: cp.cutoffArrivalDatetime ?? cp.cotHrsFromStart ?? null,
    })),
    mandatoryGear: race.mandatoryGear ?? [],
  };
}

export function diffRacePublications(previous, next) {
  if (!previous) {
    return { changedFields: [], criticalFields: [], requiresAcknowledgement: false };
  }
  const before = comparableSnapshot(previous);
  const after = comparableSnapshot(next);
  const changedFields = Object.keys(after).filter(
    field => JSON.stringify(before[field]) !== JSON.stringify(after[field])
  );
  const criticalFields = changedFields.filter(field => CRITICAL_FIELDS.has(field));
  return {
    changedFields,
    criticalFields,
    requiresAcknowledgement: criticalFields.length > 0,
  };
}
