/* ZenX Ultra — "ROUTE" dashboard concept · shared data + copy
   Same content/values as the card-stack Dashboard. Exports to window. */

const RL = {
  vi: {
    morning: "Chào buổi sáng", afternoon: "Chào buổi chiều", evening: "Chào buổi tối",
    today: "HÔM NAY", sync: "Đồng bộ 2 giờ trước", week: "Tuần 2026-W20",
    trailhead: "ĐIỂM XUẤT PHÁT", finish: "ĐO LƯỜNG · MÔ HÌNH · DỰ ĐOÁN · THÍCH NGHI",

    focus: "TIÊU ĐIỂM", readiness: "Sẵn sàng tuần",
    directive: "Giảm tải 15–20% tuần này",
    reason: "Sức chịu mệt 69 và sẵn sàng 64 cho thấy mỏi tích lũy sau tuần 70 km · 2 000 m D+. Tuần này deload, giữ kích thích aerobic.",
    longRun: "Sẵn sàng chạy dài", vertStress: "Áp lực độ dốc", sleep: "Ngủ TB", recovery: "Phục hồi",
    ready: "SẴN SÀNG", watch: "THEO DÕI", risk: "RỦI RO",

    engine: "ĐIỂM ENGINE", engineWhy: "4 chỉ số mô hình thích nghi",
    adaptation: "Thích nghi", fatigue: "Sức chịu mệt", experience: "Hệ số kinh nghiệm", injury: "Nguy cơ chấn thương",
    hAdaptation: "Khả năng thích nghi tải", hFatigue: "Sức chịu đựng mệt mỏi", hExp: "Trọng số kinh nghiệm", hInjury: "Độ nhạy nguy cơ",
    optimal: "TỐI ƯU", swatch: "THEO DÕI", critical: "TỚI HẠN",

    loadTitle: "TẢI TẬP LUYỆN", loadWhy: "8 tuần", loadBars: "Cự ly tuần", loadLine: "Sẵn sàng",
    blockNote: "Block xây nền — tuần này giảm tải sau đỉnh W18 (96 km).",
    kmThis: "km tuần này", vertThis: "D+ tuần này", acwr: "Tỷ lệ cấp/mạn",

    raceIntel: "RACE INTELLIGENCE", raceWhy: "UTMB®", daysLeft: "ngày", severe: "RẤT KHÓ",
    execRisk: "Áp lực giờ cắt + đoạn đêm thứ 2 là điểm rủi ro chính. Biên cutoff hẹp sau km 120 — giữ pace đều, không vượt ngưỡng sớm.",
    finishProb: "Xác suất hoàn thành", cutBuffer: "Thời gian đệm", paceReq: "Pace cần đạt",

    gear: "VÒNG ĐỜI TRANG BỊ", gearWhy: "giày & gậy", raceReady: "SẴN SÀNG ĐUA", notReady: "CHƯA SẴN SÀNG",
    monitor: "THEO DÕI", good: "TỐT",

    conditions: "MÔI TRƯỜNG NGÀY ĐUA", condWhy: "Chamonix", feels: "cảm giác", humidity: "Độ ẩm", windL: "Gió", thermal: "Nguy cơ nhiệt", moderate: "TRUNG BÌNH",

    coach: "AI COACH", coachWhy: "v1.0 · hôm nay",
    coachMsg: "Thích nghi 100 và sẵn sàng chạy dài 73 cho phép tiến triển. Nhưng tải tuần qua cao — ưu tiên 1 buổi tempo ngưỡng + 1 long run có dốc, giữ tăng vertical ≤ 15 % so với W19.",
    coachAction: "LẤY KẾ HOẠCH TUẦN",

    actions: "HÀNH ĐỘNG NHANH", actionsWhy: "lối tắt",
    logTraining: "Ghi nhận tuần tập luyện", logHint: "Signal Engine",
    calcRSI: "Tính Chỉ số Độ Nặng Cuộc Đua", rsiHint: "RSI v1.0",
    askCoach: "Hỏi AI Coach", askHint: "Claude Sonnet 4",
    checkGear: "Kiểm tra vòng đời giày & gậy", gearHint: "Gear Engine",

    nav: { home: "Trang chủ", training: "Tập luyện", race: "Đua", coach: "Huấn luyện", gear: "Trang bị", profile: "Hồ sơ" },
  },
  en: {
    morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening",
    today: "TODAY", sync: "Synced 2h ago", week: "Week 2026-W20",
    trailhead: "TRAILHEAD", finish: "MEASURE · MODEL · PREDICT · ADAPT",

    focus: "FOCUS", readiness: "Weekly readiness",
    directive: "Reduce load 15–20% this week",
    reason: "Fatigue tolerance 69 and readiness 64 show accumulated fatigue after a 70 km · 2,000 m D+ week. Deload this week, keep aerobic stimulus.",
    longRun: "Long-run ready", vertStress: "Vertical stress", sleep: "Avg sleep", recovery: "Recovery",
    ready: "READY", watch: "WATCH", risk: "AT RISK",

    engine: "ENGINE SCORES", engineWhy: "4 adaptation indices",
    adaptation: "Adaptation", fatigue: "Fatigue tol.", experience: "Experience factor", injury: "Injury risk",
    hAdaptation: "Load adaptation capacity", hFatigue: "Fatigue resistance index", hExp: "Experience weight factor", hInjury: "Injury risk sensitivity",
    optimal: "OPTIMAL", swatch: "WATCH", critical: "CRITICAL",

    loadTitle: "TRAINING LOAD", loadWhy: "8 weeks", loadBars: "Weekly km", loadLine: "Readiness",
    blockNote: "Base-build block — down week after the W18 peak (96 km).",
    kmThis: "km this week", vertThis: "D+ this week", acwr: "Acute/chronic",

    raceIntel: "RACE INTELLIGENCE", raceWhy: "UTMB®", daysLeft: "days", severe: "SEVERE",
    execRisk: "Cutoff pressure + second night are the main risk. Margin narrows after km 120 — hold even pace, don't push the threshold early.",
    finishProb: "Finish probability", cutBuffer: "Cutoff buffer", paceReq: "Pace required",

    gear: "GEAR LIFECYCLE", gearWhy: "shoes & poles", raceReady: "RACE READY", notReady: "NOT READY",
    monitor: "MONITOR", good: "HEALTHY",

    conditions: "RACE-DAY CONDITIONS", condWhy: "Chamonix", feels: "feels", humidity: "Humidity", windL: "Wind", thermal: "Thermal risk", moderate: "MODERATE",

    coach: "AI COACH", coachWhy: "v1.0 · today",
    coachMsg: "Adaptation 100 and long-run readiness 73 allow progression. But last week's load was high — prioritise 1 threshold tempo + 1 long run with vert, keep vertical gain ≤ 15% vs W19.",
    coachAction: "GET WEEKLY PLAN",

    actions: "QUICK ACTIONS", actionsWhy: "shortcuts",
    logTraining: "Log this week's training", logHint: "Signal Engine",
    calcRSI: "Calculate Race Severity Index", rsiHint: "RSI v1.0",
    askCoach: "Ask AI Coach", askHint: "Claude Sonnet 4",
    checkGear: "Check shoe & pole lifecycle", gearHint: "Gear Engine",

    nav: { home: "Home", training: "Training", race: "Race", coach: "Coach", gear: "Gear", profile: "Profile" },
  },
};

const RDATA = {
  name: "Phong",
  readiness: 64,
  signals: [
    { key: "longRun", val: "73", unit: "", icon: ZI.mtn, col: Z.GREEN },
    { key: "vertStress", val: "67", unit: "", icon: ZI.bolt, col: Z.AMBER },
    { key: "sleep", val: "7", unit: "h", icon: ZI.moon, col: Z.T1 },
    { key: "recovery", val: "7", unit: "/10", icon: ZI.heart, col: Z.T1 },
  ],
  scores: [
    { key: "adaptation", hint: "hAdaptation", val: 100, color: Z.GREEN },
    { key: "fatigue", hint: "hFatigue", val: 69, color: Z.INDIGO },
    { key: "experience", hint: "hExp", val: 56, color: Z.PURPLE },
    { key: "injury", hint: "hInjury", val: 20, color: Z.AMBER, invert: true },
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
    { name: "Salomon S/Lab Cross 6", meta: "900 / 1 500 km · 20 000 m D+", pct: 60, color: Z.AMBER, statusKey: "monitor", ready: false },
    { name: "Black Diamond Carbon Z", meta: "Carbon · 0 / 1 200 km", pct: 4, color: Z.GREEN, statusKey: "good", ready: true },
  ],
  weather: { temp: 16, feels: 8, humidity: 84, wind: 10, cond: "Lạnh, nhiều mây — đỉnh < 4°" },
};

Object.assign(window, { RDATA, RL });
