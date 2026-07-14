/**
 * ChecklistPage.jsx
 * ZenX Ultra — Pre-Race Checklist UI
 * Phase: D3-F2 / D3-S4
 * Version: v4.0 — 3-tab model: MANDATORY | RACE PACK | NUTRITION
 *
 * Style: monospace + Noto Serif Display, consistent with RacePage/Dashboard
 */

import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLang } from "../lib/i18n/index.jsx";
import { auth, db } from "../firebase";
import { collection, getDocs, doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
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
const CATEGORY_ORDER_MANDATORY = ["btc_dsq","btc_time","btc_weather","btc_rec","safety","navigation","mandatory"];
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
    btc_rec:     "RACE ORG — RECOMMENDED",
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
    btc_rec:     "BAN TỔ CHỨC — KHUYẾN NGHỊ",
    safety:"AN TOÀN", navigation:"DẪN ĐƯỜNG", hydration:"BÌNH NƯỚC",
    clothing:"TRANG PHỤC", footwear:"GIÀY DÉP", recovery:"HỒI PHỤC", optional:"TÙY CHỌN",
    mandatory:"CHUNG",
    gel:"GEL NĂNG LƯỢNG", solid:"THỨC ĂN ĐẶC", hot_food:"ĐỒ ĂN NÓNG", liquid:"NƯỚC UỐNG",
    electrolyte:"ĐIỆN GIẢI", supplement:"BỔ SUNG",
  },
};

// Header colors per category group
const CATEGORY_HEADER_COLOR = {
  btc_dsq:     "var(--z-red)",   // red — DSQ
  btc_time:    "var(--z-amber)",   // orange — time penalty
  btc_weather: "var(--z-indigo)",   // indigo — weather conditional
  btc_rec:     "var(--z-accent)",   // teal muted — BTC recommended
  safety:      "var(--z-amber)",
  navigation:  "var(--z-indigo)",
  mandatory:   "var(--z-dim)",
  hydration:   "var(--z-indigo)",
  clothing:    "var(--z-dim)",
  footwear:    "var(--z-dim)",
  recovery:    "var(--z-dim)",
  optional:    "var(--z-dim)",
  gel:         "var(--z-red)",
  solid:       "var(--z-amber)",
  hot_food:    "var(--z-amber)",
  liquid:      "var(--z-indigo)",
  electrolyte: "var(--z-dim)",
  supplement:  "var(--z-dim)",
};

const PRIORITY_COLOR = { critical:"var(--z-red)", high:"var(--z-amber)", medium:"var(--z-yellow)", low:"var(--z-dim)" };

// ─────────────────────────────────────────────
// STRINGS
// ─────────────────────────────────────────────

const STR = {
  en: {
    title:"RACE CHECKLIST", selectRace:"SELECT RACE", noRaces:"No upcoming races. Register a race first.",
    tabMandatory:"MANDATORY", tabRacePack:"RACE PACK", tabNutrition:"NUTRITION",
    filterAll:"ALL", filterBasicKit:"BASIC KIT", filterWeatherKit:"WEATHER KIT",
    filterEssential:"ESSENTIAL", filterOptional:"OPTIONAL",
    confidence:"CHECKLIST CONFIDENCE", btcBadge:"BTC", zenxBadge:"ZENX",
    dsqBadge:"DSQ", timePenalty:"+TIME", totalKcal:"TOTAL KCAL", totalWater:"WATER CARRY",
    duration:"EST. DURATION", checkedOf:"checked", loading:"Computing checklist…",
    noChecklist:"Select a race to generate your pre-race checklist.",
    kcalPerHrReq:"Min kcal/hr required", hydrationMinMl:"Min hydration at start",
    yes:"Yes", no:"No",
    mandatoryCount:"MANDATORY ITEMS", weatherItems:"WEATHER ITEMS", engineItems:"ENGINE ITEMS",
    orgRecItems:"ORG REC ITEMS", progress:"CHECKED",
  },
  vi: {
    title:"CHECKLIST TRƯỚC RACE", selectRace:"CHỌN RACE", noRaces:"Không có race sắp tới.",
    tabMandatory:"BẮT BUỘC", tabRacePack:"HÀNH LÝ", tabNutrition:"DINH DƯỠNG",
    filterAll:"TẤT CẢ", filterBasicKit:"KIT CƠ BẢN", filterWeatherKit:"KIT THỜI TIẾT",
    filterEssential:"QUAN TRỌNG", filterOptional:"TÙY CHỌN",
    confidence:"ĐỘ CHÍNH XÁC CHECKLIST", btcBadge:"BTC", zenxBadge:"ZENX",
    dsqBadge:"DSQ", timePenalty:"+GIỜ", totalKcal:"TỔNG KCAL", totalWater:"NƯỚC MANG",
    duration:"THỜI GIAN ƯỚC TÍNH", checkedOf:"đã check", loading:"Đang tính checklist…",
    noChecklist:"Chọn race để tạo checklist trước race.",
    kcalPerHrReq:"Kcal/hr tối thiểu", hydrationMinMl:"Nước mang khi xuất phát",
    yes:"Có", no:"Không",
    mandatoryCount:"MỤC BẮT BUỘC", weatherItems:"MỤC THỜI TIẾT", engineItems:"MỤC ENGINE",
    orgRecItems:"BTC KHUYẾN NGHỊ", progress:"ĐÃ CHECK",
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
  const color = score >= 80 ? "var(--z-accent)" : score >= 60 ? "var(--z-amber)" : "var(--z-red)";
  return (
    <div style={{ display:"flex", alignItems:"center", gap: "var(--z-space-25)" }}>
      <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily: "var(--z-font-body)", letterSpacing:"0.12em" }}>{label}</span>
      <div style={{ flex:1, height:4, background:"var(--z-border-muted)", borderRadius: "var(--z-radius-sm)", overflow:"hidden" }}>
        <motion.div initial={{ width:0 }} animate={{ width:`${score}%` }} transition={{ duration:0.6, ease:"easeOut" }}
          style={{ height:"100%", background:color, borderRadius: "var(--z-radius-sm)" }}/>
      </div>
      <span style={{ fontSize:13, color, fontFamily:"var(--z-font-serif)", minWidth:36, textAlign:"right" }}>{score}%</span>
    </div>
  );
}

function PriorityDot({ priority }) {
  return <span style={{ display:"inline-block", width:6, height:6, borderRadius:"50%",
    background:PRIORITY_COLOR[priority]||"var(--z-dim)", flexShrink:0, marginTop: "var(--z-space-05)" }}/>;
}

function Badge({ label, color, bg }) {
  return (
    <span style={{ fontSize:9, fontWeight:700, letterSpacing:"0.14em", textTransform:"uppercase",
      padding: "var(--z-space-05) var(--z-space-15)", borderRadius: "var(--z-radius-sm)", color:color||"var(--z-white)", background:bg||"var(--z-border-muted)",
      lineHeight:1.4, flexShrink:0, fontFamily: "var(--z-font-body)" }}>
      {label}
    </span>
  );
}

function CheckItem({ item, checked, onToggle, orgShortName }) {
  const isOrgItem = item._source === "registry";
  const orgLabel  = orgShortName || "ORG";

  const isWeather = item._penalty === "weather_cond" || item._penalty === "weather";

  // Right-side inline tags — plain colored text, no box
  const tags = [];
  if (isOrgItem) tags.push({ text: orgLabel,         color:"var(--z-red)" });
  else           tags.push({ text: "ZenX",            color:"var(--z-accent)" });
  if (item._penalty === "dsq")   tags.push({ text: "DSQ",           color:"var(--z-red)" });
  if (item._penalty === "time")  tags.push({ text: s.timePenalty,   color:"var(--z-amber)" });
  if (isWeather)                 tags.push({ text: "⚡ Weather",     color:"var(--z-indigo)" });
  if (isOrgItem && !item._penalty && !isWeather) tags.push({ text: "Rec", color:"var(--z-accent)" });

  const labelText = item.label
    ? item.label.charAt(0).toUpperCase() + item.label.slice(1).toLowerCase()
    : "";

  return (
    <motion.div layout initial={{ opacity:0, y:4 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.18 }}
      onClick={() => onToggle(item.id)}
      style={{ display:"flex", gap: "var(--z-space-25)", padding: "var(--z-space-25) var(--z-space-3)", borderRadius: "var(--z-radius-sm)", cursor:"pointer",
        background: checked ? "rgba(var(--z-accent-rgb), 0.04)" : "var(--z-panel)",
        border:`1px solid ${checked ? "rgba(var(--z-accent-rgb), 0.15)" : "var(--z-border-muted)"}`,
        marginBottom: "var(--z-space-15)", transition:"background 0.15s, border 0.15s", alignItems:"flex-start" }}>

      {/* Checkbox */}
      <div style={{ width:15, height:15, borderRadius: "var(--z-radius-sm)", flexShrink:0, marginTop: "var(--z-space-1)",
        border:`1.5px solid ${checked ? "var(--z-accent)" : "var(--z-border-muted)"}`,
        background: checked ? "var(--z-accent)" : "transparent",
        display:"flex", alignItems:"center", justifyContent:"center", transition:"all 0.15s" }}>
        {checked && <svg width="8" height="6" viewBox="0 0 9 7" fill="none">
          <path d="M1 3.5L3.5 6L8 1" stroke="var(--z-bg)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>}
      </div>

      {/* Content */}
      <div style={{ flex:1, minWidth:0 }}>

        {/* Single row: dot · label text · tags right */}
        <div style={{ display:"flex", alignItems:"baseline", gap: "var(--z-space-15)", flexWrap:"nowrap" }}>
          <PriorityDot priority={item.priority}/>
          <span style={{ fontSize:12, color: checked ? "var(--z-dim)" : "var(--z-t2)",
            fontFamily: "var(--z-font-body)", fontWeight:400, letterSpacing:"0.03em",
            lineHeight:1.4, flex:1, minWidth:0 }}>
            {labelText}
          </span>
          {/* Tags — plain text, separator · */}
          <span style={{ fontSize:10, fontFamily: "var(--z-font-body)", letterSpacing:"0.06em",
            flexShrink:0, whiteSpace:"nowrap", display:"flex", gap: "var(--z-space-0)", alignItems:"center" }}>
            {tags.map((tag, i) => (
              <span key={i}>
                {i > 0 && <span style={{ color:"var(--z-border-muted)", margin: "var(--z-space-0) var(--z-space-1)" }}>·</span>}
                <span style={{ color: tag.color, fontWeight:600 }}>{tag.text}</span>
              </span>
            ))}
          </span>
        </div>

        {/* Note */}
        {(isOrgItem ? (item.officialNote || item.note) : item.note) && (
          <div style={{ fontSize:11, color: isOrgItem ? "var(--z-dim)" : "var(--z-dim)",
            marginTop: "var(--z-space-1)", lineHeight:1.55, fontFamily: "var(--z-font-body)", letterSpacing:"0.02em",
            paddingLeft: "var(--z-space-35)" }}>
            {isOrgItem ? (item.officialNote || item.note) : item.note}
          </div>
        )}

        {item.kcal > 0 && (
          <span style={{ fontSize:10, color:"var(--z-dim)", fontFamily: "var(--z-font-body)",
            paddingLeft: "var(--z-space-35)", display:"block", marginTop: "var(--z-space-05)" }}>{item.kcal} kcal</span>
        )}
      </div>
    </motion.div>
  );
}

function CategorySection({ category, items, checked, onToggle, lang, defaultOpen, orgShortName }) {
  const [open, setOpen] = useState(defaultOpen);
  const label = (CATEGORY_LABEL[lang] || CATEGORY_LABEL.en)[category] || category;
  const checkedCount = items.filter(i => checked[i.id]).length;
  const hasCritical  = items.some(i => i.priority === "critical");
  const hasHigh      = items.some(i => i.priority === "high");
  // Use category-specific color if defined, otherwise fallback to priority color
  const headerColor  = CATEGORY_HEADER_COLOR[category]
    ?? (hasCritical ? "var(--z-red)" : hasHigh ? "var(--z-amber)" : "var(--z-dim)");

  return (
    <div style={{ marginBottom: "var(--z-space-25)" }}>
      <button onClick={() => setOpen(o => !o)}
        style={{ background:"none", border:"none", cursor:"pointer", padding: "var(--z-space-0) var(--z-space-0) var(--z-space-15)",
          display:"flex", alignItems:"center", gap: "var(--z-space-2)", width:"100%" }}>
        <span style={{ fontSize:11, fontWeight:700, letterSpacing:"0.16em",
          textTransform:"uppercase", fontFamily: "var(--z-font-body)",
          color: headerColor }}>{label}</span>
        <span style={{ fontSize:10, color:"var(--z-dim)", fontFamily: "var(--z-font-body)" }}>{checkedCount}/{items.length}</span>
        <span style={{ marginLeft:"auto", fontSize:10, color:"var(--z-dim)" }}>{open ? "▲" : "▼"}</span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="body" initial={{ height:0, opacity:0 }} animate={{ height:"auto", opacity:1 }}
            exit={{ height:0, opacity:0 }} transition={{ duration:0.2 }} style={{ overflow:"hidden" }}>
            {items.map(item => (
              <CheckItem key={item.id} item={item} checked={!!checked[item.id]} onToggle={onToggle} orgShortName={orgShortName}/>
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
    <div style={{ background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25) var(--z-space-3)" }}>
      <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily: "var(--z-font-body)",
        letterSpacing:"0.1em", textTransform:"uppercase", marginBottom: "var(--z-space-1)" }}>{label}</div>
      <div style={{ fontSize:16, color:accent||"var(--z-t1)", fontFamily:"var(--z-font-serif)" }}>{value}</div>
    </div>
  );
}

function TemplateBanner() { return null; }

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

      const predDocs = predSnap.docs.filter(d => {
        const data = d.data();
        return data.raceId === selectedRaceId || data.linkedRaceId === selectedRaceId;
      });
      predDocs.sort((a,b) => {
        const av = a.data().createdAt?.toMillis?.() ?? 0;
        const bv = b.data().createdAt?.toMillis?.() ?? 0;
        return bv - av;
      });
      const prediction = rawRace._prediction ?? predDocs[0]?.data()?.outputs ?? predDocs[0]?.data() ?? null;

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
      const tagSource = items => items.map(item => {
        const rawPenalty = (item.penalty ?? item._penalty ?? item.penaltyType ?? "").toString()
          .toLowerCase().replace(/^penalty[._]/i, "") || null;
        // Encode condition:"weather" into _penalty so all downstream checks use one field
        const _penalty = (item.condition === "weather") ? "weather_cond" : rawPenalty;
        return { ...item, _source: registryIds.has(item.id) ? "registry" : "engine", _penalty };
      });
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

      // Store event shortname for org badge — prefer shortName > abbreviation > first word of name
      const rawShort = rawRace?._snapshot?.shortName
        ?? rawRace?.shortName
        ?? rawRace?.eventShortName
        ?? rawRace?._snapshot?.abbreviation
        ?? null;
      const derivedShort = rawShort
        || (rawRace?._snapshot?.name ?? rawRace?.name ?? "").split(/[\s\-·]/)[0].toUpperCase().slice(0, 6)
        || "ORG";
      result._orgShortName = derivedShort;

      setChecklist(result);
      setChecked(rawRace.prepProgress?.checked ?? {});
      const resolvedUid = uid || auth.currentUser?.uid;
      if (resolvedUid) {
        setDoc(doc(db, "users", resolvedUid, "races", selectedRaceId), {
          checklistSummary:{ version:result.version, status:result.status, confidence:result.confidence, missingEvidence:result.missingEvidence, generatedAt:serverTimestamp() },
          _staleFlags:{ checklist:false, fueling:false },
          updatedAt:serverTimestamp(),
        }, { merge:true }).catch(error => console.warn("Checklist summary save failed:", error.message));
      }
    }).catch(err => { console.error(err); setError("Failed to compute checklist."); })
      .finally(() => setLoading(false));
  }, [selectedRaceId, registryGear, checkpoints, lang]);

  const toggleCheck = id => setChecked(previous => {
    const next = { ...previous, [id]: !previous[id] };
    const allItems = [...(checklist?.gear?.items ?? []), ...(checklist?.nutrition?.items ?? [])];
    const mandatoryItems = (checklist?.gear?.items ?? []).filter(item => item._source === "registry");
    const checkedCount = allItems.filter(item => next[item.id]).length;
    const mandatoryRemaining = mandatoryItems.filter(item => !next[item.id]).length;
    const resolvedUid = uid || auth.currentUser?.uid;
    if (resolvedUid && selectedRaceId) {
      setDoc(doc(db, "users", resolvedUid, "races", selectedRaceId), {
        prepProgress: {
          version: "race_prep_progress_v1",
          checked: next,
          checkedCount,
          totalCount: allItems.length,
          completionPct: allItems.length ? Math.round((checkedCount / allItems.length) * 100) : 0,
          mandatoryRemaining,
          updatedAt: serverTimestamp(),
        },
        updatedAt: serverTimestamp(),
      }, { merge:true }).catch(error => console.warn("Checklist progress save failed:", error.message));
    }
    return next;
  });

  // ── Split gear items into MANDATORY tab vs RACE PACK tab ────────────────────
  // MANDATORY tab = ALL BTC items (mandatory with penalty + BTC recommended)
  // RACE PACK tab = ZenX engine-computed items only
  const { mandatoryTabItems, racePackItems } = useMemo(() => {
    const all = checklist?.gear?.items ?? [];
    const mandatory = [];
    const racePack  = [];
    all.forEach(item => {
      if (item._source === "registry") mandatory.push(item);
      else racePack.push(item);
    });
    return { mandatoryTabItems: mandatory, racePackItems: racePack };
  }, [checklist]);

  // Group MANDATORY items into 4 buckets by penalty type + BTC recommended
  const filteredMandatory = useMemo(() => {
    let items = mandatoryTabItems;
    // "basic" = DSQ + Time always-required (excluding weather-conditional)
    // "weather" = weather-conditional only (condition:"weather" takes priority)
    if (priorityFilter === "basic")   items = items.filter(i =>
      (i._penalty === "dsq" || i._penalty === "time") &&
      i._penalty !== "weather_cond"
    );
    if (priorityFilter === "weather") items = items.filter(i =>
      i._penalty === "weather_cond" || i._penalty === "weather"
    );
    const buckets = { btc_dsq: [], btc_time: [], btc_weather: [], btc_rec: [] };
    items.forEach(item => {
      const isWeather = item._penalty === "weather_cond" || item._penalty === "weather";
      if      (isWeather)                buckets.btc_weather.push(item);
      else if (item._penalty === "dsq")  buckets.btc_dsq.push(item);
      else if (item._penalty === "time") buckets.btc_time.push(item);
      else                               buckets.btc_rec.push(item);
    });
    return buckets;
  }, [mandatoryTabItems, priorityFilter]);

  const filteredRacePack = useMemo(() => {
    if (!racePackItems.length) return {};
    let items = racePackItems;
    if (priorityFilter === "essential") items = items.filter(i => i.priority === "critical" || i.priority === "high");
    if (priorityFilter === "optional")  items = items.filter(i => i.priority === "medium" || i.priority === "low");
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
    <div style={{ paddingBottom: "var(--z-space-6)" }}>

      {/* Race Selector */}
      <div style={{ marginBottom: "var(--z-space-35)" }}>
        {races.length === 0 ? (
          <p style={{ fontSize:13, color:"var(--z-dim)", fontFamily: "var(--z-font-body)",
            textAlign:"center", padding: "var(--z-space-6) var(--z-space-0)", letterSpacing:"0.04em" }}>{s.noRaces}</p>
        ) : (
          <select value={selectedRaceId||""} onChange={e => setSelectedRaceId(e.target.value||null)}
            style={{ width:"100%", background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-sm)",
              color:"var(--z-t1)", fontSize:13, padding: "var(--z-space-25) var(--z-space-3)", outline:"none",
              fontFamily: "var(--z-font-body)", letterSpacing:"0.04em", cursor:"pointer" }}>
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
        <p style={{ fontSize:12, color:"var(--z-dim)", fontFamily: "var(--z-font-body)",
          textAlign:"center", padding: "var(--z-space-5) var(--z-space-0)", letterSpacing:"0.08em" }}>{s.loading}</p>
      )}

      {!loading && !checklist && !error && (
        <p style={{ fontSize:13, color:"var(--z-dim)", fontFamily: "var(--z-font-body)",
          textAlign:"center", padding: "var(--z-space-6) var(--z-space-0)", letterSpacing:"0.04em" }}>{s.noChecklist}</p>
      )}

      {!loading && checklist && (
        <>
          {/* Confidence */}
          <div style={{ marginBottom: "var(--z-space-3)" }}>
            <ConfidenceMeter score={checklist.confidence} label={s.confidence}/>
          </div>
          {checklist.status !== "official_ready" && checklist.missingEvidence?.length > 0 && (
            <div style={{ marginBottom: "var(--z-space-3)", padding: "var(--z-space-2) var(--z-space-25)", border:"1px solid rgba(var(--z-amber-rgb), 0.25)", borderRadius: "var(--z-radius-sm)", color:"var(--z-amber)", fontSize:11, fontFamily: "var(--z-font-body)" }}>
              {lang === "vi" ? "ĐANG BỔ SUNG DỮ LIỆU" : "DATA STILL COLLECTING"} · {checklist.missingEvidence.join(" · ").replaceAll("_", " ")}
            </div>
          )}

          {/* Template banner */}
          <TemplateBanner templateMeta={templateMeta} s={s} lang={lang}/>

          {/* Tabs — 3-tab model: MANDATORY | RACE PACK | NUTRITION */}
          <div style={{ display:"flex", borderBottom:"1px solid var(--z-border)", marginBottom: "var(--z-space-35)" }}>
            {[["mandatory", s.tabMandatory], ["racepack", s.tabRacePack], ["nutrition", s.tabNutrition]].map(([id, label]) => {
              const accentColor = id === "mandatory" ? "var(--z-red)" : id === "racepack" ? "var(--z-amber)" : "var(--z-accent)";
              return (
                <button key={id} onClick={() => setTab(id)}
                  style={{ flex:1, padding: "var(--z-space-25) var(--z-space-0)", background:"none", border:"none",
                    borderBottom:`2px solid ${tab===id ? accentColor : "transparent"}`,
                    color: tab===id ? accentColor : "var(--z-dim)",
                    fontSize:11, letterSpacing:"0.1em", textTransform:"uppercase", cursor:"pointer",
                    fontFamily: "var(--z-font-body)", fontWeight:700, lineHeight:1.2, WebkitFontSmoothing:"antialiased", textRendering:"geometricPrecision", transition:"all 0.15s" }}>
                  {label}
                </button>
              );
            })}
          </div>

          {/* Meta stats */}
          {tab === "nutrition" && (
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap: "var(--z-space-2)", marginBottom: "var(--z-space-3)" }}>
              <StatCard label={s.duration}   value={fmtHrs(nutritionMeta.estimatedDurationHrs)} accent="var(--z-accent)"/>
              <StatCard label={s.totalKcal}  value={nutritionMeta.totalKcalTarget ? `${nutritionMeta.totalKcalTarget.toLocaleString()} kcal` : "—"}/>
              <StatCard label={s.totalWater} value={fmtMl(nutritionMeta.totalWaterMlTarget)} accent="var(--z-indigo)"/>
            </div>
          )}
          {tab === "mandatory" && (() => {
            const allBuckets = (() => {
              const buckets = { btc_dsq: [], btc_time: [], btc_weather: [], btc_rec: [] };
              mandatoryTabItems.forEach(item => {
                const isWeather = item._penalty === "weather_cond" || item._penalty === "weather";
                if      (isWeather)                buckets.btc_weather.push(item);
                else if (item._penalty === "dsq")  buckets.btc_dsq.push(item);
                else if (item._penalty === "time") buckets.btc_time.push(item);
                else                               buckets.btc_rec.push(item);
              });
              return buckets;
            })();
            const basicCount   = allBuckets.btc_dsq.length + allBuckets.btc_time.length;
            const weatherCount = allBuckets.btc_weather.length;
            const totalChecked = Object.values(filteredMandatory).reduce((s,a) => s + a.filter(i => checked[i.id]).length, 0);
            const totalAll     = mandatoryTabItems.length;
            return (
              <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap: "var(--z-space-2)", marginBottom: "var(--z-space-3)" }}>
                <StatCard label={s.mandatoryCount} value={basicCount}   accent="var(--z-red)"/>
                <StatCard label={s.weatherItems}   value={weatherCount} accent="var(--z-indigo)"/>
                <StatCard label={s.progress}       value={`${totalChecked}/${totalAll}`} accent="var(--z-accent)"/>
              </div>
            );
          })()}
          {tab === "racepack" && (() => {
            const engineCount = racePackItems.length;
            const recCount    = mandatoryTabItems.filter(i =>
              !i._penalty && i._source === "registry"
            ).length;
            const totalChecked = Object.values(filteredRacePack).reduce((s,a) => s + a.filter(i => checked[i.id]).length, 0);
            const totalAll     = racePackItems.length;
            return (
              <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap: "var(--z-space-2)", marginBottom: "var(--z-space-3)" }}>
                <StatCard label={s.engineItems}  value={engineCount} accent="var(--z-amber)"/>
                <StatCard label={s.orgRecItems}  value={recCount}    accent="var(--z-accent)"/>
                <StatCard label={s.progress}     value={`${totalChecked}/${totalAll}`} accent="var(--z-accent)"/>
              </div>
            );
          })()}

          {/* Priority filter — tab-specific */}
          <div style={{ display:"flex", alignItems:"center", gap: "var(--z-space-2)", marginBottom: "var(--z-space-25)", flexWrap:"wrap" }}>
            {tab === "nutrition" ? (
              <button style={{ padding: "var(--z-space-1) var(--z-space-25)", borderRadius: "var(--z-radius-sm)",
                border:"1px solid var(--z-indigo)", background:"rgba(var(--z-indigo-rgb), 0.15)",
                color:"var(--z-indigo)", fontSize:10, fontWeight:700, cursor:"default",
                fontFamily: "var(--z-font-body)", letterSpacing:"0.12em" }}>
                {s.filterAll}
              </button>
            ) : tab === "racepack" ? (
              [["all",s.filterAll],["essential",s.filterEssential],["optional",s.filterOptional]].map(([f,label]) => (
                <button key={f} onClick={() => setPriorityFilter(f)}
                  style={{ padding: "var(--z-space-1) var(--z-space-25)", borderRadius: "var(--z-radius-sm)",
                    border:`1px solid ${priorityFilter===f ? "var(--z-amber)" : "var(--z-border-muted)"}`,
                    background: priorityFilter===f ? "rgba(var(--z-amber-rgb), 0.12)" : "transparent",
                    color: priorityFilter===f ? "var(--z-amber)" : "var(--z-dim)",
                    fontSize:10, fontWeight:700, cursor:"pointer", fontFamily: "var(--z-font-body)",
                    letterSpacing:"0.12em" }}>
                  {label}
                </button>
              ))
            ) : (
              [["all",s.filterAll],["basic",s.filterBasicKit],["weather",s.filterWeatherKit]].map(([f,label]) => (
                <button key={f} onClick={() => setPriorityFilter(f)}
                  style={{ padding: "var(--z-space-1) var(--z-space-25)", borderRadius: "var(--z-radius-sm)",
                    border:`1px solid ${priorityFilter===f ? "var(--z-indigo)" : "var(--z-border-muted)"}`,
                    background: priorityFilter===f ? "rgba(var(--z-indigo-rgb), 0.15)" : "transparent",
                    color: priorityFilter===f ? "var(--z-indigo)" : "var(--z-dim)",
                    fontSize:10, fontWeight:700, cursor:"pointer", fontFamily: "var(--z-font-body)",
                    letterSpacing:"0.12em" }}>
                  {label}
                </button>
              ))
            )}
            <span style={{ marginLeft:"auto", fontSize:11, color:"var(--z-dim)",
              fontFamily: "var(--z-font-body)", letterSpacing:"0.04em" }}>
              {checkedCount} / {totalItems} {s.checkedOf}
            </span>
          </div>

          {/* Progress bar */}
          <div style={{ height:3, background:"var(--z-border-muted)", borderRadius: "var(--z-radius-sm)", marginBottom: "var(--z-space-35)", overflow:"hidden" }}>
            <motion.div animate={{ width: totalItems>0 ? `${(checkedCount/totalItems)*100}%` : "0%" }}
              transition={{ duration:0.4 }}
              style={{ height:"100%", background:"var(--z-accent)", borderRadius: "var(--z-radius-sm)" }}/>
          </div>

          {/* Items */}
          {activeOrder.map(cat => {
            const items = activeItems[cat];
            if (!items || items.length === 0) return null;
            return (
              <CategorySection key={`${cat}-${priorityFilter}`} category={cat} items={items}
                checked={checked} onToggle={toggleCheck} lang={lang}
                orgShortName={checklist._orgShortName}
                defaultOpen={
                  priorityFilter !== "all"
                    ? true
                    : ["btc_dsq","btc_time","mandatory","safety","gel","liquid"].includes(cat)
                }/>
            );
          })}
        </>
      )}
    </div>
  );
}
