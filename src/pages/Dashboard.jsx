import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLang } from "../lib/i18n";
import { getAthleteProfile, saveAthleteProfile } from "../lib/db/profileDb";
import { ensureUserDoc } from "../lib/db/userDb";
import { computeAthleteFeatures } from "../lib/engines/athleteEngine";
import { toNum } from "../lib/utils";
import LangToggle    from "../components/ui/LangToggle";
import SectionLabel  from "../components/ui/SectionLabel";
import TrainingPage  from "./TrainingPage";
import RacePage      from "./RacePage";
import GearPage      from "./GearPage";
import CoachPage     from "./CoachPage";

// ── Icons ─────────────────────────────────────────────────────────────────────
const Ic = {
  Activity: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  Mountain: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3L2 21h20L14 3z"/></svg>,
  Target:   () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>,
  Brain:    () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/></svg>,
  Shoe:     () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 16l2-8h6l2 4h4l2-4h2l2 8H2z"/></svg>,
  User:     () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>,
  LogOut:   () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  Chevron:  () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6"/></svg>,
};

const NAV_ITEMS = [
  { id: "overview",  key: "home",     Icon: Ic.Activity },
  { id: "training",  key: "training", Icon: Ic.Mountain },
  { id: "race",      key: "race",     Icon: Ic.Target   },
  { id: "coach",     key: "coach",    Icon: Ic.Brain    },
  { id: "gear",      key: "gear",     Icon: Ic.Shoe     },
  { id: "profile",   key: "profile",  Icon: Ic.User     },
];

// ── Root Dashboard ─────────────────────────────────────────────────────────────
export default function Dashboard({ user, onSignOut }) {
  const { t } = useLang();
  const [tab,     setTab]     = useState("overview");
  const [profile, setProfile] = useState(null);
  const [ready,   setReady]   = useState(false);

  useEffect(() => {
    if (!user?.uid) return;
    (async () => {
      try {
        await ensureUserDoc(user.uid, user.email, user.displayName, user.photoURL);
        const p = await getAthleteProfile(user.uid);
        setProfile(p);
      } catch (e) {
        console.error("Dashboard init error:", e);
      } finally {
        setReady(true);
      }
    })();
  }, [user?.uid]);

  const hasProfile = !!profile;

  return (
    <div style={S.root}>
      {/* Header */}
      <header style={S.header}>
        <div style={S.wordmarkRow}>
          <ZMark />
          <div>
            <span style={S.brand}>ZENX</span>
            <span style={S.brandSub}>ULTRA</span>
          </div>
        </div>
        <div style={S.headerRight}>
          {ready && !hasProfile && (
            <div style={S.warnDot} onClick={() => setTab("profile")} title="Setup required"/>
          )}
          {hasProfile && (
            <div style={S.activePill}>
              <span style={S.activeDot}/><span style={S.activeLabel}>{t.common.active}</span>
            </div>
          )}
          <LangToggle />
          {user?.photoURL && (
            <img src={user.photoURL} style={S.avatar} referrerPolicy="no-referrer" alt=""/>
          )}
          <button style={S.iconBtn} onClick={onSignOut}><Ic.LogOut /></button>
        </div>
      </header>

      {/* Pages */}
      <main style={S.main}>
        <AnimatePresence mode="wait">
          <motion.div key={tab}
            initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }} transition={{ duration: 0.16 }}
            style={{ minHeight: "100%" }}>
            {tab === "overview" && <OverviewPage user={user} profile={profile} ready={ready} goTo={setTab}/>}
            {tab === "training" && (hasProfile ? <TrainingPage uid={user?.uid}/> : <Gate label="Signal Engine" goTo={setTab}/>)}
            {tab === "race"     && (hasProfile ? <RacePage     uid={user?.uid}/> : <Gate label="Race Intelligence" goTo={setTab}/>)}
            {tab === "coach"    && (hasProfile ? <CoachPage    uid={user?.uid}/> : <Gate label="AI Coach" goTo={setTab}/>)}
            {tab === "gear"     && (hasProfile ? <GearPage     uid={user?.uid} athleteProfile={profile}/> : <Gate label="Gear Engine" goTo={setTab}/>)}
            {tab === "profile"  && <ProfilePage uid={user?.uid} existing={profile} onSaved={p => { setProfile(p); setTab("overview"); }}/>}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Nav */}
      <nav style={S.nav}>
        {NAV_ITEMS.map(({ id, key, Icon }) => {
          const active = tab === id;
          const dim    = !hasProfile && id !== "overview" && id !== "profile";
          const col    = active ? "#00C896" : dim ? "#3A5A52" : "#7FA898";
          return (
            <button key={id} style={S.navBtn} onClick={() => setTab(id)}>
              <span style={{ color: col }}><Icon /></span>
              <span style={{ ...S.navLabel, color: col }}>{t.nav[key]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

// ── Overview ──────────────────────────────────────────────────────────────────
function OverviewPage({ user, profile, ready, goTo }) {
  const { t } = useLang();
  const f    = profile?._features;
  const name = user?.displayName?.split(" ")[0] ?? "Athlete";
  const h    = new Date().getHours();
  const hi   = h < 12 ? t.overview.goodMorning : h < 18 ? t.overview.goodAfternoon : t.overview.goodEvening;

  return (
    <div style={P.page}>
      {/* Greeting */}
      <div style={P.greetRow}>
        <div>
          <p style={P.greetSub}>{hi}</p>
          <h1 style={P.greetName}>{name}</h1>
        </div>
        <div style={P.dateBadge}>
          <span style={P.dateText}>
            {new Date().toLocaleDateString("vi-VN", { day: "2-digit", month: "short" }).toUpperCase()}
          </span>
        </div>
      </div>

      {/* Setup CTA */}
      {ready && !profile && (
        <motion.div style={P.setupCard} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div style={P.setupTop}>
            <span style={P.pulse}/>
            <span style={P.setupLabel}>{t.overview.intelligenceOffline}</span>
          </div>
          <p style={P.setupDesc}>{t.overview.setupDesc}</p>
          <button style={P.setupBtn} onClick={() => goTo("profile")}>
            <span>{t.overview.setupBtn}</span><Ic.Chevron />
          </button>
        </motion.div>
      )}

      {/* Score cards */}
      {f && (
        <>
          <div style={P.scoreGrid}>
            <SCard label="ADAPTATION"   val={f.adaptationCapacityScore}              col="#00C896"/>
            <SCard label="FATIGUE TOL." val={f.fatigueTolerance}                     col="#6C7EF0"/>
            <SCard label="EXP FACTOR"   val={Math.round(f.experienceWeightFactor*100)} col="#8B6FD4"/>
            <SCard label="INJ. RISK"    val={f.injuryRiskSensitivity}                col={f.injuryRiskSensitivity > 50 ? "#E05555" : "#EF9F27"}/>
          </div>

          <SectionLabel>{t.overview.quickActions}</SectionLabel>
          <div style={P.actionList}>
            {[
              { label: t.overview.logTraining,  hint: "Signal Engine",   tab: "training" },
              { label: t.overview.calcRSI,       hint: "RSI v1.0",        tab: "race"     },
              { label: t.overview.askCoach,      hint: "Claude Sonnet 4", tab: "coach"    },
              { label: t.overview.checkGear,     hint: "Gear Engine",     tab: "gear"     },
            ].map(a => (
              <motion.button key={a.tab} style={P.actionBtn} onClick={() => goTo(a.tab)} whileTap={{ scale: 0.98 }}>
                <div>
                  <span style={P.actionLabel}>{a.label}</span>
                  <span style={P.actionHint}>{a.hint}</span>
                </div>
                <Ic.Chevron/>
              </motion.button>
            ))}
          </div>
        </>
      )}

      <p style={P.motto}>{t.overview.motto}</p>
    </div>
  );
}

function SCard({ label, val, col }) {
  return (
    <div style={P.sCard}>
      <span style={{ ...P.sVal, color: col }}>{val}</span>
      <span style={P.sLabel}>{label}</span>
      <div style={P.sTrack}>
        <motion.div style={{ ...P.sFill, background: col }}
          initial={{ width: 0 }} animate={{ width: `${val}%` }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}/>
      </div>
    </div>
  );
}

// ── Gate ──────────────────────────────────────────────────────────────────────
function Gate({ label, goTo }) {
  const { t } = useLang();
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:"55vh", gap:16, padding:"0 32px" }}>
      <p style={{ fontSize:13, color:"#4A5E72", letterSpacing:"0.16em", fontFamily:"monospace" }}>ENGINE LOCKED</p>
      <p style={{ fontSize:20, color:"#3A4A5E", fontFamily:"'DM Serif Display',serif", textAlign:"center" }}>{label}</p>
      <p style={{ fontSize:13, color:"#4A5E72", fontFamily:"monospace", textAlign:"center" }}>Requires Athlete Profile</p>
      <button style={gateBtn} onClick={() => goTo("profile")}>
        <span>{t.overview.setupBtn}</span><Ic.Chevron/>
      </button>
    </div>
  );
}
const gateBtn = {
  display:"flex", alignItems:"center", justifyContent:"space-between",
  padding:"11px 16px", background:"rgba(0,200,150,0.06)",
  border:"1px solid rgba(0,200,150,0.2)", borderRadius:8,
  color:"#00C896", fontSize:13, letterSpacing:"0.08em",
  cursor:"pointer", fontFamily:"monospace", fontWeight:600,
  width:"100%", maxWidth:280,
};

// ── Profile Page ──────────────────────────────────────────────────────────────
function ProfilePage({ uid, existing, onSaved }) {
  const { t } = useLang();
  const [step,   setStep]   = useState(0);
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState(null);
  const [form,   setForm]   = useState({
    height: existing?.physiology?.height ?? "",
    weight: existing?.physiology?.weight ?? "",
    sex:    existing?.physiology?.sex    ?? "",
    age:    existing?.physiology?.age    ?? "",
    level:       existing?.experience?.level       ?? "",
    ultraCount:  existing?.experience?.ultraCount  ?? "0",
    longestRace: existing?.experience?.longestRace ?? "0",
    trainingAge: existing?.experience?.trainingAge ?? "1",
    footWidth:  existing?.footMorphology?.footWidth ?? "",
    archType:   existing?.footMorphology?.archType  ?? "",
    pronation:  existing?.footMorphology?.pronation ?? "",
    avgSleep:        existing?.sleepBaseline?.avgHours        ?? "7",
    recoveryQuality: existing?.sleepBaseline?.recoveryQuality ?? "7",
  });

  const u = (k, v) => setForm(p => ({ ...p, [k]: v }));

  async function finish() {
    if (!uid) return;
    setSaving(true); setError(null);
    try {
      const data = {
        physiology:    { height: toNum(form.height), weight: toNum(form.weight), sex: form.sex, age: toNum(form.age) },
        experience:    { level: form.level, ultraCount: toNum(form.ultraCount), longestRace: toNum(form.longestRace), trainingAge: toNum(form.trainingAge) },
        injuries:      existing?.injuries ?? [],
        footMorphology:{ footWidth: form.footWidth, archType: form.archType, pronation: form.pronation },
        sleepBaseline: { avgHours: toNum(form.avgSleep), recoveryQuality: toNum(form.recoveryQuality) },
      };
      await saveAthleteProfile(uid, data);
      onSaved({ ...data, _features: computeAthleteFeatures(data) });
    } catch (e) {
      console.error("saveProfile error:", e);
      setError(t.errors.saveFailed + ": " + e.message);
    } finally {
      setSaving(false);
    }
  }

  const STEPS = [t.profile.physiology, t.profile.experience, t.profile.morphology, t.profile.recovery];

  return (
    <div style={PR.page}>
      {/* Steps */}
      <div style={PR.steps}>
        {STEPS.map((label, i) => (
          <div key={i} style={PR.stepItem}>
            <div style={{ ...PR.dot, background: i < step ? "#00C896" : "transparent", borderColor: i <= step ? "#00C896" : "#2D3A4F" }}>
              {i < step
                ? <span style={{ color:"#080C14", fontSize:11, fontWeight:700 }}>✓</span>
                : <span style={{ fontSize:11, color: i === step ? "#00C896" : "#4A5E72", fontFamily:"monospace" }}>{String(i+1).padStart(2,"0")}</span>
              }
            </div>
            <span style={{ fontSize:12, fontFamily:"monospace", letterSpacing:"0.08em", color: i===step?"#E8F2EE":i<step?"#00C896":"#4A5E72" }}>{label}</span>
          </div>
        ))}
      </div>

      {error && <div style={{ background:"rgba(224,85,85,0.12)", border:"1px solid rgba(224,85,85,0.3)", borderRadius:7, padding:"10px 14px", marginBottom:12, fontSize:13, color:"#E05555", fontFamily:"monospace" }}>{error}</div>}

      <AnimatePresence mode="wait">
        {step === 0 && (
          <Slide key="s0">
            <StepHead title={t.profile.physiology} sub={t.profile.physiologySub}/>
            <Grid2>
              <NI label={t.profile.height} val={form.height} set={v=>u("height",v)} ph="170"/>
              <NI label={t.profile.weight} val={form.weight} set={v=>u("weight",v)} ph="65"/>
              <NI label={t.profile.age}    val={form.age}    set={v=>u("age",v)}    ph="32"/>
            </Grid2>
            <SI label={t.profile.sex} val={form.sex} set={v=>u("sex",v)}
              opts={[["","—"],["male",t.profile.male],["female",t.profile.female],["other",t.profile.other]]}/>
            <PNav onNext={()=>setStep(1)} ok={form.height&&form.weight&&form.age&&form.sex} t={t}/>
          </Slide>
        )}
        {step === 1 && (
          <Slide key="s1">
            <StepHead title={t.profile.experience} sub={t.profile.experienceSub}/>
            <OG label={t.profile.level} val={form.level} set={v=>u("level",v)}
              opts={["beginner","intermediate","advanced","elite"]}
              labels={Object.values(t.profile.levels)}/>
            <Grid2>
              <NI label={t.profile.ultraCount}  val={form.ultraCount}  set={v=>u("ultraCount",v)}  ph="0"/>
              <NI label={t.profile.longestRace} val={form.longestRace} set={v=>u("longestRace",v)} ph="50"/>
              <NI label={t.profile.trainingAge} val={form.trainingAge} set={v=>u("trainingAge",v)} ph="2"/>
            </Grid2>
            <PNav onBack={()=>setStep(0)} onNext={()=>setStep(2)} ok={form.level} t={t}/>
          </Slide>
        )}
        {step === 2 && (
          <Slide key="s2">
            <StepHead title={t.profile.morphology} sub={t.profile.morphologySub}/>
            <OG label={t.profile.footWidth} val={form.footWidth} set={v=>u("footWidth",v)}
              opts={["narrow","standard","wide","extra-wide"]}
              labels={["Narrow","Standard","Wide","Extra Wide"]} sm/>
            <OG label={t.profile.archType} val={form.archType} set={v=>u("archType",v)}
              opts={["flat","neutral","high"]} labels={["Flat","Neutral","High"]}/>
            <OG label={t.profile.pronation} val={form.pronation} set={v=>u("pronation",v)}
              opts={["supination","neutral","overpronation"]} labels={["Supination","Neutral","Overpronation"]} sm/>
            <PNav onBack={()=>setStep(1)} onNext={()=>setStep(3)} ok={form.footWidth&&form.archType&&form.pronation} t={t}/>
          </Slide>
        )}
        {step === 3 && (
          <Slide key="s3">
            <StepHead title={t.profile.recovery} sub={t.profile.recoverySub}/>
            <SLR label={t.profile.avgSleep} min={4} max={10} step={0.5} val={form.avgSleep} set={v=>u("avgSleep",v)} display={`${form.avgSleep}h`}/>
            <SLR label={t.profile.recoveryQuality} min={1} max={10} val={form.recoveryQuality} set={v=>u("recoveryQuality",v)} display={`${form.recoveryQuality}/10`}/>
            <PNav onBack={()=>setStep(2)} onNext={finish} ok={true} t={t}
              label={saving?"INITIALIZING...":t.profile.initEngines}/>
          </Slide>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Profile micro-components ──────────────────────────────────────────────────
const Slide = ({children}) => (
  <motion.div initial={{opacity:0,x:10}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-10}} transition={{duration:0.18}} style={{paddingBottom:32}}>
    {children}
  </motion.div>
);
const StepHead = ({title,sub}) => (
  <>
    <h2 style={PR.title}>{title}</h2>
    <p style={PR.sub}>{sub}</p>
  </>
);
const Grid2 = ({children}) => <div style={PR.g2}>{children}</div>;
const NI = ({label,val,set,ph}) => (
  <div>
    <label style={PR.lbl}>{label}</label>
    <input style={{...PR.inp,marginTop:5}} type="number" inputMode="decimal" value={val} onChange={e=>set(e.target.value)} placeholder={ph}/>
  </div>
);
const SI = ({label,val,set,opts}) => (
  <div style={{marginBottom:14}}>
    <label style={PR.lbl}>{label}</label>
    <select style={{...PR.inp,marginTop:5}} value={val} onChange={e=>set(e.target.value)}>
      {opts.map(([v,l])=><option key={v} value={v}>{l}</option>)}
    </select>
  </div>
);
const OG = ({label,val,set,opts,labels,sm}) => (
  <div style={{marginBottom:14}}>
    <label style={PR.lbl}>{label}</label>
    <div style={{display:"grid",gridTemplateColumns:`repeat(${opts.length<=3?opts.length:2},1fr)`,gap:6,marginTop:6}}>
      {opts.map((o,i)=>(
        <button key={o} style={{...PR.optBtn,fontSize:sm?12:13,borderColor:val===o?"rgba(0,200,150,0.3)":"#2D3A4F",color:val===o?"#00C896":"#A0BEB6",background:val===o?"rgba(0,200,150,0.06)":"transparent"}} onClick={()=>set(o)}>
          {labels?.[i]??(o.charAt(0).toUpperCase()+o.slice(1))}
        </button>
      ))}
    </div>
  </div>
);
const SLR = ({label,min,max,step=1,val,set,display}) => (
  <div style={{marginBottom:16}}>
    <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
      <label style={PR.lbl}>{label}</label>
      <span style={{fontSize:13,color:"#00C896",fontFamily:"monospace"}}>{display}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={val} onChange={e=>set(e.target.value)} style={{width:"100%",accentColor:"#00C896"}}/>
  </div>
);
const PNav = ({onBack,onNext,ok,t,label}) => (
  <div style={PR.nav}>
    {onBack && <button style={PR.backBtn} onClick={onBack}>← {t.common.back}</button>}
    <button style={{...PR.nextBtn,opacity:ok?1:0.35,cursor:ok?"pointer":"not-allowed"}} onClick={ok?onNext:undefined} disabled={!ok}>
      {label??`${t.common.next} →`}
    </button>
  </div>
);

// ── ZenX Logo mark ────────────────────────────────────────────────────────────
function ZMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
      <rect width="28" height="28" rx="3" fill="#00C896" fillOpacity="0.08" stroke="#00C896" strokeWidth="1"/>
      <path d="M7 8h14L7 20h14" stroke="#00C896" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const S = {
  root:        { height:"100vh",display:"flex",flexDirection:"column",background:"#080C14",color:"#E8F2EE",fontFamily:"'DM Mono','Courier New',monospace",maxWidth:480,margin:"0 auto" },
  header:      { display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 16px 10px",borderBottom:"1px solid #1E2D42",background:"rgba(8,12,20,0.96)",backdropFilter:"blur(10px)",position:"sticky",top:0,zIndex:50,flexShrink:0 },
  wordmarkRow: { display:"flex",alignItems:"center",gap:8 },
  brand:       { fontSize:14,fontWeight:700,letterSpacing:"0.14em",color:"#E8F2EE" },
  brandSub:    { display:"block",fontSize:10,letterSpacing:"0.18em",color:"#4A5E72",marginTop:-1 },
  headerRight: { display:"flex",alignItems:"center",gap:8 },
  warnDot:     { width:8,height:8,borderRadius:"50%",background:"#EF9F27",boxShadow:"0 0 6px rgba(239,159,39,0.5)",cursor:"pointer",animation:"pulse 2s ease-in-out infinite" },
  activePill:  { display:"flex",alignItems:"center",gap:4,background:"rgba(0,200,150,0.06)",border:"1px solid rgba(0,200,150,0.15)",borderRadius:12,padding:"3px 8px" },
  activeDot:   { width:4,height:4,borderRadius:"50%",background:"#00C896" },
  activeLabel: { fontSize:11,letterSpacing:"0.12em",color:"#00C896",fontFamily:"monospace" },
  avatar:      { width:26,height:26,borderRadius:"50%",border:"1px solid rgba(0,200,150,0.2)" },
  iconBtn:     { background:"none",border:"none",cursor:"pointer",color:"#4A5E72",display:"flex",alignItems:"center",padding:4 },
  main:        { flex:1,overflowY:"auto",overflowX:"hidden",paddingBottom:64,WebkitOverflowScrolling:"touch" },
  nav:         { position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:480,background:"rgba(8,12,20,0.97)",backdropFilter:"blur(12px)",borderTop:"1px solid #1E2D42",display:"flex",padding:"6px 0 calc(6px + env(safe-area-inset-bottom))",zIndex:100 },
  navBtn:      { flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3,padding:"7px 2px",background:"none",border:"none",cursor:"pointer" },
  navLabel:    { fontSize:12,letterSpacing:"0.07em",fontFamily:"monospace",fontWeight:500 },
};

const P = {
  page:        { padding:"16px 16px 0" },
  greetRow:    { display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:20 },
  greetSub:    { fontSize:13,color:"#7FA898",letterSpacing:"0.1em",fontFamily:"monospace",marginBottom:3 },
  greetName:   { fontSize:28,fontFamily:"'DM Serif Display',serif",fontWeight:400,color:"#E8F2EE" },
  dateBadge:   { background:"#1E2535",border:"1px solid #2D3A4F",borderRadius:8,padding:"8px 12px" },
  dateText:    { fontSize:13,color:"#7FA898",letterSpacing:"0.1em",fontFamily:"monospace" },
  setupCard:   { background:"#1E2535",border:"1px solid rgba(239,159,39,0.25)",borderRadius:10,padding:16,marginBottom:20 },
  setupTop:    { display:"flex",alignItems:"center",gap:8,marginBottom:10 },
  pulse:       { width:6,height:6,borderRadius:"50%",background:"#EF9F27",display:"inline-block",animation:"pulse 2s ease-in-out infinite" },
  setupLabel:  { fontSize:13,letterSpacing:"0.14em",color:"#EF9F27",fontFamily:"monospace",fontWeight:700 },
  setupDesc:   { fontSize:13,color:"#7FA898",lineHeight:1.6,marginBottom:14,fontFamily:"monospace" },
  setupBtn:    { display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",padding:"11px 14px",background:"rgba(0,200,150,0.06)",border:"1px solid rgba(0,200,150,0.2)",borderRadius:7,color:"#00C896",fontSize:13,letterSpacing:"0.08em",cursor:"pointer",fontFamily:"monospace",fontWeight:700 },
  scoreGrid:   { display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:20 },
  sCard:       { background:"#1E2535",border:"1px solid #2D3A4F",borderRadius:8,padding:"14px 14px 12px" },
  sVal:        { display:"block",fontSize:26,fontFamily:"'DM Serif Display',serif",marginBottom:3 },
  sLabel:      { display:"block",fontSize:12,color:"#7FA898",letterSpacing:"0.12em",fontFamily:"monospace",marginBottom:8 },
  sTrack:      { height:2,background:"#2D3A4F",borderRadius:1,overflow:"hidden" },
  sFill:       { height:"100%",borderRadius:1 },
  actionList:  { display:"flex",flexDirection:"column",gap:8,marginBottom:20 },
  actionBtn:   { display:"flex",alignItems:"center",justifyContent:"space-between",padding:"14px 16px",background:"#1E2535",border:"1px solid #2D3A4F",borderRadius:9,cursor:"pointer",color:"#7FA898",textAlign:"left" },
  actionLabel: { display:"block",fontSize:14,color:"#C8DED8",fontFamily:"monospace",marginBottom:3 },
  actionHint:  { display:"block",fontSize:12,color:"#7FA898",letterSpacing:"0.08em",fontFamily:"monospace" },
  motto:       { textAlign:"center",fontSize:12,color:"#4A5E72",letterSpacing:"0.12em",fontFamily:"monospace",paddingTop:16,paddingBottom:8,borderTop:"1px solid #1E2D42" },
};

const PR = {
  page:   { padding:"16px 16px 0" },
  steps:  { display:"flex",marginBottom:24 },
  stepItem:{ flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:5 },
  dot:    { width:24,height:24,borderRadius:"50%",border:"1px solid",display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.3s" },
  title:  { fontSize:22,fontFamily:"'DM Serif Display',serif",fontWeight:400,color:"#E8F2EE",marginBottom:6 },
  sub:    { fontSize:13,color:"#7FA898",lineHeight:1.6,fontFamily:"monospace",marginBottom:20 },
  lbl:    { fontSize:12,letterSpacing:"0.12em",color:"#A0BEB6",fontFamily:"monospace",fontWeight:600 },
  g2:     { display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:14 },
  inp:    { width:"100%",background:"#1E2535",border:"1px solid #2D3A4F",borderRadius:7,color:"#E8F2EE",fontSize:14,padding:"10px 12px",outline:"none",fontFamily:"monospace",boxSizing:"border-box" },
  optBtn: { padding:"10px 8px",background:"transparent",border:"1px solid",borderRadius:7,cursor:"pointer",letterSpacing:"0.04em",fontFamily:"monospace",transition:"all 0.15s",textAlign:"center" },
  nav:    { display:"flex",gap:8,marginTop:24,paddingTop:16,borderTop:"1px solid #1E2D42" },
  backBtn:{ padding:"11px 16px",background:"transparent",border:"1px solid #2D3A4F",borderRadius:7,color:"#7FA898",fontSize:13,letterSpacing:"0.1em",cursor:"pointer",fontFamily:"monospace" },
  nextBtn:{ flex:1,padding:"11px",background:"rgba(0,200,150,0.08)",border:"1px solid rgba(0,200,150,0.25)",borderRadius:7,color:"#00C896",fontSize:13,letterSpacing:"0.1em",fontFamily:"monospace",fontWeight:700,transition:"opacity 0.2s" },
};
