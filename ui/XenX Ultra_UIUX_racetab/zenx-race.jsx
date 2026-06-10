/* ZenX Ultra — RACE tab · 4 real subtabs (faithful to production app)
   My Races · RSI Calc · Prediction · Checklist.
   Reuses Z / za / ZI / ZBadge / ZGauge / ZElevation + ZSubtabs / ZSecLabel
   + scientific viz from zenx-race-viz.jsx (ZRadar / ZCutoffBank / ZProbBand /
   ZFuelGap / ZFatigueArrow). Exports ZRace({ lang, view }).

   v2 — scientific redesign grounded in the production engines:
     · RSI        — composite gauge + hexagonal radar (difficulty signature)
     · Prediction — finish-prob CONFIDENCE BAND + Demand×Capacity radar overlay
                    + fatigue trajectory + cutoff time-bank
     · My races   — elevation + cutoff "time-bank" decay (replaces flat table)
     · Checklist  — fuel demand vs absorbable ceiling (gap) + gel/real split
   All chart colours read off live Z tokens → re-skin with day/night toggle. */

const { useState: useRcS } = React;

const RC = {
  vi: {
    title: "RACE INTELLIGENCE",
    sub: { races: "Cuộc đua", rsi: "Tính RSI", predict: "Dự đoán", checklist: "Checklist" },
    goal: "MỤC TIÊU", registered: "ĐÃ ĐĂNG KÝ", planned: "DỰ KIẾN", days: "ngày",
    addRace: "+ THÊM CUỘC ĐUA",
    profile: "TRẮC DỌC ĐỘ CAO", profileWhy: "171 km · 9 900 m D+",
    riskZone: "VÙNG RỦI RO · sau km 120 (đêm 2)",
    // cutoff time-bank
    bankTitle: "NGÂN HÀNG THỜI GIAN", bankWhy: "đệm cutoff · 6 trạm",
    bankNote: "Đệm thu hẹp từ +3h34 → +1h36 ở Vallorcine (km 134) — trạm hẹp nhất, sát ngưỡng cảnh báo 1h30.",
    legendComfort: "An toàn > 3h", legendTight: "Cảnh báo 1h30–3h", legendDanger: "Nguy hiểm < 1h30",
    // rsi
    rsiTitle: "CHỈ SỐ ĐỘ NẶNG ĐUA", rsiWhy: "v1.0 · 6 thành phần",
    severe: "RẤT KHÓ", rsiLabel: "Chỉ số tổng hợp",
    rsiSignature: "CHỮ KÝ ĐỘ KHÓ", rsiSigWhy: "radar 6 trục",
    rsiComponents: [
      { k: "Kỹ thuật địa hình", short: "ĐỊA HÌNH", v: 78, c: "INDIGO" },
      { k: "Áp lực nhiệt", short: "NHIỆT", v: 35, c: "AMBER" },
      { k: "Áp lực độ cao", short: "ĐỘ CAO", v: 72, c: "PURPLE" },
      { k: "Áp lực giờ cắt", short: "GIỜ CẮT", v: 80, c: "RED" },
      { k: "Phơi sáng ban đêm", short: "BAN ĐÊM", v: 85, c: "INDIGO" },
      { k: "Độ phức tạp checkpoint", short: "TRẠM", v: 60, c: "GREEN" },
    ],
    envTitle: "MÔI TRƯỜNG · THỜI TIẾT", envWhy: "Chamonix · dự báo",
    env: [
      { k: "Nhiệt độ", v: "16°", i: "therm", c: "INDIGO" },
      { k: "Cảm giác", v: "8°", i: "wind", c: "INDIGO" },
      { k: "Độ ẩm", v: "84%", i: "drop", c: "INDIGO" },
      { k: "Tải nhiệt", v: "Thấp", i: "bolt", c: "GREEN" },
    ],
    envScores: [
      { k: "Tải nhiệt (heat load)", v: 22, c: "AMBER" },
      { k: "Tải độ ẩm", v: 71, c: "INDIGO" },
    ],
    hydration: "Hệ số mất nước", thermalBand: "THẤP",
    envNote: "Lạnh, nhiều mây — đỉnh dưới 4°. Tải nhiệt thấp nhưng cần lớp giữ ấm cho đêm 2.",
    // prediction
    finishProb: "XÁC SUẤT HOÀN THÀNH", finishBand: "KHẢ QUAN", confBand: "Dải tin cậy 78%",
    estFinish: "DỰ BÁO HOÀN THÀNH", cutBuffer: "ĐỆM CUTOFF", paceReq: "PACE CẦN ĐẠT",
    estFinishV: "46:20", cutBufferV: "+3h19", paceReqV: "16:24",
    // demand vs capacity
    dcTitle: "ĐÒI HỎI × NĂNG LỰC", dcWhy: "radar chồng",
    demandLeg: "Đòi hỏi cuộc đua", capacityLeg: "Năng lực VĐV",
    dcNote: "Năng lực leo dốc (64) và chịu đêm (69) còn dưới đòi hỏi UTMB (86 · 85) — đây là hai khoảng hở rủi ro lớn nhất.",
    dcAxes: [
      { short: "BỀN BỈ", demand: 95, cap: 73 },
      { short: "LEO DỐC", demand: 86, cap: 64 },
      { short: "GIỜ CẮT", demand: 80, cap: 70 },
      { short: "BAN ĐÊM", demand: 85, cap: 69 },
      { short: "KỸ THUẬT", demand: 78, cap: 85 },
      { short: "CHỊU NHIỆT", demand: 35, cap: 100 },
    ],
    fatTitle: "QUỸ ĐẠO MỎI", fatWhy: "hiện tại → ngày đua",
    fatNow: "Hiện tại", fatRace: "Ngày đua",
    athleteSigs: "TÍN HIỆU VẬN ĐỘNG VIÊN", trainingSigs: "TÍN HIỆU TẬP LUYỆN",
    athlete: [
      { k: "Khả năng thích nghi", v: 100, c: "GREEN" },
      { k: "Sức chịu mệt", v: 69, c: "AMBER" },
      { k: "Hệ số kinh nghiệm", v: 85, c: "GREEN" },
      { k: "Độ nhạy chấn thương", v: 20, c: "GREEN", invert: true },
    ],
    trainingS: [
      { k: "Sẵn sàng tuần", v: 64, c: "AMBER" },
      { k: "Sẵn sàng chạy dài", v: 73, c: "GREEN" },
      { k: "Áp lực độ dốc", v: 67, c: "AMBER" },
    ],
    riskFactors: "YẾU TỐ NGUY CƠ",
    risks: ["Sức leo dốc dưới đòi hỏi UTMB (64 vs 86)", "Khả năng chịu đêm 2 còn yếu (69 vs 85)", "Biên cutoff hẹp sau km 120 (đệm 1h36)"],
    predVersion: "Prediction Engine v1.0 · Dựa trên quy tắc — không thay thế quyết định của vận động viên.",
    // checklist
    clConfidence: "Độ tin cậy cao", clChips: ["Có đoạn ban đêm", "Nhiều ngày", "Nhiệt độ thấp"],
    fuelTitle: "NĂNG LƯỢNG · CUNG VS CẦU", fuelWhy: "trần hấp thụ sinh lý",
    fuelDemand: "Nhu cầu năng lượng", fuelAbsorb: "Hấp thụ tối đa",
    fuelNote: "Đốt ~9 200 kcal nhưng ruột chỉ hấp thụ ~3 400 kcal (≈74 kcal/h). Thâm hụt 63% là bình thường ở ultra — chạy bằng mỡ + nạp đều đặn.",
    splitLabel: "TỈ LỆ GEL · THỨC ĂN THẬT",
    nutrition: "KẾ HOẠCH DINH DƯỠNG", gearList: "DANH SÁCH ĐỒ ĐẠC",
    totalKcal: "TỔNG KCAL", totalWater: "TỔNG NƯỚC",
    nutItems: [
      { k: "Gel năng lượng", q: "18", pri: "critical" },
      { k: "Thanh / thức ăn thật", q: "6", pri: "high" },
      { k: "Viên điện giải", q: "12", pri: "critical" },
      { k: "Gel caffeine", q: "4", pri: "medium" },
      { k: "Viên muối", q: "8", pri: "high" },
    ],
    gearItems: [
      { k: "Áo ba lô trail", pri: "critical", done: true },
      { k: "Đèn đầu + pin dự phòng", pri: "critical", done: true },
      { k: "Chăn cứu thương", pri: "critical", done: true },
      { k: "Áo mưa / chắn gió", pri: "critical", done: false },
      { k: "Áo giữ nhiệt (midlayer)", pri: "high", done: false },
      { k: "Găng tay nhẹ", pri: "high", done: true },
      { k: "Gậy trail", pri: "medium", done: true },
      { k: "Điện thoại (bản đồ offline)", pri: "high", done: false },
    ],
    priCritical: "Thiết yếu", priHigh: "Cao", priMedium: "Trung bình",
    checked: "đã chuẩn bị", printCl: "In / Xuất PDF",
    races: [
      { name: "Ultra-Trail du Mont-Blanc", tag: "UTMB®", dist: "171", rsi: 68, days: 90, status: "goal", c: "RED" },
      { name: "Vietnam Mountain Marathon", tag: "VMM 100", dist: "100", rsi: 55, days: 152, status: "registered", c: "AMBER" },
      { name: "Dalat Ultra Trail", tag: "DLUT 70", dist: "70", rsi: 42, days: 210, status: "planned", c: "GREEN" },
    ],
  },
  en: {
    title: "RACE INTELLIGENCE",
    sub: { races: "My races", rsi: "RSI calc", predict: "Prediction", checklist: "Checklist" },
    goal: "GOAL", registered: "REGISTERED", planned: "PLANNED", days: "days",
    addRace: "+ ADD RACE",
    profile: "ELEVATION PROFILE", profileWhy: "171 km · 9,900 m D+",
    riskZone: "RISK ZONE · after km 120 (2nd night)",
    bankTitle: "CUTOFF TIME BANK", bankWhy: "buffer · 6 aid stations",
    bankNote: "Buffer narrows from +3h34 → +1h36 at Vallorcine (km 134) — the tightest station, right at the 1h30 caution line.",
    legendComfort: "Safe > 3h", legendTight: "Caution 1h30–3h", legendDanger: "Danger < 1h30",
    rsiTitle: "RACE SEVERITY INDEX", rsiWhy: "v1.0 · 6 components",
    severe: "SEVERE", rsiLabel: "Composite index",
    rsiSignature: "DIFFICULTY SIGNATURE", rsiSigWhy: "6-axis radar",
    rsiComponents: [
      { k: "Terrain technicality", short: "TERRAIN", v: 78, c: "INDIGO" },
      { k: "Thermal stress", short: "THERMAL", v: 35, c: "AMBER" },
      { k: "Altitude stress", short: "ALTITUDE", v: 72, c: "PURPLE" },
      { k: "Cutoff pressure", short: "CUTOFF", v: 80, c: "RED" },
      { k: "Night exposure", short: "NIGHT", v: 85, c: "INDIGO" },
      { k: "Checkpoint complexity", short: "CP", v: 60, c: "GREEN" },
    ],
    envTitle: "ENVIRONMENT · WEATHER", envWhy: "Chamonix · forecast",
    env: [
      { k: "Temp", v: "16°", i: "therm", c: "INDIGO" },
      { k: "Feels like", v: "8°", i: "wind", c: "INDIGO" },
      { k: "Humidity", v: "84%", i: "drop", c: "INDIGO" },
      { k: "Heat load", v: "Low", i: "bolt", c: "GREEN" },
    ],
    envScores: [
      { k: "Heat stress load", v: 22, c: "AMBER" },
      { k: "Humidity load", v: 71, c: "INDIGO" },
    ],
    hydration: "Hydration demand", thermalBand: "LOW",
    envNote: "Cold, cloudy — summits below 4°. Heat load is low but a warm layer is needed for night 2.",
    finishProb: "FINISH PROBABILITY", finishBand: "LIKELY", confBand: "78% confidence band",
    estFinish: "EST. FINISH", cutBuffer: "CUTOFF BUFFER", paceReq: "PACE REQUIRED",
    estFinishV: "46:20", cutBufferV: "+3h19", paceReqV: "16:24",
    dcTitle: "DEMAND × CAPACITY", dcWhy: "overlay radar",
    demandLeg: "Race demand", capacityLeg: "Athlete capacity",
    dcNote: "Climbing capacity (64) and night tolerance (69) sit below UTMB's demand (86 · 85) — the two largest risk gaps.",
    dcAxes: [
      { short: "ENDURE", demand: 95, cap: 73 },
      { short: "CLIMB", demand: 86, cap: 64 },
      { short: "CUTOFF", demand: 80, cap: 70 },
      { short: "NIGHT", demand: 85, cap: 69 },
      { short: "TECH", demand: 78, cap: 85 },
      { short: "HEAT", demand: 35, cap: 100 },
    ],
    fatTitle: "FATIGUE TRAJECTORY", fatWhy: "current → race day",
    fatNow: "Current", fatRace: "Race day",
    athleteSigs: "ATHLETE SIGNALS", trainingSigs: "TRAINING SIGNALS",
    athlete: [
      { k: "Adaptation capacity", v: 100, c: "GREEN" },
      { k: "Fatigue tolerance", v: 69, c: "AMBER" },
      { k: "Experience factor", v: 85, c: "GREEN" },
      { k: "Injury sensitivity", v: 20, c: "GREEN", invert: true },
    ],
    trainingS: [
      { k: "Week readiness", v: 64, c: "AMBER" },
      { k: "Long-run readiness", v: 73, c: "GREEN" },
      { k: "Vertical stress", v: 67, c: "AMBER" },
    ],
    riskFactors: "RISK FACTORS",
    risks: ["Climbing below UTMB demand (64 vs 86)", "Second-night tolerance still weak (69 vs 85)", "Narrow cutoff margin after km 120 (+1h36)"],
    predVersion: "Prediction Engine v1.0 · Rule-based — doesn't replace the athlete's judgment.",
    clConfidence: "High confidence", clChips: ["Night section", "Multi-day", "Low temp"],
    fuelTitle: "ENERGY · SUPPLY VS DEMAND", fuelWhy: "physiological ceiling",
    fuelDemand: "Energy demand", fuelAbsorb: "Max absorbable",
    fuelNote: "Burns ~9,200 kcal but the gut absorbs only ~3,400 kcal (≈74 kcal/h). A 63% deficit is normal in ultra — run on fat + fuel steadily.",
    splitLabel: "GEL · REAL FOOD SPLIT",
    nutrition: "NUTRITION PLAN", gearList: "GEAR LIST",
    totalKcal: "TOTAL KCAL", totalWater: "TOTAL WATER",
    nutItems: [
      { k: "Energy gels", q: "18", pri: "critical" },
      { k: "Bars / real food", q: "6", pri: "high" },
      { k: "Electrolyte tabs", q: "12", pri: "critical" },
      { k: "Caffeine gels", q: "4", pri: "medium" },
      { k: "Salt tabs", q: "8", pri: "high" },
    ],
    gearItems: [
      { k: "Trail race vest", pri: "critical", done: true },
      { k: "Headlamp + spare batteries", pri: "critical", done: true },
      { k: "Emergency blanket", pri: "critical", done: true },
      { k: "Rain / wind jacket", pri: "critical", done: false },
      { k: "Warm midlayer", pri: "high", done: false },
      { k: "Light gloves", pri: "high", done: true },
      { k: "Trail poles", pri: "medium", done: true },
      { k: "Phone (offline maps)", pri: "high", done: false },
    ],
    priCritical: "Critical", priHigh: "High", priMedium: "Medium",
    checked: "packed", printCl: "Print / Export PDF",
    races: [
      { name: "Ultra-Trail du Mont-Blanc", tag: "UTMB®", dist: "171", rsi: 68, days: 90, status: "goal", c: "RED" },
      { name: "Vietnam Mountain Marathon", tag: "VMM 100", dist: "100", rsi: 55, days: 152, status: "registered", c: "AMBER" },
      { name: "Dalat Ultra Trail", tag: "DLUT 70", dist: "70", rsi: 42, days: 210, status: "planned", c: "GREEN" },
    ],
  },
};

const RACE_PROFILE = [
  { d: 0, e: 1030 }, { d: 14, e: 1480 }, { d: 22, e: 2480 }, { d: 31, e: 1500 },
  { d: 50, e: 1990 }, { d: 64, e: 1300 }, { d: 78, e: 2200 }, { d: 90, e: 1200 },
  { d: 102, e: 1900 }, { d: 120, e: 1450 }, { d: 134, e: 2050 }, { d: 150, e: 1100 },
  { d: 160, e: 1900 }, { d: 171, e: 1030 },
];
const RACE_CPS = [
  { code: "Les", km: 22, e: 2480 }, { code: "Cou", km: 50, e: 1990 },
  { code: "Cmt", km: 78, e: 2200 }, { code: "Cha", km: 102, e: 1900 },
  { code: "Vlr", km: 134, e: 2050 }, { code: "FIN", km: 171, e: 1030 },
];
const RACE_SPLITS = [
  { name: "Les Contamines", km: 22, eta: "05:58", cut: "09:30", bufMin: 214 },
  { name: "Courmayeur", km: 50, eta: "13:10", cut: "16:30", bufMin: 185 },
  { name: "Champex-Lac", km: 78, eta: "20:45", cut: "24:00", bufMin: 160 },
  { name: "Trient", km: 102, eta: "27:30", cut: "31:00", bufMin: 138 },
  { name: "Vallorcine", km: 134, eta: "37:40", cut: "40:30", bufMin: 96 },
  { name: "Chamonix", km: 171, eta: "46:20", cut: "46:30", bufMin: 199, fin: true },
];
const RISK_FROM_KM = 120;

function bufColor(m) { return m >= 180 ? Z.GREEN : m >= 90 ? Z.AMBER : Z.RED; }
function fmtBuf(m) { const h = Math.floor(m / 60), mm = m % 60; return `+${h}:${String(mm).padStart(2, "0")}`; }

function ZRace({ lang = "vi", view = "races" }) {
  const t = RC[lang];
  const valid = ["races", "rsi", "predict", "checklist"];
  const [v, setV] = useRcS(valid.includes(view) ? view : "races");
  return (
    <div style={{ padding: "16px 16px 0", display: "flex", flexDirection: "column", gap: 14 }}>
      <h1 style={{ fontFamily: Z.serif, fontSize: 23, fontWeight: 400, color: Z.T1, margin: 0, lineHeight: 1.05 }}>{t.title}</h1>
      <window.ZSubtabs items={valid} labels={t.sub} active={v} onChange={setV} accent={Z.ACCENT} />
      {v === "races" && <RaceList t={t} lang={lang} />}
      {v === "rsi" && <RaceRSI t={t} lang={lang} />}
      {v === "predict" && <RacePredict t={t} lang={lang} />}
      {v === "checklist" && <RaceChecklist t={t} lang={lang} />}
      <p style={{ textAlign: "center", fontSize: 10, color: Z.DIM, letterSpacing: "0.08em", padding: "6px 0 4px", fontFamily: Z.mono }}>MEASURE · MODEL · PREDICT · ADAPT</p>
    </div>
  );
}

// ── My Races ─────────────────────────────────────────────────────────────────
function RaceList({ t, lang }) {
  const [sel, setSel] = useRcS(0);
  const statusLabel = { goal: t.goal, registered: t.registered, planned: t.planned };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {t.races.map((r, i) => {
          const on = sel === i;
          return (
            <button key={i} onClick={() => setSel(i)} style={{ textAlign: "left", display: "flex", alignItems: "center", gap: 13, background: on ? za(Z.ACCENT, 0.05) : Z.CARD, border: `1px solid ${on ? za(Z.ACCENT, 0.3) : Z.BORDER}`, borderRadius: 11, padding: "13px 15px", cursor: "pointer" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, color: Z.T1, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.name}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 6 }}>
                  <ZBadge color={r.status === "goal" ? Z.RED : r.status === "registered" ? Z.AMBER : Z.GREEN} style={{ fontSize: 8.5 }}>{statusLabel[r.status]}</ZBadge>
                  <span style={{ fontSize: 10.5, color: Z.MUTED, fontFamily: Z.mono }}>{r.dist} km</span>
                </div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 3, justifyContent: "flex-end" }}>
                  <span style={{ fontSize: 13, color: Z[r.c], fontFamily: Z.mono, fontWeight: 600 }}>RSI {r.rsi}</span>
                </div>
                <div style={{ fontSize: 10, color: Z.DIM, fontFamily: Z.mono, marginTop: 3 }}>{r.days} {t.days}</div>
              </div>
            </button>
          );
        })}
        <button style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: "transparent", border: `1px dashed ${Z.BORDER_MUTED}`, borderRadius: 10, color: Z.MUTED, fontSize: 11, fontFamily: Z.mono, letterSpacing: "0.05em", padding: "12px", cursor: "pointer", minHeight: 44 }}>{t.addRace}</button>
      </div>

      {/* elevation profile */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <RcLabel label={t.profile} why={t.profileWhy} />
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "16px 14px 12px" }}>
          <ZElevation profile={RACE_PROFILE} cps={RACE_CPS} riskFromKm={RISK_FROM_KM} />
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 12, paddingTop: 12, borderTop: `1px solid ${Z.BORDER_MUTED}` }}>
            <span style={{ width: 12, height: 8, borderRadius: 2, background: za(Z.RED, 0.3), border: `1px solid ${za(Z.RED, 0.5)}` }} />
            <span style={{ fontSize: 10, color: Z.MUTED, letterSpacing: "0.04em", fontFamily: Z.mono }}>{t.riskZone}</span>
          </div>
        </div>
      </section>

      {/* ── NEW · cutoff time-bank decay ── */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <RcLabel label={t.bankTitle} why={t.bankWhy} />
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "16px 14px 12px" }}>
          <ZCutoffBank splits={RACE_SPLITS} />
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12, paddingTop: 12, borderTop: `1px solid ${Z.BORDER_MUTED}` }}>
            {[[Z.GREEN, t.legendComfort], [Z.AMBER, t.legendTight], [Z.RED, t.legendDanger]].map(([c, l], i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: c }} />
                <span style={{ fontSize: 9.5, color: Z.MUTED, fontFamily: Z.mono }}>{l}</span>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 9, alignItems: "flex-start", marginTop: 10 }}>
            <span style={{ color: Z.AMBER, display: "flex", flexShrink: 0, marginTop: 1 }}>{ZI.clock(13)}</span>
            <span style={{ fontSize: 11, color: Z.MUTED, lineHeight: 1.45 }}>{t.bankNote}</span>
          </div>
        </div>
      </section>
    </div>
  );
}

// ── RSI Calc ─────────────────────────────────────────────────────────────────
function RaceRSI({ t, lang }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* composite hero */}
      <section style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: 16, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: 2, background: `linear-gradient(90deg, ${Z.RED}, transparent)` }} />
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <ZGauge value={68} color={Z.RED} label={t.severe} size={112} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 10, color: Z.DIM, letterSpacing: "0.08em", fontFamily: Z.mono }}>{t.rsiTitle}</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 4, marginTop: 6 }}>
              <span style={{ fontSize: 34, fontFamily: Z.mono, fontWeight: 500, color: Z.RED, lineHeight: 1 }}>68</span>
              <span style={{ fontSize: 12, color: Z.DIM, fontFamily: Z.mono }}>/100</span>
            </div>
            <div style={{ fontSize: 10.5, color: Z.MUTED, marginTop: 6, fontFamily: Z.mono }}>{t.rsiLabel}</div>
          </div>
        </div>
      </section>

      {/* ── NEW · hexagonal difficulty signature ── */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <RcLabel label={t.rsiSignature} why={t.rsiSigWhy} />
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "14px 8px 10px" }}>
          <ZRadar
            axes={t.rsiComponents.map(c => ({ label: c.short }))}
            series={[{ values: t.rsiComponents.map(c => c.v), color: Z.RED, fill: 0.16 }]}
            size={264}
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3px 14px", padding: "8px 10px 0" }}>
            {t.rsiComponents.map((c, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 7, height: 7, borderRadius: 2, background: Z[c.c], flexShrink: 0 }} />
                <span style={{ flex: 1, fontSize: 10.5, color: Z.MUTED, fontFamily: Z.sans, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.k}</span>
                <span style={{ fontSize: 11, color: Z[c.c], fontFamily: Z.mono, fontWeight: 600 }}>{c.v}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* environment */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <RcLabel label={t.envTitle} why={t.envWhy} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8 }}>
          {t.env.map((e, i) => (
            <div key={i} style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 10, padding: "12px 8px", display: "flex", flexDirection: "column", gap: 7, alignItems: "center", textAlign: "center" }}>
              <span style={{ color: Z[e.c], display: "flex" }}>{ZI[e.i](15)}</span>
              <span style={{ fontSize: 14, color: Z.T1, fontWeight: 500, fontFamily: Z.mono }}>{e.v}</span>
              <span style={{ fontSize: 8.5, color: Z.MUTED, letterSpacing: "0.02em" }}>{e.k}</span>
            </div>
          ))}
        </div>
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
          {t.envScores.map((s, i) => (
            <ZScoreBar key={i} label={s.k} value={s.v} color={Z[s.c]} />
          ))}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 10, borderTop: `1px solid ${Z.BORDER_MUTED}` }}>
            <span style={{ fontSize: 11, color: Z.LABEL, fontFamily: Z.mono, letterSpacing: "0.06em" }}>{t.hydration}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 14, color: Z.ACCENT, fontFamily: Z.mono, fontWeight: 600 }}>×1.0</span>
              <ZBadge color={Z.GREEN} style={{ fontSize: 9 }}>{t.thermalBand}</ZBadge>
            </div>
          </div>
        </div>
        <p style={{ fontSize: 11.5, color: Z.MUTED, lineHeight: 1.5, margin: 0 }}>{t.envNote}</p>
      </section>
    </div>
  );
}

// ── Prediction ───────────────────────────────────────────────────────────────
function RacePredict({ t, lang }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* finish prob hero with confidence band */}
      <section style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: 16, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: 2, background: `linear-gradient(90deg, ${Z.GREEN}, transparent)` }} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
          <div style={{ fontSize: 10, color: Z.DIM, letterSpacing: "0.08em", fontFamily: Z.mono }}>{t.finishProb}</div>
          <ZBadge color={Z.GREEN} style={{ fontSize: 9 }}>{t.finishBand}</ZBadge>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
          <span style={{ fontSize: 40, fontFamily: Z.serif, color: Z.GREEN, lineHeight: 1 }}>86</span>
          <span style={{ fontSize: 16, color: Z.DIM }}>%</span>
          <span style={{ fontSize: 10.5, color: Z.DIM, fontFamily: Z.mono, marginLeft: 8 }}>{t.confBand}</span>
        </div>
        <div style={{ marginTop: 10 }}>
          <ZProbBand value={86} ci={7} color={Z.GREEN} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 10, paddingTop: 13, borderTop: `1px solid ${Z.BORDER_MUTED}` }}>
          <PCol label={t.estFinish} val={t.estFinishV} color={Z.T1} />
          <PCol label={t.cutBuffer} val={t.cutBufferV} color={Z.AMBER} divider />
          <PCol label={t.paceReq} val={t.paceReqV} unit="/km" color={Z.T1} divider />
        </div>
      </section>

      {/* ── NEW · demand × capacity radar overlay ── */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <RcLabel label={t.dcTitle} why={t.dcWhy} />
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "14px 8px 12px" }}>
          <div style={{ display: "flex", gap: 16, justifyContent: "center", padding: "0 0 4px" }}>
            <TrLg color={Z.RED} label={t.demandLeg} dashed />
            <TrLg color={Z.GREEN} label={t.capacityLeg} />
          </div>
          <ZRadar
            axes={t.dcAxes.map(a => ({ label: a.short }))}
            series={[
              { values: t.dcAxes.map(a => a.cap), color: Z.GREEN, fill: 0.14 },
              { values: t.dcAxes.map(a => a.demand), color: Z.RED, dashed: true },
            ]}
            size={264}
          />
          <div style={{ display: "flex", gap: 9, alignItems: "flex-start", padding: "4px 10px 0" }}>
            <span style={{ color: Z.RED, display: "flex", flexShrink: 0, marginTop: 1, fontSize: 13 }}>⚠</span>
            <span style={{ fontSize: 11, color: Z.MUTED, lineHeight: 1.45 }}>{t.dcNote}</span>
          </div>
        </div>
      </section>

      {/* ── NEW · fatigue trajectory ── */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <RcLabel label={t.fatTitle} why={t.fatWhy} />
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "14px 14px 10px" }}>
          <ZFatigueArrow now={69} raceDay={82} labelNow={t.fatNow} labelRace={t.fatRace} />
        </div>
      </section>

      {/* athlete + training signals */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <RcLabel label={t.athleteSigs} />
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "6px 16px" }}>
          {t.athlete.map((s, i) => <SigRow key={i} s={s} first={i === 0} />)}
        </div>
      </section>
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <RcLabel label={t.trainingSigs} />
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "6px 16px" }}>
          {t.trainingS.map((s, i) => <SigRow key={i} s={s} first={i === 0} />)}
        </div>
      </section>

      {/* risk factors */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <RcLabel label={t.riskFactors} />
        <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
          {t.risks.map((r, i) => (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 10, background: za(Z.RED, 0.06), border: `1px solid ${za(Z.RED, 0.2)}`, borderRadius: 9, padding: "11px 13px" }}>
              <span style={{ color: Z.RED, flexShrink: 0, fontSize: 13, lineHeight: 1.3 }}>⚠</span>
              <p style={{ fontSize: 11.5, color: Z.T2, lineHeight: 1.45, margin: 0 }}>{r}</p>
            </div>
          ))}
        </div>
      </section>
      <p style={{ fontSize: 10.5, color: Z.DIM, lineHeight: 1.5, margin: 0 }}>{t.predVersion}</p>
    </div>
  );
}

// ── Checklist ────────────────────────────────────────────────────────────────
function RaceChecklist({ t, lang }) {
  const [gear, setGear] = useRcS(() => t.gearItems.map(g => g.done));
  const priCol = { critical: Z.RED, high: Z.AMBER, medium: Z.INDIGO };
  const priLabel = { critical: t.priCritical, high: t.priHigh, medium: t.priMedium };
  const packed = gear.filter(Boolean).length;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* confidence + chips */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, background: za(Z.GREEN, 0.06), border: `1px solid ${za(Z.GREEN, 0.22)}`, borderRadius: 10, padding: "11px 14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: Z.GREEN }} />
          <span style={{ fontSize: 11.5, color: Z.GREEN, fontFamily: Z.mono, letterSpacing: "0.04em" }}>{t.clConfidence}</span>
        </div>
        <span style={{ fontSize: 11, color: Z.MUTED, fontFamily: Z.mono }}>{packed}/{gear.length} {t.checked}</span>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {t.clChips.map((c, i) => (
          <span key={i} style={{ fontSize: 9.5, color: Z.MUTED, fontFamily: Z.mono, letterSpacing: "0.03em", background: Z.PANEL, border: `1px solid ${Z.BORDER}`, borderRadius: 999, padding: "5px 11px" }}>{c}</span>
        ))}
      </div>

      {/* ── NEW · energy supply vs demand ── */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <RcLabel label={t.fuelTitle} why={t.fuelWhy} />
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "14px 14px 12px" }}>
          <div style={{ display: "flex", gap: 16, marginBottom: 6 }}>
            <TrLg color={Z.RED} label={t.fuelDemand} bar />
            <TrLg color={Z.GREEN} label={t.fuelAbsorb} bar />
          </div>
          <ZFuelGap demand={9200} absorbable={3400} hours={46} />
          <div style={{ display: "flex", gap: 9, alignItems: "flex-start", marginTop: 10, paddingTop: 10, borderTop: `1px solid ${Z.BORDER_MUTED}` }}>
            <span style={{ color: Z.AMBER, display: "flex", flexShrink: 0, marginTop: 1 }}>{ZI.bolt(13)}</span>
            <span style={{ fontSize: 11, color: Z.MUTED, lineHeight: 1.45 }}>{t.fuelNote}</span>
          </div>
        </div>
      </section>

      {/* nutrition */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <RcLabel label={t.nutrition} />
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: 1, background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 10, padding: "13px 14px" }}>
            <div style={{ fontSize: 20, fontFamily: Z.mono, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>3 400</div>
            <div style={{ fontSize: 9, color: Z.MUTED, letterSpacing: "0.05em", fontFamily: Z.mono, marginTop: 5 }}>{t.totalKcal}</div>
          </div>
          <div style={{ flex: 1, background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 10, padding: "13px 14px" }}>
            <div style={{ fontSize: 20, fontFamily: Z.mono, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>23 L</div>
            <div style={{ fontSize: 9, color: Z.MUTED, letterSpacing: "0.05em", fontFamily: Z.mono, marginTop: 5 }}>{t.totalWater}</div>
          </div>
        </div>
        {/* gel:real split bar */}
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "14px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <span style={{ fontSize: 9.5, color: Z.DIM, fontFamily: Z.mono, letterSpacing: "0.1em" }}>{t.splitLabel}</span>
            <span style={{ fontSize: 11, color: Z.T2, fontFamily: Z.mono }}>60% gel · 40% real</span>
          </div>
          <div style={{ display: "flex", height: 8, borderRadius: 4, overflow: "hidden" }}>
            <div style={{ flex: 60, background: Z.INDIGO }} />
            <div style={{ flex: 40, background: Z.ACCENT }} />
          </div>
        </div>
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: "4px 16px" }}>
          {t.nutItems.map((n, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 11, padding: "11px 0", borderTop: i ? `1px solid ${Z.BORDER_MUTED}` : "none" }}>
              <span style={{ width: 5, height: 5, borderRadius: "50%", background: priCol[n.pri], flexShrink: 0 }} />
              <span style={{ flex: 1, fontSize: 12.5, color: Z.T1 }}>{n.k}</span>
              <span style={{ fontSize: 8.5, color: priCol[n.pri], letterSpacing: "0.06em", fontFamily: Z.mono }}>{priLabel[n.pri]}</span>
              <span style={{ fontSize: 13, color: Z.T2, fontFamily: Z.mono, fontWeight: 500, width: 24, textAlign: "right" }}>×{n.q}</span>
            </div>
          ))}
        </div>
      </section>

      {/* gear checklist */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <RcLabel label={t.gearList} />
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {t.gearItems.map((g, i) => {
            const on = gear[i];
            return (
              <button key={i} onClick={() => setGear(arr => arr.map((x, j) => j === i ? !x : x))} style={{ textAlign: "left", display: "flex", alignItems: "center", gap: 12, background: Z.CARD, border: `1px solid ${on ? za(Z.GREEN, 0.28) : Z.BORDER}`, borderRadius: 10, padding: "12px 14px", cursor: "pointer" }}>
                <span style={{ width: 20, height: 20, borderRadius: 6, border: `1.5px solid ${on ? Z.GREEN : Z.BORDER_MUTED}`, background: on ? za(Z.GREEN, 0.16) : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  {on && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={Z.GREEN} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>}
                </span>
                <span style={{ flex: 1, fontSize: 12.5, color: on ? Z.T2 : Z.T1, textDecorationLine: on ? "line-through" : "none", textDecorationColor: za(Z.GREEN, 0.5) }}>{g.k}</span>
                <span style={{ fontSize: 8.5, color: priCol[g.pri], letterSpacing: "0.06em", fontFamily: Z.mono }}>{priLabel[g.pri]}</span>
              </button>
            );
          })}
        </div>
      </section>

      <button style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 10, color: Z.T2, fontSize: 11, fontFamily: Z.mono, fontWeight: 500, letterSpacing: "0.06em", padding: "13px 14px", cursor: "pointer", minHeight: 46 }}>
        {t.printCl}
      </button>
    </div>
  );
}

// ── shared ───────────────────────────────────────────────────────────────────
function RcLabel({ label, why }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ fontFamily: Z.mono, fontSize: 11, letterSpacing: "0.16em", color: Z.MUTED, textTransform: "uppercase" }}>{label}</span>
      <span style={{ flex: 1, height: 1, background: Z.BORDER, minWidth: 8 }} />
      {why && <span style={{ fontFamily: Z.mono, fontSize: 9, color: Z.DIM, letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{why}</span>}
    </div>
  );
}
function TrLg({ color, label, bar, dashed }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      {dashed
        ? <span style={{ width: 14, height: 0, borderTop: `2px dashed ${color}`, display: "inline-block" }} />
        : <span style={{ width: bar ? 9 : 14, height: bar ? 9 : 2, borderRadius: bar ? 2 : 1, background: color, display: "inline-block" }} />}
      <span style={{ fontSize: 10, color: Z.MUTED, letterSpacing: "0.04em" }}>{label}</span>
    </div>
  );
}
function SigRow({ s, first }) {
  const fill = s.invert ? 100 - s.v : s.v;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 13, padding: "12px 0", borderTop: first ? "none" : `1px solid ${Z.BORDER_MUTED}` }}>
      <span style={{ fontSize: 17, fontFamily: Z.mono, fontWeight: 500, color: Z[s.c], width: 36, flexShrink: 0, textAlign: "right" }}>{s.v}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 11.5, color: Z.T2, marginBottom: 6 }}>{s.k}</div>
        <div style={{ height: 4, borderRadius: 2, background: Z.BORDER_MUTED, overflow: "hidden" }}>
          <div style={{ height: 4, borderRadius: 2, background: Z[s.c], width: `${Math.min(fill, 100)}%` }} />
        </div>
      </div>
    </div>
  );
}
function PCol({ label, val, unit, color, divider }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, paddingLeft: divider ? 12 : 0, borderLeft: divider ? `1px solid ${Z.BORDER_MUTED}` : "none" }}>
      <span style={{ fontSize: 9.5, color: Z.DIM, letterSpacing: "0.05em", textTransform: "uppercase", fontFamily: Z.mono }}>{label}</span>
      <div style={{ display: "flex", alignItems: "baseline", gap: 2 }}>
        <span style={{ fontSize: 15, fontWeight: 500, color, fontFamily: Z.mono }}>{val}</span>
        {unit && <span style={{ fontSize: 9.5, color: Z.DIM }}>{unit}</span>}
      </div>
    </div>
  );
}

window.ZRace = ZRace;
