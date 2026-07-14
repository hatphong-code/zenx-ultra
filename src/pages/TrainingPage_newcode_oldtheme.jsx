import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLang } from "../lib/i18n";
import {
  addTrainingSession, getRecentSessions,
  saveWeeklySignal, saveWeeklyContext, getRecentWeeklySignals,
  aggregateWeekFromSessions, aggregateWeekFromSessionSignals,
  writeWeeklySignalsFromSessionSignals, getActivePlan,
} from "../lib/db/trainingDb";
import { getActivitiesForDisplay, writeSessionSignals, getStravaIntegration, getSessionSignalsRecent } from "../lib/db/integrationDb";
import { db } from "../firebase";
import { computeWeeklyFeatures } from "../lib/engines/signalEngine";
import { matchPlanToActuals } from "../lib/engines/planEngine";
import { getWeekId, toNum } from "../lib/utils";
import SectionLabel from "../components/ui/SectionLabel";
import ErrorBanner  from "../components/ui/ErrorBanner";
import SaveButton   from "../components/ui/SaveButton";
import ScoreBar     from "../components/ui/ScoreBar";

// ── Score status ───────────────────────────────────────────────────────────────
function scoreStatus(score, invert = false) {
  const s = invert ? 100 - score : score;
  if (s >= 70) return { label: "OPTIMAL", color: "var(--z-accent)" };
  if (s >= 50) return { label: "WATCH",   color: "var(--z-amber)" };
  return           { label: "CRITICAL",   color: "var(--z-red)" };
}

// ── Format helpers ─────────────────────────────────────────────────────────────
function fmtDuration(sec) {
  const s  = Math.round(sec ?? 0);
  const h  = Math.floor(s / 3600);
  const m  = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${m}m`;
}

// Source badge config for synced activities
const ACTIVITY_SOURCE = {
  strava: { color: "#FC4C02", label: "Strava" },
  garmin: { color: "#005EB8", label: "Garmin" },
  manual: { color: "var(--z-accent)", label: "Manual" },
  gpx:    { color: "var(--z-dim)", label: "GPX"    },
};

function SourceBadge({ provider, showDisplayOnly }) {
  const cfg = ACTIVITY_SOURCE[provider] ?? { color: "var(--z-dim)", label: provider };
  return (
    <span style={{
      fontSize: 10, fontFamily: "var(--z-font-body)", letterSpacing: "0.08em",
      color: cfg.color, border: `1px solid color-mix(in srgb, ${cfg.color} 38%, transparent)`,
      borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-05) var(--z-space-15)", lineHeight: 1.4,
    }}>
      {cfg.label}{showDisplayOnly ? " ·" : ""}
    </span>
  );
}

function fmtDate(val) {
  if (!val) return "—";
  try {
    const d = val?.toDate ? val.toDate() : new Date(val);
    if (isNaN(d)) return "—";
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  } catch { return "—"; }
}
function safeVal(v, suffix = "") {
  if (v === null || v === undefined || v === "" || v === 0) return "—";
  return `${v}${suffix}`;
}

// ── Trend arrow ────────────────────────────────────────────────────────────────
function TrendArrow({ current, previous }) {
  if (previous === undefined || previous === null) return null;
  const diff = current - previous;
  if (Math.abs(diff) < 3) return <span style={{ color: "var(--z-dim)", fontSize: 11 }}>→</span>;
  if (diff > 0) return <span style={{ color: "var(--z-accent)", fontSize: 11 }}>↑ +{diff}</span>;
  return <span style={{ color: "var(--z-red)", fontSize: 11 }}>↓ {Math.abs(diff)}</span>;
}

// ── Activity config ────────────────────────────────────────────────────────────
// Manual sessions cover non-GPS work. Runs/GPS activities come from provider
// sync (Strava now; Garmin/COROS later).
// activityType: strength | cross_train
// runSurface:   road | trail
// roadSubType:  easy | tempo | interval | long_run | recovery | vert
// trailTerrain: trail_easy | trail_technical | mixed
const ACTIVITY_TYPES = {
  strength:    { icon: "💪", color: "var(--z-indigo)", label: "Strength" },
  cross_train: { icon: "🚴", color: "var(--z-dim)", label: "Cross-train" },
};

// Road sub-types
const ROAD_SUBTYPES = [
  ["easy",      "🟢", "var(--z-accent)", "Easy"],
  ["tempo",     "🟡", "var(--z-amber)", "Tempo"],
  ["interval",  "🔴", "var(--z-red)", "Interval"],
  ["long_run",  "🔵", "var(--z-indigo)", "Long Run"],
  ["recovery",  "💤", "var(--z-dim)", "Recovery"],
];
// Uphill Training — separate group, both involve elevation gain
const UPHILL_SUBTYPES = [
  ["vert",      "⛰️",  "var(--z-purple)", "Vert"],       // outdoor: D+ (m) entered by user
  ["treadmill", "🏃", "var(--z-indigo)", "Treadmill"],   // indoor: gradient% → D+ equivalent computed
];

// Trail terrain — distance + D+ describe session fully, no sub-type needed
const TRAIL_TERRAINS = [
  ["trail_easy",      "🌿", "var(--z-accent)", "Trail Easy"],
  ["trail_technical", "⛰️",  "var(--z-purple)", "Trail Technical"],
  ["mixed",           "🔀", "var(--z-amber)", "Mixed"],
];

const STRENGTH_FOCUS_OPTIONS = [
  ["legs",       "🦵", "Legs"],
  ["core",       "🔷", "Core"],
  ["upper",      "💪", "Upper"],
  ["full_body",  "⚡", "Full Body"],
];
const FUELING_FREQ_OPTIONS = [
  ["30",    "Every 30 min"],
  ["45",    "Every 45 min"],
  ["60",    "Every 60 min"],
  ["90",    "Every 90 min"],
  ["adhoc", "Ad-hoc"],
];

const isTrail = (surface) => surface === "trail";

// ── UI primitives ──────────────────────────────────────────────────────────────
function Chip({ label, value, onChange, color = "var(--z-accent)" }) {
  return (
    <button onClick={() => onChange(!value)} style={{
      padding: "var(--z-space-2) var(--z-space-35)", borderRadius: "var(--z-radius-sm)", border: "1px solid",
      fontSize: 13, letterSpacing: "0.04em", cursor: "pointer",
      fontFamily: "var(--z-font-body)", transition: "all 0.15s", background: "transparent",
      borderColor: value ? `color-mix(in srgb, ${color} 50%, transparent)` : "var(--z-border-muted)",
      color:       value ? color : "var(--z-muted)",
      backgroundColor: value ? `color-mix(in srgb, ${color} 8%, transparent)` : "transparent",
    }}>
      {value ? "✓ " : ""}{label}
    </button>
  );
}

function MultiChip({ options, values, onChange }) {
  // options: [[key, icon, label], ...]
  // values: Set or array of selected keys
  const selected = new Set(values);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--z-space-2)" }}>
      {options.map(([key, icon, label]) => {
        const on = selected.has(key);
        return (
          <button key={key} onClick={() => {
            const next = new Set(selected);
            on ? next.delete(key) : next.add(key);
            onChange(Array.from(next));
          }} style={{
            padding: "var(--z-space-2) var(--z-space-3)", borderRadius: "var(--z-radius-sm)", border: "1px solid",
            fontSize: 12, letterSpacing: "0.05em", cursor: "pointer",
            fontFamily: "var(--z-font-body)", transition: "all 0.15s",
            borderColor: on ? "color-mix(in srgb, var(--z-indigo) 50%, transparent)" : "var(--z-border-muted)",
            color:       on ? "var(--z-indigo)" : "var(--z-dim)",
            backgroundColor: on ? "color-mix(in srgb, var(--z-indigo) 8%, transparent)" : "transparent",
          }}>
            {icon} {on ? "✓ " : ""}{label}
          </button>
        );
      })}
    </div>
  );
}

function Stat({ v, l }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 13, color: "var(--z-t2)", fontFamily: "var(--z-font-body)" }}>{v}</div>
      <div style={{ fontSize: 11, color: "var(--z-dim)", letterSpacing: "0.08em", fontFamily: "var(--z-font-body)", marginTop: "var(--z-space-05)" }}>{l}</div>
    </div>
  );
}

function Badge({ label, color = "var(--z-amber)" }) {
  return (
    <span style={{ fontSize: 11, letterSpacing: "0.1em", color, border: `1px solid color-mix(in srgb, ${color} 31%, transparent)`, padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)", fontFamily: "var(--z-font-body)" }}>
      {label}
    </span>
  );
}

function NF({ label, value, onChange, ph, unit }) {
  return (
    <div>
      <label style={F.lbl}>{label}{unit && <span style={{ color: "var(--z-dim)" }}> ({unit})</span>}</label>
      <input style={{ ...F.inp, marginTop: "var(--z-space-15)" }} type="number" inputMode="decimal"
        value={value} onChange={e => onChange(e.target.value)} placeholder={ph}/>
    </div>
  );
}
function DF({ label, value, onChange }) {
  return (
    <div>
      <label style={F.lbl}>{label}</label>
      <input style={{ ...F.inp, marginTop: "var(--z-space-15)" }} type="date" value={value} onChange={e => onChange(e.target.value)}/>
    </div>
  );
}
function SF({ label, value, onChange, options, style }) {
  return (
    <div style={{ marginBottom: "var(--z-space-3)", ...style }}>
      <label style={F.lbl}>{label}</label>
      <select style={{ ...F.inp, marginTop: "var(--z-space-15)" }} value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}
function SLR({ label, value, min, max, step = 1, onChange, display, accent = "var(--z-accent)", hint }) {
  return (
    <div style={{ marginBottom: "var(--z-space-4)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "var(--z-space-15)" }}>
        <div>
          <label style={F.lbl}>{label}</label>
          {hint && <div style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", marginTop: "var(--z-space-05)" }}>{hint}</div>}
        </div>
        <span style={{ fontSize: 13, color: accent, fontFamily: "var(--z-font-body)", fontWeight: 600 }}>{display}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(e.target.value)} style={{ width: "100%", accentColor: accent }}/>
    </div>
  );
}

// ── History weekly card ────────────────────────────────────────────────────────
function WeekCard({ wk, prevScore, i, t, defaultExpanded = false }) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const score  = wk._features?.overallWeeklyReadiness ?? 0;
  const status = scoreStatus(score);
  const f      = wk._features ?? {};

  return (
    <motion.div style={F.histCard}
      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "var(--z-space-25)" }}>
        <div>
          <span style={{ fontSize: 13, color: "var(--z-muted)", fontFamily: "var(--z-font-body)" }}>{wk.weekId}</span>
          <div style={{ marginTop: "var(--z-space-1)" }}>
            <span style={{ fontSize: 11, letterSpacing: "0.1em", color: status.color, border: `1px solid color-mix(in srgb, ${status.color} 25%, transparent)`, padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)", fontFamily: "var(--z-font-body)" }}>
              {status.label}
            </span>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <span style={{ fontSize: 26, fontFamily: "'Noto Serif Display',serif", color: status.color }}>{score}</span>
          <div style={{ fontSize: 11, marginTop: "var(--z-space-05)" }}>
            <TrendArrow current={score} previous={prevScore}/>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: "calc(var(--z-space-4) + var(--z-space-1))", marginBottom: "var(--z-space-2)" }}>
        <Stat v={safeVal(wk.totalDistance, "km")}  l={t.training.statDist}/>
        <Stat v={safeVal(wk.totalVertical, "m+")}   l={t.training.statVert}/>
        <Stat v={safeVal(wk.longestRunKm, "km")}    l={t.training.statLong}/>
        <Stat v={safeVal(wk.sessionCount)}           l={t.training.statSess}/>
      </div>

      {/* v2 fueling data */}
      {(wk.avgGelRatio !== undefined && wk.trailSessionCount > 0) && (
        <div style={{ marginBottom: "var(--z-space-2)", display: "flex", gap: "var(--z-space-2)", alignItems: "center" }}>
          <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)" }}>
            {t.training.fuelingData}:
          </span>
          <Badge label={`GEL ${wk.avgGelRatio}%`} color="var(--z-amber)"/>
          <Badge label={`REAL ${100 - wk.avgGelRatio}%`} color="var(--z-accent)"/>
        </div>
      )}

      <div style={{ display: "flex", gap: "var(--z-space-15)", marginBottom: "var(--z-space-2)" }}>
        {wk.hadBackToBack      && <Badge label="B2B"/>}
        {wk.hadNightRun        && <Badge label={wk.nightTotalHours > 0 ? `NIGHT ${wk.nightTotalHours}h` : "NIGHT"} color="var(--z-purple)"/>}
        {wk.hadStrengthSession && <Badge label="STR"   color="var(--z-indigo)"/>}
      </div>

      <button onClick={() => setExpanded(e => !e)}
        style={{ background: "none", border: "none", cursor: "pointer", fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", letterSpacing: "0.08em", padding: "var(--z-space-0)" }}>
        {expanded ? `▲ ${t.training.hideSignals}` : `▼ ${t.training.showSignals}`}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden", marginTop: "var(--z-space-25)" }}>
            <div style={{ borderTop: "1px solid var(--z-border-muted)", paddingTop: "var(--z-space-3)" }}>
              <ScoreBar label={t.training.sigLoad}     value={f.weeklyLoadDensity ?? 0}/>
              <ScoreBar label={t.training.sigVert}     value={f.verticalStressIndex ?? 0}/>
              <ScoreBar label={t.training.sigLongRun}  value={f.longRunReadinessScore ?? 0}/>
              <ScoreBar label={t.training.sigFueling}  value={f.fuelingConsistencyScore ?? 0}/>
              <ScoreBar label={t.training.sigStrength} value={f.strengthSupportIndex ?? 0} color="var(--z-indigo)"/>
              {f.nightRunAdaptationScore > 0 && <ScoreBar label={t.training.sigNight} value={f.nightRunAdaptationScore} color="var(--z-purple)"/>}
              {/* Sleep/stress modifiers */}
              {f.sleepModifier !== undefined && (
                <div style={{ marginTop: "var(--z-space-2)", fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)" }}>
                  {t.training.sleepModifier}: <span style={{ color: f.sleepModifier >= 0 ? "var(--z-accent)" : "var(--z-red)" }}>{f.sleepModifier >= 0 ? "+" : ""}{f.sleepModifier}</span>
                  {" · "}
                  {t.training.stressModifier}: <span style={{ color: f.stressModifier >= 0 ? "var(--z-accent)" : "var(--z-red)" }}>{f.stressModifier >= 0 ? "+" : ""}{f.stressModifier}</span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function TrainingPage({ uid, onCoachTrigger }) {
  const { t } = useLang();
  const [mode,    setMode]    = useState("training");

  // Refresh weekly signals from Firestore whenever user opens the History tab.
  // Also re-aggregates current week's metrics so data is never stale after Strava sync.
  useEffect(() => {
    if (mode !== "history" || !uid) return;
    const currentWeekId = getWeekId();
    writeWeeklySignalsFromSessionSignals(uid, currentWeekId)
      .catch(() => {})
      .finally(() => {
        getRecentWeeklySignals(uid, 6).then(setWeeks).catch(() => {});
      });
  }, [mode, uid]);
  const [saving,  setSaving]  = useState(false);
  const [saved,   setSaved]   = useState(false);
  const [error,   setError]   = useState(null);
  const [preview, setPreview] = useState(null);
  const [weeks,   setWeeks]   = useState([]);
  const [sessions,setSessions]= useState([]);
  const [activePlan, setActivePlan] = useState(null);
  const [sessionSignals, setSessionSignals] = useState([]);
  const [showCoachTrigger, setShowCoachTrigger] = useState(false);
  // D4-INT-S3 — synced activities
  const [syncedActivities,  setSyncedActivities]  = useState([]);
  const [stravaConnected,   setStravaConnected]   = useState(false);
  const [activityBackfill,  setActivityBackfill]  = useState(false);
  const [activityFilter,    setActivityFilter]    = useState('7d');
  const backfilledRef = useRef(false);

  // ── Week Log context fields (only remaining manual inputs) ────────────────
  const [context, setContext] = useState({
    avgSleepHours: "7",
    avgStressLevel: "4",
  });
  const wc = (k, v) => setContext(p => ({ ...p, [k]: v }));

  // ── Session form state ─────────────────────────────────────────────────────
  const defaultSess = {
    date:              new Date().toISOString().split("T")[0],
    activityType:      "strength",   // strength | cross_train
    runSurface:        "road",       // road | trail
    roadSubType:       "easy",       // easy | tempo | interval | long_run | recovery | vert
    trailTerrain:      "trail_easy", // trail_easy | trail_technical | mixed
    strengthFocus:     [],
    distance:          "",
    duration:          "",
    verticalGain:      "",           // D+ — only for trail or road vert
    perceivedEffort:   "6",
    // Road Uphill specific
    maxGradient:       "",           // % for treadmill sub-type
    // Trail modifiers
    nightRunning:      false,
    nightDurationHours:"0",
    backToBack:        false,
    // Fueling (trail only)
    fuelingUsed:       false,
    gelRatio:          "50",
    fuelingFrequency:  "45",
    // Notes
    notes:             "",
  };
  const [sess, setSess] = useState(defaultSess);
  const ws = (k, v) => setSess(p => ({ ...p, [k]: v }));

  const showRunFields    = sess.activityType === "run";
  const showStrFields    = sess.activityType === "strength";
  const showTrailFields  = showRunFields && isTrail(sess.runSurface);
  const showRoadFields   = showRunFields && !isTrail(sess.runSurface);
  const isVertSession    = showRoadFields && sess.roadSubType === "vert";
  const isTreadmill      = showRoadFields && sess.roadSubType === "treadmill";
  const isUphillSession  = isVertSession || isTreadmill;
  const showDPlus        = showTrailFields || isVertSession;  // D+ for trail + outdoor vert
  const showGradient     = isTreadmill;                       // gradient for treadmill
  const showFueling      = showTrailFields;                   // fueling trail only

  // ── Load data ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return;
    getRecentWeeklySignals(uid, 6).then(setWeeks).catch(console.error);
    getRecentSessions(uid, 8).then(setSessions).catch(console.error);
    getActivePlan(uid).then(setActivePlan).catch(() => setActivePlan(null));
    getSessionSignalsRecent(db, uid, 14).then(setSessionSignals).catch(() => setSessionSignals([]));

    // D4-INT-S3 — load synced activities + backfill session signals once per mount
    let cancelled = false;
    async function loadActivities() {
      try {
        const integration = await getStravaIntegration(uid);
        if (!cancelled) setStravaConnected(!!integration?.connected);

        const acts = await getActivitiesForDisplay(db, uid, 120);
        if (!cancelled) setSyncedActivities(acts);

        // Backfill sessionSignals + weekly rollup once per component session
        if (acts.length > 0 && !backfilledRef.current) {
          backfilledRef.current = true;
          setActivityBackfill(true);
          try {
            await writeSessionSignals(db, uid, acts, 60);
            // Rollup weeks covered by synced activities (up to 8)
            const weekIds = [...new Set(
              acts
                .filter(a => a.startDate || a.startDateLocal)
                .map(a => {
                  // Prefer startDate (UTC with Z suffix) — timezone-agnostic in all envs
                  const raw = a.startDate ?? a.startDateLocal;
                  const d = new Date(raw);
                  if (isNaN(d.getTime())) return null; // guard: skip corrupt activities
                  const tmp = new Date(d.getFullYear(), d.getMonth(), d.getDate());
                  tmp.setDate(tmp.getDate() + 4 - (tmp.getDay() || 7));
                  const yr = new Date(tmp.getFullYear(), 0, 1);
                  const wn = Math.ceil((((tmp - yr) / 86400000) + 1) / 7);
                  return `${tmp.getFullYear()}-W${String(wn).padStart(2,"0")}`;
                })
                .filter(Boolean) // drop nulls from corrupt activities
            )].sort().reverse().slice(0, 8);
            for (const wkId of weekIds) {
              await writeWeeklySignalsFromSessionSignals(uid, wkId);
            }
            // Refresh weekly signals so WeekCards reflect new data
            const fresh = await getRecentWeeklySignals(uid, 6);
            if (!cancelled) setWeeks(fresh);
            const freshSignals = await getSessionSignalsRecent(db, uid, 14).catch(() => []);
            if (!cancelled) setSessionSignals(freshSignals);
          } catch (e) { console.error("backfill", e); }
          finally { if (!cancelled) setActivityBackfill(false); }
        }
      } catch (e) {
        if (e.code === "failed-precondition" && e.message?.includes("building")) {
          // Firestore index still building — silent, user sees empty list
          console.warn("Firestore index building — retry in a minute.");
        } else {
          console.error("loadActivities", e);
        }
      }
    }
    loadActivities();
    return () => { cancelled = true; };
  }, [uid]);

  // ── Live preview: aggregate from sessionSignals (unified: Strava + manual) ──
  // Falls back to manual sessions if no sessionSignals exist yet.
  const refreshPreview = useCallback(async () => {
    if (!uid) return;
    try {
      const weekId = getWeekId();
      // Primary: sessionSignals (includes Strava + manual via pipeline)
      let agg = await aggregateWeekFromSessionSignals(uid, weekId);
      // Fallback: legacy manual sessions only
      if (!agg) agg = await aggregateWeekFromSessions(uid, weekId);
      if (agg) {
        const features = computeWeeklyFeatures({
          ...agg,
          avgSleepHours:  toNum(context.avgSleepHours),
          avgStressLevel: toNum(context.avgStressLevel),
        });
        setPreview({ ...agg, ...features });
      } else {
        // No sessions at all — still show context sliders (preview null = save context only)
        setPreview(null);
      }
    } catch (e) { console.error(e); }
  }, [uid, context]);

  useEffect(() => { refreshPreview(); }, [refreshPreview]);

  // ── Save session ───────────────────────────────────────────────────────────
  async function doSaveSession() {
    if (!["strength", "cross_train"].includes(sess.activityType)) {
      setError(t.training.runSyncedFromProvider ?? "GPS activities are synced from providers.");
      return;
    }
    if (!sess.duration) { setError(t.errors.enterDuration); return; }
    setSaving(true); setError(null);
    try {
      const dateVal = new Date(sess.date);
      const payload = {
        date:            dateVal,
        activityType:    sess.activityType,
        perceivedEffort: toNum(sess.perceivedEffort),
        notes:           sess.notes,
      };

      if (sess.activityType === "run") {
        payload.runSurface = sess.runSurface;
        payload.distance   = toNum(sess.distance);
        payload.duration   = toNum(sess.duration);

        if (isTrail(sess.runSurface)) {
          // Trail session
          payload.trailTerrain       = sess.trailTerrain;
          payload.verticalGain       = toNum(sess.verticalGain);   // D+
          payload.backToBack         = sess.backToBack;
          payload.nightRunning       = sess.nightRunning;
          payload.nightDurationHours = sess.nightRunning ? toNum(sess.nightDurationHours) : 0;
          payload.fuelingUsed        = sess.fuelingUsed;
          payload.gelRatio           = sess.fuelingUsed ? toNum(sess.gelRatio) : null;
          payload.fuelingFrequency   = sess.fuelingUsed ? sess.fuelingFrequency : null;
        } else {
          // Road session
          payload.roadSubType = sess.roadSubType;
          if (isVertSession) {
            // Outdoor vert — user enters actual D+
            payload.verticalGain = toNum(sess.verticalGain);
          } else if (isTreadmill) {
            // Treadmill — compute D+ equivalent: distance(km) × gradient(%) × 10
            const dist = toNum(sess.distance);
            const grad = toNum(sess.maxGradient);
            payload.maxGradient        = grad;
            payload.verticalGainEquiv  = dist > 0 && grad > 0
              ? Math.round(dist * grad / 100 * 1000)
              : 0;
            // verticalGain = equivalent for aggregation purposes
            payload.verticalGain = payload.verticalGainEquiv;
          }
        }
      }

      if (sess.activityType === "strength") {
        payload.strengthFocus = sess.strengthFocus;
        payload.duration      = toNum(sess.duration);
      }

      if (sess.activityType === "cross_train") {
        payload.duration = toNum(sess.duration);
      }

      await addTrainingSession(uid, payload);
      await writeWeeklySignalsFromSessionSignals(uid, getWeekId(dateVal)).catch(() => null);
      const fresh = await getRecentSessions(uid, 8);
      getRecentWeeklySignals(uid, 6).then(setWeeks).catch(() => {});
      getSessionSignalsRecent(db, uid, 14).then(setSessionSignals).catch(() => {});
      setSessions(fresh);
      setSess(defaultSess);
      setSaved(true);
      await refreshPreview(); // update live preview after new session
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      console.error(e);
      setError(t.errors.saveFailed + ": " + e.message);
    } finally { setSaving(false); }
  }

  // ── Save weekly signal ───────────────────────────────────────────────────────
  // When sessions exist: aggregate + context → full weeklySignal
  // When no sessions:    context-only save (sleep/stress still valuable for Coach)
  async function doSaveWeek() {
    setSaving(true); setError(null);
    try {
      const weekId = getWeekId();

      if (preview) {
        // Full save: aggregated sessions + context
        await saveWeeklySignal(uid, weekId, {
          weekId,
          weekStartDate: new Date(),
          ...preview,
          avgSleepHours:  toNum(context.avgSleepHours),
          avgStressLevel: toNum(context.avgStressLevel),
        });
      } else {
        // Context-only save: no sessions yet, but sleep/stress still matters
        await saveWeeklyContext(uid, weekId, {
          avgSleepHours:  context.avgSleepHours,
          avgStressLevel: context.avgStressLevel,
        });
      }

      const fresh = await getRecentWeeklySignals(uid, 6);
      setWeeks(fresh);
      setSaved(true);
      setShowCoachTrigger(true);
      setTimeout(() => { setSaved(false); setMode("history"); }, 1200);
    } catch (e) {
      console.error(e);
      setError(t.errors.saveFailed + ": " + e.message);
    } finally { setSaving(false); }
  }

  // ── Activity type selector ─────────────────────────────────────────────────
  function ActivityTypeSelector() {
    return (
      <div style={{ display: "flex", gap: "var(--z-space-2)", marginBottom: "var(--z-space-4)" }}>
        {Object.entries(ACTIVITY_TYPES).map(([key, cfg]) => (
          <button key={key} onClick={() => ws("activityType", key)} style={{
            flex: 1, padding: "var(--z-space-25) var(--z-space-0)", borderRadius: "var(--z-radius-md)", border: "1px solid",
            fontSize: 12, letterSpacing: "0.06em", cursor: "pointer",
            fontFamily: "var(--z-font-body)", transition: "all 0.15s",
            borderColor: sess.activityType === key ? `color-mix(in srgb, ${cfg.color} 50%, transparent)` : "var(--z-border-muted)",
            color:       sess.activityType === key ? cfg.color : "var(--z-dim)",
            backgroundColor: sess.activityType === key ? `color-mix(in srgb, ${cfg.color} 8%, transparent)` : "transparent",
          }}>
            {cfg.icon} {cfg.label}
          </button>
        ))}
      </div>
    );
  }

  // ── Surface selector (Road / Trail) ─────────────────────────────────────────
  function SurfaceSelector() {
    return (
      <div style={{ display: "flex", gap: "var(--z-space-2)", marginBottom: "var(--z-space-35)" }}>
        {[["road", "🏙️", "var(--z-muted)", t.training.road], ["trail", "🌿", "var(--z-accent)", t.training.trail]].map(([key, icon, color, label]) => (
          <button key={key} onClick={() => ws("runSurface", key)} style={{
            flex: 1, padding: "var(--z-space-25) var(--z-space-0)", borderRadius: "var(--z-radius-sm)", border: "1px solid",
            fontSize: 13, letterSpacing: "0.06em", cursor: "pointer",
            fontFamily: "var(--z-font-body)", transition: "all 0.15s",
            borderColor: sess.runSurface === key ? `color-mix(in srgb, ${color} 50%, transparent)` : "var(--z-border-muted)",
            color:       sess.runSurface === key ? color : "var(--z-dim)",
            backgroundColor: sess.runSurface === key ? `color-mix(in srgb, ${color} 8%, transparent)` : "transparent",
          }}>
            {icon} {label}
          </button>
        ))}
      </div>
    );
  }

  // ── Road sub-type selector — 2 groups ───────────────────────────────────
  function RoadSubTypeSelector() {
    function SubBtn({ k, icon, color, label }) {
      const on = sess.roadSubType === k;
      return (
        <button onClick={() => ws("roadSubType", k)} style={{
          padding: "var(--z-space-2) var(--z-space-3)", borderRadius: "var(--z-radius-sm)", border: "1px solid",
          fontSize: 12, letterSpacing: "0.05em", cursor: "pointer",
          fontFamily: "var(--z-font-body)", transition: "all 0.15s",
          borderColor: on ? `color-mix(in srgb, ${color} 50%, transparent)` : "var(--z-border-muted)",
          color:       on ? color : "var(--z-dim)",
          backgroundColor: on ? `color-mix(in srgb, ${color} 8%, transparent)` : "transparent",
        }}>
          {icon} {label}
        </button>
      );
    }
    return (
      <div style={{ marginBottom: "var(--z-space-35)" }}>
        {/* Group 1 — Run Type */}
        <label style={F.lbl}>{t.training.runType}</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--z-space-2)", marginTop: "var(--z-space-2)", marginBottom: "var(--z-space-3)" }}>
          {ROAD_SUBTYPES.map(([k, icon, color, label]) => (
            <SubBtn key={k} k={k} icon={icon} color={color} label={label}/>
          ))}
        </div>
        {/* Group 2 — Uphill Training */}
        <label style={{ ...F.lbl, color: "var(--z-purple)" }}>{t.training.uphillTraining}</label>
        <div style={{ display: "flex", gap: "var(--z-space-2)", marginTop: "var(--z-space-2)" }}>
          {UPHILL_SUBTYPES.map(([k, icon, color, label]) => (
            <SubBtn key={k} k={k} icon={icon} color={color} label={label}/>
          ))}
        </div>
      </div>
    );
  }

  // ── Trail terrain selector ────────────────────────────────────────────────
  function TrailTerrainSelector() {
    return (
      <div style={{ marginBottom: "var(--z-space-35)" }}>
        <label style={F.lbl}>{t.training.trailTerrain}</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--z-space-2)", marginTop: "var(--z-space-2)" }}>
          {TRAIL_TERRAINS.map(([key, icon, color, label]) => (
            <button key={key} onClick={() => ws("trailTerrain", key)} style={{
              padding: "var(--z-space-2) var(--z-space-3)", borderRadius: "var(--z-radius-sm)", border: "1px solid",
              fontSize: 12, letterSpacing: "0.05em", cursor: "pointer",
              fontFamily: "var(--z-font-body)", transition: "all 0.15s",
              borderColor: sess.trailTerrain === key ? `color-mix(in srgb, ${color} 50%, transparent)` : "var(--z-border-muted)",
              color:       sess.trailTerrain === key ? color : "var(--z-dim)",
              backgroundColor: sess.trailTerrain === key ? `color-mix(in srgb, ${color} 8%, transparent)` : "transparent",
            }}>
              {icon} {label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div style={F.page}>
      {/* Tabs */}
      <div style={F.tabs}>
        {[["training", t.training.tabOverview], ["log", t.training.weekLog], ["session", t.training.session], ["history", t.training.history]].map(([id, label]) => (
          <button key={id} style={{ ...F.tab, borderBottomColor: mode === id ? "var(--z-accent)" : "transparent", color: mode === id ? "var(--z-accent)" : "var(--z-dim)" }}
            onClick={() => { setMode(id); setError(null); }}>{label}</button>
        ))}
      </div>

      <ErrorBanner message={error}/>


      {/* ── TRAINING OVERVIEW ── */}
      {mode === "training" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: "var(--z-space-6)" }}>

          {/* Stats header bar */}
          <div style={{
            display: "grid", gridTemplateColumns: "repeat(4, 1fr)",
            background: "var(--z-panel)", border: "1px solid var(--z-border-muted)",
            borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-35) var(--z-space-4)", marginBottom: "calc(var(--z-space-4) + var(--z-space-1))", gap: "var(--z-space-0)",
          }}>
            {[
              [preview?.sessionCount ?? weeks[0]?.sessionCount ?? "—", t.training.statSess],
              [`${(preview?.totalDistance ?? weeks[0]?.totalDistance ?? 0).toFixed(0)}`, "km"],
              [`${Number(preview?.totalVertical ?? weeks[0]?.totalVertical ?? 0).toLocaleString()}`, "m+"],
              [preview?.totalDurationHours
                ? `${Math.floor(preview.totalDurationHours)}:${String(Math.round((preview.totalDurationHours % 1) * 60)).padStart(2, "0")}`
                : weeks[0]?.totalDurationHours
                  ? `${Math.floor(weeks[0].totalDurationHours)}:${String(Math.round((weeks[0].totalDurationHours % 1) * 60)).padStart(2, "0")}`
                  : "—",
                t.training.statHours],
            ].map(([val, label], i) => (
              <div key={i} style={{
                textAlign: "center",
                borderRight: i < 3 ? "1px solid var(--z-border-muted)" : "none",
                padding: "var(--z-space-0) var(--z-space-2)",
              }}>
                <div style={{ fontSize: 26, fontFamily: "'Noto Serif Display',serif", color: "var(--z-t1)", lineHeight: 1.1 }}>
                  {val}
                </div>
                <div style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", letterSpacing: "0.08em", marginTop: "var(--z-space-1)" }}>
                  {label}
                </div>
              </div>
            ))}
          </div>

          {/* Week label */}
          <SectionLabel>{t.training.weekLog} · {getWeekId()}</SectionLabel>

          {activePlan?.planItems?.length > 0 && (() => {
            const planWeekId = activePlan.weekId ?? getWeekId();
            const planAdherence = matchPlanToActuals(activePlan.planItems, planWeekId, sessionSignals);
            const statusColor = {
              done: "var(--z-accent)", over: "var(--z-dim)", short: "var(--z-amber)",
              missed: "var(--z-red)", today: "var(--z-accent)", upcoming: "var(--z-dim)",
              rest: "var(--z-border-muted)", bonus: "var(--z-indigo)", no_data: "var(--z-dim)",
            };
            const typeColor = {
              easy: "#4A8E7B", long: "var(--z-accent)", tempo: "var(--z-amber)",
              interval: "var(--z-purple)", strength: "var(--z-indigo)", crosstrain: "var(--z-dim)",
              rest: "var(--z-border-muted)",
            };
            const dayOrder = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
            const todayKey = dayOrder[new Date().getDay()];
            const todayIndex = activePlan.planItems.findIndex(item => item.day === todayKey);
            const todayItem = activePlan.planItems[todayIndex >= 0 ? todayIndex : 0];
            const nextItem = activePlan.planItems
              .slice(Math.max(todayIndex + 1, 0))
              .find(item => item.type !== "rest");
            const visibleItems = [todayItem, nextItem]
              .filter(Boolean)
              .filter((item, index, arr) => arr.findIndex(x => x.day === item.day) === index);
            const completed = planAdherence.weekSummary.completedCount ?? 0;
            const planned = planAdherence.weekSummary.plannedActiveCount ?? 0;
            return (
              <div style={{ background:"var(--z-panel)", border:"1px solid var(--z-border-muted)",
                borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-3) var(--z-space-35)", marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" }}>
                <div style={{ display:"flex", justifyContent:"space-between",
                  alignItems:"center", gap: "var(--z-space-2)", marginBottom: "var(--z-space-25)" }}>
                  <span style={{ fontSize:11, color:"var(--z-accent)", fontFamily: "var(--z-font-body)",
                    letterSpacing:"0.12em", fontWeight:700 }}>
                    THIS WEEK EXECUTION · {planWeekId}
                  </span>
                  <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily: "var(--z-font-body)" }}>
                    {completed}/{planned || 0} · {planAdherence.weekSummary.adherencePct}%
                  </span>
                </div>
                {visibleItems.map((item, index) => {
                  const dr = planAdherence.dayResults.find(d => d.day === item.day);
                  const st = dr?.status ?? "no_data";
                  const col = typeColor[item.type] ?? "var(--z-dim)";
                  return (
                    <div key={item.day} style={{ display:"flex", flexDirection:"column",
                      gap: "var(--z-space-1)", padding: "var(--z-space-2) var(--z-space-0)", borderTop:"1px solid rgba(45,58,79,0.55)" }}>
                      {/* Row 1: day + dot + label + status */}
                      <div style={{ display:"flex", alignItems:"center", gap: "var(--z-space-2)" }}>
                        <span style={{ width:28, fontSize:10, color:"var(--z-dim)",
                          fontFamily: "var(--z-font-body)", letterSpacing:"0.08em", flexShrink:0 }}>
                          {item.day.toUpperCase()}
                        </span>
                        <span style={{ width:7, height:7, borderRadius:"50%",
                          background:col, flexShrink:0 }}/>
                        <span style={{ fontSize:11, color:col,
                          fontFamily: "var(--z-font-body)", letterSpacing:"0.04em", flex:1 }}>
                          {index === 0 ? "TODAY" : "NEXT"}
                        </span>
                        <span style={{ fontSize:10, color:statusColor[st] ?? "var(--z-dim)",
                          fontFamily: "var(--z-font-body)", letterSpacing:"0.06em", flexShrink:0 }}>
                          {st.toUpperCase()}
                        </span>
                      </div>
                      {/* Row 2: targets + full note */}
                      <div style={{ paddingLeft: "43px", display:"flex", flexDirection:"column", gap: "var(--z-space-05)" }}>
                        {(item.targetKm > 0 || item.targetDurationMin > 0 || item.targetVertM > 0) && (
                          <span style={{ fontSize:11, color:"var(--z-t1)", fontFamily: "var(--z-font-body)" }}>
                            {[item.targetKm > 0 && `${item.targetKm}km`,
                              item.targetDurationMin > 0 && `${item.targetDurationMin}min`,
                              item.targetVertM > 0 && `D+${item.targetVertM}m`
                            ].filter(Boolean).join(" · ")}
                          </span>
                        )}
                        {item.note && (
                          <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily: "var(--z-font-body)",
                            lineHeight:1.5, whiteSpace:"pre-wrap" }}>
                            {item.note}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div style={{ display:"flex", justifyContent:"space-between", gap: "var(--z-space-2)",
                  borderTop:"1px solid rgba(45,58,79,0.55)", paddingTop: "var(--z-space-25)", marginTop: "var(--z-space-05)" }}>
                  <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily: "var(--z-font-body)", letterSpacing:"0.06em" }}>
                    PLAN TARGET
                  </span>
                  <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily: "var(--z-font-body)", textAlign:"right" }}>
                    {activePlan.weekTargets?.totalKm ?? 0}km · {activePlan.weekTargets?.sessionCount ?? planned} sessions · long {activePlan.weekTargets?.longRunKm ?? 0}km
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Daily activity timeline */}
          {(() => {
            const now = Date.now();
            const cutoff = now - 8 * 86400000; // 8 days back

            // Build day-grouped list from synced activities + manual sessions
            const syncedThisWeek = syncedActivities
              .filter(a => a.provider !== "manual")
              .filter(a => {
                const d = a.startDate ?? a.startDateLocal;
                return d ? new Date(d).getTime() >= cutoff : false;
              });

            const manualThisWeek = sessions.filter(s => {
              const d = s.date?.toDate ? s.date.toDate() : s.date ? new Date(s.date) : null;
              return d ? d.getTime() >= cutoff : false;
            });

            // Combine + sort newest first
            const allItems = [
              ...syncedThisWeek.map(a => ({
                type: "synced", data: a,
                ts: new Date(a.startDate ?? a.startDateLocal).getTime(),
                dayLabel: new Date(a.startDate ?? a.startDateLocal).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
              })),
              ...manualThisWeek.map(s => {
                const d = s.date?.toDate ? s.date.toDate() : new Date(s.date);
                return { type: "manual", data: s, ts: d.getTime(),
                  dayLabel: d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) };
              }),
            ].sort((a, b) => b.ts - a.ts);

            if (allItems.length === 0) {
              return (
                <div style={{ ...F.histCard, textAlign: "center", padding: "var(--z-space-5) var(--z-space-4)" }}>
                  <p style={{ fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", margin: 0 }}>
                    {stravaConnected ? t.training.noSessionsThisWeek : t.training.noSessionsYet}
                  </p>
                </div>
              );
            }

            // Group by day
            const byDay = [];
            for (const item of allItems) {
              const last = byDay[byDay.length - 1];
              if (last && last.dayLabel === item.dayLabel) {
                last.items.push(item);
              } else {
                byDay.push({ dayLabel: item.dayLabel, items: [item] });
              }
            }

            const todayStr = new Date().toDateString();
            const yesterdayStr = new Date(Date.now() - 86400000).toDateString();

            return (
              <>
                <SectionLabel>RECENT ACTUALS</SectionLabel>
                {byDay.slice(0, 3).map((group, gi) => {
              // Friendly day label
              const d = new Date(group.items[0].ts);
              const dStr = d.toDateString();
              const friendlyLabel = dStr === todayStr ? t.training.today
                : dStr === yesterdayStr ? t.training.yesterday
                : d.toLocaleDateString("en-US", { weekday: "short" });

              return (
                <div key={gi} style={{ marginBottom: "var(--z-space-2)" }}>
                  {/* Day header row */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
                    marginBottom: "var(--z-space-1)", padding: "var(--z-space-0) var(--z-space-05)" }}>
                    <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)",
                      letterSpacing: "0.1em", textTransform: "uppercase" }}>
                      {friendlyLabel}
                    </span>
                    {/* Day total distance */}
                    {(() => {
                      const totalKm = group.items.reduce((sum, item) => {
                        const km = item.type === "synced"
                          ? Number(item.data.distanceKm ?? ((item.data.distance ?? 0) / 1000))
                          : Number(item.data.distance ?? 0);
                        return sum + km;
                      }, 0);
                      const totalVert = group.items.reduce((sum, item) => {
                        const v = item.type === "synced"
                          ? Number(item.data.elevationGainM ?? item.data.totalElevationGain ?? 0)
                          : Number(item.data.verticalGain ?? 0);
                        return sum + v;
                      }, 0);
                      return (
                        <span style={{ fontSize: 11, color: "var(--z-muted)", fontFamily: "var(--z-font-body)" }}>
                          {totalKm > 0 ? `${totalKm.toFixed(0)} km` : ""}
                          {totalVert > 0 ? ` · ${Math.round(totalVert).toLocaleString()} m+` : ""}
                        </span>
                      );
                    })()}
                  </div>

                  {/* Activity rows */}
                  {group.items.map((item, ii) => {
                    const isManual = item.type === "manual";
                    const s = item.data;

                    // Determine activity label
                    const actLabel = isManual
                      ? (s.notes || s.activityType?.replace("_", " ") || "Session")
                      : (s.name || s.activityType || s.type || "Activity");

                    // Determine intensity dot color
                    const sourceType = (s.activityType ?? s.type ?? "").toLowerCase();
                    const dotColor = isManual
                      ? (s.activityType === "strength" ? "var(--z-indigo)"
                        : s.roadSubType === "interval" || s.trailTerrain === "trail_technical" ? "var(--z-amber)"
                        : "var(--z-accent)")
                      : (sourceType.includes("run") ? "var(--z-accent)"
                        : sourceType.includes("ride") ? "var(--z-indigo)"
                        : "var(--z-dim)");

                    const kmDisplay = isManual
                      ? (s.distance ? `${Number(s.distance).toFixed(0)} km` : null)
                      : (Number(s.distanceKm ?? 0) > 0
                        ? `${Number(s.distanceKm).toFixed(1)} km`
                        : s.distance ? `${(s.distance / 1000).toFixed(1)} km` : null);

                    const durDisplay = isManual
                      ? (s.duration ? `${s.duration} min` : null)
                      : (s.movingTimeSec
                        ? `${Math.round(s.movingTimeSec / 60)} min`
                        : s.movingTime ? `${Math.round(s.movingTime / 60)} min` : null);

                    const vertDisplay = isManual
                      ? (s.verticalGain ? `+${Number(s.verticalGain).toFixed(0)} m` : null)
                      : (Number(s.elevationGainM ?? s.totalElevationGain ?? 0) > 0
                        ? `+${Math.round(Number(s.elevationGainM ?? s.totalElevationGain))} m`
                        : null);

                    return (
                      <div key={ii} style={{
                        display: "flex", alignItems: "center", gap: "var(--z-space-25)",
                        background: "var(--z-panel)", border: "1px solid var(--z-border-muted)",
                        borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25) var(--z-space-35)", marginBottom: "var(--z-space-1)",
                      }}>
                        {/* Intensity dot */}
                        <span style={{
                          width: 8, height: 8, borderRadius: "50%",
                          background: dotColor, flexShrink: 0,
                          boxShadow: `0 0 6px color-mix(in srgb, ${dotColor} 38%, transparent)`,
                        }}/>
                        {/* Name */}
                        <span style={{ flex: 1, fontSize: 13, color: "var(--z-t1)",
                          fontFamily: "var(--z-font-body)", letterSpacing: "0.02em",
                          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {actLabel}
                        </span>
                        {/* Metrics */}
                        <div style={{ display: "flex", gap: "var(--z-space-2)", alignItems: "center", flexShrink: 0 }}>
                          {kmDisplay && (
                            <span style={{ fontSize: 12, color: "var(--z-muted)", fontFamily: "var(--z-font-body)" }}>
                              {kmDisplay}
                            </span>
                          )}
                          {durDisplay && (
                            <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)" }}>
                              {durDisplay}
                            </span>
                          )}
                          {vertDisplay && (
                            <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)" }}>
                              {vertDisplay}
                            </span>
                          )}
                          {!isManual && <SourceBadge provider={s.provider}/>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
                })}
              </>
            );
          })()}

        </motion.div>
      )}

      {/* ── WEEK LOG ── */}
      {mode === "log" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: "var(--z-space-6)" }}>
          <SectionLabel>{t.training.thisWeek} · {getWeekId()}</SectionLabel>

          {/* Auto-aggregated summary from sessions */}
          {preview ? (
            <div style={{ ...F.signalCard, marginBottom: "var(--z-space-4)" }}>
              <div style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", letterSpacing: "0.08em", marginBottom: "var(--z-space-25)" }}>
                {t.training.aggregatedFromSessions}
              </div>
              <div style={{ display: "flex", gap: "calc(var(--z-space-4) + var(--z-space-1))", marginBottom: "var(--z-space-3)" }}>
                <Stat v={safeVal(preview.totalDistance, "km")}  l={t.training.statDist}/>
                <Stat v={safeVal(preview.totalVertical, "m+")}   l={t.training.statVert}/>
                <Stat v={safeVal(preview.longestRunKm, "km")}    l={t.training.statLong}/>
                <Stat v={safeVal(preview.sessionCount)}           l={t.training.statSess}/>
              </div>
              {preview.trailSessionCount > 0 && (
                <div style={{ display: "flex", gap: "var(--z-space-2)", marginBottom: "var(--z-space-25)" }}>
                  <Badge label={`GEL ${preview.avgGelRatio}%`} color="var(--z-amber)"/>
                  <Badge label={`REAL ${100 - preview.avgGelRatio}%`} color="var(--z-accent)"/>
                  <Badge label={`${preview.fuelingTrailSessions}/${preview.trailSessionCount} TRAIL FUELED`} color="var(--z-dim)"/>
                </div>
              )}
              <div style={{ display: "flex", gap: "var(--z-space-15)" }}>
                {preview.hadBackToBack      && <Badge label="B2B"/>}
                {preview.hadNightRun        && <Badge label={`NIGHT ${preview.nightTotalHours}h`} color="var(--z-purple)"/>}
                {preview.hadStrengthSession && <Badge label="STR"   color="var(--z-indigo)"/>}
              </div>
            </div>
          ) : (
            <div style={{ ...F.histCard, marginBottom: "var(--z-space-4)", textAlign: "center", padding: "calc(var(--z-space-4) + var(--z-space-1)) var(--z-space-4)" }}>
              <p style={{ fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", margin: 0 }}>
                {stravaConnected ? t.training.noSessionsThisWeek : t.training.noSessionsYet}
              </p>
            </div>
          )}

          {/* Context-only inputs */}
          <SectionLabel>{t.training.context}</SectionLabel>
          <SLR label={t.training.avgSleep} min={4} max={10} step={0.5}
            value={context.avgSleepHours} onChange={v => wc("avgSleepHours", v)}
            display={`${context.avgSleepHours}h`}
            hint={t.training.sleepHint}/>
          <SLR label={t.training.stress} min={1} max={10}
            value={context.avgStressLevel} onChange={v => wc("avgStressLevel", v)}
            display={`${context.avgStressLevel}/10`} accent="var(--z-amber)"
            hint={t.training.stressHint}/>

          {/* Signal preview */}
          {preview && (
            <motion.div style={F.signalCard} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <SectionLabel color="var(--z-accent)">{t.training.signalPreview}</SectionLabel>
              <ScoreBar label={t.training.sigLoad}     value={preview.weeklyLoadDensity     ?? 0}/>
              <ScoreBar label={t.training.sigVert}     value={preview.verticalStressIndex   ?? 0}/>
              <ScoreBar label={t.training.sigLongRun}  value={preview.longRunReadinessScore ?? 0}/>
              <ScoreBar label={t.training.sigFueling}  value={preview.fuelingConsistencyScore ?? 0}/>
              <ScoreBar label={t.training.sigStrength} value={preview.strengthSupportIndex  ?? 0} color="var(--z-indigo)"/>
              {preview.hadNightRun && <ScoreBar label={t.training.sigNight} value={preview.nightRunAdaptationScore ?? 0} color="var(--z-purple)"/>}
              <div style={F.readRow}>
                <div>
                  <span style={{ fontSize: 13, color: "var(--z-muted)", fontFamily: "var(--z-font-body)", letterSpacing: "0.08em" }}>{t.training.overallReady}</span>
                  <div style={{ marginTop: "var(--z-space-1)" }}>
                    {(() => {
                      const st = scoreStatus(preview.overallWeeklyReadiness);
                      return <span style={{ fontSize: 11, letterSpacing: "0.1em", color: st.color, border: `1px solid color-mix(in srgb, ${st.color} 25%, transparent)`, padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)", fontFamily: "var(--z-font-body)" }}>{st.label}</span>;
                    })()}
                  </div>
                </div>
                <span style={{ fontSize: 36, fontFamily: "'Noto Serif Display',serif", color: scoreStatus(preview.overallWeeklyReadiness).color }}>
                  {preview.overallWeeklyReadiness}
                </span>
              </div>
            </motion.div>
          )}

          <SaveButton onClick={doSaveWeek} saving={saving} saved={saved}
            label={preview ? t.training.saveSignal : t.training.saveContext}
            savedLabel={t.training.signalSaved}/>

          <AnimatePresence>
            {showCoachTrigger && onCoachTrigger && (
              <motion.button style={F.coachTrigger}
                initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                onClick={() => { setShowCoachTrigger(false); onCoachTrigger(); }}>
                <svg width="14" height="14" viewBox="0 0 28 28" fill="none" style={{ flexShrink: 0 }}>
                  <path d="M7 8h14L7 20h14" stroke="var(--z-purple)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                {t.coachTrigger.label}
              </motion.button>
            )}
          </AnimatePresence>
        </motion.div>
      )}

      {/* ── SESSION ── */}
      {mode === "session" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: "var(--z-space-6)" }}>
          <SectionLabel>{t.training.logSession}</SectionLabel>

          {/* Activity type */}
          <label style={{ ...F.lbl, marginBottom: "var(--z-space-2)", display: "block" }}>{t.training.activityType}</label>
          <ActivityTypeSelector/>

          {/* Context banner: Run sessions sync from device — manual still valuable for Strength/Cross */}
          {sess.activityType === "run" && stravaConnected && (
            <div style={{ marginBottom: "var(--z-space-35)", padding: "var(--z-space-25) var(--z-space-3)",
              background: "#FC4C0208", border: "1px solid #FC4C0230",
              borderRadius: "var(--z-radius-sm)", display: "flex", alignItems: "center", gap: "var(--z-space-2)" }}>
              <SourceBadge provider="strava" />
              <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", letterSpacing: "0.04em" }}>
                {t.training.runSyncedFromProvider}
              </span>
            </div>
          )}

          {/* Date */}
          <div style={{ marginBottom: "var(--z-space-35)" }}>
            <DF label={t.training.date} value={sess.date} onChange={v => ws("date", v)}/>
          </div>

          {/* Run fields */}
          {showRunFields && (
            <>
              {/* Road / Trail surface selector */}
              <label style={{ ...F.lbl, display: "block", marginBottom: "var(--z-space-2)" }}>{t.training.surface}</label>
              <SurfaceSelector/>

              {/* Common metrics */}
              <div style={F.grid2}>
                <NF label={t.training.totalKm}  value={sess.distance} onChange={v => ws("distance", v)} ph="18"  unit="km"/>
                <NF label={t.training.duration} value={sess.duration} onChange={v => ws("duration", v)} ph="120" unit="min"/>
              </div>

              <SF label={t.training.rpe} value={sess.perceivedEffort}
                onChange={v => ws("perceivedEffort", v)}
                options={[1,2,3,4,5,6,7,8,9,10].map(n => [String(n), `${n}/10`])}/>

              {/* ── ROAD fields ── */}
              {showRoadFields && (
                <>
                  <RoadSubTypeSelector/>

                  {/* Uphill-specific fields */}
                  <AnimatePresence>
                    {isUphillSession && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden" }}>
                        {/* Vert: user enters actual D+ */}
                        {isVertSession && (
                          <NF label={`${t.training.elevationGain} D+`} value={sess.verticalGain}
                            onChange={v => ws("verticalGain", v)} ph="800" unit="m"/>
                        )}
                        {/* Treadmill: gradient → D+ equivalent auto-computed */}
                        {isTreadmill && (
                          <>
                            <NF label={t.training.maxGradient} value={sess.maxGradient}
                              onChange={v => ws("maxGradient", v)} ph="15" unit="%"/>
                            {sess.maxGradient && sess.distance && (
                              <div style={{ fontSize: 11, color: "var(--z-purple)", fontFamily: "var(--z-font-body)", marginBottom: "var(--z-space-3)", marginTop: -8 }}>
                                D+ equivalent ≈ {Math.round(toNum(sess.distance) * toNum(sess.maxGradient) / 100 * 1000)}m
                              </div>
                            )}
                          </>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}

              {/* ── TRAIL fields ── */}
              {showTrailFields && (
                <>
                  <TrailTerrainSelector/>

                  {/* Trail modifiers */}
                  <SectionLabel>{t.training.modifiers}</SectionLabel>
                  <div style={{ display: "flex", gap: "var(--z-space-2)", marginBottom: "var(--z-space-3)", flexWrap: "wrap" }}>
                    <Chip label={`🌙 ${t.training.nightRun}`}   value={sess.nightRunning} onChange={v => ws("nightRunning", v)} color="var(--z-purple)"/>
                    <Chip label={`⚡ ${t.training.backToBack}`} value={sess.backToBack}   onChange={v => ws("backToBack", v)}   color="var(--z-amber)"/>
                  </div>

                  {/* Night duration */}
                  <AnimatePresence>
                    {sess.nightRunning && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden" }}>
                        <SLR label={t.training.nightDuration} min={0.5} max={12} step={0.5}
                          value={sess.nightDurationHours} onChange={v => ws("nightDurationHours", v)}
                          display={`${sess.nightDurationHours}h`} accent="var(--z-purple)"
                          hint={t.training.nightDurationHint}/>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Fueling — trail only */}
                  <SectionLabel>{t.training.fueling}</SectionLabel>
                  <div style={{ marginBottom: "var(--z-space-3)" }}>
                    <Chip label={t.training.fuelingUsed} value={sess.fuelingUsed} onChange={v => ws("fuelingUsed", v)} color="var(--z-amber)"/>
                  </div>
                  <AnimatePresence>
                    {sess.fuelingUsed && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden" }}>
                        <SLR
                          label={t.training.gelRatio}
                          min={0} max={100} step={5}
                          value={sess.gelRatio}
                          onChange={v => ws("gelRatio", v)}
                          display={`GEL ${sess.gelRatio}% · REAL ${100 - toNum(sess.gelRatio)}%`}
                          accent="var(--z-amber)"
                          hint={t.training.gelRatioHint}/>
                        <SF label={t.training.fuelingFreq} value={sess.fuelingFrequency}
                          onChange={v => ws("fuelingFrequency", v)}
                          options={FUELING_FREQ_OPTIONS}/>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}
            </>
          )}

          {/* Strength fields */}
          {showStrFields && (
            <>
              <NF label={t.training.duration} value={sess.duration} onChange={v => ws("duration", v)} ph="60" unit="min"/>
              <div style={{ marginBottom: "var(--z-space-35)", marginTop: "var(--z-space-3)" }}>
                <label style={{ ...F.lbl, display: "block", marginBottom: "var(--z-space-2)" }}>{t.training.strengthFocus}</label>
                <MultiChip
                  options={STRENGTH_FOCUS_OPTIONS}
                  values={sess.strengthFocus}
                  onChange={v => ws("strengthFocus", v)}/>
              </div>
              <SF label={t.training.rpe} value={sess.perceivedEffort} onChange={v => ws("perceivedEffort", v)}
                options={[1,2,3,4,5,6,7,8,9,10].map(n => [String(n), `${n}/10`])}/>
            </>
          )}

          {/* Cross-train fields */}
          {sess.activityType === "cross_train" && (
            <div style={F.grid2}>
              <NF label={t.training.duration} value={sess.duration}  onChange={v => ws("duration", v)}  ph="60"  unit="min"/>
              <SF label={t.training.rpe}      value={sess.perceivedEffort} onChange={v => ws("perceivedEffort", v)}
                options={[1,2,3,4,5,6,7,8,9,10].map(n => [String(n), `${n}/10`])} style={{ marginBottom: "var(--z-space-0)" }}/>
            </div>
          )}

          {/* Notes */}
          <div style={{ marginBottom: "var(--z-space-4)", marginTop: "var(--z-space-2)" }}>
            <label style={F.lbl}>{t.training.notes}</label>
            <textarea style={{ ...F.inp, height: 72, resize: "none", marginTop: "var(--z-space-15)", display: "block" }}
              value={sess.notes} onChange={e => ws("notes", e.target.value)} placeholder={t.training.notesPlaceholder}/>
          </div>

          <SaveButton onClick={doSaveSession}
            disabled={!sess.duration}
            saving={saving} saved={saved}
            label={t.training.logBtn} savedLabel={t.training.sessionSaved}/>
        </motion.div>
      )}

      {/* ── HISTORY ── */}
      {mode === "history" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: "var(--z-space-6)" }}>
          <SectionLabel>{t.training.weeklySigs}</SectionLabel>
          {weeks.length === 0
            ? <p style={F.empty}>{t.training.noWeekly}</p>
            : weeks.map((wk, i) => (
                <WeekCard key={wk.weekId} wk={wk} prevScore={weeks[i + 1]?._features?.overallWeeklyReadiness} i={i} t={t} defaultExpanded={i === 0}/>
              ))
          }

          {/* ── Activity Log — unified (synced + manual), chronological ─── */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
            marginTop: "var(--z-space-6)", marginBottom: "var(--z-space-25)" }}>
            <SectionLabel style={{ margin: 0 }}>
              {t.training.activityHistory}
              {activityBackfill && (
                <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)",
                  marginLeft: 8, letterSpacing: "0.04em" }}>
                  {t.training.activityBackfill}
                </span>
              )}
            </SectionLabel>
            {/* Filter pills */}
            {syncedActivities.length > 0 && (
              <div style={{ display: "flex", gap: "var(--z-space-1)" }}>
                {[["7d", "7D"], ["4w", "4W"], ["all", "ALL"]].map(([key, label]) => (
                  <button key={key} onClick={() => setActivityFilter(key)}
                    style={{
                      background:   activityFilter === key ? "rgba(var(--z-accent-rgb), 0.12)" : "none",
                      border:       `1px solid ${activityFilter === key ? "var(--z-accent)" : "var(--z-border-muted)"}`,
                      borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-1) var(--z-space-25)",
                      fontSize: 10, letterSpacing: "0.1em", fontFamily: "var(--z-font-body)",
                      color:    activityFilter === key ? "var(--z-accent)" : "var(--z-dim)",
                      cursor:   "pointer",
                    }}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {(() => {
            // Build unified activity list: synced activities + manual sessions
            // Manual sessions from trainingSessions are displayed with full detail
            // Synced activities from activities collection displayed as compact rows
            // All sorted by date desc, filtered by window

            const now    = Date.now();
            const MS     = { "7d": 7 * 86400000, "4w": 28 * 86400000, "all": Infinity };
            const cutoff = now - (MS[activityFilter] ?? MS["7d"]);

            // Synced activities (Strava/Garmin/etc) — compact display
            const filteredSynced = syncedActivities
              .filter(act => act.provider !== "manual")  // manual are in sessions list
              .filter(act => {
                const d = act.startDateLocal ?? act.startDate;
                return d ? new Date(d).getTime() >= cutoff : true;
              });

            // Manual sessions — detailed display, convert date for sorting
            const filteredManual = sessions.filter(s => {
              const d = s.date?.toDate ? s.date.toDate() : s.date ? new Date(s.date) : null;
              return d ? d.getTime() >= cutoff : true;
            });

            const hasAnything = filteredSynced.length > 0 || filteredManual.length > 0;

            if (!hasAnything) {
              return (
                <p style={F.empty}>
                  {stravaConnected || sessions.length > 0
                    ? t.training.noActivities
                    : t.training.connectToSync}
                </p>
              );
            }

            return (
              <>
                {/* Synced activities (compact rows) */}
                {filteredSynced.slice(0, 60).map(act => {
                  const srcProvider = act.provider ?? "manual";
                  const d = act.startDate ?? act.startDateLocal ?? "";
                  const dateLabel = d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) : "—";
                  const durStr  = fmtDuration(act.movingTimeSec ?? 0);
                  const distStr = act.distanceKm ? `${act.distanceKm.toFixed(1)}km` : null;
                  const vertStr = (act.elevationGainM ?? 0) > 0 ? `D+${Math.round(act.elevationGainM)}m` : null;
                  const hrStr   = act.avgHr ? `♡ ${Math.round(act.avgHr)}` : null;

                  return (
                    <div key={act.id} style={{ ...F.histCard, marginBottom: "var(--z-space-15)", padding: "var(--z-space-3) var(--z-space-35)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-2)", flexWrap: "wrap", minWidth: 0 }}>
                          <span style={{ fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", flexShrink: 0 }}>{dateLabel}</span>
                          <span style={{ fontSize: 12, color: "var(--z-label)", fontFamily: "var(--z-font-body)", letterSpacing: "0.06em", flexShrink: 0 }}>
                            {act.activityType ?? "Run"}
                          </span>
                          {[distStr, vertStr, durStr, hrStr].filter(Boolean).map((v, idx) => (
                            <span key={idx} style={{ fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-body)" }}>{v}</span>
                          ))}
                        </div>
                        <div style={{ flexShrink: 0, marginLeft: 8 }}>
                          <SourceBadge provider={srcProvider} showDisplayOnly={false} />
                        </div>
                      </div>
                      {act.name && (
                        <div style={{ marginTop: "var(--z-space-1)", fontSize: 11, color: "var(--z-dim)",
                          fontFamily: "var(--z-font-body)", overflow: "hidden", textOverflow: "ellipsis",
                          whiteSpace: "nowrap" }}>
                          {act.name}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Manual sessions (detailed rows) */}
                {filteredManual.length > 0 && (
                  <>
                    {syncedActivities.filter(a => a.provider !== "manual").length > 0 && (
                      <div style={{ borderTop: "1px solid var(--z-border)", margin: "var(--z-space-35) var(--z-space-0) var(--z-space-25)",
                        paddingTop: "var(--z-space-25)", display: "flex", alignItems: "center", gap: "var(--z-space-2)" }}>
                        <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)",
                          letterSpacing: "0.1em" }}>{t.training.manualSessionsLabel}</span>
                        <SourceBadge provider="manual" />
                      </div>
                    )}
                    {filteredManual.map(s => {
                      const act     = s.activityType ?? "run";
                      const actCfg  = ACTIVITY_TYPES[act] ?? { icon: "•", color: "var(--z-dim)", label: "Session" };
                      const surface = s.runSurface ?? "road";
                      const rpe     = toNum(s.perceivedEffort);
                      const rpeCol  = rpe >= 8 ? "var(--z-red)" : rpe >= 6 ? "var(--z-amber)" : "var(--z-accent)";

                      let runIcon = "🏃", runLabel = "RUN", runColor = "var(--z-accent)";
                      if (act === "run") {
                        if (surface === "trail") {
                          const tc = TRAIL_TERRAINS.find(([k]) => k === (s.trailTerrain ?? "trail_easy")) ?? TRAIL_TERRAINS[0];
                          runIcon = tc[1]; runLabel = tc[3].toUpperCase(); runColor = tc[2];
                        } else {
                          const rc = ROAD_SUBTYPES.find(([k]) => k === (s.roadSubType ?? "easy")) ?? ROAD_SUBTYPES[0];
                          runIcon = rc[1]; runLabel = rc[3].toUpperCase(); runColor = rc[2];
                        }
                      }

                      return (
                        <div key={s.id} style={{ ...F.histCard, marginBottom: "var(--z-space-15)" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--z-space-2)" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-2)" }}>
                              <span style={{ fontSize: 15 }}>{act === "run" ? runIcon : actCfg.icon}</span>
                              <span style={{ fontSize: 13, color: act === "run" ? runColor : actCfg.color, fontFamily: "var(--z-font-body)", letterSpacing: "0.06em" }}>
                                {act === "run" ? runLabel : actCfg.label.toUpperCase()}
                              </span>
                              <SourceBadge provider="manual" />
                              {act === "run" && surface === "trail" && s.backToBack  && <Badge label="B2B" color="var(--z-amber)"/>}
                              {act === "run" && surface === "trail" && s.nightRunning && <Badge label={s.nightDurationHours > 0 ? `🌙 ${s.nightDurationHours}h` : "🌙"} color="var(--z-purple)"/>}
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-25)" }}>
                              {rpe > 0 && <span style={{ fontSize: 12, color: rpeCol, fontFamily: "var(--z-font-body)" }}>RPE {s.perceivedEffort}</span>}
                              <span style={{ fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-body)" }}>{fmtDate(s.date)}</span>
                            </div>
                          </div>

                          {act === "run" && (
                            <div style={{ display: "flex", gap: "calc(var(--z-space-4) + var(--z-space-1))", marginBottom: s.fuelingUsed ? 8 : 0 }}>
                              <Stat v={safeVal(s.distance, "km")}  l={t.training.statDist}/>
                              <Stat v={safeVal(s.duration, "min")} l={t.training.statTime}/>
                              {(surface === "trail" || s.roadSubType === "vert") && s.verticalGain
                                ? <Stat v={`${s.verticalGain}m`} l="D+"/> : null}
                              {s.roadSubType === "treadmill" && s.maxGradient
                                ? <Stat v={`${s.maxGradient}%`} l="GRAD"/> : null}
                              {s.roadSubType === "treadmill" && s.verticalGainEquiv
                                ? <Stat v={`~${s.verticalGainEquiv}m`} l="D+ eq."/> : null}
                            </div>
                          )}
                          {act === "strength" && (
                            <div style={{ display: "flex", gap: "calc(var(--z-space-4) + var(--z-space-1))" }}>
                              <Stat v={safeVal(s.duration, "min")} l={t.training.statTime}/>
                              <Stat v={s.strengthFocus?.join(", ") || "—"} l={t.training.strengthFocus}/>
                            </div>
                          )}
                          {act === "cross_train" && (
                            <div style={{ display: "flex", gap: "calc(var(--z-space-4) + var(--z-space-1))" }}>
                              <Stat v={safeVal(s.duration, "min")} l={t.training.statTime}/>
                            </div>
                          )}
                          {s.fuelingUsed && (
                            <div style={{ marginTop: "var(--z-space-15)", display: "flex", gap: "var(--z-space-2)" }}>
                              <Badge label={`GEL ${s.gelRatio}%`} color="var(--z-amber)"/>
                              <Badge label={`REAL ${100 - s.gelRatio}%`} color="var(--z-accent)"/>
                              {s.fuelingFrequency && s.fuelingFrequency !== "adhoc" && (
                                <Badge label={`/${s.fuelingFrequency}min`} color="var(--z-dim)"/>
                              )}
                            </div>
                          )}
                          {s.notes && (
                            <div style={{ marginTop: "var(--z-space-2)", fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-body)",
                              fontStyle: "italic", borderTop: "1px solid var(--z-border-muted)", paddingTop: "var(--z-space-15)" }}>
                              {s.notes}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
              </>
            );
          })()}
        </motion.div>
      )}
    </div>
  );
}

const F = {
  page:      { padding: "var(--z-space-35) var(--z-space-4) var(--z-space-0)" },
  tabs:      { display: "flex", borderBottom: "1px solid var(--z-border)", marginBottom: "var(--z-space-4)" },
  tab:       { flex: 1, padding: "var(--z-space-25) var(--z-space-0)", background: "none", border: "none", borderBottom: "2px solid", fontSize: 13, letterSpacing: "0.12em", cursor: "pointer", fontFamily: "var(--z-font-body)", fontWeight: 700, transition: "all 0.15s" },
  lbl:       { fontSize: 12, letterSpacing: "0.1em", color: "var(--z-muted)", fontFamily: "var(--z-font-body)", fontWeight: 600 },
  inp:       { width: "100%", background: "var(--z-panel)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-sm)", color: "var(--z-t1)", fontSize: 14, padding: "var(--z-space-25) var(--z-space-3)", outline: "none", fontFamily: "var(--z-font-body)", boxSizing: "border-box" },
  grid2:     { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--z-space-25)", marginBottom: "var(--z-space-35)" },
  signalCard:{ background: "var(--z-panel)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-4)", marginBottom: "var(--z-space-4)" },
  readRow:   { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "var(--z-space-4)", paddingTop: "var(--z-space-35)", borderTop: "1px solid var(--z-border-muted)" },
  histCard:  { background: "var(--z-panel)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-35) var(--z-space-4)", marginBottom: "var(--z-space-2)" },
  empty:     { fontSize: 13, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", textAlign: "center", padding: "var(--z-space-6) var(--z-space-0)", letterSpacing: "0.04em" },
  coachTrigger: { display: "flex", alignItems: "center", gap: "var(--z-space-2)", width: "100%", marginTop: "var(--z-space-25)", padding: "var(--z-space-3) var(--z-space-35)", background: "rgba(139,111,212,0.08)", border: "1px solid rgba(139,111,212,0.2)", borderRadius: "var(--z-radius-md)", color: "var(--z-purple)", fontSize: 13, letterSpacing: "0.06em", fontFamily: "var(--z-font-body)", cursor: "pointer", textAlign: "left" },
};
