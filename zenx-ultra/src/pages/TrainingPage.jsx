import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  saveWeeklySignal, getRecentWeeklySignals,
  addTrainingSession, getRecentSessions,
  computeWeeklyFeatures, getWeekId,
} from "../services/zenxUltraService";

// ─── Color tokens (readable on #080C14) ──────────────────────────────────────
// Primary text : #C8D4E0
// Secondary text: #7A90A8
// Dim text     : #4A5E72
// Accent       : #00C896
// Warning      : #EF9F27
// Danger       : #E05555
// Surface      : #0D1321
// Border       : #1E2D42

function SignalBar({ label, value, color = "#00C896", dim = false }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 14, color: dim ? "#B8D4CC" : "#C8E0D8", fontFamily: "monospace", letterSpacing: "0.06em" }}>{label}</span>
        <span style={{ fontSize: 15, color: dim ? "#B8D4CC" : "#D4E8E2", fontFamily: "monospace", fontWeight: 600 }}>
          {dim ? "—" : value}
        </span>
      </div>
      <div style={{ height: 3, background: "#2D3A4F", borderRadius: 2, overflow: "hidden" }}>
        <motion.div
          style={{ height: "100%", borderRadius: 2, background: color }}
          initial={{ width: 0 }}
          animate={{ width: dim ? "0%" : `${Math.max(2, value)}%` }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </div>
  );
}

function ToggleChip({ label, value, onChange }) {
  return (
    <button
      style={{
        padding: "8px 14px", borderRadius: 6, border: "1px solid",
        fontSize: 15, letterSpacing: "0.04em", cursor: "pointer",
        fontFamily: "monospace", transition: "all 0.15s", background: "transparent",
        borderColor: value ? "rgba(0,200,150,0.5)" : "#2D3A4F",
        color:       value ? "#00C896"              : "#C8E0D8",
        backgroundColor: value ? "rgba(0,200,150,0.08)" : "transparent",
      }}
      onClick={() => onChange(!value)}
    >
      {value ? "✓ " : ""}{label}
    </button>
  );
}

export default function TrainingPage({ uid }) {
  const [mode,    setMode]    = useState("log");
  const [saving,  setSaving]  = useState(false);
  const [saved,   setSaved]   = useState(false);
  const [error,   setError]   = useState(null);
  const [weekFeatures, setWeekFeatures] = useState(null);
  const [recentWeeks,  setRecentWeeks]  = useState([]);
  const [recentSessions, setRecentSessions] = useState([]);

  const [week, setWeek] = useState({
    totalDistance: "", totalVertical: "", longestRunKm: "", sessionCount: "",
    hadBackToBack: false, hadNightRun: false, hadStrengthSession: false,
    fuelingConsistency: "50", avgSleepHours: "7", avgStressLevel: "4",
  });

  const [session, setSession] = useState({
    date: new Date().toISOString().split("T")[0],
    sessionType: "easy", distance: "", duration: "", verticalGain: "",
    perceivedEffort: "6", terrain: "trail_easy", nightRunning: false, notes: "",
  });

  useEffect(() => {
    if (!uid) return;
    getRecentWeeklySignals(uid, 6).then(setRecentWeeks).catch(console.error);
    getRecentSessions(uid, 8).then(setRecentSessions).catch(console.error);
  }, [uid]);

  // Live signal preview
  useEffect(() => {
    const toN = (v) => parseFloat(v) || 0;
    const dist = toN(week.totalDistance);
    const vert = toN(week.totalVertical);
    if (dist > 0 || vert > 0) {
      setWeekFeatures(computeWeeklyFeatures({
        totalDistance:      dist,
        totalVertical:      vert,
        longestRunKm:       toN(week.longestRunKm),
        sessionCount:       toN(week.sessionCount),
        hadBackToBack:      week.hadBackToBack,
        hadNightRun:        week.hadNightRun,
        hadStrengthSession: week.hadStrengthSession,
        fuelingConsistency: toN(week.fuelingConsistency),
        avgSleepHours:      toN(week.avgSleepHours),
        avgStressLevel:     toN(week.avgStressLevel),
      }));
    } else {
      setWeekFeatures(null);
    }
  }, [week]);

  async function saveWeek() {
    if (!uid) return;
    const dist = parseFloat(week.totalDistance) || 0;
    if (!dist) { setError("Nhập tổng km trước"); return; }
    setSaving(true); setError(null);
    try {
      const toN  = (v) => parseFloat(v) || 0;
      const wid  = getWeekId();
      await saveWeeklySignal(uid, wid, {
        weekId:             wid,
        weekStartDate:      new Date(),
        totalDistance:      toN(week.totalDistance),
        totalVertical:      toN(week.totalVertical),
        longestRunKm:       toN(week.longestRunKm),
        sessionCount:       toN(week.sessionCount),
        hadBackToBack:      week.hadBackToBack,
        hadNightRun:        week.hadNightRun,
        hadStrengthSession: week.hadStrengthSession,
        fuelingConsistency: toN(week.fuelingConsistency),
        avgSleepHours:      toN(week.avgSleepHours),
        avgStressLevel:     toN(week.avgStressLevel),
      });
      const fresh = await getRecentWeeklySignals(uid, 6);
      setRecentWeeks(fresh);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      console.error("saveWeek error:", e);
      setError("Lỗi lưu data: " + e.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveSession() {
    if (!uid) return;
    if (!session.distance) { setError("Nhập km trước"); return; }
    setSaving(true); setError(null);
    try {
      const toN = (v) => parseFloat(v) || 0;
      await addTrainingSession(uid, {
        date:           new Date(session.date),
        sessionType:    session.sessionType,
        distance:       toN(session.distance),
        duration:       toN(session.duration),
        verticalGain:   toN(session.verticalGain),
        perceivedEffort:toN(session.perceivedEffort),
        terrain:        session.terrain,
        nightRunning:   session.nightRunning,
        notes:          session.notes,
      });
      const fresh = await getRecentSessions(uid, 8);
      setRecentSessions(fresh);
      setSession(p => ({ ...p, distance: "", duration: "", verticalGain: "", notes: "" }));
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      console.error("saveSession error:", e);
      setError("Lỗi lưu session: " + e.message);
    } finally {
      setSaving(false);
    }
  }

  const w  = (k, v) => setWeek(p => ({ ...p, [k]: v }));
  const ws = (k, v) => setSession(p => ({ ...p, [k]: v }));

  return (
    <div style={T.page}>

      {/* Mode tabs */}
      <div style={T.tabs}>
        {[["log","WEEK LOG"], ["session","SESSION"], ["history","HISTORY"]].map(([id, label]) => (
          <button key={id} style={{
            ...T.tab,
            borderBottomColor: mode === id ? "#00C896" : "transparent",
            color:             mode === id ? "#00C896" : "#B8D4CC",
          }} onClick={() => { setMode(id); setError(null); }}>
            {label}
          </button>
        ))}
      </div>

      {/* Error banner */}
      {error && (
        <div style={T.errorBanner}>⚠ {error}</div>
      )}

      {/* ── WEEK LOG ── */}
      {mode === "log" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: 32 }}>

          <div style={T.secLabel}>TUẦN NÀY · {getWeekId()}</div>

          <div style={T.grid2}>
            <NumField label="TỔNG KM"          value={week.totalDistance} onChange={v => w("totalDistance", v)} ph="80"   unit="km" />
            <NumField label="ĐỘ TĂNG ĐỘ CAO"  value={week.totalVertical} onChange={v => w("totalVertical", v)} ph="2000" unit="m"  />
            <NumField label="RUN DÀI NHẤT"     value={week.longestRunKm}  onChange={v => w("longestRunKm", v)}  ph="28"   unit="km" />
            <NumField label="SỐ BUỔI TẬP"      value={week.sessionCount}  onChange={v => w("sessionCount", v)}  ph="6"            />
          </div>

          <div style={T.secLabel}>LOẠI BUỔI</div>
          <div style={T.chipRow}>
            <ToggleChip label="Back-to-back" value={week.hadBackToBack}     onChange={v => w("hadBackToBack", v)} />
            <ToggleChip label="Night run"    value={week.hadNightRun}       onChange={v => w("hadNightRun", v)} />
            <ToggleChip label="Strength"     value={week.hadStrengthSession} onChange={v => w("hadStrengthSession", v)} />
          </div>

          <div style={T.secLabel}>CONTEXT</div>
          <SliderField label="FUELING CONSISTENCY" min={0}  max={100} value={week.fuelingConsistency} onChange={v => w("fuelingConsistency", v)} display={`${week.fuelingConsistency}%`} />
          <SliderField label="NGỦ TRUNG BÌNH"      min={4}  max={10}  step={0.5} value={week.avgSleepHours} onChange={v => w("avgSleepHours", v)} display={`${week.avgSleepHours}h`} />
          <SliderField label="STRESS"              min={1}  max={10}  value={week.avgStressLevel} onChange={v => w("avgStressLevel", v)} display={`${week.avgStressLevel}/10`} accent="#EF9F27" />

          {/* Live preview */}
          {weekFeatures && (
            <motion.div style={T.signalCard} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <div style={{ ...T.secLabel, color: "#00C896", marginBottom: 12 }}>SIGNAL PREVIEW · LIVE</div>
              <SignalBar label="Weekly Load Density"    value={weekFeatures.weeklyLoadDensity} />
              <SignalBar label="Vertical Stress Index"  value={weekFeatures.verticalStressIndex} />
              <SignalBar label="Long Run Readiness"     value={weekFeatures.longRunReadinessScore} />
              <SignalBar label="Fueling Consistency"    value={weekFeatures.fuelingConsistencyScore} />
              <SignalBar label="Strength Support"       value={weekFeatures.strengthSupportIndex} color="#6C7EF0" />
              {week.hadBackToBack && <SignalBar label="Back-to-Back Exposure" value={weekFeatures.backToBackExposureScore} color="#EF9F27" />}
              {week.hadNightRun   && <SignalBar label="Night Run Adaptation"  value={weekFeatures.nightRunAdaptationScore} color="#8B6FD4" />}

              <div style={T.readinessRow}>
                <span style={{ fontSize: 15, color: "#C8E0D8", fontFamily: "monospace", letterSpacing: "0.08em" }}>
                  OVERALL WEEKLY READINESS
                </span>
                <span style={{
                  fontSize: 28, fontFamily: "'DM Serif Display', serif",
                  color: weekFeatures.overallWeeklyReadiness >= 70 ? "#00C896"
                       : weekFeatures.overallWeeklyReadiness >= 50 ? "#EF9F27" : "#E05555",
                }}>
                  {weekFeatures.overallWeeklyReadiness}
                </span>
              </div>
            </motion.div>
          )}

          <button
            style={{
              ...T.saveBtn,
              opacity: !week.totalDistance || saving ? 0.4 : 1,
              cursor:  !week.totalDistance || saving ? "not-allowed" : "pointer",
              color: saved ? "#00C896" : "#00C896",
              borderColor: saved ? "rgba(0,200,150,0.6)" : "rgba(0,200,150,0.3)",
            }}
            onClick={saveWeek}
            disabled={!week.totalDistance || saving}
          >
            {saved ? "✓ SIGNAL SAVED" : saving ? "SAVING..." : "SAVE WEEKLY SIGNAL →"}
          </button>
        </motion.div>
      )}

      {/* ── SESSION ── */}
      {mode === "session" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: 32 }}>
          <div style={T.secLabel}>LOG TRAINING SESSION</div>

          <div style={T.grid2}>
            <DateField  label="NGÀY"        value={session.date}        onChange={v => ws("date", v)} />
            <SelectField label="LOẠI"       value={session.sessionType} onChange={v => ws("sessionType", v)}
              options={[["easy","Easy"],["tempo","Tempo"],["interval","Interval"],["long_run","Long Run"],
                        ["back_to_back","Back-to-back"],["vertical","Vertical"],["night","Night"],
                        ["strength","Strength"],["recovery","Recovery"]]} />
            <NumField label="KM"        value={session.distance}    onChange={v => ws("distance", v)}    ph="18" unit="km" />
            <NumField label="THỜI GIAN" value={session.duration}    onChange={v => ws("duration", v)}    ph="120" unit="min" />
            <NumField label="VERTICAL+" value={session.verticalGain} onChange={v => ws("verticalGain", v)} ph="800" unit="m" />
            <SelectField label="RPE"   value={session.perceivedEffort} onChange={v => ws("perceivedEffort", v)}
              options={[1,2,3,4,5,6,7,8,9,10].map(n => [String(n), `${n}/10`])} />
          </div>

          <SelectField label="TERRAIN" value={session.terrain} onChange={v => ws("terrain", v)}
            options={[["road","Road"],["trail_easy","Trail Easy"],["trail_technical","Trail Technical"],
                      ["mountain","Mountain"],["mixed","Mixed"]]} />

          <div style={{ marginTop: 10, marginBottom: 16 }}>
            <ToggleChip label="🌙 Night run" value={session.nightRunning} onChange={v => ws("nightRunning", v)} />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={T.fieldLabel}>NOTES</label>
            <textarea style={{ ...T.input, height: 72, resize: "none", marginTop: 6, display: "block" }}
              value={session.notes} onChange={e => ws("notes", e.target.value)}
              placeholder="Cảm giác, điều kiện đường chạy..." />
          </div>

          <button
            style={{
              ...T.saveBtn,
              opacity: !session.distance || saving ? 0.4 : 1,
              cursor:  !session.distance || saving ? "not-allowed" : "pointer",
              borderColor: saved ? "rgba(0,200,150,0.6)" : "rgba(0,200,150,0.3)",
            }}
            onClick={saveSession}
            disabled={!session.distance || saving}
          >
            {saved ? "✓ SESSION SAVED" : saving ? "SAVING..." : "LOG SESSION →"}
          </button>
        </motion.div>
      )}

      {/* ── HISTORY ── */}
      {mode === "history" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: 32 }}>

          <div style={T.secLabel}>WEEKLY SIGNALS</div>
          {recentWeeks.length === 0
            ? <p style={T.empty}>Chưa có data. Log tuần đầu tiên.</p>
            : recentWeeks.map((wk, i) => {
                const score = wk._features?.overallWeeklyReadiness ?? 0;
                const col   = score >= 70 ? "#00C896" : score >= 50 ? "#EF9F27" : "#E05555";
                return (
                  <motion.div key={wk.weekId} style={T.histCard}
                    initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                      <span style={{ fontSize: 15, color: "#C8E0D8", fontFamily: "monospace" }}>{wk.weekId}</span>
                      <span style={{ fontSize: 22, fontFamily: "'DM Serif Display',serif", color: col }}>{score}</span>
                    </div>
                    <div style={{ display: "flex", gap: 20, marginBottom: 8 }}>
                      <Stat v={`${wk.totalDistance}km`}    l="Distance" />
                      <Stat v={`${wk.totalVertical}m`}     l="Vert" />
                      <Stat v={`${wk.longestRunKm}km`}     l="Long run" />
                      <Stat v={`${wk.sessionCount}`}       l="Sessions" />
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      {wk.hadBackToBack     && <Badge label="B2B" />}
                      {wk.hadNightRun       && <Badge label="NIGHT" color="#8B6FD4" />}
                      {wk.hadStrengthSession&& <Badge label="STR"   color="#6C7EF0" />}
                    </div>
                  </motion.div>
                );
              })
          }

          <div style={{ ...T.secLabel, marginTop: 20 }}>RECENT SESSIONS</div>
          {recentSessions.length === 0
            ? <p style={T.empty}>Chưa có sessions.</p>
            : recentSessions.map(sess => (
                <div key={sess.id} style={{ ...T.histCard, marginBottom: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                    <span style={{ fontSize: 15, color: "#D4E8E2", fontFamily: "monospace" }}>
                      {sess.sessionType?.replace(/_/g, " ").toUpperCase()}
                    </span>
                    <span style={{ fontSize: 14, color: "#C8E0D8", fontFamily: "monospace" }}>RPE {sess.perceivedEffort}</span>
                  </div>
                  <div style={{ display: "flex", gap: 20 }}>
                    <Stat v={`${sess.distance}km`}    l="Dist" />
                    <Stat v={`${sess.duration}min`}   l="Time" />
                    <Stat v={`${sess.verticalGain}m`} l="Vert" />
                    <Stat v={sess.terrain?.replace(/_/g," ")} l="Terrain" />
                  </div>
                </div>
              ))
          }
        </motion.div>
      )}
    </div>
  );
}

// ─── Field helpers ─────────────────────────────────────────────────────────────
function NumField({ label, value, onChange, ph, unit }) {
  return (
    <div>
      <label style={T.fieldLabel}>{label}{unit && <span style={{ color: "#B8D4CC" }}> ({unit})</span>}</label>
      <input style={{ ...T.input, marginTop: 5 }} type="number" inputMode="decimal"
        value={value} onChange={e => onChange(e.target.value)} placeholder={ph} />
    </div>
  );
}
function DateField({ label, value, onChange }) {
  return (
    <div>
      <label style={T.fieldLabel}>{label}</label>
      <input style={{ ...T.input, marginTop: 5 }} type="date" value={value} onChange={e => onChange(e.target.value)} />
    </div>
  );
}
function SelectField({ label, value, onChange, options }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={T.fieldLabel}>{label}</label>
      <select style={{ ...T.input, marginTop: 5 }} value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}
function SliderField({ label, value, min, max, step = 1, onChange, display, accent = "#00C896" }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <label style={T.fieldLabel}>{label}</label>
        <span style={{ fontSize: 15, color: accent, fontFamily: "monospace", fontWeight: 600 }}>{display}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(e.target.value)}
        style={{ width: "100%", accentColor: accent }} />
    </div>
  );
}
function Stat({ v, l }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 15, color: "#D4E8E2", fontFamily: "monospace" }}>{v}</div>
      <div style={{ fontSize: 12,  color: "#B8D4CC", letterSpacing: "0.08em", fontFamily: "monospace", marginTop: 2 }}>{l}</div>
    </div>
  );
}
function Badge({ label, color = "#EF9F27" }) {
  return (
    <span style={{ fontSize: 12, letterSpacing: "0.1em", color,
      border: `1px solid ${color}50`, padding: "2px 7px", borderRadius: 4, fontFamily: "monospace" }}>
      {label}
    </span>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const T = {
  page:     { padding: "14px 16px 0" },
  tabs:     { display: "flex", borderBottom: "1px solid #1E2D42", marginBottom: 16 },
  tab:      { flex: 1, padding: "10px 0", background: "none", border: "none",
              borderBottom: "2px solid", fontSize: 14, letterSpacing: "0.12em",
              cursor: "pointer", fontFamily: "monospace", fontWeight: 700, transition: "all 0.15s" },
  secLabel: { fontSize: 14, letterSpacing: "0.14em", color: "#B8D4CC",
              fontFamily: "monospace", fontWeight: 700, marginBottom: 10, marginTop: 4 },
  grid2:    { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 },
  chipRow:  { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 },
  fieldLabel:{ fontSize: 14, letterSpacing: "0.1em", color: "#C8E0D8", fontFamily: "monospace", fontWeight: 600 },
  input:    { width: "100%", background: "#1E2535", border: "1px solid #1E2D42",
              borderRadius: 7, color: "#D4E8E2", fontSize: 14, padding: "10px 12px",
              outline: "none", fontFamily: "monospace", boxSizing: "border-box" },
  signalCard:{ background: "#1E2535", border: "1px solid #1E2D42",
               borderRadius: 10, padding: 16, marginBottom: 16 },
  readinessRow:{ display: "flex", justifyContent: "space-between", alignItems: "center",
                 marginTop: 16, paddingTop: 14, borderTop: "1px solid #1E2D42" },
  saveBtn:  { width: "100%", padding: "14px", background: "rgba(0,200,150,0.08)",
              border: "1px solid", borderRadius: 9, fontSize: 15,
              letterSpacing: "0.1em", fontFamily: "monospace", fontWeight: 700,
              transition: "all 0.2s", marginTop: 8 },
  histCard: { background: "#1E2535", border: "1px solid #1E2D42",
              borderRadius: 9, padding: "14px 16px", marginBottom: 8 },
  empty:    { fontSize: 15, color: "#B8D4CC", fontFamily: "monospace",
              textAlign: "center", padding: "32px 0", letterSpacing: "0.04em" },
  errorBanner: { background: "rgba(224,85,85,0.12)", border: "1px solid rgba(224,85,85,0.3)",
                 borderRadius: 7, padding: "10px 14px", marginBottom: 12,
                 fontSize: 15, color: "#E05555", fontFamily: "monospace" },
};
