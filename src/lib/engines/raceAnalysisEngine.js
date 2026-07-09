import { computeRSI, deriveCotHrsFromLocalCutoff } from "./raceEngine";
import { computeRaceDataCompleteness, inferRacePublicationStage } from "../domain/racePublication";

function terrainTechnicality(terrainType) {
  return { runnable: 3, moderate: 5, technical: 8, extreme: 10 }[terrainType] ?? 5;
}

function normalizedCheckpoints(checkpoints = [], race = {}) {
  return checkpoints
    .filter(cp => cp.distanceFromStartKm != null || cp.kmMark != null)
    .map((cp, index) => {
      const cutoff = cp.cutoffArrivalDatetime?.toDate
        ? cp.cutoffArrivalDatetime.toDate().toISOString()
        : cp.cutoffArrivalDatetime;
      return {
        cpLabel: cp.code ?? cp.name ?? cp.cpLabel ?? `CP${index + 1}`,
        kmMark: Number(cp.distanceFromStartKm ?? cp.kmMark),
        cotHrsFromStart: cp.cotHrsFromStart ?? deriveCotHrsFromLocalCutoff(
          cutoff,
          race.startDate,
          race.startTime ?? "08:00"
        ),
        hasFood: cp.hasServices ?? cp.hasFood ?? true,
        isWaterOnly: cp.hasServices === false || cp.isWaterOnly === true,
      };
    });
}

export function computeRaceAnalysis({ race = {}, checkpoints = [], referenceConditions = null } = {}) {
  const completeness = computeRaceDataCompleteness(race, checkpoints);
  const publicationStage = inferRacePublicationStage(race, completeness);
  const perCpCutoffs = normalizedCheckpoints(checkpoints, race);
  const missingDrivers = [];

  if (race.distanceKm == null) missingDrivers.push("distance");
  if (race.elevationGain == null) missingDrivers.push("elevation_gain");
  if (!race.terrainType) missingDrivers.push("terrain_type");
  if (race.totalCutoffHrs == null) missingDrivers.push("official_cutoff");
  if (perCpCutoffs.length === 0) missingDrivers.push("checkpoints");
  if (perCpCutoffs.length > 0 && perCpCutoffs.some(cp => cp.cotHrsFromStart == null)) {
    missingDrivers.push("checkpoint_cutoffs");
  }

  const structure = {
    distanceKm: race.distanceKm ?? 50,
    verticalGainM: race.elevationGain ?? 2000,
    technicalityIndex: race.technicalityIndex ?? terrainTechnicality(race.terrainType),
    totalCutoffHrs: race.totalCutoffHrs ?? null,
    startTime: race.startTime ?? "08:00",
    startDate: race.startDate ?? null,
    nightExposurePercent: race.nightExposurePercent ?? 0,
    altitudeMaxM: race.altitudeMaxM ?? 0,
    altitudeStartM: race.altitudeStartM ?? 0,
    isMultiDay: race.isMultiDay ?? false,
    checkpointCount: perCpCutoffs.length,
    perCpCutoffs,
  };

  // Forecast weather is deliberately excluded. Stable reference climate may be
  // supplied; otherwise neutral conditions keep intrinsic RSI weather-independent.
  const environment = referenceConditions ?? {
    maxTempCelsius: 20,
    humidityPercent: 60,
    windExposure: "moderate",
  };
  const rsi = computeRSI(structure, environment);

  const confidence = Math.round(
    completeness.identity * 0.10 +
    completeness.schedule * 0.10 +
    completeness.course * 0.35 +
    completeness.checkpoints * 0.15 +
    completeness.cutoffs * 0.25 +
    completeness.officialGear * 0.05
  );
  const uncertainty = Math.max(2, Math.round((100 - confidence) * 0.18));
  const score = rsi.raceSeverityIndex;

  return {
    analysisVersion: "1.0",
    score,
    raceSeverityIndex: score,
    estimatedRange: [Math.max(0, score - uncertainty), Math.min(100, score + uncertainty)],
    confidence,
    status: confidence >= 80 ? "official" : "provisional",
    publicationStage,
    completeness,
    missingDrivers,
    outputs: rsi,
  };
}
