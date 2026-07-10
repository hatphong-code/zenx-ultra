import { getRacePlanningStatus } from "../domain/raceCampaign";

function toDate(value) {
  if (!value) return null;
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function raceDate(race = {}) {
  return toDate(race.raceDate ?? race._snapshot?.startDate ?? race.startDate);
}

function commitment(race = {}) {
  return getRacePlanningStatus(race);
}

function isOutcomeRace(race = {}) {
  return Boolean(race.outcome?.status) || ["completed", "dnf", "dns"].includes(race.status);
}

export function resolveRaceDayIntelRace(races = [], now = new Date()) {
  return races
    .filter(race => commitment(race) === "registered" && !isOutcomeRace(race) && raceDate(race) && raceDate(race) >= new Date(now.getFullYear(), now.getMonth(), now.getDate()))
    .sort((a, b) => raceDate(a) - raceDate(b))[0] ?? null;
}

function phaseFor(daysToRace) {
  if (daysToRace === 0) return "race_day";
  if (daysToRace === 1) return "race_eve";
  if (daysToRace <= 4) return "final_checks";
  if (daysToRace <= 9) return "strategy_lock";
  return "readiness_snapshot";
}

export function buildRaceDayIntelFeed({ races = [], weeklyFeatures = {}, now = new Date() } = {}) {
  const race = resolveRaceDayIntelRace(races, now);
  if (!race) return { active: false, reason: "no_registered_race" };
  const date = raceDate(race);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const raceDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysToRace = Math.ceil((raceDay - today) / 86400000);
  if (daysToRace < 0 || daysToRace > 14) return { active: false, reason: "outside_window", raceId: race.id, daysToRace };

  const phase = phaseFor(daysToRace);
  const prediction = race.intelligenceSummary ?? race._prediction ?? race.latestReadinessAssessment?.outputs ?? {};
  const probability = Number(prediction.finishProbability ?? prediction.finishProbabilityScore);
  const cutoffMargin = Number(prediction.cutoffSafetyMargin);
  const fatigue = Number(weeklyFeatures.fatigueTrajectoryCurrent ?? weeklyFeatures.fatigueScore ?? 0);
  const requiresAcknowledgement = race.changeAwareness?.requiresAcknowledgement === true
    || race.publicationRequiresAcknowledgement === true;
  const prepProgress = race.prepProgress ?? {};
  const weather = race.environment?.weatherData ?? {};
  const weatherFetchedAt = toDate(race.environment?.fetchedAt ?? race.environment?.updatedAt);
  const weatherAgeHours = weatherFetchedAt ? (now - weatherFetchedAt) / 3600000 : null;
  const signals = [];

  if (requiresAcknowledgement) signals.push({ id: "race_update", severity: "critical", action: "review_update" });
  if (Number.isFinite(probability) && probability < 55) signals.push({ id: "readiness_risk", severity: "warning", value: Math.round(probability), action: "view_prediction" });
  if (Number.isFinite(cutoffMargin) && cutoffMargin < 1) signals.push({ id: "cutoff_risk", severity: "warning", value: cutoffMargin, action: "view_prediction" });
  if (fatigue > 75) signals.push({ id: "protect_recovery", severity: "warning", value: Math.round(fatigue), action: "view_coach" });
  if (daysToRace <= 4 && Number(prepProgress.mandatoryRemaining) > 0) signals.push({ id: "gear_incomplete", severity: "warning", value: Number(prepProgress.mandatoryRemaining), action: "open_preparation" });
  if (daysToRace <= 3 && (weatherAgeHours == null || weatherAgeHours > 24)) signals.push({ id: "weather_stale", severity: "info", value: weatherAgeHours == null ? null : Math.round(weatherAgeHours), action: "open_preparation" });
  if (daysToRace <= 3 && (Number(weather.maxTempCelsius ?? weather.tempCelsius) >= 32 || Number(weather.rainProbability ?? weather.pop) >= 0.6)) {
    signals.push({ id: "weather_risk", severity: "warning", action: "open_preparation" });
  }

  const phaseSignal = {
    readiness_snapshot: { id: "readiness_snapshot", severity: "info", value: Number.isFinite(probability) ? Math.round(probability) : null, action: "view_prediction" },
    strategy_lock: { id: "strategy_lock", severity: "info", value: Number.isFinite(cutoffMargin) ? cutoffMargin : null, action: "view_prediction" },
    final_checks: { id: "final_checks", severity: "info", action: "open_preparation" },
    race_eve: { id: "race_eve", severity: "critical", action: "open_preparation" },
    race_day: { id: "race_day", severity: "critical", action: "open_race" },
  }[phase];
  if (!signals.some(signal => signal.id === phaseSignal.id)) signals.push(phaseSignal);

  return {
    version: "race_day_intel_v1",
    active: true,
    raceId: race.id,
    raceName: race.name ?? race._snapshot?.name ?? "Race",
    daysToRace,
    phase,
    signals: signals.slice(0, 3),
    evidence: {
      checklistCompletionPct: Number(prepProgress.completionPct ?? 0),
      mandatoryRemaining: Number(prepProgress.mandatoryRemaining ?? 0),
      weatherAgeHours: weatherAgeHours == null ? null : Math.round(weatherAgeHours * 10) / 10,
    },
  };
}
