import { computePrediction } from "./predictionEngine";
import { computeExperienceGap } from "../domain/raceCampaign";
import { applyPredictionCalibration } from "./predictionCalibrationEngine";

export function computeReadinessAssessment({
  raceAnalysis,
  race,
  athleteFeatures = {},
  athleteExperience = {},
  weeklyFeatures = {},
  conditions = {},
  daysToRace = null,
  evidenceAsOf = null,
  predictionCalibration = null,
} = {}) {
  if (!raceAnalysis) throw new Error("raceAnalysis is required");
  const baseRsi = raceAnalysis.outputs ?? raceAnalysis;
  const rsi = {
    ...baseRsi,
    raceSeverityIndex: raceAnalysis.score ?? baseRsi.raceSeverityIndex,
    _distanceKm: race?.distanceKm ?? baseRsi._distanceKm ?? 50,
    _verticalGainM: race?.elevationGain ?? baseRsi._verticalGainM ?? 2000,
  };
  const rawPrediction = computePrediction(athleteFeatures, weeklyFeatures, rsi, conditions);
  const prediction = applyPredictionCalibration(rawPrediction, predictionCalibration, {
    distanceKm: race?.distanceKm ?? rsi._distanceKm,
  });

  return {
    assessmentVersion: "2.0",
    evidenceAsOf: evidenceAsOf ?? new Date().toISOString(),
    daysToRace,
    raceAnalysisRevision: raceAnalysis.revision ?? null,
    raceAnalysisConfidence: raceAnalysis.confidence ?? null,
    experienceGap: computeExperienceGap(athleteExperience, race),
    outputs: prediction,
    rawOutputs: rawPrediction,
    calibrationProfileVersion: predictionCalibration?.version ?? null,
    confidence: Math.min(prediction.confidenceScore ?? 0, raceAnalysis.confidence ?? 100),
  };
}
