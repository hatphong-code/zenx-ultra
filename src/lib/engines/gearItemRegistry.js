/**
 * ZenX Ultra — Gear Item Registry
 * Version: v2.0 (D3-S1)
 * 
 * Source of truth cho tất cả gear items.
 * JS file, không phải Firestore — stable vocabulary, referenced by itemId.
 * 
 * Categories:
 *   safety      — mandatory safety items (bị DSQ nếu thiếu)
 *   navigation  — GPS, map, compass
 *   clothing    — apparel, footwear
 *   hydration   — vest, bottles, bladder
 *   nutrition   — food, gels, supplements
 *   medical     — first aid, emergency
 *   gear        — poles, headlamp, general equipment
 *   accessory   — optional comfort items
 * 
 * penaltyType:
 *   "dsq"  — Disqualified nếu không có
 *   "time" — Time penalty
 *   null   — Recommended only
 * 
 * checklistPriority:
 *   "critical" — Phải có, safety-related
 *   "high"     — Quan trọng, ảnh hưởng race
 *   "normal"   — Recommended
 */

export const GEAR_ITEMS = {

  // ─── SAFETY ───────────────────────────────────────────────────────────────

  emergency_blanket: {
    id: "emergency_blanket",
    name: "Emergency Blanket / Bivouac Bag",
    nameVi: "Chăn cứu hộ / Túi bivouac",
    category: "safety",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 85,
    isConsumable: false,
    notes: "Minimum size 140×200cm for bivouac bag. Emergency blanket accepted for shorter distances.",
    products: [],
  },

  whistle: {
    id: "whistle",
    name: "Whistle",
    nameVi: "Còi cứu hộ",
    category: "safety",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 12,
    isConsumable: false,
    notes: "Must be audible, attached to pack or vest.",
    products: [],
  },

  headlamp: {
    id: "headlamp",
    name: "Headlamp (primary)",
    nameVi: "Đèn đầu (chính)",
    category: "gear",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 120,
    isConsumable: false,
    notes: "Minimum 200 lumens recommended for technical night terrain.",
    products: [],
  },

  headlamp_backup: {
    id: "headlamp_backup",
    name: "Headlamp (backup)",
    nameVi: "Đèn đầu (dự phòng)",
    category: "gear",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 60,
    isConsumable: false,
    notes: "Required for races with significant night sections.",
    products: [],
  },

  first_aid_kit: {
    id: "first_aid_kit",
    name: "First Aid Kit",
    nameVi: "Túi sơ cứu",
    category: "medical",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 150,
    isConsumable: false,
    notes: "Minimum: bandage, antiseptic, blister treatment, pain relief.",
    products: [],
  },

  elastic_bandage: {
    id: "elastic_bandage",
    name: "Elastic Bandage (minimum 100cm²)",
    nameVi: "Băng thun co giãn (tối thiểu 100cm²)",
    category: "medical",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 40,
    isConsumable: false,
    notes: "Many races specify minimum area; check race book.",
    products: [],
  },

  rain_jacket: {
    id: "rain_jacket",
    name: "Waterproof Rain Jacket",
    nameVi: "Áo mưa chống nước",
    category: "clothing",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 300,
    isConsumable: false,
    notes: "Must be fully waterproof (not just water-resistant). Seams sealed.",
    products: [],
  },

  rain_pants: {
    id: "rain_pants",
    name: "Waterproof Pants",
    nameVi: "Quần mưa chống nước",
    category: "clothing",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 200,
    isConsumable: false,
    notes: "Required for races at high altitude or cold weather conditions.",
    products: [],
  },

  warm_layer: {
    id: "warm_layer",
    name: "Warm Layer (fleece/insulated jacket)",
    nameVi: "Áo giữ nhiệt (fleece/bông)",
    category: "clothing",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 250,
    isConsumable: false,
    notes: "Must be non-cotton. Fleece or synthetic insulation.",
    products: [],
  },

  phone_charged: {
    id: "phone_charged",
    name: "Mobile Phone (charged, with emergency numbers)",
    nameVi: "Điện thoại di động (đã sạc, có số khẩn cấp)",
    category: "safety",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 200,
    isConsumable: false,
    notes: "Must have race director and sweep runner numbers saved.",
    products: [],
  },

  id_document: {
    id: "id_document",
    name: "ID / Passport",
    nameVi: "CMND / Hộ chiếu",
    category: "safety",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 20,
    isConsumable: false,
    notes: "Required for border-crossing races (e.g. Chiang Dao). Check race specifics.",
    products: [],
  },

  // ─── NAVIGATION ───────────────────────────────────────────────────────────

  gps_watch: {
    id: "gps_watch",
    name: "GPS Watch / Device",
    nameVi: "Đồng hồ GPS",
    category: "navigation",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 80,
    isConsumable: false,
    notes: "Load race GPX track before start. Verify full battery.",
    products: [],
  },

  // ─── HYDRATION ────────────────────────────────────────────────────────────

  hydration_vest: {
    id: "hydration_vest",
    name: "Hydration Vest / Pack",
    nameVi: "Vest / Ba lô chạy trail",
    category: "hydration",
    defaultPenalty: null,
    checklistPriority: "critical",
    weightG: 300,
    isConsumable: false,
    notes: "Minimum 1.5L capacity recommended for 50K+. 2L+ for 100K+.",
    products: [],
  },

  water_bottle: {
    id: "water_bottle",
    name: "Reusable Water Bottle / Soft Flask",
    nameVi: "Bình nước tái sử dụng / Soft flask",
    category: "hydration",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 80,
    isConsumable: false,
    notes: "Many races ban single-use plastic. Soft flasks preferred.",
    products: [],
  },

  water_purification: {
    id: "water_purification",
    name: "Water Purification Tablet / Filter",
    nameVi: "Viên lọc nước / Bộ lọc nước",
    category: "hydration",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 30,
    isConsumable: true,
    notes: "Recommended for technical mountain races with natural water sources.",
    products: [],
  },

  reusable_cup: {
    id: "reusable_cup",
    name: "Reusable Cup",
    nameVi: "Cốc tái sử dụng",
    category: "hydration",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 20,
    isConsumable: false,
    notes: "Required for zero-waste races. Minimum 150ml.",
    products: [],
  },

  // ─── NUTRITION ────────────────────────────────────────────────────────────

  energy_gel: {
    id: "energy_gel",
    name: "Energy Gels",
    nameVi: "Gel năng lượng",
    category: "nutrition",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 32,
    isConsumable: true,
    notes: "Typically 1 gel per 45–60 min of running. Stock minimum 50% of expected race duration.",
    products: [],
  },

  real_food: {
    id: "real_food",
    name: "Real Food (rice balls, sandwiches, bars)",
    nameVi: "Đồ ăn thật (cơm nắm, bánh mì, thanh năng lượng)",
    category: "nutrition",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 200,
    isConsumable: true,
    notes: "Critical for ultra distances. Gut tolerates solid food better than gels over 8+ hours.",
    products: [],
  },

  electrolytes: {
    id: "electrolytes",
    name: "Electrolyte Tablets / Powder",
    nameVi: "Viên / bột điện giải",
    category: "nutrition",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 50,
    isConsumable: true,
    notes: "Sodium replacement critical in humid tropical conditions.",
    products: [],
  },

  caffeine: {
    id: "caffeine",
    name: "Caffeine (gels / tablets)",
    nameVi: "Cafeine (gel / viên)",
    category: "nutrition",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 20,
    isConsumable: true,
    notes: "Reserve for night sections or low-energy moments. Avoid if gut-sensitive.",
    products: [],
  },

  anti_nausea: {
    id: "anti_nausea",
    name: "Anti-Nausea Medication",
    nameVi: "Thuốc chống buồn nôn",
    category: "medical",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 10,
    isConsumable: true,
    notes: "Domperidone or ginger-based. Critical for multi-day / 100M+ races.",
    products: [],
  },

  // ─── GEAR ─────────────────────────────────────────────────────────────────

  trail_poles: {
    id: "trail_poles",
    name: "Trail Running Poles",
    nameVi: "Cây gậy trail",
    category: "gear",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 400,
    isConsumable: false,
    notes: "Critical for D+ > 3000m. Verify grips and tips before race.",
    products: [],
  },

  trekking_poles_full: {
    id: "trekking_poles_full",
    name: "Trekking Poles (full size)",
    nameVi: "Gậy trekking (cỡ lớn)",
    category: "gear",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 600,
    isConsumable: false,
    notes: "For very technical ultra distances with heavy pack.",
    products: [],
  },

  drop_bag: {
    id: "drop_bag",
    name: "Drop Bag",
    nameVi: "Túi drop bag",
    category: "gear",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 200,
    isConsumable: false,
    notes: "Label clearly with bib number and destination CP. Check race drop bag policy.",
    products: [],
  },

  trekking_shoes: {
    id: "trekking_shoes",
    name: "Trail Running Shoes",
    nameVi: "Giày trail running",
    category: "clothing",
    defaultPenalty: null,
    checklistPriority: "critical",
    weightG: 600,
    isConsumable: false,
    notes: "Verify tread condition. Break in fully before race. Terrain-appropriate outsole.",
    products: [],
  },

  gaiters: {
    id: "gaiters",
    name: "Gaiters",
    nameVi: "Ghệt chân",
    category: "clothing",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 60,
    isConsumable: false,
    notes: "Recommended for dusty / muddy / technical terrain.",
    products: [],
  },

  gloves: {
    id: "gloves",
    name: "Gloves",
    nameVi: "Găng tay",
    category: "clothing",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 80,
    isConsumable: false,
    notes: "Required for high altitude races (>2500m at night). Lightweight running gloves sufficient.",
    products: [],
  },

  buff: {
    id: "buff",
    name: "Buff / Neck Gaiter",
    nameVi: "Khăn đa năng / Buff",
    category: "clothing",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 30,
    isConsumable: false,
    notes: "UV protection in daytime, warmth at night/altitude.",
    products: [],
  },

  blister_kit: {
    id: "blister_kit",
    name: "Blister Prevention Kit",
    nameVi: "Bộ phòng tránh phồng rộp",
    category: "medical",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 50,
    isConsumable: true,
    notes: "Leukotape, Body Glide, needle + thread, moleskin pads.",
    products: [],
  },

  muscle_rub: {
    id: "muscle_rub",
    name: "Muscle Rub / Liniment",
    nameVi: "Dầu/Gel xoa bóp cơ bắp",
    category: "medical",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 60,
    isConsumable: true,
    notes: "Deep Heat, Tiger Balm, or equivalent. For drop bag at long races.",
    products: [],
  },

  trekking_poles_repair: {
    id: "trekking_poles_repair",
    name: "Poles Repair Kit / Spare Tips",
    nameVi: "Bộ sửa gậy / đầu gậy dự phòng",
    category: "gear",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 30,
    isConsumable: false,
    notes: "Rubber tips for urban/roads sections if applicable.",
    products: [],
  },

  powerbank: {
    id: "powerbank",
    name: "Powerbank",
    nameVi: "Pin sạc dự phòng",
    category: "gear",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 200,
    isConsumable: false,
    notes: "Minimum 10,000mAh for 24h+ races. Verify GPS watch charging cable compatible.",
    products: [],
  },

  cash: {
    id: "cash",
    name: "Cash (local currency)",
    nameVi: "Tiền mặt (nội địa)",
    category: "accessory",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 20,
    isConsumable: false,
    notes: "For emergency taxi, food, or gear replacement near checkpoints.",
    products: [],
  },

  sunscreen: {
    id: "sunscreen",
    name: "Sunscreen SPF50+",
    nameVi: "Kem chống nắng SPF50+",
    category: "accessory",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 50,
    isConsumable: true,
    notes: "Essential for daytime sections in tropical and high-altitude races.",
    products: [],
  },

  anti_chafe: {
    id: "anti_chafe",
    name: "Anti-Chafe Cream",
    nameVi: "Kem chống cọ xát",
    category: "accessory",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 40,
    isConsumable: true,
    notes: "Apply before and reapply at checkpoints for races 50K+.",
    products: [],
  },

  trekking_socks: {
    id: "trekking_socks",
    name: "Technical Running Socks (extra pairs)",
    nameVi: "Tất chạy trail (bộ dự phòng)",
    category: "clothing",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 80,
    isConsumable: false,
    notes: "Injinji or merino wool recommended. Change at drop bag for multi-day races.",
    products: [],
  },

};

/**
 * Helper: Get gear item by ID
 */
export function getGearItem(id) {
  return GEAR_ITEMS[id] || null;
}

/**
 * Helper: Get all gear items in a category
 */
export function getGearByCategory(category) {
  return Object.values(GEAR_ITEMS).filter(item => item.category === category);
}

/**
 * Helper: Get all critical/mandatory gear
 */
export function getCriticalGear() {
  return Object.values(GEAR_ITEMS).filter(
    item => item.defaultPenalty === "dsq" || item.checklistPriority === "critical"
  );
}

/**
 * Helper: Validate mandatory gear list from race doc
 * Returns { valid: bool, unknownIds: [] }
 */
export function validateMandatoryGear(mandatoryGearList) {
  const unknownIds = mandatoryGearList
    .map(g => (typeof g === "string" ? g : g.itemId))
    .filter(id => !GEAR_ITEMS[id]);
  return { valid: unknownIds.length === 0, unknownIds };
}

export default GEAR_ITEMS;
