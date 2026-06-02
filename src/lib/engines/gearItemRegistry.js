/**
 * ZenX Ultra — Gear Item Registry
 * Version: v4.0 (D3 — 2-Source Architecture + Weather Condition)
 *
 * Source of truth cho tất cả gear items.
 * JS file, không phải Firestore — stable vocabulary, referenced by itemId.
 * Seeded to Firestore gearItems collection via AdminSeedTab.
 *
 * v3.0 changes:
 *   - 12 new items added from UTMB/MY Ultra/Kosciuszko/Chiang Dao analysis
 *   - emergency_blanket: fixed (foil only, NOT bivy sack)
 *   - survival_blanket: NEW — bivy sack ≥1.4×2m (100K+ races)
 *   - running_pack: NEW — mandatory carry pack with timing chip
 *   - water_container: NEW — sealed ≥1L (≠ soft flask)
 *   - food_reserve: NEW — 800kcal mandatory carry
 *   - reflective_vest, compass, ziplock_bag, spoon_bowl, dry_sack: NEW
 *   - beanie, warm_gloves: NEW (split from generic gloves)
 *   - sunglasses: NEW
 *   - water_bottle: renamed/clarified (soft flask only)
 *   - phone_charged: updated with LiveTrail note
 *   - gloves: clarified as lightweight only
 * Total: 48 items (was 36)
 *
 * v4.0 changes:
 *   - condition: "weather_hot"/"weather_cold" → unified "weather"
 *   - 10 new items: long_leg_trousers, warm_layer_2nd, warm_layer_3rd,
 *     spare_warm_clothing, saharan_cap, neck_gaiter_extra, cap_running,
 *     protective_eyewear, knife_scissors, repair_kit
 * Total: 58 items (was 48)
 */

export const GEAR_ITEMS = {

  // ─── SAFETY ───────────────────────────────────────────────────────────────

  emergency_blanket: {
    id: "emergency_blanket",
    nameEn: "Emergency Foil Blanket",
    nameVi: "Chăn cứu hộ phản nhiệt",
    category: "safety",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 50,
    isConsumable: false,
    notes: "Lightweight foil blanket for shorter races (≤50K). For 100K+ races, use survival_blanket (bivy sack) instead — Kosciuszko explicitly states 'NOT an emergency blanket'.",
    products: [],
  },

  survival_blanket: {
    id: "survival_blanket",
    nameEn: "Survival Blanket / Bivy Sack",
    nameVi: "Túi sinh tồn / Bivy sack",
    category: "safety",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 150,
    isConsumable: false,
    notes: "Minimum 1.4×2m (Chiang Dao), 1.6×2m (UTMB). Must be a bivy sack or equivalent — NOT a foil emergency blanket (Kosciuszko explicitly excludes foil blankets). Reusable, windproof.",
    products: [],
  },

  reflective_vest: {
    id: "reflective_vest",
    nameEn: "Reflective Vest / Safety Band",
    nameVi: "Áo phản quang / Băng phản quang",
    category: "safety",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 80,
    isConsumable: false,
    notes: "High-visibility vest or reflective band ≥2 inches. Required for night sections on road crossings. Kosciuszko and Chiang Dao mandatory.",
    products: [],
  },

  race_bib: {
    id: "race_bib",
    nameEn: "Race Bib",
    nameVi: "Số chạy",
    category: "safety",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 10,
    isConsumable: false,
    notes: "Official race bib assigned by the organizer. Must be visible and carried/worn according to race rules.",
    products: [],
  },

  whistle: {
    id: "whistle",
    nameEn: "Whistle",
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
    nameEn: "Headlamp (primary)",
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
    nameEn: "Headlamp (backup)",
    nameVi: "Đèn đầu (dự phòng)",
    category: "gear",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 60,
    isConsumable: false,
    notes: "Required for races with significant night sections.",
    products: [],
  },

  headlamp_battery: {
    id: "headlamp_battery",
    nameEn: "Spare Batteries for Headlamp",
    nameVi: "Pin dự phòng cho đèn đầu",
    category: "gear",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 50,
    isConsumable: true,
    notes: "Spare batteries or compatible battery pack for the primary headlamp. Some races exempt rechargeable headlamps.",
    products: [],
  },

  first_aid_kit: {
    id: "first_aid_kit",
    nameEn: "First Aid Kit",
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
    nameEn: "Elastic Bandage (minimum 100cm²)",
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
    nameEn: "Waterproof Rain Jacket",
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
    nameEn: "Waterproof Pants",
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
    nameEn: "Warm Layer (fleece/insulated jacket)",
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
    nameEn: "Mobile Phone (charged, with emergency numbers)",
    nameVi: "Điện thoại di động (đã sạc, có số khẩn cấp)",
    category: "safety",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 200,
    isConsumable: false,
    notes: "UTMB series: LiveTrail app installed + activated, international roaming on, airplane mode forbidden. Save race director and emergency numbers. Start with full charge.",
    products: [],
  },

  id_document: {
    id: "id_document",
    nameEn: "ID / Passport",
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

  compass: {
    id: "compass",
    nameEn: "Compass",
    nameVi: "La bàn",
    category: "navigation",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 25,
    isConsumable: false,
    notes: "Required for MY Ultra 50K and 100K. Basic baseplate compass sufficient. GPS watch does not replace compass.",
    products: [],
  },

  gps_watch: {
    id: "gps_watch",
    nameEn: "GPS Watch / Device",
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

  running_pack: {
    id: "running_pack",
    nameEn: "Running Pack / Hydration Vest",
    nameVi: "Ba lô chạy trail / Hydration vest",
    category: "gear",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 350,
    isConsumable: false,
    notes: "Must have attachment point for timing chip. Required to carry all mandatory gear throughout the race. Minimum 6L for 50K, 12L+ recommended for 100K+.",
    products: [],
  },

  water_container: {
    id: "water_container",
    nameEn: "Sealed Water Container ≥1L",
    nameVi: "Bình nước kín ≥1L",
    category: "hydration",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 100,
    isConsumable: false,
    notes: "Must be sealed and resealable, designed for hydration. Plastic bags and ziplock bags are prohibited (UTMB, MY Ultra). Minimum 1L for 50K+, 2L for Kosciuszko Miler.",
    products: [],
  },

  hydration_vest: {
    id: "hydration_vest",
    nameEn: "Hydration Vest / Pack",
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
    nameEn: "Soft Flask / Running Bottle",
    nameVi: "Soft flask / Bình chạy trail",
    category: "hydration",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 80,
    isConsumable: false,
    notes: "Soft flask for hydration vest front pockets. Not the same as water_container (sealed mandatory carry). 500ml each, 2 recommended.",
    products: [],
  },

  water_purification: {
    id: "water_purification",
    nameEn: "Water Purification Tablet / Filter",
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
    nameEn: "Reusable Cup",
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

  food_reserve: {
    id: "food_reserve",
    nameEn: "Food Reserve (minimum 800kcal)",
    nameVi: "Lương thực dự phòng (tối thiểu 800kcal)",
    category: "nutrition",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 200,
    isConsumable: true,
    notes: "UTMB recommendation: 2 gels + 2 power bars = ~800kcal. Must be carried at all times, separate from race fueling. Checked at mandatory gear checks.",
    products: [],
  },

  energy_gel: {
    id: "energy_gel",
    nameEn: "Energy Gels",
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
    nameEn: "Real Food (rice balls, sandwiches, bars)",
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
    nameEn: "Electrolyte Tablets / Powder",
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
    nameEn: "Caffeine (gels / tablets)",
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
    nameEn: "Anti-Nausea Medication",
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
    nameEn: "Trail Running Poles",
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
    nameEn: "Trekking Poles (full size)",
    nameVi: "Gậy trekking (cỡ lớn)",
    category: "gear",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 600,
    isConsumable: false,
    notes: "For very technical ultra distances with heavy pack.",
    products: [],
  },

  dry_sack: {
    id: "dry_sack",
    nameEn: "Lightweight Dry Sack",
    nameVi: "Túi chống nước nhẹ",
    category: "gear",
    defaultPenalty: "dsq",
    checklistPriority: "high",
    weightG: 40,
    isConsumable: false,
    notes: "Waterproof dry bag for protecting electronics and clothing layers. Kosciuszko mandatory for Miler/100.",
    products: [],
  },

  spoon_bowl: {
    id: "spoon_bowl",
    nameEn: "Spoon + Bowl / Reusable Bowl",
    nameVi: "Muỗng + Tô / Tô tái sử dụng",
    category: "gear",
    defaultPenalty: "dsq",
    checklistPriority: "high",
    weightG: 60,
    isConsumable: false,
    notes: "Required for races with hot meals at checkpoints. MY Ultra and Chiang Dao 160. A minimum drinking cup is accepted as a bowl substitute.",
    products: [],
  },

  ziplock_bag: {
    id: "ziplock_bag",
    nameEn: "Ziplock Bag (personal trash)",
    nameVi: "Túi ziplock (đựng rác cá nhân)",
    category: "accessory",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 10,
    isConsumable: false,
    notes: "Required for eco-zero-waste races (MY Ultra). Carry all personal waste including gel wrappers until next checkpoint bin.",
    products: [],
  },

  drop_bag: {
    id: "drop_bag",
    nameEn: "Drop Bag",
    nameVi: "Túi drop bag",
    category: "gear",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 200,
    isConsumable: false,
    notes: "Label clearly with bib number and destination CP. Check race drop bag policy.",
    products: [],
  },

  beanie: {
    id: "beanie",
    nameEn: "Beanie / Balaclava",
    nameVi: "Mũ len / Balaclava",
    category: "clothing",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 60,
    isConsumable: false,
    notes: "Warm head cover for cold/night sections. UTMB weather-conditional mandatory. Kosciuszko: beanie balaclava or head sock (Buff) accepted.",
    products: [],
  },

  warm_gloves: {
    id: "warm_gloves",
    nameEn: "Warm Waterproof Gloves",
    nameVi: "Găng tay ấm chống nước",
    category: "clothing",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 120,
    isConsumable: false,
    notes: "Full-finger, windproof/waterproof. UTMB weather-conditional. Kosciuszko: polypropylene/wool thermal gloves. MY Ultra: mandatory for 50K+. Different from lightweight running gloves.",
    products: [],
  },

  long_leg_trousers: {
    id: "long_leg_trousers",
    nameEn: "Long-Leg Trousers / Race Leggings",
    nameVi: "Quần dài / Tights chạy trail",
    category: "clothing",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 180,
    isConsumable: false,
    notes: "Long-legged trousers or race leggings OR a combination of leggings and socks covering the legs completely. Tights do not replace waterproof trousers. UTMB Miler/100K mandatory. MUT Miler/100K mandatory.",
    products: [],
  },

  warm_layer_2nd: {
    id: "warm_layer_2nd",
    nameEn: "Additional Warm Second Layer (≥180g)",
    nameVi: "Lớp ấm thứ hai (≥180g)",
    category: "clothing",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 200,
    isConsumable: false,
    notes: "Warm second layer top with long sleeves (excluding cotton) weighing ≥180g. OR: combo of long-sleeved undergarment ≥110g + windproof jacket with DWR protection. Windproof jacket does NOT replace mandatory waterproof jacket. UTMB weather-conditional.",
    products: [],
  },

  warm_layer_3rd: {
    id: "warm_layer_3rd",
    nameEn: "Third Warm Layer (Softshell / Down / Fleece)",
    nameVi: "Lớp ấm thứ ba (softshell / áo phao / fleece)",
    category: "clothing",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 300,
    isConsumable: false,
    notes: "Third warm layer e.g. softshell jacket, down jacket, or thick fleece. UTMB weather-conditional. MUT Miler/100K weather-conditional. Distinct from warm_layer_2nd.",
    products: [],
  },

  spare_warm_clothing: {
    id: "spare_warm_clothing",
    nameEn: "Spare Warm Clothing",
    nameVi: "Quần áo ấm dự phòng",
    category: "clothing",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 250,
    isConsumable: false,
    notes: "Spare warm clothing for emergency use or clothing change at checkpoints. UTMB Miler weather-conditional. MUT Miler weather-conditional.",
    products: [],
  },

  saharan_cap: {
    id: "saharan_cap",
    nameEn: "Saharan Cap / Full Head & Neck Cover",
    nameVi: "Mũ Saharan / Che đầu và gáy",
    category: "clothing",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 60,
    isConsumable: false,
    notes: "Saharan cap or any combination which completely covers the head and nape of the neck. Hot weather mandatory for UTMB series and MUT. Different from standard running cap (cap_running).",
    products: [],
  },

  neck_gaiter_extra: {
    id: "neck_gaiter_extra",
    nameEn: "Extra Neck Gaiter / Buff (Additional)",
    nameVi: "Buff / Khăn cổ thêm (ngoài bộ cơ bản)",
    category: "clothing",
    defaultPenalty: "dsq",
    checklistPriority: "high",
    weightG: 40,
    isConsumable: false,
    notes: "Additional multifunctional neck gaiter IN ADDITION to the one already in the basic mandatory kit. UTMB weather-conditional item 8. Not a replacement for the basic kit buff.",
    products: [],
  },

  cap_running: {
    id: "cap_running",
    nameEn: "Running Cap / Bandana / Buff (Sun Protection)",
    nameVi: "Mũ chạy / Bandana / Buff (chống nắng)",
    category: "clothing",
    defaultPenalty: "dsq",
    checklistPriority: "critical",
    weightG: 60,
    isConsumable: false,
    notes: "Cap or bandana or Buff multifunctional neck gear designed to protect the head from the sun. Standard mandatory item across most trail races. Different from beanie (cold) and saharan_cap (full head+nape cover).",
    products: [],
  },

  trekking_shoes: {
    id: "trekking_shoes",
    nameEn: "Trail Running Shoes",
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
    nameEn: "Gaiters",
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
    nameEn: "Running Gloves (lightweight)",
    nameVi: "Găng tay chạy (nhẹ)",
    category: "clothing",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 60,
    isConsumable: false,
    notes: "Lightweight running gloves for mild cold. For mandatory warm/waterproof gloves (UTMB, Kosci, MY Ultra), use warm_gloves instead.",
    products: [],
  },

  buff: {
    id: "buff",
    nameEn: "Buff / Neck Gaiter",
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
    nameEn: "Blister Prevention Kit",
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
    nameEn: "Muscle Rub / Liniment",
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
    nameEn: "Poles Repair Kit / Spare Tips",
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
    nameEn: "Powerbank",
    nameVi: "Pin sạc dự phòng",
    category: "gear",
    defaultPenalty: null,
    checklistPriority: "high",
    weightG: 200,
    isConsumable: false,
    notes: "Minimum 10,000mAh for 24h+ races. Verify GPS watch charging cable compatible.",
    products: [],
  },

  sunglasses: {
    id: "sunglasses",
    nameEn: "Sunglasses",
    nameVi: "Kính râm",
    category: "accessory",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 30,
    isConsumable: false,
    notes: "Kosciuszko additional list (weather-activated). Photo-chromatic lenses suitable for both sun and bad weather. MY Ultra: recommended for all distances.",
    products: [],
  },

  protective_eyewear: {
    id: "protective_eyewear",
    nameEn: "Protective Eyewear (Bad Weather / Cold)",
    nameVi: "Kính bảo hộ (thời tiết xấu / lạnh)",
    category: "accessory",
    defaultPenalty: "dsq",
    checklistPriority: "high",
    weightG: 30,
    isConsumable: false,
    notes: "Protective eyewear for bad weather. Photo-chromatic lenses acceptable for both sun and bad weather. UTMB Additional List item 5 — distinct from sunglasses (item 4). MUT Miler/100K cold weather kit.",
    products: [],
  },

  knife_scissors: {
    id: "knife_scissors",
    nameEn: "Knife / Scissors (for elastic bandage)",
    nameVi: "Dao / Kéo (cắt băng thun)",
    category: "accessory",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 20,
    isConsumable: false,
    notes: "Small knife or scissors for cutting elastic bandage and tape. Recommended by Kosciuszko, MUT, Chiang Dao. Lightweight folding option recommended.",
    products: [],
  },

  repair_kit: {
    id: "repair_kit",
    nameEn: "Repair Kit (Sewing Kit / Spare Laces / Cables)",
    nameVi: "Bộ sửa chữa (kim chỉ / dây giày / cáp)",
    category: "accessory",
    defaultPenalty: null,
    checklistPriority: "normal",
    weightG: 30,
    isConsumable: false,
    notes: "Sewing kit, spare laces, tightening cables, or repair kits. Recommended by Kosciuszko and MUT for longer distances. Essential for self-sufficiency on remote trails.",
    products: [],
  },

  cash: {
    id: "cash",
    nameEn: "Cash (local currency)",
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
    nameEn: "Sunscreen SPF50+",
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
    nameEn: "Anti-Chafe Cream",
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
    nameEn: "Technical Running Socks (extra pairs)",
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
