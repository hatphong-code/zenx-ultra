import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  computeRSI, computePrediction, addRace, getRaces,
  getRecentWeeklySignals, getAthleteProfile, computeAthleteFeatures,
} from "../services/zenxUltraService";

// ─── RSI Gauge ────────────────────────────────────────────────────────────────
function RSIGauge({ rsi }) {
  const score = rsi?.raceSeverityIndex ?? 0;
  const color = score >= 80 ? "#E05555" : score >= 60 ? "#EF9F27" : score >= 40 ? "#F7C940" : "#00C896";
  const label = score >= 80 ? "EXTREME" : score >= 60 ? "SEVERE" : score >= 40 ? "MODERATE" : "MANAGEABLE";

  // SVG arc: 180° semi-circle
  const R = 54, CX = 64, CY = 64;
  const angle = (score / 100) * 180 - 180; // -180 to 0
  const rad = (angle * Math.PI) / 180;
  const x = CX + R * Math.cos(rad);
  const y = CY + R * Math.sin(rad);

  return (
    <div style={g.gaugeWrap}>
      <svg width="128" height="74" viewBox="0 0 128 74">
        {/* Track */}
        <path
          d={`M 10 64 A 54 54 0 0 1 118 64`}
          fill="none" stroke="#1E2535" strokeWidth="6" strokeLinecap="round"
        />
        {/* Fill */}
        <motion.path
          d={`M 10 64 A 54 54 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`}
          fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        />
        {/* Needle dot */}
        <motion.circle
          cx={x} cy={y} r="4" fill={color}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
        />
        {/* Score text */}
        <text x="64" y="52" textAnchor="middle" fill="#E8F2EE"
          fontSize="22" fontFamily="'DM Serif Display', serif">
          {score}
        </text>
        <text x="64" y="66" textAnchor="middle" fill={color}
          fontSize="7" fontFamily="monospace" letterSpacing="2">
          {label}
        </text>
      </svg>
      <div style={g.gaugeLabels}>
        <span style={{ ...g.gaugeEdge, color: "#00C896" }}>0</span>
        <span style={{ ...g.gaugeEdge, color: "#E05555" }}>100</span>
      </div>
    </div>
  );
}

// ─── Breakdown bar ─────────────────────────────────────────────────────────────
function BreakdownBar({ label, value, color = "#00C896" }) {
  return (
    <div style={{ marginBottom: 7 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
        <span style={{ fontSize: 14, color: "#C8E0D8", letterSpacing: "0.1em", fontFamily: "monospace" }}>{label}</span>
        <span style={{ fontSize: 14, color: "#CCE4DC", fontFamily: "monospace" }}>{value}</span>
      </div>
      <div style={{ height: 2, background: "#1E2535", borderRadius: 1 }}>
        <motion.div
          style={{ height: "100%", borderRadius: 1, background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </div>
  );
}

// ─── Probability display ──────────────────────────────────────────────────────
function ProbabilityDisplay({ prediction }) {
  if (!prediction) return null;
  const { finishProbabilityScore: p, finishProbabilityBand, riskEscalationSignal, riskFactors } = prediction;
  const color = p >= 70 ? "#00C896" : p >= 50 ? "#EF9F27" : "#E05555";
  const signalColor = {
    none: "#00C896", watch: "#F7C940", warning: "#EF9F27", critical: "#E05555",
  }[riskEscalationSignal] ?? "#C8E0D8";

  return (
    <motion.div
      style={r.predCard}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div style={r.predHeader}>
        <span style={r.predLabel}>FINISH PROBABILITY</span>
        <span style={{ ...r.predSignal, color: signalColor, borderColor: `${signalColor}40` }}>
          {riskEscalationSignal.toUpperCase()}
        </span>
      </div>

      <div style={r.predScoreRow}>
        <span style={{ ...r.predScore, color }}>{p}%</span>
        <span style={{ fontSize: 15, color: "#C8E0D8", fontFamily: "monospace", letterSpacing: "0.06em" }}>
          {finishProbabilityBand.replace("_", " ").toUpperCase()}
        </span>
      </div>

      {/* Probability bar */}
      <div style={{ height: 4, background: "#1E2535", borderRadius: 2, marginBottom: 14, overflow: "hidden" }}>
        <motion.div
          style={{ height: "100%", borderRadius: 2, background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${p}%` }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>

      {/* Fatigue trajectory */}
      <div style={r.fatigueRow}>
        <div style={r.fatigueItem}>
          <span style={r.fatigueLabel}>CURRENT FATIGUE</span>
          <span style={{ ...r.fatigueVal, color: prediction.fatigueTrajectoryCurrent > 70 ? "#EF9F27" : "#CCE4DC" }}>
            {prediction.fatigueTrajectoryCurrent}
          </span>
        </div>
        <div style={r.fatigueDivider}/>
        <div style={r.fatigueItem}>
          <span style={r.fatigueLabel}>RACE DAY PROJ.</span>
          <span style={{ ...r.fatigueVal, color: prediction.fatigueTrajectoryRaceDay > 80 ? "#E05555" : prediction.fatigueTrajectoryRaceDay > 60 ? "#EF9F27" : "#CCE4DC" }}>
            {prediction.fatigueTrajectoryRaceDay}
          </span>
        </div>
        <div style={r.fatigueDivider}/>
        <div style={r.fatigueItem}>
          <span style={r.fatigueLabel}>CONFIDENCE</span>
          <span style={{ ...r.fatigueVal, color: "#C8E0D8" }}>{prediction.confidenceScore}%</span>
        </div>
      </div>

      {/* Risk factors */}
      {riskFactors.length > 0 && (
        <div style={r.riskSection}>
          <span style={r.riskLabel}>RISK FACTORS</span>
          <div style={r.riskList}>
            {riskFactors.map(rf => (
              <span key={rf} style={r.riskBadge}>
                {rf.replace(/_/g, " ")}
              </span>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ─── Race Intelligence page ───────────────────────────────────────────────────
export default function RacePage({ uid }) {
  const [mode, setMode] = useState("rsi");     // "rsi" | "races" | "predict"
  const [saving, setSaving] = useState(false);
  const [saved, setSaved]   = useState(false);
  const [races, setRaces]   = useState([]);
  const [liveRSI, setLiveRSI]         = useState(null);
  const [livePrediction, setLivePrediction] = useState(null);
  const [athleteFeatures, setAthleteFeatures] = useState(null);
  const [weeklyFeatures, setWeeklyFeatures]   = useState(null);

  const [form, setForm] = useState({
    name: "",
    raceDate: "",
    distanceKm: "",
    verticalGainM: "",
    technicalityIndex: "5",
    cutoffStructure: "moderate",
    nightExposurePercent: "0",
    altitudeMaxM: "500",
    isMultiDay: false,
    checkpointCount: "5",
    avgTempCelsius: "25",
    maxTempCelsius: "30",
    humidityPercent: "65",
    windExposure: "moderate",
    status: "target",
  });

  const f = (field, val) => setForm(prev => ({ ...prev, [field]: val }));
  const n = (v) => parseFloat(v) || 0;

  // Load data on mount
  useEffect(() => {
    if (!uid) return;
    getRaces(uid).then(setRaces).catch(() => {});
    // Load athlete features for prediction
    getAthleteProfile(uid).then(profile => {
      if (profile?._features) setAthleteFeatures(profile._features);
    }).catch(() => {});
    // Load latest weekly signal
    getRecentWeeklySignals(uid, 1).then(weeks => {
      if (weeks[0]?._features) setWeeklyFeatures(weeks[0]._features);
    }).catch(() => {});
  }, [uid]);

  // Compute RSI live
  useEffect(() => {
    if (!form.distanceKm) { setLiveRSI(null); return; }
    const structure = {
      distanceKm:           n(form.distanceKm),
      verticalGainM:        n(form.verticalGainM),
      technicalityIndex:    n(form.technicalityIndex),
      cutoffStructure:      form.cutoffStructure,
      nightExposurePercent: n(form.nightExposurePercent),
      altitudeMaxM:         n(form.altitudeMaxM),
      isMultiDay:           form.isMultiDay,
      checkpointCount:      n(form.checkpointCount),
    };
    const environment = {
      avgTempCelsius:  n(form.avgTempCelsius),
      maxTempCelsius:  n(form.maxTempCelsius),
      humidityPercent: n(form.humidityPercent),
      windExposure:    form.windExposure,
    };
    const rsi = computeRSI(structure, environment);
    setLiveRSI(rsi);

    // Compute prediction if we have athlete + weekly data
    if (athleteFeatures && weeklyFeatures) {
      const pred = computePrediction(athleteFeatures, weeklyFeatures, rsi);
      setLivePrediction(pred);
    }
  }, [form, athleteFeatures, weeklyFeatures]);

  async function saveRace() {
    if (!uid || !form.name || !form.distanceKm) return;
    setSaving(true);
    try {
      const structure = {
        distanceKm:           n(form.distanceKm),
        verticalGainM:        n(form.verticalGainM),
        technicalityIndex:    n(form.technicalityIndex),
        cutoffStructure:      form.cutoffStructure,
        nightExposurePercent: n(form.nightExposurePercent),
        altitudeMaxM:         n(form.altitudeMaxM),
        isMultiDay:           form.isMultiDay,
        checkpointCount:      n(form.checkpointCount),
      };
      const environment = {
        avgTempCelsius:  n(form.avgTempCelsius),
        maxTempCelsius:  n(form.maxTempCelsius),
        humidityPercent: n(form.humidityPercent),
        windExposure:    form.windExposure,
      };
      await addRace(uid, {
        name: form.name,
        raceDate: form.raceDate ? new Date(form.raceDate) : new Date(),
        status: form.status,
        structure, environment,
        isCustom: true,
        notes: "",
      });
      const fresh = await getRaces(uid);
      setRaces(fresh);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={r.page}>

      {/* Mode tabs */}
      <div style={r.tabs}>
        {[["rsi","RSI CALC"], ["races","MY RACES"], ["predict","PREDICTION"]].map(([id, label]) => (
          <button key={id} style={{
            ...r.tab,
            borderBottomColor: mode === id ? "#00C896" : "transparent",
            color: mode === id ? "#00C896" : "#C8E0D8",
          }} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>

      {/* ── RSI CALCULATOR ── */}
      {mode === "rsi" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>

          {/* Live RSI gauge */}
          {liveRSI ? (
            <motion.div style={r.gaugeCard} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div style={r.sectionLabel}>RACE SEVERITY INDEX · v1.0</div>
              <RSIGauge rsi={liveRSI}/>
              <div style={{ marginTop: 8 }}>
                <BreakdownBar label="TERRAIN TECHNICALITY"   value={liveRSI.terrainTechnicalityIndex}       color="#6C7EF0"/>
                <BreakdownBar label="THERMAL STRESS"         value={liveRSI.thermalStressIndex}             color="#EF9F27"/>
                <BreakdownBar label="ALTITUDE STRESS"        value={liveRSI.altitudeStressIndex}            color="#8B6FD4"/>
                <BreakdownBar label="CUTOFF PRESSURE"        value={liveRSI.cutoffPressureIndex}            color="#E05555"/>
                <BreakdownBar label="NIGHT EXPOSURE"         value={liveRSI.nightExposureRatio * 100}       color="#4A5A9E"/>
                <BreakdownBar label="CHECKPOINT COMPLEXITY"  value={liveRSI.checkpointComplexityIndex}      color="#2A8A7E"/>
              </div>
            </motion.div>
          ) : (
            <div style={r.gaugeCard}>
              <div style={r.sectionLabel}>RACE SEVERITY INDEX · v1.0</div>
              <div style={r.emptyGauge}>
                <span style={{ fontSize: 14, color: "#B8D4CC", letterSpacing: "0.1em", fontFamily: "monospace" }}>
                  ENTER RACE DATA BELOW
                </span>
              </div>
            </div>
          )}

          {/* Form */}
          <div style={r.sectionLabel}>THÔNG TIN CUỘC ĐUA</div>

          <InputRow label="TÊN CUỘC ĐUA">
            <input style={r.input} value={form.name} onChange={e => f("name", e.target.value)} placeholder="Prenn Trail Summit 100KM"/>
          </InputRow>
          <InputRow label="NGÀY ĐUA">
            <input style={r.input} type="date" value={form.raceDate} onChange={e => f("raceDate", e.target.value)}/>
          </InputRow>

          <div style={r.grid2}>
            <SmallInput label="KHOẢNG CÁCH (km)" value={form.distanceKm}    onChange={v => f("distanceKm", v)}    ph="100"/>
            <SmallInput label="ĐỘ TĂNG (m)"       value={form.verticalGainM} onChange={v => f("verticalGainM", v)} ph="4000"/>
            <SmallInput label="ĐỘ CAO MAX (m)"    value={form.altitudeMaxM}  onChange={v => f("altitudeMaxM", v)}  ph="1500"/>
            <SmallInput label="CHECKPOINTS"        value={form.checkpointCount} onChange={v => f("checkpointCount", v)} ph="8"/>
          </div>

          <div style={r.sectionLabel}>ĐỊA HÌNH & ĐỘ KHÓ</div>

          <LabeledSlider
            label="TECHNICALITY" min={1} max={10} value={form.technicalityIndex}
            onChange={v => f("technicalityIndex", v)} display={`${form.technicalityIndex}/10`}
          />
          <LabeledSlider
            label="NIGHT EXPOSURE" min={0} max={100} value={form.nightExposurePercent}
            onChange={v => f("nightExposurePercent", v)} display={`${form.nightExposurePercent}%`}
          />

          <SelectRow label="CUTOFF" value={form.cutoffStructure} onChange={v => f("cutoffStructure", v)}
            options={[["relaxed","Relaxed"],["moderate","Moderate"],["strict","Strict"],["extreme","Extreme"]]}
          />
          <SelectRow label="WIND" value={form.windExposure} onChange={v => f("windExposure", v)}
            options={[["sheltered","Sheltered"],["moderate","Moderate"],["exposed","Exposed"]]}
          />

          <div style={{ ...r.sectionLabel, marginTop: 8 }}>MÔI TRƯỜNG NHIỆT</div>
          <div style={r.grid2}>
            <SmallInput label="NHIỆT ĐỘ TB (°C)"  value={form.avgTempCelsius}  onChange={v => f("avgTempCelsius", v)}  ph="26"/>
            <SmallInput label="NHIỆT ĐỘ MAX (°C)" value={form.maxTempCelsius}  onChange={v => f("maxTempCelsius", v)}  ph="34"/>
            <SmallInput label="ĐỘ ẨM (%)"         value={form.humidityPercent} onChange={v => f("humidityPercent", v)} ph="75"/>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
            <label style={{ fontSize: 14, color: "#C8E0D8", letterSpacing: "0.1em", fontFamily: "monospace" }}>MULTI-DAY</label>
            <button
              style={{
                ...r.toggleBtn,
                borderColor: form.isMultiDay ? "rgba(0,200,150,0.3)" : "#B8D4CC",
                color: form.isMultiDay ? "#00C896" : "#C8E0D8",
                background: form.isMultiDay ? "rgba(0,200,150,0.06)" : "transparent",
              }}
              onClick={() => f("isMultiDay", !form.isMultiDay)}
            >
              {form.isMultiDay ? "YES" : "NO"}
            </button>
          </div>

          <SelectRow label="STATUS" value={form.status} onChange={v => f("status", v)}
            options={[["target","Target"],["registered","Registered"],["completed","Completed"]]}
          />

          <button
            style={{
              ...r.saveBtn,
              opacity: !form.name || !form.distanceKm || saving ? 0.4 : 1,
              cursor: !form.name || !form.distanceKm || saving ? "not-allowed" : "pointer",
              color: saved ? "#00C896" : "#00C896",
            }}
            onClick={saveRace}
            disabled={!form.name || !form.distanceKm || saving}
          >
            {saved ? "✓ RACE SAVED" : saving ? "SAVING..." : "SAVE RACE →"}
          </button>
        </motion.div>
      )}

      {/* ── MY RACES ── */}
      {mode === "races" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          {races.length === 0 && (
            <p style={r.empty}>Chưa có race. Dùng RSI Calc để thêm race đầu tiên.</p>
          )}
          {races.map((race, i) => {
            const rsi = race._rsi?.raceSeverityIndex ?? 0;
            const color = rsi >= 80 ? "#E05555" : rsi >= 60 ? "#EF9F27" : rsi >= 40 ? "#F7C940" : "#00C896";
            return (
              <motion.div
                key={race.id}
                style={r.raceCard}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <div style={r.raceHeader}>
                  <div>
                    <div style={r.raceName}>{race.name}</div>
                    <div style={r.raceMeta}>
                      {race.structure?.distanceKm}km · {race.structure?.verticalGainM}m D+
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ ...r.rsiScore, color }}>{rsi}</div>
                    <div style={{ fontSize: 15, color: "#C8E0D8", letterSpacing: "0.1em", fontFamily: "monospace" }}>RSI</div>
                  </div>
                </div>
                <div style={r.raceTags}>
                  <RaceTag label={race.status.toUpperCase()} color="#C8E0D8"/>
                  {race._rsi?.thermalStressIndex > 50 && <RaceTag label="HEAT" color="#EF9F27"/>}
                  {race.structure?.nightExposurePercent > 20 && <RaceTag label="NIGHT" color="#8B6FD4"/>}
                  {race.structure?.isMultiDay && <RaceTag label="MULTI-DAY" color="#6C7EF0"/>}
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* ── PREDICTION ── */}
      {mode === "predict" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          {!athleteFeatures ? (
            <div style={r.lockedMsg}>
              <p style={{ fontSize: 15, color: "#C8E0D8", fontFamily: "monospace", textAlign: "center", padding: "32px 0" }}>
                Complete Athlete Profile để unlock Prediction Engine.
              </p>
            </div>
          ) : !weeklyFeatures ? (
            <div style={r.lockedMsg}>
              <p style={{ fontSize: 15, color: "#C8E0D8", fontFamily: "monospace", textAlign: "center", padding: "32px 0" }}>
                Log ít nhất 1 tuần training để generate prediction.
              </p>
            </div>
          ) : !liveRSI ? (
            <div style={r.lockedMsg}>
              <p style={{ fontSize: 15, color: "#C8E0D8", fontFamily: "monospace", textAlign: "center", padding: "32px 0" }}>
                Nhập thông tin race trong RSI Calc để tính prediction.
              </p>
            </div>
          ) : (
            <>
              <ProbabilityDisplay prediction={livePrediction}/>

              {/* Athlete features snapshot */}
              <div style={{ ...r.gaugeCard, marginTop: 12 }}>
                <div style={r.sectionLabel}>ATHLETE SIGNALS</div>
                <BreakdownBar label="ADAPTATION CAPACITY"  value={athleteFeatures.adaptationCapacityScore}  color="#00C896"/>
                <BreakdownBar label="FATIGUE TOLERANCE"    value={athleteFeatures.fatigueTolerance}          color="#6C7EF0"/>
                <BreakdownBar label="EXPERIENCE FACTOR"    value={athleteFeatures.experienceWeightFactor * 100} color="#8B6FD4"/>
                <BreakdownBar label="INJURY SENSITIVITY"   value={athleteFeatures.injuryRiskSensitivity}     color="#EF9F27"/>

                <div style={{ ...r.sectionLabel, marginTop: 12 }}>TRAINING SIGNALS</div>
                <BreakdownBar label="WEEKLY READINESS"     value={weeklyFeatures.overallWeeklyReadiness}    color="#00C896"/>
                <BreakdownBar label="LONG RUN READY"       value={weeklyFeatures.longRunReadinessScore}      color="#6C7EF0"/>
                <BreakdownBar label="VERTICAL STRESS"      value={weeklyFeatures.verticalStressIndex}        color="#EF9F27"/>

                <div style={{ ...r.sectionLabel, marginTop: 12 }}>RACE SEVERITY</div>
                <BreakdownBar label="RSI"                  value={liveRSI.raceSeverityIndex}                color="#E05555"/>
                <BreakdownBar label="THERMAL STRESS"       value={liveRSI.thermalStressIndex}               color="#EF9F27"/>
              </div>

              <div style={r.disclaimerRow}>
                <span style={r.disclaimer}>
                  Prediction Engine v1.0 · Rule-based · Model confidence: {livePrediction?.confidenceScore}%
                </span>
              </div>
            </>
          )}
        </motion.div>
      )}
    </div>
  );
}

// ─── Small helpers ─────────────────────────────────────────────────────────────
function InputRow({ label, children }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <label style={r.fieldLabel}>{label}</label>
      <div style={{ marginTop: 4 }}>{children}</div>
    </div>
  );
}
function SmallInput({ label, value, onChange, ph }) {
  return (
    <div>
      <label style={r.fieldLabel}>{label}</label>
      <input style={{ ...r.input, marginTop: 4 }} type="number" inputMode="decimal"
        value={value} onChange={e => onChange(e.target.value)} placeholder={ph}/>
    </div>
  );
}
function SelectRow({ label, value, onChange, options }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <label style={r.fieldLabel}>{label}</label>
      <select style={{ ...r.input, marginTop: 4 }} value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}
function LabeledSlider({ label, min, max, value, onChange, display }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
        <label style={r.fieldLabel}>{label}</label>
        <span style={{ fontSize: 14, color: "#00C896", fontFamily: "monospace" }}>{display}</span>
      </div>
      <input type="range" min={min} max={max} value={value}
        onChange={e => onChange(e.target.value)} style={{ width: "100%", accentColor: "#00C896" }}/>
    </div>
  );
}
function RaceTag({ label, color }) {
  return (
    <span style={{ fontSize: 14, color, border: `0.5px solid ${color}40`, padding: "2px 5px", borderRadius: 3, fontFamily: "monospace", letterSpacing: "0.08em" }}>
      {label}
    </span>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const g = {
  gaugeWrap:   { display: "flex", flexDirection: "column", alignItems: "center", margin: "8px 0 12px" },
  gaugeLabels: { display: "flex", justifyContent: "space-between", width: 128, marginTop: -4 },
  gaugeEdge:   { fontSize: 14, fontFamily: "monospace", letterSpacing: "0.06em" },
};

const r = {
  page:       { padding: "14px 16px 0" },
  tabs:       { display: "flex", borderBottom: "0.5px solid rgba(255,255,255,0.08)", marginBottom: 16 },
  tab:        { flex: 1, padding: "8px 0", background: "none", border: "none", borderBottom: "1.5px solid", fontSize: 14, letterSpacing: "0.12em", cursor: "pointer", fontFamily: "monospace", fontWeight: 600, transition: "all 0.15s" },
  sectionLabel: { fontSize: 14, letterSpacing: "0.16em", color: "#C8E0D8", fontFamily: "monospace", fontWeight: 600, marginBottom: 10, marginTop: 4 },
  gaugeCard:  { background: "#1E2535", border: "0.5px solid rgba(0,200,150,0.08)", borderRadius: 10, padding: "14px 14px 10px", marginBottom: 16 },
  emptyGauge: { height: 74, display: "flex", alignItems: "center", justifyContent: "center" },
  grid2:      { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 },
  fieldLabel: { fontSize: 14, letterSpacing: "0.12em", color: "#C8E0D8", fontFamily: "monospace", fontWeight: 600 },
  input:      { width: "100%", background: "#1E2535", border: "0.5px solid #1A2840", borderRadius: 6, color: "#E8F2EE", fontSize: 15, padding: "9px 11px", outline: "none", fontFamily: "monospace", boxSizing: "border-box", WebkitAppearance: "none" },
  toggleBtn:  { padding: "5px 12px", border: "0.5px solid", borderRadius: 5, cursor: "pointer", fontSize: 14, letterSpacing: "0.1em", fontFamily: "monospace", transition: "all 0.15s" },
  saveBtn:    { width: "100%", padding: "13px", background: "transparent", border: "0.5px solid rgba(0,200,150,0.25)", borderRadius: 8, color: "#00C896", fontSize: 14, letterSpacing: "0.1em", cursor: "pointer", fontFamily: "monospace", fontWeight: 600, marginBottom: 16 },
  empty:      { fontSize: 15, color: "#B8D4CC", fontFamily: "monospace", textAlign: "center", padding: "32px 0", letterSpacing: "0.06em" },
  raceCard:   { background: "#1E2535", border: "0.5px solid #1A2840", borderRadius: 8, padding: "12px 14px", marginBottom: 8 },
  raceHeader: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 },
  raceName:   { fontSize: 15, color: "#CCE4DC", fontFamily: "monospace", marginBottom: 2 },
  raceMeta:   { fontSize: 14, color: "#B8D4CC", letterSpacing: "0.06em", fontFamily: "monospace" },
  rsiScore:   { fontSize: 22, fontFamily: "'DM Serif Display', serif" },
  raceTags:   { display: "flex", gap: 5, flexWrap: "wrap" },
  predCard:   { background: "#1E2535", border: "0.5px solid rgba(0,200,150,0.1)", borderRadius: 10, padding: 16, marginBottom: 12 },
  predHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  predLabel:  { fontSize: 14, letterSpacing: "0.16em", color: "#C8E0D8", fontFamily: "monospace", fontWeight: 600 },
  predSignal: { fontSize: 14, letterSpacing: "0.1em", border: "0.5px solid", padding: "2px 7px", borderRadius: 3, fontFamily: "monospace" },
  predScoreRow: { display: "flex", alignItems: "baseline", gap: 10, marginBottom: 10 },
  predScore:  { fontSize: 42, fontFamily: "'DM Serif Display', serif", lineHeight: 1 },
  fatigueRow: { display: "flex", marginBottom: 12 },
  fatigueItem:{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3 },
  fatigueDivider: { width: "0.5px", background: "#B8D4CC" },
  fatigueLabel: { fontSize: 15, color: "#B8D4CC", letterSpacing: "0.1em", fontFamily: "monospace", textAlign: "center" },
  fatigueVal: { fontSize: 18, fontFamily: "'DM Serif Display', serif" },
  riskSection:{ borderTop: "0.5px solid rgba(255,255,255,0.08)", paddingTop: 10 },
  riskLabel:  { fontSize: 14, color: "#C8E0D8", letterSpacing: "0.12em", fontFamily: "monospace", display: "block", marginBottom: 6 },
  riskList:   { display: "flex", flexWrap: "wrap", gap: 5 },
  riskBadge:  { fontSize: 14, color: "#E05555", border: "0.5px solid rgba(224,85,85,0.3)", padding: "2px 6px", borderRadius: 3, fontFamily: "monospace", letterSpacing: "0.06em" },
  lockedMsg:  {},
  disclaimerRow: { textAlign: "center", paddingBottom: 8 },
  disclaimer: { fontSize: 14, color: "#B8D4CC", fontFamily: "monospace", letterSpacing: "0.06em" },
};
