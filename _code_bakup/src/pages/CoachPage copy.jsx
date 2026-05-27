import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useLang } from "../lib/i18n/index.jsx";
import { getAthleteProfile } from "../lib/db/profileDb";
import { getRecentWeeklySignals } from "../lib/db/trainingDb";
import { getRaces } from "../lib/db/raceDb";
import { getWeekId } from "../lib/utils";

const plansCol = (uid) => collection(db, `users/${uid}/coachPlans`);
const COACH_MODEL = "claude-sonnet-4-5";
const COACH_URL   = "https://asia-southeast1-zenx-ultra.cloudfunctions.net/askCoach";

// ── Call via Cloud Function proxy (onRequest → direct fetch) ──────────────────
async function callCoach(systemPrompt, messages) {
  const res = await fetch(COACH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system: systemPrompt, messages }),
  });
  if (!res.ok) throw new Error(`Coach HTTP ${res.status}`);
  const data = await res.json();
  // Anthropic response shape: { content: [{ type:"text", text:"..." }] }
  if (data.content?.[0]?.text) return data.content[0].text;
  if (data.error) throw new Error(data.error);
  throw new Error("Unexpected response format from coach.");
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

// ── Message bubble ────────────────────────────────────────────────────────────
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
export default function CoachPage({ uid }) {
  const { t, lang } = useLang();
  const [messages,  setMessages]  = useState([]);
  const [input,     setInput]     = useState("");
  const [loading,   setLoading]   = useState(false);
  const [ctxReady,  setCtxReady]  = useState(false);
  const [ctx,       setCtx]       = useState({ athlete:null, weekly:null, races:[] });
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);
  // Keep conversation history for multi-turn
  const historyRef = useRef([]);

  // Load context
  useEffect(() => {
    if (!uid) return;
    (async () => {
      try {
        const [athlete, weeklies, races] = await Promise.all([
          getAthleteProfile(uid).catch(()=>null),
          getRecentWeeklySignals(uid, 1).catch(()=>[]),
          getRaces(uid).catch(()=>[]),
        ]);
        setCtx({ athlete, weekly: weeklies[0]??null, races: races.filter(r=>r.status==="target"||r.status==="registered"), lang });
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
          weekly.weekId,
          weekly.totalDistance,
          weekly.totalVertical,
          weekly._features?.overallWeeklyReadiness ?? "—"
        );

    setMessages([{ id:"greet", role:"assistant", content:greeting, time: nowTime(lang) }]);
    historyRef.current = [];
  }, [ctxReady]);

  // Auto-scroll
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages, loading]);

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
      // Keep history to last 10 turns to avoid token bloat
      if (historyRef.current.length > 20) historyRef.current = historyRef.current.slice(-20);

      setMessages(prev => [...prev, { id: Date.now()+1, role:"assistant", content:reply, time: nowTime(lang) }]);

      // Save to Firestore if looks like a plan
      if (txt.includes("kế hoạch") || txt.includes("plan") || txt.includes("tuần tới")) {
        addDoc(plansCol(uid), {
          weekId: getWeekId(), generatedAt: serverTimestamp(),
          prompt: txt, response: reply,
          contextSnapshot: { athleteFeatures: ctx.athlete?._features??null, weeklyFeatures: ctx.weekly?._features??null },
          llmModel: COACH_MODEL,
        }).catch(() => {});
      }
    } catch (e) {
      console.error("Coach error:", e);
      const errMsg = e.message?.includes("CORS") || e.message?.includes("fetch")
        ? t.coach.errorProxy
        : `${t.coach.errorConnect}: ${e.message}`;
      setMessages(prev => [...prev, { id:Date.now()+2, role:"assistant", content:errMsg, time:nowTime(lang) }]);
    } finally { setLoading(false); }
  }

  const hasCtx    = ctx.athlete && ctx.weekly;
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

      {/* Thread */}
      <div style={C.thread}>
        {/* Loading skeleton while context loads */}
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

      {/* Suggested prompts */}
      {messages.length <= 1 && !loading && hasCtx && (
        <div style={C.suggestWrap}>
          {suggested.map(p => (
            <button key={p} style={C.suggestBtn} onClick={()=>send(p)}>{p}</button>
          ))}
        </div>
      )}

      {/* Input */}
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
    </div>
  );
}

function nowTime(lang) {
  const locale = lang === "vi" ? "vi-VN" : "en-US";
  return new Date().toLocaleTimeString(locale, { hour:"2-digit", minute:"2-digit" });
}

const C = {
  root:       { display:"flex", flexDirection:"column", height:"calc(100vh - 110px)", overflow:"hidden" },
  ctxBar:     { display:"flex", alignItems:"center", gap:6, padding:"8px 16px", borderBottom:"1px solid #1E2D42", background:"rgba(8,12,20,0.8)", flexShrink:0 },
  thread:     { flex:1, overflowY:"auto", padding:"12px 16px", display:"flex", flexDirection:"column", gap:10, WebkitOverflowScrolling:"touch" },
  suggestWrap:{ padding:"0 16px 8px", display:"flex", flexWrap:"wrap", gap:6, flexShrink:0 },
  suggestBtn: { padding:"7px 11px", background:"transparent", border:"1px solid #2D3A4F", borderRadius:6, color:"#A0BEB6", fontSize:13, letterSpacing:"0.03em", cursor:"pointer", fontFamily:"monospace", textAlign:"left" },
  inputArea:  { display:"flex", alignItems:"flex-start", gap:8, padding:"10px 16px 14px", borderTop:"1px solid #1E2D42", background:"rgba(8,12,20,0.95)", flexShrink:0 },
  input:      { flex:1, background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:10, color:"#E8F2EE", fontSize:14, padding:"10px 13px", outline:"none", fontFamily:"monospace", resize:"none", lineHeight:1.5, maxHeight:100, overflow:"auto", transition:"border-color 0.2s" },
  sendBtn:    { width:40, height:40, borderRadius:10, flexShrink:0, background:"rgba(0,200,150,0.1)", border:"1px solid rgba(0,200,150,0.2)", color:"#00C896", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", transition:"opacity 0.2s" },
};