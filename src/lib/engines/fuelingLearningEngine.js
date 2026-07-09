function num(value, fallback = null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function canonicalOutcome(race = {}) {
  if (["finished", "dnf", "dns"].includes(race.outcome?.status)) return race.outcome.status;
  if (race.status === "completed") return "finished";
  return ["dnf", "dns"].includes(race.status) ? race.status : null;
}

export function deriveFuelingLearningProfile(races = []) {
  const samples = races.map(race => {
    const detail = race.fuelingOutcome ?? {};
    const learning = race.learningSummary?.fuelingLearning ?? {};
    const outcome = canonicalOutcome(race);
    if (!outcome || outcome === "dns") return null;
    const gelRatioPct = num(detail.gelRatioPct ?? learning.gelRatioPct);
    const gutIssues = detail.gutIssues ?? learning.gutIssues ?? null;
    const rootCause = learning.rootCause ?? race.dnfReason ?? null;
    const signal = learning.signal ?? (rootCause === "fueling" || rootCause === "fueling_failure" ? "negative" : "unknown");
    if (gelRatioPct == null && !gutIssues && signal === "unknown") return null;
    return {
      raceId: race.id,
      gelRatioPct,
      gutIssues,
      signal,
      rootCause,
      realFoodOk: detail.realFoodOk ?? learning.realFoodOk ?? null,
      liquidCarbsUsed: detail.liquidCarbsUsed ?? learning.liquidCarbsUsed ?? null,
    };
  }).filter(Boolean);

  const ratios = samples.map(sample => sample.gelRatioPct).filter(value => value != null);
  const severeGutCount = samples.filter(sample => sample.gutIssues === "severe").length;
  const mildGutCount = samples.filter(sample => sample.gutIssues === "mild").length;
  const fuelingFailureCount = samples.filter(sample => sample.signal === "negative" || ["fueling", "fueling_failure"].includes(sample.rootCause)).length;
  const targetGelRatioPct = ratios.length >= 2
    ? Math.round(ratios.reduce((sum, value) => sum + value, 0) / ratios.length)
    : null;
  const gelRatioAdjustmentPoints = severeGutCount ? -15 : mildGutCount >= 2 ? -8 : 0;
  const fuelingFrequencyAdjustmentMin = fuelingFailureCount >= 2 && severeGutCount === 0 ? -10 : 0;
  const active = ratios.length >= 2 || severeGutCount >= 1 || fuelingFailureCount >= 2;

  return {
    version: "fueling_learning_v1",
    status: active ? "active" : "collecting",
    sampleCount: samples.length,
    ratioSampleCount: ratios.length,
    severeGutCount,
    mildGutCount,
    fuelingFailureCount,
    targetGelRatioPct,
    gelRatioAdjustmentPoints,
    fuelingFrequencyAdjustmentMin,
    realFoodValidated: samples.filter(sample => sample.realFoodOk === true).length >= 2,
    liquidCarbsValidated: samples.filter(sample => sample.liquidCarbsUsed === true).length >= 2,
    sampleRaceIds: samples.map(sample => sample.raceId).filter(Boolean),
  };
}
