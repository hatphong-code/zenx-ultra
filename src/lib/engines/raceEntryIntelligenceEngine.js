function num(value, fallback = 0) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : fallback; }
function clamp(value) { return Math.max(0, Math.min(100, Math.round(value))); }

export function scoreRaceEntry({ race = {}, apfAssessment = null, experience = {}, now = new Date() } = {}) {
  const distance = num(race.distanceKm, 50);
  const elevation = num(race.elevationGain ?? race.verticalGainM);
  const technicality = num(race.technicalityIndex, race.difficultyTier === "SS" ? 9 : race.difficultyTier === "S" ? 8 : race.difficultyTier === "A" ? 6 : 4);
  const date = race.startDate ? new Date(race.startDate) : null;
  const daysToRace = date && Number.isFinite(date.getTime()) ? Math.ceil((date - now) / 86400000) : null;
  const apfScore = num(apfAssessment?.score, 30);
  const longest = num(experience.longestCompletedKm ?? experience.longestRaceKm);
  const demand = clamp(distance * 0.42 + elevation / 100 + technicality * 3);
  const capability = clamp(apfScore * 0.72 + Math.min(longest, 170) * 0.20 + num(experience.completedTrailRaces ?? experience.ultraCount) * 1.5);
  const distanceGap = Math.max(0, distance - Math.max(longest, capability * 1.2));
  const preparationPenalty = daysToRace == null ? 8 : daysToRace < 30 ? 25 : daysToRace < 60 ? 12 : 0;
  const score = clamp(70 + (capability - demand) * 0.55 - distanceGap * 0.35 - preparationPenalty);
  const fit = score >= 75 ? "good_fit" : score >= 60 ? "stretch" : score >= 42 ? "ambitious" : "not_recommended";
  const reasons = [];
  if (distance > longest * 1.5 && longest > 0) reasons.push("large_distance_step");
  if (elevation / Math.max(distance, 1) > 50) reasons.push("high_vertical_density");
  if (daysToRace != null && daysToRace < 60) reasons.push("short_preparation_window");
  if (apfAssessment?.status !== "active") reasons.push("apf_low_confidence");
  return {
    version:"race_entry_intelligence_v1",
    score,
    fit,
    confidence:apfAssessment?.status === "active" ? "medium" : "low",
    demand,
    capability,
    daysToRace,
    reasons,
  };
}

export function rankRaceEntries(races = [], context = {}) {
  return races.map(race => ({ race, recommendation:scoreRaceEntry({ ...context, race }) }))
    .sort((a, b) => b.recommendation.score - a.recommendation.score);
}
