import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { collection, addDoc, getDocs, query, orderBy, limit, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useLang } from "../lib/i18n/index.jsx";
import { getAthleteProfile } from "../lib/db/profileDb";
import { getRecentWeeklySignals } from "../lib/db/trainingDb";
import { getSessionSignalsRecent } from "../lib/db/integrationDb";
import { buildSessionContext } from "../lib/integrations/activityTransform";
import { getRaces } from "../lib/db/userRaceDb";
import { getWeekId } from "../lib/utils";

const plansCol = (uid) => collection(db, `users/${uid}/coachPlans`);
const COACH_MODEL    = "claude-sonnet-4-5";
const COACH_URL      = "https://asia-southeast1-zenx-ultra.cloudfunctions.net/askCoach";
const PLAN_URL       = "https://asia-southeast1-zenx-ultra.cloudfunctions.net/generatePlan";

// ── Call via Cloud Function proxy (onRequest → direct fetch) ──────────────────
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
    body: JSON.stringify({ system: systemPrompt, messages, max_tokens: 1500 }),
  });
  if (!res.ok) throw new Error(`Plan HTTP ${res.status}`);
  const data = await res.json();
  if (data.content?.[0]?.text) return data.content[0].text;
  if (data.error) throw new Error(data.error);
  throw new Error("Unexpected response format from plan generator.");
}

// ── System prompt builder ─────────────────────────────────────────────────────
function buildSystem(ctx) {
  const { athlete, weekly, races, lang } = ctx;
  const isVi = lang === "vi";

  return `You are ZenX Ultra AI Coach — a precision endurance intelligence system.

Philosophy: "System over Emotion" · "Stillness in Motion"
Respond in ${isVi ? "Vietnamese" : "English"}.
Be direct, data-driven, specific. No fluff. Flag risk before opportunity.
Keep responses under 280 words unless asked for detail.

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

// ── Plan system prompt builder ────────────────────────────────────────────────
function buildPlanSystem(ctx) {
  const { athlete, weekly, races, lang } = ctx;
  const isVi = lang === "vi";

  return `You are ZenX Ultra AI Coach generating a STRUCTURED WEEKLY TRAINING PLAN.

Philosophy: "System over Emotion" · "Stillness in Motion"
Respond in ${isVi ? "Vietnamese" : "English"}.

CRITICAL RULES:
- You are generating a RECOMMENDATION based on engine outputs below. You do NOT compute scores.
- Every recommendation MUST cite which engine signal it is based on.
- You may NOT override or contradict deterministic engine outputs.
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

OUTPUT FORMAT — return exactly this structure:
## WEEKLY PLAN · [WEEK_ID]

### ENGINE ASSESSMENT
[2-3 sentences citing specific engine numbers — what they mean for this week]

### RISK FLAGS
[List any risks based on engine outputs. If none: "No flags this week."]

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
[1-2 sentences. Must reference at least one engine output number.]`;
}

// ── History plan card ─────────────────────────────────────────────────────────
function PlanCard({ plan, t }) {
  const [expanded, setExpanded] = useState(false);
  const date = plan.generatedAt?.toDate?.() ?? new Date();
  const dateStr = date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <motion.div style={C.planCard} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <span style={{ fontSize: 12, color: "#00C896", fontFamily: "monospace", letterSpacing: "0.1em" }}>
            {t.coach.historyWeek} {plan.weekId}
          </span>
          <div style={{ fontSize: 11, color: "#4A5E72", fontFamily: "monospace", marginTop: 2 }}>{dateStr}</div>
        </div>
        <button
          style={{ fontSize: 11, color: "#7FA898", background: "none", border: "1px solid #2D3A4F", borderRadius: 4, padding: "4px 10px", cursor: "pointer", fontFamily: "monospace", letterSpacing: "0.08em" }}
          onClick={() => setExpanded(e => !e)}
        >
          {expanded ? t.coach.historyClose : t.coach.historyView}
        </button>
      </div>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden" }}
          >
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #1E2D42" }}>
              <pre style={{ fontSize: 12, color: "#C8DED8", fontFamily: "monospace", whiteSpace: "pre-wrap", lineHeight: 1.65, margin: 0 }}>
                {plan.response}
              </pre>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
function Bubble({ msg }) {
  const isUser = msg.role === "user";
  return (
    <motion.div style={{ display:"flex", alignItems:"flex-end", gap:8, justifyContent: isUser?"flex-end":"flex-start" }}
      initial={{ opacity:0, y:6 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.2 }}>
      {!isUser && (
        <svg width="22" height="22" viewBox="0 0 28 28" fill="none" style={{ flexShrink:0, marginBottom:2 }}>
          <rect width="28" height="28" rx="3" fill="#00C896" fillOpacity="0.1" stroke="#00C896" strokeWidth="0.5"/>
          <path d="M7 8h14L7 20h14" stroke="#00C896" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      )}
      <div style={{
        padding:"10px 14px", border:"1px solid", wordBreak:"break-word",
        maxWidth: isUser?"80%":"90%",
        background:  isUser?"rgba(0,200,150,0.08)":"#1E2535",
        borderColor: isUser?"rgba(0,200,150,0.2)":"#2D3A4F",
        borderRadius: isUser?"12px 12px 3px 12px":"3px 12px 12px 12px",
      }}>
        <p style={{ fontSize:14, lineHeight:1.65, fontFamily:"monospace", whiteSpace:"pre-wrap", margin:0,
          color: isUser?"#A8EED8":"#C8DED8" }}>{msg.content}</p>
        <span style={{ display:"block", fontSize:11, color:"#4A5E72", marginTop:5, letterSpacing:"0.06em", fontFamily:"monospace" }}>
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
        <rect width="28" height="28" rx="3" fill="#00C896" fillOpacity="0.1" stroke="#00C896" strokeWidth="0.5"/>
        <path d="M7 8h14L7 20h14" stroke="#00C896" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <div style={{ padding:"12px 16px", background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:"3px 12px 12px 12px" }}>
        <div style={{ display:"flex", gap:4, alignItems:"center" }}>
          {[0,1,2].map(i => (
            <motion.div key={i} style={{ width:5, height:5, borderRadius:"50%", background:"#00C896" }}
              animate={{ opacity:[0.3,1,0.3] }} transition={{ duration:1.2, repeat:Infinity, delay:i*0.2 }}/>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Context pill ──────────────────────────────────────────────────────────────
function CtxPill({ label, active, loading, count }) {
  const col = loading?"#4A5E72":active?"#00C896":"#4A5E72";
  const displayLabel = active && count != null ? `${label} · ${count}` : label;
  return (
    <div style={{ display:"flex", alignItems:"center", gap:4, fontSize:11, letterSpacing:"0.1em", fontFamily:"monospace",
      border:`1px solid ${active&&!loading?"rgba(0,200,150,0.2)":"#2D3A4F"}`, borderRadius:4, padding:"3px 7px", color:col, transition:"all 0.3s" }}>
      <span style={{ width:4, height:4, borderRadius:"50%", background:col, display:"inline-block" }}/>
      {displayLabel}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function CoachPage({ uid, initialTab }) {
  const { t, lang } = useLang();
  const [activeTab,  setActiveTab]  = useState(initialTab ?? "chat");
  const [messages,   setMessages]   = useState([]);
  const [input,      setInput]      = useState("");
  const [loading,    setLoading]    = useState(false);
  const [ctxReady,   setCtxReady]   = useState(false);
  const [ctx,        setCtx]        = useState({ athlete:null, weekly:null, races:[] });
  // Plan tab state
  const [planText,   setPlanText]   = useState(null);
  const [planLoading,setPlanLoading]= useState(false);
  const [planSaved,  setPlanSaved]  = useState(false);
  const [planError,  setPlanError]  = useState(null);
  // History tab state
  const [plans,      setPlans]      = useState([]);
  const [histLoading,setHistLoading]= useState(false);

  const bottomRef  = useRef(null);
  const inputRef   = useRef(null);
  const historyRef = useRef([]);

  // Load context
  useEffect(() => {
    if (!uid) return;
    (async () => {
      try {
        const [athlete, weeklies, races, sessionSignals] = await Promise.all([
          getAthleteProfile(uid).catch(()=>null),
          getRecentWeeklySignals(uid, 1).catch(()=>[]),
          getRaces(uid).catch(()=>[]),
          getSessionSignalsRecent(db, uid, 28).catch(()=>[]),
        ]);
        setCtx({ athlete, weekly: weeklies[0]??null, races: races.filter(r=>r.status==="target"||r.status==="registered"), sessionSignals, lang });
      } finally { setCtxReady(true); }
    })();
  }, [uid, lang]);

  // Greeting on context load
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

  // Load plan history when switching to history tab
  useEffect(() => {
    if (activeTab !== "history" || !uid) return;
    setHistLoading(true);
    const q = query(plansCol(uid), orderBy("generatedAt", "desc"), limit(20));
    getDocs(q)
      .then(snap => setPlans(snap.docs.map(d => ({ id: d.id, ...d.data() }))))
      .catch(() => {})
      .finally(() => setHistLoading(false));
  }, [activeTab, uid]);

  // Auto-scroll chat
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages, loading]);

  // ── Chat send ─────────────────────────────────────────────────────────────
  async function send(text) {
    const txt = (text ?? input).trim();
    if (!txt || loading) return;
    setInput("");
    const userMsg = { id: Date.now(), role:"user", content:txt, time: nowTime(lang) };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);
    historyRef.current = [...historyRef.current, { role:"user", content:txt }];
    try {
      const reply = await callCoach(buildSystem({ ...ctx, lang }), historyRef.current);
      historyRef.current = [...historyRef.current, { role:"assistant", content:reply }];
      if (historyRef.current.length > 20) historyRef.current = historyRef.current.slice(-20);
      setMessages(prev => [...prev, { id: Date.now()+1, role:"assistant", content:reply, time: nowTime(lang) }]);
      if (txt.includes("kế hoạch") || txt.includes("plan") || txt.includes("tuần tới")) {
        addDoc(plansCol(uid), {
          weekId: getWeekId(), generatedAt: serverTimestamp(),
          prompt: txt, response: reply,
          contextSnapshot: { athleteFeatures: ctx.athlete?._features??null, weeklyFeatures: ctx.weekly?._features??null },
          llmModel: COACH_MODEL,
        }).catch(() => {});
      }
    } catch (e) {
      const errMsg = e.message?.includes("CORS") || e.message?.includes("fetch")
        ? t.coach.errorProxy
        : `${t.coach.errorConnect}: ${e.message}`;
      setMessages(prev => [...prev, { id:Date.now()+2, role:"assistant", content:errMsg, time:nowTime(lang) }]);
    } finally { setLoading(false); }
  }

  // ── Plan generation ─────────────────────────────────────────────────────
  async function generatePlan() {
    if (planLoading) return;
    setPlanLoading(true); setPlanError(null); setPlanSaved(false); setPlanText(null);
    try {
      const weekId = getWeekId();
      const prompt = lang === "vi"
        ? `Tạo kế hoạch tập luyện chi tiết cho tuần ${weekId} dựa trên tất cả engine outputs trong system prompt.`
        : `Generate a detailed training plan for week ${weekId} based on all engine outputs in the system prompt.`;
      const reply = await callPlan(buildPlanSystem({ ...ctx, lang }), [{ role:"user", content: prompt }]);
      setPlanText(reply);
      // Auto-save to Firestore
      await addDoc(plansCol(uid), {
        weekId, generatedAt: serverTimestamp(),
        prompt, response: reply, type: "structured_plan",
        contextSnapshot: {
          athleteFeatures: ctx.athlete?._features ?? null,
          weeklyFeatures:  ctx.weekly?._features  ?? null,
          readiness:       ctx.weekly?._features?.overallWeeklyReadiness ?? null,
        },
        llmModel: COACH_MODEL,
      });
      setPlanSaved(true);
    } catch (e) {
      setPlanError(e.message?.includes("CORS") || e.message?.includes("fetch")
        ? t.coach.errorProxy
        : `${t.coach.errorConnect}: ${e.message}`);
    } finally { setPlanLoading(false); }
  }

  const hasCtx  = ctx.athlete && ctx.weekly;
  const suggested = t.coach.suggested;

  return (
    <div style={C.root}>
      {/* Context status bar */}
      <div style={C.ctxBar}>
        <CtxPill label={t.coach.ctxProfile}  active={!!ctx.athlete} loading={!ctxReady}/>
        <CtxPill label={t.coach.ctxTraining} active={!!ctx.weekly}  loading={!ctxReady}/>
        <CtxPill label={t.coach.ctxRaces}    active={ctx.races?.length>0} loading={!ctxReady} count={ctx.races?.length||null}/>
        <span style={{ marginLeft:"auto", fontSize:11, color:"#4A5E72", fontFamily:"monospace" }}>{t.coach.versionLabel}</span>
      </div>

      {/* Tabs */}
      <div style={C.tabRow}>
        {[
          [t.coach.tabChat,    "chat"],
          [t.coach.tabPlan,    "plan"],
          [t.coach.tabHistory, "history"],
        ].map(([label, id]) => (
          <button key={id}
            style={{ ...C.tabBtn, borderBottomColor: activeTab===id?"#00C896":"transparent", color: activeTab===id?"#00C896":"#7FA898" }}
            onClick={() => setActiveTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {/* ── CHAT TAB ── */}
      {activeTab === "chat" && (
        <>
          <div style={C.thread}>
            {!ctxReady && messages.length === 0 && (
              <div style={{ display:"flex", flexDirection:"column", gap:8, padding:"4px 0" }}>
                {[80, 55, 65].map((w, i) => (
                  <motion.div key={i} style={{ height:12, borderRadius:3, background:"#1E2535", width:`${w}%` }}
                    animate={{ opacity:[0.4,0.7,0.4] }} transition={{ duration:1.4, repeat:Infinity, delay:i*0.2 }}/>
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
                <button key={p} style={C.suggestBtn} onClick={()=>send(p)}>{p}</button>
              ))}
            </div>
          )}

          <div style={C.inputArea}>
            <div style={{ flex:1, display:"flex", flexDirection:"column", gap:4 }}>
              <textarea
                ref={inputRef}
                style={C.input}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key==="Enter"&&!e.shiftKey) { e.preventDefault(); send(); } }}
                placeholder={hasCtx ? t.coach.placeholder : t.coach.placeholderOff}
                rows={1}
                disabled={!hasCtx || loading}
              />
              {hasCtx && (
                <span style={{ fontSize:10, color:"#2D3A4F", fontFamily:"monospace", letterSpacing:"0.05em", paddingLeft:2 }}>
                  {t.coach.shiftEnterHint}
                </span>
              )}
            </div>
            <button
              style={{ ...C.sendBtn, opacity: !input.trim()||loading||!hasCtx?0.35:1, cursor: !input.trim()||loading||!hasCtx?"not-allowed":"pointer" }}
              onClick={() => send()} disabled={!input.trim()||loading||!hasCtx}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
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
                <BasisStat label={t.coach.planReadiness} value={ctx.weekly?._features?.overallWeeklyReadiness ?? "—"} unit="/100" />
                <BasisStat label={t.coach.planRisk}      value={ctx.athlete?._features?.injuryRiskSensitivity ?? "—"} unit="/100" />
                <BasisStat label={t.coach.planAdapt}     value={ctx.athlete?._features?.adaptationCapacityScore ?? "—"} unit="/100" />
                <BasisStat label={t.coach.planRSI}       value={ctx.races?.[0]?._rsi?.raceSeverityIndex ?? "—"} unit="" />
              </div>
            </div>
          )}

          {!hasCtx && (
            <div style={C.noCtxCard}>
              <span style={{ fontSize:13, color:"#7FA898", fontFamily:"monospace" }}>{t.coach.planNoCtx}</span>
            </div>
          )}

          {/* Generate button */}
          {hasCtx && (
            <button
              style={{ ...C.generateBtn, opacity: planLoading ? 0.6 : 1, cursor: planLoading ? "not-allowed" : "pointer" }}
              onClick={generatePlan}
              disabled={planLoading}
            >
              {planLoading
                ? <><span style={C.spinDot}/>{t.coach.planGenerating}</>
                : t.coach.planGenerate
              }
            </button>
          )}

          {planError && (
            <div style={{ padding:"10px 14px", background:"rgba(224,85,85,0.08)", border:"1px solid rgba(224,85,85,0.2)", borderRadius:8, marginBottom:12 }}>
              <span style={{ fontSize:12, color:"#E05555", fontFamily:"monospace" }}>{planError}</span>
            </div>
          )}

          {planSaved && !planText && (
            <div style={{ textAlign:"center", fontSize:12, color:"#00C896", fontFamily:"monospace", letterSpacing:"0.08em", padding:8 }}>
              {t.coach.planSaved}
            </div>
          )}

          {/* Plan output */}
          {planText && (
            <motion.div style={C.planOutput} initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}>
              {planSaved && (
                <div style={{ marginBottom:10, fontSize:11, color:"#00C896", fontFamily:"monospace", letterSpacing:"0.1em" }}>
                  ✓ {t.coach.planSaved}
                </div>
              )}
              <pre style={{ fontSize:13, color:"#C8DED8", fontFamily:"monospace", whiteSpace:"pre-wrap", lineHeight:1.75, margin:0 }}>
                {planText}
              </pre>
              <div style={{ marginTop:14, padding:"10px 12px", background:"rgba(0,200,150,0.04)", border:"1px solid rgba(0,200,150,0.1)", borderRadius:6 }}>
                <span style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", lineHeight:1.6 }}>
                  ⓘ {t.coach.planNote}
                </span>
              </div>
            </motion.div>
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
                <motion.div key={i} style={{ height:52, borderRadius:8, background:"#1E2535" }}
                  animate={{ opacity:[0.4,0.7,0.4] }} transition={{ duration:1.4, repeat:Infinity, delay:i*0.15 }}/>
              ))}
            </div>
          )}
          {!histLoading && plans.length === 0 && (
            <p style={{ fontSize:13, color:"#4A5E72", fontFamily:"monospace", marginTop:16, lineHeight:1.6 }}>
              {t.coach.historyEmpty}
            </p>
          )}
          {!histLoading && plans.map(plan => (
            <PlanCard key={plan.id} plan={plan} t={t}/>
          ))}
        </div>
      )}
    </div>
  );
}
function nowTime(lang) {
  const locale = lang === "vi" ? "vi-VN" : "en-US";
  return new Date().toLocaleTimeString(locale, { hour:"2-digit", minute:"2-digit" });
}

function BasisStat({ label, value, unit }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:2 }}>
      <span style={{ fontSize:16, fontFamily:"'DM Serif Display',serif", color:"#E8F2EE" }}>{value}<span style={{ fontSize:10, color:"#4A5E72" }}>{unit}</span></span>
      <span style={{ fontSize:10, color:"#7FA898", fontFamily:"monospace", letterSpacing:"0.08em", textAlign:"center" }}>{label}</span>
    </div>
  );
}

const C = {
  root:        { display:"flex", flexDirection:"column", height:"calc(100vh - 110px)", overflow:"hidden" },
  ctxBar:      { display:"flex", alignItems:"center", gap:6, padding:"8px 16px", borderBottom:"1px solid #1E2D42", background:"rgba(8,12,20,0.8)", flexShrink:0 },
  tabRow:      { display:"flex", borderBottom:"1px solid #1E2D42", flexShrink:0 },
  tabBtn:      { flex:1, padding:"10px 0", background:"none", border:"none", borderBottom:"2px solid", cursor:"pointer", fontSize:12, letterSpacing:"0.1em", fontFamily:"monospace", fontWeight:700, transition:"color 0.2s, border-color 0.2s" },
  // Chat
  thread:      { flex:1, overflowY:"auto", padding:"12px 16px", display:"flex", flexDirection:"column", gap:10, WebkitOverflowScrolling:"touch" },
  suggestWrap: { padding:"0 16px 8px", display:"flex", flexWrap:"wrap", gap:6, flexShrink:0 },
  suggestBtn:  { padding:"7px 11px", background:"transparent", border:"1px solid #2D3A4F", borderRadius:6, color:"#A0BEB6", fontSize:13, letterSpacing:"0.03em", cursor:"pointer", fontFamily:"monospace", textAlign:"left" },
  inputArea:   { display:"flex", alignItems:"flex-start", gap:8, padding:"10px 16px 14px", borderTop:"1px solid #1E2D42", background:"rgba(8,12,20,0.95)", flexShrink:0 },
  input:       { flex:1, background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:10, color:"#E8F2EE", fontSize:14, padding:"10px 13px", outline:"none", fontFamily:"monospace", resize:"none", lineHeight:1.5, maxHeight:100, overflow:"auto", transition:"border-color 0.2s" },
  sendBtn:     { width:40, height:40, borderRadius:10, flexShrink:0, background:"rgba(0,200,150,0.1)", border:"1px solid rgba(0,200,150,0.2)", color:"#00C896", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", transition:"opacity 0.2s" },
  // Plan tab
  planArea:    { flex:1, overflowY:"auto", padding:"16px", display:"flex", flexDirection:"column", gap:12, WebkitOverflowScrolling:"touch" },
  planHeader:  { display:"flex", flexDirection:"column", gap:4, marginBottom:4 },
  planTitle:   { fontSize:12, letterSpacing:"0.14em", color:"#4A5E72", fontFamily:"monospace", fontWeight:700 },
  planSubtitle:{ fontSize:12, color:"#7FA898", fontFamily:"monospace", lineHeight:1.5 },
  basisCard:   { background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:8, padding:"12px 14px" },
  basisLabel:  { fontSize:11, letterSpacing:"0.12em", color:"#4A5E72", fontFamily:"monospace", display:"block", marginBottom:12 },
  basisGrid:   { display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 },
  noCtxCard:   { background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:8, padding:"16px", textAlign:"center" },
  generateBtn: { display:"flex", alignItems:"center", justifyContent:"center", gap:8, padding:"13px", background:"rgba(0,200,150,0.08)", border:"1px solid rgba(0,200,150,0.25)", borderRadius:8, color:"#00C896", fontSize:13, letterSpacing:"0.1em", fontFamily:"monospace", fontWeight:700, width:"100%", transition:"opacity 0.2s" },
  spinDot:     { width:8, height:8, borderRadius:"50%", background:"#00C896", display:"inline-block", animation:"pulse 1s ease-in-out infinite" },
  planOutput:  { background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:8, padding:"14px 16px" },
  // History tab
  histArea:    { flex:1, overflowY:"auto", padding:"16px", display:"flex", flexDirection:"column", gap:10, WebkitOverflowScrolling:"touch" },
  planCard:    { background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:8, padding:"12px 14px" },
};