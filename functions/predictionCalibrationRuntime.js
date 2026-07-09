function num(value, fallback = null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function raceDistanceBand(distanceKm) {
  const km = num(distanceKm, 0);
  if (km >= 150) return "100_mile";
  if (km >= 90) return "100k";
  if (km > 42.195) return "ultra_short";
  return "trail_marathon_or_less";
}

function summarize(samples, minimumSamples) {
  const probability = samples.filter(sample => sample.performanceCalibration?.probabilityError != null);
  const time = samples.filter(sample => sample.performanceCalibration?.finishTimeErrorPct != null);
  const probabilityBiasPoints = probability.length ? probability.reduce((sum, sample) => sum + sample.performanceCalibration.probabilityError * 100, 0) / probability.length : 0;
  const timeBiasPct = time.length ? time.reduce((sum, sample) => sum + sample.performanceCalibration.finishTimeErrorPct, 0) / time.length : 0;
  return {
    probabilitySamples: probability.length,
    finishTimeSamples: time.length,
    probabilityActive: probability.length >= minimumSamples,
    finishTimeActive: time.length >= minimumSamples,
    probabilityAdjustmentPoints: Math.round(clamp(-probabilityBiasPoints, -12, 12) * 10) / 10,
    finishTimeAdjustmentPct: Math.round(clamp(timeBiasPct, -15, 15) * 10) / 10,
  };
}

function derivePredictionCalibrationProfile(learningArtifacts = [], { minimumSamples = 3 } = {}) {
  const samples = learningArtifacts.filter(item => item?.performanceCalibration?.eligible !== false);
  const bands = {};
  for (const band of ["trail_marathon_or_less", "ultra_short", "100k", "100_mile"]) {
    bands[band] = summarize(samples.filter(sample => sample.raceContext?.distanceBand === band), minimumSamples);
  }
  const global = summarize(samples, minimumSamples);
  return {
    version: "prediction_calibration_v1",
    status: global.probabilityActive || global.finishTimeActive ? "active" : "collecting",
    minimumSamples,
    totalArtifacts: learningArtifacts.length,
    eligibleSamples: samples.length,
    global,
    bands,
    limits: { probabilityPoints: 12, finishTimePct: 15 },
  };
}

function buildPredictionCalibrationSamples(races = []) {
  return races
    .filter(race => race?.learningSummary?.performanceCalibration)
    .map(race => ({
      raceId: race.id,
      raceContext: race.learningSummary.raceContext ?? {
        distanceKm: num(race._snapshot?.distanceKm ?? race.structure?.distanceKm ?? race.distanceKm, 0),
        distanceBand: raceDistanceBand(race._snapshot?.distanceKm ?? race.structure?.distanceKm ?? race.distanceKm),
      },
      performanceCalibration: race.learningSummary.performanceCalibration,
    }));
}

module.exports = { buildPredictionCalibrationSamples, derivePredictionCalibrationProfile, raceDistanceBand };
