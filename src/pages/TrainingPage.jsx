import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  saveWeeklySignal, getRecentWeeklySignals,
  addTrainingSession, getRecentSessions,
  computeWeeklyFeatures, getWeekId,
} from "../services/zenxUltraService";

// ─── Signal bar component ─────────────────────────────────────────────────────
function SignalBar({ label, value, unit = "", color = "#00C896", dim = false }) {
  return (
    <div style={s.barWrap}>
      <div style={s.barHeader}>
        <span style={{ ...s.barLabel, color: dim ? "#1A2840" : "#2A3A52" }}>{label}</span>
        <span style={{ ...s.barValue, color: dim ? "#1A2840" : "#E8EBF0" }}>
          {dim ? "—" : `${value}${unit}`}
        </span>
      </div>
      <div style={s.barTrack}>
        <motion.div
          style={{ ...s.barFill, background: color }}
          initial={{ width: 0 }}
          animate={{ width: dim ? "0%" : `${Math.max(2, value)}%` }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </div>
  );
}

// ─── Toggle chip ──────────────────────────────────────────────────────────────
function ToggleChip({ label, value, onChange }) {
  return (
    <button
      style={{
        ...s.chip,
        borderColor: value ? "rgba(0,200,150,0.3)" : "#1A2840",
        color: value ? "#00C896" : "#2A3A52",
        background: value ? "rgba(0,200,150,0.06)" : "transparent",
      }}
      onClick={() => onChange(!value)}
    >
      {label}
    </button>
  );
}

// ─── Training page ────────────────────────────────────────────────────────────
export default function TrainingPage({ uid }) {
  const [mode, setMode] = useState("log");      // "log" | "history" | "week"
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [weekFeatures, setWeekFeatures] = useState(null);
  const [recentWeeks, setRecentWeeks] = useState([]);
  const [recentSessions, setRecentSessions] = useState([]);

  // ── Week log form ──
  const [week, setWeek] = useState({
    totalDistance: "",
    totalVertical: "",
    longestRunKm: "",
    sessionCount: "",
    hadBackToBack: false,
    hadNightRun: false,
    hadStrengthSession: false,
    fuelingConsistency: "50",
    avgSleepHours: "7",
    avgStressLevel: "4",
  });

  // ── Quick session form ──
  const [session, setSession] = useState({
    date: new Date().toISOString().split("T")[0],
    sessionType: "easy",
    distance: "",
    duration: "",
    verticalGain: "",
    perceivedEffort: "6",
    terrain: "trail_easy",
    nightRunning: false,
    notes: "",
  });

  useEffect(() => {
    if (!uid) return;
    getRecentWeeklySignals(uid, 6).then(setRecentWeeks).catch(() => {});
    getRecentSessions(uid, 8).then(setRecentSessions).catch(() => {});
  }, [uid]);

  // ── Compute preview on form change ──
  useEffect(() => {
    const n = (v) => parseFloat(v) || 0;
    const data = {
      totalDistance:      n(week.totalDistance),
      totalVertical:      n(week.totalVertical),
      longestRunKm:       n(week.longestRunKm),
      sessionCount:       n(week.sessionCount),
      hadBackToBack:      week.hadBackToBack,
      hadNightRun:        week.hadNightRun,
      hadStrengthSession: week.hadStrengthSession,
      fuelingConsistency: n(week.fuelingConsistency),
      avgSleepHours:      n(week.avgSleepHours),
      avgStressLevel:     n(week.avgStressLevel),
    };
    if (data.totalDistance > 0 || data.totalVertical > 0) {
      setWeekFeatures(computeWeeklyFeatures(data));
    } else {
      setWeekFeatures(null);
    }
  }, [week]);

  async function saveWeek() {
    if (!uid || !week.totalDistance) return;
    setSaving(true);
    try {
      const weekId = getWeekId();
      const n = (v) => parseFloat(v) || 0;
      const data = {
        weekId,
        weekStartDate: new Date(),
        totalDistance:      n(week.totalDistance),
        totalVertical:      n(week.totalVertical),
        longestRunKm:       n(week.longestRunKm),
        sessionCount:       n(week.sessionCount),
        hadBackToBack:      week.hadBackToBack,
        hadNightRun:        week.hadNightRun,
        hadStrengthSession: week.hadStrengthSession,
        fuelingConsistency: n(week.fuelingConsistency),
        avgSleepHours:      n(week.avgSleepHours),
        avgStressLevel:     n(week.avgStressLevel),
      };
      await saveWeeklySignal(uid, weekId, data);
      const fresh = await getRecentWeeklySignals(uid, 6);
      setRecentWeeks(fresh);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  }

  async function saveSession() {
    if (!uid || !session.distance) return;
    setSaving(true);
    try {
      const n = (v) => parseFloat(v) || 0;
      await addTrainingSession(uid, {
        date: new Date(session.date),
        sessionType: session.sessionType,
        distance:     n(session.distance),
        duration:     n(session.duration),
        verticalGain: n(session.verticalGain),
        perceivedEffort: n(session.perceivedEffort),
        terrain: session.terrain,
        nightRunning: session.nightRunning,
        notes: session.notes,
      });
      const fresh = await getRecentSessions(uid, 8);
      setRecentSessions(fresh);
      setSession(prev => ({ ...prev, distance: "", duration: "", verticalGain: "", notes: "" }));
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  }

  const w = (field, val) => setWeek(f => ({ ...f, [field]: val }));
  const ws = (field, val) => setSession(f => ({ ...f, [field]: val }));
  const hasWeekData = parseFloat(week.totalDistance) > 0;

  return (
    <div style={pg.page}>

      {/* ── Mode tabs ── */}
      <div style={pg.modeTabs}>
        {[["log", "WEEK LOG"], ["session", "SESSION"], ["history", "HISTORY"]].map(([id, label]) => (
          <button
            key={id}
            style={{
              ...pg.modeTab,
              borderBottomColor: mode === id ? "#00C896" : "transparent",
              color: mode === id ? "#00C896" : "#2A3A52",
            }}
            onClick={() => setMode(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── WEEK LOG MODE ── */}
      {mode === "log" && (
        <motion.div key="log" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: 24 }}>

          <div style={pg.sectionLabel}>TUẦN NÀY · {getWeekId()}</div>

          <div style={pg.fieldGrid}>
            <NumberField label="TỔNG KM" value={week.totalDistance} onChange={v => w("totalDistance", v)} placeholder="80" unit="km"/>
            <NumberField label="ĐỘ TĂNG ĐỘ CAO" value={week.totalVertical} onChange={v => w("totalVertical", v)} placeholder="2000" unit="m"/>
            <NumberField label="RUN DÀI NHẤT" value={week.longestRunKm} onChange={v => w("longestRunKm", v)} placeholder="28" unit="km"/>
            <NumberField label="SỐ BUỔI TẬP" value={week.sessionCount} onChange={v => w("sessionCount", v)} placeholder="6"/>
          </div>

          {/* Toggles */}
          <div style={pg.sectionLabel}>LOẠI BUỔI</div>
          <div style={pg.chipRow}>
            <ToggleChip label="Back-to-back" value={week.hadBackToBack}    onChange={v => w("hadBackToBack", v)}/>
            <ToggleChip label="Night run"    value={week.hadNightRun}      onChange={v => w("hadNightRun", v)}/>
            <ToggleChip label="Strength"     value={week.hadStrengthSession} onChange={v => w("hadStrengthSession", v)}/>
          </div>

          {/* Sliders */}
          <div style={pg.sectionLabel}>CONTEXT</div>
          <SliderField
            label="FUELING CONSISTENCY"
            value={week.fuelingConsistency} min={0} max={100}
            onChange={v => w("fuelingConsistency", v)}
            display={`${week.fuelingConsistency}%`}
          />
          <SliderField
            label="NGỦ TRUNG BÌNH"
            value={week.avgSleepHours} min={4} max={10} step={0.5}
            onChange={v => w("avgSleepHours", v)}
            display={`${week.avgSleepHours}h`}
          />
          <SliderField
            label="STRESS MỨC ĐỘ"
            value={week.avgStressLevel} min={1} max={10}
            onChange={v => w("avgStressLevel", v)}
            display={`${week.avgStressLevel}/10`}
            accent="#EF9F27"
          />

          {/* Live signal preview */}
          {weekFeatures && (
            <motion.div
              style={pg.signalCard}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div style={pg.sectionLabel}>SIGNAL PREVIEW · LIVE</div>
              <SignalBar label="Weekly Load Density"        value={weekFeatures.weeklyLoadDensity}            unit=""/>
              <SignalBar label="Vertical Stress Index"      value={weekFeatures.verticalStressIndex}          unit=""/>
              <SignalBar label="Long Run Readiness"         value={weekFeatures.longRunReadinessScore}        unit=""/>
              <SignalBar label="Fueling Consistency"        value={weekFeatures.fuelingConsistencyScore}      unit=""/>
              <SignalBar label="Strength Support Index"     value={weekFeatures.strengthSupportIndex}         unit="" color="#6C7EF0"/>
              {week.hadBackToBack && <SignalBar label="Back-to-Back Exposure"  value={weekFeatures.backToBackExposureScore} unit="" color="#EF9F27"/>}
              {week.hadNightRun   && <SignalBar label="Night Run Adaptation"   value={weekFeatures.nightRunAdaptationScore} unit="" color="#8B6FD4"/>}

              <div style={pg.readinessRow}>
                <span style={pg.readinessLabel}>OVERALL WEEKLY READINESS</span>
                <span style={{
                  ...pg.readinessScore,
                  color: weekFeatures.overallWeeklyReadiness >= 70 ? "#00C896"
                       : weekFeatures.overallWeeklyReadiness >= 50 ? "#EF9F27" : "#E05555",
                }}>
                  {weekFeatures.overallWeeklyReadiness}
                </span>
              </div>
            </motion.div>
          )}

          {/* Save button */}
          <button
            style={{
              ...pg.saveBtn,
              opacity: !hasWeekData || saving ? 0.4 : 1,
              cursor: !hasWeekData || saving ? "not-allowed" : "pointer",
              borderColor: saved ? "rgba(0,200,150,0.5)" : "rgba(0,200,150,0.2)",
              color: saved ? "#00C896" : "#00C896",
            }}
            onClick={saveWeek}
            disabled={!hasWeekData || saving}
          >
            {saved ? "✓ SIGNAL SAVED" : saving ? "SAVING..." : "SAVE WEEKLY SIGNAL →"}
          </button>
        </motion.div>
      )}

      {/* ── SESSION MODE ── */}
      {mode === "session" && (
        <motion.div key="sess" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: 24 }}>
          <div style={pg.sectionLabel}>LOG TRAINING SESSION</div>

          <div style={pg.fieldGrid}>
            <DateField label="NGÀY" value={session.date} onChange={v => ws("date", v)}/>
            <SelectField label="LOẠI" value={session.sessionType} onChange={v => ws("sessionType", v)}
              options={[
                ["easy","Easy"], ["tempo","Tempo"], ["interval","Interval"],
                ["long_run","Long Run"], ["back_to_back","Back-to-back"],
                ["vertical","Vertical"], ["night","Night"], ["strength","Strength"], ["recovery","Recovery"],
              ]}
            />
            <NumberField label="KM" value={session.distance} onChange={v => ws("distance", v)} placeholder="18" unit="km"/>
            <NumberField label="THỜI GIAN" value={session.duration} onChange={v => ws("duration", v)} placeholder="120" unit="min"/>
            <NumberField label="VERTICAL+" value={session.verticalGain} onChange={v => ws("verticalGain", v)} placeholder="800" unit="m"/>
            <SelectField label="RPE" value={session.perceivedEffort} onChange={v => ws("perceivedEffort", v)}
              options={[1,2,3,4,5,6,7,8,9,10].map(n => [String(n), `${n} / 10`])}
            />
          </div>

          <SelectField label="TERRAIN" value={session.terrain} onChange={v => ws("terrain", v)}
            options={[
              ["road","Road"], ["trail_easy","Trail Easy"], ["trail_technical","Trail Technical"],
              ["mountain","Mountain"], ["mixed","Mixed"],
            ]}
          />

          <div style={{ marginTop: 10 }}>
            <ToggleChip label="🌙 Night run" value={session.nightRunning} onChange={v => ws("nightRunning", v)}/>
          </div>

          <div style={{ marginTop: 12 }}>
            <label style={pg.fieldLabel}>NOTES</label>
            <textarea
              style={{ ...pg.input, height: 72, resize: "none", marginTop: 4 }}
              value={session.notes}
              onChange={e => ws("notes", e.target.value)}
              placeholder="Cảm giác buổi chạy, điều kiện..."
            />
          </div>

          <button
            style={{
              ...pg.saveBtn,
              opacity: !session.distance || saving ? 0.4 : 1,
              cursor: !session.distance || saving ? "not-allowed" : "pointer",
              borderColor: saved ? "rgba(0,200,150,0.5)" : "rgba(0,200,150,0.2)",
            }}
            onClick={saveSession}
            disabled={!session.distance || saving}
          >
            {saved ? "✓ SESSION SAVED" : saving ? "SAVING..." : "LOG SESSION →"}
          </button>
        </motion.div>
      )}

      {/* ── HISTORY MODE ── */}
      {mode === "history" && (
        <motion.div key="hist" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div style={pg.sectionLabel}>WEEKLY SIGNALS · HISTORY</div>
          {recentWeeks.length === 0 && (
            <p style={pg.emptyMsg}>Chưa có data. Hãy log tuần đầu tiên.</p>
          )}
          {recentWeeks.map((wk, i) => (
            <motion.div
              key={wk.weekId}
              style={pg.histCard}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <div style={pg.histHeader}>
                <span style={pg.histWeekId}>{wk.weekId}</span>
                <span style={{
                  ...pg.histScore,
                  color: (wk._features?.overallWeeklyReadiness ?? 0) >= 70 ? "#00C896"
                       : (wk._features?.overallWeeklyReadiness ?? 0) >= 50 ? "#EF9F27" : "#E05555",
                }}>
                  {wk._features?.overallWeeklyReadiness ?? "—"}
                </span>
              </div>
              <div style={pg.histStats}>
                <Stat v={`${wk.totalDistance}km`} l="Distance"/>
                <Stat v={`${wk.totalVertical}m`}  l="Vert"/>
                <Stat v={`${wk.longestRunKm}km`}  l="Long run"/>
                <Stat v={`${wk.sessionCount}`}     l="Sessions"/>
              </div>
              <div style={pg.histBadges}>
                {wk.hadBackToBack    && <Badge label="B2B"/>}
                {wk.hadNightRun      && <Badge label="NIGHT" color="#8B6FD4"/>}
                {wk.hadStrengthSession && <Badge label="STR" color="#6C7EF0"/>}
              </div>
            </motion.div>
          ))}

          <div style={{ ...pg.sectionLabel, marginTop: 20 }}>RECENT SESSIONS</div>
          {recentSessions.length === 0 && (
            <p style={pg.emptyMsg}>Chưa có sessions.</p>
          )}
          {recentSessions.map((sess, i) => (
            <div key={sess.id} style={{ ...pg.histCard, marginBottom: 4 }}>
              <div style={pg.histHeader}>
                <span style={pg.histWeekId}>{sess.sessionType?.toUpperCase().replace("_"," ")}</span>
                <span style={{ fontSize: 9, color: "#2A3A52", fontFamily: "monospace" }}>RPE {sess.perceivedEffort}</span>
              </div>
              <div style={pg.histStats}>
                <Stat v={`${sess.distance}km`}     l="Dist"/>
                <Stat v={`${sess.duration}min`}    l="Time"/>
                <Stat v={`${sess.verticalGain}m`}  l="Vert"/>
                <Stat v={sess.terrain?.replace("_"," ")} l="Terrain"/>
              </div>
            </div>
          ))}
        </motion.div>
      )}
    </div>
  );
}

// ─── Field helpers ─────────────────────────────────────────────────────────────
function NumberField({ label, value, onChange, placeholder, unit }) {
  return (
    <div>
      <label style={pg.fieldLabel}>{label}{unit && <span style={{ color: "#1A2840" }}> ({unit})</span>}</label>
      <input
        style={{ ...pg.input, marginTop: 4 }}
        type="number"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode="decimal"
      />
    </div>
  );
}

function DateField({ label, value, onChange }) {
  return (
    <div>
      <label style={pg.fieldLabel}>{label}</label>
      <input style={{ ...pg.input, marginTop: 4 }} type="date" value={value} onChange={e => onChange(e.target.value)}/>
    </div>
  );
}

function SelectField({ label, value, onChange, options }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <label style={pg.fieldLabel}>{label}</label>
      <select style={{ ...pg.input, marginTop: 4 }} value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

function SliderField({ label, value, min = 0, max = 100, step = 1, onChange, display, accent = "#00C896" }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <label style={pg.fieldLabel}>{label}</label>
        <span style={{ fontSize: 11, color: accent, fontFamily: "monospace" }}>{display}</span>
      </div>
      <input
        type="range"
        min={min} max={max} step={step}
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{ width: "100%", accentColor: accent }}
      />
    </div>
  );
}

function Stat({ v, l }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 11, color: "#4A5A6E", fontFamily: "monospace" }}>{v}</div>
      <div style={{ fontSize: 8, color: "#1A2840", letterSpacing: "0.08em", fontFamily: "monospace" }}>{l}</div>
    </div>
  );
}

function Badge({ label, color = "#EF9F27" }) {
  return (
    <span style={{
      fontSize: 8, letterSpacing: "0.1em",
      color, border: `0.5px solid ${color}40`,
      padding: "2px 5px", borderRadius: 3, fontFamily: "monospace",
    }}>
      {label}
    </span>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = {
  barWrap:   { marginBottom: 8 },
  barHeader: { display: "flex", justifyContent: "space-between", marginBottom: 4 },
  barLabel:  { fontSize: 9, letterSpacing: "0.1em", fontFamily: "monospace" },
  barValue:  { fontSize: 10, fontFamily: "monospace", fontWeight: 600 },
  barTrack:  { height: 3, background: "#0D1321", borderRadius: 2, overflow: "hidden" },
  barFill:   { height: "100%", borderRadius: 2 },
  chip: {
    padding: "7px 12px", borderRadius: 6, border: "0.5px solid",
    fontSize: 10, letterSpacing: "0.06em", cursor: "pointer",
    fontFamily: "monospace", transition: "all 0.15s", background: "transparent",
  },
};

const pg = {
  page:        { padding: "14px 16px 0" },
  modeTabs:    { display: "flex", borderBottom: "0.5px solid rgba(255,255,255,0.05)", marginBottom: 16 },
  modeTab:     {
    flex: 1, padding: "8px 0", background: "none", border: "none",
    borderBottom: "1.5px solid", fontSize: 9, letterSpacing: "0.12em",
    cursor: "pointer", fontFamily: "monospace", fontWeight: 600, transition: "all 0.15s",
  },
  sectionLabel: { fontSize: 9, letterSpacing: "0.16em", color: "#2A3A52", fontFamily: "monospace", fontWeight: 600, marginBottom: 10, marginTop: 4 },
  fieldGrid:    { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 },
  chipRow:      { display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 },
  signalCard:   { background: "#0D1321", border: "0.5px solid rgba(0,200,150,0.1)", borderRadius: 10, padding: 14, marginBottom: 16 },
  readinessRow: { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14, paddingTop: 12, borderTop: "0.5px solid rgba(255,255,255,0.05)" },
  readinessLabel: { fontSize: 9, letterSpacing: "0.12em", color: "#2A3A52", fontFamily: "monospace" },
  readinessScore: { fontSize: 24, fontFamily: "'DM Serif Display', serif", fontWeight: 400 },
  saveBtn: {
    width: "100%", padding: "13px", background: "transparent",
    border: "0.5px solid", borderRadius: 8, fontSize: 10,
    letterSpacing: "0.1em", cursor: "pointer", fontFamily: "monospace",
    fontWeight: 600, transition: "all 0.2s", marginTop: 4,
  },
  histCard:    { background: "#0D1321", border: "0.5px solid #1A2840", borderRadius: 8, padding: "12px 14px", marginBottom: 6 },
  histHeader:  { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  histWeekId:  { fontSize: 10, color: "#3A4A5E", letterSpacing: "0.08em", fontFamily: "monospace" },
  histScore:   { fontSize: 18, fontFamily: "'DM Serif Display', serif" },
  histStats:   { display: "flex", gap: 16, marginBottom: 8 },
  histBadges:  { display: "flex", gap: 6 },
  fieldLabel:  { fontSize: 9, letterSpacing: "0.12em", color: "#2A3A52", fontFamily: "monospace", fontWeight: 600 },
  input: {
    width: "100%", background: "#0D1321", border: "0.5px solid #1A2840",
    borderRadius: 6, color: "#E8EBF0", fontSize: 13, padding: "9px 11px",
    outline: "none", fontFamily: "monospace", boxSizing: "border-box", WebkitAppearance: "none",
  },
  emptyMsg: { fontSize: 11, color: "#1A2840", fontFamily: "monospace", letterSpacing: "0.06em", textAlign: "center", padding: "24px 0" },
};
