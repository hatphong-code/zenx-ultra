import { isPublicationStageAtLeast } from "./racePublication";

const TERMINAL_STATUSES = new Set(["finished", "completed", "dnf", "dns", "cancelled", "archived"]);
const PRE_RACE_STATUSES = new Set(["registered", "target", "cancelled"]);

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function dateValue(value) {
  if (!value) return null;
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

export function getRacePlanningStatus(race = {}) {
  if (TERMINAL_STATUSES.has(race.status)) return race.status;
  if (PRE_RACE_STATUSES.has(race.status)) return race.status;
  if (PRE_RACE_STATUSES.has(race.commitment)) return race.commitment;
  return race.status ?? race.commitment ?? "target";
}

export function deriveTrailExperience(profile = {}) {
  const completedTrailRaces = Math.max(0, Number(
    profile.completedTrailRaces ?? profile.trailRaceCount ?? profile.ultraCount ?? 0
  ) || 0);
  const longestCompletedKm = Math.max(0, Number(
    profile.longestCompletedKm ?? profile.longestRaceKm ?? 0
  ) || 0);

  let tier = "interested";
  if (completedTrailRaces >= 10 || longestCompletedKm >= 100) tier = "experienced";
  else if (completedTrailRaces >= 3 || longestCompletedKm >= 50) tier = "developing";
  else if (completedTrailRaces >= 1) tier = "starter";

  return { completedTrailRaces, longestCompletedKm, tier };
}

export function computeExperienceGap(experience = {}, race = {}) {
  const athlete = deriveTrailExperience(experience);
  const distanceKm = Math.max(1, Number(race.distanceKm ?? 0) || 1);
  const distanceGap = clamp((distanceKm - athlete.longestCompletedKm) / distanceKm, 0, 1);
  const repetitionGap = athlete.completedTrailRaces === 0
    ? 1
    : athlete.completedTrailRaces < 3 ? 0.6
    : athlete.completedTrailRaces < 10 ? 0.25
    : 0;
  return Math.round((distanceGap * 0.7 + repetitionGap * 0.3) * 100);
}

export function calculatePrepLeadDays({
  race = {},
  raceAnalysis = {},
  athleteExperience = {},
  mandatoryGearCount = 0,
} = {}) {
  const distanceKm = Number(race.distanceKm ?? 0) || 0;
  const severity = Number(raceAnalysis.score ?? raceAnalysis.raceSeverityIndex ?? 0) || 0;
  const experienceGap = computeExperienceGap(athleteExperience, race);

  let days = 30;
  if (distanceKm >= 100) days += 10;
  if (distanceKm >= 160) days += 10;
  if (severity >= 70) days += 10;
  if (severity >= 85) days += 5;
  if (experienceGap >= 50) days += 15;
  if (mandatoryGearCount >= 10) days += 7;
  return clamp(days, 21, 90);
}

export function deriveRaceCampaignLifecycle({
  commitment = "considering",
  raceDate,
  status = "active",
  publicationStage = "announced",
  prepLeadDays = 30,
  now = new Date(),
} = {}) {
  if (TERMINAL_STATUSES.has(status)) return { phase: "post_race", daysToRace: null };

  const start = dateValue(raceDate);
  const today = dateValue(now) ?? new Date();
  today.setHours(0, 0, 0, 0);
  if (!start) return { phase: commitment === "considering" ? "discovery" : "training", daysToRace: null };
  start.setHours(0, 0, 0, 0);
  const daysToRace = Math.ceil((start - today) / 86400000);

  if (daysToRace < 0) return { phase: "post_race", daysToRace };
  if (daysToRace === 0) return { phase: "race_day", daysToRace };
  if (daysToRace <= 7) return { phase: "race_week", daysToRace };
  if (
    daysToRace <= prepLeadDays ||
    isPublicationStageAtLeast(publicationStage, "race_book_published")
  ) {
    return { phase: "preparation", daysToRace };
  }
  if (commitment === "considering") return { phase: "discovery", daysToRace };
  return { phase: "training", daysToRace };
}

export function orderPreRaceCampaigns(races = [], { now = new Date(), focusRaceId = null } = {}) {
  const nowDate = dateValue(now) ?? new Date();
  nowDate.setHours(0, 0, 0, 0);
  const candidates = races
    .filter(race => !TERMINAL_STATUSES.has(race.status) && !race.deletedAt)
    .map(race => {
      const date = dateValue(race.raceDate ?? race.snapshot?.schedule?.startDate);
      if (date) date.setHours(0, 0, 0, 0);
      return { race, date };
    })
    .filter(item => item.date && item.date >= nowDate);
  const registered = candidates
    .filter(item => getRacePlanningStatus(item.race) === "registered")
    .sort((a, b) => a.date - b.date);
  const targets = candidates
    .filter(item => getRacePlanningStatus(item.race) === "target")
    .sort((a, b) => {
      const focusDelta = Number(b.race.id === focusRaceId) - Number(a.race.id === focusRaceId);
      return focusDelta || a.date - b.date;
    });
  return [...registered, ...targets].map(item => item.race);
}

export function resolvePlanningRace(races = [], { now = new Date(), focusRaceId = null } = {}) {
  const orderedRaces = orderPreRaceCampaigns(races, { now, focusRaceId });
  const registered = orderedRaces.filter(race => getRacePlanningStatus(race) === "registered");
  const targets = orderedRaces.filter(race => getRacePlanningStatus(race) === "target");
  if (registered.length) {
    return { race: registered[0], orderedRaces, source: "registered_priority", needsConfirmation: false };
  }
  const confirmed = targets.find(race => race.id === focusRaceId);
  if (confirmed) {
    return { race: confirmed, orderedRaces, source: "user_confirmed_target", needsConfirmation: false };
  }
  return {
    race: targets[0] ?? null,
    orderedRaces,
    source: targets.length ? "nearest_target_suggestion" : "none",
    needsConfirmation: targets.length > 0,
  };
}

export function resolvePrimaryRace(races = [], now = new Date(), focusRaceId = null) {
  return resolvePlanningRace(races, { now, focusRaceId }).race;
}
