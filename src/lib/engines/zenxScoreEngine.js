function num(value, fallback = 0) { if (value == null || value === "") return fallback; const parsed = Number(value); return Number.isFinite(parsed) ? parsed : fallback; }
function clamp100(value) { return Math.max(0, Math.min(100, Math.round(value))); }

export function computeZenxScoreModel({ apf = null, weeklySignals = [], races = [], injurySignal = null, previous = null, now = new Date() } = {}) {
  const completedWeeks = weeklySignals.filter(week => num(week.totalDistance) > 0 || num(week.sessionCount) > 0).slice(0, 8);
  const finished = races.filter(race => race.outcome?.status === "finished" || race.status === "completed");
  const started = races.filter(race => ["finished", "dnf"].includes(race.outcome?.status) || ["completed", "dnf"].includes(race.status));
  const finishRate = started.length ? finished.length / started.length : 0;
  const adherenceValues = completedWeeks.map(week => num(week.planAdherencePct ?? week.adherencePct, null)).filter(Number.isFinite);
  const adherence = adherenceValues.length ? adherenceValues.reduce((a, b) => a + b, 0) / adherenceValues.length : 0;
  const components = {
    proficiency:clamp100(apf?.score),
    execution:clamp100(adherenceValues.length ? adherence : num(apf?.subScores?.trainingConsistency)),
    raceEvidence:clamp100(finishRate * 70 + Math.min(finished.length, 6) * 5),
    resilience:clamp100(injurySignal?.status === "balanced" ? 85 : injurySignal?.status === "caution" ? 55 : injurySignal?.status === "high" ? 30 : 50),
  };
  const rawScore = Math.round((components.proficiency * .4 + components.execution * .25 + components.raceEvidence * .2 + components.resilience * .15) * 10);
  const active = apf?.status === "active" && completedWeeks.length >= 4;
  const previousActive = previous?.status === "active" || previous?.status === "stale_cache";
  const score = !active && previousActive ? previous.score : rawScore;
  return {
    version:"zenx_score_model_v1",
    visibility:"private",
    status:active ? "active" : previousActive ? "stale_cache" : "collecting",
    score,
    scale:{ min:0, max:1000 },
    components:active || !previousActive ? components : previous.components,
    progressionDelta:active && previous?.score != null ? score - Number(previous.score) : 0,
    evidence:{ completedWeeks:completedWeeks.length, finishedRaces:finished.length, startedRaces:started.length, adherenceWeeks:adherenceValues.length },
    missingEvidence:[apf?.status !== "active" && "active_apf", completedWeeks.length < 4 && "four_training_weeks"].filter(Boolean),
    governance:{ publicEligible:false, rankingEligible:false, userConsentRequired:true },
    computedAt:now.toISOString(),
  };
}
