function num(value, fallback = null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function raceDistanceBand(distanceKm) {
  const km = num(distanceKm, 0);
  if (km >= 150) return "100_mile";
  if (km >= 90) return "100k";
  if (km > 42.195) return "ultra_short";
  return "trail_marathon_or_less";
}

function summarize(samples, minimumSamples) {
  const probability = samples.filter(sample => sample.performanceCalibration?.probabilityError != null);
  const time = samples.filter(sample => sample.performanceCalibration?.finishTimeErrorPct != null);
  const probabilityBiasPoints = probability.length
    ? probability.reduce((sum, sample) => sum + sample.performanceCalibration.probabilityError * 100, 0) / probability.length
    : 0;
  const timeBiasPct = time.length
    ? time.reduce((sum, sample) => sum + sample.performanceCalibration.finishTimeErrorPct, 0) / time.length
    : 0;
  return {
    probabilitySamples: probability.length,
    finishTimeSamples: time.length,
    probabilityActive: probability.length >= minimumSamples,
    finishTimeActive: time.length >= minimumSamples,
    probabilityAdjustmentPoints: Math.round(clamp(-probabilityBiasPoints, -12, 12) * 10) / 10,
    finishTimeAdjustmentPct: Math.round(clamp(timeBiasPct, -15, 15) * 10) / 10,
  };
}

export function derivePredictionCalibrationProfile(learningArtifacts = [], { minimumSamples = 3 } = {}) {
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

export function applyPredictionCalibration(rawPrediction = {}, calibrationProfile = null, { distanceKm = 0 } = {}) {
  const rawProbability = num(rawPrediction.finishProbabilityScore);
  const rawHours = num(rawPrediction.estimatedFinishHrs);
  const band = raceDistanceBand(distanceKm);
  const bandProfile = calibrationProfile?.bands?.[band];
  const global = calibrationProfile?.global;
  const probabilityRule = bandProfile?.probabilityActive ? bandProfile : global?.probabilityActive ? global : null;
  const timeRule = bandProfile?.finishTimeActive ? bandProfile : global?.finishTimeActive ? global : null;
  const probabilityAdjustment = probabilityRule?.probabilityAdjustmentPoints ?? 0;
  const timeAdjustmentPct = timeRule?.finishTimeAdjustmentPct ?? 0;
  const finishProbabilityScore = rawProbability == null ? null : Math.round(clamp(rawProbability + probabilityAdjustment, 5, 98));
  const estimatedFinishHrs = rawHours == null ? null : Math.round(rawHours * (1 + timeAdjustmentPct / 100) * 100) / 100;
  const timeFactor = rawHours && estimatedFinishHrs ? estimatedFinishHrs / rawHours : 1;
  const effectiveCutoff = rawPrediction.effectiveCutoff;
  const cutoffSafetyMargin = effectiveCutoff && estimatedFinishHrs != null
    ? Math.round((effectiveCutoff - estimatedFinishHrs) * 100) / 100
    : rawPrediction.cutoffSafetyMargin ?? null;
  const pace = num(rawPrediction.estimatedPaceMinPerKm);
  const estimatedPaceMinPerKm = pace == null ? null : Math.round(pace * timeFactor * 100) / 100;
  const paceBuffer = effectiveCutoff && distanceKm
    ? Math.round(((effectiveCutoff * 60 / distanceKm) - estimatedPaceMinPerKm) * 100) / 100
    : rawPrediction.paceBuffer ?? null;
  const perCpCutoffStatus = (rawPrediction.perCpCutoffStatus ?? []).map(cp => {
    const estimatedTimeAtCpHrs = Math.round(num(cp.estimatedTimeAtCpHrs, 0) * timeFactor * 100) / 100;
    const marginHrs = cp.cotHrsFromStart != null ? Math.round((cp.cotHrsFromStart - estimatedTimeAtCpHrs) * 100) / 100 : null;
    return {
      ...cp,
      estimatedTimeAtCpHrs,
      marginHrs,
      cutoffStatus: marginHrs == null ? "unknown" : marginHrs > 2 ? "safe" : marginHrs > 0.5 ? "watch" : marginHrs > 0 ? "critical" : "dnf_risk",
    };
  });
  const cpByLabel = new Map(perCpCutoffStatus.map(cp => [cp.cpLabel, cp]));
  const cpTimeline = (rawPrediction.cpTimeline ?? []).map(cp => {
    const calibrated = cpByLabel.get(cp.cpLabel);
    if (!calibrated) return cp;
    const rawCheckpoint = (rawPrediction.perCpCutoffStatus ?? []).find(item => item.cpLabel === cp.cpLabel);
    const clockMatch = String(cp.estimatedVnTime ?? "").match(/^(\d{1,2}):(\d{2})$/);
    if (!clockMatch || rawCheckpoint?.estimatedTimeAtCpHrs == null) {
      return { ...cp, marginHrs: calibrated.marginHrs, cutoffStatus: calibrated.cutoffStatus };
    }
    const rawClockMinutes = num(cp.dayOffset, 0) * 1440 + Number(clockMatch[1]) * 60 + Number(clockMatch[2]);
    const deltaMinutes = Math.round((calibrated.estimatedTimeAtCpHrs - rawCheckpoint.estimatedTimeAtCpHrs) * 60);
    const calibratedClockMinutes = Math.max(0, rawClockMinutes + deltaMinutes);
    const minuteOfDay = calibratedClockMinutes % 1440;
    return {
      ...cp,
      estimatedVnTime: `${String(Math.floor(minuteOfDay / 60)).padStart(2, "0")}:${String(minuteOfDay % 60).padStart(2, "0")}`,
      dayOffset: Math.floor(calibratedClockMinutes / 1440),
      marginHrs: calibrated.marginHrs,
      cutoffStatus: calibrated.cutoffStatus,
    };
  });
  const dnfRiskCp = perCpCutoffStatus.find(cp => cp.cutoffStatus === "dnf_risk") ?? null;
  const criticalCp = perCpCutoffStatus.find(cp => cp.cutoffStatus === "critical") ?? null;
  const comparableCps = perCpCutoffStatus.filter(cp => cp.marginHrs != null);
  const tightestCutoffCp = comparableCps.length
    ? comparableCps.reduce((tightest, cp) => cp.marginHrs < tightest.marginHrs ? cp : tightest)
    : null;
  const applied = Boolean(probabilityRule || timeRule);
  return {
    ...rawPrediction,
    finishProbabilityScore,
    finishProbabilityBand: finishProbabilityScore >= 85 ? "very_high" : finishProbabilityScore >= 70 ? "high" : finishProbabilityScore >= 55 ? "good" : finishProbabilityScore >= 40 ? "moderate" : "low",
    estimatedFinishHrs,
    estimatedPaceMinPerKm,
    cutoffSafetyMargin,
    paceBuffer,
    perCpCutoffStatus,
    cpTimeline,
    dnfRiskCp,
    criticalCp,
    tightestCutoffCp,
    calibration: {
      version: calibrationProfile?.version ?? null,
      status: applied ? "applied" : "not_enough_samples",
      distanceBand: band,
      probabilityAdjustmentPoints: probabilityAdjustment,
      finishTimeAdjustmentPct: timeAdjustmentPct,
      probabilitySamples: probabilityRule?.probabilitySamples ?? 0,
      finishTimeSamples: timeRule?.finishTimeSamples ?? 0,
      probabilitySource: probabilityRule === bandProfile ? "distance_band" : probabilityRule ? "global" : null,
      finishTimeSource: timeRule === bandProfile ? "distance_band" : timeRule ? "global" : null,
    },
    rawPrediction: {
      finishProbabilityScore: rawProbability,
      estimatedFinishHrs: rawHours,
      estimatedPaceMinPerKm: pace,
      cutoffSafetyMargin: rawPrediction.cutoffSafetyMargin ?? null,
    },
  };
}
