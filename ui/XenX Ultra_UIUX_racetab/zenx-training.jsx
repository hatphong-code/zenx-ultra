/* ZenX Ultra — TRAINING tab · 4 real subtabs (faithful to production app)
   Overview · Week Log · Session · History.
   Reuses Z / za / ZI / ZBadge / ZLoadChart + window.ZDATA / window.ZL
   + ZSubtabs / ZSecLabel (from zenx-coach.jsx). Exports ZTraining({ lang, view }).

   v2 — Overview elevated with three training-science visualisations:
     · Load state    — ACWR ramp + Fitness / Fatigue / Form (PMC current state)
     · PMC 12 weeks   — Chronic (fitness) + Acute (fatigue) lines + Form strip
     · Intensity mix  — polarised easy/mod/hard split + 5 HR-zone breakdown
   All chart colours read off the live Z token set so they re-skin with the
   Home day/night toggle for free. */

const { useState: useTrS } = React;

// ── 12-week Performance Management Chart series (W9 → W20) ───────────────────
//   ctl  = chronic training load  → "fitness"
//   atl  = acute training load    → "fatigue"
//   form = ctl − atl              → "freshness" (TSB)
const PMC = {
  labels: ["9", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20"],
  ctl:    [38, 42, 45, 48, 50, 53, 57, 55, 59, 62, 60, 58],
  atl:    [42, 48, 44, 52, 46, 58, 70, 50, 68, 82, 64, 52],
};
PMC.form = PMC.ctl.map((v, i) => v - PMC.atl[i]);

// ── This week's intensity distribution (minutes) ─────────────────────────────
const ZONES = [
  { z: "Z1", min: 120, c: "INDIGO" },
  { z: "Z2", min: 305, c: "GREEN" },
  { z: "Z3", min: 42,  c: "YELLOW" },
  { z: "Z4", min: 33,  c: "AMBER" },
  { z: "Z5", min: 20,  c: "RED" },
];

const TR = {
  vi: {
    title: "TẬP LUYỆN", week: "2026-W20",
    sub: { overview: "Tập luyện", log: "Nhật ký tuần", session: "Buổi", history: "Lịch sử" },
    stats: { sess: "Buổi", km: "km", vert: "m+", time: "giờ" },
    statVals: { sess: "5", km: "70", vert: "2 000", time: "8:40" },
    activity: "HOẠT ĐỘNG TUẦN", engine: "ĐIỂM ENGINE", loadTrend: "TẢI 12 TUẦN",
    barsL: "Cự ly", lineL: "Sẵn sàng", logCta: "GHI NHẬN BUỔI TẬP",
    synced: "Strava", manual: "Thủ công",
    // ── load state (NEW) ──
    loadState: "TRẠNG THÁI TẢI", acwrLabel: "TẢI CẤP / MẠN", acwrSub: "ACWR · 7d ÷ 28d",
    fitness: "Thể lực", fatigue: "Mệt mỏi", form: "Phong độ",
    fitHint: "CTL", fatHint: "ATL", formHint: "TSB",
    acwrZones: { under: "THIẾU TẢI", optimal: "TỐI ƯU", caution: "THẬN TRỌNG", danger: "NGUY CƠ" },
    formBands: { peak: "SUNG SỨC", fresh: "TƯƠI MỚI", neutral: "TRUNG TÍNH", build: "ĐANG TẢI", over: "QUÁ TẢI" },
    loadNote: "Deload sau đỉnh W18 (96 km) — phong độ đang hồi, ACWR trong vùng an toàn.",
    // ── PMC chart (NEW) ──
    pmcTitle: "THỂ LỰC · MỆT MỎI · PHONG ĐỘ", pmcSub: "12 TUẦN",
    ctlLeg: "Thể lực", atlLeg: "Mệt mỏi", formLeg: "Phong độ",
    // ── intensity (NEW) ──
    zoneTitle: "PHÂN BỐ CƯỜNG ĐỘ", zoneSub: "THEO THỜI GIAN",
    easy: "Dễ", mod: "Vừa", hard: "Nặng",
    polarized: "PHÂN CỰC TỐT", zoneVerdictNote: "82% thời gian ở vùng aerobic — đúng mô hình 80/20.",
    zoneMinU: "phút",
    // week log
    logTitle: "TÍN HIỆU TUẦN · TRỰC TIẾP", aggregate: "TỰ TỔNG HỢP TỪ CÁC BUỔI TẬP TUẦN NÀY",
    signals: [
      { k: "Tải tuần", v: 70, unit: "km", pct: 74, c: "GREEN" },
      { k: "Độ cao tích lũy", v: 2000, unit: "m+", pct: 67, c: "AMBER" },
      { k: "Chạy dài", v: 28, unit: "km", pct: 82, c: "INDIGO" },
      { k: "Dinh dưỡng", v: 75, unit: "/100", pct: 75, c: "GREEN" },
      { k: "Sức mạnh", v: 2, unit: "buổi", pct: 66, c: "GREEN" },
      { k: "Liên tiếp", v: 1, unit: "B2B", pct: 50, c: "AMBER" },
    ],
    context: "NGỮ CẢNH", sleep: "Ngủ TB", sleepV: "7.0 h", stress: "Căng thẳng", stressV: "Vừa",
    overallReady: "SẴN SÀNG TUẦN", readyV: 64, readyBand: "THEO DÕI",
    saveSignal: "LƯU TÍN HIỆU TUẦN →", saved: "✓ ĐÃ LƯU TÍN HIỆU",
    // session form
    logSession: "GHI NHẬN BUỔI TẬP", actType: "LOẠI HOẠT ĐỘNG",
    actTypes: ["Chạy", "Sức mạnh", "Cross-train"], surface: "BỀ MẶT", surfaces: ["Đường nhựa", "Trail", "Máy chạy"],
    runType: "LOẠI CHẠY", runTypes: ["Dễ", "Long", "Tempo", "Interval"],
    duration: "THỜI GIAN", rpe: "RPE", terrain: "ĐỊA HÌNH TRAIL",
    distance: "KHOẢNG CÁCH", elevation: "ĐỘ TĂNG",
    modifiers: "BỔ SUNG", mods: ["Chạy đêm", "Có bổ sung dinh dưỡng", "Đi bộ dốc"],
    notes: "GHI CHÚ", notesPh: "Cảm giác, điều kiện đường chạy…", logBtn: "GHI NHẬN BUỔI →",
    // history
    weeklySigs: "TÍN HIỆU TUẦN · LỊCH SỬ", activityHistory: "LỊCH SỬ HOẠT ĐỘNG",
    weeks: [
      { week: "W20", ready: 64, delta: -6, km: "70", c: "AMBER" },
      { week: "W19", ready: 58, delta: -2, km: "96", c: "AMBER" },
      { week: "W18", ready: 52, delta: -8, km: "96", c: "RED" },
      { week: "W17", ready: 60, delta: +5, km: "83", c: "AMBER" },
    ],
    showSig: "xem chi tiết", hideSig: "ẩn chi tiết",
  },
  en: {
    title: "TRAINING", week: "2026-W20",
    sub: { overview: "Training", log: "Week log", session: "Session", history: "History" },
    stats: { sess: "Sessions", km: "km", vert: "m+", time: "hours" },
    statVals: { sess: "5", km: "70", vert: "2,000", time: "8:40" },
    activity: "WEEK ACTIVITY", engine: "ENGINE SCORES", loadTrend: "12-WEEK LOAD",
    barsL: "Distance", lineL: "Readiness", logCta: "LOG A SESSION",
    synced: "Strava", manual: "Manual",
    loadState: "LOAD STATE", acwrLabel: "ACUTE : CHRONIC", acwrSub: "ACWR · 7d ÷ 28d",
    fitness: "Fitness", fatigue: "Fatigue", form: "Form",
    fitHint: "CTL", fatHint: "ATL", formHint: "TSB",
    acwrZones: { under: "UNDERTRAINING", optimal: "OPTIMAL", caution: "CAUTION", danger: "DANGER" },
    formBands: { peak: "PEAKED", fresh: "FRESH", neutral: "NEUTRAL", build: "BUILDING", over: "OVERREACH" },
    loadNote: "Deloading after the W18 peak (96 km) — form is rebounding, ACWR in the safe band.",
    pmcTitle: "FITNESS · FATIGUE · FORM", pmcSub: "12 WEEKS",
    ctlLeg: "Fitness", atlLeg: "Fatigue", formLeg: "Form",
    zoneTitle: "INTENSITY DISTRIBUTION", zoneSub: "BY TIME",
    easy: "Easy", mod: "Mod", hard: "Hard",
    polarized: "WELL POLARIZED", zoneVerdictNote: "82% of time in the aerobic zone — true to the 80/20 model.",
    zoneMinU: "min",
    logTitle: "WEEK SIGNAL · LIVE", aggregate: "AUTO-AGGREGATED FROM THIS WEEK'S SESSIONS",
    signals: [
      { k: "Week load", v: 70, unit: "km", pct: 74, c: "GREEN" },
      { k: "Vertical gain", v: 2000, unit: "m+", pct: 67, c: "AMBER" },
      { k: "Long run", v: 28, unit: "km", pct: 82, c: "INDIGO" },
      { k: "Fueling", v: 75, unit: "/100", pct: 75, c: "GREEN" },
      { k: "Strength", v: 2, unit: "sess", pct: 66, c: "GREEN" },
      { k: "Back-to-back", v: 1, unit: "B2B", pct: 50, c: "AMBER" },
    ],
    context: "CONTEXT", sleep: "Avg sleep", sleepV: "7.0 h", stress: "Stress", stressV: "Moderate",
    overallReady: "WEEK READINESS", readyV: 64, readyBand: "WATCH",
    saveSignal: "SAVE WEEK SIGNAL →", saved: "✓ SIGNAL SAVED",
    logSession: "LOG TRAINING SESSION", actType: "ACTIVITY TYPE",
    actTypes: ["Run", "Strength", "Cross-train"], surface: "SURFACE", surfaces: ["Road", "Trail", "Treadmill"],
    runType: "RUN TYPE", runTypes: ["Easy", "Long", "Tempo", "Interval"],
    duration: "DURATION", rpe: "RPE", terrain: "TRAIL TERRAIN",
    distance: "DISTANCE", elevation: "ELEV GAIN",
    modifiers: "MODIFIERS", mods: ["Night run", "Fueling used", "Power-hike"],
    notes: "NOTES", notesPh: "How it felt, trail conditions…", logBtn: "LOG SESSION →",
    weeklySigs: "WEEK SIGNALS · HISTORY", activityHistory: "ACTIVITY HISTORY",
    weeks: [
      { week: "W20", ready: 64, delta: -6, km: "70", c: "AMBER" },
      { week: "W19", ready: 58, delta: -2, km: "96", c: "AMBER" },
      { week: "W18", ready: 52, delta: -8, km: "96", c: "RED" },
      { week: "W17", ready: 60, delta: +5, km: "83", c: "AMBER" },
    ],
    showSig: "show", hideSig: "hide",
  },
};

function ZTraining({ lang = "vi", view = "overview" }) {
  const t = TR[lang];
  const valid = ["overview", "log", "session", "history"];
  const [v, setV] = useTrS(valid.includes(view) ? view : "overview");
  return (
    <div style={{ padding: "16px 16px 0", display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <h1 style={{ fontFamily: Z.serif, fontSize: 24, fontWeight: 400, color: Z.T1, margin: 0, lineHeight: 1 }}>{t.title}</h1>
        <div style={{ fontSize: 10.5, color: Z.DIM, fontFamily: Z.mono, letterSpacing: "0.06em", marginTop: 5 }}>{t.week}</div>
      </div>
      <window.ZSubtabs items={valid} labels={t.sub} active={v} onChange={setV} accent={Z.ACCENT} />
      {v === "overview" && <TrOverview t={t} lang={lang} />}
      {v === "log" && <TrLog t={t} lang={lang} />}
      {v === "session" && <TrSession t={t} lang={lang} />}
      {v === "history" && <TrHistory t={t} lang={lang} />}
      <TrFoot />
    </div>
  );
}

// ── Overview ─────────────────────────────────────────────────────────────────
function TrOverview({ t, lang }) {
  const D = window.ZDATA;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* stat header */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "14px 8px" }}>
        {["sess", "km", "vert", "time"].map((k, i) => (
          <div key={k} style={{ textAlign: "center", borderRight: i < 3 ? `1px solid ${Z.BORDER_MUTED}` : "none", padding: "0 6px" }}>
            <div style={{ fontSize: 23, fontFamily: Z.serif, color: Z.T1, lineHeight: 1.05 }}>{t.statVals[k]}</div>
            <div style={{ fontSize: 9.5, color: Z.MUTED, fontFamily: Z.mono, letterSpacing: "0.06em", marginTop: 4 }}>{t.stats[k]}</div>
          </div>
        ))}
      </div>

      {/* ── NEW · Load state (ACWR + Fitness/Fatigue/Form) ── */}
      <TrLoadState t={t} lang={lang} />

      {/* ── NEW · Performance management chart ── */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <window.ZSecLabel>{t.pmcTitle}</window.ZSecLabel>
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <div style={{ display: "flex", gap: 14 }}>
              <TrLg color={Z.GREEN} label={t.ctlLeg} />
              <TrLg color={Z.INDIGO} label={t.atlLeg} />
              <TrLg color={Z.ACCENT} label={t.formLeg} bar />
            </div>
            <span style={{ fontSize: 9, color: Z.DIM, fontFamily: Z.mono, letterSpacing: "0.1em" }}>{t.pmcSub}</span>
          </div>
          <TrPMC />
        </div>
      </section>

      {/* week activity timeline */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <window.ZSecLabel>{t.activity}</window.ZSecLabel>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {WEEK_ACTS[lang].map((a, i) => {
            const col = Z[a.c]; const rest = a.km === "—";
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 10, padding: "11px 14px" }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: col, flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <span style={{ fontSize: 12.5, color: Z.T1, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.type}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3 }}>
                    <span style={{ fontSize: 9.5, color: Z.DIM, fontFamily: Z.mono }}>{a.day}</span>
                    <span style={{ fontSize: 8, color: a.src === "synced" ? Z.ACCENT : Z.MUTED, fontFamily: Z.mono, letterSpacing: "0.06em", border: `1px solid ${a.src === "synced" ? za(Z.ACCENT, 0.3) : Z.BORDER_MUTED}`, borderRadius: 3, padding: "1px 5px" }}>{a.src === "synced" ? t.synced : t.manual}</span>
                  </div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  {!rest
                    ? <><div style={{ fontSize: 12, color: Z.T2, fontFamily: Z.mono }}>{a.km} km</div><div style={{ fontSize: 9.5, color: Z.DIM, fontFamily: Z.mono, marginTop: 2 }}>{a.vert} m+ · {a.dur}</div></>
                    : <div style={{ fontSize: 11, color: Z.DIM, fontFamily: Z.mono }}>{a.dur}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── NEW · Intensity distribution ── */}
      <TrZones t={t} />

      {/* engine scores */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <window.ZSecLabel>{t.engine}</window.ZSecLabel>
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "4px 16px" }}>
          {D.scores.map((s, i) => {
            const st = trStat(s.val, s.invert);
            return (
              <div key={s.key} style={{ display: "flex", alignItems: "center", gap: 14, padding: "13px 0", borderTop: i ? `1px solid ${Z.BORDER_MUTED}` : "none" }}>
                <span style={{ fontFamily: Z.mono, fontSize: 26, fontWeight: 500, color: s.color, lineHeight: 1, width: 44, flexShrink: 0, textAlign: "right" }}>{s.val}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                    <span style={{ fontSize: 12.5, color: Z.T1 }}>{window.ZL[lang][s.key]}</span>
                    <span style={{ fontSize: 9, color: st.c, letterSpacing: "0.1em", fontFamily: Z.mono }}>{st.l}</span>
                  </div>
                  <div style={{ height: 3, borderRadius: 2, background: Z.BORDER_MUTED, overflow: "hidden", margin: "8px 0 0" }}>
                    <div style={{ height: 3, borderRadius: 2, background: s.color, width: `${Math.min(s.val, 100)}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* load chart */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <window.ZSecLabel>{t.loadTrend}</window.ZSecLabel>
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: 16 }}>
          <div style={{ display: "flex", gap: 14, marginBottom: 12 }}>
            <TrLg color={Z.GREEN} label={t.barsL} bar />
            <TrLg color={Z.INDIGO} label={t.lineL} />
          </div>
          <ZLoadChart weeks={D.weeks} />
        </div>
      </section>
    </div>
  );
}

// week-activity fallback (when ZL doesn't carry it — kept for parity with t.week_activities)
const WEEK_ACTS = {
  vi: [
    { day: "Hôm qua", type: "Long run có dốc", km: "28", vert: "1 350", dur: "3:42", src: "synced", c: "INDIGO" },
    { day: "T6", type: "Phục hồi · Mobility", km: "—", vert: "—", dur: "25'", src: "manual", c: "PURPLE" },
    { day: "T5", type: "Aerobic dễ", km: "10", vert: "180", dur: "0:58", src: "synced", c: "GREEN" },
    { day: "T4", type: "Tempo ngưỡng", km: "13", vert: "260", dur: "1:12", src: "synced", c: "AMBER" },
    { day: "T3", type: "Aerobic dễ", km: "12", vert: "220", dur: "1:08", src: "synced", c: "GREEN" },
    { day: "T2", type: "Sức mạnh + đạp xe", km: "—", vert: "—", dur: "60'", src: "manual", c: "GREEN" },
  ],
  en: [
    { day: "Yesterday", type: "Long run w/ vert", km: "28", vert: "1,350", dur: "3:42", src: "synced", c: "INDIGO" },
    { day: "Fri", type: "Recovery · Mobility", km: "—", vert: "—", dur: "25'", src: "manual", c: "PURPLE" },
    { day: "Thu", type: "Easy aerobic", km: "10", vert: "180", dur: "0:58", src: "synced", c: "GREEN" },
    { day: "Wed", type: "Threshold tempo", km: "13", vert: "260", dur: "1:12", src: "synced", c: "AMBER" },
    { day: "Tue", type: "Easy aerobic", km: "12", vert: "220", dur: "1:08", src: "synced", c: "GREEN" },
    { day: "Mon", type: "Strength + bike", km: "—", vert: "—", dur: "60'", src: "manual", c: "GREEN" },
  ],
};

// ── NEW · Load-state card ────────────────────────────────────────────────────
function TrLoadState({ t, lang }) {
  const acwr = window.ZDATA?.acwr ?? 1.18;
  const fitness = PMC.ctl[PMC.ctl.length - 1];
  const fatigue = PMC.atl[PMC.atl.length - 1];
  const form = PMC.form[PMC.form.length - 1];
  const az = acwrZone(acwr, t);
  const fb = formBand(form, t);
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <window.ZSecLabel>{t.loadState}</window.ZSecLabel>
      <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
        {/* ACWR ramp */}
        <div>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 10 }}>
            <div>
              <div style={{ fontSize: 9.5, color: Z.DIM, fontFamily: Z.mono, letterSpacing: "0.12em" }}>{t.acwrLabel}</div>
              <div style={{ fontSize: 8.5, color: Z.DIM, fontFamily: Z.mono, marginTop: 3, opacity: 0.8 }}>{t.acwrSub}</div>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 7 }}>
              <span style={{ fontSize: 28, fontFamily: Z.serif, color: Z.T1, lineHeight: 1 }}>{acwr.toFixed(2)}</span>
              <span style={{ fontSize: 9.5, color: az.c, fontFamily: Z.mono, letterSpacing: "0.1em" }}>{az.l}</span>
            </div>
          </div>
          <TrACWRBar value={acwr} />
        </div>

        <div style={{ height: 1, background: Z.BORDER_MUTED }} />

        {/* Fitness / Fatigue / Form */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 }}>
          <TrFFCell label={t.fitness} hint={t.fitHint} value={fitness} color={Z.GREEN} />
          <TrFFCell label={t.fatigue} hint={t.fatHint} value={fatigue} color={Z.INDIGO} />
          <TrFFCell label={t.form} hint={t.formHint} value={(form > 0 ? "+" : "") + form} color={fb.c} band={fb.l} />
        </div>

        {/* coach note */}
        <div style={{ display: "flex", gap: 9, alignItems: "flex-start", background: za(Z.ACCENT, 0.05), border: `1px solid ${za(Z.ACCENT, 0.16)}`, borderRadius: 8, padding: "10px 12px" }}>
          <span style={{ color: Z.ACCENT, display: "flex", flexShrink: 0, marginTop: 1 }}>{ZI.gauge(14)}</span>
          <span style={{ fontSize: 11, color: Z.MUTED, lineHeight: 1.45 }}>{t.loadNote}</span>
        </div>
      </div>
    </section>
  );
}

function TrFFCell({ label, hint, value, color, band }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5, alignItems: "flex-start" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ width: 7, height: 7, borderRadius: "50%", background: color }} />
        <span style={{ fontSize: 10.5, color: Z.MUTED }}>{label}</span>
      </div>
      <span style={{ fontSize: 24, fontFamily: Z.mono, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>{value}</span>
      <span style={{ fontSize: 8.5, color: band ? color : Z.DIM, fontFamily: Z.mono, letterSpacing: "0.1em" }}>{band || hint}</span>
    </div>
  );
}

// ACWR ramp: 4 proportional zones (0–2.0 scale) + a marker at `value`.
function TrACWRBar({ value }) {
  const SCALE = 2.0;
  const pct = Math.min(value / SCALE, 1) * 100;
  const segs = [
    { w: 0.8, c: za(Z.INDIGO, 0.28) },  // 0.0–0.8 undertraining
    { w: 0.5, c: za(Z.GREEN, 0.34) },   // 0.8–1.3 optimal
    { w: 0.2, c: za(Z.AMBER, 0.36) },   // 1.3–1.5 caution
    { w: 0.5, c: za(Z.RED, 0.34) },     // 1.5–2.0 danger
  ];
  return (
    <div style={{ position: "relative", height: 30 }}>
      <div style={{ display: "flex", height: 10, borderRadius: 5, overflow: "hidden", border: `1px solid ${Z.BORDER_MUTED}` }}>
        {segs.map((s, i) => <div key={i} style={{ flex: s.w, background: s.c }} />)}
      </div>
      {/* ticks */}
      {[0.8, 1.3, 1.5].map((v, i) => (
        <span key={i} style={{ position: "absolute", top: 13, left: `${(v / SCALE) * 100}%`, transform: "translateX(-50%)", fontSize: 8, color: Z.DIM, fontFamily: Z.mono }}>{v}</span>
      ))}
      {/* marker */}
      <div style={{ position: "absolute", top: -3, left: `${pct}%`, transform: "translateX(-50%)", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <span style={{ width: 2, height: 16, background: Z.T1, borderRadius: 1 }} />
        <span style={{ width: 9, height: 9, borderRadius: "50%", background: Z.T1, border: `2px solid ${Z.CARD}`, marginTop: -3 }} />
      </div>
    </div>
  );
}

// ── NEW · Performance management chart (CTL/ATL lines + Form strip) ──────────
function TrPMC() {
  const { ctl, atl, form, labels } = PMC;
  const n = ctl.length;
  const W = 312, padX = 5;
  const mainTop = 4, mainH = 88;
  const maxV = 90;
  const px = i => padX + (i * (W - padX * 2)) / (n - 1);
  const py = v => mainTop + (1 - v / maxV) * mainH;
  const ctlLine = ctl.map((v, i) => `${px(i)},${py(v)}`).join(" ");
  const atlLine = atl.map((v, i) => `${px(i)},${py(v)}`).join(" ");
  const ctlArea = `M ${px(0)},${mainTop + mainH} ` + ctl.map((v, i) => `L ${px(i)},${py(v)}`).join(" ") + ` L ${px(n - 1)},${mainTop + mainH} Z`;
  // form strip
  const fTop = 104, fH = 42, fMid = fTop + fH / 2, fMax = 26;
  const fy = v => fMid - (v / fMax) * (fH / 2 - 3);
  const bw = ((W - padX * 2) / n) * 0.52;
  return (
    <svg width="100%" viewBox={`0 0 ${W} 168`} style={{ display: "block" }}>
      <defs>
        <linearGradient id="trpmc-ctl" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={za(Z.GREEN, 0.20)} />
          <stop offset="100%" stopColor={za(Z.GREEN, 0.01)} />
        </linearGradient>
      </defs>
      {/* gridlines */}
      {[0.33, 0.66, 1].map((g, k) => (
        <line key={k} x1={padX} x2={W - padX} y1={mainTop + g * mainH} y2={mainTop + g * mainH} stroke={za(Z.BORDER_MUTED, 0.5)} strokeWidth="1" />
      ))}
      {/* fitness area + line */}
      <path d={ctlArea} fill="url(#trpmc-ctl)" />
      <polyline points={ctlLine} fill="none" stroke={Z.GREEN} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      {/* fatigue line */}
      <polyline points={atlLine} fill="none" stroke={Z.INDIGO} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 3" />
      {/* end markers */}
      <circle cx={px(n - 1)} cy={py(ctl[n - 1])} r="3.2" fill={Z.GREEN} stroke={Z.CARD} strokeWidth="1.5" />
      <circle cx={px(n - 1)} cy={py(atl[n - 1])} r="3" fill={Z.INDIGO} stroke={Z.CARD} strokeWidth="1.5" />

      {/* form strip — zero baseline + bars */}
      <line x1={padX} x2={W - padX} y1={fMid} y2={fMid} stroke={za(Z.BORDER_MUTED, 0.9)} strokeWidth="1" />
      {form.map((v, i) => {
        const up = v >= 0;
        const y = fy(v);
        const h = Math.abs(y - fMid);
        const col = up ? Z.ACCENT : Z.RED;
        const last = i === n - 1;
        return (
          <rect key={i} x={px(i) - bw / 2} y={up ? y : fMid} width={bw} height={Math.max(h, 0.6)} rx={1.5}
            fill={last ? col : za(col, 0.45)} />
        );
      })}
      {/* week labels */}
      {labels.map((l, i) => (
        <text key={i} x={px(i)} y={164} textAnchor="middle" fontSize="8" fontFamily={Z.mono}
          fill={i === n - 1 ? Z.MUTED : Z.DIM}>{l}</text>
      ))}
    </svg>
  );
}

// ── NEW · Intensity distribution ─────────────────────────────────────────────
function TrZones({ t }) {
  const total = ZONES.reduce((s, z) => s + z.min, 0);
  const easy = ZONES[0].min + ZONES[1].min;       // Z1+Z2
  const mod = ZONES[2].min;                         // Z3
  const hard = ZONES[3].min + ZONES[4].min;         // Z4+Z5
  const pctOf = m => Math.round((m / total) * 100);
  const split = [
    { label: t.easy, m: easy, c: Z.GREEN },
    { label: t.mod, m: mod, c: Z.AMBER },
    { label: t.hard, m: hard, c: Z.RED },
  ];
  const zMax = Math.max(...ZONES.map(z => z.min));
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <window.ZSecLabel>{t.zoneTitle}</window.ZSecLabel>
      <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
        {/* verdict */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 9.5, color: Z.DIM, fontFamily: Z.mono, letterSpacing: "0.12em" }}>{t.zoneSub}</span>
          <ZBadge color={Z.GREEN} style={{ fontSize: 9 }}>{t.polarized} · {pctOf(easy)}/{100 - pctOf(easy)}</ZBadge>
        </div>

        {/* stacked easy/mod/hard bar */}
        <div style={{ display: "flex", height: 14, borderRadius: 7, overflow: "hidden", border: `1px solid ${Z.BORDER_MUTED}` }}>
          {split.map((s, i) => <div key={i} style={{ flex: s.m, background: s.c }} title={s.label} />)}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          {split.map((s, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: s.c }} />
              <span style={{ fontSize: 11, color: Z.T2 }}>{s.label}</span>
              <span style={{ fontSize: 11, color: Z.DIM, fontFamily: Z.mono }}>{pctOf(s.m)}%</span>
            </div>
          ))}
        </div>

        <div style={{ height: 1, background: Z.BORDER_MUTED }} />

        {/* 5 HR zone bars */}
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 88 }}>
          {ZONES.map((z, i) => {
            const h = Math.round((z.min / zMax) * 64) + 4;
            return (
              <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 9.5, color: Z.DIM, fontFamily: Z.mono }}>{z.min}</span>
                <div style={{ width: "100%", height: h, borderRadius: 4, background: za(Z[z.c], 0.85) }} />
                <span style={{ fontSize: 9.5, color: Z.MUTED, fontFamily: Z.mono, letterSpacing: "0.04em" }}>{z.z}</span>
              </div>
            );
          })}
        </div>
        <span style={{ fontSize: 10.5, color: Z.DIM, lineHeight: 1.4 }}>{t.zoneVerdictNote}</span>
      </div>
    </section>
  );
}

// ── Week Log ─────────────────────────────────────────────────────────────────
function TrLog({ t, lang }) {
  const [saved, setSaved] = useTrS(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, background: za(Z.ACCENT, 0.06), border: `1px solid ${za(Z.ACCENT, 0.2)}`, borderRadius: 9, padding: "9px 13px" }}>
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: Z.ACCENT }} />
        <span style={{ fontSize: 9.5, color: Z.MUTED, letterSpacing: "0.06em", fontFamily: Z.mono }}>{t.aggregate}</span>
      </div>

      <window.ZSecLabel>{t.logTitle}</window.ZSecLabel>
      <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "6px 16px" }}>
        {t.signals.map((s, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 13, padding: "12px 0", borderTop: i ? `1px solid ${Z.BORDER_MUTED}` : "none" }}>
            <div style={{ width: 70, flexShrink: 0 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 2 }}>
                <span style={{ fontSize: 17, fontFamily: Z.mono, fontWeight: 500, color: Z.T1 }}>{s.v.toLocaleString()}</span>
                <span style={{ fontSize: 9, color: Z.DIM }}>{s.unit}</span>
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 11.5, color: Z.T2, marginBottom: 6 }}>{s.k}</div>
              <div style={{ height: 4, borderRadius: 2, background: Z.BORDER_MUTED, overflow: "hidden" }}>
                <div style={{ height: 4, borderRadius: 2, background: Z[s.c], width: `${s.pct}%` }} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* context */}
      <window.ZSecLabel>{t.context}</window.ZSecLabel>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 10, padding: "13px 14px", display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ color: Z.INDIGO, display: "flex" }}>{ZI.moon(15)}</span>
          <span style={{ fontSize: 15, color: Z.T1, fontWeight: 500, fontFamily: Z.mono }}>{t.sleepV}</span>
          <span style={{ fontSize: 9.5, color: Z.MUTED }}>{t.sleep}</span>
        </div>
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 10, padding: "13px 14px", display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ color: Z.AMBER, display: "flex" }}>{ZI.heart(15)}</span>
          <span style={{ fontSize: 15, color: Z.T1, fontWeight: 500, fontFamily: Z.mono }}>{t.stressV}</span>
          <span style={{ fontSize: 9.5, color: Z.MUTED }}>{t.stress}</span>
        </div>
      </div>

      {/* overall readiness */}
      <div style={{ display: "flex", alignItems: "center", gap: 16, background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: 16 }}>
        <ZGauge value={t.readyV} color={Z.AMBER} label={t.readyBand} size={92} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 10, color: Z.MUTED, letterSpacing: "0.06em", fontFamily: Z.mono }}>{t.overallReady}</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 3, marginTop: 6 }}>
            <span style={{ fontSize: 30, fontFamily: Z.mono, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>{t.readyV}</span>
            <span style={{ fontSize: 12, color: Z.DIM, fontFamily: Z.mono }}>/100</span>
          </div>
        </div>
      </div>

      <button onClick={() => setSaved(true)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: saved ? za(Z.GREEN, 0.14) : za(Z.ACCENT, 0.1), border: `1px solid ${saved ? za(Z.GREEN, 0.3) : za(Z.ACCENT, 0.28)}`, borderRadius: 10, color: saved ? Z.GREEN : Z.ACCENT, fontSize: 11.5, fontFamily: Z.mono, fontWeight: 500, letterSpacing: "0.06em", padding: "13px 14px", cursor: "pointer", minHeight: 46 }}>
        {saved ? t.saved : t.saveSignal}
      </button>
    </div>
  );
}

// ── Session form ─────────────────────────────────────────────────────────────
function TrSession({ t, lang }) {
  const [act, setAct] = useTrS(0);
  const [surf, setSurf] = useTrS(1);
  const [run, setRun] = useTrS(1);
  const [rpe, setRpe] = useTrS(6);
  const [mods, setMods] = useTrS([]);
  const toggleMod = (i) => setMods(m => m.includes(i) ? m.filter(x => x !== i) : [...m, i]);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <window.ZSecLabel>{t.logSession}</window.ZSecLabel>

      <FormField label={t.actType}>
        <Seg options={t.actTypes} active={act} onChange={setAct} />
      </FormField>
      <FormField label={t.surface}>
        <Seg options={t.surfaces} active={surf} onChange={setSurf} />
      </FormField>
      <FormField label={t.runType}>
        <Seg options={t.runTypes} active={run} onChange={setRun} />
      </FormField>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <FakeInput label={t.distance} value="26" unit="km" />
        <FakeInput label={t.elevation} value="1 400" unit="m+" />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <FakeInput label={t.duration} value="3:42" unit="h" />
        <FakeInput label={t.terrain} value="Kỹ thuật" unit="" />
      </div>

      {/* RPE slider */}
      <FormField label={`${t.rpe} · ${rpe}/10`}>
        <div style={{ display: "flex", gap: 4 }}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map(n => {
            const on = n <= rpe;
            const col = rpe >= 8 ? Z.RED : rpe >= 6 ? Z.AMBER : Z.GREEN;
            return <button key={n} onClick={() => setRpe(n)} style={{ flex: 1, height: 30, borderRadius: 5, background: on ? col : Z.BORDER_MUTED, border: "none", cursor: "pointer", opacity: on ? 1 : 0.5 }} aria-label={`RPE ${n}`} />;
          })}
        </div>
      </FormField>

      {/* modifiers */}
      <FormField label={t.modifiers}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
          {t.mods.map((m, i) => {
            const on = mods.includes(i);
            return <button key={i} onClick={() => toggleMod(i)} style={{ background: on ? za(Z.ACCENT, 0.14) : "transparent", border: `1px solid ${on ? za(Z.ACCENT, 0.35) : Z.BORDER_MUTED}`, borderRadius: 999, color: on ? Z.ACCENT : Z.MUTED, fontSize: 11, fontFamily: Z.sans, padding: "7px 13px", cursor: "pointer", minHeight: 34 }}>{m}</button>;
          })}
        </div>
      </FormField>

      <FormField label={t.notes}>
        <div style={{ background: Z.PANEL, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: "11px 13px", minHeight: 60, fontSize: 12, color: Z.DIM, fontFamily: Z.sans }}>{t.notesPh}</div>
      </FormField>

      <button style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: za(Z.ACCENT, 0.1), border: `1px solid ${za(Z.ACCENT, 0.28)}`, borderRadius: 10, color: Z.ACCENT, fontSize: 11.5, fontFamily: Z.mono, fontWeight: 500, letterSpacing: "0.06em", padding: "13px 14px", cursor: "pointer", minHeight: 46 }}>
        {ZI.pen(15)} {t.logBtn}
      </button>
    </div>
  );
}

// ── History ──────────────────────────────────────────────────────────────────
function TrHistory({ t, lang }) {
  const [filter, setFilter] = useTrS("7d");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <window.ZSecLabel>{t.weeklySigs}</window.ZSecLabel>
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        {t.weeks.map((w, i) => {
          const up = w.delta >= 0;
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 13, background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 10, padding: "13px 15px" }}>
              <span style={{ fontSize: 12, color: Z.MUTED, fontFamily: Z.mono, fontWeight: 600, width: 34, flexShrink: 0 }}>{w.week}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ height: 5, borderRadius: 3, background: Z.BORDER_MUTED, overflow: "hidden" }}>
                  <div style={{ height: 5, borderRadius: 3, background: Z[w.c], width: `${w.ready}%` }} />
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                <span style={{ fontSize: 13, color: Z.T1, fontFamily: Z.mono, fontWeight: 500 }}>{w.ready}</span>
                <span style={{ fontSize: 10, color: up ? Z.GREEN : Z.RED, fontFamily: Z.mono }}>{up ? "▲" : "▼"}{Math.abs(w.delta)}</span>
                <span style={{ fontSize: 10, color: Z.DIM, fontFamily: Z.mono, width: 38, textAlign: "right" }}>{w.km}km</span>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <window.ZSecLabel>{t.activityHistory}</window.ZSecLabel>
      </div>
      <div style={{ display: "flex", gap: 5, marginTop: -6 }}>
        {[["7d", "7D"], ["4w", "4W"], ["all", "ALL"]].map(([k, l]) => {
          const on = filter === k;
          return <button key={k} onClick={() => setFilter(k)} style={{ background: on ? za(Z.ACCENT, 0.12) : "transparent", border: `1px solid ${on ? za(Z.ACCENT, 0.4) : Z.BORDER_MUTED}`, borderRadius: 5, padding: "4px 11px", fontSize: 10, letterSpacing: "0.08em", fontFamily: Z.mono, color: on ? Z.ACCENT : Z.DIM, cursor: "pointer", minHeight: 30 }}>{l}</button>;
        })}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {WEEK_ACTS[lang].map((a, i) => {
          const rest = a.km === "—";
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 10, padding: "11px 14px" }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: Z[a.c], flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12.5, color: Z.T1, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.type}</div>
                <div style={{ fontSize: 9.5, color: Z.DIM, fontFamily: Z.mono, marginTop: 2 }}>{a.day}</div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: 11.5, color: Z.T2, fontFamily: Z.mono }}>{rest ? a.dur : `${a.km} km`}</div>
                {!rest && <div style={{ fontSize: 9.5, color: Z.DIM, fontFamily: Z.mono, marginTop: 2 }}>{a.dur}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── helpers ──────────────────────────────────────────────────────────────────
function trStat(val, invert) {
  const high = invert ? val <= 30 : val >= 75;
  const mid = invert ? val <= 55 : val >= 45;
  return high ? { l: "OPTIMAL", c: Z.GREEN } : mid ? { l: "WATCH", c: Z.AMBER } : { l: "CRITICAL", c: Z.RED };
}
function acwrZone(v, t) {
  if (v < 0.8) return { l: t.acwrZones.under, c: Z.INDIGO };
  if (v <= 1.3) return { l: t.acwrZones.optimal, c: Z.GREEN };
  if (v <= 1.5) return { l: t.acwrZones.caution, c: Z.AMBER };
  return { l: t.acwrZones.danger, c: Z.RED };
}
function formBand(v, t) {
  if (v >= 15) return { l: t.formBands.peak, c: Z.GREEN };
  if (v >= 5) return { l: t.formBands.fresh, c: Z.GREEN };
  if (v >= -10) return { l: t.formBands.neutral, c: Z.YELLOW };
  if (v >= -30) return { l: t.formBands.build, c: Z.AMBER };
  return { l: t.formBands.over, c: Z.RED };
}
function TrLg({ color, label, bar }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: bar ? 9 : 14, height: bar ? 9 : 2, borderRadius: bar ? 2 : 1, background: color, display: "inline-block" }} />
      <span style={{ fontSize: 10, color: Z.MUTED, letterSpacing: "0.04em" }}>{label}</span>
    </div>
  );
}
function FormField({ label, children }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <span style={{ fontSize: 9.5, color: Z.DIM, letterSpacing: "0.1em", fontFamily: Z.mono, textTransform: "uppercase" }}>{label}</span>
      {children}
    </div>
  );
}
function Seg({ options, active, onChange }) {
  return (
    <div style={{ display: "flex", gap: 4, background: Z.PANEL, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: 3 }}>
      {options.map((o, i) => {
        const on = active === i;
        return <button key={i} onClick={() => onChange(i)} style={{ flex: 1, background: on ? za(Z.ACCENT, 0.14) : "transparent", border: `1px solid ${on ? za(Z.ACCENT, 0.3) : "transparent"}`, borderRadius: 6, color: on ? Z.ACCENT : Z.MUTED, fontSize: 11, fontFamily: Z.sans, padding: "8px 4px", cursor: "pointer", minHeight: 36, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{o}</button>;
      })}
    </div>
  );
}
function FakeInput({ label, value, unit }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      <span style={{ fontSize: 9.5, color: Z.DIM, letterSpacing: "0.08em", fontFamily: Z.mono }}>{label}</span>
      <div style={{ display: "flex", alignItems: "baseline", gap: 5, background: Z.PANEL, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: "11px 13px" }}>
        <span style={{ fontSize: 15, color: Z.T1, fontFamily: Z.mono, fontWeight: 500 }}>{value}</span>
        {unit && <span style={{ fontSize: 10, color: Z.DIM, fontFamily: Z.mono }}>{unit}</span>}
      </div>
    </div>
  );
}
function TrFoot() {
  return <p style={{ textAlign: "center", fontSize: 10, color: Z.DIM, letterSpacing: "0.08em", padding: "6px 0 4px", fontFamily: Z.mono }}>MEASURE · MODEL · PREDICT · ADAPT</p>;
}

window.ZTraining = ZTraining;
