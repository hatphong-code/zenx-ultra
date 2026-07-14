import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { collection, addDoc, getDocs, query, orderBy, limit, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../firebase";
import { useLang } from "../lib/i18n/index.jsx";
import viLocale from "../lib/i18n/vi";
import enLocale from "../lib/i18n/en";
import { localizePlanNote } from "../lib/i18n/planNotes";
import { getAthleteProfile } from "../lib/db/profileDb";
import { getRecentWeeklySignals, saveActivePlan, deleteCoachPlan, getActivePlan, getPlansForWeek, getWeeklySignalsRecent, getCoachPlanPreferences, saveCoachPlanFeedback, saveLevelAssessment, saveMacroPlan, saveCoachPlanningModule, applyFullPlanReview } from "../lib/db/trainingDb";
import { detectTrainingBlock } from "../lib/engines/blockEngine";
import BlockBadge from "../components/ui/BlockBadge";
import { getSessionSignalsRecent } from "../lib/db/integrationDb";
import { buildSessionContext } from "../lib/integrations/activityTransform";
import { getRaceOutcome, getRaces } from "../lib/db/userRaceDb";
import { getRaceFocus } from "../lib/db/raceFocusDb";
import { resolvePlanningRace } from "../lib/domain/raceCampaign";
import { getWeekId } from "../lib/utils";
import { matchPlanToActuals, isPlanFinalWorkoutCompleted } from "../lib/engines/planEngine";
import { buildCoachPlanningModule } from "../lib/engines/coachPlanningEngine";
import { recalibrateMacroPlan } from "../lib/engines/macroPlanEngine";
import { coachWeekSurfaceState } from "../lib/engines/coachPlanFlow";
import { buildPlanContinuitySnapshot, planTargetRaceId } from "../lib/engines/planContinuityEngine";
import { reconcileActivePlanRaceContext } from "../lib/flows/racePlanContinuityFlow";
import { normalizePlanHistory } from "../lib/engines/planHistoryEngine";
import { buildPostRaceTransitionAssessment } from "../lib/engines/postRaceTransitionEngine";
import { buildRaceWeekCoachMode, raceWeekCoachPrompts } from "../lib/engines/raceWeekCoachEngine";
import {
  applyPlanningContextToAthlete,
  inferPlanningContextFromUserText,
  mergeCoachPlanningContext,
  mergePlanningContextIntoPreferences,
} from "../lib/engines/coachChatContext";

/* ============================================================================
 * CoachPage — VISUAL PORT of the design prototype (ZenX Ultra Home.html · Coach).
 * Presentation rebuilt to the prototype's card system on theme tokens
 * (var(--z-*)); ALL data wiring, Cloud Functions, prompts, adherence and i18n
 * keys are preserved 1:1 from production.
 * ========================================================================== */

const plansCol   = (uid) => collection(db, `users/${uid}/coachPlans`);
const COACH_PLAN_MODEL = "claude-haiku-4-5";
const COACH_URL   = "https://asia-southeast1-zenx-ultra.cloudfunctions.net/askCoach";
const PLAN_URL    = "https://asia-southeast1-zenx-ultra.cloudfunctions.net/generatePlan";
const coachLocale = (lang = "en") => (lang === "vi" ? viLocale : enLocale).coach;
const planItemIdentity = (item, index = 0) => item?.workoutId ?? `${item?.day}:${item?.type}:${index}`;

// small inline tint helper (token name + alpha) — replaces hand-mixed hex
const tint = (tok, a) => `rgba(var(--z-${tok}-rgb), ${a})`;

function errorMessage(err, fallback = "Request failed.") {
  if (!err) return fallback;
  if (typeof err === "string") return err;
  if (typeof err.message === "string") return err.message;
  if (typeof err.error?.message === "string") return err.error.message;
  try { return JSON.stringify(err); } catch { return fallback; }
}

// ── Cloud Function proxies ────────────────────────────────────────────────────
async function callCoach(messages, lang, planningContext) {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("Authentication required.");
  const res = await fetch(COACH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ messages, lang, planningContext }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(errorMessage(data.error, `Coach HTTP ${res.status}`));
  if (typeof data.answer === "string") return data;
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

function renderEnginePlanText(blueprint, lang = "en") {
  if (!blueprint) return "";
  const coach = coachLocale(lang);
  const ui = coach.ui;
  const doc = coach.planDocument;
  const targets = blueprint.weekTargets ?? {};
  const inputs = blueprint.engineInputs ?? {};
  const preferredLongRunDay = inputs.preferredLongRunDay ?? inputs.macroWeek?.preferredLongRunDay;
  const longRun = (preferredLongRunDay && blueprint.planItems?.find(item => item.type === "long" && item.day === preferredLongRunDay))
    || [...(blueprint.planItems ?? [])].reverse().find(item => item.type === "long")
    || blueprint.planItems?.find(item => item.type === "long");
  const moderateCount = blueprint.planItems?.filter(item => item.intensity === "moderate").length ?? 0;
  const highCount = blueprint.planItems?.filter(item => item.intensity === "high").length ?? 0;
  const easyCount = blueprint.planItems?.filter(item => item.intensity === "low").length ?? 0;
  const activeCount = Math.max(1, easyCount + moderateCount + highCount);
  const riskText = blueprint.riskFlags?.length
    ? blueprint.riskFlags.map(flag => `- ${localizeRiskFlag(flag, lang)}`).join("\n")
    : ui.noMajorRisk;
  const vertical = inputs.verticalModel;
  const verticalLine = vertical
    ? ` ${doc.raceVertRate(vertical.raceVertPerKm ?? 0, targets.totalVertM ?? 0)}`
    : "";
  const macro = inputs.macroWeek;
  const level = inputs.levelAssessment;
  const macroLine = macro
    ? ` ${doc.macroLine(macro.macroWeek ?? "?", localizePhase(macro.phase ?? blueprint.block, lang), macro.plannedKm ?? 0, macro.plannedVertM ?? 0)}`
    : "";
  const levelLine = level
    ? ` ${doc.levelLine(level.planningLevel ?? coach.riskLevels.unknown, level.selfDeclaredLevel ?? coach.riskLevels.unknown, level.inferredLevel ?? coach.riskLevels.unknown, level.confidence ?? "?")}`
    : "";
  const execution = inputs.executionAssessment;
  const executionLine = execution
    ? ` ${doc.executionLine(execution.executionScore ?? "?", execution.compensatedCount ?? 0, execution.overCompletedCount ?? 0, execution.underCapacity, localizeEngineValue(execution.recommendation, lang))}`
    : "";

  const dayLines = (blueprint.planItems ?? []).map(item => {
    const label = localizeDay(item.day, lang);
    const km = item.targetKm > 0 ? `${item.targetKm}km` : "0km";
    const vert = item.targetVertM > 0 ? `D+${item.targetVertM}m` : "D+0m";
    const mins = item.targetDurationMin > 0 ? `${item.targetDurationMin}min` : "0min";
    return `**${label}:** ${localizePlanType(item.type, lang)} - ${km}, ${mins}, ${vert}. ${localizePlanNote(item.note, lang)}`;
  }).join("\n\n");

  return `# ${doc.title} · ${blueprint.targetWeekId ?? ""}

## ${doc.engineAssessment}
${ui.planSourceOfTruth} ${doc.block}: ${localizePhase(blueprint.block, lang)}; ${doc.riskLevel}: ${localizeRiskLevel(blueprint.riskLevel, lang)}; ${doc.targetLoad}: ${targets.totalKm ?? 0}km / D+${targets.totalVertM ?? 0}m.${verticalLine}${macroLine}${levelLine}${executionLine}

## ${doc.riskFlags}
${riskText}

## ${doc.structure}
${dayLines}

## ${doc.keyMetrics}
- ${doc.targetVolume}: ${targets.totalKm ?? 0}km
- ${doc.targetVertical}: ${targets.totalVertM ?? 0}m
- ${doc.longRun}: ${longRun?.targetKm ?? 0}km ${doc.onDay} ${localizeDay(longRun?.day, lang)}
- ${doc.intensityDistribution}: ${Math.round((easyCount / activeCount) * 100)}% ${doc.easy} / ${Math.round((moderateCount / activeCount) * 100)}% ${doc.moderate} / ${Math.round((highCount / activeCount) * 100)}% ${doc.hard}

## ${doc.coachNote}
${ui.coachNote}`;
}

function localizeDay(day, lang = "en") {
  return coachLocale(lang).planDays[day] ?? "N/A";
}

function localizePlanType(type, lang = "en") {
  return coachLocale(lang).planTypes[type] ?? type ?? (lang === "vi" ? "Kế hoạch" : "Plan");
}

function localizeIntensity(value, lang = "en") {
  return coachLocale(lang).intensities[value] ?? String(value ?? "").toUpperCase();
}

function localizeRiskLevel(value, lang = "en") {
  const copy = coachLocale(lang).riskLevels;
  return copy[value] ?? value ?? copy.unknown;
}

function localizePhase(value, lang = "en") {
  return coachLocale(lang).phases[value] ?? value ?? coachLocale(lang).phases.Base;
}

function localizeEngineValue(value, lang = "en") {
  if (lang !== "vi") return value ?? "n/a";
  return String(value ?? "chưa có").replaceAll("_", " ");
}

function localizeRiskFlag(flag, lang = "en") {
  return coachLocale(lang).riskFlags[flag] ?? String(flag).replaceAll("_", " ");
}

function localizeMacroFocus(focus, lang = "en") {
  const copy = coachLocale(lang).macroFocus;
  return {
    "aerobic foundation and durable frequency": copy.aerobicFoundation,
    "progress volume and climbing durability": copy.climbingDurability,
    "progress aerobic volume": copy.aerobicVolume,
    "race-specific vertical endurance and long-run specificity": copy.verticalEndurance,
    "highest sustainable endurance load": copy.sustainableLoad,
    "absorb load and keep aerobic consistency": copy.absorbLoad,
    "reduce fatigue while preserving rhythm": copy.reduceFatigue,
  }[focus] ?? (focus ? String(focus).replaceAll("_", " ") : copy.default);
}

function renderStoredPlanText(plan, lang = "en") {
  if (!plan) return "";
  const blueprint = {
    ...(plan.engineBlueprint ?? {}),
    targetWeekId: plan.weekId ?? plan.engineBlueprint?.targetWeekId,
    planItems: plan.planItems ?? plan.engineBlueprint?.planItems ?? [],
    weekTargets: plan.weekTargets ?? plan.engineBlueprint?.weekTargets ?? {},
    block: plan.engineBlueprint?.block ?? plan.block ?? "Plan",
    riskLevel: plan.engineBlueprint?.riskLevel ?? plan.riskLevel ?? "unknown",
    riskFlags: plan.engineBlueprint?.riskFlags ?? plan.riskFlags ?? [],
    engineInputs: plan.engineBlueprint?.engineInputs ?? {},
  };
  return renderEnginePlanText(blueprint, lang);
}

function buildSmartSuggestions(messages, lang, fallback = []) {
  const suggestions = coachLocale(lang).smartSuggestions;
  const lastAssistant = [...messages].reverse().find(m => m.role === "assistant" && m.id !== "greet");
  if (!lastAssistant?.content) return fallback;
  const text = lastAssistant.content.toLowerCase();
  const picks = [];
  const add = (value) => {
    if (value && !picks.includes(value)) picks.push(value);
  };

  if (text.includes("readiness") || text.includes("sẵn sàng") || text.includes("recovery")) {
    add(suggestions.readinessDrop);
  }
  if (text.includes("sleep") || text.includes("stress") || text.includes("recovery") || text.includes("missing data")) {
    add(suggestions.trackRecovery);
  }
  if (text.includes("vertical") || text.includes("vert") || text.includes("d+")) {
    add(suggestions.addVertical);
  }
  if (text.includes("long run") || text.includes("long-run") || text.includes("chạy dài")) {
    add(suggestions.progressLongRun);
  }
  if (text.includes("race") || text.includes("ccc") || text.includes("utmb") || text.includes("target")) {
    add(suggestions.raceBlocker);
  }
  if (text.includes("risk") || text.includes("red flag") || text.includes("critical") || text.includes("injury")) {
    add(suggestions.fixRisk);
  }
  if (text.includes("plan") || text.includes("immediate action") || text.includes("next week")) {
    add(suggestions.planStructure);
  }

  add(suggestions.next48Hours);
  add(suggestions.priorities);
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
- Multiple workouts on the same day are valid and important. Preserve every workout independently.
- An easy run may be paired with Core/Strength or Cross-train on the same day.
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
- Recovery context: ${weekly?.avgSleepHours ?? 7}h sleep · stress ${weekly?.avgStressLevel ?? 5}/10 · ${weekly?.recoveryIssueDays ?? 0} reported issue day(s)
- Recovery contract: no report means normal (7h sleep, stress 5). Treat this as low-weight, penalty-only context and never let it override the deterministic plan by itself.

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
- All 7 days (mon–sun) must be represented. Multiple planItems may share a day.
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
const PLAN_FEEDBACK_OPTIONS = ["too_easy", "too_hard", "need_more_vert", "prefer_longer_long_run", "too_much_intensity", "prefer_more_recovery"];
const FULL_PLAN_FEEDBACK_OPTIONS = ["more_volume", "less_volume", "more_vert", "longer_long_runs", "more_recovery", "longer_taper"];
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
    <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-2)" }}>
      <span style={{ fontFamily: "var(--z-font-mono)", fontSize: 11, letterSpacing: "0.16em", color: "var(--z-muted)", textTransform: "uppercase" }}>{children}</span>
      <span style={{ flex: 1, height: 1, background: "var(--z-border)", minWidth: 8 }} />
      {why && <span style={{ fontFamily: "var(--z-font-mono)", fontSize: 9, color: "var(--z-dim)", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{why}</span>}
    </div>
  );
}

// ── History plan card (prototype card style) ──────────────────────────────────
function PlanCard({ plan, t, s, sessionSignals = [], lang = "en" }) {
  const [expanded, setExpanded] = useState(false);
  const date    = plan.generatedAt?.toDate?.() ?? new Date();
  const dateStr = date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const execution = plan.planItems?.length
    ? matchPlanToActuals(plan.planItems, plan.weekId ?? getWeekId(), sessionSignals)
    : null;

  return (
    <motion.div style={C.planCard} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--z-space-25)" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-2)", flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", fontWeight: 600, letterSpacing: "0.08em" }}>
              {plan.weekId}
            </span>
            <span style={{ fontSize: 9, color: plan.source === "chat" ? "var(--z-muted)" : "var(--z-dim)",
              background: tint("accent", 0.06), border: `1px solid ${tint("accent", 0.14)}`,
              borderRadius: "var(--z-radius-pill)", padding: "var(--z-space-05) var(--z-space-2)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em" }}>
              {plan.source === "chat" ? "CHAT" : "PLAN"}
            </span>
            <span style={{ fontSize: 9, color: "var(--z-indigo)", background: tint("indigo", 0.08),
              border: `1px solid ${tint("indigo", 0.2)}`, borderRadius: "var(--z-radius-pill)", padding: "var(--z-space-05) var(--z-space-2)",
              fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em" }}>
              V{Math.max(1, Number(plan.planVersion) || 1)}
            </span>
            {plan.supersededByPlanId && (
              <span style={{ fontSize: 9, color: "var(--z-amber)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.05em" }}>
                {lang === "vi" ? "ĐÃ KẾ THỪA" : "SUPERSEDED"}
              </span>
            )}
            {plan.status === "active" && (
              <span style={{ fontSize: 9, color: "var(--z-accent)", background: tint("accent", 0.12),
                border: `1px solid ${tint("accent", 0.28)}`, borderRadius: "var(--z-radius-pill)", padding: "var(--z-space-05) var(--z-space-2)",
                fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em" }}>{s.ui.active}</span>
            )}
          </div>
          <div style={{ fontSize: 10.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", marginTop: "var(--z-space-15)" }}>{dateStr}</div>
          {plan.weekTargets && (
            <div style={{ fontSize: 10.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", marginTop: "var(--z-space-1)" }}>
              {plan.weekTargets.totalKm}km · {plan.weekTargets.sessionCount} {s.ui.sessions}
            </div>
          )}
        </div>
        <button style={C.ghostBtn} onClick={() => setExpanded(e => !e)}>
          {expanded ? t.coach.historyClose : t.coach.historyView}
        </button>
      </div>
      {execution && (
        <div style={{ marginTop: "var(--z-space-3)" }}>
          <AdherenceBadge weekSummary={execution.weekSummary} s={s} />
        </div>
      )}
      <div style={{ marginTop: "var(--z-space-3)" }}>
        <PlanIntelligencePanel plan={plan} compact lang={lang} />
      </div>
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden" }}>
            <div style={{ marginTop: "var(--z-space-3)", paddingTop: "var(--z-space-3)", borderTop: "1px solid var(--z-border-muted)" }}>
              <pre style={{ fontSize: 12, color: "var(--z-t2)", fontFamily: "var(--z-font-mono)",
                whiteSpace: "pre-wrap", lineHeight: 1.65, margin: 0 }}>
                {renderStoredPlanText(plan, lang)}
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

function fmtDayDate(date, lang = "en") {
  if (!date) return "";
  return date.toLocaleDateString(lang === "vi" ? "vi-VN" : "en-GB", { day: "numeric", month: "short", timeZone: "Asia/Ho_Chi_Minh" });
}

function PlanItemRow({ item, status, actualKm, actual, s, expanded, onToggle, weekId, lang = "en" }) {
  const isVi = lang === "vi";
  const ui = s.ui;
  const tok    = TYPE_TOK[item.type] ?? "dim";
  const col    = cvar(tok);
  const rest   = item.type === "rest";
  const isToday = status === "today";
  const dayLbl = s.planDays[item.day] ?? item.day.toUpperCase();
  const typLbl = s.planTypes[item.type] ?? item.type;
  const stCol  = status ? cvar(STATUS_TOK[status] ?? "dim") : null;
  const actuals = Array.isArray(item.actuals) ? item.actuals : [];
  const actualDurationMin = Number(item.actualDurationMin ?? 0) > 0
    ? Number(item.actualDurationMin)
    : Math.round(Number(actual?.durationSec ?? 0) / 60);
  const actualVertM = Number(item.actualVertM ?? actual?.elevationGainM ?? 0);
  const actualLabel = item.targetKm > 0 ? `${actualKm ?? 0}km` : `${actualDurationMin}′`;

  const statusLabel = status === "missed"   ? ui.missed
    : status === "done"     ? `✓ ${actualLabel}`
    : status === "short"    ? `↓ ${actualLabel}`
    : status === "over"     ? `↑ ${actualLabel}`
    : status === "bonus"    ? `+ ${actualKm}km`
    : status === "today"    ? ui.today
    : null;

  return (
    <div onClick={onToggle}
      style={{ display: "flex", alignItems: "stretch", gap: "var(--z-space-3)", cursor: onToggle ? "pointer" : "default",
        background: isToday ? tint("accent", 0.05) : "var(--z-card)",
        border: `1px solid ${isToday ? tint("accent", 0.3) : "var(--z-border)"}`,
        borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-25) var(--z-space-35)", opacity: rest ? 0.72 : 1, marginBottom: "var(--z-space-15)" }}>
      {/* day column */}
      <div style={{ width: 30, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "var(--z-space-1)" }}>
        <span style={{ fontSize: 10.5, color: isToday ? "var(--z-accent)" : "var(--z-muted)",
          fontFamily: "var(--z-font-mono)", fontWeight: isToday ? 700 : 400 }}>{dayLbl}</span>
        {weekId && <span style={{ fontSize: 8.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>{fmtDayDate(planDayDate(weekId, item.day), lang)}</span>}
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
      <div style={{ flex: 1, minWidth: 0, borderLeft: `2px solid ${rest ? "var(--z-border-muted)" : tint(tok, 0.5)}`, paddingLeft: "var(--z-space-3)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--z-space-2)" }}>
          <span style={{ fontSize: 12.5, color: "var(--z-t1)", fontWeight: 500 }}>{typLbl}</span>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-2)", flexShrink: 0 }}>
            {item.intensity && item.intensity !== "none" && (
              <span style={{ fontSize: 8.5, color: col, letterSpacing: "0.06em", fontFamily: "var(--z-font-mono)",
                background: tint(tok, 0.12), border: `1px solid ${tint(tok, 0.28)}`, borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-05) var(--z-space-15)" }}>
                {localizeIntensity(item.intensity, lang)}
              </span>
            )}
            {statusLabel && <span style={{ fontSize: 10.5, color: stCol, fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" }}>{statusLabel}</span>}
            {onToggle && <span style={{ fontSize: 8, color: "var(--z-border-muted)" }}>{expanded ? "▲" : "▼"}</span>}
          </div>
        </div>
        {item.note && (
          <p style={{ fontSize: 10.5, color: "var(--z-muted)", lineHeight: 1.4, margin: "var(--z-space-1) var(--z-space-0) var(--z-space-0)",
            ...(expanded ? {} : { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }) }}>
            {localizePlanNote(item.note, lang)}
          </p>
        )}
        {!rest && (item.targetKm > 0 || item.targetDurationMin > 0 || item.targetVertM > 0) && (
          <div style={{ display: "flex", gap: "var(--z-space-3)", marginTop: "var(--z-space-15)", flexWrap: "wrap" }}>
            {item.targetKm > 0 && <span style={{ fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>{item.targetKm} km</span>}
            {item.targetDurationMin > 0 && <span style={{ fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>{item.targetDurationMin}′</span>}
            {item.targetVertM > 0 && <span style={{ fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>D+{item.targetVertM} m</span>}
          </div>
        )}
        {/* actual (when expanded + done) */}
        {expanded && actual && (
          <div style={{ marginTop: "var(--z-space-2)", paddingTop: "var(--z-space-2)", borderTop: "1px solid var(--z-border-muted)" }}>
            <div style={{ display: "flex", gap: "var(--z-space-3)", flexWrap: "wrap" }}>
              <span style={{ fontSize: 10.5, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)" }}>{ui.actual}: {actualKm ?? actual.distanceKm}km</span>
              {actualDurationMin > 0 && <span style={{ fontSize: 10.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)" }}>{actualDurationMin}min</span>}
              {actual.avgHr > 0 && actuals.length <= 1 && <span style={{ fontSize: 10.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)" }}>HR {actual.avgHr}</span>}
              {actualVertM > 0 && <span style={{ fontSize: 10.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)" }}>D+{actualVertM}m</span>}
              {actuals.length > 1 && <span style={{ fontSize: 10.5, color: "var(--z-indigo)", fontFamily: "var(--z-font-mono)" }}>{actuals.length} activities</span>}
            </div>
            {actuals.length > 1 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-1)", marginTop: "var(--z-space-2)" }}>
                {actuals.map((act, idx) => (
                  <div key={act.derivedFromId ?? act.activityId ?? act.providerActivityId ?? idx}
                    style={{ display: "flex", gap: "var(--z-space-2)", flexWrap: "wrap", fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>
                    <span>#{idx + 1}</span>
                    <span>{act.activityType ?? "Activity"}</span>
                    <span>{Number(act.distanceKm ?? 0)}km</span>
                    {Number(act.elevationGainM ?? 0) > 0 && <span>D+{Math.round(Number(act.elevationGainM ?? 0))}m</span>}
                    {Number(act.durationSec ?? 0) > 0 && <span>{Math.round(Number(act.durationSec ?? 0) / 60)}min</span>}
                  </div>
                ))}
              </div>
            )}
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
    <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-3)", background: "var(--z-card)",
      border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-35) var(--z-space-4)" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: "var(--z-space-1)" }}>
        <span style={{ fontSize: 26, fontFamily: "var(--z-font-mono)", fontWeight: 500, color: col, lineHeight: 1 }}>{completedCount}</span>
        <span style={{ fontSize: 13, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>/ {plannedActiveCount}</span>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 10, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em", marginBottom: "var(--z-space-15)" }}>
          {(s.adherenceTitle ?? "").toUpperCase()} · {s.adherenceOf}
        </div>
        <div style={{ display: "flex", gap: "var(--z-space-1)" }}>
          {Array.from({ length: plannedActiveCount }, (_, i) => (
            <span key={i} style={{ flex: 1, height: 5, borderRadius: "var(--z-radius-sm)", background: i < completedCount ? "var(--z-accent)" : "var(--z-border-muted)" }} />
          ))}
        </div>
      </div>
      <span style={{ fontSize: 13, color: col, fontFamily: "var(--z-font-mono)", fontWeight: 500 }}>{adherencePct}%</span>
    </div>
  );
}

function WeekExecutionPanel({ plan, adherence, onOpenPlan, onReviewWeek, lang = "en" }) {
  const { t } = useLang();
  const ui = t.coach.ui;
  if (!plan?.planItems?.length) return null;
  const isVi = lang === "vi";
  const dayResults = adherence?.dayResults ?? plan.planItems;
  const todayKey = dayKeyForToday(plan.weekId);
  const today = dayResults.find(item => item.day === todayKey);
  const next = dayResults.find(item => ["today", "upcoming"].includes(item.status) && item.type !== "rest")
    ?? dayResults.find(item => item.type !== "rest" && !["done", "over", "short"].includes(item.status));
  const focus = today?.type !== "rest" ? today : next ?? today;
  const label = focus?.day === todayKey ? ui.today : ui.nextSession;
  const status = focus?.status ? (isVi ? {
    done: ui.done, short: ui.short, over: ui.over, missed: ui.missed, today: ui.today, upcoming: ui.upcoming,
  }[focus.status] ?? String(focus.status).toUpperCase() : String(focus.status).toUpperCase()) : "";
  return (
    <section style={C.executionCard}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--z-space-25)", alignItems: "baseline", flexWrap: "wrap" }}>
        <span style={C.executionKicker}>{plan.weekId} · {label}</span>
        {status && <span style={C.executionStatus}>{status}</span>}
      </div>
      <div style={C.executionTitle}>{localizePlanType(focus?.type, lang)}{focus?.day ? ` · ${localizeDay(focus.day, lang)}` : ""}</div>
      <div style={C.executionMetrics}>
        <span>{numFmt(focus?.targetKm)}km</span>
        <span>{Math.round(Number(focus?.targetDurationMin) || 0)}′</span>
        <span>D+{numFmt(focus?.targetVertM)}m</span>
      </div>
      {focus?.note && <p style={C.executionNote}>{localizePlanNote(focus.note, lang)}</p>}
      <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--z-space-25)", alignItems: "center", flexWrap: "wrap" }}>
        {adherence?.weekSummary && <div style={C.executionProgress}>{adherence.weekSummary.completedCount}/{adherence.weekSummary.plannedActiveCount} {ui.sessions} · {adherence.weekSummary.adherencePct}%</div>}
        <div style={{ display: "flex", gap: "var(--z-space-2)", flexWrap: "wrap", justifyContent: "flex-end" }}>
          <button type="button" onClick={onReviewWeek} style={C.executionReviewBtn}>{ui.reviewThisWeek}</button>
          <button type="button" onClick={onOpenPlan} style={C.executionPlanBtn}>{ui.planArchitecture}</button>
        </div>
      </div>
    </section>
  );
}

function dayKeyForToday(weekId) {
  const monday = weekIdToDayDate(weekId);
  if (!monday) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today - monday) / 86400000);
  return Object.entries(DAY_OFFSET).find(([, offset]) => offset === diff)?.[0] ?? null;
}

// ── Chat bubble (prototype) ───────────────────────────────────────────────────
function PlanIntelligencePanel({ plan, blueprint, compact = false, lang = "en" }) {
  const { t } = useLang();
  const ui = t.coach.ui;
  const bp = blueprint ?? plan?.engineBlueprint ?? {};
  const inputs = bp.engineInputs ?? {};
  const macro = plan?.macroWeek ?? inputs.macroWeek;
  const level = plan?.levelAssessment ?? inputs.levelAssessment;
  const execution = plan?.executionAssessment?.summary
    ? {
        executionScore: plan.executionAssessment.summary.executionScore,
        capacityEvidence: plan.executionAssessment.summary.capacityEvidence,
        compensatedCount: plan.executionAssessment.summary.compensatedCount,
        overCompletedCount: plan.executionAssessment.summary.overCompletedCount,
        underCapacity: plan.executionAssessment.summary.underCapacity,
        availabilityMiss: plan.executionAssessment.summary.availabilityMiss,
        recommendation: plan.executionAssessment.summary.recommendation,
      }
    : inputs.executionAssessment;
  const vertical = inputs.verticalModel;
  const profileCompleteness = inputs.profileCompleteness;
  const hasAny = macro || level || execution || vertical || profileCompleteness;
  if (!hasAny) return null;

  const isVi = lang === "vi";
  const rows = [
    macro && {
      key: "macro",
      label: "MACRO",
      value: `${macro.phase ?? macro.block ?? "Block"} ${macro.macroWeek ? `W${macro.macroWeek}` : ""}`,
      detail: `${numFmt(macro.plannedKm)}km / D+${numFmt(macro.plannedVertM)}m`,
    },
    level && {
      key: "level",
      label: "LEVEL",
      value: `${level.planningLevel ?? "unknown"}`,
      detail: `self ${level.selfDeclaredLevel ?? "?"} · inferred ${level.inferredLevel ?? "?"} · ${level.confidence ?? "?"}/100`,
    },
    execution && {
      key: "execution",
      label: "EXECUTION",
      value: execution.recommendation ?? "needs_more_data",
      detail: `score ${execution.executionScore ?? "?"}/100 · comp ${execution.compensatedCount ?? 0} · over ${execution.overCompletedCount ?? 0}`,
    },
    vertical && {
      key: "vertical",
      label: "D+",
      value: `${numFmt(vertical.raceVertPerKm)}m/km race`,
      detail: `week target D+${numFmt(bp.weekTargets?.totalVertM)}m`,
    },
    profileCompleteness && {
      key: "profile",
      label: "PROFILE",
      value: `${profileCompleteness.score ?? "?"}/100`,
      detail: profileCompleteness.missing?.length
        ? `missing ${profileCompleteness.missing.slice(0, 3).join(", ")}`
        : "profile guard clear",
    },
  ].filter(Boolean);

  return (
    <section style={{ background: "rgba(var(--z-bg-rgb), 0.18)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-lg)", padding: compact ? 10 : 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "var(--z-space-2)", marginBottom: "var(--z-space-25)" }}>
        <span style={{ fontSize: 10, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.12em", fontWeight: 700 }}>{ui.engineContext}</span>
        <span style={{ fontSize: 9.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" }}>
          {bp.block ?? "Block"} · {bp.riskLevel ?? "risk n/a"}
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: compact ? "1fr" : "repeat(2, minmax(0, 1fr))", gap: "var(--z-space-2)" }}>
        {rows.map(row => (
          <div key={row.key} style={{ border: "1px solid var(--z-border)", background: "var(--z-card)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25) var(--z-space-25)", minWidth: 0 }}>
            <div style={{ fontSize: 8.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.1em", marginBottom: "var(--z-space-15)" }}>{row.label}</div>
            <div style={{ fontSize: 12.5, color: "var(--z-t1)", fontFamily: "var(--z-font-mono)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{row.value}</div>
            <div style={{ fontSize: 10, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", marginTop: "var(--z-space-1)", lineHeight: 1.35 }}>{row.detail}</div>
          </div>
        ))}
      </div>
      {execution?.underCapacity && (
        <div style={{ marginTop: "var(--z-space-2)", fontSize: 10.5, color: "var(--z-amber)", fontFamily: "var(--z-font-mono)", lineHeight: 1.45 }}>
          {ui.underCapacity}
        </div>
      )}
      {execution?.capacityEvidence && !execution?.underCapacity && (
        <div style={{ marginTop: "var(--z-space-2)", fontSize: 10.5, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", lineHeight: 1.45 }}>
          {ui.capacityEvidence}
        </div>
      )}
    </section>
  );
}

function PlanOverviewPanel({ planningModule, compact = false, lang = "en" }) {
  const { t } = useLang();
  const ui = t.coach.ui;
  if (!planningModule) return null;
  const isVi = lang === "vi";
  const rel = planningModule.relationship ?? {};
  const timeline = planningModule.timeline ?? {};
  const race = planningModule.targetRace ?? {};
  const rationale = planningModule.rationale ?? {};
  const visibleWeeks = timeline.visibleWeeks ?? [];
  const deltaColor = rel.adjustmentDirection === "above_macro"
    ? "var(--z-accent)"
    : rel.adjustmentDirection === "below_macro"
    ? "var(--z-amber)"
    : "var(--z-muted)";
  const deltaPrefix = rel.kmDelta > 0 ? "+" : "";

  return (
    <section style={{ background: "rgba(var(--z-accent-rgb), 0.045)", border: `1px solid ${tint("accent", 0.18)}`, borderRadius: "var(--z-radius-lg)", padding: compact ? 10 : 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "var(--z-space-2)", marginBottom: "var(--z-space-25)" }}>
        <span style={{ fontSize: 10, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.12em", fontWeight: 700 }}>
          {ui.longTermPlan}
        </span>
        <span style={{ fontSize: 9.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" }}>
          {timeline.currentMacroWeek ?? 1}/{timeline.totalWeeks ?? "?"} {ui.weeks}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: compact ? "1fr" : "1fr 1fr", gap: "var(--z-space-2)" }}>
        <div style={C.overviewCell}>
          <span style={C.overviewLabel}>{ui.target}</span>
          <span style={C.overviewValue}>{race.name || ui.raceTarget}</span>
          <span style={C.overviewDetail}>{numFmt(race.distanceKm)}km · D+{numFmt(race.verticalGainM)}m</span>
        </div>
        <div style={C.overviewCell}>
          <span style={C.overviewLabel}>{ui.thisWeekRole}</span>
          <span style={C.overviewValue}>{localizeEngineValue(rel.weeklyPlanRole ?? "weekly_slice", lang)}</span>
          <span style={C.overviewDetail}>{rel.macroPhase ?? "Base"} · macro W{timeline.currentMacroWeek ?? "?"}</span>
        </div>
        <div style={C.overviewCell}>
          <span style={C.overviewLabel}>{ui.macroTarget}</span>
          <span style={C.overviewValue}>{numFmt(rel.macroTargetKm)}km · D+{numFmt(rel.macroTargetVertM)}m</span>
          <span style={C.overviewDetail}>{ui.parentPlan}</span>
        </div>
        <div style={C.overviewCell}>
          <span style={C.overviewLabel}>{ui.weeklyAdjusted}</span>
          <span style={{ ...C.overviewValue, color: deltaColor }}>{numFmt(rel.adjustedTargetKm)}km · D+{numFmt(rel.adjustedTargetVertM)}m</span>
          <span style={C.overviewDetail}>{deltaPrefix}{numFmt(rel.kmDelta)}km · {rel.kmDeltaPct ?? 0}% vs macro</span>
        </div>
      </div>

      {visibleWeeks.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(visibleWeeks.length, 4)}, minmax(0, 1fr))`, gap: "var(--z-space-15)", marginTop: "var(--z-space-25)" }}>
          {visibleWeeks.slice(0, 4).map(week => (
            <div key={week.weekId} style={{
              border: `1px solid ${week.isCurrent ? "var(--z-accent)" : "var(--z-border-muted)"}`,
              background: week.isCurrent ? tint("accent", 0.08) : "rgba(var(--z-card-rgb), 0.58)",
              borderRadius: "var(--z-radius-sm)",
              padding: "var(--z-space-2) var(--z-space-15)",
              minWidth: 0,
            }}>
              <div style={{ fontSize: 8.5, color: week.isCurrent ? "var(--z-accent)" : "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em" }}>W{week.macroWeek}</div>
              <div style={{ fontSize: 10.5, color: "var(--z-t1)", fontFamily: "var(--z-font-mono)", marginTop: "var(--z-space-1)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{localizePhase(week.phase, lang)}</div>
              <div style={{ fontSize: 9.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", marginTop: "var(--z-space-1)" }}>{numFmt(week.plannedKm)}km</div>
            </div>
          ))}
        </div>
      )}

      {rationale.summary && (
        <div style={{ marginTop: "var(--z-space-25)", fontSize: 10.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", lineHeight: 1.45 }}>
          {rationale.summary}
        </div>
      )}
    </section>
  );
}

function RaceRoadmapPanel({ planningModule, compact = false, lang = "en" }) {
  const { t } = useLang();
  const ui = t.coach.ui;
  if (!planningModule) return null;
  const isVi = lang === "vi";
  const race = planningModule.targetRace ?? {};
  const weeks = planningModule.macroPlan?.weeks ?? planningModule.roadmap ?? [];
  const currentWeekId = planningModule.targetWeekId ?? planningModule.relationship?.macroWeekId;
  if (!weeks.length) return null;
  const peakKm = Math.max(1, ...weeks.map(w => Number(w.plannedKm) || 0));
  const phaseColors = {
    Base: "var(--z-accent)",
    Build: "var(--z-amber)",
    Recovery: "var(--z-muted)",
    Peak: "var(--z-red)",
    Taper: "var(--z-dim)",
    Race: "var(--z-accent)",
  };
  const currentIndex = Math.max(0, weeks.findIndex(w => w.weekId === currentWeekId));
  const compactStart = Math.max(0, currentIndex - 1);
  const displayWeeks = compact ? weeks.slice(compactStart, compactStart + 6) : weeks.slice(0, 16);

  return (
    <section style={C.roadmapBox}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "var(--z-space-25)", marginBottom: "var(--z-space-25)" }}>
        <div style={{ minWidth: 0 }}>
          <div style={C.roadmapTitle}>{ui.planArchitecture}</div>
          <div style={C.roadmapSub}>{race.name || ui.raceTarget} · {displayWeeks.length} {ui.weeksToExecute}</div>
        </div>
        <div style={C.roadmapRace}>{numFmt(race.distanceKm)}km · D+{numFmt(race.verticalGainM)}m</div>
      </div>

      <div style={C.roadmapRail}>
        {displayWeeks.map(week => {
          const current = week.weekId === currentWeekId;
          const phase = week.phase ?? week.block ?? "Base";
          const color = phaseColors[phase] ?? "var(--z-muted)";
          const width = Math.max(18, Math.round(((Number(week.plannedKm) || 0) / peakKm) * 100));
          return (
            <div key={week.weekId} style={{ ...C.roadmapWeek, borderColor: current ? "var(--z-accent)" : "var(--z-border-muted)", background: current ? tint("accent", 0.08) : "rgba(var(--z-card-rgb), 0.62)" }}>
              <div style={C.roadmapWeekHead}>
                <div style={{ minWidth: 0 }}>
                  <span style={C.roadmapWeekNo}>W{week.macroWeek} · {week.weekId}</span>
                  <div style={{ ...C.roadmapPhase, color }}>{localizePhase(phase, lang)}{current ? ` · ${ui.current}` : ""}</div>
                </div>
                <div style={C.roadmapMetrics}>
                  <strong>{numFmt(week.plannedKm)}km</strong>
                  <span>D+{numFmt(week.plannedVertM)}m</span>
                  <span>{ui.long.toLowerCase()} {numFmt(week.longRunKm)}km</span>
                </div>
              </div>
              <div style={C.roadmapBarTrack}><span style={{ ...C.roadmapBar, width: `${width}%`, background: color }} /></div>
              <div style={C.roadmapFocus}>{localizeMacroFocus(week.focus, lang)}</div>
            </div>
          );
        })}
        <div style={C.roadmapRaceNode}>
          <div>
            <div style={C.roadmapWeekNo}>{ui.raceDay}</div>
            <div style={C.roadmapPhase}>{race.name || ui.raceTarget}</div>
          </div>
          <div style={C.roadmapRaceDot} />
        </div>
      </div>

      <div style={C.roadmapLegend}>
        {["Base", "Build", "Recovery", "Peak", "Taper"].map(phase => (
          <span key={phase} style={{ display: "inline-flex", alignItems: "center", gap: "var(--z-space-1)" }}>
            <i style={{ width: 6, height: 6, borderRadius: "var(--z-radius-sm)", background: phaseColors[phase], display: "inline-block" }} />
            {localizePhase(phase, lang)}
          </span>
        ))}
      </div>
      {planningModule.planningCalendar?.secondaryRegistered?.length > 0 && (() => {
        const calendar = planningModule.planningCalendar;
        const nextRace = calendar.secondaryRegistered[0];
        const bridge = calendar.nextConstraint;
        return (
          <div style={{ marginTop: "var(--z-space-25)", padding: "var(--z-space-25) var(--z-space-25)", borderRadius: "var(--z-radius-md)", background: tint("indigo", 0.06), border: `1px solid ${tint("indigo", 0.18)}` }}>
            <div style={{ fontSize: 9, color: "var(--z-indigo)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em", marginBottom: "var(--z-space-1)" }}>
              {isVi ? "REGISTERED RACE TIẾP THEO · RÀNG BUỘC" : "NEXT REGISTERED RACE · CONSTRAINT"}
            </div>
            <div style={{ fontSize: 11, color: "var(--z-t1)", fontFamily: "var(--z-font-mono)" }}>
              {nextRace.name} · {numFmt(nextRace.distanceKm)}km
            </div>
            {bridge && (
              <div style={{ fontSize: 10, color: bridge.risk === "high" ? "var(--z-amber)" : "var(--z-muted)", marginTop: "var(--z-space-1)" }}>
                {bridge.gapDays} {isVi ? "ngày sau primary" : "days after primary"} · {bridge.mode.replaceAll("_", " ")}
              </div>
            )}
          </div>
        );
      })()}
    </section>
  );
}

function FullPlanIntelligencePanel({ planningModule, lang = "en" }) {
  const { t } = useLang();
  const ui = t.coach.ui;
  if (!planningModule) return null;
  const isVi = lang === "vi";
  const weeks = planningModule.macroPlan?.weeks ?? planningModule.roadmap ?? [];
  if (!weeks.length) return null;
  const race = planningModule.targetRace ?? {};
  const strategy = planningModule.macroPlan?.strategy ?? {};
  const level = planningModule.levelAssessment ?? planningModule.macroPlan?.levelAssessment ?? {};
  const baseline = weeks[0] ?? {};
  const peak = weeks.reduce((best, week) => Number(week.plannedKm) > Number(best?.plannedKm ?? 0) ? week : best, weeks[0]);
  const recoveryWeeks = weeks.filter(week => week.phase === "Recovery").length;
  const taperWeeks = weeks.filter(week => week.phase === "Taper").length;
  const totalKm = weeks.reduce((sum, week) => sum + (Number(week.plannedKm) || 0), 0);
  const totalVertM = weeks.reduce((sum, week) => sum + (Number(week.plannedVertM) || 0), 0);
  const maxLongRun = Math.max(0, ...weeks.map(week => Number(week.longRunKm) || 0));
  const progressionPct = Number(baseline.plannedKm) > 0
    ? Math.round(((Number(peak.plannedKm) - Number(baseline.plannedKm)) / Number(baseline.plannedKm)) * 100)
    : 0;
  const raceVertRate = Number(race.distanceKm) > 0 ? Math.round((Number(race.verticalGainM) / Number(race.distanceKm)) * 10) / 10 : 0;
  const rows = [
    {
      label: ui.loadCurve,
      value: `${numFmt(baseline.plannedKm)} → ${numFmt(peak.plannedKm)}km`,
      detail: `${progressionPct >= 0 ? "+" : ""}${progressionPct}% · peak W${peak.macroWeek ?? "?"}`,
    },
    {
      label: ui.vertical,
      value: `D+${numFmt(totalVertM)}m`,
      detail: `${raceVertRate}m/km race specificity`,
    },
    {
      label: ui.recovery,
      value: ui.recoveryWeeks(recoveryWeeks, taperWeeks),
      detail: ui.loadAbsorption,
    },
    {
      label: ui.raceReadiness,
      value: `${numFmt(totalKm)}km · ${ui.long.toLowerCase()} ${numFmt(maxLongRun)}km`,
      detail: `${level.planningLevel ?? planningModule.macroPlan?.planningLevel ?? "unknown"} · ${weeks.length} ${ui.weeks}`,
    },
  ];

  return (
    <section style={C.fullIntelligence}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--z-space-25)", alignItems: "baseline", marginBottom: "var(--z-space-25)" }}>
        <span style={C.fullIntelligenceTitle}>{ui.fullPlanIntelligence}</span>
        <span style={C.fullIntelligenceMeta}>{strategy.raceDemand?.category ?? "race plan"}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {rows.map((row, index) => (
          <div key={row.label} style={{ ...C.fullIntelligenceRow, borderTop: index ? "1px solid var(--z-border-muted)" : "none" }}>
            <span style={C.fullIntelligenceLabel}>{row.label}</span>
            <div style={{ textAlign: "right", minWidth: 0 }}>
              <div style={C.fullIntelligenceValue}>{row.value}</div>
              <div style={C.fullIntelligenceDetail}>{row.detail}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function PlanCycleSummary({ planningModule, currentPlan, lang = "en" }) {
  const { t } = useLang();
  const ui = t.coach.ui;
  if (!planningModule) return null;
  const isVi = lang === "vi";
  const race = planningModule.targetRace ?? {};
  const weeks = planningModule.macroPlan?.weeks ?? planningModule.roadmap ?? [];
  const currentWeekId = currentPlan?.weekId ?? planningModule.targetWeekId;
  const currentIndex = Math.max(0, weeks.findIndex(week => week.weekId === currentWeekId));
  const current = weeks[currentIndex] ?? planningModule.currentMacroWeek ?? {};
  const peak = weeks.reduce((best, week) => Number(week.plannedKm) > Number(best?.plannedKm ?? 0) ? week : best, weeks[0] ?? {});
  const nextPhase = weeks.slice(currentIndex + 1).find(week => week.phase !== current.phase);
  const raceDate = dateValue(race.raceDate);
  const daysToRace = raceDate ? Math.max(0, Math.ceil((raceDate - new Date()) / 86400000)) : null;
  const cyclePct = weeks.length ? Math.round(((currentIndex + 1) / weeks.length) * 100) : 0;

  return (
    <section style={C.cycleSummary}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--z-space-3)", alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <div style={C.cycleKicker}>{ui.racePlan}</div>
          <div style={C.cycleRace}>{race.name || ui.raceTarget}</div>
          <div style={C.cycleRaceMeta}>{numFmt(race.distanceKm)}km · D+{numFmt(race.verticalGainM)}m{raceDate ? ` · ${raceDate.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}` : ""}</div>
        </div>
        <div style={C.cycleCountdown}>
          <strong>{daysToRace ?? weeks.length}</strong>
          <span>{daysToRace == null ? ui.weeks.toUpperCase() : ui.days}</span>
        </div>
      </div>
      <div style={C.cycleProgressTrack}><span style={{ display: "block", height: "100%", width: `${Math.max(4, cyclePct)}%`, background: "var(--z-accent)", borderRadius: "var(--z-radius-pill)" }} /></div>
      <div style={C.cycleMetricGrid}>
        <div style={C.cycleMetric}>
          <span style={C.summaryMetricLabel}>{ui.position}</span>
          <strong style={C.summaryMetricValue}>W{current.macroWeek ?? currentIndex + 1}/{weeks.length || "?"}</strong>
          <small style={C.summaryMetricDetail}>{localizePhase(current.phase ?? "Base", lang)}</small>
        </div>
        <div style={C.cycleMetric}>
          <span style={C.summaryMetricLabel}>{ui.thisWeek}</span>
          <strong style={C.summaryMetricValue}>{numFmt(currentPlan?.weekTargets?.totalKm ?? current.plannedKm)}km</strong>
          <small style={C.summaryMetricDetail}>D+{numFmt(currentPlan?.weekTargets?.totalVertM ?? current.plannedVertM)}m</small>
        </div>
        <div style={C.cycleMetric}>
          <span style={C.summaryMetricLabel}>{ui.peak}</span>
          <strong style={C.summaryMetricValue}>{numFmt(peak.plannedKm)}km</strong>
          <small style={C.summaryMetricDetail}>W{peak.macroWeek ?? "?"} · long {numFmt(peak.longRunKm)}km</small>
        </div>
      </div>
      <div style={C.cycleNext}>
        <span style={C.summaryMetricLabel}>{ui.nextMilestone}</span>
        <strong style={{ color: "var(--z-t1)", fontSize: 11 }}>{nextPhase ? `${localizePhase(nextPhase.phase, lang)} · W${nextPhase.macroWeek}` : ui.raceDay}</strong>
        <small style={{ ...C.summaryMetricDetail, gridColumn: "2" }}>{nextPhase ? localizeMacroFocus(nextPhase.focus, lang) : ui.completeCycle}</small>
      </div>
    </section>
  );
}

function dateValue(value) {
  if (!value) return null;
  if (value?.toDate) return value.toDate();
  if (value instanceof Date) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function FullPlanReviewPanel({
  open,
  signals,
  note,
  draftModule,
  loading,
  error,
  onToggleSignal,
  onNoteChange,
  onPreview,
  onApply,
  onCancel,
  lang = "en",
}) {
  if (!open) return null;
  const { t } = useLang();
  const ui = t.coach.ui;
  const isVi = lang === "vi";
  return (
    <section style={C.fullReviewBox}>
      <div>
        <div style={C.fullReviewTitle}>{ui.reviewFullPlan}</div>
        <p style={C.fullReviewCopy}>
          {ui.reviewFullPlanCopy}
        </p>
      </div>
      <div style={C.feedbackGrid}>
        {FULL_PLAN_FEEDBACK_OPTIONS.map(id => {
          const selected = signals.includes(id);
          return (
            <button key={id} type="button" onClick={() => onToggleSignal(id)}
              style={{ ...C.feedbackChip, borderColor: selected ? "var(--z-accent)" : "var(--z-border-muted)", color: selected ? "var(--z-accent)" : "var(--z-muted)", background: selected ? tint("accent", 0.08) : "transparent" }}>
              {t.coach.feedback.full[id]}
            </button>
          );
        })}
      </div>
      <textarea value={note} onChange={e => onNoteChange(e.target.value)}
        placeholder={ui.cycleNotePlaceholder}
        rows={2} style={C.reviewInput} />
      {draftModule && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-25)" }}>
          <div style={C.fullReviewPreviewLabel}>{ui.proposedArchitecture}</div>
          <RaceRoadmapPanel planningModule={draftModule} lang={lang} />
          <FullPlanIntelligencePanel planningModule={draftModule} lang={lang} />
        </div>
      )}
      {error && <div style={{ color: "var(--z-red)", fontSize: 10.5, fontFamily: "var(--z-font-mono)" }}>{error}</div>}
      <div style={C.fullReviewActions}>
        <button type="button" onClick={onCancel} style={C.draftDeleteLink}>{ui.cancel}</button>
        <button type="button" onClick={onPreview} disabled={!signals.length || loading}
          style={{ ...C.draftRegenBtn, opacity: !signals.length || loading ? 0.45 : 1 }}>
          {loading ? ui.calculating : draftModule ? ui.recalculatePreview : ui.previewChanges}
        </button>
        {draftModule && (
          <button type="button" onClick={onApply} disabled={loading} style={C.draftActivateBtn}>
            {loading ? ui.applying : ui.applyFullPlan}
          </button>
        )}
      </div>
    </section>
  );
}

function CoachSummaryPanel({ plan, planningModule, blueprint, weekTargets, planItems, lang = "en" }) {
  const { t } = useLang();
  const coach = t.coach;
  const ui = coach.ui;
  const bp = blueprint ?? plan?.engineBlueprint ?? planningModule?.weeklyBlueprint ?? {};
  const targets = weekTargets ?? plan?.weekTargets ?? bp.weekTargets ?? {};
  const items = planItems ?? plan?.planItems ?? bp.planItems ?? [];
  const rel = planningModule?.relationship ?? plan?.planningModule?.relationship ?? {};
  const macroWeek = planningModule?.currentMacroWeek ?? plan?.macroWeek ?? bp.engineInputs?.macroWeek ?? {};
  const race = planningModule?.targetRace ?? plan?.planningModule?.targetRace ?? bp.engineInputs?.raceTarget ?? {};
  const longRun = [...items].reverse().find(item => item.type === "long");
  const risk = bp.riskLevel ?? "normal";
  const riskColor = risk === "high" ? "var(--z-red)" : risk === "moderate" ? "var(--z-amber)" : "var(--z-accent)";
  const isVi = lang === "vi";
  const role = String(rel.weeklyPlanRole ?? macroWeek.focus ?? "weekly plan").replace(/_/g, " ");
  const direction = rel.adjustmentDirection === "above_macro"
    ? ui.aboveMacro
    : rel.adjustmentDirection === "below_macro"
    ? ui.belowMacro
    : ui.onMacro;
  const coachLine = ui.summaryLine(
    localizePhase(macroWeek.phase ?? bp.block ?? "Base", lang),
    macroWeek.macroWeek ?? "?",
    localizeEngineValue(role, lang),
    direction,
    localizeRiskLevel(risk, lang)
  );

  return (
    <section style={C.coachSummary}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "var(--z-space-25)", flexWrap: "wrap" }}>
        <div style={{ minWidth: 0 }}>
          <div style={C.summaryKicker}>{race.name || ui.longTermPlan}</div>
          <div style={C.summaryTitle}>{localizePhase(macroWeek.phase ?? bp.block ?? "Base", lang)} W{macroWeek.macroWeek ?? "?"} · {numFmt(targets.totalKm)}km · D+{numFmt(targets.totalVertM)}m</div>
        </div>
        <span style={{ ...C.summaryRisk, color: riskColor, borderColor: riskColor }}>{localizeRiskLevel(risk, lang)}</span>
      </div>
      <div style={C.summaryMetricGrid}>
        <div style={C.summaryMetric}><span style={C.summaryMetricLabel}>{ui.long}</span><strong style={C.summaryMetricValue}>{numFmt(longRun?.targetKm)}km</strong><small style={C.summaryMetricDetail}>{localizeDay(longRun?.day, lang)}</small></div>
        <div style={C.summaryMetric}><span style={C.summaryMetricLabel}>MACRO</span><strong style={C.summaryMetricValue}>{numFmt(rel.macroTargetKm)}km</strong><small style={C.summaryMetricDetail}>{rel.kmDelta > 0 ? "+" : ""}{numFmt(rel.kmDelta)}km</small></div>
        <div style={C.summaryMetric}><span style={C.summaryMetricLabel}>D+</span><strong style={C.summaryMetricValue}>{numFmt(targets.totalVertM)}m</strong><small style={C.summaryMetricDetail}>{numFmt(bp.engineInputs?.verticalModel?.raceVertPerKm)}m/km</small></div>
      </div>
      <p style={C.summaryLine}>{coachLine}</p>
    </section>
  );
}

function WhyThisPlanPanel({ plan, planningModule, blueprint, expanded, onToggle, lang = "en", title = "PLAN INTELLIGENCE", includeOverview = true }) {
  const hasDetails = planningModule || blueprint || plan?.engineBlueprint;
  if (!hasDetails) return null;
  return (
    <section style={C.whyBox}>
      <button type="button" onClick={onToggle} style={C.whyToggle}>
        <span>{expanded ? `${title} ▲` : `${title} ▼`}</span>
        <span style={{ color: "var(--z-dim)", fontSize: 9 }}>{expanded ? "ENGINE OPEN" : "DETAILS"}</span>
      </button>
      {expanded && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-25)", marginTop: "var(--z-space-25)" }}>
          {includeOverview && <PlanOverviewPanel planningModule={planningModule ?? plan?.planningModule} compact lang={lang} />}
          <PlanIntelligencePanel plan={plan} blueprint={blueprint} compact lang={lang} />
        </div>
      )}
    </section>
  );
}

function numFmt(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  return Math.round(n * 10) / 10;
}

function Bubble({ msg }) {
  const { lang } = useLang();
  const isUser = msg.role === "user";
  if (isUser) {
    return (
      <motion.div style={{ display: "flex", justifyContent: "flex-end" }}
        initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        <div style={{ maxWidth: "82%", background: tint("accent", 0.14), border: `1px solid ${tint("accent", 0.28)}`,
          borderRadius: "var(--z-radius-lg) var(--z-radius-lg) var(--z-radius-sm) var(--z-radius-lg)", padding: "var(--z-space-25) var(--z-space-35)" }}>
          <p style={{ fontSize: 13, lineHeight: 1.55, fontFamily: "var(--z-font-sans)", whiteSpace: "pre-wrap", margin: 0, color: "var(--z-t1)" }}>{msg.content}</p>
          <span style={{ display: "block", fontSize: 9.5, color: "var(--z-dim)", marginTop: "var(--z-space-15)", letterSpacing: "0.04em", fontFamily: "var(--z-font-mono)" }}>{msg.time}</span>
        </div>
      </motion.div>
    );
  }
  return (
    <motion.div style={{ display: "flex", gap: "var(--z-space-25)", alignItems: "flex-start" }}
      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
      <span style={{ width: 26, height: 26, borderRadius: "var(--z-radius-sm)", background: tint("accent", 0.12), border: `1px solid ${tint("accent", 0.26)}`,
        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "var(--z-space-05)" }}><ZMark size={15} /></span>
      <div style={{ maxWidth: "84%", background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-sm) var(--z-radius-lg) var(--z-radius-lg) var(--z-radius-lg)", padding: "var(--z-space-3) var(--z-space-35)" }}>
        <p style={{ fontSize: 13, lineHeight: 1.6, fontFamily: "var(--z-font-sans)", whiteSpace: "pre-wrap", margin: 0, color: "var(--z-t2)" }}>{msg.content}</p>
        {msg.coach && <CoachEvidenceDetails response={msg.coach} lang={lang} />}
        <span style={{ display: "block", fontSize: 9.5, color: "var(--z-dim)", marginTop: "var(--z-space-15)", letterSpacing: "0.04em", fontFamily: "var(--z-font-mono)" }}>{msg.time}</span>
      </div>
    </motion.div>
  );
}

function CoachEvidenceDetails({ response, lang }) {
  const evidence = Array.isArray(response.evidence) ? response.evidence.slice(0, 4) : [];
  const actions = Array.isArray(response.actions) ? response.actions.slice(0, 3) : [];
  const uncertainty = Array.isArray(response.uncertainty) ? response.uncertainty.slice(0, 2) : [];
  const statusColor = response.assessment?.status === "risk" ? "var(--z-red)"
    : response.assessment?.status === "watch" ? "var(--z-amber)"
      : response.assessment?.status === "stable" ? "var(--z-accent)" : "var(--z-muted)";
  const confidenceRaw = Number(response.assessment?.confidence ?? 0);
  const confidencePct = Math.round(Math.min(100, Math.max(0, confidenceRaw <= 1 ? confidenceRaw * 100 : confidenceRaw)));
  const statusKey = response.assessment?.status ?? "insufficient_data";
  const statusLabel = lang === "vi"
    ? ({ stable:"ỔN ĐỊNH", watch:"THEO DÕI", risk:"RỦI RO", insufficient_data:"THIẾU DỮ LIỆU" }[statusKey] ?? statusKey)
    : statusKey.replaceAll("_", " ").toUpperCase();
  const freshnessLabel = value => lang === "vi"
    ? ({ current:"HIỆN TẠI", completed:"HOÀN TẤT", provisional:"TẠM TÍNH", stale:"ĐÃ CŨ", default:"MẶC ĐỊNH", unknown:"CHƯA RÕ" }[value] ?? value)
    : String(value).toUpperCase();
  return (
    <div style={{ marginTop: "var(--z-space-25)", paddingTop: "var(--z-space-25)", borderTop:"1px solid var(--z-border-muted)" }}>
      <div style={{ display:"flex", gap: "var(--z-space-15)", flexWrap:"wrap", alignItems:"center" }}>
        <span style={{ fontSize:9, color:statusColor, border:`1px solid color-mix(in srgb, ${statusColor} 35%, transparent)`, borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-05) var(--z-space-15)", fontFamily:"var(--z-font-mono)", letterSpacing:"0.06em" }}>
          {statusLabel} · {confidencePct}%
        </span>
        {evidence.map((item, index) => (
          <span key={`${item.source}-${item.label}-${index}`} title={`${item.source} · ${item.period}`} style={{ fontSize:9, color:"var(--z-muted)", background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-05) var(--z-space-15)", fontFamily:"var(--z-font-mono)" }}>
            {item.label}: {item.value} · {freshnessLabel(item.freshness)}
          </span>
        ))}
      </div>
      {actions.length > 0 && (
        <div style={{ marginTop: "var(--z-space-2)" }}>
          <span style={{ fontSize:9, color:"var(--z-dim)", fontFamily:"var(--z-font-mono)", letterSpacing:"0.08em" }}>{lang === "vi" ? "HÀNH ĐỘNG" : "ACTIONS"}</span>
          {actions.map((item, index) => <p key={index} style={{ fontSize:11.5, color:"var(--z-t2)", margin: "var(--z-space-1) var(--z-space-0) var(--z-space-0)", lineHeight:1.45 }}>• {item.action} <span style={{ color:"var(--z-dim)" }}>· {item.when}</span></p>)}
        </div>
      )}
      {uncertainty.length > 0 && <p style={{ fontSize:10.5, color:"var(--z-muted)", margin: "var(--z-space-2) var(--z-space-0) var(--z-space-0)", lineHeight:1.45 }}>{lang === "vi" ? "Chưa chắc chắn: " : "Uncertainty: "}{uncertainty.join(" · ")}</p>}
      {response.safety?.level && response.safety.level !== "none" && (
        <p style={{ fontSize:10.5, color:response.safety.level === "refer" ? "var(--z-red)" : "var(--z-amber)", margin: "var(--z-space-2) var(--z-space-0) var(--z-space-0)", lineHeight:1.45 }}>
          {response.safety.reason}{response.safety.referral ? ` · ${response.safety.referral}` : ""}
        </p>
      )}
      {response.followUpQuestion && <p style={{ fontSize:11.5, color:"var(--z-accent)", margin: "var(--z-space-2) var(--z-space-0) var(--z-space-0)", lineHeight:1.45 }}>{response.followUpQuestion}</p>}
    </div>
  );
}

function Typing() {
  return (
    <div style={{ display: "flex", gap: "var(--z-space-25)", alignItems: "flex-start" }}>
      <span style={{ width: 26, height: 26, borderRadius: "var(--z-radius-sm)", background: tint("accent", 0.12), border: `1px solid ${tint("accent", 0.26)}`,
        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ZMark size={15} /></span>
      <div style={{ padding: "var(--z-space-35) var(--z-space-4)", background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-sm) var(--z-radius-lg) var(--z-radius-lg) var(--z-radius-lg)", display: "flex", gap: "var(--z-space-15)" }}>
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
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-1)" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: "var(--z-space-1)" }}>
        <span style={{ fontSize: 20, fontFamily: "var(--z-font-mono)", fontWeight: 500, color: "var(--z-t1)", lineHeight: 1 }}>{value}</span>
        <span style={{ fontSize: 9.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>{unit}</span>
      </div>
      <span style={{ fontSize: 10, color: "var(--z-muted)", letterSpacing: "0.02em" }}>{label}</span>
    </div>
  );
}

function RaceWeekModeBanner({ mode, lang }) {
  if (!mode?.active) return null;
  const phaseLabel = {
    taper_execution: lang === "vi" ? "THỰC THI TAPER" : "TAPER EXECUTION",
    final_checks: lang === "vi" ? "KIỂM TRA CUỐI" : "FINAL CHECKS",
    race_eve: lang === "vi" ? "TRƯỚC RACE" : "RACE EVE",
    race_day: "RACE DAY",
  }[mode.phase] ?? mode.phase;
  return (
    <div style={{ margin: "var(--z-space-25) var(--z-space-35) var(--z-space-0)", padding: "var(--z-space-25) var(--z-space-3)", borderRadius: "var(--z-radius-md)", background:tint("purple", 0.07), border:`1px solid ${tint("purple", 0.25)}` }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap: "var(--z-space-2)" }}>
        <span style={{ color:"var(--z-purple)", fontFamily:"var(--z-font-mono)", fontSize:9, letterSpacing:"0.09em" }}>RACE WEEK MODE · {phaseLabel}</span>
        <span style={{ color:"var(--z-t1)", fontFamily:"var(--z-font-mono)", fontSize:10 }}>D-{mode.daysUntil}</span>
      </div>
      <div style={{ marginTop: "var(--z-space-1)", color:"var(--z-muted)", fontSize:11, lineHeight:1.45 }}>
        {mode.raceName} · {lang === "vi"
          ? "Coach bảo vệ taper và hỗ trợ thực thi; không bù volume, thêm intensity hoặc tự sửa plan canonical."
          : "Coach protects taper and execution; it will not chase volume, add intensity, or rewrite the canonical plan."}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function CoachPage({ uid, initialTab, initialPrompt }) {
  const { t, lang } = useLang();
  const s = t.coach;
  const ui = s.ui;

  const [activeTab,     setActiveTab]     = useState(initialTab ?? "week");
  const [messages,      setMessages]      = useState([]);
  const [input,         setInput]         = useState(initialPrompt ?? "");
  const [loading,       setLoading]       = useState(false);
  const [ctxReady,      setCtxReady]      = useState(false);
  const [ctx,           setCtx]           = useState({ athlete: null, weekly: null, races: [] });

  const [activePlan,    setActivePlan]    = useState(null);
  const [weekLoading,   setWeekLoading]   = useState(false);
  const [whyExpanded,   setWhyExpanded]   = useState(false);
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
  const [planMode, setPlanMode] = useState("new");
  const [planInsights, setPlanInsights] = useState(null);
  const [coachPreferences, setCoachPreferences] = useState(null);
  const [chatPlanningContext, setChatPlanningContext] = useState(null);
  const [planFeedbackReasons, setPlanFeedbackReasons] = useState([]);
  const [planFeedbackNote, setPlanFeedbackNote] = useState("");
  const [planReviewLoading, setPlanReviewLoading] = useState(false);
  const [fullPlanReviewOpen, setFullPlanReviewOpen] = useState(false);
  const [fullPlanReviewSignals, setFullPlanReviewSignals] = useState([]);
  const [fullPlanReviewNote, setFullPlanReviewNote] = useState("");
  const [fullPlanReviewDraft, setFullPlanReviewDraft] = useState(null);
  const [fullPlanReviewLoading, setFullPlanReviewLoading] = useState(false);
  const [fullPlanReviewError, setFullPlanReviewError] = useState(null);

  const [adherence,     setAdherence]     = useState(null);
  const [blockResult,   setBlockResult]   = useState(null);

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
        const [athlete, weeklies, races, sessionSignals, raceFocus] = await Promise.all([
          getAthleteProfile(uid).catch(() => null),
          getRecentWeeklySignals(uid, 6).catch(() => []),
          getRaces(uid).catch(() => []),
          getSessionSignalsRecent(db, uid, 28).catch(() => []),
          getRaceFocus(uid).catch(() => null),
        ]);
        const raceResolution = resolvePlanningRace(races, { focusRaceId: raceFocus?.campaignId ?? null });
        const currentWeekly = weeklies.find(w => w.weekId === currentWeekId) ?? null;
        const completedWeekly = weeklies.find(w => w.weekId && w.weekId !== currentWeekId) ?? weeklies[0] ?? null;
        setCtx({
          athlete,
          weekly:         completedWeekly,
          weeklySignals:  weeklies,
          currentWeekly,
          currentWeekId,
          races:          raceResolution.orderedRaces,
          allRaces:       races,
          raceResolution,
          focusRaceId:    raceFocus?.campaignId ?? null,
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
    setAdherence(null);
  }, [planItems]);

  // ── Load active plan ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!uid || !ctxReady) return;
    setWeekLoading(true);
    reconcileActivePlanRaceContext(uid, {
      races: ctx.races ?? [],
      focusRaceId: ctx.focusRaceId ?? null,
      reason: "coach_context_loaded",
    })
      .then(result => setActivePlan(result.activePlan))
      .catch(() => getActivePlan(uid).then(setActivePlan).catch(() => setActivePlan(null)))
      .finally(() => setWeekLoading(false));
  }, [uid, ctxReady, ctx.races, ctx.focusRaceId]);

  useEffect(() => {
    if (!uid) return;
    getCoachPlanPreferences(uid)
      .then(setCoachPreferences)
      .catch(() => setCoachPreferences(null));
  }, [uid]);

  // ── Load Training Block ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return;
    getWeeklySignalsRecent(uid, 4)
      .then(weeks => {
        const currentWeekId = getWeekId();
        const completedWeeks = weeks.filter(w => w.weekId && w.weekId !== currentWeekId);
        if (completedWeeks.length >= 1) setBlockResult(detectTrainingBlock(completedWeeks, null));
      })
      .catch(err => console.warn("[CoachPage] blockEngine:", err));
  }, [uid]);

  // ── Load plan history ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "history" || !uid) return;
    setHistLoading(true);
    const q = query(plansCol(uid), orderBy("generatedAt", "desc"), limit(100));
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
    const userMsg = { id: Date.now(), role: "user", content: txt, time: nowTime(lang) };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);
    historyRef.current = [...historyRef.current, { role: "user", content: txt }];
    const directPlanningContext = inferPlanningContextFromUserText(txt);
    if (directPlanningContext) {
      setChatPlanningContext(prev => mergeCoachPlanningContext(prev, directPlanningContext));
    }
    try {
      const mergedPlanningContext = mergeCoachPlanningContext(chatPlanningContext, directPlanningContext);
      const reply = await callCoach(historyRef.current, lang, mergedPlanningContext);
      if (reply.planningContext) {
        setChatPlanningContext(prev => mergeCoachPlanningContext(
          mergeCoachPlanningContext(prev, directPlanningContext),
          reply.planningContext
        ));
      }
      historyRef.current = [...historyRef.current, { role: "assistant", content: reply.answer }];
      if (historyRef.current.length > 20) historyRef.current = historyRef.current.slice(-20);
      setMessages(prev => [...prev, { id: Date.now() + 1, role: "assistant", content: reply.answer, coach: reply, time: nowTime(lang) }]);
    } catch (e) {
      const errMsg = e.message?.includes("CORS") || e.message?.includes("fetch")
        ? t.coach.errorProxy
        : `${t.coach.errorConnect}: ${e.message}`;
      setMessages(prev => [...prev, { id: Date.now() + 2, role: "assistant", content: errMsg, time: nowTime(lang) }]);
    } finally { setLoading(false); }
  }

  // ── Generate Plan ───────────────────────────────────────────────────────────────
  async function resolvePlanCreationTarget(options = {}) {
    const now = new Date();
    const day = now.getDay();
    const currentWeekId = getWeekId(now);
    let targetWeekId = currentWeekId;
    const isReplacement = options.mode === "replacement";

    if (isReplacement) {
      const currentPlan = activePlan?.weekId ? activePlan : await getActivePlan(uid).catch(() => null);
      if (!currentPlan?.weekId || currentPlan?.status !== "active") {
        return {
          ok: false,
          message: lang === "vi"
            ? "Chua co active plan de tao replacement draft."
            : "No active plan is available for replacement.",
        };
      }
      return { ok: true, targetWeekId: currentPlan.weekId, mode: "replacement", replacingPlanId: currentPlan.id };
    }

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

  async function generatePlan(options = {}) {
    if (planLoading) return;
    const mode = options.mode ?? planMode;
    setPlanLoading(true); setPlanError(null); setPlanSaved(false);
    setPlanText(null); setPlanItems(null); setWeekTargets(null); setPlanTargetWeekId(null); setPlanActivated(false);
    setPlanInsights(null);
    setWhyExpanded(false);
    try {
      const eligibility = await resolvePlanCreationTarget({ ...options, mode });
      if (!eligibility.ok) {
        setPlanError(eligibility.message);
        return;
      }
      if (ctx.raceResolution?.needsConfirmation) {
        setPlanError(lang === "vi"
          ? "Hãy vào Race → Hành trình và xác nhận Training Focus trước khi tạo kế hoạch."
          : "Open Race → Journey and confirm your Training Focus before creating a plan.");
        return;
      }
      const weekId = eligibility.targetWeekId;
      setPlanTargetWeekId(weekId);
      const storedPreferences = options.coachPreferences ?? await getCoachPlanPreferences(uid).catch(() => coachPreferences);
      const preferences = mergePlanningContextIntoPreferences(storedPreferences, chatPlanningContext);
      setCoachPreferences(preferences ?? null);
      const planningAthlete = applyPlanningContextToAthlete(ctx.athlete, chatPlanningContext);
      const targetRace = ctx.raceResolution?.race ?? ctx.races?.[0] ?? null;
      const raceContextChanged = ["needs_rebase", "suspended"].includes(activePlan?.contextState?.status);
      const continuity = mode === "replacement" && activePlan?.id
        ? buildPlanContinuitySnapshot({
            activePlan,
            sessionSignals: ctx.sessionSignals ?? [],
            transition: activePlan.contextState ?? null,
          })
        : null;
      let postRaceTransition = null;
      const storedTransition = activePlan?.postRaceTransitionAssessment ?? activePlan?.planningModule?.postRaceTransition ?? null;
      if (activePlan?.id && targetRace?.id && (raceContextChanged || storedTransition?.toRaceId === targetRace.id)) {
        const previousRaceId = raceContextChanged ? planTargetRaceId(activePlan) : storedTransition.fromRaceId;
        const previousRace = (ctx.allRaces ?? []).find(race => race.id === previousRaceId);
        if (previousRace?.outcome || ["completed", "dnf", "dns"].includes(previousRace?.status)) {
          const outcomeDetails = await getRaceOutcome(uid, previousRaceId).catch(() => null);
          const seasonBridge = continuity?.seasonBridge
            ?? storedTransition?.evidence?.seasonBridge
            ?? activePlan.planningModule?.planningCalendar?.bridges?.find(bridge => bridge.toRaceId === targetRace.id)
            ?? null;
          postRaceTransition = buildPostRaceTransitionAssessment({
            fromRace: previousRace,
            toRace: targetRace,
            outcome: previousRace.outcome ?? null,
            outcomeDetails: outcomeDetails ?? {},
            seasonBridge,
          });
        }
      }
      const weeklyHistory = (ctx.weeklySignals ?? []).filter(w => w.weekId && w.weekId !== ctx.currentWeekId);
      const planningModule = buildCoachPlanningModule({
        athlete: planningAthlete,
        weekly: ctx.weekly,
        weeklySignals: weeklyHistory,
        sessionSignals: ctx.sessionSignals ?? [],
        races: ctx.races ?? [],
        targetRace,
        targetWeekId: weekId,
        blockResult,
        coachPreferences: preferences,
        planningContext: chatPlanningContext,
        activePlan: activePlan?.planItems?.length ? activePlan : null,
        macroPlanOverride: raceContextChanged ? null : (activePlan?.planningModule?.macroPlan ?? null),
        postRaceTransition,
        maxWeeks: 16,
      });
      const levelAssessment = planningModule.levelAssessment;
      const savedLevelAssessment = await saveLevelAssessment(uid, levelAssessment).catch(() => ({ id: "current", ...levelAssessment }));
      const macroPlan = planningModule.macroPlan;
      const savedMacroPlan = await saveMacroPlan(uid, macroPlan).catch(() => ({ id: null, ...macroPlan }));
      const macroWeek = planningModule.currentMacroWeek;
      const executionAssessment = planningModule.executionAssessment;
      const engineBlueprint = planningModule.weeklyBlueprint;
      const savedPlanningModule = await saveCoachPlanningModule(uid, {
        ...planningModule,
        macroPlanId: savedMacroPlan.id ?? null,
        levelAssessmentId: savedLevelAssessment.id ?? "current",
      }).catch(() => ({ id: null, ...planningModule }));
      const isVi   = lang === "vi";
      let promptText = isVi
        ? `Bien tap ke hoach tuan ${weekId} dua tren ENGINE PLAN BLUEPRINT. Khong thay doi planItems hoac weekTargets.`
        : `Edit the weekly plan for ${weekId} from the ENGINE PLAN BLUEPRINT. Do not change planItems or weekTargets.`;
      const adjustmentNote = options.feedbackReason
        ? `\n\nUSER REVIEW ADJUSTMENT: ${options.feedbackReason}${options.feedbackNote ? ` - ${options.feedbackNote}` : ""}. The deterministic blueprint already includes updated tolerance calibration; explain the adjustment briefly without changing planItems or weekTargets.`
        : "";
      const overrideNote = `\n\nIMPORTANT: The plan MUST be for week ${weekId} exactly. Ignore any "next week" references in the conversation above - the target weekId has been resolved by the engine as ${weekId}.${adjustmentNote}`;
      const chatMsgs = historyRef.current
        .slice(-6)
        .filter(m => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim());
      const planMessages = chatMsgs.length >= 2
        ? [...chatMsgs, { role: "user", content: promptText + overrideNote + (isVi
            ? "\n\nDựa trên cuộc thảo luận trên, tạo plan cuối cùng có cấu trúc."
            : "\n\nBased on our discussion above, generate the final structured plan.") }]
        : [{ role: "user", content: promptText + overrideNote }];
      const reply = renderEnginePlanText(engineBlueprint, lang);
      const displayText = reply;
      setPlanText(displayText);
      const finalPlanItems = engineBlueprint.planItems;
      const finalWeekTargets = engineBlueprint.weekTargets;
      setPlanItems(finalPlanItems);
      setWeekTargets(finalWeekTargets);
      setPlanInsights({ engineBlueprint, macroWeek, levelAssessment, executionAssessment, planningModule, continuity, postRaceTransition });
      const docRef = await addDoc(plansCol(uid), {
        weekId, generatedAt: serverTimestamp(), prompt: promptText, response: reply,
        type: "structured_plan", source: mode === "replacement" ? "replacement_draft" : "plan_tab", status: "draft",
        replacesPlanId: eligibility.replacingPlanId ?? null,
        targetRaceId: targetRace?.id ?? null,
        lineageId: continuity?.lineageId ?? null,
        parentPlanId: continuity?.parentPlanId ?? null,
        planVersion: continuity?.nextVersion ?? 1,
        continuity,
        macroPlanId: savedMacroPlan.id ?? null,
        planningModuleId: savedPlanningModule.id ?? null,
        macroWeekId: macroWeek?.weekId ?? null,
        levelAssessmentId: savedLevelAssessment.id ?? "current",
        planItems: finalPlanItems, weekTargets: finalWeekTargets, engineBlueprint,
        macroWeek: macroWeek ?? null,
        planningModule: {
          version: planningModule.version,
          targetWeekId: planningModule.targetWeekId,
          targetRace: planningModule.targetRace,
          planningCalendar: planningModule.planningCalendar,
          postRaceTransition: planningModule.postRaceTransition,
          relationship: planningModule.relationship,
          timeline: planningModule.timeline,
          roadmap: planningModule.macroPlan?.weeks ?? [],
          macroPlan: planningModule.macroPlan,
          rationale: planningModule.rationale,
          contracts: planningModule.contracts,
        },
        levelAssessment,
        executionAssessment,
        postRaceTransitionAssessment: postRaceTransition,
        reviewAdjustment: options.feedbackReason ? { reason: options.feedbackReason, note: options.feedbackNote ?? "" } : null,
        contextSnapshot: {
          athleteFeatures: planningAthlete?._features ?? null,
          weeklyFeatures:  ctx.weekly?._features ?? null,
          readiness:       ctx.weekly?._features?.overallWeeklyReadiness ?? null,
          planningLevel:   levelAssessment.planningLevel,
          macroPlanId:     savedMacroPlan.id ?? null,
          executionRecommendation: executionAssessment?.summary?.recommendation ?? null,
          chatPlanningContext: chatPlanningContext ?? null,
          planningCalendarVersion: planningModule.planningCalendar?.version ?? null,
          postRaceTransitionPhase: postRaceTransition?.phase ?? null,
        },
        planningCalendarSnapshot: planningModule.planningCalendar ?? null,
        llmModel: COACH_PLAN_MODEL,
      });
      setPlanDocId(docRef.id);
      setPlanSaved(true);
      setPlanMode(mode);
      setPlanFeedbackReasons([]);
      setPlanFeedbackNote("");
    } catch (e) {
      setPlanError(e.message?.includes("CORS") || e.message?.includes("fetch")
        ? t.coach.errorProxy : `${t.coach.errorConnect}: ${e.message}`);
    } finally { setPlanLoading(false); }
  }

  // ── Activate plan ────────────────────────────────────────────────────────────────
  async function activatePlan() {
    if (!planDocId || planActivated) return;
    try {
      await saveActivePlan(uid, planDocId, planInsights?.continuity ?? null);
      setPlanActivated(true);
      setActivePlan({
        id: planDocId, planItems, weekTargets, weekId: planTargetWeekId ?? getWeekId(),
        status: "active", generatedAt: { toDate: () => new Date() }, source: planMode === "replacement" ? "replacement_draft" : "plan_tab",
        targetRaceId: ctx.raceResolution?.race?.id ?? null,
        lineageId: planInsights?.continuity?.lineageId ?? planDocId,
        parentPlanId: planInsights?.continuity?.parentPlanId ?? null,
        planVersion: planInsights?.continuity?.nextVersion ?? 1,
        continuity: planInsights?.continuity ?? null,
        contextState: { status: "active" },
        ...(planInsights ?? {}),
      });
      setPlanMode("new");
    } catch { /* non-critical */ }
  }

  async function deleteDraftPlan() {
    if (!planDocId || planActivated) return;
    const ok = window.confirm(lang === "vi"
      ? "Xoa ban nhap plan nay? Plan dang active se khong bi anh huong."
      : "Delete this draft plan? The active plan will not be affected.");
    if (!ok) return;
    try {
      if (planFeedbackReasons.length > 0) {
        const nextPrefs = await saveCoachPlanFeedback(uid, buildPlanFeedbackPayload("delete"));
        setCoachPreferences(nextPrefs);
      }
      await deleteCoachPlan(uid, planDocId);
      setPlanDocId(null);
      setPlanSaved(false);
      setPlanText(null);
      setPlanItems(null);
      setWeekTargets(null);
      setPlanInsights(null);
      setPlanTargetWeekId(null);
      setPlanError(null);
      setPlanFeedbackReasons([]);
      setPlanFeedbackNote("");
      setWhyExpanded(false);
      setPlanMode("new");
    } catch (e) {
      setPlanError(e.message?.includes("permission")
        ? (lang === "vi" ? "Khong co quyen xoa draft plan nay." : "You do not have permission to delete this draft plan.")
        : `${t.coach.errorConnect}: ${e.message}`);
    }
  }

  function buildPlanFeedbackPayload(action) {
    return {
      action,
      reason: planFeedbackReasons[0] ?? "",
      reasons: planFeedbackReasons,
      note: planFeedbackNote,
      planDocId,
      weekId: planTargetWeekId ?? getWeekId(),
      weekTargets,
      planItemsSummary: {
        totalKm: weekTargets?.totalKm ?? null,
        sessionCount: weekTargets?.sessionCount ?? null,
        longRunKm: weekTargets?.longRunKm ?? null,
      },
    };
  }

  async function regenerateDraftPlan() {
    if (!planDocId || planActivated || planFeedbackReasons.length === 0 || planReviewLoading) return;
    setPlanReviewLoading(true);
    setPlanError(null);
    try {
      const reason = planFeedbackReasons.join("+");
      const note = planFeedbackNote;
      const nextPrefs = await saveCoachPlanFeedback(uid, buildPlanFeedbackPayload("regenerate"));
      setCoachPreferences(nextPrefs);
      await deleteCoachPlan(uid, planDocId);
      setPlanDocId(null);
      await generatePlan({ coachPreferences: nextPrefs, feedbackReason: reason, feedbackNote: note, mode: planMode });
    } catch (e) {
      setPlanError(`${t.coach.errorConnect}: ${e.message}`);
    } finally {
      setPlanReviewLoading(false);
    }
  }

  function startReplacementDraft() {
    if (!isCurrentActivePlan) return;
    setPlanMode("replacement");
    setPlanTargetWeekId(activePlan.weekId);
    setPlanText(null);
    setPlanItems(null);
    setWeekTargets(null);
    setPlanInsights(null);
    setPlanDocId(null);
    setPlanSaved(false);
    setPlanActivated(false);
    setPlanError(null);
    setPlanFeedbackReasons([]);
    setPlanFeedbackNote("");
    setActiveTab("week");
  }

  function startFullPlanReview() {
    setFullPlanReviewOpen(true);
    setFullPlanReviewSignals([]);
    setFullPlanReviewNote("");
    setFullPlanReviewDraft(null);
    setFullPlanReviewError(null);
  }

  function cancelFullPlanReview() {
    setFullPlanReviewOpen(false);
    setFullPlanReviewSignals([]);
    setFullPlanReviewNote("");
    setFullPlanReviewDraft(null);
    setFullPlanReviewError(null);
  }

  function previewFullPlanReview() {
    if (!activePlan || !fullPlanReviewSignals.length) return;
    setFullPlanReviewLoading(true);
    setFullPlanReviewError(null);
    try {
      const baseModule = resolvePlanningModuleForPlan(activePlan);
      if (!baseModule?.macroPlan?.weeks?.length) throw new Error("Full macro plan is not available.");
      const revisedMacro = recalibrateMacroPlan(baseModule.macroPlan, {
        signals: fullPlanReviewSignals,
        note: fullPlanReviewNote,
      });
      const targetRace = ctx.raceResolution?.race ?? ctx.races?.[0] ?? null;
      const revisedModule = buildCoachPlanningModule({
        athlete: ctx.athlete,
        weekly: ctx.weekly,
        weeklySignals: (ctx.weeklySignals ?? []).filter(w => w.weekId && w.weekId !== ctx.currentWeekId),
        sessionSignals: ctx.sessionSignals ?? [],
        races: ctx.races ?? [],
        targetRace,
        targetWeekId: activePlan.weekId ?? getWeekId(),
        blockResult,
        coachPreferences,
        activePlan,
        macroPlanOverride: revisedMacro,
        maxWeeks: 16,
      });
      setFullPlanReviewDraft(revisedModule);
    } catch (error) {
      setFullPlanReviewError(error.message ?? "Unable to preview full plan changes.");
    } finally {
      setFullPlanReviewLoading(false);
    }
  }

  async function applyFullPlanReviewDraft() {
    if (!activePlan?.id || !fullPlanReviewDraft?.macroPlan) return;
    setFullPlanReviewLoading(true);
    setFullPlanReviewError(null);
    try {
      const applied = await applyFullPlanReview(uid, {
        activePlanId: activePlan.id,
        macroPlan: fullPlanReviewDraft.macroPlan,
        planningModule: fullPlanReviewDraft,
        signals: fullPlanReviewSignals,
        note: fullPlanReviewNote,
      });
      setActivePlan(prev => ({
        ...prev,
        macroPlanId: applied.macroPlan.id,
        planningModuleId: applied.planningModule.id,
        planningModule: applied.planningModule,
      }));
      cancelFullPlanReview();
    } catch (error) {
      setFullPlanReviewError(error.message ?? "Unable to apply full plan changes.");
    } finally {
      setFullPlanReviewLoading(false);
    }
  }

  const hasCtx    = Boolean(ctx.athlete);
  const suggested = t.coach.suggested;
  const onlineLabel = lang === "vi" ? "TRỰC TUYẾN" : "ONLINE";
  const currentWeekId = getWeekId();
  const raceWeekMode = buildRaceWeekCoachMode({ races:ctx.races ?? [], activePlan, now:new Date() });
  const contextualRaceWeekPrompts = raceWeekCoachPrompts(raceWeekMode, lang);
  const baseChatSuggestions = messages.length <= 1 ? suggested : buildSmartSuggestions(messages, lang, suggested);
  const chatSuggestions = [...new Set([...contextualRaceWeekPrompts, ...baseChatSuggestions])];
  const hasDraftPlan = Boolean(planText || planDocId || planItems?.length);
  const weekSurface = coachWeekSurfaceState({
    activePlan,
    currentWeekId,
    hasDraftPlan,
    planMode,
  });
  const hasCurrentActivePlan = weekSurface.hasCurrentActivePlan;
  const isCurrentActivePlan = hasCurrentActivePlan;
  const contextTransition = ["needs_rebase", "suspended"].includes(activePlan?.contextState?.status)
    ? activePlan.contextState
    : null;
  const activePostRaceTransition = activePlan?.postRaceTransitionAssessment
    ?? activePlan?.planningModule?.postRaceTransition
    ?? null;
  const planTabTitle = `${ui.racePlan} · ${ctx.races?.[0]?.name ?? currentWeekId}`;
  const planTabSubtitle = lang === "vi"
    ? "Kiến trúc huấn luyện từ tuần hiện tại tới race day."
    : "Training architecture from the current week through race day.";
  const resolvePlanningModuleForPlan = (plan) => {
    if (!plan) return null;
    const saved = plan.planningModule ?? null;
    if (saved?.macroPlan?.weeks?.length || saved?.roadmap?.length) return saved;
    if (!ctx.athlete || !ctx.weekly) return saved;
    try {
      const targetRace = ctx.raceResolution?.race ?? ctx.races?.[0] ?? null;
      const weeklyHistory = (ctx.weeklySignals ?? []).filter(w => w.weekId && w.weekId !== ctx.currentWeekId);
      return buildCoachPlanningModule({
        athlete: ctx.athlete,
        weekly: ctx.weekly,
        weeklySignals: weeklyHistory,
        sessionSignals: ctx.sessionSignals ?? [],
        races: ctx.races ?? [],
        targetRace,
        targetWeekId: plan.weekId ?? currentWeekId,
        blockResult,
        coachPreferences,
        activePlan: plan,
        maxWeeks: 16,
      });
    } catch {
      return saved;
    }
  };

  const SUBTABS = [["week", t.coach.tabWeek], ["chat", t.coach.tabChat], ["plan", t.coach.tabPlan], ["history", t.coach.tabHistory]];

  return (
    <div style={C.root}>
      {/* Identity header */}
      <div style={C.identity}>
        <span style={C.avatarChip}><ZMark size={20} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-2)" }}>
            <h1 style={{ fontFamily: "var(--z-font-serif)", fontSize: 21, fontWeight: 400, color: "var(--z-t1)", margin: 0, lineHeight: 1, whiteSpace: "nowrap" }}>AI COACH</h1>
            <span style={C.onlinePill}>
              <span style={{ width: 5, height: 5, borderRadius: "50%", background: "var(--z-accent)" }} />
              <span style={{ fontSize: 8.5, color: "var(--z-accent)", letterSpacing: "0.1em", fontFamily: "var(--z-font-mono)" }}>{onlineLabel}</span>
            </span>
          </div>
          <div style={{ fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em", marginTop: "var(--z-space-1)" }}>{t.coach.versionLabel}</div>
        </div>
        {/* context dots */}
        <div style={{ display: "flex", gap: "var(--z-space-15)", flexShrink: 0 }}>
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

      <RaceWeekModeBanner mode={raceWeekMode} lang={lang} />

      {/* ── THIS WEEK ── */}
      {activeTab === "week" && (
        <div style={C.scroll}>
          {blockResult && <div style={{ marginBottom: "var(--z-space-05)" }}><BlockBadge blockResult={blockResult} t={t} /></div>}

          {!weekLoading && contextTransition && (
            <div style={{ padding: "var(--z-space-35)", marginBottom: "var(--z-space-3)", background: tint("amber", 0.08), border: `1px solid ${tint("amber", 0.28)}`, borderRadius: "var(--z-radius-lg)" }}>
              <div style={{ fontSize: 11, color: "var(--z-amber)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em", marginBottom: "var(--z-space-15)" }}>
                {lang === "vi" ? "BỐI CẢNH RACE ĐÃ THAY ĐỔI" : "RACE CONTEXT CHANGED"}
              </div>
              <div style={{ fontSize: 12, color: "var(--z-muted)", lineHeight: 1.55, marginBottom: "var(--z-space-25)" }}>
                {lang === "vi"
                  ? "Các buổi đã tập và bằng chứng năng lực vẫn được giữ nguyên. Coach chỉ tái căn chỉnh phần chỉ định còn lại theo race mới."
                  : "Completed training and capacity evidence are preserved. Coach will only rebase the remaining prescription for the new race."}
              </div>
              <button
                type="button"
                style={{ ...C.primaryBtn, opacity: ctx.raceResolution?.needsConfirmation || !ctx.raceResolution?.race ? 0.55 : 1 }}
                disabled={ctx.raceResolution?.needsConfirmation || !ctx.raceResolution?.race || !isCurrentActivePlan}
                onClick={startReplacementDraft}
              >
                {ctx.raceResolution?.needsConfirmation
                  ? (lang === "vi" ? "XÁC NHẬN TRAINING FOCUS TRƯỚC" : "CONFIRM TRAINING FOCUS FIRST")
                  : (lang === "vi" ? "TÁI CĂN CHỈNH KẾ HOẠCH →" : "REBASE PLAN →")}
              </button>
            </div>
          )}

          {!weekLoading && activePostRaceTransition && activePostRaceTransition.phase !== "normal_build" && (
            <div style={{ padding: "var(--z-space-3) var(--z-space-35)", marginBottom: "var(--z-space-3)", background: tint("indigo", 0.07), border: `1px solid ${tint("indigo", 0.22)}`, borderRadius: "var(--z-radius-lg)" }}>
              <div style={{ fontSize: 10, color: "var(--z-indigo)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em", marginBottom: "var(--z-space-15)" }}>
                {lang === "vi" ? "CHUYỂN TIẾP SAU RACE" : "POST-RACE TRANSITION"} · {activePostRaceTransition.phase.replaceAll("_", " ").toUpperCase()}
              </div>
              <div style={{ fontSize: 11, color: "var(--z-muted)", lineHeight: 1.5 }}>
                {activePostRaceTransition.remainingRecoveryDays > 0
                  ? (lang === "vi"
                    ? `Còn ${activePostRaceTransition.remainingRecoveryDays} ngày recovery. Tải tương lai được giới hạn ở ${Math.round(activePostRaceTransition.maxLoadFactor * 100)}%; actual đã hoàn thành được giữ nguyên.`
                    : `${activePostRaceTransition.remainingRecoveryDays} recovery days remain. Future load is capped at ${Math.round(activePostRaceTransition.maxLoadFactor * 100)}%; completed actuals are preserved.`)
                  : (lang === "vi" ? "Đang ở bridge build tới Registered race tiếp theo; không tạo peak độc lập." : "Bridge build toward the next Registered race; no independent peak is created.")}
              </div>
            </div>
          )}

          {weekLoading && (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-2)" }}>
              {[1, 2, 3, 4].map(i => (
                <motion.div key={i} style={{ height: 56, borderRadius: "var(--z-radius-lg)", background: "var(--z-card)" }}
                  animate={{ opacity: [0.4, 0.7, 0.4] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.1 }} />
              ))}
            </div>
          )}

          {!weekLoading && weekSurface.showGenerateCurrentWeek && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--z-space-4)", padding: "var(--z-space-6) var(--z-space-4)", textAlign: "center" }}>
              <span style={{ fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em", lineHeight: 1.7, whiteSpace: "pre-line" }}>
                {t.coach.weekNoActivePlan}
              </span>
              <button onClick={() => { setPlanMode("new"); generatePlan({ mode: "new" }); }} style={C.primaryBtn} disabled={planLoading}>
                {planLoading ? <><span style={C.spinDot} />{t.coach.planGenerating}</> : t.coach.weekGoGenerate}
              </button>
            </div>
          )}

          {!weekLoading && weekSurface.showGenerateCurrentWeek && planError && (
            <div style={{ padding: "var(--z-space-3) var(--z-space-35)", background: tint("red", 0.08), border: `1px solid ${tint("red", 0.2)}`, borderRadius: "var(--z-radius-md)" }}>
              <span style={{ fontSize: 12, color: "var(--z-red)", fontFamily: "var(--z-font-mono)" }}>{planError}</span>
            </div>
          )}

          {!weekLoading && weekSurface.showCurrentWeekExecution && (() => {
            const wp = activePlan;
            const weekAdherence = wp.planItems?.length
              ? matchPlanToActuals(wp.planItems, wp.weekId ?? getWeekId(), ctx.sessionSignals ?? [])
              : null;
            return (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-35)" }}>
                <WeekExecutionPanel
                  plan={wp}
                  adherence={weekAdherence}
                  onOpenPlan={() => setActiveTab("plan")}
                  onReviewWeek={startReplacementDraft}
                  lang={lang}
                />

                {/* 7-day */}
                {weekAdherence?.dayResults?.length > 0 && (
                  <section style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-25)" }}>
                    <SecLabel>{s.planStructure}</SecLabel>
                    <div>
                      {weekAdherence.dayResults.map((item, index) => {
                        const itemId = planItemIdentity(item, index);
                        return (
                          <PlanItemRow key={itemId} item={item} status={item.status} actualKm={item.actualKm}
                            actual={item.actuals?.[0] ?? null} expanded={expandedDay === itemId}
                            onToggle={() => setExpandedDay(p => p === itemId ? null : itemId)} s={s} weekId={wp.weekId} lang={lang} />
                        );
                      })}
                    </div>
                    {wp.weekTargets && (
                      <div style={C.targetsRow}>
                        {[["∑km", wp.weekTargets.totalKm], ["D+", wp.weekTargets.totalVertM ? `${wp.weekTargets.totalVertM}m` : "—"],
                          ["sessions", wp.weekTargets.sessionCount], ["long run", `${wp.weekTargets.longRunKm}km`]].map(([lbl, val]) => (
                          <div key={lbl} style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-1)" }}>
                            <span style={{ fontSize: 17, fontFamily: "var(--z-font-mono)", fontWeight: 500, color: "var(--z-t1)", lineHeight: 1 }}>{val}</span>
                            <span style={{ fontSize: 9, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" }}>{lbl}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

              </div>
            );
          })()}

          {!weekLoading && weekSurface.showDraftReview && (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-35)" }}>
              <div style={C.weekReviewHeader}>
                <div>
                  <div style={C.reviewTitle}>
                    {planMode === "replacement"
                      ? `${ui.reviewThisWeek} · ${activePlan?.weekId ?? planTargetWeekId}`
                      : `${ui.weekDraft} · ${planTargetWeekId ?? currentWeekId}`}
                  </div>
                  <p style={C.weekReviewCopy}>
                    {planMode === "replacement"
                      ? ui.activeScheduleCopy
                      : ui.draftReviewCopy}
                  </p>
                </div>
                {planMode === "replacement" && (
                  <button type="button" onClick={() => {
                    setPlanMode("new");
                    setPlanText(null);
                    setPlanItems(null);
                    setWeekTargets(null);
                    setPlanInsights(null);
                    setPlanDocId(null);
                    setPlanSaved(false);
                    setPlanError(null);
                  }} style={C.draftDeleteLink}>{ui.cancel}</button>
                )}
              </div>

              {!planText && (
                <button style={{ ...C.primaryBtn, opacity: planLoading ? 0.6 : 1 }} onClick={() => generatePlan({ mode: planMode })} disabled={planLoading}>
                  {planLoading ? <><span style={C.spinDot} />{ui.generating}</> : ui.generateWeekDraft}
                </button>
              )}

              {planError && (
                <div style={{ padding: "var(--z-space-3) var(--z-space-35)", background: tint("red", 0.08), border: `1px solid ${tint("red", 0.2)}`, borderRadius: "var(--z-radius-md)" }}>
                  <span style={{ fontSize: 12, color: "var(--z-red)", fontFamily: "var(--z-font-mono)" }}>{planError}</span>
                </div>
              )}

              {planText && (
                <>
                  <CoachSummaryPanel plan={planInsights} planningModule={planInsights?.planningModule} blueprint={planInsights?.engineBlueprint} weekTargets={weekTargets} planItems={planItems} lang={lang} />
                  {planItems?.length > 0 && (
                    <section style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-25)" }}>
                      <SecLabel>{s.planStructure}</SecLabel>
                      <div>
                        {planItems.map((item, index) => (
                          <PlanItemRow key={planItemIdentity(item, index)} item={item} status={null} actualKm={null} actual={null}
                            expanded={expandedDay === item.day}
                            onToggle={() => setExpandedDay(prev => prev === item.day ? null : item.day)}
                            s={s} weekId={planTargetWeekId} lang={lang} />
                        ))}
                      </div>
                      {weekTargets && (
                        <div style={C.targetsRow}>
                          {[["km", weekTargets.totalKm], ["D+", `${weekTargets.totalVertM ?? 0}m`], ["sessions", weekTargets.sessionCount], ["long run", `${weekTargets.longRunKm}km`]].map(([label, value]) => (
                            <div key={label} style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-1)" }}>
                              <span style={{ fontSize: 17, fontFamily: "var(--z-font-mono)", color: "var(--z-t1)" }}>{value}</span>
                              <span style={{ fontSize: 9, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>{label}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  )}
                  <section style={C.reviewBox}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--z-space-25)", flexWrap: "wrap" }}>
                      <span style={C.reviewTitle}>{ui.reviewWeeklyDraft}</span>
                      <span style={C.reviewHint}>{ui.rememberedSignals(coachPreferences?.feedbackCount ?? 0)}</span>
                    </div>
                    <div style={C.feedbackGrid}>
                      {PLAN_FEEDBACK_OPTIONS.map(id => {
                        const selected = planFeedbackReasons.includes(id);
                        return (
                          <button key={id} type="button" onClick={() => setPlanFeedbackReasons(prev => prev.includes(id) ? prev.filter(value => value !== id) : [...prev, id])}
                            style={{ ...C.feedbackChip, borderColor: selected ? "var(--z-accent)" : "var(--z-border-muted)", color: selected ? "var(--z-accent)" : "var(--z-muted)", background: selected ? tint("accent", 0.08) : "transparent" }}>
                            {s.feedback.weekly[id]}
                          </button>
                        );
                      })}
                    </div>
                    <textarea value={planFeedbackNote} onChange={event => setPlanFeedbackNote(event.target.value)}
                      placeholder={ui.weeklyNotePlaceholder} rows={2} style={C.reviewInput} />
                    <div style={C.publishBox}>
                      <button onClick={deleteDraftPlan} style={C.draftDeleteLink}>{ui.deleteDraft}</button>
                      <div style={C.publishActions}>
                        <button onClick={regenerateDraftPlan} disabled={!planFeedbackReasons.length || planReviewLoading} style={{ ...C.draftRegenBtn, opacity: !planFeedbackReasons.length ? 0.45 : 1 }}>{ui.regenerate}</button>
                        <button onClick={activatePlan} style={C.draftActivateBtn}>{ui.activateThisWeek}</button>
                      </div>
                    </div>
                  </section>
                  <WhyThisPlanPanel plan={planInsights} planningModule={planInsights?.planningModule} blueprint={planInsights?.engineBlueprint}
                    expanded={whyExpanded} onToggle={() => setWhyExpanded(value => !value)} lang={lang}
                    title={ui.weekDraftIntelligence} includeOverview={false} />
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── CHAT ── */}
      {activeTab === "chat" && (
        <>
          <div style={C.thread}>
            {!ctxReady && messages.length === 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-2)", padding: "var(--z-space-1) var(--z-space-0)" }}>
                {[80, 55, 65].map((w, i) => (
                  <motion.div key={i} style={{ height: 12, borderRadius: "var(--z-radius-sm)", background: "var(--z-card)", width: `${w}%` }}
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
              <button style={C.planCtaBtn} onClick={() => setActiveTab("week")}>
                {lang === "vi" ? "Sang This Week để tạo plan →" : "Go to This Week to generate the weekly plan →"}
              </button>
            </div>
          )}

          <div style={C.inputArea}>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "var(--z-space-1)" }}>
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
          <div style={{ marginBottom: "var(--z-space-1)" }}>
            <SecLabel>{planTabTitle}</SecLabel>
            <p style={{ fontSize: 11.5, color: "var(--z-muted)", lineHeight: 1.5, margin: "var(--z-space-2) var(--z-space-0) var(--z-space-0)" }}>{planTabSubtitle}</p>
          </div>

          {false && hasCtx && !hasDraftPlan && !hasCurrentActivePlan && (
            <div style={{ background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-4)" }}>
              <span style={{ fontSize: 10, color: "var(--z-dim)", letterSpacing: "0.12em", fontFamily: "var(--z-font-mono)" }}>{t.coach.planBasis}</span>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--z-space-35)", marginTop: "var(--z-space-3)" }}>
                <BasisStat label={t.coach.planReadiness} value={ctx.weekly?._features?.overallWeeklyReadiness ?? "—"} unit="/100" />
                <BasisStat label={t.coach.planRisk}      value={ctx.athlete?._features?.injuryRiskSensitivity ?? "—"}  unit="/100" />
                <BasisStat label={t.coach.planAdapt}     value={ctx.athlete?._features?.adaptationCapacityScore ?? "—"} unit="/100" />
                <BasisStat label={t.coach.planRSI}       value={ctx.races?.[0]?._rsi?.raceSeverityIndex ?? "—"} unit="" />
              </div>
            </div>
          )}

          {false && historyRef.current.length >= 2 && !planText && (
            <div style={{ padding: "var(--z-space-25) var(--z-space-35)", background: tint("accent", 0.05), border: `1px solid ${tint("accent", 0.14)}`, borderRadius: "var(--z-radius-md)",
              fontSize: 11, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" }}>
              ↗ {lang === "vi" ? `${Math.floor(historyRef.current.length / 2)} lượt chat sẽ được dùng làm context` : `${Math.floor(historyRef.current.length / 2)} chat turns will be used as context`}
            </div>
          )}

          {!hasCtx && (
            <div style={{ background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-4)", textAlign: "center" }}>
              <span style={{ fontSize: 13, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)" }}>{t.coach.planNoCtx}</span>
            </div>
          )}

          {hasCtx && hasCurrentActivePlan && (() => {
            const wp = activePlan;
            const displayPlanningModule = resolvePlanningModuleForPlan(wp);
            return (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-35)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--z-space-2)", flexWrap: "wrap" }}>
                  <span style={{ fontSize: 11, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em" }}>
                    ACTIVE PLAN · {wp.weekId}
                  </span>
                </div>

                <PlanCycleSummary planningModule={displayPlanningModule} currentPlan={wp} lang={lang} />
                <RaceRoadmapPanel planningModule={displayPlanningModule} lang={lang} />
                <FullPlanIntelligencePanel planningModule={displayPlanningModule} lang={lang} />
                <section style={C.planControls}>
                  <div style={C.planControlsTitle}>{ui.fullPlanControl}</div>
                  <button type="button" onClick={startFullPlanReview} style={C.planControlRow}>
                    <span style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-1)" }}><strong style={{ fontSize: 11.5, fontFamily: "var(--z-font-mono)" }}>{ui.reviewFullPlanAction}</strong><small style={{ color: "var(--z-muted)", fontSize: 10 }}>{ui.reviewFullPlanHint}</small></span>
                    <b>›</b>
                  </button>
                </section>
                <FullPlanReviewPanel
                  open={fullPlanReviewOpen}
                  signals={fullPlanReviewSignals}
                  note={fullPlanReviewNote}
                  draftModule={fullPlanReviewDraft}
                  loading={fullPlanReviewLoading}
                  error={fullPlanReviewError}
                  onToggleSignal={id => {
                    setFullPlanReviewSignals(prev => prev.includes(id) ? prev.filter(value => value !== id) : [...prev, id]);
                    setFullPlanReviewDraft(null);
                  }}
                  onNoteChange={value => {
                    setFullPlanReviewNote(value);
                    setFullPlanReviewDraft(null);
                  }}
                  onPreview={previewFullPlanReview}
                  onApply={applyFullPlanReviewDraft}
                  onCancel={cancelFullPlanReview}
                  lang={lang}
                />

                <button onClick={() => setActiveTab("week")} style={C.expandBtn}>
                  <span>{ui.openExecutionView}</span>
                  <span style={{ fontSize: 9, color: "var(--z-border-muted)" }}>{ui.thisWeek}</span>
                </button>
              </div>
            );
          })()}

          {false && hasCtx && hasCurrentActivePlan && planMode !== "replacement" && !planText && (
            <div style={{ background: "var(--z-card)", border: `1px solid ${tint("accent", 0.28)}`, borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-4)" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-2)" }}>
                <span style={{ fontSize: 11, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em" }}>
                  {lang === "vi" ? "PLAN TUẦN NÀY ĐANG ACTIVE" : "THIS WEEK PLAN IS ACTIVE"}
                </span>
                <span style={{ fontSize: 12, color: "var(--z-muted)", lineHeight: 1.55 }}>
                  {lang === "vi"
                    ? "Tuần hiện tại đã có plan chính thức. Mở THIS WEEK để xem cấu trúc và trạng thái thực thi."
                    : "The current week already has an official plan. Open THIS WEEK to review structure and execution status."}
                </span>
                <button type="button" onClick={() => setActiveTab("week")} style={{ ...C.secondaryBtn, alignSelf: "flex-start" }}>
                  {lang === "vi" ? "XEM THIS WEEK" : "VIEW THIS WEEK"}
                </button>
              </div>
            </div>
          )}

          {hasCtx && !hasCurrentActivePlan && !hasDraftPlan && (
            <div style={{ background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-4)", display: "flex", flexDirection: "column", gap: "var(--z-space-3)" }}>
              <span style={{ fontSize: 10, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.12em" }}>{ui.fullPlanInterface}</span>
              <span style={{ fontSize: 12, color: "var(--z-muted)", lineHeight: 1.55 }}>
                {ui.fullPlanEmpty}
              </span>
              <button type="button" onClick={() => {
                setPlanMode("new");
                setActiveTab("week");
                generatePlan({ mode: "new" });
              }} disabled={planLoading} style={{ ...C.primaryBtn, alignSelf: "flex-start", opacity: planLoading ? 0.6 : 1 }}>
                {planLoading ? ui.generating : ui.generateWeekDraft}
              </button>
            </div>
          )}

          {false && hasCtx && planMode === "replacement" && !planText && (
            <div style={{ background: "var(--z-card)", border: `1px solid ${tint("amber", 0.28)}`, borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-4)" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-2)" }}>
                <span style={{ fontSize: 11, color: "var(--z-amber)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em" }}>
                  THIS WEEK REPLACEMENT DRAFT
                </span>
                <span style={{ fontSize: 12, color: "var(--z-muted)", lineHeight: 1.55 }}>
                  {lang === "vi"
                    ? "Active plan cu se giu nguyen cho Training. Draft moi chi thay the khi ban bam Activate."
                    : "The active plan stays live for Training. This draft replaces it only after you activate it."}
                </span>
              </div>
            </div>
          )}

          {false && !hasDraftPlan && planMode !== "replacement" && (
            <button style={{ ...C.primaryBtn, opacity: planLoading ? 0.6 : 1, cursor: planLoading ? "not-allowed" : "pointer" }}
              onClick={() => generatePlan()} disabled={planLoading}>
              {planLoading ? <><span style={C.spinDot} />{t.coach.planGenerating}</> : planMode === "replacement" ? (lang === "vi" ? "GENERATE REPLACEMENT →" : "GENERATE REPLACEMENT →") : t.coach.planGenerate}
            </button>
          )}

          {false && planError && (
            <div style={{ padding: "var(--z-space-3) var(--z-space-35)", background: tint("red", 0.08), border: `1px solid ${tint("red", 0.2)}`, borderRadius: "var(--z-radius-md)" }}>
              <span style={{ fontSize: 12, color: "var(--z-red)", fontFamily: "var(--z-font-mono)" }}>{planError}</span>
            </div>
          )}

          {false && planText && planMode !== "replacement" && (
            <motion.div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-35)" }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--z-space-2)", flexWrap: "wrap" }}>
                {planSaved && (
                  <span style={{ fontSize: 11, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em" }}>
                    ✓ {t.coach.planSaved}
                    {planItems && <span style={{ color: "var(--z-muted)", marginLeft: 6 }}>· {planItems.filter(i => i.type !== "rest").length} sessions parsed</span>}
                  </span>
                )}
                {planActivated && <span style={{ ...C.activateBtn, cursor: "default" }}>{s.planActivated}</span>}
              </div>

              <CoachSummaryPanel
                plan={planInsights}
                planningModule={planInsights?.planningModule}
                blueprint={planInsights?.engineBlueprint}
                weekTargets={weekTargets}
                planItems={planItems}
                lang={lang}
              />
              {planMode !== "replacement" && <RaceRoadmapPanel planningModule={planInsights?.planningModule} compact lang={lang} />}

              {planItems?.length > 0 && (
                <section style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-25)" }}>
                  <SecLabel>{s.planStructure}</SecLabel>
                  <div>
                    {planItems.map((item, index) => (
                      <PlanItemRow key={planItemIdentity(item, index)} item={item} status={null} actualKm={null}
                        actual={null} expanded={expandedDay === item.day}
                        onToggle={() => setExpandedDay(p => p === item.day ? null : item.day)} s={s} weekId={planTargetWeekId} lang={lang} />
                    ))}
                  </div>
                  {weekTargets && (
                    <div style={C.targetsRow}>
                      {[["km", weekTargets.totalKm], ["D+", weekTargets.totalVertM ? `${weekTargets.totalVertM}m` : "-"],
                        ["sessions", weekTargets.sessionCount], ["long run", `${weekTargets.longRunKm}km`]].map(([lbl, val]) => (
                        <div key={lbl} style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-1)" }}>
                          <span style={{ fontSize: 17, fontFamily: "var(--z-font-mono)", fontWeight: 500, color: "var(--z-t1)", lineHeight: 1 }}>{val}</span>
                          <span style={{ fontSize: 9, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" }}>{lbl}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {planDocId && !planActivated && (
                <section style={C.reviewBox}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--z-space-25)", flexWrap: "wrap", alignItems: "baseline" }}>
                    <span style={C.reviewTitle}>{ui.reviewDraft}</span>
                    <span style={C.reviewHint}>
                      {coachPreferences?.feedbackCount
                        ? ui.feedbackRemembered(coachPreferences.feedbackCount)
                        : ui.feedbackCalibrationHint}
                    </span>
                  </div>
                  <div style={C.feedbackGrid}>
                    {PLAN_FEEDBACK_OPTIONS.map(id => {
                      const on = planFeedbackReasons.includes(id);
                      return (
                        <button key={id} type="button" onClick={() => setPlanFeedbackReasons(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])}
                          style={{ ...C.feedbackChip, borderColor: on ? "var(--z-accent)" : "var(--z-border-muted)", color: on ? "var(--z-accent)" : "var(--z-muted)", background: on ? tint("accent", 0.08) : "transparent" }}>
                          {s.feedback.weekly[id]}
                        </button>
                      );
                    })}
                  </div>
                  <textarea value={planFeedbackNote} onChange={e => setPlanFeedbackNote(e.target.value)}
                    placeholder={ui.detailedAdjustmentPlaceholder}
                    rows={2} style={C.reviewInput} />
                  <div style={C.calibrateActionRow}>
                    <span style={C.actionHint}>
                      {ui.selectFeedbackHint}
                    </span>
                    <button onClick={regenerateDraftPlan} disabled={planFeedbackReasons.length === 0 || planReviewLoading || planLoading}
                      style={{ ...C.draftRegenBtn, opacity: planFeedbackReasons.length === 0 || planReviewLoading || planLoading ? 0.45 : 1 }}>
                      {planReviewLoading || planLoading ? ui.regenerating : ui.regeneratePlan}
                    </button>
                  </div>
                  <div style={C.publishBox}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <span style={C.publishTitle}>{ui.readyToActivate}</span>
                      <div style={C.publishSummary}>
                        <span>{weekTargets?.totalKm ?? "—"}km</span>
                        <span>{weekTargets?.sessionCount ?? "—"} {ui.sessions}</span>
                        <span>{ui.long.toLowerCase()} {weekTargets?.longRunKm ?? "—"}km</span>
                      </div>
                    </div>
                    <div style={C.publishActions}>
                      <button onClick={activatePlan} style={C.draftActivateBtn}>{ui.activatePlan}</button>
                      <button onClick={deleteDraftPlan} style={C.draftDeleteLink}>{ui.deleteDraft}</button>
                    </div>
                  </div>
                </section>
              )}

              <WhyThisPlanPanel
                plan={planInsights}
                planningModule={planInsights?.planningModule}
                blueprint={planInsights?.engineBlueprint}
                expanded={whyExpanded}
                onToggle={() => setWhyExpanded(v => !v)}
                lang={lang}
                title={planMode === "replacement" ? ui.weekDraftIntelligence : ui.draftIntelligence}
                includeOverview={planMode !== "replacement"}
              />
            </motion.div>
          )}
        </div>
      )}

      {/* ── HISTORY ── */}
      {activeTab === "history" && (
        <div style={C.scroll}>
          <SecLabel>{t.coach.historyTitle}</SecLabel>
          {histLoading && (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-2)" }}>
              {[1, 2, 3].map(i => (
                <motion.div key={i} style={{ height: 64, borderRadius: "var(--z-radius-lg)", background: "var(--z-card)" }}
                  animate={{ opacity: [0.4, 0.7, 0.4] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.15 }} />
              ))}
            </div>
          )}
          {!histLoading && plans.length === 0 && (
            <p style={{ fontSize: 13, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", lineHeight: 1.6 }}>{t.coach.historyEmpty}</p>
          )}
          {!histLoading && plans.map(plan => (
            <PlanCard key={plan.id} plan={plan} t={t} s={s} sessionSignals={ctx.sessionSignals ?? []} lang={lang} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Styles (prototype card system on theme tokens) ─────────────────────────────
const C = {
  root:       { display: "flex", flexDirection: "column", height: "calc(100vh - 110px)", overflow: "hidden", padding: "var(--z-space-4) var(--z-space-4) var(--z-space-0)", gap: "var(--z-space-35)" },
  identity:   { display: "flex", alignItems: "center", gap: "var(--z-space-3)", flexShrink: 0 },
  avatarChip: { width: 40, height: 40, borderRadius: "var(--z-radius-lg)", background: "rgba(var(--z-accent-rgb), 0.12)", border: "1px solid rgba(var(--z-accent-rgb), 0.3)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  onlinePill: { display: "flex", alignItems: "center", gap: "var(--z-space-1)", background: "rgba(var(--z-accent-rgb), 0.1)", border: "1px solid rgba(var(--z-accent-rgb), 0.25)", borderRadius: "var(--z-radius-pill)", padding: "var(--z-space-05) var(--z-space-2)" },
  segWrap:    { display: "flex", borderBottom: "1px solid var(--z-border)", flexShrink: 0 },
  segBtn:     { flex: 1, background: "transparent", border: "none", borderBottom: "2px solid transparent", fontSize: 11, fontFamily: "var(--z-font-body)", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", lineHeight: 1.2, WebkitFontSmoothing: "antialiased", textRendering: "geometricPrecision", padding: "var(--z-space-25) var(--z-space-0)", cursor: "pointer", minHeight: 34, transition: "all .15s", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  scroll:     { flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "var(--z-space-35)", paddingBottom: "calc(var(--z-space-4) + var(--z-space-1))", WebkitOverflowScrolling: "touch" },
  thread:     { flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "var(--z-space-3)", paddingBottom: "var(--z-space-2)", WebkitOverflowScrolling: "touch" },
  chatAssistWrap:{ display: "flex", flexDirection: "column", gap: "var(--z-space-2)", flexShrink: 0, padding: "var(--z-space-0) var(--z-space-0) var(--z-space-05)" },
  suggestWrap:{ display: "flex", flexWrap: "wrap", gap: "var(--z-space-2)", flexShrink: 0 },
  suggestBtn: { background: "rgba(var(--z-accent-rgb), 0.07)", border: "1px solid rgba(var(--z-accent-rgb), 0.22)", borderRadius: "var(--z-radius-pill)", color: "var(--z-t2)", fontSize: 11, fontFamily: "var(--z-font-sans)", padding: "var(--z-space-2) var(--z-space-3)", cursor: "pointer", minHeight: 34, lineHeight: 1.2, textAlign: "left" },
  planCtaBtn: { width: "100%", background: "rgba(var(--z-accent-rgb), 0.1)", border: "1px solid rgba(var(--z-accent-rgb), 0.28)", borderRadius: "var(--z-radius-md)", color: "var(--z-accent)", fontSize: 11, fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em", padding: "var(--z-space-25) var(--z-space-3)", cursor: "pointer", minHeight: 38, textAlign: "center" },
  inputArea:  { display: "flex", gap: "var(--z-space-2)", alignItems: "flex-end", padding: "var(--z-space-2) var(--z-space-0) var(--z-space-35)", flexShrink: 0 },
  input:      { flex: 1, minWidth: 0, background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", color: "var(--z-t1)", fontSize: 13, padding: "var(--z-space-3) var(--z-space-35)", outline: "none", fontFamily: "var(--z-font-sans)", resize: "none", lineHeight: 1.5, maxHeight: 100, overflow: "auto" },
  sendBtn:    { width: 40, height: 40, borderRadius: "var(--z-radius-lg)", flexShrink: 0, background: "var(--z-accent)", border: "none", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", transition: "opacity .2s" },
  ghostBtn:   { fontSize: 10, color: "var(--z-muted)", background: "none", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-15) var(--z-space-25)", cursor: "pointer", fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em", minHeight: 32, flexShrink: 0 },
  primaryBtn: { display: "flex", alignItems: "center", justifyContent: "center", gap: "var(--z-space-2)", background: "rgba(var(--z-accent-rgb), 0.1)", border: "1px solid rgba(var(--z-accent-rgb), 0.28)", borderRadius: "var(--z-radius-lg)", color: "var(--z-accent)", fontSize: 11.5, fontFamily: "var(--z-font-mono)", fontWeight: 500, letterSpacing: "0.06em", padding: "var(--z-space-35) var(--z-space-4)", cursor: "pointer", minHeight: 46 },
  secondaryBtn: { display: "flex", alignItems: "center", justifyContent: "center", gap: "var(--z-space-2)", background: "rgba(var(--z-card-rgb), 0.7)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", color: "var(--z-muted)", fontSize: 11, fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em", padding: "var(--z-space-25) var(--z-space-35)", cursor: "pointer", minHeight: 36 },
  activateBtn:{ fontSize: 11, color: "var(--z-accent)", background: "rgba(var(--z-accent-rgb), 0.1)", border: "1px solid rgba(var(--z-accent-rgb), 0.28)", borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-2) var(--z-space-35)", cursor: "pointer", fontFamily: "var(--z-font-mono)", letterSpacing: "0.05em", minHeight: 36 },
  dangerBtn:  { fontSize: 11, color: "var(--z-red)", background: "rgba(var(--z-red-rgb), 0.08)", border: "1px solid rgba(var(--z-red-rgb), 0.24)", borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-2) var(--z-space-35)", cursor: "pointer", fontFamily: "var(--z-font-mono)", letterSpacing: "0.05em", minHeight: 36 },
  reviewBox:  { background: "rgba(var(--z-bg-rgb), 0.18)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-35)", display: "flex", flexDirection: "column", gap: "var(--z-space-25)" },
  reviewTitle:{ fontSize: 10, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.12em", fontWeight: 700 },
  reviewHint: { fontSize: 10.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" },
  feedbackGrid:{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--z-space-2)" },
  feedbackChip:{ border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-2) var(--z-space-25)", fontSize: 10.5, fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em", cursor: "pointer", minHeight: 34, textAlign: "center" },
  reviewInput:{ width: "100%", boxSizing: "border-box", background: "var(--z-card)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", color: "var(--z-t1)", fontSize: 12, padding: "var(--z-space-25) var(--z-space-25)", resize: "vertical", outline: "none", fontFamily: "var(--z-font-sans)", lineHeight: 1.45 },
  calibrateActionRow:{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--z-space-25)", flexWrap: "wrap" },
  actionHint:{ fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em", lineHeight: 1.4 },
  draftRegenBtn:{ fontSize: 11, color: "var(--z-muted)", background: "var(--z-card)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-2) var(--z-space-3)", cursor: "pointer", fontFamily: "var(--z-font-mono)", letterSpacing: "0.05em", minHeight: 36 },
  publishBox:{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--z-space-3)", paddingTop: "var(--z-space-3)", marginTop: "var(--z-space-05)", borderTop: "1px solid var(--z-border-muted)", flexWrap: "wrap" },
  publishTitle:{ display: "block", fontSize: 10, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.12em", fontWeight: 700, marginBottom: "var(--z-space-15)" },
  publishSummary:{ display: "flex", gap: "var(--z-space-25)", flexWrap: "wrap", fontSize: 10.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.03em" },
  publishActions:{ display: "flex", alignItems: "center", gap: "var(--z-space-2)", flexWrap: "wrap", justifyContent: "flex-end" },
  draftActivateBtn:{ fontSize: 11, color: "var(--z-accent)", background: "rgba(var(--z-accent-rgb), 0.12)", border: "1px solid rgba(var(--z-accent-rgb), 0.34)", borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-2) var(--z-space-35)", cursor: "pointer", fontFamily: "var(--z-font-mono)", letterSpacing: "0.05em", minHeight: 36 },
  draftDeleteLink:{ fontSize: 10.5, color: "var(--z-red)", background: "transparent", border: "none", padding: "var(--z-space-2) var(--z-space-05)", cursor: "pointer", fontFamily: "var(--z-font-mono)", letterSpacing: "0.05em", minHeight: 36 },
  executionCard:{ background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-35) var(--z-space-35)", display: "flex", flexDirection: "column", gap: "var(--z-space-25)" },
  executionKicker:{ fontSize: 10, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.1em", fontWeight: 700 },
  executionStatus:{ fontSize: 9, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-pill)", padding: "var(--z-space-05) var(--z-space-2)" },
  executionTitle:{ fontSize: 18, color: "var(--z-t1)", fontFamily: "var(--z-font-mono)", fontWeight: 700, lineHeight: 1.15 },
  executionMetrics:{ display: "flex", gap: "var(--z-space-25)", flexWrap: "wrap", color: "var(--z-muted)", fontSize: 11, fontFamily: "var(--z-font-mono)", letterSpacing: "0.03em" },
  executionNote:{ margin: 0, color: "var(--z-muted)", fontSize: 11.5, lineHeight: 1.5 },
  executionProgress:{ color: "var(--z-accent)", fontSize: 10.5, fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" },
  executionPlanBtn:{ background: "transparent", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-sm)", color: "var(--z-muted)", fontSize: 10, fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em", padding: "var(--z-space-2) var(--z-space-25)", cursor: "pointer", minHeight: 32 },
  executionReviewBtn:{ background: tint("accent", 0.10), border: `1px solid ${tint("accent", 0.3)}`, borderRadius: "var(--z-radius-sm)", color: "var(--z-accent)", fontSize: 10, fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em", padding: "var(--z-space-2) var(--z-space-25)", cursor: "pointer", minHeight: 32 },
  weekReviewHeader:{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--z-space-3)", border: `1px solid ${tint("accent", 0.25)}`, borderRadius: "var(--z-radius-lg)", background: tint("accent", 0.06), padding: "var(--z-space-3) var(--z-space-3)" },
  weekReviewCopy:{ margin: "var(--z-space-15) var(--z-space-0) var(--z-space-0)", color: "var(--z-muted)", fontSize: 10.5, lineHeight: 1.45 },
  coachSummary:{ background: `linear-gradient(135deg, ${tint("accent", 0.10)}, rgba(var(--z-card-rgb), 0.86))`, border: `1px solid ${tint("accent", 0.24)}`, borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-35) var(--z-space-35)", display: "flex", flexDirection: "column", gap: "var(--z-space-25)" },
  summaryKicker:{ fontSize: 9.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em", textTransform: "uppercase", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  summaryTitle:{ marginTop: "var(--z-space-1)", fontSize: 17, color: "var(--z-t1)", fontFamily: "var(--z-font-mono)", fontWeight: 700, lineHeight: 1.15, letterSpacing: 0 },
  summaryRisk:{ border: "1px solid var(--z-accent)", borderRadius: "var(--z-radius-pill)", padding: "var(--z-space-1) var(--z-space-2)", fontSize: 9.5, fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em", textTransform: "uppercase", background: "rgba(var(--z-bg-rgb), 0.38)" },
  summaryMetricGrid:{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "var(--z-space-2)" },
  summaryMetric:{ border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-2) var(--z-space-2)", background: "rgba(var(--z-bg-rgb), 0.22)", display: "flex", flexDirection: "column", gap: "var(--z-space-1)", minWidth: 0 },
  summaryMetricLabel:{ fontSize: 8.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.1em" },
  summaryMetricValue:{ fontSize: 13.5, color: "var(--z-t1)", fontFamily: "var(--z-font-mono)", lineHeight: 1.05, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  summaryMetricDetail:{ fontSize: 9.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", lineHeight: 1.2 },
  summaryLine:{ margin: 0, color: "var(--z-muted)", fontSize: 11, lineHeight: 1.5, fontFamily: "var(--z-font-mono)" },
  whyBox:{ border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-lg)", background: "rgba(var(--z-bg-rgb), 0.16)", padding: "var(--z-space-25)" },
  whyToggle:{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--z-space-25)", border: "none", background: "transparent", color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", cursor: "pointer", padding: "var(--z-space-0)", minHeight: 26 },
  roadmapBox:{ border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-lg)", background: "rgba(var(--z-card-rgb), 0.45)", padding: "var(--z-space-3)", overflow: "hidden" },
  roadmapTitle:{ fontSize: 10, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.12em", fontWeight: 700 },
  roadmapSub:{ marginTop: "var(--z-space-1)", fontSize: 10.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  roadmapRace:{ fontSize: 10, color: "var(--z-t2)", fontFamily: "var(--z-font-mono)", whiteSpace: "nowrap" },
  roadmapRail:{ display: "flex", flexDirection: "column", gap: "var(--z-space-2)", padding: "var(--z-space-05) var(--z-space-0) var(--z-space-1)" },
  roadmapWeek:{ border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-2) var(--z-space-25)", display: "flex", flexDirection: "column", gap: "var(--z-space-15)", overflow: "hidden" },
  roadmapWeekHead:{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--z-space-25)" },
  roadmapBarTrack:{ height: 4, borderRadius: "var(--z-radius-pill)", background: "rgba(var(--z-bg-rgb), 0.48)", overflow: "hidden" },
  roadmapBar:{ display: "block", height: "100%", borderRadius: "var(--z-radius-pill)", opacity: 0.8 },
  roadmapWeekNo:{ position: "relative", fontSize: 8.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em" },
  roadmapPhase:{ position: "relative", fontSize: 9.5, color: "var(--z-t1)", fontFamily: "var(--z-font-mono)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  roadmapMetrics:{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "var(--z-space-05)", color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", fontSize: 8.5, whiteSpace: "nowrap" },
  roadmapFocus:{ color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", fontSize: 9.5, lineHeight: 1.35 },
  roadmapRaceNode:{ border: `1px solid ${tint("accent", 0.35)}`, borderRadius: "var(--z-radius-md)", padding: "var(--z-space-2) var(--z-space-25)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--z-space-25)", background: tint("accent", 0.08) },
  roadmapRaceDot:{ width: 9, height: 9, borderRadius: "50%", background: "var(--z-accent)", flexShrink: 0 },
  roadmapLegend:{ display: "flex", gap: "var(--z-space-2)", flexWrap: "wrap", marginTop: "var(--z-space-2)", fontSize: 8.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em" },
  fullIntelligence:{ border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-lg)", background: "rgba(var(--z-bg-rgb), 0.18)", padding: "var(--z-space-3) var(--z-space-3)" },
  fullIntelligenceTitle:{ fontSize: 10, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.12em", fontWeight: 700 },
  fullIntelligenceMeta:{ fontSize: 9, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.05em", textTransform: "uppercase" },
  fullIntelligenceRow:{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--z-space-3)", padding: "var(--z-space-25) var(--z-space-0)" },
  fullIntelligenceLabel:{ fontSize: 9, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.09em", flexShrink: 0 },
  fullIntelligenceValue:{ fontSize: 11.5, color: "var(--z-t1)", fontFamily: "var(--z-font-mono)", fontWeight: 700, lineHeight: 1.25 },
  fullIntelligenceDetail:{ marginTop: "var(--z-space-1)", fontSize: 9.5, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", lineHeight: 1.3 },
  cycleSummary:{ background: `linear-gradient(135deg, ${tint("accent", 0.10)}, rgba(var(--z-card-rgb), 0.86))`, border: `1px solid ${tint("accent", 0.24)}`, borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-35) var(--z-space-35)", display: "flex", flexDirection: "column", gap: "var(--z-space-3)" },
  cycleKicker:{ fontSize: 9, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.12em", fontWeight: 700 },
  cycleRace:{ marginTop: "var(--z-space-1)", fontSize: 17, color: "var(--z-t1)", fontFamily: "var(--z-font-serif)", lineHeight: 1.15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  cycleRaceMeta:{ marginTop: "var(--z-space-15)", fontSize: 10, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", lineHeight: 1.35 },
  cycleCountdown:{ minWidth: 54, display: "flex", flexDirection: "column", alignItems: "flex-end", color: "var(--z-accent)", fontFamily: "var(--z-font-mono)" },
  cycleProgressTrack:{ height: 5, borderRadius: "var(--z-radius-pill)", background: "rgba(var(--z-bg-rgb), 0.5)", overflow: "hidden" },
  cycleMetricGrid:{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "var(--z-space-2)" },
  cycleMetric:{ border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", background: "rgba(var(--z-bg-rgb), 0.2)", padding: "var(--z-space-2)", display: "flex", flexDirection: "column", gap: "var(--z-space-1)", minWidth: 0 },
  cycleNext:{ borderTop: "1px solid var(--z-border-muted)", paddingTop: "var(--z-space-25)", display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 10, rowGap: 3, alignItems: "baseline", fontFamily: "var(--z-font-mono)" },
  planControls:{ border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-lg)", overflow: "hidden", background: "rgba(var(--z-bg-rgb), 0.18)" },
  planControlsTitle:{ padding: "var(--z-space-25) var(--z-space-3) var(--z-space-2)", color: "var(--z-dim)", fontSize: 9, fontFamily: "var(--z-font-mono)", letterSpacing: "0.12em", fontWeight: 700 },
  planControlRow:{ width: "100%", border: "none", borderTop: "1px solid var(--z-border-muted)", background: "transparent", color: "var(--z-t1)", padding: "var(--z-space-25) var(--z-space-3)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--z-space-3)", textAlign: "left", cursor: "pointer" },
  fullReviewBox:{ border: `1px solid ${tint("accent", 0.3)}`, borderRadius: "var(--z-radius-lg)", background: "rgba(var(--z-bg-rgb), 0.26)", padding: "var(--z-space-3)", display: "flex", flexDirection: "column", gap: "var(--z-space-3)" },
  fullReviewTitle:{ fontSize: 10.5, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.12em", fontWeight: 700 },
  fullReviewCopy:{ margin: "var(--z-space-15) var(--z-space-0) var(--z-space-0)", color: "var(--z-muted)", fontSize: 11, lineHeight: 1.5 },
  fullReviewPreviewLabel:{ fontSize: 9, color: "var(--z-amber)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.1em", fontWeight: 700 },
  fullReviewActions:{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "var(--z-space-2)", flexWrap: "wrap", paddingTop: "var(--z-space-05)" },
  overviewCell:{ border: "1px solid var(--z-border-muted)", background: "rgba(var(--z-card-rgb), 0.72)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25) var(--z-space-25)", display: "flex", flexDirection: "column", gap: "var(--z-space-1)", minWidth: 0 },
  overviewLabel:{ fontSize: 8.5, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.1em" },
  overviewValue:{ fontSize: 12.5, color: "var(--z-t1)", fontFamily: "var(--z-font-mono)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  overviewDetail:{ fontSize: 10, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", lineHeight: 1.35 },
  expandBtn:  { display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", background: "none", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-3) var(--z-space-35)", cursor: "pointer", color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", fontSize: 11, letterSpacing: "0.08em", minHeight: 42 },
  targetsRow: { display: "flex", gap: "var(--z-space-4)", background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-35) var(--z-space-4)", flexWrap: "wrap" },
  planCard:   { background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-35) var(--z-space-4)" },
  spinDot:    { width: 8, height: 8, borderRadius: "50%", background: "var(--z-accent)", display: "inline-block", animation: "pulse 1s ease-in-out infinite" },
};
