// src/lib/engines/seedRaces.js
// v3.0 — D3-S2: fixed race data, added VHT (Vietnam Highlands Trail by UTMB),
//               added qualifications[], corrected distances for all events
// Run via AdminSeedTab or: node --env-file=.env scripts/runSeed.js

import { getFirestore, doc, setDoc, collection, writeBatch, serverTimestamp } from "firebase/firestore";

// ─── HELPERS ────────────────────────────────────────────────────────────────

function ts(dateStr) {
  // Returns a JS Date for Firestore Timestamp fields
  return new Date(dateStr);
}

function normalizeDifficultyTier(tier) {
  if (tier == null || tier === "") return null;
  const key = String(tier).trim().toUpperCase();
  return ({ 1: "B", 2: "A", 3: "S", 4: "SS", 5: "SS", B: "B", A: "A", S: "S", SS: "SS" }[key]) || key;
}

// ─── CONTINENTS ─────────────────────────────────────────────────────────────

export const SEED_CONTINENTS = [
  { id: "asia",    name: "Châu Á",   nameEn: "Asia",    order: 1 },
  { id: "europe",  name: "Châu Âu",  nameEn: "Europe",  order: 2 },
  { id: "oceania", name: "Châu Đại Dương", nameEn: "Oceania", order: 3 },
  { id: "africa",  name: "Châu Phi", nameEn: "Africa",  order: 4 },
  { id: "americas",name: "Châu Mỹ", nameEn: "Americas", order: 5 },
];

// ─── COUNTRIES ───────────────────────────────────────────────────────────────

export const SEED_COUNTRIES = [
  { code: "VN", name: "Việt Nam",    nameEn: "Vietnam",   continentId: "asia" },
  { code: "TH", name: "Thái Lan",   nameEn: "Thailand",  continentId: "asia" },
  { code: "HK", name: "Hồng Kông",  nameEn: "Hong Kong", continentId: "asia" },
  { code: "CN", name: "China",      nameEn: "China",      continentId: "asia" },
  { code: "MY", name: "Malaysia",   nameEn: "Malaysia",  continentId: "asia" },
  { code: "AU", name: "Australia",  nameEn: "Australia", continentId: "oceania" },
  { code: "FR", name: "Pháp",       nameEn: "France",    continentId: "europe" },
  { code: "OM", name: "Oman",       nameEn: "Oman",      continentId: "asia" },
];

// ─── SERIES ──────────────────────────────────────────────────────────────────

export const SEED_SERIES = [
  {
    id: "utmb_world_series",
    name: "UTMB World Series",
    organizer: "UTMB Group",
    website: "https://utmb.world",
    description: "Global trail running circuit culminating at UTMB Mont-Blanc",
  },
  {
    id: "vts",
    name: "Vietnam Trail Series",
    organizer: "VTS Organization",
    website: null,
    description: "Vietnam's leading trail running series",
  },
  {
    id: "urs",
    name: "Ultra Running Series",
    organizer: "URS Vietnam",
    website: null,
    description: "Ultra Running Series Vietnam",
  },
];

// ─── QUALIFICATION BODIES (denormalized for seed — source of truth in qualificationBodies.js) ──

// qualification entry shape:
// { body: "utmb" | "itra" | "vts" | "urs" | "aim", value: number | null, notes: string | null }

// ─── RACE EVENTS + EDITIONS + RACES ──────────────────────────────────────────

export const SEED_RACE_EVENTS = [

  // ══════════════════════════════════════════════════════
  // VIETNAM MOUNTAIN MARATHON (VMM)
  // ══════════════════════════════════════════════════════
  {
    eventId: "vmm",
    event: {
      nameShort: "VMM",
      nameLong: "Vietnam Mountain Marathon",
      countryCode: "VN",
      location: "Sapa, Lào Cai",
      seriesId: "vts",
      characterNotes: "Iconic annual race through Sapa rice terraces and mountain villages",
      tags: ["mountain", "cultural", "rice-terraces", "flagship"],
    },
    editions: [
      {
        editionId: "vmm_2026",
        edition: {
          displayName: "VMM 2026",
          eventStartDate: "2026-09-19",
          eventEndDate: "2026-09-21",
          organizer: "Topas Adventure Vietnam",
          website: "https://vietnammountainmarathon.com",
          status: "announced",
          postponedFrom: null,
          notes: null,
        },
        races: [
          {
            raceId: "vmm_2026_10k",
            name: "VMM 10K",
            distanceKm: 10,
            elevationGain: 350,
            totalCutoffHrs: 3,
            startDate: "2026-09-21",
            startTime: "07:00",
            startLocation: "Sapa Town",
            finishLocation: "Sapa Town",
            terrainType: "moderate",
            isMultiDay: false,
            difficultyTier: 1,
            raceCategory: "10K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "water_bottle", penaltyType: "dsq" },
            ],
            recommendedGear: [],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vmm_2026_21k",
            name: "VMM 21K",
            distanceKm: 21,
            elevationGain: 850,
            totalCutoffHrs: 5,
            startDate: "2026-09-20",
            startTime: "06:30",
            startLocation: "Sapa Town",
            finishLocation: "Sapa Town",
            terrainType: "moderate",
            isMultiDay: false,
            difficultyTier: 2,
            raceCategory: "20K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "headlamp", penaltyType: "time_penalty" },
            ],
            recommendedGear: ["poles"],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vmm_2026_50k",
            name: "VMM 50K",
            distanceKm: 50,
            elevationGain: 2800,
            totalCutoffHrs: 14,
            startDate: "2026-09-19",
            startTime: "05:00",
            startLocation: "Sapa Town",
            finishLocation: "Sapa Town",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 3,
            raceCategory: "50K",
            runningStones: null,
            qualifications: [
              { body: "vts", value: null, notes: null },
            ],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters"],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vmm_2026_100k",
            name: "VMM 100K",
            distanceKm: 100,
            elevationGain: 5500,
            totalCutoffHrs: 26,
            startDate: "2026-09-19",
            startTime: "04:00",
            startLocation: "Sapa Town",
            finishLocation: "Sapa Town",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 4,
            raceCategory: "100K",
            runningStones: null,
            qualifications: [
              { body: "vts", value: null, notes: null },
            ],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
              { itemId: "rain_jacket", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters", "spare_battery"],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vmm_2026_100m",
            name: "VMM 100M",
            distanceKm: 168,
            elevationGain: 9500,
            totalCutoffHrs: 54,
            startDate: "2026-09-19",
            startTime: "04:00",
            startLocation: "Sapa Town",
            finishLocation: "Sapa Town",
            terrainType: "technical",
            isMultiDay: true,
            difficultyTier: 5,
            raceCategory: "100M",
            runningStones: null,
            qualifications: [
              { body: "vts", value: null, notes: null },
            ],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
              { itemId: "rain_jacket", penaltyType: "dsq" },
              { itemId: "poles", penaltyType: "recommended" },
            ],
            recommendedGear: ["poles", "gaiters", "spare_battery", "drop_bag"],
            specialRules: ["drop_bag_allowed"],
            dataPhase: "announced",
          },
        ],
      },
    ],
  },

  // ══════════════════════════════════════════════════════
  // VIETNAM TRAIL MARATHON (VTM) — Da Lat
  // ══════════════════════════════════════════════════════
  {
    eventId: "vtm",
    event: {
      nameShort: "VTM",
      nameLong: "Vietnam Trail Marathon",
      countryCode: "VN",
      location: "Đà Lạt, Lâm Đồng",
      seriesId: null,
      characterNotes: "Da Lat highlands trail race through pine forests and lakes",
      tags: ["mountain", "dalat", "pine-forest"],
    },
    editions: [
      {
        editionId: "vtm_2026",
        edition: {
          displayName: "VTM 2026",
          eventStartDate: "2026-04-25",
          eventEndDate: "2026-04-27",
          organizer: "Vietnam Trail Marathon",
          website: null,
          status: "completed",
          postponedFrom: null,
          notes: null,
        },
        races: [
          {
            raceId: "vtm_2026_5k",
            name: "VTM 5K",
            distanceKm: 5,
            elevationGain: 150,
            totalCutoffHrs: 2,
            startDate: "2026-04-27",
            startTime: "07:00",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "runnable",
            isMultiDay: false,
            difficultyTier: 1,
            raceCategory: "5K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [],
            recommendedGear: [],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vtm_2026_10k",
            name: "VTM 10K",
            distanceKm: 10,
            elevationGain: 350,
            totalCutoffHrs: 3,
            startDate: "2026-04-27",
            startTime: "07:00",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "runnable",
            isMultiDay: false,
            difficultyTier: 1,
            raceCategory: "10K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [],
            recommendedGear: [],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vtm_2026_21k",
            name: "VTM 21K",
            distanceKm: 21,
            elevationGain: 900,
            totalCutoffHrs: 5,
            startDate: "2026-04-26",
            startTime: "06:30",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "moderate",
            isMultiDay: false,
            difficultyTier: 2,
            raceCategory: "20K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "water_bottle", penaltyType: "dsq" },
            ],
            recommendedGear: [],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vtm_2026_42k",
            name: "VTM 42K",
            distanceKm: 42,
            elevationGain: 2000,
            totalCutoffHrs: 10,
            startDate: "2026-04-26",
            startTime: "05:30",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "moderate",
            isMultiDay: false,
            difficultyTier: 3,
            raceCategory: "50K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles"],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vtm_2026_70k",
            name: "VTM 70K",
            distanceKm: 70,
            elevationGain: 3500,
            totalCutoffHrs: 18,
            startDate: "2026-04-25",
            startTime: "05:00",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 4,
            raceCategory: "100K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters"],
            specialRules: [],
            dataPhase: "announced",
          },
        ],
      },
    ],
  },

  // ══════════════════════════════════════════════════════
  // VIETNAM JUNGLE MARATHON (VJM)
  // ══════════════════════════════════════════════════════
  {
    eventId: "vjm",
    event: {
      nameShort: "VJM",
      nameLong: "Vietnam Jungle Marathon",
      countryCode: "VN",
      location: "Pù Luông, Thanh Hóa",
      seriesId: null,
      characterNotes: "Remote jungle race through Pu Luong Nature Reserve, river crossings",
      tags: ["jungle", "remote", "river-crossing", "nature-reserve"],
    },
    editions: [
      {
        editionId: "vjm_2026",
        edition: {
          displayName: "VJM 2026",
          eventStartDate: "2026-11-14",
          eventEndDate: "2026-11-16",
          organizer: "Topas Adventure Vietnam",
          website: "https://vietnamjunglemarathon.com",
          status: "announced",
          postponedFrom: null,
          notes: null,
        },
        races: [
          {
            raceId: "vjm_2026_10k",
            name: "VJM 10K",
            distanceKm: 10,
            elevationGain: 300,
            totalCutoffHrs: 3,
            startDate: "2026-11-16",
            startTime: "07:00",
            startLocation: "Pù Luông",
            finishLocation: "Pù Luông",
            terrainType: "moderate",
            isMultiDay: false,
            difficultyTier: 1,
            raceCategory: "10K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [],
            recommendedGear: [],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vjm_2026_21k",
            name: "VJM 21K",
            distanceKm: 21,
            elevationGain: 800,
            totalCutoffHrs: 5,
            startDate: "2026-11-15",
            startTime: "06:30",
            startLocation: "Pù Luông",
            finishLocation: "Pù Luông",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 2,
            raceCategory: "20K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "water_bottle", penaltyType: "dsq" },
            ],
            recommendedGear: [],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vjm_2026_50k",
            name: "VJM 50K",
            distanceKm: 50,
            elevationGain: 2600,
            totalCutoffHrs: 16,
            startDate: "2026-11-14",
            startTime: "05:00",
            startLocation: "Pù Luông",
            finishLocation: "Pù Luông",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 3,
            raceCategory: "50K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters"],
            specialRules: [],
            dataPhase: "announced",
          },
        ],
      },
    ],
  },

  // ══════════════════════════════════════════════════════
  // DA UT TREK (DUT) — Quang Nam
  // ══════════════════════════════════════════════════════
  {
    eventId: "dut",
    event: {
      nameShort: "DUT",
      nameLong: "Da Ut Trek",
      countryCode: "VN",
      location: "Nam Trà My, Quảng Nam",
      seriesId: "urs",
      characterNotes: "Remote high-altitude race in the southern Annamite mountains",
      tags: ["remote", "high-altitude", "southern-highland"],
    },
    editions: [
      {
        editionId: "dut_2026",
        edition: {
          displayName: "DUT 2026",
          eventStartDate: "2026-03-21",
          eventEndDate: "2026-03-23",
          organizer: "DUT Organization",
          website: null,
          status: "completed",
          postponedFrom: null,
          notes: null,
        },
        races: [
          {
            raceId: "dut_2026_5k",
            name: "DUT 5K",
            distanceKm: 5,
            elevationGain: 200,
            totalCutoffHrs: 2,
            startDate: "2026-03-23",
            startTime: "07:00",
            startLocation: "Nam Trà My",
            finishLocation: "Nam Trà My",
            terrainType: "runnable",
            isMultiDay: false,
            difficultyTier: 1,
            raceCategory: "5K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [],
            recommendedGear: [],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "dut_2026_15k",
            name: "DUT 15K",
            distanceKm: 15,
            elevationGain: 700,
            totalCutoffHrs: 4,
            startDate: "2026-03-23",
            startTime: "06:30",
            startLocation: "Nam Trà My",
            finishLocation: "Nam Trà My",
            terrainType: "moderate",
            isMultiDay: false,
            difficultyTier: 2,
            raceCategory: "10K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "water_bottle", penaltyType: "dsq" },
            ],
            recommendedGear: [],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "dut_2026_50k",
            name: "DUT 50K",
            distanceKm: 50,
            elevationGain: 3200,
            totalCutoffHrs: 14,
            startDate: "2026-03-22",
            startTime: "05:00",
            startLocation: "Nam Trà My",
            finishLocation: "Nam Trà My",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 3,
            raceCategory: "50K",
            runningStones: null,
            qualifications: [
              { body: "urs", value: null, notes: null },
            ],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters"],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "dut_2026_75k",
            name: "DUT 75K",
            distanceKm: 75,
            elevationGain: 4800,
            totalCutoffHrs: 22,
            startDate: "2026-03-21",
            startTime: "04:30",
            startLocation: "Nam Trà My",
            finishLocation: "Nam Trà My",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 4,
            raceCategory: "100K",
            runningStones: null,
            qualifications: [
              { body: "urs", value: null, notes: null },
            ],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
              { itemId: "rain_jacket", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters"],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "dut_2026_100k",
            name: "DUT 100K",
            distanceKm: 100,
            elevationGain: 6500,
            totalCutoffHrs: 30,
            startDate: "2026-03-21",
            startTime: "04:00",
            startLocation: "Nam Trà My",
            finishLocation: "Nam Trà My",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 5,
            raceCategory: "100K",
            runningStones: null,
            qualifications: [
              { body: "urs", value: null, notes: null },
            ],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
              { itemId: "rain_jacket", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters", "spare_battery"],
            specialRules: [],
            dataPhase: "announced",
          },
        ],
      },
    ],
  },

  // ══════════════════════════════════════════════════════
  // BACH YEN SERIES (BYS) — Bach Ma National Park
  // ══════════════════════════════════════════════════════
  {
    eventId: "bys",
    event: {
      nameShort: "BYS",
      nameLong: "Bach Yen Series",
      countryCode: "VN",
      location: "Bạch Mã, Thừa Thiên Huế",
      seriesId: null,
      characterNotes: "Bach Ma National Park — cloud forest, high humidity, technical descents",
      tags: ["cloud-forest", "humid", "technical", "national-park"],
    },
    editions: [
      {
        editionId: "bys_2026",
        edition: {
          displayName: "BYS 2026",
          eventStartDate: "2026-07-11",
          eventEndDate: "2026-07-13",
          organizer: "BYS Organization",
          website: null,
          status: "announced",
          postponedFrom: null,
          notes: null,
        },
        races: [
          {
            raceId: "bys_2026_21k",
            name: "BYS 21K",
            distanceKm: 21,
            elevationGain: 1200,
            totalCutoffHrs: 6,
            startDate: "2026-07-13",
            startTime: "06:00",
            startLocation: "Bạch Mã",
            finishLocation: "Bạch Mã",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 2,
            raceCategory: "20K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "water_bottle", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles"],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "bys_2026_50k",
            name: "BYS 50K",
            distanceKm: 50,
            elevationGain: 3500,
            totalCutoffHrs: 15,
            startDate: "2026-07-12",
            startTime: "05:00",
            startLocation: "Bạch Mã",
            finishLocation: "Bạch Mã",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 3,
            raceCategory: "50K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters"],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "bys_2026_100k",
            name: "BYS 100K",
            distanceKm: 100,
            elevationGain: 7000,
            totalCutoffHrs: 32,
            startDate: "2026-07-11",
            startTime: "04:00",
            startLocation: "Bạch Mã",
            finishLocation: "Bạch Mã",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 5,
            raceCategory: "100K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
              { itemId: "rain_jacket", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters", "spare_battery"],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "bys_2026_100m",
            name: "BYS 100M",
            distanceKm: 168,
            elevationGain: 11000,
            totalCutoffHrs: 56,
            startDate: "2026-07-11",
            startTime: "04:00",
            startLocation: "Bạch Mã",
            finishLocation: "Bạch Mã",
            terrainType: "technical",
            isMultiDay: true,
            difficultyTier: 5,
            raceCategory: "100M",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
              { itemId: "rain_jacket", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters", "spare_battery", "drop_bag"],
            specialRules: ["drop_bag_allowed"],
            dataPhase: "announced",
          },
        ],
      },
    ],
  },

  // ══════════════════════════════════════════════════════
  // PINHATT TRAIL SERIES (PTS) — Da Lat
  // ══════════════════════════════════════════════════════
  {
    eventId: "pts",
    event: {
      nameShort: "PTS",
      nameLong: "Pinhatt Trail Series",
      countryCode: "VN",
      location: "Đà Lạt, Lâm Đồng",
      seriesId: null,
      characterNotes: "Multi-distance Da Lat race known for challenging 182K flagship",
      tags: ["dalat", "multi-distance", "highlands", "pine-forest"],
    },
    editions: [
      {
        editionId: "pts_2025",
        edition: {
          displayName: "PTS 2025",
          eventStartDate: "2025-12-06",
          eventEndDate: "2025-12-08",
          organizer: "Pinhatt Trail Series",
          website: null,
          status: "completed",
          postponedFrom: null,
          notes: null,
        },
        races: [
          {
            raceId: "pts_2025_3k",
            name: "PTS 3K",
            distanceKm: 3,
            elevationGain: 80,
            totalCutoffHrs: 1.5,
            startDate: "2025-12-08",
            startTime: "07:30",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "runnable",
            isMultiDay: false,
            difficultyTier: 1,
            raceCategory: "5K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [],
            recommendedGear: [],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "pts_2025_15k",
            name: "PTS 15K",
            distanceKm: 15,
            elevationGain: 600,
            totalCutoffHrs: 4,
            startDate: "2025-12-08",
            startTime: "06:30",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "moderate",
            isMultiDay: false,
            difficultyTier: 2,
            raceCategory: "10K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "water_bottle", penaltyType: "dsq" },
            ],
            recommendedGear: [],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "pts_2025_55k",
            name: "PTS 55K",
            distanceKm: 51.2, // GPX actual: 51.2km (nominal: 55km)
            elevationGain: 2245, // GPX actual: 2245m cumulative (nominal: 3500m)
            totalCutoffHrs: 15,
            startDate: "2025-12-07",
            startTime: "05:30",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 3,
            raceCategory: "50K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters"],
            specialRules: [],
            dataPhase: "gpx_complete", // GPX verified
            gpxDistanceKm: 51.2,
            gpxElevationGain: 2245,
          },
          {
            raceId: "pts_2025_100k",
            name: "PTS 100K",
            distanceKm: 102.6, // GPX actual
            elevationGain: 4204, // GPX actual cumulative
            totalCutoffHrs: 26,
            startDate: "2025-12-06",
            startTime: "05:00",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 4,
            raceCategory: "100K",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
              { itemId: "rain_jacket", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters", "spare_battery"],
            specialRules: [],
            dataPhase: "gpx_complete",
            gpxDistanceKm: 102.6,
            gpxElevationGain: 4204,
          },
          {
            raceId: "pts_2025_182k",
            name: "PTS 182K",
            distanceKm: 186.8, // GPX actual
            elevationGain: 7302, // GPX actual cumulative
            totalCutoffHrs: 56,
            startDate: "2025-12-06",
            startTime: "04:00",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "technical",
            isMultiDay: true,
            difficultyTier: 5,
            raceCategory: "100M",
            runningStones: null,
            qualifications: [],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
              { itemId: "rain_jacket", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters", "spare_battery", "drop_bag"],
            specialRules: ["drop_bag_allowed"],
            dataPhase: "gpx_complete",
            gpxDistanceKm: 186.8,
            gpxElevationGain: 7302,
          },
        ],
      },
    ],
  },

  // ══════════════════════════════════════════════════════
  // VIETNAM HIGHLANDS TRAIL BY UTMB (VHT) ← NEW D3-S2
  // ══════════════════════════════════════════════════════
  {
    eventId: "vhu",
    event: {
      nameShort: "VHU",
      nameLong: "Vietnam Highlands Trail by UTMB",
      countryCode: "VN",
      location: "Đà Lạt, Lâm Đồng",
      seriesId: "utmb_world_series",
      characterNotes: "Dalat highlands across 4 sacred peaks: Bidoup, Langbiang, Elephant Mountain, Pinhatt. First UTMB World Series race in Vietnam.",
      tags: ["utmb", "dalat", "highlands", "4-peaks", "flagship", "world-series"],
    },
    editions: [
      {
        editionId: "vhu_2027",
        edition: {
          displayName: "VHU 2027",
          eventStartDate: "2027-01-09",
          eventEndDate: "2027-01-10",
          organizer: "Vietnam Highlands Trail / UTMB Group",
          website: "https://vietnamhighlandstrail.com",
          status: "announced",
          postponedFrom: null,
          notes: "First edition — officially part of UTMB World Series as of May 2026",
        },
        races: [
          {
            raceId: "vhu_2027_5k",
            name: "5K Xuanhuong",
            distanceKm: 5,
            elevationGain: 120,
            totalCutoffHrs: 2,
            startDate: "2027-01-10",
            startTime: "07:00",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "runnable",
            isMultiDay: false,
            difficultyTier: 1,
            raceCategory: "5K",
            runningStones: null,
            qualifications: [], // 5K không có Running Stones
            mandatoryGear: [],
            recommendedGear: [],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vhu_2027_10k",
            name: "10K Tuyenlam",
            distanceKm: 11.3,
            elevationGain: 350,
            totalCutoffHrs: 3,
            startDate: "2027-01-09",
            startTime: "07:00",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "runnable",
            isMultiDay: false,
            difficultyTier: 1,
            raceCategory: "10K",
            runningStones: null,
            qualifications: [], // 10K không có Running Stones
            mandatoryGear: [],
            recommendedGear: [],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vhu_2027_20k",
            name: "20K Pinhatt",
            distanceKm: 24.1,
            elevationGain: 1200,
            totalCutoffHrs: 5,
            startDate: "2027-01-09",
            startTime: "07:00",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "moderate",
            isMultiDay: false,
            difficultyTier: 2,
            raceCategory: "20K",
            runningStones: 1,
            qualifications: [
              { body: "utmb", value: 1, notes: "1 Running Stone — UTMB World Series qualifier" },
            ],
            mandatoryGear: [
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "headlamp", penaltyType: "dsq" },
            ],
            recommendedGear: [],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vhu_2027_50k",
            name: "50K Elephant",
            distanceKm: 56.4,
            elevationGain: 2800,
            totalCutoffHrs: 13,
            startDate: "2027-01-09",
            startTime: "06:00",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 3,
            raceCategory: "50K",
            runningStones: 2,
            qualifications: [
              { body: "utmb", value: 2, notes: "2 Running Stones — UTMB World Series qualifier" },
            ],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters"],
            specialRules: [],
            dataPhase: "announced",
          },
          {
            raceId: "vhu_2027_100k",
            name: "100K Langbiang",
            distanceKm: 104.2,
            elevationGain: 5500,
            totalCutoffHrs: 28,
            startDate: "2027-01-09",
            startTime: "05:00",
            startLocation: "Đà Lạt",
            finishLocation: "Đà Lạt",
            terrainType: "technical",
            isMultiDay: false,
            difficultyTier: 4,
            raceCategory: "100K",
            runningStones: 3,
            qualifications: [
              { body: "utmb", value: 3, notes: "3 Running Stones — UTMB World Series qualifier" },
            ],
            mandatoryGear: [
              { itemId: "headlamp", penaltyType: "dsq" },
              { itemId: "water_bottle", penaltyType: "dsq" },
              { itemId: "emergency_blanket", penaltyType: "dsq" },
              { itemId: "whistle", penaltyType: "dsq" },
              { itemId: "first_aid_kit", penaltyType: "dsq" },
              { itemId: "rain_jacket", penaltyType: "dsq" },
            ],
            recommendedGear: ["poles", "gaiters", "spare_battery"],
            specialRules: [],
            dataPhase: "announced",
          },
        ],
      },
    ],
  },

];

// ─── SEED FUNCTION ────────────────────────────────────────────────────────────

export async function runSeedV3(db, logCallback, options = {}) {
  // Support both call styles:
  //   runSeedV3(db, callback)        ← AdminSeedTab style
  //   runSeedV3(db, { dryRun })      ← script style
  let log, dryRun, verbose;
  if (typeof logCallback === "function") {
    log     = logCallback;
    dryRun  = options.dryRun  ?? false;
    verbose = true;
  } else {
    const opts = logCallback ?? {};
    dryRun  = opts.dryRun  ?? false;
    verbose = opts.verbose ?? true;
    log     = verbose ? (msg) => console.log(msg) : () => {};
  }

  const results = { success: false, counts: { continents:0, countries:0, series:0, events:0, editions:0, races:0, errors:0 }, errors: [] };

  try {
    // 1. Continents
    for (const c of SEED_CONTINENTS) {
      if (!dryRun) await setDoc(doc(db, "continents", c.id), { ...c, updatedAt: serverTimestamp() });
      results.counts.continents++;
      log(`✓ continent: ${c.nameEn}`);
    }

    // 2. Countries
    for (const c of SEED_COUNTRIES) {
      if (!dryRun) await setDoc(doc(db, "countries", c.code), { ...c, updatedAt: serverTimestamp() });
      results.counts.countries++;
      log(`✓ country: ${c.nameEn}`);
    }

    // 3. Series
    for (const s of SEED_SERIES) {
      if (!dryRun) await setDoc(doc(db, "series", s.id), { ...s, updatedAt: serverTimestamp() });
      results.counts.series++;
      log(`✓ series: ${s.name}`);
    }

    // 4. Events + Editions + Races
    for (const { eventId, event, editions } of SEED_RACE_EVENTS) {
      if (!dryRun) {
        await setDoc(doc(db, "raceEvents", eventId), {
          ...event,
          updatedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
        });
      }
      results.counts.events++;
      log(`✓ event: ${eventId} — ${event.nameLong}`);

      for (const { editionId, edition, races } of editions) {
        if (!dryRun) {
          await setDoc(doc(db, "raceEvents", eventId, "editions", editionId), {
            ...edition,
            updatedAt: serverTimestamp(),
            createdAt: serverTimestamp(),
          });
        }
        results.counts.editions++;
        log(`  ✓ edition: ${editionId}`);

        for (const race of races) {
          const { raceId, ...raceData } = race;
          const normalizedRaceData = {
            ...raceData,
            difficultyTier: normalizeDifficultyTier(raceData.difficultyTier),
          };
          if (!dryRun) {
            await setDoc(
              doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId),
              {
                ...normalizedRaceData,
                updatedAt: serverTimestamp(),
                createdAt: serverTimestamp(),
              }
            );
          }
          results.counts.races++;
          const qualStr = raceData.qualifications?.length
            ? ` [${raceData.qualifications.map(q => q.body).join(", ")}]`
            : "";
          log(`    ✓ race: ${raceId} — ${raceData.name}${qualStr}`);
        }
      }
    }

    log(`\n✅ Seed v3 complete:`);
    log(`   ${results.counts.continents} continents, ${results.counts.countries} countries, ${results.counts.series} series`);
    log(`   ${results.counts.events} events, ${results.counts.editions} editions, ${results.counts.races} races`);
    results.success = true;
    return results;

  } catch (err) {
    console.error("Seed error:", err);
    results.errors.push(err.message);
    results.counts.errors = results.errors.length;
    return results;
  }
}

// ─── getSeedSummary — stats for AdminSeedTab display ─────────────────────────

export function getSeedSummary() {
  let editions = 0, races = 0;
  for (const { editions: eds } of SEED_RACE_EVENTS) {
    editions += eds.length;
    for (const { races: rs } of eds) races += rs.length;
  }
  return {
    continents: SEED_CONTINENTS.length,
    countries:  SEED_COUNTRIES.length,
    series:     SEED_SERIES.length,
    events:     SEED_RACE_EVENTS.length,
    editions,
    races,
  };
}
