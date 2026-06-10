/* ZenX Ultra — user-facing Dashboard (richer concept)
   Grounded in REAL athlete + race data and authentic vi.js/en.js copy.
   Hierarchy §8.5: context → primary answer → evidence → race risk → detail → actions */

const { useState: useS } = React;

// ── i18n (authentic strings sourced from vi.js / en.js) ─────────────────────
const L = {
  vi: {
    morning: "Chào buổi sáng", afternoon: "Chào buổi chiều", evening: "Chào buổi tối",
    active: "ĐANG HOẠT ĐỘNG", sync: "Đồng bộ 2 giờ trước", week: "Tuần 2026-W20",
    focus: "TIÊU ĐIỂM HÔM NAY", readiness: "Sẵn sàng tuần",
    directive: "Giảm tải 15–20% tuần này",
    reason: "Sức chịu mệt 69 và sẵn sàng 64 cho thấy mỏi tích lũy sau tuần 70 km · 2 000 m D+. Tuần này deload, giữ kích thích aerobic.",
    longRun: "Sẵn sàng chạy dài", vertStress: "Áp lực độ dốc", sleep: "Ngủ TB", recovery: "Phục hồi",
    engine: "ĐIỂM ENGINE", adaptation: "THÍCH NGHI", fatigue: "SỨC CHỊU MỆT", experience: "HỆ SỐ KINH NGHIỆM", injury: "NGUY CƠ",
    hAdaptation: "Khả năng thích nghi tải lượng", hFatigue: "Sức chịu đựng mệt mỏi", hExp: "Hệ số kinh nghiệm", hInjury: "Nguy cơ chấn thương",
    loadTitle: "TẢI TẬP LUYỆN · 8 TUẦN", loadBars: "Cự ly tuần", loadLine: "Sẵn sàng",
    blockNote: "Block xây nền — tuần này giảm tải sau đỉnh W18 (96 km).",
    kmThis: "km tuần này", vertThis: "D+ tuần này", acwr: "Tỷ lệ cấp/mạn",
    raceIntel: "RACE INTELLIGENCE", daysLeft: "ngày", severe: "RẤT KHÓ",
    execRisk: "Áp lực giờ cắt + đoạn đêm thứ 2 là điểm rủi ro chính. Biên cutoff hẹp sau km 120 — giữ pace đều, không vượt ngưỡng sớm.",
    finishProb: "Xác suất hoàn thành", cutBuffer: "Thời gian đệm", paceReq: "Pace cần đạt", rsiLabel: "RSI",
    gear: "VÒNG ĐỜI TRANG BỊ", raceReady: "SẴN SÀNG ĐUA", notReady: "CHƯA SẴN SÀNG",
    replaceSoon: "SẮP THAY", monitor: "THEO DÕI", good: "TỐT",
    conditions: "MÔI TRƯỜNG NGÀY ĐUA", feels: "cảm giác", humidity: "Độ ẩm", windL: "Gió", thermal: "Nguy cơ nhiệt", moderate: "TRUNG BÌNH",
    coach: "AI COACH", coachModel: "AI COACH · v1.0",
    coachMsg: "Thích nghi 100 và sẵn sàng chạy dài 73 cho phép tiến triển. Nhưng tải tuần qua cao — ưu tiên 1 buổi tempo ngưỡng + 1 long run có dốc, giữ tăng vertical ≤ 15 % so với W19.",
    coachAction: "LẤY KẾ HOẠCH TUẦN", actions: "HÀNH ĐỘNG NHANH",
    logTraining: "Ghi nhận tuần tập luyện", calcRSI: "Tính Chỉ số Độ Nặng Cuộc Đua", askCoach: "Hỏi AI Coach", checkGear: "Kiểm tra vòng đời giày & gậy",
    nav: { home: "Trang chủ", training: "Tập luyện", race: "Đua", coach: "Huấn luyện", gear: "Trang bị", profile: "Hồ sơ" },
    motto: "Đo lường · Mô hình · Dự đoán · Thích nghi",
    modeMinimal: "TỐI GIẢN", modeCockpit: "COCKPIT", raceCountdown: "ĐẾM NGƯỢC CUỘC ĐUA",
  },
  en: {
    morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening",
    active: "ACTIVE", sync: "Synced 2h ago", week: "Week 2026-W20",
    focus: "TODAY'S FOCUS", readiness: "Weekly readiness",
    directive: "Reduce load 15–20% this week",
    reason: "Fatigue tolerance 69 and readiness 64 show accumulated fatigue after a 70 km · 2,000 m D+ week. Deload this week, keep aerobic stimulus.",
    longRun: "Long-run ready", vertStress: "Vertical stress", sleep: "Avg sleep", recovery: "Recovery",
    engine: "ENGINE SCORES", adaptation: "ADAPTATION", fatigue: "FATIGUE TOL.", experience: "EXP FACTOR", injury: "INJ. RISK",
    hAdaptation: "Load adaptation capacity", hFatigue: "Fatigue resistance index", hExp: "Experience weight factor", hInjury: "Injury risk sensitivity",
    loadTitle: "TRAINING LOAD · 8 WEEKS", loadBars: "Weekly km", loadLine: "Readiness",
    blockNote: "Base-build block — down week after the W18 peak (96 km).",
    kmThis: "km this week", vertThis: "D+ this week", acwr: "Acute/chronic ratio",
    raceIntel: "RACE INTELLIGENCE", daysLeft: "days", severe: "SEVERE",
    execRisk: "Cutoff pressure + second night are the main risk. Margin narrows after km 120 — hold even pace, don't push the threshold early.",
    finishProb: "Finish probability", cutBuffer: "Cutoff buffer", paceReq: "Pace required", rsiLabel: "RSI",
    gear: "GEAR LIFECYCLE", raceReady: "RACE READY", notReady: "NOT READY",
    replaceSoon: "REPLACE SOON", monitor: "MONITOR", good: "HEALTHY",
    conditions: "RACE-DAY CONDITIONS", feels: "feels", humidity: "Humidity", windL: "Wind", thermal: "Thermal risk", moderate: "MODERATE",
    coach: "AI COACH", coachModel: "AI COACH · v1.0",
    coachMsg: "Adaptation 100 and long-run readiness 73 allow progression. But last week's load was high — prioritise 1 threshold tempo + 1 long run with vert, keep vertical gain ≤ 15% vs W19.",
    coachAction: "GET WEEKLY PLAN", actions: "QUICK ACTIONS",
    logTraining: "Log this week's training", calcRSI: "Calculate Race Severity Index", askCoach: "Ask AI Coach", checkGear: "Check shoe & pole lifecycle",
    nav: { home: "Home", training: "Training", race: "Race", coach: "Coach", gear: "Gear", profile: "Profile" },
    motto: "Measure · Model · Predict · Adapt",
    modeMinimal: "MINIMAL", modeCockpit: "COCKPIT", raceCountdown: "RACE COUNTDOWN",
  },
};

// real engine score status (mirrors Dashboard.jsx scoreStatus)
function sStatus(val, invert = false) {
  const high = invert ? val <= 30 : val >= 75;
  const mid = invert ? val <= 55 : val >= 45;
  if (high) return { label: "OPTIMAL", col: Z.GREEN };
  if (mid) return { label: "WATCH", col: Z.AMBER };
  return { label: "CRITICAL", col: Z.RED };
}

// ── Mock data (real values from app screenshots) ───────────────────────────
const DATA = {
  name: "Phong",
  readiness: 64,
  signals: [
    { key: "longRun", val: "73", unit: "", icon: ZI.mtn, col: Z.GREEN },
    { key: "vertStress", val: "67", unit: "", icon: ZI.bolt, col: Z.AMBER },
    { key: "sleep", val: "7", unit: "h", icon: ZI.moon, col: Z.INDIGO },
    { key: "recovery", val: "7", unit: "/10", icon: ZI.heart, col: Z.PURPLE },
  ],
  scores: [
    { key: "adaptation", hint: "hAdaptation", val: 100, color: "#00C896" },
    { key: "fatigue", hint: "hFatigue", val: 69, color: "#6C7EF0" },
    { key: "experience", hint: "hExp", val: 56, color: "#8B6FD4" },
    { key: "injury", hint: "hInjury", val: 20, color: "#EF9F27", invert: true },
  ],
  weeks: [
    { label: "13", km: 52, readiness: 70 }, { label: "14", km: 64, readiness: 67 },
    { label: "15", km: 78, readiness: 62 }, { label: "16", km: 55, readiness: 75 },
    { label: "17", km: 83, readiness: 60 }, { label: "18", km: 96, readiness: 52 },
    { label: "19", km: 74, readiness: 58 }, { label: "20", km: 70, readiness: 64 },
  ],
  weekKm: 70, weekVert: 2000, acwr: 1.18,
  race: {
    name: "Ultra-Trail du Mont-Blanc", tag: "UTMB®", dist: "171", climb: "9 900 m", loc: "Chamonix, FR",
    days: 90, rsi: 68, finishProb: 86, cutBuffer: "+3h19", paceReq: "16:24",
    profile: [
      { d: 0, e: 1030 }, { d: 14, e: 1480 }, { d: 22, e: 2480 }, { d: 31, e: 1500 },
      { d: 50, e: 1990 }, { d: 64, e: 1300 }, { d: 78, e: 2200 }, { d: 90, e: 1200 },
      { d: 102, e: 1900 }, { d: 120, e: 1450 }, { d: 134, e: 2050 }, { d: 150, e: 1100 },
      { d: 160, e: 1900 }, { d: 171, e: 1030 },
    ],
    cps: [
      { code: "Les", km: 22, e: 2480 }, { code: "Cou", km: 50, e: 1990 },
      { code: "Cmt", km: 78, e: 2200 }, { code: "Cha", km: 102, e: 1900 },
      { code: "Vlr", km: 134, e: 2050 }, { code: "FIN", km: 171, e: 1030 },
    ],
    riskFromKm: 120,
  },
  gear: [
    { name: "Salomon S/Lab Cross 6", meta: "900 / 1 500 km · 20 000 m D+", pct: 60, color: "#EF9F27", statusKey: "monitor", ready: false },
    { name: "Black Diamond Carbon Z", meta: "Carbon · 0 / 1 200 km", pct: 4, color: "#00C896", statusKey: "good", ready: true },
  ],
  weather: { temp: 16, feels: 8, humidity: 84, wind: 10, cond: "Lạnh, nhiều mây — đỉnh < 4°" },
};

// ── Shipped configuration ────────────────────────────────────────────────────
// Two locked combos, switched by the user's Day/Night toggle:
//   Day   = warm palette · light
//   Night = cool palette · dark
// Density is always cockpit. Choice persists to localStorage.
const LAYOUT = "cockpit";
const THEME_KEY = "zenx-ultra-theme";

// ── Root ───────────────────────────────────────────────────────────────────
function ZenXHome() {
  const [lang, setLang] = useS("vi");
  const [tab, setTab] = useS("home");
  const t = L[lang];

  // Compare-directions, surfaced in the Tweaks panel:
  //   raceHero  — Race overview leads with the Countdown or the Risk gauge
  //   coachMode — Coach opens into Chat or the Weekly Plan
  //   trView    — Training is charts-first (Analysis) or log-first (Journal)
  //   gearView  — Gear is List rows or a 2-col Grid
  //   profView  — Profile shows Overview (settings) or Awards (race history)
  const [tw, setTw] = useTweaks({ raceView: "Races", coachMode: "Week", trView: "Overview", gearView: "List", profView: "Overview" });
  const raceView = (tw.raceView || "Races").toLowerCase().replace("my races", "races");
  const cmode = (tw.coachMode || "Week").toLowerCase();
  const trView = (tw.trView || "Overview").toLowerCase();
  const gearView = (tw.gearView || "List").toLowerCase();
  const profView = tw.profView === "Awards" ? "awards" : "overview";

  // Day/Night is the user's own choice — persisted so a refresh keeps it.
  const [mode, setMode] = useS(() => {
    try { return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark"; }
    catch (e) { return "dark"; }
  });
  const toggleMode = () => {
    const next = mode === "dark" ? "light" : "dark";
    setMode(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
  };

  // Day = warm + light, Night = cool + dark. Palette follows the mode.
  const palette = mode === "light" ? "warm" : "cool";

  // Build + apply the theme. Mutating the shared Z object before children render
  // re-skins every gauge / chart / card that closes over it.
  const built = buildZ(palette, mode);
  Object.assign(Z, built);

  React.useEffect(() => {
    document.body.style.background = built.bodyBg;
    document.documentElement.style.colorScheme = mode;
  }, [built.bodyBg, mode]);

  // cross-screen jumps (e.g. Race → Coach CTA dispatches "zenx-nav")
  React.useEffect(() => {
    const fn = (e) => setTab(e.detail);
    window.addEventListener("zenx-nav", fn);
    return () => window.removeEventListener("zenx-nav", fn);
  }, []);

  let screen;
  if (tab === "home") screen = <Overview t={t} lang={lang} layout={LAYOUT} />;
  else if (tab === "training") screen = <window.ZTraining lang={lang} view={trView} />;
  else if (tab === "race") screen = <window.ZRace lang={lang} view={raceView} />;
  else if (tab === "coach") screen = <window.ZCoach lang={lang} mode={cmode} />;
  else if (tab === "gear") screen = <window.ZGear lang={lang} view={gearView} />;
  else screen = <window.ZProfile lang={lang} view={profView} />;

  return (
    <>
      <IOSDevice dark={mode === "dark"} width={390} height={844}>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: Z.BG, color: Z.T1, fontFamily: Z.sans, position: "relative" }}>
          <ZHeader t={t} lang={lang} setLang={setLang} layout={LAYOUT} mode={mode} toggleMode={toggleMode} tab={tab} />
          <div key={tab} style={{ flex: 1, overflowY: "auto", overflowX: "hidden", paddingBottom: 72, WebkitOverflowScrolling: "touch", animation: "zfade .26s cubic-bezier(0.16,1,0.3,1) both" }}>
            {screen}
          </div>
          <ZNav t={t} tab={tab} setTab={setTab} />
        </div>
      </IOSDevice>
      <ZTweaks tw={tw} setTw={setTw} />
    </>
  );
}

// ── Tweaks (compare-directions) ────────────────────────────────────────────
function ZTweaks({ tw, setTw, tab }) {
  return (
    <TweaksPanel title="Tweaks">
      <TweakSection label="Subtab · mở vào">
        <TweakSelect label="Race" value={tw.raceView} options={["Races", "RSI", "Predict", "Checklist"]} onChange={(v) => setTw("raceView", v)} />
        <TweakSelect label="Coach" value={tw.coachMode} options={["Week", "Chat", "Plan", "History"]} onChange={(v) => setTw("coachMode", v)} />
        <TweakSelect label="Training" value={tw.trView} options={["Overview", "Log", "Session", "History"]} onChange={(v) => setTw("trView", v)} />
        <TweakSelect label="Gear" value={tw.gearView} options={["List", "Add Shoe", "Add Pole"]} onChange={(v) => setTw("gearView", v)} />
        <TweakRadio label="Profile" value={tw.profView} options={["Overview", "Awards"]} onChange={(v) => setTw("profView", v)} />
      </TweakSection>
    </TweaksPanel>
  );
}

// ── Header ─────────────────────────────────────────────────────────────────
function ZHeader({ t, lang, setLang, layout, mode, toggleMode }) {
  const minimal = layout === "minimal";
  return (
    <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "52px 16px 10px", borderBottom: `1px solid ${Z.BORDER}`, background: za(Z.BG, 0.96), backdropFilter: "blur(10px)", flexShrink: 0, position: "relative", zIndex: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
          <rect width="28" height="28" rx="3" fill={za(Z.ACCENT, 0.08)} stroke={Z.ACCENT} strokeWidth="1" />
          <path d="M7 8h14L7 20h14" stroke={Z.ACCENT} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div style={{ lineHeight: 1 }}>
          <span style={{ fontSize: 14, fontWeight: 500, letterSpacing: "0.14em", color: Z.T1 }}>ZENX</span>
          <span style={{ display: "block", fontSize: 10, letterSpacing: "0.18em", color: Z.DIM, marginTop: 1 }}>ULTRA</span>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 4, background: za(minimal ? Z.ACCENT : Z.INDIGO, 0.06), border: `1px solid ${za(minimal ? Z.ACCENT : Z.INDIGO, 0.18)}`, borderRadius: 12, padding: "3px 8px" }}>
          <span style={{ color: minimal ? Z.ACCENT : Z.INDIGO, display: "flex" }}>{minimal ? ZI.leaf(11) : ZI.gauge(11)}</span>
          <span style={{ fontSize: 9.5, letterSpacing: "0.12em", color: minimal ? Z.ACCENT : Z.INDIGO }}>{minimal ? t.modeMinimal : t.modeCockpit}</span>
        </div>
        <button onClick={toggleMode} aria-label={mode === "dark" ? "Chuyển giao diện sáng" : "Chuyển giao diện tối"} title={mode === "dark" ? "Giao diện sáng" : "Giao diện tối"} style={{ display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: `1px solid ${Z.BORDER}`, borderRadius: 6, color: Z.LABEL, padding: "5px 7px", cursor: "pointer", minHeight: 30 }}>
          {mode === "dark" ? ZI.sun(14) : ZI.moon(14)}
        </button>
        <button onClick={() => setLang(lang === "vi" ? "en" : "vi")} style={{ background: "none", border: `1px solid ${Z.BORDER}`, borderRadius: 6, color: Z.MUTED, fontSize: 10, fontFamily: Z.mono, letterSpacing: "0.1em", padding: "5px 8px", cursor: "pointer", minHeight: 30 }}>
          {lang === "vi" ? "VI" : "EN"}
        </button>
        <div style={{ width: 28, height: 28, borderRadius: "50%", border: `1px solid ${za(Z.ACCENT, 0.25)}`, background: `linear-gradient(135deg, ${za(Z.ACCENT, 0.3)}, ${za(Z.PURPLE, 0.3)})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: Z.T1 }}>P</div>
      </div>
    </header>
  );
}

// ── Overview ───────────────────────────────────────────────────────────────
// ── Hero band (airy register) — full-bleed trail photo + greeting overlay
function ZHero({ t, lang }) {
  const h = new Date().getHours();
  const hi = h < 12 ? t.morning : h < 18 ? t.afternoon : t.evening;
  const rb = band(DATA.readiness);
  const scrim = `linear-gradient(180deg, ${za(Z.BG, 0.05)} 0%, ${za(Z.BG, 0.25)} 42%, ${Z.HERO_TINT} 78%, ${Z.BG} 100%)`;
  return (
    <div style={{ position: "relative", height: 248, marginBottom: 2 }}>
      <image-slot
        id="zenx-home-hero"
        shape="rect"
        fit="cover"
        placeholder="Thả ảnh núi / trail của bạn"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
      ></image-slot>
      <div style={{ position: "absolute", inset: 0, background: scrim, pointerEvents: "none" }} />
      <div style={{ position: "absolute", top: 56, right: 16, display: "flex", alignItems: "center", gap: 6, background: za(Z.BG, 0.42), backdropFilter: "blur(8px)", border: `1px solid ${za(rb.c, 0.4)}`, borderRadius: 999, padding: "5px 11px 5px 8px", pointerEvents: "none" }}>
        <span style={{ width: 22, height: 22, borderRadius: "50%", background: za(rb.c, 0.18), border: `1px solid ${za(rb.c, 0.5)}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: Z.mono, fontSize: 10, fontWeight: 500, color: rb.c }}>{DATA.readiness}</span>
        <span style={{ fontFamily: Z.mono, fontSize: 9.5, letterSpacing: "0.12em", color: rb.c }}>{lang === "vi" ? rb.vi : rb.en}</span>
      </div>
      <div style={{ position: "absolute", left: 18, right: 18, bottom: 14, pointerEvents: "none" }}>
        <div style={{ fontSize: 12.5, color: Z.T2, letterSpacing: "0.06em", marginBottom: 3 }}>{hi}</div>
        <h1 style={{ fontFamily: Z.serif, fontSize: 34, fontWeight: 400, color: Z.T1, margin: 0, lineHeight: 1, textShadow: `0 1px 18px ${za(Z.BG, 0.6)}` }}>{DATA.name}</h1>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 9 }}>
          <span style={{ fontFamily: Z.mono, fontSize: 9.5, color: Z.LABEL, letterSpacing: "0.08em" }}>{t.sync}</span>
          <span style={{ width: 3, height: 3, borderRadius: "50%", background: Z.MUTED }} />
          <span style={{ fontFamily: Z.mono, fontSize: 9.5, color: Z.LABEL, letterSpacing: "0.08em" }}>{t.week}</span>
        </div>
      </div>
    </div>
  );
}

function Overview({ t, lang, layout }) {
  const cockpit = layout === "cockpit";
  const h = new Date().getHours();
  const hi = h < 12 ? t.morning : h < 18 ? t.afternoon : t.evening;
  const dateStr = new Date().toLocaleDateString(lang === "vi" ? "vi-VN" : "en-GB", { weekday: "short", day: "2-digit", month: "short" }).toUpperCase();
  const rb = band(DATA.readiness);
  return (
    <div style={{ padding: cockpit ? "16px 16px 0" : "20px 18px 0", display: "flex", flexDirection: "column", gap: cockpit ? 14 : 26 }}>
      {/* 1. Context — cockpit only (airy mode shows the hero band instead) */}
      {cockpit && (
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontSize: 13, color: Z.MUTED, letterSpacing: "0.08em", marginBottom: 4 }}>{hi}</div>
          <h1 style={{ fontFamily: Z.serif, fontSize: 28, fontWeight: 400, color: Z.T1, margin: 0, lineHeight: 1 }}>{DATA.name}</h1>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
            <span style={{ fontSize: 10, color: Z.DIM, letterSpacing: "0.06em" }}>{t.sync}</span>
            <span style={{ width: 3, height: 3, borderRadius: "50%", background: Z.DIM }} />
            <span style={{ fontSize: 10, color: Z.DIM, letterSpacing: "0.06em" }}>{t.week}</span>
          </div>
        </div>
        <div style={{ background: Z.PANEL, border: `1px solid ${Z.BORDER_MUTED}`, borderRadius: 8, padding: "8px 11px" }}>
          <span style={{ fontSize: 11, color: Z.LABEL, letterSpacing: "0.08em" }}>{dateStr}</span>
        </div>
      </div>
      )}

      {/* 2. PRIMARY ANSWER — readiness directive (static — never hide behind animation) */}
      <section style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: 16, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: 2, background: `linear-gradient(90deg, ${rb.c}, transparent)` }} />
        <ZLabel variant="panel" style={{ marginBottom: 14 }}>{t.focus}</ZLabel>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <ZGauge value={DATA.readiness} color={rb.c} label={lang === "vi" ? rb.vi : rb.en} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, color: Z.MUTED, letterSpacing: "0.06em", marginBottom: 4 }}>{t.readiness}</div>
            <h2 style={{ fontFamily: Z.serif, fontSize: 20, fontWeight: 400, color: Z.T1, margin: 0, lineHeight: 1.15, textWrap: "balance" }}>{t.directive}</h2>
            <p style={{ fontSize: 11.5, color: Z.T2, lineHeight: 1.5, margin: "8px 0 0" }}>{t.reason}</p>
          </div>
        </div>
        {/* signal strip — real training signals */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8, marginTop: 14, paddingTop: 14, borderTop: `1px solid ${Z.BORDER_MUTED}` }}>
          {DATA.signals.map(v => (
            <div key={v.key} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <span style={{ color: za(v.col, 0.92), display: "flex" }}>{v.icon(13)}</span>
              <div style={{ display: "flex", alignItems: "baseline", gap: 1 }}>
                <span style={{ fontSize: 16, color: v.col, fontWeight: 500 }}>{v.val}</span>
                {v.unit && <span style={{ fontSize: 9, color: Z.DIM }}>{v.unit}</span>}
              </div>
              <span style={{ fontSize: 9, color: Z.MUTED, letterSpacing: "0.04em" }}>{t[v.key]}</span>
            </div>
          ))}
        </div>
      </section>

      {cockpit && (
      <>
      {/* 3. EVIDENCE — engine scores (native big-number cards) */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <ZLabel>{t.engine}</ZLabel>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {DATA.scores.map((s, i) => <SCard key={s.key} t={t} s={s} delay={0.1 + i * 0.06} />)}
        </div>
      </section>

      {/* 4. Weekly load chart */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <ZLabel>{t.loadTitle}</ZLabel>
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: 16 }}>
          <div style={{ display: "flex", gap: 14, marginBottom: 12 }}>
            <Legend color={Z.GREEN} label={t.loadBars} bar />
            <Legend color={Z.INDIGO} label={t.loadLine} />
          </div>
          <ZLoadChart weeks={DATA.weeks} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 12, paddingTop: 12, borderTop: `1px solid ${Z.BORDER_MUTED}` }}>
            <MiniStat val={DATA.weekKm} unit="km" label={t.kmThis} />
            <MiniStat val={DATA.weekVert.toLocaleString()} unit="m+" label={t.vertThis} divider />
            <MiniStat val={DATA.acwr.toFixed(2)} unit="" label={t.acwr} valColor={DATA.acwr > 1.3 ? Z.AMBER : Z.GREEN} divider />
          </div>
          <p style={{ fontSize: 11, color: Z.MUTED, lineHeight: 1.5, margin: "12px 0 0" }}>{t.blockNote}</p>
        </div>
      </section>

      </>
      )}

      {/* 5. RACE INTELLIGENCE */}
      {cockpit ? (
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <ZLabel variant="panel">{t.raceIntel}</ZLabel>
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12, gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 4 }}>
                <h3 style={{ fontFamily: Z.serif, fontSize: 17, fontWeight: 400, color: Z.T1, margin: 0, lineHeight: 1.1 }}>{DATA.race.name}</h3>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <ZBadge color={Z.GREEN}>{DATA.race.tag}</ZBadge>
                <span style={{ fontSize: 11, color: Z.MUTED }}>{DATA.race.dist} km · {DATA.race.climb} D+</span>
              </div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 3, justifyContent: "flex-end" }}>
                <span style={{ fontFamily: Z.mono, fontSize: 28, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>{DATA.race.days}</span>
                <span style={{ fontSize: 11, color: Z.MUTED }}>{t.daysLeft}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 5, justifyContent: "flex-end", marginTop: 6 }}>
                <span style={{ fontSize: 16, fontWeight: 500, color: Z.RED, fontFamily: Z.mono }}>{DATA.race.rsi}</span>
                <ZBadge color={Z.RED}>{t.severe}</ZBadge>
              </div>
            </div>
          </div>
          <ZElevation profile={DATA.race.profile} cps={DATA.race.cps} riskFromKm={DATA.race.riskFromKm} />
          {/* risk callout */}
          <div style={{ display: "flex", alignItems: "flex-start", gap: 8, background: za(Z.RED, 0.08), border: `1px solid ${za(Z.RED, 0.2)}`, borderRadius: 8, padding: "10px 12px", marginTop: 12 }}>
            <span style={{ color: Z.RED, flexShrink: 0, fontSize: 13, lineHeight: 1.3 }}>⚠</span>
            <p style={{ fontSize: 11.5, color: Z.T2, lineHeight: 1.45, margin: 0 }}>{t.execRisk}</p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 14 }}>
            <RaceStat label={t.finishProb} val={DATA.race.finishProb} unit="%" color={Z.GREEN} />
            <RaceStat label={t.cutBuffer} val={DATA.race.cutBuffer} color={Z.AMBER} divider />
            <RaceStat label={t.paceReq} val={DATA.race.paceReq} unit="/km" color={Z.T1} divider />
          </div>
        </div>
      </section>

      ) : (
        <RaceMini t={t} />
      )}

      {cockpit && (
      <>
      {/* 6. GEAR LIFECYCLE */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <ZLabel>{t.gear}</ZLabel>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {DATA.gear.map(g => (
            <div key={g.name} style={{ background: Z.CARD, border: `1px solid ${g.statusKey === "monitor" ? za(g.color, 0.25) : Z.BORDER}`, borderRadius: 9, padding: 14, display: "flex", alignItems: "center", gap: 12 }}>
              <ZLifeRing value={g.pct} color={g.color} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, color: Z.T1, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.name}</div>
                <div style={{ fontSize: 10.5, color: Z.MUTED, marginTop: 3 }}>{g.meta}</div>
                <div style={{ marginTop: 6 }}>
                  <ZBadge color={g.ready ? Z.GREEN : Z.AMBER} style={{ fontSize: 9 }}>{g.ready ? t.raceReady : t.notReady}</ZBadge>
                </div>
              </div>
              <ZBadge color={g.color}>{t[g.statusKey]}</ZBadge>
            </div>
          ))}
        </div>
      </section>

      {/* 7. CONDITIONS */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <ZLabel>{t.conditions}</ZLabel>
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, gap: 10 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
              <span style={{ fontFamily: Z.mono, fontSize: 28, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>{DATA.weather.temp}°</span>
              <span style={{ fontSize: 11, color: Z.MUTED }}>{t.feels} {DATA.weather.feels}°</span>
            </div>
            <span style={{ fontSize: 10.5, color: Z.MUTED, textAlign: "right", maxWidth: 150 }}>{DATA.weather.cond}</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
            <WxStat icon={ZI.drop} val={`${DATA.weather.humidity}%`} label={t.humidity} color={Z.INDIGO} />
            <WxStat icon={ZI.wind} val={`${DATA.weather.wind} km/h`} label={t.windL} />
            <WxStat icon={ZI.therm} val={t.moderate} label={t.thermal} color={Z.AMBER} small />
          </div>
        </div>
      </section>

      </>
      )}

      {/* 8. AI COACH insight */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <ZLabel>{t.coach}</ZLabel>
        <div style={{ background: `linear-gradient(180deg, ${za(Z.PURPLE, 0.08)}, ${Z.CARD} 60%)`, border: `1px solid ${za(Z.PURPLE, 0.25)}`, borderRadius: 9, padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <span style={{ width: 26, height: 26, borderRadius: 7, background: za(Z.PURPLE, 0.14), border: `1px solid ${za(Z.PURPLE, 0.25)}`, color: Z.PURPLE, display: "flex", alignItems: "center", justifyContent: "center" }}>{ZI.brain(15)}</span>
            <span style={{ fontSize: 11, color: Z.PURPLE, letterSpacing: "0.08em" }}>{t.coachModel}</span>
          </div>
          <p style={{ fontSize: 12, color: Z.T2, lineHeight: 1.55, margin: 0 }}>{t.coachMsg}</p>
          <button style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 12, background: za(Z.PURPLE, 0.1), border: `1px solid ${za(Z.PURPLE, 0.25)}`, borderRadius: 7, color: Z.PURPLE, fontSize: 11, fontFamily: Z.mono, fontWeight: 500, letterSpacing: "0.06em", padding: "9px 12px", cursor: "pointer", minHeight: 40 }}>
            {t.coachAction} {ZI.chevron(13)}
          </button>
        </div>
      </section>

      {cockpit && (
      <>
      {/* 9. QUICK ACTIONS */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <ZLabel>{t.actions}</ZLabel>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {[
            { label: t.logTraining, hint: "Signal Engine", icon: ZI.pen, c: Z.GREEN },
            { label: t.calcRSI, hint: "RSI v1.0", icon: ZI.flag, c: Z.INDIGO },
            { label: t.askCoach, hint: "Claude Sonnet 4", icon: ZI.msg, c: Z.PURPLE },
            { label: t.checkGear, hint: "Gear Engine", icon: ZI.shield, c: Z.AMBER },
          ].map(a => (
            <button key={a.label} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: "12px 14px", cursor: "pointer", minHeight: 44, fontFamily: Z.mono }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ width: 34, height: 34, borderRadius: 8, background: za(a.c, 0.1), color: a.c, display: "flex", alignItems: "center", justifyContent: "center" }}>{a.icon(16)}</span>
                <div style={{ textAlign: "left" }}>
                  <div style={{ fontSize: 13, color: Z.T1 }}>{a.label}</div>
                  <div style={{ fontSize: 10, color: Z.DIM, marginTop: 2, letterSpacing: "0.04em" }}>{a.hint}</div>
                </div>
              </div>
              <span style={{ color: Z.DIM }}>{ZI.chevron(14)}</span>
            </button>
          ))}
        </div>
      </section>

      </>
      )}

      <p style={{ textAlign: "center", fontSize: 10, color: Z.DIM, letterSpacing: "0.08em", padding: "8px 0 4px" }}>{t.motto}</p>
    </div>
  );
}

// ── Condensed race countdown (minimal layout) ──────────────────────────────
function RaceMini({ t }) {
  const r = DATA.race;
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <ZLabel variant="panel">{t.raceCountdown}</ZLabel>
      <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ fontFamily: Z.serif, fontSize: 17, fontWeight: 400, color: Z.T1, margin: 0, lineHeight: 1.15 }}>{r.name}</h3>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
              <ZBadge color={Z.GREEN}>{r.tag}</ZBadge>
              <span style={{ fontSize: 11, color: Z.MUTED }}>{r.dist} km · {r.climb} D+</span>
            </div>
          </div>
          <div style={{ textAlign: "right", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 3, justifyContent: "flex-end" }}>
              <span style={{ fontFamily: Z.mono, fontSize: 30, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>{r.days}</span>
              <span style={{ fontSize: 11, color: Z.MUTED }}>{t.daysLeft}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 5, justifyContent: "flex-end", marginTop: 6 }}>
              <span style={{ fontSize: 15, fontWeight: 500, color: Z.RED, fontFamily: Z.mono }}>RSI {r.rsi}</span>
              <ZBadge color={Z.RED}>{t.severe}</ZBadge>
            </div>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 16, paddingTop: 14, borderTop: `1px solid ${Z.BORDER_MUTED}` }}>
          <RaceStat label={t.finishProb} val={r.finishProb} unit="%" color={Z.GREEN} />
          <RaceStat label={t.cutBuffer} val={r.cutBuffer} color={Z.AMBER} divider />
          <RaceStat label={t.paceReq} val={r.paceReq} unit="/km" color={Z.T1} divider />
        </div>
      </div>
    </section>
  );
}

// ── Engine score card (native big-number style) ────────────────────────────
function SCard({ t, s, delay }) {
  const st = sStatus(s.val, s.invert);
  return (
    <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: 14, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 2 }}>
        <span style={{ fontFamily: Z.mono, fontSize: 26, fontWeight: 500, color: s.color, lineHeight: 1 }}>{s.val}</span>
        <ZBadge color={st.col} style={{ fontSize: 8.5 }}>{st.label}</ZBadge>
      </div>
      <span style={{ fontSize: 10, color: Z.LABEL, letterSpacing: "0.08em", textTransform: "uppercase", marginTop: 8 }}>{t[s.key]}</span>
      <span style={{ fontSize: 9.5, color: Z.DIM, marginTop: 3, lineHeight: 1.3 }}>{t[s.hint]}</span>
      <div style={{ height: 4, borderRadius: 2, background: Z.BORDER_MUTED, overflow: "hidden", marginTop: 10 }}>
        <div style={{ height: 4, borderRadius: 2, background: s.color, width: `${Math.min(s.val, 100)}%` }} />
      </div>
    </div>
  );
}

// ── small helpers ──────────────────────────────────────────────────────────
function Legend({ color, label, bar }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: bar ? 9 : 14, height: bar ? 9 : 2, borderRadius: bar ? 2 : 1, background: color, display: "inline-block" }} />
      <span style={{ fontSize: 10, color: Z.MUTED, letterSpacing: "0.04em" }}>{label}</span>
    </div>
  );
}
function MiniStat({ val, unit, label, valColor, divider }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 3, paddingLeft: divider ? 12 : 0, borderLeft: divider ? `1px solid ${Z.BORDER_MUTED}` : "none" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 2 }}>
        <span style={{ fontSize: 17, fontWeight: 500, color: valColor || Z.T1, fontFamily: Z.mono }}>{val}</span>
        {unit && <span style={{ fontSize: 10, color: Z.DIM }}>{unit}</span>}
      </div>
      <span style={{ fontSize: 9.5, color: Z.MUTED, letterSpacing: "0.04em" }}>{label}</span>
    </div>
  );
}
function RaceStat({ label, val, unit, color, divider }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, paddingLeft: divider ? 12 : 0, borderLeft: divider ? `1px solid ${Z.BORDER_MUTED}` : "none" }}>
      <span style={{ fontSize: 9.5, color: Z.DIM, letterSpacing: "0.06em", textTransform: "uppercase" }}>{label}</span>
      <div style={{ display: "flex", alignItems: "baseline", gap: 2 }}>
        <span style={{ fontSize: 16, fontWeight: 500, color, fontFamily: Z.mono }}>{val}</span>
        {unit && <span style={{ fontSize: 10, color: Z.DIM }}>{unit}</span>}
      </div>
    </div>
  );
}
function WxStat({ icon, val, label, color, small }) {
  return (
    <div style={{ background: Z.PANEL, border: `1px solid ${Z.BORDER}`, borderRadius: 7, padding: "10px 8px", display: "flex", flexDirection: "column", gap: 5, alignItems: "flex-start" }}>
      <span style={{ color: color || Z.MUTED, display: "flex" }}>{icon(14)}</span>
      <span style={{ fontSize: small ? 11 : 13, color: small ? color : Z.T1, fontWeight: 500 }}>{val}</span>
      <span style={{ fontSize: 9.5, color: Z.MUTED, letterSpacing: "0.04em" }}>{label}</span>
    </div>
  );
}

// ── Bottom nav ─────────────────────────────────────────────────────────────
function ZNav({ t, tab, setTab }) {
  const items = [
    { id: "home", icon: ZI.home }, { id: "training", icon: ZI.mtn }, { id: "race", icon: ZI.target },
    { id: "coach", icon: ZI.brain }, { id: "gear", icon: ZI.shoe }, { id: "profile", icon: ZI.user },
  ];
  return (
    <nav style={{ flexShrink: 0, height: 60, background: za(Z.BG, 0.97), backdropFilter: "blur(12px)", borderTop: `1px solid ${Z.BORDER}`, display: "flex", paddingBottom: "calc(2px + env(safe-area-inset-bottom))", position: "absolute", bottom: 0, left: 0, right: 0, zIndex: 20 }}>
      {items.map(it => {
        const active = tab === it.id;
        const col = active ? Z.ACCENT : Z.MUTED;
        return (
          <button key={it.id} onClick={() => setTab(it.id)} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, background: "none", border: "none", cursor: "pointer", position: "relative", minHeight: 48 }}>
            {active && <span style={{ position: "absolute", top: 0, width: 20, height: 2, background: Z.ACCENT, borderRadius: 1 }} />}
            <span style={{ color: col, display: "flex" }}>{it.icon(18)}</span>
            <span style={{ fontSize: 9, color: col, letterSpacing: "0.05em", textTransform: "uppercase", fontFamily: Z.mono }}>{t.nav[it.id]}</span>
          </button>
        );
      })}
    </nav>
  );
}

// share DATA + i18n with the secondary-screen module (zenx-screens.jsx)
Object.assign(window, { ZenXHome, ZDATA: DATA, ZL: L });
