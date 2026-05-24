import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLang } from "../lib/i18n";
import { addRace, getRaces } from "../lib/db/raceDb";
import { getAthleteProfile } from "../lib/db/profileDb";
import { getRecentWeeklySignals } from "../lib/db/trainingDb";
import { saveEnvironmentSnapshot, getEnvironmentSnapshot } from "../lib/db/environmentDb";
import { computeRSI } from "../lib/engines/raceEngine";
import { computePrediction } from "../lib/engines/predictionEngine";
import { computeEnvFeatures, parseOpenWeatherCurrent, parseOpenWeatherForecast } from "../lib/engines/environmentEngine";
import { computeFuelingPlan } from "../lib/engines/fuelingEngine";
import { toNum } from "../lib/utils";
import SectionLabel from "../components/ui/SectionLabel";
import ScoreBar     from "../components/ui/ScoreBar";
import ErrorBanner  from "../components/ui/ErrorBanner";
import SaveButton   from "../components/ui/SaveButton";

// Cloud Function URL — same region as askCoach
const WEATHER_FN = "https://asia-southeast1-zenx-ultra.cloudfunctions.net/getWeather";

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

      const { mode: m, daysUntil: du, data } = json;
      setMode(m); setDaysUntil(du);

      const weatherData = m === "forecast"
        ? parseOpenWeatherForecast(data, raceDate)
        : parseOpenWeatherCurrent(data);

      const raceCtx = { altitudeMaxM: 0, durationEstimateHours: 10 };
      const ef = computeEnvFeatures(weatherData, raceCtx);

      setWeather(weatherData);
      setEnvFeat(ef);
      onEnvFeatures?.(ef, weatherData);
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

      {/* Mode badge */}
      {mode && !loading && (
        <div style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.08em", marginBottom:8 }}>
          {mode === "forecast"
            ? t.race.forecastBadge(daysUntil)
            : t.race.currentBadge}
          {weather?._meta?.forecastHorizonDays > 7 && ` · ${t.race.forecastWarning}`}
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

// ── Probability Display ────────────────────────────────────────────────────────
function ProbDisplay({ pred }) {
  const { t } = useLang();
  if (!pred) return null;
  const { finishProbabilityScore:p, finishProbabilityBand, riskEscalationSignal, riskFactors, fatigueTrajectoryCurrent, fatigueTrajectoryRaceDay, confidenceScore } = pred;
  const col    = p >= 70 ? "#00C896" : p >= 50 ? "#EF9F27" : "#E05555";
  const sigCol = { none:"#00C896", watch:"#F7C940", warning:"#EF9F27", critical:"#E05555" }[riskEscalationSignal] ?? "#7FA898";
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
      <div style={{ display:"flex", marginBottom:12 }}>
        {[
          [t.race.currentFatigue, fatigueTrajectoryCurrent, fatigueTrajectoryCurrent > 70 ? "#EF9F27" : "#7FA898"],
          [t.race.raceDayProj,   fatigueTrajectoryRaceDay,  fatigueTrajectoryRaceDay  > 80 ? "#E05555" : fatigueTrajectoryCurrent > 60 ? "#EF9F27" : "#7FA898"],
          [t.race.confidence,    confidenceScore + "%",     "#7FA898"],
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

// ── Fueling Panel ──────────────────────────────────────────────────────────────
function FuelingPanel({ plan }) {
  const { t } = useLang();
  const [expanded, setExpanded] = useState(false);
  if (!plan) return null;

  const { gelUnitsTotal, realFoodGramsTotal, gelRatioPct, realFoodRatioPct,
    totalEnergyDemand, absorbableKcal, deficitPercent, energyDeficitKcal,
    fuelingEvents, fuelingFrequencyMin, estimatedFinishHrs,
    checkpoints, riskFlags, confidenceScore, confidenceNote, phase } = plan;

  const deficitCol = deficitPercent > 30 ? "#E05555" : deficitPercent > 15 ? "#EF9F27" : "#00C896";
  const confCol    = confidenceScore >= 60 ? "#00C896" : confidenceScore >= 40 ? "#F7C940" : "#7FA898";

  return (
    <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}
      style={{ background:"#1A2030", border:"1px solid rgba(0,200,150,0.15)", borderRadius:10, padding:"14px", marginTop:12 }}>

      {/* Header */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <SectionLabel style={{ marginBottom:0 }}>{t.fueling.title}</SectionLabel>
        <span style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.1em",
          background:"#1E2535", border:"1px solid #2D3A4F", padding:"2px 7px", borderRadius:3 }}>
          PHASE 1 · MANUAL
        </span>
      </div>

      {/* Summary stats row */}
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

      {/* Gel/Real food split bar */}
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
      </div>

      {/* Fueling cadence */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
        background:"rgba(0,0,0,0.15)", borderRadius:7, padding:"8px 12px", marginBottom:12 }}>
        <span style={{ fontSize:12, color:"#A0BEB6", fontFamily:"monospace", letterSpacing:"0.07em" }}>
          {t.fueling.cadence}
        </span>
        <span style={{ fontSize:13, color:"#E8F2EE", fontFamily:"monospace" }}>
          every {fuelingFrequencyMin}min · {fuelingEvents}× total
        </span>
      </div>

      {/* Risk flags */}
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

      {/* Per-checkpoint toggle */}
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
            {/* Column headers */}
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

      {/* Confidence */}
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

// ── RacePage ───────────────────────────────────────────────────────────────────
export default function RacePage({ uid }) {
  const { t } = useLang();
  const [mode,     setMode]     = useState("rsi");
  const [saving,   setSaving]   = useState(false);
  const [saved,    setSaved]    = useState(false);
  const [error,    setError]    = useState(null);
  const [races,    setRaces]    = useState([]);
  const [liveRSI,  setLiveRSI]  = useState(null);
  const [livePred, setLivePred] = useState(null);
  const [liveFueling, setLiveFueling] = useState(null);
  const [athlFeat,  setAthlFeat]  = useState(null);
  const [rawProfile, setRawProfile] = useState(null);
  const [weekFeat, setWeekFeat] = useState(null);

  // ── Environment state ────────────────────────────────────────────────────────
  const [envFeatures,    setEnvFeatures]    = useState(null);
  const [envWeatherData, setEnvWeatherData] = useState(null);
  const [savedSnapshot,  setSavedSnapshot]  = useState(null);
  const [activeRaceId,   setActiveRaceId]   = useState(null);

  const [form, setForm] = useState({
    name:"", raceDate:"", distanceKm:"", verticalGainM:"",
    technicalityIndex:"5", cutoffStructure:"moderate",
    nightExposurePercent:"0", altitudeMaxM:"500", isMultiDay:false,
    checkpointCount:"5", avgTempCelsius:"25", maxTempCelsius:"30",
    humidityPercent:"65", windExposure:"moderate", status:"target",
  });

  const f = (k,v) => setForm(p => ({ ...p, [k]:v }));

  // ── Load saved race into RSI Calc form ───────────────────────────────────────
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
    setForm({
      name:                 race.name ?? "",
      raceDate:             dateStr,
      distanceKm:           String(s.distanceKm ?? ""),
      verticalGainM:        String(s.verticalGainM ?? ""),
      technicalityIndex:    String(s.technicalityIndex ?? "5"),
      cutoffStructure:      s.cutoffStructure ?? "moderate",
      nightExposurePercent: String(s.nightExposurePercent ?? "0"),
      altitudeMaxM:         String(s.altitudeMaxM ?? "500"),
      isMultiDay:           s.isMultiDay ?? false,
      checkpointCount:      String(s.checkpointCount ?? "5"),
      avgTempCelsius:       String(e.avgTempCelsius ?? "25"),
      maxTempCelsius:       String(e.maxTempCelsius ?? "30"),
      humidityPercent:      String(e.humidityPercent ?? "65"),
      windExposure:         e.windExposure ?? "moderate",
      status:               race.status ?? "target",
    });
    setActiveRaceId(race.id);
    setMode("rsi");
    setError(null);
  }

  // ── Load initial data ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return;
    getRaces(uid).then(r => {
      setRaces(r);
      const upcoming = r.find(x => x.status !== "completed");
      if (upcoming) setActiveRaceId(upcoming.id);
    }).catch(console.error);
    getAthleteProfile(uid).then(p => {
      if (p?._features) setAthlFeat(p._features);
      if (p) setRawProfile(p);
    }).catch(() => {});
    getRecentWeeklySignals(uid, 1).then(w => { if (w[0]?._features) setWeekFeat(w[0]._features); }).catch(() => {});
  }, [uid]);

  // Load env snapshot when activeRaceId is set
  useEffect(() => {
    if (!uid || !activeRaceId) return;
    getEnvironmentSnapshot(uid, activeRaceId)
      .then(snap => { if (snap) setSavedSnapshot(snap); })
      .catch(() => {});
  }, [uid, activeRaceId]);

  // ── Live RSI + Prediction ────────────────────────────────────────────────────
  useEffect(() => {
    if (!form.distanceKm) { setLiveRSI(null); setLivePred(null); return; }

    const structure = {
      distanceKm:           toNum(form.distanceKm),
      verticalGainM:        toNum(form.verticalGainM),
      technicalityIndex:    toNum(form.technicalityIndex),
      cutoffStructure:      form.cutoffStructure,
      nightExposurePercent: toNum(form.nightExposurePercent),
      altitudeMaxM:         toNum(form.altitudeMaxM),
      isMultiDay:           form.isMultiDay,
      checkpointCount:      toNum(form.checkpointCount),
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
      const pred = computePrediction(athlFeat, weekFeat, rsi, envFeatures ?? {});
      setLivePred(pred);

      // Fueling plan — needs distanceKm to be valid
      if (form.distanceKm) {
        const athleteInput = {
          weight:              rawProfile?.physiology?.weight ?? 65,
          avgGelRatio:         weekFeat.avgGelRatio ?? 50,
          fuelingFrequencyMin: weekFeat.avgFuelingFrequencyMin ?? 45,
        };
        const raceInput = {
          distanceKm:        toNum(form.distanceKm),
          verticalGainM:     toNum(form.verticalGainM),
          expectedFinishHrs: null,
          checkpointCount:   toNum(form.checkpointCount) || 5,
          maxTempCelsius:    toNum(form.maxTempCelsius),
          humidityPercent:   toNum(form.humidityPercent),
        };
        setLiveFueling(computeFuelingPlan(athleteInput, raceInput));
      }
    }
  }, [form, athlFeat, weekFeat, envFeatures, rawProfile]);

  // ── Handle weather fetch callback ────────────────────────────────────────────
  const handleEnvFeatures = useCallback((ef, rawWeatherData) => {
    setEnvFeatures(ef);
    if (rawWeatherData) setEnvWeatherData(rawWeatherData);

    if (rawWeatherData) {
      setForm(prev => ({
        ...prev,
        maxTempCelsius:  String(rawWeatherData.tempCelsius    ?? prev.maxTempCelsius),
        humidityPercent: String(rawWeatherData.humidityPercent ?? prev.humidityPercent),
        windExposure: rawWeatherData.windSpeedKph > 30 ? "exposed"
          : rawWeatherData.windSpeedKph > 10 ? "moderate" : "sheltered",
      }));
    }
  }, []);

  // ── Save race + snapshot ─────────────────────────────────────────────────────
  async function doSaveRace() {
    if (!form.name || !form.distanceKm) { setError(t.errors.enterDistance); return; }
    setSaving(true); setError(null);
    try {
      const { id: raceId } = await addRace(uid, {
        name: form.name,
        raceDate: form.raceDate ? new Date(form.raceDate) : new Date(),
        status: form.status,
        isCustom: true,
        notes: "",
        structure: {
          distanceKm:           toNum(form.distanceKm),
          verticalGainM:        toNum(form.verticalGainM),
          technicalityIndex:    toNum(form.technicalityIndex),
          cutoffStructure:      form.cutoffStructure,
          nightExposurePercent: toNum(form.nightExposurePercent),
          altitudeMaxM:         toNum(form.altitudeMaxM),
          isMultiDay:           form.isMultiDay,
          checkpointCount:      toNum(form.checkpointCount),
        },
        environment: {
          avgTempCelsius:  toNum(form.avgTempCelsius),
          maxTempCelsius:  toNum(form.maxTempCelsius),
          humidityPercent: toNum(form.humidityPercent),
          windExposure:    form.windExposure,
        },
      });

      if (raceId && envFeatures && envWeatherData) {
        await saveEnvironmentSnapshot(uid, raceId, envWeatherData, envFeatures);
        setActiveRaceId(raceId);
      }

      const fresh = await getRaces(uid);
      setRaces(fresh);
      setSaved(true); setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      console.error(e);
      setError(t.errors.saveFailed + ": " + e.message);
    } finally { setSaving(false); }
  }

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div style={S.page}>
      {/* Tabs */}
      <div style={S.tabs}>
        {[["rsi", t.race.rsiCalc], ["races", t.race.myRaces], ["predict", t.race.prediction]].map(([id, label]) => (
          <button key={id}
            style={{ ...S.tab, borderBottomColor:mode===id?"#00C896":"transparent", color:mode===id?"#00C896":"#7FA898" }}
            onClick={() => { setMode(id); setError(null); }}>
            {label}
          </button>
        ))}
      </div>

      <ErrorBanner message={error}/>

      {/* ── RSI CALC ── */}
      {mode === "rsi" && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} style={{ paddingBottom:32 }}>

          {/* RSI live display */}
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

          {/* Weather panel */}
          <WeatherPanel
            raceDate={form.raceDate}
            onEnvFeatures={handleEnvFeatures}
            savedSnapshot={savedSnapshot}
          />

          {/* Race form */}
          <SectionLabel>{t.race.terrain}</SectionLabel>
          <div style={{ marginBottom:10 }}>
            <label style={S.lbl}>{t.race.raceName}</label>
            <input style={{ ...S.inp, marginTop:4 }} value={form.name} onChange={e=>f("name",e.target.value)} placeholder="Prenn Trail Summit 100KM"/>
          </div>
          <div style={{ marginBottom:10 }}>
            <label style={S.lbl}>{t.race.raceDate}</label>
            <input style={{ ...S.inp, marginTop:4 }} type="date" value={form.raceDate} onChange={e=>f("raceDate",e.target.value)}/>
          </div>
          <div style={S.grid2}>
            <NI label={t.race.distanceKm}  value={form.distanceKm}      onChange={v=>f("distanceKm",v)}      ph="100"/>
            <NI label={t.race.vertGain}     value={form.verticalGainM}   onChange={v=>f("verticalGainM",v)}   ph="4000"/>
            <NI label={t.race.altMax}       value={form.altitudeMaxM}    onChange={v=>f("altitudeMaxM",v)}    ph="1500"/>
            <NI label={t.race.checkpoints}  value={form.checkpointCount} onChange={v=>f("checkpointCount",v)} ph="8"/>
          </div>
          <SL label={t.race.technicality}   min={1}  max={10}  value={form.technicalityIndex}     onChange={v=>f("technicalityIndex",v)}     display={`${form.technicalityIndex}/10`}/>
          <SL label={t.race.nightExposure}  min={0}  max={100} value={form.nightExposurePercent}  onChange={v=>f("nightExposurePercent",v)}  display={`${form.nightExposurePercent}%`}/>
          <SI label={t.race.cutoff} value={form.cutoffStructure} onChange={v=>f("cutoffStructure",v)}
            options={[["relaxed","Relaxed"],["moderate","Moderate"],["strict","Strict"],["extreme","Extreme"]]}/>
          <SI label={t.race.wind}   value={form.windExposure}   onChange={v=>f("windExposure",v)}
            options={[["sheltered","Sheltered"],["moderate","Moderate"],["exposed","Exposed"]]}/>

          {/* Thermal fields */}
          <SectionLabel style={{ marginTop:8 }}>
            {t.race.thermalEnv}
            {envFeatures && <span style={{ fontSize:10, color:"#00C896", marginLeft:6, fontFamily:"monospace" }}>{t.race.fromWeather}</span>}
          </SectionLabel>
          <div style={S.grid2}>
            <NI label={t.race.avgTemp}  value={form.avgTempCelsius}  onChange={v=>f("avgTempCelsius",v)}  ph="26"/>
            <NI label={t.race.maxTemp}  value={form.maxTempCelsius}  onChange={v=>f("maxTempCelsius",v)}  ph="34"/>
            <NI label={t.race.humidity} value={form.humidityPercent} onChange={v=>f("humidityPercent",v)} ph="75"/>
          </div>

          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:14 }}>
            <label style={S.lbl}>{t.race.multiDay}</label>
            <button onClick={()=>f("isMultiDay",!form.isMultiDay)} style={{
              padding:"5px 14px", border:"1px solid", borderRadius:5, cursor:"pointer",
              fontSize:12, letterSpacing:"0.1em", fontFamily:"monospace", transition:"all 0.15s",
              borderColor:form.isMultiDay?"rgba(0,200,150,0.4)":"#2D3A4F",
              color:form.isMultiDay?"#00C896":"#A0BEB6",
              background:form.isMultiDay?"rgba(0,200,150,0.08)":"transparent",
            }}>{form.isMultiDay ? t.gear.yes : t.gear.no}</button>
          </div>
          <SI label={t.race.status} value={form.status} onChange={v=>f("status",v)}
            options={[["target","Target"],["registered","Registered"],["completed","Completed"]]}/>
          <SaveButton onClick={doSaveRace} disabled={!form.name||!form.distanceKm} saving={saving} saved={saved}
            label={t.race.saveRace} savedLabel={t.race.raceSaved}/>
        </motion.div>
      )}

      {/* ── MY RACES ── */}
      {mode === "races" && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} style={{ paddingBottom:32 }}>
          {races.length === 0 ? <p style={S.empty}>{t.race.noRaces}</p> : races.map((race, i) => {
            const rsi = race._rsi?.raceSeverityIndex ?? 0;
            const col = rsi >= 80?"#E05555":rsi >= 60?"#EF9F27":rsi >= 40?"#F7C940":"#00C896";
            const sevLabel = rsi >= 80 ? t.race.sevExtreme : rsi >= 60 ? t.race.sevSevere : rsi >= 40 ? t.race.sevModerate : t.race.sevManageable;

            // Format race date
            let dateLabel = t.race.raceCardNoDt;
            if (race.raceDate) {
              try {
                const d = race.raceDate.toDate ? race.raceDate.toDate() : new Date(race.raceDate);
                dateLabel = t.race.raceCardDate(d.toLocaleDateString(undefined, { day:"2-digit", month:"short", year:"numeric" }));
              } catch {}
            }

            // Null guard for stats
            const distKm  = race.structure?.distanceKm  ?? "—";
            const vertM   = race.structure?.verticalGainM != null ? race.structure.verticalGainM : "—";

            // Tag colors
            const statusCol = { target:"#6C7EF0", registered:"#00C896", completed:"#7FA898" }[race.status] ?? "#7FA898";

            return (
              <motion.div key={race.id} style={{ ...S.raceCard, cursor:"pointer" }}
                initial={{ opacity:0,y:6 }} animate={{ opacity:1,y:0 }} transition={{ delay:i*0.05 }}
                onClick={() => loadRaceToForm(race)}
                whileHover={{ borderColor:"rgba(0,200,150,0.3)" }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:6 }}>
                  <div style={{ flex:1, marginRight:12 }}>
                    <div style={{ fontSize:14, color:"#C8DED8", fontFamily:"monospace", marginBottom:2 }}>{race.name}</div>
                    <div style={{ fontSize:11, color:"#4A5E72", letterSpacing:"0.06em", fontFamily:"monospace", marginBottom:5 }}>
                      {dateLabel}
                    </div>
                    <div style={{ fontSize:12, color:"#7FA898", letterSpacing:"0.04em", fontFamily:"monospace" }}>
                      {distKm}km · {vertM}m D+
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
                  {race.structure?.isMultiDay && (
                    <span style={{ fontSize:11, color:"#6C7EF0", border:"1px solid rgba(108,126,240,0.3)", background:"rgba(108,126,240,0.08)", padding:"2px 6px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.06em" }}>MULTI-DAY</span>
                  )}
                </div>
                <div style={{ marginTop:8, fontSize:11, color:"#2D3A4F", fontFamily:"monospace", letterSpacing:"0.06em", textAlign:"right" }}>
                  → {t.race.rsiCalc}
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* ── PREDICTION ── */}
      {mode === "predict" && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} style={{ paddingBottom:32 }}>
          {!athlFeat ? <p style={S.empty}>{t.race.noProfile}</p>
          : !weekFeat ? <p style={S.empty}>{t.race.noTraining}</p>
          : !liveRSI  ? <p style={S.empty}>{t.race.noRSI}</p>
          : <>
              <ProbDisplay pred={livePred}/>

              {/* Env context block */}
              {envFeatures && (
                <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }}
                  style={{ background:"#1A2030", border:"1px solid rgba(239,159,39,0.2)", borderRadius:9, padding:"12px 14px", marginBottom:12 }}>
                  <SectionLabel style={{ marginBottom:8 }}>{t.race.envSignalsActive}</SectionLabel>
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
            </>
          }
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