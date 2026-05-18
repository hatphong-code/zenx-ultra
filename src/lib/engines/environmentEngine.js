// ZenX Ultra — Environment Engine v1.0
// Context Engine: weather → envFeatures → feeds predictionEngine
// Does NOT replace raceEngine thermal logic — runs in parallel
import { clamp } from "../utils";

/**
 * computeEnvFeatures(weatherData, raceContext)
 *
 * Input: raw weather snapshot + optional race context
 * Output: envFeatures object consumed by computePrediction()
 *
 * envFeatures shape:
 *   hydrationDemandMultiplier  — 1.0 baseline, up to ~2.0
 *   heatStressLoad             — 0-100
 *   humidityLoad               — 0-100
 *   windChillAdjustment        — -20 to +20 (negative = harder)
 *   apparentTempCelsius        — feels-like temp
 *   thermalRiskBand            — "low"|"moderate"|"high"|"extreme"
 *   environmentalConfidence    — 0-100 (based on data freshness + completeness)
 *   _raw                       — original weather snapshot
 *   _meta                      — source, fetchedAt, forecastHorizonDays
 */
export function computeEnvFeatures(weatherData = {}, raceContext = {}) {
  const {
    tempCelsius       = 25,
    feelsLikeCelsius  = null,
    humidityPercent   = 60,
    windSpeedKph      = 10,
    uvIndex           = 5,
    precipMm          = 0,
    cloudCoverPercent = 50,
    source            = "manual",
    fetchedAt         = null,
    forecastHorizonDays = null,
  } = weatherData;

  const { altitudeMaxM = 0, durationEstimateHours = 10 } = raceContext;

  // ── Apparent temperature (Heat Index when hot, Wind Chill when cold) ─────────
  const apparentTemp = feelsLikeCelsius !== null
    ? feelsLikeCelsius
    : _apparentTemp(tempCelsius, humidityPercent, windSpeedKph);

  // ── Heat Stress Load (0-100) ─────────────────────────────────────────────────
  // Baseline above 20°C feels-like, amplified by UV + duration
  const heatBase   = clamp(Math.round(Math.max(0, apparentTemp - 20) * 3.5));
  const uvBonus    = clamp(Math.round((uvIndex / 11) * 20));
  const durationM  = clamp(Math.round((durationEstimateHours / 24) * 15));
  const altPenalty = altitudeMaxM > 2000 ? clamp(Math.round((altitudeMaxM - 2000) / 200)) : 0;
  const heatStressLoad = clamp(heatBase + uvBonus + durationM + altPenalty);

  // ── Humidity Load (0-100) ────────────────────────────────────────────────────
  // High humidity impairs evaporative cooling — exponential above 70%
  const humidityLoad = clamp(Math.round(
    humidityPercent <= 40 ? 0
    : humidityPercent <= 70 ? ((humidityPercent - 40) / 30) * 30
    : 30 + ((humidityPercent - 70) / 30) * 70
  ));

  // ── Wind Chill Adjustment (-20 to +20) ───────────────────────────────────────
  // Negative = wind makes it harder (cold amplified); Positive = relief in heat
  const windChillAdjustment = tempCelsius < 15
    ? clamp(Math.round(-windSpeedKph * 0.3), -20, 0)
    : tempCelsius > 28
    ? clamp(Math.round(windSpeedKph * 0.15), 0, 20)  // cooling benefit
    : 0;

  // ── Hydration Demand Multiplier (1.0 – 2.0) ─────────────────────────────────
  // 1.0 = normal conditions, 2.0 = extreme heat+humidity, long race, high altitude
  const tempFactor     = Math.max(0, (apparentTemp - 20) / 20);         // 0-1.5 range
  const humFactor      = humidityLoad / 100;                             // 0-1
  const durationFactor = Math.min(1, durationEstimateHours / 20);       // 0-1
  const altFactor      = altitudeMaxM > 3000 ? 0.15 : altitudeMaxM > 1500 ? 0.08 : 0;
  const rainPenalty    = precipMm > 10 ? -0.1 : 0;                      // heavy rain reduces heat load

  const hydrationDemandMultiplier = parseFloat(clamp(
    1 + tempFactor * 0.5 + humFactor * 0.25 + durationFactor * 0.15 + altFactor + rainPenalty,
    1.0, 2.0
  ).toFixed(2));

  // ── Thermal Risk Band ────────────────────────────────────────────────────────
  const combinedThermal = heatStressLoad * 0.6 + humidityLoad * 0.4;
  const thermalRiskBand =
    combinedThermal >= 75 ? "extreme"  :
    combinedThermal >= 50 ? "high"     :
    combinedThermal >= 25 ? "moderate" : "low";

  // ── Environmental Confidence (0-100) ────────────────────────────────────────
  // Based on: data source, forecast horizon, completeness
  const sourceScore = { live: 40, forecast: 35, manual: 15 }[source] ?? 15;
  const freshnessScore = forecastHorizonDays === null ? 20
    : forecastHorizonDays <= 1  ? 30
    : forecastHorizonDays <= 3  ? 20
    : forecastHorizonDays <= 7  ? 10 : 5;
  const completenessScore = [
    weatherData.tempCelsius    !== undefined,
    weatherData.humidityPercent !== undefined,
    weatherData.windSpeedKph   !== undefined,
    weatherData.uvIndex        !== undefined,
  ].filter(Boolean).length * 7; // max 28

  const environmentalConfidence = clamp(sourceScore + freshnessScore + completenessScore);

  return {
    hydrationDemandMultiplier,
    heatStressLoad,
    humidityLoad,
    windChillAdjustment,
    apparentTempCelsius: Math.round(apparentTemp),
    thermalRiskBand,
    environmentalConfidence,
    _raw: { tempCelsius, humidityPercent, windSpeedKph, uvIndex, precipMm, cloudCoverPercent },
    _meta: { source, fetchedAt, forecastHorizonDays },
  };
}

/**
 * parseOpenWeatherCurrent(apiResponse)
 * Normalize OWM current weather → weatherData shape
 */
export function parseOpenWeatherCurrent(res) {
  return {
    tempCelsius:        Math.round(res.main?.temp ?? 25),
    feelsLikeCelsius:   Math.round(res.main?.feels_like ?? null),
    humidityPercent:    res.main?.humidity ?? 60,
    windSpeedKph:       Math.round((res.wind?.speed ?? 3) * 3.6), // m/s → kph
    uvIndex:            res.uvi ?? null,                           // not in current, need /onecall
    precipMm:           res.rain?.["1h"] ?? res.rain?.["3h"] ?? 0,
    cloudCoverPercent:  res.clouds?.all ?? 50,
    source:             "live",
    fetchedAt:          new Date().toISOString(),
    forecastHorizonDays: 0,
  };
}

/**
 * parseOpenWeatherForecast(apiResponse, targetDate)
 * Pick the forecast entry closest to noon on targetDate
 */
export function parseOpenWeatherForecast(res, targetDate) {
  const target = new Date(targetDate);
  target.setHours(12, 0, 0, 0);
  const targetTs = target.getTime() / 1000;

  const list = res.list ?? [];
  const entry = list.reduce((best, item) =>
    Math.abs(item.dt - targetTs) < Math.abs(best.dt - targetTs) ? item : best,
    list[0] ?? {}
  );

  const daysOut = Math.round((target.getTime() - Date.now()) / 86400000);

  return {
    tempCelsius:        Math.round(entry.main?.temp ?? 25),
    feelsLikeCelsius:   Math.round(entry.main?.feels_like ?? null),
    humidityPercent:    entry.main?.humidity ?? 60,
    windSpeedKph:       Math.round((entry.wind?.speed ?? 3) * 3.6),
    uvIndex:            null,
    precipMm:           entry.rain?.["3h"] ?? 0,
    cloudCoverPercent:  entry.clouds?.all ?? 50,
    source:             "forecast",
    fetchedAt:          new Date().toISOString(),
    forecastHorizonDays: Math.max(0, daysOut),
  };
}

// ── Private helpers ─────────────────────────────────────────────────────────

// Simplified apparent temp: heat index above 27°C, wind chill below 10°C
function _apparentTemp(tempC, humidity, windKph) {
  if (tempC >= 27 && humidity >= 40) {
    // Rothfusz heat index (°C approximation)
    const T = tempC;
    const R = humidity;
    return Math.round(
      -8.78469475556 +
      1.61139411   * T +
      2.33854883889 * R +
      -0.14611605  * T * R +
      -0.012308094 * T * T +
      -0.0164248277778 * R * R +
      0.002211732  * T * T * R +
      0.00072546   * T * R * R +
      -0.000003582 * T * T * R * R
    );
  }
  if (tempC <= 10 && windKph > 5) {
    // Wind chill
    const V = windKph;
    return Math.round(
      13.12 + 0.6215 * tempC -
      11.37 * Math.pow(V, 0.16) +
      0.3965 * tempC * Math.pow(V, 0.16)
    );
  }
  return tempC;
}
