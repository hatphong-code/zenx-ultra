import { getRacePlanningStatus } from "../domain/raceCampaign";

function toDate(value) {
  if (!value) return null;
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function distanceKm(race = {}) {
  return Math.max(0, Number(
    race._snapshot?.distanceKm ?? race.structure?.distanceKm ?? race.distanceKm ?? 0
  ) || 0);
}

function raceName(race = {}) {
  return race._snapshot?.name ?? race.name ?? "";
}

function compactRace(race, role, trainingAuthority) {
  const date = toDate(race.raceDate ?? race._snapshot?.startDate);
  return {
    id: race.id ?? null,
    name: raceName(race),
    raceDate: date,
    distanceKm: distanceKm(race),
    status: getRacePlanningStatus(race),
    role,
    trainingAuthority,
  };
}

function minimumRecoveryDays(race) {
  const km = distanceKm(race);
  if (km >= 160) return 28;
  if (km >= 100) return 21;
  if (km >= 70) return 14;
  if (km > 42) return 10;
  return 7;
}

function buildBridge(from, to) {
  const gapDays = Math.max(0, Math.round((to.raceDate - from.raceDate) / 86400000));
  const recoveryDays = minimumRecoveryDays(from);
  let mode = "full_rebuild";
  let risk = "low";
  let prescription = "recover_then_rebuild";
  if (gapDays <= recoveryDays) {
    mode = "recovery_only";
    risk = "high";
    prescription = "no_second_peak";
  } else if (gapDays <= recoveryDays + 21) {
    mode = "compressed_bridge";
    risk = "high";
    prescription = "recover_then_maintain";
  } else if (gapDays <= recoveryDays + 56) {
    mode = "short_rebuild";
    risk = "medium";
    prescription = "recover_then_short_build";
  }
  return {
    fromRaceId: from.id,
    toRaceId: to.id,
    gapDays,
    minimumRecoveryDays: recoveryDays,
    mode,
    risk,
    prescription,
    duplicatePeakAllowed: mode === "full_rebuild",
  };
}

export function buildRacePlanningCalendar({ races = [], primaryRace = null, now = new Date() } = {}) {
  const today = toDate(now) ?? new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = races
    .map(race => ({ race, date: toDate(race.raceDate ?? race._snapshot?.startDate) }))
    .filter(item => item.date && item.date >= today && !["cancelled", "completed", "finished", "dnf", "dns", "archived"].includes(item.race.status))
    .sort((a, b) => a.date - b.date);
  const primaryId = primaryRace?.id ?? null;
  const primarySource = upcoming.find(item => item.race.id === primaryId)?.race ?? primaryRace ?? null;
  const primary = primarySource ? compactRace(primarySource, "primary", "prescription") : null;

  const registered = upcoming
    .filter(item => getRacePlanningStatus(item.race) === "registered" && item.race.id !== primaryId)
    .map(item => compactRace(item.race, "secondary_registered", "constraint"));
  const targets = upcoming
    .filter(item => getRacePlanningStatus(item.race) === "target" && item.race.id !== primaryId)
    .map(item => compactRace(item.race, "advisory_target", "none"));
  const registeredSequence = [primary, ...registered]
    .filter(race => race?.status === "registered")
    .sort((a, b) => a.raceDate - b.raceDate);
  const bridges = registeredSequence.slice(1).map((race, index) => buildBridge(registeredSequence[index], race));

  return {
    version: "race_planning_calendar_v1",
    generatedAt: today.toISOString(),
    primary,
    secondaryRegistered: registered,
    advisoryTargets: targets,
    registeredSequence,
    bridges,
    nextConstraint: bridges[0] ?? null,
    rules: {
      primaryOwnsPrescription: true,
      registeredRacesAreConstraints: true,
      targetRacesAreAdvisory: true,
      duplicatePeakRequiresFullRebuild: true,
    },
  };
}
