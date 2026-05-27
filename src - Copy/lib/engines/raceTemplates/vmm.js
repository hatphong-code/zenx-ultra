/**
 * vmm.js
 * ZenX Ultra — Race Template: Vietnam Mountain Marathon (VMM)
 * D3-F1b: Race Template System
 * Version: v1.0
 *
 * Source: VMM official mandatory equipment list (100M & 100KM)
 * Reference: 2024 edition
 *
 * Distance bands:
 *   100m  → ≥ 140km
 *   100k  → ≥ 80km
 *   70k   → ≥ 60km
 *   42k   → ≥ 35km
 *   21k   → ≥ 15km
 */

import { templateItem, PENALTY } from "./templateSchema.js";

// ─────────────────────────────────────────────
// DISTANCE BANDS
// ─────────────────────────────────────────────

export const VMM_DISTANCE_BANDS = [
  { key: "100m", minKm: 140, label: "100 Miles" },
  { key: "100k", minKm: 80,  label: "100KM" },
  { key: "70k",  minKm: 60,  label: "70KM" },
  { key: "42k",  minKm: 35,  label: "42KM" },
  { key: "21k",  minKm: 15,  label: "21KM" },
];

// ─────────────────────────────────────────────
// SHARED MANDATORY ITEMS (all VMM distances)
// ─────────────────────────────────────────────

const SHARED = [
  templateItem({
    id: "race_bib",
    label: "Race bib",
    labelVi: "Số chạy chính chủ",
    category: "mandatory",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Your own race bib — not transferable",
    noteVi: "Số chạy chính chủ — không được chuyển nhượng",
  }),
  templateItem({
    id: "race_vest",
    label: "Race pack / vest",
    labelVi: "Balo / Vest nước chạy bộ",
    category: "mandatory",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Not belt/shorts — must be vest or backpack",
    noteVi: "Không phải đai chạy bộ hay quần có túi",
  }),
  templateItem({
    id: "hydration_capacity",
    label: "1.0L liquid capacity minimum",
    labelVi: "Túi / bình đủ khả năng mang 1 lít nước",
    category: "hydration",
    quantity: 1000,
    unit: "ml",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Minimum 1L carry capacity",
    noteVi: "Tối thiểu 1 lít khả năng mang theo",
  }),
  templateItem({
    id: "headlamp",
    label: "Headlamp (sufficiently bright)",
    labelVi: "Đèn đầu đủ sáng",
    category: "mandatory",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Must be sufficiently bright for night running",
    noteVi: "Phải đủ sáng để chạy ban đêm",
  }),
  templateItem({
    id: "headlamp_batteries",
    label: "Spare batteries for headlamp",
    labelVi: "Pin dự phòng cho đèn đầu",
    category: "mandatory",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Rechargeable headlamps exempt if fully charged",
    noteVi: "Đèn sạc được miễn nếu pin đầy",
  }),
  templateItem({
    id: "backup_headlamp",
    label: "Second backup headlamp",
    labelVi: "Đèn đầu dự phòng",
    category: "mandatory",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Separate from primary headlamp",
    noteVi: "Tách biệt với đèn đầu chính",
  }),
  templateItem({
    id: "rain_jacket",
    label: "Waterproof jacket with hood",
    labelVi: "Áo khoác không thấm nước, có mũ trùm đầu",
    category: "clothing",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Sufficient to keep dry in heavy rain — not windproof-only, not cheap poncho",
    noteVi: "Đủ tốt để giữ khô khi mưa lớn — không phải áo gió thông thường",
  }),
  templateItem({
    id: "warm_layer",
    label: "Additional top layer (long sleeve)",
    labelVi: "Áo dài tay dự phòng",
    category: "clothing",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Total top layers = 3: running top + long sleeve warm + jacket",
    noteVi: "3 lớp áo phần thân trên: áo chạy + áo dài tay giữ ấm + áo khoác",
  }),
  templateItem({
    id: "phone",
    label: "Mobile phone (charged for full event)",
    labelVi: "Điện thoại di động (đủ pin cho toàn bộ quá trình chạy)",
    category: "mandatory",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Must be on local network. Power bank strongly recommended",
    noteVi: "Phải có sóng mạng nội địa. Khuyến nghị mang sạc dự phòng",
  }),
  templateItem({
    id: "emergency_blanket",
    label: "Emergency blanket",
    labelVi: "Chăn bạc",
    category: "safety",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Thermal emergency blanket — not decorative foil",
    noteVi: "Chăn cứu thương giữ nhiệt",
  }),
  templateItem({
    id: "food_mandatory",
    label: "Food (200 kcal/hr mandatory)",
    labelVi: "Dinh dưỡng (200 kcal/giờ bắt buộc)",
    category: "mandatory",
    quantity: 200,
    unit: "kcal/hr",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Race org checks food at kit check — must have 200 kcal per remaining race hour",
    noteVi: "BTC kiểm tra dinh dưỡng — cần 200 kcal cho mỗi giờ còn lại trên đường đua",
  }),
  templateItem({
    id: "hat_buff",
    label: "Hat / Buff",
    labelVi: "Mũ / Khăn ống đa năng",
    category: "clothing",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Hat or multifunctional buff/neck gaiter",
    noteVi: "Mũ hoặc khăn ống đa năng",
  }),
  templateItem({
    id: "whistle",
    label: "Whistle",
    labelVi: "Còi",
    category: "safety",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "6 blasts = distress signal. Attach to vest for easy access",
    noteVi: "6 hồi còi = tín hiệu cần cứu trợ. Gắn vào vest để dễ lấy",
  }),
  templateItem({
    id: "first_aid",
    label: "Basic first aid kit",
    labelVi: "Bộ sơ cứu y tế cơ bản",
    category: "safety",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Bandages, blister patches, antiseptic wipes, gauze",
    noteVi: "Băng gạc, miếng dán vết thương, khăn sát khuẩn",
  }),
];

// ─────────────────────────────────────────────
// RECOMMENDED ITEMS (VMM — all distances)
// ─────────────────────────────────────────────

const RECOMMENDED = [
  templateItem({
    id: "long_trousers",
    label: "Long trousers / leggings",
    labelVi: "Quần dài / quần legging",
    category: "clothing",
    priority: "high",
    penalty: PENALTY.NONE,
    note: "Recommended for cold night sections",
    noteVi: "Khuyến nghị cho các đoạn đêm lạnh",
  }),
  templateItem({
    id: "gloves",
    label: "Gloves",
    labelVi: "Găng tay",
    category: "clothing",
    priority: "high",
    penalty: PENALTY.NONE,
    note: "Summit and night sections",
    noteVi: "Các đoạn đỉnh cao và ban đêm",
  }),
  templateItem({
    id: "sunblock",
    label: "Sunblock",
    labelVi: "Kem chống nắng",
    category: "optional",
    priority: "medium",
    penalty: PENALTY.NONE,
    note: "SPF 50+ recommended for exposed sections",
    noteVi: "SPF 50+ cho các đoạn trống trải",
  }),
  templateItem({
    id: "sunglasses",
    label: "Sunglasses",
    labelVi: "Kính râm",
    category: "optional",
    priority: "medium",
    penalty: PENALTY.NONE,
  }),
  templateItem({
    id: "gps_watch",
    label: "GPS watch with GPX track loaded",
    labelVi: "Đồng hồ GPS có tải GPX đường chạy",
    category: "navigation",
    priority: "high",
    penalty: PENALTY.NONE,
    note: "Load GPX before race. UltraTrac mode for battery savings",
    noteVi: "Tải GPX trước race. UltraTrac mode để tiết kiệm pin",
  }),
  templateItem({
    id: "trail_poles",
    label: "Poles",
    labelVi: "Gậy chạy trail",
    category: "optional",
    priority: "medium",
    penalty: PENALTY.NONE,
    note: "Foldable/collapsible only — check race rules",
    noteVi: "Chỉ loại gập được — kiểm tra quy định race",
  }),
  templateItem({
    id: "cash",
    label: "Cash",
    labelVi: "Tiền mặt",
    category: "optional",
    priority: "medium",
    penalty: PENALTY.NONE,
    note: "For emergency purchase at CPs or villages",
    noteVi: "Mua đồ khẩn cấp tại CP hoặc bản làng",
  }),
  templateItem({
    id: "chafe_cream",
    label: "Anti-chafing cream",
    labelVi: "Kem chống trầy xước da",
    category: "recovery",
    priority: "high",
    penalty: PENALTY.NONE,
    note: "Body Glide / Vaseline — apply before start",
    noteVi: "Body Glide / Vaseline — bôi trước khi xuất phát",
  }),
  templateItem({
    id: "blister_kit",
    label: "Tape / blister plasters",
    labelVi: "Băng dán cơ thể thao / băng dán cá nhân chống phồng rộp",
    category: "footwear",
    priority: "high",
    penalty: PENALTY.NONE,
    note: "Compeed, Leukotape, Kinesio tape",
    noteVi: "Compeed, Leukotape, băng thể thao",
  }),
  templateItem({
    id: "power_bank",
    label: "Battery pack to charge phone",
    labelVi: "Sạc dự phòng cho điện thoại",
    category: "mandatory",
    priority: "high",
    penalty: PENALTY.NONE,
    note: "Min 5,000mAh. Essential for 100M — phone must last full event",
    noteVi: "Tối thiểu 5,000mAh. Thiết yếu cho 100M — điện thoại phải đủ pin suốt race",
  }),
  templateItem({
    id: "extra_water",
    label: "Extra 1 litre of water",
    labelVi: "Một lít nước dự phòng",
    category: "hydration",
    quantity: 1000,
    unit: "ml",
    priority: "high",
    penalty: PENALTY.NONE,
    note: "Additional carry beyond minimum 1L requirement",
    noteVi: "Ngoài 1 lít tối thiểu bắt buộc",
  }),
];

// ─────────────────────────────────────────────
// VMM TEMPLATE EXPORT
// ─────────────────────────────────────────────

export const VMM_TEMPLATE = {
  org: "vmm",
  orgName: "Vietnam Mountain Marathon",
  orgNameVi: "Vietnam Mountain Marathon",
  website: "https://vietnammountainmarathon.com",
  kcalPerHourRequired: 200,

  distanceBands: VMM_DISTANCE_BANDS,

  // All distances share same mandatory list for VMM 100M/100K
  // (VMM doesn't publish separate lists per distance in this edition)
  distances: {
    "100m": {
      label: "100 Miles",
      hydrationMinMl: 1000,
      mandatoryItems: SHARED,
      recommendedItems: RECOMMENDED,
      notes: [
        "200 kcal per remaining race hour required at kit checks",
        "3 top layers required: running top + long sleeve + waterproof jacket",
        "Rechargeable headlamps exempt from spare battery rule if fully charged",
      ],
      notesVi: [
        "200 kcal cho mỗi giờ còn lại trên đường đua được kiểm tra tại kit check",
        "3 lớp áo phần thân trên: áo chạy + áo dài tay giữ ấm + áo khoác chống thấm",
        "Đèn sạc được miễn quy định pin dự phòng nếu pin đầy",
      ],
    },
    "100k": {
      label: "100KM",
      hydrationMinMl: 1000,
      mandatoryItems: SHARED,
      recommendedItems: RECOMMENDED,
      notes: [
        "200 kcal per remaining race hour required at kit checks",
        "3 top layers required: running top + long sleeve + waterproof jacket",
      ],
      notesVi: [
        "200 kcal cho mỗi giờ còn lại tại kit check",
        "3 lớp áo phần thân trên bắt buộc",
      ],
    },
    "70k": {
      label: "70KM",
      hydrationMinMl: 1000,
      mandatoryItems: SHARED,
      recommendedItems: RECOMMENDED,
      notes: [],
      notesVi: [],
    },
    "42k": {
      label: "42KM",
      hydrationMinMl: 1000,
      mandatoryItems: SHARED,
      recommendedItems: RECOMMENDED,
      notes: [],
      notesVi: [],
    },
    "21k": {
      label: "21KM",
      hydrationMinMl: 1000,
      mandatoryItems: SHARED,
      recommendedItems: RECOMMENDED,
      notes: [],
      notesVi: [],
    },
  },
};
