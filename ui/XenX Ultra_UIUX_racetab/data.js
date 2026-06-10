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

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
// Mirrors adminSummary/raceHealth doc shape (spec §2.3). Read-side, aggregated.
// daysRemaining / overdue are pre-computed relative to "today" = 2026-05-30.

const RACE_HEALTH = [
  // — UTMB Mont-Blanc cluster (Aug 2026) —
  { raceId: "utmb_2026_100m", eventId: "utmb", displayName: "UTMB® 100M", eventName: "Ultra-Trail du Mont-Blanc",
    startDate: "2026-08-26", dataPhase: "announced", issueCount: 4, conflictCount: 1,
    missingFields: ["qualifications", "mandatoryGear"], lastUpdatedBy: "minh",
    nextMilestone: { type: "race_book", daysRemaining: 5, overdue: false } },
  { raceId: "ccc_2026_100k", eventId: "utmb", displayName: "CCC® 100K", eventName: "Courmayeur–Champex–Chamonix",
    startDate: "2026-08-28", dataPhase: "announced", issueCount: 3, conflictCount: 2,
    missingFields: ["checkpoints", "cutoffs"], lastUpdatedBy: "minh",
    nextMilestone: { type: "race_book", daysRemaining: -3, overdue: true } },
  { raceId: "occ_2026_56k", eventId: "utmb", displayName: "OCC® 56K", eventName: "Orsières–Champex–Chamonix",
    startDate: "2026-08-27", dataPhase: "announced", issueCount: 2, conflictCount: 0,
    missingFields: ["mandatoryGear"], lastUpdatedBy: "phong",
    nextMilestone: { type: "race_book", daysRemaining: 12, overdue: false } },

  // — VMM Sa Pa (Sep 2026) —
  { raceId: "vmm_2026_100m", eventId: "vmm", displayName: "VMM 100M", eventName: "Vietnam Mountain Marathon",
    startDate: "2026-09-19", dataPhase: "race_book", issueCount: 2, conflictCount: 0,
    missingFields: ["gpxTrack"], lastUpdatedBy: "phong",
    nextMilestone: { type: "gpx_track", daysRemaining: 18, overdue: false } },
  { raceId: "vmm_2026_70k", eventId: "vmm", displayName: "VMM 70K", eventName: "Vietnam Mountain Marathon",
    startDate: "2026-09-19", dataPhase: "race_book", issueCount: 1, conflictCount: 0,
    missingFields: ["gpxTrack"], lastUpdatedBy: "phong",
    nextMilestone: { type: "gpx_track", daysRemaining: 18, overdue: false } },
  { raceId: "vmm_2026_42k", eventId: "vmm", displayName: "VMM 42K", eventName: "Vietnam Mountain Marathon",
    startDate: "2026-09-20", dataPhase: "gpx_track", issueCount: 0, conflictCount: 0,
    missingFields: [], lastUpdatedBy: "phong",
    nextMilestone: { type: "gpx_complete", daysRemaining: 27, overdue: false } },
  { raceId: "vmm_2026_21k", eventId: "vmm", displayName: "VMM 21K", eventName: "Vietnam Mountain Marathon",
    startDate: "2026-09-20", dataPhase: "gpx_complete", issueCount: 0, conflictCount: 0,
    missingFields: [], lastUpdatedBy: "phong",
    nextMilestone: { type: "gear_confirmed", daysRemaining: 31, overdue: false } },

  // — Near-term VN races —
  { raceId: "vtm_2026_70k", eventId: "vtm", displayName: "VTM 70K", eventName: "Vietnam Trail Marathon",
    startDate: "2026-06-21", dataPhase: "race_book", issueCount: 1, conflictCount: 0,
    missingFields: ["gpxTrack"], lastUpdatedBy: "an",
    nextMilestone: { type: "gpx_track", daysRemaining: 2, overdue: false } },
  { raceId: "bys_2026_45k", eventId: "bys", displayName: "BYS 45K", eventName: "Bạch Mã Yellow Stripe",
    startDate: "2026-07-12", dataPhase: "announced", issueCount: 3, conflictCount: 1,
    missingFields: ["checkpoints", "elevationGain", "cutoffs"], lastUpdatedBy: "an",
    nextMilestone: { type: "race_book", daysRemaining: 9, overdue: false } },
  { raceId: "hgdm_2026_42k", eventId: "hgdm", displayName: "HGDM 42K", eventName: "Hà Giang Discovery Marathon",
    startDate: "2026-10-18", dataPhase: "announced", issueCount: 2, conflictCount: 0,
    missingFields: ["mandatoryGear"], lastUpdatedBy: "phong",
    nextMilestone: { type: "race_book", daysRemaining: 53, overdue: false } },
  { raceId: "cmtr_2026_64k", eventId: "cmtr", displayName: "CMTR 64K", eventName: "Chiang Dao Mountain Trail",
    startDate: "2026-11-15", dataPhase: "announced", issueCount: 3, conflictCount: 2,
    missingFields: ["checkpoints", "qualifications"], lastUpdatedBy: "minh",
    nextMilestone: { type: "race_book", daysRemaining: 109, overdue: false } },

  // — VHU 2027 (flagship) —
  { raceId: "vhu_2027_100k", eventId: "vhu", displayName: "VHU 100K Langbiang", eventName: "Vietnam Highlands Trail by UTMB",
    startDate: "2027-01-09", dataPhase: "race_book", issueCount: 2, conflictCount: 1,
    missingFields: ["gpxTrack"], lastUpdatedBy: "phong",
    nextMilestone: { type: "gpx_track", daysRemaining: 194, overdue: false } },
  { raceId: "vhu_2027_50k", eventId: "vhu", displayName: "VHU 50K Elephant", eventName: "Vietnam Highlands Trail by UTMB",
    startDate: "2027-01-09", dataPhase: "announced", issueCount: 5, conflictCount: 0,
    missingFields: ["checkpoints", "cutoffs", "mandatoryGear", "qualifications", "gpxTrack"], lastUpdatedBy: "phong",
    nextMilestone: { type: "race_book", daysRemaining: 163, overdue: false } },
  { raceId: "vhu_2027_25k", eventId: "vhu", displayName: "VHU 25K Pinhatt", eventName: "Vietnam Highlands Trail by UTMB",
    startDate: "2027-01-10", dataPhase: "announced", issueCount: 4, conflictCount: 0,
    missingFields: ["checkpoints", "cutoffs", "mandatoryGear", "gpxTrack"], lastUpdatedBy: "phong",
    nextMilestone: { type: "race_book", daysRemaining: 164, overdue: false } },

  // — Completed / past (no alerts, gpx_complete) —
  { raceId: "vmm_2025_100m", eventId: "vmm", displayName: "VMM 100M (2025)", eventName: "Vietnam Mountain Marathon",
    startDate: "2025-09-20", dataPhase: "gpx_complete", issueCount: 0, conflictCount: 0,
    missingFields: [], lastUpdatedBy: "phong", nextMilestone: null },
  { raceId: "dut_2026_70k", eventId: "dut", displayName: "DUT 70K", eventName: "Đại Ngàn Ultra Trail",
    startDate: "2026-05-10", dataPhase: "gpx_complete", issueCount: 0, conflictCount: 0,
    missingFields: [], lastUpdatedBy: "an", nextMilestone: null },
];

// Recent DataLog activity — ring buffer (last 50). ts computed at load for live relTime.
const _ago = (m) => new Date(Date.now() - m * 60000).toISOString();
const RECENT_ACTIVITY = [
  { ts: _ago(2),    action: "field_resolved",      field: "elevationGain",  displayName: "UTMB® 100M",         by: "minh",   note: "BTC race book vs ITRA — kept race book" },
  { ts: _ago(18),   action: "field_updated",       field: "difficultyTier", displayName: "UTMB® 100M",         by: "minh",   note: null },
  { ts: _ago(32),   action: "gpx_imported",        field: "172.4 km",       displayName: "VMM 42K",            by: "system", note: null },
  { ts: _ago(54),   action: "checkpoints_written", field: "12 CPs",         displayName: "VHU 100K Langbiang", by: "phong",  note: null },
  { ts: _ago(95),   action: "gear_updated",        field: "mandatoryGear",  displayName: "VMM 100M",           by: "phong",  note: "+3 items from registry" },
  { ts: _ago(140),  action: "field_resolved",      field: "distanceKm",     displayName: "CCC® 100K",          by: "minh",   note: "±4% conflict resolved" },
  { ts: _ago(210),  action: "note_added",          field: null,             displayName: "BYS 45K",            by: "an",     note: "Waiting on BTC for cutoff table" },
  { ts: _ago(320),  action: "field_updated",       field: "startTime",      displayName: "VTM 70K",            by: "an",     note: null },
  { ts: _ago(480),  action: "edition_duplicated",  field: "vmm_2026",       displayName: "VMM 70K",            by: "phong",  note: "Cloned from 2025 edition" },
  { ts: _ago(720),  action: "gpx_imported",        field: "104.2 km",       displayName: "VHU 100K Langbiang", by: "system", note: null },
  { ts: _ago(1010), action: "checkpoints_written", field: "7 CPs",          displayName: "VMM 70K",            by: "phong",  note: null },
  { ts: _ago(1440), action: "field_resolved",      field: "elevationGain",  displayName: "OCC® 56K",           by: "phong",  note: null },
  { ts: _ago(1880), action: "gear_updated",        field: "recommendedGear",displayName: "CMTR 64K",           by: "minh",   note: null },
  { ts: _ago(2600), action: "field_updated",       field: "qualifications", displayName: "VHU 50K Elephant",   by: "phong",  note: "UTMB +2 stones" },
  { ts: _ago(4100), action: "note_added",          field: null,             displayName: "HGDM 42K",           by: "phong",  note: "Route changed vs 2025 — verify" },
  { ts: _ago(7200), action: "gpx_imported",        field: "63.8 km",        displayName: "DUT 70K",            by: "system", note: null },
  { ts: _ago(11600),action: "checkpoints_written", field: "9 CPs",          displayName: "CMTR 64K",           by: "minh",   note: null },
  { ts: _ago(15800),action: "field_updated",       field: "totalCutoffHrs", displayName: "VMM 100M",           by: "phong",  note: null },
];

const DASHBOARD = {
  updatedAt: _ago(1),
  raceHealth: RACE_HEALTH,
  activity: RECENT_ACTIVITY,
  affiliate: { clicks: 147, conversions: 12, topItem: "Salomon S/Lab Genesis", revenue: 4.2 },
};

window.ZENX = {
  CONTINENTS, COUNTRIES, EVENTS, EDITIONS, RACES, GLOBAL_STATS,
  GEAR_ITEMS, USERS, RECENT_IMPORTS, SEED_SUMMARY, DASHBOARD,
};
