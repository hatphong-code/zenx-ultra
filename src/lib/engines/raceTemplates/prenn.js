/**
 * prenn.js
 * ZenX Ultra — Race Template: Prenn Trail Summit
 * D3-F1b: Race Template System
 * Version: v1.0
 *
 * Source: Prenn Trail Summit official mandatory items list
 * Reference: 2024 edition (Tea Resort Prenn, Đà Lạt)
 *
 * Distance bands:
 *   250k  → ≥ 200km
 *   100m  → ≥ 140km
 *   103k  → ≥ 90km   (103K & 75K share same mandatory set)
 *   75k   → ≥ 60km
 *   55k   → ≥ 45km
 *   25k   → ≥ 18km
 *   10k   → ≥ 0km
 *
 * Penalty system:
 *   ✅ Bắt buộc / Mandatory → DSQ if missing
 *   ➕ Khuyến khích / Recommended → time penalty if missing
 *   ➖ Không bắt buộc / Optional → no penalty
 */

import { templateItem, PENALTY } from "./templateSchema.js";

// ─────────────────────────────────────────────
// DISTANCE BANDS
// ─────────────────────────────────────────────

export const PRENN_DISTANCE_BANDS = [
  { key: "250k", minKm: 200, label: "250KM" },
  { key: "100m", minKm: 140, label: "100 Miles" },
  { key: "103k", minKm: 90,  label: "103KM / 75KM" },
  { key: "55k",  minKm: 45,  label: "55KM" },
  { key: "25k",  minKm: 18,  label: "25KM" },
  { key: "10k",  minKm: 0,   label: "10KM" },
];

// ─────────────────────────────────────────────
// ITEM BUILDERS (shared across distances, parameterized)
// ─────────────────────────────────────────────

// Water bag/bottle — capacity varies by distance
const waterCapacity = (ml, priority = "critical", penalty = PENALTY.PLUS_1HR) =>
  templateItem({
    id: "hydration_capacity",
    label: `Water bag/bottle — min ${ml}ml capacity`,
    labelVi: `Túi/bình đựng nước — tối thiểu ${ml}ml`,
    category: "hydration",
    quantity: ml,
    unit: "ml",
    priority,
    penalty,
    note: `Minimum ${ml}ml carry capacity required`,
    noteVi: `Tối thiểu ${ml}ml khả năng mang theo`,
  });

// Headlamp — quantity and battery requirements vary
const headlamp = (count, batteryCount, penalty = PENALTY.DSQ) =>
  templateItem({
    id: "headlamp",
    label: `Headlamp${count > 1 ? ` ×${count}` : ""} + spare batteries`,
    labelVi: `Đèn pin đội đầu${count > 1 ? ` ×${count}` : ""} + pin dự phòng`,
    category: "mandatory",
    quantity: count,
    unit: "set",
    priority: "critical",
    penalty,
    note: `${count} lamp(s) with batteries + ${batteryCount} spare battery set(s)`,
    noteVi: `${count} đèn (có pin) + ${batteryCount} bộ pin dự phòng`,
  });

// ─────────────────────────────────────────────
// SHARED ITEMS (most distances)
// ─────────────────────────────────────────────

const gpsWatch = (penalty = PENALTY.DSQ) =>
  templateItem({
    id: "gps_watch",
    label: "GPS watch (with GPX track loaded)",
    labelVi: "Đồng hồ có GPS độc lập (sử dụng được file bản đồ GPX đường chạy)",
    category: "navigation",
    priority: penalty === PENALTY.DSQ ? "critical" : "high",
    penalty,
    note: "Standalone GPS watch required — phone GPS not accepted",
    noteVi: "Đồng hồ GPS độc lập — GPS điện thoại không được chấp nhận",
  });

const phone = (penalty = PENALTY.DSQ) =>
  templateItem({
    id: "phone",
    label: "Mobile phone",
    labelVi: "Điện thoại di động",
    category: "mandatory",
    priority: "critical",
    penalty,
    note: "Charged and functional for full event",
    noteVi: "Đủ pin và hoạt động trong suốt giải",
  });

const gearBag = (penalty = PENALTY.DSQ) =>
  templateItem({
    id: "race_vest",
    label: "Gear bag (vest, belt, balo...)",
    labelVi: "Túi đựng đồ (vest, belt, balo...)",
    category: "mandatory",
    priority: "critical",
    penalty,
    note: "Any vest, belt pack, or backpack to carry mandatory gear",
    noteVi: "Vest, belt pack, hoặc ba lô để mang đồ bắt buộc",
  });

const rainJacket = (isWaterproof = true, penalty = PENALTY.DSQ) =>
  templateItem({
    id: "rain_jacket",
    label: isWaterproof ? "Waterproof jacket" : "Windbreaker / Raincoat",
    labelVi: isWaterproof ? "Áo khoác chống nước" : "Áo khoác chống gió/Áo mưa",
    category: "clothing",
    priority: "critical",
    penalty,
    note: isWaterproof
      ? "Waterproof jacket required (not windbreaker-only)"
      : "Windbreaker or raincoat acceptable",
    noteVi: isWaterproof
      ? "Áo khoác chống nước bắt buộc (không chấp nhận áo gió thông thường)"
      : "Áo khoác chống gió hoặc áo mưa được chấp nhận",
  });

const longSleeveShirt = (penalty = PENALTY.DSQ) =>
  templateItem({
    id: "warm_layer",
    label: "Long-sleeve shirt",
    labelVi: "Áo dài tay",
    category: "clothing",
    priority: "critical",
    penalty,
    note: "Long-sleeve warm layer",
    noteVi: "Áo dài tay giữ ấm",
  });

const firstAid = (penalty = PENALTY.DSQ) =>
  templateItem({
    id: "first_aid",
    label: "Basic first aid kit",
    labelVi: "Bộ sơ cứu cơ bản",
    category: "safety",
    priority: "critical",
    penalty,
    note: "Bandages, antiseptic, blister patches",
    noteVi: "Băng gạc, sát khuẩn, miếng dán phồng rộp",
  });

const thermalPants = (penalty = PENALTY.DSQ) =>
  templateItem({
    id: "thermal_pants",
    label: "Thermal pants",
    labelVi: "Quần dài giữ ấm",
    category: "clothing",
    priority: "critical",
    penalty,
    note: "Insulating long pants for cold sections",
    noteVi: "Quần dài giữ nhiệt cho các đoạn lạnh",
  });

const collapsibleCup = (penalty = PENALTY.PLUS_1HR) =>
  templateItem({
    id: "collapsible_cup",
    label: "Collapsible cup",
    labelVi: "Ly gấp gọn",
    category: "mandatory",
    priority: "high",
    penalty,
    note: "No single-use plastic cups at CPs",
    noteVi: "Không có cốc nhựa dùng 1 lần tại CP",
  });

const bowl = (penalty = PENALTY.PLUS_1HR) =>
  templateItem({
    id: "bowl",
    label: "Bowl",
    labelVi: "Chén",
    category: "mandatory",
    priority: "high",
    penalty,
    note: "For hot food at CPs",
    noteVi: "Dùng cho đồ ăn nóng tại CP",
  });

const spoon = (penalty = PENALTY.PLUS_1HR) =>
  templateItem({
    id: "spoon",
    label: "Spoon",
    labelVi: "Muỗng",
    category: "mandatory",
    priority: "high",
    penalty,
    note: "For hot food at CPs",
    noteVi: "Dùng cho đồ ăn nóng tại CP",
  });

const hatBuff = (penalty = PENALTY.PLUS_30MIN) =>
  templateItem({
    id: "hat_buff",
    label: "Hat / Neck gaiter / Multifunctional scarf",
    labelVi: "Mũ / Khăn ống / Khăn đa năng",
    category: "clothing",
    priority: "high",
    penalty,
    note: "Sun/cold protection for head and neck",
    noteVi: "Bảo vệ đầu và cổ khỏi nắng và lạnh",
  });

const emergencyBlanket = (penalty = PENALTY.PLUS_45MIN) =>
  templateItem({
    id: "emergency_blanket",
    label: "Emergency blanket / Rescue heat retention",
    labelVi: "Chăn bạc / Cứu sinh / Giữ nhiệt",
    category: "safety",
    priority: penalty === PENALTY.DSQ ? "critical" : "high",
    penalty,
    note: "Thermal emergency blanket",
    noteVi: "Chăn cứu thương giữ nhiệt",
  });

const idCopy = (penalty = PENALTY.PLUS_1HR) =>
  templateItem({
    id: "id_copy",
    label: "ID copy / National ID / Passport",
    labelVi: "CCCD / Giấy tờ bản photo / Giấy tờ gốc",
    category: "mandatory",
    priority: "high",
    penalty,
    note: "Copy or original national ID or passport",
    noteVi: "Bản photo hoặc bản gốc CCCD hoặc hộ chiếu",
  });

const whistle = (penalty = PENALTY.PLUS_45MIN) =>
  templateItem({
    id: "whistle",
    label: "Whistle",
    labelVi: "Còi",
    category: "safety",
    priority: penalty === PENALTY.DSQ ? "critical" : "high",
    penalty,
    note: "6 blasts = distress signal",
    noteVi: "6 hồi còi = tín hiệu cần cứu trợ",
  });

// ─────────────────────────────────────────────
// DISTANCE-SPECIFIC MANDATORY LISTS
// ─────────────────────────────────────────────

const MANDATORY_250K = [
  waterCapacity(1500, "critical", PENALTY.PLUS_1HR),
  gpsWatch(PENALTY.DSQ),
  phone(PENALTY.DSQ),
  gearBag(PENALTY.DSQ),
  headlamp(2, 4, PENALTY.DSQ),   // 2 lamps, 4 spare batteries
  rainJacket(true, PENALTY.DSQ),
  longSleeveShirt(PENALTY.DSQ),
  firstAid(PENALTY.DSQ),
  thermalPants(PENALTY.DSQ),
  collapsibleCup(PENALTY.PLUS_1HR),
  bowl(PENALTY.PLUS_1HR),
  spoon(PENALTY.PLUS_1HR),
  hatBuff(PENALTY.PLUS_30MIN),
  emergencyBlanket(PENALTY.PLUS_45MIN),
  idCopy(PENALTY.PLUS_1HR),
  whistle(PENALTY.PLUS_45MIN),
];

const MANDATORY_100M = [
  waterCapacity(1500, "critical", PENALTY.PLUS_1HR),
  gpsWatch(PENALTY.DSQ),
  phone(PENALTY.DSQ),
  gearBag(PENALTY.DSQ),
  headlamp(1, 2, PENALTY.DSQ),   // 1 lamp, 2 spare batteries  (Prenn 100M spec)
  rainJacket(true, PENALTY.DSQ),
  longSleeveShirt(PENALTY.DSQ),
  firstAid(PENALTY.DSQ),
  thermalPants(PENALTY.DSQ),
  collapsibleCup(PENALTY.PLUS_1HR),
  bowl(PENALTY.PLUS_1HR),
  spoon(PENALTY.PLUS_1HR),
  hatBuff(PENALTY.PLUS_30MIN),
  emergencyBlanket(PENALTY.PLUS_45MIN),
  idCopy(PENALTY.PLUS_1HR),
  whistle(PENALTY.PLUS_45MIN),
];

const MANDATORY_103K = [
  waterCapacity(1500, "critical", PENALTY.PLUS_1HR),
  gpsWatch(PENALTY.DSQ),
  phone(PENALTY.DSQ),
  gearBag(PENALTY.DSQ),
  headlamp(1, 1, PENALTY.DSQ),   // 1 lamp, 1 spare battery set
  rainJacket(true, PENALTY.DSQ),
  longSleeveShirt(PENALTY.DSQ),
  firstAid(PENALTY.DSQ),
  // thermal pants: recommended only for 103K
  templateItem({
    id: "thermal_pants",
    label: "Thermal pants (recommended)",
    labelVi: "Quần dài giữ ấm (khuyến khích)",
    category: "clothing",
    priority: "high",
    penalty: PENALTY.NONE,
    note: "Strongly recommended for cold night sections",
    noteVi: "Khuyến nghị mạnh cho các đoạn đêm lạnh",
  }),
  collapsibleCup(PENALTY.PLUS_1HR),
  bowl(PENALTY.PLUS_1HR),
  spoon(PENALTY.PLUS_1HR),
  hatBuff(PENALTY.PLUS_30MIN),
  emergencyBlanket(PENALTY.PLUS_45MIN),
  idCopy(PENALTY.PLUS_1HR),
  whistle(PENALTY.PLUS_45MIN),
];

const MANDATORY_55K = [
  waterCapacity(1000, "critical", PENALTY.PLUS_1HR),
  gpsWatch(PENALTY.DSQ),
  phone(PENALTY.DSQ),
  gearBag(PENALTY.DSQ),
  headlamp(1, 1, PENALTY.DSQ),
  rainJacket(false, PENALTY.DSQ),  // windbreaker acceptable for 55K
  firstAid(PENALTY.DSQ),
  hatBuff(PENALTY.PLUS_30MIN),
  emergencyBlanket(PENALTY.PLUS_45MIN),
  idCopy(PENALTY.PLUS_1HR),
  whistle(PENALTY.PLUS_45MIN),
];

const MANDATORY_25K = [
  waterCapacity(1000, "critical", PENALTY.PLUS_1HR),
  gpsWatch(PENALTY.DSQ),
  phone(PENALTY.DSQ),
  gearBag(PENALTY.DSQ),
  headlamp(1, 1, PENALTY.DSQ),
  rainJacket(false, PENALTY.DSQ),
  firstAid(PENALTY.DSQ),
  hatBuff(PENALTY.PLUS_30MIN),
  idCopy(PENALTY.PLUS_1HR),
  whistle(PENALTY.PLUS_45MIN),
];

const MANDATORY_10K = [
  waterCapacity(500, "high", PENALTY.PLUS_1HR),
  phone(PENALTY.DSQ),
  gearBag(PENALTY.DSQ),
];

// ─────────────────────────────────────────────
// PRENN TEMPLATE EXPORT
// ─────────────────────────────────────────────

export const PRENN_TEMPLATE = {
  org: "prenn",
  orgName: "Prenn Trail Summit",
  orgNameVi: "Prenn Trail Summit",
  website: "https://prenntrailsummit.com",
  kcalPerHourRequired: null,   // Prenn doesn't specify kcal/hr rule

  distanceBands: PRENN_DISTANCE_BANDS,

  distances: {
    "250k": {
      label: "250KM",
      hydrationMinMl: 1500,
      mandatoryItems: MANDATORY_250K,
      recommendedItems: [],
      notes: [
        "2 headlamps + 4 spare battery sets required",
        "Waterproof jacket mandatory (not windbreaker)",
        "Thermal pants mandatory",
      ],
      notesVi: [
        "2 đèn đầu + 4 bộ pin dự phòng bắt buộc",
        "Áo khoác chống nước bắt buộc (không chấp nhận áo gió)",
        "Quần dài giữ ấm bắt buộc",
      ],
    },
    "100m": {
      label: "100 Miles",
      hydrationMinMl: 1500,
      mandatoryItems: MANDATORY_100M,
      recommendedItems: [],
      notes: [
        "1 headlamp + 2 spare battery sets required",
        "Waterproof jacket mandatory",
        "Thermal pants mandatory",
        "Bowl + spoon required for hot food at CPs",
      ],
      notesVi: [
        "1 đèn đầu + 2 bộ pin dự phòng bắt buộc",
        "Áo khoác chống nước bắt buộc",
        "Quần dài giữ ấm bắt buộc",
        "Chén + muỗng bắt buộc cho đồ ăn nóng tại CP",
      ],
    },
    "103k": {
      label: "103KM / 75KM",
      hydrationMinMl: 1500,
      mandatoryItems: MANDATORY_103K,
      recommendedItems: [],
      notes: [
        "1 headlamp + 1 spare battery set required",
        "Waterproof jacket mandatory",
        "Thermal pants strongly recommended",
      ],
      notesVi: [
        "1 đèn đầu + 1 bộ pin dự phòng bắt buộc",
        "Áo khoác chống nước bắt buộc",
        "Quần dài giữ ấm khuyến nghị mạnh",
      ],
    },
    "55k": {
      label: "55KM",
      hydrationMinMl: 1000,
      mandatoryItems: MANDATORY_55K,
      recommendedItems: [],
      notes: [
        "Windbreaker or raincoat acceptable (waterproof not required)",
      ],
      notesVi: [
        "Áo khoác chống gió hoặc áo mưa được chấp nhận",
      ],
    },
    "25k": {
      label: "25KM",
      hydrationMinMl: 1000,
      mandatoryItems: MANDATORY_25K,
      recommendedItems: [],
      notes: [],
      notesVi: [],
    },
    "10k": {
      label: "10KM",
      hydrationMinMl: 500,
      mandatoryItems: MANDATORY_10K,
      recommendedItems: [],
      notes: [],
      notesVi: [],
    },
  },
};
