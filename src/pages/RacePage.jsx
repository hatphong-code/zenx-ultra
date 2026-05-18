import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useLang } from "../lib/i18n";
import { addRace, getRaces } from "../lib/db/raceDb";
import { getAthleteProfile } from "../lib/db/profileDb";
import { getRecentWeeklySignals } from "../lib/db/trainingDb";
import { computeRSI } from "../lib/engines/raceEngine";
import { computePrediction } from "../lib/engines/predictionEngine";
import { toNum } from "../lib/utils";
import SectionLabel from "../components/ui/SectionLabel";
import ScoreBar     from "../components/ui/ScoreBar";
import ErrorBanner  from "../components/ui/ErrorBanner";
import SaveButton   from "../components/ui/SaveButton";

// ── RSI Gauge ─────────────────────────────────────────────────────────────────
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
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", margin: "8px 0 12px" }}>
      <svg width="128" height="74" viewBox="0 0 128 74">
        <path d="M 10 64 A 54 54 0 0 1 118 64" fill="none" stroke="#2D3A4F" strokeWidth="6" strokeLinecap="round"/>
        <motion.path d={`M 10 64 A 54 54 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`}
          fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}/>
        <circle cx={x} cy={y} r="4" fill={color}/>
        <text x="64" y="52" textAnchor="middle" fill="#E8F2EE" fontSize="22" fontFamily="'DM Serif Display',serif">{score}</text>
        <text x="64" y="66" textAnchor="middle" fill={color} fontSize="7" fontFamily="monospace" letterSpacing="2">{label}</text>
      </svg>
    </div>
  );
}

// ── Probability display ───────────────────────────────────────────────────────
function ProbDisplay({ pred }) {
  if (!pred) return null;
  const { finishProbabilityScore: p, finishProbabilityBand, riskEscalationSignal, riskFactors, fatigueTrajectoryCurrent, fatigueTrajectoryRaceDay, confidenceScore } = pred;
  const col  = p >= 70 ? "#00C896" : p >= 50 ? "#EF9F27" : "#E05555";
  const sigCol = { none:"#00C896", watch:"#F7C940", warning:"#EF9F27", critical:"#E05555" }[riskEscalationSignal] ?? "#7FA898";
  return (
    <motion.div style={R.predCard} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
        <SectionLabel style={{ marginBottom:0 }}>FINISH PROBABILITY</SectionLabel>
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
        {[["CURRENT FATIGUE", fatigueTrajectoryCurrent, fatigueTrajectoryCurrent > 70 ? "#EF9F27" : "#7FA898"],
          ["RACE DAY PROJ.",  fatigueTrajectoryRaceDay, fatigueTrajectoryRaceDay  > 80 ? "#E05555" : fatigueTrajectoryCurrent > 60 ? "#EF9F27" : "#7FA898"],
          ["CONFIDENCE",      confidenceScore + "%",    "#7FA898"]].map(([label, val, c]) => (
          <div key={label} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:3, borderRight: label !== "CONFIDENCE" ? "1px solid #2D3A4F" : "none" }}>
            <span style={{ fontSize:10, color:"#4A5E72", letterSpacing:"0.1em", fontFamily:"monospace", textAlign:"center" }}>{label}</span>
            <span style={{ fontSize:20, fontFamily:"'DM Serif Display',serif", color:c }}>{val}</span>
          </div>
        ))}
      </div>
      {riskFactors.length > 0 && (
        <div style={{ borderTop:"1px solid #2D3A4F", paddingTop:10 }}>
          <span style={{ fontSize:11, color:"#7FA898", letterSpacing:"0.12em", fontFamily:"monospace", display:"block", marginBottom:6 }}>RISK FACTORS</span>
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

// ── Small field helpers ───────────────────────────────────────────────────────
const NI = ({ label, value, onChange, ph }) => (
  <div>
    <label style={R.lbl}>{label}</label>
    <input style={{ ...R.inp, marginTop: 4 }} type="number" inputMode="decimal" value={value} onChange={e => onChange(e.target.value)} placeholder={ph}/>
  </div>
);
const SI = ({ label, value, onChange, options }) => (
  <div style={{ marginBottom: 10 }}>
    <label style={R.lbl}>{label}</label>
    <select style={{ ...R.inp, marginTop: 4 }} value={value} onChange={e => onChange(e.target.value)}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </div>
);
const SL = ({ label, min, max, value, onChange, display }) => (
  <div style={{ marginBottom: 12 }}>
    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
      <label style={R.lbl}>{label}</label>
      <span style={{ fontSize:13, color:"#00C896", fontFamily:"monospace" }}>{display}</span>
    </div>
    <input type="range" min={min} max={max} value={value} onChange={e => onChange(e.target.value)} style={{ width:"100%", accentColor:"#00C896" }}/>
  </div>
);

// ── Race page ─────────────────────────────────────────────────────────────────
export default function RacePage({ uid }) {
  const { t } = useLang();
  const [mode,    setMode]    = useState("rsi");
  const [saving,  setSaving]  = useState(false);
  const [saved,   setSaved]   = useState(false);
  const [error,   setError]   = useState(null);
  const [races,   setRaces]   = useState([]);
  const [liveRSI, setLiveRSI] = useState(null);
  const [livePred,setLivePred]= useState(null);
  const [athlFeat,setAthlFeat]= useState(null);
  const [weekFeat,setWeekFeat]= useState(null);

  const [form, setForm] = useState({
    name:"", raceDate:"", distanceKm:"", verticalGainM:"",
    technicalityIndex:"5", cutoffStructure:"moderate",
    nightExposurePercent:"0", altitudeMaxM:"500", isMultiDay:false,
    checkpointCount:"5", avgTempCelsius:"25", maxTempCelsius:"30",
    humidityPercent:"65", windExposure:"moderate", status:"target",
  });

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  useEffect(() => {
    if (!uid) return;
    getRaces(uid).then(setRaces).catch(console.error);
    getAthleteProfile(uid).then(p => { if (p?._features) setAthlFeat(p._features); }).catch(() => {});
    getRecentWeeklySignals(uid, 1).then(w => { if (w[0]?._features) setWeekFeat(w[0]._features); }).catch(() => {});
  }, [uid]);

  // Live RSI + prediction
  useEffect(() => {
    if (!form.distanceKm) { setLiveRSI(null); setLivePred(null); return; }
    const structure = {
      distanceKm: toNum(form.distanceKm), verticalGainM: toNum(form.verticalGainM),
      technicalityIndex: toNum(form.technicalityIndex), cutoffStructure: form.cutoffStructure,
      nightExposurePercent: toNum(form.nightExposurePercent), altitudeMaxM: toNum(form.altitudeMaxM),
      isMultiDay: form.isMultiDay, checkpointCount: toNum(form.checkpointCount),
    };
    const environment = {
      avgTempCelsius: toNum(form.avgTempCelsius), maxTempCelsius: toNum(form.maxTempCelsius),
      humidityPercent: toNum(form.humidityPercent), windExposure: form.windExposure,
    };
    const rsi = computeRSI(structure, environment);
    setLiveRSI(rsi);
    if (athlFeat && weekFeat) setLivePred(computePrediction(athlFeat, weekFeat, rsi));
  }, [form, athlFeat, weekFeat]);

  async function doSaveRace() {
    if (!form.name || !form.distanceKm) { setError("Nhập tên và khoảng cách race"); return; }
    setSaving(true); setError(null);
    try {
      await addRace(uid, {
        name: form.name, raceDate: form.raceDate ? new Date(form.raceDate) : new Date(),
        status: form.status, isCustom: true, notes: "",
        structure: {
          distanceKm: toNum(form.distanceKm), verticalGainM: toNum(form.verticalGainM),
          technicalityIndex: toNum(form.technicalityIndex), cutoffStructure: form.cutoffStructure,
          nightExposurePercent: toNum(form.nightExposurePercent), altitudeMaxM: toNum(form.altitudeMaxM),
          isMultiDay: form.isMultiDay, checkpointCount: toNum(form.checkpointCount),
        },
        environment: {
          avgTempCelsius: toNum(form.avgTempCelsius), maxTempCelsius: toNum(form.maxTempCelsius),
          humidityPercent: toNum(form.humidityPercent), windExposure: form.windExposure,
        },
      });
      const fresh = await getRaces(uid);
      setRaces(fresh);
      setSaved(true); setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      console.error(e);
      setError(t.errors.saveFailed + ": " + e.message);
    } finally { setSaving(false); }
  }

  return (
    <div style={R.page}>
      <div style={R.tabs}>
        {[["rsi", t.race.rsiCalc], ["races", t.race.myRaces], ["predict", t.race.prediction]].map(([id, label]) => (
          <button key={id} style={{ ...R.tab, borderBottomColor: mode===id?"#00C896":"transparent", color: mode===id?"#00C896":"#7FA898" }}
            onClick={() => { setMode(id); setError(null); }}>{label}</button>
        ))}
      </div>

      <ErrorBanner message={error}/>

      {/* ── RSI CALC ── */}
      {mode === "rsi" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: 32 }}>
          <div style={{ background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:10, padding:"14px", marginBottom:16 }}>
            <SectionLabel>{t.race.rsiTitle}</SectionLabel>
            {liveRSI ? <>
              <RSIGauge rsi={liveRSI}/>
              <ScoreBar label="Terrain Technicality"  value={liveRSI.terrainTechnicalityIndex}       color="#6C7EF0"/>
              <ScoreBar label="Thermal Stress"        value={liveRSI.thermalStressIndex}             color="#EF9F27"/>
              <ScoreBar label="Altitude Stress"       value={liveRSI.altitudeStressIndex}            color="#8B6FD4"/>
              <ScoreBar label="Cutoff Pressure"       value={liveRSI.cutoffPressureIndex}            color="#E05555"/>
              <ScoreBar label="Night Exposure"        value={Math.round(liveRSI.nightExposureRatio*100)} color="#4A5A9E"/>
              <ScoreBar label="Checkpoint Complexity" value={liveRSI.checkpointComplexityIndex}      color="#2A8A7E"/>
            </> : (
              <div style={{ height:74, display:"flex", alignItems:"center", justifyContent:"center" }}>
                <span style={{ fontSize:12, color:"#4A5E72", letterSpacing:"0.1em", fontFamily:"monospace" }}>{t.race.enterData}</span>
              </div>
            )}
          </div>

          <SectionLabel>THÔNG TIN CUỘC ĐUA</SectionLabel>
          <div style={{ marginBottom:10 }}>
            <label style={R.lbl}>{t.race.raceName}</label>
            <input style={{ ...R.inp, marginTop:4 }} value={form.name} onChange={e=>f("name",e.target.value)} placeholder="Prenn Trail Summit 100KM"/>
          </div>
          <div style={{ marginBottom:10 }}>
            <label style={R.lbl}>{t.race.raceDate}</label>
            <input style={{ ...R.inp, marginTop:4 }} type="date" value={form.raceDate} onChange={e=>f("raceDate",e.target.value)}/>
          </div>
          <div style={R.grid2}>
            <NI label={t.race.distanceKm}   value={form.distanceKm}   onChange={v=>f("distanceKm",v)}   ph="100"/>
            <NI label={t.race.vertGain}      value={form.verticalGainM} onChange={v=>f("verticalGainM",v)} ph="4000"/>
            <NI label={t.race.altMax}        value={form.altitudeMaxM}  onChange={v=>f("altitudeMaxM",v)}  ph="1500"/>
            <NI label={t.race.checkpoints}   value={form.checkpointCount} onChange={v=>f("checkpointCount",v)} ph="8"/>
          </div>
          <SL label="TECHNICALITY" min={1} max={10} value={form.technicalityIndex} onChange={v=>f("technicalityIndex",v)} display={`${form.technicalityIndex}/10`}/>
          <SL label="NIGHT EXPOSURE" min={0} max={100} value={form.nightExposurePercent} onChange={v=>f("nightExposurePercent",v)} display={`${form.nightExposurePercent}%`}/>
          <SI label={t.race.cutoff} value={form.cutoffStructure} onChange={v=>f("cutoffStructure",v)}
            options={[["relaxed","Relaxed"],["moderate","Moderate"],["strict","Strict"],["extreme","Extreme"]]}/>
          <SI label={t.race.wind} value={form.windExposure} onChange={v=>f("windExposure",v)}
            options={[["sheltered","Sheltered"],["moderate","Moderate"],["exposed","Exposed"]]}/>
          <SectionLabel style={{ marginTop:8 }}>{t.race.thermalEnv}</SectionLabel>
          <div style={R.grid2}>
            <NI label={t.race.avgTemp}  value={form.avgTempCelsius}  onChange={v=>f("avgTempCelsius",v)}  ph="26"/>
            <NI label={t.race.maxTemp}  value={form.maxTempCelsius}  onChange={v=>f("maxTempCelsius",v)}  ph="34"/>
            <NI label={t.race.humidity} value={form.humidityPercent} onChange={v=>f("humidityPercent",v)} ph="75"/>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:14 }}>
            <label style={R.lbl}>{t.race.multiDay}</label>
            <button onClick={()=>f("isMultiDay",!form.isMultiDay)} style={{
              padding:"5px 14px", border:"1px solid", borderRadius:5, cursor:"pointer",
              fontSize:12, letterSpacing:"0.1em", fontFamily:"monospace", transition:"all 0.15s",
              borderColor: form.isMultiDay?"rgba(0,200,150,0.4)":"#2D3A4F",
              color: form.isMultiDay?"#00C896":"#A0BEB6",
              background: form.isMultiDay?"rgba(0,200,150,0.08)":"transparent",
            }}>{form.isMultiDay?"YES":"NO"}</button>
          </div>
          <SI label={t.race.status} value={form.status} onChange={v=>f("status",v)}
            options={[["target","Target"],["registered","Registered"],["completed","Completed"]]}/>
          <SaveButton onClick={doSaveRace} disabled={!form.name||!form.distanceKm} saving={saving} saved={saved}
            label={t.race.saveRace} savedLabel={t.race.raceSaved}/>
        </motion.div>
      )}

      {/* ── MY RACES ── */}
      {mode === "races" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: 32 }}>
          {races.length === 0 ? <p style={R.empty}>{t.race.noRaces}</p> : races.map((race, i) => {
            const rsi = race._rsi?.raceSeverityIndex ?? 0;
            const col = rsi >= 80?"#E05555":rsi >= 60?"#EF9F27":rsi >= 40?"#F7C940":"#00C896";
            return (
              <motion.div key={race.id} style={R.raceCard} initial={{ opacity:0,y:6 }} animate={{ opacity:1,y:0 }} transition={{ delay:i*0.05 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:8 }}>
                  <div>
                    <div style={{ fontSize:14, color:"#C8DED8", fontFamily:"monospace", marginBottom:2 }}>{race.name}</div>
                    <div style={{ fontSize:12, color:"#7FA898", letterSpacing:"0.04em", fontFamily:"monospace" }}>
                      {race.structure?.distanceKm}km · {race.structure?.verticalGainM}m D+
                    </div>
                  </div>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontSize:24, fontFamily:"'DM Serif Display',serif", color:col }}>{rsi}</div>
                    <div style={{ fontSize:10, color:"#7FA898", letterSpacing:"0.1em", fontFamily:"monospace" }}>RSI</div>
                  </div>
                </div>
                <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
                  {[race.status?.toUpperCase(), race._rsi?.thermalStressIndex>50&&"HEAT", race.structure?.nightExposurePercent>20&&"NIGHT", race.structure?.isMultiDay&&"MULTI-DAY"]
                    .filter(Boolean).map(tag => (
                    <span key={tag} style={{ fontSize:11, color:"#7FA898", border:"1px solid #2D3A4F", padding:"2px 5px", borderRadius:3, fontFamily:"monospace", letterSpacing:"0.06em" }}>{tag}</span>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* ── PREDICTION ── */}
      {mode === "predict" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: 32 }}>
          {!athlFeat ? <p style={R.empty}>{t.race.noProfile}</p>
          : !weekFeat ? <p style={R.empty}>{t.race.noTraining}</p>
          : !liveRSI  ? <p style={R.empty}>{t.race.noRSI}</p>
          : <>
              <ProbDisplay pred={livePred}/>
              <div style={{ background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:10, padding:"14px", marginTop:12 }}>
                <SectionLabel>{t.race.athleteSigs}</SectionLabel>
                <ScoreBar label="Adaptation Capacity" value={athlFeat.adaptationCapacityScore}  color="#00C896"/>
                <ScoreBar label="Fatigue Tolerance"   value={athlFeat.fatigueTolerance}          color="#6C7EF0"/>
                <ScoreBar label="Experience Factor"   value={Math.round(athlFeat.experienceWeightFactor*100)} color="#8B6FD4"/>
                <ScoreBar label="Injury Sensitivity"  value={athlFeat.injuryRiskSensitivity}     color="#EF9F27"/>
                <SectionLabel style={{ marginTop:12 }}>{t.race.trainingSigs}</SectionLabel>
                <ScoreBar label="Weekly Readiness"    value={weekFeat.overallWeeklyReadiness}    color="#00C896"/>
                <ScoreBar label="Long Run Ready"      value={weekFeat.longRunReadinessScore}      color="#6C7EF0"/>
                <ScoreBar label="Vertical Stress"     value={weekFeat.verticalStressIndex}        color="#EF9F27"/>
                <SectionLabel style={{ marginTop:12 }}>{t.race.raceSeverity}</SectionLabel>
                <ScoreBar label="RSI"             value={liveRSI.raceSeverityIndex}   color="#E05555"/>
                <ScoreBar label="Thermal Stress"  value={liveRSI.thermalStressIndex}  color="#EF9F27"/>
              </div>
              <p style={{ textAlign:"center", fontSize:12, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.06em", marginTop:12 }}>
                {t.race.predVersion} · {livePred?.confidenceScore}% confidence
              </p>
            </>
          }
        </motion.div>
      )}
    </div>
  );
}

const R = {
  page:    { padding:"14px 16px 0" },
  tabs:    { display:"flex", borderBottom:"1px solid #1E2D42", marginBottom:16 },
  tab:     { flex:1, padding:"10px 0", background:"none", border:"none", borderBottom:"2px solid", fontSize:13, letterSpacing:"0.12em", cursor:"pointer", fontFamily:"monospace", fontWeight:700, transition:"all 0.15s" },
  lbl:     { fontSize:12, letterSpacing:"0.1em", color:"#A0BEB6", fontFamily:"monospace", fontWeight:600 },
  inp:     { width:"100%", background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:7, color:"#E8F2EE", fontSize:14, padding:"10px 12px", outline:"none", fontFamily:"monospace", boxSizing:"border-box" },
  grid2:   { display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:12 },
  raceCard:{ background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:9, padding:"14px 16px", marginBottom:8 },
  predCard:{ background:"#1E2535", border:"1px solid rgba(0,200,150,0.15)", borderRadius:10, padding:16, marginBottom:12 },
  empty:   { fontSize:13, color:"#7FA898", fontFamily:"monospace", textAlign:"center", padding:"32px 0", letterSpacing:"0.04em" },
};
