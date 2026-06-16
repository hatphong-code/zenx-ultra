import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { collection, addDoc, getDocs, query, orderBy, limit, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useLang } from "../lib/i18n/index.jsx";
import { getAthleteProfile } from "../lib/db/profileDb";
import { getRecentWeeklySignals, saveActivePlan, deleteCoachPlan, getActivePlan, getPlansForWeek, getWeeklySignalsRecent } from "../lib/db/trainingDb";
import { detectTrainingBlock } from "../lib/engines/blockEngine";
import BlockBadge from "../components/ui/BlockBadge";
import { getSessionSignalsRecent } from "../lib/db/integrationDb";
import { buildSessionContext } from "../lib/integrations/activityTransform";
import { getRaces } from "../lib/db/userRaceDb";
import { getWeekId } from "../lib/utils";
import { parsePlanItems, stripPlanJson, matchPlanToActuals, buildWeeklyPlanBlueprint, isPlanFinalWorkoutCompleted } from "../lib/engines/planEngine";

/* ============================================================================
 * CoachPage — VISUAL PORT of the design prototype (ZenX Ultra Home.html · Coach).
 * Presentation rebuilt to the prototype's card system on theme tokens
 * (var(--z-*)); ALL data wiring, Cloud Functions, prompts, adherence and i18n
 * keys are preserved 1:1 from production.
 * ========================================================================== */

const plansCol   = (uid) => collection(db, `users/${uid}/coachPlans`);
const COACH_CHAT_MODEL = "claude-sonnet-4-5";
const COACH_PLAN_MODEL = "claude-haiku-4-5";
const COACH_URL   = "https://asia-southeast1-zenx-ultra.cloudfunctions.net/askCoach";
const PLAN_URL    = "https://asia-southeast1-zenx-ultra.cloudfunctions.net/generatePlan";

// small inline tint helper (token name + alpha) — replaces hand-mixed hex
const tint = (tok, a) => `rgba(var(--z-${tok}-rgb), ${a})`;

function errorMessage(err, fallback = "Request failed.") {
  if (!err) return fallback;
  if (typeof err === "string") return err;
  if (typeof err.message === "string") return err.message;
  if (typeof err.error?.message === "string") return err.error.message;
  try { return JSON.stringify(err); } catch { return fallback; }
}

function weekSummaryText(weekly) {
  if (!weekly) return "No weekly signal available.";
  return `- Volume: ${weekly.totalDistance ?? weekly.weeklyKm ?? "N/A"}km / ${weekly.totalVertical ?? weekly.verticalGain ?? "N/A"}m vert
- Longest run: ${weekly.longestRunKm ?? "N/A"}km · Sessions: ${weekly.sessionCount ?? "N/A"}
- Back-to-back: ${weekly.hadBackToBack ?? "N/A"} · Night: ${weekly.hadNightRun ?? "N/A"} · Strength: ${weekly.hadStrengthSession ?? "N/A"}
- Sleep avg: ${weekly.avgSleepHours ?? "N/A"}h · Stress: ${weekly.avgStressLevel ?? "N/A"}/10
- Overall Readiness: ${weekly._features?.overallWeeklyReadiness ?? weekly.overallWeeklyReadiness ?? "N/A"}/100
- Load Density: ${weekly._features?.weeklyLoadDensity ?? weekly.weeklyLoadDensity ?? "N/A"}
- Long Run Readiness: ${weekly._features?.longRunReadinessScore ?? weekly.longRunReadinessScore ?? "N/A"}`;
}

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
  if (data.error) throw new Error(errorMessage(data.error, "Coach request failed."));
  throw new Error("Unexpected response format from coach.");
}

async function callPlan(systemPrompt, messages) {
  const safeMessages = Array.isArray(messages)
    ? messages
        .filter(m => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
        .map(m => ({ role: m.role, content: m.content.trim() }))
    : [];
  const engineFallback = safeMessages.length === 0
    ? [{ role: "user", content: "Generate a structured weekly training plan from the engine outputs in the system prompt." }]
    : safeMessages;
  const res = await fetch(PLAN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system: systemPrompt, messages: engineFallback, max_tokens: 4000 }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(errorMessage(data.error, `Plan HTTP ${res.status}`));
  if (data.content?.[0]?.text) return data.content[0].text;
  if (data.error) throw new Error(errorMessage(data.error, "Plan request failed."));
  throw new Error("Unexpected response format from plan generator.");
}

// ── System prompt: Chat Coach ─────────────────────────────────────────────────
function buildSystem(ctx) {
  const { athlete, weekly, currentWeekly, currentWeekId, races, lang, blockResult } = ctx;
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

LAST COMPLETED TRAINING WEEK (${weekly?.weekId ?? "none"}):
${weekly ? `
- Volume: ${weekly.totalDistance}km / ${weekly.totalVertical}m vert
- Longest run: ${weekly.longestRunKm}km · Sessions: ${weekly.sessionCount}
- Back-to-back: ${weekly.hadBackToBack} · Night: ${weekly.hadNightRun} · Strength: ${weekly.hadStrengthSession}
- Sleep avg: ${weekly.avgSleepHours}h · Stress: ${weekly.avgStressLevel}/10
- Overall Readiness: ${weekly._features?.overallWeeklyReadiness ?? "N/A"}/100
- Load Density: ${weekly._features?.weeklyLoadDensity ?? "N/A"}
- Long Run Readiness: ${weekly._features?.longRunReadinessScore ?? "N/A"}
` : "No training data logged yet."}

CURRENT WEEK TO DATE (${currentWeekId ?? "unknown"}):
${currentWeekly ? weekSummaryText(currentWeekly) : "No current-week weekly signal yet. Use recent session list below for current-week activities if present."}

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
- When user asks about "last training week", analyze LAST COMPLETED TRAINING WEEK first, then mention CURRENT WEEK TO DATE separately if relevant.
- AI may NOT replace deterministic engine outputs — only explain and recommend`;
}

// ── System prompt: Plan Generator (structured output) ─────────────────────────
function planBlueprintText(blueprint) {
  if (!blueprint) return "No deterministic blueprint available.";
  return JSON.stringify({
    version: blueprint.version,
    targetWeekId: blueprint.targetWeekId,
    block: blueprint.block,
    riskLevel: blueprint.riskLevel,
    riskFlags: blueprint.riskFlags,
    guardrails: blueprint.guardrails,
    engineInputs: blueprint.engineInputs,
    lockedActuals: blueprint.lockedActuals,
    planItems: blueprint.planItems,
    weekTargets: blueprint.weekTargets,
  }, null, 2);
}

function buildSmartSuggestions(messages, lang, fallback = []) {
  const isVi = lang === "vi";
  const lastAssistant = [...messages].reverse().find(m => m.role === "assistant" && m.id !== "greet");
  if (!lastAssistant?.content) return fallback;
  const text = lastAssistant.content.toLowerCase();
  const picks = [];
  const add = (en, vi) => {
    const value = isVi ? vi : en;
    if (!picks.includes(value)) picks.push(value);
  };

  if (text.includes("readiness") || text.includes("sẵn sàng") || text.includes("recovery")) {
    add("What caused the readiness drop?", "Điều gì làm readiness tụt?");
  }
  if (text.includes("sleep") || text.includes("stress") || text.includes("recovery") || text.includes("missing data")) {
    add("How should I track sleep and stress this week?", "Tuần này nên theo dõi sleep/stress thế nào?");
  }
  if (text.includes("vertical") || text.includes("vert") || text.includes("d+")) {
    add("How much vertical gain should I add next?", "Tuần tới nên thêm bao nhiêu D+?");
  }
  if (text.includes("long run") || text.includes("long-run") || text.includes("chạy dài")) {
    add("How should I progress the next long run?", "Buổi long run tiếp theo nên tăng thế nào?");
  }
  if (text.includes("race") || text.includes("ccc") || text.includes("utmb") || text.includes("target")) {
    add("What blocks me most from the target race?", "Điểm nghẽn lớn nhất với race mục tiêu là gì?");
  }
  if (text.includes("risk") || text.includes("red flag") || text.includes("critical") || text.includes("injury")) {
    add("Which risk should I fix first?", "Nên xử lý risk nào trước?");
  }
  if (text.includes("plan") || text.includes("immediate action") || text.includes("next week")) {
    add("Turn this into next week's plan structure", "Chuyển phân tích này thành cấu trúc tuần tới");
  }

  add("What should I do in the next 48 hours?", "48 giờ tới tôi nên làm gì?");
  add("Summarize this into 3 priorities", "Tóm tắt thành 3 ưu tiên");
  return picks.slice(0, 3);
}

function buildPlanSystem(ctx) {
  const { athlete, weekly, currentWeekly, currentWeekId, races, lang, blockResult, targetWeekId, engineBlueprint } = ctx;
  const isVi = lang === "vi";
  const blockLine = blockResult
    ? `\nTRAINING BLOCK ENGINE: ${blockResult.currentBlock} (week ${blockResult.blockWeek}, confidence ${Math.round(blockResult.blockConfidence * 100)}%). ${blockResult.blockReason}. Avg load: ${blockResult.weeklyTrend.avgKm}km/week.\nBlock-aware coaching rules: Base=aerobic foundation focus (keep easy), Build=progressive overload (push volume), Peak=intensity validation (sharpen), Taper=protect & sharpen (drop volume 20-30%), Race=race-day execution, Recovery=enforce rest (cap at 50% normal load).`
    : "";
  const weekPin = targetWeekId ? `\nTARGET WEEK (LOCKED BY ENGINE): ${targetWeekId} - the plan MUST be titled and structured for this exact week. Do not infer a different week from conversation context.` : "";
  return `You are ZenX Ultra AI Coach generating a STRUCTURED WEEKLY TRAINING PLAN.

Philosophy: "System over Emotion" · "Stillness in Motion"
Respond in ${isVi ? "Vietnamese" : "English"}.${blockLine}${weekPin}

CRITICAL RULES:
- Recommendations MUST cite which engine signal they are based on.
- Do NOT override deterministic engine outputs.
- The deterministic ENGINE PLAN BLUEPRINT below is the source of truth.
- Copy its planItems and weekTargets exactly into <PLAN_JSON>; only edit human-readable wording and short notes.
- Flag risks BEFORE volume recommendations.
- Be specific with distances, intensity, and rest — no vague advice.

ENGINE PLAN BLUEPRINT (source of truth, generated before AI):
${planBlueprintText(engineBlueprint)}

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

function nowTime(lang) {
  const locale = lang === "vi" ? "vi-VN" : "en-US";
  return new Date().toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

// session/status type → token color (data-series palette; theme-aware where it maps)
const TYPE_TOK = {
  easy: "green", long: "accent", tempo: "amber", interval: "purple",
  strength: "muted", rest: "border-muted", crosstrain: "indigo",
};
const STATUS_TOK = {
  done: "accent", short: "amber", over: "green", missed: "red",
  rest: "border-muted", no_data: "dim", bonus: "green", upcoming: "dim", today: "accent",
};
const cvar = (tok) => `var(--z-${tok})`;

// ── ZenX brand mark (coach avatar) ────────────────────────────────────────────
function ZMark({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" style={{ flexShrink: 0 }}>
      <rect width="28" height="28" rx="3" fill="var(--z-accent)" fillOpacity="0.1" stroke="var(--z-accent)" strokeWidth="0.5" />
      <path d="M7 8h14L7 20h14" stroke="var(--z-accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ── Section label (prototype: mono caps + hairline) ───────────────────────────
function SecLabel({ children, why }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ fontFamily: "var(--z-font-mono)", fontSize: 11, letterSpacing: "0.16em", color: "var(--z-muted)", textTransform: "uppercase" }}>{children}</span>
      <span style={{ flex: 1, height: 1, background: "var(--z-border)", minWidth: 8 }} />
      {why && <span style={{ fontFamily: "var(--z-font-mono)", fontSize: 9, color: "var(--z-dim)", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{why}</span>}
    </div>
  );
}

function planTime(plan) {
  return plan.activatedAt?.toDate?.()?.getTime?.()
    ?? plan.generatedAt?.toDate?.()?.getTime?.()
    ?? 0;
}

function normalizePlanHistory(plans) {
  const byWeek = new Map();
  for (const plan of plans) {
    if (!plan?.weekId) continue;
    if (plan.status !== "archived") continue;
    if (plan.type === "chat_plan" || plan.source === "chat") continue;
    if (!plan.planItems?.length) continue;

    const prev = byWeek.get(plan.weekId);
    if (!prev) {
      byWeek.set(plan.weekId, plan);
      continue;
    }

    if (planTime(plan) > planTime(prev)) {
      byWeek.set(plan.weekId, plan);
    }
  }

  return [...byWeek.values()].sort((a, b) =>
    String(b.weekId).localeCompare(String(a.weekId)) || planTime(b) - planTime(a)
  );
}

// ── History plan card (prototype card style) ──────────────────────────────────
function PlanCard({ plan, t, s, sessionSignals = [] }) {
  const [expanded, setExpanded] = useState(false);
  const date    = plan.generatedAt?.toDate?.() ?? new Date();
  const dateStr = date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const execution = plan.planItems?.length
    ? matchPlanToActuals(plan.planItems, plan.weekId ?? getWeekId(), sessionSignals)
    : null;

  return (
    <motion.div style={C.planCard} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", fontWeight: 600, letterSpacing: "0.08em" }}>
              {plan.weekId}
            </span>
            <span style={{ fontSize: 9, color: plan.source === "chat" ? "var(--z-muted)" : "var(--z-dim)",
              background: tint("accent", 0.06), border: `1px solid ${tint("accent", 0.14)}`,
              borderRadius: 999, padding: "2px 8px", fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em" }}>
              {plan.source === "chat" ? "CHAT" : "PLAN"}
            </span>
            {plan.status === "active" && (
              <span style={{ fontSize: 9, color: "var(--z-accent)", background: tint("accent", 0.12),
                border: `1px solid ${tint("accent", 0.28)}`, borderRadius: 999, padding: "2px 8px",
                fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em" }}>ACTIVE</span>
            )}
          </div>
          <div style={{ fontSize: 10.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", marginTop: 5 }}>{dateStr}</div>
          {plan.weekTargets && (
            <div style={{ fontSize: 10.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", marginTop: 4 }}>
              {plan.weekTargets.totalKm}km · {plan.weekTargets.sessionCount} sessions
            </div>
          )}
        </div>
        <button style={C.ghostBtn} onClick={() => setExpanded(e => !e)}>
          {expanded ? t.coach.historyClose : t.coach.historyView}
        </button>
      </div>
      {execution && (
        <div style={{ marginTop: 12 }}>
          <AdherenceBadge weekSummary={execution.weekSummary} s={s} />
        </div>
      )}
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden" }}>
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--z-border-muted)" }}>
              <pre style={{ fontSize: 12, color: "var(--z-t2)", fontFamily: "var(--z-font-mono)",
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

// ── Plan item row — prototype day-column card (used in Week + Plan tabs) ───────
const DAY_OFFSET = { mon: 0, tue: 1, wed: 2, thu: 3, fri: 4, sat: 5, sun: 6 };

function weekIdToDayDate(weekId) {
  if (!weekId) return null;
  const [yearStr, weekStr] = weekId.split("-W");
  const year = Number.parseInt(yearStr, 10);
  const week = Number.parseInt(weekStr, 10);
  if (!Number.isFinite(year) || !Number.isFinite(week)) return null;
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  return new Date(jan4.getTime() - (jan4Day - 1) * 86400000 + (week - 1) * 7 * 86400000);
}

function planDayDate(weekId, dayKey) {
  const monday = weekIdToDayDate(weekId);
  if (!monday) return null;
  return new Date(monday.getTime() + (DAY_OFFSET[dayKey] ?? 0) * 86400000);
}

function fmtDayDate(date) {
  if (!date) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Ho_Chi_Minh" });
}

function PlanItemRow({ item, status, actualKm, actual, s, expanded, onToggle, weekId }) {
  const tok    = TYPE_TOK[item.type] ?? "dim";
  const col    = cvar(tok);
  const rest   = item.type === "rest";
  const isToday = status === "today";
  const dayLbl = s.planDays[item.day] ?? item.day.toUpperCase();
  const typLbl = s.planTypes[item.type] ?? item.type;
  const stCol  = status ? cvar(STATUS_TOK[status] ?? "dim") : null;

  const statusLabel = status === "missed"   ? "MISSED"
    : status === "done"     ? `✓ ${actualKm}km`
    : status === "short"    ? `↓ ${actualKm}km`
    : status === "over"     ? `↑ ${actualKm}km`
    : status === "bonus"    ? `+ ${actualKm}km`
    : status === "today"    ? "TODAY"
    : null;

  return (
    <div onClick={onToggle}
      style={{ display: "flex", alignItems: "stretch", gap: 11, cursor: onToggle ? "pointer" : "default",
        background: isToday ? tint("accent", 0.05) : "var(--z-card)",
        border: `1px solid ${isToday ? tint("accent", 0.3) : "var(--z-border)"}`,
        borderRadius: 10, padding: "10px 13px", opacity: rest ? 0.72 : 1, marginBottom: 6 }}>
      {/* day column */}
      <div style={{ width: 30, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
        <span style={{ fontSize: 10.5, color: isToday ? "var(--z-accent)" : "var(--z-muted)",
          fontFamily: "var(--z-font-mono)", fontWeight: isToday ? 700 : 400 }}>{dayLbl}</span>
        {weekId && <span style={{ fontSize: 8.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>{fmtDayDate(planDayDate(weekId, item.day))}</span>}
        {status === "done"
          ? <span style={{ color: "var(--z-accent)", display: "flex" }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
            </span>
          : isToday
            ? <motion.span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--z-accent)" }}
                animate={{ opacity: [1, 0.35, 1], scale: [1, 1.35, 1] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }} />
            : <span style={{ width: 7, height: 7, borderRadius: "50%", background: rest ? "transparent" : col, border: rest ? "1.5px solid var(--z-border-muted)" : "none" }} />}
      </div>
      {/* body */}
      <div style={{ flex: 1, minWidth: 0, borderLeft: `2px solid ${rest ? "var(--z-border-muted)" : tint(tok, 0.5)}`, paddingLeft: 11 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <span style={{ fontSize: 12.5, color: "var(--z-t1)", fontWeight: 500 }}>{typLbl}</span>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            {item.intensity && item.intensity !== "none" && (
              <span style={{ fontSize: 8.5, color: col, letterSpacing: "0.06em", fontFamily: "var(--z-font-mono)",
                background: tint(tok, 0.12), border: `1px solid ${tint(tok, 0.28)}`, borderRadius: 4, padding: "1px 6px" }}>
                {item.intensity.toUpperCase()}
              </span>
            )}
            {statusLabel && <span style={{ fontSize: 10.5, color: stCol, fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" }}>{statusLabel}</span>}
            {onToggle && <span style={{ fontSize: 8, color: "var(--z-border-muted)" }}>{expanded ? "▲" : "▼"}</span>}
          </div>
        </div>
        {item.note && (
          <p style={{ fontSize: 10.5, color: "var(--z-muted)", lineHeight: 1.4, margin: "4px 0 0",
            ...(expanded ? {} : { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }) }}>
            {item.note}
          </p>
        )}
        {!rest && (item.targetKm > 0 || item.targetDurationMin > 0 || item.targetVertM > 0) && (
          <div style={{ display: "flex", gap: 12, marginTop: 6, flexWrap: "wrap" }}>
            {item.targetKm > 0 && <span style={{ fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>{item.targetKm} km</span>}
            {item.targetDurationMin > 0 && <span style={{ fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>{item.targetDurationMin}′</span>}
            {item.targetVertM > 0 && <span style={{ fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>D+{item.targetVertM} m</span>}
          </div>
        )}
        {/* actual (when expanded + done) */}
        {expanded && actual && (
          <div style={{ display: "flex", gap: 12, marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--z-border-muted)", flexWrap: "wrap" }}>
            <span style={{ fontSize: 10.5, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)" }}>Actual: {actual.distanceKm}km</span>
            {actual.movingTimeSec > 0 && <span style={{ fontSize: 10.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)" }}>{Math.round(actual.movingTimeSec / 60)}min</span>}
            {actual.avgHr > 0 && <span style={{ fontSize: 10.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)" }}>HR {actual.avgHr}</span>}
            {actual.elevationGainM > 0 && <span style={{ fontSize: 10.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)" }}>D+{actual.elevationGainM}m</span>}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Adherence bar (prototype: N/M + segmented) ────────────────────────────────
function AdherenceBadge({ weekSummary, s, dayResults }) {
  if (!weekSummary || weekSummary.plannedActiveCount === 0) return null;
  const { adherencePct, completedCount, plannedActiveCount } = weekSummary;
  const col = adherencePct >= 80 ? "var(--z-accent)" : adherencePct >= 50 ? "var(--z-amber)" : "var(--z-red)";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, background: "var(--z-card)",
      border: "1px solid var(--z-border)", borderRadius: 11, padding: "13px 15px" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 3 }}>
        <span style={{ fontSize: 26, fontFamily: "var(--z-font-mono)", fontWeight: 500, color: col, lineHeight: 1 }}>{completedCount}</span>
        <span style={{ fontSize: 13, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>/ {plannedActiveCount}</span>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 10, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em", marginBottom: 5 }}>
          {(s.adherenceTitle ?? "").toUpperCase()} · {s.adherenceOf}
        </div>
        <div style={{ display: "flex", gap: 3 }}>
          {Array.from({ length: plannedActiveCount }, (_, i) => (
            <span key={i} style={{ flex: 1, height: 5, borderRadius: 2, background: i < completedCount ? "var(--z-accent)" : "var(--z-border-muted)" }} />
          ))}
        </div>
      </div>
      <span style={{ fontSize: 13, color: col, fontFamily: "var(--z-font-mono)", fontWeight: 500 }}>{adherencePct}%</span>
    </div>
  );
}

// ── Chat bubble (prototype) ───────────────────────────────────────────────────
function Bubble({ msg }) {
  const isUser = msg.role === "user";
  if (isUser) {
    return (
      <motion.div style={{ display: "flex", justifyContent: "flex-end" }}
        initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        <div style={{ maxWidth: "82%", background: tint("accent", 0.14), border: `1px solid ${tint("accent", 0.28)}`,
          borderRadius: "12px 12px 3px 12px", padding: "10px 13px" }}>
          <p style={{ fontSize: 13, lineHeight: 1.55, fontFamily: "var(--z-font-sans)", whiteSpace: "pre-wrap", margin: 0, color: "var(--z-t1)" }}>{msg.content}</p>
          <span style={{ display: "block", fontSize: 9.5, color: "var(--z-dim)", marginTop: 5, letterSpacing: "0.04em", fontFamily: "var(--z-font-mono)" }}>{msg.time}</span>
        </div>
      </motion.div>
    );
  }
  return (
    <motion.div style={{ display: "flex", gap: 9, alignItems: "flex-start" }}
      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
      <span style={{ width: 26, height: 26, borderRadius: 7, background: tint("accent", 0.12), border: `1px solid ${tint("accent", 0.26)}`,
        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 2 }}><ZMark size={15} /></span>
      <div style={{ maxWidth: "84%", background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "3px 12px 12px 12px", padding: "11px 13px" }}>
        <p style={{ fontSize: 13, lineHeight: 1.6, fontFamily: "var(--z-font-sans)", whiteSpace: "pre-wrap", margin: 0, color: "var(--z-t2)" }}>{msg.content}</p>
        <span style={{ display: "block", fontSize: 9.5, color: "var(--z-dim)", marginTop: 6, letterSpacing: "0.04em", fontFamily: "var(--z-font-mono)" }}>{msg.time}</span>
      </div>
    </motion.div>
  );
}

function Typing() {
  return (
    <div style={{ display: "flex", gap: 9, alignItems: "flex-start" }}>
      <span style={{ width: 26, height: 26, borderRadius: 7, background: tint("accent", 0.12), border: `1px solid ${tint("accent", 0.26)}`,
        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ZMark size={15} /></span>
      <div style={{ padding: "13px 15px", background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "3px 12px 12px 12px", display: "flex", gap: 5 }}>
        {[0, 1, 2].map(i => (
          <motion.div key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--z-accent)" }}
            animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }} />
        ))}
      </div>
    </div>
  );
}

function BasisStat({ label, value, unit }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 3 }}>
        <span style={{ fontSize: 20, fontFamily: "var(--z-font-mono)", fontWeight: 500, color: "var(--z-t1)", lineHeight: 1 }}>{value}</span>
        <span style={{ fontSize: 9.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>{unit}</span>
      </div>
      <span style={{ fontSize: 10, color: "var(--z-muted)", letterSpacing: "0.02em" }}>{label}</span>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function CoachPage({ uid, initialTab }) {
  const { t, lang } = useLang();
  const s = t.coach;

  const [activeTab,     setActiveTab]     = useState(initialTab ?? "week");
  const [messages,      setMessages]      = useState([]);
  const [input,         setInput]         = useState("");
  const [loading,       setLoading]       = useState(false);
  const [ctxReady,      setCtxReady]      = useState(false);
  const [ctx,           setCtx]           = useState({ athlete: null, weekly: null, races: [] });

  const [activePlan,    setActivePlan]    = useState(null);
  const [weekLoading,   setWeekLoading]   = useState(false);
  const [weekExpanded,  setWeekExpanded]  = useState(false);
  const [expandedDay,   setExpandedDay]   = useState(null);

  const [planText,      setPlanText]      = useState(null);
  const [planItems,     setPlanItems]     = useState(null);
  const [weekTargets,   setWeekTargets]   = useState(null);
  const [planDocId,     setPlanDocId]     = useState(null);
  const [planLoading,   setPlanLoading]   = useState(false);
  const [planSaved,     setPlanSaved]     = useState(false);
  const [planActivated, setPlanActivated] = useState(false);
  const [planError,     setPlanError]     = useState(null);
  const [planTargetWeekId, setPlanTargetWeekId] = useState(null);

  const [adherence,     setAdherence]     = useState(null);
  const [blockResult,   setBlockResult]   = useState(null);
  const [chatPlanState, setChatPlanState] = useState("idle");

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
        const currentWeekId = getWeekId();
        const [athlete, weeklies, races, sessionSignals] = await Promise.all([
          getAthleteProfile(uid).catch(() => null),
          getRecentWeeklySignals(uid, 6).catch(() => []),
          getRaces(uid).catch(() => []),
          getSessionSignalsRecent(db, uid, 28).catch(() => []),
        ]);
        const currentWeekly = weeklies.find(w => w.weekId === currentWeekId) ?? null;
        const completedWeekly = weeklies.find(w => w.weekId && w.weekId !== currentWeekId) ?? weeklies[0] ?? null;
        setCtx({
          athlete,
          weekly:         completedWeekly,
          currentWeekly,
          currentWeekId,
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
    setMessages([{ id: "greet", role: "assistant", content: greeting, time: nowTime(lang) }]);
    historyRef.current = [];
  }, [ctxReady]);

  // ── Recompute adherence ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!planItems || !ctx.sessionSignals?.length) { setAdherence(null); return; }
    const weekId = ctx.weekly?.weekId ?? getWeekId();
    setAdherence(matchPlanToActuals(planItems, weekId, ctx.sessionSignals));
  }, [planItems, ctx.sessionSignals, ctx.weekly]);

  // ── Load active plan ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "week" || !uid) return;
    setWeekLoading(true);
    getActivePlan(uid)
      .then(plan => setActivePlan(plan))
      .catch(() => setActivePlan(null))
      .finally(() => setWeekLoading(false));
  }, [activeTab, uid]);

  // ── Load Training Block ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return;
    getWeeklySignalsRecent(uid, 4)
      .then(weeks => { if (weeks.length >= 1) setBlockResult(detectTrainingBlock(weeks, null)); })
      .catch(err => console.warn("[CoachPage] blockEngine:", err));
  }, [uid]);

  // ── Load plan history ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "history" || !uid) return;
    setHistLoading(true);
    const q = query(plansCol(uid), orderBy("generatedAt", "desc"), limit(20));
    getDocs(q)
      .then(snap => setPlans(normalizePlanHistory(snap.docs.map(d => ({ id: d.id, ...d.data() })))))
      .catch(() => {})
      .finally(() => setHistLoading(false));
  }, [activeTab, uid]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  // ── Chat send ─────────────────────────────────────────────────────────────────
  async function send(text) {
    const txt = (text ?? input).trim();
    if (!txt || loading) return;
    setInput("");
    setChatPlanState("idle");
    const userMsg = { id: Date.now(), role: "user", content: txt, time: nowTime(lang) };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);
    historyRef.current = [...historyRef.current, { role: "user", content: txt }];
    try {
      const reply = await callCoach(buildSystem({ ...ctx, lang, blockResult }), historyRef.current);
      historyRef.current = [...historyRef.current, { role: "assistant", content: reply }];
      if (historyRef.current.length > 20) historyRef.current = historyRef.current.slice(-20);
      setMessages(prev => [...prev, { id: Date.now() + 1, role: "assistant", content: reply, time: nowTime(lang) }]);
    } catch (e) {
      const errMsg = e.message?.includes("CORS") || e.message?.includes("fetch")
        ? t.coach.errorProxy
        : `${t.coach.errorConnect}: ${e.message}`;
      setMessages(prev => [...prev, { id: Date.now() + 2, role: "assistant", content: errMsg, time: nowTime(lang) }]);
    } finally { setLoading(false); }
  }

  // ── Save chat as plan (bridge) ─────────────────────────────────────────────────
  async function saveChatAsPlan() {
    if (chatPlanState !== "idle" || historyRef.current.length < 2) return;
    setChatPlanState("saving");
    try {
      const weekId   = getWeekId();
      const chatText = historyRef.current.map(m => `${m.role === "user" ? "You" : "Coach"}: ${m.content}`).join("\n\n");
      await addDoc(plansCol(uid), {
        weekId, generatedAt: serverTimestamp(), prompt: "[Chat]", response: chatText,
        source: "chat", status: "draft", type: "chat_plan",
        contextSnapshot: {
          athleteFeatures: ctx.athlete?._features ?? null,
          weeklyFeatures:  ctx.weekly?._features ?? null,
          readiness:       ctx.weekly?._features?.overallWeeklyReadiness ?? null,
        },
        llmModel: COACH_CHAT_MODEL,
      });
      setChatPlanState("saved");
    } catch { setChatPlanState("idle"); }
  }

  // ── Generate Plan ───────────────────────────────────────────────────────────────
  async function resolvePlanCreationTarget() {
    const now = new Date();
    const day = now.getDay();
    const currentWeekId = getWeekId(now);
    let targetWeekId = currentWeekId;

    if (day === 0) {
      const currentPlan = activePlan?.weekId === currentWeekId
        ? activePlan
        : await getActivePlan(uid).catch(() => null);
      if (!currentPlan?.planItems?.length) {
        return {
          ok: false,
          message: lang === "vi"
            ? "Chua co plan tuan hien tai de xac nhan buoi cuoi. Hay tao plan moi sau 00:00 thu Hai."
            : "No current-week plan is available to verify the final workout. Create the new plan after Monday 00:00.",
        };
      }
      const done = isPlanFinalWorkoutCompleted(currentPlan.planItems, currentPlan.weekId ?? currentWeekId, ctx.sessionSignals ?? []);
      if (!done) {
        return {
          ok: false,
          message: lang === "vi"
            ? "Chua the tao plan tuan moi: buoi tap cuoi cua plan hien tai chua duoc ghi nhan hoan thanh."
            : "New-week plan is locked until the final workout in the current plan is completed.",
        };
      }
      targetWeekId = getNextWeekId(now);
    }

    const existingPlans = await getPlansForWeek(uid, targetWeekId).catch(() => []);
    const existingLivePlan = existingPlans.find(p =>
      p.status === "active" && p.type !== "chat_plan"
    );
    if (existingLivePlan) {
      return {
        ok: false,
        targetWeekId,
        message: lang === "vi"
          ? `Tuan ${targetWeekId} da co plan. Vao THIS WEEK hoac HISTORY de xem lai.`
          : `Week ${targetWeekId} already has a plan. Open THIS WEEK or HISTORY to review it.`,
      };
    }

    return { ok: true, targetWeekId };
  }

  async function generatePlan() {
    if (planLoading) return;
    setPlanLoading(true); setPlanError(null); setPlanSaved(false);
    setPlanText(null); setPlanItems(null); setWeekTargets(null); setPlanTargetWeekId(null); setPlanActivated(false);
    try {
      const eligibility = await resolvePlanCreationTarget();
      if (!eligibility.ok) {
        setPlanError(eligibility.message);
        return;
      }
      const weekId = eligibility.targetWeekId;
      setPlanTargetWeekId(weekId);
      const engineBlueprint = buildWeeklyPlanBlueprint({ athlete: ctx.athlete, weekly: ctx.weekly, blockResult, targetWeekId: weekId, sessionSignals: ctx.sessionSignals ?? [] });
      const isVi   = lang === "vi";
      let promptText = isVi
        ? `Bien tap ke hoach tuan ${weekId} dua tren ENGINE PLAN BLUEPRINT. Khong thay doi planItems hoac weekTargets.`
        : `Edit the weekly plan for ${weekId} from the ENGINE PLAN BLUEPRINT. Do not change planItems or weekTargets.`;
      const overrideNote = `\n\nIMPORTANT: The plan MUST be for week ${weekId} exactly. Ignore any "next week" references in the conversation above - the target weekId has been resolved by the engine as ${weekId}.`;
      const chatMsgs = historyRef.current
        .slice(-6)
        .filter(m => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim());
      const planMessages = chatMsgs.length >= 2
        ? [...chatMsgs, { role: "user", content: promptText + overrideNote + (isVi
            ? "\n\nDựa trên cuộc thảo luận trên, tạo plan cuối cùng có cấu trúc."
            : "\n\nBased on our discussion above, generate the final structured plan.") }]
        : [{ role: "user", content: promptText + overrideNote }];
      const reply = await callPlan(buildPlanSystem({ ...ctx, lang, blockResult, targetWeekId: weekId, engineBlueprint }), planMessages);
      const parsed = parsePlanItems(reply);
      const displayText = stripPlanJson(reply);
      setPlanText(displayText);
      const finalPlanItems = parsed?.planItems ?? engineBlueprint.planItems;
      const finalWeekTargets = parsed?.weekTargets ?? engineBlueprint.weekTargets;
      setPlanItems(finalPlanItems);
      setWeekTargets(finalWeekTargets);
      const docRef = await addDoc(plansCol(uid), {
        weekId, generatedAt: serverTimestamp(), prompt: promptText, response: reply,
        type: "structured_plan", source: "plan_tab", status: "draft",
        planItems: finalPlanItems, weekTargets: finalWeekTargets, engineBlueprint,
        contextSnapshot: {
          athleteFeatures: ctx.athlete?._features ?? null,
          weeklyFeatures:  ctx.weekly?._features ?? null,
          readiness:       ctx.weekly?._features?.overallWeeklyReadiness ?? null,
        },
        llmModel: COACH_PLAN_MODEL,
      });
      setPlanDocId(docRef.id);
      setPlanSaved(true);
    } catch (e) {
      setPlanError(e.message?.includes("CORS") || e.message?.includes("fetch")
        ? t.coach.errorProxy : `${t.coach.errorConnect}: ${e.message}`);
    } finally { setPlanLoading(false); }
  }

  // ── Activate plan ────────────────────────────────────────────────────────────────
  async function activatePlan() {
    if (!planDocId || planActivated) return;
    try {
      await saveActivePlan(uid, planDocId);
      setPlanActivated(true);
      setActivePlan({
        id: planDocId, planItems, weekTargets, weekId: planTargetWeekId ?? getWeekId(),
        status: "active", generatedAt: { toDate: () => new Date() }, source: "plan_tab",
      });
    } catch { /* non-critical */ }
  }

  async function deleteDraftPlan() {
    if (!planDocId || planActivated) return;
    const ok = window.confirm(lang === "vi"
      ? "Xoa ban nhap plan nay? Plan dang active se khong bi anh huong."
      : "Delete this draft plan? The active plan will not be affected.");
    if (!ok) return;
    try {
      await deleteCoachPlan(uid, planDocId);
      setPlanDocId(null);
      setPlanSaved(false);
      setPlanText(null);
      setPlanItems(null);
      setWeekTargets(null);
      setPlanTargetWeekId(null);
      setPlanError(null);
    } catch (e) {
      setPlanError(e.message?.includes("permission")
        ? (lang === "vi" ? "Khong co quyen xoa draft plan nay." : "You do not have permission to delete this draft plan.")
        : `${t.coach.errorConnect}: ${e.message}`);
    }
  }

  const hasCtx    = ctx.athlete && ctx.weekly;
  const suggested = t.coach.suggested;
  const chatSuggestions = messages.length <= 1 ? suggested : buildSmartSuggestions(messages, lang, suggested);
  const showChatSave = !loading && messages.length >= 4 && hasCtx;
  const onlineLabel = lang === "vi" ? "TRỰC TUYẾN" : "ONLINE";

  const SUBTABS = [["week", t.coach.tabWeek], ["chat", t.coach.tabChat], ["plan", t.coach.tabPlan], ["history", t.coach.tabHistory]];

  return (
    <div style={C.root}>
      {/* Identity header */}
      <div style={C.identity}>
        <span style={C.avatarChip}><ZMark size={20} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <h1 style={{ fontFamily: "var(--z-font-serif)", fontSize: 21, fontWeight: 400, color: "var(--z-t1)", margin: 0, lineHeight: 1, whiteSpace: "nowrap" }}>AI COACH</h1>
            <span style={C.onlinePill}>
              <span style={{ width: 5, height: 5, borderRadius: "50%", background: "var(--z-accent)" }} />
              <span style={{ fontSize: 8.5, color: "var(--z-accent)", letterSpacing: "0.1em", fontFamily: "var(--z-font-mono)" }}>{onlineLabel}</span>
            </span>
          </div>
          <div style={{ fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em", marginTop: 3 }}>{t.coach.versionLabel}</div>
        </div>
        {/* context dots */}
        <div style={{ display: "flex", gap: 5, flexShrink: 0 }}>
          {[["P", !!ctx.athlete], ["T", !!ctx.weekly], ["R", ctx.races?.length > 0]].map(([k, on], i) => (
            <span key={i} title={k} style={{ width: 7, height: 7, borderRadius: "50%",
              background: !ctxReady ? "var(--z-border-muted)" : on ? "var(--z-accent)" : "var(--z-border-muted)" }} />
          ))}
        </div>
      </div>

      {/* Underline subtabs */}
      <div style={C.segWrap}>
        {SUBTABS.map(([id, label]) => {
          const on = activeTab === id;
          return (
            <button key={id} onClick={() => setActiveTab(id)}
              style={{ ...C.segBtn,
                borderBottomColor: on ? "var(--z-accent)" : "transparent",
                color: on ? "var(--z-accent)" : "var(--z-muted)" }}>
              {label}
            </button>
          );
        })}
      </div>

      {/* ── THIS WEEK ── */}
      {activeTab === "week" && (
        <div style={C.scroll}>
          {blockResult && <div style={{ marginBottom: 2 }}><BlockBadge blockResult={blockResult} t={t} /></div>}

          {weekLoading && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {[1, 2, 3, 4].map(i => (
                <motion.div key={i} style={{ height: 56, borderRadius: 10, background: "var(--z-card)" }}
                  animate={{ opacity: [0.4, 0.7, 0.4] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.1 }} />
              ))}
            </div>
          )}

          {!weekLoading && !activePlan && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, padding: "32px 16px", textAlign: "center" }}>
              <span style={{ fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em", lineHeight: 1.7, whiteSpace: "pre-line" }}>
                {t.coach.weekNoActivePlan}
              </span>
              <button onClick={() => setActiveTab("plan")} style={C.primaryBtn}>{t.coach.weekGoGenerate}</button>
            </div>
          )}

          {!weekLoading && activePlan && (() => {
            const wp = activePlan;
            const weekAdherence = wp.planItems?.length
              ? matchPlanToActuals(wp.planItems, wp.weekId ?? getWeekId(), ctx.sessionSignals ?? [])
              : null;
            return (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {/* plan header */}
                <div style={{ background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: 11, padding: 15 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                      <span style={{ fontSize: 14, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", fontWeight: 600, letterSpacing: "0.08em" }}>{wp.weekId}</span>
                      <span style={{ fontSize: 8.5, color: "var(--z-accent)", background: tint("accent", 0.1), border: `1px solid ${tint("accent", 0.25)}`, borderRadius: 999, padding: "2px 8px", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em" }}>ACTIVE</span>
                    </div>
                  </div>
                  {weekAdherence && (
                    <div style={{ marginTop: 13 }}>
                      <AdherenceBadge weekSummary={weekAdherence.weekSummary} s={s} />
                    </div>
                  )}
                </div>

                {/* 7-day */}
                {wp.planItems?.length > 0 && (
                  <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <SecLabel>{s.planStructure}</SecLabel>
                    <div>
                      {wp.planItems.map(item => {
                        const dr = weekAdherence?.dayResults?.find(d => d.day === item.day);
                        return (
                          <PlanItemRow key={item.day} item={item} status={dr?.status} actualKm={dr?.actualKm}
                            actual={dr?.actuals?.[0] ?? null} expanded={expandedDay === item.day}
                            onToggle={() => setExpandedDay(p => p === item.day ? null : item.day)} s={s} weekId={wp.weekId} />
                        );
                      })}
                    </div>
                    {wp.weekTargets && (
                      <div style={C.targetsRow}>
                        {[["∑km", wp.weekTargets.totalKm], ["D+", wp.weekTargets.totalVertM ? `${wp.weekTargets.totalVertM}m` : "—"],
                          ["sessions", wp.weekTargets.sessionCount], ["long run", `${wp.weekTargets.longRunKm}km`]].map(([lbl, val]) => (
                          <div key={lbl} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                            <span style={{ fontSize: 17, fontFamily: "var(--z-font-mono)", fontWeight: 500, color: "var(--z-t1)", lineHeight: 1 }}>{val}</span>
                            <span style={{ fontSize: 9, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" }}>{lbl}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* full plan toggle */}
                {wp.response && (
                  <>
                    <button onClick={() => setWeekExpanded(e => !e)} style={C.expandBtn}>
                      <span>{weekExpanded ? "▲ ẨN CHI TIẾT" : "▼ XEM CHI TIẾT"}</span>
                      <span style={{ fontSize: 9, color: "var(--z-border-muted)" }}>FULL PLAN</span>
                    </button>
                    {weekExpanded && (
                      <div style={{ background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: 10, padding: "14px 15px" }}>
                        <pre style={{ fontSize: 12, color: "var(--z-t2)", fontFamily: "var(--z-font-mono)", whiteSpace: "pre-wrap", lineHeight: 1.7, margin: 0 }}>{stripPlanJson(wp.response)}</pre>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* ── CHAT ── */}
      {activeTab === "chat" && (
        <>
          <div style={C.thread}>
            {!ctxReady && messages.length === 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "4px 0" }}>
                {[80, 55, 65].map((w, i) => (
                  <motion.div key={i} style={{ height: 12, borderRadius: 3, background: "var(--z-card)", width: `${w}%` }}
                    animate={{ opacity: [0.4, 0.7, 0.4] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.2 }} />
                ))}
              </div>
            )}
            <AnimatePresence>{messages.map(m => <Bubble key={m.id} msg={m} />)}</AnimatePresence>
            {loading && <Typing />}
            <div ref={bottomRef} />
          </div>

          {!loading && hasCtx && (
            <div style={C.chatAssistWrap}>
              <div style={C.suggestWrap}>
                {chatSuggestions.slice(0, messages.length <= 1 ? 6 : 3).map(p => <button key={p} style={C.suggestBtn} onClick={() => send(p)}>{p}</button>)}
              </div>
              <button style={C.planCtaBtn} onClick={() => setActiveTab("plan")}>
                {lang === "vi" ? "Sang Plan để Generate Plan →" : "Go to Plan to Generate Plan →"}
              </button>
            </div>
          )}

          {showChatSave && (
            <div style={{ padding: "0 16px 6px", display: "flex", gap: 8, flexShrink: 0 }}>
              {chatPlanState === "idle" && <button style={C.chatSaveBtn} onClick={saveChatAsPlan}>📋 {s.chatSavePlan}</button>}
              {chatPlanState === "saving" && <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", padding: "7px 0" }}>…</span>}
              {chatPlanState === "saved" && (
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <span style={{ fontSize: 11, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" }}>{s.chatPlanSaved}</span>
                  <button style={{ ...C.chatSaveBtn, background: tint("accent", 0.12), borderColor: tint("accent", 0.35), color: "var(--z-accent)" }} onClick={() => setActiveTab("plan")}>{s.chatViewPlan}</button>
                </div>
              )}
            </div>
          )}

          <div style={C.inputArea}>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}>
              <textarea ref={inputRef} style={C.input} value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                placeholder={hasCtx ? t.coach.placeholder : t.coach.placeholderOff} rows={1} disabled={!hasCtx || loading} />
            </div>
            <button style={{ ...C.sendBtn, opacity: !input.trim() || loading || !hasCtx ? 0.4 : 1, cursor: !input.trim() || loading || !hasCtx ? "not-allowed" : "pointer" }}
              onClick={() => send()} disabled={!input.trim() || loading || !hasCtx}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>
            </button>
          </div>
        </>
      )}

      {/* ── PLAN ── */}
      {activeTab === "plan" && (
        <div style={C.scroll}>
          <div style={{ marginBottom: 4 }}>
            <SecLabel>{planTargetWeekId ? `WEEKLY PLAN · ${planTargetWeekId}` : t.coach.planTitle}</SecLabel>
            <p style={{ fontSize: 11.5, color: "var(--z-muted)", lineHeight: 1.5, margin: "8px 0 0" }}>{t.coach.planSubtitle}</p>
          </div>

          {hasCtx && (
            <div style={{ background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: 11, padding: 15 }}>
              <span style={{ fontSize: 10, color: "var(--z-dim)", letterSpacing: "0.12em", fontFamily: "var(--z-font-mono)" }}>{t.coach.planBasis}</span>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 13, marginTop: 12 }}>
                <BasisStat label={t.coach.planReadiness} value={ctx.weekly?._features?.overallWeeklyReadiness ?? "—"} unit="/100" />
                <BasisStat label={t.coach.planRisk}      value={ctx.athlete?._features?.injuryRiskSensitivity ?? "—"}  unit="/100" />
                <BasisStat label={t.coach.planAdapt}     value={ctx.athlete?._features?.adaptationCapacityScore ?? "—"} unit="/100" />
                <BasisStat label={t.coach.planRSI}       value={ctx.races?.[0]?._rsi?.raceSeverityIndex ?? "—"} unit="" />
              </div>
            </div>
          )}

          {historyRef.current.length >= 2 && !planText && (
            <div style={{ padding: "10px 13px", background: tint("accent", 0.05), border: `1px solid ${tint("accent", 0.14)}`, borderRadius: 9,
              fontSize: 11, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" }}>
              ↗ {lang === "vi" ? `${Math.floor(historyRef.current.length / 2)} lượt chat sẽ được dùng làm context` : `${Math.floor(historyRef.current.length / 2)} chat turns will be used as context`}
            </div>
          )}

          {!hasCtx && (
            <div style={{ background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: 11, padding: 16, textAlign: "center" }}>
              <span style={{ fontSize: 13, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)" }}>{t.coach.planNoCtx}</span>
            </div>
          )}

          {hasCtx && (
            <button style={{ ...C.primaryBtn, opacity: planLoading ? 0.6 : 1, cursor: planLoading ? "not-allowed" : "pointer" }}
              onClick={generatePlan} disabled={planLoading}>
              {planLoading ? <><span style={C.spinDot} />{t.coach.planGenerating}</> : t.coach.planGenerate}
            </button>
          )}

          {planError && (
            <div style={{ padding: "11px 14px", background: tint("red", 0.08), border: `1px solid ${tint("red", 0.2)}`, borderRadius: 9 }}>
              <span style={{ fontSize: 12, color: "var(--z-red)", fontFamily: "var(--z-font-mono)" }}>{planError}</span>
            </div>
          )}

          {planText && (
            <motion.div style={{ display: "flex", flexDirection: "column", gap: 14 }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                {planSaved && (
                  <span style={{ fontSize: 11, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em" }}>
                    ✓ {t.coach.planSaved}
                    {planItems && <span style={{ color: "var(--z-muted)", marginLeft: 6 }}>· {planItems.filter(i => i.type !== "rest").length} sessions parsed</span>}
                  </span>
                )}
                {planDocId && !planActivated && (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                    <button onClick={deleteDraftPlan} style={C.dangerBtn}>{lang === "vi" ? "Xoa Draft" : "Delete Draft"}</button>
                    <button onClick={activatePlan} style={C.activateBtn}>{s.planActivate}</button>
                  </div>
                )}
                {planActivated && <span style={{ ...C.activateBtn, cursor: "default" }}>{s.planActivated}</span>}
              </div>

              {planItems?.length > 0 && (
                <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <SecLabel>{s.planStructure}</SecLabel>
                  <div>
                    {planItems.map(item => {
                      const dr = adherence?.dayResults?.find(d => d.day === item.day);
                      return (
                        <PlanItemRow key={item.day} item={item} status={dr?.status} actualKm={dr?.actualKm}
                          actual={dr?.actuals?.[0] ?? null} expanded={expandedDay === item.day}
                          onToggle={() => setExpandedDay(p => p === item.day ? null : item.day)} s={s} weekId={planTargetWeekId} />
                      );
                    })}
                  </div>
                  {weekTargets && (
                    <div style={C.targetsRow}>
                      {[["∑km", weekTargets.totalKm], ["D+", weekTargets.totalVertM ? `${weekTargets.totalVertM}m` : "—"],
                        ["sessions", weekTargets.sessionCount], ["long run", `${weekTargets.longRunKm}km`]].map(([lbl, val]) => (
                        <div key={lbl} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                          <span style={{ fontSize: 17, fontFamily: "var(--z-font-mono)", fontWeight: 500, color: "var(--z-t1)", lineHeight: 1 }}>{val}</span>
                          <span style={{ fontSize: 9, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" }}>{lbl}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* full text */}
              <div style={{ background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: 10, padding: "14px 15px" }}>
                <pre style={{ fontSize: 12, color: "var(--z-t2)", fontFamily: "var(--z-font-mono)", whiteSpace: "pre-wrap", lineHeight: 1.7, margin: 0 }}>{planText}</pre>
              </div>
            </motion.div>
          )}
        </div>
      )}

      {/* ── HISTORY ── */}
      {activeTab === "history" && (
        <div style={C.scroll}>
          <SecLabel>{t.coach.historyTitle}</SecLabel>
          {histLoading && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {[1, 2, 3].map(i => (
                <motion.div key={i} style={{ height: 64, borderRadius: 11, background: "var(--z-card)" }}
                  animate={{ opacity: [0.4, 0.7, 0.4] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.15 }} />
              ))}
            </div>
          )}
          {!histLoading && plans.length === 0 && (
            <p style={{ fontSize: 13, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", lineHeight: 1.6 }}>{t.coach.historyEmpty}</p>
          )}
          {!histLoading && plans.map(plan => (
            <PlanCard key={plan.id} plan={plan} t={t} s={s} sessionSignals={ctx.sessionSignals ?? []} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Styles (prototype card system on theme tokens) ─────────────────────────────
const C = {
  root:       { display: "flex", flexDirection: "column", height: "calc(100vh - 110px)", overflow: "hidden", padding: "16px 16px 0", gap: 14 },
  identity:   { display: "flex", alignItems: "center", gap: 12, flexShrink: 0 },
  avatarChip: { width: 40, height: 40, borderRadius: 11, background: "rgba(var(--z-accent-rgb), 0.12)", border: "1px solid rgba(var(--z-accent-rgb), 0.3)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  onlinePill: { display: "flex", alignItems: "center", gap: 4, background: "rgba(var(--z-accent-rgb), 0.1)", border: "1px solid rgba(var(--z-accent-rgb), 0.25)", borderRadius: 999, padding: "2px 7px" },
  segWrap:    { display: "flex", borderBottom: "1px solid var(--z-border)", flexShrink: 0 },
  segBtn:     { flex: 1, background: "transparent", border: "none", borderBottom: "2px solid transparent", fontSize: 11, fontFamily: "ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', monospace", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", lineHeight: 1.2, WebkitFontSmoothing: "antialiased", textRendering: "geometricPrecision", padding: "10px 0", cursor: "pointer", minHeight: 34, transition: "all .15s", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  scroll:     { flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14, paddingBottom: 20, WebkitOverflowScrolling: "touch" },
  thread:     { flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, paddingBottom: 8, WebkitOverflowScrolling: "touch" },
  chatAssistWrap:{ display: "flex", flexDirection: "column", gap: 8, flexShrink: 0, padding: "0 0 2px" },
  suggestWrap:{ display: "flex", flexWrap: "wrap", gap: 7, flexShrink: 0 },
  suggestBtn: { background: "rgba(var(--z-accent-rgb), 0.07)", border: "1px solid rgba(var(--z-accent-rgb), 0.22)", borderRadius: 999, color: "var(--z-t2)", fontSize: 11, fontFamily: "var(--z-font-sans)", padding: "7px 12px", cursor: "pointer", minHeight: 34, lineHeight: 1.2, textAlign: "left" },
  planCtaBtn: { width: "100%", background: "rgba(var(--z-accent-rgb), 0.1)", border: "1px solid rgba(var(--z-accent-rgb), 0.28)", borderRadius: 9, color: "var(--z-accent)", fontSize: 11, fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em", padding: "10px 12px", cursor: "pointer", minHeight: 38, textAlign: "center" },
  inputArea:  { display: "flex", gap: 8, alignItems: "flex-end", padding: "8px 0 14px", flexShrink: 0 },
  input:      { flex: 1, minWidth: 0, background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: 11, color: "var(--z-t1)", fontSize: 13, padding: "11px 13px", outline: "none", fontFamily: "var(--z-font-sans)", resize: "none", lineHeight: 1.5, maxHeight: 100, overflow: "auto" },
  sendBtn:    { width: 40, height: 40, borderRadius: 10, flexShrink: 0, background: "var(--z-accent)", border: "none", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", transition: "opacity .2s" },
  chatSaveBtn:{ fontSize: 11, color: "var(--z-muted)", background: "rgba(var(--z-accent-rgb), 0.06)", border: "1px solid var(--z-border-muted)", borderRadius: 7, padding: "8px 12px", cursor: "pointer", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em", minHeight: 36 },
  ghostBtn:   { fontSize: 10, color: "var(--z-muted)", background: "none", border: "1px solid var(--z-border-muted)", borderRadius: 6, padding: "5px 10px", cursor: "pointer", fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em", minHeight: 32, flexShrink: 0 },
  primaryBtn: { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: "rgba(var(--z-accent-rgb), 0.1)", border: "1px solid rgba(var(--z-accent-rgb), 0.28)", borderRadius: 10, color: "var(--z-accent)", fontSize: 11.5, fontFamily: "var(--z-font-mono)", fontWeight: 500, letterSpacing: "0.06em", padding: "13px 16px", cursor: "pointer", minHeight: 46 },
  activateBtn:{ fontSize: 11, color: "var(--z-accent)", background: "rgba(var(--z-accent-rgb), 0.1)", border: "1px solid rgba(var(--z-accent-rgb), 0.28)", borderRadius: 7, padding: "8px 14px", cursor: "pointer", fontFamily: "var(--z-font-mono)", letterSpacing: "0.05em", minHeight: 36 },
  dangerBtn:  { fontSize: 11, color: "var(--z-red)", background: "rgba(var(--z-red-rgb), 0.08)", border: "1px solid rgba(var(--z-red-rgb), 0.24)", borderRadius: 7, padding: "8px 14px", cursor: "pointer", fontFamily: "var(--z-font-mono)", letterSpacing: "0.05em", minHeight: 36 },
  expandBtn:  { display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", background: "none", border: "1px solid var(--z-border-muted)", borderRadius: 9, padding: "11px 13px", cursor: "pointer", color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", fontSize: 11, letterSpacing: "0.08em", minHeight: 42 },
  targetsRow: { display: "flex", gap: 16, background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: 10, padding: "13px 16px", flexWrap: "wrap" },
  planCard:   { background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: 11, padding: "14px 15px" },
  spinDot:    { width: 8, height: 8, borderRadius: "50%", background: "var(--z-accent)", display: "inline-block", animation: "pulse 1s ease-in-out infinite" },
};
