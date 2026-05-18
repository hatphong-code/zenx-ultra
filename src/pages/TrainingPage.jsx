import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useLang } from "../lib/i18n";
import { addTrainingSession, getRecentSessions, saveWeeklySignal, getRecentWeeklySignals } from "../lib/db/trainingDb";
import { computeWeeklyFeatures } from "../lib/engines/signalEngine";
import { getWeekId, toNum } from "../lib/utils";
import SectionLabel from "../components/ui/SectionLabel";
import ErrorBanner  from "../components/ui/ErrorBanner";
import SaveButton   from "../components/ui/SaveButton";
import ScoreBar     from "../components/ui/ScoreBar";

// ── Toggle chip ───────────────────────────────────────────────────────────────
function Chip({ label, value, onChange }) {
  return (
    <button onClick={() => onChange(!value)} style={{
      padding: "8px 14px", borderRadius: 6, border: "1px solid",
      fontSize: 13, letterSpacing: "0.04em", cursor: "pointer",
      fontFamily: "monospace", transition: "all 0.15s", background: "transparent",
      borderColor: value ? "rgba(0,200,150,0.5)" : "#2D3A4F",
      color:       value ? "#00C896" : "#A0BEB6",
      backgroundColor: value ? "rgba(0,200,150,0.08)" : "transparent",
    }}>
      {value ? "✓ " : ""}{label}
    </button>
  );
}

// ── Stat cell ─────────────────────────────────────────────────────────────────
function Stat({ v, l }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 13, color: "#C8DED8", fontFamily: "monospace" }}>{v}</div>
      <div style={{ fontSize: 11, color: "#7FA898", letterSpacing: "0.08em", fontFamily: "monospace", marginTop: 2 }}>{l}</div>
    </div>
  );
}

function Badge({ label, color = "#EF9F27" }) {
  return (
    <span style={{ fontSize: 11, letterSpacing: "0.1em", color, border: `1px solid ${color}50`, padding: "2px 7px", borderRadius: 4, fontFamily: "monospace" }}>
      {label}
    </span>
  );
}

// ── Field helpers ─────────────────────────────────────────────────────────────
function NF({ label, value, onChange, ph, unit }) {
  return (
    <div>
      <label style={F.lbl}>{label}{unit && <span style={{ color: "#7FA898" }}> ({unit})</span>}</label>
      <input style={{ ...F.inp, marginTop: 5 }} type="number" inputMode="decimal"
        value={value} onChange={e => onChange(e.target.value)} placeholder={ph}/>
    </div>
  );
}
function DF({ label, value, onChange }) {
  return (
    <div>
      <label style={F.lbl}>{label}</label>
      <input style={{ ...F.inp, marginTop: 5 }} type="date" value={value} onChange={e => onChange(e.target.value)}/>
    </div>
  );
}
function SF({ label, value, onChange, options }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={F.lbl}>{label}</label>
      <select style={{ ...F.inp, marginTop: 5 }} value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}
function SLR({ label, value, min, max, step = 1, onChange, display, accent = "#00C896" }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <label style={F.lbl}>{label}</label>
        <span style={{ fontSize: 13, color: accent, fontFamily: "monospace", fontWeight: 600 }}>{display}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(e.target.value)} style={{ width: "100%", accentColor: accent }}/>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function TrainingPage({ uid }) {
  const { t } = useLang();
  const [mode,    setMode]    = useState("log");
  const [saving,  setSaving]  = useState(false);
  const [saved,   setSaved]   = useState(false);
  const [error,   setError]   = useState(null);
  const [preview, setPreview] = useState(null);
  const [weeks,   setWeeks]   = useState([]);
  const [sessions,setSessions]= useState([]);

  const [week, setWeek] = useState({
    totalDistance: "", totalVertical: "", longestRunKm: "", sessionCount: "",
    hadBackToBack: false, hadNightRun: false, hadStrengthSession: false,
    fuelingConsistency: "50", avgSleepHours: "7", avgStressLevel: "4",
  });
  const [sess, setSess] = useState({
    date: new Date().toISOString().split("T")[0],
    sessionType: "easy", distance: "", duration: "", verticalGain: "",
    perceivedEffort: "6", terrain: "trail_easy", nightRunning: false, notes: "",
  });

  const w  = (k, v) => setWeek(p => ({ ...p, [k]: v }));
  const ws = (k, v) => setSess(p => ({ ...p, [k]: v }));

  useEffect(() => {
    if (!uid) return;
    getRecentWeeklySignals(uid, 6).then(setWeeks).catch(console.error);
    getRecentSessions(uid, 8).then(setSessions).catch(console.error);
  }, [uid]);

  // Live signal preview
  useEffect(() => {
    const dist = toNum(week.totalDistance);
    const vert = toNum(week.totalVertical);
    if (dist > 0 || vert > 0) {
      setPreview(computeWeeklyFeatures({
        totalDistance: dist, totalVertical: vert,
        longestRunKm: toNum(week.longestRunKm), sessionCount: toNum(week.sessionCount),
        hadBackToBack: week.hadBackToBack, hadNightRun: week.hadNightRun,
        hadStrengthSession: week.hadStrengthSession,
        fuelingConsistency: toNum(week.fuelingConsistency),
        avgSleepHours: toNum(week.avgSleepHours), avgStressLevel: toNum(week.avgStressLevel),
      }));
    } else setPreview(null);
  }, [week]);

  async function doSaveWeek() {
    if (!week.totalDistance) { setError(t.errors.enterKm); return; }
    setSaving(true); setError(null);
    try {
      const wid = getWeekId();
      await saveWeeklySignal(uid, wid, {
        weekId: wid, weekStartDate: new Date(),
        totalDistance: toNum(week.totalDistance), totalVertical: toNum(week.totalVertical),
        longestRunKm: toNum(week.longestRunKm), sessionCount: toNum(week.sessionCount),
        hadBackToBack: week.hadBackToBack, hadNightRun: week.hadNightRun,
        hadStrengthSession: week.hadStrengthSession,
        fuelingConsistency: toNum(week.fuelingConsistency),
        avgSleepHours: toNum(week.avgSleepHours), avgStressLevel: toNum(week.avgStressLevel),
      });
      const fresh = await getRecentWeeklySignals(uid, 6);
      setWeeks(fresh);
      setSaved(true); setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      console.error(e);
      setError(t.errors.saveFailed + ": " + e.message);
    } finally { setSaving(false); }
  }

  async function doSaveSession() {
    if (!sess.distance) { setError(t.errors.enterDistance); return; }
    setSaving(true); setError(null);
    try {
      await addTrainingSession(uid, {
        date: new Date(sess.date), sessionType: sess.sessionType,
        distance: toNum(sess.distance), duration: toNum(sess.duration),
        verticalGain: toNum(sess.verticalGain), perceivedEffort: toNum(sess.perceivedEffort),
        terrain: sess.terrain, nightRunning: sess.nightRunning, notes: sess.notes,
      });
      const fresh = await getRecentSessions(uid, 8);
      setSessions(fresh);
      setSess(p => ({ ...p, distance: "", duration: "", verticalGain: "", notes: "" }));
      setSaved(true); setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      console.error(e);
      setError(t.errors.saveFailed + ": " + e.message);
    } finally { setSaving(false); }
  }

  return (
    <div style={F.page}>
      {/* Tabs */}
      <div style={F.tabs}>
        {[[" log", t.training.weekLog], ["session", t.training.session], ["history", t.training.history]].map(([id, label]) => (
          <button key={id} style={{ ...F.tab, borderBottomColor: mode === id.trim() ? "#00C896" : "transparent", color: mode === id.trim() ? "#00C896" : "#7FA898" }}
            onClick={() => { setMode(id.trim()); setError(null); }}>{label}</button>
        ))}
      </div>

      <ErrorBanner message={error}/>

      {/* ── WEEK LOG ── */}
      {mode === "log" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: 32 }}>
          <SectionLabel>{t.training.thisWeek} · {getWeekId()}</SectionLabel>
          <div style={F.grid2}>
            <NF label={t.training.totalKm}      value={week.totalDistance} onChange={v=>w("totalDistance",v)} ph="80"   unit="km"/>
            <NF label={t.training.verticalGain}  value={week.totalVertical} onChange={v=>w("totalVertical",v)} ph="2000" unit="m"/>
            <NF label={t.training.longestRun}    value={week.longestRunKm}  onChange={v=>w("longestRunKm",v)}  ph="28"   unit="km"/>
            <NF label={t.training.sessions}      value={week.sessionCount}  onChange={v=>w("sessionCount",v)}  ph="6"/>
          </div>
          <SectionLabel>{t.training.sessionTypes}</SectionLabel>
          <div style={F.chipRow}>
            <Chip label={t.training.backToBack} value={week.hadBackToBack}     onChange={v=>w("hadBackToBack",v)}/>
            <Chip label={t.training.nightRun}   value={week.hadNightRun}       onChange={v=>w("hadNightRun",v)}/>
            <Chip label={t.training.strength}   value={week.hadStrengthSession} onChange={v=>w("hadStrengthSession",v)}/>
          </div>
          <SectionLabel>{t.training.context}</SectionLabel>
          <SLR label={t.training.fueling} min={0}  max={100} value={week.fuelingConsistency} onChange={v=>w("fuelingConsistency",v)} display={`${week.fuelingConsistency}%`}/>
          <SLR label={t.training.avgSleep} min={4} max={10}  step={0.5} value={week.avgSleepHours} onChange={v=>w("avgSleepHours",v)} display={`${week.avgSleepHours}h`}/>
          <SLR label={t.training.stress}   min={1} max={10}  value={week.avgStressLevel} onChange={v=>w("avgStressLevel",v)} display={`${week.avgStressLevel}/10`} accent="#EF9F27"/>

          {preview && (
            <motion.div style={F.signalCard} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <SectionLabel color="#00C896">{t.training.signalPreview}</SectionLabel>
              <ScoreBar label="Weekly Load Density"    value={preview.weeklyLoadDensity}/>
              <ScoreBar label="Vertical Stress Index"  value={preview.verticalStressIndex}/>
              <ScoreBar label="Long Run Readiness"     value={preview.longRunReadinessScore}/>
              <ScoreBar label="Fueling Consistency"    value={preview.fuelingConsistencyScore}/>
              <ScoreBar label="Strength Support"       value={preview.strengthSupportIndex}      color="#6C7EF0"/>
              {week.hadBackToBack && <ScoreBar label="Back-to-Back Exposure" value={preview.backToBackExposureScore} color="#EF9F27"/>}
              {week.hadNightRun   && <ScoreBar label="Night Run Adaptation"  value={preview.nightRunAdaptationScore} color="#8B6FD4"/>}
              <div style={F.readRow}>
                <span style={{ fontSize: 13, color: "#A0BEB6", fontFamily: "monospace", letterSpacing: "0.08em" }}>{t.training.overallReady}</span>
                <span style={{ fontSize: 30, fontFamily: "'DM Serif Display',serif", color: preview.overallWeeklyReadiness >= 70 ? "#00C896" : preview.overallWeeklyReadiness >= 50 ? "#EF9F27" : "#E05555" }}>
                  {preview.overallWeeklyReadiness}
                </span>
              </div>
            </motion.div>
          )}

          <SaveButton onClick={doSaveWeek} disabled={!week.totalDistance} saving={saving} saved={saved}
            label={t.training.saveSignal} savedLabel={t.training.signalSaved}/>
        </motion.div>
      )}

      {/* ── SESSION ── */}
      {mode === "session" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: 32 }}>
          <SectionLabel>{t.training.logSession}</SectionLabel>
          <div style={F.grid2}>
            <DF label={t.training.date}     value={sess.date}           onChange={v=>ws("date",v)}/>
            <SF label={t.training.type}     value={sess.sessionType}    onChange={v=>ws("sessionType",v)}
              options={[["easy","Easy"],["tempo","Tempo"],["interval","Interval"],["long_run","Long Run"],["back_to_back","Back-to-back"],["vertical","Vertical"],["night","Night"],["strength","Strength"],["recovery","Recovery"]]}/>
            <NF label="KM"               value={sess.distance}      onChange={v=>ws("distance",v)}      ph="18" unit="km"/>
            <NF label={t.training.duration} value={sess.duration}    onChange={v=>ws("duration",v)}      ph="120" unit="min"/>
            <NF label="VERTICAL+"         value={sess.verticalGain}  onChange={v=>ws("verticalGain",v)}  ph="800" unit="m"/>
            <SF label={t.training.rpe}    value={sess.perceivedEffort} onChange={v=>ws("perceivedEffort",v)}
              options={[1,2,3,4,5,6,7,8,9,10].map(n=>[String(n),`${n}/10`])}/>
          </div>
          <SF label={t.training.terrain} value={sess.terrain} onChange={v=>ws("terrain",v)}
            options={[["road","Road"],["trail_easy","Trail Easy"],["trail_technical","Trail Technical"],["mountain","Mountain"],["mixed","Mixed"]]}/>
          <div style={{ marginTop: 10, marginBottom: 16 }}>
            <Chip label={`🌙 ${t.training.nightRun}`} value={sess.nightRunning} onChange={v=>ws("nightRunning",v)}/>
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={F.lbl}>{t.training.notes}</label>
            <textarea style={{ ...F.inp, height: 72, resize: "none", marginTop: 6, display: "block" }}
              value={sess.notes} onChange={e=>ws("notes",e.target.value)} placeholder={t.training.notesPlaceholder}/>
          </div>
          <SaveButton onClick={doSaveSession} disabled={!sess.distance} saving={saving} saved={saved}
            label={t.training.logBtn} savedLabel={t.training.sessionSaved}/>
        </motion.div>
      )}

      {/* ── HISTORY ── */}
      {mode === "history" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: 32 }}>
          <SectionLabel>{t.training.weeklySigs}</SectionLabel>
          {weeks.length === 0 ? <p style={F.empty}>{t.training.noWeekly}</p> : weeks.map((wk, i) => {
            const score = wk._features?.overallWeeklyReadiness ?? 0;
            const col   = score >= 70 ? "#00C896" : score >= 50 ? "#EF9F27" : "#E05555";
            return (
              <motion.div key={wk.weekId} style={F.histCard} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <span style={{ fontSize: 13, color: "#A0BEB6", fontFamily: "monospace" }}>{wk.weekId}</span>
                  <span style={{ fontSize: 24, fontFamily: "'DM Serif Display',serif", color: col }}>{score}</span>
                </div>
                <div style={{ display: "flex", gap: 20, marginBottom: 8 }}>
                  <Stat v={`${wk.totalDistance}km`} l="Distance"/>
                  <Stat v={`${wk.totalVertical}m`}  l="Vert"/>
                  <Stat v={`${wk.longestRunKm}km`}  l="Long run"/>
                  <Stat v={`${wk.sessionCount}`}    l="Sessions"/>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  {wk.hadBackToBack      && <Badge label="B2B"/>}
                  {wk.hadNightRun        && <Badge label="NIGHT" color="#8B6FD4"/>}
                  {wk.hadStrengthSession && <Badge label="STR"   color="#6C7EF0"/>}
                </div>
              </motion.div>
            );
          })}
          <SectionLabel style={{ marginTop: 20 }}>{t.training.recentSess}</SectionLabel>
          {sessions.length === 0 ? <p style={F.empty}>{t.training.noSessions}</p> : sessions.map(s => (
            <div key={s.id} style={{ ...F.histCard, marginBottom: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontSize: 13, color: "#C8DED8", fontFamily: "monospace" }}>{s.sessionType?.replace(/_/g," ").toUpperCase()}</span>
                <span style={{ fontSize: 12, color: "#7FA898", fontFamily: "monospace" }}>RPE {s.perceivedEffort}</span>
              </div>
              <div style={{ display: "flex", gap: 20 }}>
                <Stat v={`${s.distance}km`}    l="Dist"/>
                <Stat v={`${s.duration}min`}   l="Time"/>
                <Stat v={`${s.verticalGain}m`} l="Vert"/>
                <Stat v={s.terrain?.replace(/_/g," ")} l="Terrain"/>
              </div>
            </div>
          ))}
        </motion.div>
      )}
    </div>
  );
}

const F = {
  page:      { padding: "14px 16px 0" },
  tabs:      { display: "flex", borderBottom: "1px solid #1E2D42", marginBottom: 16 },
  tab:       { flex: 1, padding: "10px 0", background: "none", border: "none", borderBottom: "2px solid", fontSize: 13, letterSpacing: "0.12em", cursor: "pointer", fontFamily: "monospace", fontWeight: 700, transition: "all 0.15s" },
  lbl:       { fontSize: 12, letterSpacing: "0.1em", color: "#A0BEB6", fontFamily: "monospace", fontWeight: 600 },
  inp:       { width: "100%", background: "#1E2535", border: "1px solid #2D3A4F", borderRadius: 7, color: "#E8F2EE", fontSize: 14, padding: "10px 12px", outline: "none", fontFamily: "monospace", boxSizing: "border-box" },
  grid2:     { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 },
  chipRow:   { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 },
  signalCard:{ background: "#1E2535", border: "1px solid #2D3A4F", borderRadius: 10, padding: 16, marginBottom: 16 },
  readRow:   { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16, paddingTop: 14, borderTop: "1px solid #2D3A4F" },
  histCard:  { background: "#1E2535", border: "1px solid #2D3A4F", borderRadius: 9, padding: "14px 16px", marginBottom: 8 },
  empty:     { fontSize: 13, color: "#7FA898", fontFamily: "monospace", textAlign: "center", padding: "32px 0", letterSpacing: "0.04em" },
};
