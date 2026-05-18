// ZenX Ultra — Race Model Engine — RSI v1.0
import { clamp } from "../utils";

export function computeRSI(structure = {}, environment = {}) {
  const {
    distanceKm = 50, verticalGainM = 2000, technicalityIndex = 5,
    cutoffStructure = "moderate", nightExposurePercent = 0,
    altitudeMaxM = 1000, isMultiDay = false, checkpointCount = 5,
  } = structure;

  const { maxTempCelsius = 30, humidityPercent = 60, windExposure = "moderate" } = environment;

  const distScore = clamp(Math.round(
    distanceKm <= 50  ? (distanceKm / 50) * 40
    : distanceKm <= 100 ? 40 + ((distanceKm - 50)  / 50)  * 30
    : distanceKm <= 200 ? 70 + ((distanceKm - 100) / 100) * 30
    : 100
  ));

  const vertPer100 = (verticalGainM / Math.max(distanceKm, 1)) * 100;
  const vertScore  = clamp(Math.round(vertPer100 / 70));
  const techScore  = Math.round((technicalityIndex / 10) * 100);
  const cutoffScore= { relaxed: 20, moderate: 40, strict: 70, extreme: 100 }[cutoffStructure] ?? 40;
  const nightScore = clamp(Math.round(nightExposurePercent * 1.5));

  const altScore = clamp(Math.round(
    altitudeMaxM < 1000 ? 0
    : altitudeMaxM < 2000 ? ((altitudeMaxM - 1000) / 1000) * 20
    : altitudeMaxM < 3500 ? 20 + ((altitudeMaxM - 2000) / 1500) * 50
    : 70 + Math.min(30, ((altitudeMaxM - 3500) / 1500) * 30)
  ));

  const multiDayBonus = isMultiDay ? 15 : 0;

  const thermalStressIndex = clamp(Math.round(
    Math.max(0, maxTempCelsius - 20) * 3 +
    (humidityPercent > 70 ? (humidityPercent - 70) * 0.5 : 0) +
    ({ sheltered: 10, moderate: 0, exposed: -5 }[windExposure] ?? 0)
  ));

  const checkpointComplexityIndex      = clamp(checkpointCount * 8);
  const verticalDistributionComplexity = clamp(Math.round((vertScore + techScore) / 2));

  const raceSeverityIndex = clamp(Math.round(
    distScore    * 0.25 + vertScore    * 0.20 + techScore   * 0.15 +
    cutoffScore  * 0.12 + nightScore   * 0.10 + thermalStressIndex * 0.10 +
    altScore     * 0.08 + multiDayBonus
  ));

  return {
    raceSeverityIndex,
    terrainTechnicalityIndex:     techScore,
    checkpointComplexityIndex,
    cutoffPressureIndex:          cutoffScore,
    nightExposureRatio:           parseFloat((nightExposurePercent / 100).toFixed(2)),
    altitudeStressIndex:          altScore,
    verticalDistributionComplexity,
    thermalStressIndex,
    _breakdown: { distScore, vertScore, techScore, cutoffScore, nightScore, altScore },
  };
}
