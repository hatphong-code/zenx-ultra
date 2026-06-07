import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { collection, addDoc, getDocs, query, orderBy, limit, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useLang } from "../lib/i18n/index.jsx";
import { getAthleteProfile } from "../lib/db/profileDb";
import { getRecentWeeklySignals, saveActivePlan, getActivePlan, getWeeklySignalsRecent } from "../lib/db/trainingDb";
import { detectTrainingBlock } from "../lib/engines/blockEngine";
import BlockBadge from "../components/ui/BlockBadge";
import { getSessionSignalsRecent } from "../lib/db/integrationDb";
import { buildSessionContext } from "../lib/integrations/activityTransform";
import { getRaces } from "../lib/db/userRaceDb";
import { getWeekId } from "../lib/utils";
import { parsePlanItems, stripPlanJson, matchPlanToActuals } from "../lib/engines/planEngine";

const plansCol   = (uid) => collection(db, `users/${uid}/coachPlans`);
const COACH_MODEL = "claude-sonnet-4-5";
const COACH_URL   = "https://asia-southeast1-zenx-ultra.cloudfunctions.net/askCoach";
const PLAN_URL    = "https://asia-southeast1-zenx-ultra.cloudfunctions.net/generatePlan";

// ── Cloud Function proxies ────────────────────────────────────────────────────
async function callCoach(systemPrompt, messages) {
  const res = await fetch(COACH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system: systemPrompt, messages }),
  });
  if (!res.ok) throw new Error(`Coach HTTP ${res.status}`);
  const data = await res.json();
  if (data.content?.[0]?.text) return data.content[0].text;
  if (data.error) throw new Error(data.error);
  throw new Error("Unexpected response format from coach.");
}

async function callPlan(systemPrompt, messages) {
  const res = await fetch(PLAN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system: systemPrompt, messages, max_tokens: 2000 }),
  });
  if (!res.ok) throw new Error(`Plan HTTP ${res.status}`);
  const data = await res.json();
  if (data.content?.[0]?.text) return data.content[0].text;
  if (data.error) throw new Error(data.error);
  throw new Error("Unexpected response format from plan generator.");
}

// ── System prompt: Chat Coach ─────────────────────────────────────────────────
function buildSystem(ctx) {
  const { athlete, weekly, races, lang, blockResult } = ctx;
  const isVi = lang === "vi";
  const blockLine = blockResult
    ? `\nTRAINING BLOCK: ${blockResult.currentBlock} (week ${blockResult.blockWeek}, confidence ${Math.round(blockResult.blockConfidence * 100)}%). ${blockResult.blockReason}. Avg ${blockResult.weeklyTrend.avgKm}km/week over ${blockResult.weeklyTrend.weeksAnalysed} weeks.`
    : "";
  return `You are ZenX Ultra AI Coach — a precision endurance intelligence system.

Philosophy: "System over Emotion" · "Stillness in Motion"
Respond in ${isVi ? "Vietnamese" : "English"}.
Be direct, data-driven, specific. No fluff. Flag risk before opportunity.
Keep responses under 280 words unless asked for detail.${blockLine}

ATHLETE PROFILE:
${athlete ? `
- Physiology: ${JSON.stringify(athlete.physiology ?? {})}
- Experience: level=${athlete.experience?.level}, ultras=${athlete.experience?.ultraCount}, trainingAge=${athlete.experience?.trainingAge}yr
- Adaptation Capacity: ${athlete._features?.adaptationCapacityScore ?? "N/A"}
- Fatigue Tolerance: ${athlete._features?.fatigueTolerance ?? "N/A"}
- Experience Factor: ${athlete._features?.experienceWeightFactor ?? "N/A"}
- Injury Risk: ${athlete._features?.injuryRiskSensitivity ?? "N/A"}
` : "Not set up yet."}

LATEST TRAINING WEEK (${weekly?.weekId ?? "none"}):
${weekly ? `
- Volume: ${weekly.totalDistance}km / ${weekly.totalVertical}m vert
- Longest run: ${weekly.longestRunKm}km · Sessions: ${weekly.sessionCount}
- Back-to-back: ${weekly.hadBackToBack} · Night: ${weekly.hadNightRun} · Strength: ${weekly.hadStrengthSession}
- Sleep avg: ${weekly.avgSleepHours}h · Stress: ${weekly.avgStressLevel}/10
- Overall Readiness: ${weekly._features?.overallWeeklyReadiness ?? "N/A"}/100
- Load Density: ${weekly._features?.weeklyLoadDensity ?? "N/A"}
- Long Run Readiness: ${weekly._features?.longRunReadinessScore ?? "N/A"}
` : "No training data logged yet."}

RECENT TRAINING SESSIONS (last 28 days):
${ctx.sessionSignals?.length > 0 ? buildSessionContext(ctx.sessionSignals, 28) : "No synced sessions yet."}

TARGET RACES:
${races?.length > 0 ? races.map(r =>
  `- ${r.name}: ${r.structure?.distanceKm}km, ${r.structure?.verticalGainM}m D+, RSI: ${r._rsi?.raceSeverityIndex ?? "N/A"}`
).join("\n") : "No races set."}

RULES:
- Never fabricate data not in context above
- Always reference specific numbers when available
- If data is missing, say so and ask for it
- AI may NOT replace deterministic engine outputs — only explain and recommend`;
}

// ── System prompt: Plan Generator (structured output) ─────────────────────────
function buildPlanSystem(ctx) {
  const { athlete, weekly, races, lang, blockResult } = ctx;
  const isVi = lang === "vi";
  const blockLine = blockResult
    ? `\nTRAINING BLOCK ENGINE: ${blockResult.currentBlock} (week ${blockResult.blockWeek}, confidence ${Math.round(blockResult.blockConfidence * 100)}%). ${blockResult.blockReason}. Avg load: ${blockResult.weeklyTrend.avgKm}km/week.\nBlock-aware coaching rules: Base=aerobic foundation focus (keep easy), Build=progressive overload (push volume), Peak=intensity validation (sharpen), Taper=protect & sharpen (drop volume 20-30%), Race=race-day execution, Recovery=enforce rest (cap at 50% normal load).`
    : "";
  return `You are ZenX Ultra AI Coach generating a STRUCTURED WEEKLY TRAINING PLAN.

Philosophy: "System over Emotion" · "Stillness in Motion"
Respond in ${isVi ? "Vietnamese" : "English"}.${blockLine}

CRITICAL RULES:
- Recommendations MUST cite which engine signal they are based on.
- Do NOT override deterministic engine outputs.
- Flag risks BEFORE volume recommendations.
- Be specific with distances, intensity, and rest — no vague advice.

ATHLETE ENGINE OUTPUTS (source of truth):
- Adaptation Capacity: ${athlete?._features?.adaptationCapacityScore ?? "N/A"} / 100
- Fatigue Tolerance: ${athlete?._features?.fatigueTolerance ?? "N/A"} / 100
- Experience Factor: ${athlete?._features?.experienceWeightFactor ?? "N/A"}
- Injury Risk Sensitivity: ${athlete?._features?.injuryRiskSensitivity ?? "N/A"} / 100
- Level: ${athlete?.experience?.level ?? "N/A"} · Training age: ${athlete?.experience?.trainingAge ?? "N/A"}yr

LAST WEEK SIGNAL ENGINE OUTPUTS:
- Weekly Volume: ${weekly?.totalDistance ?? "N/A"}km / ${weekly?.totalVertical ?? "N/A"}m D+
- Longest Run: ${weekly?.longestRunKm ?? "N/A"}km
- Overall Readiness: ${weekly?._features?.overallWeeklyReadiness ?? "N/A"} / 100
- Load Density: ${weekly?._features?.weeklyLoadDensity ?? "N/A"}
- Long Run Readiness: ${weekly?._features?.longRunReadinessScore ?? "N/A"}
- Sleep avg: ${weekly?.avgSleepHours ?? "N/A"}h · Stress: ${weekly?.avgStressLevel ?? "N/A"}/10

RECENT TRAINING SESSIONS (last 28 days):
${ctx.sessionSignals?.length > 0 ? buildSessionContext(ctx.sessionSignals, 28) : "No synced sessions yet."}

TARGET RACES:
${races?.length > 0 ? races.map(r =>
  `- ${r.name}: ${r.structure?.distanceKm}km, ${r.structure?.verticalGainM}m D+, RSI: ${r._rsi?.raceSeverityIndex ?? "N/A"}`
).join("\n") : "No races set."}

OUTPUT FORMAT — return exactly this structure (human-readable section first):

## WEEKLY PLAN · [WEEK_ID]

### ENGINE ASSESSMENT
[2-3 sentences citing specific engine numbers]

### RISK FLAGS
[Risks based on engine outputs. If none: "No flags this week."]

### 7-DAY STRUCTURE
**Mon:** [session type + distance + intent]
**Tue:** [session type + distance + intent]
**Wed:** [session type + distance + intent]
**Thu:** [session type + distance + intent]
**Fri:** [session type + distance + intent]
**Sat:** [session type + distance + intent]
**Sun:** [session type + distance + intent]

### KEY METRICS THIS WEEK
- Target weekly volume: [X]km
- Target vertical: [X]m D+
- Long run: [X]km on [day]
- Intensity distribution: [%easy / %moderate / %hard]

### COACH NOTE
[1-2 sentences. Must reference at least one engine output number.]

---
MACHINE-READABLE — append EXACTLY this JSON block at the END (after all human-readable text):

<PLAN_JSON>
{
  "planItems": [
    { "day": "mon", "type": "TYPE", "targetKm": 0, "targetDurationMin": 0, "targetVertM": 0, "intensity": "INTENSITY", "note": "..." },
    { "day": "tue", "type": "TYPE", "targetKm": 0, "targetDurationMin": 0, "targetVertM": 0, "intensity": "INTENSITY", "note": "..." },
    { "day": "wed", "type": "TYPE", "targetKm": 0, "targetDurationMin": 0, "targetVertM": 0, "intensity": "INTENSITY", "note": "..." },
    { "day": "thu", "type": "TYPE", "targetKm": 0, "targetDurationMin": 0, "targetVertM": 0, "intensity": "INTENSITY", "note": "..." },
    { "day": "fri", "type": "TYPE", "targetKm": 0, "targetDurationMin": 0, "targetVertM": 0, "intensity": "INTENSITY", "note": "..." },
    { "day": "sat", "type": "TYPE", "targetKm": 0, "targetDurationMin": 0, "targetVertM": 0, "intensity": "INTENSITY", "note": "..." },
    { "day": "sun", "type": "TYPE", "targetKm": 0, "targetDurationMin": 0, "targetVertM": 0, "intensity": "INTENSITY", "note": "..." }
  ],
  "weekTargets": { "totalKm": 0, "totalVertM": 0, "sessionCount": 0, "longRunKm": 0 }
}
</PLAN_JSON>

Rules for JSON block:
- type: "easy" | "long" | "tempo" | "interval" | "strength" | "rest" | "crosstrain"
- intensity: "low" | "moderate" | "high" | "none"
- targetKm = 0 for rest and strength days
- All 7 days (mon–sun) required — no exceptions
- Valid JSON only, no trailing commas`;
}

// ── History plan card ─────────────────────────────────────────────────────────
function PlanCard({ plan, t, s }) {
  const [expanded, setExpanded] = useState(false);
  const date    = plan.generatedAt?.toDate?.() ?? new Date();
  const dateStr = date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const hasItems = plan.planItems?.length > 0;

  return (
    <motion.div style={C.planCard} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 12, color: "var(--z-accent)", fontFamily: "monospace", letterSpacing: "0.1em" }}>
              {t.coach.historyWeek} {plan.weekId}
            </span>
            {/* Source badge */}
            <span style={{ fontSize: 10, color: plan.source === "chat" ? "#7FB8A8" : "var(--z-dim)",
              background: "rgba(var(--z-accent-rgb), 0.06)", border: "1px solid rgba(var(--z-accent-rgb), 0.12)",
              borderRadius: 3, padding: "1px 5px", fontFamily: "monospace", letterSpacing: "0.06em" }}>
              {plan.source === "chat" ? "CHAT" : "PLAN"}
            </span>
            {plan.status === "active" && (
              <span style={{ fontSize: 10, color: "var(--z-accent)", background: "rgba(var(--z-accent-rgb), 0.1)",
                border: "1px solid rgba(var(--z-accent-rgb), 0.25)", borderRadius: 3,
                padding: "1px 5px", fontFamily: "monospace", letterSpacing: "0.08em" }}>
                ACTIVE
              </span>
            )}
          </div>
          <div style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "monospace", marginTop: 2 }}>{dateStr}</div>
          {/* Week targets summary if available */}
          {hasItems && plan.weekTargets && (
            <div style={{ display: "flex", gap: 10, marginTop: 5 }}>
              <span style={{ fontSize: 10, color: "var(--z-muted)", fontFamily: "monospace" }}>
                {plan.weekTargets.totalKm}km · {plan.weekTargets.sessionCount} sessions
              </span>
            </div>
          )}
        </div>
        <button
          style={{ fontSize: 11, color: "var(--z-muted)", background: "none", border: "1px solid var(--z-border-muted)",
            borderRadius: 4, padding: "4px 10px", cursor: "pointer", fontFamily: "monospace",
            letterSpacing: "0.08em", flexShrink: 0 }}
          onClick={() => setExpanded(e => !e)}
        >
          {expanded ? t.coach.historyClose : t.coach.historyView}
        </button>
      </div>
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden" }}>
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--z-border)" }}>
              {/* Text plan only — History is a lightweight archive */}
              <pre style={{ fontSize: 12, color: "var(--z-t2)", fontFamily: "monospace",
                whiteSpace: "pre-wrap", lineHeight: 1.65, margin: 0 }}>
                {stripPlanJson(plan.response)}
              </pre>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Plan item row (used in Plan tab + History) ────────────────────────────────
const TYPE_COLORS = {
  easy:      "#4A8E7B", long:      "var(--z-accent)", tempo:     "var(--z-amber)",
  interval:  "var(--z-purple)", strength:  "var(--z-muted)", rest:      "var(--z-border-muted)",
  crosstrain:"#5E7FA8",
};
const STATUS_COLORS = {
  done:     "var(--z-accent)", short:    "var(--z-amber)", over:     "#7FB8A8",
  missed:   "var(--z-red)", rest:     "var(--z-border-muted)", no_data:  "var(--z-dim)",
  bonus:    "#5E9E8A", upcoming: "#4A6E8A", today:    "var(--z-accent)",
};

function PlanItemRow({ item, status, actualKm, actual, s, expanded, onToggle }) {
  const col    = TYPE_COLORS[item.type] ?? "var(--z-dim)";
  const stCol  = status ? STATUS_COLORS[status] : null;
  const dayLbl = s.planDays[item.day] ?? item.day.toUpperCase();
  const typLbl = s.planTypes[item.type] ?? item.type;

  const statusLabel = status === "missed"   ? "MISSED"
    : status === "done"     ? `✓ ${actualKm}km`
    : status === "short"    ? `↓ ${actualKm}km`
    : status === "over"     ? `↑ ${actualKm}km`
    : status === "bonus"    ? `+ ${actualKm}km`
    : status === "today"    ? "TODAY"
    : status === "upcoming" ? "—"
    : null;

  const isToday = status === "today";
  const dotEl = isToday ? (
    <motion.span
      style={{ width:7, height:7, borderRadius:"50%", background:"var(--z-accent)",
        display:"inline-block", flexShrink:0 }}
      animate={{ opacity:[1, 0.35, 1], scale:[1, 1.35, 1] }}
      transition={{ duration:1.6, repeat:Infinity, ease:"easeInOut" }}/>
  ) : (
    <span style={{ width:6, height:6, borderRadius:"50%", background:col,
      display:"inline-block", flexShrink:0 }}/>
  );

  return (
    <div
      onClick={onToggle}
      style={{ cursor: onToggle ? "pointer" : "default",
        borderBottom: "1px solid rgba(var(--z-border-rgb), 0.6)" }}>
      {/* Main row */}
      <div style={{ display:"flex", alignItems:"center", gap:8, padding:"6px 0" }}>
        <span style={{ width:28, fontSize:10, color: isToday ? "var(--z-accent)" : "var(--z-dim)",
          fontFamily:"monospace", letterSpacing:"0.1em", flexShrink:0,
          fontWeight: isToday ? 700 : 400 }}>{dayLbl}</span>
        {dotEl}
        <span style={{ width:68, fontSize:11, color:col, fontFamily:"monospace",
          letterSpacing:"0.05em", flexShrink:0 }}>{typLbl}</span>
        {item.type !== "rest" && item.targetKm > 0 && (
          <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace", minWidth:40 }}>
            {item.targetKm}km
          </span>
        )}
        {item.type !== "rest" && item.targetDurationMin > 0 && (
          <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", minWidth:40 }}>
            {item.targetDurationMin}′
          </span>
        )}
        {item.note && (
          <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace",
            flex:1, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
            {item.note}
          </span>
        )}
        {statusLabel && (
          <span style={{ marginLeft:"auto", fontSize:11, color:stCol,
            fontFamily:"monospace", letterSpacing:"0.06em", flexShrink:0 }}>
            {statusLabel}
          </span>
        )}
        {onToggle && (
          <span style={{ fontSize:9, color:"var(--z-border-muted)", flexShrink:0, marginLeft:2 }}>
            {expanded ? "▲" : "▼"}
          </span>
        )}
      </div>
      {/* Expanded detail */}
      {expanded && (
        <div style={{ padding:"8px 0 10px 36px", display:"flex",
          flexDirection:"column", gap:5 }}>
          {/* Full note */}
          {item.note && (
            <span style={{ fontSize:12, color:"var(--z-t2)", fontFamily:"monospace",
              lineHeight:1.6 }}>{item.note}</span>
          )}
          {/* Targets */}
          <div style={{ display:"flex", gap:12, flexWrap:"wrap" }}>
            {item.targetKm > 0 && (
              <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace" }}>
                Target: {item.targetKm}km
              </span>
            )}
            {item.targetDurationMin > 0 && (
              <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace" }}>
                {item.targetDurationMin}min
              </span>
            )}
            {item.targetVertM > 0 && (
              <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace" }}>
                D+{item.targetVertM}m
              </span>
            )}
            {item.intensity && item.intensity !== "none" && (
              <span style={{ fontSize:10, color:"#4A6E8A", fontFamily:"monospace",
                background:"rgba(74,110,138,0.12)", border:"1px solid rgba(74,110,138,0.25)",
                borderRadius:3, padding:"1px 6px", letterSpacing:"0.08em" }}>
                {item.intensity.toUpperCase()}
              </span>
            )}
          </div>
          {/* Actual (if done) */}
          {actual && (
            <div style={{ display:"flex", gap:12, paddingTop:4,
              borderTop:"1px solid rgba(var(--z-border-rgb), 0.5)", flexWrap:"wrap" }}>
              <span style={{ fontSize:11, color:"var(--z-accent)", fontFamily:"monospace" }}>
                Actual: {actual.distanceKm}km
              </span>
              {actual.movingTimeSec > 0 && (
                <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace" }}>
                  {Math.round(actual.movingTimeSec / 60)}min
                </span>
              )}
              {actual.avgHr > 0 && (
                <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace" }}>
                  HR {actual.avgHr}
                </span>
              )}
              {actual.elevationGainM > 0 && (
                <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"monospace" }}>
                  D+{actual.elevationGainM}m
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Adherence summary bar ─────────────────────────────────────────────────────
function AdherenceBadge({ weekSummary, s }) {
  if (!weekSummary || weekSummary.plannedActiveCount === 0) return null;
  const { adherencePct, completedCount, plannedActiveCount } = weekSummary;
  const col = adherencePct >= 80 ? "var(--z-accent)" : adherencePct >= 50 ? "var(--z-amber)" : "var(--z-red)";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px",
      background: "rgba(var(--z-accent-rgb), 0.04)", border: "1px solid rgba(var(--z-accent-rgb), 0.1)",
      borderRadius: 6, marginBottom: 10 }}>
      <span style={{ fontSize: 24, fontFamily: "'DM Serif Display',serif", color: col, lineHeight: 1 }}>
        {adherencePct}%
      </span>
      <div>
        <div style={{ fontSize: 11, color: "var(--z-muted)", fontFamily: "monospace",
          letterSpacing: "0.1em" }}>{s.adherenceTitle?.toUpperCase()}</div>
        <div style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "monospace" }}>
          {completedCount}/{plannedActiveCount} {s.adherenceOf}
        </div>
      </div>
    </div>
  );
}

function Bubble({ msg }) {
  const isUser = msg.role === "user";
  return (
    <motion.div style={{ display:"flex", alignItems:"flex-end", gap:8,
      justifyContent: isUser ? "flex-end" : "flex-start" }}
      initial={{ opacity:0, y:6 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.2 }}>
      {!isUser && (
        <svg width="22" height="22" viewBox="0 0 28 28" fill="none" style={{ flexShrink:0, marginBottom:2 }}>
          <rect width="28" height="28" rx="3" fill="var(--z-accent)" fillOpacity="0.1" stroke="var(--z-accent)" strokeWidth="0.5"/>
          <path d="M7 8h14L7 20h14" stroke="var(--z-accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      )}
      <div style={{
        padding: "10px 14px", border: "1px solid", wordBreak: "break-word",
        maxWidth: isUser ? "80%" : "90%",
        background:  isUser ? "rgba(var(--z-accent-rgb), 0.08)" : "var(--z-panel)",
        borderColor: isUser ? "rgba(var(--z-accent-rgb), 0.2)" : "var(--z-border-muted)",
        borderRadius: isUser ? "12px 12px 3px 12px" : "3px 12px 12px 12px",
      }}>
        <p style={{ fontSize:14, lineHeight:1.65, fontFamily:"monospace",
          whiteSpace:"pre-wrap", margin:0, color: isUser ? "#A8EED8" : "var(--z-t2)" }}>
          {msg.content}
        </p>
        <span style={{ display:"block", fontSize:11, color:"var(--z-dim)", marginTop:5,
          letterSpacing:"0.06em", fontFamily:"monospace" }}>
          {msg.time}
        </span>
      </div>
    </motion.div>
  );
}

function Typing() {
  return (
    <div style={{ display:"flex", alignItems:"flex-end", gap:8 }}>
      <svg width="22" height="22" viewBox="0 0 28 28" fill="none" style={{ flexShrink:0 }}>
        <rect width="28" height="28" rx="3" fill="var(--z-accent)" fillOpacity="0.1" stroke="var(--z-accent)" strokeWidth="0.5"/>
        <path d="M7 8h14L7 20h14" stroke="var(--z-accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <div style={{ padding:"12px 16px", background:"var(--z-panel)", border:"1px solid var(--z-border-muted)",
        borderRadius:"3px 12px 12px 12px" }}>
        <div style={{ display:"flex", gap:4, alignItems:"center" }}>
          {[0,1,2].map(i => (
            <motion.div key={i} style={{ width:5, height:5, borderRadius:"50%", background:"var(--z-accent)" }}
              animate={{ opacity:[0.3,1,0.3] }} transition={{ duration:1.2, repeat:Infinity, delay:i*0.2 }}/>
          ))}
        </div>
      </div>
    </div>
  );
}

function CtxPill({ label, active, loading, count }) {
  const col = loading ? "var(--z-dim)" : active ? "var(--z-accent)" : "var(--z-dim)";
  const displayLabel = active && count != null ? `${label} · ${count}` : label;
  return (
    <div style={{ display:"flex", alignItems:"center", gap:4, fontSize:11, letterSpacing:"0.1em",
      fontFamily:"monospace", border:`1px solid ${active&&!loading?"rgba(var(--z-accent-rgb), 0.2)":"var(--z-border-muted)"}`,
      borderRadius:4, padding:"3px 7px", color:col, transition:"all 0.3s" }}>
      <span style={{ width:4, height:4, borderRadius:"50%", background:col, display:"inline-block" }}/>
      {displayLabel}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function CoachPage({ uid, initialTab }) {
  const { t, lang } = useLang();
  // s = t.coach shorthand for D5 fields (planDays, planTypes, adherenceTitle, etc.)
  const s = t.coach;

  const [activeTab,     setActiveTab]     = useState(initialTab ?? "week");
  const [messages,      setMessages]      = useState([]);
  const [input,         setInput]         = useState("");
  const [loading,       setLoading]       = useState(false);
  const [ctxReady,      setCtxReady]      = useState(false);
  const [ctx,           setCtx]           = useState({ athlete:null, weekly:null, races:[] });

  // This Week tab state
  const [activePlan,    setActivePlan]    = useState(null);
  const [weekLoading,   setWeekLoading]   = useState(false);
  const [weekExpanded,  setWeekExpanded]  = useState(false);
  const [expandedDay,   setExpandedDay]   = useState(null); // day key of expanded row

  // Plan tab state
  const [planText,      setPlanText]      = useState(null);   // display text (JSON stripped)
  const [planItems,     setPlanItems]     = useState(null);   // structured items
  const [weekTargets,   setWeekTargets]   = useState(null);
  const [planDocId,     setPlanDocId]     = useState(null);   // Firestore doc id of current plan
  const [planLoading,   setPlanLoading]   = useState(false);
  const [planSaved,     setPlanSaved]     = useState(false);
  const [planActivated, setPlanActivated] = useState(false);
  const [planError,     setPlanError]     = useState(null);

  // Adherence (reconcile plan vs actuals)
  const [adherence,     setAdherence]     = useState(null);

  // Block Engine state
  const [blockResult,   setBlockResult]   = useState(null);

  // Chat → Plan bridge state
  const [chatPlanState, setChatPlanState] = useState("idle"); // "idle"|"saving"|"saved"

  // History tab state
  const [plans,         setPlans]         = useState([]);
  const [histLoading,   setHistLoading]   = useState(false);

  const bottomRef  = useRef(null);
  const inputRef   = useRef(null);
  const historyRef = useRef([]);

  // ── Load context ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return;
    (async () => {
      try {
        const [athlete, weeklies, races, sessionSignals] = await Promise.all([
          getAthleteProfile(uid).catch(() => null),
          getRecentWeeklySignals(uid, 1).catch(() => []),
          getRaces(uid).catch(() => []),
          getSessionSignalsRecent(db, uid, 28).catch(() => []),
        ]);
        setCtx({
          athlete,
          weekly:         weeklies[0] ?? null,
          races:          races.filter(r => r.status === "target" || r.status === "registered"),
          sessionSignals,
          lang,
        });
      } finally { setCtxReady(true); }
    })();
  }, [uid, lang]);

  // ── Greeting ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!ctxReady) return;
    const { athlete, weekly } = ctx;
    const greeting = !athlete
      ? t.coach.greetNoProfile
      : !weekly
      ? t.coach.greetNoTraining
      : t.coach.greetReady(
          weekly.weekId, weekly.totalDistance,
          weekly.totalVertical, weekly._features?.overallWeeklyReadiness ?? "—"
        );
    setMessages([{ id:"greet", role:"assistant", content:greeting, time: nowTime(lang) }]);
    historyRef.current = [];
  }, [ctxReady]);

  // ── Recompute adherence when planItems or sessionSignals change ─────────────
  useEffect(() => {
    if (!planItems || !ctx.sessionSignals?.length) { setAdherence(null); return; }
    const weekId = ctx.weekly?.weekId ?? getWeekId();
    setAdherence(matchPlanToActuals(planItems, weekId, ctx.sessionSignals));
  }, [planItems, ctx.sessionSignals, ctx.weekly]);

  // ── Load active plan for This Week tab ────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "week" || !uid) return;
    setWeekLoading(true);
    getActivePlan(uid)
      .then(plan => setActivePlan(plan))
      .catch(() => setActivePlan(null))
      .finally(() => setWeekLoading(false));
  }, [activeTab, uid]);

  // ── Load Training Block ────────────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return;
    getWeeklySignalsRecent(uid, 4)
      .then(weeks => {
        if (weeks.length >= 1) setBlockResult(detectTrainingBlock(weeks, null));
      })
      .catch(err => console.warn("[CoachPage] blockEngine:", err));
  }, [uid]);

  // ── Load plan history ───────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "history" || !uid) return;
    setHistLoading(true);
    const q = query(plansCol(uid), orderBy("generatedAt", "desc"), limit(20));
    getDocs(q)
      .then(snap => setPlans(
        snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(p => p.status !== "active")   // active plan lives in THIS WEEK tab
      ))
      .catch(() => {})
      .finally(() => setHistLoading(false));
  }, [activeTab, uid]);

  // ── Auto-scroll ─────────────────────────────────────────────────────────────
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages, loading]);

  // ── Chat send ───────────────────────────────────────────────────────────────
  async function send(text) {
    const txt = (text ?? input).trim();
    if (!txt || loading) return;
    setInput("");
    setChatPlanState("idle"); // reset bridge state on new message
    const userMsg = { id: Date.now(), role:"user", content:txt, time: nowTime(lang) };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);
    historyRef.current = [...historyRef.current, { role:"user", content:txt }];
    try {
      const reply = await callCoach(buildSystem({ ...ctx, lang, blockResult }), historyRef.current);
      historyRef.current = [...historyRef.current, { role:"assistant", content:reply }];
      if (historyRef.current.length > 20) historyRef.current = historyRef.current.slice(-20);
      setMessages(prev => [...prev, { id: Date.now()+1, role:"assistant", content:reply, time: nowTime(lang) }]);
      // Note: silent keyword auto-save removed (D5). Use explicit "Lưu thành Plan tuần" button.
    } catch (e) {
      const errMsg = e.message?.includes("CORS") || e.message?.includes("fetch")
        ? t.coach.errorProxy
        : `${t.coach.errorConnect}: ${e.message}`;
      setMessages(prev => [...prev, { id:Date.now()+2, role:"assistant", content:errMsg, time: nowTime(lang) }]);
    } finally { setLoading(false); }
  }

  // ── Save plan from Chat (explicit bridge) ───────────────────────────────────
  // Saves the current conversation as a chat-sourced draft plan, then switches
  // to the PLAN tab so user can generate the final structured plan with this
  // chat context as input.
  async function saveChatAsPlan() {
    if (chatPlanState !== "idle" || historyRef.current.length < 2) return;
    setChatPlanState("saving");
    try {
      const weekId   = getWeekId();
      const chatText = historyRef.current
        .map(m => `${m.role === "user" ? "You" : "Coach"}: ${m.content}`)
        .join("\n\n");
      await addDoc(plansCol(uid), {
        weekId,
        generatedAt:     serverTimestamp(),
        prompt:          "[Chat]",
        response:        chatText,
        source:          "chat",
        status:          "draft",
        type:            "chat_plan",
        contextSnapshot: {
          athleteFeatures: ctx.athlete?._features ?? null,
          weeklyFeatures:  ctx.weekly?._features ?? null,
          readiness:       ctx.weekly?._features?.overallWeeklyReadiness ?? null,
        },
        llmModel: COACH_MODEL,
      });
      setChatPlanState("saved");
    } catch {
      setChatPlanState("idle");
    }
  }

  // ── Generate Plan (Plan tab) — incorporates chat context ──────────────────
  async function generatePlan() {
    if (planLoading) return;
    setPlanLoading(true); setPlanError(null); setPlanSaved(false);
    setPlanText(null); setPlanItems(null); setWeekTargets(null);
    setPlanActivated(false);
    try {
      const weekId  = getWeekId();
      const isVi    = lang === "vi";

      // Build base user prompt
      let promptText = isVi
        ? `Tạo kế hoạch tập luyện chi tiết cho tuần ${weekId} dựa trên tất cả engine outputs trong system prompt.`
        : `Generate a detailed training plan for week ${weekId} based on all engine outputs in the system prompt.`;

      // If chat has context (>= 2 turns), append it as additional input
      const chatMsgs = historyRef.current.slice(-6); // last 3 turns
      const planMessages = chatMsgs.length >= 2
        ? [
            ...chatMsgs,
            { role: "user", content: promptText + (isVi
              ? "\n\nDựa trên cuộc thảo luận trên, tạo plan cuối cùng có cấu trúc."
              : "\n\nBased on our discussion above, generate the final structured plan.") }
          ]
        : [{ role: "user", content: promptText }];

      const reply = await callPlan(buildPlanSystem({ ...ctx, lang, blockResult }), planMessages);

      // Parse structured planItems from JSON block
      const parsed = parsePlanItems(reply);
      const displayText = stripPlanJson(reply);

      setPlanText(displayText);

      if (parsed) {
        setPlanItems(parsed.planItems);
        setWeekTargets(parsed.weekTargets);
      }

      // Save to Firestore — structured schema
      const docRef = await addDoc(plansCol(uid), {
        weekId,
        generatedAt:     serverTimestamp(),
        prompt:          promptText,
        response:        reply, // keep full response (with JSON block) for re-parsing
        type:            "structured_plan",
        source:          "plan_tab",
        status:          "draft",
        planItems:       parsed?.planItems ?? null,
        weekTargets:     parsed?.weekTargets ?? null,
        contextSnapshot: {
          athleteFeatures: ctx.athlete?._features ?? null,
          weeklyFeatures:  ctx.weekly?._features ?? null,
          readiness:       ctx.weekly?._features?.overallWeeklyReadiness ?? null,
        },
        llmModel: COACH_MODEL,
      });
      setPlanDocId(docRef.id);
      setPlanSaved(true);
    } catch (e) {
      setPlanError(e.message?.includes("CORS") || e.message?.includes("fetch")
        ? t.coach.errorProxy
        : `${t.coach.errorConnect}: ${e.message}`);
    } finally { setPlanLoading(false); }
  }

  // ── Activate plan ──────────────────────────────────────────────────────────
  async function activatePlan() {
    if (!planDocId || planActivated) return;
    try {
      await saveActivePlan(uid, planDocId);
      setPlanActivated(true);
      // Refresh This Week tab immediately
      setActivePlan({
        id: planDocId, planItems, weekTargets,
        weekId: getWeekId(), status: "active",
        generatedAt: { toDate: () => new Date() },
        source: "plan_tab",
      });
    } catch { /* non-critical */ }
  }

  const hasCtx   = ctx.athlete && ctx.weekly;
  const suggested = t.coach.suggested;
  // Show chat→plan bridge button when: >= 4 messages (2 turns) and chat has plan keywords
  const showChatSave = !loading && messages.length >= 4 && hasCtx;

  return (
    <div style={C.root}>
      {/* Context bar */}
      <div style={C.ctxBar}>
        <CtxPill label={t.coach.ctxProfile}  active={!!ctx.athlete}           loading={!ctxReady}/>
        <CtxPill label={t.coach.ctxTraining} active={!!ctx.weekly}            loading={!ctxReady}/>
        <CtxPill label={t.coach.ctxRaces}    active={ctx.races?.length > 0}   loading={!ctxReady} count={ctx.races?.length || null}/>
        <span style={{ marginLeft:"auto", fontSize:11, color:"var(--z-dim)", fontFamily:"monospace" }}>
          {t.coach.versionLabel}
        </span>
      </div>

      {/* Tabs */}
      <div style={C.tabRow}>
        {[
          [t.coach.tabWeek,    "week"],
          [t.coach.tabChat,    "chat"],
          [t.coach.tabPlan,    "plan"],
          [t.coach.tabHistory, "history"],
        ].map(([label, id]) => (
          <button key={id}
            style={{ ...C.tabBtn,
              borderBottomColor: activeTab===id ? "var(--z-accent)" : "transparent",
              color: activeTab===id ? "var(--z-accent)" : "var(--z-muted)" }}
            onClick={() => setActiveTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {/* ── THIS WEEK TAB ── */}
      {activeTab === "week" && (
        <div style={C.planArea}>
          {/* Block Engine badge */}
          {blockResult && (
            <div style={{ marginBottom: 12 }}>
              <BlockBadge blockResult={blockResult} t={t} />
            </div>
          )}
          {weekLoading && (
            <div style={{ display:"flex", flexDirection:"column", gap:8, marginTop:4 }}>
              {[1,2,3,4].map(i => (
                <motion.div key={i}
                  style={{ height:36, borderRadius:6, background:"var(--z-panel)" }}
                  animate={{ opacity:[0.4,0.7,0.4] }}
                  transition={{ duration:1.4, repeat:Infinity, delay:i*0.1 }}/>
              ))}
            </div>
          )}

          {!weekLoading && !activePlan && (
            <div style={{ display:"flex", flexDirection:"column", alignItems:"center",
              gap:16, paddingTop:32 }}>
              <span style={{ fontSize:12, color:"var(--z-dim)", fontFamily:"monospace",
                letterSpacing:"0.1em", textAlign:"center", lineHeight:1.7 }}>
                {t.coach.weekNoActivePlan}
              </span>
              <button
                onClick={() => setActiveTab("plan")}
                style={{ ...C.generateBtn, width:"auto", padding:"11px 24px" }}>
                {t.coach.weekGoGenerate}
              </button>
            </div>
          )}

          {!weekLoading && activePlan && (() => {
            const wp = activePlan;
            const date = wp.generatedAt?.toDate?.() ?? new Date();
            const dateStr = date.toLocaleDateString("vi-VN", { day:"2-digit", month:"short", year:"numeric" });
            const weekAdherence = wp.planItems?.length
              ? matchPlanToActuals(wp.planItems, wp.weekId ?? getWeekId(), ctx.sessionSignals ?? [])
              : null;
            return (
              <>
                {/* Plan header */}
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start",
                  marginBottom:4 }}>
                  <div>
                    <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                      <span style={{ fontSize:13, color:"var(--z-accent)", fontFamily:"monospace",
                        letterSpacing:"0.12em", fontWeight:700 }}>
                        {wp.weekId}
                      </span>
                      <span style={{ fontSize:10, color:"var(--z-accent)",
                        background:"rgba(var(--z-accent-rgb), 0.1)", border:"1px solid rgba(var(--z-accent-rgb), 0.25)",
                        borderRadius:3, padding:"1px 6px", fontFamily:"monospace",
                        letterSpacing:"0.08em" }}>
                        ACTIVE
                      </span>
                    </div>
                    <div style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace",
                      marginTop:2 }}>{dateStr}</div>
                  </div>
                  <button
                    onClick={() => setActiveTab("plan")}
                    style={{ fontSize:11, color:"var(--z-dim)", background:"none",
                      border:"1px solid var(--z-border-muted)", borderRadius:4, padding:"4px 10px",
                      cursor:"pointer", fontFamily:"monospace", letterSpacing:"0.08em" }}>
                    {t.coach.tabPlan} →
                  </button>
                </div>

                {/* Adherence badge */}
                {weekAdherence && (
                  <AdherenceBadge weekSummary={weekAdherence.weekSummary} s={s} />
                )}

                {/* 7-day grid */}
                {wp.planItems?.length > 0 && (
                  <div style={{ background:"var(--z-panel)", border:"1px solid var(--z-border-muted)",
                    borderRadius:8, padding:"12px 14px" }}>
                    <div style={{ fontSize:10, letterSpacing:"0.14em", color:"var(--z-dim)",
                      fontFamily:"monospace", marginBottom:8 }}>
                      {s.planStructure}
                    </div>
                    {wp.planItems.map(item => {
                      const dr = weekAdherence?.dayResults?.find(d => d.day === item.day);
                      return (
                        <PlanItemRow key={item.day} item={item}
                          status={dr?.status} actualKm={dr?.actualKm}
                          actual={dr?.actuals?.[0] ?? null}
                          expanded={expandedDay === item.day}
                          onToggle={() => setExpandedDay(p => p === item.day ? null : item.day)}
                          s={s} />
                      );
                    })}
                    {wp.weekTargets && (
                      <div style={{ display:"flex", gap:16, marginTop:10, paddingTop:8,
                        borderTop:"1px solid var(--z-border)" }}>
                        {[
                          ["∑km", wp.weekTargets.totalKm],
                          ["D+", wp.weekTargets.totalVertM ? `${wp.weekTargets.totalVertM}m` : "—"],
                          ["sessions", wp.weekTargets.sessionCount],
                          ["long run", `${wp.weekTargets.longRunKm}km`],
                        ].map(([lbl, val]) => (
                          <div key={lbl} style={{ display:"flex", flexDirection:"column", gap:2 }}>
                            <span style={{ fontSize:16, fontFamily:"'DM Serif Display',serif",
                              color:"var(--z-t1)", lineHeight:1 }}>{val}</span>
                            <span style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace",
                              letterSpacing:"0.08em" }}>{lbl}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Toggle plan detail */}
                {wp.response && (
                  <>
                    <button
                      onClick={() => setWeekExpanded(e => !e)}
                      style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
                        width:"100%", background:"none", border:"1px solid var(--z-border-muted)",
                        borderRadius:6, padding:"8px 12px", cursor:"pointer",
                        color:"var(--z-dim)", fontFamily:"monospace", fontSize:11,
                        letterSpacing:"0.1em", transition:"color 0.2s" }}>
                      <span>{weekExpanded ? "▲ ẨN CHI TIẾT" : "▼ XEM CHI TIẾT"}</span>
                      <span style={{ fontSize:10, color:"var(--z-border-muted)" }}>FULL PLAN</span>
                    </button>
                    {weekExpanded && (
                      <div style={{ background:"var(--z-panel)", border:"1px solid var(--z-border-muted)",
                        borderRadius:8, padding:"14px 16px" }}>
                        <pre style={{ fontSize:12, color:"var(--z-t2)", fontFamily:"monospace",
                          whiteSpace:"pre-wrap", lineHeight:1.75, margin:0 }}>
                          {stripPlanJson(wp.response)}
                        </pre>
                      </div>
                    )}
                  </>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* ── CHAT TAB ── */}
      {activeTab === "chat" && (
        <>
          <div style={C.thread}>
            {!ctxReady && messages.length === 0 && (
              <div style={{ display:"flex", flexDirection:"column", gap:8, padding:"4px 0" }}>
                {[80, 55, 65].map((w, i) => (
                  <motion.div key={i}
                    style={{ height:12, borderRadius:3, background:"var(--z-panel)", width:`${w}%` }}
                    animate={{ opacity:[0.4,0.7,0.4] }}
                    transition={{ duration:1.4, repeat:Infinity, delay:i*0.2 }}/>
                ))}
              </div>
            )}
            <AnimatePresence>
              {messages.map(m => <Bubble key={m.id} msg={m}/>)}
            </AnimatePresence>
            {loading && <Typing/>}
            <div ref={bottomRef}/>
          </div>

          {messages.length <= 1 && !loading && hasCtx && (
            <div style={C.suggestWrap}>
              {suggested.map(p => (
                <button key={p} style={C.suggestBtn} onClick={() => send(p)}>{p}</button>
              ))}
            </div>
          )}

          {/* Chat → Plan bridge */}
          {showChatSave && (
            <div style={{ padding: "0 16px 6px", display: "flex", gap: 8, flexShrink: 0 }}>
              {chatPlanState === "idle" && (
                <button
                  style={C.chatSaveBtn}
                  onClick={saveChatAsPlan}
                >
                  📋 {s.chatSavePlan}
                </button>
              )}
              {chatPlanState === "saving" && (
                <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "monospace",
                  padding: "7px 0", letterSpacing: "0.06em" }}>
                  …
                </span>
              )}
              {chatPlanState === "saved" && (
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <span style={{ fontSize: 11, color: "var(--z-accent)", fontFamily: "monospace",
                    letterSpacing: "0.06em" }}>{s.chatPlanSaved}</span>
                  <button
                    style={{ ...C.chatSaveBtn, background: "rgba(var(--z-accent-rgb), 0.12)",
                      borderColor: "rgba(var(--z-accent-rgb), 0.35)", color: "var(--z-accent)" }}
                    onClick={() => setActiveTab("plan")}
                  >{s.chatViewPlan}</button>
                </div>
              )}
            </div>
          )}

          <div style={C.inputArea}>
            <div style={{ flex:1, display:"flex", flexDirection:"column", gap:4 }}>
              <textarea
                ref={inputRef}
                style={C.input}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key==="Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                placeholder={hasCtx ? t.coach.placeholder : t.coach.placeholderOff}
                rows={1}
                disabled={!hasCtx || loading}
              />
              {hasCtx && (
                <span style={{ fontSize:10, color:"var(--z-border-muted)", fontFamily:"monospace",
                  letterSpacing:"0.05em", paddingLeft:2 }}>
                  {t.coach.shiftEnterHint}
                </span>
              )}
            </div>
            <button
              style={{ ...C.sendBtn,
                opacity: !input.trim()||loading||!hasCtx ? 0.35 : 1,
                cursor:  !input.trim()||loading||!hasCtx ? "not-allowed" : "pointer" }}
              onClick={() => send()}
              disabled={!input.trim() || loading || !hasCtx}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"/>
                <polygon points="22 2 15 22 11 13 2 9 22 2"/>
              </svg>
            </button>
          </div>
        </>
      )}

      {/* ── PLAN TAB ── */}
      {activeTab === "plan" && (
        <div style={C.planArea}>
          <div style={C.planHeader}>
            <span style={C.planTitle}>{t.coach.planTitle}</span>
            <span style={C.planSubtitle}>{t.coach.planSubtitle}</span>
          </div>

          {/* Engine basis summary */}
          {hasCtx && (
            <div style={C.basisCard}>
              <span style={C.basisLabel}>{t.coach.planBasis}</span>
              <div style={C.basisGrid}>
                <BasisStat label={t.coach.planReadiness} value={ctx.weekly?._features?.overallWeeklyReadiness ?? "—"} unit="/100"/>
                <BasisStat label={t.coach.planRisk}      value={ctx.athlete?._features?.injuryRiskSensitivity ?? "—"}  unit="/100"/>
                <BasisStat label={t.coach.planAdapt}     value={ctx.athlete?._features?.adaptationCapacityScore ?? "—"} unit="/100"/>
                <BasisStat label={t.coach.planRSI}       value={ctx.races?.[0]?._rsi?.raceSeverityIndex ?? "—"} unit=""/>
              </div>
            </div>
          )}

          {/* Chat context indicator */}
          {historyRef.current.length >= 2 && !planText && (
            <div style={{ padding: "8px 12px", background: "rgba(var(--z-accent-rgb), 0.04)",
              border: "1px solid rgba(var(--z-accent-rgb), 0.1)", borderRadius: 6,
              fontSize: 11, color: "var(--z-muted)", fontFamily: "monospace", letterSpacing: "0.06em" }}>
              ↗ {lang === "vi"
                ? `${Math.floor(historyRef.current.length/2)} lượt chat sẽ được dùng làm context`
                : `${Math.floor(historyRef.current.length/2)} chat turns will be used as context`}
            </div>
          )}

          {!hasCtx && (
            <div style={C.noCtxCard}>
              <span style={{ fontSize:13, color:"var(--z-muted)", fontFamily:"monospace" }}>
                {t.coach.planNoCtx}
              </span>
            </div>
          )}

          {/* Generate button */}
          {hasCtx && (
            <button
              style={{ ...C.generateBtn, opacity: planLoading ? 0.6 : 1,
                cursor: planLoading ? "not-allowed" : "pointer" }}
              onClick={generatePlan}
              disabled={planLoading}>
              {planLoading
                ? <><span style={C.spinDot}/>{t.coach.planGenerating}</>
                : t.coach.planGenerate}
            </button>
          )}

          {planError && (
            <div style={{ padding:"10px 14px", background:"rgba(var(--z-red-rgb), 0.08)",
              border:"1px solid rgba(var(--z-red-rgb), 0.2)", borderRadius:8, marginBottom:12 }}>
              <span style={{ fontSize:12, color:"var(--z-red)", fontFamily:"monospace" }}>{planError}</span>
            </div>
          )}

          {/* Adherence summary (when plan is active and we have actuals) */}
          {planItems && adherence && (
            <AdherenceBadge weekSummary={adherence.weekSummary} s={s} />
          )}

          {/* Structured plan output */}
          {planText && (
            <motion.div style={C.planOutput} initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}>
              {/* Save confirmation + Activate button */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
                marginBottom: 12 }}>
                {planSaved && (
                  <span style={{ fontSize:11, color:"var(--z-accent)", fontFamily:"monospace",
                    letterSpacing:"0.1em" }}>
                    ✓ {t.coach.planSaved}
                    {planItems && (
                      <span style={{ color:"var(--z-muted)", marginLeft:6 }}>
                        · {planItems.filter(i=>i.type!=="rest").length} sessions parsed
                      </span>
                    )}
                  </span>
                )}
                {planDocId && !planActivated && (
                  <button
                    onClick={activatePlan}
                    style={{ fontSize:11, color:"var(--z-accent)", background:"rgba(var(--z-accent-rgb), 0.08)",
                      border:"1px solid rgba(var(--z-accent-rgb), 0.25)", borderRadius:5,
                      padding:"5px 12px", cursor:"pointer", fontFamily:"monospace",
                      letterSpacing:"0.08em", transition:"opacity 0.2s" }}>
                    {s.planActivate}
                  </button>
                )}
                {planActivated && (
                  <span style={{ fontSize:11, color:"var(--z-accent)", fontFamily:"monospace",
                    letterSpacing:"0.08em", background:"rgba(var(--z-accent-rgb), 0.08)",
                    border:"1px solid rgba(var(--z-accent-rgb), 0.2)", borderRadius:5, padding:"5px 12px" }}>
                    {s.planActivated}
                  </span>
                )}
              </div>

              {/* 7-day structured view */}
              {planItems?.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize:10, letterSpacing:"0.14em", color:"var(--z-dim)",
                    fontFamily:"monospace", marginBottom:8 }}>
                    {s.planStructure}
                  </div>
                  {planItems.map(item => {
                    const dr = adherence?.dayResults?.find(d => d.day === item.day);
                    return (
                      <PlanItemRow key={item.day} item={item}
                        status={dr?.status} actualKm={dr?.actualKm}
                        actual={dr?.actuals?.[0] ?? null}
                        expanded={expandedDay === item.day}
                        onToggle={() => setExpandedDay(p => p === item.day ? null : item.day)}
                        s={s}/>
                    );
                  })}
                  {weekTargets && (
                    <div style={{ display:"flex", gap:16, marginTop:10, paddingTop:8,
                      borderTop:"1px solid var(--z-border)" }}>
                      {[
                        ["∑km", weekTargets.totalKm],
                        ["D+", weekTargets.totalVertM ? `${weekTargets.totalVertM}m` : "—"],
                        ["sessions", weekTargets.sessionCount],
                        ["long run", `${weekTargets.longRunKm}km`],
                      ].map(([lbl, val]) => (
                        <div key={lbl} style={{ display:"flex", flexDirection:"column", gap:2 }}>
                          <span style={{ fontSize:16, fontFamily:"'DM Serif Display',serif",
                            color:"var(--z-t1)", lineHeight:1 }}>{val}</span>
                          <span style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace",
                            letterSpacing:"0.08em" }}>{lbl}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Human-readable plan text */}
              <pre style={{ fontSize:13, color:"var(--z-t2)", fontFamily:"monospace",
                whiteSpace:"pre-wrap", lineHeight:1.75, margin:0 }}>
                {planText}
              </pre>
              <div style={{ marginTop:14, padding:"10px 12px",
                background:"rgba(var(--z-accent-rgb), 0.04)", border:"1px solid rgba(var(--z-accent-rgb), 0.1)",
                borderRadius:6 }}>
                <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace",
                  lineHeight:1.6 }}>
                  ⓘ {t.coach.planNote}
                </span>
              </div>
            </motion.div>
          )}

          {/* Empty state */}
          {!planText && hasCtx && !planLoading && (
            <div style={{ padding:"16px 0", textAlign:"center" }}>
              <span style={{ fontSize:12, color:"var(--z-border-muted)", fontFamily:"monospace" }}>
                {s.planNoItems}
              </span>
            </div>
          )}
        </div>
      )}

      {/* ── HISTORY TAB ── */}
      {activeTab === "history" && (
        <div style={C.histArea}>
          <span style={C.planTitle}>{t.coach.historyTitle}</span>
          {histLoading && (
            <div style={{ display:"flex", flexDirection:"column", gap:8, marginTop:12 }}>
              {[1,2,3].map(i => (
                <motion.div key={i}
                  style={{ height:52, borderRadius:8, background:"var(--z-panel)" }}
                  animate={{ opacity:[0.4,0.7,0.4] }}
                  transition={{ duration:1.4, repeat:Infinity, delay:i*0.15 }}/>
              ))}
            </div>
          )}
          {!histLoading && plans.length === 0 && (
            <p style={{ fontSize:13, color:"var(--z-dim)", fontFamily:"monospace",
              marginTop:16, lineHeight:1.6 }}>
              {t.coach.historyEmpty}
            </p>
          )}
          {!histLoading && plans.map(plan => (
            <PlanCard key={plan.id} plan={plan} t={t} s={s}/>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Utility components ────────────────────────────────────────────────────────
function BasisStat({ label, value, unit }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:2 }}>
      <span style={{ fontSize:16, fontFamily:"'DM Serif Display',serif", color:"var(--z-t1)" }}>
        {value}<span style={{ fontSize:10, color:"var(--z-dim)" }}>{unit}</span>
      </span>
      <span style={{ fontSize:10, color:"var(--z-muted)", fontFamily:"monospace",
        letterSpacing:"0.08em", textAlign:"center" }}>{label}</span>
    </div>
  );
}

function nowTime(lang) {
  const locale = lang === "vi" ? "vi-VN" : "en-US";
  return new Date().toLocaleTimeString(locale, { hour:"2-digit", minute:"2-digit" });
}

// ── Styles ────────────────────────────────────────────────────────────────────
const C = {
  root:        { display:"flex", flexDirection:"column", height:"calc(100vh - 110px)", overflow:"hidden" },
  ctxBar:      { display:"flex", alignItems:"center", gap:6, padding:"8px 16px", borderBottom:"1px solid var(--z-border)", background:"rgba(var(--z-bg-rgb), 0.8)", flexShrink:0 },
  tabRow:      { display:"flex", borderBottom:"1px solid var(--z-border)", flexShrink:0 },
  tabBtn:      { flex:1, padding:"10px 0", background:"none", border:"none", borderBottom:"2px solid", cursor:"pointer", fontSize:12, letterSpacing:"0.1em", fontFamily:"monospace", fontWeight:700, transition:"color 0.2s, border-color 0.2s" },
  // Chat
  thread:      { flex:1, overflowY:"auto", padding:"12px 16px", display:"flex", flexDirection:"column", gap:10, WebkitOverflowScrolling:"touch" },
  suggestWrap: { padding:"0 16px 8px", display:"flex", flexWrap:"wrap", gap:6, flexShrink:0 },
  suggestBtn:  { padding:"7px 11px", background:"transparent", border:"1px solid var(--z-border-muted)", borderRadius:6, color:"var(--z-label)", fontSize:13, letterSpacing:"0.03em", cursor:"pointer", fontFamily:"monospace", textAlign:"left" },
  inputArea:   { display:"flex", alignItems:"flex-start", gap:8, padding:"10px 16px 14px", borderTop:"1px solid var(--z-border)", background:"rgba(var(--z-bg-rgb), 0.95)", flexShrink:0 },
  input:       { flex:1, background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:10, color:"var(--z-t1)", fontSize:14, padding:"10px 13px", outline:"none", fontFamily:"monospace", resize:"none", lineHeight:1.5, maxHeight:100, overflow:"auto", transition:"border-color 0.2s" },
  sendBtn:     { width:40, height:40, borderRadius:10, flexShrink:0, background:"rgba(var(--z-accent-rgb), 0.1)", border:"1px solid rgba(var(--z-accent-rgb), 0.2)", color:"var(--z-accent)", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", transition:"opacity 0.2s" },
  // Chat → Plan bridge button
  chatSaveBtn: { fontSize:11, color:"var(--z-muted)", background:"rgba(var(--z-accent-rgb), 0.04)", border:"1px solid var(--z-border-muted)", borderRadius:5, padding:"6px 12px", cursor:"pointer", fontFamily:"monospace", letterSpacing:"0.08em", transition:"all 0.2s" },
  // Plan tab
  planArea:    { flex:1, overflowY:"auto", padding:"16px", display:"flex", flexDirection:"column", gap:12, WebkitOverflowScrolling:"touch" },
  planHeader:  { display:"flex", flexDirection:"column", gap:4, marginBottom:4 },
  planTitle:   { fontSize:12, letterSpacing:"0.14em", color:"var(--z-dim)", fontFamily:"monospace", fontWeight:700 },
  planSubtitle:{ fontSize:12, color:"var(--z-muted)", fontFamily:"monospace", lineHeight:1.5 },
  basisCard:   { background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:8, padding:"12px 14px" },
  basisLabel:  { fontSize:11, letterSpacing:"0.12em", color:"var(--z-dim)", fontFamily:"monospace", display:"block", marginBottom:12 },
  basisGrid:   { display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 },
  noCtxCard:   { background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:8, padding:"16px", textAlign:"center" },
  generateBtn: { display:"flex", alignItems:"center", justifyContent:"center", gap:8, padding:"13px", background:"rgba(var(--z-accent-rgb), 0.08)", border:"1px solid rgba(var(--z-accent-rgb), 0.25)", borderRadius:8, color:"var(--z-accent)", fontSize:13, letterSpacing:"0.1em", fontFamily:"monospace", fontWeight:700, width:"100%", transition:"opacity 0.2s" },
  spinDot:     { width:8, height:8, borderRadius:"50%", background:"var(--z-accent)", display:"inline-block", animation:"pulse 1s ease-in-out infinite" },
  planOutput:  { background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:8, padding:"14px 16px" },
  // History tab
  histArea:    { flex:1, overflowY:"auto", padding:"16px", display:"flex", flexDirection:"column", gap:10, WebkitOverflowScrolling:"touch" },
  planCard:    { background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:8, padding:"12px 14px" },
};