import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLang } from "../lib/i18n";
import { addRace, getRaces, updateRace, deleteRace, saveRaceFuelingOutcome, getRaceHistory, updateRaceStatus, cancelRace, markRaceDNF, markRaceDNS, setRaceOutcome, loadRaceWithCheckpoints, buildRaceEngineInput } from "../lib/db/userRaceDb.js";
import { computeRSI, classifyCutoffStructure, normalizeFirestoreCheckpoints } from "../lib/engines/raceEngine";
import { getAthleteProfile } from "../lib/db/profileDb";
import { getRecentWeeklySignals } from "../lib/db/trainingDb";
import { saveEnvironmentSnapshot, getEnvironmentSnapshot } from "../lib/db/environmentDb";
import { computePrediction } from "../lib/engines/predictionEngine";
import { computeEnvFeatures, parseOpenWeatherCurrent, parseOpenWeatherForecast } from "../lib/engines/environmentEngine";
import { computeFuelingPlan, computeCarriedFoodList, buildFuelingRaceData } from "../lib/engines/fuelingEngine";
import { toNum } from "../lib/utils";
import { getRaceEventsPublic as getRaceEvents, getRaceEditions, getEditionRaces, getRegistryRace, loadEnrichedGearItems } from "../lib/db/raceRegistryDb.js";
import { getQualBadges } from "../lib/engines/qualificationSystems.js";
import SectionLabel from "../components/ui/SectionLabel";
import ScoreBar     from "../components/ui/ScoreBar";
import ErrorBanner  from "../components/ui/ErrorBanner";
import SaveButton   from "../components/ui/SaveButton";
import { Button, EmptyState, PageHeader, TabBar, ZCard } from "../components/ui";
import RaceOutcomePanel from "../components/RaceOutcomePanel";
import ChecklistPage    from "./ChecklistPage";
import { recomputeRaceCampaign } from "../lib/flows/raceCampaignFlow";
import { calculatePrepLeadDays, deriveRaceCampaignLifecycle, getRacePlanningStatus, orderPreRaceCampaigns, resolvePlanningRace, resolvePrimaryRace } from "../lib/domain/raceCampaign";
import { acknowledgeRaceUpdate } from "../lib/db/raceCampaignDb";
import { getRaceFocus, setRaceFocus } from "../lib/db/raceFocusDb";
import { reconcileActivePlanRaceContext } from "../lib/flows/racePlanContinuityFlow";
import { reconcileRaceOutcomes } from "../lib/flows/raceOutcomeFlow";
import { getActivitiesForDisplay } from "../lib/db/integrationDb";
import { db } from "../firebase";
import { assessOfflineRaceBundle, buildOfflineRaceBundle } from "../lib/offline/raceBundle";
import { deleteOfflineRaceBundle, listOfflineRaceBundles, saveOfflineRaceBundle } from "../lib/offline/raceBundleDb";
import { listLocalRaceDayCheckinCorrections, listLocalRaceDayCheckins } from "../lib/offline/raceBundleDb";
import { correctRaceDayCheckin, recordRaceDayCheckin, syncRaceDayCheckins } from "../lib/offline/raceDayCheckinSync";
import { buildCheckpointScenario } from "../lib/engines/raceDayExecutionEngine";
import { rankRaceEntries } from "../lib/engines/raceEntryIntelligenceEngine";
import { deriveRaceLogistics, filterRaceLogistics } from "../lib/engines/raceLogisticsEngine";

// Cloud Function URL — same region as askCoach
const WEATHER_FN = "https://asia-southeast1-zenx-ultra.cloudfunctions.net/getWeather";

// Format cutoff hours -> "46h 45m" or "46h"
function fmtCutoff(hrs) {
  if (!hrs) return "—";
  const h = Math.floor(hrs);
  const m = Math.round((hrs - h) * 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatPredictionEvidence(item) {
  return String(item)
    .replace(/^profile_/, "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, c => c.toUpperCase());
}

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
const TERMINAL_STATUSES = ["finished", "completed", "cancelled", "dnf", "dns"];

function raceCardStatusPriority(status) {
  return status === "registered" ? 0 : status === "target" ? 1 : 2;
}

function raceCardDateValue(race) {
  try {
    const d = race.raceDate?.toDate ? race.raceDate.toDate() : new Date(race.raceDate ?? 0);
    const ms = d.getTime();
    return Number.isFinite(ms) ? ms : 0;
  } catch {
    return 0;
  }
}

function sortRaceCards(races, focusRaceId = null) {
  const active = orderPreRaceCampaigns(races, { focusRaceId });
  const activeIds = new Set(active.map(race => race.id));
  const inactive = races.filter(race => !activeIds.has(race.id)).sort((a, b) => {
    const sp = raceCardStatusPriority(a.status) - raceCardStatusPriority(b.status);
    if (sp !== 0) return sp;
    return raceCardDateValue(a) - raceCardDateValue(b);
  });
  return [...active, ...inactive];
}

function getPrimaryRace(races, focusRaceId = null) {
  return resolvePrimaryRace(races, new Date(), focusRaceId) ?? sortRaceCards(races, focusRaceId).find(r => !TERMINAL_STATUSES.includes(r.status));
}

function getRacePriorityMeta({ race, isPlanningRace = false, isFocusRace = false, planningSource = "none", lang = "en" } = {}) {
  const commitment = getRacePlanningStatus(race);
  const isTerminal = TERMINAL_STATUSES.includes(race?.status);
  if (!race || isTerminal) {
    return {
      label: lang === "vi" ? "HẬU RACE" : "POST RACE",
      detail: lang === "vi" ? "Không còn dùng để kéo Coach hiện tại" : "No longer drives current Coach planning",
      color: "var(--z-dim)",
    };
  }
  if (commitment === "registered") {
    return isPlanningRace
      ? {
        label: lang === "vi" ? "ƯU TIÊN TẬP LUYỆN" : "TRAINING PRIORITY",
        detail: lang === "vi"
          ? "Registered race gần nhất — Coach và Training Plan dùng race này"
          : "Nearest registered race — Coach and Training Plan use this race",
        color: "var(--z-accent)",
      }
      : {
        label: lang === "vi" ? "ĐÃ ĐĂNG KÝ" : "REGISTERED NEXT",
        detail: lang === "vi"
          ? "Đã đăng ký, được xếp trước các Target race"
          : "Registered race, ranked before Target races",
        color: "var(--z-accent)",
      };
  }
  if (commitment === "target") {
    if (isFocusRace || planningSource === "user_confirmed_target") {
      return {
        label: lang === "vi" ? "TARGET ĐÃ CHỌN" : "CONFIRMED TARGET",
        detail: lang === "vi"
          ? "User đã chọn làm focus tạm thời cho Coach"
          : "User-confirmed temporary Coach focus",
        color: "var(--z-indigo)",
      };
    }
    return isPlanningRace
      ? {
        label: lang === "vi" ? "TARGET GỢI Ý" : "SUGGESTED TARGET",
        detail: lang === "vi"
          ? "Chưa có Registered race — cần xác nhận nếu dùng để lên plan"
          : "No Registered race yet — confirm before using it for planning",
        color: "var(--z-amber)",
      }
      : {
        label: "TARGET",
        detail: lang === "vi" ? "Ý định tham gia, chưa đăng ký" : "Intent only, not registered",
        color: "var(--z-indigo)",
      };
  }
  if (commitment === "cancelled") {
    return {
      label: lang === "vi" ? "ĐÃ HỦY" : "CANCELLED",
      detail: lang === "vi" ? "Không dùng để lên plan mới" : "Not used for new planning",
      color: "var(--z-red)",
    };
  }
  return {
    label: String(commitment ?? "race").toUpperCase(),
    detail: "",
    color: "var(--z-muted)",
  };
}

// ── RSI Gauge ──────────────────────────────────────────────────────────────────
function RSIGauge({ rsi }) {
  const score = rsi?.raceSeverityIndex ?? 0;
  const color = score >= 80 ? "var(--z-red)" : score >= 60 ? "var(--z-amber)" : score >= 40 ? "var(--z-yellow)" : "var(--z-accent)";
  const label = score >= 80 ? "EXTREME" : score >= 60 ? "SEVERE" : score >= 40 ? "MODERATE" : "MANAGEABLE";
  const R = 54, CX = 64, CY = 64;
  const angle = (score / 100) * 180 - 180;
  const rad   = (angle * Math.PI) / 180;
  const x     = CX + R * Math.cos(rad);
  const y     = CY + R * Math.sin(rad);
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", margin:"8px 0 12px" }}>
      <svg width="128" height="74" viewBox="0 0 128 74">
        <path d="M 10 64 A 54 54 0 0 1 118 64" fill="none" stroke="var(--z-border-muted)" strokeWidth="6" strokeLinecap="round"/>
        <motion.path d={`M 10 64 A 54 54 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`}
          fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
          initial={{ pathLength:0 }} animate={{ pathLength:1 }}
          transition={{ duration:1.2, ease:[0.16,1,0.3,1] }}/>
        <circle cx={x} cy={y} r="4" fill={color}/>
        <text x="64" y="52" textAnchor="middle" fill="var(--z-t1)" fontSize="22" fontFamily="var(--z-font-serif)">{score}</text>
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
    low: "var(--z-accent)", moderate: "var(--z-yellow)", high: "var(--z-amber)", extreme: "var(--z-red)"
  };

  return (
    <div style={{ background:"var(--z-card)", border:"1px solid var(--z-border-muted)", borderRadius:10, padding:"14px", marginBottom:14 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
        <SectionLabel style={{ marginBottom:0 }}>{t.race.envIntel}</SectionLabel>
        {envFeat && (
          <span style={{ fontSize:11, color:bandColor[envFeat.thermalRiskBand], border:`1px solid color-mix(in srgb, ${bandColor[envFeat.thermalRiskBand]} 25%, transparent)`, padding:"2px 7px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.1em" }}>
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
        <div style={{ fontSize:12, color:"var(--z-red)", fontFamily:"monospace", marginBottom:8, padding:"6px 10px", background:"rgba(var(--z-red-rgb), 0.08)", borderRadius:5 }}>
          ⚠ {error}
        </div>
      )}

      {/* Mode badge — context-aware based on daysUntil */}
      {mode && !loading && (
        <div style={{ fontSize:11, fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:8,
          color: mode === "forecast" ? "var(--z-accent)" : daysUntil === null || Math.abs(daysUntil) <= 1 ? "var(--z-muted)" : "var(--z-amber)"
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
                [t.race.temp,      `${weather.tempCelsius}°C`,            "var(--z-t1)"],
                [t.race.feelsLike, `${envFeat.apparentTempCelsius}°C`,    weather.tempCelsius > 28 ? "var(--z-amber)" : "var(--z-muted)"],
                ["HUMIDITY",       `${weather.humidityPercent}%`,          weather.humidityPercent > 75 ? "var(--z-amber)" : "var(--z-muted)"],
                ["WIND",           `${weather.windSpeedKph}kph`,           "var(--z-muted)"],
              ].map(([lbl, val, col]) => (
                <div key={lbl} style={{ flex:1, background:"rgba(var(--z-bg-rgb), 0.2)", borderRadius:6, padding:"8px 6px", textAlign:"center" }}>
                  <div style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:3 }}>{lbl}</div>
                  <div style={{ fontSize:16, color:col, fontFamily:"var(--z-font-serif)" }}>{val}</div>
                </div>
              ))}
            </div>

            {/* Env scores */}
            <ScoreBar label={t.race.heatStressLoad} value={envFeat.heatStressLoad}  color="var(--z-amber)"/>
            <ScoreBar label={t.race.humidityLoad}   value={envFeat.humidityLoad}    color="var(--z-indigo)"/>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
              <span style={{ fontSize:12, color:"var(--z-label)", fontFamily:"monospace", letterSpacing:"0.06em" }}>{t.race.hydrationDemand}</span>
              <span style={{ fontSize:13, color:"var(--z-accent)", fontFamily:"monospace", fontWeight:600 }}>×{envFeat.hydrationDemandMultiplier}</span>
            </div>
            <div style={{ display:"flex", justifyContent:"space-between" }}>
              <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.06em" }}>{t.race.dataConfidence}</span>
              <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace" }}>{envFeat.environmentalConfidence}%</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* First time hint */}
      {!envFeat && !loading && (
        <p style={{ fontSize:12, color:"var(--z-dim)", fontFamily:"monospace", textAlign:"center", margin:"4px 0 0", letterSpacing:"0.06em" }}>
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

  const bandColor = { low:"var(--z-accent)", moderate:"var(--z-yellow)", high:"var(--z-amber)", extreme:"var(--z-red)" };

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
    <div style={{ background:"var(--z-card)", border:"1px solid var(--z-border-muted)", borderRadius:10, padding:"14px", marginBottom:14 }}>
      {/* Header row */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
        <div>
          <SectionLabel style={{ marginBottom:0 }}>{t.race.envIntel}</SectionLabel>
          {city && (
            <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.06em", marginTop:2 }}>
              📍 {city}
            </div>
          )}
        </div>
        <div style={{ display:"flex", gap:6, alignItems:"center" }}>
          {envFeat && (
            <span style={{ fontSize:11, color:bandColor[envFeat.thermalRiskBand],
              border:`1px solid color-mix(in srgb, ${bandColor[envFeat.thermalRiskBand]} 25%, transparent)`,
              padding:"2px 7px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.1em" }}>
              {envFeat.thermalRiskBand.toUpperCase()}
            </span>
          )}
          <button onClick={fetchWeather} disabled={loading || !city} style={{
            padding:"4px 10px", background:"rgba(var(--z-accent-rgb), 0.06)",
            border:"1px solid rgba(var(--z-accent-rgb), 0.25)", borderRadius:5,
            color: loading ? "var(--z-dim)" : "var(--z-accent)", fontSize:10,
            fontFamily:"monospace", letterSpacing:"0.08em", cursor: loading ? "wait" : "pointer",
          }}>
            {loading ? "..." : "↻ REFRESH"}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div style={{ fontSize:11, color:"var(--z-red)", fontFamily:"monospace", marginBottom:8,
          padding:"6px 10px", background:"rgba(var(--z-red-rgb), 0.08)", borderRadius:5 }}>
          ⚠ {error}
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !envFeat && (
        <div style={{ textAlign:"center", padding:"20px 0",
          fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.08em" }}>
          {t.race.fetching ?? "FETCHING..."}
        </div>
      )}

      {/* Weather data */}
      <AnimatePresence>
        {envFeat && weather && (
          <motion.div initial={{ opacity:0, y:4 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}>
            {/* Mode + fetch time */}
            <div style={{ fontSize:10, fontFamily:"monospace", letterSpacing:"0.07em", marginBottom:8,
              color: mode === "forecast" ? "var(--z-accent)" : "var(--z-muted)" }}>
              {mode === "forecast"
                ? `↑ FORECAST${daysUntil != null ? ` · ${daysUntil} ${t.race.daysUntil ?? "days away"}` : ""}`
                : `↑ CURRENT WEATHER`}
              {fetchedStr && (
                <span style={{ color:"var(--z-dim)", marginLeft:8 }}>· {fetchedStr}</span>
              )}
            </div>

            {/* Temp tiles */}
            <div style={{ display:"flex", gap:6, marginBottom:10 }}>
              {[
                [t.race.temp,      `${weather.tempCelsius}°C`,           "var(--z-t1)"],
                [t.race.feelsLike, `${envFeat.apparentTempCelsius}°C`,   weather.tempCelsius > 28 ? "var(--z-amber)" : "var(--z-muted)"],
                ["HUMIDITY",       `${weather.humidityPercent}%`,         weather.humidityPercent > 75 ? "var(--z-amber)" : "var(--z-muted)"],
                ["WIND",           `${weather.windSpeedKph}kph`,          "var(--z-muted)"],
              ].map(([lbl, val, col]) => (
                <div key={lbl} style={{ flex:1, background:"rgba(var(--z-bg-rgb), 0.2)", borderRadius:6, padding:"8px 6px", textAlign:"center" }}>
                  <div style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:3 }}>{lbl}</div>
                  <div style={{ fontSize:16, color:col, fontFamily:"var(--z-font-serif)" }}>{val}</div>
                </div>
              ))}
            </div>

            <ScoreBar label={t.race.heatStressLoad} value={envFeat.heatStressLoad}  color="var(--z-amber)"/>
            <ScoreBar label={t.race.humidityLoad}   value={envFeat.humidityLoad}    color="var(--z-indigo)"/>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
              <span style={{ fontSize:12, color:"var(--z-label)", fontFamily:"monospace", letterSpacing:"0.06em" }}>{t.race.hydrationDemand}</span>
              <span style={{ fontSize:13, color:"var(--z-accent)", fontFamily:"monospace", fontWeight:600 }}>×{envFeat.hydrationDemandMultiplier}</span>
            </div>
            <div style={{ display:"flex", justifyContent:"space-between" }}>
              <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.06em" }}>{t.race.dataConfidence}</span>
              <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace" }}>{envFeat.environmentalConfidence}%</span>
            </div>

            {/* Refresh nudge — show if fetched > 7 days ago or not yet forecast-range */}
            {mode !== "forecast" && daysUntil != null && daysUntil > 7 && (
              <div style={{ marginTop:8, fontSize:10, color:"var(--z-amber)", fontFamily:"monospace",
                letterSpacing:"0.06em", textAlign:"center" }}>
                ⚠ {t.race.refreshNearRaceDay ?? "Refresh closer to race day for accurate forecast"}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* No city available */}
      {!city && !loading && (
        <p style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", textAlign:"center",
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
    low: "var(--z-accent)", moderate: "var(--z-yellow)", high: "var(--z-amber)", extreme: "var(--z-red)"
  };
  const bc = bandColor[ef.thermalRiskBand] ?? "var(--z-muted)";

  // Format snapshot date
  let snapDateStr = "";
  try {
    const ts = snapshot.fetchedAt?.toDate ? snapshot.fetchedAt.toDate()
      : snapshot.fetchedAt ? new Date(snapshot.fetchedAt) : null;
    if (ts) snapDateStr = ts.toLocaleDateString(undefined, { day:"2-digit", month:"short" });
  } catch {}

  return (
    <motion.div initial={{ opacity:0, y:4 }} animate={{ opacity:1, y:0 }}
      style={{ background:"var(--z-card)", border:`1px solid color-mix(in srgb, ${bc} 15%, transparent)`, borderRadius:10, padding:"14px", marginBottom:14 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
        <SectionLabel style={{ marginBottom:0 }}>{t.race.thermalEnv}</SectionLabel>
        <div style={{ display:"flex", gap:6, alignItems:"center" }}>
          {snapDateStr && (
            <span style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace" }}>
              {snapDateStr}
            </span>
          )}
          <span style={{ fontSize:11, color:bc, border:`1px solid color-mix(in srgb, ${bc} 25%, transparent)`, padding:"2px 7px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.1em" }}>
            {ef.thermalRiskBand.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Weather tiles */}
      {w && (
        <div style={{ display:"flex", gap:6, marginBottom:10 }}>
          {[
            [t.race.temp,      `${w.tempCelsius}°C`,           "var(--z-t1)"],
            [t.race.feelsLike, `${ef.apparentTempCelsius}°C`,  w.tempCelsius > 28 ? "var(--z-amber)" : "var(--z-muted)"],
            ["HUMIDITY",       `${w.humidityPercent}%`,         w.humidityPercent > 75 ? "var(--z-amber)" : "var(--z-muted)"],
            ["WIND",           `${w.windSpeedKph}kph`,          "var(--z-muted)"],
          ].map(([lbl, val, col]) => (
            <div key={lbl} style={{ flex:1, background:"rgba(var(--z-bg-rgb), 0.2)", borderRadius:6, padding:"8px 6px", textAlign:"center" }}>
              <div style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:3 }}>{lbl}</div>
              <div style={{ fontSize:15, color:col, fontFamily:"var(--z-font-serif)" }}>{val}</div>
            </div>
          ))}
        </div>
      )}

      <ScoreBar label={t.race.heatStressLoad} value={ef.heatStressLoad}  color="var(--z-amber)"/>
      <ScoreBar label={t.race.humidityLoad}   value={ef.humidityLoad}    color="var(--z-indigo)"/>

      <div style={{ display:"flex", justifyContent:"space-between", marginTop:8, alignItems:"center" }}>
        <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.06em" }}>
          ×{ef.hydrationDemandMultiplier} {t.race.hydrationDemand}
        </span>
        {onEditClick && (
          <button onClick={onEditClick} style={{
            fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.08em",
            background:"transparent", border:"1px solid var(--z-border-muted)", borderRadius:4,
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
    calibration,
    status, missingEvidence = [], estimatedFinishRangeHrs,
  } = pred;

  const col    = p >= 70 ? "var(--z-accent)" : p >= 50 ? "var(--z-amber)" : "var(--z-red)";
  const sigCol = { none:"var(--z-accent)", watch:"var(--z-yellow)", warning:"var(--z-amber)", critical:"var(--z-red)" }[riskEscalationSignal] ?? "var(--z-muted)";
  const profileMissing = missingEvidence.filter(item => String(item).startsWith("profile_"));

  function fmtHrs(h) {
    if (h == null) return "—";
    const hh = Math.floor(h);
    const mm = Math.round((h - hh) * 60);
    return mm > 0 ? `${hh}h ${mm}m` : `${hh}h`;
  }

  const marginCol = cutoffSafetyMargin == null ? "var(--z-dim)"
    : cutoffSafetyMargin > 5  ? "var(--z-accent)"
    : cutoffSafetyMargin > 2  ? "var(--z-yellow)"
    : cutoffSafetyMargin > 0  ? "var(--z-amber)"
    : "var(--z-red)";

  return (
    <motion.div style={S.predCard} initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}>
      {status && status !== "active" && (
        <div style={{ marginBottom:10, padding:"8px 10px", border:"1px solid rgba(var(--z-amber-rgb), 0.25)", borderRadius:6, color:"var(--z-amber)", fontSize:11, fontFamily:"monospace" }}>
          {status.toUpperCase().replaceAll("_", " ")} · {missingEvidence.join(" · ").replaceAll("_", " ")}
        </div>
      )}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
        <SectionLabel style={{ marginBottom:0 }}>{t.race.finishProb}</SectionLabel>
        <span style={{ fontSize:11, letterSpacing:"0.1em", color:sigCol, border:`1px solid color-mix(in srgb, ${sigCol} 25%, transparent)`, padding:"2px 7px", borderRadius:3, fontFamily:"monospace" }}>
          {riskEscalationSignal.toUpperCase()}
        </span>
      </div>
      <div style={{ display:"flex", alignItems:"baseline", gap:10, marginBottom:10 }}>
        <span style={{ fontSize:44, fontFamily:"var(--z-font-serif)", color:col, lineHeight:1 }}>{p}%</span>
        <span style={{ fontSize:13, color:"var(--z-muted)", fontFamily:"monospace", letterSpacing:"0.06em" }}>{finishProbabilityBand.replace("_"," ").toUpperCase()}</span>
      </div>
      <div style={{ height:4, background:"var(--z-border-muted)", borderRadius:2, marginBottom:14, overflow:"hidden" }}>
        <motion.div style={{ height:"100%", borderRadius:2, background:col }} initial={{ width:0 }} animate={{ width:`${p}%` }} transition={{ duration:1 }}/>
      </div>

      <div style={{
        marginBottom:12, padding:"6px 8px", borderRadius:5,
        border:"1px solid var(--z-border-muted)", background:"rgba(var(--z-bg-rgb), 0.16)",
        color: calibration?.status === "applied" ? "var(--z-accent)" : "var(--z-dim)",
        fontSize:10, fontFamily:"monospace", letterSpacing:"0.06em",
      }}>
        {calibration?.status === "applied"
          ? `${t.race.calibrationApplied ?? "PERSONALIZED"} · ${Math.max(calibration.probabilitySamples ?? 0, calibration.finishTimeSamples ?? 0)} ${t.race.calibrationRaces ?? "RACES"} · ${calibration.probabilitySource === "distance_band" || calibration.finishTimeSource === "distance_band" ? (t.race.calibrationBand ?? "DISTANCE BAND") : (t.race.calibrationGlobal ?? "GLOBAL")}`
          : (t.race.calibrationCollecting ?? "BASE MODEL · CALIBRATION COLLECTING")}
      </div>

      {profileMissing.length > 0 && (
        <div style={{ marginBottom:12, padding:"8px 9px", borderRadius:6, border:"1px solid rgba(var(--z-amber-rgb), 0.24)", background:"rgba(var(--z-amber-rgb), 0.06)" }}>
          <div style={{ fontSize:10, color:"var(--z-amber)", fontFamily:"monospace", letterSpacing:"0.1em", marginBottom:5 }}>
            PROFILE CONFIDENCE GUARD
          </div>
          <div style={{ display:"flex", flexWrap:"wrap", gap:5 }}>
            {profileMissing.slice(0, 4).map(item => (
              <span key={item} style={{ fontSize:10.5, color:"var(--z-muted)", border:"1px solid var(--z-border-muted)", padding:"2px 6px", borderRadius:3, fontFamily:"monospace" }}>
                {formatPredictionEvidence(item)}
              </span>
            ))}
          </div>
        </div>
      )}

      {estimatedFinishHrs && (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:6, marginBottom:12,
          background:"rgba(var(--z-bg-rgb), 0.2)", borderRadius:7, padding:"8px 6px" }}>
          {[
            [t.race.estFinishTime, estimatedFinishRangeHrs?.length === 2 ? `${fmtHrs(estimatedFinishRangeHrs[0])}–${fmtHrs(estimatedFinishRangeHrs[1])}` : fmtHrs(estimatedFinishHrs), "var(--z-t1)"],
            [t.race.cutoffBuffer,  cutoffSafetyMargin != null ? fmtHrs(cutoffSafetyMargin) : "—", marginCol],
            [t.race.paceRequired,  estimatedPaceMinPerKm ? `${estimatedPaceMinPerKm}'/km` : "—", "var(--z-muted)"],
          ].map(([lbl, val, c]) => (
            <div key={lbl} style={{ textAlign:"center" }}>
              <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.07em", marginBottom:3 }}>{lbl}</div>
              <div style={{ fontSize:14, color:c, fontFamily:"var(--z-font-serif)" }}>{val}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display:"flex", marginBottom:12 }}>
        {[
          [t.race.currentFatigue, fatigueTrajectoryCurrent, fatigueTrajectoryCurrent > 70 ? "var(--z-amber)" : "var(--z-muted)"],
          [t.race.raceDayProj,    fatigueTrajectoryRaceDay, fatigueTrajectoryRaceDay  > 80 ? "var(--z-red)" : fatigueTrajectoryCurrent > 60 ? "var(--z-amber)" : "var(--z-muted)"],
          [t.race.confidence,     confidenceScore + "%",    "var(--z-muted)"],
        ].map(([label, val, c]) => (
          <div key={label} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:3, borderRight:label!==t.race.confidence?"1px solid var(--z-border-muted)":"none" }}>
            <span style={{ fontSize:10, color:"var(--z-dim)", letterSpacing:"0.1em", fontFamily:"monospace", textAlign:"center" }}>{label}</span>
            <span style={{ fontSize:20, fontFamily:"var(--z-font-serif)", color:c }}>{val}</span>
          </div>
        ))}
      </div>
      {riskFactors.length > 0 && (
        <div style={{ borderTop:"1px solid var(--z-border-muted)", paddingTop:10 }}>
          <span style={{ fontSize:11, color:"var(--z-muted)", letterSpacing:"0.12em", fontFamily:"monospace", display:"block", marginBottom:6 }}>{t.race.riskFactors}</span>
          <div style={{ display:"flex", flexWrap:"wrap", gap:5 }}>
            {riskFactors.map(rf => (
              <span key={rf} style={{ fontSize:11, color:"var(--z-red)", border:"1px solid rgba(var(--z-red-rgb), 0.3)", padding:"2px 6px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.06em" }}>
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
const CAT_COL  = { gel:"var(--z-indigo)", liquid:"var(--z-accent)", solid:"var(--z-yellow)", hot_food:"var(--z-amber)", supplement:"var(--z-purple)" };
const MEAL_COL = { main:"var(--z-accent)", snack:"var(--z-yellow)", gel_only:"var(--z-indigo)" };

function CarryPanel({ carry }) {
  const { t } = useLang();
  const [tab, setTab] = useState("vest");
  if (!carry) return null;

  const { vest, dropBag, cpStrategy, packingNotes, totalCarriedWeightG, hasDropBag } = carry;

  function ItemList({ items }) {
    if (!items || items.length === 0)
      return <div style={{ fontSize:12, color:"var(--z-dim)", fontFamily:"monospace", padding:"8px 0" }}>—</div>;
    return items.map((item, i) => (
      <div key={i} style={{ display:"flex", alignItems:"flex-start", gap:10,
        padding:"8px 0", borderBottom: i < items.length-1 ? "1px solid var(--z-border)" : "none" }}>
        <span style={{ fontSize:16, minWidth:22 }}>{CAT_ICON[item.category] ?? "📦"}</span>
        <div style={{ flex:1 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <span style={{ fontSize:12, color:"var(--z-t1)", fontFamily:"monospace" }}>{item.nameVi ?? item.name}</span>
            <span style={{ fontSize:13, color: CAT_COL[item.category] ?? "var(--z-t1)",
              fontFamily:"monospace", fontWeight:700, minWidth:28, textAlign:"right" }}>
              ×{item.qty}
            </span>
          </div>
          {item.note && (
            <div style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", marginTop:2, letterSpacing:"0.04em" }}>
              {item.note}
            </div>
          )}
        </div>
      </div>
    ));
  }

  return (
    <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}
      style={{ background:"var(--z-card)", border:"1px solid rgba(var(--z-purple-rgb), 0.2)", borderRadius:10, padding:"14px", marginTop:10 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <SectionLabel style={{ marginBottom:0 }}>{t.carry.title}</SectionLabel>
        <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace" }}>
          ~{(totalCarriedWeightG / 1000).toFixed(1)}kg {t.carry.carried}
        </span>
      </div>

      {packingNotes.length > 0 && (
        <div style={{ marginBottom:10 }}>
          {packingNotes.map((n, i) => (
            <div key={i} style={{
              background: n.type === "warning" ? "rgba(var(--z-amber-rgb), 0.08)" : "rgba(var(--z-indigo-rgb), 0.08)",
              border:`1px solid ${n.type === "warning" ? "rgba(var(--z-amber-rgb), 0.19)" : "rgba(var(--z-indigo-rgb), 0.19)"}`,
              borderRadius:6, padding:"7px 10px", marginBottom:5,
              fontSize:11, color: n.type === "warning" ? "var(--z-amber)" : "var(--z-indigo)",
              fontFamily:"monospace", lineHeight:1.5,
            }}>
              {n.type === "warning" ? "⚠ " : "ℹ "}{n.text}
            </div>
          ))}
        </div>
      )}

      <div style={{ display:"flex", gap:4, marginBottom:12, background:"rgba(var(--z-bg-rgb), 0.2)", padding:3, borderRadius:7 }}>
        {[
          ["vest",    `🎽 ${t.carry.vest}`],
          ...(hasDropBag ? [["dropbag", `📦 ${t.carry.dropBag}`]] : []),
          ["cpplan",  `📍 ${t.carry.cpPlan}`],
        ].map(([id, lbl]) => (
          <button key={id} onClick={() => setTab(id)} style={{
            flex:1, padding:"5px 0", borderRadius:5, border:"none", cursor:"pointer",
            fontSize:11, fontFamily:"monospace", letterSpacing:"0.07em", transition:"all 0.15s",
            background: tab === id ? "var(--z-purple)" : "transparent",
            color:      tab === id ? "#fff"    : "var(--z-muted)",
          }}>{lbl}</button>
        ))}
      </div>

      {tab === "vest" && (
        <div>
          <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.1em", marginBottom:8 }}>
            {t.carry.vestNote}
          </div>
          <ItemList items={vest}/>
        </div>
      )}

      {tab === "dropbag" && (
        <div>
          <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.1em", marginBottom:8 }}>
            {t.carry.dropBagNote} {carry.dropBagCpKm ? `· km ${carry.dropBagCpKm}` : ""}
          </div>
          <ItemList items={dropBag}/>
        </div>
      )}

      {tab === "cpplan" && (
        <div>
          <div style={{ display:"grid", gridTemplateColumns:"44px 48px 1fr auto", gap:4,
            marginBottom:6, paddingBottom:6, borderBottom:"1px solid var(--z-border-muted)" }}>
            {["CP","KM","ACTION","COT"].map(h => (
              <span key={h} style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.1em" }}>{h}</span>
            ))}
          </div>
          {cpStrategy.map((cp, i) => {
            const statusCol = {
              safe:     "var(--z-accent)",
              watch:    "var(--z-yellow)",
              critical: "var(--z-amber)",
              dnf_risk: "var(--z-red)",
            }[cp.cutoffStatus] ?? "var(--z-dim)";

            const hasCot = cp.cotHrsFromStart !== null;

            return (
              <motion.div key={cp.cpLabel}
                initial={{ opacity:0, x:-4 }} animate={{ opacity:1, x:0 }} transition={{ delay:i*0.03 }}
                style={{ display:"grid", gridTemplateColumns:"44px 48px 1fr auto", gap:4,
                  padding:"8px 0", borderBottom: i < cpStrategy.length-1 ? "1px solid var(--z-border)" : "none",
                  alignItems:"start" }}>
                <div>
                  <span style={{ fontSize:12, color: MEAL_COL[cp.mealType], fontFamily:"monospace", fontWeight:700 }}>
                    {cp.cpLabel}
                  </span>
                  {cp.isDropBagCP && (
                    <div style={{ fontSize:9, color:"var(--z-purple)", fontFamily:"monospace" }}>📦</div>
                  )}
                </div>
                <span style={{ fontSize:12, color:"var(--z-muted)", fontFamily:"monospace", paddingTop:1 }}>
                  {cp.kmMark}km
                </span>
                <div>
                  <div style={{ fontSize:11, color: MEAL_COL[cp.mealType], fontFamily:"monospace",
                    letterSpacing:"0.05em", marginBottom:2 }}>
                    {cp.mealType === "main" ? "🍽 MAIN" : cp.mealType === "snack" ? "🥨 SNACK" : "🧃 GEL"}
                    {" "}~{cp.kcalTarget}kcal
                  </div>
                  <div style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", lineHeight:1.4 }}>
                    {cp.action}
                  </div>
                </div>
                <div style={{ textAlign:"right", minWidth:56 }}>
                  {hasCot ? (
                    <>
                      <div style={{ fontSize:11, color:"var(--z-label)", fontFamily:"monospace" }}>
                        {cp.estimatedVnTime ?? "—"}
                        {cp.dayOffset > 0 && (
                          <span style={{ fontSize:9, color:"var(--z-purple)" }}> +{cp.dayOffset}d</span>
                        )}
                      </div>
                      <div style={{ fontSize:10, color: statusCol, fontFamily:"monospace", letterSpacing:"0.05em" }}>
                        {cp.marginHrs !== null
                          ? (cp.marginHrs >= 0 ? `+${cp.marginHrs.toFixed(1)}h` : `${cp.marginHrs.toFixed(1)}h`)
                          : ""}
                      </div>
                    </>
                  ) : (
                    <span style={{ fontSize:10, color:"var(--z-border-muted)", fontFamily:"monospace" }}>—</span>
                  )}
                </div>
              </motion.div>
            );
          })}
          <div style={{ marginTop:8, display:"flex", gap:10, flexWrap:"wrap" }}>
            {[["safe","var(--z-accent)",">2h buffer"],["watch","var(--z-yellow)","0.5-2h"],
              ["critical","var(--z-amber)","<0.5h"],["dnf_risk","var(--z-red)","DNF risk"]].map(([k,c,lbl]) => (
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

  const gutCol = { none:"var(--z-accent)", mild:"var(--z-yellow)", severe:"var(--z-red)" };

  return (
    <div style={{ marginTop:8 }}>
      <button onClick={() => setOpen(p => !p)} style={{
        width:"100%", padding:"7px 0", background:"rgba(var(--z-purple-rgb), 0.06)",
        border:"1px solid rgba(var(--z-purple-rgb), 0.25)", borderRadius:7,
        color:"var(--z-purple)", fontSize:11, fontFamily:"monospace", letterSpacing:"0.1em",
        cursor:"pointer", transition:"all 0.15s",
      }}>
        {open ? `▲ ${t.fueling.hideOutcome}` : `▼ ${t.fueling.logOutcome}`}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }} exit={{ opacity:0, height:0 }}
            style={{ overflow:"hidden", background:"var(--z-card)", border:"1px solid rgba(var(--z-purple-rgb), 0.2)", borderRadius:8, padding:"12px", marginTop:6 }}>
            <div style={{ fontSize:11, color:"var(--z-purple)", fontFamily:"monospace", letterSpacing:"0.1em", marginBottom:10 }}>
              {t.fueling.outcomeTitle}
            </div>

            <div style={{ marginBottom:10 }}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                <span style={{ fontSize:11, color:"var(--z-label)", fontFamily:"monospace", letterSpacing:"0.07em" }}>{t.fueling.actualGelRatio}</span>
                <span style={{ fontSize:12, color:"var(--z-t1)", fontFamily:"monospace" }}>🧃 {form.gelRatioPct}% gel · 🍌 {100-form.gelRatioPct}% real</span>
              </div>
              <input type="range" min={0} max={100} step={5} value={form.gelRatioPct}
                onChange={e=>fo("gelRatioPct",e.target.value)} style={{ width:"100%", accentColor:"var(--z-purple)" }}/>
            </div>

            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:10 }}>
              <div>
                <label style={{ fontSize:11, color:"var(--z-label)", fontFamily:"monospace", letterSpacing:"0.07em", display:"block", marginBottom:4 }}>{t.fueling.gelUnitsUsed}</label>
                <input type="number" inputMode="numeric" value={form.gelUnitsUsed}
                  onChange={e=>fo("gelUnitsUsed",e.target.value)}
                  style={{ width:"100%", background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:6, color:"var(--z-t1)", fontSize:13, padding:"8px 10px", outline:"none", fontFamily:"monospace", boxSizing:"border-box" }}
                  placeholder="6"/>
              </div>
              <div>
                <label style={{ fontSize:11, color:"var(--z-label)", fontFamily:"monospace", letterSpacing:"0.07em", display:"block", marginBottom:4 }}>{t.fueling.gutIssues}</label>
                <select value={form.gutIssues} onChange={e=>fo("gutIssues",e.target.value)}
                  style={{ width:"100%", background:"var(--z-panel)", border:`1px solid color-mix(in srgb, ${gutCol[form.gutIssues]} 25%, transparent)`, borderRadius:6, color:gutCol[form.gutIssues], fontSize:13, padding:"8px 10px", outline:"none", fontFamily:"monospace", boxSizing:"border-box" }}>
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
                  borderColor: form[k] ? "rgba(var(--z-accent-rgb), 0.4)" : "var(--z-border-muted)",
                  color:       form[k] ? "var(--z-accent)" : "var(--z-label)",
                  background:  form[k] ? "rgba(var(--z-accent-rgb), 0.08)" : "transparent",
                }}>{lbl}</button>
              ))}
            </div>

            <textarea value={form.fuelingNotes} onChange={e=>fo("fuelingNotes",e.target.value)}
              placeholder={t.fueling.notesPlaceholder}
              rows={2} style={{ width:"100%", background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:6,
                color:"var(--z-t1)", fontSize:12, padding:"8px 10px", outline:"none", fontFamily:"monospace",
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
function RaceActionPanel({ race, uid, onStatusChanged, onCancelled }) {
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
  const [overrideOpen, setOverrideOpen] = useState(false);

  const status = race.status;
  const past   = isRacePast(race);

  // ── Terminal status badge ──────────────────────────────────────────────────
  const terminalStyle = {
    completed: { color:"var(--z-muted)", border:"1px solid rgba(var(--z-muted-rgb), 0.3)", bg:"rgba(var(--z-muted-rgb), 0.06)", label:"✓ FINISHED" },
    cancelled: { color:"var(--z-red)", border:"1px solid rgba(var(--z-red-rgb), 0.25)", bg:"rgba(var(--z-red-rgb), 0.06)",  label:"✕ CANCELLED" },
    dnf:       { color:"var(--z-amber)", border:"1px solid rgba(var(--z-amber-rgb), 0.3)",  bg:"rgba(var(--z-amber-rgb), 0.06)", label:"◐ DNF" },
    dns:       { color:"var(--z-dim)", border:"1px solid rgba(var(--z-dim-rgb), 0.4)",   bg:"rgba(var(--z-dim-rgb), 0.06)",  label:"— DNS" },
  };

  if (TERMINAL_STATUSES.includes(status)) {
    const ts = terminalStyle[status] ?? terminalStyle.completed;
    return (
      <div style={{ marginTop:10 }}>
        <div style={{ padding:"7px 12px", borderRadius:7, border:ts.border, background:ts.bg,
          fontSize:11, color:ts.color, fontFamily:"monospace", letterSpacing:"0.1em", textAlign:"center" }}>
          {ts.label}
          {status === "cancelled" && race.cancelledReason && (
            <span style={{ color:"var(--z-dim)", marginLeft:8 }}>· {race.cancelledReason.replace(/_/g," ")}</span>
          )}
          {status === "dnf" && race.dnfAtCp && (
            <span style={{ color:"var(--z-dim)", marginLeft:8 }}>· at {race.dnfAtCp}</span>
          )}
        </div>
        {["completed", "dnf", "dns"].includes(status) && (
          <div style={{ marginTop:6 }}>
            {race.outcome?.source === "activity_inference" && (
              <div style={{ fontSize:9, color:"var(--z-indigo)", fontFamily:"monospace", textAlign:"center", marginBottom:5 }}>
                AUTO · {race.outcome.confidence ?? 0}% CONFIDENCE · USER CAN OVERRIDE
              </div>
            )}
            <button disabled={busy} onClick={() => setOverrideOpen(open => !open)} style={{ width:"100%", padding:"6px", background:"transparent", border:"1px solid var(--z-border-muted)", borderRadius:6, color:"var(--z-dim)", fontSize:9, fontFamily:"monospace", letterSpacing:"0.08em", cursor:"pointer" }}>
              {overrideOpen ? "CLOSE" : "CORRECT OUTCOME"}
            </button>
            {overrideOpen && (
              <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:5, marginTop:5 }}>
                {["finished", "dnf", "dns"].map(value => (
                  <button key={value} disabled={busy} onClick={() => doOverride(value)} style={{ padding:"7px 4px", borderRadius:6, border:"1px solid var(--z-border-muted)", background:"var(--z-card)", color:"var(--z-muted)", fontSize:9, fontFamily:"monospace", cursor:"pointer" }}>
                    {value.toUpperCase()}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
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
      if (onCancelled) {
        await onCancelled(race).catch(error => console.warn("[RacePage] plan continuity transition:", error));
      }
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
            background: cancelOpen ? "rgba(var(--z-red-rgb), 0.1)" : "rgba(var(--z-red-rgb), 0.04)",
            border: `1px solid rgba(224,85,85,${cancelOpen ? "0.4" : "0.2"})`,
            borderRadius:7, color:"var(--z-red)", fontSize:11, fontFamily:"monospace",
            letterSpacing:"0.1em", cursor:"pointer", transition:"all 0.15s",
          }}>
          {cancelOpen ? `▲ ${t.race.cancelRace ?? "CANCEL RACE"}` : `✕ ${t.race.cancelRace ?? "CANCEL RACE"}`}
        </button>

        <AnimatePresence>
          {cancelOpen && (
            <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }} exit={{ opacity:0, height:0 }}
              style={{ overflow:"hidden" }}>
              <div style={{ background:"rgba(var(--z-red-rgb), 0.04)", border:"1px solid rgba(var(--z-red-rgb), 0.15)",
                borderTop:"none", borderRadius:"0 0 7px 7px", padding:"12px" }}>
                <div style={{ fontSize:11, color:"var(--z-label)", fontFamily:"monospace", letterSpacing:"0.07em", marginBottom:6 }}>
                  {t.race.cancelReasonLabel ?? "REASON"}
                </div>
                <div style={{ display:"flex", flexDirection:"column", gap:5, marginBottom:10 }}>
                  {CANCEL_REASONS.map(([val, lbl]) => (
                    <button key={val} onClick={() => setCancelReason(val)} style={{
                      padding:"7px 10px", textAlign:"left", borderRadius:6, cursor:"pointer",
                      fontSize:11, fontFamily:"monospace", letterSpacing:"0.06em", transition:"all 0.12s",
                      background: cancelReason === val ? "rgba(var(--z-red-rgb), 0.1)"  : "transparent",
                      border:     cancelReason === val ? "1px solid rgba(var(--z-red-rgb), 0.4)" : "1px solid var(--z-border-muted)",
                      color:      cancelReason === val ? "var(--z-red)" : "var(--z-muted)",
                    }}>
                      {cancelReason === val ? "● " : "○ "}{lbl}
                    </button>
                  ))}
                </div>
                <textarea value={cancelNotes} onChange={e => setCancelNotes(e.target.value)}
                  placeholder={t.race.cancelNotesPlaceholder ?? "Optional notes..."}
                  rows={2} style={{ width:"100%", background:"var(--z-panel)", border:"1px solid var(--z-border-muted)",
                    borderRadius:6, color:"var(--z-t1)", fontSize:12, padding:"8px 10px", outline:"none",
                    fontFamily:"monospace", boxSizing:"border-box", resize:"none", marginBottom:8 }}/>
                <button onClick={doCancel} disabled={busy} style={{
                  width:"100%", padding:"8px 0", background:"rgba(var(--z-red-rgb), 0.12)",
                  border:"1px solid rgba(var(--z-red-rgb), 0.35)", borderRadius:6,
                  color:"var(--z-red)", fontSize:11, fontFamily:"monospace",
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
      {race.outcomeInference?.status && !race.outcomeInference.autoApplicable && (
        <div style={{ marginBottom:7, padding:"8px 10px", borderRadius:7, background:"rgba(var(--z-indigo-rgb), 0.06)", border:"1px solid rgba(var(--z-indigo-rgb), 0.2)", fontSize:10, color:"var(--z-indigo)", fontFamily:"monospace", lineHeight:1.45 }}>
          ACTIVITY SUGGESTION · {race.outcomeInference.status.toUpperCase()} · {race.outcomeInference.confidence}% CONFIDENCE<br/>
          <span style={{ color:"var(--z-dim)" }}>Needs your confirmation — not applied automatically.</span>
        </div>
      )}
      {/* Primary: MARK COMPLETED */}
      {!dnfOpen && !dnsOpen && (
        <button onClick={doComplete} disabled={busy} style={{
          width:"100%", padding:"7px 0", marginBottom:6,
          background:"rgba(var(--z-accent-rgb), 0.06)", border:"1px solid rgba(var(--z-accent-rgb), 0.25)",
          borderRadius:7, color:"var(--z-accent)", fontSize:11, fontFamily:"monospace",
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
            background:"rgba(var(--z-amber-rgb), 0.04)", border:"1px solid rgba(var(--z-amber-rgb), 0.2)",
            borderRadius:7, color:"var(--z-amber)", fontSize:11, fontFamily:"monospace",
            letterSpacing:"0.1em", cursor:"pointer",
          }}>◐ DNF</button>
          <button onClick={() => { setDnsOpen(true); setDnfOpen(false); }} style={{
            flex:1, padding:"6px 0",
            background:"rgba(var(--z-dim-rgb), 0.04)", border:"1px solid rgba(var(--z-dim-rgb), 0.25)",
            borderRadius:7, color:"var(--z-dim)", fontSize:11, fontFamily:"monospace",
            letterSpacing:"0.1em", cursor:"pointer",
          }}>— DNS</button>
        </div>
      )}

      {/* DNF expand */}
      <AnimatePresence>
        {dnfOpen && (
          <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }} exit={{ opacity:0, height:0 }}
            style={{ overflow:"hidden" }}>
            <div style={{ background:"rgba(var(--z-amber-rgb), 0.04)", border:"1px solid rgba(var(--z-amber-rgb), 0.2)",
              borderRadius:8, padding:"12px" }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                <span style={{ fontSize:11, color:"var(--z-amber)", fontFamily:"monospace", letterSpacing:"0.1em" }}>
                  ◐ {t.race.dnfTitle ?? "DID NOT FINISH"}
                </span>
                <button onClick={() => setDnfOpen(false)} style={{ background:"none", border:"none", color:"var(--z-dim)", fontSize:14, cursor:"pointer" }}>✕</button>
              </div>
              <div style={{ fontSize:11, color:"var(--z-label)", fontFamily:"monospace", letterSpacing:"0.07em", marginBottom:6 }}>
                {t.race.dnfReasonLabel ?? "ROOT CAUSE"}
              </div>
              <select value={dnfReason} onChange={e => setDnfReason(e.target.value)}
                style={{ width:"100%", background:"var(--z-panel)", border:"1px solid rgba(var(--z-amber-rgb), 0.3)", borderRadius:6,
                  color:"var(--z-amber)", fontSize:12, padding:"8px 10px", outline:"none",
                  fontFamily:"monospace", marginBottom:8, boxSizing:"border-box" }}>
                {DNF_REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <div style={{ marginBottom:8 }}>
                <label style={{ fontSize:11, color:"var(--z-label)", fontFamily:"monospace", letterSpacing:"0.07em", display:"block", marginBottom:4 }}>
                  {t.race.dnfAtCpLabel ?? "STOPPED AT (optional)"}
                </label>
                <input value={dnfAtCp} onChange={e => setDnfAtCp(e.target.value)}
                  placeholder="e.g. CP3"
                  style={{ width:"100%", background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:6,
                    color:"var(--z-t1)", fontSize:13, padding:"8px 10px", outline:"none",
                    fontFamily:"monospace", boxSizing:"border-box" }}/>
              </div>
              <button onClick={doDNF} disabled={busy} style={{
                width:"100%", padding:"8px 0", background:"rgba(var(--z-amber-rgb), 0.1)",
                border:"1px solid rgba(var(--z-amber-rgb), 0.35)", borderRadius:6,
                color:"var(--z-amber)", fontSize:11, fontFamily:"monospace",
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
            <div style={{ background:"rgba(var(--z-dim-rgb), 0.04)", border:"1px solid rgba(var(--z-dim-rgb), 0.25)",
              borderRadius:8, padding:"12px" }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace", letterSpacing:"0.1em" }}>
                  — {t.race.dnsTitle ?? "DID NOT START"}
                </span>
                <button onClick={() => setDnsOpen(false)} style={{ background:"none", border:"none", color:"var(--z-dim)", fontSize:14, cursor:"pointer" }}>✕</button>
              </div>
              <div style={{ fontSize:11, color:"var(--z-label)", fontFamily:"monospace", letterSpacing:"0.07em", marginBottom:6 }}>
                {t.race.dnsReasonLabel ?? "REASON"}
              </div>
              <div style={{ display:"flex", flexDirection:"column", gap:5, marginBottom:10 }}>
                {DNS_REASONS.map(([val, lbl]) => (
                  <button key={val} onClick={() => setDnsReason(val)} style={{
                    padding:"7px 10px", textAlign:"left", borderRadius:6, cursor:"pointer",
                    fontSize:11, fontFamily:"monospace", letterSpacing:"0.06em", transition:"all 0.12s",
                    background: dnsReason === val ? "rgba(var(--z-dim-rgb), 0.15)" : "transparent",
                    border:     dnsReason === val ? "1px solid rgba(var(--z-dim-rgb), 0.5)"  : "1px solid var(--z-border-muted)",
                    color:      dnsReason === val ? "var(--z-label)" : "var(--z-muted)",
                  }}>
                    {dnsReason === val ? "● " : "○ "}{lbl}
                  </button>
                ))}
              </div>
              <button onClick={doDNS} disabled={busy} style={{
                width:"100%", padding:"8px 0", background:"rgba(var(--z-dim-rgb), 0.08)",
                border:"1px solid rgba(var(--z-dim-rgb), 0.35)", borderRadius:6,
                color:"var(--z-muted)", fontSize:11, fontFamily:"monospace",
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
function OfflineRaceControl({ uid, race, prediction, fueling, carry, checkpoints, gear, environment, existing, lang, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const freshness = assessOfflineRaceBundle(existing, race);
  const save = async () => {
    setBusy(true); setMessage("");
    try {
      const bundle = buildOfflineRaceBundle({ uid, race, prediction, fueling, carry, checkpoints, gear, environment });
      await saveOfflineRaceBundle(bundle);
      navigator.storage?.persist?.().catch(() => false);
      setMessage(lang === "vi" ? "Đã lưu race bundle trên thiết bị." : "Race bundle saved on this device.");
      onChanged?.();
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await deleteOfflineRaceBundle(uid, race.id); setMessage(""); onChanged?.(); }
    finally { setBusy(false); }
  };
  return (
    <ZCard style={{ marginBottom:12, borderColor:"rgba(var(--z-indigo-rgb), 0.28)" }}>
      <div style={{ display:"flex", justifyContent:"space-between", gap:10, alignItems:"center" }}>
        <div>
          <SectionLabel>{lang === "vi" ? "RACE-DAY OFFLINE" : "RACE-DAY OFFLINE"}</SectionLabel>
          <p style={{ margin:0, color:"var(--z-muted)", fontSize:11, lineHeight:1.5 }}>
            {existing
              ? (lang === "vi" ? `Đã lưu ${new Date(existing.savedAt).toLocaleString("vi-VN")}` : `Saved ${new Date(existing.savedAt).toLocaleString()}`)
              : (lang === "vi" ? "Lưu prediction, checkpoint, fueling và gear trên thiết bị này." : "Keep prediction, checkpoints, fueling and gear on this device.")}
          </p>
          {existing && freshness.requiresUpdate && <div style={{ color:"var(--z-amber)", fontSize:10, fontFamily:"monospace", marginTop:4 }}>{lang === "vi" ? "BUNDLE CẦN CẬP NHẬT" : "BUNDLE UPDATE REQUIRED"} · {freshness.reasons.join(" · ")}</div>}
        </div>
        <div style={{ display:"flex", gap:6, flexShrink:0 }}>
          <Button variant="primary" disabled={busy} onClick={save}>{busy ? "..." : existing ? (lang === "vi" ? "CẬP NHẬT" : "UPDATE") : (lang === "vi" ? "LƯU OFFLINE" : "SAVE OFFLINE")}</Button>
          {existing && <Button variant="danger" disabled={busy} onClick={remove}>{lang === "vi" ? "XÓA" : "REMOVE"}</Button>}
        </div>
      </div>
      {message && <div style={{ marginTop:8, color:"var(--z-accent)", fontSize:10, fontFamily:"monospace" }}>{message}</div>}
    </ZCard>
  );
}

function RaceContextStrip({ race, lifecycle, lang, onJourney, onPreparation }) {
  if (!race) return null;
  const commitment = getRacePlanningStatus(race);
  const days = lifecycle?.daysToRace;
  const phase = lifecycle?.phase ?? "training";
  const preparationOpen = ["preparation", "race_week", "race_day"].includes(phase);
  const phaseCopy = {
    training: lang === "vi" ? "Ưu tiên tập luyện và readiness. Chưa cần mở toàn bộ gear/checklist." : "Training and readiness are the priority. Detailed gear and checklist can wait.",
    preparation: lang === "vi" ? "Đã đến lúc khóa logistics, gear và fueling." : "It is time to lock logistics, gear and fueling.",
    race_week: lang === "vi" ? "Race week: giảm quyết định mới, kiểm tra và thực thi." : "Race week: reduce new decisions, verify and execute.",
    race_day: lang === "vi" ? "Race day: theo kế hoạch đã khóa và checkpoint thực tế." : "Race day: follow the locked plan and real checkpoint evidence.",
  }[phase] ?? (lang === "vi" ? "Theo dõi readiness và kế hoạch hiện tại." : "Follow current readiness and plan context.");
  return (
    <div style={{ display:"grid", gridTemplateColumns:"minmax(0,1fr) auto", gap:12, alignItems:"center", padding:"10px 12px", marginBottom:12, border:"1px solid var(--z-border-muted)", borderRadius:8, background:"var(--z-panel)" }}>
      <div style={{ minWidth:0 }}>
        <div style={{ display:"flex", gap:6, alignItems:"center", marginBottom:4 }}>
          <span style={{ color:commitment === "registered" ? "var(--z-accent)" : "var(--z-indigo)", fontSize:9, fontFamily:"monospace", letterSpacing:"0.1em" }}>{String(commitment).toUpperCase()}</span>
          {Number.isFinite(days) && <span style={{ color:"var(--z-t1)", fontSize:11, fontFamily:"var(--z-font-serif)" }}>{days === 0 ? "RACE DAY" : `D-${Math.max(0, days)}`}</span>}
        </div>
        <div style={{ color:"var(--z-t1)", fontSize:13, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{race.name ?? race._snapshot?.name}</div>
        <div style={{ color:"var(--z-muted)", fontSize:10, lineHeight:1.5, marginTop:3 }}>{phaseCopy}</div>
      </div>
      <Button onClick={preparationOpen ? onPreparation : onJourney}>{preparationOpen ? (lang === "vi" ? "CHUẨN BỊ" : "PREPARE") : (lang === "vi" ? "HÀNH TRÌNH" : "JOURNEY")}</Button>
    </div>
  );
}

function OfflineRaceBundleView({ bundle, lang }) {
  const checkpoints = bundle.checkpoints ?? [];
  const gear = [...(bundle.gear?.mandatory ?? []), ...(bundle.gear?.recommended ?? [])];
  const [checkins, setCheckins] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [busyCp, setBusyCp] = useState(null);
  const reloadCheckins = () => Promise.all([
    listLocalRaceDayCheckins(bundle.uid, bundle.raceId),
    listLocalRaceDayCheckinCorrections(bundle.uid, bundle.raceId),
  ]).then(([rows, correctionRows]) => { setCheckins(rows); setCorrections(correctionRows); }).catch(() => {});
  useEffect(() => {
    reloadCheckins();
    const sync = () => syncRaceDayCheckins(bundle.uid, bundle.raceId).then(reloadCheckins).catch(() => {});
    if (navigator.onLine) sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [bundle.uid, bundle.raceId]);
  const effectiveCheckins = checkins.map(checkin => {
    const correction = corrections.filter(item => item.originalCheckinId === checkin.id).sort((a, b) => String(b.correctedAt).localeCompare(String(a.correctedAt)))[0];
    return correction ?? checkin;
  });
  const checkinByCp = new Map(effectiveCheckins.map(checkin => [checkin.cpLabel, checkin]));
  const scenario = buildCheckpointScenario({ bundle, checkins:effectiveCheckins });
  const checkIn = async cpLabel => {
    setBusyCp(cpLabel);
    try {
      await recordRaceDayCheckin(bundle, cpLabel);
      await reloadCheckins();
      if (navigator.onLine) await syncRaceDayCheckins(bundle.uid, bundle.raceId).then(reloadCheckins).catch(() => {});
    } finally { setBusyCp(null); }
  };
  const correctNow = async checkin => {
    if (!window.confirm(lang === "vi" ? `Sửa thời gian ${checkin.cpLabel} thành thời điểm hiện tại? Bản ghi cũ vẫn được giữ.` : `Correct ${checkin.cpLabel} to the current time? The original record will be preserved.`)) return;
    setBusyCp(checkin.cpLabel);
    try {
      const original = checkins.find(item => item.cpLabel === checkin.cpLabel) ?? checkin;
      await correctRaceDayCheckin(bundle, original, new Date());
      await reloadCheckins();
      if (navigator.onLine) await syncRaceDayCheckins(bundle.uid, bundle.raceId).then(reloadCheckins).catch(() => {});
    } finally { setBusyCp(null); }
  };
  return (
    <div>
      <div style={{ color:"var(--z-indigo)", fontSize:10, fontFamily:"monospace", letterSpacing:"0.1em", marginBottom:8 }}>OFFLINE BUNDLE · {new Date(bundle.savedAt).toLocaleString(lang === "vi" ? "vi-VN" : undefined)}</div>
      <ZCard style={{ marginBottom:10 }}>
        <SectionLabel>{bundle.race.name}</SectionLabel>
        <div style={{ color:"var(--z-muted)", fontSize:12 }}>{bundle.race.distanceKm ?? "—"} km · +{bundle.race.elevationGainM ?? "—"} m · COT {bundle.race.totalCutoffHrs ?? "—"}h</div>
        {bundle.prediction && <div style={{ marginTop:8, color:"var(--z-t1)", fontSize:12 }}>{lang === "vi" ? "Dự báo" : "Prediction"}: {bundle.prediction.finishProbabilityScore ?? "—"}% · {bundle.prediction.estimatedFinishHrs ?? "—"}h</div>}
      </ZCard>
      <ZCard style={{ marginBottom:10 }}>
        <SectionLabel>CHECKPOINTS</SectionLabel>
        {checkpoints.length ? checkpoints.map(cp => {
          const checkin = checkinByCp.get(cp.cpLabel);
          const color = checkin?.status === "cutoff_risk" ? "var(--z-red)" : checkin?.status === "behind" ? "var(--z-amber)" : "var(--z-accent)";
          return <div key={cp.id ?? cp.cpLabel} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, padding:"7px 0", borderBottom:"1px solid var(--z-border-muted)", color:"var(--z-muted)", fontSize:11 }}>
            <div><div>{cp.cpLabel} · {cp.kmMark} km</div><div style={{ color:"var(--z-dim)", marginTop:2 }}>COT {cp.cotHrsFromStart ?? "—"}h</div></div>
            {checkin
              ? <div style={{ textAlign:"right" }}><div style={{ color, fontFamily:"monospace", fontSize:10 }}>{checkin.status.toUpperCase()}<br/>{new Date(checkin.checkedAt).toLocaleTimeString(lang === "vi" ? "vi-VN" : undefined, { hour:"2-digit", minute:"2-digit" })} · {checkin.syncStatus.toUpperCase()}</div><button onClick={() => correctNow(checkin)} disabled={busyCp === cp.cpLabel} style={{ marginTop:3, border:0, background:"transparent", color:"var(--z-dim)", fontSize:8, fontFamily:"monospace", cursor:"pointer" }}>{lang === "vi" ? "SỬA THÀNH BÂY GIỜ" : "CORRECT TO NOW"}</button></div>
              : <Button disabled={busyCp === cp.cpLabel} onClick={() => checkIn(cp.cpLabel)}>{busyCp === cp.cpLabel ? "..." : (lang === "vi" ? "ĐẾN CP" : "CHECK IN")}</Button>}
          </div>;
        }) : <div style={{ color:"var(--z-dim)", fontSize:11 }}>No checkpoint data</div>}
      </ZCard>
      {scenario && <ZCard style={{ marginBottom:10, borderColor:scenario.status === "cutoff_risk" ? "rgba(var(--z-red-rgb), 0.35)" : "rgba(var(--z-amber-rgb), 0.28)" }}>
        <SectionLabel>{lang === "vi" ? "KỊCH BẢN CP TIẾP THEO" : "NEXT CHECKPOINT SCENARIO"}</SectionLabel>
        <div style={{ color:"var(--z-t1)", fontSize:12, marginBottom:5 }}>{scenario.nextCp ? `${scenario.nextCp} · km ${scenario.nextKm}` : (lang === "vi" ? "Tiếp tục về đích" : "Continue to finish")}</div>
        <div style={{ color:"var(--z-muted)", fontSize:11, lineHeight:1.6 }}>
          {scenario.action === "safety_decision" ? (lang === "vi" ? "Dự báo đã vượt COT. Ưu tiên quyết định an toàn và làm theo hướng dẫn BTC." : "Projected beyond COT. Prioritize safety and follow organizer instructions.")
            : scenario.action === "controlled_push" ? (lang === "vi" ? "Biên dưới 30 phút. Giảm thời gian dừng, giữ nỗ lực có kiểm soát; không sprint bù." : "Margin under 30 minutes. Reduce stop time and use a controlled effort; do not sprint to compensate.")
            : scenario.action === "protect_stops" ? (lang === "vi" ? "Biên đang thu hẹp. Giữ pacing và kiểm soát thời gian ở trạm." : "Margin is narrowing. Hold pacing and control station time.")
            : (lang === "vi" ? "Đang đúng kế hoạch. Giữ pacing, fueling và không tăng effort sớm." : "On plan. Hold pacing and fueling; do not increase effort early.")}
          {scenario.requiredPaceMinPerKm && ` · ${scenario.requiredPaceMinPerKm} min/km max to COT`}
        </div>
      </ZCard>}
      {(bundle.fueling || gear.length > 0) && <ZCard>
        <SectionLabel>{lang === "vi" ? "FUELING & GEAR" : "FUELING & GEAR"}</SectionLabel>
        {bundle.fueling && <div style={{ color:"var(--z-muted)", fontSize:11, marginBottom:8 }}>{bundle.fueling.gelUnitsTotal ?? "—"} gels · {bundle.fueling.fuelingFrequencyMin ?? "—"} min · {bundle.fueling.realFoodGramsTotal ?? "—"}g real food</div>}
        {gear.slice(0, 20).map((item, index) => <div key={item.id ?? item.gearItemId ?? index} style={{ color:"var(--z-muted)", fontSize:11, padding:"3px 0" }}>• {item.name ?? item.label ?? item.gearItemId}</div>)}
      </ZCard>}
    </div>
  );
}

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
    post_race_learning:     { label:"PERSONALIZED", color:"var(--z-accent)" },
    race_history:          { label:"RACE HISTORY", color:"var(--z-accent)" },
    athlete_preference:    { label:"ATHLETE PREF", color:"var(--z-purple)" },
    gut_constraint:        { label:"GUT: NO GEL",  color:"var(--z-red)" },
    cp_constraint:         { label:"CP SUPPLY",    color:"var(--z-amber)" },
    first_timer_recommend: { label:"FIRST TIMER",  color:"var(--z-indigo)" },
    gut_tolerance:         { label:"GUT LIMIT",    color:"var(--z-yellow)" },
    default:               { label:"DEFAULT",      color:"var(--z-dim)" },
  }[fuelingSource] ?? { label:"DEFAULT", color:"var(--z-dim)" };

  const deficitCol = deficitPercent > 30 ? "var(--z-red)" : deficitPercent > 15 ? "var(--z-amber)" : "var(--z-accent)";
  const confCol    = confidenceScore >= 60 ? "var(--z-accent)" : confidenceScore >= 40 ? "var(--z-yellow)" : "var(--z-muted)";

  return (
    <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}
      style={{ background:"var(--z-card)", border:"1px solid rgba(var(--z-accent-rgb), 0.15)", borderRadius:10, padding:"14px", marginTop:12 }}>

      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <SectionLabel style={{ marginBottom:0 }}>{t.fueling.title}</SectionLabel>
        <div style={{ display:"flex", gap:6 }}>
          <span style={{ fontSize:10, color:srcBadge.color, fontFamily:"monospace", letterSpacing:"0.1em",
            background:"var(--z-panel)", border:`1px solid color-mix(in srgb, ${srcBadge.color} 25%, transparent)`, padding:"2px 7px", borderRadius:3 }}>
            {srcBadge.label}
          </span>
          <span style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.1em",
            background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", padding:"2px 7px", borderRadius:3 }}>
            PHASE 1
          </span>
        </div>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:6, marginBottom:12 }}>
        {[
          [t.fueling.totalDemand,   `${totalEnergyDemand} kcal`, "var(--z-t1)"],
          [t.fueling.absorbable,    `${absorbableKcal} kcal`,    "var(--z-accent)"],
          [t.fueling.deficit,       `${deficitPercent}%`,        deficitCol],
        ].map(([lbl, val, col]) => (
          <div key={lbl} style={{ background:"rgba(var(--z-bg-rgb), 0.2)", borderRadius:7, padding:"8px 6px", textAlign:"center" }}>
            <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.07em", marginBottom:3 }}>{lbl}</div>
            <div style={{ fontSize:15, color:col, fontFamily:"var(--z-font-serif)" }}>{val}</div>
          </div>
        ))}
      </div>

      <div style={{ marginBottom:12 }}>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
          <span style={{ fontSize:11, color:"var(--z-label)", fontFamily:"monospace", letterSpacing:"0.07em" }}>{t.fueling.splitLabel}</span>
          <span style={{ fontSize:12, color:"var(--z-t1)", fontFamily:"monospace" }}>
            🧃 {gelRatioPct}% gel · 🍌 {realFoodRatioPct}% real
          </span>
        </div>
        <div style={{ height:6, background:"var(--z-border-muted)", borderRadius:3, overflow:"hidden", display:"flex" }}>
          <motion.div style={{ height:"100%", background:"var(--z-indigo)", borderRadius:"3px 0 0 3px" }}
            initial={{ width:0 }} animate={{ width:`${gelRatioPct}%` }} transition={{ duration:0.8 }}/>
          <motion.div style={{ height:"100%", background:"var(--z-accent)", borderRadius:"0 3px 3px 0" }}
            initial={{ width:0 }} animate={{ width:`${realFoodRatioPct}%` }} transition={{ duration:0.8, delay:0.1 }}/>
        </div>
        <div style={{ display:"flex", justifyContent:"space-between", marginTop:5 }}>
          <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace" }}>
            {gelUnitsTotal} {t.fueling.gelUnits}
          </span>
          <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace" }}>
            {realFoodGramsTotal}g {t.fueling.realFood}
          </span>
        </div>
        {fuelingSrcNote && (
          <div style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", marginTop:5, letterSpacing:"0.04em" }}>
            ↳ {fuelingSrcNote}
          </div>
        )}
      </div>

      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
        background:"rgba(var(--z-bg-rgb), 0.15)", borderRadius:7, padding:"8px 12px", marginBottom:12 }}>
        <span style={{ fontSize:12, color:"var(--z-label)", fontFamily:"monospace", letterSpacing:"0.07em" }}>
          {t.fueling.cadence}
        </span>
        <span style={{ fontSize:13, color:"var(--z-t1)", fontFamily:"monospace" }}>
          every {fuelingFrequencyMin}min · {fuelingEvents}× total
        </span>
      </div>

      {riskFlags.length > 0 && (
        <div style={{ marginBottom:12 }}>
          {riskFlags.map(rf => {
            const col = rf.severity === "warning" ? "var(--z-amber)" : "var(--z-indigo)";
            return (
              <div key={rf.flag} style={{ background:`color-mix(in srgb, ${col} 6%, transparent)`, border:`1px solid color-mix(in srgb, ${col} 19%, transparent)`,
                borderRadius:7, padding:"8px 10px", marginBottom:6 }}>
                <div style={{ fontSize:11, color:col, fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:3 }}>
                  ⚠ {rf.flag.replace(/_/g," ")}
                </div>
                <div style={{ fontSize:12, color:"var(--z-label)", fontFamily:"monospace", lineHeight:1.5 }}>
                  {rf.detail}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button onClick={() => setExpanded(p => !p)} style={{
        width:"100%", padding:"8px 0", background:"rgba(var(--z-accent-rgb), 0.05)",
        border:"1px solid rgba(var(--z-accent-rgb), 0.2)", borderRadius:7,
        color:"var(--z-accent)", fontSize:12, fontFamily:"monospace", letterSpacing:"0.1em",
        cursor:"pointer", marginBottom: expanded ? 10 : 0, transition:"all 0.15s",
      }}>
        {expanded ? `▲ ${t.fueling.hideCP}` : `▼ ${t.fueling.showCP}`}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }} exit={{ opacity:0, height:0 }} style={{ overflow:"hidden" }}>
            <div style={{ display:"grid", gridTemplateColumns:"56px 1fr 1fr 1fr 1fr",
              gap:4, marginBottom:6, paddingBottom:6, borderBottom:"1px solid var(--z-border-muted)" }}>
              {["CP", "KM", "KCAL", "GEL", "WATER"].map(h => (
                <span key={h} style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.1em", textAlign:"center" }}>{h}</span>
              ))}
            </div>
            {checkpoints.map((cp, i) => {
              const isFinish = cp.cp === "FINISH";
              return (
                <motion.div key={cp.cp} initial={{ opacity:0, x:-4 }} animate={{ opacity:1, x:0 }} transition={{ delay: i * 0.04 }}
                  style={{ display:"grid", gridTemplateColumns:"56px 1fr 1fr 1fr 1fr", gap:4,
                    padding:"7px 0", borderBottom: i < checkpoints.length-1 ? "1px solid var(--z-border)" : "none" }}>
                  <span style={{ fontSize:12, color: isFinish ? "var(--z-accent)" : "var(--z-t1)", fontFamily:"monospace",
                    fontWeight: isFinish ? 700 : 400, textAlign:"center", alignSelf:"center" }}>
                    {cp.cp}
                  </span>
                  <span style={{ fontSize:12, color:"var(--z-muted)", fontFamily:"monospace", textAlign:"center", alignSelf:"center" }}>
                    {cp.kmMark}km
                  </span>
                  <span style={{ fontSize:12, color:"var(--z-label)", fontFamily:"monospace", textAlign:"center", alignSelf:"center" }}>
                    {cp.kcalNeeded}
                  </span>
                  <span style={{ fontSize:12, color:"var(--z-indigo)", fontFamily:"monospace", textAlign:"center", alignSelf:"center" }}>
                    {cp.gelUnits}×
                  </span>
                  <span style={{ fontSize:12, color:"var(--z-accent)", fontFamily:"monospace", textAlign:"center", alignSelf:"center" }}>
                    {cp.hydrationMl >= 1000 ? `${(cp.hydrationMl/1000).toFixed(1)}L` : `${cp.hydrationMl}ml`}
                  </span>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      <div style={{ marginTop:10, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.06em" }}>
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
      <span style={{ fontSize:13, color:"var(--z-accent)", fontFamily:"monospace" }}>{display}</span>
    </div>
    <input type="range" min={min} max={max} value={value} onChange={e=>onChange(e.target.value)} style={{ width:"100%", accentColor:"var(--z-accent)" }}/>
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
          background:`color-mix(in srgb, ${b.color} 7%, transparent)`,
          border:`1px solid color-mix(in srgb, ${b.color} 21%, transparent)`,
        }}>
          <span style={{ fontSize: size === "md" ? 12 : 10, lineHeight:1 }}>{b.icon}</span>
          <div style={{ display:"flex", flexDirection:"column", lineHeight:1.2 }}>
            <span style={{ fontSize:fs, color:b.color, fontFamily:"monospace",
              letterSpacing:"0.08em", fontWeight:700 }}>
              {b.label}
            </span>
            {b.subLabel && (
              <span style={{ fontSize: fs - 1, color:`color-mix(in srgb, ${b.color} 80%, transparent)`, fontFamily:"monospace",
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
  const stale = flags.rsi || flags.prediction || flags.fueling || flags.checklist;
  const [busy, setBusy] = useState(false);

  if (!stale) return null;

  const staleLabels = [
    flags.rsi        && "RSI",
    flags.prediction && "PREDICTION",
    flags.fueling    && "FUELING",
    flags.checklist  && "CHECKLIST",
  ].filter(Boolean).join(" · ");

  async function handleRecompute() {
    setBusy(true);
    try {
      await recomputeRaceCampaign(uid, race.id, { triggeredBy: "stale_refresh" });
      onRecomputed?.();
    } catch (e) { console.error(e); }
    finally { setBusy(false); }
  }

  return (
    <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }}
      style={{ background:"rgba(var(--z-amber-rgb), 0.06)", border:"1px solid rgba(var(--z-amber-rgb), 0.25)",
        borderRadius:7, padding:"9px 12px", marginTop:8, marginBottom:4 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <div>
          <div style={{ fontSize:11, color:"var(--z-amber)", fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:2 }}>
            ⚠ {t.race.staleData ?? "RACE DATA UPDATED"}
          </div>
          <div style={{ fontSize:10, color:"var(--z-muted)", fontFamily:"monospace", letterSpacing:"0.05em" }}>
            {staleLabels} · {t.race.staleMayBeOutdated ?? "results may be outdated"}
          </div>
        </div>
        <button onClick={handleRecompute} disabled={busy} style={{
          padding:"5px 10px", background:"rgba(var(--z-amber-rgb), 0.1)",
          border:"1px solid rgba(var(--z-amber-rgb), 0.35)", borderRadius:5,
          color:"var(--z-amber)", fontSize:10, fontFamily:"monospace",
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
function RacePickerForm({ onPicked, onCustom, t, S, apfAssessment = null, experience = {} }) {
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
      // Filter: only show upcoming editions — hide anything whose actual end date has passed.
      // eventEndDate is the race's actual finish date (set by admin for multi-day races).
      // If not set, fall back to eventStartDate (single-day race ends on start day).
      // No date info at all → show (don't hide by mistake).
      const HIDDEN_STATUSES = ["completed", "cancelled"];
      const today = new Date().toISOString().split("T")[0];
      const filtered = eds.filter(ed => {
        if (HIDDEN_STATUSES.includes(ed.status)) return false;
        const endDate = ed.eventEndDate ?? ed.eventStartDate ?? null;
        if (endDate) return endDate >= today;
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
      totalCutoffHrs: race.totalCutoffHrs ?? null,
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

  const DIFF_COLOR = { B:"var(--z-accent)", A:"var(--z-yellow)", S:"var(--z-amber)", SS:"var(--z-red)" };
  const recommendationByRace = new Map(rankRaceEntries(races, { apfAssessment, experience }).map(item => [item.race.id, item.recommendation]));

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
        fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.1em" }}>
        <span style={{ color: step >= 1 ? "var(--z-accent)" : "var(--z-dim)", cursor: step > 1 ? "pointer" : "default" }}
          onClick={() => { if (step > 1) { setStep(1); setSelEdition(null); } }}>
          {t.race.pickEvent ?? "EVENT"}
        </span>
        <span>›</span>
        <span style={{ color: step >= 2 ? (step === 2 ? "var(--z-accent)" : "var(--z-muted)") : "var(--z-dim)",
          cursor: step > 2 ? "pointer" : "default" }}
          onClick={() => { if (step > 2) { setStep(2); } }}>
          {step >= 2 && selEvent ? (selEvent.nameShort ?? selEvent.nameLong) : (t.race.pickEdition ?? "EDITION")}
        </span>
        <span>›</span>
        <span style={{ color: step === 3 ? "var(--z-accent)" : "var(--z-dim)" }}>
          {step === 3 && selEdition ? (selEdition.displayName ?? selEdition.id) : (t.race.pickDistance ?? "DISTANCE")}
        </span>
      </div>

      {error && (
        <div style={{ fontSize:11, color:"var(--z-red)", fontFamily:"monospace", marginBottom:8,
          padding:"6px 10px", background:"rgba(var(--z-red-rgb), 0.08)", borderRadius:5 }}>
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
              fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.1em" }}>
              {t.race.loading ?? "LOADING..."}
            </div>
          )}
          {!loading && filteredEvents.length === 0 && (
            <div style={{ textAlign:"center", padding:"16px 0",
              fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.1em" }}>
              {search ? (t.race.noResults ?? "No races found.") : (t.race.noRacesInRegistry ?? "Registry empty.")}
            </div>
          )}
          {!loading && filteredEvents.map(evt => (
            <button key={evt.id} onClick={() => pickEvent(evt)} style={{
              width:"100%", padding:"10px 12px", marginBottom:6, textAlign:"left",
              background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:8, cursor:"pointer",
              display:"flex", justifyContent:"space-between", alignItems:"center",
              transition:"border-color 0.15s",
            }}>
              <div>
                <div style={{ fontSize:13, color:"var(--z-t1)", fontFamily:"monospace", marginBottom:2 }}>
                  {evt.nameLong ?? evt.nameShort}
                </div>
                <div style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace" }}>
                  {evt.location} {evt.countryCode ? `· ${evt.countryCode}` : ""}
                </div>
              </div>
              <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace" }}>›</span>
            </button>
          ))}
        </div>
      )}

      {/* STEP 2 — Editions */}
      {step === 2 && (
        <div>
          {loading && (
            <div style={{ textAlign:"center", padding:"20px 0",
              fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.1em" }}>
              {t.race.loading ?? "LOADING..."}
            </div>
          )}
          {!loading && editions.map(ed => {
            const statusCol = { active:"var(--z-accent)", announced:"var(--z-indigo)", completed:"var(--z-dim)", cancelled:"var(--z-red)" }[ed.status] ?? "var(--z-muted)";
            return (
              <button key={ed.id} onClick={() => pickEdition(ed)} style={{
                width:"100%", padding:"10px 12px", marginBottom:6, textAlign:"left",
                background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:8, cursor:"pointer",
                display:"flex", justifyContent:"space-between", alignItems:"center",
              }}>
                <div>
                  <div style={{ fontSize:13, color:"var(--z-t1)", fontFamily:"monospace", marginBottom:2 }}>
                    {ed.displayName ?? ed.id}
                  </div>
                  <div style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace" }}>
                    {ed.eventStartDate ?? ""} {ed.organizer ? `· ${ed.organizer}` : ""}
                  </div>
                </div>
                <span style={{ fontSize:10, color:statusCol, fontFamily:"monospace",
                  border:`1px solid color-mix(in srgb, ${statusCol} 25%, transparent)`, padding:"2px 6px", borderRadius:3,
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
              fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.1em" }}>
              {t.race.loading ?? "LOADING..."}
            </div>
          )}
          {!loading && races.map(race => {
            const diffCol = DIFF_COLOR[race.difficultyTier] ?? "var(--z-muted)";
            const recommendation = recommendationByRace.get(race.id);
            const fitColor = recommendation?.fit === "good_fit" ? "var(--z-accent)" : recommendation?.fit === "stretch" ? "var(--z-yellow)" : recommendation?.fit === "ambitious" ? "var(--z-amber)" : "var(--z-red)";
            return (
              <button key={race.id} onClick={() => pickRace(race)} style={{
                width:"100%", padding:"10px 12px", marginBottom:6, textAlign:"left",
                background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:8, cursor:"pointer",
                display:"flex", justifyContent:"space-between", alignItems:"center",
              }}>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:13, color:"var(--z-t1)", fontFamily:"monospace", marginBottom:2 }}>
                    {race.name ?? `${race.distanceKm}K`}
                  </div>
                  <div style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace" }}>
                    {race.distanceKm}km · {race.elevationGain}m D+
                    {race.totalCutoffHrs ? ` · ${race.totalCutoffHrs}h COT` : ""}
                  </div>
                </div>
                <div style={{ display:"flex", gap:6, alignItems:"center", flexShrink:0, marginLeft:10 }}>
                  {recommendation && <span title={recommendation.reasons.join(", ")} style={{ fontSize:9, color:fitColor, border:`1px solid color-mix(in srgb, ${fitColor} 25%, transparent)`, padding:"2px 5px", borderRadius:3, fontFamily:"monospace" }}>{recommendation.fit.replace(/_/g," ").toUpperCase()} · {recommendation.score}{recommendation.confidence === "low" ? "?" : ""}</span>}
                  {race.difficultyTier && (
                    <span style={{ fontSize:10, color:diffCol, border:`1px solid color-mix(in srgb, ${diffCol} 25%, transparent)`,
                      padding:"2px 6px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.1em" }}>
                      {race.difficultyTier}
                    </span>
                  )}
                  {race.runningStones && (
                    <span style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace" }}>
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
        border:"1px dashed var(--z-border-muted)", borderRadius:7,
        color:"var(--z-dim)", fontSize:11, fontFamily:"monospace",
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
        <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.06em", marginTop:2 }}>
          {t.race.raceOrgHint ?? "Optional — used to identify race organizer"}
        </div>
      </div>
      {/* ── 1c. Location — read-only, from registry (shown only when linked) ── */}
      {isRegistryRace && form._snapshot?.location && (
        <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:10,
          padding:"7px 10px", background:"rgba(var(--z-bg-rgb), 0.15)",
          border:"1px solid var(--z-border-muted)", borderRadius:7 }}>
          <span style={{ fontSize:13 }}>📍</span>
          <div>
            <div style={{ fontSize:12, color:"var(--z-t2)", fontFamily:"monospace" }}>
              {form._snapshot.location}
              {form._snapshot.countryCode && (
                <span style={{ color:"var(--z-dim)", marginLeft:6 }}>· {form._snapshot.countryCode}</span>
              )}
            </div>
            {form._snapshot.startLocation && form._snapshot.startLocation !== form._snapshot.location && (
              <div style={{ fontSize:10, color:"var(--z-muted)", fontFamily:"monospace", marginTop:1, letterSpacing:"0.04em" }}>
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
        <NI label={t.totalCutoffHrs} value={form.totalCutoffHrs} onChange={v=>f("totalCutoffHrs",v)} ph="49"/>
        <div>
          <label style={S.lbl}>{t.race.startTime}</label>
          <div style={{ marginTop:4, background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:7,
            padding:"10px 12px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <input type="time" value={form.startTime} onChange={e=>f("startTime",e.target.value)}
              style={{ background:"transparent", border:"none", color:"var(--z-accent)", fontSize:13,
                fontFamily:"monospace", outline:"none", colorScheme:"dark", cursor:"pointer", width:"100%" }}/>
          </div>
        </div>
      </div>

      {/* ── Live cutoff badge — appears as soon as COT + distance are filled ── */}
      {liveRSI?.cutoffStructureAuto && (
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
          padding:"8px 12px", background:"rgba(var(--z-bg-rgb), 0.15)", borderRadius:7, marginBottom:10 }}>
          <span style={{ fontSize:11, color:"var(--z-label)", fontFamily:"monospace", letterSpacing:"0.07em" }}>
            {t.race.cutoffAuto}
          </span>
          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
            {liveRSI.paceRequiredMinPerKm != null && !isNaN(liveRSI.paceRequiredMinPerKm) && (
              <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace" }}>
                {liveRSI.paceRequiredMinPerKm}'/km
              </span>
            )}
            <span style={{ fontSize:11, fontFamily:"monospace", letterSpacing:"0.1em", padding:"3px 8px", borderRadius:4,
              ...({
                relaxed: { color:"var(--z-accent)", background:"rgba(var(--z-accent-rgb), 0.1)",  border:"1px solid rgba(var(--z-accent-rgb), 0.3)"  },
                moderate:{ color:"var(--z-yellow)", background:"rgba(var(--z-yellow-rgb), 0.1)", border:"1px solid rgba(var(--z-yellow-rgb), 0.3)" },
                strict:  { color:"var(--z-amber)", background:"rgba(var(--z-amber-rgb), 0.1)", border:"1px solid rgba(var(--z-amber-rgb), 0.3)" },
                extreme: { color:"var(--z-red)", background:"rgba(var(--z-red-rgb), 0.1)",  border:"1px solid rgba(var(--z-red-rgb), 0.3)"  },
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
            padding:"8px 12px", background:"rgba(var(--z-bg-rgb), 0.15)", borderRadius:7, marginBottom:10 }}>
            <div>
              <span style={S.lbl}>{t.race.multiDay ?? "MULTI-DAY"}</span>
              <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", marginTop:2, letterSpacing:"0.04em" }}>
                {t.race.multiDayHint ?? "Auto-derived from start time + COT"}
              </div>
            </div>
            <span style={{
              fontSize:11, fontFamily:"monospace", letterSpacing:"0.1em", padding:"3px 10px", borderRadius:4,
              color:       isMultiDay ? "var(--z-indigo)" : "var(--z-dim)",
              border:      isMultiDay ? "1px solid rgba(var(--z-indigo-rgb), 0.4)" : "1px solid var(--z-border-muted)",
              background:  isMultiDay ? "rgba(var(--z-indigo-rgb), 0.08)" : "transparent",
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
      <div style={{ background:"rgba(var(--z-bg-rgb), 0.15)", borderRadius:7, padding:"10px 12px", marginBottom:10 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
          <span style={{ fontSize:11, color:"var(--z-label)", fontFamily:"monospace", letterSpacing:"0.07em" }}>{t.race.hasDropBag}</span>
          <button onClick={() => { const b={id:Date.now().toString(),kmMark:"",label:`Drop Bag ${form.dropBags.length+1}`}; f("dropBags",[...form.dropBags,b]); }}
            style={{ padding:"4px 10px", borderRadius:5, border:"1px solid rgba(var(--z-accent-rgb), 0.3)", color:"var(--z-accent)",
              background:"rgba(var(--z-accent-rgb), 0.06)", fontSize:11, fontFamily:"monospace", cursor:"pointer" }}>+ ADD</button>
        </div>
        {form.dropBags.length === 0 && (
          <div style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace" }}>{t.race.noDropBag}</div>
        )}
        {form.dropBags.map((bag, i) => (
          <div key={bag.id} style={{ display:"flex", gap:6, alignItems:"center", marginBottom:6 }}>
            <input value={bag.label} onChange={e=>{const u=form.dropBags.map((b,j)=>j===i?{...b,label:e.target.value}:b);f("dropBags",u);}}
              placeholder={`Drop Bag ${i+1}`}
              style={{ flex:1.5, background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:6, color:"var(--z-t1)", fontSize:12, padding:"6px 8px", outline:"none", fontFamily:"monospace" }}/>
            <input type="number" inputMode="numeric" value={bag.kmMark} onChange={e=>{const u=form.dropBags.map((b,j)=>j===i?{...b,kmMark:e.target.value}:b);f("dropBags",u);}}
              placeholder="km"
              style={{ flex:1, background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:6, color:"var(--z-accent)", fontSize:12, padding:"6px 8px", outline:"none", fontFamily:"monospace" }}/>
            <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace" }}>km</span>
            <button onClick={()=>f("dropBags",form.dropBags.filter((_,j)=>j!==i))}
              style={{ padding:"4px 8px", borderRadius:5, border:"1px solid rgba(var(--z-red-rgb), 0.3)", color:"var(--z-red)", background:"transparent", fontSize:11, cursor:"pointer" }}>✕</button>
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
          <span style={{ fontSize:11, color:"var(--z-accent)", fontFamily:"monospace", letterSpacing:"0.06em" }}>
            ✓ {t.race.fromWeather}
          </span>
          {form.weatherCity && (
            <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace", letterSpacing:"0.06em",
              background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", padding:"2px 8px", borderRadius:4 }}>
              📍 {form.weatherCity}
            </span>
          )}
        </div>
      )}
      {/* Manual temp override — shown as fallback/override */}
      <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:6 }}>
        {t.race.manualTempOverride ?? "MANUAL OVERRIDE (auto-filled from weather fetch)"}
      </div>
      <div style={S.grid2}>
        <NI label={t.race.avgTemp}  value={form.avgTempCelsius}  onChange={v=>f("avgTempCelsius",v)}  ph="26"/>
        <NI label={t.race.maxTemp}  value={form.maxTempCelsius}  onChange={v=>f("maxTempCelsius",v)}  ph="34"/>
        <NI label={t.race.humidity} value={form.humidityPercent} onChange={v=>f("humidityPercent",v)} ph="75"/>
      </div>
      {/* ── 12. Status ─ admin field, bottom of form ── */}
      <div style={{ borderTop:"1px solid var(--z-border-muted)", paddingTop:10, marginTop:4 }}>
        <SI label={t.race.status} value={form.status} onChange={v=>f("status",v)}
          options={[
            ["target",     t.race.statusTarget     ?? "Target — chưa đăng ký"],
            ["registered", t.race.statusRegistered ?? "Registered — đã đăng ký"],
            ["cancelled",  t.race.statusCancelled  ?? "Cancelled"],
          ]}/>
        <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.06em", marginTop:-6, marginBottom:8 }}>
          {t.race.statusHint ?? "Completed / DNF / DNS are set automatically after race day"}
        </div>
      </div>
    </>
  );
}

function CampaignJourneyCard({ race, profile, lang, onAssess, onPrepare, onAcknowledge }) {
  if (!race) return null;
  const distanceKm = race.structure?.distanceKm ?? race._snapshot?.distanceKm ?? 0;
  const prepLeadDays = race.lifecycle?.prepLeadDays ?? calculatePrepLeadDays({
    race: { distanceKm },
    raceAnalysis: race._rsi ?? {},
    athleteExperience: profile?.experience ?? {},
  });
  const lifecycle = race.lifecycle ?? deriveRaceCampaignLifecycle({
    commitment: getRacePlanningStatus(race),
    raceDate: race.raceDate,
    status: race.status,
    publicationStage: race._rsi?.publicationStage ?? "announced",
    prepLeadDays,
  });
  const rsi = race.intelligenceSummary?.rsi ?? race._rsi?.raceSeverityIndex ?? null;
  const probability = race.intelligenceSummary?.finishProbability ?? race._prediction?.finishProbabilityScore ?? null;
  const confidence = race.intelligenceSummary?.rsiConfidence ?? race._rsi?.confidence ?? null;
  const phaseLabel = {
    discovery: lang === "vi" ? "ĐANG CÂN NHẮC" : "CONSIDERING",
    training: lang === "vi" ? "TẬP LUYỆN" : "TRAINING",
    preparation: lang === "vi" ? "CHUẨN BỊ RACE" : "RACE PREPARATION",
    race_week: lang === "vi" ? "RACE WEEK" : "RACE WEEK",
    race_day: lang === "vi" ? "RACE DAY" : "RACE DAY",
    post_race: lang === "vi" ? "SAU RACE" : "POST RACE",
  }[lifecycle.phase] ?? lifecycle.phase;
  const preparationPhase = ["preparation", "race_week", "race_day"].includes(lifecycle.phase);

  return (
    <ZCard style={{ marginBottom:14, borderColor:"rgba(var(--z-indigo-rgb), 0.28)" }}>
      <div style={{ display:"flex", justifyContent:"space-between", gap:12, alignItems:"flex-start" }}>
        <div>
          <div style={{ fontSize:10, color:"var(--z-indigo)", fontFamily:"monospace", letterSpacing:"0.12em", marginBottom:5 }}>{phaseLabel}</div>
          <div style={{ fontSize:18, color:"var(--z-t1)", fontWeight:800 }}>{race._snapshot?.name ?? race.name}</div>
          <div style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace", marginTop:4 }}>
            {lifecycle.daysToRace != null && lifecycle.daysToRace >= 0
              ? `${lifecycle.daysToRace} ${lang === "vi" ? "ngày tới race" : "days to race"}`
              : (lang === "vi" ? "Chưa xác định ngày race" : "Race date not confirmed")}
          </div>
        </div>
        <div style={{ textAlign:"right" }}>
          <div style={{ fontSize:30, color:"var(--z-red)", fontFamily:"var(--z-font-serif)", lineHeight:1 }}>{rsi ?? "—"}</div>
          <div style={{ fontSize:9, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.1em" }}>
            RSI{confidence != null ? ` · ${confidence}% CONF` : ""}
          </div>
        </div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginTop:12 }}>
        <div style={S.miniStat}><span>{lang === "vi" ? "READINESS" : "READINESS"}</span><strong style={{ fontSize:16, color:"var(--z-accent)" }}>{probability != null ? `${probability}%` : "—"}</strong></div>
        <div style={S.miniStat}><span>{lang === "vi" ? "PREP WINDOW" : "PREP WINDOW"}</span><strong style={{ fontSize:16, color:"var(--z-purple)" }}>T-{prepLeadDays}</strong></div>
      </div>
      {race.pendingRaceUpdate && (
        <div style={{ marginTop:10, padding:"9px 10px", borderRadius:7, background:"rgba(var(--z-amber-rgb), 0.08)", border:"1px solid rgba(var(--z-amber-rgb), 0.25)" }}>
          <div style={{ color:"var(--z-amber)", fontSize:11, fontFamily:"monospace", marginBottom:4 }}>
            {lang === "vi" ? "BTC ĐÃ CẬP NHẬT THÔNG TIN CHÍNH THỨC" : "OFFICIAL RACE INFORMATION UPDATED"}
          </div>
          <div style={{ color:"var(--z-muted)", fontSize:11, lineHeight:1.5 }}>
            {(race.pendingRaceUpdate.criticalFields ?? []).join(" · ") || (lang === "vi" ? "Race analysis đã được cập nhật." : "Race analysis has been refreshed.")}
          </div>
          <Button onClick={onAcknowledge} style={{ marginTop:7 }}>{lang === "vi" ? "TÔI ĐÃ ĐỌC" : "ACKNOWLEDGE"}</Button>
        </div>
      )}
      <Button variant="primary" onClick={preparationPhase ? onPrepare : onAssess} style={{ width:"100%", marginTop:12 }}>
        {preparationPhase
          ? (lang === "vi" ? "TIẾP TỤC CHUẨN BỊ" : "CONTINUE PREPARATION")
          : (lang === "vi" ? "XEM ĐÁNH GIÁ & BƯỚC TIẾP THEO" : "VIEW ASSESSMENT & NEXT STEP")}
      </Button>
    </ZCard>
  );
}

function TargetFocusPrompt({ targets, suggestedRaceId, lang, onConfirm }) {
  const [selectedId, setSelectedId] = useState(suggestedRaceId ?? targets[0]?.id ?? "");
  if (!targets.length) return null;
  return (
    <ZCard style={{ marginBottom:14, borderColor:"rgba(var(--z-amber-rgb), 0.3)" }}>
      <SectionLabel>{lang === "vi" ? "XÁC NHẬN MỤC TIÊU TẬP LUYỆN" : "CONFIRM TRAINING FOCUS"}</SectionLabel>
      <p style={{ color:"var(--z-muted)", fontSize:12, lineHeight:1.6 }}>
        {lang === "vi" ? "Bạn chưa có race đã đăng ký. Chọn Target mà Coach sẽ dùng để lên kế hoạch." : "You have no registered race. Choose the Target Coach should use for planning."}
      </p>
      <select value={selectedId} onChange={event => setSelectedId(event.target.value)} style={{ ...S.inp, marginBottom:8 }}>
        {targets.map(race => <option key={race.id} value={race.id}>{race._snapshot?.name ?? race.name}</option>)}
      </select>
      <Button variant="primary" onClick={() => onConfirm(selectedId)} disabled={!selectedId} style={{ width:"100%" }}>
        {lang === "vi" ? "XÁC NHẬN TRAINING FOCUS" : "CONFIRM TRAINING FOCUS"}
      </Button>
    </ZCard>
  );
}

// ── RacePage ───────────────────────────────────────────────────────────────────
// CourseProfile -- module-level component (avoids React-not-defined in JSX transform)
// CourseProfile v2 — correct field names + 2-layer design
// Fields from normalizeFirestoreCheckpoints output:
//   cpLabel, kmMark (number), cotHrsFromStart (hours|null),
//   hasFood, isWaterOnly, hasDroppingBag, _elevM
function CourseProfile({ profile, cps, totalKm, showDetail, onToggleDetail, gradientId = "cp", totalCutoffHrs, lifecyclePhase = "training", lang = "en" }) {
  const [logisticsFilter, setLogisticsFilter] = useState("all");
  const [selectedCheckpointKey, setSelectedCheckpointKey] = useState(null);
  const [showTechnicalTable, setShowTechnicalTable] = useState(false);
  const W = 400, H_ELEV = 60;
  const hasElev = profile && profile.length >= 2;
  const hasCps  = cps && cps.length > 0;
  if (!hasElev && !hasCps) return null;

  // Elevation path
  let minE = 0, maxE = 1, elevPath = "", elevFill = "";
  if (hasElev) {
    minE = Math.min(...profile); maxE = Math.max(...profile);
    const range = maxE - minE || 1;
    const pts = profile.map((e, i) => {
      const x = (i / (profile.length - 1)) * W;
      const y = H_ELEV - ((e - minE) / range) * (H_ELEV - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    elevPath = pts.join(" ");
    elevFill = `0,${H_ELEV} ${elevPath} ${W},${H_ELEV}`;
  }

  const km = totalKm || 1;

  // CP positions — kmMark is already a number from normalizeFirestoreCheckpoints
  const cpPos = hasCps ? cps.map(cp => ({
    ...cp,
    _km: parseFloat(cp.kmMark) || 0,
    pct: Math.min(98, Math.max(2, (parseFloat(cp.kmMark) / km) * 100)),
  })) : [];
  const logistics = deriveRaceLogistics({ checkpoints:cpPos, lifecyclePhase });
  const filteredLogistics = filterRaceLogistics(logistics.rows, logisticsFilter);
  const selectedCheckpoint = filteredLogistics.find(row => row.key === selectedCheckpointKey)
    ?? filteredLogistics[0] ?? null;

  // Elevation at CP position using _elevM if available, else interpolate
  function cpElevY(cp) {
    if (!hasElev) return H_ELEV / 2;
    const e = cp._elevM != null ? cp._elevM
      : (() => {
          const i = Math.round((cp._km / km) * (profile.length - 1));
          return profile[Math.min(i, profile.length - 1)];
        })();
    return H_ELEV - ((e - minE) / (maxE - minE || 1)) * (H_ELEV - 6) - 3;
  }

  // Segment distances
  const segs = cpPos.map((cp, i) => {
    const prev = i === 0 ? 0 : cpPos[i-1]._km;
    return (cp._km - prev).toFixed(1);
  });
  const lastSeg = hasCps
    ? (km - (cpPos[cpPos.length-1]?._km ?? 0)).toFixed(1)
    : null;

  // Official per-segment gain from Mode 2 is the source of truth for CP tables.
  // GPX elevation profile is used only for the visual shape.
  const hasSegmentGain = cpPos.some(cp => cp.segmentElevGain != null);
  const segGains = hasSegmentGain ? cpPos.map(cp => {
    const gain = Number(cp.segmentElevGain);
    if (!Number.isFinite(gain)) return null;
    const rounded = Math.round(gain);
    return rounded > 0 ? `+${rounded}` : "0";
  }) : [];
  const lastSegGain = null;

  // COT display from cotHrsFromStart (hours)
  function cotDisplay(hrs) {
    if (hrs == null || isNaN(hrs)) return null;
    const h = Math.floor(hrs);
    const m = Math.round((hrs - h) * 60);
    return `${h}h${m > 0 ? String(m).padStart(2,"0") : ""}`;
  }

  function officialCutoffDisplay(value) {
    if (!value) return null;
    const text = String(value);
    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})/);
    if (iso) {
      const [, y, mo, d, h, mi] = iso;
      const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(Number(y), Number(mo) - 1, Number(d)).getDay()];
      return `${day} ${h}:${mi}`;
    }
    const match = text.match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(\d{1,2}:\d{2})\s*(AM|PM)?/i);
    if (match) {
      const day = text.match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)/i)?.[0] ?? "";
      return `${day.slice(0,3)} ${match[1]}${match[2] ? ` ${match[2].toUpperCase()}` : ""}`;
    }
    return text.replace(/:\d{2}(?:\.\d+)?(?:Z)?$/, "");
  }

  function serviceLabel(cp) {
    if (cp.hasFood || cp.services?.includes?.("aid_station") || cp.services?.includes?.("aid_station_warm_meal")) return "aid";
    if (cp.isWaterOnly || cp.services?.includes?.("drink_supply")) return "water";
    return "-";
  }

  const hasStartRow = cps.some(cp => String(cp.cpLabel ?? "").toUpperCase() === "START" || Number(cp.kmMark) === 0);
  const hasFinishRow = cps.some(cp => String(cp.cpLabel ?? "").toUpperCase() === "FINISH" || Number(cp.kmMark) === Number(km));
  const checkpointTableRows = [
    ...(hasStartRow ? [] : [{ cpLabel:"START", cpName:"Start", kmMark:0, segmentElevGain:null, cotHrsFromStart:null, cutoffArrivalDatetime:null, hasFood:true }]),
    ...cps,
    ...(hasFinishRow ? [] : [{ cpLabel:"FINISH", cpName:"Finish", kmMark:km, segmentElevGain:lastSegGain, cotHrsFromStart:totalCutoffHrs, cutoffArrivalDatetime:null, hasFood:true }]),
  ];

  // Detail panel state (inline expand)

  return (
    <div style={{ width:"100%" }}>

      {/* ── Layer 1: Elevation sparkline ── */}
      {hasElev && (
        <svg viewBox={`0 0 ${W} ${H_ELEV}`}
          style={{ width:"100%", height:H_ELEV, display:"block" }}
          preserveAspectRatio="none">
          <defs>
            <linearGradient id={`eg${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--z-amber)" stopOpacity="0.5"/>
              <stop offset="100%" stopColor="var(--z-amber)" stopOpacity="0.03"/>
            </linearGradient>
          </defs>
          <polygon points={elevFill} fill={`url(#eg${gradientId})`}/>
          <polyline points={elevPath} fill="none" stroke="var(--z-amber)"
            strokeWidth="1.5" strokeLinejoin="round"/>
          {/* CP vertical dashed lines only -- dots shown in track below */}
          {cpPos.map((cp, i) => {
            const x = (cp.pct / 100) * W;
            return (
              <line key={i} x1={x} y1={0} x2={x} y2={H_ELEV}
                stroke={cp.hasFood ? "rgba(var(--z-accent-rgb), 0.3)" : "rgba(var(--z-dim-rgb), 0.3)"}
                strokeWidth="0.8" strokeDasharray="2,3"/>
            );
          })}
          {/* Start */}
          <circle cx={0}
            cy={hasElev ? H_ELEV - ((profile[0]-minE)/(maxE-minE||1))*(H_ELEV-6)-3 : H_ELEV/2}
            r="3.5" fill="var(--z-accent)"/>
          {/* Finish */}
          <circle cx={W}
            cy={hasElev ? H_ELEV - ((profile[profile.length-1]-minE)/(maxE-minE||1))*(H_ELEV-6)-3 : H_ELEV/2}
            r="3.5" fill="var(--z-red)"/>
        </svg>
      )}

      {/* ── Layer 1: CP dot track ── */}
      {hasCps && (
        <div style={{ position:"relative", height:22, marginTop:2 }}>
          <div style={{ position:"absolute", top:7, left:6, right:6,
            height:1, background:"var(--z-border-muted)" }}/>
          {/* Start dot */}
          <div style={{ position:"absolute", top:3, left:2,
            width:9, height:9, borderRadius:"50%", background:"var(--z-accent)" }}/>
          {/* CP dots */}
          {cpPos.map((cp, i) => {
            const logisticsRow = logistics.rows.find(row => row.label === cp.cpLabel && row.kmMark === cp._km);
            return (
            <button key={i} title={`${cp.cpLabel} - ${cp._km}km`}
              aria-label={`${cp.cpLabel} ${cp._km}km`}
              onClick={() => {
                setSelectedCheckpointKey(logisticsRow?.key ?? null);
                if (!showDetail) onToggleDetail?.();
              }}
              style={{ position:"absolute", top:-4,
                left:`calc(${cp.pct}% - 11px)`,
                width:22, height:22, borderRadius:"50%",
                padding:6, cursor:"pointer", background:"transparent", border:0 }}>
              <span style={{ display:"block", position:"relative", width:10, height:10, borderRadius:"50%",
                background: cp.hasFood ? "var(--z-accent)" : "var(--z-card)",
                border:`2px solid ${cp.hasFood ? "var(--z-accent)" : "var(--z-dim)"}` }}>
              {cp.hasDroppingBag && (
                <span style={{ position:"absolute", top:-3, right:-3,
                  width:5, height:5, borderRadius:1,
                  background:"var(--z-purple)", border:"1px solid var(--z-purple)" }}/>
              )}
              </span>
            </button>
          );})}
          {/* Finish */}
          <div style={{ position:"absolute", top:3, right:2,
            width:9, height:9, borderRadius:2, background:"var(--z-red)" }}/>
        </div>
      )}

      {/* ── Layer 1→2: Detail toggle button ── */}
      {hasCps && (
        <button onClick={onToggleDetail}
          style={{ marginTop:6, width:"100%", padding:"5px 0",
            background:"transparent", border:"1px solid var(--z-border-muted)",
            borderRadius:5, color:"var(--z-dim)", fontSize:9,
            fontFamily:"monospace", letterSpacing:"0.12em",
            cursor:"pointer", display:"flex", alignItems:"center",
            justifyContent:"center", gap:5 }}>
          <span style={{ color: showDetail ? "var(--z-accent)" : "var(--z-dim)" }}>
            {showDetail ? "^" : "v"}
          </span>
          {showDetail
            ? (lang === "vi" ? "ẨN LOGISTICS" : "HIDE LOGISTICS")
            : logistics.detailPriority === "high"
              ? (lang === "vi" ? "CHECKPOINT & DROP BAG" : "CHECKPOINT & DROP BAG")
              : (lang === "vi" ? "CHI TIẾT CUNG ĐƯỜNG" : "COURSE DETAIL")} - {cps.length} CPs
        </button>
      )}

      {/* ── Layer 2: Full CP detail table ── */}
      {hasCps && showDetail && (
        <div style={{ marginTop:6, borderTop:"1px solid var(--z-border)", paddingTop:6 }}>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:5, marginBottom:8 }}>
            {[
              [lang === "vi" ? "CHECKPOINT" : "CHECKPOINTS", logistics.summary.checkpointCount],
              ["DROP BAG", logistics.summary.dropBagCount],
              [lang === "vi" ? "COT COVER" : "CUTOFF COVER", `${logistics.summary.cutoffCoveragePct}%`],
            ].map(([label, value]) => (
              <div key={label} style={{ border:"1px solid var(--z-border)", borderRadius:5, padding:"6px 5px", textAlign:"center" }}>
                <div style={{ fontSize:8, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.08em" }}>{label}</div>
                <div style={{ fontSize:14, color:"var(--z-t1)", fontFamily:"var(--z-font-serif)" }}>{value}</div>
              </div>
            ))}
          </div>

          <div style={{ display:"flex", gap:5, marginBottom:7 }}>
            {[
              ["all", lang === "vi" ? "TẤT CẢ" : "ALL"],
              ["drop_bag", `DROP BAG (${logistics.summary.dropBagCount})`],
              ["cutoff", lang === "vi" ? "CÓ COT" : "WITH CUTOFF"],
            ].map(([id, label]) => (
              <button key={id} onClick={() => { setLogisticsFilter(id); setSelectedCheckpointKey(null); }} style={{
                flex:1, padding:"5px 4px", borderRadius:4, cursor:"pointer", fontSize:8, fontFamily:"monospace",
                color:logisticsFilter === id ? "var(--z-accent)" : "var(--z-dim)",
                background:logisticsFilter === id ? "rgba(var(--z-accent-rgb), 0.07)" : "transparent",
                border:`1px solid ${logisticsFilter === id ? "rgba(var(--z-accent-rgb), 0.3)" : "var(--z-border-muted)"}`,
              }}>{label}</button>
            ))}
          </div>

          <div style={{ display:"flex", gap:5, overflowX:"auto", paddingBottom:5, marginBottom:6 }}>
            {filteredLogistics.length ? filteredLogistics.map(row => (
              <button key={row.key} onClick={() => setSelectedCheckpointKey(row.key)} style={{
                minWidth:72, padding:"6px 7px", borderRadius:5, cursor:"pointer", textAlign:"left",
                background:selectedCheckpoint?.key === row.key ? "rgba(var(--z-purple-rgb), 0.08)" : "transparent",
                border:`1px solid ${selectedCheckpoint?.key === row.key ? "rgba(var(--z-purple-rgb), 0.35)" : "var(--z-border-muted)"}`,
                color:"var(--z-t2)", fontFamily:"monospace", fontSize:9,
              }}>
                <strong style={{ display:"block", color:row.hasDroppingBag ? "var(--z-purple)" : "var(--z-t1)" }}>{row.label}{row.hasDroppingBag ? " · DB" : ""}</strong>
                <span style={{ color:"var(--z-dim)" }}>{row.kmMark} km</span>
              </button>
            )) : <div style={{ fontSize:9, color:"var(--z-dim)", fontFamily:"monospace" }}>{lang === "vi" ? "Không có checkpoint phù hợp." : "No matching checkpoints."}</div>}
          </div>

          {selectedCheckpoint && (
            <div style={{ border:"1px solid rgba(var(--z-purple-rgb), 0.2)", borderRadius:6, padding:"8px 9px", marginBottom:8 }}>
              <div style={{ display:"flex", justifyContent:"space-between", gap:8, marginBottom:5 }}>
                <div style={{ color:"var(--z-t1)", fontSize:11, fontFamily:"monospace", fontWeight:700 }}>{selectedCheckpoint.label} · {selectedCheckpoint.name}</div>
                <span style={{ color:selectedCheckpoint.provenance === "official_registry" ? "var(--z-accent)" : "var(--z-dim)", fontSize:8, fontFamily:"monospace", whiteSpace:"nowrap" }}>
                  {selectedCheckpoint.provenance === "official_registry" ? (lang === "vi" ? "BTC / REGISTRY" : "OFFICIAL REGISTRY") : selectedCheckpoint.provenance.toUpperCase()}
                </span>
              </div>
              <div style={{ display:"flex", flexWrap:"wrap", gap:"4px 10px", fontSize:9, color:"var(--z-muted)", fontFamily:"monospace" }}>
                <span>KM {selectedCheckpoint.kmMark}</span>
                <span>COT {cotDisplay(selectedCheckpoint.cotHrsFromStart) ?? "—"}</span>
                <span>{lang === "vi" ? "CUT-OFF" : "CUT-OFF"} {officialCutoffDisplay(selectedCheckpoint.cutoffArrivalDatetime) ?? "—"}</span>
                <span style={{ color:selectedCheckpoint.hasDroppingBag ? "var(--z-purple)" : "var(--z-dim)" }}>DROP BAG {selectedCheckpoint.hasDroppingBag ? "YES" : "NO"}</span>
              </div>
              <div style={{ marginTop:5, color:"var(--z-dim)", fontSize:8.5, fontFamily:"monospace" }}>
                {selectedCheckpoint.services.length ? selectedCheckpoint.services.join(" · ").replaceAll("_", " ") : (lang === "vi" ? "Chưa có dữ liệu dịch vụ." : "No service data published.")}
              </div>
            </div>
          )}

          <button onClick={() => setShowTechnicalTable(value => !value)} style={{
            width:"100%", marginBottom:showTechnicalTable ? 8 : 0, padding:"5px 0", cursor:"pointer",
            border:"1px solid var(--z-border-muted)", borderRadius:5, background:"transparent",
            color:"var(--z-dim)", fontSize:8, fontFamily:"monospace", letterSpacing:"0.08em",
          }}>
            {showTechnicalTable
              ? (lang === "vi" ? "ẨN BẢNG KỸ THUẬT" : "HIDE TECHNICAL TABLE")
              : (lang === "vi" ? "MỞ BẢNG KỸ THUẬT" : "OPEN TECHNICAL TABLE")}
          </button>

          {showTechnicalTable && <>
          <div style={{ overflowX:"auto", WebkitOverflowScrolling:"touch" }}>
            <table style={{ borderCollapse:"collapse", fontSize:9,
              fontFamily:"monospace",
              minWidth: cpPos.length * 48 + 52 }}>
            <thead>
              <tr>
                <td style={{ width:44, color:"var(--z-dim)",
                  letterSpacing:"0.08em", paddingBottom:4,
                  paddingRight:4, position:"sticky", left:0,
                  background:"var(--z-card)" }}></td>
                {cpPos.map((cp, i) => (
                  <td key={i} style={{ width:48, textAlign:"center",
                    color: cp.hasFood ? "var(--z-accent)" : "var(--z-muted)",
                    fontWeight:700, letterSpacing:"0.04em",
                    paddingBottom:4,
                    borderLeft:"1px solid var(--z-border)",
                    paddingLeft:3, paddingRight:3 }}>
                    {cp.cpLabel}
                  </td>
                ))}
                <td style={{ width:48, textAlign:"center",
                  color:"var(--z-red)", fontWeight:700,
                  borderLeft:"1px solid var(--z-border)",
                  paddingLeft:3, paddingBottom:4 }}>FIN</td>
              </tr>
            </thead>
            <tbody>
              {[
                {
                  label:"KM",
                  vals: cpPos.map(cp => cp._km),
                  fin: km,
                  color:"var(--z-t2)",
                },
                {
                  label:"SEG",
                  vals: segs.map(s => `+${s}`),
                  fin: `+${lastSeg}`,
                  color:"var(--z-muted)",
                },
                ...(hasSegmentGain ? [{
                  label:"D+",
                  vals: segGains.map(g => g ?? "-"),
                  fin: lastSegGain ?? "-",
                  color:"var(--z-amber)",
                  dimFn: v => v === "-",
                }] : []),
                {
                  label:"COT",
                  vals: cpPos.map(cp => cotDisplay(cp.cotHrsFromStart) ?? "-"),
                  fin: totalCutoffHrs ? fmtCutoff(totalCutoffHrs) : "-",
                  color:"var(--z-amber)",
                  finColor:"var(--z-amber)",
                  dimFn: v => v === "-",
                },
              ].map(({ label, vals, fin, color, finColor, dimFn }) => (
                <tr key={label}>
                  <td style={{ color:"var(--z-dim)", letterSpacing:"0.08em",
                    padding:"3px 4px 3px 0",
                    position:"sticky", left:0,
                    background:"var(--z-card)" }}>{label}</td>
                  {vals.map((v, i) => (
                    <td key={i} style={{ textAlign:"center",
                      color: dimFn?.(v) ? "var(--z-border-muted)" : color,
                      borderLeft:"1px solid var(--z-border)",
                      padding:"3px" }}>{v}</td>
                  ))}
                  <td style={{ textAlign:"center",
                    color: dimFn?.(fin) ? "var(--z-border-muted)" : (finColor ?? color),
                    borderLeft:"1px solid var(--z-border)",
                    padding:"3px" }}>{fin}</td>
                </tr>
              ))}
            </tbody>
            </table>
          </div>

          <div style={{ marginTop:8, fontSize:9, color:"var(--z-dim)",
            fontFamily:"monospace", letterSpacing:"0.08em" }}>
            CHECKPOINT TABLE
          </div>
          <div style={{ maxHeight:220, overflowY:"auto", overflowX:"hidden",
            border:"1px solid var(--z-border)", borderRadius:5, marginTop:5 }}>
            <table style={{ width:"100%", tableLayout:"fixed", borderCollapse:"collapse",
              fontSize:8.5, fontFamily:"monospace" }}>
              <colgroup>
                <col style={{ width:"9%" }} />
                <col style={{ width:"23%" }} />
                <col style={{ width:"11%" }} />
                <col style={{ width:"11%" }} />
                <col style={{ width:"12%" }} />
                <col style={{ width:"18%" }} />
                <col style={{ width:"16%" }} />
              </colgroup>
              <thead>
                <tr style={{ color:"var(--z-dim)", letterSpacing:"0.08em" }}>
                  {["CP", "NAME", "KM", "D+", "COT", "CUT-OFF", "SERVICE"].map(h => (
                    <th key={h} style={{ padding:"5px 4px", textAlign:h === "NAME" ? "left" : "center",
                      borderBottom:"1px solid var(--z-border)", fontWeight:700 }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {checkpointTableRows.map((cp, i) => {
                  const dPlus = typeof cp.segmentElevGain === "number"
                    ? `+${Math.round(cp.segmentElevGain)}`
                    : (typeof cp.segmentElevGain === "string" ? cp.segmentElevGain : "-");
                  return (
                    <tr key={`${cp.cpLabel}-${i}`} style={{ borderBottom:"1px solid rgba(var(--z-border-rgb), 0.75)" }}>
                      <td style={{ padding:"5px 4px", color:"var(--z-t1)", fontWeight:700, textAlign:"left",
                        whiteSpace:"nowrap" }}>{cp.cpLabel}</td>
                      <td title={cp.cpName ?? cp.cpLabel} style={{ padding:"5px 4px", color:"var(--z-muted)",
                        whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                        {cp.cpName ?? cp.cpLabel}
                      </td>
                      <td style={{ padding:"5px 4px", color:"var(--z-t2)", fontWeight:700, textAlign:"center",
                        whiteSpace:"nowrap" }}>{Number(cp.kmMark ?? 0).toFixed(Number(cp.kmMark ?? 0) % 1 ? 1 : 0)}</td>
                      <td style={{ padding:"5px 4px", color:dPlus === "-" ? "var(--z-dim)" : "var(--z-amber)", fontWeight:700,
                        textAlign:"center", whiteSpace:"nowrap" }}>{dPlus}</td>
                      <td style={{ padding:"5px 4px", color:cp.cotHrsFromStart ? "var(--z-amber)" : "var(--z-dim)", fontWeight:700,
                        textAlign:"center", whiteSpace:"nowrap" }}>{cotDisplay(cp.cotHrsFromStart) ?? "-"}</td>
                      <td style={{ padding:"5px 4px", color:cp.cutoffArrivalDatetime ? "var(--z-t1)" : "var(--z-dim)",
                        textAlign:"center", whiteSpace:"nowrap" }}>{officialCutoffDisplay(cp.cutoffArrivalDatetime) ?? "-"}</td>
                      <td style={{ padding:"5px 4px", color:serviceLabel(cp) === "-" ? "var(--z-dim)" : "var(--z-accent)",
                        fontWeight:700, textAlign:"center", whiteSpace:"nowrap" }}>{serviceLabel(cp)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Legend */}
          <div style={{ display:"flex", gap:10, marginTop:6,
            paddingTop:4, borderTop:"1px solid var(--z-border)" }}>
            {[[true,"var(--z-accent)","SERVICES"],[false,"var(--z-dim)","WATER ONLY"]].map(([f,c,l]) => (
              <div key={l} style={{ display:"flex", alignItems:"center", gap:3 }}>
                <div style={{ width:7, height:7, borderRadius:"50%",
                  background: f ? "var(--z-accent)" : "var(--z-card)",
                  border:`1.5px solid ${c}` }}/>
                <span style={{ fontSize:8, color:"var(--z-dim)", fontFamily:"monospace" }}>{l}</span>
              </div>
            ))}
            <div style={{ display:"flex", alignItems:"center", gap:3 }}>
              <div style={{ width:6, height:6, borderRadius:1, background:"var(--z-purple)" }}/>
              <span style={{ fontSize:8, color:"var(--z-dim)", fontFamily:"monospace" }}>DROP BAG</span>
            </div>
          </div>
          </>}
        </div>
      )}
    </div>
  );
}


export default function RacePage({ uid, initialTab, initialRaceId }) {
  const { t, lang } = useLang();
  const initialMode = initialTab === "journey" ? "races" : initialTab === "prepare" ? "checklist" : (initialTab ?? "races");
  const [mode,       setMode]       = useState(initialMode);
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
  const [focusRaceId, setFocusRaceId] = useState(null);
  const [offlineBundles, setOfflineBundles] = useState([]);

  const [envFeatures,    setEnvFeatures]    = useState(null);
  const [envWeatherData, setEnvWeatherData] = useState(null);
  const [savedSnapshot,  setSavedSnapshot]  = useState(null);
  const [activeRaceId,   setActiveRaceId]   = useState(initialRaceId ?? null);

  // D3-S4: registry-linked race data (checkpoints + gear) for engine builders
  const [_checkpoints,  setCheckpoints]  = useState([]);   // normalized CP array from Firestore
  const [_registryGear, setRegistryGear] = useState(null); // { mandatory:[], recommended:[] } | null
  const [expandedRaceId,   setExpandedRaceId]   = useState(null); // MY RACES collapsed/expanded
  const [courseDetailOpen, setCourseDetailOpen] = useState(false); // CourseProfile detail toggle
  const [prepPreviewOpen, setPrepPreviewOpen] = useState(false);
  const [_elevationProfile, setElevationProfile] = useState([]);  // GPX elevation from registry race doc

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

  // D3-S4: load checkpoints + registry gear + elevation profile
  async function loadCheckpointsForRace(raceDocId) {
    try {
      const raceWithCps = await loadRaceWithCheckpoints(uid, raceDocId);
      if (!raceWithCps) return;
      // Mirror userRaceDb._estimateCutoffDatetime: _snapshot.startDate ?? raceDate
      const _snap   = raceWithCps._snapshot ?? {};
      const _rdRaw  = raceWithCps.raceDate;
      const _rdStr  = _rdRaw
        ? (_rdRaw?.toDate ? _rdRaw.toDate() : new Date(_rdRaw)).toISOString().split('T')[0]
        : null;
      const _sdDate = _snap.startDate ?? _rdStr;
      const _sdTime = _snap.startTime ?? raceWithCps.startTime ?? "08:00";
      // Pre-convert Firestore Timestamps in checkpoint cutoff fields
      const normalizedCpDocs = (raceWithCps._checkpoints ?? []).map(cp => ({
        ...cp,
        cutoffArrivalDatetime:   cp.cutoffArrivalDatetime?.toDate
          ? cp.cutoffArrivalDatetime.toDate().toISOString()
          : (cp.cutoffArrivalDatetime ?? null),
        cutoffDepartureDatetime: cp.cutoffDepartureDatetime?.toDate
          ? cp.cutoffDepartureDatetime.toDate().toISOString()
          : (cp.cutoffDepartureDatetime ?? null),
      }));
      const cps = normalizeFirestoreCheckpoints(normalizedCpDocs, _sdDate, _sdTime);
      setCheckpoints(cps);
      // Sync real CP count into form
      if (cps.length > 0) {
        setForm(prev => ({ ...prev, checkpointCount: String(cps.length) }));
      }
      // Load registry race doc once — used for both elevation profile and gear refs
      let regRace = null;
      if (raceWithCps.eventId && raceWithCps.editionId && raceWithCps.raceId) {
        try {
          regRace = await getRegistryRace(raceWithCps.eventId, raceWithCps.editionId, raceWithCps.raceId);
        } catch { /* optional */ }
      }

      const publishedRevision = Number(regRace?.revision ?? 0);
      const appliedRevision = Number(raceWithCps.activeRaceAnalysisRevision ?? raceWithCps.registryRevision ?? 0);
      if (publishedRevision > appliedRevision) {
        try {
          await recomputeRaceCampaign(uid, raceDocId, { triggeredBy: "registry_revision_published" });
          setRaces(await getRaces(uid));
        } catch (refreshError) {
          console.warn("[D5.4] registry reassessment failed:", refreshError.message);
        }
      }

      // Elevation: 1) full GPX profile (smooth), 2) sparse CP elevations
      let elevLoaded = false;
      if (regRace?.elevationProfile?.length >= 3) {
        setElevationProfile(regRace.elevationProfile);
        elevLoaded = true;
      }
      if (!elevLoaded) {
        const cpElevs = cps.filter(cp => cp._elevM != null && !isNaN(cp._elevM)).map(cp => cp._elevM);
        if (cpElevs.length >= 3) setElevationProfile(cpElevs);
      }

      // Registry gear — read from registry race doc (source of truth), not _snapshot
      // _snapshot does NOT store mandatoryGear/recommendedGear (snapshot = scalar fields only)
      const mandatoryRefs   = regRace?.mandatoryGear   ?? [];
      const recommendedRefs = regRace?.recommendedGear ?? [];
      if (mandatoryRefs.length > 0 || recommendedRefs.length > 0) {
        try {
          const enriched = await loadEnrichedGearItems(mandatoryRefs, recommendedRefs);
          setRegistryGear(enriched.mandatory.length > 0 || enriched.recommended.length > 0 ? enriched : null);
        } catch (gearErr) {
          console.warn("[D3-S4] gear enrich failed, falling back to engine-only:", gearErr.message);
          setRegistryGear(null);
        }
      } else {
        setRegistryGear(null);
      }
    } catch (e) {
      console.warn("[D3-S4] loadCheckpointsForRace failed:", e.message);
      setCheckpoints([]);
      setRegistryGear(null);
    }
  }

  function loadRaceToForm(race) {
    // Environment snapshots are campaign-scoped; never carry race A into race B.
    setEnvFeatures(null);
    setEnvWeatherData(null);
    setSavedSnapshot(null);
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
    // D3-S4: reset stale CP/gear/elevation data, then async-load for registry races
    setCheckpoints([]);
    setRegistryGear(null);
    setElevationProfile([]);
    setCourseDetailOpen(false);
    if (race.eventId && race.id) {
      loadCheckpointsForRace(race.id);
    }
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
    listOfflineRaceBundles(uid).then(setOfflineBundles).catch(() => {});
    getRaces(uid).then(async r => {
      setRaces(r);
      // Active race must match the primary card sort, otherwise GPX/CP detail loads for a different race.
      const intended = initialRaceId ? r.find(race => race.id === initialRaceId) : null;
      const upcoming = intended ?? getPrimaryRace(r);
      if (upcoming) setActiveRaceId(upcoming.id);
      try {
        const activities = await getActivitiesForDisplay(db, uid, 200);
        const changes = await reconcileRaceOutcomes(uid, { races: r, activities });
        if (changes.some(change => change.action === "auto_applied")) {
          const updatedRaces = await getRaces(uid);
          setRaces(updatedRaces);
          await reconcileActivePlanRaceContext(uid, {
            races: updatedRaces,
            focusRaceId,
            reason: "race_outcome_inferred",
          });
        }
      } catch (error) {
        console.warn("[RacePage] outcome reconciliation:", error);
      }
    }).catch(console.error);
    getAthleteProfile(uid).then(p => {
      if (p?._features) setAthlFeat(p._features);
      if (p) setRawProfile(p);
    }).catch(() => {});
    getRecentWeeklySignals(uid, 1).then(w => { if (w[0]?._features) setWeekFeat(w[0]._features); }).catch(() => {});
    getRaceHistory(uid).then(h => setRaceHistory(h)).catch(() => {});
    getRaceFocus(uid).then(focus => setFocusRaceId(focus?.campaignId ?? null)).catch(() => {});
  }, [uid, initialRaceId]);

  useEffect(() => {
    if (!focusRaceId || initialRaceId || races.length === 0) return;
    const resolution = resolvePlanningRace(races, { focusRaceId });
    if (resolution.source === "user_confirmed_target" && resolution.race) setActiveRaceId(resolution.race.id);
  }, [focusRaceId, initialRaceId, races]);

  useEffect(() => {
    if (!uid || !activeRaceId) return;
    getEnvironmentSnapshot(uid, activeRaceId)
      .then(snap => {
        if (snap) {
          setSavedSnapshot(snap);
          setEnvFeatures(snap.envFeatures ?? null);
          setEnvWeatherData(snap.weatherData ?? null);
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
            setEnvFeatures(race.environment.envFeatures);
            setEnvWeatherData(race.environment.weatherData ?? null);
          } else {
            setSavedSnapshot(null);
            setEnvFeatures(null);
            setEnvWeatherData(null);
          }
        }
      })
      .catch(() => {});
  }, [uid, activeRaceId, races]);

  // Auto-populate form on initial load (activeRaceId set by getRaces but form still empty)
  useEffect(() => {
    if (!activeRaceId || races.length === 0) return;
    if (editingRaceId === activeRaceId && form.distanceKm) return;
    const r = races.find(x => x.id === activeRaceId);
    if (r) loadRaceToForm(r);
  }, [activeRaceId, races, editingRaceId, form.distanceKm]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!form.distanceKm) { setLiveRSI(null); setLivePred(null); return; }

    // D3-S4: when registry CPs are loaded, prefer builder-based input path
    let hasRegistryCps = _checkpoints.length > 0 && !!form.eventId;

    let structure, environment;
    if (hasRegistryCps) {
      // Build engine input from registry race doc + real checkpoints
      try {
        const raceDoc = races.find(r => r.id === activeRaceId) ?? {};
        const engineInput = buildRaceEngineInput({
          ...raceDoc,
          _checkpoints,
          structure: {
            ...(raceDoc.structure ?? {}),
            distanceKm:    toNum(form.distanceKm),
            verticalGainM: toNum(form.verticalGainM),
          },
        });
        structure = engineInput.structure;
      } catch (e) {
        console.warn("[D3-S4] buildRaceEngineInput failed, falling back:", e.message);
        hasRegistryCps = false; // will fall through to legacy path
      }
    }

    if (!hasRegistryCps) {
      structure = {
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
    }

    environment = {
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
          fuelingLearningProfile: raceHistory.learningProfile ?? null,
        };

        // D3-S4: use buildFuelingRaceData when registry CPs available
        let raceInput;
        if (_checkpoints.length > 0 && form.eventId) {
          try {
            const raceDoc = races.find(r => r.id === activeRaceId) ?? {};
            raceInput = buildFuelingRaceData(
              { ...raceDoc, _checkpoints },
              { temperature: toNum(form.avgTempCelsius), humidity: toNum(form.humidityPercent) }
            );
          } catch (e) {
            console.warn("[D3-S4] buildFuelingRaceData failed, falling back:", e.message);
            raceInput = null;
          }
        }
        if (!raceInput) {
          raceInput = {
            distanceKm:           toNum(form.distanceKm),
            verticalGainM:        toNum(form.verticalGainM),
            expectedFinishHrs:    null,
            checkpointCount:      toNum(form.checkpointCount) || 5,
            maxTempCelsius:       toNum(form.maxTempCelsius),
            humidityPercent:      toNum(form.humidityPercent),
            cpFoodAvailability:   form.cpFoodAvailability,
          };
        }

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
  }, [form, athlFeat, weekFeat, envFeatures, rawProfile, raceHistory, _checkpoints]);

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

      if (raceId) {
        const artifact = await recomputeRaceCampaign(uid, raceId, {
          triggeredBy: editingRaceId ? "race_updated" : "race_selected",
        });
        setLiveRSI(artifact.raceAnalysis.outputs);
        setLivePred(artifact.readiness.outputs);
      }

      const fresh = await getRaces(uid);
      setRaces(fresh);
      await reconcileActivePlanRaceContext(uid, {
        races: fresh,
        focusRaceId,
        reason: editingRaceId ? "race_updated" : "race_added",
      }).catch(error => console.warn("[RacePage] plan continuity reconciliation:", error));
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
      await reconcileActivePlanRaceContext(uid, {
        races: fresh,
        focusRaceId,
        reason: "race_deleted",
      }).catch(error => console.warn("[RacePage] plan continuity reconciliation:", error));
      if (editingRaceId === raceId) { resetForm(); }
      if (activeRaceId === raceId) setActiveRaceId(null);
    } catch (e) { console.error(e); }
  }

  async function refreshRaces() {
    try {
      const fresh = await getRaces(uid);
      setRaces(fresh);
      await reconcileActivePlanRaceContext(uid, {
        races: fresh,
        focusRaceId,
        reason: "race_outcome_changed",
      }).catch(error => console.warn("[RacePage] plan continuity reconciliation:", error));
      await getRaceHistory(uid).then(h => setRaceHistory(h));
    } catch (e) { console.error(e); }
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  const raceTabs = [
    ["journey", lang === "vi" ? "HÀNH TRÌNH" : "JOURNEY"],
    ["prepare", lang === "vi" ? "CHUẨN BỊ" : "PREPARATION"],
  ];
  const planningResolution = resolvePlanningRace(races, { focusRaceId });
  const contextRace = planningResolution.race ?? getPrimaryRace(races, focusRaceId);
  const contextPrepLeadDays = contextRace?.lifecycle?.prepLeadDays ?? (contextRace ? calculatePrepLeadDays({
    race: { distanceKm:contextRace.structure?.distanceKm ?? contextRace._snapshot?.distanceKm },
    raceAnalysis:contextRace._rsi ?? {},
    athleteExperience:rawProfile?.experience ?? {},
    mandatoryGearCount:_registryGear?.mandatory?.length ?? 0,
  }) : 30);
  const contextLifecycle = contextRace?.lifecycle ?? (contextRace ? deriveRaceCampaignLifecycle({
    commitment:getRacePlanningStatus(contextRace),
    raceDate:contextRace.raceDate,
    status:contextRace.status,
    publicationStage:contextRace._rsi?.publicationStage ?? "announced",
    prepLeadDays:contextPrepLeadDays,
  }) : null);
  const handlePlanningRaceCancelled = async cancelledRace => {
    if (planningResolution.race?.id !== cancelledRace.id) return;
    const remaining = races.map(race => race.id === cancelledRace.id
      ? { ...race, status: "cancelled", commitment: "cancelled" }
      : race);
    await reconcileActivePlanRaceContext(uid, {
      races: remaining,
      focusRaceId,
      reason: "registered_race_cancelled",
    });
  };

  async function doOverride(nextStatus) {
    setBusy(true);
    try {
      await setRaceOutcome(uid, race.id, {
        status: nextStatus,
        source: "user",
        reason: "user_override",
        evidence: race.outcome?.evidence ?? null,
      });
      setOverrideOpen(false);
      onStatusChanged?.();
    } catch (error) { console.error(error); }
    finally { setBusy(false); }
  }
  const handleModeChange = (id) => {
    setMode(id === "prepare" ? "checklist" : "races");
    setError(null);
    if (id === "journey" && uid && activeRaceId) {
      getEnvironmentSnapshot(uid, activeRaceId)
        .then(snap => { if (snap) setSavedSnapshot(snap); })
        .catch(() => {});
    }
  };

  return (
    <div style={S.page}>
      <PageHeader
        title={lang === "vi" ? "CUỘC ĐUA" : "RACE"}
        meta={lang === "vi" ? "RSI · DỰ ĐOÁN · CHECKLIST" : "RSI · PREDICTION · CHECKLIST"}
      />

      <TabBar tabs={raceTabs} active={mode === "checklist" ? "prepare" : "journey"} onChange={handleModeChange} />

      <RaceContextStrip
        race={contextRace} lifecycle={contextLifecycle} lang={lang}
        onJourney={() => setMode("races")} onPreparation={() => setMode("checklist")}
      />

      <ErrorBanner message={error}/>

      {/* ── RSI CALC ── */}
      {mode === "rsi" && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} style={{ paddingBottom:32 }}>
          <Button onClick={() => setMode("races")} style={{ marginBottom:10 }}>← {lang === "vi" ? "Hành trình" : "Journey"}</Button>

          {/* Race list picker — hiện registered races, fallback to all non-terminal */}
          {(() => {
            const pickable = races.filter(r => !TERMINAL_STATUSES.includes(r.status));
            if (pickable.length === 0) return (
              <EmptyState
                title={t.race.selectRaceFirst ?? "No active races. Add a race first."}
                action={<Button variant="primary" onClick={() => setMode("races")}>{t.race.myRaces}</Button>}
              />
            );
            // If >1 race and none selected yet, show compact picker
            if (pickable.length > 1 && !activeRaceId) return (
              <div style={{ marginBottom:12 }}>
                <div style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.1em", marginBottom:8 }}>
                  {t.race.selectRace ?? "SELECT RACE"}
                </div>
                {pickable.map(r => {
                  const rsi = r._rsi?.raceSeverityIndex ?? 0;
                  const col = rsi >= 80?"var(--z-red)":rsi >= 60?"var(--z-amber)":rsi >= 40?"var(--z-yellow)":"var(--z-accent)";
                  return (
                    <button key={r.id} onClick={() => { loadRaceToForm(r); }}
                      style={{ width:"100%", padding:"10px 14px", marginBottom:6, textAlign:"left",
                        background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:8, cursor:"pointer",
                        display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                      <div>
                        <div style={{ fontSize:13, color:"var(--z-t1)", fontFamily:"monospace", marginBottom:2 }}>{r.name}</div>
                        <div style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace" }}>
                          {r.structure?.distanceKm}km · {r.totalCutoffHrs ? r.totalCutoffHrs+"h COT" : ""}
                        </div>
                      </div>
                      <div style={{ fontSize:22, fontFamily:"var(--z-font-serif)", color:col }}>{rsi}</div>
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
            const rsiCol = rsiScore >= 80 ? "var(--z-red)" : rsiScore >= 60 ? "var(--z-amber)" : rsiScore >= 40 ? "var(--z-yellow)" : "var(--z-accent)";
            const cutoffLabel = activeRace._rsi?.cutoffStructureAuto ?? liveRSI?.cutoffStructureAuto;
            const cutoffStyle = {
              relaxed: { color:"var(--z-accent)", border:"1px solid rgba(var(--z-accent-rgb), 0.3)", background:"rgba(var(--z-accent-rgb), 0.08)" },
              moderate:{ color:"var(--z-yellow)", border:"1px solid rgba(var(--z-yellow-rgb), 0.3)", background:"rgba(var(--z-yellow-rgb), 0.08)" },
              strict:  { color:"var(--z-amber)", border:"1px solid rgba(var(--z-amber-rgb), 0.3)", background:"rgba(var(--z-amber-rgb), 0.08)" },
              extreme: { color:"var(--z-red)", border:"1px solid rgba(var(--z-red-rgb), 0.3)",  background:"rgba(var(--z-red-rgb), 0.08)"  },
            }[cutoffLabel] ?? {};

            let raceDateStr = "";
            try {
              const d = activeRace.raceDate?.toDate ? activeRace.raceDate.toDate() : new Date(activeRace.raceDate);
              raceDateStr = d.toLocaleDateString(undefined, { day:"2-digit", month:"short", year:"numeric" });
            } catch {}

            return <>
              {/* Race info card — READ ONLY */}
              <ZCard style={{ marginBottom:16 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:12 }}>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:18, color:"var(--z-t1)", fontFamily:"var(--z-font-sans)", fontWeight:800, marginBottom:4 }}>{activeRace.name}</div>
                    <div style={{ fontSize:12, color:"var(--z-muted)", fontFamily:"monospace", marginBottom:6 }}>
                      {raceDateStr && <span style={{ marginRight:10 }}>{raceDateStr}</span>}
                      <span style={{ marginRight:10 }}>· {s.distanceKm}km · {s.verticalGainM}m D+</span>
                    </div>
                    <div style={{ display:"grid", gridTemplateColumns:"repeat(3, minmax(0, 1fr))", gap:8, marginTop:10 }}>
                      {activeRace.totalCutoffHrs && (
                        <div style={S.miniStat}><span>COT</span><strong>{activeRace.totalCutoffHrs}h</strong></div>
                      )}
                      {activeRace.startTime && (
                        <div style={S.miniStat}><span>START</span><strong>{activeRace.startTime}</strong></div>
                      )}
                      {s.checkpointCount && (
                        <div style={S.miniStat}><span>CP</span><strong>{s.checkpointCount}</strong></div>
                      )}
                      {cutoffLabel && (
                        <span style={{ fontSize:11, fontFamily:"monospace", padding:"2px 7px", borderRadius:4, ...cutoffStyle }}>
                          {cutoffLabel.toUpperCase()}
                        </span>
                      )}
                      {s.dropBags?.length > 0 && (
                        <span style={{ fontSize:11, color:"var(--z-purple)", fontFamily:"monospace",
                          background:"rgba(var(--z-purple-rgb), 0.08)", border:"1px solid rgba(var(--z-purple-rgb), 0.3)", padding:"2px 7px", borderRadius:4 }}>
                          📦 {s.dropBags.length} DROP BAG{s.dropBags.length>1?"S":""}
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ textAlign:"right", flexShrink:0, marginLeft:12 }}>
                    <div style={{ fontSize:32, fontFamily:"var(--z-font-serif)", color:rsiCol, lineHeight:1 }}>
                      {rsiScore ?? "—"}
                    </div>
                    <div style={{ fontSize:9, color:rsiCol, fontFamily:"monospace", letterSpacing:"0.1em", opacity:0.8 }}>RSI</div>
                  </div>
                </div>

                <div style={{ display:"flex", gap:6 }}>
                  <Button variant="primary" style={{ flex:1 }} onClick={() => {
                    loadRaceToForm(activeRace);
                    setTimeout(() => setMode("predict"), 80);
                  }}>{t.race.prediction}</Button>
                  <Button onClick={() => { loadRaceToForm(activeRace); setFormMode("edit"); setMode("races"); }}>
                    {t.race.editRace}
                  </Button>
                </div>
                {/* Change race link — shown when multiple active races exist */}
                {races.filter(r => !TERMINAL_STATUSES.includes(r.status)).length > 1 && (
                  <button onClick={() => setActiveRaceId(null)} style={{
                    width:"100%", marginTop:8, padding:"5px 0",
                    background:"transparent", border:"none",
                    color:"var(--z-dim)", fontSize:10, fontFamily:"monospace",
                    letterSpacing:"0.08em", cursor:"pointer", textDecoration:"underline",
                  }}>
                    ↩ {t.race.changeRace ?? "CHANGE RACE"}
                  </button>
                )}
              </ZCard>

              {/* RSI gauge */}
              <ZCard style={{ marginBottom:16 }}>
                <SectionLabel>{t.race.rsiTitle}</SectionLabel>
                {liveRSI ? <>
                  <RSIGauge rsi={liveRSI}/>
                  <ScoreBar label={t.race.rsiTerrain}    value={liveRSI.terrainTechnicalityIndex}           color="var(--z-indigo)"/>
                  <ScoreBar label={t.race.rsiThermal}    value={liveRSI.thermalStressIndex}                 color="var(--z-amber)"/>
                  <ScoreBar label={t.race.rsiAltitude}   value={liveRSI.altitudeStressIndex}                color="var(--z-purple)"/>
                  <ScoreBar label={t.race.rsiCutoff}     value={liveRSI.cutoffPressureIndex}                color="var(--z-red)"/>
                  <ScoreBar label={t.race.rsiNight}      value={Math.round(liveRSI.nightExposureRatio*100)} color="var(--z-indigo)"/>
                  <ScoreBar label={t.race.rsiCheckpoint} value={liveRSI.checkpointComplexityIndex}          color="var(--z-accent)"/>
                </> : (
                  <div style={{ height:74, display:"flex", alignItems:"center", justifyContent:"center" }}>
                    <span style={{ fontSize:12, color:"var(--z-dim)", letterSpacing:"0.1em", fontFamily:"monospace" }}>{t.race.enterData}</span>
                  </div>
                )}
              </ZCard>

              {/* ── Option A: Read-only env snapshot instead of WeatherPanel fetch ── */}
              {savedSnapshot?.envFeatures ? (
                <EnvSnapshotReadOnly
                  snapshot={savedSnapshot}
                  onEditClick={() => { loadRaceToForm(activeRace); setFormMode("edit"); setMode("races"); }}
                />
              ) : (
                // No snapshot yet — nudge user to edit race to fetch weather
                <EmptyState
                  title={t.race.noEnvSnapshot ?? "No weather data for this race."}
                  action={
                    <Button variant="primary" onClick={() => { loadRaceToForm(activeRace); setFormMode("edit"); setMode("races"); }}>
                      {t.race.editToAddWeather ?? "EDIT RACE TO ADD WEATHER"}
                    </Button>
                  }
                />
              )}
            </>;
          })()}
        </motion.div>
      )}

      {/* ── MY RACES ── */}
      {mode === "races" && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} style={{ paddingBottom:32 }}>
          <CampaignJourneyCard
            race={contextRace}
            profile={rawProfile}
            lang={lang}
            onAssess={() => setMode("predict")}
            onPrepare={() => setMode("checklist")}
            onAcknowledge={async () => {
              if (!contextRace?.id) return;
              await acknowledgeRaceUpdate(uid, contextRace.id);
              await refreshRaces();
            }}
          />
          {planningResolution.needsConfirmation && (
            <TargetFocusPrompt
              targets={planningResolution.orderedRaces.filter(race => getRacePlanningStatus(race) === "target")}
              suggestedRaceId={planningResolution.race?.id}
              lang={lang}
              onConfirm={async campaignId => {
                await setRaceFocus(uid, campaignId);
                await reconcileActivePlanRaceContext(uid, {
                  races,
                  focusRaceId: campaignId,
                  reason: "training_focus_changed",
                }).catch(error => console.warn("[RacePage] plan continuity transition:", error));
                setFocusRaceId(campaignId);
                setActiveRaceId(campaignId);
              }}
            />
          )}

          {formMode === "new" && (
            <motion.div initial={{ opacity:0, y:-8 }} animate={{ opacity:1, y:0 }}
              style={{ background:"var(--z-card)", border:"1px solid rgba(var(--z-accent-rgb), 0.2)", borderRadius:10, padding:"16px", marginBottom:14 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
                <SectionLabel style={{ marginBottom:0 }}>
                  {pickerMode === "picker" ? (t.race.addRace ?? "ADD RACE") : t.race.newRace}
                </SectionLabel>
                <button onClick={resetForm} style={{ background:"none", border:"none", color:"var(--z-dim)", fontSize:18, cursor:"pointer" }}>✕</button>
              </div>

              {pickerMode === "picker" ? (
                // 3-step registry picker
                <RacePickerForm
                  t={t} S={S}
                  apfAssessment={rawProfile?.apfAssessment ?? null}
                  experience={rawProfile?.experience ?? {}}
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
                      padding:"6px 10px", background:"rgba(var(--z-bg-rgb), 0.15)",
                      border:"1px solid var(--z-border-muted)", borderRadius:6 }}>
                      <div style={{ display:"flex", gap:5, flex:1, flexWrap:"wrap" }}>
                        {form._snapshot?.raceCategory && (
                          <span style={{ fontSize:10, color:"var(--z-indigo)", fontFamily:"monospace",
                            background:"rgba(var(--z-indigo-rgb), 0.08)", border:"1px solid rgba(var(--z-indigo-rgb), 0.25)",
                            padding:"2px 7px", borderRadius:3, letterSpacing:"0.1em" }}>
                            {form._snapshot.raceCategory}
                          </span>
                        )}
                        {form._snapshot?.difficultyTier && (() => {
                          const dc = { B:"var(--z-accent)", A:"var(--z-yellow)", S:"var(--z-amber)", SS:"var(--z-red)" }[form._snapshot.difficultyTier] ?? "var(--z-muted)";
                          return (
                            <span style={{ fontSize:10, color:dc, fontFamily:"monospace",
                              background:`color-mix(in srgb, ${dc} 6%, transparent)`, border:`1px solid color-mix(in srgb, ${dc} 25%, transparent)`,
                              padding:"2px 7px", borderRadius:3, letterSpacing:"0.1em" }}>
                              TIER {form._snapshot.difficultyTier}
                            </span>
                          );
                        })()}
                        {form._snapshot?.runningStones && (
                          <span style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace",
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
                        color:"var(--z-dim)", fontSize:10, fontFamily:"monospace",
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
              style={{ background:"var(--z-card)", border:"1px solid rgba(var(--z-purple-rgb), 0.25)", borderRadius:10, padding:"16px", marginBottom:14 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
                <SectionLabel style={{ marginBottom:0 }}>{t.race.editRace} · {form.name}</SectionLabel>
                <button onClick={resetForm} style={{ background:"none", border:"none", color:"var(--z-dim)", fontSize:18, cursor:"pointer" }}>✕</button>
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

          {races.length === 0 ? (
            <>
              <p style={S.empty}>{t.race.noRaces}</p>
              {!formMode && (
                <Button
                  variant="primary"
                  onClick={() => { resetForm(); setFormMode("new"); setPickerMode("picker"); }}
                  style={{ width:"100%", marginBottom:14, minHeight:42, borderStyle:"dashed" }}
                >
                  + {t.race.newRace}
                </Button>
              )}
            </>
          ) : (() => {
            // Sort: registered first, then by date ascending, then target
            const sorted = sortRaceCards(races, focusRaceId);

            // Primary race = first non-terminal (registered or target, soonest)
            const primaryIdx = sorted.findIndex(r => !TERMINAL_STATUSES.includes(r.status));

            return <>
              {sorted.map((race, i) => {
              const isPrimary = i === primaryIdx;
              const isExpanded = expandedRaceId === race.id;
              const rsi = race._rsi?.raceSeverityIndex ?? 0;
              const col = rsi >= 80?"var(--z-red)":rsi >= 60?"var(--z-amber)":rsi >= 40?"var(--z-yellow)":"var(--z-accent)";
              const sevLabel = rsi >= 80 ? t.race.sevExtreme : rsi >= 60 ? t.race.sevSevere : rsi >= 40 ? t.race.sevModerate : t.race.sevManageable;

              let dateLabel = t.race.raceCardNoDt;
              let daysUntil = null;
              if (race.raceDate) {
                try {
                  const d = race.raceDate.toDate ? race.raceDate.toDate() : new Date(race.raceDate);
                  dateLabel = t.race.raceCardDate(d.toLocaleDateString(undefined, { day:"2-digit", month:"short", year:"numeric" }));
                  const today = new Date(); today.setHours(0,0,0,0);
                  daysUntil = Math.ceil((d - today) / 86400000);
                } catch {}
              }

              const distKm = race.structure?.distanceKm ?? "—";
              const vertM  = race.structure?.verticalGainM != null ? race.structure.verticalGainM : "—";

              const statusCol = {
                target:"var(--z-indigo)", registered:"var(--z-accent)", completed:"var(--z-muted)",
                cancelled:"var(--z-red)", dnf:"var(--z-amber)", dns:"var(--z-dim)",
              }[race.status] ?? "var(--z-muted)";

              const isTerminal = TERMINAL_STATUSES.includes(race.status);
              const isPlanningRace = planningResolution.race?.id === race.id;
              const isFocusRace = focusRaceId === race.id;
              const priorityMeta = getRacePriorityMeta({
                race,
                isPlanningRace,
                isFocusRace,
                planningSource: planningResolution.source,
                lang,
              });
              const lifecyclePhase = race.lifecycle?.phase ?? (daysUntil != null && daysUntil <= 30 ? "preparation" : "training");
              const phaseGuidance = {
                discovery: lang === "vi" ? "Đánh giá race trước khi cam kết" : "Evaluate before committing",
                training: lang === "vi" ? "Ưu tiên kế hoạch và readiness" : "Prioritize plan and readiness",
                preparation: lang === "vi" ? "Checklist, gear và logistics đã đến lúc" : "Checklist, gear and logistics are now relevant",
                race_week: lang === "vi" ? "Race-week execution" : "Race-week execution",
                race_day: lang === "vi" ? "Race-day mode" : "Race-day mode",
                post_race: lang === "vi" ? "Outcome và bài học hậu race" : "Outcome and post-race learning",
              }[lifecyclePhase];

              if (isPrimary) {
                // ── PRIMARY RACE CARD — intelligence-first ─────────────────
                const snap      = race._snapshot ?? {};
                const rsiData   = race._rsi ?? {};
                // Elevation: from async-loaded _elevationProfile state (async after loadCheckpointsForRace)
                const elevProf  = (activeRaceId === race.id && _elevationProfile.length > 0)
                  ? _elevationProfile
                  : (snap.elevationProfile ?? []);
                const hasGpx    = elevProf.length > 0;
                const terrain   = snap.terrainType ?? race.structure?.terrainType ?? null;
                const diffTier  = snap.difficultyTier ?? null;
                const DIFF_COL  = { B:"var(--z-accent)", A:"var(--z-yellow)", S:"var(--z-amber)", SS:"var(--z-red)" };
                const diffCol   = DIFF_COL[diffTier] ?? "var(--z-muted)";
                const cutStr    = rsiData.cutoffStructureAuto;
                const cutStyle  = {
                  relaxed: {color:"var(--z-accent)",bg:"rgba(var(--z-accent-rgb), 0.08)",border:"rgba(var(--z-accent-rgb), 0.3)"},
                  moderate:{color:"var(--z-yellow)",bg:"rgba(var(--z-yellow-rgb), 0.08)",border:"rgba(var(--z-yellow-rgb), 0.3)"},
                  strict:  {color:"var(--z-amber)",bg:"rgba(var(--z-amber-rgb), 0.08)",border:"rgba(var(--z-amber-rgb), 0.3)"},
                  extreme: {color:"var(--z-red)",bg:"rgba(var(--z-red-rgb), 0.08)",border:"rgba(var(--z-red-rgb), 0.3)"},
                }[cutStr] ?? null;

                // RSI sub-scores for mini bars
                const rsiSubs = [
                  { label:"TERRAIN",    value: rsiData.terrainTechnicalityIndex ?? 0, color:"var(--z-indigo)" },
                  { label:"THERMAL",    value: rsiData.thermalStressIndex ?? 0,        color:"var(--z-amber)" },
                  { label:"CUTOFF",     value: rsiData.cutoffPressureIndex ?? 0,       color:"var(--z-red)" },
                  { label:"ALTITUDE",   value: rsiData.altitudeStressIndex ?? 0,       color:"var(--z-purple)" },
                ];

                // CP timeline + elevation profile data prep
                const cpList  = _checkpoints.length > 0 && activeRaceId === race.id ? _checkpoints : [];
                const cpCount = cpList.length || race.structure?.checkpointCount || snap.cpCount || 0;


                return (
                  <motion.div key={race.id}
                    initial={{ opacity:0, y:6 }} animate={{ opacity:1, y:0 }}
                    style={{ background:"var(--z-card)", border:"1px solid var(--z-border-muted)",
                      borderRadius:8, marginBottom:12, overflow:"hidden" }}>

                    {/* ── TOP BAND: identity + countdown ── */}
                    <div style={{ padding:"16px 16px 12px", borderBottom:"1px solid var(--z-border)" }}>
                      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                        <div style={{ flex:1, marginRight:12 }}>
                          {/* Status + countdown */}
                          <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:5, flexWrap:"wrap" }}>
                            <span style={{ fontSize:9, fontWeight:700, letterSpacing:"0.14em",
                              color: isTerminal ? "var(--z-dim)" : "var(--z-accent)",
                              background: isTerminal ? "rgba(var(--z-dim-rgb), 0.1)" : "rgba(var(--z-accent-rgb), 0.1)",
                              border:`1px solid ${isTerminal ? "rgba(var(--z-dim-rgb), 0.25)" : "rgba(var(--z-accent-rgb), 0.25)"}`,
                              borderRadius:3, padding:"1px 6px", fontFamily:"monospace" }}>
                              {isTerminal ? race.status.toUpperCase() : "● ACTIVE"}
                            </span>
                            <span style={{ fontSize:10, color:statusCol, fontFamily:"monospace",
                              background:`color-mix(in srgb, ${statusCol} 6%, transparent)`, border:`1px solid color-mix(in srgb, ${statusCol} 19%, transparent)`,
                              borderRadius:3, padding:"1px 6px", letterSpacing:"0.06em" }}>
                              {race.status.toUpperCase()}
                            </span>
                            <span style={{ fontSize:10, color:priorityMeta.color, fontFamily:"monospace",
                              background:`color-mix(in srgb, ${priorityMeta.color} 8%, transparent)`, border:`1px solid color-mix(in srgb, ${priorityMeta.color} 24%, transparent)`,
                              borderRadius:3, padding:"1px 6px", letterSpacing:"0.06em" }}>
                              {priorityMeta.label}
                            </span>
                            {daysUntil != null && daysUntil > 0 && (
                              <span style={{ fontSize:11, color:"var(--z-t1)", fontFamily:"var(--z-font-serif)",
                                marginLeft:"auto" }}>
                                {daysUntil}<span style={{ fontSize:9, color:"var(--z-dim)", fontFamily:"monospace", marginLeft:2 }}>D</span>
                              </span>
                            )}
                          </div>
                          {/* Name */}
                          <div style={{ fontSize:18, color:"var(--z-t1)", fontFamily:"var(--z-font-sans)",
                            fontWeight:800, letterSpacing:0, marginBottom:4 }}>
                            {race.name}
                          </div>
                          {/* Date + location */}
                          <div style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace" }}>
                            {dateLabel}
                            {snap.location && (
                              <span style={{ color:"var(--z-dim)", marginLeft:8 }}>· {snap.location}</span>
                            )}
                          </div>
                          {phaseGuidance && (
                            <div style={{ fontSize:10, color:"var(--z-accent)", fontFamily:"monospace", marginTop:6 }}>
                              {phaseGuidance}
                            </div>
                          )}
                          {priorityMeta.detail && (
                            <div style={{ fontSize:10, color:"var(--z-muted)", fontFamily:"monospace", marginTop:4, lineHeight:1.45 }}>
                              {priorityMeta.detail}
                            </div>
                          )}
                        </div>
                        {/* RSI score */}
                        <div style={{ textAlign:"right", flexShrink:0 }}>
                          <div style={{ fontSize:34, fontFamily:"var(--z-font-serif)",
                            color:col, lineHeight:1 }}>{rsi || "—"}</div>
                          <div style={{ fontSize:8, color:col, fontFamily:"monospace",
                            letterSpacing:"0.12em", opacity:0.7 }}>RSI</div>
                          <div style={{ fontSize:9, color:col, fontFamily:"monospace",
                            letterSpacing:"0.08em", marginTop:1 }}>{sevLabel}</div>
                        </div>
                      </div>
                    </div>

                    {/* ── RACE SPECS GRID ── */}
                    <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)",
                      borderBottom:"1px solid var(--z-border)" }}>
                      {[
                        { label:"DIST",    value:`${distKm}km`,               color:"var(--z-t1)" },
                        { label:"D+",      value:`${vertM}m`,                 color:"var(--z-amber)" },
                        { label:"COT",     value: fmtCutoff(race.totalCutoffHrs), color:"var(--z-red)" },
                        { label:"START",   value: race.startTime ?? "—",    color:"var(--z-label)" },
                      ].map(({ label, value, color }) => (
                        <div key={label} style={{ padding:"8px 0", textAlign:"center",
                          borderRight:"1px solid var(--z-border)" }}>
                          <div style={{ fontSize:9, color:"var(--z-dim)", fontFamily:"monospace",
                            letterSpacing:"0.12em", marginBottom:3 }}>{label}</div>
                          <div style={{ fontSize:14, color, fontFamily:"var(--z-font-serif)" }}>{value}</div>
                        </div>
                      ))}
                    </div>

                    {/* Altitude range row */}
                    {_elevationProfile.length > 1 && (
                      <div style={{ display:"flex", justifyContent:"center", alignItems:"center",
                        gap:4, padding:"5px 16px", borderBottom:"1px solid var(--z-border)" }}>
                        <span style={{ fontSize:9, color:"var(--z-dim)", fontFamily:"monospace",
                          letterSpacing:"0.1em" }}>ALT</span>
                        <span style={{ fontSize:10, color:"var(--z-purple)", fontFamily:"monospace" }}>
                          {Math.round(Math.min(..._elevationProfile))}–{Math.round(Math.max(..._elevationProfile))} m
                        </span>
                      </div>
                    )}
                    {/* -- COURSE PROFILE: elevation + CP timeline -- */}
                    {(hasGpx || cpCount > 0) && (
                      <div style={{ borderBottom:"1px solid var(--z-border)", padding:"10px 12px 8px" }}>
                        <div style={{ fontSize:9, color:"var(--z-dim)", fontFamily:"monospace",
                          letterSpacing:"0.12em", marginBottom:6,
                          display:"flex", justifyContent:"space-between" }}>
                          <span>COURSE{cpCount > 0 ? ` · ${cpCount} CPs` : ""}{hasGpx ? " · GPX" : ""}</span>
                          <span style={{ color:"var(--z-dim)", fontFamily:"monospace", fontSize:9 }}>
                            {_elevationProfile.length > 1
                              ? `${Math.round(Math.min(..._elevationProfile))}–${Math.round(Math.max(..._elevationProfile))}m`
                              : (snap.gpxElevationGain ?? vertM) + "m D+"}
                          </span>
                        </div>
                        <CourseProfile
                          profile={elevProf}
                          cps={cpList}
                          totalKm={Number(distKm)}
                          totalCutoffHrs={race.totalCutoffHrs}
                          lifecyclePhase={lifecyclePhase}
                          lang={lang}
                          gradientId={race.id?.slice(-4) ?? "cp"}
                          showDetail={courseDetailOpen}
                          onToggleDetail={() => setCourseDetailOpen(v => !v)}
                        />
                      </div>
                    )}
                    {/* -- RSI SUB-SCORES -- */}                    {/* ── RSI SUB-SCORES ── */}
                    {rsi > 0 && (
                      <div style={{ padding:"10px 16px 8px", borderBottom:"1px solid var(--z-border)" }}>
                        <div style={{ fontSize:9, color:"var(--z-dim)", fontFamily:"monospace",
                          letterSpacing:"0.12em", marginBottom:6 }}>RACE SEVERITY BREAKDOWN</div>
                        <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:"4px 12px" }}>
                          {rsiSubs.map(({ label, value, color }) => (
                            <div key={label} style={{ display:"flex", alignItems:"center", gap:6 }}>
                              <span style={{ fontSize:9, color:"var(--z-dim)", fontFamily:"monospace",
                                letterSpacing:"0.08em", minWidth:50 }}>{label}</span>
                              <div style={{ flex:1, height:3, background:"var(--z-border-muted)", borderRadius:2, overflow:"hidden" }}>
                                <div style={{ width:`${value}%`, height:"100%",
                                  background:color, borderRadius:2 }}/>
                              </div>
                              <span style={{ fontSize:10, color, fontFamily:"monospace", minWidth:22,
                                textAlign:"right" }}>{value}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* ── TAGS ROW: terrain · difficulty · cutoff · multi-night ── */}
                    <div style={{ padding:"8px 16px", borderBottom:"1px solid var(--z-border)",
                      display:"flex", gap:5, flexWrap:"wrap", alignItems:"center" }}>
                      {terrain && (
                        <span style={{ fontSize:10, color:"var(--z-indigo)", background:"rgba(var(--z-indigo-rgb), 0.08)",
                          border:"1px solid rgba(var(--z-indigo-rgb), 0.2)", padding:"2px 7px",
                          borderRadius:3, fontFamily:"monospace", letterSpacing:"0.08em" }}>
                          {terrain.toUpperCase()}
                        </span>
                      )}
                      {diffTier && (
                        <span style={{ fontSize:10, color:diffCol, background:`color-mix(in srgb, ${diffCol} 6%, transparent)`,
                          border:`1px solid color-mix(in srgb, ${diffCol} 25%, transparent)`, padding:"2px 7px",
                          borderRadius:3, fontFamily:"monospace", letterSpacing:"0.08em" }}>
                          TIER {diffTier}
                        </span>
                      )}
                      {cutStr && cutStyle && (
                        <span style={{ fontSize:10, color:cutStyle.color, background:cutStyle.bg,
                          border:`1px solid ${cutStyle.border}`, padding:"2px 7px",
                          borderRadius:3, fontFamily:"monospace", letterSpacing:"0.08em" }}>
                          {cutStr.toUpperCase()} CUTOFF
                        </span>
                      )}
                      {deriveIsMultiDay(race.startTime, race.totalCutoffHrs) && (
                        <span style={{ fontSize:10, color:"var(--z-purple)", background:"rgba(var(--z-purple-rgb), 0.08)",
                          border:"1px solid rgba(var(--z-purple-rgb), 0.2)", padding:"2px 7px",
                          borderRadius:3, fontFamily:"monospace" }}>MULTI-NIGHT</span>
                      )}
                      {snap.runningStones && (
                        <span style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace",
                          background:"rgba(var(--z-bg-rgb), 0.2)", border:"1px solid var(--z-border-muted)",
                          padding:"2px 7px", borderRadius:3 }}>
                          ◈ {snap.runningStones} pts
                        </span>
                      )}
                      <QualificationBadges qualifications={race._snapshot?.qualifications ?? race.qualifications}/>
                    </div>

                    <StaleFlagsBanner race={race} uid={uid} onRecomputed={refreshRaces}/>

                    {/* ── ACTION BAR — compact, tucked at bottom ── */}
                    <div style={{ padding:"10px 16px", display:"flex", gap:6 }}>
                      {!isTerminal ? (<>
                        <Button
                          onClick={() => { loadRaceToForm(race); setFormMode(null); setMode("rsi"); }}
                          style={{ flex:1, color:"var(--z-indigo)", borderColor:"rgba(var(--z-indigo-rgb), 0.25)", background:"rgba(var(--z-indigo-rgb), 0.08)" }}
                        >
                          RSI
                        </Button>
                        <Button
                          variant="primary"
                          onClick={() => { loadRaceToForm(race); setFormMode(null); setTimeout(() => setMode("predict"), 80); }}
                          style={{ flex:2 }}
                        >
                          {t.race.prediction}
                        </Button>
                        <Button onClick={() => { loadRaceToForm(race); setFormMode("edit"); }}>
                          {t.race.editBtn ?? "EDIT"}
                        </Button>
                        <Button variant="danger" onClick={e => { e.stopPropagation();
                          if (window.confirm(t.race?.deleteConfirm ?? `Xóa "${race.name}"?`)) doDeleteRace(race.id); }}>
                          {t.race.deleteBtn ?? "DELETE"}
                        </Button>
                      </>) : (<>
                        <Button style={{ flex:1 }} onClick={() => { loadRaceToForm(race); setFormMode("edit"); }}>
                          {t.race.editBtn ?? "EDIT"}
                        </Button>
                        <Button variant="danger" style={{ flex:1 }} onClick={e => { e.stopPropagation();
                          if (window.confirm(t.race?.deleteConfirm ?? `Xóa "${race.name}"?`)) doDeleteRace(race.id); }}>
                          {t.race.deleteBtn ?? "DELETE"}
                        </Button>
                      </>)}
                    </div>

                    {/* Race status actions: CANCEL only for registered, past races get complete/dnf/dns */}
                    {(race.status === "registered" || isRacePast(race)) && (
                      <div style={{ padding:"0 16px 4px" }}>
                        <RaceActionPanel race={race} uid={uid} onStatusChanged={refreshRaces} onCancelled={handlePlanningRaceCancelled}/>
                      </div>
                    )}
                    {["completed","dnf","dns"].includes(race.status) && (
                      <RaceOutcomePanel race={race} uid={uid} t={{ ...t, lang }} onSaved={refreshRaces}/>
                    )}
                  </motion.div>
                );
              }

              // ── SECONDARY RACE ROW — collapsed, click to expand ─────────
              return (
                <motion.div key={race.id}
                  initial={{ opacity:0, y:4 }} animate={{ opacity:1, y:0 }} transition={{ delay: i * 0.04 }}>

                  {/* Collapsed row — always visible */}
                  <div onClick={() => setExpandedRaceId(isExpanded ? null : race.id)}
                    style={{ display:"flex", alignItems:"center", gap:10, padding:"11px 14px",
                      background: isExpanded ? "var(--z-card)" : "var(--z-panel)",
                      border:`1px solid ${isExpanded ? "var(--z-border-muted)" : "var(--z-border-muted)"}`,
                      borderRadius: isExpanded ? "8px 8px 0 0" : 8,
                      cursor:"pointer", marginBottom: isExpanded ? 0 : 6,
                      transition:"all 0.15s" }}>
                    {/* Status dot */}
                    <div style={{ width:6, height:6, borderRadius:"50%",
                      background: statusCol, flexShrink:0 }}/>
                    {/* Name + date */}
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:13, color: isTerminal ? "var(--z-dim)" : "var(--z-t2)",
                        fontFamily:"var(--z-font-sans)", fontWeight:700, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                        {race.name}
                      </div>
                      <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", marginTop:1 }}>
                        {distKm}km · {vertM}m D+
                        {daysUntil != null && daysUntil > 0 && ` · ${daysUntil}D`}
                      </div>
                    </div>
                    {/* RSI + chevron */}
                    <div style={{ display:"flex", alignItems:"center", gap:8, flexShrink:0 }}>
                      <span style={{ fontSize:9, color:priorityMeta.color, fontFamily:"monospace",
                        background:`color-mix(in srgb, ${priorityMeta.color} 8%, transparent)`,
                        border:`1px solid color-mix(in srgb, ${priorityMeta.color} 22%, transparent)`,
                        padding:"2px 6px", borderRadius:3, letterSpacing:"0.06em" }}>
                        {priorityMeta.label}
                      </span>
                      {rsi > 0 && (
                        <span style={{ fontSize:14, fontFamily:"var(--z-font-serif)", color:col }}>{rsi}</span>
                      )}
                      <span style={{ fontSize:10, color:"var(--z-dim)", transition:"transform 0.2s",
                        transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)" }}>▼</span>
                    </div>
                  </div>

                  {/* Expanded detail */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div initial={{ height:0, opacity:0 }} animate={{ height:"auto", opacity:1 }}
                        exit={{ height:0, opacity:0 }} transition={{ duration:0.2 }}
                        style={{ overflow:"hidden", background:"var(--z-card)",
                          border:"1px solid var(--z-border-muted)", borderTop:"none",
                          borderRadius:"0 0 8px 8px", padding:"12px 14px", marginBottom:8 }}>

                        {/* Date + stats */}
                        <div style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace", marginBottom:8 }}>
                          {dateLabel}
                          {race.totalCutoffHrs && ` · ${race.totalCutoffHrs}h COT`}
                          {race.startTime && ` · ${race.startTime}`}
                        </div>

                        {/* Badges */}
                        <div style={{ display:"flex", gap:5, flexWrap:"wrap", marginBottom:10 }}>
                          <span style={{ fontSize:10, color:statusCol, border:`1px solid color-mix(in srgb, ${statusCol} 25%, transparent)`,
                            background:`color-mix(in srgb, ${statusCol} 6%, transparent)`, padding:"2px 6px", borderRadius:3,
                            fontFamily:"monospace", letterSpacing:"0.06em" }}>
                            {race.status.toUpperCase()}
                          </span>
                          {race._rsi?.cutoffStructureAuto && (
                            <span style={{ fontSize:10, fontFamily:"monospace", padding:"2px 6px", borderRadius:3,
                              ...({relaxed:{color:"var(--z-accent)",border:"1px solid rgba(var(--z-accent-rgb), 0.3)",background:"rgba(var(--z-accent-rgb), 0.08)"},
                                   moderate:{color:"var(--z-yellow)",border:"1px solid rgba(var(--z-yellow-rgb), 0.3)",background:"rgba(var(--z-yellow-rgb), 0.08)"},
                                   strict:{color:"var(--z-amber)",border:"1px solid rgba(var(--z-amber-rgb), 0.3)",background:"rgba(var(--z-amber-rgb), 0.08)"},
                                   extreme:{color:"var(--z-red)",border:"1px solid rgba(var(--z-red-rgb), 0.3)",background:"rgba(var(--z-red-rgb), 0.08)"},
                              }[race._rsi.cutoffStructureAuto] ?? {}),
                            }}>{race._rsi.cutoffStructureAuto.toUpperCase()}</span>
                          )}
                          {deriveIsMultiDay(race.startTime, race.totalCutoffHrs) && (
                            <span style={{ fontSize:10, color:"var(--z-indigo)", border:"1px solid rgba(var(--z-indigo-rgb), 0.3)",
                              background:"rgba(var(--z-indigo-rgb), 0.08)", padding:"2px 6px", borderRadius:3,
                              fontFamily:"monospace" }}>MULTI-NIGHT</span>
                          )}
                        </div>

                        {priorityMeta.detail && (
                          <div style={{ fontSize:10, color:"var(--z-muted)", fontFamily:"monospace", lineHeight:1.45, marginBottom:10 }}>
                            {priorityMeta.detail}
                          </div>
                        )}

                        <QualificationBadges qualifications={race._snapshot?.qualifications ?? race.qualifications}/>
                        <StaleFlagsBanner race={race} uid={uid} onRecomputed={refreshRaces}/>

                        {/* Action buttons */}
                        {!isTerminal ? (
                          <div style={{ display:"flex", flexDirection:"column", gap:6, marginTop:10 }}>
                            <div style={{ display:"flex", gap:6 }}>
                              <Button
                                onClick={e => { e.stopPropagation(); loadRaceToForm(race); setFormMode(null); setMode("rsi"); }}
                                style={{ flex:1, color:"var(--z-indigo)", borderColor:"rgba(var(--z-indigo-rgb), 0.25)", background:"rgba(var(--z-indigo-rgb), 0.08)" }}
                              >
                                RSI
                              </Button>
                              <Button
                                variant="primary"
                                onClick={e => { e.stopPropagation(); loadRaceToForm(race); setFormMode(null); setTimeout(() => setMode("predict"), 80); }}
                                style={{ flex:2 }}
                              >
                                {t.race.prediction}
                              </Button>
                            </div>
                            <div style={{ display:"flex", gap:6 }}>
                              <Button style={{ flex:1 }} onClick={e => { e.stopPropagation(); loadRaceToForm(race); setFormMode("edit"); }}>
                                {t.race.editBtn ?? "EDIT"}
                              </Button>
                              <Button variant="danger" style={{ flex:1 }} onClick={e => {
                                e.stopPropagation();
                                if (window.confirm(t.race?.deleteConfirm ?? `Xóa "${race.name}"?`)) doDeleteRace(race.id);
                              }}>
                                {t.race.deleteBtn ?? "DELETE"}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div style={{ display:"flex", gap:6, marginTop:10 }}>
                            <Button style={{ flex:1 }} onClick={e => { e.stopPropagation(); loadRaceToForm(race); setFormMode("edit"); }}>
                              {t.race.editBtn ?? "EDIT"}
                            </Button>
                            <Button variant="danger" style={{ flex:1 }} onClick={e => {
                              e.stopPropagation();
                              if (window.confirm(t.race?.deleteConfirm ?? `Xóa "${race.name}"?`)) doDeleteRace(race.id);
                            }}>
                              {t.race.deleteBtn ?? "DELETE"}
                            </Button>
                          </div>
                        )}

                        <RaceActionPanel race={race} uid={uid} onStatusChanged={refreshRaces} onCancelled={handlePlanningRaceCancelled}/>
                        {["completed","dnf","dns"].includes(race.status) && (
                          <RaceOutcomePanel race={race} uid={uid} t={{ ...t, lang }} onSaved={refreshRaces}/>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
              })}
              {!formMode && (
                <Button
                  variant="primary"
                  onClick={() => { resetForm(); setFormMode("new"); setPickerMode("picker"); }}
                  style={{ width:"100%", marginTop:8, marginBottom:14, minHeight:42, borderStyle:"dashed" }}
                >
                  + {t.race.newRace}
                </Button>
              )}
            </>;
          })()}
        </motion.div>
      )}

      {/* ── PREDICTION ── */}
      {mode === "predict" && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} style={{ paddingBottom:32 }}>
          <Button onClick={() => setMode("races")} style={{ marginBottom:10 }}>← {lang === "vi" ? "Hành trình" : "Journey"}</Button>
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
                  style={{ background:"var(--z-card)", border:"1px solid var(--z-border-muted)", borderRadius:8, padding:"14px", marginBottom:12 }}>
                  <SectionLabel variant="group" style={{ marginBottom:8 }}>{t.race.envSignalsActive}</SectionLabel>
                  <ScoreBar label={t.race.heatStressLoad} value={envFeatures.heatStressLoad}  color="var(--z-amber)"/>
                  <ScoreBar label={t.race.humidityLoad}   value={envFeatures.humidityLoad}    color="var(--z-indigo)"/>
                  <div style={{ display:"flex", justifyContent:"space-between", marginTop:6 }}>
                    <span style={{ fontSize:12, color:"var(--z-muted)", fontFamily:"monospace", letterSpacing:"0.06em" }}>
                      {t.race.hydrationConf(envFeatures.hydrationDemandMultiplier, envFeatures.thermalRiskBand.toUpperCase())}
                    </span>
                    <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace" }}>
                      {t.race.envConf(envFeatures.environmentalConfidence)}
                    </span>
                  </div>
                </motion.div>
              )}

              <FuelingPanel plan={liveFueling}/>
              <CarryPanel   carry={liveCarry}/>

              <ZCard style={{ marginTop:12 }}>
                <SectionLabel variant="group">{t.race.athleteSigs}</SectionLabel>
                <ScoreBar label={t.race.predAdaptation} value={athlFeat.adaptationCapacityScore}              color="var(--z-accent)"/>
                <ScoreBar label={t.race.predFatigue}    value={athlFeat.fatigueTolerance}                     color="var(--z-indigo)"/>
                <ScoreBar label={t.race.predExpFactor}  value={Math.round(athlFeat.experienceWeightFactor*100)} color="var(--z-purple)"/>
                <ScoreBar label={t.race.predInjury}     value={athlFeat.injuryRiskSensitivity}                color="var(--z-amber)"/>
                <SectionLabel variant="group">{t.race.trainingSigs}</SectionLabel>
                <ScoreBar label={t.race.predReadiness}  value={weekFeat.overallWeeklyReadiness}               color="var(--z-accent)"/>
                <ScoreBar label={t.race.predLongRun}    value={weekFeat.longRunReadinessScore}                color="var(--z-indigo)"/>
                <ScoreBar label={t.race.predVertStress} value={weekFeat.verticalStressIndex}                  color="var(--z-amber)"/>
                <SectionLabel variant="group">{t.race.raceSeverity}</SectionLabel>
                <ScoreBar label={t.race.predRSI}        value={liveRSI.raceSeverityIndex}  color="var(--z-red)"/>
                <ScoreBar label={t.race.predThermal}    value={liveRSI.thermalStressIndex} color="var(--z-amber)"/>
              </ZCard>
              <p style={{ textAlign:"center", fontSize:12, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.06em", marginTop:12 }}>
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
          {(() => {
            const activeRace = races.find(race => race.id === activeRaceId) ?? getPrimaryRace(races);
            if (!activeRace) {
              if (offlineBundles[0]) return <OfflineRaceBundleView bundle={offlineBundles[0]} lang={lang}/>;
              return <EmptyState title={lang === "vi" ? "Hãy chọn một race trước." : "Choose a race first."}/>;
            }
            const prepLeadDays = activeRace.lifecycle?.prepLeadDays ?? calculatePrepLeadDays({
              race: { distanceKm: activeRace.structure?.distanceKm ?? activeRace._snapshot?.distanceKm },
              raceAnalysis: activeRace._rsi ?? {},
              athleteExperience: rawProfile?.experience ?? {},
              mandatoryGearCount: _registryGear?.mandatory?.length ?? 0,
            });
            const lifecycle = activeRace.lifecycle ?? deriveRaceCampaignLifecycle({
              commitment: getRacePlanningStatus(activeRace),
              raceDate: activeRace.raceDate,
              status: activeRace.status,
              publicationStage: activeRace._rsi?.publicationStage ?? "announced",
              prepLeadDays,
            });
            const preparationOpen = ["preparation", "race_week", "race_day"].includes(lifecycle.phase);
            const refreshOfflineBundles = () => listOfflineRaceBundles(uid).then(setOfflineBundles).catch(() => {});
            const savedOfflineBundle = offlineBundles.find(bundle => bundle.raceId === activeRace.id);
            const offlineControl = <OfflineRaceControl
              uid={uid} race={activeRace} prediction={livePred} fueling={liveFueling} carry={liveCarry}
              checkpoints={_checkpoints} gear={_registryGear} environment={savedSnapshot}
              existing={savedOfflineBundle} lang={lang}
              onChanged={refreshOfflineBundles}
            />;
            const raceDayExecution = savedOfflineBundle && ["race_week", "race_day"].includes(lifecycle.phase)
              ? <OfflineRaceBundleView bundle={savedOfflineBundle} lang={lang}/>
              : null;
            const checklist = <ChecklistPage uid={uid} activeRaceId={activeRaceId} races={races} registryGear={_registryGear} checkpoints={_checkpoints}/>;
            if (preparationOpen) return <>{offlineControl}{raceDayExecution}{checklist}</>;
            return (
              <ZCard>
                <SectionLabel>{lang === "vi" ? "CHƯA ĐẾN GIAI ĐOẠN CHUẨN BỊ CHI TIẾT" : "DETAILED PREPARATION IS NOT ACTIVE YET"}</SectionLabel>
                <p style={{ color:"var(--z-muted)", lineHeight:1.6, fontSize:13 }}>
                  {lang === "vi"
                    ? `Hiện tại ưu tiên là tập luyện và theo dõi readiness. Checklist chi tiết dự kiến mở khoảng ${prepLeadDays} ngày trước race; yêu cầu chính thức vẫn có thể xem sớm khi BTC công bố.`
                    : `Training and readiness are the current priority. Detailed preparation is expected to open about ${prepLeadDays} days before race day; official requirements remain available when published.`}
                </p>
                <Button onClick={() => setPrepPreviewOpen(value => !value)}>{lang === "vi" ? "XEM TRƯỚC YÊU CẦU" : "PREVIEW REQUIREMENTS"}</Button>
                {prepPreviewOpen && <div style={{ marginTop:12 }}>{checklist}</div>}
              </ZCard>
            );
          })()}
        </motion.div>
      )}
    </div>
  );
} 

// ── Styles ─────────────────────────────────────────────────────────────────────
const S = {
  page:    { padding:"14px 16px 0" },
  lbl:     { fontSize:12, letterSpacing:"0.1em", color:"var(--z-label)", fontFamily:"var(--z-font-mono)", fontWeight:600 },
  inp:     { width:"100%", background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:7, color:"var(--z-t1)", fontSize:14, padding:"10px 12px", outline:"none", fontFamily:"var(--z-font-sans)", boxSizing:"border-box" },
  miniStat:{ background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:7, padding:"7px 8px", display:"flex", flexDirection:"column", gap:3, color:"var(--z-muted)", fontFamily:"var(--z-font-mono)", fontSize:9, letterSpacing:"0.1em" },
  grid2:   { display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:12 },
  raceCard:{ background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:8, padding:"14px 16px", marginBottom:8 },
  predCard:{ background:"var(--z-card)", border:"1px solid var(--z-border-muted)", borderRadius:8, padding:16, marginBottom:12 },
  empty:   { fontSize:13, color:"var(--z-muted)", fontFamily:"monospace", textAlign:"center", padding:"32px 0", letterSpacing:"0.04em" },
  fetchBtn:{ padding:"10px 14px", background:"rgba(var(--z-accent-rgb), 0.08)", border:"1px solid rgba(var(--z-accent-rgb), 0.3)", borderRadius:7, color:"var(--z-accent)", fontSize:12, letterSpacing:"0.1em", fontFamily:"monospace", fontWeight:700, cursor:"pointer", whiteSpace:"nowrap" },
};
