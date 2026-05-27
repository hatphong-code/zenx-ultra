/**
 * seedRaces.js — ZenX Ultra Race Database Seed
 * Run: node seedRaces.js
 * Requires: GOOGLE_APPLICATION_CREDENTIALS env var pointing to serviceAccountKey.json
 *
 * Populates:
 *   regions/{id}
 *   raceEvents/{id}
 *   raceEvents/{id}/editions/{editionId}
 *
 * Rules:
 *   - Uses set({ merge: true }) — idempotent, safe to re-run
 *   - editionId = "{raceId}_{announcedYear}" — never changes even if race is postponed
 *   - currentRaceDate is the field that updates when race is postponed
 *   - distances{} lives inside edition doc (not sub-collection) — atomic read
 *   - mandatoryGear: [{ itemId, penaltyType }] — itemIds must exist in gearItemRegistry
 */

import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

initializeApp({ credential: cert(process.env.GOOGLE_APPLICATION_CREDENTIALS) });
const db = getFirestore();

async function upsert(ref, data) {
  await ref.set(data, { merge: true });
  console.log(`  ✓ ${ref.path}`);
}

function now() { return Timestamp.now(); }

// ── REGIONS ───────────────────────────────────────────────────────────────────

const REGIONS = [
  { id: "tay_bac",      name: "Tây Bắc",       nameEn: "Northwest",         order: 1 },
  { id: "bac_trung_bo", name: "Bắc Trung Bộ",  nameEn: "North-Central",     order: 2 },
  { id: "dong_bac",     name: "Đông Bắc",       nameEn: "Northeast",         order: 3 },
  { id: "tay_nguyen",   name: "Tây Nguyên",     nameEn: "Central Highlands", order: 4 },
  { id: "duyen_hai",    name: "Duyên Hải",      nameEn: "Coastal",           order: 5 },
];

// ── RACE EVENTS ───────────────────────────────────────────────────────────────

const RACE_EVENTS = [
  {
    id: "vmm",
    nameLong: "Vietnam Mountain Marathon",   nameShort: "VMM",
    regionId: "tay_bac",                     location: "Sa Pa, Lào Cai",
    organizer: "Topas Travel / Vietnam Trail Series",
    orgCode: "vmm",
    website: "https://vietnamtrailseries.com/mountain-marathon/",
    typicalMonth: 9,   difficultyTier: "S",
    terrainDescription: "Núi cao, kỹ thuật cao, ruộng bậc thang, rừng nguyên sinh",
    characterNotes: "Benchmark ultra trail VN. Weather risk cao. Nhiều climb >1000m vertical. Cut-off chặt.",
    tags: ["technical","mountain","sapa","topas","vts"],
  },
  {
    id: "vtm",
    nameLong: "Vietnam Trail Marathon",      nameShort: "VTM",
    regionId: "tay_bac",                     location: "Mộc Châu, Sơn La",
    organizer: "Topas Travel",               orgCode: "vtm",
    website: "https://vietnamtrailseries.com/trail-marathon/",
    typicalMonth: 1,   difficultyTier: "B",
    terrainDescription: "Đồi chè, orchard, rolling hills, ít kỹ thuật",
    characterNotes: "Phù hợp build base ultra đầu tiên. Scenic mùa hoa mận. Runnable ratio cao.",
    tags: ["beginner_friendly","rolling","moc_chau","topas","vts"],
  },
  {
    id: "vjm",
    nameLong: "Vietnam Jungle Marathon",     nameShort: "VJM",
    regionId: "bac_trung_bo",                location: "Pù Luông, Thanh Hóa",
    organizer: "Topas Travel",               orgCode: "vjm",
    website: "https://vietnamtrailseries.com/jungle-marathon/",
    typicalMonth: 10,  difficultyTier: "A",
    terrainDescription: "Jungle humidity nặng, mud season, technical downhill, village trail",
    characterNotes: "Ẩm và hao chân hơn nhiều người nghĩ. Technical downhill nhiều.",
    tags: ["jungle","humidity","mud","pu_luong","topas","vts"],
  },
  {
    id: "dut",
    nameLong: "Dalat Ultra Trail",           nameShort: "DUT",
    regionId: "tay_nguyen",                  location: "Đà Lạt, Lâm Đồng",
    organizer: "Vietnam MTB Series",         orgCode: "dut",
    website: "https://vietnammtbseries.com/series/dalat-ultra-trail",
    typicalMonth: 3,   difficultyTier: "A",
    terrainDescription: "Thông, highland, fast runnable, Langbiang climb nặng",
    characterNotes: "Community lớn nhất miền Nam. Runnable ratio cao. Lạnh về đêm.",
    tags: ["dalat","highland","pine_forest","runnable","mtb_series","community"],
  },
  {
    id: "bidoup",
    nameLong: "Bidoup Nui Ba Trail",         nameShort: "Bidoup",
    regionId: "tay_nguyen",                  location: "Lâm Đồng",
    organizer: "Nexus Sport Events",         orgCode: "bidoup",
    website: null,
    typicalMonth: 11,  difficultyTier: "A",
    terrainDescription: "Rừng nguyên sinh, wet/slippery, technical forest trail",
    characterNotes: "Underrated technical race. Biodiversity mạnh.",
    tags: ["bidoup","rainforest","technical","biodiversity","lam_dong"],
  },
  {
    id: "hgdm",
    nameLong: "Ha Giang Discovery Marathon", nameShort: "HGDM",
    regionId: "dong_bac",                    location: "Hà Giang",
    organizer: "Unique Adventure",           orgCode: "hgdm",
    website: null,
    typicalMonth: 4,   difficultyTier: "A",
    terrainDescription: "Karst mountain, rocky plateau, elevation density cực cao",
    characterNotes: "Địa hình karst đặc trưng. Cực scenic nhưng cực challenging.",
    tags: ["ha_giang","karst","rocky","northeast","unique_adventure"],
  },
  {
    id: "ntct",
    nameLong: "Nha Trang City Trail",        nameShort: "NTCT",
    regionId: "duyen_hai",                   location: "Nha Trang, Khánh Hòa",
    organizer: "Vietnam MTB Series",         orgCode: "ntct",
    website: null,
    typicalMonth: 7,   difficultyTier: "B",
    terrainDescription: "Coastal trail + hill, mixed road + trail, nóng humid",
    characterNotes: "Entry/intermediate race. Nóng humid. Coastal view đẹp.",
    tags: ["nha_trang","coastal","hot","beginner_friendly","mtb_series"],
  },
  {
    id: "pts",
    nameLong: "Prenn Trail Summit",          nameShort: "PTS",
    regionId: "tay_nguyen",                  location: "Đà Lạt, Lâm Đồng",
    organizer: "Unique Events & Media",      orgCode: "prenn",
    website: "https://enjoysport.vn/event/prenn-trail-summit",
    typicalMonth: 12,  difficultyTier: "S",
    terrainDescription: "Expedition ultra, pine forest, jungle, cao nguyên, remote sections, night heavy",
    characterNotes: "Race dài nhất VN (250km). Mandatory list nghiêm nhất VN. Qualifying cho Tor des Géants.",
    tags: ["prenn","dalat","expedition","ultra","unique","urs","multi_day","tor_des_geants"],
  },
  {
    id: "bys",
    nameLong: "Brăh Yàng Trail Summit",      nameShort: "BYS",
    regionId: "tay_nguyen",                  location: "Di Linh, Lâm Đồng",
    organizer: "Unique Events & Media",      orgCode: "bys",
    website: "https://brahyangtrailsummit.vn/",
    typicalMonth: 3,   difficultyTier: "A",
    terrainDescription: "Mountain forest, extreme climb density, technical downhill",
    characterNotes: "Climb density cực cao. 70K EG 5493m+. Prestige đang tăng rất nhanh.",
    tags: ["bys","di_linh","lam_dong","mountain","forest","unique","urs","climb_density"],
  },
];

// ── EDITIONS ──────────────────────────────────────────────────────────────────
// Mandatory gear shorthand helpers
const DSQ = (itemId) => ({ itemId, penaltyType: "dsq" });

const EDITIONS = [

  // VMM 2026
  { raceId: "vmm", editionId: "vmm_2026", doc: {
    displayName: "VMM 2026",
    announcedDate: "2026-01-15", currentRaceDate: "2026-09-17",
    status: "announced", postponedFrom: null, notes: null,
    raceBookVersion: "v1", raceBookUpdatedAt: now(),
    distances: {
      "10k":  { distanceKm: 10,  elevationGain: 600,  totalCutoffHrs: 4,    terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"), DSQ("water_1l")],
        recommendedGear: ["cap","electrolyte"] },
      "21k":  { distanceKm: 21,  elevationGain: 1500, totalCutoffHrs: 8,    terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"), DSQ("water_1l"), DSQ("jacket")],
        recommendedGear: ["cap","electrolyte","anti_chafe"] },
      "50k":  { distanceKm: 50,  elevationGain: 3000, totalCutoffHrs: 15.5, terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("whistle"),DSQ("nutrition")],
        recommendedGear: ["gaiter","trekking_pole","electrolyte","anti_chafe","blister_kit"] },
      "70k":  { distanceKm: 70,  elevationGain: 4000, totalCutoffHrs: 19,   terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch")],
        recommendedGear: ["gaiter","trekking_pole","electrolyte","anti_chafe","blister_kit","thermal_layer"] },
      "100k": { distanceKm: 100, elevationGain: 5750, totalCutoffHrs: 29,   terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("power_bank")],
        recommendedGear: ["gaiter","trekking_pole","thermal_layer","gloves","blister_kit","anti_chafe"] },
      "100m": { distanceKm: 161, elevationGain: 8000, totalCutoffHrs: 41,   terrainType: "technical", isMultiDay: true,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("backup_headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("power_bank")],
        recommendedGear: ["gaiter","trekking_pole","thermal_layer","thermal_pants","gloves","blister_kit"] },
    },
  }},

  // VTM 2026
  { raceId: "vtm", editionId: "vtm_2026", doc: {
    displayName: "VTM 2026",
    announcedDate: "2025-11-01", currentRaceDate: "2026-01-25",
    status: "completed", postponedFrom: null, notes: null,
    raceBookVersion: "v2", raceBookUpdatedAt: now(),
    distances: {
      "10k": { distanceKm: 10, elevationGain: 320,  totalCutoffHrs: 6,    terrainType: "moderate", isMultiDay: false,
        mandatoryGear: [DSQ("phone")],
        recommendedGear: ["cap","electrolyte"] },
      "21k": { distanceKm: 21, elevationGain: 1200, totalCutoffHrs: 10,   terrainType: "moderate", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("hydration_vest"),DSQ("water_1l")],
        recommendedGear: ["electrolyte","anti_chafe"] },
      "42k": { distanceKm: 42, elevationGain: 2150, totalCutoffHrs: 14,   terrainType: "moderate", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("nutrition"),DSQ("water_1_5l")],
        recommendedGear: ["electrolyte","anti_chafe","blister_kit","trekking_pole"] },
      "70k": { distanceKm: 70, elevationGain: 2950, totalCutoffHrs: 18.5, terrainType: "moderate", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("nutrition"),DSQ("water_1_5l"),DSQ("thermal_layer")],
        recommendedGear: ["electrolyte","anti_chafe","blister_kit","trekking_pole","gloves"] },
    },
  }},

  // VJM 2026
  { raceId: "vjm", editionId: "vjm_2026", doc: {
    displayName: "VJM 2026",
    announcedDate: "2026-07-01", currentRaceDate: "2026-10-15",
    status: "announced", postponedFrom: null, notes: null,
    raceBookVersion: "v1", raceBookUpdatedAt: now(),
    distances: {
      "10k": { distanceKm: 10, elevationGain: 400,  totalCutoffHrs: 4.5, terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("water_1l")],
        recommendedGear: ["gaiter","electrolyte"] },
      "25k": { distanceKm: 25, elevationGain: 1200, totalCutoffHrs: 8.5, terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("water_1l"),DSQ("jacket")],
        recommendedGear: ["gaiter","electrolyte","anti_chafe"] },
      "50k": { distanceKm: 50, elevationGain: 2500, totalCutoffHrs: 14.5,terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition")],
        recommendedGear: ["gaiter","electrolyte","anti_chafe","blister_kit"] },
      "70k": { distanceKm: 70, elevationGain: 3500, totalCutoffHrs: 19,  terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition"),DSQ("power_bank")],
        recommendedGear: ["gaiter","electrolyte","anti_chafe","blister_kit","trekking_pole"] },
    },
  }},

  // DUT 2026
  { raceId: "dut", editionId: "dut_2026", doc: {
    displayName: "DUT 2026",
    announcedDate: "2025-12-01", currentRaceDate: "2026-03-27",
    status: "completed", postponedFrom: null, notes: null,
    raceBookVersion: "v3", raceBookUpdatedAt: now(),
    distances: {
      "5k":   { distanceKm: 5,   elevationGain: 150,  totalCutoffHrs: 2,    terrainType: "moderate",  isMultiDay: false,
        mandatoryGear: [DSQ("phone")], recommendedGear: ["cap","sunscreen"] },
      "15k":  { distanceKm: 15,  elevationGain: 700,  totalCutoffHrs: 5,    terrainType: "moderate",  isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("water_1l")], recommendedGear: ["cap","sunscreen","electrolyte"] },
      "21k":  { distanceKm: 21,  elevationGain: 1200, totalCutoffHrs: 7,    terrainType: "moderate",  isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("water_1l")], recommendedGear: ["cap","electrolyte","anti_chafe"] },
      "50k":  { distanceKm: 50,  elevationGain: 2800, totalCutoffHrs: 14.5, terrainType: "moderate",  isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition"),DSQ("backup_battery"),DSQ("cup")],
        recommendedGear: ["gaiter","trekking_pole","electrolyte","anti_chafe"] },
      "75k":  { distanceKm: 75,  elevationGain: 4000, totalCutoffHrs: 19,   terrainType: "moderate",  isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition"),DSQ("backup_battery"),DSQ("cup"),DSQ("power_bank")],
        recommendedGear: ["gaiter","trekking_pole","electrolyte","anti_chafe","thermal_layer"] },
      "100k": { distanceKm: 100, elevationGain: 5156, totalCutoffHrs: 26,   terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition"),DSQ("backup_battery"),DSQ("cup"),DSQ("power_bank")],
        recommendedGear: ["gaiter","trekking_pole","thermal_layer","blister_kit","anti_chafe","gloves"] },
    },
  }},

  // BIDOUP 2026
  { raceId: "bidoup", editionId: "bidoup_2026", doc: {
    displayName: "Bidoup 2026",
    announcedDate: "2026-08-01", currentRaceDate: "2026-11-20",
    status: "announced", postponedFrom: null, notes: null,
    raceBookVersion: "v1", raceBookUpdatedAt: now(),
    distances: {
      "10k": { distanceKm: 10, elevationGain: 500,  totalCutoffHrs: 4,  terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("water_1l")], recommendedGear: ["gaiter"] },
      "25k": { distanceKm: 25, elevationGain: 1300, totalCutoffHrs: 8,  terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("water_1l"),DSQ("jacket")], recommendedGear: ["gaiter","electrolyte"] },
      "42k": { distanceKm: 42, elevationGain: 2400, totalCutoffHrs: 13, terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("water_1_5l")],
        recommendedGear: ["gaiter","trekking_pole","electrolyte","anti_chafe"] },
      "70k": { distanceKm: 70, elevationGain: 3800, totalCutoffHrs: 18, terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition")],
        recommendedGear: ["gaiter","trekking_pole","electrolyte","anti_chafe","blister_kit"] },
    },
  }},

  // HGDM 2026
  { raceId: "hgdm", editionId: "hgdm_2026", doc: {
    displayName: "HGDM 2026",
    announcedDate: "2026-01-01", currentRaceDate: "2026-04-10",
    status: "completed", postponedFrom: null, notes: null,
    raceBookVersion: "v2", raceBookUpdatedAt: now(),
    distances: {
      "10k": { distanceKm: 10, elevationGain: 500,  totalCutoffHrs: 4,  terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("water_1l")], recommendedGear: ["cap"] },
      "25k": { distanceKm: 25, elevationGain: 1400, totalCutoffHrs: 8,  terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("water_1l"),DSQ("jacket")], recommendedGear: ["electrolyte","anti_chafe"] },
      "42k": { distanceKm: 42, elevationGain: 2500, totalCutoffHrs: 13, terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("water_1_5l"),DSQ("emergency_blanket")],
        recommendedGear: ["gaiter","electrolyte","anti_chafe","blister_kit"] },
    },
  }},

  // NTCT 2026
  { raceId: "ntct", editionId: "ntct_2026", doc: {
    displayName: "NTCT 2026",
    announcedDate: "2026-05-01", currentRaceDate: "2026-07-12",
    status: "announced", postponedFrom: null, notes: null,
    raceBookVersion: "v1", raceBookUpdatedAt: now(),
    distances: {
      "5k":  { distanceKm: 5,  elevationGain: 80,   totalCutoffHrs: 2,  terrainType: "runnable", isMultiDay: false,
        mandatoryGear: [DSQ("phone")], recommendedGear: ["cap","sunscreen"] },
      "15k": { distanceKm: 15, elevationGain: 600,  totalCutoffHrs: 5,  terrainType: "moderate", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("water_1l")], recommendedGear: ["cap","sunscreen","electrolyte"] },
      "25k": { distanceKm: 25, elevationGain: 1200, totalCutoffHrs: 8,  terrainType: "moderate", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("water_1l")], recommendedGear: ["cap","sunscreen","electrolyte","anti_chafe"] },
      "42k": { distanceKm: 42, elevationGain: 2200, totalCutoffHrs: 12, terrainType: "moderate", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("water_1_5l")],
        recommendedGear: ["cap","sunscreen","electrolyte","anti_chafe","blister_kit"] },
    },
  }},

  // PTS 2026
  { raceId: "pts", editionId: "pts_2026", doc: {
    displayName: "PTS 2026",
    announcedDate: "2026-09-01", currentRaceDate: "2026-12-05",
    status: "announced", postponedFrom: null,
    notes: "PTS 2025 edition was postponed to Jan 2026 due to weather.",
    raceBookVersion: "v1", raceBookUpdatedAt: now(),
    distances: {
      "10k":  { distanceKm: 10,  elevationGain: 650,  totalCutoffHrs: 4.5, terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("water_1l")], recommendedGear: ["gaiter"] },
      "25k":  { distanceKm: 25,  elevationGain: 1500, totalCutoffHrs: 8.5, terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("water_1_5l"),DSQ("jacket"),DSQ("headlamp")],
        recommendedGear: ["gaiter","electrolyte"] },
      "55k":  { distanceKm: 55,  elevationGain: 3500, totalCutoffHrs: 17,  terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch")],
        recommendedGear: ["gaiter","trekking_pole","electrolyte","anti_chafe","blister_kit"] },
      "75k":  { distanceKm: 75,  elevationGain: 4500, totalCutoffHrs: 22,  terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("backup_headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("power_bank")],
        recommendedGear: ["gaiter","trekking_pole","thermal_layer","blister_kit","anti_chafe"] },
      "103k": { distanceKm: 103, elevationGain: 6000, totalCutoffHrs: 30,  terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("backup_headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("power_bank"),DSQ("backup_battery"),DSQ("emergency_medicine")],
        recommendedGear: ["gaiter","trekking_pole","thermal_layer","gloves","blister_kit","anti_chafe"] },
      "100m": { distanceKm: 187, elevationGain: 10000,totalCutoffHrs: 60,  terrainType: "technical", isMultiDay: true,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("backup_headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("power_bank"),DSQ("backup_battery"),DSQ("emergency_medicine"),DSQ("thermal_pants")],
        recommendedGear: ["gaiter","trekking_pole","thermal_layer","gloves","blister_kit","spare_laces"] },
      "250k": { distanceKm: 250, elevationGain: 16000,totalCutoffHrs: 90,  terrainType: "technical", isMultiDay: true,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("backup_headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_2l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("power_bank"),DSQ("backup_battery"),DSQ("emergency_medicine"),DSQ("thermal_pants"),DSQ("first_aid_kit")],
        recommendedGear: ["gaiter","trekking_pole","thermal_layer","gloves","blister_kit","spare_laces","anti_chafe"] },
    },
  }},

  // BYS 2026
  { raceId: "bys", editionId: "bys_2026", doc: {
    displayName: "BYS 2026",
    announcedDate: "2025-12-01", currentRaceDate: "2026-03-05",
    status: "completed", postponedFrom: null, notes: null,
    raceBookVersion: "v2", raceBookUpdatedAt: now(),
    distances: {
      "10k":  { distanceKm: 10,  elevationGain: 700,  totalCutoffHrs: 4,  terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("water_1l")], recommendedGear: ["gaiter"] },
      "30k":  { distanceKm: 30,  elevationGain: 2200, totalCutoffHrs: 10, terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("water_1_5l")],
        recommendedGear: ["gaiter","trekking_pole","electrolyte"] },
      "50k":  { distanceKm: 50,  elevationGain: 3500, totalCutoffHrs: 14.5,terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("backup_battery")],
        recommendedGear: ["gaiter","trekking_pole","electrolyte","anti_chafe","blister_kit"] },
      "70k":  { distanceKm: 70,  elevationGain: 5493, totalCutoffHrs: 20, terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("backup_battery"),DSQ("power_bank")],
        recommendedGear: ["gaiter","trekking_pole","electrolyte","anti_chafe","blister_kit","thermal_layer"] },
      "100k": { distanceKm: 100, elevationGain: 8750, totalCutoffHrs: 34, terrainType: "technical", isMultiDay: false,
        mandatoryGear: [DSQ("phone"),DSQ("headlamp"),DSQ("backup_headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("backup_battery"),DSQ("power_bank"),DSQ("emergency_medicine")],
        recommendedGear: ["gaiter","trekking_pole","thermal_layer","gloves","blister_kit","anti_chafe","spare_laces"] },
    },
  }},
];

// ── SEED ──────────────────────────────────────────────────────────────────────

async function seed() {
  console.log("🌱 Seeding regions...");
  for (const { id, ...data } of REGIONS) {
    await upsert(db.doc(`regions/${id}`), data);
  }

  console.log("\n🌱 Seeding race events...");
  for (const { id, ...data } of RACE_EVENTS) {
    await upsert(db.doc(`raceEvents/${id}`), data);
  }

  console.log("\n🌱 Seeding editions...");
  for (const { raceId, editionId, doc: editionData } of EDITIONS) {
    await upsert(db.doc(`raceEvents/${raceId}/editions/${editionId}`), editionData);
  }

  const totalDistances = EDITIONS.reduce((sum, e) => sum + Object.keys(e.doc.distances).length, 0);
  console.log(`\n✅ Seed complete.`);
  console.log(`   ${REGIONS.length} regions`);
  console.log(`   ${RACE_EVENTS.length} race events`);
  console.log(`   ${EDITIONS.length} editions`);
  console.log(`   ${totalDistances} distance configs`);
  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});