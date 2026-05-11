import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  collection, addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import { getAthleteProfile, getRecentWeeklySignals, getRaces, getWeekId } from "../services/zenxUltraService";

const plansCol = (uid) => collection(db, `users/${uid}/ultra/coachPlans`);

// ── Anthropic API call ────────────────────────────────────────────────────────
async function callAICoach(systemPrompt, userMessage) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }],
    }),
  });
  const data = await response.json();
  const text = data.content?.map(b => b.text || "").join("") || "";
  return text;
}

// ── Build system prompt from intelligence context ──────────────────────────────
function buildSystemPrompt(athleteData, weeklyData, raceData) {
  return `You are ZenX Ultra AI Coach — an elite endurance intelligence system built on the philosophy "System over Emotion" and "Stillness in Motion".

CORE IDENTITY:
- You are a precision instrument, not a motivational speaker
- Every recommendation must be data-driven and actionable
- You speak in clear, direct language — no fluff, no filler
- You balance scientific precision with human understanding
- You always flag risk before flagging opportunity

ATHLETE INTELLIGENCE CONTEXT:
${athleteData ? `
Physiology: ${JSON.stringify(athleteData.physiology ?? {})}
Experience: ${JSON.stringify(athleteData.experience ?? {})}
Computed Features:
- Adaptation Capacity Score: ${athleteData._features?.adaptationCapacityScore ?? "N/A"}
- Fatigue Tolerance: ${athleteData._features?.fatigueTolerance ?? "N/A"}
- Experience Weight Factor: ${athleteData._features?.experienceWeightFactor ?? "N/A"}
- Injury Risk Sensitivity: ${athleteData._features?.injuryRiskSensitivity ?? "N/A"}
` : "Athlete profile not yet complete."}

TRAINING SIGNAL CONTEXT (latest week):
${weeklyData ? `
Week ID: ${weeklyData.weekId}
Volume: ${weeklyData.totalDistance}km / ${weeklyData.totalVertical}m vertical
Longest run: ${weeklyData.longestRunKm}km
Sessions: ${weeklyData.sessionCount}
Back-to-back: ${weeklyData.hadBackToBack}
Night run: ${weeklyData.hadNightRun}
Strength: ${weeklyData.hadStrengthSession}
Avg sleep: ${weeklyData.avgSleepHours}h
Stress level: ${weeklyData.avgStressLevel}/10
Computed Signals:
- Weekly Load Density: ${weeklyData._features?.weeklyLoadDensity ?? "N/A"}
- Vertical Stress Index: ${weeklyData._features?.verticalStressIndex ?? "N/A"}
- Long Run Readiness: ${weeklyData._features?.longRunReadinessScore ?? "N/A"}
- Overall Weekly Readiness: ${weeklyData._features?.overallWeeklyReadiness ?? "N/A"}
` : "No weekly training data logged yet."}

TARGET RACES:
${raceData?.length > 0 ? raceData.map(r => `
- ${r.name}: ${r.structure?.distanceKm}km, ${r.structure?.verticalGainM}m D+, RSI: ${r._rsi?.raceSeverityIndex ?? "N/A"}, Date: ${r.raceDate?.toDate?.()?.toLocaleDateString() ?? "TBD"}
`).join("") : "No races registered yet."}

RESPONSE RULES:
- Always respond in Vietnamese if context suggests Vietnamese speaker, English otherwise
- Be direct and specific — give exact numbers when possible
- Structure recommendations clearly (this week, next week, key adjustments)
- Always explain WHY based on the data above
- Flag overtraining risk immediately if signals indicate it
- Never fabricate data not present in context
- Keep responses concise (under 300 words unless asked for detail)`;
}

// ── Message bubble ────────────────────────────────────────────────────────────
function MessageBubble({ msg }) {
  const isUser = msg.role === "user";
  return (
    <motion.div
      style={{ ...c.bubbleWrap, justifyContent: isUser ? "flex-end" : "flex-start" }}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      {!isUser && (
        <div style={c.coachAvatar}>
          <ZLogo size={18}/>
        </div>
      )}
      <div style={{
        ...c.bubble,
        background:  isUser ? "rgba(0,200,150,0.08)" : "#0D1321",
        borderColor: isUser ? "rgba(0,200,150,0.2)" : "#1A2840",
        borderRadius: isUser ? "12px 12px 3px 12px" : "3px 12px 12px 12px",
        maxWidth: isUser ? "80%" : "92%",
      }}>
        <p style={{ ...c.bubbleText, color: isUser ? "#9EDFCC" : "#B0BED0", whiteSpace: "pre-wrap" }}>
          {msg.content}
        </p>
        <span style={c.bubbleTime}>{msg.time}</span>
      </div>
    </motion.div>
  );
}

// ── Typing indicator ──────────────────────────────────────────────────────────
function TypingIndicator() {
  return (
    <div style={{ ...c.bubbleWrap, justifyContent: "flex-start" }}>
      <div style={c.coachAvatar}><ZLogo size={18}/></div>
      <div style={{ ...c.bubble, background: "#0D1321", borderColor: "#1A2840", borderRadius: "3px 12px 12px 12px" }}>
        <div style={c.typingDots}>
          {[0, 1, 2].map(i => (
            <motion.div
              key={i}
              style={c.dot}
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Suggested prompts ─────────────────────────────────────────────────────────
const SUGGESTED_PROMPTS = [
  "Phân tích tuần training vừa qua của tôi",
  "Kế hoạch tuần tới dựa trên data hiện tại",
  "Tôi có đủ khả năng hoàn thành race mục tiêu không?",
  "Rủi ro lớn nhất tôi đang đối mặt là gì?",
  "Chiến lược fueling cho long run",
  "Tôi có đang over-train không?",
];

// ── AI Coach Page ─────────────────────────────────────────────────────────────
export default function CoachPage({ uid }) {
  const [messages,   setMessages]   = useState([]);
  const [input,      setInput]      = useState("");
  const [loading,    setLoading]    = useState(false);
  const [context,    setContext]    = useState(null);    // { athlete, weekly, races }
  const [ctxLoading, setCtxLoading] = useState(true);
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);

  // Load intelligence context
  useEffect(() => {
    if (!uid) return;
    async function loadCtx() {
      try {
        const [athlete, weeklies, races] = await Promise.all([
          getAthleteProfile(uid),
          getRecentWeeklySignals(uid, 1),
          getRaces(uid),
        ]);
        setContext({
          athlete,
          weekly: weeklies[0] ?? null,
          races:  races.filter(r => r.status === "target" || r.status === "registered"),
        });
      } catch (e) { console.error(e); }
      finally { setCtxLoading(false); }
    }
    loadCtx();
  }, [uid]);

  // Greet on load
  useEffect(() => {
    if (ctxLoading) return;
    const hasProfile = context?.athlete;
    const hasWeekly  = context?.weekly;
    const greeting = hasProfile && hasWeekly
      ? `Intelligence context loaded.\n\nWeek ${context.weekly.weekId}: ${context.weekly.totalDistance}km · ${context.weekly.totalVertical}m D+ · Readiness ${context.weekly._features?.overallWeeklyReadiness ?? "—"}/100\n\nTôi có thể phân tích training, tối ưu kế hoạch tuần tới, hoặc assess khả năng hoàn thành race mục tiêu của bạn. Bắt đầu bằng câu hỏi nào?`
      : !hasProfile
      ? `Chưa có Athlete Profile. Hoàn thiện Profile trong tab Profile trước — tôi cần dữ liệu sinh lý và kinh nghiệm để coaching chính xác.`
      : `Profile đã load. Chưa có training data — hãy log tuần training đầu tiên trong tab Training.`;

    setMessages([{
      id:      "greeting",
      role:    "assistant",
      content: greeting,
      time:    now(),
    }]);
  }, [ctxLoading]);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function sendMessage(text) {
    const userText = text ?? input.trim();
    if (!userText || loading) return;
    setInput("");

    const userMsg = { id: Date.now(), role: "user", content: userText, time: now() };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      const systemPrompt = buildSystemPrompt(context?.athlete, context?.weekly, context?.races);
      // Build conversation history for multi-turn
      const history = messages
        .filter(m => m.id !== "greeting")
        .map(m => ({ role: m.role, content: m.content }));
      history.push({ role: "user", content: userText });

      const reply = await callAICoach(systemPrompt, userText);

      const assistantMsg = {
        id:      Date.now() + 1,
        role:    "assistant",
        content: reply,
        time:    now(),
      };
      setMessages(prev => [...prev, assistantMsg]);

      // Save plan to Firestore if it looks like a weekly plan
      if (userText.toLowerCase().includes("kế hoạch") || userText.toLowerCase().includes("tuần")) {
        await addDoc(plansCol(uid), {
          weekId: getWeekId(),
          generatedAt: serverTimestamp(),
          prompt: userText,
          response: reply,
          contextSnapshot: {
            athleteFeatures: context?.athlete?._features ?? null,
            weeklyFeatures:  context?.weekly?._features  ?? null,
          },
          llmModel: "claude-sonnet-4-20250514",
        }).catch(() => {});
      }
    } catch (e) {
      setMessages(prev => [...prev, {
        id:      Date.now() + 2,
        role:    "assistant",
        content: "Lỗi kết nối. Kiểm tra network và thử lại.",
        time:    now(),
      }]);
    } finally {
      setLoading(false);
    }
  }

  const hasEnoughContext = context?.athlete && context?.weekly;

  return (
    <div style={c.root}>

      {/* Context status bar */}
      <div style={c.ctxBar}>
        <CtxPill label="PROFILE"  active={!!context?.athlete} loading={ctxLoading}/>
        <CtxPill label="TRAINING" active={!!context?.weekly}  loading={ctxLoading}/>
        <CtxPill label="RACES"    active={(context?.races?.length ?? 0) > 0} loading={ctxLoading}/>
        <span style={c.ctxRight}>AI COACH · v1.0</span>
      </div>

      {/* Message thread */}
      <div style={c.thread}>
        {messages.map(msg => <MessageBubble key={msg.id} msg={msg}/>)}
        {loading && <TypingIndicator/>}
        <div ref={bottomRef}/>
      </div>

      {/* Suggested prompts (show when no convo) */}
      {messages.length <= 1 && !loading && hasEnoughContext && (
        <div style={c.suggestWrap}>
          {SUGGESTED_PROMPTS.map(p => (
            <button key={p} style={c.suggestBtn} onClick={() => sendMessage(p)}>
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Input area */}
      <div style={c.inputArea}>
        <textarea
          ref={inputRef}
          style={c.input}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              sendMessage();
            }
          }}
          placeholder={hasEnoughContext ? "Hỏi AI Coach..." : "Hoàn thiện Profile + Training trước..."}
          rows={1}
          disabled={!hasEnoughContext || loading}
        />
        <button
          style={{
            ...c.sendBtn,
            opacity: !input.trim() || loading || !hasEnoughContext ? 0.4 : 1,
            cursor:  !input.trim() || loading || !hasEnoughContext ? "not-allowed" : "pointer",
          }}
          onClick={() => sendMessage()}
          disabled={!input.trim() || loading || !hasEnoughContext}
        >
          <SendIcon/>
        </button>
      </div>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function now() {
  return new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

function CtxPill({ label, active, loading }) {
  return (
    <div style={{
      ...c.ctxPill,
      color: loading ? "#1A2840" : active ? "#00C896" : "#2A3A52",
      borderColor: loading ? "#1A2840" : active ? "rgba(0,200,150,0.2)" : "#1A2840",
    }}>
      <span style={{
        width: 4, height: 4, borderRadius: "50%",
        background: loading ? "#1A2840" : active ? "#00C896" : "#2A3A52",
        display: "inline-block",
      }}/>
      {label}
    </div>
  );
}

function ZLogo({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <rect width="28" height="28" rx="3" fill="#00C896" fillOpacity="0.1" stroke="#00C896" strokeWidth="0.5"/>
      <path d="M7 8h14L7 20h14" stroke="#00C896" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13"/>
      <polygon points="22 2 15 22 11 13 2 9 22 2"/>
    </svg>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const c = {
  root: {
    display: "flex", flexDirection: "column",
    height: "calc(100vh - 110px)",  // header + nav
    overflow: "hidden",
  },
  ctxBar: {
    display: "flex", alignItems: "center", gap: 6, padding: "8px 16px",
    borderBottom: "0.5px solid rgba(255,255,255,0.04)",
    background: "rgba(8,12,20,0.8)",
    flexShrink: 0,
  },
  ctxPill: {
    display: "flex", alignItems: "center", gap: 4,
    fontSize: 8, letterSpacing: "0.1em", fontFamily: "monospace",
    border: "0.5px solid", borderRadius: 4, padding: "3px 7px",
    transition: "all 0.3s",
  },
  ctxRight: { marginLeft: "auto", fontSize: 8, color: "#1A2840", letterSpacing: "0.1em", fontFamily: "monospace" },

  thread: {
    flex: 1, overflowY: "auto", padding: "12px 16px",
    display: "flex", flexDirection: "column", gap: 10,
    WebkitOverflowScrolling: "touch",
  },

  bubbleWrap: { display: "flex", alignItems: "flex-end", gap: 8 },
  coachAvatar: { flexShrink: 0, marginBottom: 2 },
  bubble: {
    padding: "10px 13px", border: "0.5px solid",
    wordBreak: "break-word",
  },
  bubbleText: { fontSize: 13, lineHeight: 1.65, fontFamily: "monospace" },
  bubbleTime: { display: "block", fontSize: 8, color: "#1A2840", marginTop: 5, letterSpacing: "0.06em", fontFamily: "monospace" },

  typingDots: { display: "flex", gap: 4, alignItems: "center", padding: "2px 0" },
  dot: { width: 5, height: 5, borderRadius: "50%", background: "#00C896" },

  suggestWrap: {
    padding: "0 16px 8px", display: "flex", flexWrap: "wrap", gap: 6, flexShrink: 0,
  },
  suggestBtn: {
    padding: "6px 10px", background: "transparent",
    border: "0.5px solid #1A2840", borderRadius: 6,
    color: "#2A3A52", fontSize: 10, letterSpacing: "0.04em",
    cursor: "pointer", fontFamily: "monospace", transition: "all 0.15s",
    textAlign: "left",
  },

  inputArea: {
    display: "flex", alignItems: "flex-end", gap: 8,
    padding: "10px 16px 14px",
    borderTop: "0.5px solid rgba(255,255,255,0.05)",
    background: "rgba(8,12,20,0.95)",
    flexShrink: 0,
  },
  input: {
    flex: 1, background: "#0D1321",
    border: "0.5px solid #1A2840", borderRadius: 10,
    color: "#E8EBF0", fontSize: 13, padding: "10px 13px",
    outline: "none", fontFamily: "monospace",
    resize: "none", lineHeight: 1.5,
    maxHeight: 100, overflow: "auto",
    transition: "border-color 0.2s",
  },
  sendBtn: {
    width: 38, height: 38, borderRadius: 10, flexShrink: 0,
    background: "rgba(0,200,150,0.1)",
    border: "0.5px solid rgba(0,200,150,0.2)",
    color: "#00C896", cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center",
    transition: "opacity 0.2s",
  },
};
