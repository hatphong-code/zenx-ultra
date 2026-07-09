import { calculatePrepLeadDays, deriveRaceCampaignLifecycle } from "./raceCampaign";

export function buildRaceCampaignBackfillPatch(race = {}, profile = {}, now = new Date()) {
  const commitment = race.commitment ?? (
    race.status === "registered" ? "registered" :
    race.status === "target" ? "target" : "considering"
  );
  const raceShape = {
    distanceKm: race.structure?.distanceKm ?? race._snapshot?.distanceKm ?? null,
  };
  const prepLeadDays = calculatePrepLeadDays({
    race: raceShape,
    raceAnalysis: race._rsi ?? {},
    athleteExperience: profile.experience ?? {},
  });
  const lifecycle = {
    ...deriveRaceCampaignLifecycle({
      commitment,
      raceDate: race.raceDate ?? race._snapshot?.startDate,
      status: race.status,
      publicationStage: race._rsi?.publicationStage ?? race.publicationStage ?? "announced",
      prepLeadDays,
      now,
    }),
    prepLeadDays,
    publicationStage: race._rsi?.publicationStage ?? race.publicationStage ?? "announced",
  };
  const rsi = race.intelligenceSummary?.rsi ?? race._rsi?.raceSeverityIndex ?? null;
  const finishProbability = race.intelligenceSummary?.finishProbability
    ?? race._prediction?.finishProbabilityScore
    ?? null;

  return {
    commitment,
    lifecycle,
    intelligenceSummary: {
      ...(race.intelligenceSummary ?? {}),
      rsi,
      finishProbability,
      migratedFromLegacy: true,
    },
    migration: {
      campaignSchemaVersion: "1.0",
      requiresFreshAssessment: !race.activeAssessmentId,
    },
  };
}

