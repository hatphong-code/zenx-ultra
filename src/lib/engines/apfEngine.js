function num(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value) { return Math.max(0, Math.min(100, Math.round(value))); }

function average(values = []) {
  const valid = values.filter(Number.isFinite);
  return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : 0;
}

function tierFor(score) {
  if (score >= 90) return "elite";
  if (score >= 78) return "expert";
  if (score >= 60) return "advanced";
  if (score >= 40) return "intermediate";
  return "beginner";
}

function sessionDistance(session = {}) { return num(session.distanceKm ?? session.distance ?? session.totalDistance); }
function sessionDurationSec(session = {}) { return num(session.movingTimeSec ?? session.durationSec ?? session.elapsedTimeSec); }

export function computeApfAssessment({ profile = {}, weeklySignals = [], sessions = [], races = [], previous = null, now = new Date() } = {}) {
  const completedWeeks = weeklySignals.filter(week => num(week.totalDistance) > 0 || num(week.sessionCount) > 0).slice(0, 8);
  const runSessions = sessions.filter(session => ["run", "trail_run", "virtual_run"].includes(session.activityType ?? session.type ?? "run"));
  const roadLongRuns = runSessions.filter(session => {
    const terrain = String(session.terrainType ?? session.sportType ?? session.surface ?? "").toLowerCase();
    return sessionDistance(session) >= 15 && !terrain.includes("trail");
  });
  const trailSessions = runSessions.filter(session => String(session.terrainType ?? session.sportType ?? session.surface ?? "").toLowerCase().includes("trail"));
  const roadPaces = roadLongRuns.map(session => {
    const distance = sessionDistance(session);
    const duration = sessionDurationSec(session);
    return distance > 0 && duration > 0 ? duration / 60 / distance : null;
  }).filter(Number.isFinite);

  const avgDistance = average(completedWeeks.map(week => num(week.totalDistance)));
  const avgVertical = average(completedWeeks.map(week => num(week.totalVertical)));
  const avgLongRun = average(completedWeeks.map(week => num(week.longestRunKm)));
  const activeWeekRatio = completedWeeks.length / 8;
  const consistencySessions = average(completedWeeks.map(week => num(week.sessionCount ?? week.runSessionCount)));
  const finishedRaces = races.filter(race => race.outcome?.status === "finished" || race.status === "completed");
  const experience = profile.experience ?? {};

  const subScores = {
    endurance: clamp((avgDistance / 100) * 45 + (avgLongRun / 35) * 45 + Math.min(completedWeeks.length, 8) * 1.25),
    speed: roadPaces.length ? clamp(105 - average(roadPaces) * 7) : 25,
    elevationTolerance: clamp((avgVertical / 3000) * 65 + Math.min(trailSessions.length, 8) * 4.5),
    trainingConsistency: clamp(activeWeekRatio * 65 + Math.min(consistencySessions, 5) / 5 * 35),
    experience: clamp(num(experience.trainingAge) * 7 + finishedRaces.length * 5 + num(experience.longestCompletedKm ?? experience.longestRaceKm) * 0.18),
  };
  const score = clamp(
    subScores.endurance * 0.30 + subScores.speed * 0.20 + subScores.elevationTolerance * 0.20
    + subScores.trainingConsistency * 0.20 + subScores.experience * 0.10
  );
  const missingEvidence = [];
  if (completedWeeks.length < 4) missingEvidence.push("four_completed_training_weeks");
  if (!roadLongRuns.length) missingEvidence.push("road_long_run_anchor");
  if (!trailSessions.length) missingEvidence.push("trail_specific_exposure");
  const active = completedWeeks.length >= 4 && roadLongRuns.length >= 1;
  const previousActive = previous?.status === "active" || previous?.status === "stale_cache";
  const effectiveScore = !active && previousActive ? previous.score : score;
  const computedAt = now.toISOString();
  return {
    version: "apf_v1",
    status: active ? "active" : previousActive ? "stale_cache" : "collecting",
    score: effectiveScore,
    tier: active || !previousActive ? tierFor(effectiveScore) : previous.tier,
    subScores: active || !previousActive ? subScores : previous.subScores,
    progressionDelta: active && previous?.score != null ? effectiveScore - Number(previous.score) : 0,
    evidence: { completedWeeks:completedWeeks.length, roadLongRuns:roadLongRuns.length, trailSessions:trailSessions.length, finishedRaces:finishedRaces.length },
    missingEvidence,
    dataFreshness: { asOf:computedAt, confidence:active ? (completedWeeks.length >= 8 ? "high" : "medium") : "low", cached:!active && previousActive },
  };
}
