/* ZenX Ultra — "Briefing" concept · shared data + copy
   Real athlete/race values (mirrors Dashboard). Exports to window. */

const BDATA = {
  name: "Phong",
  dateVi: "01 THG 6", dateEn: "JUN 01",
  readiness: 64,
  signals: [
    { key: "longRun", val: "73", unit: "", col: "#00C896" },
    { key: "vertStress", val: "67", unit: "", col: "#EF9F27" },
    { key: "sleep", val: "7", unit: "h", col: "#E8F2EE" },
    { key: "recovery", val: "7", unit: "/10", col: "#E8F2EE" },
  ],
  scores: [
    { key: "adaptation", hint: "hAdaptation", val: 100, color: "#00C896", invert: false },
    { key: "fatigue", hint: "hFatigue", val: 69, color: "#6C7EF0", invert: false },
    { key: "experience", hint: "hExp", val: 56, color: "#8B6FD4", invert: false },
    { key: "injury", hint: "hInjury", val: 20, color: "#EF9F27", invert: true },
  ],
  weeks: [
    { label: "13", km: 52, readiness: 70 }, { label: "14", km: 64, readiness: 67 },
    { label: "15", km: 78, readiness: 62 }, { label: "16", km: 55, readiness: 75 },
    { label: "17", km: 83, readiness: 60 }, { label: "18", km: 96, readiness: 52 },
    { label: "19", km: 74, readiness: 58 }, { label: "20", km: 70, readiness: 64 },
  ],
  weekKm: 70, weekVert: 2000, acwr: 1.18,
  race: { name: "Ultra-Trail du Mont-Blanc", tag: "UTMB®", dist: "171", climb: "9 900 m", days: 90, rsi: 68, finishProb: 86, cutBuffer: "+3h19", paceReq: "16:24" },
  gear: [
    { name: "Salomon S/Lab Cross 6", meta: "900 / 1 500 km", pct: 60, color: "#EF9F27", statusKey: "monitor" },
    { name: "Black Diamond Carbon Z", meta: "0 / 1 200 km", pct: 4, color: "#00C896", statusKey: "good" },
  ],
};

const BL = {
  vi: {
    brief: "BẢN TIN HÔM NAY", edit: "Sửa", done: "Xong",
    morning: "Chào buổi sáng", afternoon: "Chào buổi chiều", evening: "Chào buổi tối",
    pinned: "GHIM", pinnedBy: "Coach ghim", auto: "TỰ ĐỘNG HIỆN", hidden: "đang ẩn",
    surfaced: "ĐÃ CHỌN HIỂN THỊ", off: "ĐÃ TẮT",
    editBanner: "Coach đã chọn & sắp xếp mặc định. Bạn có thể bật/tắt và kéo sắp xếp lại — trừ các thẻ ghim.",
    moreHidden: "tín hiệu đang ẩn", tapEdit: "Chạm Sửa để bật",

    focus: "TIÊU ĐIỂM HÔM NAY", focusWhy: "Sẵn sàng 64 · chịu mệt 69",
    readyLabel: "SẴN SÀNG", watchLabel: "THEO DÕI", riskLabel: "RỦI RO",
    directive: "Giảm tải 15–20% tuần này",
    reason: "Sức chịu mệt 69 và sẵn sàng 64 cho thấy mỏi tích lũy sau tuần 70 km · 2 000 m D+. Tuần này deload, giữ kích thích aerobic.",
    longRun: "Sẵn sàng chạy dài", vertStress: "Áp lực độ dốc", sleep: "Ngủ TB", recovery: "Phục hồi",

    promptTag: "TUẦN MỚI", promptTitle: "Chưa có kế hoạch cho tuần này",
    promptBody: "AI Coach có thể phân tích dữ liệu của bạn và đề xuất cấu trúc tập luyện.",
    promptCta: "LẤY KẾ HOẠCH TUẦN",

    engine: "ĐIỂM ENGINE", engineWhy: "4 chỉ số mô hình thích nghi",
    adaptation: "Thích nghi", fatigue: "Sức chịu mệt", experience: "Hệ số kinh nghiệm", injury: "Nguy cơ chấn thương",
    hAdaptation: "Khả năng thích nghi tải", hFatigue: "Sức chịu đựng mệt mỏi", hExp: "Trọng số kinh nghiệm", hInjury: "Độ nhạy nguy cơ",
    optimal: "TỐI ƯU", watch: "THEO DÕI", critical: "TỚI HẠN",

    load: "TẢI TẬP LUYỆN · 8 TUẦN", loadWhy: "Block giảm tải sau đỉnh W18 (96 km)",
    kmThis: "km tuần này", vertThis: "D+ tuần này", acwr: "Cấp/mạn",
    loadBars: "Cự ly", loadLine: "Sẵn sàng",

    coach: "AI COACH", coachWhy: "v1.0 · cập nhật hôm nay",
    coachMsg: "Thích nghi 100 và sẵn sàng chạy dài 73 cho phép tiến triển. Nhưng tải tuần qua cao — ưu tiên 1 buổi tempo ngưỡng + 1 long run có dốc, giữ tăng vertical ≤ 15 % so với W19.",
    coachCta: "LẤY KẾ HOẠCH TUẦN",

    actions: "HÀNH ĐỘNG NHANH", actionsWhy: "Lối tắt thường dùng",
    logTraining: "Ghi nhận tuần tập luyện", logHint: "Signal Engine",
    calcRSI: "Tính Chỉ số Độ Nặng Cuộc Đua", rsiHint: "RSI v1.0",
    askCoach: "Hỏi AI Coach", askHint: "Claude Sonnet 4",

    race: "RACE INTELLIGENCE", raceWhy: "Ẩn tự động · bật khi cần", severe: "RẤT KHÓ", daysLeft: "ngày",
    finishProb: "Xác suất hoàn thành", cutBuffer: "Thời gian đệm", paceReq: "Pace cần",
    gearTitle: "VÒNG ĐỜI TRANG BỊ", gearWhy: "Ẩn tự động · bật khi cần",
    monitor: "THEO DÕI", good: "TỐT",
    nav: { home: "Trang chủ", training: "Tập luyện", race: "Đua", coach: "Huấn luyện", gear: "Trang bị", profile: "Hồ sơ" },
  },
  en: {
    brief: "TODAY'S BRIEFING", edit: "Edit", done: "Done",
    morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening",
    pinned: "PINNED", pinnedBy: "Pinned by Coach", auto: "AUTO-SURFACED", hidden: "hidden",
    surfaced: "SHOWING", off: "OFF",
    editBanner: "Coach picked and ordered these by default. You can toggle and reorder — except pinned cards.",
    moreHidden: "signals hidden", tapEdit: "Tap Edit to enable",

    focus: "TODAY'S FOCUS", focusWhy: "Readiness 64 · fatigue tol. 69",
    readyLabel: "READY", watchLabel: "WATCH", riskLabel: "AT RISK",
    directive: "Reduce load 15–20% this week",
    reason: "Fatigue tolerance 69 and readiness 64 show accumulated fatigue after a 70 km · 2,000 m D+ week. Deload this week, keep aerobic stimulus.",
    longRun: "Long-run ready", vertStress: "Vertical stress", sleep: "Avg sleep", recovery: "Recovery",

    promptTag: "NEW WEEK", promptTitle: "No plan for this week yet",
    promptBody: "AI Coach can analyze your data and suggest a training structure.",
    promptCta: "GET WEEKLY PLAN",

    engine: "ENGINE SCORES", engineWhy: "4 adaptation model indices",
    adaptation: "Adaptation", fatigue: "Fatigue tol.", experience: "Experience factor", injury: "Injury risk",
    hAdaptation: "Load adaptation capacity", hFatigue: "Fatigue resistance index", hExp: "Experience weight factor", hInjury: "Injury risk sensitivity",
    optimal: "OPTIMAL", watch: "WATCH", critical: "CRITICAL",

    load: "TRAINING LOAD · 8 WEEKS", loadWhy: "Down week after the W18 peak (96 km)",
    kmThis: "km this week", vertThis: "D+ this week", acwr: "Acute/chronic",
    loadBars: "Weekly km", loadLine: "Readiness",

    coach: "AI COACH", coachWhy: "v1.0 · updated today",
    coachMsg: "Adaptation 100 and long-run readiness 73 allow progression. But last week's load was high — prioritise 1 threshold tempo + 1 long run with vert, keep vertical gain ≤ 15% vs W19.",
    coachCta: "GET WEEKLY PLAN",

    actions: "QUICK ACTIONS", actionsWhy: "Frequent shortcuts",
    logTraining: "Log this week's training", logHint: "Signal Engine",
    calcRSI: "Calculate Race Severity Index", rsiHint: "RSI v1.0",
    askCoach: "Ask AI Coach", askHint: "Claude Sonnet 4",

    race: "RACE INTELLIGENCE", raceWhy: "Auto-hidden · enable when needed", severe: "SEVERE", daysLeft: "days",
    finishProb: "Finish probability", cutBuffer: "Cutoff buffer", paceReq: "Pace required",
    gearTitle: "GEAR LIFECYCLE", gearWhy: "Auto-hidden · enable when needed",
    monitor: "MONITOR", good: "HEALTHY",
    nav: { home: "Home", training: "Training", race: "Race", coach: "Coach", gear: "Gear", profile: "Profile" },
  },
};

Object.assign(window, { BDATA, BL });
