/* ZenX Ultra — COACH tab · 4 real subtabs (faithful to production app)
   Week · Chat · Plan · History.  Reuses Z / za / ZI / ZBadge / ZLabel.
   Exports ZCoach({ lang, mode }) — `mode` sets the landing subtab. */

const { useState: useCS, useRef: useCR, useEffect: useCE } = React;

const CC = {
  vi: {
    title: "AI COACH", model: "Claude Sonnet 4 · v1.0", online: "TRỰC TUYẾN",
    sub: { week: "Tuần này", chat: "Trò chuyện", plan: "Kế hoạch", history: "Lịch sử" },
    // week
    weekId: "2026-W21", active: "ACTIVE", planStructure: "CẤU TRÚC 7 NGÀY",
    adherence: "Tuần này", adherenceOf: "buổi hoàn thành",
    blockName: "KHỐI GIẢM TẢI", blockWhy: "Tuần 1 / 1 · hấp thụ tải",
    targets: { km: "∑km", vert: "D+", sess: "buổi", long: "long run" },
    toPlan: "KẾ HOẠCH →",
    days: { mon: "T2", tue: "T3", wed: "T4", thu: "T5", fri: "T6", sat: "T7", sun: "CN" },
    statusDone: "xong", statusMiss: "lỡ", statusPend: "chờ", today: "HÔM NAY",
    // chat
    intro: "Chào Phong. Mình đã đọc dữ liệu tuần W20: thích nghi 100, sẵn sàng chạy dài 73, nhưng sẵn sàng tổng 64 — có mỏi tích lũy sau đỉnh W18 (96 km). Tuần này nên deload 15–20%, giữ kích thích aerobic và một buổi ngưỡng ngắn.",
    prompts: ["Tuần này nên tập gì?", "Vì sao phải giảm tải?", "Làm sao cải thiện sức leo dốc?", "Tôi có kịp sẵn sàng cho UTMB không?"],
    answers: {
      "Tuần này nên tập gì?": "Giữ tổng ~62 km / 2 080 m+ (giảm ~20% so với W19). Trọng tâm: 1 buổi tempo ngưỡng 12 km (Z3–4) giữa tuần, 1 long run 26 km có dốc cuối tuần (Z2, tăng vertical ≤ 15%), còn lại chạy nhẹ Z1–2 và 1 ngày nghỉ hẳn. Mình đã dựng sẵn ở tab Kế hoạch.",
      "Vì sao phải giảm tải?": "Sức chịu mệt đang ở 69 và sẵn sàng 64 — dưới ngưỡng tối ưu. Tỷ lệ cấp/mạn (ACWR) 1.18 còn an toàn nhưng đang nhích lên sau 3 tuần tải cao. Deload giúp hấp thụ kích thích từ block vừa rồi, hạ nguy cơ chấn thương trước khi vào khối chuyên biệt.",
      "Làm sao cải thiện sức leo dốc?": "Đây là trục yếu nhất so với đòi hỏi UTMB (64 vs 86). Trong 12 tuần tới: thêm 1 buổi vertical/tuần (đi bộ dốc có gậy, 600–900 m+), tăng dần ≤ 15%/tuần; bổ sung sức mạnh đơn chân 2×/tuần. Mình sẽ chèn vào khối Chuyên biệt W25–28.",
      "Tôi có kịp sẵn sàng cho UTMB không?": "Có, với điều kiện. Xác suất hoàn thành hiện 86% theo mô hình. Hai rủi ro: sức leo và khả năng chịu đêm 2. Nếu giữ lộ trình 12 tuần (xây nền → chuyên biệt → đỉnh → giảm tải) và nâng vertical đều, biên an toàn sẽ rộng hơn.",
    },
    fallback: "Mình cần xem thêm dữ liệu buổi tập gần nhất để trả lời chính xác. Trong lúc đó, ưu tiên tuần này vẫn là deload và một buổi ngưỡng ngắn — chi tiết ở tab Kế hoạch.",
    inputPh: "Hỏi AI Coach…", suggested: "GỢI Ý", savePlan: "Lưu thành Plan tuần",
    // plan
    planTitle: "KẾ HOẠCH TUẦN TỚI", planSubtitle: "Dựa trên output engine — AI đề xuất cấu trúc tuần tập.",
    planBasis: "CƠ SỞ PHÂN TÍCH", basis: [
      { k: "Sẵn sàng tuần gần nhất", v: "64", c: "AMBER" },
      { k: "Rủi ro chấn thương", v: "20", c: "GREEN" },
      { k: "Năng lực thích nghi", v: "100", c: "GREEN" },
      { k: "RSI mục tiêu đua", v: "68", c: "RED" },
    ],
    planGenerate: "TẠO KẾ HOẠCH →", planGenerating: "ĐANG PHÂN TÍCH…",
    planActivate: "Kích hoạt Plan tuần này", planActivated: "✓ Plan đang active",
    planNote: "Kế hoạch là gợi ý từ AI dựa trên output engine — không thay thế quyết định của vận động viên.",
    weekTotal: "TỔNG TUẦN", totDelta: "−20% vs W19",
    // history
    historyTitle: "LỊCH SỬ KẾ HOẠCH",
    history: [
      { week: "2026-W21", date: "02 Thg 6", type: "Giảm tải", km: "62", sess: "5", c: "PURPLE", active: true },
      { week: "2026-W20", date: "26 Thg 5", type: "Đỉnh tải", km: "74", sess: "6", c: "AMBER" },
      { week: "2026-W19", date: "19 Thg 5", type: "Đỉnh tải", km: "96", sess: "7", c: "RED" },
      { week: "2026-W18", date: "12 Thg 5", type: "Chuyên biệt", km: "83", sess: "6", c: "INDIGO" },
    ],
    kmU: "km", vertU: "m+", basisOf: "/100",
  },
  en: {
    title: "AI COACH", model: "Claude Sonnet 4 · v1.0", online: "ONLINE",
    sub: { week: "This week", chat: "Chat", plan: "Plan", history: "History" },
    weekId: "2026-W21", active: "ACTIVE", planStructure: "7-DAY STRUCTURE",
    adherence: "This week", adherenceOf: "sessions done",
    blockName: "DELOAD BLOCK", blockWhy: "Week 1 / 1 · absorbing load",
    targets: { km: "∑km", vert: "D+", sess: "sessions", long: "long run" },
    toPlan: "PLAN →",
    days: { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" },
    statusDone: "done", statusMiss: "missed", statusPend: "due", today: "TODAY",
    intro: "Hi Phong. I've read your W20 data: adaptation 100, long-run readiness 73, but overall readiness 64 — accumulated fatigue after the W18 peak (96 km). Deload 15–20% this week, keep the aerobic stimulus and one short threshold session.",
    prompts: ["What should I train this week?", "Why do I need to deload?", "How do I improve climbing?", "Will I be ready for UTMB?"],
    answers: {
      "What should I train this week?": "Keep total ~62 km / 2,080 m+ (about −20% vs W19). Focus: one 12 km threshold tempo (Z3–4) midweek, one 26 km long run with vert at the weekend (Z2, raise vertical ≤ 15%), the rest easy Z1–2 plus one full rest day. I've built it in the Plan tab.",
      "Why do I need to deload?": "Fatigue tolerance is at 69 and readiness 64 — below optimal. Acute/chronic ratio (ACWR) of 1.18 is still safe but creeping up after 3 high-load weeks. A deload lets you absorb the last block's stimulus and lowers injury risk before the specific phase.",
      "How do I improve climbing?": "It's your weakest axis vs UTMB demand (64 vs 86). Over the next 12 weeks: add one vertical session/week (poled power-hiking, 600–900 m+), progress ≤ 15%/week; add single-leg strength 2×/week. I'll slot it into the Specific block W25–28.",
      "Will I be ready for UTMB?": "Yes, conditionally. Finish probability is 86% by the model. Two risks: climbing and second-night tolerance. If you hold the 12-week roadmap (base → specific → peak → taper) and build vertical steadily, the safety margin widens.",
    },
    fallback: "I need to see your latest session data to answer precisely. In the meantime, this week's priority is still a deload plus one short threshold session — details are in the Plan tab.",
    inputPh: "Ask AI Coach…", suggested: "SUGGESTED", savePlan: "Save as weekly plan",
    planTitle: "NEXT WEEK PLAN", planSubtitle: "Based on engine output — AI proposes the week's training structure.",
    planBasis: "ANALYSIS BASIS", basis: [
      { k: "Latest week readiness", v: "64", c: "AMBER" },
      { k: "Injury risk", v: "20", c: "GREEN" },
      { k: "Adaptation capacity", v: "100", c: "GREEN" },
      { k: "Goal-race RSI", v: "68", c: "RED" },
    ],
    planGenerate: "GENERATE PLAN →", planGenerating: "ANALYZING…",
    planActivate: "Activate this week's plan", planActivated: "✓ Plan is active",
    planNote: "The plan is an AI suggestion based on engine output — it doesn't replace the athlete's judgment.",
    weekTotal: "WEEK TOTAL", totDelta: "−20% vs W19",
    historyTitle: "PLAN HISTORY",
    history: [
      { week: "2026-W21", date: "Jun 02", type: "Deload", km: "62", sess: "5", c: "PURPLE", active: true },
      { week: "2026-W20", date: "May 26", type: "Peak", km: "74", sess: "6", c: "AMBER" },
      { week: "2026-W19", date: "May 19", type: "Peak", km: "96", sess: "7", c: "RED" },
      { week: "2026-W18", date: "May 12", type: "Specific", km: "83", sess: "6", c: "INDIGO" },
    ],
    kmU: "km", vertU: "m+", basisOf: "/100",
  },
};

// shared 7-day plan
const PLAN_DAYS = {
  vi: [
    { day: "mon", type: "Phục hồi", detail: "Mobility + chạy nhẹ 6 km", km: "6", vert: "60", zone: "Z1", c: "PURPLE", status: "done" },
    { day: "tue", type: "Tempo ngưỡng", detail: "12 km · khởi động + 3×8' Z3–4", km: "12", vert: "300", zone: "Z3–4", c: "AMBER", status: "done" },
    { day: "wed", type: "Aerobic dễ", detail: "Chạy nền thoải mái", km: "10", vert: "200", zone: "Z2", c: "GREEN", status: "today" },
    { day: "thu", type: "Nghỉ", detail: "Nghỉ hoàn toàn / đi bộ", km: "—", vert: "—", zone: "—", c: "DIM", status: "pend" },
    { day: "fri", type: "Long run có dốc", detail: "26 km địa hình · 60 g carb/h", km: "26", vert: "1 400", zone: "Z2", c: "INDIGO", status: "pend" },
    { day: "sat", type: "Phục hồi", detail: "Chạy nhẹ thả lỏng", km: "8", vert: "120", zone: "Z1", c: "PURPLE", status: "pend" },
    { day: "sun", type: "Cross / Sức mạnh", detail: "Đạp xe 60' + đơn chân", km: "—", vert: "—", zone: "Z1–2", c: "GREEN", status: "pend" },
  ],
  en: [
    { day: "mon", type: "Recovery", detail: "Mobility + easy 6 km", km: "6", vert: "60", zone: "Z1", c: "PURPLE", status: "done" },
    { day: "tue", type: "Threshold tempo", detail: "12 km · warmup + 3×8' Z3–4", km: "12", vert: "300", zone: "Z3–4", c: "AMBER", status: "done" },
    { day: "wed", type: "Easy aerobic", detail: "Comfortable base run", km: "10", vert: "200", zone: "Z2", c: "GREEN", status: "today" },
    { day: "thu", type: "Rest", detail: "Full rest / walk", km: "—", vert: "—", zone: "—", c: "DIM", status: "pend" },
    { day: "fri", type: "Long run w/ vert", detail: "26 km trail · 60 g carb/h", km: "26", vert: "1,400", zone: "Z2", c: "INDIGO", status: "pend" },
    { day: "sat", type: "Recovery", detail: "Easy shakeout", km: "8", vert: "120", zone: "Z1", c: "PURPLE", status: "pend" },
    { day: "sun", type: "Cross / Strength", detail: "60' bike + single-leg", km: "—", vert: "—", zone: "Z1–2", c: "GREEN", status: "pend" },
  ],
};
const WEEK_TARGETS = { km: "62", vert: "2 080", sess: "5", long: "26 km" };

// ── Root ─────────────────────────────────────────────────────────────────────
function ZCoach({ lang = "vi", mode = "week" }) {
  const t = CC[lang];
  const valid = ["week", "chat", "plan", "history"];
  const [view, setView] = useCS(valid.includes(mode) ? mode : "week");
  return (
    <div style={{ padding: "16px 16px 0", display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ width: 40, height: 40, borderRadius: 11, background: za(Z.PURPLE, 0.14), border: `1px solid ${za(Z.PURPLE, 0.3)}`, color: Z.PURPLE, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{ZI.brain(20)}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <h1 style={{ fontFamily: Z.serif, fontSize: 21, fontWeight: 400, color: Z.T1, margin: 0, lineHeight: 1 }}>{t.title}</h1>
            <span style={{ display: "flex", alignItems: "center", gap: 4, background: za(Z.GREEN, 0.1), border: `1px solid ${za(Z.GREEN, 0.25)}`, borderRadius: 999, padding: "2px 7px" }}>
              <span style={{ width: 5, height: 5, borderRadius: "50%", background: Z.GREEN }} />
              <span style={{ fontSize: 8.5, color: Z.GREEN, letterSpacing: "0.1em", fontFamily: Z.mono }}>{t.online}</span>
            </span>
          </div>
          <div style={{ fontSize: 10, color: Z.DIM, fontFamily: Z.mono, letterSpacing: "0.04em", marginTop: 3 }}>{t.model}</div>
        </div>
      </div>

      <ZSubtabs items={["week", "chat", "plan", "history"]} labels={t.sub} active={view} onChange={setView} accent={Z.PURPLE} />

      {view === "week" && <CoachWeek t={t} lang={lang} onPlan={() => setView("plan")} />}
      {view === "chat" && <CoachChat t={t} lang={lang} onPlan={() => setView("plan")} />}
      {view === "plan" && <CoachPlan t={t} lang={lang} onWeek={() => setView("week")} />}
      {view === "history" && <CoachHistory t={t} lang={lang} onWeek={() => setView("week")} />}
    </div>
  );
}

// ── Week (adherence) ─────────────────────────────────────────────────────────
function CoachWeek({ t, lang, onPlan }) {
  const days = PLAN_DAYS[lang];
  const done = days.filter(d => d.status === "done").length;
  const trainingDays = days.filter(d => d.zone !== "—").length;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* block badge */}
      <div style={{ display: "flex", alignItems: "center", gap: 11, background: `linear-gradient(180deg, ${za(Z.PURPLE, 0.1)}, ${Z.CARD} 75%)`, border: `1px solid ${za(Z.PURPLE, 0.28)}`, borderRadius: 11, padding: "13px 15px" }}>
        <span style={{ width: 34, height: 34, borderRadius: 9, background: za(Z.PURPLE, 0.16), border: `1px solid ${za(Z.PURPLE, 0.3)}`, color: Z.PURPLE, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{ZI.flag(16)}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, color: Z.T1, fontWeight: 500 }}>{t.blockName}</div>
          <div style={{ fontSize: 10.5, color: Z.MUTED, fontFamily: Z.mono, marginTop: 2 }}>{t.blockWhy}</div>
        </div>
      </div>

      {/* plan header + adherence */}
      <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: 15 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <span style={{ fontSize: 14, color: Z.PURPLE, fontFamily: Z.mono, fontWeight: 600, letterSpacing: "0.08em" }}>{t.weekId}</span>
            <ZBadge color={Z.GREEN} style={{ fontSize: 8.5 }}>{t.active}</ZBadge>
          </div>
          <button onClick={onPlan} style={{ fontSize: 10, color: Z.MUTED, background: "none", border: `1px solid ${Z.BORDER_MUTED}`, borderRadius: 5, padding: "5px 10px", cursor: "pointer", fontFamily: Z.mono, letterSpacing: "0.06em", minHeight: 32 }}>{t.toPlan}</button>
        </div>
        {/* adherence bar */}
        <div style={{ display: "flex", alignItems: "center", gap: 11, marginTop: 13 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 3 }}>
            <span style={{ fontSize: 26, fontFamily: Z.mono, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>{done}</span>
            <span style={{ fontSize: 13, color: Z.DIM, fontFamily: Z.mono }}>/ {trainingDays}</span>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 10, color: Z.MUTED, fontFamily: Z.mono, letterSpacing: "0.04em", marginBottom: 5 }}>{t.adherence} · {t.adherenceOf}</div>
            <div style={{ display: "flex", gap: 3 }}>
              {days.filter(d => d.zone !== "—").map((d, i) => (
                <span key={i} style={{ flex: 1, height: 5, borderRadius: 2, background: d.status === "done" ? Z.GREEN : d.status === "today" ? za(Z.ACCENT, 0.6) : Z.BORDER_MUTED }} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 7-day grid */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <ZSecLabel>{t.planStructure}</ZSecLabel>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {days.map((d, i) => <PlanDayRow key={i} d={d} t={t} compact />)}
        </div>
        {/* targets */}
        <div style={{ display: "flex", gap: 14, background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 10, padding: "12px 15px", marginTop: 2 }}>
          {[["km", WEEK_TARGETS.km], ["vert", WEEK_TARGETS.vert], ["sess", WEEK_TARGETS.sess], ["long", WEEK_TARGETS.long]].map(([k, v]) => (
            <div key={k} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <span style={{ fontSize: 17, fontFamily: Z.mono, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>{v}</span>
              <span style={{ fontSize: 9, color: Z.DIM, fontFamily: Z.mono, letterSpacing: "0.04em" }}>{t.targets[k]}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

// ── Chat ─────────────────────────────────────────────────────────────────────
function CoachChat({ t, lang, onPlan }) {
  const [msgs, setMsgs] = useCS(() => [{ from: "coach", text: t.intro }]);
  const [used, setUsed] = useCS([]);
  const [draft, setDraft] = useCS("");
  const [typing, setTyping] = useCS(false);
  useCE(() => { setMsgs([{ from: "coach", text: t.intro }]); setUsed([]); }, [lang]);

  const ask = (text) => {
    const q = text.trim();
    if (!q || typing) return;
    const answer = t.answers[q] || t.fallback;
    setMsgs(m => [...m, { from: "me", text: q }]);
    setUsed(u => [...u, q]);
    setDraft(""); setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMsgs(m => [...m, { from: "coach", text: answer, plan: !!t.answers[q] && q === t.prompts[0] }]);
    }, 650);
  };
  const remaining = t.prompts.filter(p => !used.includes(p));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {msgs.map((m, i) => <Bubble key={i} m={m} onPlan={onPlan} planLabel={t.savePlan} />)}
        {typing && <TypingBubble />}
      </div>
      {remaining.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 2 }}>
          <span style={{ fontSize: 9.5, color: Z.DIM, letterSpacing: "0.12em", fontFamily: Z.mono }}>{t.suggested}</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
            {remaining.map(p => (
              <button key={p} onClick={() => ask(p)} style={{ background: za(Z.PURPLE, 0.07), border: `1px solid ${za(Z.PURPLE, 0.22)}`, borderRadius: 999, color: Z.T2, fontSize: 11, fontFamily: Z.sans, padding: "7px 12px", cursor: "pointer", minHeight: 34, lineHeight: 1.2, textAlign: "left" }}>{p}</button>
            ))}
          </div>
        </div>
      )}
      <form onSubmit={e => { e.preventDefault(); ask(draft); }} style={{ display: "flex", gap: 8, alignItems: "center", background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "6px 6px 6px 14px", marginTop: 2, position: "sticky", bottom: 8 }}>
        <input value={draft} onChange={e => setDraft(e.target.value)} placeholder={t.inputPh} style={{ flex: 1, minWidth: 0, background: "transparent", border: "none", outline: "none", color: Z.T1, fontSize: 13, fontFamily: Z.sans }} />
        <button type="submit" disabled={!draft.trim()} aria-label="send" style={{ width: 36, height: 36, borderRadius: 8, background: draft.trim() ? Z.PURPLE : Z.BORDER_MUTED, border: "none", color: draft.trim() ? "#fff" : Z.DIM, display: "flex", alignItems: "center", justifyContent: "center", cursor: draft.trim() ? "pointer" : "default", flexShrink: 0 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>
        </button>
      </form>
    </div>
  );
}

function Bubble({ m, onPlan, planLabel }) {
  const me = m.from === "me";
  if (me) return (
    <div style={{ display: "flex", justifyContent: "flex-end" }}>
      <div style={{ maxWidth: "82%", background: za(Z.ACCENT, 0.14), border: `1px solid ${za(Z.ACCENT, 0.28)}`, borderRadius: "12px 12px 3px 12px", padding: "10px 13px" }}>
        <p style={{ fontSize: 12.5, color: Z.T1, lineHeight: 1.45, margin: 0, fontFamily: Z.sans }}>{m.text}</p>
      </div>
    </div>
  );
  return (
    <div style={{ display: "flex", gap: 9, alignItems: "flex-start" }}>
      <span style={{ width: 26, height: 26, borderRadius: 7, background: za(Z.PURPLE, 0.14), border: `1px solid ${za(Z.PURPLE, 0.26)}`, color: Z.PURPLE, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 2 }}>{ZI.brain(14)}</span>
      <div style={{ maxWidth: "84%" }}>
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: "3px 12px 12px 12px", padding: "11px 13px" }}>
          <p style={{ fontSize: 12.5, color: Z.T2, lineHeight: 1.55, margin: 0, fontFamily: Z.sans }}>{m.text}</p>
        </div>
        {m.plan && (
          <button onClick={onPlan} style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, background: za(Z.PURPLE, 0.1), border: `1px solid ${za(Z.PURPLE, 0.28)}`, borderRadius: 7, color: Z.PURPLE, fontSize: 10.5, fontFamily: Z.mono, fontWeight: 500, letterSpacing: "0.05em", padding: "8px 11px", cursor: "pointer", minHeight: 36 }}>
            {ZI.flag(12)} {planLabel} {ZI.chevron(12)}
          </button>
        )}
      </div>
    </div>
  );
}

function TypingBubble() {
  return (
    <div style={{ display: "flex", gap: 9, alignItems: "flex-start" }}>
      <span style={{ width: 26, height: 26, borderRadius: 7, background: za(Z.PURPLE, 0.14), border: `1px solid ${za(Z.PURPLE, 0.26)}`, color: Z.PURPLE, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{ZI.brain(14)}</span>
      <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: "3px 12px 12px 12px", padding: "13px 15px", display: "flex", gap: 5 }}>
        {[0, 1, 2].map(i => <span key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: Z.PURPLE, animation: `zdot 1s ${i * 0.18}s infinite ease-in-out`, opacity: 0.4 }} />)}
      </div>
      <style>{`@keyframes zdot{0%,60%,100%{opacity:.35;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}`}</style>
    </div>
  );
}

// ── Plan ─────────────────────────────────────────────────────────────────────
function CoachPlan({ t, lang, onWeek }) {
  const [gen, setGen] = useCS("done"); // idle | loading | done
  const days = PLAN_DAYS[lang];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <ZSecLabel>{t.planTitle}</ZSecLabel>
        <p style={{ fontSize: 11.5, color: Z.MUTED, lineHeight: 1.5, margin: "8px 0 0" }}>{t.planSubtitle}</p>
      </div>

      {/* analysis basis */}
      <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: 15 }}>
        <span style={{ fontSize: 10, color: Z.DIM, letterSpacing: "0.12em", fontFamily: Z.mono }}>{t.planBasis}</span>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 13, marginTop: 12 }}>
          {t.basis.map((b, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 3 }}>
                <span style={{ fontSize: 20, fontFamily: Z.mono, fontWeight: 500, color: Z[b.c], lineHeight: 1 }}>{b.v}</span>
                <span style={{ fontSize: 9.5, color: Z.DIM, fontFamily: Z.mono }}>{t.basisOf}</span>
              </div>
              <span style={{ fontSize: 10, color: Z.MUTED, letterSpacing: "0.02em" }}>{b.k}</span>
            </div>
          ))}
        </div>
      </div>

      {/* generated structure */}
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        {days.map((d, i) => <PlanDayRow key={i} d={d} t={t} />)}
      </div>

      {/* week total + activate */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "13px 16px" }}>
        <div style={{ display: "flex", gap: 16 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={{ fontSize: 20, fontWeight: 500, color: Z.T1, fontFamily: Z.mono, lineHeight: 1 }}>{WEEK_TARGETS.km}<span style={{ fontSize: 10, color: Z.DIM }}> {t.kmU}</span></span>
            <span style={{ fontSize: 9, color: Z.MUTED, letterSpacing: "0.06em", fontFamily: Z.mono }}>{t.weekTotal}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 2, paddingLeft: 16, borderLeft: `1px solid ${Z.BORDER_MUTED}` }}>
            <span style={{ fontSize: 20, fontWeight: 500, color: Z.T1, fontFamily: Z.mono, lineHeight: 1 }}>{WEEK_TARGETS.vert}<span style={{ fontSize: 10, color: Z.DIM }}> {t.vertU}</span></span>
            <span style={{ fontSize: 9, color: Z.MUTED, letterSpacing: "0.06em", fontFamily: Z.mono }}>D+</span>
          </div>
        </div>
        <ZBadge color={Z.GREEN}>{t.totDelta}</ZBadge>
      </div>

      <button onClick={onWeek} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: za(Z.PURPLE, 0.12), border: `1px solid ${za(Z.PURPLE, 0.3)}`, borderRadius: 10, color: Z.PURPLE, fontSize: 11, fontFamily: Z.mono, fontWeight: 500, letterSpacing: "0.05em", padding: "13px 14px", cursor: "pointer", minHeight: 46 }}>
        ✓ {t.planActivated}
      </button>
      <p style={{ fontSize: 10.5, color: Z.DIM, lineHeight: 1.5, margin: 0, textAlign: "center" }}>{t.planNote}</p>
    </div>
  );
}

// ── History ──────────────────────────────────────────────────────────────────
function CoachHistory({ t, lang, onWeek }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <ZSecLabel>{t.historyTitle}</ZSecLabel>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {t.history.map((h, i) => (
          <button key={i} onClick={h.active ? onWeek : undefined} style={{ textAlign: "left", display: "flex", alignItems: "center", gap: 13, background: h.active ? za(Z.PURPLE, 0.05) : Z.CARD, border: `1px solid ${h.active ? za(Z.PURPLE, 0.3) : Z.BORDER}`, borderRadius: 11, padding: "13px 15px", cursor: h.active ? "pointer" : "default" }}>
            <span style={{ width: 3, height: 34, borderRadius: 2, background: Z[h.c], flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <span style={{ fontSize: 13, color: Z.T1, fontFamily: Z.mono, fontWeight: 600, letterSpacing: "0.06em" }}>{h.week}</span>
                {h.active && <ZBadge color={Z.GREEN} style={{ fontSize: 8 }}>{t.active}</ZBadge>}
              </div>
              <div style={{ fontSize: 10.5, color: Z.MUTED, marginTop: 3 }}>{h.type} · {h.date}</div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div style={{ fontSize: 13, color: Z.T2, fontFamily: Z.mono }}>{h.km} {t.kmU}</div>
              <div style={{ fontSize: 9.5, color: Z.DIM, fontFamily: Z.mono, marginTop: 2 }}>{h.sess} {t.targets.sess}</div>
            </div>
            {h.active && <span style={{ color: Z.PURPLE, flexShrink: 0 }}>{ZI.chevron(15)}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── shared atoms ─────────────────────────────────────────────────────────────
function ZSubtabs({ items, labels, active, onChange, accent }) {
  return (
    <div style={{ display: "flex", gap: 3, background: Z.PANEL, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: 3 }}>
      {items.map(k => {
        const on = active === k;
        return (
          <button key={k} onClick={() => onChange(k)} style={{ flex: 1, background: on ? za(accent, 0.15) : "transparent", border: `1px solid ${on ? za(accent, 0.3) : "transparent"}`, borderRadius: 7, color: on ? accent : Z.MUTED, fontSize: 10.5, fontFamily: Z.mono, letterSpacing: "0.02em", padding: "8px 2px", cursor: "pointer", minHeight: 38, transition: "all .15s", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{labels[k]}</button>
        );
      })}
    </div>
  );
}
function ZSecLabel({ children }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ fontFamily: Z.mono, fontSize: 11, letterSpacing: "0.16em", color: Z.MUTED, textTransform: "uppercase" }}>{children}</span>
      <span style={{ flex: 1, height: 1, background: Z.BORDER, minWidth: 8 }} />
    </div>
  );
}
function PlanDayRow({ d, t, compact }) {
  const col = Z[d.c] || Z.DIM;
  const rest = d.zone === "—";
  const isToday = d.status === "today";
  return (
    <div style={{ display: "flex", alignItems: "stretch", gap: 11, background: isToday ? za(Z.ACCENT, 0.05) : Z.CARD, border: `1px solid ${isToday ? za(Z.ACCENT, 0.3) : Z.BORDER}`, borderRadius: 10, padding: "10px 13px", opacity: rest ? 0.7 : 1 }}>
      <div style={{ width: 30, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
        <span style={{ fontSize: 10.5, color: isToday ? Z.ACCENT : Z.MUTED, fontFamily: Z.mono, fontWeight: isToday ? 600 : 400 }}>{t.days[d.day]}</span>
        {d.status === "done"
          ? <span style={{ color: Z.GREEN, display: "flex" }}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg></span>
          : <span style={{ width: 7, height: 7, borderRadius: "50%", background: rest ? "transparent" : col, border: rest ? `1.5px solid ${Z.BORDER_MUTED}` : "none" }} />}
      </div>
      <div style={{ flex: 1, minWidth: 0, borderLeft: `2px solid ${rest ? Z.BORDER_MUTED : za(col, 0.5)}`, paddingLeft: 11 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <span style={{ fontSize: 12.5, color: Z.T1, fontWeight: 500 }}>{d.type}</span>
          {!rest && <ZBadge color={col} style={{ fontSize: 8.5 }}>{d.zone}</ZBadge>}
        </div>
        <p style={{ fontSize: 10.5, color: Z.MUTED, lineHeight: 1.4, margin: "4px 0 0" }}>{d.detail}</p>
        {!rest && !compact && (
          <div style={{ display: "flex", gap: 12, marginTop: 6 }}>
            <span style={{ fontSize: 10, color: Z.DIM, fontFamily: Z.mono }}>{d.km} {t.kmU}</span>
            <span style={{ fontSize: 10, color: Z.DIM, fontFamily: Z.mono }}>{d.vert} {t.vertU}</span>
          </div>
        )}
      </div>
    </div>
  );
}

window.ZCoach = ZCoach;
window.ZSubtabs = ZSubtabs;
window.ZSecLabel = ZSecLabel;
