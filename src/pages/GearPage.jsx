import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLang } from "../lib/i18n";
import { addShoe, getShoes, logShoeKm, addPole, getPoles, logPoleKm } from "../lib/db/gearDb";
import { getRaces } from "../lib/db/userRaceDb";
import { computeShoeFeatures, computePoleFeatures, computeGearRotationAdvisor, getWarningMessage } from "../lib/engines/gearEngine";
import { resolvePlanningRace } from "../lib/domain/raceCampaign";
import { toNum } from "../lib/utils";
import SectionLabel  from "../components/ui/SectionLabel";
import ScoreBar      from "../components/ui/ScoreBar";
import LifecycleRing from "../components/ui/LifecycleRing";
import ErrorBanner   from "../components/ui/ErrorBanner";
import SaveButton    from "../components/ui/SaveButton";
import { Button, EmptyState, PageHeader, TabBar } from "../components/ui";

// ── Field helpers ─────────────────────────────────────────────────────────────
const LBL = { fontSize:12, letterSpacing:"0.1em", color:"var(--z-label)", fontFamily:"var(--z-font-mono)", fontWeight:600 };
const INP = { width:"100%", background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:"var(--z-radius-sm)", color:"var(--z-t1)", fontSize:14, padding:"var(--z-space-25) var(--z-space-3)", outline:"none", fontFamily:"var(--z-font-sans)", boxSizing:"border-box" };
const mix = (color, pct) => `color-mix(in srgb, ${color} ${pct}%, transparent)`;

const TI = ({ label, value, onChange, ph }) => (
  <div>
    <label style={LBL}>{label}</label>
    <input style={{ ...INP, marginTop:"var(--z-space-1)" }} value={value} onChange={e=>onChange(e.target.value)} placeholder={ph}/>
  </div>
);
const NI = ({ label, value, onChange, ph }) => (
  <div>
    <label style={LBL}>{label}</label>
    <input style={{ ...INP, marginTop:"var(--z-space-1)" }} type="number" inputMode="decimal" value={value} onChange={e=>onChange(e.target.value)} placeholder={ph}/>
  </div>
);
const SI = ({ label, value, onChange, options }) => (
  <div style={{ marginBottom:"var(--z-space-25)" }}>
    <label style={LBL}>{label}</label>
    <select style={{ ...INP, marginTop:"var(--z-space-1)" }} value={value} onChange={e=>onChange(e.target.value)}>
      {options.map(([v,l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </div>
);
const SLR = ({ label, value, onChange, display }) => (
  <div style={{ marginBottom:"var(--z-space-25)" }}>
    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:"var(--z-space-1)" }}>
      <label style={LBL}>{label}</label>
      <span style={{ fontSize:13, color:"var(--z-accent)", fontFamily:"var(--z-font-mono)" }}>{display}</span>
    </div>
    <input type="range" min={0} max={100} value={value} onChange={e=>onChange(e.target.value)} style={{ width:"100%", accentColor:"var(--z-accent)" }}/>
  </div>
);

// ── Lifecycle status helper (consistent with Dashboard/Training/Race pattern) ──
function lifecycleStatus(remaining) {
  if (remaining > 40) return { label:"GOOD",    color:"var(--z-accent)" };
  if (remaining > 15) return { label:"WORN",    color:"var(--z-amber)" };
  return                     { label:"REPLACE", color:"var(--z-red)" };
}

// ── Gear item card ─────────────────────────────────────────────────────────────
function GearCard({ item, features, isSelected, onClick, t }) {
  const warn    = features.replacementWarningLevel;
  const warnCol = warn==="replace_now"?"var(--z-red)":warn==="replace_soon"?"var(--z-amber)":"var(--z-muted)";
  const isPole  = features.gearType === "pole";
  const remaining = isPole ? features.lifecycleRemainingScore : features.shoeLifecycleRemainingScore;
  const { label: statusLabel, color: statusColor } = lifecycleStatus(remaining);

  return (
    <motion.button onClick={onClick} whileTap={{ scale:0.98 }} style={{
      display:"flex", justifyContent:"space-between", alignItems:"center",
      padding:"var(--z-space-3) var(--z-space-35)", background:"transparent", border:"1px solid",
      borderRadius:"var(--z-radius-md)", cursor:"pointer", transition:"all 0.15s", textAlign:"left", width:"100%",
      borderColor: isSelected?"rgba(var(--z-accent-rgb), 0.35)":"var(--z-border-muted)",
      backgroundColor: isSelected?"rgba(var(--z-accent-rgb), 0.05)":"transparent",
    }}>
      {/* Left: icon + name + version */}
      <div style={{ flex:1, minWidth:0 }}>
        <span style={{ display:"block", fontSize:13, fontFamily:"var(--z-font-sans)", fontWeight:700, color: isSelected?"var(--z-accent)":"var(--z-t2)", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
          {item.brand} {item.model}
        </span>
        {item.version && <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily:"var(--z-font-mono)" }}>v{item.version}</span>}
      </div>

      {/* Right: km + lifecycle status badge */}
      <div style={{ display:"flex", alignItems:"center", gap:"var(--z-space-2)", flexShrink:0 }}>
        <span style={{ fontSize:13, fontFamily:"var(--z-font-mono)", color:warnCol }}>
          {item.lifecycle?.totalKm ?? 0}km
        </span>
        <span style={{
          fontSize:10, letterSpacing:"0.1em", fontFamily:"var(--z-font-mono)", fontWeight:700,
          padding:"var(--z-space-05) var(--z-space-2)", borderRadius:"var(--z-radius-sm)",
          background: mix(statusColor, 9), color:statusColor, border:`1px solid ${mix(statusColor, 25)}`,
        }}>
          {statusLabel}
        </span>
      </div>
    </motion.button>
  );
}

// ── Detail panel ──────────────────────────────────────────────────────────────
function GearDetail({ item, features, onLogKm, t }) {
  const [km,      setKm]      = useState("");
  const [vert,    setVert]    = useState("");
  const [logging,  setLogging]  = useState(false);
  const [logDone,  setLogDone]  = useState(false);

  const warn    = features.replacementWarningLevel;
  const warnMsg = getWarningMessage(warn, t);
  // Fix: correct color mapping for each warning level
  const warnCol = warn==="replace_now"?"var(--z-red)":warn==="replace_soon"?"var(--z-amber)":"var(--z-muted)";
  const isPole  = features.gearType === "pole";
  const remaining = isPole ? features.lifecycleRemainingScore : features.shoeLifecycleRemainingScore;
  const { label: statusLabel, color: statusColor } = lifecycleStatus(remaining);

  async function doLog() {
    const k = toNum(km);
    if (!k) return;
    setLogging(true);
    await onLogKm(item.id, k, toNum(vert), item);
    setKm(""); setVert("");
    setLogDone(true); setTimeout(() => setLogDone(false), 2000);
    setLogging(false);
  }

  return (
    <motion.div initial={{ opacity:0, y:6 }} animate={{ opacity:1, y:0 }} style={{ marginTop:"var(--z-space-4)" }}>

      {/* Header */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:"var(--z-space-35)" }}>
        <div>
          <div style={{ fontSize:18, color:"var(--z-t1)", fontFamily:"var(--z-font-serif)", marginBottom:"var(--z-space-05)" }}>
            {item.brand} {item.model}
          </div>
          {item.version && (
            <div style={{ fontSize:12, color:"var(--z-muted)", fontFamily:"var(--z-font-mono)", letterSpacing:"0.1em" }}>v{item.version}</div>
          )}
        </div>
        <div style={{
          fontSize:12, letterSpacing:"0.1em", border:"1px solid",
          padding:"var(--z-space-1) var(--z-space-25)", borderRadius:"var(--z-radius-sm)", fontFamily:"var(--z-font-mono)", fontWeight:700,
          borderColor: features.raceReadinessFlag?"rgba(var(--z-accent-rgb), 0.3)":"rgba(var(--z-red-rgb), 0.3)",
          color:        features.raceReadinessFlag?"var(--z-accent)":"var(--z-red)",
        }}>
          {features.raceReadinessFlag ? t.gear.raceReady : t.gear.notReady}
        </div>
      </div>

      {/* Lifecycle block */}
      <div style={{ background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:"var(--z-radius-lg)", padding:"var(--z-space-35)", marginBottom:"var(--z-space-25)" }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"var(--z-space-3)" }}>
          <span style={{ fontSize:11, letterSpacing:"0.12em", color:"var(--z-dim)", fontFamily:"var(--z-font-mono)", fontWeight:700 }}>{t.gear.lifecycle}</span>
          <span style={{
            fontSize:11, letterSpacing:"0.1em", fontFamily:"var(--z-font-mono)", fontWeight:700,
            padding:"var(--z-space-05) var(--z-space-25)", borderRadius:"var(--z-radius-sm)",
            background: mix(statusColor, 9), color:statusColor, border:`1px solid ${mix(statusColor, 25)}`,
          }}>
            {statusLabel} · {remaining}%
          </span>
        </div>

        <div style={{ display:"flex", alignItems:"center", gap:"var(--z-space-4)" }}>
          <LifecycleRing remaining={remaining}/>
          <div style={{ flex:1, display:"grid", gridTemplateColumns:"1fr 1fr", gap:"var(--z-space-25)" }}>
            {[
              [t.gear.effectiveKm, `${features.effectiveKm}km`],
              [t.gear.totalKm,     `${item.lifecycle?.totalKm ?? 0}km`],
              [t.gear.vertical,    `${item.lifecycle?.totalVerticalM ?? 0}m`],
              [t.gear.target,      `${item.lifecycle?.targetLifespanKm ?? (isPole?1200:700)}km`],
            ].map(([label, val]) => (
              <div key={label}>
                <div style={{ fontSize:11, color:"var(--z-dim)", letterSpacing:"0.1em", fontFamily:"var(--z-font-mono)" }}>{label}</div>
                <div style={{ fontSize:16, color:"var(--z-t2)", fontFamily:"var(--z-font-serif)" }}>{val}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Warning banner */}
      {warnMsg && (
        <div style={{ border:`1px solid ${mix(warnCol, 25)}`, borderRadius:"var(--z-radius-sm)", padding:"var(--z-space-25) var(--z-space-3)", fontSize:13, color:warnCol, fontFamily:"var(--z-font-mono)", marginBottom:"var(--z-space-25)" }}>
          {warnMsg}
        </div>
      )}

      {/* Intelligence scores */}
      <div style={{ background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:"var(--z-radius-lg)", padding:"var(--z-space-3) var(--z-space-35)", marginBottom:"var(--z-space-25)" }}>
        <SectionLabel variant="group">{t.gear.gearIntel}</SectionLabel>
        {isPole ? <>
          <ScoreBar label={t.gear.poleScore}    value={features.poleSuitabilityScore}      color="var(--z-accent)" hint={t.gear.hintPoleScore}/>
          <ScoreBar label={t.gear.tipWear}      value={features.tipWearIndex}              color="var(--z-amber)" hint={t.gear.hintTipWear} invert/>
          <ScoreBar label={t.gear.terrainAdapt} value={features.terrainAdaptScore}         color="var(--z-indigo)" hint={t.gear.hintTerrainAdapt}/>
        </> : <>
          <ScoreBar label={t.gear.fitScore}     value={features.fitSuitabilityScore}       color="var(--z-accent)" hint={t.gear.hintFitScore}/>
          <ScoreBar label={t.gear.terrainScore} value={features.terrainCompatibilityScore} color="var(--z-indigo)" hint={t.gear.hintTerrainScore}/>
          <ScoreBar label={t.gear.lugScore}     value={features.lugDepthRequirementIndex}  color="var(--z-purple)" hint={t.gear.hintLugScore}/>
          <ScoreBar label={t.gear.toeScore}     value={features.toeBoxSafetyScore}         color="var(--z-indigo)" hint={t.gear.hintToeScore}/>
        </>}
      </div>

      {/* Log KM */}
      <div style={{ background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:"var(--z-radius-lg)", padding:"var(--z-space-35)", marginBottom:"calc(var(--z-space-4) + var(--z-space-1))" }}>
        <SectionLabel variant="group">{t.gear.logKm}</SectionLabel>
        <div style={{ display:"flex", gap:"var(--z-space-2)", marginBottom:"var(--z-space-2)" }}>
          <input style={{ ...INP, flex:1 }} type="number" inputMode="decimal" value={km}   onChange={e=>setKm(e.target.value)}   placeholder="km"/>
          <input style={{ ...INP, flex:1 }} type="number" inputMode="decimal" value={vert} onChange={e=>setVert(e.target.value)} placeholder="vert m"/>
        </div>
        <SaveButton onClick={doLog} disabled={!km} saving={logging} saved={logDone} label={t.gear.logBtn} savedLabel={t.gear.logSaved}/>
      </div>
    </motion.div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function GearPage({ uid, athleteProfile }) {
  const { t, lang }  = useLang();
  const [tab,      setTab]      = useState("shoes");
  const [subMode,  setSubMode]  = useState("list");
  const [shoes,    setShoes]    = useState([]);
  const [poles,    setPoles]    = useState([]);
  const [planningRace, setPlanningRace] = useState(null);
  const [selected, setSelected] = useState(null);
  const [saving,   setSaving]   = useState(false);
  const [saved,    setSaved]    = useState(false);
  const [error,    setError]    = useState(null);

  // Shoe form
  const [shoeForm, setShoeForm] = useState({
    brand:"", model:"", version:"",
    drop:"8", lugDepth:"4", toebox:"standard", heelStability:"medium",
    stackHeight:"28", weightGrams:"280", targetLifespanKm:"700",
    terrainRoad:"40", terrainTrailEasy:"70", terrainTrailTechnical:"60",
    terrainMountain:"55", terrainMud:"45", currentKm:"0", currentVertM:"0",
    purchasePrice:"", currency:"VND",
  });
  // Pole form
  const [poleForm, setPoleForm] = useState({
    brand:"", model:"", version:"",
    lengthType:"adjustable", material:"carbon", tipType:"carbide",
    gripType:"cork", hasStrap:"yes", weightGrams:"500",
    targetLifespanKm:"1200", currentKm:"0", currentVertM:"0",
    purchasePrice:"", currency:"VND",
  });

  const sf = (k,v) => setShoeForm(p=>({...p,[k]:v}));
  const pf = (k,v) => setPoleForm(p=>({...p,[k]:v}));

  useEffect(() => {
    if (!uid) return;
    loadAll();
  }, [uid]);

  async function loadAll() {
    const [sh, po, races] = await Promise.all([
      getShoes(uid).catch(()=>[]),
      getPoles(uid).catch(()=>[]),
      getRaces(uid).catch(()=>[]),
    ]);
    setShoes(sh);
    setPoles(po);
    setPlanningRace(resolvePlanningRace(races).race);
    if (sh.length > 0 && !selected) setSelected({ id: sh[0].id, type:"shoe" });
  }

  async function doAddShoe() {
    if (!shoeForm.brand || !shoeForm.model) { setError(t.errors.enterBrand); return; }
    setSaving(true); setError(null);
    try {
      await addShoe(uid, {
        brand: shoeForm.brand, model: shoeForm.model, version: shoeForm.version,
        geometry: { drop:toNum(shoeForm.drop), lugDepth:toNum(shoeForm.lugDepth), toebox:shoeForm.toebox, heelStability:shoeForm.heelStability, stackHeight:toNum(shoeForm.stackHeight), weight:toNum(shoeForm.weightGrams) },
        terrainProfile: { road:toNum(shoeForm.terrainRoad), trailEasy:toNum(shoeForm.terrainTrailEasy), trailTechnical:toNum(shoeForm.terrainTrailTechnical), mountain:toNum(shoeForm.terrainMountain), mud:toNum(shoeForm.terrainMud) },
        lifecycle: { totalKm:toNum(shoeForm.currentKm), totalVerticalM:toNum(shoeForm.currentVertM), targetLifespanKm:toNum(shoeForm.targetLifespanKm), isRetired:false },
        ...(shoeForm.purchasePrice ? { purchase:{ price:toNum(shoeForm.purchasePrice), currency:shoeForm.currency || "VND" } } : {}),
      }, athleteProfile);
      await loadAll();
      setSaved(true); setTimeout(()=>{ setSaved(false); setSubMode("list"); }, 1500);
    } catch(e) { setError(t.errors.saveFailed+": "+e.message); }
    finally { setSaving(false); }
  }

  async function doAddPole() {
    if (!poleForm.brand || !poleForm.model) { setError(t.errors.enterBrand); return; }
    setSaving(true); setError(null);
    try {
      await addPole(uid, {
        brand: poleForm.brand, model: poleForm.model, version: poleForm.version,
        specs: { lengthType:poleForm.lengthType, material:poleForm.material, tipType:poleForm.tipType, gripType:poleForm.gripType, hasStrap:poleForm.hasStrap==="yes", weight:toNum(poleForm.weightGrams) },
        lifecycle: { totalKm:toNum(poleForm.currentKm), totalVerticalM:toNum(poleForm.currentVertM), targetLifespanKm:toNum(poleForm.targetLifespanKm), isRetired:false },
        ...(poleForm.purchasePrice ? { purchase:{ price:toNum(poleForm.purchasePrice), currency:poleForm.currency || "VND" } } : {}),
      }, athleteProfile);
      await loadAll();
      setSaved(true); setTimeout(()=>{ setSaved(false); setSubMode("list"); setTab("poles"); }, 1500);
    } catch(e) { setError(t.errors.saveFailed+": "+e.message); }
    finally { setSaving(false); }
  }

  async function doLogKm(gearId, km, vert, item) {
    const isShoe = shoes.some(s=>s.id===gearId);
    if (isShoe) {
      await logShoeKm(uid, gearId, km, vert, item, athleteProfile);
      const fresh = await getShoes(uid);
      setShoes(fresh);
    } else {
      await logPoleKm(uid, gearId, km, vert, item, athleteProfile);
      const fresh = await getPoles(uid);
      setPoles(fresh);
    }
  }

  const currentList = tab === "shoes" ? shoes : poles;
  const selItem     = selected && [...shoes,...poles].find(g=>g.id===selected.id);
  const selFeatures = selItem
    ? (shoes.some(s=>s.id===selItem.id) ? computeShoeFeatures(selItem, athleteProfile) : computePoleFeatures(selItem, athleteProfile))
    : null;
  const rotation = computeGearRotationAdvisor({ shoes, poles, race:planningRace, athleteProfile });

  return (
    <div style={G.page}>
      <PageHeader
        title={lang === "vi" ? "TRANG BỊ" : "GEAR"}
        meta={lang === "vi" ? "GIÀY · GẬY" : "SHOES · POLES"}
      />

      {/* Gear type tabs */}
      <div style={G.tabRow}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <TabBar
            tabs={[["shoes", t.gear.shoes], ["poles", t.gear.poles]]}
            active={tab}
            onChange={(id) => { setTab(id); setSubMode("list"); setError(null); }}
          />
        </div>
        <Button
          variant="primary"
          style={{ minWidth: 42, padding:"var(--z-space-2) var(--z-space-3)" }}
          title={tab === "shoes" ? t.gear.addShoe : t.gear.addPole}
          onClick={() => setSubMode(tab === "shoes" ? "addShoe" : "addPole")}
        >
          +
        </Button>
      </div>

      <ErrorBanner message={error}/>

      {/* ── LIST ── */}
      {subMode === "list" && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }}>
          {planningRace && (rotation.primaryShoe || rotation.primaryPole || rotation.replacementIntents.length > 0) && (
            <div style={{ background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:"var(--z-radius-lg)", padding:"var(--z-space-3) var(--z-space-35)", marginBottom:"var(--z-space-3)" }}>
              <SectionLabel variant="group">{lang === "vi" ? "XOAY VÒNG THEO RACE" : "RACE GEAR ROTATION"}</SectionLabel>
              <div style={{ fontSize:13, color:"var(--z-t2)", marginBottom:"var(--z-space-2)" }}>{planningRace.name}</div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"var(--z-space-2)" }}>
                {rotation.primaryShoe && <div><div style={LBL}>{lang === "vi" ? "GIÀY CHÍNH" : "PRIMARY SHOE"}</div><div style={{fontSize:13,color:"var(--z-accent)"}}>{rotation.primaryShoe.name} · {rotation.primaryShoe.raceFitScore}</div></div>}
                {rotation.backupShoe && <div><div style={LBL}>{lang === "vi" ? "GIÀY DỰ PHÒNG" : "BACKUP SHOE"}</div><div style={{fontSize:13,color:"var(--z-t2)"}}>{rotation.backupShoe.name} · {rotation.backupShoe.raceFitScore}</div></div>}
                {rotation.primaryPole && <div><div style={LBL}>{lang === "vi" ? "GẬY ƯU TIÊN" : "PRIMARY POLE"}</div><div style={{fontSize:13,color:"var(--z-t2)"}}>{rotation.primaryPole.name} · {Math.round(rotation.primaryPole.raceFitScore)}</div></div>}
              </div>
              {rotation.replacementIntents.length > 0 && <div style={{ marginTop:"var(--z-space-25)", fontSize:12, color:"var(--z-amber)" }}>{lang === "vi" ? "Cần lên kế hoạch thay: " : "Plan replacement: "}{rotation.replacementIntents.map(item=>item.name).join(", ")}</div>}
            </div>
          )}
          {currentList.length === 0 ? (
            <EmptyState
              title={t.gear.noGear}
              action={(
                <Button
                  variant="primary"
                  onClick={() => setSubMode(tab === "shoes" ? "addShoe" : "addPole")}
                >
                  + {tab === "shoes" ? t.gear.addShoe : t.gear.addPole}
                </Button>
              )}
            />
          ) : (
            <>
              <div style={{ display:"flex", flexDirection:"column", gap:"var(--z-space-15)", marginBottom:"var(--z-space-2)" }}>
                {currentList.map(item => {
                  const ft = shoes.some(s=>s.id===item.id) ? computeShoeFeatures(item, athleteProfile) : computePoleFeatures(item, athleteProfile);
                  return (
                    <GearCard key={item.id} item={item} features={ft} isSelected={selected?.id===item.id}
                      onClick={()=>setSelected({id:item.id})} t={t}/>
                  );
                })}
              </div>
              <AnimatePresence>
                {selItem && selFeatures && selFeatures.gearType === (tab==="shoes"?"shoe":"pole") && (
                  <GearDetail item={selItem} features={selFeatures} onLogKm={doLogKm} t={t}/>
                )}
              </AnimatePresence>
            </>
          )}
        </motion.div>
      )}

      {/* ── ADD SHOE ── */}
      {subMode === "addShoe" && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} style={{ paddingBottom:"var(--z-space-6)" }}>
          <SectionLabel>{t.gear.addShoe}</SectionLabel>
          <div style={G.grid2}>
            <TI label={t.gear.brand}   value={shoeForm.brand}   onChange={v=>sf("brand",v)}   ph="Hoka"/>
            <TI label={t.gear.model}   value={shoeForm.model}   onChange={v=>sf("model",v)}   ph="Speedgoat 6"/>
            <TI label={t.gear.version} value={shoeForm.version} onChange={v=>sf("version",v)} ph="2024"/>
          </div>
          <SectionLabel>{t.gear.geometry}</SectionLabel>
          <div style={G.grid2}>
            <NI label={t.gear.drop}     value={shoeForm.drop}         onChange={v=>sf("drop",v)}         ph="4"/>
            <NI label={t.gear.lugDepth} value={shoeForm.lugDepth}     onChange={v=>sf("lugDepth",v)}     ph="5"/>
            <NI label={t.gear.stack}    value={shoeForm.stackHeight}   onChange={v=>sf("stackHeight",v)}  ph="32"/>
            <NI label={t.gear.weight}   value={shoeForm.weightGrams}   onChange={v=>sf("weightGrams",v)}  ph="290"/>
          </div>
          <SI label={t.gear.toebox}        value={shoeForm.toebox}        onChange={v=>sf("toebox",v)}        options={[["narrow","Narrow"],["standard","Standard"],["wide","Wide"],["extra-wide","Extra Wide"]]}/>
          <SI label={t.gear.heelStability} value={shoeForm.heelStability} onChange={v=>sf("heelStability",v)} options={[["low","Low"],["medium","Medium"],["high","High"]]}/>
          <SectionLabel>{t.gear.terrainSuit}</SectionLabel>
          {[["terrainRoad","ROAD"],["terrainTrailEasy","TRAIL EASY"],["terrainTrailTechnical","TRAIL TECH"],["terrainMountain","MOUNTAIN"],["terrainMud","MUD"]].map(([k,l])=>(
            <SLR key={k} label={l} value={shoeForm[k]} onChange={v=>sf(k,v)} display={shoeForm[k]}/>
          ))}
          <SectionLabel>{t.gear.currentMileage}</SectionLabel>
          <div style={G.grid2}>
            <NI label={t.gear.currentKm}   value={shoeForm.currentKm}        onChange={v=>sf("currentKm",v)}        ph="0"/>
            <NI label={t.gear.currentVert} value={shoeForm.currentVertM}      onChange={v=>sf("currentVertM",v)}     ph="0"/>
            <NI label={t.gear.lifespan}    value={shoeForm.targetLifespanKm}  onChange={v=>sf("targetLifespanKm",v)} ph="700"/>
            <NI label={lang === "vi" ? "GIÁ MUA (TUỲ CHỌN)" : "PURCHASE PRICE (OPTIONAL)"} value={shoeForm.purchasePrice} onChange={v=>sf("purchasePrice",v)} ph="0"/>
            <TI label={lang === "vi" ? "TIỀN TỆ" : "CURRENCY"} value={shoeForm.currency} onChange={v=>sf("currency",v)} ph="VND"/>
          </div>
          <SaveButton onClick={doAddShoe} disabled={!shoeForm.brand||!shoeForm.model} saving={saving} saved={saved} label={t.gear.addGear} savedLabel={t.gear.gearSaved}/>
        </motion.div>
      )}

      {/* ── ADD POLE ── */}
      {subMode === "addPole" && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} style={{ paddingBottom:"var(--z-space-6)" }}>
          <SectionLabel>{t.gear.addPole}</SectionLabel>
          <div style={G.grid2}>
            <TI label={t.gear.brand}   value={poleForm.brand}   onChange={v=>pf("brand",v)}   ph="Black Diamond"/>
            <TI label={t.gear.model}   value={poleForm.model}   onChange={v=>pf("model",v)}   ph="Distance Carbon Z"/>
            <TI label={t.gear.version} value={poleForm.version} onChange={v=>pf("version",v)} ph="2024"/>
          </div>
          <SI label={t.gear.poleLength}   value={poleForm.lengthType} onChange={v=>pf("lengthType",v)} options={[["fixed",t.gear.fixed],["adjustable",t.gear.adjustable]]}/>
          <SI label={t.gear.poleMaterial} value={poleForm.material}   onChange={v=>pf("material",v)}   options={[["carbon",t.gear.carbon],["aluminum",t.gear.aluminum]]}/>
          <SI label={t.gear.poleTip}      value={poleForm.tipType}    onChange={v=>pf("tipType",v)}    options={[["carbide",t.gear.carbide],["rubber",t.gear.rubber]]}/>
          <SI label={t.gear.poleGrip}     value={poleForm.gripType}   onChange={v=>pf("gripType",v)}   options={[["cork",t.gear.cork],["foam",t.gear.foam],["rubber",t.gear.rubber]]}/>
          <SI label={t.gear.poleStrap}    value={poleForm.hasStrap}   onChange={v=>pf("hasStrap",v)}   options={[["yes",t.gear.yes],["no",t.gear.no]]}/>
          <div style={G.grid2}>
            <NI label={t.gear.weight}      value={poleForm.weightGrams}      onChange={v=>pf("weightGrams",v)}      ph="500"/>
            <NI label={t.gear.currentKm}   value={poleForm.currentKm}        onChange={v=>pf("currentKm",v)}        ph="0"/>
            <NI label={t.gear.currentVert} value={poleForm.currentVertM}      onChange={v=>pf("currentVertM",v)}     ph="0"/>
            <NI label={t.gear.lifespan}    value={poleForm.targetLifespanKm}  onChange={v=>pf("targetLifespanKm",v)} ph="1200"/>
            <NI label={lang === "vi" ? "GIÁ MUA (TUỲ CHỌN)" : "PURCHASE PRICE (OPTIONAL)"} value={poleForm.purchasePrice} onChange={v=>pf("purchasePrice",v)} ph="0"/>
            <TI label={lang === "vi" ? "TIỀN TỆ" : "CURRENCY"} value={poleForm.currency} onChange={v=>pf("currency",v)} ph="VND"/>
          </div>
          <SaveButton onClick={doAddPole} disabled={!poleForm.brand||!poleForm.model} saving={saving} saved={saved} label={t.gear.addGear} savedLabel={t.gear.gearSaved}/>
        </motion.div>
      )}
    </div>
  );
}

const G = {
  page:  { padding:"var(--z-space-35) var(--z-space-4) var(--z-space-0)" },
  tabRow:{ display:"flex", alignItems:"flex-start", gap:"var(--z-space-25)", marginBottom:"var(--z-space-4)" },
  grid2: { display:"grid", gridTemplateColumns:"1fr 1fr", gap:"var(--z-space-2)", marginBottom:"var(--z-space-3)" },
};
