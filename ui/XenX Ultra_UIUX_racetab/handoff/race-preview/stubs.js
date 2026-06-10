/* ZenX Ultra — RacePage preview backend stub.
   Replaces Firebase + db layer with an in-memory store seeded with realistic sample data
   (UTMB + VMM + DLUT + a completed race). All RacePage/ChecklistPage/RaceOutcomePanel LOGIC
   runs unchanged against these; only persistence/network is stubbed. Engines (engines.js)
   are real and compute live off this data. */

const UID = "demo-athlete";

// ── Firebase-ish singletons ──────────────────────────────────────────────────
const db   = { __stub: true };
const auth = { currentUser: { uid: UID } };

// ── Athlete profile (raw) + computed features ────────────────────────────────
const SAMPLE_PROFILE_RAW = {
  physiology:   { height: 175, weight: 65, age: 34, sex: "male" },
  experience:   { level: "advanced", ultraCount: 6, trainingAge: 8, longestRaceKm: 110 },
  footMorphology: { footWidth: "standard", archType: "neutral", pronation: "neutral" },
  injuries:     [],
  gutProfile:   { gelTolerance: "moderate", realFoodRaceOk: true, liquidCarbsOk: true, preferredSplit: null, sensitivity: "normal" },
  kcalPerHour:  240,
};
SAMPLE_PROFILE_RAW._features = computeAthleteFeatures(SAMPLE_PROFILE_RAW);

// ── Weekly signal ────────────────────────────────────────────────────────────
const SAMPLE_WEEKLY = {
  weekId: getWeekId(),
  weekStart: "2026-08-24",
  totalDistance: 74, totalVertical: 3200, longestRunKm: 31, sessionCount: 6,
  fuelingProfile: { kcalPerHour: 240, hydrationMlPerHour: 520, gutSensitivity: "normal" },
  _features: {
    overallWeeklyReadiness: 64, longRunReadinessScore: 73, verticalStressIndex: 67,
    weeklyLoadDensity: 58, avgFuelingFrequencyMin: 45,
  },
};

// ── Weather + env features (UTMB · Chamonix forecast) ─────────────────────────
const UTMB_WEATHER = {
  tempCelsius: 8, maxTempCelsius: 16, tempMinCelsius: 2, feelsLikeCelsius: 4,
  humidityPercent: 75, windSpeedKph: 22, precipMmPerHour: 0.4,
  description: "scattered clouds",
  _meta: { source: "forecast", forecastHorizonDays: 5 },
};
const UTMB_ENVFEAT = computeEnvFeatures(UTMB_WEATHER, { altitudeMaxM: 2584, durationEstimateHours: 40 });

// ── UTMB elevation profile (GPX, metres) + checkpoints (registry shape) ──────
const UTMB_ELEV = [1035,1480,1300,1450,2480,1600,1990,1450,2200,1700,1900,1300,2050,1500,2584,1400,1900,1200,1700,1035];

const UTMB_START = "2026-08-28", UTMB_STARTT = "18:00";
function _cot(startDate, startTime, cotHrs) {
  const base = new Date(`${startDate}T${startTime}:00`).getTime();
  const d = new Date(base + cotHrs * 3600 * 1000);
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
const UTMB_CPS = [
  { code:"LES", name:"Les Houches",      km:8,   cot:1.5,  elev:1007, food:true,  bag:false, segGain:120,  lat:45.89, lon:6.80 },
  { code:"SGE", name:"Saint-Gervais",    km:21,  cot:3.5,  elev:807,  food:true,  bag:false, segGain:480 },
  { code:"CON", name:"Les Contamines",   km:31,  cot:5.5,  elev:1167, food:true,  bag:false, segGain:560 },
  { code:"CRO", name:"La Croix du Bonh.",km:44,  cot:8.0,  elev:2479, food:false, bag:false, segGain:1320 },
  { code:"CHA", name:"Les Chapieux",     km:50,  cot:9.5,  elev:1554, food:true,  bag:false, segGain:140 },
  { code:"COL", name:"Col Seigne",       km:64,  cot:13.0, elev:2516, food:false, bag:false, segGain:1190 },
  { code:"COU", name:"Courmayeur",       km:80,  cot:16.5, elev:1190, food:true,  bag:true,  segGain:560 },
  { code:"BER", name:"Refuge Bertone",   km:90,  cot:19.0, elev:1989, food:true,  bag:false, segGain:820 },
  { code:"ARN", name:"Arnouvaz",         km:103, cot:22.0, elev:1769, food:true,  bag:false, segGain:430 },
  { code:"LFO", name:"La Fouly",         km:118, cot:25.5, elev:1600, food:true,  bag:false, segGain:980 },
  { code:"CHX", name:"Champex-Lac",      km:127, cot:28.0, elev:1466, food:true,  bag:true,  segGain:360 },
  { code:"TRI", name:"Trient",           km:142, cot:32.0, elev:1300, food:true,  bag:false, segGain:1080 },
  { code:"VLR", name:"Vallorcine",       km:153, cot:35.5, elev:1260, food:true,  bag:false, segGain:560 },
];
function utmbCheckpointDocs() {
  return UTMB_CPS.map((c, i) => ({
    _cpDocId: "cp" + i, order: i + 1, code: c.code, name: c.name,
    distanceFromStartKm: c.km, segmentElevGain: c.segGain ?? null,
    cutoffArrivalDatetime: _cot(UTMB_START, UTMB_STARTT, c.cot),
    hasServices: c.food, hasDroppingBag: c.bag, assistanceAllowed: true,
    services: c.food ? ["aid_station"] : ["drink_supply"],
    lat: c.lat ?? null, lon: c.lon ?? null, elevationM: c.elev,
  }));
}

// ── Registry gear (UTMB mandatory + recommended) — gearItems shape ───────────
function utmbRegistryRace() {
  return {
    id: "utmb_171", distanceKm: 171, elevationGain: 9900, terrainType: "technical",
    elevationProfile: UTMB_ELEV,
    mandatoryGear: [
      { itemId:"emergency_blanket", penaltyType:"dsq",  nameEn:"Survival blanket 1.4×2m", nameVi:"Chăn cứu thương 1.4×2m", category:"safety", weightG:60,  checklistPriority:"critical", descriptionVi:"Bắt buộc — kiểm tra ở mọi điểm kiểm soát" },
      { itemId:"whistle",           penaltyType:"dsq",  nameEn:"Whistle",                 nameVi:"Còi",                    category:"safety", weightG:10,  checklistPriority:"critical", descriptionVi:"Gắn vào vest dễ lấy" },
      { itemId:"headlamp",          penaltyType:"dsq",  nameEn:"Headlamp + spare batteries", nameVi:"Đèn đầu + pin dự phòng", category:"lighting", weightG:120, checklistPriority:"critical", descriptionVi:"2 đèn khuyến nghị cho 2 đêm" },
      { itemId:"phone_charged",     penaltyType:"dsq",  nameEn:"Mobile phone",            nameVi:"Điện thoại",             category:"communication", weightG:180, checklistPriority:"critical", descriptionVi:"Đăng ký số khẩn cấp BTC" },
      { itemId:"cup",               penaltyType:"dsq",  nameEn:"Cup 15cl",                nameVi:"Ly 15cl",                category:"mandatory", weightG:25, checklistPriority:"high", descriptionVi:"Không có ly dùng một lần tại CP" },
      { itemId:"water_capacity",    penaltyType:"dsq",  nameEn:"Water reserve 1L",        nameVi:"Bình chứa 1 lít nước",   category:"hydration", weightG:80, checklistPriority:"critical", descriptionVi:"Tối thiểu 1L khi rời CP" },
      { itemId:"rain_jacket",       penaltyType:"weather", condition:"weather", nameEn:"Waterproof jacket (hood, 10k/10k)", nameVi:"Áo mưa có mũ (10k/10k)", category:"clothing", weightG:230, checklistPriority:"critical", descriptionVi:"Kích hoạt khi thời tiết xấu" },
      { itemId:"warm_layer",        penaltyType:"weather", condition:"weather", nameEn:"Warm midlayer (long sleeve)", nameVi:"Áo giữ nhiệt dài tay", category:"clothing", weightG:200, checklistPriority:"high", descriptionVi:"Bắt buộc khi BTC bật 'cold weather'" },
    ],
    recommendedGear: [
      { itemId:"trail_poles", nameEn:"Trail poles", nameVi:"Gậy trail", category:"mandatory", weightG:380, checklistPriority:"medium", descriptionVi:"9900m D+ — giảm tải đùi" },
      { itemId:"sunglasses",  nameEn:"Sunglasses",  nameVi:"Kính râm",   category:"clothing",  weightG:25,  checklistPriority:"low",    descriptionVi:"Đoạn ban ngày trên cao" },
    ],
  };
}
function utmbEnrichedGear() {
  const r = utmbRegistryRace();
  return { mandatory: r.mandatoryGear, recommended: r.recommendedGear };
}

// ── In-memory race store ─────────────────────────────────────────────────────
function _rsiFor(structure, environment) {
  return { ...computeRSI(structure, environment), rsiVersion: "2.0", computedAt: new Date() };
}
function daysFromNow(n) { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(8,0,0,0); return d; }

let RACES = (function seed() {
  const utmbStruct = {
    distanceKm:171, verticalGainM:9900, technicalityIndex:8, totalCutoffHrs:46.5,
    startTime:"18:00", startDate:UTMB_START, nightExposurePercent:60, altitudeMaxM:2584,
    altitudeStartM:1035, isMultiDay:true, checkpointCount:13, cpFoodAvailability:"full",
    hasDropBag:true, dropBags:[{ id:"1", kmMark:"80", label:"Courmayeur" },{ id:"2", kmMark:"127", label:"Champex-Lac" }],
    perCpCutoffs:[], terrainType:"technical",
  };
  const utmbEnv = { avgTempCelsius:8, maxTempCelsius:16, humidityPercent:75, windExposure:"exposed",
    weatherCity:"Chamonix", envFeatures:UTMB_ENVFEAT, weatherData:UTMB_WEATHER };

  const vmmStruct = {
    distanceKm:100, verticalGainM:4500, technicalityIndex:6, totalCutoffHrs:28, startTime:"03:00",
    startDate:null, nightExposurePercent:35, altitudeMaxM:1900, altitudeStartM:900, isMultiDay:false,
    checkpointCount:8, cpFoodAvailability:"full", hasDropBag:false, dropBags:[], perCpCutoffs:[], terrainType:"moderate",
  };
  const vmmEnv = { avgTempCelsius:22, maxTempCelsius:30, humidityPercent:85, windExposure:"sheltered" };

  const dlutStruct = {
    distanceKm:70, verticalGainM:2800, technicalityIndex:5, totalCutoffHrs:14, startTime:"04:00",
    startDate:null, nightExposurePercent:12, altitudeMaxM:1700, altitudeStartM:1450, isMultiDay:false,
    checkpointCount:6, cpFoodAvailability:"limited", hasDropBag:false, dropBags:[], perCpCutoffs:[], terrainType:"moderate",
  };
  const dlutEnv = { avgTempCelsius:18, maxTempCelsius:26, humidityPercent:80, windExposure:"moderate" };

  const cbStruct = {
    distanceKm:42, verticalGainM:1900, technicalityIndex:5, totalCutoffHrs:10, startTime:"05:00",
    startDate:null, nightExposurePercent:0, altitudeMaxM:900, altitudeStartM:300, isMultiDay:false,
    checkpointCount:4, cpFoodAvailability:"full", hasDropBag:false, dropBags:[], perCpCutoffs:[], terrainType:"runnable",
  };
  const cbEnv = { avgTempCelsius:24, maxTempCelsius:31, humidityPercent:88, windExposure:"sheltered" };

  return [
    {
      id:"utmb171", eventId:"utmb", editionId:"2026", raceId:"utmb_171",
      _snapshot:{ name:"UTMB®", distanceKm:171, elevationGain:9900, totalCutoffHrs:46.5,
        startDate:UTMB_START, startTime:"18:00", raceCategory:"100M", terrainType:"technical",
        difficultyTier:"SS", runningStones:6, location:"Chamonix", countryCode:"FR",
        startLocation:"Chamonix-Mont-Blanc", isMultiDay:true, elevationProfile:UTMB_ELEV,
        qualifications:[{ body:"utmb", value:6 },{ body:"itra", value:600 }] },
      _staleFlags:{ rsi:false, prediction:false, fueling:false },
      name:"Ultra-Trail du Mont-Blanc", raceDate:daysFromNow(54), status:"registered", raceOrg:"UTMB Group",
      isCustom:false, structure:utmbStruct, environment:utmbEnv, totalCutoffHrs:46.5, startTime:"18:00",
      _rsi:_rsiFor(utmbStruct, utmbEnv), createdAt:new Date(), updatedAt:new Date(),
    },
    {
      id:"vmm100", _snapshot:null, _staleFlags:{ rsi:false, prediction:false, fueling:false },
      name:"Vietnam Mountain Marathon 100", raceDate:daysFromNow(120), status:"registered", raceOrg:"Topas",
      isCustom:true, structure:vmmStruct, environment:vmmEnv, totalCutoffHrs:28, startTime:"03:00",
      _rsi:_rsiFor(vmmStruct, vmmEnv), createdAt:new Date(), updatedAt:new Date(),
    },
    {
      id:"dlut70", _snapshot:null, _staleFlags:{ rsi:false, prediction:false, fueling:false },
      name:"Dalat Ultra Trail 70", raceDate:daysFromNow(190), status:"target", raceOrg:"",
      isCustom:true, structure:dlutStruct, environment:dlutEnv, totalCutoffHrs:14, startTime:"04:00",
      _rsi:_rsiFor(dlutStruct, dlutEnv), createdAt:new Date(), updatedAt:new Date(),
    },
    {
      id:"cbmu42", _snapshot:null, _staleFlags:{ rsi:false, prediction:false, fueling:false },
      name:"Cao Bang Mountain Ultra 42", raceDate:daysFromNow(-26), status:"completed", raceOrg:"",
      isCustom:true, structure:cbStruct, environment:cbEnv, totalCutoffHrs:10, startTime:"05:00",
      fuelingOutcome:{ gelRatioPct:40, gelUnitsUsed:9, gutIssues:"none", realFoodOk:true, liquidCarbsUsed:true },
      _rsi:_rsiFor(cbStruct, cbEnv), createdAt:new Date(), updatedAt:new Date(),
    },
  ];
})();

const RACE_OUTCOMES = {};            // raceId -> outcome
const ENV_SNAPSHOTS = {              // raceId -> snapshot
  utmb171: { envFeatures: UTMB_ENVFEAT, weatherData: UTMB_WEATHER, cityName: "Chamonix", fetchedAt: new Date() },
};

const _delay = (v, ms = 120) => new Promise(res => setTimeout(() => res(v), ms));
const _findRace = id => RACES.find(r => r.id === id);

// ── Race CRUD / status (userRaceDb stubs) ────────────────────────────────────
async function getRaces() { return _delay(RACES.map(r => ({ ...r }))); }
async function addRace(uid, raceData) {
  const rsi = _rsiFor(raceData.structure ?? {}, raceData.environment ?? {});
  const snap = raceData._snapshot ?? { name:raceData.name, distanceKm:raceData.structure?.distanceKm ?? null,
    elevationGain:raceData.structure?.verticalGainM ?? null, totalCutoffHrs:raceData.totalCutoffHrs ?? null,
    startDate:raceData.raceDate ?? null, startTime:raceData.startTime ?? null };
  const id = "race_" + Date.now();
  RACES.push({ id, _snapshot:snap, _staleFlags:{ rsi:false, prediction:false, fueling:false },
    name:raceData.name ?? snap.name, raceDate:raceData.raceDate ?? new Date(), status:raceData.status ?? "target",
    raceOrg:raceData.raceOrg ?? "", isCustom:!raceData.eventId,
    ...(raceData.eventId?{eventId:raceData.eventId}:{}), ...(raceData.editionId?{editionId:raceData.editionId}:{}), ...(raceData.raceId?{raceId:raceData.raceId}:{}),
    structure:raceData.structure ?? {}, environment:raceData.environment ?? {},
    totalCutoffHrs:raceData.totalCutoffHrs ?? null, startTime:raceData.startTime ?? "08:00",
    _rsi:rsi, createdAt:new Date(), updatedAt:new Date() });
  return _delay({ id, rsi });
}
async function updateRace(uid, raceId, raceData) {
  const r = _findRace(raceId);
  if (r) {
    const rsi = _rsiFor(raceData.structure ?? {}, raceData.environment ?? {});
    Object.assign(r, { name:raceData.name ?? r.name, raceDate:raceData.raceDate ?? r.raceDate,
      status:raceData.status ?? r.status, raceOrg:raceData.raceOrg ?? r.raceOrg,
      structure:raceData.structure ?? r.structure, environment:raceData.environment ?? r.environment,
      totalCutoffHrs:raceData.totalCutoffHrs ?? r.totalCutoffHrs, startTime:raceData.startTime ?? r.startTime,
      _snapshot:raceData._snapshot ?? r._snapshot, _rsi:rsi, updatedAt:new Date() });
  }
  return _delay({ id:raceId, rsi:r?._rsi });
}
async function deleteRace(uid, raceId) { RACES = RACES.filter(r => r.id !== raceId); return _delay(true); }
async function updateRaceStatus(uid, raceId, status) { const r=_findRace(raceId); if(r){r.status=status;r.updatedAt=new Date();} return _delay(true); }
async function cancelRace(uid, raceId, reason, notes="") { const r=_findRace(raceId); if(r){r.status="cancelled";r.cancelledReason=reason;r.cancelledNotes=notes;} return _delay(true); }
async function markRaceDNF(uid, raceId, reason, atCp="") { const r=_findRace(raceId); if(r){r.status="dnf";r.dnfReason=reason;r.dnfAtCp=atCp;} return _delay(true); }
async function markRaceDNS(uid, raceId, reason) { const r=_findRace(raceId); if(r){r.status="dns";r.dnsReason=reason;} return _delay(true); }
async function clearStaleFlags(uid, raceId) { const r=_findRace(raceId); if(r){r._staleFlags={rsi:false,prediction:false,fueling:false};} return _delay(true); }
async function saveRaceFuelingOutcome(uid, raceId, outcome) { const r=_findRace(raceId); if(r){r.fuelingOutcome={...outcome};r.status="completed";} return _delay(true); }
async function getRaceHistory() {
  const completed = RACES.filter(r => r.status==="completed" && r.fuelingOutcome?.gelRatioPct != null);
  if (!completed.length) return _delay({ avgGelRatio:null, raceCount:0, races:[] });
  const avg = Math.round(completed.reduce((s,r)=>s+r.fuelingOutcome.gelRatioPct,0)/completed.length);
  return _delay({ avgGelRatio:avg, raceCount:completed.length,
    races:completed.map(r=>({ id:r.id, name:r.name, gelRatioPct:r.fuelingOutcome.gelRatioPct, gutIssues:r.fuelingOutcome.gutIssues })) });
}
async function saveRaceOutcome(uid, raceId, outcome) { RACE_OUTCOMES[raceId] = { ...outcome, raceId }; return _delay(true); }
async function getRaceOutcome(uid, raceId) { return _delay(RACE_OUTCOMES[raceId] ?? null); }

async function loadRaceWithCheckpoints(uid, raceId) {
  const r = _findRace(raceId);
  if (!r) return _delay(null);
  const cps = r.id === "utmb171" ? utmbCheckpointDocs() : [];
  return _delay({ ...r, _checkpoints: cps }, 160);
}

// ── profile / training / environment db stubs ────────────────────────────────
async function getAthleteProfile() { return _delay({ ...SAMPLE_PROFILE_RAW }); }
async function getRecentWeeklySignals() { return _delay([{ ...SAMPLE_WEEKLY }]); }
async function saveEnvironmentSnapshot(uid, raceId, weatherData, envFeatures) {
  ENV_SNAPSHOTS[raceId] = { envFeatures, weatherData, fetchedAt:new Date() }; return _delay(true);
}
async function getEnvironmentSnapshot(uid, raceId) { return _delay(ENV_SNAPSHOTS[raceId] ?? null); }

// ── race registry db stubs (Add-Race 3-step picker) ──────────────────────────
const REGISTRY_EVENTS = [
  { id:"utmb",   nameShort:"UTMB",  nameLong:"Ultra-Trail du Mont-Blanc", location:"Chamonix",  countryCode:"FR", organizer:"UTMB Group" },
  { id:"vmm",    nameShort:"VMM",   nameLong:"Vietnam Mountain Marathon",  location:"Sa Pa",     countryCode:"VN", organizer:"Topas" },
  { id:"dlut",   nameShort:"DLUT",  nameLong:"Dalat Ultra Trail",          location:"Da Lat",    countryCode:"VN", organizer:"Vietnam Trail Series" },
];
const REGISTRY_EDITIONS = {
  utmb:[{ id:"2026", displayName:"2026", eventStartDate:"2026-08-28", eventEndDate:"2026-08-31", status:"open", organizer:"UTMB Group" }],
  vmm: [{ id:"2026", displayName:"2026", eventStartDate:"2026-09-19", eventEndDate:"2026-09-21", status:"open", organizer:"Topas" }],
  dlut:[{ id:"2026", displayName:"2026", eventStartDate:"2026-06-13", eventEndDate:"2026-06-14", status:"open", organizer:"Vietnam Trail Series" }],
};
const REGISTRY_RACES = {
  "utmb|2026":[
    { id:"occ_56",  name:"OCC 56K",  distanceKm:56,  elevationGain:3500, totalCutoffHrs:14.5, startTime:"08:15", startDate:"2026-08-27", raceCategory:"50K",  terrainType:"technical", difficultyTier:"S",  runningStones:2, qualifications:[{body:"utmb",value:2}] },
    { id:"ccc_101", name:"CCC 101K", distanceKm:101, elevationGain:6100, totalCutoffHrs:26.5, startTime:"09:00", startDate:"2026-08-28", raceCategory:"100K", terrainType:"technical", difficultyTier:"S",  runningStones:4, qualifications:[{body:"utmb",value:4}] },
    { id:"utmb_171",name:"UTMB 171K",distanceKm:171, elevationGain:9900, totalCutoffHrs:46.5, startTime:"18:00", startDate:"2026-08-28", raceCategory:"100M", terrainType:"technical", difficultyTier:"SS", runningStones:6, qualifications:[{body:"utmb",value:6},{body:"itra",value:600}] },
  ],
  "vmm|2026":[
    { id:"vmm_42",  name:"VMM 42K",  distanceKm:42,  elevationGain:1900, totalCutoffHrs:11, startTime:"05:00", startDate:"2026-09-19", raceCategory:"50K",  terrainType:"moderate", difficultyTier:"A", runningStones:1 },
    { id:"vmm_100", name:"VMM 100K", distanceKm:100, elevationGain:4500, totalCutoffHrs:28, startTime:"03:00", startDate:"2026-09-19", raceCategory:"100K", terrainType:"moderate", difficultyTier:"S", runningStones:3 },
  ],
  "dlut|2026":[
    { id:"dlut_70", name:"DLUT 70K", distanceKm:70, elevationGain:2800, totalCutoffHrs:14, startTime:"04:00", startDate:"2026-06-13", raceCategory:"50K", terrainType:"moderate", difficultyTier:"A", runningStones:1 },
  ],
};
async function getRaceEvents() { return _delay(REGISTRY_EVENTS.map(e=>({...e}))); }
async function getRaceEditions(eventId) { return _delay((REGISTRY_EDITIONS[eventId] ?? []).map(e=>({...e}))); }
async function getEditionRaces(eventId, editionId) { return _delay((REGISTRY_RACES[`${eventId}|${editionId}`] ?? []).map(r=>({...r}))); }
async function getRegistryRace(eventId, editionId, raceId) {
  if (raceId === "utmb_171") return _delay(utmbRegistryRace());
  const r = (REGISTRY_RACES[`${eventId}|${editionId}`] ?? []).find(x => x.id === raceId);
  return _delay(r ? { ...r, elevationProfile:[], mandatoryGear:[], recommendedGear:[] } : null);
}
async function loadEnrichedGearItems(mandatoryRefs, recommendedRefs) {
  // Preview: UTMB enriched kit when refs present
  if ((mandatoryRefs?.length || recommendedRefs?.length)) return _delay(utmbEnrichedGear());
  return _delay({ mandatory:[], recommended:[] });
}

// ── Firestore shim (path-aware) — used by ChecklistPage + RaceOutcomePanel ────
function collection(_db, ...rest) { return { __path: rest.join("/") }; }
function doc(_db, ...rest) { return { __path: rest.join("/") }; }
function serverTimestamp() { return new Date(); }
async function addDoc(ref, data) { return _delay({ id: "doc_" + Date.now() }); }
async function setDoc(ref, data) { return _delay(true); }
async function updateDoc(ref, data) { return _delay(true); }
async function getDoc(ref) {
  const p = ref.__path || "";
  if (p.includes("ultraProfile")) return _delay({ exists:()=>true, id:"data", data:()=>({ ...SAMPLE_PROFILE_RAW }) });
  const m = p.match(/races\/([^/]+)$/);
  if (m) { const r=_findRace(m[1]); return _delay({ exists:()=>!!r, id:m[1], data:()=> r ? { ...r } : null }); }
  const mo = p.match(/raceOutcomes\/([^/]+)$/);
  if (mo) { const o=RACE_OUTCOMES[mo[1]]; return _delay({ exists:()=>!!o, data:()=>o ?? null }); }
  return _delay({ exists:()=>false, data:()=>null });
}
async function getDocs(ref) {
  const p = ref.__path || "";
  const wrap = arr => ({ docs: arr, empty: arr.length === 0, forEach: cb => arr.forEach(cb) });
  if (/weeklySignals$/.test(p))        return _delay(wrap([{ id:"w1", data:()=>({ ...SAMPLE_WEEKLY }) }]));
  if (/environmentSnapshots$/.test(p)) return _delay(wrap(Object.keys(ENV_SNAPSHOTS).map(id=>({ id, data:()=>({ ...ENV_SNAPSHOTS[id] }) }))));
  if (/predictions$/.test(p))          return _delay(wrap([]));
  if (/coachPlans$/.test(p))           return _delay(wrap([]));
  if (/races$/.test(p))                return _delay(wrap(RACES.map(r=>({ id:r.id, data:()=>({ ...r }) }))));
  return _delay(wrap([]));
}
function query(ref) { return ref; }
function orderBy() { return {}; }
function where() { return {}; }
function limit() { return {}; }

window.RACE_PREVIEW_UID = UID;
