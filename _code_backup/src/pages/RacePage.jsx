import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLang } from "../lib/i18n";
import { addRace, getRaces, updateRace, deleteRace, saveRaceFuelingOutcome, getRaceHistory, updateRaceStatus, cancelRace, markRaceDNF, markRaceDNS, clearStaleFlags } from "../lib/db/userRaceDb.js";
import { classifyCutoffStructure } from "../lib/engines/raceEngine";
import { getAthleteProfile } from "../lib/db/profileDb";
import { getRecentWeeklySignals } from "../lib/db/trainingDb";
import { saveEnvironmentSnapshot, getEnvironmentSnapshot } from "../lib/db/environmentDb";
import { computeRSI } from "../lib/engines/raceEngine";
import { computePrediction } from "../lib/engines/predictionEngine";
import { computeEnvFeatures, parseOpenWeatherCurrent, parseOpenWeatherForecast } from "../lib/engines/environmentEngine";
import { computeFuelingPlan, computeCarriedFoodList } from "../lib/engines/fuelingEngine";
import { toNum } from "../lib/utils";
import { getRaceEventsPublic as getRaceEvents, getRaceEditions, getEditionRaces } from "../lib/db/raceRegistryDb.js";
import { getQualBadges } from "../lib/engines/qualificationSystems.js";
import SectionLabel from "../components/ui/SectionLabel";
import ScoreBar     from "../components/ui/ScoreBar";
import ErrorBanner  from "../components/ui/ErrorBanner";
import SaveButton   from "../components/ui/SaveButton";
import RaceOutcomePanel from "../components/RaceOutcomePanel";
import ChecklistPage    from "./ChecklistPage";

// Cloud Function URL — same region as askCoach
const WEATHER_FN = "https://asia-southeast1-zenx-ultra.cloudfunctions.net/getWeather";

// ── Date helpers ───────────────────────────────────────────────────────────────
/**
 * isRacePast — returns true if race date is before today (midnight local)
 * Used to decide pre-race vs post-race action buttons
 */
function isRacePast(race) {
  if (!race.raceDate) return false;
  try {
    const d = race.raceDate.toDate ? race.raceDate.toDate() : new Date(race.raceDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return d < today;
  } catch { return false; }
}

/**
 * deriveIsMultiDay — tự tính dựa trên startTime + totalCutoffHrs
 * 05:00 + 49h → crosses 2 midnights → true
 * 06:00 + 30h → crosses 1 midnight  → false
 */
function deriveIsMultiDay(startTime, totalCutoffHrs) {
  if (!totalCutoffHrs || totalCutoffHrs <= 0) return false;
  try {
    const [hh, mm] = (startTime || "08:00").split(":").map(Number);
    const startMinutes = (hh || 0) * 60 + (mm || 0);
    const endMinutes   = startMinutes + totalCutoffHrs * 60;
    const nights       = Math.floor(endMinutes / 1440);
    return nights >= 2;
  } catch { return false; }
}

// Terminal statuses — no further action needed
const TERMINAL_STATUSES = ["completed", "cancelled", "dnf", "dns"];

// ── RSI Gauge ──────────────────────────────────────────────────────────────────
function RSIGauge({ rsi }) {
  const score = rsi?.raceSeverityIndex ?? 0;
  const color = score >= 80 ? "#E05555" : score >= 60 ? "#EF9F27" : score >= 40 ? "#F7C940" : "#00C896";
  const label = score >= 80 ? "EXTREME" : score >= 60 ? "SEVERE" : score >= 40 ? "MODERATE" : "MANAGEABLE";
  const R = 54, CX = 64, CY = 64;
  const angle = (score / 100) * 180 - 180;
  const rad   = (angle * Math.PI) / 180;
  const x     = CX + R * Math.cos(rad);
  const y     = CY + R * Math.sin(rad);
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", margin:"8px 0 12px" }}>
      <svg width="128" height="74" viewBox="0 0 128 74">
        <path d="M 10 64 A 54 54 0 0 1 118 64" fill="none" stroke="#2D3A4F" strokeWidth="6" strokeLinecap="round"/>
        <motion.path d={`M 10 64 A 54 54 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`}
          fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
          initial={{ pathLength:0 }} animate={{ pathLength:1 }}
          transition={{ duration:1.2, ease:[0.16,1,0.3,1] }}/>
        <circle cx={x} cy={y} r="4" fill={color}/>
        <text x="64" y="52" textAnchor="middle" fill="#E8F2EE" fontSize="22" fontFamily="'DM Serif Display',serif">{score}</text>
        <text x="64" y="66" textAnchor="middle" fill={color} fontSize="7" fontFamily="monospace" letterSpacing="2">{label}</text>
      </svg>
    </div>
  );
}

// ── Weather Panel ──────────────────────────────────────────────────────────────
function WeatherPanel({ raceDate, onEnvFeatures, savedSnapshot }) {
  const { t } = useLang();
  const [city,       setCity]       = useState("");
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState(null);
  const [weather,    setWeather]    = useState(null);
  const [envFeat,    setEnvFeat]    = useState(null);
  const [mode,       setMode]       = useState(null);   // "current"|"forecast"
  const [daysUntil,  setDaysUntil]  = useState(null);

  // Restore from saved snapshot on mount
  useEffect(() => {
    if (savedSnapshot?.weatherData && !envFeat) {
      const ef = savedSnapshot.envFeatures;
      setEnvFeat(ef);
      setWeather(savedSnapshot.weatherData);
      setMode(savedSnapshot.weatherData._meta?.source ?? "manual");
      if (savedSnapshot.cityName) setCity(savedSnapshot.cityName);
      onEnvFeatures?.(ef);
    }
  }, [savedSnapshot]);

  async function fetchWeather() {
    if (!city.trim()) return;
    setLoading(true); setError(null);

    try {
      const params = new URLSearchParams({ city: city.trim() });
      if (raceDate) params.append("raceDate", raceDate);

      const res  = await fetch(`${WEATHER_FN}?${params}`);
      const json = await res.json();

      if (!res.ok) {
        if (json.error === "city_not_found") throw new Error(t.race.cityNotFound);
        throw new Error(json.error ?? t.race.weatherError);
      }

      const { mode: m, daysUntil: du, data, summary } = json;
      setMode(m); setDaysUntil(du);

      // Always parse as forecast now — server always returns forecast data
      const weatherData = parseOpenWeatherForecast(data, raceDate);

      // Inject real min/max from server-computed 24h window
      // summary.minTemp = overnight low, summary.maxTemp = daytime high
      if (summary) {
        weatherData.tempMinCelsius = summary.minTemp;
        weatherData.maxTempCelsius = summary.maxTemp;
        weatherData.tempCelsius    = summary.avgTemp;
      }
      // Preserve mode label for display
      weatherData._meta = { ...weatherData._meta, source: m };

      const raceCtx = { altitudeMaxM: 0, durationEstimateHours: 10 };
      const ef = computeEnvFeatures(weatherData, raceCtx);

      setWeather(weatherData);
      setEnvFeat(ef);
      onEnvFeatures?.(ef, weatherData, city.trim());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const bandColor = {
    low: "#00C896", moderate: "#F7C940", high: "#EF9F27", extreme: "#E05555"
  };

  return (
    <div style={{ background:"#1A2030", border:"1px solid #2D3A4F", borderRadius:10, padding:"14px", marginBottom:14 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
        <SectionLabel style={{ marginBottom:0 }}>{t.race.envIntel}</SectionLabel>
        {envFeat && (
          <span style={{ fontSize:11, color:bandColor[envFeat.thermalRiskBand], border:`1px solid ${bandColor[envFeat.thermalRiskBand]}40`, padding:"2px 7px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.1em" }}>
            {envFeat.thermalRiskBand.toUpperCase()}
          </span>
        )}
      </div>

      {/* Search row */}
      <div style={{ display:"flex", gap:8, marginBottom:10 }}>
        <input
          style={{ ...S.inp, flex:1 }}
          value={city}
          onChange={e => setCity(e.target.value)}
          onKeyDown={e => e.key === "Enter" && fetchWeather()}
          placeholder={t.race.cityPlaceholder}
        />
        <button onClick={fetchWeather} disabled={!city.trim() || loading} style={S.fetchBtn}>
          {loading ? t.race.fetching : t.race.fetchWeather}
        </button>
      </div>

      {error && (
        <div style={{ fontSize:12, color:"#E05555", fontFamily:"monospace", marginBottom:8, padding:"6px 10px", background:"rgba(224,85,85,0.08)", borderRadius:5 }}>
          ⚠ {error}
        </div>
      )}

      {/* Mode badge — context-aware based on daysUntil */}
      {mode && !loading && (
        <div style={{ fontSize:11, fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:8,
          color: mode === "forecast" ? "#00C896" : daysUntil === null || Math.abs(daysUntil) <= 1 ? "#7FA898" : "#EF9F27"
        }}>
          {mode === "forecast"
            ? `↑ FORECAST · ${daysUntil} ngày tới · dùng cho race`
            : daysUntil !== null && daysUntil > 7
              ? `⚠ THỜI TIẾT HIỆN TẠI · race còn ${daysUntil} ngày · fetch lại gần ngày đua để chính xác hơn`
              : `↑ THỜI TIẾT HIỆN TẠI · dùng làm baseline cuộc đua`
          }
        </div>
      )}

      {/* Weather snapshot */}
      <AnimatePresence>
        {envFeat && weather && (
          <motion.div initial={{ opacity:0, y:4 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}>
            {/* Temp row */}
            <div style={{ display:"flex", gap:6, marginBottom:10 }}>
              {[
                [t.race.temp,      `${weather.tempCelsius}°C`,            "#E8F2EE"],
                [t.race.feelsLike, `${envFeat.apparentTempCelsius}°C`,    weather.tempCelsius > 28 ? "#EF9F27" : "#7FA898"],
                ["HUMIDITY",       `${weather.humidityPercent}%`,          weather.humidityPercent > 75 ? "#EF9F27" : "#7FA898"],
                ["WIND",           `${weather.windSpeedKph}kph`,           "#7FA898"],
              ].map(([lbl, val, col]) => (
                <div key={lbl} style={{ flex:1, background:"rgba(0,0,0,0.2)", borderRadius:6, padding:"8px 6px", textAlign:"center" }}>
                  <div style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:3 }}>{lbl}</div>
                  <div style={{ fontSize:16, color:col, fontFamily:"'DM Serif Display',serif" }}>{val}</div>
                </div>
              ))}
            </div>

            {/* Env scores */}
            <ScoreBar label={t.race.heatStressLoad} value={envFeat.heatStressLoad}  color="#EF9F27"/>
            <ScoreBar label={t.race.humidityLoad}   value={envFeat.humidityLoad}    color="#6C7EF0"/>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
              <span style={{ fontSize:12, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.06em" }}>{t.race.hydrationDemand}</span>
              <span style={{ fontSize:13, color:"#00C896", fontFamily:"monospace", fontWeight:600 }}>×{envFeat.hydrationDemandMultiplier}</span>
            </div>
            <div style={{ display:"flex", justifyContent:"space-between" }}>
              <span style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.06em" }}>{t.race.dataConfidence}</span>
              <span style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace" }}>{envFeat.environmentalConfidence}%</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* First time hint */}
      {!envFeat && !loading && (
        <p style={{ fontSize:12, color:"#4A5E72", fontFamily:"monospace", textAlign:"center", margin:"4px 0 0", letterSpacing:"0.06em" }}>
          {t.race.weatherHint}
        </p>
      )}
    </div>
  );
}

// ── Weather Panel Auto (registry-linked races) ─────────────────────────────────
/**
 * Auto-fetches weather on mount using city from race registry.
 * No city input — city comes from race.startLocation or event.location.
 * User can refresh manually closer to race day.
 *
 * Props:
 *   city        — location string from registry (startLocation or event.location)
 *   raceDate    — for forecast vs current selection
 *   onEnvFeatures — callback(ef, weatherData, cityName)
 *   savedSnapshot — restore from Firestore if already fetched
 */
function WeatherPanelAuto({ city, raceDate, onEnvFeatures, savedSnapshot }) {
  const { t } = useLang();
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);
  const [weather,   setWeather]   = useState(null);
  const [envFeat,   setEnvFeat]   = useState(null);
  const [mode,      setMode]      = useState(null);
  const [daysUntil, setDaysUntil] = useState(null);
  const [fetchedAt, setFetchedAt] = useState(null);
  const hasFetched = useRef(false);

  // Restore from saved snapshot first
  useEffect(() => {
    if (savedSnapshot?.weatherData && !envFeat) {
      const ef = savedSnapshot.envFeatures;
      setEnvFeat(ef);
      setWeather(savedSnapshot.weatherData);
      setMode(savedSnapshot.weatherData._meta?.source ?? "saved");
      setFetchedAt(savedSnapshot.fetchedAt ?? null);
      onEnvFeatures?.(ef);
      hasFetched.current = true;
    }
  }, [savedSnapshot]);

  // Reset and re-fetch when city changes (user picked a different race)
  // Skip if savedSnapshot already populated weather for this render cycle
  useEffect(() => {
    if (!city) return;
    if (hasFetched.current) return;  // snapshot already restored — don't override
    setEnvFeat(null);
    setWeather(null);
    setError(null);
    fetchWeather();
  }, [city]);

  async function fetchWeather() {
    if (!city?.trim()) return;
    setLoading(true); setError(null);
    try {
      const params = new URLSearchParams({ city: city.trim() });
      if (raceDate) params.append("raceDate", raceDate);

      const res  = await fetch(`${WEATHER_FN}?${params}`);
      const json = await res.json();

      if (!res.ok) {
        if (json.error === "city_not_found") throw new Error(t.race.cityNotFound);
        throw new Error(json.error ?? t.race.weatherError);
      }

      const { mode: m, daysUntil: du, data, summary } = json;
      setMode(m); setDaysUntil(du);

      const weatherData = parseOpenWeatherForecast(data, raceDate);
      if (summary) {
        weatherData.tempMinCelsius = summary.minTemp;
        weatherData.maxTempCelsius = summary.maxTemp;
        weatherData.tempCelsius    = summary.avgTemp;
      }
      weatherData._meta = { ...weatherData._meta, source: m };

      const raceCtx = { altitudeMaxM: 0, durationEstimateHours: 10 };
      const ef = computeEnvFeatures(weatherData, raceCtx);

      setWeather(weatherData);
      setEnvFeat(ef);
      setFetchedAt(new Date());
      hasFetched.current = true;
      onEnvFeatures?.(ef, weatherData, city.trim());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const bandColor = { low:"#00C896", moderate:"#F7C940", high:"#EF9F27", extreme:"#E05555" };

  // Format fetched time
  let fetchedStr = "";
  try {
    if (fetchedAt) {
      const d = fetchedAt?.toDate ? fetchedAt.toDate() : new Date(fetchedAt);
      fetchedStr = d.toLocaleDateString(undefined, { day:"2-digit", month:"short" })
        + " " + d.toLocaleTimeString(undefined, { hour:"2-digit", minute:"2-digit" });
    }
  } catch {}

  return (
    <div style={{ background:"#1A2030", border:"1px solid #2D3A4F", borderRadius:10, padding:"14px", marginBottom:14 }}>
      {/* Header row */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
        <div>
          <SectionLabel style={{ marginBottom:0 }}>{t.race.envIntel}</SectionLabel>
          {city && (
            <div style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.06em", marginTop:2 }}>
              📍 {city}
            </div>
          )}
        </div>
        <div style={{ display:"flex", gap:6, alignItems:"center" }}>
          {envFeat && (
            <span style={{ fontSize:11, color:bandColor[envFeat.thermalRiskBand],
              border:`1px solid ${bandColor[envFeat.thermalRiskBand]}40`,
              padding:"2px 7px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.1em" }}>
              {envFeat.thermalRiskBand.toUpperCase()}
            </span>
          )}
          <button onClick={fetchWeather} disabled={loading || !city} style={{
            padding:"4px 10px", background:"rgba(0,200,150,0.06)",
            border:"1px solid rgba(0,200,150,0.25)", borderRadius:5,
            color: loading ? "#4A5E72" : "#00C896", fontSize:10,
            fontFamily:"monospace", letterSpacing:"0.08em", cursor: loading ? "wait" : "pointer",
          }}>
            {loading ? "..." : "↻ REFRESH"}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div style={{ fontSize:11, color:"#E05555", fontFamily:"monospace", marginBottom:8,
          padding:"6px 10px", background:"rgba(224,85,85,0.08)", borderRadius:5 }}>
          ⚠ {error}
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !envFeat && (
        <div style={{ textAlign:"center", padding:"20px 0",
          fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.08em" }}>
          {t.race.fetching ?? "FETCHING..."}
        </div>
      )}

      {/* Weather data */}
      <AnimatePresence>
        {envFeat && weather && (
          <motion.div initial={{ opacity:0, y:4 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}>
            {/* Mode + fetch time */}
            <div style={{ fontSize:10, fontFamily:"monospace", letterSpacing:"0.07em", marginBottom:8,
              color: mode === "forecast" ? "#00C896" : "#7FA898" }}>
              {mode === "forecast"
                ? `↑ FORECAST${daysUntil != null ? ` · ${daysUntil} ${t.race.daysUntil ?? "days away"}` : ""}`
                : `↑ CURRENT WEATHER`}
              {fetchedStr && (
                <span style={{ color:"#4A5E72", marginLeft:8 }}>· {fetchedStr}</span>
              )}
            </div>

            {/* Temp tiles */}
            <div style={{ display:"flex", gap:6, marginBottom:10 }}>
              {[
                [t.race.temp,      `${weather.tempCelsius}°C`,           "#E8F2EE"],
                [t.race.feelsLike, `${envFeat.apparentTempCelsius}°C`,   weather.tempCelsius > 28 ? "#EF9F27" : "#7FA898"],
                ["HUMIDITY",       `${weather.humidityPercent}%`,         weather.humidityPercent > 75 ? "#EF9F27" : "#7FA898"],
                ["WIND",           `${weather.windSpeedKph}kph`,          "#7FA898"],
              ].map(([lbl, val, col]) => (
                <div key={lbl} style={{ flex:1, background:"rgba(0,0,0,0.2)", borderRadius:6, padding:"8px 6px", textAlign:"center" }}>
                  <div style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:3 }}>{lbl}</div>
                  <div style={{ fontSize:16, color:col, fontFamily:"'DM Serif Display',serif" }}>{val}</div>
                </div>
              ))}
            </div>

            <ScoreBar label={t.race.heatStressLoad} value={envFeat.heatStressLoad}  color="#EF9F27"/>
            <ScoreBar label={t.race.humidityLoad}   value={envFeat.humidityLoad}    color="#6C7EF0"/>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
              <span style={{ fontSize:12, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.06em" }}>{t.race.hydrationDemand}</span>
              <span style={{ fontSize:13, color:"#00C896", fontFamily:"monospace", fontWeight:600 }}>×{envFeat.hydrationDemandMultiplier}</span>
            </div>
            <div style={{ display:"flex", justifyContent:"space-between" }}>
              <span style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.06em" }}>{t.race.dataConfidence}</span>
              <span style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace" }}>{envFeat.environmentalConfidence}%</span>
            </div>

            {/* Refresh nudge — show if fetched > 7 days ago or not yet forecast-range */}
            {mode !== "forecast" && daysUntil != null && daysUntil > 7 && (
              <div style={{ marginTop:8, fontSize:10, color:"#EF9F27", fontFamily:"monospace",
                letterSpacing:"0.06em", textAlign:"center" }}>
                ⚠ {t.race.refreshNearRaceDay ?? "Refresh closer to race day for accurate forecast"}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* No city available */}
      {!city && !loading && (
        <p style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", textAlign:"center",
          margin:"4px 0 0", letterSpacing:"0.06em" }}>
          {t.race.noLocationInRegistry ?? "No location data in registry — use manual form below"}
        </p>
      )}
    </div>
  );
}
/**
 * Shows saved env snapshot in RSI CALC tab.
 * No fetch capability — purely informational display.
 * Prompts user to go to EDIT to fetch fresh weather if needed.
 */
function EnvSnapshotReadOnly({ snapshot, onEditClick }) {
  const { t } = useLang();
  if (!snapshot?.envFeatures) return null;

  const ef = snapshot.envFeatures;
  const w  = snapshot.weatherData;
  const bandColor = {
    low: "#00C896", moderate: "#F7C940", high: "#EF9F27", extreme: "#E05555"
  };
  const bc = bandColor[ef.thermalRiskBand] ?? "#7FA898";

  // Format snapshot date
  let snapDateStr = "";
  try {
    const ts = snapshot.fetchedAt?.toDate ? snapshot.fetchedAt.toDate()
      : snapshot.fetchedAt ? new Date(snapshot.fetchedAt) : null;
    if (ts) snapDateStr = ts.toLocaleDateString(undefined, { day:"2-digit", month:"short" });
  } catch {}

  return (
    <motion.div initial={{ opacity:0, y:4 }} animate={{ opacity:1, y:0 }}
      style={{ background:"#1A2030", border:`1px solid ${bc}25`, borderRadius:10, padding:"14px", marginBottom:14 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
        <SectionLabel style={{ marginBottom:0 }}>{t.race.thermalEnv}</SectionLabel>
        <div style={{ display:"flex", gap:6, alignItems:"center" }}>
          {snapDateStr && (
            <span style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace" }}>
              {snapDateStr}
            </span>
          )}
          <span style={{ fontSize:11, color:bc, border:`1px solid ${bc}40`, padding:"2px 7px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.1em" }}>
            {ef.thermalRiskBand.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Weather tiles */}
      {w && (
        <div style={{ display:"flex", gap:6, marginBottom:10 }}>
          {[
            [t.race.temp,      `${w.tempCelsius}°C`,           "#E8F2EE"],
            [t.race.feelsLike, `${ef.apparentTempCelsius}°C`,  w.tempCelsius > 28 ? "#EF9F27" : "#7FA898"],
            ["HUMIDITY",       `${w.humidityPercent}%`,         w.humidityPercent > 75 ? "#EF9F27" : "#7FA898"],
            ["WIND",           `${w.windSpeedKph}kph`,          "#7FA898"],
          ].map(([lbl, val, col]) => (
            <div key={lbl} style={{ flex:1, background:"rgba(0,0,0,0.2)", borderRadius:6, padding:"8px 6px", textAlign:"center" }}>
              <div style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:3 }}>{lbl}</div>
              <div style={{ fontSize:15, color:col, fontFamily:"'DM Serif Display',serif" }}>{val}</div>
            </div>
          ))}
        </div>
      )}

      <ScoreBar label={t.race.heatStressLoad} value={ef.heatStressLoad}  color="#EF9F27"/>
      <ScoreBar label={t.race.humidityLoad}   value={ef.humidityLoad}    color="#6C7EF0"/>

      <div style={{ display:"flex", justifyContent:"space-between", marginTop:8, alignItems:"center" }}>
        <span style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.06em" }}>
          ×{ef.hydrationDemandMultiplier} {t.race.hydrationDemand}
        </span>
        {onEditClick && (
          <button onClick={onEditClick} style={{
            fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.08em",
            background:"transparent", border:"1px solid #2D3A4F", borderRadius:4,
            padding:"3px 8px", cursor:"pointer",
          }}>
            ↻ {t.race.refreshWeather ?? "REFRESH"}
          </button>
        )}
      </div>
    </motion.div>
  );
}

// ── Probability Display ────────────────────────────────────────────────────────
function ProbDisplay({ pred }) {
  const { t } = useLang();
  if (!pred) return null;
  const {
    finishProbabilityScore:p, finishProbabilityBand,
    riskEscalationSignal, riskFactors,
    fatigueTrajectoryCurrent, fatigueTrajectoryRaceDay,
    confidenceScore,
    estimatedFinishHrs, cutoffSafetyMargin,
    estimatedPaceMinPerKm, effectiveCutoff,
  } = pred;

  const col    = p >= 70 ? "#00C896" : p >= 50 ? "#EF9F27" : "#E05555";
  const sigCol = { none:"#00C896", watch:"#F7C940", warning:"#EF9F27", critical:"#E05555" }[riskEscalationSignal] ?? "#7FA898";

  function fmtHrs(h) {
    if (h == null) return "—";
    const hh = Math.floor(h);
    const mm = Math.round((h - hh) * 60);
    return mm > 0 ? `${hh}h ${mm}m` : `${hh}h`;
  }

  const marginCol = cutoffSafetyMargin == null ? "#4A5E72"
    : cutoffSafetyMargin > 5  ? "#00C896"
    : cutoffSafetyMargin > 2  ? "#F7C940"
    : cutoffSafetyMargin > 0  ? "#EF9F27"
    : "#E05555";

  return (
    <motion.div style={S.predCard} initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
        <SectionLabel style={{ marginBottom:0 }}>{t.race.finishProb}</SectionLabel>
        <span style={{ fontSize:11, letterSpacing:"0.1em", color:sigCol, border:`1px solid ${sigCol}40`, padding:"2px 7px", borderRadius:3, fontFamily:"monospace" }}>
          {riskEscalationSignal.toUpperCase()}
        </span>
      </div>
      <div style={{ display:"flex", alignItems:"baseline", gap:10, marginBottom:10 }}>
        <span style={{ fontSize:44, fontFamily:"'DM Serif Display',serif", color:col, lineHeight:1 }}>{p}%</span>
        <span style={{ fontSize:13, color:"#7FA898", fontFamily:"monospace", letterSpacing:"0.06em" }}>{finishProbabilityBand.replace("_"," ").toUpperCase()}</span>
      </div>
      <div style={{ height:4, background:"#2D3A4F", borderRadius:2, marginBottom:14, overflow:"hidden" }}>
        <motion.div style={{ height:"100%", borderRadius:2, background:col }} initial={{ width:0 }} animate={{ width:`${p}%` }} transition={{ duration:1 }}/>
      </div>

      {estimatedFinishHrs && (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:6, marginBottom:12,
          background:"rgba(0,0,0,0.2)", borderRadius:7, padding:"8px 6px" }}>
          {[
            [t.race.estFinishTime, fmtHrs(estimatedFinishHrs), "#E8F2EE"],
            [t.race.cutoffBuffer,  cutoffSafetyMargin != null ? fmtHrs(cutoffSafetyMargin) : "—", marginCol],
            [t.race.paceRequired,  estimatedPaceMinPerKm ? `${estimatedPaceMinPerKm}'/km` : "—", "#7FA898"],
          ].map(([lbl, val, c]) => (
            <div key={lbl} style={{ textAlign:"center" }}>
              <div style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.07em", marginBottom:3 }}>{lbl}</div>
              <div style={{ fontSize:14, color:c, fontFamily:"'DM Serif Display',serif" }}>{val}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display:"flex", marginBottom:12 }}>
        {[
          [t.race.currentFatigue, fatigueTrajectoryCurrent, fatigueTrajectoryCurrent > 70 ? "#EF9F27" : "#7FA898"],
          [t.race.raceDayProj,    fatigueTrajectoryRaceDay, fatigueTrajectoryRaceDay  > 80 ? "#E05555" : fatigueTrajectoryCurrent > 60 ? "#EF9F27" : "#7FA898"],
          [t.race.confidence,     confidenceScore + "%",    "#7FA898"],
        ].map(([label, val, c]) => (
          <div key={label} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:3, borderRight:label!==t.race.confidence?"1px solid #2D3A4F":"none" }}>
            <span style={{ fontSize:10, color:"#4A5E72", letterSpacing:"0.1em", fontFamily:"monospace", textAlign:"center" }}>{label}</span>
            <span style={{ fontSize:20, fontFamily:"'DM Serif Display',serif", color:c }}>{val}</span>
          </div>
        ))}
      </div>
      {riskFactors.length > 0 && (
        <div style={{ borderTop:"1px solid #2D3A4F", paddingTop:10 }}>
          <span style={{ fontSize:11, color:"#7FA898", letterSpacing:"0.12em", fontFamily:"monospace", display:"block", marginBottom:6 }}>{t.race.riskFactors}</span>
          <div style={{ display:"flex", flexWrap:"wrap", gap:5 }}>
            {riskFactors.map(rf => (
              <span key={rf} style={{ fontSize:11, color:"#E05555", border:"1px solid rgba(224,85,85,0.3)", padding:"2px 6px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.06em" }}>
                {rf.replace(/_/g," ")}
              </span>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ── Carry Panel ────────────────────────────────────────────────────────────────
const CAT_ICON = { gel:"🧃", liquid:"💧", solid:"🍫", hot_food:"🍜", supplement:"💊" };
const CAT_COL  = { gel:"#6C7EF0", liquid:"#00C896", solid:"#F7C940", hot_food:"#EF9F27", supplement:"#8B6FD4" };
const MEAL_COL = { main:"#00C896", snack:"#F7C940", gel_only:"#6C7EF0" };

function CarryPanel({ carry }) {
  const { t } = useLang();
  const [tab, setTab] = useState("vest");
  if (!carry) return null;

  const { vest, dropBag, cpStrategy, packingNotes, totalCarriedWeightG, hasDropBag } = carry;

  function ItemList({ items }) {
    if (!items || items.length === 0)
      return <div style={{ fontSize:12, color:"#4A5E72", fontFamily:"monospace", padding:"8px 0" }}>—</div>;
    return items.map((item, i) => (
      <div key={i} style={{ display:"flex", alignItems:"flex-start", gap:10,
        padding:"8px 0", borderBottom: i < items.length-1 ? "1px solid #1E2D3A" : "none" }}>
        <span style={{ fontSize:16, minWidth:22 }}>{CAT_ICON[item.category] ?? "📦"}</span>
        <div style={{ flex:1 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <span style={{ fontSize:12, color:"#E8F2EE", fontFamily:"monospace" }}>{item.nameVi ?? item.name}</span>
            <span style={{ fontSize:13, color: CAT_COL[item.category] ?? "#E8F2EE",
              fontFamily:"monospace", fontWeight:700, minWidth:28, textAlign:"right" }}>
              ×{item.qty}
            </span>
          </div>
          {item.note && (
            <div style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", marginTop:2, letterSpacing:"0.04em" }}>
              {item.note}
            </div>
          )}
        </div>
      </div>
    ));
  }

  return (
    <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}
      style={{ background:"#1A2030", border:"1px solid rgba(139,111,212,0.2)", borderRadius:10, padding:"14px", marginTop:10 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <SectionLabel style={{ marginBottom:0 }}>{t.carry.title}</SectionLabel>
        <span style={{ fontSize:11, color:"#7FA898", fontFamily:"monospace" }}>
          ~{(totalCarriedWeightG / 1000).toFixed(1)}kg {t.carry.carried}
        </span>
      </div>

      {packingNotes.length > 0 && (
        <div style={{ marginBottom:10 }}>
          {packingNotes.map((n, i) => (
            <div key={i} style={{
              background: n.type === "warning" ? "rgba(239,159,39,0.08)" : "rgba(108,126,240,0.08)",
              border:`1px solid ${n.type === "warning" ? "#EF9F2730" : "#6C7EF030"}`,
              borderRadius:6, padding:"7px 10px", marginBottom:5,
              fontSize:11, color: n.type === "warning" ? "#EF9F27" : "#6C7EF0",
              fontFamily:"monospace", lineHeight:1.5,
            }}>
              {n.type === "warning" ? "⚠ " : "ℹ "}{n.text}
            </div>
          ))}
        </div>
      )}

      <div style={{ display:"flex", gap:4, marginBottom:12, background:"rgba(0,0,0,0.2)", padding:3, borderRadius:7 }}>
        {[
          ["vest",    `🎽 ${t.carry.vest}`],
          ...(hasDropBag ? [["dropbag", `📦 ${t.carry.dropBag}`]] : []),
          ["cpplan",  `📍 ${t.carry.cpPlan}`],
        ].map(([id, lbl]) => (
          <button key={id} onClick={() => setTab(id)} style={{
            flex:1, padding:"5px 0", borderRadius:5, border:"none", cursor:"pointer",
            fontSize:11, fontFamily:"monospace", letterSpacing:"0.07em", transition:"all 0.15s",
            background: tab === id ? "#8B6FD4" : "transparent",
            color:      tab === id ? "#fff"    : "#7FA898",
          }}>{lbl}</button>
        ))}
      </div>

      {tab === "vest" && (
        <div>
          <div style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.1em", marginBottom:8 }}>
            {t.carry.vestNote}
          </div>
          <ItemList items={vest}/>
        </div>
      )}

      {tab === "dropbag" && (
        <div>
          <div style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.1em", marginBottom:8 }}>
            {t.carry.dropBagNote} {carry.dropBagCpKm ? `· km ${carry.dropBagCpKm}` : ""}
          </div>
          <ItemList items={dropBag}/>
        </div>
      )}

      {tab === "cpplan" && (
        <div>
          <div style={{ display:"grid", gridTemplateColumns:"44px 48px 1fr auto", gap:4,
            marginBottom:6, paddingBottom:6, borderBottom:"1px solid #2D3A4F" }}>
            {["CP","KM","ACTION","COT"].map(h => (
              <span key={h} style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.1em" }}>{h}</span>
            ))}
          </div>
          {cpStrategy.map((cp, i) => {
            const statusCol = {
              safe:     "#00C896",
              watch:    "#F7C940",
              critical: "#EF9F27",
              dnf_risk: "#E05555",
            }[cp.cutoffStatus] ?? "#4A5E72";

            const hasCot = cp.cotHrsFromStart !== null;

            return (
              <motion.div key={cp.cpLabel}
                initial={{ opacity:0, x:-4 }} animate={{ opacity:1, x:0 }} transition={{ delay:i*0.03 }}
                style={{ display:"grid", gridTemplateColumns:"44px 48px 1fr auto", gap:4,
                  padding:"8px 0", borderBottom: i < cpStrategy.length-1 ? "1px solid #1E2D3A" : "none",
                  alignItems:"start" }}>
                <div>
                  <span style={{ fontSize:12, color: MEAL_COL[cp.mealType], fontFamily:"monospace", fontWeight:700 }}>
                    {cp.cpLabel}
                  </span>
                  {cp.isDropBagCP && (
                    <div style={{ fontSize:9, color:"#8B6FD4", fontFamily:"monospace" }}>📦</div>
                  )}
                </div>
                <span style={{ fontSize:12, color:"#7FA898", fontFamily:"monospace", paddingTop:1 }}>
                  {cp.kmMark}km
                </span>
                <div>
                  <div style={{ fontSize:11, color: MEAL_COL[cp.mealType], fontFamily:"monospace",
                    letterSpacing:"0.05em", marginBottom:2 }}>
                    {cp.mealType === "main" ? "🍽 MAIN" : cp.mealType === "snack" ? "🥨 SNACK" : "🧃 GEL"}
                    {" "}~{cp.kcalTarget}kcal
                  </div>
                  <div style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", lineHeight:1.4 }}>
                    {cp.action}
                  </div>
                </div>
                <div style={{ textAlign:"right", minWidth:56 }}>
                  {hasCot ? (
                    <>
                      <div style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace" }}>
                        {cp.estimatedVnTime ?? "—"}
                        {cp.dayOffset > 0 && (
                          <span style={{ fontSize:9, color:"#8B6FD4" }}> +{cp.dayOffset}d</span>
                        )}
                      </div>
                      <div style={{ fontSize:10, color: statusCol, fontFamily:"monospace", letterSpacing:"0.05em" }}>
                        {cp.marginHrs !== null
                          ? (cp.marginHrs >= 0 ? `+${cp.marginHrs.toFixed(1)}h` : `${cp.marginHrs.toFixed(1)}h`)
                          : ""}
                      </div>
                    </>
                  ) : (
                    <span style={{ fontSize:10, color:"#2D3A4F", fontFamily:"monospace" }}>—</span>
                  )}
                </div>
              </motion.div>
            );
          })}
          <div style={{ marginTop:8, display:"flex", gap:10, flexWrap:"wrap" }}>
            {[["safe","#00C896",">2h buffer"],["watch","#F7C940","0.5-2h"],
              ["critical","#EF9F27","<0.5h"],["dnf_risk","#E05555","DNF risk"]].map(([k,c,lbl]) => (
              <span key={k} style={{ fontSize:10, color:c, fontFamily:"monospace", letterSpacing:"0.06em" }}>
                ● {lbl}
              </span>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ── Fueling Outcome Form ───────────────────────────────────────────────────────
function FuelingOutcomeForm({ uid, raceId, existing, autoOpen = false, onSaved }) {
  const { t } = useLang();
  const [form, setForm] = useState({
    gelUnitsUsed:       existing?.gelUnitsUsed       ?? "",
    gelRatioPct:        existing?.gelRatioPct         ?? 10,
    realFoodOk:         existing?.realFoodOk          ?? true,
    liquidCarbsUsed:    existing?.liquidCarbsUsed     ?? false,
    cpFoodAvailability: existing?.cpFoodAvailability  ?? "full",
    gutIssues:          existing?.gutIssues            ?? "none",
    fuelingNotes:       existing?.fuelingNotes         ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [saved,  setSaved]  = useState(false);
  const [open,   setOpen]   = useState(autoOpen);
  const fo = (k,v) => setForm(p => ({ ...p, [k]:v }));

  async function doSave() {
    setSaving(true);
    try {
      await saveRaceFuelingOutcome(uid, raceId, { ...form, gelRatioPct: Number(form.gelRatioPct) });
      setSaved(true); setTimeout(() => setSaved(false), 2500);
      onSaved?.();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  }

  const gutCol = { none:"#00C896", mild:"#F7C940", severe:"#E05555" };

  return (
    <div style={{ marginTop:8 }}>
      <button onClick={() => setOpen(p => !p)} style={{
        width:"100%", padding:"7px 0", background:"rgba(139,111,212,0.06)",
        border:"1px solid rgba(139,111,212,0.25)", borderRadius:7,
        color:"#8B6FD4", fontSize:11, fontFamily:"monospace", letterSpacing:"0.1em",
        cursor:"pointer", transition:"all 0.15s",
      }}>
        {open ? `▲ ${t.fueling.hideOutcome}` : `▼ ${t.fueling.logOutcome}`}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }} exit={{ opacity:0, height:0 }}
            style={{ overflow:"hidden", background:"#1A2030", border:"1px solid rgba(139,111,212,0.2)", borderRadius:8, padding:"12px", marginTop:6 }}>
            <div style={{ fontSize:11, color:"#8B6FD4", fontFamily:"monospace", letterSpacing:"0.1em", marginBottom:10 }}>
              {t.fueling.outcomeTitle}
            </div>

            <div style={{ marginBottom:10 }}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                <span style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.07em" }}>{t.fueling.actualGelRatio}</span>
                <span style={{ fontSize:12, color:"#E8F2EE", fontFamily:"monospace" }}>🧃 {form.gelRatioPct}% gel · 🍌 {100-form.gelRatioPct}% real</span>
              </div>
              <input type="range" min={0} max={100} step={5} value={form.gelRatioPct}
                onChange={e=>fo("gelRatioPct",e.target.value)} style={{ width:"100%", accentColor:"#8B6FD4" }}/>
            </div>

            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:10 }}>
              <div>
                <label style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.07em", display:"block", marginBottom:4 }}>{t.fueling.gelUnitsUsed}</label>
                <input type="number" inputMode="numeric" value={form.gelUnitsUsed}
                  onChange={e=>fo("gelUnitsUsed",e.target.value)}
                  style={{ width:"100%", background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:6, color:"#E8F2EE", fontSize:13, padding:"8px 10px", outline:"none", fontFamily:"monospace", boxSizing:"border-box" }}
                  placeholder="6"/>
              </div>
              <div>
                <label style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.07em", display:"block", marginBottom:4 }}>{t.fueling.gutIssues}</label>
                <select value={form.gutIssues} onChange={e=>fo("gutIssues",e.target.value)}
                  style={{ width:"100%", background:"#1E2535", border:`1px solid ${gutCol[form.gutIssues]}40`, borderRadius:6, color:gutCol[form.gutIssues], fontSize:13, padding:"8px 10px", outline:"none", fontFamily:"monospace", boxSizing:"border-box" }}>
                  <option value="none">{t.fueling.gutNone}</option>
                  <option value="mild">{t.fueling.gutMild}</option>
                  <option value="severe">{t.fueling.gutSevere}</option>
                </select>
              </div>
            </div>

            <div style={{ display:"flex", gap:8, marginBottom:10 }}>
              {[
                ["realFoodOk",      t.fueling.realFoodOk],
                ["liquidCarbsUsed", t.fueling.liquidCarbsUsed],
              ].map(([k, lbl]) => (
                <button key={k} onClick={() => fo(k, !form[k])} style={{
                  flex:1, padding:"6px 0", border:"1px solid", borderRadius:6, cursor:"pointer",
                  fontSize:11, letterSpacing:"0.08em", fontFamily:"monospace", transition:"all 0.15s",
                  borderColor: form[k] ? "rgba(0,200,150,0.4)" : "#2D3A4F",
                  color:       form[k] ? "#00C896" : "#A0BEB6",
                  background:  form[k] ? "rgba(0,200,150,0.08)" : "transparent",
                }}>{lbl}</button>
              ))}
            </div>

            <textarea value={form.fuelingNotes} onChange={e=>fo("fuelingNotes",e.target.value)}
              placeholder={t.fueling.notesPlaceholder}
              rows={2} style={{ width:"100%", background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:6,
                color:"#E8F2EE", fontSize:12, padding:"8px 10px", outline:"none", fontFamily:"monospace",
                boxSizing:"border-box", resize:"none", marginBottom:8 }}/>

            <SaveButton onClick={doSave} disabled={false} saving={saving} saved={saved}
              label={t.fueling.saveOutcome} savedLabel={t.fueling.outcomeSaved}/>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Post-Race Action Panel — Sprint B1 ─────────────────────────────────────────
/**
 * Date-aware race action panel shown at the bottom of each race card.
 *
 * Logic:
 * - Status already terminal (completed/cancelled/dnf/dns) → show status badge only
 * - Race is FUTURE (not past) → show "CANCEL RACE" with reason selector
 * - Race is PAST → show "MARK COMPLETED", "DNF", "DNS" buttons
 */
function RaceActionPanel({ race, uid, onStatusChanged }) {
  const { t } = useLang();
  const [cancelOpen,  setCancelOpen]  = useState(false);
  const [cancelReason, setCancelReason] = useState("injury");
  const [cancelNotes,  setCancelNotes]  = useState("");
  const [dnfOpen,     setDnfOpen]     = useState(false);
  const [dnfReason,   setDnfReason]   = useState("training_volume_insufficient");
  const [dnfAtCp,     setDnfAtCp]     = useState("");
  const [dnsOpen,     setDnsOpen]     = useState(false);
  const [dnsReason,   setDnsReason]   = useState("injury");
  const [busy,        setBusy]        = useState(false);
  const [completingId, setCompletingId] = useState(null);

  const status = race.status;
  const past   = isRacePast(race);

  // ── Terminal status badge ──────────────────────────────────────────────────
  const terminalStyle = {
    completed: { color:"#7FA898", border:"1px solid rgba(127,168,152,0.3)", bg:"rgba(127,168,152,0.06)", label:"✓ COMPLETED" },
    cancelled: { color:"#E05555", border:"1px solid rgba(224,85,85,0.25)", bg:"rgba(224,85,85,0.06)",  label:"✕ CANCELLED" },
    dnf:       { color:"#EF9F27", border:"1px solid rgba(239,159,39,0.3)",  bg:"rgba(239,159,39,0.06)", label:"◐ DNF" },
    dns:       { color:"#4A5E72", border:"1px solid rgba(74,94,114,0.4)",   bg:"rgba(74,94,114,0.06)",  label:"— DNS" },
  };

  if (TERMINAL_STATUSES.includes(status)) {
    const ts = terminalStyle[status] ?? terminalStyle.completed;
    return (
      <div style={{ marginTop:10 }}>
        <div style={{ padding:"7px 12px", borderRadius:7, border:ts.border, background:ts.bg,
          fontSize:11, color:ts.color, fontFamily:"monospace", letterSpacing:"0.1em", textAlign:"center" }}>
          {ts.label}
          {status === "cancelled" && race.cancelledReason && (
            <span style={{ color:"#4A5E72", marginLeft:8 }}>· {race.cancelledReason.replace(/_/g," ")}</span>
          )}
          {status === "dnf" && race.dnfAtCp && (
            <span style={{ color:"#4A5E72", marginLeft:8 }}>· at {race.dnfAtCp}</span>
          )}
        </div>
        {/* Fueling outcome for completed races */}
        {status === "completed" && (
          <FuelingOutcomeForm
            uid={uid} raceId={race.id}
            existing={race.fuelingOutcome}
            autoOpen={completingId === race.id}
            onSaved={() => {
              setCompletingId(null);
              onStatusChanged?.();
            }}
          />
        )}
      </div>
    );
  }

  async function doComplete() {
    setBusy(true);
    try {
      await updateRaceStatus(uid, race.id, "completed");
      setCompletingId(race.id);
      onStatusChanged?.();
    } catch (e) { console.error(e); }
    finally { setBusy(false); }
  }

  async function doCancel() {
    if (!cancelReason) return;
    setBusy(true);
    try {
      await cancelRace(uid, race.id, cancelReason, cancelNotes);
      setCancelOpen(false);
      onStatusChanged?.();
    } catch (e) { console.error(e); }
    finally { setBusy(false); }
  }

  async function doDNF() {
    setBusy(true);
    try {
      await markRaceDNF(uid, race.id, dnfReason, dnfAtCp);
      setDnfOpen(false);
      onStatusChanged?.();
    } catch (e) { console.error(e); }
    finally { setBusy(false); }
  }

  async function doDNS() {
    setBusy(true);
    try {
      await markRaceDNS(uid, race.id, dnsReason);
      setDnsOpen(false);
      onStatusChanged?.();
    } catch (e) { console.error(e); }
    finally { setBusy(false); }
  }

  const CANCEL_REASONS = [
    ["injury",           t.race.cancelInjury          ?? "Injury"],
    ["schedule_conflict",t.race.cancelSchedule        ?? "Schedule conflict"],
    ["personal",         t.race.cancelPersonal        ?? "Personal reasons"],
    ["other",            t.race.cancelOther           ?? "Other"],
  ];

  const DNF_REASONS = [
    ["training_volume_insufficient", t.race.dnfTrainingVol   ?? "Insufficient training"],
    ["pace_plan_violation",          t.race.dnfPace          ?? "Pace plan violation"],
    ["fueling_failure",              t.race.dnfFueling       ?? "Fueling failure"],
    ["health_issue",                 t.race.dnfHealth        ?? "Health issue"],
    ["weather_conditions",           t.race.dnfWeather       ?? "Weather conditions"],
    ["gear_failure",                 t.race.dnfGear          ?? "Gear failure"],
    ["mental_fatigue",               t.race.dnfMental        ?? "Mental fatigue"],
    ["cutoff_missed",                t.race.dnfCutoff        ?? "Cutoff missed"],
  ];

  const DNS_REASONS = [
    ["injury",    t.race.dnsInjury   ?? "Injury"],
    ["illness",   t.race.dnsIllness  ?? "Illness"],
    ["personal",  t.race.dnsPersonal ?? "Personal"],
    ["scheduling",t.race.dnsSched    ?? "Scheduling"],
  ];

  // ── FUTURE RACE ─────────────────────────────────────────────────────────────
  if (!past) {
    return (
      <div style={{ marginTop:10 }}>
        <button onClick={() => { setCancelOpen(p => !p); setDnfOpen(false); setDnsOpen(false); }}
          style={{
            width:"100%", padding:"7px 0",
            background: cancelOpen ? "rgba(224,85,85,0.1)" : "rgba(224,85,85,0.04)",
            border: `1px solid rgba(224,85,85,${cancelOpen ? "0.4" : "0.2"})`,
            borderRadius:7, color:"#E05555", fontSize:11, fontFamily:"monospace",
            letterSpacing:"0.1em", cursor:"pointer", transition:"all 0.15s",
          }}>
          {cancelOpen ? `▲ ${t.race.cancelRace ?? "CANCEL RACE"}` : `✕ ${t.race.cancelRace ?? "CANCEL RACE"}`}
        </button>

        <AnimatePresence>
          {cancelOpen && (
            <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }} exit={{ opacity:0, height:0 }}
              style={{ overflow:"hidden" }}>
              <div style={{ background:"rgba(224,85,85,0.04)", border:"1px solid rgba(224,85,85,0.15)",
                borderTop:"none", borderRadius:"0 0 7px 7px", padding:"12px" }}>
                <div style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.07em", marginBottom:6 }}>
                  {t.race.cancelReasonLabel ?? "REASON"}
                </div>
                <div style={{ display:"flex", flexDirection:"column", gap:5, marginBottom:10 }}>
                  {CANCEL_REASONS.map(([val, lbl]) => (
                    <button key={val} onClick={() => setCancelReason(val)} style={{
                      padding:"7px 10px", textAlign:"left", borderRadius:6, cursor:"pointer",
                      fontSize:11, fontFamily:"monospace", letterSpacing:"0.06em", transition:"all 0.12s",
                      background: cancelReason === val ? "rgba(224,85,85,0.1)"  : "transparent",
                      border:     cancelReason === val ? "1px solid rgba(224,85,85,0.4)" : "1px solid #2D3A4F",
                      color:      cancelReason === val ? "#E05555" : "#7FA898",
                    }}>
                      {cancelReason === val ? "● " : "○ "}{lbl}
                    </button>
                  ))}
                </div>
                <textarea value={cancelNotes} onChange={e => setCancelNotes(e.target.value)}
                  placeholder={t.race.cancelNotesPlaceholder ?? "Optional notes..."}
                  rows={2} style={{ width:"100%", background:"#1E2535", border:"1px solid #2D3A4F",
                    borderRadius:6, color:"#E8F2EE", fontSize:12, padding:"8px 10px", outline:"none",
                    fontFamily:"monospace", boxSizing:"border-box", resize:"none", marginBottom:8 }}/>
                <button onClick={doCancel} disabled={busy} style={{
                  width:"100%", padding:"8px 0", background:"rgba(224,85,85,0.12)",
                  border:"1px solid rgba(224,85,85,0.35)", borderRadius:6,
                  color:"#E05555", fontSize:11, fontFamily:"monospace",
                  letterSpacing:"0.1em", cursor:busy ? "wait" : "pointer",
                }}>
                  {busy ? "..." : `✕ ${t.race.confirmCancel ?? "CONFIRM CANCEL"}`}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // ── PAST RACE ────────────────────────────────────────────────────────────────
  return (
    <div style={{ marginTop:10 }}>
      {/* Primary: MARK COMPLETED */}
      {!dnfOpen && !dnsOpen && (
        <button onClick={doComplete} disabled={busy} style={{
          width:"100%", padding:"7px 0", marginBottom:6,
          background:"rgba(0,200,150,0.06)", border:"1px solid rgba(0,200,150,0.25)",
          borderRadius:7, color:"#00C896", fontSize:11, fontFamily:"monospace",
          letterSpacing:"0.1em", cursor:busy ? "wait" : "pointer", transition:"all 0.15s",
        }}>
          ✓ {t.race.markCompleted}
        </button>
      )}

      {/* Secondary row: DNF | DNS */}
      {!dnfOpen && !dnsOpen && (
        <div style={{ display:"flex", gap:6 }}>
          <button onClick={() => { setDnfOpen(true); setDnsOpen(false); }} style={{
            flex:1, padding:"6px 0",
            background:"rgba(239,159,39,0.04)", border:"1px solid rgba(239,159,39,0.2)",
            borderRadius:7, color:"#EF9F27", fontSize:11, fontFamily:"monospace",
            letterSpacing:"0.1em", cursor:"pointer",
          }}>◐ DNF</button>
          <button onClick={() => { setDnsOpen(true); setDnfOpen(false); }} style={{
            flex:1, padding:"6px 0",
            background:"rgba(74,94,114,0.04)", border:"1px solid rgba(74,94,114,0.25)",
            borderRadius:7, color:"#4A5E72", fontSize:11, fontFamily:"monospace",
            letterSpacing:"0.1em", cursor:"pointer",
          }}>— DNS</button>
        </div>
      )}

      {/* DNF expand */}
      <AnimatePresence>
        {dnfOpen && (
          <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }} exit={{ opacity:0, height:0 }}
            style={{ overflow:"hidden" }}>
            <div style={{ background:"rgba(239,159,39,0.04)", border:"1px solid rgba(239,159,39,0.2)",
              borderRadius:8, padding:"12px" }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                <span style={{ fontSize:11, color:"#EF9F27", fontFamily:"monospace", letterSpacing:"0.1em" }}>
                  ◐ {t.race.dnfTitle ?? "DID NOT FINISH"}
                </span>
                <button onClick={() => setDnfOpen(false)} style={{ background:"none", border:"none", color:"#4A5E72", fontSize:14, cursor:"pointer" }}>✕</button>
              </div>
              <div style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.07em", marginBottom:6 }}>
                {t.race.dnfReasonLabel ?? "ROOT CAUSE"}
              </div>
              <select value={dnfReason} onChange={e => setDnfReason(e.target.value)}
                style={{ width:"100%", background:"#1E2535", border:"1px solid rgba(239,159,39,0.3)", borderRadius:6,
                  color:"#EF9F27", fontSize:12, padding:"8px 10px", outline:"none",
                  fontFamily:"monospace", marginBottom:8, boxSizing:"border-box" }}>
                {DNF_REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <div style={{ marginBottom:8 }}>
                <label style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.07em", display:"block", marginBottom:4 }}>
                  {t.race.dnfAtCpLabel ?? "STOPPED AT (optional)"}
                </label>
                <input value={dnfAtCp} onChange={e => setDnfAtCp(e.target.value)}
                  placeholder="e.g. CP3"
                  style={{ width:"100%", background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:6,
                    color:"#E8F2EE", fontSize:13, padding:"8px 10px", outline:"none",
                    fontFamily:"monospace", boxSizing:"border-box" }}/>
              </div>
              <button onClick={doDNF} disabled={busy} style={{
                width:"100%", padding:"8px 0", background:"rgba(239,159,39,0.1)",
                border:"1px solid rgba(239,159,39,0.35)", borderRadius:6,
                color:"#EF9F27", fontSize:11, fontFamily:"monospace",
                letterSpacing:"0.1em", cursor:busy ? "wait" : "pointer",
              }}>
                {busy ? "..." : `◐ ${t.race.confirmDNF ?? "RECORD DNF"}`}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DNS expand */}
      <AnimatePresence>
        {dnsOpen && (
          <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }} exit={{ opacity:0, height:0 }}
            style={{ overflow:"hidden" }}>
            <div style={{ background:"rgba(74,94,114,0.04)", border:"1px solid rgba(74,94,114,0.25)",
              borderRadius:8, padding:"12px" }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                <span style={{ fontSize:11, color:"#7FA898", fontFamily:"monospace", letterSpacing:"0.1em" }}>
                  — {t.race.dnsTitle ?? "DID NOT START"}
                </span>
                <button onClick={() => setDnsOpen(false)} style={{ background:"none", border:"none", color:"#4A5E72", fontSize:14, cursor:"pointer" }}>✕</button>
              </div>
              <div style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.07em", marginBottom:6 }}>
                {t.race.dnsReasonLabel ?? "REASON"}
              </div>
              <div style={{ display:"flex", flexDirection:"column", gap:5, marginBottom:10 }}>
                {DNS_REASONS.map(([val, lbl]) => (
                  <button key={val} onClick={() => setDnsReason(val)} style={{
                    padding:"7px 10px", textAlign:"left", borderRadius:6, cursor:"pointer",
                    fontSize:11, fontFamily:"monospace", letterSpacing:"0.06em", transition:"all 0.12s",
                    background: dnsReason === val ? "rgba(74,94,114,0.15)" : "transparent",
                    border:     dnsReason === val ? "1px solid rgba(74,94,114,0.5)"  : "1px solid #2D3A4F",
                    color:      dnsReason === val ? "#A0BEB6" : "#7FA898",
                  }}>
                    {dnsReason === val ? "● " : "○ "}{lbl}
                  </button>
                ))}
              </div>
              <button onClick={doDNS} disabled={busy} style={{
                width:"100%", padding:"8px 0", background:"rgba(74,94,114,0.08)",
                border:"1px solid rgba(74,94,114,0.35)", borderRadius:6,
                color:"#7FA898", fontSize:11, fontFamily:"monospace",
                letterSpacing:"0.1em", cursor:busy ? "wait" : "pointer",
              }}>
                {busy ? "..." : `— ${t.race.confirmDNS ?? "RECORD DNS"}`}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Fueling Panel ──────────────────────────────────────────────────────────────
function FuelingPanel({ plan }) {
  const { t } = useLang();
  const [expanded, setExpanded] = useState(false);
  if (!plan) return null;

  const { gelUnitsTotal, realFoodGramsTotal, gelRatioPct, realFoodRatioPct,
    totalEnergyDemand, absorbableKcal, deficitPercent, energyDeficitKcal,
    fuelingEvents, fuelingFrequencyMin, estimatedFinishHrs,
    checkpoints, riskFlags, confidenceScore, confidenceNote, phase,
    fuelingSource, fuelingSrcNote } = plan;

  const srcBadge = {
    race_history:          { label:"RACE HISTORY", color:"#00C896" },
    athlete_preference:    { label:"ATHLETE PREF", color:"#8B6FD4" },
    gut_constraint:        { label:"GUT: NO GEL",  color:"#E05555" },
    cp_constraint:         { label:"CP SUPPLY",    color:"#EF9F27" },
    first_timer_recommend: { label:"FIRST TIMER",  color:"#6C7EF0" },
    gut_tolerance:         { label:"GUT LIMIT",    color:"#F7C940" },
    default:               { label:"DEFAULT",      color:"#4A5E72" },
  }[fuelingSource] ?? { label:"DEFAULT", color:"#4A5E72" };

  const deficitCol = deficitPercent > 30 ? "#E05555" : deficitPercent > 15 ? "#EF9F27" : "#00C896";
  const confCol    = confidenceScore >= 60 ? "#00C896" : confidenceScore >= 40 ? "#F7C940" : "#7FA898";

  return (
    <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}
      style={{ background:"#1A2030", border:"1px solid rgba(0,200,150,0.15)", borderRadius:10, padding:"14px", marginTop:12 }}>

      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <SectionLabel style={{ marginBottom:0 }}>{t.fueling.title}</SectionLabel>
        <div style={{ display:"flex", gap:6 }}>
          <span style={{ fontSize:10, color:srcBadge.color, fontFamily:"monospace", letterSpacing:"0.1em",
            background:"#1E2535", border:`1px solid ${srcBadge.color}40`, padding:"2px 7px", borderRadius:3 }}>
            {srcBadge.label}
          </span>
          <span style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.1em",
            background:"#1E2535", border:"1px solid #2D3A4F", padding:"2px 7px", borderRadius:3 }}>
            PHASE 1
          </span>
        </div>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:6, marginBottom:12 }}>
        {[
          [t.fueling.totalDemand,   `${totalEnergyDemand} kcal`, "#E8F2EE"],
          [t.fueling.absorbable,    `${absorbableKcal} kcal`,    "#00C896"],
          [t.fueling.deficit,       `${deficitPercent}%`,        deficitCol],
        ].map(([lbl, val, col]) => (
          <div key={lbl} style={{ background:"rgba(0,0,0,0.2)", borderRadius:7, padding:"8px 6px", textAlign:"center" }}>
            <div style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.07em", marginBottom:3 }}>{lbl}</div>
            <div style={{ fontSize:15, color:col, fontFamily:"'DM Serif Display',serif" }}>{val}</div>
          </div>
        ))}
      </div>

      <div style={{ marginBottom:12 }}>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
          <span style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.07em" }}>{t.fueling.splitLabel}</span>
          <span style={{ fontSize:12, color:"#E8F2EE", fontFamily:"monospace" }}>
            🧃 {gelRatioPct}% gel · 🍌 {realFoodRatioPct}% real
          </span>
        </div>
        <div style={{ height:6, background:"#2D3A4F", borderRadius:3, overflow:"hidden", display:"flex" }}>
          <motion.div style={{ height:"100%", background:"#6C7EF0", borderRadius:"3px 0 0 3px" }}
            initial={{ width:0 }} animate={{ width:`${gelRatioPct}%` }} transition={{ duration:0.8 }}/>
          <motion.div style={{ height:"100%", background:"#00C896", borderRadius:"0 3px 3px 0" }}
            initial={{ width:0 }} animate={{ width:`${realFoodRatioPct}%` }} transition={{ duration:0.8, delay:0.1 }}/>
        </div>
        <div style={{ display:"flex", justifyContent:"space-between", marginTop:5 }}>
          <span style={{ fontSize:11, color:"#7FA898", fontFamily:"monospace" }}>
            {gelUnitsTotal} {t.fueling.gelUnits}
          </span>
          <span style={{ fontSize:11, color:"#7FA898", fontFamily:"monospace" }}>
            {realFoodGramsTotal}g {t.fueling.realFood}
          </span>
        </div>
        {fuelingSrcNote && (
          <div style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", marginTop:5, letterSpacing:"0.04em" }}>
            ↳ {fuelingSrcNote}
          </div>
        )}
      </div>

      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
        background:"rgba(0,0,0,0.15)", borderRadius:7, padding:"8px 12px", marginBottom:12 }}>
        <span style={{ fontSize:12, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.07em" }}>
          {t.fueling.cadence}
        </span>
        <span style={{ fontSize:13, color:"#E8F2EE", fontFamily:"monospace" }}>
          every {fuelingFrequencyMin}min · {fuelingEvents}× total
        </span>
      </div>

      {riskFlags.length > 0 && (
        <div style={{ marginBottom:12 }}>
          {riskFlags.map(rf => {
            const col = rf.severity === "warning" ? "#EF9F27" : "#6C7EF0";
            return (
              <div key={rf.flag} style={{ background:`${col}10`, border:`1px solid ${col}30`,
                borderRadius:7, padding:"8px 10px", marginBottom:6 }}>
                <div style={{ fontSize:11, color:col, fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:3 }}>
                  ⚠ {rf.flag.replace(/_/g," ")}
                </div>
                <div style={{ fontSize:12, color:"#A0BEB6", fontFamily:"monospace", lineHeight:1.5 }}>
                  {rf.detail}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button onClick={() => setExpanded(p => !p)} style={{
        width:"100%", padding:"8px 0", background:"rgba(0,200,150,0.05)",
        border:"1px solid rgba(0,200,150,0.2)", borderRadius:7,
        color:"#00C896", fontSize:12, fontFamily:"monospace", letterSpacing:"0.1em",
        cursor:"pointer", marginBottom: expanded ? 10 : 0, transition:"all 0.15s",
      }}>
        {expanded ? `▲ ${t.fueling.hideCP}` : `▼ ${t.fueling.showCP}`}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }} exit={{ opacity:0, height:0 }} style={{ overflow:"hidden" }}>
            <div style={{ display:"grid", gridTemplateColumns:"56px 1fr 1fr 1fr 1fr",
              gap:4, marginBottom:6, paddingBottom:6, borderBottom:"1px solid #2D3A4F" }}>
              {["CP", "KM", "KCAL", "GEL", "WATER"].map(h => (
                <span key={h} style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.1em", textAlign:"center" }}>{h}</span>
              ))}
            </div>
            {checkpoints.map((cp, i) => {
              const isFinish = cp.cp === "FINISH";
              return (
                <motion.div key={cp.cp} initial={{ opacity:0, x:-4 }} animate={{ opacity:1, x:0 }} transition={{ delay: i * 0.04 }}
                  style={{ display:"grid", gridTemplateColumns:"56px 1fr 1fr 1fr 1fr", gap:4,
                    padding:"7px 0", borderBottom: i < checkpoints.length-1 ? "1px solid #1E2D3A" : "none" }}>
                  <span style={{ fontSize:12, color: isFinish ? "#00C896" : "#E8F2EE", fontFamily:"monospace",
                    fontWeight: isFinish ? 700 : 400, textAlign:"center", alignSelf:"center" }}>
                    {cp.cp}
                  </span>
                  <span style={{ fontSize:12, color:"#7FA898", fontFamily:"monospace", textAlign:"center", alignSelf:"center" }}>
                    {cp.kmMark}km
                  </span>
                  <span style={{ fontSize:12, color:"#A0BEB6", fontFamily:"monospace", textAlign:"center", alignSelf:"center" }}>
                    {cp.kcalNeeded}
                  </span>
                  <span style={{ fontSize:12, color:"#6C7EF0", fontFamily:"monospace", textAlign:"center", alignSelf:"center" }}>
                    {cp.gelUnits}×
                  </span>
                  <span style={{ fontSize:12, color:"#4ABFAB", fontFamily:"monospace", textAlign:"center", alignSelf:"center" }}>
                    {cp.hydrationMl >= 1000 ? `${(cp.hydrationMl/1000).toFixed(1)}L` : `${cp.hydrationMl}ml`}
                  </span>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      <div style={{ marginTop:10, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <span style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.06em" }}>
          {t.fueling.confidence}
        </span>
        <span style={{ fontSize:12, color:confCol, fontFamily:"monospace" }}>
          {confidenceScore}% — {confidenceNote.split("—")[0].trim()}
        </span>
      </div>
    </motion.div>
  );
}

// ── Field helpers ──────────────────────────────────────────────────────────────
const NI = ({ label, value, onChange, ph }) => (
  <div>
    <label style={S.lbl}>{label}</label>
    <input style={{ ...S.inp, marginTop:4 }} type="number" inputMode="decimal" value={value} onChange={e=>onChange(e.target.value)} placeholder={ph}/>
  </div>
);
const SI = ({ label, value, onChange, options }) => (
  <div style={{ marginBottom:10 }}>
    <label style={S.lbl}>{label}</label>
    <select style={{ ...S.inp, marginTop:4 }} value={value} onChange={e=>onChange(e.target.value)}>
      {options.map(([v,l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </div>
);
const SL = ({ label, min, max, value, onChange, display }) => (
  <div style={{ marginBottom:12 }}>
    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
      <label style={S.lbl}>{label}</label>
      <span style={{ fontSize:13, color:"#00C896", fontFamily:"monospace" }}>{display}</span>
    </div>
    <input type="range" min={min} max={max} value={value} onChange={e=>onChange(e.target.value)} style={{ width:"100%", accentColor:"#00C896" }}/>
  </div>
);

// ── Qualification Badges ───────────────────────────────────────────────────────
/**
 * Compact inline badges showing race qualification standards.
 * Used in: race card (MY RACES tab), race form meta row, RSI CALC race info card.
 *
 * @param {object} qualifications — from race._snapshot.qualifications or race.qualifications
 * @param {string} [size] — "sm" | "md" (default "sm")
 */
function QualificationBadges({ qualifications, size = "sm" }) {
  const badges = getQualBadges(qualifications);
  if (!badges.length) return null;

  const fs     = size === "md" ? 11 : 10;
  const px     = size === "md" ? "6px 9px" : "2px 6px";
  const gap    = size === "md" ? 5 : 4;

  return (
    <div style={{ display:"flex", gap, flexWrap:"wrap", marginTop: size === "md" ? 8 : 4 }}>
      {badges.map(b => (
        <div key={b.system} style={{
          display:"flex", alignItems:"center", gap:3,
          padding:px, borderRadius:4,
          background:`${b.color}12`,
          border:`1px solid ${b.color}35`,
        }}>
          <span style={{ fontSize: size === "md" ? 12 : 10, lineHeight:1 }}>{b.icon}</span>
          <div style={{ display:"flex", flexDirection:"column", lineHeight:1.2 }}>
            <span style={{ fontSize:fs, color:b.color, fontFamily:"monospace",
              letterSpacing:"0.08em", fontWeight:700 }}>
              {b.label}
            </span>
            {b.subLabel && (
              <span style={{ fontSize: fs - 1, color:`${b.color}CC`, fontFamily:"monospace",
                letterSpacing:"0.05em" }}>
                {b.subLabel}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Stale Flags Banner ─────────────────────────────────────────────────────────
/**
 * Shown on race card when _staleFlags has any true flag.
 * Race data in registry was updated after user saved → engines need recompute.
 */
function StaleFlagsBanner({ race, uid, onRecomputed }) {
  const { t } = useLang();
  const flags = race._staleFlags ?? {};
  const stale = flags.rsi || flags.prediction || flags.fueling;
  const [busy, setBusy] = useState(false);

  if (!stale) return null;

  const staleLabels = [
    flags.rsi        && "RSI",
    flags.prediction && "PREDICTION",
    flags.fueling    && "FUELING",
  ].filter(Boolean).join(" · ");

  async function handleRecompute() {
    setBusy(true);
    try {
      // Clear flags — actual recompute happens when user opens RSI/Prediction tab
      await clearStaleFlags(uid, race.id);
      onRecomputed?.();
    } catch (e) { console.error(e); }
    finally { setBusy(false); }
  }

  return (
    <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }}
      style={{ background:"rgba(239,159,39,0.06)", border:"1px solid rgba(239,159,39,0.25)",
        borderRadius:7, padding:"9px 12px", marginTop:8, marginBottom:4 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <div>
          <div style={{ fontSize:11, color:"#EF9F27", fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:2 }}>
            ⚠ {t.race.staleData ?? "RACE DATA UPDATED"}
          </div>
          <div style={{ fontSize:10, color:"#7FA898", fontFamily:"monospace", letterSpacing:"0.05em" }}>
            {staleLabels} · {t.race.staleMayBeOutdated ?? "results may be outdated"}
          </div>
        </div>
        <button onClick={handleRecompute} disabled={busy} style={{
          padding:"5px 10px", background:"rgba(239,159,39,0.1)",
          border:"1px solid rgba(239,159,39,0.35)", borderRadius:5,
          color:"#EF9F27", fontSize:10, fontFamily:"monospace",
          letterSpacing:"0.08em", cursor:busy?"wait":"pointer", whiteSpace:"nowrap",
        }}>
          {busy ? "..." : t.race.staleAck ?? "ACKNOWLEDGE"}
        </button>
      </div>
    </motion.div>
  );
}

// ── Race Picker (3-step: Event → Edition → Race) ───────────────────────────────
/**
 * Shown inside formMode="new" when user hasn't selected custom mode yet.
 * Step 1: choose event from registry (search)
 * Step 2: choose edition (year)
 * Step 3: choose race (distance)
 * → fills form with _snapshot + FK fields
 * User can also tap "Custom race" to use free-form RaceForm instead.
 */
function RacePickerForm({ onPicked, onCustom, t, S }) {
  const [step,      setStep]      = useState(1);   // 1 | 2 | 3
  const [events,    setEvents]    = useState([]);
  const [editions,  setEditions]  = useState([]);
  const [races,     setRaces]     = useState([]);
  const [selEvent,  setSelEvent]  = useState(null);
  const [selEdition,setSelEdition]= useState(null);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);
  const [search,    setSearch]    = useState("");

  // Load events on mount
  useEffect(() => {
    setLoading(true);
    getRaceEvents()
      .then(evts => { setEvents(evts); setLoading(false); })
      .catch(e  => { setError(e.message); setLoading(false); });
  }, []);

  async function pickEvent(evt) {
    setSelEvent(evt);
    setStep(2);
    setLoading(true);
    try {
      const eds = await getRaceEditions(evt.id);
      // Filter: hide completed, cancelled, past editions — only show upcoming/active/announced
      const HIDDEN_STATUSES = ["completed", "cancelled"];
      const today = new Date().toISOString().split("T")[0]; // "YYYY-MM-DD"
      const filtered = eds.filter(ed => {
        if (HIDDEN_STATUSES.includes(ed.status)) return false;
        // Also hide if eventEndDate is in the past
        if (ed.eventEndDate && ed.eventEndDate < today) return false;
        if (!ed.eventEndDate && ed.eventStartDate && ed.eventStartDate < today) return false;
        return true;
      });
      // Sort newest first
      const sorted = [...filtered].sort((a, b) => (b.eventStartDate ?? "").localeCompare(a.eventStartDate ?? ""));
      setEditions(sorted);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  async function pickEdition(ed) {
    setSelEdition(ed);
    setStep(3);
    setLoading(true);
    try {
      const rs = await getEditionRaces(selEvent.id, ed.id);
      // Sort by distanceKm ascending
      const sorted = [...rs].sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
      setRaces(sorted);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  function pickRace(race) {
    // Build _snapshot from registry race fields
    const snapshot = {
      name:          `${selEvent.nameShort ?? selEvent.nameLong} ${race.name ?? race.distanceKm+"K"}`,
      distanceKm:    race.distanceKm    ?? null,
      elevationGain: race.elevationGain ?? null,
      totalCutoffHrs:race.totalCutoffHrs ?? null,
      startDate:     race.startDate    ?? selEdition.eventStartDate ?? null,
      startTime:     race.startTime    ?? "08:00",
      raceCategory:  race.raceCategory ?? null,
      terrainType:   race.terrainType  ?? null,
      difficultyTier:race.difficultyTier ?? null,
      runningStones: race.runningStones ?? null,
      // Qualification standards
      qualifications: race.qualifications ?? null,
      // Location fields from registry
      location:      selEvent.location  ?? null,
      countryCode:   selEvent.countryCode ?? null,
      startLocation: race.startLocation ?? null,
      finishLocation:race.finishLocation ?? null,
    };
    // Organizer: edition.organizer > event.organizer (if any) > event.nameLong
    const orgName = selEdition.organizer ?? selEvent.organizer ?? selEvent.nameLong ?? "";
    // Weather city: event.location (city name) > race.startLocation (venue — not reliable for weather API)
    const weatherCity = selEvent.location ?? race.startLocation ?? "";
    onPicked({
      // FK
      eventId:   selEvent.id,
      editionId: selEdition.id,
      raceId:    race.id,
      // Display
      _snapshot: snapshot,
      name:      snapshot.name,
      // Pre-fill form fields
      distanceKm:     String(race.distanceKm   ?? ""),
      verticalGainM:  String(race.elevationGain ?? ""),
      totalCutoffHrs: String(race.totalCutoffHrs ?? ""),
      startTime:      race.startTime ?? "08:00",
      raceDate:       race.startDate ?? "",
      terrainType:    race.terrainType ?? "moderate",
      checkpointCount:"5",
      raceOrg:        orgName,
      weatherCity,          // ← location for WeatherPanelAuto
    });
  }

  const DIFF_COLOR = { B:"#00C896", A:"#F7C940", S:"#EF9F27", SS:"#E05555" };

  const filteredEvents = events.filter(e => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (e.nameShort ?? "").toLowerCase().includes(q)
        || (e.nameLong  ?? "").toLowerCase().includes(q)
        || (e.location  ?? "").toLowerCase().includes(q);
  });

  return (
    <div>
      {/* Breadcrumb */}
      <div style={{ display:"flex", gap:4, alignItems:"center", marginBottom:12,
        fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.1em" }}>
        <span style={{ color: step >= 1 ? "#00C896" : "#4A5E72", cursor: step > 1 ? "pointer" : "default" }}
          onClick={() => { if (step > 1) { setStep(1); setSelEdition(null); } }}>
          {t.race.pickEvent ?? "EVENT"}
        </span>
        <span>›</span>
        <span style={{ color: step >= 2 ? (step === 2 ? "#00C896" : "#7FA898") : "#4A5E72",
          cursor: step > 2 ? "pointer" : "default" }}
          onClick={() => { if (step > 2) { setStep(2); } }}>
          {step >= 2 && selEvent ? (selEvent.nameShort ?? selEvent.nameLong) : (t.race.pickEdition ?? "EDITION")}
        </span>
        <span>›</span>
        <span style={{ color: step === 3 ? "#00C896" : "#4A5E72" }}>
          {step === 3 && selEdition ? (selEdition.displayName ?? selEdition.id) : (t.race.pickDistance ?? "DISTANCE")}
        </span>
      </div>

      {error && (
        <div style={{ fontSize:11, color:"#E05555", fontFamily:"monospace", marginBottom:8,
          padding:"6px 10px", background:"rgba(224,85,85,0.08)", borderRadius:5 }}>
          ⚠ {error}
        </div>
      )}

      {/* STEP 1 — Events */}
      {step === 1 && (
        <div>
          <input
            style={{ ...S.inp, marginBottom:10 }}
            placeholder={t.race.searchRace ?? "Search race name or location..."}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {loading && (
            <div style={{ textAlign:"center", padding:"20px 0",
              fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.1em" }}>
              {t.race.loading ?? "LOADING..."}
            </div>
          )}
          {!loading && filteredEvents.length === 0 && (
            <div style={{ textAlign:"center", padding:"16px 0",
              fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.1em" }}>
              {search ? (t.race.noResults ?? "No races found.") : (t.race.noRacesInRegistry ?? "Registry empty.")}
            </div>
          )}
          {!loading && filteredEvents.map(evt => (
            <button key={evt.id} onClick={() => pickEvent(evt)} style={{
              width:"100%", padding:"10px 12px", marginBottom:6, textAlign:"left",
              background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:8, cursor:"pointer",
              display:"flex", justifyContent:"space-between", alignItems:"center",
              transition:"border-color 0.15s",
            }}>
              <div>
                <div style={{ fontSize:13, color:"#E8F2EE", fontFamily:"monospace", marginBottom:2 }}>
                  {evt.nameLong ?? evt.nameShort}
                </div>
                <div style={{ fontSize:11, color:"#7FA898", fontFamily:"monospace" }}>
                  {evt.location} {evt.countryCode ? `· ${evt.countryCode}` : ""}
                </div>
              </div>
              <span style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace" }}>›</span>
            </button>
          ))}
        </div>
      )}

      {/* STEP 2 — Editions */}
      {step === 2 && (
        <div>
          {loading && (
            <div style={{ textAlign:"center", padding:"20px 0",
              fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.1em" }}>
              {t.race.loading ?? "LOADING..."}
            </div>
          )}
          {!loading && editions.map(ed => {
            const statusCol = { active:"#00C896", announced:"#6C7EF0", completed:"#4A5E72", cancelled:"#E05555" }[ed.status] ?? "#7FA898";
            return (
              <button key={ed.id} onClick={() => pickEdition(ed)} style={{
                width:"100%", padding:"10px 12px", marginBottom:6, textAlign:"left",
                background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:8, cursor:"pointer",
                display:"flex", justifyContent:"space-between", alignItems:"center",
              }}>
                <div>
                  <div style={{ fontSize:13, color:"#E8F2EE", fontFamily:"monospace", marginBottom:2 }}>
                    {ed.displayName ?? ed.id}
                  </div>
                  <div style={{ fontSize:11, color:"#7FA898", fontFamily:"monospace" }}>
                    {ed.eventStartDate ?? ""} {ed.organizer ? `· ${ed.organizer}` : ""}
                  </div>
                </div>
                <span style={{ fontSize:10, color:statusCol, fontFamily:"monospace",
                  border:`1px solid ${statusCol}40`, padding:"2px 6px", borderRadius:3,
                  letterSpacing:"0.08em" }}>
                  {(ed.status ?? "").toUpperCase()}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* STEP 3 — Races / Distances */}
      {step === 3 && (
        <div>
          {loading && (
            <div style={{ textAlign:"center", padding:"20px 0",
              fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.1em" }}>
              {t.race.loading ?? "LOADING..."}
            </div>
          )}
          {!loading && races.map(race => {
            const diffCol = DIFF_COLOR[race.difficultyTier] ?? "#7FA898";
            return (
              <button key={race.id} onClick={() => pickRace(race)} style={{
                width:"100%", padding:"10px 12px", marginBottom:6, textAlign:"left",
                background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:8, cursor:"pointer",
                display:"flex", justifyContent:"space-between", alignItems:"center",
              }}>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:13, color:"#E8F2EE", fontFamily:"monospace", marginBottom:2 }}>
                    {race.name ?? `${race.distanceKm}K`}
                  </div>
                  <div style={{ fontSize:11, color:"#7FA898", fontFamily:"monospace" }}>
                    {race.distanceKm}km · {race.elevationGain}m D+
                    {race.totalCutoffHrs ? ` · ${race.totalCutoffHrs}h COT` : ""}
                  </div>
                </div>
                <div style={{ display:"flex", gap:6, alignItems:"center", flexShrink:0, marginLeft:10 }}>
                  {race.difficultyTier && (
                    <span style={{ fontSize:10, color:diffCol, border:`1px solid ${diffCol}40`,
                      padding:"2px 6px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.1em" }}>
                      {race.difficultyTier}
                    </span>
                  )}
                  {race.runningStones && (
                    <span style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace" }}>
                      ◈{race.runningStones}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Custom race fallback */}
      <button onClick={onCustom} style={{
        width:"100%", marginTop:10, padding:"8px 0", background:"transparent",
        border:"1px dashed #2D3A4F", borderRadius:7,
        color:"#4A5E72", fontSize:11, fontFamily:"monospace",
        letterSpacing:"0.08em", cursor:"pointer",
      }}>
        + {t.race.customRace ?? "ENTER CUSTOM RACE"}
      </button>
    </div>
  );
}

// ── RaceForm ───────────────────────────────────────────────────────────────────
function RaceForm({ form, f, t, S, liveRSI, envFeatures, handleEnvFeatures, savedSnapshot, isRegistryRace, autoWeatherCity }) {
  return (
    <>
      {/* ── 1. Race Name ── */}
      <div style={{ marginBottom:10 }}>
        <label style={S.lbl}>{t.race.raceName}</label>
        <input style={{ ...S.inp, marginTop:4 }} value={form.name} onChange={e=>f("name",e.target.value)} placeholder="Prenn Trail Summit 100KM"/>
      </div>
      {/* ── 1b. Race Org — simple text for custom races ── */}
      <div style={{ marginBottom:10 }}>
        <label style={S.lbl}>{t.race.raceOrg ?? "RACE ORG (BTC)"}</label>
        <input style={{ ...S.inp, marginTop:4 }} value={form.raceOrg ?? ""} onChange={e=>f("raceOrg",e.target.value)} placeholder="e.g. Topas, VietTrail..."/>
        <div style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.06em", marginTop:2 }}>
          {t.race.raceOrgHint ?? "Optional — used to identify race organizer"}
        </div>
      </div>
      {/* ── 1c. Location — read-only, from registry (shown only when linked) ── */}
      {isRegistryRace && form._snapshot?.location && (
        <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:10,
          padding:"7px 10px", background:"rgba(0,0,0,0.15)",
          border:"1px solid #2D3A4F", borderRadius:7 }}>
          <span style={{ fontSize:13 }}>📍</span>
          <div>
            <div style={{ fontSize:12, color:"#C8DED8", fontFamily:"monospace" }}>
              {form._snapshot.location}
              {form._snapshot.countryCode && (
                <span style={{ color:"#4A5E72", marginLeft:6 }}>· {form._snapshot.countryCode}</span>
              )}
            </div>
            {form._snapshot.startLocation && form._snapshot.startLocation !== form._snapshot.location && (
              <div style={{ fontSize:10, color:"#7FA898", fontFamily:"monospace", marginTop:1, letterSpacing:"0.04em" }}>
                ↑ {t.race.startLocation ?? "Start"}: {form._snapshot.startLocation}
              </div>
            )}
          </div>
        </div>
      )}
      {/* ── 2. Race Date ── */}
      <div style={{ marginBottom:10 }}>
        <label style={S.lbl}>{t.race.raceDate}</label>
        <input style={{ ...S.inp, marginTop:4 }} type="date" value={form.raceDate} onChange={e=>f("raceDate",e.target.value)}/>
      </div>
      {/* ── 3. Distance + Vert Gain ── */}
      <div style={S.grid2}>
        <NI label={t.race.distanceKm} value={form.distanceKm}    onChange={v=>f("distanceKm",v)}    ph="100"/>
        <NI label={t.race.vertGain}   value={form.verticalGainM} onChange={v=>f("verticalGainM",v)} ph="4000"/>
      </div>
      {/* ── 4. Total COT + Start Time ─ core pace math inputs ── */}
      <div style={S.grid2}>
        <NI label={t.race.totalCutoffHrs} value={form.totalCutoffHrs} onChange={v=>f("totalCutoffHrs",v)} ph="49"/>
        <div>
          <label style={S.lbl}>{t.race.startTime}</label>
          <div style={{ marginTop:4, background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:7,
            padding:"10px 12px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <input type="time" value={form.startTime} onChange={e=>f("startTime",e.target.value)}
              style={{ background:"transparent", border:"none", color:"#00C896", fontSize:13,
                fontFamily:"monospace", outline:"none", colorScheme:"dark", cursor:"pointer", width:"100%" }}/>
          </div>
        </div>
      </div>

      {/* ── Live cutoff badge — appears as soon as COT + distance are filled ── */}
      {liveRSI?.cutoffStructureAuto && (
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
          padding:"8px 12px", background:"rgba(0,0,0,0.15)", borderRadius:7, marginBottom:10 }}>
          <span style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.07em" }}>
            {t.race.cutoffAuto}
          </span>
          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
            {liveRSI.paceRequiredMinPerKm != null && !isNaN(liveRSI.paceRequiredMinPerKm) && (
              <span style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace" }}>
                {liveRSI.paceRequiredMinPerKm}'/km
              </span>
            )}
            <span style={{ fontSize:11, fontFamily:"monospace", letterSpacing:"0.1em", padding:"3px 8px", borderRadius:4,
              ...({
                relaxed: { color:"#00C896", background:"rgba(0,200,150,0.1)",  border:"1px solid rgba(0,200,150,0.3)"  },
                moderate:{ color:"#F7C940", background:"rgba(247,201,64,0.1)", border:"1px solid rgba(247,201,64,0.3)" },
                strict:  { color:"#EF9F27", background:"rgba(239,159,39,0.1)", border:"1px solid rgba(239,159,39,0.3)" },
                extreme: { color:"#E05555", background:"rgba(224,85,85,0.1)",  border:"1px solid rgba(224,85,85,0.3)"  },
              }[liveRSI.cutoffStructureAuto] ?? {}),
            }}>
              {liveRSI.cutoffStructureAuto.toUpperCase()}
            </span>
          </div>
        </div>
      )}
      {/* ── 5. Multi-Day — computed read-only badge ── */}
      {(() => {
        const isMultiDay = deriveIsMultiDay(form.startTime, toNum(form.totalCutoffHrs));
        return (
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
            padding:"8px 12px", background:"rgba(0,0,0,0.15)", borderRadius:7, marginBottom:10 }}>
            <div>
              <span style={S.lbl}>{t.race.multiDay ?? "MULTI-DAY"}</span>
              <div style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace", marginTop:2, letterSpacing:"0.04em" }}>
                {t.race.multiDayHint ?? "Auto-derived from start time + COT"}
              </div>
            </div>
            <span style={{
              fontSize:11, fontFamily:"monospace", letterSpacing:"0.1em", padding:"3px 10px", borderRadius:4,
              color:       isMultiDay ? "#6C7EF0" : "#4A5E72",
              border:      isMultiDay ? "1px solid rgba(108,126,240,0.4)" : "1px solid #2D3A4F",
              background:  isMultiDay ? "rgba(108,126,240,0.08)" : "transparent",
            }}>
              {isMultiDay ? "MULTI-NIGHT" : "SINGLE NIGHT"}
            </span>
          </div>
        );
      })()}
      {/* ── 6. Checkpoints ── */}
      <div style={{ marginBottom:12 }}>
        <NI label={t.race.checkpoints} value={form.checkpointCount} onChange={v=>f("checkpointCount",v)} ph="8"/>
      </div>
      {/* ── 8. CP Food Availability ── */}
      <SI label={t.race.cpFood} value={form.cpFoodAvailability} onChange={v=>f("cpFoodAvailability",v)}
        options={[["full",t.race.cpFoodFull],["limited",t.race.cpFoodLimited],["gel_only",t.race.cpFoodGelOnly]]}/>
      {/* ── 10. Drop Bags ── */}
      <div style={{ background:"rgba(0,0,0,0.15)", borderRadius:7, padding:"10px 12px", marginBottom:10 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
          <span style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.07em" }}>{t.race.hasDropBag}</span>
          <button onClick={() => { const b={id:Date.now().toString(),kmMark:"",label:`Drop Bag ${form.dropBags.length+1}`}; f("dropBags",[...form.dropBags,b]); }}
            style={{ padding:"4px 10px", borderRadius:5, border:"1px solid rgba(0,200,150,0.3)", color:"#00C896",
              background:"rgba(0,200,150,0.06)", fontSize:11, fontFamily:"monospace", cursor:"pointer" }}>+ ADD</button>
        </div>
        {form.dropBags.length === 0 && (
          <div style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace" }}>{t.race.noDropBag}</div>
        )}
        {form.dropBags.map((bag, i) => (
          <div key={bag.id} style={{ display:"flex", gap:6, alignItems:"center", marginBottom:6 }}>
            <input value={bag.label} onChange={e=>{const u=form.dropBags.map((b,j)=>j===i?{...b,label:e.target.value}:b);f("dropBags",u);}}
              placeholder={`Drop Bag ${i+1}`}
              style={{ flex:1.5, background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:6, color:"#E8F2EE", fontSize:12, padding:"6px 8px", outline:"none", fontFamily:"monospace" }}/>
            <input type="number" inputMode="numeric" value={bag.kmMark} onChange={e=>{const u=form.dropBags.map((b,j)=>j===i?{...b,kmMark:e.target.value}:b);f("dropBags",u);}}
              placeholder="km"
              style={{ flex:1, background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:6, color:"#00C896", fontSize:12, padding:"6px 8px", outline:"none", fontFamily:"monospace" }}/>
            <span style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace" }}>km</span>
            <button onClick={()=>f("dropBags",form.dropBags.filter((_,j)=>j!==i))}
              style={{ padding:"4px 8px", borderRadius:5, border:"1px solid rgba(224,85,85,0.3)", color:"#E05555", background:"transparent", fontSize:11, cursor:"pointer" }}>✕</button>
          </div>
        ))}
      </div>
      {/* ── 7. Altitude ── */}
      <div style={S.grid2}>
        <NI label={t.race.altMax}   value={form.altitudeMaxM}   onChange={v=>f("altitudeMaxM",v)}   ph="2300"/>
        <NI label={t.race.altStart} value={form.altitudeStartM} onChange={v=>f("altitudeStartM",v)} ph="1493"/>
      </div>
      {/* ── 9. Technicality + Night Exposure sliders ── */}
      <SL label={t.race.technicality}  min={1} max={10}  value={form.technicalityIndex}    onChange={v=>f("technicalityIndex",v)}    display={`${form.technicalityIndex}/10`}/>
      <SL label={t.race.nightExposure} min={0} max={100} value={form.nightExposurePercent} onChange={v=>f("nightExposurePercent",v)} display={`${form.nightExposurePercent}%`}/>
      {/* ── 11. Wind + Thermal Environment ── */}
      <SI label={t.race.wind} value={form.windExposure} onChange={v=>f("windExposure",v)}
        options={[["sheltered","Sheltered"],["moderate","Moderate"],["exposed","Exposed"]]}/>

      <SectionLabel variant="group" style={{ marginTop:8 }}>{t.race.thermalEnv}</SectionLabel>
      {isRegistryRace && autoWeatherCity ? (
        /* Registry race: auto-fetch weather from race location */
        <WeatherPanelAuto
          city={autoWeatherCity}
          raceDate={form.raceDate}
          onEnvFeatures={handleEnvFeatures}
          savedSnapshot={savedSnapshot}
        />
      ) : (
        /* Custom race: manual city input */
        <WeatherPanel raceDate={form.raceDate} onEnvFeatures={handleEnvFeatures} savedSnapshot={savedSnapshot}/>
      )}
      {envFeatures && (
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:8 }}>
          <span style={{ fontSize:11, color:"#00C896", fontFamily:"monospace", letterSpacing:"0.06em" }}>
            ✓ {t.race.fromWeather}
          </span>
          {form.weatherCity && (
            <span style={{ fontSize:11, color:"#7FA898", fontFamily:"monospace", letterSpacing:"0.06em",
              background:"#1E2535", border:"1px solid #2D3A4F", padding:"2px 8px", borderRadius:4 }}>
              📍 {form.weatherCity}
            </span>
          )}
        </div>
      )}
      {/* Manual temp override — shown as fallback/override */}
      <div style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:6 }}>
        {t.race.manualTempOverride ?? "MANUAL OVERRIDE (auto-filled from weather fetch)"}
      </div>
      <div style={S.grid2}>
        <NI label={t.race.avgTemp}  value={form.avgTempCelsius}  onChange={v=>f("avgTempCelsius",v)}  ph="26"/>
        <NI label={t.race.maxTemp}  value={form.maxTempCelsius}  onChange={v=>f("maxTempCelsius",v)}  ph="34"/>
        <NI label={t.race.humidity} value={form.humidityPercent} onChange={v=>f("humidityPercent",v)} ph="75"/>
      </div>
      {/* ── 12. Status ─ admin field, bottom of form ── */}
      <div style={{ borderTop:"1px solid #2D3A4F", paddingTop:10, marginTop:4 }}>
        <SI label={t.race.status} value={form.status} onChange={v=>f("status",v)}
          options={[
            ["target",     t.race.statusTarget     ?? "Target — chưa đăng ký"],
            ["registered", t.race.statusRegistered ?? "Registered — đã đăng ký"],
            ["cancelled",  t.race.statusCancelled  ?? "Cancelled"],
          ]}/>
        <div style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.06em", marginTop:-6, marginBottom:8 }}>
          {t.race.statusHint ?? "Completed / DNF / DNS are set automatically after race day"}
        </div>
      </div>
    </>
  );
}

// ── RacePage ───────────────────────────────────────────────────────────────────
export default function RacePage({ uid }) {
  const { t, lang } = useLang();
  const [mode,       setMode]       = useState("races");
  const [formMode,   setFormMode]   = useState(null);
  const [pickerMode, setPickerMode] = useState("picker"); // "picker" | "custom" (when formMode="new")
  const [saving,     setSaving]     = useState(false);
  const [saved,    setSaved]    = useState(false);
  const [error,    setError]    = useState(null);
  const [races,    setRaces]    = useState([]);
  const [liveRSI,  setLiveRSI]  = useState(null);
  const [livePred, setLivePred] = useState(null);
  const [liveFueling, setLiveFueling] = useState(null);
  const [liveCarry,   setLiveCarry]   = useState(null);
  const [athlFeat,   setAthlFeat]   = useState(null);
  const [rawProfile, setRawProfile] = useState(null);
  const [raceHistory, setRaceHistory] = useState({});
  const [weekFeat, setWeekFeat] = useState(null);

  const [envFeatures,    setEnvFeatures]    = useState(null);
  const [envWeatherData, setEnvWeatherData] = useState(null);
  const [savedSnapshot,  setSavedSnapshot]  = useState(null);
  const [activeRaceId,   setActiveRaceId]   = useState(null);

  const [form, setForm] = useState({
    name:"", raceDate:"", distanceKm:"", verticalGainM:"",
    technicalityIndex:"5",
    nightExposurePercent:"0", altitudeMaxM:"500", altitudeStartM:"0",
    checkpointCount:"5",
    avgTempCelsius:"25", maxTempCelsius:"30",
    humidityPercent:"65", windExposure:"moderate", status:"target",
    weatherCity:"",
    raceOrg: "",
    // D3-S2: registry FK fields
    eventId:   "",
    editionId: "",
    raceId:    "",
    _snapshot: null,
    cpFoodAvailability:"full",
    hasDropBag: false,
    dropBags: [],
    totalCutoffHrs: "",
    startTime: "08:00",
    perCpCutoffs: [],
  });
  const [editingRaceId, setEditingRaceId] = useState(null);

  const f = (k,v) => setForm(p => ({ ...p, [k]:v }));
  const resetForm = () => {
    setForm({
      name:"", raceDate:"", distanceKm:"", verticalGainM:"",
      technicalityIndex:"5",
      nightExposurePercent:"0", altitudeMaxM:"500", altitudeStartM:"0",
      checkpointCount:"5",
      avgTempCelsius:"25", maxTempCelsius:"30",
      humidityPercent:"65", windExposure:"moderate", status:"target",
      weatherCity:"",
      raceOrg:"",
      eventId:"", editionId:"", raceId:"", _snapshot:null,
      cpFoodAvailability:"full", hasDropBag:false, dropBags:[],
      totalCutoffHrs:"", startTime:"08:00", perCpCutoffs:[],
    });
    setEditingRaceId(null);
    setFormMode(null);
    setPickerMode("picker");
  };

  function loadRaceToForm(race) {
    const s = race.structure ?? {};
    const e = race.environment ?? {};
    let dateStr = "";
    if (race.raceDate) {
      try {
        const d = race.raceDate.toDate ? race.raceDate.toDate() : new Date(race.raceDate);
        dateStr = d.toISOString().split("T")[0];
      } catch {}
    }
    const dropBags = s.dropBags?.length
      ? s.dropBags
      : (s.dropBagCpKm ? [{ id: "1", kmMark: String(s.dropBagCpKm), label: "Drop Bag 1" }] : []);

    setForm({
      name:                 race.name ?? "",
      raceDate:             dateStr,
      distanceKm:           String(s.distanceKm ?? ""),
      verticalGainM:        String(s.verticalGainM ?? ""),
      technicalityIndex:    String(s.technicalityIndex ?? "5"),
      nightExposurePercent: String(s.nightExposurePercent ?? "0"),
      altitudeMaxM:         String(s.altitudeMaxM  ?? "500"),
      altitudeStartM:       String(s.altitudeStartM ?? "0"),
      totalCutoffHrs:       String(race.totalCutoffHrs ?? ""),
      startTime:            race.startTime ?? "08:00",
      perCpCutoffs:         s.perCpCutoffs ?? [],
      // isMultiDay is derived by engine — not stored in form state
      checkpointCount:      String(s.checkpointCount ?? "5"),
      avgTempCelsius:       String(e.avgTempCelsius ?? "25"),
      maxTempCelsius:       String(e.maxTempCelsius ?? "30"),
      humidityPercent:      String(e.humidityPercent ?? "65"),
      windExposure:         e.windExposure ?? "moderate",
      weatherCity: race.eventId
        ? (race._snapshot?.location ?? race.environment?.weatherCity ?? "")
        : (race.environment?.weatherCity ?? ""),
      raceOrg:              race.raceOrg ?? "",
      status:               race.status ?? "target",
      cpFoodAvailability:   s.cpFoodAvailability ?? "full",
      hasDropBag:           s.dropBags?.length > 0 || !!s.dropBagCpKm,
      dropBags,
      // D3-S2: restore registry FK fields if present
      eventId:   race.eventId   ?? "",
      editionId: race.editionId ?? "",
      raceId:    race.raceId    ?? "",
      _snapshot: race._snapshot ?? null,
    });
    setEditingRaceId(race.id);
    setActiveRaceId(race.id);
    setError(null);
    // Restore envFeatures from saved race data so engine computes correctly
    if (race.environment?.envFeatures) {
      setEnvFeatures(race.environment.envFeatures);
      // Build synthetic snapshot from race.environment so RSI CALC displays immediately
      setSavedSnapshot({
        envFeatures: race.environment.envFeatures,
        weatherData: race.environment.weatherData ?? null,
        fetchedAt:   race.updatedAt ?? null,
      });
    }
    if (race.environment?.weatherData) {
      setEnvWeatherData(race.environment.weatherData);
    }
    window.scrollTo(0, 0);
  }

  useEffect(() => {
    if (!uid) return;
    getRaces(uid).then(r => {
      setRaces(r);
      // Active race = first non-terminal
      const upcoming = r.find(x => !TERMINAL_STATUSES.includes(x.status));
      if (upcoming) setActiveRaceId(upcoming.id);
    }).catch(console.error);
    getAthleteProfile(uid).then(p => {
      if (p?._features) setAthlFeat(p._features);
      if (p) setRawProfile(p);
    }).catch(() => {});
    getRecentWeeklySignals(uid, 1).then(w => { if (w[0]?._features) setWeekFeat(w[0]._features); }).catch(() => {});
    getRaceHistory(uid).then(h => setRaceHistory(h)).catch(() => {});
  }, [uid]);

  useEffect(() => {
    if (!uid || !activeRaceId) return;
    getEnvironmentSnapshot(uid, activeRaceId)
      .then(snap => {
        if (snap) {
          setSavedSnapshot(snap);
          if (snap.envFeatures && !envFeatures) setEnvFeatures(snap.envFeatures);
          if (snap.weatherData && !envWeatherData) setEnvWeatherData(snap.weatherData);
        } else {
          // No Firestore snapshot — try to build from race.environment directly
          const race = races.find(r => r.id === activeRaceId);
          if (race?.environment?.envFeatures) {
            const syntheticSnap = {
              envFeatures:  race.environment.envFeatures,
              weatherData:  race.environment.weatherData ?? null,
              fetchedAt:    race.updatedAt ?? null,
            };
            setSavedSnapshot(syntheticSnap);
            if (!envFeatures) setEnvFeatures(race.environment.envFeatures);
          }
        }
      })
      .catch(() => {});
  }, [uid, activeRaceId, races]);

  useEffect(() => {
    if (!form.distanceKm) { setLiveRSI(null); setLivePred(null); return; }

    const structure = {
      distanceKm:           toNum(form.distanceKm),
      verticalGainM:        toNum(form.verticalGainM),
      technicalityIndex:    toNum(form.technicalityIndex),
      totalCutoffHrs:       form.totalCutoffHrs ? toNum(form.totalCutoffHrs) : null,
      startTime:            form.startTime || "08:00",
      startDate:            form.raceDate  || null,
      nightExposurePercent: toNum(form.nightExposurePercent),
      altitudeMaxM:         toNum(form.altitudeMaxM),
      altitudeStartM:       toNum(form.altitudeStartM),
      isMultiDay:           deriveIsMultiDay(form.startTime, form.totalCutoffHrs ? toNum(form.totalCutoffHrs) : null),
      checkpointCount:      toNum(form.checkpointCount),
      perCpCutoffs:         form.perCpCutoffs ?? [],
    };
    const environment = {
      avgTempCelsius:  toNum(form.avgTempCelsius),
      maxTempCelsius:  toNum(form.maxTempCelsius),
      humidityPercent: toNum(form.humidityPercent),
      windExposure:    form.windExposure,
    };
    const rsi = computeRSI(structure, environment);
    setLiveRSI(rsi);

    if (athlFeat && weekFeat) {
      const pred = computePrediction(athlFeat, weekFeat, {
        ...rsi,
        _distanceKm:   toNum(form.distanceKm),
        _verticalGainM: toNum(form.verticalGainM),
      }, envFeatures ?? {});
      setLivePred(pred);

      if (form.distanceKm) {
        const athleteInput = {
          weight:              rawProfile?.physiology?.weight ?? 65,
          gutProfile:          rawProfile?.gutProfile ?? {},
          raceHistory,
          ultraCount:          rawProfile?.experience?.ultraCount ?? 0,
          fuelingFrequencyMin: weekFeat.avgFuelingFrequencyMin ?? 45,
        };
        const raceInput = {
          distanceKm:           toNum(form.distanceKm),
          verticalGainM:        toNum(form.verticalGainM),
          expectedFinishHrs:    null,
          checkpointCount:      toNum(form.checkpointCount) || 5,
          maxTempCelsius:       toNum(form.maxTempCelsius),
          humidityPercent:      toNum(form.humidityPercent),
          cpFoodAvailability:   form.cpFoodAvailability,
        };
        const plan = computeFuelingPlan(athleteInput, raceInput);
        setLiveFueling(plan);

        const carryRaceData = {
          distanceKm:         toNum(form.distanceKm),
          checkpointCount:    toNum(form.checkpointCount) || 5,
          cpFoodAvailability: form.cpFoodAvailability,
          hasDropBag:         form.hasDropBag ?? false,
          dropBagCpKm:        form.dropBagCpKm ? toNum(form.dropBagCpKm) : null,
          estimatedFinishHrs: plan.estimatedFinishHrs,
        };
        setLiveCarry(computeCarriedFoodList(plan, carryRaceData, rawProfile?.gutProfile ?? {}, pred));
      }
    }
  }, [form, athlFeat, weekFeat, envFeatures, rawProfile, raceHistory]);

  const handleEnvFeatures = useCallback((ef, rawWeatherData, cityName) => {
    setEnvFeatures(ef);
    if (rawWeatherData) setEnvWeatherData(rawWeatherData);

    if (rawWeatherData) {
      const temp    = rawWeatherData.tempCelsius ?? 25;
      // tempMaxCelsius = daytime high, tempMinCelsius = overnight low (estimated from daily range)
      const tempMax = rawWeatherData.tempMaxCelsius ?? Math.round((temp + 5) * 10) / 10;
      const tempAvg = rawWeatherData.tempMinCelsius ?? Math.round((temp - 2) * 10) / 10;

      setForm(prev => ({
        ...prev,
        avgTempCelsius:  String(tempAvg),
        maxTempCelsius:  String(tempMax),
        humidityPercent: String(rawWeatherData.humidityPercent ?? prev.humidityPercent),
        // windExposure NOT overridden — it's race terrain characteristic, not weather
        ...(cityName ? { weatherCity: cityName } : {}),
      }));
    }
  }, []);

  async function doSaveRace() {
    if (!form.name || !form.distanceKm) { setError(t.errors.enterDistance); return; }
    setSaving(true); setError(null);
    try {
      const racePayload = {
        name:     form.name,
        raceDate: form.raceDate ? new Date(form.raceDate) : new Date(),
        status:   form.status,
        raceOrg:  form.raceOrg ?? "",
        isCustom: !form.eventId,
        // D3-S2: registry FK fields (only if present)
        ...(form.eventId   ? { eventId:   form.eventId }   : {}),
        ...(form.editionId ? { editionId: form.editionId } : {}),
        ...(form.raceId    ? { raceId:    form.raceId }    : {}),
        ...(form._snapshot ? { _snapshot: form._snapshot } : {}),
        structure: {
          distanceKm:           toNum(form.distanceKm),
          verticalGainM:        toNum(form.verticalGainM),
          technicalityIndex:    toNum(form.technicalityIndex),
          nightExposurePercent: toNum(form.nightExposurePercent),
          altitudeMaxM:         toNum(form.altitudeMaxM),
          altitudeStartM:       toNum(form.altitudeStartM),
          isMultiDay:           deriveIsMultiDay(form.startTime, form.totalCutoffHrs ? toNum(form.totalCutoffHrs) : null),
          checkpointCount:      toNum(form.checkpointCount),
          cpFoodAvailability:   form.cpFoodAvailability,
          hasDropBag:           form.dropBags.length > 0,
          dropBags:             form.dropBags,
          perCpCutoffs:         form.perCpCutoffs ?? [],
        },
        totalCutoffHrs: form.totalCutoffHrs ? toNum(form.totalCutoffHrs) : null,
        startTime:      form.startTime || "08:00",
        environment: {
          // Manual / auto-filled fields (fallback for engine)
          avgTempCelsius:  toNum(form.avgTempCelsius),
          maxTempCelsius:  toNum(form.maxTempCelsius),
          humidityPercent: toNum(form.humidityPercent),
          windExposure:    form.windExposure,
          weatherCity:     form.weatherCity ?? "",
          // Full envFeatures from weather fetch — engine uses these when available
          ...(envFeatures  ? { envFeatures }  : {}),
          ...(envWeatherData ? { weatherData: envWeatherData } : {}),
        },
      };

      let raceId;
      if (editingRaceId) {
        await updateRace(uid, editingRaceId, racePayload);
        raceId = editingRaceId;
      } else {
        const result = await addRace(uid, racePayload);
        raceId = result.id;
      }

      // Save env snapshot — use envWeatherData if available, else savedSnapshot.weatherData
      const weatherToSave = envWeatherData ?? savedSnapshot?.weatherData ?? null;
      if (raceId && envFeatures && weatherToSave) {
        await saveEnvironmentSnapshot(uid, raceId, weatherToSave, envFeatures);
      }
      // Always update active race and synthetic snapshot
      if (raceId) {
        setActiveRaceId(raceId);
        if (envFeatures) {
          setSavedSnapshot({
            envFeatures,
            weatherData: weatherToSave,
            cityName:    form.weatherCity || "",
            fetchedAt:   new Date(),
          });
        }
      }

      const fresh = await getRaces(uid);
      setRaces(fresh);
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
        if (editingRaceId) {
          setFormMode(null);
          setEditingRaceId(null);
        } else {
          setMode("rsi");
          resetForm();
        }
      }, 1000);
    } catch (e) {
      console.error(e);
      setError(t.errors.saveFailed + ": " + e.message);
    } finally { setSaving(false); }
  }

  async function doDeleteRace(raceId) {
    try {
      await deleteRace(uid, raceId);
      const fresh = await getRaces(uid);
      setRaces(fresh);
      if (editingRaceId === raceId) { resetForm(); }
      if (activeRaceId === raceId) setActiveRaceId(null);
    } catch (e) { console.error(e); }
  }

  async function refreshRaces() {
    try {
      const fresh = await getRaces(uid);
      setRaces(fresh);
      await getRaceHistory(uid).then(h => setRaceHistory(h));
    } catch (e) { console.error(e); }
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={S.page}>
      {/* Tabs */}
      <div style={S.tabs}>
        {[["races", t.race.myRaces], ["rsi", t.race.rsiCalc], ["predict", t.race.prediction], ["checklist", t.race.checklist ?? "CHECKLIST"]].map(([id, label]) => (
          <button key={id}
            style={{ ...S.tab, borderBottomColor:mode===id?"#00C896":"transparent", color:mode===id?"#00C896":"#7FA898" }}
            onClick={() => {
                setMode(id);
                setError(null);
                // Reload env snapshot when entering RSI tab
                if (id === "rsi" && uid && activeRaceId) {
                  getEnvironmentSnapshot(uid, activeRaceId)
                    .then(snap => { if (snap) setSavedSnapshot(snap); })
                    .catch(() => {});
                }
              }}>
            {label}
          </button>
        ))}
      </div>

      <ErrorBanner message={error}/>

      {/* ── RSI CALC ── */}
      {mode === "rsi" && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} style={{ paddingBottom:32 }}>

          {/* Race list picker — hiện registered races, fallback to all non-terminal */}
          {(() => {
            const pickable = races.filter(r => !TERMINAL_STATUSES.includes(r.status));
            if (pickable.length === 0) return (
              <div style={{ textAlign:"center", padding:"40px 0" }}>
                <div style={{ fontSize:12, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.1em", marginBottom:16 }}>
                  {t.race.selectRaceFirst ?? "No active races. Add a race first."}
                </div>
                <button onClick={() => setMode("races")} style={{
                  padding:"8px 20px", background:"rgba(0,200,150,0.08)",
                  border:"1px solid rgba(0,200,150,0.3)", borderRadius:7,
                  color:"#00C896", fontSize:12, fontFamily:"monospace",
                  letterSpacing:"0.1em", cursor:"pointer",
                }}>← {t.race.myRaces}</button>
              </div>
            );
            // If >1 race and none selected yet, show compact picker
            if (pickable.length > 1 && !activeRaceId) return (
              <div style={{ marginBottom:12 }}>
                <div style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.1em", marginBottom:8 }}>
                  {t.race.selectRace ?? "SELECT RACE"}
                </div>
                {pickable.map(r => {
                  const rsi = r._rsi?.raceSeverityIndex ?? 0;
                  const col = rsi >= 80?"#E05555":rsi >= 60?"#EF9F27":rsi >= 40?"#F7C940":"#00C896";
                  return (
                    <button key={r.id} onClick={() => { loadRaceToForm(r); }}
                      style={{ width:"100%", padding:"10px 14px", marginBottom:6, textAlign:"left",
                        background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:8, cursor:"pointer",
                        display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                      <div>
                        <div style={{ fontSize:13, color:"#E8F2EE", fontFamily:"monospace", marginBottom:2 }}>{r.name}</div>
                        <div style={{ fontSize:11, color:"#7FA898", fontFamily:"monospace" }}>
                          {r.structure?.distanceKm}km · {r.totalCutoffHrs ? r.totalCutoffHrs+"h COT" : ""}
                        </div>
                      </div>
                      <div style={{ fontSize:22, fontFamily:"'DM Serif Display',serif", color:col }}>{rsi}</div>
                    </button>
                  );
                })}
              </div>
            );
            // Auto-select if only 1 race, or if already selected
            const resolvedId = activeRaceId ?? pickable[0]?.id;
            if (!activeRaceId && pickable.length === 1) {
              // Trigger load on first render — use effect pattern via inline call
              setTimeout(() => loadRaceToForm(pickable[0]), 0);
            }
          })()}

          {activeRaceId && (() => {
            const activeRace = races.find(r => r.id === activeRaceId);
            if (!activeRace) return null;
            const s = activeRace.structure ?? {};
            const rsiScore = activeRace._rsi?.raceSeverityIndex ?? liveRSI?.raceSeverityIndex;
            const rsiCol = rsiScore >= 80 ? "#E05555" : rsiScore >= 60 ? "#EF9F27" : rsiScore >= 40 ? "#F7C940" : "#00C896";
            const cutoffLabel = activeRace._rsi?.cutoffStructureAuto ?? liveRSI?.cutoffStructureAuto;
            const cutoffStyle = {
              relaxed: { color:"#00C896", border:"1px solid rgba(0,200,150,0.3)", background:"rgba(0,200,150,0.08)" },
              moderate:{ color:"#F7C940", border:"1px solid rgba(247,201,64,0.3)", background:"rgba(247,201,64,0.08)" },
              strict:  { color:"#EF9F27", border:"1px solid rgba(239,159,39,0.3)", background:"rgba(239,159,39,0.08)" },
              extreme: { color:"#E05555", border:"1px solid rgba(224,85,85,0.3)",  background:"rgba(224,85,85,0.08)"  },
            }[cutoffLabel] ?? {};

            let raceDateStr = "";
            try {
              const d = activeRace.raceDate?.toDate ? activeRace.raceDate.toDate() : new Date(activeRace.raceDate);
              raceDateStr = d.toLocaleDateString(undefined, { day:"2-digit", month:"short", year:"numeric" });
            } catch {}

            return <>
              {/* Race info card — READ ONLY */}
              <div style={{ background:"#1A2030", border:"1px solid rgba(0,200,150,0.2)", borderRadius:10, padding:"16px", marginBottom:16 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:12 }}>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:17, color:"#E8F2EE", fontFamily:"monospace", fontWeight:700, marginBottom:4 }}>{activeRace.name}</div>
                    <div style={{ fontSize:12, color:"#7FA898", fontFamily:"monospace", marginBottom:6 }}>
                      {raceDateStr && <span style={{ marginRight:10 }}>📅 {raceDateStr}</span>}
                      <span style={{ marginRight:10 }}>🏔 {s.distanceKm}km · {s.verticalGainM}m D+</span>
                    </div>
                    <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                      {activeRace.totalCutoffHrs && (
                        <span style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace",
                          background:"#1E2535", border:"1px solid #2D3A4F", padding:"2px 7px", borderRadius:4 }}>
                          ⏱ {activeRace.totalCutoffHrs}h COT
                        </span>
                      )}
                      {activeRace.startTime && (
                        <span style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace",
                          background:"#1E2535", border:"1px solid #2D3A4F", padding:"2px 7px", borderRadius:4 }}>
                          🕗 {activeRace.startTime}
                        </span>
                      )}
                      {s.checkpointCount && (
                        <span style={{ fontSize:11, color:"#A0BEB6", fontFamily:"monospace",
                          background:"#1E2535", border:"1px solid #2D3A4F", padding:"2px 7px", borderRadius:4 }}>
                          📍 {s.checkpointCount} CPs
                        </span>
                      )}
                      {cutoffLabel && (
                        <span style={{ fontSize:11, fontFamily:"monospace", padding:"2px 7px", borderRadius:4, ...cutoffStyle }}>
                          {cutoffLabel.toUpperCase()}
                        </span>
                      )}
                      {s.dropBags?.length > 0 && (
                        <span style={{ fontSize:11, color:"#8B6FD4", fontFamily:"monospace",
                          background:"rgba(139,111,212,0.08)", border:"1px solid rgba(139,111,212,0.3)", padding:"2px 7px", borderRadius:4 }}>
                          📦 {s.dropBags.length} DROP BAG{s.dropBags.length>1?"S":""}
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ textAlign:"right", flexShrink:0, marginLeft:12 }}>
                    <div style={{ fontSize:32, fontFamily:"'DM Serif Display',serif", color:rsiCol, lineHeight:1 }}>
                      {rsiScore ?? "—"}
                    </div>
                    <div style={{ fontSize:9, color:rsiCol, fontFamily:"monospace", letterSpacing:"0.1em", opacity:0.8 }}>RSI</div>
                  </div>
                </div>

                <div style={{ display:"flex", gap:6 }}>
                  <button onClick={() => {
                    loadRaceToForm(activeRace);
                    setTimeout(() => setMode("predict"), 80);
                  }} style={{
                    flex:1, padding:"7px 0", background:"rgba(0,200,150,0.08)",
                    border:"1px solid rgba(0,200,150,0.3)", borderRadius:6,
                    color:"#00C896", fontSize:11, fontFamily:"monospace",
                    letterSpacing:"0.1em", cursor:"pointer",
                  }}>→ {t.race.prediction}</button>
                  <button onClick={() => { loadRaceToForm(activeRace); setFormMode("edit"); setMode("races"); }} style={{
                    padding:"7px 14px", background:"transparent",
                    border:"1px solid #2D3A4F", borderRadius:6,
                    color:"#7FA898", fontSize:11, fontFamily:"monospace",
                    letterSpacing:"0.1em", cursor:"pointer",
                  }}>✎ {t.race.editRace}</button>
                </div>
                {/* Change race link — shown when multiple active races exist */}
                {races.filter(r => !TERMINAL_STATUSES.includes(r.status)).length > 1 && (
                  <button onClick={() => setActiveRaceId(null)} style={{
                    width:"100%", marginTop:8, padding:"5px 0",
                    background:"transparent", border:"none",
                    color:"#4A5E72", fontSize:10, fontFamily:"monospace",
                    letterSpacing:"0.08em", cursor:"pointer", textDecoration:"underline",
                  }}>
                    ↩ {t.race.changeRace ?? "CHANGE RACE"}
                  </button>
                )}
              </div>

              {/* RSI gauge */}
              <div style={{ background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:10, padding:"14px", marginBottom:16 }}>
                <SectionLabel>{t.race.rsiTitle}</SectionLabel>
                {liveRSI ? <>
                  <RSIGauge rsi={liveRSI}/>
                  <ScoreBar label={t.race.rsiTerrain}    value={liveRSI.terrainTechnicalityIndex}           color="#6C7EF0"/>
                  <ScoreBar label={t.race.rsiThermal}    value={liveRSI.thermalStressIndex}                 color="#EF9F27"/>
                  <ScoreBar label={t.race.rsiAltitude}   value={liveRSI.altitudeStressIndex}                color="#8B6FD4"/>
                  <ScoreBar label={t.race.rsiCutoff}     value={liveRSI.cutoffPressureIndex}                color="#E05555"/>
                  <ScoreBar label={t.race.rsiNight}      value={Math.round(liveRSI.nightExposureRatio*100)} color="#4A5A9E"/>
                  <ScoreBar label={t.race.rsiCheckpoint} value={liveRSI.checkpointComplexityIndex}          color="#2A8A7E"/>
                </> : (
                  <div style={{ height:74, display:"flex", alignItems:"center", justifyContent:"center" }}>
                    <span style={{ fontSize:12, color:"#4A5E72", letterSpacing:"0.1em", fontFamily:"monospace" }}>{t.race.enterData}</span>
                  </div>
                )}
              </div>

              {/* ── Option A: Read-only env snapshot instead of WeatherPanel fetch ── */}
              {savedSnapshot?.envFeatures ? (
                <EnvSnapshotReadOnly
                  snapshot={savedSnapshot}
                  onEditClick={() => { loadRaceToForm(activeRace); setFormMode("edit"); setMode("races"); }}
                />
              ) : (
                // No snapshot yet — nudge user to edit race to fetch weather
                <div style={{ background:"rgba(0,0,0,0.15)", border:"1px dashed #2D3A4F",
                  borderRadius:8, padding:"12px 14px", marginBottom:14, textAlign:"center" }}>
                  <div style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.07em", marginBottom:8 }}>
                    {t.race.noEnvSnapshot ?? "No weather data for this race."}
                  </div>
                  <button onClick={() => { loadRaceToForm(activeRace); setFormMode("edit"); setMode("races"); }} style={{
                    padding:"6px 14px", background:"rgba(0,200,150,0.06)",
                    border:"1px solid rgba(0,200,150,0.3)", borderRadius:6,
                    color:"#00C896", fontSize:11, fontFamily:"monospace",
                    letterSpacing:"0.1em", cursor:"pointer",
                  }}>✎ {t.race.editToAddWeather ?? "EDIT RACE TO ADD WEATHER"}</button>
                </div>
              )}
            </>;
          })()}
        </motion.div>
      )}

      {/* ── MY RACES ── */}
      {mode === "races" && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} style={{ paddingBottom:32 }}>

          {formMode === "new" && (
            <motion.div initial={{ opacity:0, y:-8 }} animate={{ opacity:1, y:0 }}
              style={{ background:"#1A2030", border:"1px solid rgba(0,200,150,0.2)", borderRadius:10, padding:"16px", marginBottom:14 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
                <SectionLabel style={{ marginBottom:0 }}>
                  {pickerMode === "picker" ? (t.race.addRace ?? "ADD RACE") : t.race.newRace}
                </SectionLabel>
                <button onClick={resetForm} style={{ background:"none", border:"none", color:"#4A5E72", fontSize:18, cursor:"pointer" }}>✕</button>
              </div>

              {pickerMode === "picker" ? (
                // 3-step registry picker
                <RacePickerForm
                  t={t} S={S}
                  onPicked={(picked) => {
                    // Merge picked registry fields into form
                    setForm(prev => ({
                      ...prev,
                      name:           picked.name,
                      distanceKm:     picked.distanceKm     ?? prev.distanceKm,
                      verticalGainM:  picked.verticalGainM  ?? prev.verticalGainM,
                      totalCutoffHrs: picked.totalCutoffHrs ?? prev.totalCutoffHrs,
                      startTime:      picked.startTime      ?? prev.startTime,
                      raceDate:       picked.raceDate        ?? prev.raceDate,
                      raceOrg:        picked.raceOrg        ?? prev.raceOrg,
                      weatherCity:    picked.weatherCity    ?? prev.weatherCity,
                      eventId:        picked.eventId  ?? "",
                      editionId:      picked.editionId ?? "",
                      raceId:         picked.raceId    ?? "",
                      _snapshot:      picked._snapshot ?? null,
                    }));
                    setPickerMode("custom");  // show full form after picking
                  }}
                  onCustom={() => setPickerMode("custom")}
                />
              ) : (
                // Full form (registry-pre-filled or pure custom)
                <>
                  {/* Race meta row — category + difficulty + CHANGE button */}
                  {form.eventId && (
                    <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:10,
                      padding:"6px 10px", background:"rgba(0,0,0,0.15)",
                      border:"1px solid #2D3A4F", borderRadius:6 }}>
                      <div style={{ display:"flex", gap:5, flex:1, flexWrap:"wrap" }}>
                        {form._snapshot?.raceCategory && (
                          <span style={{ fontSize:10, color:"#6C7EF0", fontFamily:"monospace",
                            background:"rgba(108,126,240,0.08)", border:"1px solid rgba(108,126,240,0.25)",
                            padding:"2px 7px", borderRadius:3, letterSpacing:"0.1em" }}>
                            {form._snapshot.raceCategory}
                          </span>
                        )}
                        {form._snapshot?.difficultyTier && (() => {
                          const dc = { B:"#00C896", A:"#F7C940", S:"#EF9F27", SS:"#E05555" }[form._snapshot.difficultyTier] ?? "#7FA898";
                          return (
                            <span style={{ fontSize:10, color:dc, fontFamily:"monospace",
                              background:`${dc}10`, border:`1px solid ${dc}40`,
                              padding:"2px 7px", borderRadius:3, letterSpacing:"0.1em" }}>
                              TIER {form._snapshot.difficultyTier}
                            </span>
                          );
                        })()}
                        {form._snapshot?.runningStones && (
                          <span style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace",
                            padding:"2px 7px", borderRadius:3, letterSpacing:"0.08em" }}>
                            ◈ {form._snapshot.runningStones} pts
                          </span>
                        )}
                      </div>
                      {/* Qualification badges row */}
                      {form._snapshot?.qualifications && (
                        <QualificationBadges qualifications={form._snapshot.qualifications} size="md"/>
                      )}
                      <button onClick={() => {
                        setForm(prev => ({ ...prev, eventId:"", editionId:"", raceId:"", _snapshot:null }));
                        setPickerMode("picker");
                      }} style={{ background:"none", border:"none",
                        color:"#4A5E72", fontSize:10, fontFamily:"monospace",
                        cursor:"pointer", letterSpacing:"0.07em", whiteSpace:"nowrap" }}>
                        ↩ {t.race.changePick ?? "CHANGE"}
                      </button>
                    </div>
                  )}
                  <RaceForm form={form} f={f} t={t} S={S} liveRSI={liveRSI} envFeatures={envFeatures}
                    handleEnvFeatures={handleEnvFeatures} savedSnapshot={savedSnapshot}
                    isRegistryRace={!!form.eventId}
                    autoWeatherCity={form.weatherCity || form._snapshot?.startLocation || ""}/>
                  <SaveButton onClick={doSaveRace} disabled={!form.name||!form.distanceKm}
                    saving={saving} saved={saved}
                    label={t.race.saveAndRSI ?? "SAVE & VIEW RSI"}
                    savedLabel={t.race.saved ?? "SAVED ✓"}/>
                </>
              )}
            </motion.div>
          )}

          {formMode === "edit" && (
            <motion.div initial={{ opacity:0, y:-8 }} animate={{ opacity:1, y:0 }}
              style={{ background:"#1A2030", border:"1px solid rgba(139,111,212,0.25)", borderRadius:10, padding:"16px", marginBottom:14 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
                <SectionLabel style={{ marginBottom:0 }}>{t.race.editRace} · {form.name}</SectionLabel>
                <button onClick={resetForm} style={{ background:"none", border:"none", color:"#4A5E72", fontSize:18, cursor:"pointer" }}>✕</button>
              </div>
              <RaceForm form={form} f={f} t={t} S={S} liveRSI={liveRSI} envFeatures={envFeatures}
                handleEnvFeatures={handleEnvFeatures} savedSnapshot={savedSnapshot}
                isRegistryRace={!!form.eventId}
                autoWeatherCity={form.weatherCity || form._snapshot?.startLocation || ""}/>
              <SaveButton onClick={doSaveRace} disabled={!form.name||!form.distanceKm}
                saving={saving} saved={saved}
                label={t.race.updateRace ?? "UPDATE RACE"}
                savedLabel={t.race.updated ?? "UPDATED ✓"}/>
            </motion.div>
          )}

          {!formMode && (
            <button onClick={() => { resetForm(); setFormMode("new"); setPickerMode("picker"); }} style={{
              width:"100%", padding:"11px 0", marginBottom:14,
              background:"rgba(0,200,150,0.06)", border:"1px dashed rgba(0,200,150,0.3)",
              borderRadius:8, color:"#00C896", fontSize:12,
              fontFamily:"monospace", letterSpacing:"0.12em", cursor:"pointer",
            }}>+ {t.race.newRace}</button>
          )}

          {races.length === 0 ? <p style={S.empty}>{t.race.noRaces}</p> : races.map((race, i) => {
            const rsi = race._rsi?.raceSeverityIndex ?? 0;
            const col = rsi >= 80?"#E05555":rsi >= 60?"#EF9F27":rsi >= 40?"#F7C940":"#00C896";
            const sevLabel = rsi >= 80 ? t.race.sevExtreme : rsi >= 60 ? t.race.sevSevere : rsi >= 40 ? t.race.sevModerate : t.race.sevManageable;

            let dateLabel = t.race.raceCardNoDt;
            if (race.raceDate) {
              try {
                const d = race.raceDate.toDate ? race.raceDate.toDate() : new Date(race.raceDate);
                dateLabel = t.race.raceCardDate(d.toLocaleDateString(undefined, { day:"2-digit", month:"short", year:"numeric" }));
              } catch {}
            }

            const distKm  = race.structure?.distanceKm  ?? "—";
            const vertM   = race.structure?.verticalGainM != null ? race.structure.verticalGainM : "—";

            // Extended status colors — now includes cancelled / dnf / dns
            const statusCol = {
              target:    "#6C7EF0",
              registered:"#00C896",
              completed: "#7FA898",
              cancelled: "#E05555",
              dnf:       "#EF9F27",
              dns:       "#4A5E72",
            }[race.status] ?? "#7FA898";

            return (
              <motion.div key={race.id} style={{ ...S.raceCard }}
                initial={{ opacity:0,y:6 }} animate={{ opacity:1,y:0 }} transition={{ delay:i*0.05 }}
                whileHover={{ borderColor:"rgba(0,200,150,0.2)" }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:6 }}>
                  <div style={{ flex:1, marginRight:12 }}>
                    <div style={{ fontSize:14, color:"#C8DED8", fontFamily:"monospace", marginBottom:2 }}>{race.name}</div>
                    <div style={{ fontSize:11, color:"#4A5E72", letterSpacing:"0.06em", fontFamily:"monospace", marginBottom:5 }}>
                      {dateLabel}
                    </div>
                    <div style={{ fontSize:12, color:"#7FA898", letterSpacing:"0.04em", fontFamily:"monospace" }}>
                      {distKm}km · {vertM}m D+
                      {race.totalCutoffHrs ? ` · ${race.totalCutoffHrs}h COT` : ""}
                    </div>
                  </div>
                  <div style={{ textAlign:"right", flexShrink:0 }}>
                    <div style={{ fontSize:26, fontFamily:"'DM Serif Display',serif", color:col, lineHeight:1 }}>{rsi}</div>
                    <div style={{ fontSize:9, color:col, letterSpacing:"0.1em", fontFamily:"monospace", opacity:0.8 }}>{sevLabel}</div>
                  </div>
                </div>
                <div style={{ display:"flex", gap:5, flexWrap:"wrap", marginTop:4 }}>
                  {race.status && (
                    <span style={{ fontSize:11, color:statusCol, border:`1px solid ${statusCol}40`, background:`${statusCol}10`, padding:"2px 6px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.06em" }}>
                      {race.status.toUpperCase()}
                    </span>
                  )}
                  {race._rsi?.thermalStressIndex > 50 && (
                    <span style={{ fontSize:11, color:"#EF9F27", border:"1px solid rgba(239,159,39,0.3)", background:"rgba(239,159,39,0.08)", padding:"2px 6px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.06em" }}>HEAT</span>
                  )}
                  {race.structure?.nightExposurePercent > 20 && (
                    <span style={{ fontSize:11, color:"#8B6FD4", border:"1px solid rgba(139,111,212,0.3)", background:"rgba(139,111,212,0.08)", padding:"2px 6px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.06em" }}>NIGHT</span>
                  )}
                  {deriveIsMultiDay(race.startTime, race.totalCutoffHrs) && (
                    <span style={{ fontSize:11, color:"#6C7EF0", border:"1px solid rgba(108,126,240,0.3)", background:"rgba(108,126,240,0.08)", padding:"2px 6px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.06em" }}>MULTI-NIGHT</span>
                  )}
                  {race._rsi?.cutoffStructureAuto && (
                    <span style={{ fontSize:11, fontFamily:"monospace", letterSpacing:"0.06em", padding:"2px 6px", borderRadius:3,
                      ...({ relaxed:{color:"#00C896",border:"1px solid rgba(0,200,150,0.3)",background:"rgba(0,200,150,0.08)"},
                           moderate:{color:"#F7C940",border:"1px solid rgba(247,201,64,0.3)",background:"rgba(247,201,64,0.08)"},
                           strict:{color:"#EF9F27",border:"1px solid rgba(239,159,39,0.3)",background:"rgba(239,159,39,0.08)"},
                           extreme:{color:"#E05555",border:"1px solid rgba(224,85,85,0.3)",background:"rgba(224,85,85,0.08)"},
                      }[race._rsi.cutoffStructureAuto] ?? {}),
                    }}>{race._rsi.cutoffStructureAuto.toUpperCase()}</span>
                  )}
                </div>

                {/* ── Stale data warning (D3-S2) ── */}
                <StaleFlagsBanner race={race} uid={uid} onRecomputed={refreshRaces}/>

                {/* ── Qualification badges ── */}
                <QualificationBadges qualifications={race._snapshot?.qualifications ?? race.qualifications}/>

                {/* ── Race action buttons ── */}
                {!TERMINAL_STATUSES.includes(race.status) ? (
                  <div style={{ display:"flex", flexDirection:"column", gap:6, marginTop:10 }}>
                    {/* Row 1: RSI + Prediction */}
                    <div style={{ display:"flex", gap:6 }}>
                      <button onClick={() => {
                        loadRaceToForm(race); setFormMode(null); setMode("rsi");
                      }} style={{
                        flex:1, padding:"8px 0", background:"rgba(108,126,240,0.08)",
                        border:"1px solid rgba(108,126,240,0.25)", borderRadius:6,
                        color:"#6C7EF0", fontSize:11, fontFamily:"monospace",
                        letterSpacing:"0.1em", cursor:"pointer",
                      }}>RSI</button>
                      <button onClick={() => {
                        loadRaceToForm(race); setFormMode(null);
                        setTimeout(() => setMode("predict"), 80);
                      }} style={{
                        flex:1.5, padding:"8px 0", background:"rgba(0,200,150,0.08)",
                        border:"1px solid rgba(0,200,150,0.25)", borderRadius:6,
                        color:"#00C896", fontSize:11, fontFamily:"monospace",
                        letterSpacing:"0.1em", cursor:"pointer",
                      }}>→ {t.race.prediction}</button>
                    </div>
                    {/* Row 2: Edit + Delete + Cancel */}
                    <div style={{ display:"flex", gap:6 }}>
                      <button onClick={() => { loadRaceToForm(race); setFormMode("edit"); }} style={{
                        flex:1, padding:"7px 0", background:"transparent",
                        border:"1px solid #2D3A4F", borderRadius:6,
                        color:"#7FA898", fontSize:11, fontFamily:"monospace",
                        letterSpacing:"0.08em", cursor:"pointer",
                      }}>✎ {t.race.editBtn ?? "EDIT"}</button>
                      <button onClick={e => {
                        e.stopPropagation();
                        const msg = t.race?.deleteConfirm ?? `Xóa "${race.name}"? Không thể hoàn tác.`;
                        if (window.confirm(msg)) doDeleteRace(race.id);
                      }} style={{
                        flex:1, padding:"7px 0", background:"transparent",
                        border:"1px solid rgba(224,85,85,0.25)", borderRadius:6,
                        color:"#E05555", fontSize:11, fontFamily:"monospace",
                        letterSpacing:"0.06em", cursor:"pointer",
                      }}>🗑 {t.race.deleteBtn ?? "DELETE"}</button>
                    </div>
                  </div>
                ) : (
                  /* Terminal: Edit + Delete only */
                  <div style={{ display:"flex", gap:6, marginTop:10 }}>
                    <button onClick={() => { loadRaceToForm(race); setFormMode("edit"); }} style={{
                      flex:1, padding:"7px 0", background:"transparent",
                      border:"1px solid #2D3A4F", borderRadius:6,
                      color:"#7FA898", fontSize:11, fontFamily:"monospace",
                      letterSpacing:"0.08em", cursor:"pointer",
                    }}>✎ {t.race.editBtn ?? "EDIT"}</button>
                    <button onClick={e => {
                      e.stopPropagation();
                      const msg = t.race?.deleteConfirm ?? `Xóa "${race.name}"? Không thể hoàn tác.`;
                      if (window.confirm(msg)) doDeleteRace(race.id);
                    }} style={{
                      flex:1, padding:"7px 0", background:"transparent",
                      border:"1px solid rgba(224,85,85,0.25)", borderRadius:6,
                      color:"#E05555", fontSize:11, fontFamily:"monospace",
                      letterSpacing:"0.06em", cursor:"pointer",
                    }}>🗑 {t.race.deleteBtn ?? "DELETE"}</button>
                  </div>
                )}

                {/* ── Post-Race Action Panel (Sprint B1) ── */}
                <RaceActionPanel
                  race={race}
                  uid={uid}
                  onStatusChanged={refreshRaces}
                />

                {/* ── Post-Race Outcome Checklist (Sprint B2) ── */}
                {["completed", "dnf", "dns"].includes(race.status) && (
                <RaceOutcomePanel race={race} uid={uid} t={{ ...t, lang }} onSaved={refreshRaces} />
                )}
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* ── PREDICTION ── */}
      {mode === "predict" && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} style={{ paddingBottom:32 }}>
          {(() => {
            if (!athlFeat) return <p style={S.empty}>{t.race.noProfile}</p>;
            if (!weekFeat) return <p style={S.empty}>{t.race.noTraining}</p>;
            if (!liveRSI) {
              // Try to auto-load from activeRace
              if (activeRaceId) {
                const ar = races.find(r => r.id === activeRaceId);
                if (ar) setTimeout(() => loadRaceToForm(ar), 0);
                return <p style={S.empty}>{t.race.computing ?? "Computing..."}</p>;
              }
              return <p style={S.empty}>{t.race.noRSI}</p>;
            }
            return <>
              <ProbDisplay pred={livePred}/>

              {envFeatures && (
                <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }}
                  style={{ background:"#1A2030", border:"1px solid rgba(239,159,39,0.2)", borderRadius:9, padding:"12px 14px", marginBottom:12 }}>
                  <SectionLabel variant="group" style={{ marginBottom:8 }}>{t.race.envSignalsActive}</SectionLabel>
                  <ScoreBar label={t.race.heatStressLoad} value={envFeatures.heatStressLoad}  color="#EF9F27"/>
                  <ScoreBar label={t.race.humidityLoad}   value={envFeatures.humidityLoad}    color="#6C7EF0"/>
                  <div style={{ display:"flex", justifyContent:"space-between", marginTop:6 }}>
                    <span style={{ fontSize:12, color:"#7FA898", fontFamily:"monospace", letterSpacing:"0.06em" }}>
                      {t.race.hydrationConf(envFeatures.hydrationDemandMultiplier, envFeatures.thermalRiskBand.toUpperCase())}
                    </span>
                    <span style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace" }}>
                      {t.race.envConf(envFeatures.environmentalConfidence)}
                    </span>
                  </div>
                </motion.div>
              )}

              <FuelingPanel plan={liveFueling}/>
              <CarryPanel   carry={liveCarry}/>

              <div style={{ background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:10, padding:"14px", marginTop:12 }}>
                <SectionLabel variant="group">{t.race.athleteSigs}</SectionLabel>
                <ScoreBar label={t.race.predAdaptation} value={athlFeat.adaptationCapacityScore}              color="#00C896"/>
                <ScoreBar label={t.race.predFatigue}    value={athlFeat.fatigueTolerance}                     color="#6C7EF0"/>
                <ScoreBar label={t.race.predExpFactor}  value={Math.round(athlFeat.experienceWeightFactor*100)} color="#8B6FD4"/>
                <ScoreBar label={t.race.predInjury}     value={athlFeat.injuryRiskSensitivity}                color="#EF9F27"/>
                <SectionLabel variant="group">{t.race.trainingSigs}</SectionLabel>
                <ScoreBar label={t.race.predReadiness}  value={weekFeat.overallWeeklyReadiness}               color="#00C896"/>
                <ScoreBar label={t.race.predLongRun}    value={weekFeat.longRunReadinessScore}                color="#6C7EF0"/>
                <ScoreBar label={t.race.predVertStress} value={weekFeat.verticalStressIndex}                  color="#EF9F27"/>
                <SectionLabel variant="group">{t.race.raceSeverity}</SectionLabel>
                <ScoreBar label={t.race.predRSI}        value={liveRSI.raceSeverityIndex}  color="#E05555"/>
                <ScoreBar label={t.race.predThermal}    value={liveRSI.thermalStressIndex} color="#EF9F27"/>
              </div>
              <p style={{ textAlign:"center", fontSize:12, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.06em", marginTop:12 }}>
                {t.race.predVersion} · {livePred?.confidenceScore}% confidence
                {envFeatures && ` · ${t.race.envActive}`}
              </p>
            </>;
          })()}
        </motion.div>
      )}

      {/* ── CHECKLIST ── */}
      {mode === "checklist" && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} style={{ paddingBottom:32 }}>
          <ChecklistPage uid={uid} activeRaceId={activeRaceId} races={races} />
        </motion.div>
      )}
    </div>
  );
} 

// ── Styles ─────────────────────────────────────────────────────────────────────
const S = {
  page:    { padding:"14px 16px 0" },
  tabs:    { display:"flex", borderBottom:"1px solid #1E2D42", marginBottom:16 },
  tab:     { flex:1, padding:"10px 0", background:"none", border:"none", borderBottom:"2px solid", fontSize:13, letterSpacing:"0.12em", cursor:"pointer", fontFamily:"monospace", fontWeight:700, transition:"all 0.15s" },
  lbl:     { fontSize:12, letterSpacing:"0.1em", color:"#A0BEB6", fontFamily:"monospace", fontWeight:600 },
  inp:     { width:"100%", background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:7, color:"#E8F2EE", fontSize:14, padding:"10px 12px", outline:"none", fontFamily:"monospace", boxSizing:"border-box" },
  grid2:   { display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:12 },
  raceCard:{ background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:9, padding:"14px 16px", marginBottom:8 },
  predCard:{ background:"#1E2535", border:"1px solid rgba(0,200,150,0.15)", borderRadius:10, padding:16, marginBottom:12 },
  empty:   { fontSize:13, color:"#7FA898", fontFamily:"monospace", textAlign:"center", padding:"32px 0", letterSpacing:"0.04em" },
  fetchBtn:{ padding:"10px 14px", background:"rgba(0,200,150,0.08)", border:"1px solid rgba(0,200,150,0.3)", borderRadius:7, color:"#00C896", fontSize:12, letterSpacing:"0.1em", fontFamily:"monospace", fontWeight:700, cursor:"pointer", whiteSpace:"nowrap" },
};