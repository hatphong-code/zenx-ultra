/**
 * gearItemRegistry.js — ZenX Ultra Gear Item Registry
 * src/lib/engines/gearItemRegistry.js
 *
 * PURPOSE:
 *   1. Vocabulary layer — defines all possible gear items by itemId
 *   2. Checklist logic — category, defaultPenalty, weight
 *   3. Product catalog — brand/model/price data, affiliate-ready (affiliateUrl: null until partner active)
 *
 * RULES:
 *   - This file defines WHAT items are. Race mandatory rules live in Firestore editions.
 *   - Adding a new race never requires editing this file.
 *   - Adding a new gear type = add one entry here.
 *   - affiliateUrl + partnerId = null until partner program activates. No code change needed then.
 *
 * CATEGORIES:
 *   safety | navigation | clothing | hydration | nutrition | medical | gear | accessory
 */

export const GEAR_ITEMS = {

  // ─────────────────────────────────────────────────────────────────────────
  // SAFETY
  // ─────────────────────────────────────────────────────────────────────────

  headlamp: {
    id: "headlamp",
    name: "Headlamp",
    nameVi: "Đèn đầu",
    category: "safety",
    subcategory: "lighting",
    defaultPenalty: "dsq",
    weightG: 100,
    notes: "Minimum 200 lumens recommended for technical trail",
    notesVi: "Tối thiểu 200 lumens cho địa hình kỹ thuật",
    products: [
      {
        brand: "Petzl",
        model: "SWIFT RL",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 1_850_000,
        specs: { lumens: 900, weightG: 100, rechargeable: true },
        tags: ["race_approved", "rechargeable", "premium"],
      },
      {
        brand: "Petzl",
        model: "ACTIK CORE",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 1_200_000,
        specs: { lumens: 450, weightG: 85, rechargeable: true },
        tags: ["race_approved", "rechargeable", "mid_range"],
      },
      {
        brand: "Black Diamond",
        model: "Spot 400",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 950_000,
        specs: { lumens: 400, weightG: 86, rechargeable: false },
        tags: ["race_approved", "budget_friendly"],
      },
      {
        brand: "Nitecore",
        model: "NU25",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 750_000,
        specs: { lumens: 360, weightG: 50, rechargeable: true },
        tags: ["lightweight", "budget_friendly"],
      },
    ],
  },

  backup_headlamp: {
    id: "backup_headlamp",
    name: "Backup Headlamp",
    nameVi: "Đèn đầu dự phòng",
    category: "safety",
    subcategory: "lighting",
    defaultPenalty: "dsq",
    weightG: 60,
    notes: "Required for 100M+ and multi-day races",
    notesVi: "Bắt buộc cho 100M+ và multi-day race",
    products: [
      {
        brand: "Petzl",
        model: "e+LITE",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 650_000,
        specs: { lumens: 50, weightG: 27, rechargeable: false },
        tags: ["ultralight", "backup"],
      },
      {
        brand: "Black Diamond",
        model: "Iota",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 750_000,
        specs: { lumens: 150, weightG: 53, rechargeable: true },
        tags: ["backup", "rechargeable"],
      },
    ],
  },

  emergency_blanket: {
    id: "emergency_blanket",
    name: "Emergency Blanket",
    nameVi: "Chăn cứu sinh",
    category: "safety",
    subcategory: "emergency",
    defaultPenalty: "dsq",
    weightG: 50,
    notes: "Must be unused/sealed at checkpoint inspection",
    notesVi: "Phải còn nguyên seal khi kiểm tra tại checkpoint",
    products: [
      {
        brand: "SOL",
        model: "Emergency Blanket",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 120_000,
        specs: { weightG: 43, reusable: false },
        tags: ["standard", "budget_friendly"],
      },
      {
        brand: "Decathlon",
        model: "Survival Blanket",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 89_000,
        specs: { weightG: 55, reusable: false },
        tags: ["budget_friendly"],
      },
    ],
  },

  whistle: {
    id: "whistle",
    name: "Whistle",
    nameVi: "Còi cứu sinh",
    category: "safety",
    subcategory: "signaling",
    defaultPenalty: "dsq",
    weightG: 10,
    notes: null,
    notesVi: null,
    products: [
      {
        brand: "Fox 40",
        model: "Micro",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 85_000,
        specs: { weightG: 9, pealess: true },
        tags: ["race_standard"],
      },
    ],
  },

  first_aid_kit: {
    id: "first_aid_kit",
    name: "Basic First Aid Kit",
    nameVi: "Bộ sơ cứu cơ bản",
    category: "medical",
    subcategory: "emergency",
    defaultPenalty: "dsq",
    weightG: 80,
    notes: "Minimum: bandage, antiseptic, blister pads",
    notesVi: "Tối thiểu: băng gạc, antiseptic, miếng dán phồng rộp",
    products: [
      {
        brand: "Decathlon",
        model: "Trail First Aid Kit",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 250_000,
        specs: { weightG: 85 },
        tags: ["trail_specific"],
      },
    ],
  },

  emergency_medicine: {
    id: "emergency_medicine",
    name: "Emergency Medicine",
    nameVi: "Thuốc cấp cứu",
    category: "medical",
    subcategory: "emergency",
    defaultPenalty: "dsq",
    weightG: 40,
    notes: "Pain relief + anti-inflammatory minimum. Check race book for specifics.",
    notesVi: "Tối thiểu giảm đau + kháng viêm. Xem race book để biết yêu cầu cụ thể.",
    products: [],
  },

  // ─────────────────────────────────────────────────────────────────────────
  // NAVIGATION
  // ─────────────────────────────────────────────────────────────────────────

  phone: {
    id: "phone",
    name: "Mobile Phone",
    nameVi: "Điện thoại",
    category: "navigation",
    subcategory: "communication",
    defaultPenalty: "dsq",
    weightG: 180,
    notes: "Must be charged. Emergency contact number saved.",
    notesVi: "Phải có pin. Lưu số liên lạc khẩn cấp.",
    products: [],
  },

  gps_watch: {
    id: "gps_watch",
    name: "GPS Watch / Device",
    nameVi: "Đồng hồ GPS",
    category: "navigation",
    subcategory: "navigation",
    defaultPenalty: "dsq",
    weightG: 50,
    notes: "GPS watch or phone with GPX loaded both accepted by most races",
    notesVi: "GPS watch hoặc điện thoại có GPX đều được chấp nhận ở hầu hết các giải",
    products: [
      {
        brand: "Garmin",
        model: "Fenix 7X Solar",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 22_000_000,
        specs: { weightG: 89, batteryHrs: 150, solarCharging: true },
        tags: ["premium", "ultra_battery"],
      },
      {
        brand: "Garmin",
        model: "Forerunner 965",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 16_500_000,
        specs: { weightG: 53, batteryHrs: 31 },
        tags: ["mid_range", "lightweight"],
      },
      {
        brand: "Coros",
        model: "VERTIX 2S",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 18_000_000,
        specs: { weightG: 89, batteryHrs: 140 },
        tags: ["premium", "ultra_battery"],
      },
      {
        brand: "Coros",
        model: "PACE 3",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 5_500_000,
        specs: { weightG: 39, batteryHrs: 17 },
        tags: ["budget_friendly", "lightweight"],
      },
    ],
  },

  power_bank: {
    id: "power_bank",
    name: "Power Bank",
    nameVi: "Pin dự phòng",
    category: "navigation",
    subcategory: "power",
    defaultPenalty: "dsq",
    weightG: 180,
    notes: "Minimum 5000mAh for 50K+. 10000mAh recommended for 100K+.",
    notesVi: "Tối thiểu 5000mAh cho 50K+. 10000mAh cho 100K+.",
    products: [
      {
        brand: "Anker",
        model: "PowerCore 10000",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 650_000,
        specs: { capacityMah: 10000, weightG: 180 },
        tags: ["race_standard"],
      },
      {
        brand: "Anker",
        model: "PowerCore 5000",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 380_000,
        specs: { capacityMah: 5000, weightG: 96 },
        tags: ["lightweight", "budget_friendly"],
      },
    ],
  },

  backup_battery: {
    id: "backup_battery",
    name: "Backup Battery (AA/AAA)",
    nameVi: "Pin dự phòng AA/AAA",
    category: "navigation",
    subcategory: "power",
    defaultPenalty: "recommended",
    weightG: 30,
    notes: "For headlamps using replaceable batteries",
    notesVi: "Cho đèn đầu dùng pin thay thế",
    products: [
      {
        brand: "Energizer",
        model: "Ultimate Lithium AA",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 120_000,
        specs: { type: "AA", count: 4, weightG: 28 },
        tags: ["cold_weather", "lightweight"],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  // CLOTHING
  // ─────────────────────────────────────────────────────────────────────────

  jacket: {
    id: "jacket",
    name: "Waterproof Jacket",
    nameVi: "Áo khoác chống mưa",
    category: "clothing",
    subcategory: "shell",
    defaultPenalty: "dsq",
    weightG: 280,
    notes: "Seam-sealed, minimum 10,000mm waterproofing rating recommended",
    notesVi: "Seam-sealed, tối thiểu 10,000mm chống thấm",
    products: [
      {
        brand: "Salomon",
        model: "Bonatti Trail Jacket",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 4_200_000,
        specs: { weightG: 250, waterproofMm: 20000 },
        tags: ["trail_specific", "packable"],
      },
      {
        brand: "The North Face",
        model: "Flight FutureLight",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 6_500_000,
        specs: { weightG: 190, waterproofMm: 20000 },
        tags: ["premium", "ultralight"],
      },
      {
        brand: "Decathlon",
        model: "Trail 100 Jacket",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 890_000,
        specs: { weightG: 340, waterproofMm: 10000 },
        tags: ["budget_friendly"],
      },
    ],
  },

  thermal_layer: {
    id: "thermal_layer",
    name: "Thermal/Insulation Layer",
    nameVi: "Áo giữ nhiệt",
    category: "clothing",
    subcategory: "insulation",
    defaultPenalty: "dsq",
    weightG: 200,
    notes: "Required for races above 1500m or night sections in cool conditions",
    notesVi: "Bắt buộc cho race trên 1500m hoặc có section ban đêm lạnh",
    products: [
      {
        brand: "Patagonia",
        model: "Nano Puff",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 4_800_000,
        specs: { weightG: 212, packable: true },
        tags: ["premium", "packable"],
      },
      {
        brand: "Decathlon",
        model: "MT100 Fleece",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 490_000,
        specs: { weightG: 240 },
        tags: ["budget_friendly"],
      },
    ],
  },

  thermal_pants: {
    id: "thermal_pants",
    name: "Thermal Pants",
    nameVi: "Quần giữ nhiệt",
    category: "clothing",
    subcategory: "insulation",
    defaultPenalty: "dsq",
    weightG: 180,
    notes: "Required for 100M+ and multi-day in cold conditions",
    notesVi: "Bắt buộc cho 100M+ và multi-day trong điều kiện lạnh",
    products: [
      {
        brand: "Decathlon",
        model: "MT500 Softshell Pants",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 690_000,
        specs: { weightG: 190 },
        tags: ["budget_friendly"],
      },
    ],
  },

  gaiter: {
    id: "gaiter",
    name: "Trail Gaiters",
    nameVi: "Gaiter (chắn đất đá)",
    category: "clothing",
    subcategory: "protection",
    defaultPenalty: "recommended",
    weightG: 60,
    notes: "Highly recommended for technical and jungle terrain",
    notesVi: "Khuyến nghị mạnh cho địa hình kỹ thuật và jungle",
    products: [
      {
        brand: "Salomon",
        model: "Trail Gaiters Low",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 650_000,
        specs: { weightG: 55 },
        tags: ["trail_standard"],
      },
      {
        brand: "Decathlon",
        model: "Trail 100 Gaiters",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 199_000,
        specs: { weightG: 65 },
        tags: ["budget_friendly"],
      },
    ],
  },

  cap: {
    id: "cap",
    name: "Cap / Hat",
    nameVi: "Mũ lưỡi trai / mũ rộng vành",
    category: "clothing",
    subcategory: "headwear",
    defaultPenalty: "recommended",
    weightG: 80,
    notes: null,
    notesVi: null,
    products: [
      {
        brand: "Salomon",
        model: "Sense Aero Cap",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 550_000,
        specs: { weightG: 60 },
        tags: ["trail_specific"],
      },
    ],
  },

  gloves: {
    id: "gloves",
    name: "Running Gloves",
    nameVi: "Găng tay chạy",
    category: "clothing",
    subcategory: "handwear",
    defaultPenalty: "recommended",
    weightG: 40,
    notes: "Required for high-altitude races in cold season",
    notesVi: "Bắt buộc cho race cao độ lớn trong mùa lạnh",
    products: [
      {
        brand: "Decathlon",
        model: "Trail 100 Gloves",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 199_000,
        specs: { weightG: 38 },
        tags: ["budget_friendly"],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  // HYDRATION
  // ─────────────────────────────────────────────────────────────────────────

  hydration_vest: {
    id: "hydration_vest",
    name: "Hydration Vest / Pack",
    nameVi: "Áo ba lô nước",
    category: "hydration",
    subcategory: "carrying",
    defaultPenalty: "dsq",
    weightG: 350,
    notes: "Must carry minimum water capacity as specified per distance",
    notesVi: "Phải đáp ứng dung tích nước tối thiểu theo cự ly",
    products: [
      {
        brand: "Salomon",
        model: "ADV Skin 12",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 5_200_000,
        specs: { capacityL: 12, weightG: 310 },
        tags: ["race_proven", "trail_standard"],
      },
      {
        brand: "Ultimate Direction",
        model: "Race Vest 6.0",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 4_800_000,
        specs: { capacityL: 6, weightG: 198 },
        tags: ["ultralight", "race_proven"],
      },
      {
        brand: "Decathlon",
        model: "Trail 10L Vest",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 890_000,
        specs: { capacityL: 10, weightG: 420 },
        tags: ["budget_friendly"],
      },
    ],
  },

  soft_flask: {
    id: "soft_flask",
    name: "Soft Flask",
    nameVi: "Bình nước mềm",
    category: "hydration",
    subcategory: "carrying",
    defaultPenalty: "recommended",
    weightG: 30,
    notes: "500ml minimum. Most vests require soft flasks.",
    notesVi: "Tối thiểu 500ml. Hầu hết vest yêu cầu soft flask.",
    products: [
      {
        brand: "Salomon",
        model: "Soft Flask 500ml",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 380_000,
        specs: { capacityMl: 500, weightG: 28 },
        tags: ["trail_standard"],
      },
      {
        brand: "Ultimate Direction",
        model: "Body Bottle 500",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 350_000,
        specs: { capacityMl: 500, weightG: 25 },
        tags: ["trail_standard"],
      },
    ],
  },

  water_1l: {
    id: "water_1l",
    name: "Water Capacity 1L",
    nameVi: "Dung tích nước 1L",
    category: "hydration",
    subcategory: "capacity_requirement",
    defaultPenalty: "dsq",
    weightG: 0,
    notes: "Minimum 1L carrying capacity required",
    notesVi: "Yêu cầu tối thiểu dung tích 1L",
    products: [],
  },

  water_1_5l: {
    id: "water_1_5l",
    name: "Water Capacity 1.5L",
    nameVi: "Dung tích nước 1.5L",
    category: "hydration",
    subcategory: "capacity_requirement",
    defaultPenalty: "dsq",
    weightG: 0,
    notes: "Minimum 1.5L carrying capacity required",
    notesVi: "Yêu cầu tối thiểu dung tích 1.5L",
    products: [],
  },

  water_2l: {
    id: "water_2l",
    name: "Water Capacity 2L",
    nameVi: "Dung tích nước 2L",
    category: "hydration",
    subcategory: "capacity_requirement",
    defaultPenalty: "dsq",
    weightG: 0,
    notes: "Minimum 2L carrying capacity required. Typical for 250K+ or remote sections.",
    notesVi: "Yêu cầu tối thiểu dung tích 2L. Thường gặp ở 250K+ hoặc đoạn remote dài.",
    products: [],
  },

  electrolyte: {
    id: "electrolyte",
    name: "Electrolyte Supplement",
    nameVi: "Bù điện giải",
    category: "hydration",
    subcategory: "supplement",
    defaultPenalty: "recommended",
    weightG: 50,
    notes: "Tabs or powder. Critical for races in hot/humid conditions.",
    notesVi: "Viên hoặc bột. Rất quan trọng cho race trong điều kiện nóng/ẩm.",
    products: [
      {
        brand: "Nuun",
        model: "Sport Tablets",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 280_000,
        specs: { servings: 10, weightG: 40 },
        tags: ["trail_standard"],
      },
      {
        brand: "SaltStick",
        model: "Fastchews",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 220_000,
        specs: { servings: 60, weightG: 35 },
        tags: ["budget_friendly"],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  // NUTRITION
  // ─────────────────────────────────────────────────────────────────────────

  nutrition: {
    id: "nutrition",
    name: "Nutrition Reserve",
    nameVi: "Đồ ăn dự trữ",
    category: "nutrition",
    subcategory: "energy",
    defaultPenalty: "dsq",
    weightG: 200,
    notes: "Minimum 200kcal/hr × estimated remaining race time",
    notesVi: "Tối thiểu 200kcal/giờ × thời gian race còn lại (ước tính)",
    products: [
      {
        brand: "Maurten",
        model: "Gel 100",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 85_000,
        specs: { kcal: 100, weightG: 40, caffeinated: false },
        tags: ["race_proven", "no_caffeine"],
      },
      {
        brand: "GU Energy",
        model: "Roctane Gel",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 65_000,
        specs: { kcal: 100, weightG: 32, caffeinated: true },
        tags: ["trail_standard", "caffeine_option"],
      },
      {
        brand: "Decathlon",
        model: "Energy Gel Fruit",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 25_000,
        specs: { kcal: 90, weightG: 32, caffeinated: false },
        tags: ["budget_friendly"],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  // GEAR
  // ─────────────────────────────────────────────────────────────────────────

  trekking_pole: {
    id: "trekking_pole",
    name: "Trekking Poles",
    nameVi: "Gậy trekking",
    category: "gear",
    subcategory: "support",
    defaultPenalty: "recommended",
    weightG: 500,
    notes: "Pair. Highly recommended for 50K+ with >3000m elevation gain.",
    notesVi: "1 cặp. Khuyến nghị mạnh cho 50K+ với >3000m D+.",
    products: [
      {
        brand: "Black Diamond",
        model: "Distance Carbon Z",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 4_200_000,
        specs: { weightG: 228, foldable: true, material: "carbon" },
        tags: ["ultralight", "foldable", "premium"],
      },
      {
        brand: "Leki",
        model: "Micro Trail FX",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 3_800_000,
        specs: { weightG: 260, foldable: true, material: "aluminum" },
        tags: ["trail_standard", "foldable"],
      },
      {
        brand: "Decathlon",
        model: "FH500 Foldable",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 790_000,
        specs: { weightG: 460, foldable: true, material: "aluminum" },
        tags: ["budget_friendly", "foldable"],
      },
    ],
  },

  race_vest: {
    id: "race_vest",
    name: "Race Vest / Bib Vest",
    nameVi: "Race vest / Vest số đeo",
    category: "gear",
    subcategory: "carrying",
    defaultPenalty: "recommended",
    weightG: 200,
    notes: "Some races require bib to be visible on vest",
    notesVi: "Một số giải yêu cầu số đeo phải nhìn thấy từ phía trước",
    products: [],
  },

  cup: {
    id: "cup",
    name: "Reusable Cup",
    nameVi: "Cốc tái sử dụng",
    category: "gear",
    subcategory: "sustainability",
    defaultPenalty: "dsq",
    weightG: 20,
    notes: "No single-use cups at aid stations. Must carry own cup.",
    notesVi: "Không có cốc dùng 1 lần tại trạm. Phải mang cốc cá nhân.",
    products: [
      {
        brand: "Salomon",
        model: "Soft Cup 150ml",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 120_000,
        specs: { capacityMl: 150, weightG: 13, collapsible: true },
        tags: ["trail_standard", "ultralight"],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ACCESSORY
  // ─────────────────────────────────────────────────────────────────────────

  sunscreen: {
    id: "sunscreen",
    name: "Sunscreen SPF50+",
    nameVi: "Kem chống nắng SPF50+",
    category: "accessory",
    subcategory: "skin_protection",
    defaultPenalty: "recommended",
    weightG: 50,
    notes: "Critical for coastal and highland races with high UV exposure",
    notesVi: "Quan trọng cho race duyên hải và cao nguyên có UV cao",
    products: [],
  },

  anti_chafe: {
    id: "anti_chafe",
    name: "Anti-Chafe Balm",
    nameVi: "Kem chống trầy xước",
    category: "accessory",
    subcategory: "skin_protection",
    defaultPenalty: "recommended",
    weightG: 30,
    notes: "Critical for 50K+ especially in humid conditions",
    notesVi: "Quan trọng cho 50K+ đặc biệt trong điều kiện ẩm",
    products: [
      {
        brand: "Body Glide",
        model: "Original Anti-Chafe",
        affiliateUrl: null,
        partnerId: null,
        priceVnd: 280_000,
        specs: { weightG: 42 },
        tags: ["trail_standard"],
      },
    ],
  },

  blister_kit: {
    id: "blister_kit",
    name: "Blister Care Kit",
    nameVi: "Bộ xử lý phồng rộp",
    category: "medical",
    subcategory: "foot_care",
    defaultPenalty: "recommended",
    weightG: 30,
    notes: "Leukotape + needle + antiseptic wipes minimum",
    notesVi: "Tối thiểu: Leukotape + kim + khăn sát khuẩn",
    products: [],
  },

  spare_laces: {
    id: "spare_laces",
    name: "Spare Laces",
    nameVi: "Dây giày dự phòng",
    category: "accessory",
    subcategory: "gear_maintenance",
    defaultPenalty: "recommended",
    weightG: 15,
    notes: null,
    notesVi: null,
    products: [],
  },

};

// ─────────────────────────────────────────────────────────────────────────────
// LOOKUP HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get a single gear item by itemId.
 * Returns null if not found — caller should handle gracefully.
 */
export function getGearItem(itemId) {
  return GEAR_ITEMS[itemId] ?? null;
}

/**
 * Get all items in a category.
 */
export function getItemsByCategory(category) {
  return Object.values(GEAR_ITEMS).filter((item) => item.category === category);
}

/**
 * Get all items that have at least one product listed (for catalog UI).
 */
export function getItemsWithProducts() {
  return Object.values(GEAR_ITEMS).filter((item) => item.products.length > 0);
}

/**
 * All unique categories in the registry.
 */
export const GEAR_CATEGORIES = [
  "safety",
  "navigation",
  "clothing",
  "hydration",
  "nutrition",
  "gear",
  "medical",
  "accessory",
];