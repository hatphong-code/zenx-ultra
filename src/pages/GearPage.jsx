import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  collection, addDoc, getDocs, doc,
  updateDoc, serverTimestamp, query, orderBy,
} from "firebase/firestore";
import { db } from "../firebase";
import { computeAthleteFeatures } from "../services/zenxUltraService";
const shoesCol = (uid) => collection(db, `users/${uid}/ultra/shoes`);

// ── Gear Engine — pure functions ──────────────────────────────────────────────
function computeGearFeatures(shoe, athleteProfile = null) {
  const { lifecycle, geometry, terrainProfile } = shoe;
  const km      = lifecycle?.totalKm ?? 0;
  const target  = lifecycle?.targetLifespanKm ?? 700;
  const vertM   = lifecycle?.totalVerticalM ?? 0;

  // Lifecycle remaining score (0–100)
  // Vertical adds extra wear: 1000m vert ≈ 15km equivalent
  const vertEquivKm = vertM / 1000 * 15;
  const effectiveKm = km + vertEquivKm;
  const shoeLifecycleRemainingScore = Math.max(0,
    Math.round((1 - effectiveKm / target) * 100)
  );

  // Replacement warning
  const replacementWarningLevel =
    shoeLifecycleRemainingScore <= 0  ? "replace_now"  :
    shoeLifecycleRemainingScore <= 15 ? "replace_soon" :
    shoeLifecycleRemainingScore <= 30 ? "monitor"      : "ok";

  // Terrain compatibility score — weighted by typical ultra terrain
  const terrainCompatibilityScore = Math.round(
    (terrainProfile?.trailTechnical ?? 50) * 0.35 +
    (terrainProfile?.mountain        ?? 50) * 0.30 +
    (terrainProfile?.trailEasy       ?? 70) * 0.20 +
    (terrainProfile?.mud             ?? 40) * 0.15
  );

  // Fit suitability vs athlete foot morphology
  let fitSuitabilityScore = 75; // default if no profile
  if (athleteProfile?.footMorphology) {
    const { footWidth, archType, pronation } = athleteProfile.footMorphology;
    const widthMatch = {
      narrow:       { narrow: 95, standard: 80, wide: 60, "extra-wide": 40 },
      standard:     { narrow: 70, standard: 95, wide: 85, "extra-wide": 65 },
      wide:         { narrow: 45, standard: 75, wide: 95, "extra-wide": 90 },
      "extra-wide": { narrow: 30, standard: 55, wide: 85, "extra-wide": 98 },
    };
    const shoeToebox = geometry?.toebox ?? "standard";
    const wScore = widthMatch[footWidth]?.[shoeToebox] ?? 70;

    const archBonus = archType === "flat"
      ? (geometry?.drop ?? 8) < 6 ? -10 : 5
      : archType === "high"
      ? (geometry?.drop ?? 8) > 6 ? -5 : 5
      : 5;

    fitSuitabilityScore = Math.min(100, Math.max(0, wScore + archBonus));
  }

  // Lug depth requirement vs mountain terrain
  const lugDepthRequirementIndex = Math.min(100, Math.round(
    (geometry?.lugDepth ?? 3) / 6 * 100
  ));

  // Toe box safety score
  const toeBoxSafetyScore = Math.min(100, Math.round(
    { narrow: 70, standard: 85, wide: 95, "extra-wide": 100 }[geometry?.toebox ?? "standard"]
  ));

  // Race readiness flag
  const raceReadinessFlag =
    shoeLifecycleRemainingScore > 20 &&
    fitSuitabilityScore > 70 &&
    terrainCompatibilityScore > 60;

  return {
    fitSuitabilityScore:          Math.round(fitSuitabilityScore),
    terrainCompatibilityScore,
    shoeLifecycleRemainingScore,
    replacementWarningLevel,
    lugDepthRequirementIndex,
    toeBoxSafetyScore,
    raceReadinessFlag,
    effectiveKm:                  Math.round(effectiveKm),
  };
}

// ── Lifecycle ring ────────────────────────────────────────────────────────────
function LifecycleRing({ remaining, size = 80 }) {
  const R  = (size - 10) / 2;
  const cx = size / 2, cy = size / 2;
  const circ = 2 * Math.PI * R;
  const color =
    remaining <= 15 ? "#E05555" :
    remaining <= 30 ? "#EF9F27" :
    remaining <= 50 ? "#F7C940" : "#00C896";
  const dash = (remaining / 100) * circ;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={R} fill="none" stroke="#0D1321" strokeWidth={6}/>
      <motion.circle
        cx={cx} cy={cy} r={R} fill="none"
        stroke={color} strokeWidth={6}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={circ}
        transform={`rotate(-90 ${cx} ${cy})`}
        animate={{ strokeDashoffset: circ - dash }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
      />
      <text x={cx} y={cy + 4} textAnchor="middle" fill={color}
        fontSize={size < 70 ? 12 : 16} fontFamily="'DM Serif Display', serif">
        {remaining}
      </text>
    </svg>
  );
}

// ── Score bar ─────────────────────────────────────────────────────────────────
function ScoreBar({ label, value, color = "#00C896" }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
        <span style={f.barLabel}>{label}</span>
        <span style={{ ...f.barLabel, color: "#4A5A6E" }}>{value}</span>
      </div>
      <div style={f.track}>
        <motion.div
          style={{ ...f.fill, background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </div>
  );
}

// ── Gear Page ─────────────────────────────────────────────────────────────────
export default function GearPage({ uid, athleteProfile }) {
  const [mode,   setMode]   = useState("shoes");   // "shoes" | "add"
  const [shoes,  setShoes]  = useState([]);
  const [saving, setSaving] = useState(false);
  const [saved,  setSaved]  = useState(false);
  const [selected, setSelected] = useState(null);

  const [form, setForm] = useState({
    brand: "", model: "", version: "",
    drop: "8", lugDepth: "4", toebox: "standard", heelStability: "medium",
    stackHeight: "28", weightGrams: "280",
    targetLifespanKm: "700",
    terrainRoad: "40", terrainTrailEasy: "70", terrainTrailTechnical: "60",
    terrainMountain: "55", terrainMud: "45",
    currentKm: "0", currentVertM: "0",
  });

  const u = (k, v) => setForm(p => ({ ...p, [k]: v }));
  const n = (v)    => parseFloat(v) || 0;

  useEffect(() => {
    if (!uid) return;
    loadShoes();
  }, [uid]);

  async function loadShoes() {
    try {
      const q    = query(shoesCol(uid), orderBy("createdAt", "desc"));
      const snap = await getDocs(q);
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setShoes(list);
      if (list.length > 0 && !selected) setSelected(list[0]);
    } catch (e) { console.error(e); }
  }

  async function saveShoе() {
    if (!uid || !form.brand || !form.model) return;
    setSaving(true);
    try {
      const shoeData = {
        brand: form.brand, model: form.model, version: form.version,
        geometry: {
          drop: n(form.drop), lugDepth: n(form.lugDepth),
          toebox: form.toebox, heelStability: form.heelStability,
          stackHeight: n(form.stackHeight), weight: n(form.weightGrams),
        },
        terrainProfile: {
          road:            n(form.terrainRoad),
          trailEasy:       n(form.terrainTrailEasy),
          trailTechnical:  n(form.terrainTrailTechnical),
          mountain:        n(form.terrainMountain),
          mud:             n(form.terrainMud),
        },
        lifecycle: {
          totalKm:            n(form.currentKm),
          totalVerticalM:     n(form.currentVertM),
          targetLifespanKm:   n(form.targetLifespanKm),
          isRetired: false,
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      // Compute features
      const features = computeGearFeatures(shoeData, athleteProfile);
      shoeData._features = features;

      await addDoc(shoesCol(uid), shoeData);
      await loadShoes();
      setSaved(true);
      setTimeout(() => { setSaved(false); setMode("shoes"); }, 1500);
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  }

  async function logKm(shoeId, addKm, addVert) {
    if (!uid) return;
    const shoe = shoes.find(s => s.id === shoeId);
    if (!shoe) return;
    const newKm   = (shoe.lifecycle?.totalKm ?? 0)        + addKm;
    const newVert = (shoe.lifecycle?.totalVerticalM ?? 0)  + addVert;
    const updated = {
      ...shoe,
      lifecycle: { ...shoe.lifecycle, totalKm: newKm, totalVerticalM: newVert },
    };
    const features = computeGearFeatures(updated, athleteProfile);
    await updateDoc(doc(db, `users/${uid}/ultra/shoes/${shoeId}`), {
      "lifecycle.totalKm":        newKm,
      "lifecycle.totalVerticalM": newVert,
      "_features": features,
      updatedAt: serverTimestamp(),
    });
    await loadShoes();
  }

  const selectedShoe    = selected && shoes.find(s => s.id === selected.id);
  const selectedFeatures = selectedShoe
    ? computeGearFeatures(selectedShoe, athleteProfile)
    : null;

  return (
    <div style={f.page}>

      {/* Mode tabs */}
      <div style={f.tabs}>
        {[["shoes","MY SHOES"], ["add","+ ADD SHOE"]].map(([id, label]) => (
          <button key={id} style={{
            ...f.tab,
            borderBottomColor: mode === id ? "#00C896" : "transparent",
            color: mode === id ? "#00C896" : "#2A3A52",
          }} onClick={() => setMode(id)}>{label}</button>
        ))}
      </div>

      {/* ── SHOES VIEW ── */}
      {mode === "shoes" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          {shoes.length === 0 ? (
            <div style={f.empty}>
              <p style={{ fontSize: 11, color: "#1A2840", fontFamily: "monospace", textAlign: "center", padding: "32px 0", letterSpacing: "0.06em" }}>
                Chưa có shoes. Thêm giày đầu tiên →
              </p>
              <button style={f.addBtn} onClick={() => setMode("add")}>+ ADD SHOE</button>
            </div>
          ) : (
            <>
              {/* Shoe selector */}
              <div style={f.shoeList}>
                {shoes.map(shoe => {
                  const ft = computeGearFeatures(shoe, athleteProfile);
                  const isSelected = selected?.id === shoe.id;
                  return (
                    <motion.button
                      key={shoe.id}
                      style={{
                        ...f.shoeChip,
                        borderColor: isSelected ? "rgba(0,200,150,0.3)" : "#1A2840",
                        color: isSelected ? "#00C896" : "#2A3A52",
                        background: isSelected ? "rgba(0,200,150,0.06)" : "transparent",
                      }}
                      onClick={() => setSelected(shoe)}
                      whileTap={{ scale: 0.97 }}
                    >
                      <span style={f.shoeName}>{shoe.brand} {shoe.model}</span>
                      <span style={{ ...f.shoeKm, color: ft.replacementWarningLevel === "replace_now" ? "#E05555" : ft.replacementWarningLevel === "replace_soon" ? "#EF9F27" : "#2A3A52" }}>
                        {shoe.lifecycle?.totalKm ?? 0}km
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              {/* Selected shoe detail */}
              {selectedShoe && selectedFeatures && (
                <motion.div
                  key={selectedShoe.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  {/* Header */}
                  <div style={f.detailHeader}>
                    <div>
                      <div style={f.detailName}>{selectedShoe.brand} {selectedShoe.model}</div>
                      {selectedShoe.version && (
                        <div style={f.detailVersion}>v{selectedShoe.version}</div>
                      )}
                    </div>
                    {/* Race ready flag */}
                    <div style={{
                      ...f.raceFlagBadge,
                      borderColor: selectedFeatures.raceReadinessFlag ? "rgba(0,200,150,0.3)" : "rgba(224,85,85,0.3)",
                      color: selectedFeatures.raceReadinessFlag ? "#00C896" : "#E05555",
                    }}>
                      {selectedFeatures.raceReadinessFlag ? "RACE READY" : "NOT READY"}
                    </div>
                  </div>

                  {/* Lifecycle ring + warning */}
                  <div style={f.lifecycleRow}>
                    <LifecycleRing remaining={selectedFeatures.shoeLifecycleRemainingScore}/>
                    <div style={f.lifecycleInfo}>
                      <div style={f.lifecycleStat}>
                        <span style={f.lcLabel}>EFFECTIVE KM</span>
                        <span style={f.lcVal}>{selectedFeatures.effectiveKm}</span>
                      </div>
                      <div style={f.lifecycleStat}>
                        <span style={f.lcLabel}>TOTAL KM</span>
                        <span style={f.lcVal}>{selectedShoe.lifecycle?.totalKm ?? 0}</span>
                      </div>
                      <div style={f.lifecycleStat}>
                        <span style={f.lcLabel}>VERTICAL</span>
                        <span style={f.lcVal}>{selectedShoe.lifecycle?.totalVerticalM ?? 0}m</span>
                      </div>
                      <div style={f.lifecycleStat}>
                        <span style={f.lcLabel}>TARGET</span>
                        <span style={f.lcVal}>{selectedShoe.lifecycle?.targetLifespanKm ?? 700}km</span>
                      </div>
                    </div>
                  </div>

                  {/* Warning banner */}
                  {selectedFeatures.replacementWarningLevel !== "ok" && (
                    <motion.div
                      style={{
                        ...f.warningBanner,
                        borderColor: selectedFeatures.replacementWarningLevel === "replace_now"
                          ? "rgba(224,85,85,0.3)"
                          : "rgba(239,159,39,0.3)",
                        color: selectedFeatures.replacementWarningLevel === "replace_now"
                          ? "#E05555" : "#EF9F27",
                      }}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      {selectedFeatures.replacementWarningLevel === "replace_now"  && "⚠ REPLACE NOW — Cushioning compromised"}
                      {selectedFeatures.replacementWarningLevel === "replace_soon" && "△ REPLACE SOON — Plan replacement"}
                      {selectedFeatures.replacementWarningLevel === "monitor"      && "○ MONITOR — Entering end zone"}
                    </motion.div>
                  )}

                  {/* Intelligence scores */}
                  <div style={f.scoresCard}>
                    <div style={f.sectionLabel}>GEAR INTELLIGENCE</div>
                    <ScoreBar label="FIT SUITABILITY"      value={selectedFeatures.fitSuitabilityScore}     color="#00C896"/>
                    <ScoreBar label="TERRAIN COMPATIBILITY" value={selectedFeatures.terrainCompatibilityScore} color="#6C7EF0"/>
                    <ScoreBar label="LUG DEPTH INDEX"      value={selectedFeatures.lugDepthRequirementIndex} color="#8B6FD4"/>
                    <ScoreBar label="TOE BOX SAFETY"       value={selectedFeatures.toeBoxSafetyScore}       color="#2A8A7E"/>
                  </div>

                  {/* Terrain profile */}
                  <div style={f.scoresCard}>
                    <div style={f.sectionLabel}>TERRAIN PROFILE</div>
                    {[
                      ["Road",           selectedShoe.terrainProfile?.road,           "#4A5A6E"],
                      ["Trail Easy",     selectedShoe.terrainProfile?.trailEasy,      "#00C896"],
                      ["Trail Technical",selectedShoe.terrainProfile?.trailTechnical, "#6C7EF0"],
                      ["Mountain",       selectedShoe.terrainProfile?.mountain,       "#8B6FD4"],
                      ["Mud",            selectedShoe.terrainProfile?.mud,            "#EF9F27"],
                    ].map(([label, val, color]) => (
                      <ScoreBar key={label} label={label} value={val ?? 0} color={color}/>
                    ))}
                  </div>

                  {/* Log km quick add */}
                  <QuickLogKm shoeId={selectedShoe.id} onLog={logKm}/>
                </motion.div>
              )}
            </>
          )}
        </motion.div>
      )}

      {/* ── ADD SHOE FORM ── */}
      {mode === "add" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: 24 }}>

          <div style={f.sectionLabel}>SHOE IDENTITY</div>
          <div style={f.grid2}>
            <TextInput label="BRAND"   value={form.brand}   onChange={v => u("brand", v)}   ph="Hoka"/>
            <TextInput label="MODEL"   value={form.model}   onChange={v => u("model", v)}   ph="Speedgoat 6"/>
            <TextInput label="VERSION" value={form.version} onChange={v => u("version", v)} ph="2024"/>
          </div>

          <div style={f.sectionLabel}>GEOMETRY</div>
          <div style={f.grid2}>
            <NumInput label="DROP (mm)"   value={form.drop}         onChange={v => u("drop", v)}         ph="4"/>
            <NumInput label="LUG (mm)"    value={form.lugDepth}     onChange={v => u("lugDepth", v)}     ph="5"/>
            <NumInput label="STACK (mm)"  value={form.stackHeight}  onChange={v => u("stackHeight", v)}  ph="32"/>
            <NumInput label="WEIGHT (g)"  value={form.weightGrams}  onChange={v => u("weightGrams", v)}  ph="290"/>
          </div>

          <SelectInput label="TOEBOX" value={form.toebox} onChange={v => u("toebox", v)}
            options={[["narrow","Narrow"],["standard","Standard"],["wide","Wide"],["extra-wide","Extra Wide"]]}
          />
          <SelectInput label="HEEL STABILITY" value={form.heelStability} onChange={v => u("heelStability", v)}
            options={[["low","Low"],["medium","Medium"],["high","High"]]}
          />

          <div style={f.sectionLabel}>TERRAIN SUITABILITY (0–100)</div>
          {[
            ["terrainRoad",           "ROAD"],
            ["terrainTrailEasy",      "TRAIL EASY"],
            ["terrainTrailTechnical", "TRAIL TECHNICAL"],
            ["terrainMountain",       "MOUNTAIN"],
            ["terrainMud",            "MUD"],
          ].map(([key, label]) => (
            <div key={key} style={{ marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <label style={f.fieldLabel}>{label}</label>
                <span style={{ fontSize: 10, color: "#00C896", fontFamily: "monospace" }}>{form[key]}</span>
              </div>
              <input
                type="range" min={0} max={100} value={form[key]}
                onChange={e => u(key, e.target.value)}
                style={{ width: "100%", accentColor: "#00C896" }}
              />
            </div>
          ))}

          <div style={f.sectionLabel}>CURRENT MILEAGE</div>
          <div style={f.grid2}>
            <NumInput label="KM ON SHOE" value={form.currentKm}   onChange={v => u("currentKm", v)}   ph="0"/>
            <NumInput label="VERT (m)"   value={form.currentVertM} onChange={v => u("currentVertM", v)} ph="0"/>
            <NumInput label="LIFESPAN TARGET (km)" value={form.targetLifespanKm} onChange={v => u("targetLifespanKm", v)} ph="700"/>
          </div>

          <button
            style={{
              ...f.saveBtn,
              opacity: !form.brand || !form.model || saving ? 0.4 : 1,
              cursor:  !form.brand || !form.model || saving ? "not-allowed" : "pointer",
              color: saved ? "#00C896" : "#00C896",
            }}
            onClick={saveShoе}
            disabled={!form.brand || !form.model || saving}
          >
            {saved ? "✓ SHOE ADDED" : saving ? "SAVING..." : "ADD SHOE →"}
          </button>
        </motion.div>
      )}
    </div>
  );
}

// ── Quick KM log ───────────────────────────────────────────────────────────────
function QuickLogKm({ shoeId, onLog }) {
  const [km,   setKm]   = useState("");
  const [vert, setVert] = useState("");
  const [done, setDone] = useState(false);

  async function handle() {
    const k = parseFloat(km) || 0;
    const v = parseFloat(vert) || 0;
    if (!k) return;
    await onLog(shoeId, k, v);
    setKm(""); setVert("");
    setDone(true);
    setTimeout(() => setDone(false), 2000);
  }

  return (
    <div style={f.quickLog}>
      <div style={f.sectionLabel}>LOG KM TO THIS SHOE</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <input style={{ ...f.input, flex: 1 }} type="number" inputMode="decimal"
          value={km} onChange={e => setKm(e.target.value)} placeholder="km"/>
        <input style={{ ...f.input, flex: 1 }} type="number" inputMode="decimal"
          value={vert} onChange={e => setVert(e.target.value)} placeholder="vert m"/>
      </div>
      <button
        style={{ ...f.saveBtn, opacity: !km ? 0.4 : 1, cursor: !km ? "not-allowed" : "pointer" }}
        onClick={handle} disabled={!km}
      >
        {done ? "✓ LOGGED" : "LOG →"}
      </button>
    </div>
  );
}

// ── Field helpers ─────────────────────────────────────────────────────────────
const TextInput = ({ label, value, onChange, ph }) => (
  <div>
    <label style={f.fieldLabel}>{label}</label>
    <input style={{ ...f.input, marginTop: 4 }} value={value}
      onChange={e => onChange(e.target.value)} placeholder={ph}/>
  </div>
);
const NumInput = ({ label, value, onChange, ph }) => (
  <div>
    <label style={f.fieldLabel}>{label}</label>
    <input style={{ ...f.input, marginTop: 4 }} type="number" inputMode="decimal"
      value={value} onChange={e => onChange(e.target.value)} placeholder={ph}/>
  </div>
);
const SelectInput = ({ label, value, onChange, options }) => (
  <div style={{ marginBottom: 10 }}>
    <label style={f.fieldLabel}>{label}</label>
    <select style={{ ...f.input, marginTop: 4 }} value={value} onChange={e => onChange(e.target.value)}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </div>
);

// ── Styles ────────────────────────────────────────────────────────────────────
const f = {
  page:      { padding: "14px 16px 0" },
  tabs:      { display: "flex", borderBottom: "0.5px solid rgba(255,255,255,0.05)", marginBottom: 16 },
  tab:       { flex: 1, padding: "8px 0", background: "none", border: "none", borderBottom: "1.5px solid", fontSize: 9, letterSpacing: "0.12em", cursor: "pointer", fontFamily: "monospace", fontWeight: 600, transition: "all 0.15s" },
  sectionLabel: { fontSize: 9, letterSpacing: "0.16em", color: "#2A3A52", fontFamily: "monospace", fontWeight: 600, marginBottom: 10, marginTop: 4 },
  grid2:     { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 },
  fieldLabel:{ fontSize: 9, letterSpacing: "0.12em", color: "#2A3A52", fontFamily: "monospace", fontWeight: 600 },
  input:     { width: "100%", background: "#0D1321", border: "0.5px solid #1A2840", borderRadius: 6, color: "#E8EBF0", fontSize: 13, padding: "9px 11px", outline: "none", fontFamily: "monospace", boxSizing: "border-box" },
  saveBtn:   { width: "100%", padding: "13px", background: "transparent", border: "0.5px solid rgba(0,200,150,0.25)", borderRadius: 8, fontSize: 10, letterSpacing: "0.1em", fontFamily: "monospace", fontWeight: 600, marginTop: 4, transition: "all 0.2s" },
  addBtn:    { display: "block", margin: "0 auto", padding: "10px 24px", background: "transparent", border: "0.5px solid rgba(0,200,150,0.2)", borderRadius: 7, color: "#00C896", fontSize: 10, letterSpacing: "0.1em", cursor: "pointer", fontFamily: "monospace" },
  empty:     { textAlign: "center" },
  shoeList:  { display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 },
  shoeChip:  { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "11px 14px", background: "transparent", border: "0.5px solid", borderRadius: 8, cursor: "pointer", transition: "all 0.15s", textAlign: "left" },
  shoeName:  { fontSize: 12, fontFamily: "monospace", display: "block" },
  shoeKm:    { fontSize: 10, fontFamily: "monospace", letterSpacing: "0.06em" },
  detailHeader: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  detailName:   { fontSize: 15, color: "#E8EBF0", fontFamily: "'DM Serif Display', serif", marginBottom: 2 },
  detailVersion:{ fontSize: 9, color: "#2A3A52", fontFamily: "monospace", letterSpacing: "0.1em" },
  raceFlagBadge:{ fontSize: 8, letterSpacing: "0.1em", border: "0.5px solid", padding: "4px 8px", borderRadius: 4, fontFamily: "monospace", fontWeight: 600 },
  lifecycleRow: { display: "flex", alignItems: "center", gap: 16, background: "#0D1321", border: "0.5px solid rgba(0,200,150,0.08)", borderRadius: 10, padding: "14px", marginBottom: 10 },
  lifecycleInfo:{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 },
  lifecycleStat:{ display: "flex", flexDirection: "column", gap: 2 },
  lcLabel:   { fontSize: 8, color: "#1A2840", letterSpacing: "0.1em", fontFamily: "monospace" },
  lcVal:     { fontSize: 14, color: "#4A5A6E", fontFamily: "'DM Serif Display', serif" },
  warningBanner:{ border: "0.5px solid", borderRadius: 7, padding: "9px 12px", fontSize: 10, letterSpacing: "0.04em", fontFamily: "monospace", marginBottom: 10 },
  scoresCard:{ background: "#0D1321", border: "0.5px solid rgba(255,255,255,0.04)", borderRadius: 10, padding: "12px 14px", marginBottom: 10 },
  quickLog:  { background: "#0D1321", border: "0.5px solid rgba(0,200,150,0.08)", borderRadius: 10, padding: "14px", marginBottom: 20 },
  barLabel:  { fontSize: 9, color: "#2A3A52", letterSpacing: "0.1em", fontFamily: "monospace" },
  track:     { height: 2, background: "#1A2840", borderRadius: 1, overflow: "hidden" },
  fill:      { height: "100%", borderRadius: 1 },
};
