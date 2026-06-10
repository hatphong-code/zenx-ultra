/* ZenX admin — mock data based on real schema from the codebase */

const CONTINENTS = [
  { id: "asia",    nameEn: "Asia",          count: 8 },
  { id: "europe",  nameEn: "Europe",        count: 1 },
  { id: "na",      nameEn: "North America", count: 0 },
  { id: "oce",     nameEn: "Oceania",       count: 0 },
  { id: "afr",     nameEn: "Africa",        count: 0 },
  { id: "sa",      nameEn: "South America", count: 0 },
];

const COUNTRIES = [
  { id: "vn", nameEn: "Vietnam",  continentId: "asia",   flag: "🇻🇳" },
  { id: "fr", nameEn: "France",   continentId: "europe", flag: "🇫🇷" },
  { id: "th", nameEn: "Thailand", continentId: "asia",   flag: "🇹🇭" },
];

const EVENTS = [
  { id: "bidoup", nameShort: "Bidoup", nameLong: "Bidoup Mountain Race",        countryCode: "vn", location: "Lâm Đồng",            tags: ["jungle","wild"] },
  { id: "bys",    nameShort: "BYS",    nameLong: "Bạch Mã Yellow Stripe",      countryCode: "vn", location: "Bạch Mã, Thừa Thiên Huế", tags: ["jungle","cloud-forest"] },
  { id: "cmtr",   nameShort: "CMTR",   nameLong: "Chiang Dao Mountain Trail",   countryCode: "th", location: "Chiang Dao, Chiang Mai",   tags: ["limestone","sky-island"] },
  { id: "dut",    nameShort: "DUT",    nameLong: "Đại Ngàn Ultra Trail",        countryCode: "vn", location: "Nam Trà My, Quảng Nam",    tags: ["primary-forest"] },
  { id: "hgdm",   nameShort: "HGDM",   nameLong: "Hà Giang Discovery Marathon", countryCode: "vn", location: "Hà Giang",                 tags: ["karst","border"] },
  { id: "ntct",   nameShort: "NTCT",   nameLong: "Nha Trang Coastal Trail",     countryCode: "vn", location: "Nha Trang, Khánh Hòa",     tags: ["coastal"] },
  { id: "pts",    nameShort: "PTS",    nameLong: "Pinhatt Trail Series",        countryCode: "vn", location: "Đà Lạt, Lâm Đồng",         tags: ["pine","highlands"] },
  { id: "utmb",   nameShort: "UTMB",   nameLong: "Ultra-Trail du Mont-Blanc",   countryCode: "fr", location: "Chamonix, France",         tags: ["world-series","flagship"] },
  { id: "vhu",    nameShort: "VHU",    nameLong: "Vietnam Highlands Trail by UTMB", countryCode: "vn", location: "Đà Lạt, Lâm Đồng",
    tags: ["utmb","dalat","highlands","4-peaks","flagship","world-series"],
    characterNotes: "Dalat highlands across 4 sacred peaks: Bidoup, Langbiang, Elephant Mountain, Pinhatt. First UTMB World Series race in Vietnam.",
    isFlagship: true },
  { id: "vjm",    nameShort: "VJM",    nameLong: "Vietnam Jungle Marathon",     countryCode: "vn", location: "Pù Luông, Thanh Hóa",      tags: ["jungle","village"] },
  { id: "vmm",    nameShort: "VMM",    nameLong: "Vietnam Mountain Marathon",   countryCode: "vn", location: "Sa Pa, Lào Cai",
    tags: ["fansipan","rice-terraces","classic"],
    characterNotes: "Vietnam's oldest mountain ultra. Rice terraces, H'mong villages, Fansipan ridgelines." },
  { id: "vtm",    nameShort: "VTM",    nameLong: "Vietnam Trail Marathon",      countryCode: "vn", location: "Đà Lạt, Lâm Đồng",         tags: ["pine","intro"] },
];

const EDITIONS = {
  vhu: [
    { id: "vhu_2027", displayName: "VHU 2027", eventStartDate: "2027-01-09", eventEndDate: "2027-01-10",
      organizer: "Vietnam Highlands Trail / UTMB Group", status: "announced", website: "vhu.run" },
  ],
  vmm: [
    { id: "vmm_2026", displayName: "VMM 2026", eventStartDate: "2026-09-19", eventEndDate: "2026-09-20",
      organizer: "Topas Travel", status: "announced", website: "vietnammountainmarathon.com" },
    { id: "vmm_2025", displayName: "VMM 2025", eventStartDate: "2025-09-20", eventEndDate: "2025-09-21",
      organizer: "Topas Travel", status: "completed", website: "vietnammountainmarathon.com" },
  ],
  utmb: [
    { id: "utmb_2026", displayName: "UTMB 2026", eventStartDate: "2026-08-24", eventEndDate: "2026-08-30",
      organizer: "UTMB Group", status: "announced", website: "utmbmontblanc.com" },
  ],
};

const RACES = {
  vhu_2027: [
    {
      id: "vhu_2027_100k", name: "100K Langbiang", distanceKm: 104.2, elevationGain: 5500, elevationLoss: 5500,
      totalCutoffHrs: 28, startDate: "2027-01-09", startTime: "05:00",
      terrainType: "technical", difficultyTier: "SS", raceCategory: "100K",
      isMultiDay: false, runningStones: 3, dataPhase: "race_book",
      qualifications: [{ body: "utmb", value: 3, notes: "UTMB World Series qualifier" }],
      checkpointCount: 12, mandatoryGear: 18,
      // elevation profile for sparkline — 24 points
      profile: [1400,1600,1850,2100,1950,1750,2050,2287,1900,1650,1800,2050,1750,1500,1700,1900,1650,1450,1700,1850,1600,1450,1550,1480],
    },
    {
      id: "vhu_2027_50k", name: "50K Elephant", distanceKm: 56.4, elevationGain: 2800, elevationLoss: 2800,
      totalCutoffHrs: 13, startDate: "2027-01-09", startTime: "06:00",
      terrainType: "technical", difficultyTier: "S", raceCategory: "50K",
      isMultiDay: false, runningStones: 2, dataPhase: "announced",
      qualifications: [{ body: "utmb", value: 2 }],
      checkpointCount: 7, mandatoryGear: 14,
      profile: [1450,1620,1800,1950,2050,1800,1600,1750,1900,1700,1550,1500,1600,1450],
    },
    {
      id: "vhu_2027_25k", name: "25K Pinhatt", distanceKm: 26.8, elevationGain: 1300, elevationLoss: 1300,
      totalCutoffHrs: 7, startDate: "2027-01-10", startTime: "06:30",
      terrainType: "moderate", difficultyTier: "A", raceCategory: "20K",
      isMultiDay: false, runningStones: 1, dataPhase: "announced",
      qualifications: [{ body: "utmb", value: 1 }, { body: "itra", value: 2 }],
      checkpointCount: 4, mandatoryGear: 9,
      profile: [1450,1550,1700,1820,1900,1750,1620,1500,1450],
    },
    {
      id: "vhu_2027_10k", name: "10K Discovery", distanceKm: 11.2, elevationGain: 380, elevationLoss: 380,
      totalCutoffHrs: 3, startDate: "2027-01-10", startTime: "07:30",
      terrainType: "runnable", difficultyTier: "B", raceCategory: "10K",
      isMultiDay: false, runningStones: null, dataPhase: "announced",
      qualifications: [],
      checkpointCount: 2, mandatoryGear: 4,
      profile: [1450,1500,1580,1650,1620,1550,1480,1450],
    },
  ],
};

// Aggregated counts for sidebar
const GLOBAL_STATS = {
  events: 12, editions: 24, races: 71, checkpoints: 412, gpxComplete: 18, lastSync: "2 min ago",
};

const GEAR_ITEMS = [
  { itemId: "headlamp_300lm", nameEn: "Headlamp (300+ lumens)", nameVi: "Đèn pin đội đầu", category: "safety",
    weightG: 120, isConsumable: false, priority: "critical",
    products: [
      { brand: "Petzl",     model: "Actik Core",  priceVnd: 1850000, hasAffiliate: true },
      { brand: "Black Diamond", model: "Spot 400", priceVnd: 1450000, hasAffiliate: true },
      { brand: "Nitecore",  model: "NU25",        priceVnd: 980000,  hasAffiliate: false },
    ]},
  { itemId: "emergency_blanket", nameEn: "Emergency Survival Blanket", nameVi: "Chăn cứu sinh", category: "safety",
    weightG: 65, isConsumable: false, priority: "critical",
    products: [
      { brand: "SOL", model: "Emergency Bivvy", priceVnd: 350000, hasAffiliate: true },
    ]},
  { itemId: "hydration_pack_2l", nameEn: "Hydration Pack 2L+", nameVi: "Balo nước 2L+", category: "hydration",
    weightG: 380, isConsumable: false, priority: "critical",
    products: [
      { brand: "Salomon", model: "Adv Skin 12", priceVnd: 4200000, hasAffiliate: true },
      { brand: "UltrAspire", model: "Momentum 2.0", priceVnd: 2950000, hasAffiliate: false },
    ]},
  { itemId: "waterproof_jacket", nameEn: "Waterproof Jacket (10k mm)", nameVi: "Áo mưa kỹ thuật", category: "clothing",
    weightG: 220, isConsumable: false, priority: "high",
    products: [
      { brand: "Montane", model: "Minimus Stretch", priceVnd: 5200000, hasAffiliate: false },
    ]},
  { itemId: "salt_capsules", nameEn: "Salt / Electrolyte Capsules", nameVi: "Viên muối khoáng", category: "nutrition",
    weightG: 30, isConsumable: true, priority: "high",
    products: [
      { brand: "SaltStick", model: "Caps Plus (30ct)", priceVnd: 480000, hasAffiliate: true },
    ]},
  { itemId: "gps_watch", nameEn: "GPS Watch / Navigation Device", nameVi: "Đồng hồ GPS", category: "navigation",
    weightG: 55, isConsumable: false, priority: "medium",
    products: [
      { brand: "Coros",  model: "Apex 2 Pro", priceVnd: 12500000, hasAffiliate: true },
      { brand: "Garmin", model: "Fenix 7S",   priceVnd: 18900000, hasAffiliate: false },
    ]},
  { itemId: "whistle", nameEn: "Safety Whistle", nameVi: "Còi cứu hộ", category: "safety",
    weightG: 8, isConsumable: false, priority: "high",
    products: [{ brand: "Fox 40", model: "Mini", priceVnd: 95000, hasAffiliate: false }]},
  { itemId: "trail_shoes", nameEn: "Trail Running Shoes", nameVi: "Giày chạy địa hình", category: "gear",
    weightG: 580, isConsumable: false, priority: "critical",
    products: [
      { brand: "Salomon",   model: "S/Lab Genesis", priceVnd: 5200000, hasAffiliate: true },
      { brand: "Hoka",      model: "Speedgoat 6",   priceVnd: 4900000, hasAffiliate: true },
      { brand: "Saucony",   model: "Peregrine 15",  priceVnd: 3650000, hasAffiliate: false },
    ]},
];

const USERS = [
  { id: "uYx8s2", email: "hatphong@gmail.com",    displayName: "Phong Hạt",      role: "admin", joined: "2024-03-12", races: 24, lastSeen: "now" },
  { id: "uK2j4n", email: "minh.tran@gmail.com",    displayName: "Minh Trần",      role: "admin", joined: "2024-04-08", races: 12, lastSeen: "5m ago" },
  { id: "uQ91hX", email: "linh.nguyen@gmail.com",  displayName: "Linh Nguyễn",    role: "user",  joined: "2024-08-22", races: 8,  lastSeen: "2h ago" },
  { id: "u8sLp1", email: "duc.pham@gmail.com",     displayName: "Đức Phạm",       role: "user",  joined: "2025-01-04", races: 3,  lastSeen: "1d ago" },
  { id: "uW3rTk", email: "an.le@gmail.com",        displayName: "An Lê",          role: "user",  joined: "2025-03-19", races: 5,  lastSeen: "3d ago" },
  { id: "uM7vBn", email: "tuan.do@gmail.com",      displayName: "Tuấn Đỗ",        role: "user",  joined: "2025-05-02", races: 1,  lastSeen: "1w ago" },
  { id: "uH4qPe", email: "hoa.bui@gmail.com",      displayName: "Hoa Bùi",        role: "user",  joined: "2025-07-14", races: 0,  lastSeen: "2w ago" },
  { id: "uR6zCm", email: "khoa.vo@gmail.com",      displayName: "Khoa Võ",        role: "user",  joined: "2025-09-08", races: 2,  lastSeen: "30d ago" },
];

const RECENT_IMPORTS = [
  { id: "imp_001", kind: "race",       label: "VHU 2027 — poster",      ago: "12 min ago", status: "success", items: 4 },
  { id: "imp_002", kind: "checkpoint", label: "VMM 100M — cutoffs.jpg", ago: "1 hr ago",   status: "success", items: 14 },
  { id: "imp_003", kind: "gpx",        label: "VHU 100K — track.gpx",   ago: "3 hr ago",   status: "success", items: 1 },
  { id: "imp_004", kind: "race",       label: "CMTR 2026 — flyer.png",  ago: "Yesterday",  status: "review",  items: 3 },
];

const SEED_SUMMARY = { continents: 6, countries: 14, series: 4, events: 12, editions: 24, races: 71 };

window.ZENX = {
  CONTINENTS, COUNTRIES, EVENTS, EDITIONS, RACES, GLOBAL_STATS,
  GEAR_ITEMS, USERS, RECENT_IMPORTS, SEED_SUMMARY,
};
