// ZenX Ultra — Environment Engine v1.0
import { clamp } from "../utils";

// ── Parse OpenWeatherMap /weather (current) response ─────────────────────────
export function parseOpenWeatherCurrent(owm) {
  const temp     = owm.main?.temp         ?? 25;
  const feelsLike= owm.main?.feels_like   ?? temp;
  const humidity = owm.main?.humidity     ?? 60;
  const windMs   = owm.wind?.speed        ?? 0;
  const windKph  = Math.round(windMs * 3.6);
  const desc     = owm.weather?.[0]?.description ?? "";
  const rain1h   = owm.rain?.["1h"]       ?? 0;
  // OWM current: temp_max = daytime high, temp_min = overnight low
  const tempMax  = owm.main?.temp_max != null
    ? Math.round(owm.main.temp_max * 10) / 10
    : Math.round((temp + 5) * 10) / 10;
  const tempMin  = owm.main?.temp_min != null
    ? Math.round(owm.main.temp_min * 10) / 10
    : Math.round((temp - 3) * 10) / 10;

  return {
    tempCelsius:      Math.round(temp * 10) / 10,
    maxTempCelsius:   tempMax,
    tempMinCelsius:   tempMin,
    feelsLikeCelsius: Math.round(feelsLike * 10) / 10,
    humidityPercent:  humidity,
    windSpeedKph:     windKph,
    description:      desc,
    precipMmPerHour:  rain1h,
    _meta: { source: "current", forecastHorizonDays: 0 },
  };
}

// ── Parse OpenWeatherMap /forecast (5d/3h) response for a target race date ───
export function parseOpenWeatherForecast(owm, raceDate) {
  const list = owm.list ?? [];
  if (!list.length) return parseOpenWeatherCurrent({});

  // Find entries closest to race date (noon window)
  const raceTs = raceDate ? new Date(raceDate).getTime() : null;

  let entries = list;
  if (raceTs) {
    // Prefer entries within ±12h of race date noon
    const noonTs = raceTs + 12 * 3600 * 1000;
    const sorted = [...list].sort((a, b) =>
      Math.abs(a.dt * 1000 - noonTs) - Math.abs(b.dt * 1000 - noonTs)
    );
    entries = sorted.slice(0, 8); // use 8 closest = ~24h window
  }

  const temps     = entries.map(e => e.main?.temp    ?? 25);
  const feelsLike = entries.map(e => e.main?.feels_like ?? temps[0]);
  const humids    = entries.map(e => e.main?.humidity ?? 60);
  const winds     = entries.map(e => (e.wind?.speed ?? 0) * 3.6);
  const rains     = entries.map(e => e.rain?.["3h"] ?? 0);

  const maxTemp  = Math.round(Math.max(...temps) * 10) / 10;
  const avgTemp  = Math.round((temps.reduce((s, v) => s + v, 0) / temps.length) * 10) / 10;
  const avgHumid = Math.round(humids.reduce((s, v) => s + v, 0) / humids.length);
  const maxWind  = Math.round(Math.max(...winds));
  const totalRain= Math.round(rains.reduce((s, v) => s + v, 0) * 10) / 10;
  const avgFeels = Math.round((feelsLike.reduce((s, v) => s + v, 0) / feelsLike.length) * 10) / 10;

  // Days until race
  const now = Date.now();
  const daysUntil = raceTs ? Math.round((raceTs - now) / 86400000) : null;

  return {
    tempCelsius:      avgTemp,
    maxTempCelsius:   maxTemp,
    feelsLikeCelsius: avgFeels,
    humidityPercent:  avgHumid,
    windSpeedKph:     maxWind,
    precipMmPerHour:  totalRain / 24,
    description:      entries[0]?.weather?.[0]?.description ?? "",
    _meta: {
      source: "forecast",
      forecastHorizonDays: daysUntil,
      sampledEntries: entries.length,
    },
  };
}

// ── Compute Environment Features ─────────────────────────────────────────────
// weatherData: output of parseOpenWeatherCurrent/Forecast
// raceCtx: { altitudeMaxM, durationEstimateHours }
export function computeEnvFeatures(weatherData = {}, raceCtx = {}) {
  const {
    tempCelsius      = 25,
    maxTempCelsius,
    feelsLikeCelsius,
    humidityPercent  = 60,
    windSpeedKph     = 10,
    precipMmPerHour  = 0,
  } = weatherData;

  const {
    altitudeMaxM          = 0,
    durationEstimateHours = 10,
  } = raceCtx;

  // ── Apparent temperature (Heat Index simplified) ──────────────────────────
  const apparentTempCelsius = feelsLikeCelsius
    ?? Math.round((tempCelsius + (humidityPercent / 100) * (tempCelsius - 14)) * 10) / 10;

  const effectiveMaxTemp = maxTempCelsius ?? (tempCelsius + 4);

  // ── Heat Stress Load (0–100) ──────────────────────────────────────────────
  // Based on effective max temp + apparent temp
  const tempBase  = Math.max(0, effectiveMaxTemp - 20);   // starts at 20°C
  const heatIndex = Math.max(0, apparentTempCelsius - 22);
  const heatStressLoad = clamp(Math.round(tempBase * 3.5 + heatIndex * 2));

  // ── Humidity Load (0–100) ─────────────────────────────────────────────────
  const humidityLoad = clamp(Math.round(
    humidityPercent <= 50 ? humidityPercent * 0.4
    : humidityPercent <= 70 ? 20 + (humidityPercent - 50) * 1.5
    : 50 + (humidityPercent - 70) * 2.5
  ));

  // ── Thermal Risk Band ─────────────────────────────────────────────────────
  const combinedThermal = heatStressLoad * 0.6 + humidityLoad * 0.4;
  const thermalRiskBand =
    combinedThermal >= 75 ? "extreme"  :
    combinedThermal >= 55 ? "high"     :
    combinedThermal >= 35 ? "moderate" : "low";

  // ── Hydration Demand Multiplier (1.0–2.5) ─────────────────────────────────
  // Base: 1.0 · +heat · +humidity · +altitude · +duration
  let hydration = 1.0;
  if (effectiveMaxTemp > 20) hydration += (effectiveMaxTemp - 20) * 0.025;
  if (humidityPercent  > 60) hydration += (humidityPercent  - 60) * 0.005;
  if (altitudeMaxM     > 2000) hydration += ((altitudeMaxM - 2000) / 1000) * 0.1;
  if (durationEstimateHours > 8) hydration += (durationEstimateHours - 8) * 0.015;
  const hydrationDemandMultiplier = Math.round(Math.min(2.5, hydration) * 10) / 10;

  // ── Thermal Stress Index for RSI integration (0–100) ─────────────────────
  const thermalStressIndex = clamp(Math.round(
    Math.max(0, effectiveMaxTemp - 20) * 3 +
    (humidityPercent > 70 ? (humidityPercent - 70) * 0.5 : 0) +
    (windSpeedKph > 30 ? -5 : windSpeedKph < 10 ? 5 : 0)
  ));

  // ── Precipitation Risk ────────────────────────────────────────────────────
  const precipRiskBand =
    precipMmPerHour >= 4  ? "heavy" :
    precipMmPerHour >= 1  ? "moderate" :
    precipMmPerHour > 0   ? "light" : "none";

  // ── Environmental Confidence score (0–100) ────────────────────────────────
  // Higher when data is fresh current weather vs far-out forecast
  const horizon = weatherData._meta?.forecastHorizonDays ?? 0;
  const environmentalConfidence =
    horizon === 0  ? 90 :
    horizon <= 2   ? 80 :
    horizon <= 5   ? 65 :
    horizon <= 7   ? 50 : 35;

  return {
    // Core scores
    heatStressLoad,
    humidityLoad,
    thermalStressIndex,
    thermalRiskBand,
    hydrationDemandMultiplier,
    // Derived
    apparentTempCelsius,
    precipRiskBand,
    environmentalConfidence,
    // Meta
    _source: weatherData._meta?.source ?? "manual",
  };
}