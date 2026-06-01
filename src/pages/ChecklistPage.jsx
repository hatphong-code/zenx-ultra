/**
 * ChecklistPage.jsx
 * ZenX Ultra — Pre-Race Checklist UI
 * Phase: D3-F2 / D3-S4
 * Version: v4.0 — 3-tab model: MANDATORY | RACE PACK | NUTRITION
 *
 * Style: monospace + DM Serif Display, consistent with RacePage/Dashboard
 */

import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLang } from "../lib/i18n/index.jsx";
import { auth, db } from "../firebase";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { computeAthleteFeatures } from "../lib/engines/athleteEngine.js";
import {
  computeChecklist,
  buildChecklistRaceData,
  normalizeRegistryGearItems,
} from "../lib/engines/checklistEngine.js";
import ErrorBanner  from "../components/ui/ErrorBanner.jsx";

// ─────────────────────────────────────────────
// CATEGORY CONFIG
// ─────────────────────────────────────────────

// ── 3-tab model: MANDATORY | RACE PACK | NUTRITION ──────────────────────────
// MANDATORY  — items with penaltyType (DSQ/time) + weather-conditional gear
// RACE PACK  — essential gear without penalty: safety, navigation, clothing, recovery
// NUTRITION  — fueling plan: gels, water, electrolytes, supplements

// Items within MANDATORY tab: grouped by penalty severity then category
const CATEGORY_ORDER_MANDATORY = ["btc_dsq","btc_time","btc_weather","safety","navigation","mandatory"];
// Items within RACE PACK tab
const CATEGORY_ORDER_RACEPACK  = ["safety","navigation","hydration","clothing","footwear","recovery","optional"];
// Items within NUTRITION tab
const CATEGORY_ORDER_NUTRITION = ["gel","solid","hot_food","liquid","electrolyte","supplement"];

const CATEGORY_LABEL = {
  en: {
    // MANDATORY tab groups
    btc_dsq:     "RACE ORG — DISQUALIFICATION",
    btc_time:    "RACE ORG — TIME PENALTY",
    btc_weather: "RACE ORG — WEATHER ACTIVATED",
    // RACE PACK tab
    safety:"SAFETY", navigation:"NAVIGATION", hydration:"HYDRATION CARRY",
    clothing:"CLOTHING", footwear:"FOOTWEAR", recovery:"RECOVERY", optional:"OPTIONAL",
    mandatory:"GENERAL",
    // NUTRITION tab
    gel:"ENERGY GELS", solid:"SOLID FOOD", hot_food:"HOT FOOD", liquid:"HYDRATION",
    electrolyte:"ELECTROLYTES", supplement:"SUPPLEMENTS",
  },
  vi: {
    btc_dsq:     "BAN TỔ CHỨC — BỊ LOẠI",
    btc_time:    "BAN TỔ CHỨC — PHẠT GIỜ",
    btc_weather: "BAN TỔ CHỨC — KHI CÓ THỜI TIẾT XẤU",
    safety:"AN TOÀN", navigation:"DẪN ĐƯỜNG", hydration:"BÌNH NƯỚC",
    clothing:"TRANG PHỤC", footwear:"GIÀY DÉP", recovery:"HỒI PHỤC", optional:"TÙY CHỌN",
    mandatory:"CHUNG",
    gel:"GEL NĂNG LƯỢNG", solid:"THỨC ĂN ĐẶC", hot_food:"ĐỒ ĂN NÓNG", liquid:"NƯỚC UỐNG",
    electrolyte:"ĐIỆN GIẢI", supplement:"BỔ SUNG",
  },
};

// Header colors per category group
const CATEGORY_HEADER_COLOR = {
  btc_dsq:     "#E05555",   // red — DSQ
  btc_time:    "#EF9F27",   // orange — time penalty
  btc_weather: "#6C7EF0",   // indigo — weather conditional
  safety:      "#EF9F27",
  navigation:  "#6C7EF0",
  mandatory:   "#7FA898",
  hydration:   "#6C7EF0",
  clothing:    "#7FA898",
  footwear:    "#7FA898",
  recovery:    "#7FA898",
  optional:    "#4A5E72",
  gel:         "#E05555",
  solid:       "#EF9F27",
  hot_food:    "#EF9F27",
  liquid:      "#6C7EF0",
  electrolyte: "#7FA898",
  supplement:  "#7FA898",
};

const PRIORITY_COLOR = { critical:"#E05555", high:"#EF9F27", medium:"#F7C940", low:"#7FA898" };

// ─────────────────────────────────────────────
// STRINGS
// ─────────────────────────────────────────────

const STR = {
  en: {
    title:"RACE CHECKLIST", selectRace:"SELECT RACE", noRaces:"No upcoming races. Register a race first.",
    tabMandatory:"MANDATORY", tabRacePack:"RACE PACK", tabNutrition:"NUTRITION",
    filterAll:"ALL", filterCritical:"CRITICAL", filterHigh:"HIGH",
    confidence:"CHECKLIST CONFIDENCE", btcBadge:"BTC", zenxBadge:"ZENX",
    dsqBadge:"DSQ", timePenalty:"+TIME", totalKcal:"TOTAL KCAL", totalWater:"WATER CARRY",
    duration:"EST. DURATION", nightRace:"NIGHT SEGMENT", multiDay:"MULTI-DAY",
    distanceLabel:"RACE CATEGORY", checkedOf:"checked", loading:"Computing checklist…",
    noChecklist:"Select a race to generate your pre-race checklist.",
    kcalPerHrReq:"Min kcal/hr required", hydrationMinMl:"Min hydration at start",
    yes:"Yes", no:"No",
  },
  vi: {
    title:"CHECKLIST TRƯỚC RACE", selectRace:"CHỌN RACE", noRaces:"Không có race sắp tới.",
    tabMandatory:"BẮT BUỘC", tabRacePack:"HÀNH LÝ", tabNutrition:"DINH DƯỠNG",
    filterAll:"TẤT CẢ", filterCritical:"QUAN TRỌNG", filterHigh:"CAO",
    confidence:"ĐỘ CHÍNH XÁC CHECKLIST", btcBadge:"BTC", zenxBadge:"ZENX",
    dsqBadge:"DSQ", timePenalty:"+GIỜ", totalKcal:"TỔNG KCAL", totalWater:"NƯỚC MANG",
    duration:"THỜI GIAN ƯỚC TÍNH", nightRace:"CHẠY ĐÊM", multiDay:"NHIỀU NGÀY",
    distanceLabel:"HẠNG RACE", checkedOf:"đã check", loading:"Đang tính checklist…",
    noChecklist:"Chọn race để tạo checklist trước race.",
    kcalPerHrReq:"Kcal/hr tối thiểu", hydrationMinMl:"Nước mang khi xuất phát",
    yes:"Có", no:"Không",
  },
};

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

function fmtHrs(hrs) {
  if (!hrs || isNaN(hrs)) return "—";
  const h = Math.floor(hrs), m = Math.round((hrs - h) * 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function fmtMl(ml) {
  if (!ml) return "—";
  return ml >= 1000 ? `${(ml / 1000).toFixed(1)}L` : `${ml}ml`;
}

function groupByCategory(items, order) {
  const map = {};
  order.forEach(cat => map[cat] = []);
  items.forEach(item => {
    if (map[item.category] !== undefined) map[item.category].push(item);
  });
  return map;
}

function isUpcoming(race) {
  if (!race.raceDate) return true;
  const terminal = ["completed","cancelled","dnf","dns"];
  if (terminal.includes(race.status)) return false;
  try {
    const d = race.raceDate?.toDate ? race.raceDate.toDate() : new Date(race.raceDate);
    const today = new Date(); today.setHours(0,0,0,0);
    return d >= today;
  } catch { return true; }
}

// ─────────────────────────────────────────────
// SUB-COMPONENTS — ZenX style
// ─────────────────────────────────────────────

function ConfidenceMeter({ score, label }) {
  const color = score >= 80 ? "#00C896" : score >= 60 ? "#EF9F27" : "#E05555";
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10 }}>
      <span style={{ fontSize:11, color:"#4A5E72", fontFamily:"monospace", letterSpacing:"0.12em" }}>{label}</span>
      <div style={{ flex:1, height:4, background:"#2D3A4F", borderRadius:2, overflow:"hidden" }}>
        <motion.div initial={{ width:0 }} animate={{ width:`${score}%` }} transition={{ duration:0.6, ease:"easeOut" }}
          style={{ height:"100%", background:color, borderRadius:2 }}/>
      </div>
      <span style={{ fontSize:13, color, fontFamily:"'DM Serif Display',serif", minWidth:36, textAlign:"right" }}>{score}%</span>
    </div>
  );
}

function PriorityDot({ priority }) {
  return <span style={{ display:"inline-block", width:6, height:6, borderRadius:"50%",
    background:PRIORITY_COLOR[priority]||"#7FA898", flexShrink:0, marginTop:2 }}/>;
}

function Badge({ label, color, bg }) {
  return (
    <span style={{ fontSize:9, fontWeight:700, letterSpacing:"0.14em", textTransform:"uppercase",
      padding:"2px 5px", borderRadius:3, color:color||"#fff", background:bg||"#2D3A4F",
      lineHeight:1.4, flexShrink:0, fontFamily:"monospace" }}>
      {label}
    </span>
  );
}

function CheckItem({ item, checked, onToggle }) {
  const isOrgItem = item._source === "registry";
  return (
    <motion.div layout initial={{ opacity:0, y:4 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.18 }}
      onClick={() => onToggle(item.id)}
      style={{ display:"flex", gap:10, padding:"10px 12px", borderRadius:7, cursor:"pointer",
        background: checked ? "rgba(0,200,150,0.05)" : "#1E2535",
        border:`1px solid ${checked ? "rgba(0,200,150,0.2)" : "#2D3A4F"}`,
        marginBottom:6, transition:"background 0.15s, border 0.15s", alignItems:"flex-start" }}>

      {/* Checkbox */}
      <div style={{ width:16, height:16, borderRadius:3, flexShrink:0, marginTop:2,
        border:`1.5px solid ${checked ? "#00C896" : "#2D3A4F"}`,
        background: checked ? "#00C896" : "transparent",
        display:"flex", alignItems:"center", justifyContent:"center", transition:"all 0.15s" }}>
        {checked && <svg width="9" height="7" viewBox="0 0 9 7" fill="none">
          <path d="M1 3.5L3.5 6L8 1" stroke="#080C14" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>}
      </div>

      {/* Content */}
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ display:"flex", alignItems:"flex-start", gap:6, flexWrap:"wrap" }}>
          <PriorityDot priority={item.priority}/>
          <span style={{ fontSize:11, color: checked ? "#4A5E72" : "#E8F2EE",
            fontFamily:"monospace", fontWeight:400, letterSpacing:"0.08em",
            textDecoration: checked ? "line-through" : "none",
            lineHeight:1.4, flex:1, textTransform:"uppercase" }}>
            {item.label}
          </span>
          <span style={{ fontSize:10, color:"#4A5E72", background:"#1A2335",
            borderRadius:3, padding:"1px 5px", fontFamily:"monospace", letterSpacing:"0.04em", flexShrink:0 }}>
            {item.quantity} {item.unit}
          </span>
        </div>

        {/* Badges */}
        <div style={{ display:"flex", gap:4, marginTop:5, flexWrap:"wrap", alignItems:"center" }}>
          {isOrgItem
            ? <Badge label="BTC" color="#fff" bg="#E05555"/>
            : <Badge label="ZENX" color="#00C896" bg="rgba(0,200,150,0.1)"/>}
          {item._penalty === "dsq"  && <Badge label="DSQ"   color="#fff"     bg="#E05555"/>}
          {item._penalty === "time" && <Badge label={s.timePenalty}  color="#EF9F27"  bg="rgba(239,159,39,0.15)"/>}
          {item.kcal > 0 && (
            <span style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace" }}>{item.kcal} kcal</span>
          )}
        </div>

        {/* Note */}
        {item.note && (
          <div style={{ fontSize:11, color:"#4A5E72", marginTop:5, lineHeight:1.5,
            fontFamily:"monospace", letterSpacing:"0.04em" }}>
            {item.note}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function CategorySection({ category, items, checked, onToggle, lang, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  const label = (CATEGORY_LABEL[lang] || CATEGORY_LABEL.en)[category] || category;
  const checkedCount = items.filter(i => checked[i.id]).length;
  const hasCritical  = items.some(i => i.priority === "critical");
  const hasHigh      = items.some(i => i.priority === "high");
  // Use category-specific color if defined, otherwise fallback to priority color
  const headerColor  = CATEGORY_HEADER_COLOR[category]
    ?? (hasCritical ? "#E05555" : hasHigh ? "#EF9F27" : "#7FA898");

  return (
    <div style={{ marginBottom:10 }}>
      <button onClick={() => setOpen(o => !o)}
        style={{ background:"none", border:"none", cursor:"pointer", padding:"0 0 6px",
          display:"flex", alignItems:"center", gap:8, width:"100%" }}>
        <span style={{ fontSize:11, fontWeight:700, letterSpacing:"0.16em",
          textTransform:"uppercase", fontFamily:"monospace",
          color: headerColor }}>{label}</span>
        <span style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace" }}>{checkedCount}/{items.length}</span>
        <span style={{ marginLeft:"auto", fontSize:10, color:"#4A5E72" }}>{open ? "▲" : "▼"}</span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="body" initial={{ height:0, opacity:0 }} animate={{ height:"auto", opacity:1 }}
            exit={{ height:0, opacity:0 }} transition={{ duration:0.2 }} style={{ overflow:"hidden" }}>
            {items.map(item => (
              <CheckItem key={item.id} item={item} checked={!!checked[item.id]} onToggle={onToggle}/>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Meta stat card — matches RacePage predCard stat style
function StatCard({ label, value, accent }) {
  return (
    <div style={{ background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:9, padding:"10px 12px" }}>
      <div style={{ fontSize:10, color:"#4A5E72", fontFamily:"monospace",
        letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:4 }}>{label}</div>
      <div style={{ fontSize:16, color:accent||"#E8F2EE", fontFamily:"'DM Serif Display',serif" }}>{value}</div>
    </div>
  );
}

function TemplateBanner({ templateMeta, s, lang }) {
  if (!templateMeta || templateMeta.isGeneric) return null;
  const notes = lang === "vi" ? templateMeta.notesVi : templateMeta.notes;
  return (
    <div style={{ background:"rgba(224,85,85,0.08)", border:"1px solid rgba(224,85,85,0.25)",
      borderRadius:8, padding:"10px 14px", marginBottom:12 }}>
      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom: notes?.length ? 6 : 0 }}>
        <Badge label="BTC" color="#fff" bg="#E05555"/>
        <span style={{ fontSize:12, color:"#E8F2EE", fontFamily:"monospace",
          letterSpacing:"0.06em", fontWeight:600 }}>
          {templateMeta.orgName}{templateMeta.distanceLabel ? ` · ${templateMeta.distanceLabel.toUpperCase()}` : ""}
        </span>
      </div>
      {notes?.length > 0 && (
        <ul style={{ margin:0, padding:"0 0 0 14px", listStyle:"disc" }}>
          {notes.map((n,i) => (
            <li key={i} style={{ fontSize:11, color:"#7FA898", fontFamily:"monospace",
              letterSpacing:"0.04em", lineHeight:1.6 }}>{n}</li>
          ))}
        </ul>
      )}
      {templateMeta.kcalPerHourRequired && (
        <div style={{ fontSize:11, color:"#EF9F27", fontFamily:"monospace", marginTop:6, letterSpacing:"0.04em" }}>
          ⚠ {s.kcalPerHrReq}: {templateMeta.kcalPerHourRequired} kcal/hr
        </div>
      )}
      {templateMeta.hydrationMinMl && (
        <div style={{ fontSize:11, color:"#6C7EF0", fontFamily:"monospace", marginTop:3, letterSpacing:"0.04em" }}>
          ⬡ {s.hydrationMinMl}: {fmtMl(templateMeta.hydrationMinMl)}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────

export default function ChecklistPage({ uid, activeRaceId, races: racesProp, registryGear = null, checkpoints = [] }) {
  const { t, lang } = useLang();
  const s = STR[lang] || STR.en;

  const [races,          setRaces]          = useState([]);
  const [selectedRaceId, setSelectedRaceId] = useState(null);
  const [checklist,      setChecklist]      = useState(null);
  const [loading,        setLoading]        = useState(false);
  const [error,          setError]          = useState(null);
  const [tab,            setTab]            = useState("mandatory");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [checked,        setChecked]        = useState({});

  // Load races — prefer props from RacePage, fallback self-fetch
  useEffect(() => {
    if (racesProp && racesProp.length > 0) {
      const upcoming = racesProp.filter(isUpcoming);
      upcoming.sort((a,b) => {
        const da = a.raceDate?.toDate ? a.raceDate.toDate() : new Date(a.raceDate||0);
        const db_ = b.raceDate?.toDate ? b.raceDate.toDate() : new Date(b.raceDate||0);
        return da - db_;
      });
      setRaces(upcoming);
      if (activeRaceId && upcoming.find(r => r.id === activeRaceId)) {
        setSelectedRaceId(activeRaceId);
      } else if (upcoming.length === 1) {
        setSelectedRaceId(upcoming[0].id);
      }
      return;
    }
    const resolvedUid = uid || auth.currentUser?.uid;
    if (!resolvedUid) return;
    getDocs(collection(db, "users", resolvedUid, "races"))
      .then(snap => {
        const all = snap.docs.map(d => ({ id:d.id, ...d.data() }));
        const upcoming = all.filter(isUpcoming);
        upcoming.sort((a,b) => {
          const da = a.raceDate?.toDate ? a.raceDate.toDate() : new Date(a.raceDate||0);
          const db_ = b.raceDate?.toDate ? b.raceDate.toDate() : new Date(b.raceDate||0);
          return da - db_;
        });
        setRaces(upcoming);
        if (upcoming.length === 1) setSelectedRaceId(upcoming[0].id);
      })
      .catch(() => setError("Failed to load races."));
  }, [racesProp, activeRaceId, uid]);

  // Compute checklist
  useEffect(() => {
    if (!selectedRaceId) { setChecklist(null); return; }
    const resolvedUid = uid || auth.currentUser?.uid;
    if (!resolvedUid) return;
    setLoading(true); setError(null);

    Promise.all([
      getDoc(doc(db, "users", resolvedUid, "ultraProfile", "data")),
      getDoc(doc(db, "users", resolvedUid, "races", selectedRaceId)),
      getDocs(collection(db, "users", resolvedUid, "weeklySignals")),
      getDocs(collection(db, "users", resolvedUid, "environmentSnapshots")),
      getDocs(collection(db, "users", resolvedUid, "predictions")),
    ]).then(([profileSnap, raceSnap, signalsSnap, envSnap, predSnap]) => {
      const profile = profileSnap.exists() ? profileSnap.data() : {};
      const rawRace = raceSnap.exists() ? { id:selectedRaceId, ...raceSnap.data() } : null;
      if (!rawRace) { setError("Race not found."); setLoading(false); return; }

      // D3-S4: use buildChecklistRaceData when available (registry race with checkpoints)
      // Falls back to manual construction for custom races
      const raceData = selectedRaceId === activeRaceId && checkpoints.length > 0
        ? buildChecklistRaceData({ ...rawRace, _checkpoints: checkpoints })
        : (() => {
            const s2 = rawRace.structure || {};
            const distanceKm    = Number(s2.distanceKm    ?? rawRace.distanceKm    ?? 50);
            const elevationGain = Number(s2.verticalGainM ?? rawRace.elevationGain ?? 2000);
            const techIdx       = Number(s2.technicalityIndex ?? 5);
            const terrainType   = techIdx >= 7 ? "technical" : techIdx >= 4 ? "moderate" : "runnable";
            return {
              ...rawRace, distanceKm, elevationGain, terrainType,
              isMultiDay:           s2.isMultiDay           ?? rawRace.isMultiDay ?? false,
              checkpointCount:      Number(s2.checkpointCount ?? 5),
              cpFoodAvailability:   s2.cpFoodAvailability   ?? "full",
              nightExposurePercent: Number(s2.nightExposurePercent ?? 0),
              startTime:            rawRace.startTime        ?? "08:00",
              raceOrg:              rawRace.raceOrg          ?? "",
            };
          })();

      const athleteFeatures = computeAthleteFeatures(profile);

      const signals = signalsSnap.docs.map(d => d.data());
      signals.sort((a,b) => (b.weekStart||"").localeCompare(a.weekStart||""));
      const fuelingProfile = signals[0]?.fuelingProfile
        || { kcalPerHour:profile.kcalPerHour||220, hydrationMlPerHour:500,
             gutSensitivity:profile.gutProfile?.sensitivity||"normal" };

      const envDoc     = envSnap.docs.find(d => d.id === selectedRaceId);
      const envFeatures = envDoc?.data()?.envFeatures || raceData?.environment?.envFeatures || null;

      const predDocs = predSnap.docs.filter(d => d.data().raceId === selectedRaceId);
      predDocs.sort((a,b) => (b.data().createdAt||"").localeCompare(a.data().createdAt||""));
      const prediction = predDocs[0]?.data() || null;

      // D3-S4: normalize enriched registry gear into ChecklistItem format before engine
      const activeRegistryGear = selectedRaceId === activeRaceId ? registryGear : null;
      const normalizedRegistryGear = activeRegistryGear
        ? normalizeRegistryGearItems(
            activeRegistryGear.mandatory   ?? [],
            activeRegistryGear.recommended ?? [],
            lang
          )
        : null;

      const result = computeChecklist({
        raceData,
        athleteFeatures,
        envFeatures,
        fuelingProfile,
        prediction,
        registryGear: normalizedRegistryGear,
        lang,
      });

      // Tag _source — registry items have source:"registry" set by normalizeRegistryGearItems
      // engine items have no source field; tag them as "engine"
      const registryIds = new Set(
        normalizedRegistryGear
          ? [
              ...(normalizedRegistryGear.mandatory   ?? []),
              ...(normalizedRegistryGear.recommended ?? []),
            ].map(i => i.id)
          : []
      );
      const tagSource = items => items.map(item => ({
        ...item,
        _source:  registryIds.has(item.id) ? "registry" : "engine",
        _penalty: (item.penalty ?? item._penalty ?? item.penaltyType ?? "").toString()
          .toLowerCase().replace(/^penalty[._]/i, "") || null,
      }));
      if (result.gear?.items)      result.gear.items      = tagSource(result.gear.items);
      if (result.nutrition?.items) result.nutrition.items = tagSource(result.nutrition.items);

      // Patch templateMeta.orgName with the actual race name from snapshot
      // checklistEngine hardcodes "Race Registry" — override with real name here
      if (result.templateMeta && !result.templateMeta.isGeneric) {
        const raceName = rawRace?._snapshot?.name ?? rawRace?.name ?? null;
        if (raceName) {
          result.templateMeta = { ...result.templateMeta, orgName: raceName };
          if (result.gear?.templateMeta) result.gear.templateMeta = result.templateMeta;
        }
      }

      setChecklist(result);
      setChecked({});
    }).catch(err => { console.error(err); setError("Failed to compute checklist."); })
      .finally(() => setLoading(false));
  }, [selectedRaceId, registryGear, checkpoints, lang]);

  const toggleCheck = id => setChecked(p => ({ ...p, [id]: !p[id] }));

  // ── Split gear items into MANDATORY tab vs RACE PACK tab ────────────────────
  // MANDATORY: registry items with penalty (DSQ/time/weather) + nutrition-category items from registry
  // RACE PACK: engine-computed essential gear without penalty
  const { mandatoryTabItems, racePackItems } = useMemo(() => {
    const all = checklist?.gear?.items ?? [];
    const mandatory = [];
    const racePack  = [];
    all.forEach(item => {
      const isPenalty  = item._source === "registry" && (item._penalty === "dsq" || item._penalty === "time");
      const isWeather  = item._source === "registry" && item._penalty === "weather";
      const isRegistry = item._source === "registry";
      if (isPenalty || isWeather || isRegistry) mandatory.push(item);
      else racePack.push(item);
    });
    return { mandatoryTabItems: mandatory, racePackItems: racePack };
  }, [checklist]);

  // Group MANDATORY items into btc_dsq / btc_time / btc_weather buckets
  const filteredMandatory = useMemo(() => {
    let items = mandatoryTabItems;
    if (priorityFilter !== "all") items = items.filter(i => i.priority === priorityFilter);
    // Map each item to a display bucket
    const buckets = { btc_dsq: [], btc_time: [], btc_weather: [] };
    items.forEach(item => {
      if (item._penalty === "dsq")     buckets.btc_dsq.push(item);
      else if (item._penalty === "time")    buckets.btc_time.push(item);
      else if (item._penalty === "weather") buckets.btc_weather.push(item);
      else                                  buckets.btc_dsq.push(item); // registry, no specific penalty → treat as DSQ-level
    });
    return buckets;
  }, [mandatoryTabItems, priorityFilter]);

  const filteredRacePack = useMemo(() => {
    if (!racePackItems.length) return {};
    let items = racePackItems;
    if (priorityFilter !== "all") items = items.filter(i => i.priority === priorityFilter);
    return groupByCategory(items, CATEGORY_ORDER_RACEPACK);
  }, [racePackItems, priorityFilter]);

  const filteredNutrition = useMemo(() => {
    if (!checklist?.nutrition?.items) return {};
    let items = checklist.nutrition.items;
    if (priorityFilter !== "all") items = items.filter(i => i.priority === priorityFilter);
    return groupByCategory(items, CATEGORY_ORDER_NUTRITION);
  }, [checklist, priorityFilter]);

  const activeItems = tab === "mandatory" ? filteredMandatory
                    : tab === "racepack"  ? filteredRacePack
                    : filteredNutrition;
  const activeOrder = tab === "mandatory" ? CATEGORY_ORDER_MANDATORY
                    : tab === "racepack"  ? CATEGORY_ORDER_RACEPACK
                    : CATEGORY_ORDER_NUTRITION;
  const totalItems   = Object.values(activeItems).reduce((s,a) => s + a.length, 0);
  const checkedCount = Object.values(activeItems).reduce((s,a) => s + a.filter(i => checked[i.id]).length, 0);

  const nutritionMeta = checklist?.nutrition?.meta || {};
  const gearMeta      = checklist?.gear?.meta || {};
  const templateMeta  = checklist?.templateMeta || null;

  // ── RENDER ──────────────────────────────────
  return (
    <div style={{ paddingBottom:32 }}>

      {/* Race Selector */}
      <div style={{ marginBottom:14 }}>
        {races.length === 0 ? (
          <p style={{ fontSize:13, color:"#7FA898", fontFamily:"monospace",
            textAlign:"center", padding:"32px 0", letterSpacing:"0.04em" }}>{s.noRaces}</p>
        ) : (
          <select value={selectedRaceId||""} onChange={e => setSelectedRaceId(e.target.value||null)}
            style={{ width:"100%", background:"#1E2535", border:"1px solid #2D3A4F", borderRadius:7,
              color:"#E8F2EE", fontSize:13, padding:"10px 12px", outline:"none",
              fontFamily:"monospace", letterSpacing:"0.04em", cursor:"pointer" }}>
            <option value="">{s.selectRace}</option>
            {races.map(r => {
              const name = r.name || r.raceName || r.id;
              const km   = r.structure?.distanceKm || r.distanceKm || "";
              let dateStr = "";
              if (r.raceDate) {
                try {
                  const d = r.raceDate?.toDate ? r.raceDate.toDate() : new Date(r.raceDate);
                  dateStr = d.toISOString().split("T")[0];
                } catch {}
              }
              return (
                <option key={r.id} value={r.id}>
                  {name}{dateStr ? ` · ${dateStr}` : ""}{km ? ` · ${km}km` : ""}
                </option>
              );
            })}
          </select>
        )}
      </div>

      <ErrorBanner message={error}/>

      {loading && (
        <p style={{ fontSize:12, color:"#4A5E72", fontFamily:"monospace",
          textAlign:"center", padding:"24px 0", letterSpacing:"0.08em" }}>{s.loading}</p>
      )}

      {!loading && !checklist && !error && (
        <p style={{ fontSize:13, color:"#7FA898", fontFamily:"monospace",
          textAlign:"center", padding:"32px 0", letterSpacing:"0.04em" }}>{s.noChecklist}</p>
      )}

      {!loading && checklist && (
        <>
          {/* Confidence */}
          <div style={{ marginBottom:12 }}>
            <ConfidenceMeter score={checklist.confidence} label={s.confidence}/>
          </div>

          {/* Template banner */}
          <TemplateBanner templateMeta={templateMeta} s={s} lang={lang}/>

          {/* Tabs — 3-tab model: MANDATORY | RACE PACK | NUTRITION */}
          <div style={{ display:"flex", borderBottom:"1px solid #1E2D42", marginBottom:14 }}>
            {[["mandatory", s.tabMandatory], ["racepack", s.tabRacePack], ["nutrition", s.tabNutrition]].map(([id, label]) => {
              const accentColor = id === "mandatory" ? "#E05555" : id === "racepack" ? "#EF9F27" : "#00C896";
              return (
                <button key={id} onClick={() => setTab(id)}
                  style={{ flex:1, padding:"10px 0", background:"none", border:"none",
                    borderBottom:`2px solid ${tab===id ? accentColor : "transparent"}`,
                    color: tab===id ? accentColor : "#7FA898",
                    fontSize:11, letterSpacing:"0.1em", cursor:"pointer",
                    fontFamily:"monospace", fontWeight:700, transition:"all 0.15s" }}>
                  {label}
                </button>
              );
            })}
          </div>

          {/* Meta stats — matches RacePage predCard stat grid */}
          {tab === "nutrition" && (
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:8, marginBottom:12 }}>
              <StatCard label={s.duration}   value={fmtHrs(nutritionMeta.estimatedDurationHrs)} accent="#00C896"/>
              <StatCard label={s.totalKcal}  value={nutritionMeta.totalKcalTarget ? `${nutritionMeta.totalKcalTarget.toLocaleString()} kcal` : "—"}/>
              <StatCard label={s.totalWater} value={fmtMl(nutritionMeta.totalWaterMlTarget)} accent="#6C7EF0"/>
            </div>
          )}
          {(tab === "mandatory" || tab === "racepack") && (
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:8, marginBottom:12 }}>
              <StatCard label={s.nightRace}    value={gearMeta.nightRace ? s.yes : s.no} accent={gearMeta.nightRace ? "#EF9F27" : "#4A5E72"}/>
              <StatCard label={s.multiDay}     value={gearMeta.isMultiDay ? s.yes : s.no} accent={gearMeta.isMultiDay ? "#8B6FD4" : "#4A5E72"}/>
              <StatCard label={s.distanceLabel} value={templateMeta?.distanceLabel ? templateMeta.distanceLabel.toUpperCase() : `${gearMeta.distanceKm||"—"}KM`}/>
            </div>
          )}

          {/* Priority filter */}
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:10, flexWrap:"wrap" }}>
            {[["all",s.filterAll],["critical",s.filterCritical],["high",s.filterHigh]].map(([f,label]) => (
              <button key={f} onClick={() => setPriorityFilter(f)}
                style={{ padding:"4px 10px", borderRadius:4,
                  border:`1px solid ${priorityFilter===f ? "#6C7EF0" : "#2D3A4F"}`,
                  background: priorityFilter===f ? "rgba(108,126,240,0.15)" : "transparent",
                  color: priorityFilter===f ? "#6C7EF0" : "#4A5E72",
                  fontSize:10, fontWeight:700, cursor:"pointer", fontFamily:"monospace",
                  letterSpacing:"0.12em" }}>
                {label}
              </button>
            ))}
            <span style={{ marginLeft:"auto", fontSize:11, color:"#4A5E72",
              fontFamily:"monospace", letterSpacing:"0.04em" }}>
              {checkedCount} / {totalItems} {s.checkedOf}
            </span>
          </div>

          {/* Progress bar */}
          <div style={{ height:3, background:"#2D3A4F", borderRadius:2, marginBottom:14, overflow:"hidden" }}>
            <motion.div animate={{ width: totalItems>0 ? `${(checkedCount/totalItems)*100}%` : "0%" }}
              transition={{ duration:0.4 }}
              style={{ height:"100%", background:"#00C896", borderRadius:2 }}/>
          </div>

          {/* Items */}
          {activeOrder.map(cat => {
            const items = activeItems[cat];
            if (!items || items.length === 0) return null;
            return (
              <CategorySection key={cat} category={cat} items={items}
                checked={checked} onToggle={toggleCheck} lang={lang}
                defaultOpen={["btc_dsq","btc_time","mandatory","safety","gel","liquid"].includes(cat)}/>
            );
          })}
        </>
      )}
    </div>
  );
}