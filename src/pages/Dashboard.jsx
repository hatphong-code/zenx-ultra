import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  getAthleteProfile, saveAthleteProfile, ensureUserDoc, computeAthleteFeatures,
} from "../services/zenxUltraService";
import TrainingPage from "./TrainingPage";
import RacePage     from "./RacePage";
import GearPage     from "./GearPage";
import CoachPage    from "./CoachPage";

// ─── Icons ────────────────────────────────────────────────────────────────────
const Icon = {
  Activity: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  Mountain: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3L2 21h20L14 3z"/></svg>,
  Target:   () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>,
  Brain:    () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/></svg>,
  Shoe:     () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 16l2-8h6l2 4h4l2-4h2l2 8H2z"/></svg>,
  User:     () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>,
  LogOut:   () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  Chevron:  () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6"/></svg>,
};

const NAV = [
  { id: "overview",  label: "Home",     Ic: Icon.Activity },
  { id: "training",  label: "Training", Ic: Icon.Mountain },
  { id: "race",      label: "Race",     Ic: Icon.Target   },
  { id: "coach",     label: "Coach",    Ic: Icon.Brain    },
  { id: "gear",      label: "Gear",     Ic: Icon.Shoe     },
  { id: "profile",   label: "Profile",  Ic: Icon.User     },
];

// ─── Root Dashboard ───────────────────────────────────────────────────────────
export default function Dashboard({ user, onSignOut }) {
  const [tab,     setTab]     = useState("overview");
  const [profile, setProfile] = useState(null);
  const [ready,   setReady]   = useState(false);

  useEffect(() => {
    if (!user?.uid) return;
    (async () => {
      await ensureUserDoc(user.uid, user.email, user.displayName, user.photoURL).catch(() => {});
      const p = await getAthleteProfile(user.uid).catch(() => null);
      setProfile(p);
      setReady(true);
    })();
  }, [user?.uid]);

  const hasProfile = !!profile;

  function goTo(id) { setTab(id); }

  const pageProps = { uid: user?.uid };

  return (
    <div style={s.root}>

      {/* Header */}
      <header style={s.header}>
        <div style={s.wordmarkRow}>
          <ZMark />
          <div>
            <span style={s.brand}>ZENX</span>
            <span style={s.brandSub}>ULTRA</span>
          </div>
        </div>
        <div style={s.headerRight}>
          {ready && !hasProfile && <div style={s.warnDot} title="Setup required" onClick={() => goTo("profile")} />}
          {hasProfile && (
            <div style={s.activePill}>
              <span style={s.activeDot} /><span style={s.activeLabel}>ACTIVE</span>
            </div>
          )}
          {user?.photoURL && <img src={user.photoURL} style={s.avatar} referrerPolicy="no-referrer" alt="" />}
          <button style={s.iconBtn} onClick={onSignOut}><Icon.LogOut /></button>
        </div>
      </header>

      {/* Page area */}
      <main style={s.main}>
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }}
            transition={{ duration: 0.16 }}
            style={{ minHeight: "100%" }}
          >
            {tab === "overview" && <OverviewPage user={user} profile={profile} ready={ready} goTo={goTo} />}
            {tab === "training" && (hasProfile ? <TrainingPage {...pageProps} /> : <Gate label="Signal Engine" goTo={goTo} />)}
            {tab === "race"     && (hasProfile ? <RacePage     {...pageProps} /> : <Gate label="Race Intelligence" goTo={goTo} />)}
            {tab === "coach"    && (hasProfile ? <CoachPage    {...pageProps} /> : <Gate label="AI Coach" goTo={goTo} />)}
            {tab === "gear"     && (hasProfile ? <GearPage     {...pageProps} athleteProfile={profile} /> : <Gate label="Gear Engine" goTo={goTo} />)}
            {tab === "profile"  && (
              <ProfilePage
                uid={user?.uid}
                existing={profile}
                onSaved={p => { setProfile(p); goTo("overview"); }}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Nav */}
      <nav style={s.nav}>
        {NAV.map(({ id, label, Ic }) => {
          const active = tab === id;
          const dim    = !hasProfile && id !== "overview" && id !== "profile";
          const col    = active ? "#00C896" : dim ? "#1A2840" : "#2A3A52";
          return (
            <button key={id} style={s.navBtn} onClick={() => goTo(id)}>
              <span style={{ color: col }}><Ic /></span>
              <span style={{ ...s.navLabel, color: col }}>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

// ─── Overview ─────────────────────────────────────────────────────────────────
function OverviewPage({ user, profile, ready, goTo }) {
  const f   = profile?._features;
  const name = user?.displayName?.split(" ")[0] ?? "Athlete";
  const h   = new Date().getHours();
  const hi  = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";

  return (
    <div style={pg.page}>
      {/* Greeting */}
      <div style={pg.greetRow}>
        <div>
          <p style={pg.greetSub}>{hi}</p>
          <h1 style={pg.greetName}>{name}</h1>
        </div>
        <div style={pg.dateBadge}>
          <span style={pg.dateText}>
            {new Date().toLocaleDateString("vi-VN", { day: "2-digit", month: "short" }).toUpperCase()}
          </span>
        </div>
      </div>

      {/* No profile CTA */}
      {ready && !profile && (
        <motion.div style={pg.setupCard} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div style={pg.setupTop}>
            <span style={pg.pulse} />
            <span style={pg.setupLabel}>INTELLIGENCE OFFLINE</span>
          </div>
          <p style={pg.setupDesc}>
            Hoàn thiện Athlete Profile để khởi động 8 intelligence engines. Chỉ mất 2 phút.
          </p>
          <button style={pg.setupBtn} onClick={() => goTo("profile")}>
            <span>SETUP ATHLETE PROFILE</span><Icon.Chevron />
          </button>
        </motion.div>
      )}

      {/* Score grid when profile exists */}
      {f && (
        <>
          <div style={pg.scoreGrid}>
            <SCard label="ADAPTATION"   val={f.adaptationCapacityScore}            col="#00C896" />
            <SCard label="FATIGUE TOL." val={f.fatigueTolerance}                   col="#6C7EF0" />
            <SCard label="EXP FACTOR"  val={Math.round(f.experienceWeightFactor * 100)} col="#8B6FD4" />
            <SCard label="INJ. RISK"   val={f.injuryRiskSensitivity}              col={f.injuryRiskSensitivity > 50 ? "#E05555" : "#EF9F27"} />
          </div>

          <p style={pg.secLabel}>QUICK ACTIONS</p>
          <div style={pg.actionList}>
            {[
              { label: "Log tuần training",               hint: "Signal Engine",    tab: "training" },
              { label: "Calculate Race Severity Index",   hint: "RSI v1.0",         tab: "race"     },
              { label: "Ask AI Coach",                    hint: "Claude Sonnet 4",  tab: "coach"    },
              { label: "Check shoe lifecycle",            hint: "Gear Engine",      tab: "gear"     },
            ].map(a => (
              <motion.button key={a.tab} style={pg.actionBtn} onClick={() => goTo(a.tab)} whileTap={{ scale: 0.98 }}>
                <div>
                  <span style={pg.actionLabel}>{a.label}</span>
                  <span style={pg.actionHint}>{a.hint}</span>
                </div>
                <Icon.Chevron />
              </motion.button>
            ))}
          </div>
        </>
      )}

      <p style={pg.motto}>"Measure · Model · Predict · Adapt"</p>
    </div>
  );
}

function SCard({ label, val, col }) {
  return (
    <div style={pg.sCard}>
      <span style={{ ...pg.sVal, color: col }}>{val}</span>
      <span style={pg.sLabel}>{label}</span>
      <div style={pg.sTrack}>
        <motion.div style={{ ...pg.sFill, background: col }}
          initial={{ width: 0 }} animate={{ width: `${val}%` }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
      </div>
    </div>
  );
}

// ─── Engine Gate ──────────────────────────────────────────────────────────────
function Gate({ label, goTo }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "55vh", gap: 16, padding: "0 32px" }}>
      <p style={{ fontSize: 9, color: "#1A2840", letterSpacing: "0.16em", fontFamily: "monospace" }}>ENGINE LOCKED</p>
      <p style={{ fontSize: 20, color: "#3A4A5E", fontFamily: "'DM Serif Display', serif", textAlign: "center" }}>{label}</p>
      <p style={{ fontSize: 11, color: "#1A2840", fontFamily: "monospace", textAlign: "center" }}>Requires Athlete Profile</p>
      <button style={gateBtn} onClick={() => goTo("profile")}>
        <span>SETUP PROFILE</span><Icon.Chevron />
      </button>
    </div>
  );
}
const gateBtn = {
  display: "flex", alignItems: "center", justifyContent: "space-between",
  padding: "11px 16px", background: "rgba(0,200,150,0.06)",
  border: "0.5px solid rgba(0,200,150,0.2)", borderRadius: 8,
  color: "#00C896", fontSize: 11, letterSpacing: "0.08em",
  cursor: "pointer", fontFamily: "monospace", fontWeight: 600, width: "100%", maxWidth: 280,
};

// ─── Profile Page ─────────────────────────────────────────────────────────────
function ProfilePage({ uid, existing, onSaved }) {
  const [step,   setStep]   = useState(0);
  const [saving, setSaving] = useState(false);
  const [form,   setForm]   = useState({
    height: existing?.physiology?.height ?? "",
    weight: existing?.physiology?.weight ?? "",
    sex:    existing?.physiology?.sex    ?? "",
    age:    existing?.physiology?.age    ?? "",
    level:       existing?.experience?.level       ?? "",
    ultraCount:  existing?.experience?.ultraCount  ?? "0",
    longestRace: existing?.experience?.longestRace ?? "0",
    trainingAge: existing?.experience?.trainingAge ?? "1",
    footWidth: existing?.footMorphology?.footWidth ?? "",
    archType:  existing?.footMorphology?.archType  ?? "",
    pronation: existing?.footMorphology?.pronation ?? "",
    avgSleep:        existing?.sleepBaseline?.avgHours        ?? "7",
    recoveryQuality: existing?.sleepBaseline?.recoveryQuality ?? "7",
  });

  const u = (k, v) => setForm(p => ({ ...p, [k]: v }));
  const n = v => parseFloat(v) || 0;

  const STEPS = ["Physiology", "Experience", "Morphology", "Recovery"];

  async function finish() {
    if (!uid) return;
    setSaving(true);
    try {
      const data = {
        physiology: { height: n(form.height), weight: n(form.weight), sex: form.sex, age: n(form.age), maxHR: null, restingHR: null, vo2max: null },
        experience: { level: form.level, ultraCount: n(form.ultraCount), longestRace: n(form.longestRace), trainingAge: n(form.trainingAge), runningYears: n(form.trainingAge) },
        injuries: existing?.injuries ?? [],
        footMorphology: { footWidth: form.footWidth, archType: form.archType, pronation: form.pronation, dominantFoot: "right" },
        sleepBaseline: { avgHours: n(form.avgSleep), consistency: "moderate", recoveryQuality: n(form.recoveryQuality) },
      };
      await saveAthleteProfile(uid, data);
      const features = computeAthleteFeatures(data);
      onSaved({ ...data, _features: features });
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  }

  return (
    <div style={pr.page}>
      {/* Step indicator */}
      <div style={pr.steps}>
        {STEPS.map((label, i) => (
          <div key={i} style={pr.stepItem}>
            <div style={{
              ...pr.dot,
              background:   i < step  ? "#00C896"    : "transparent",
              borderColor:  i === step ? "#00C896"    : i < step ? "#00C896" : "#1A2840",
            }}>
              {i < step
                ? <span style={{ color: "#080C14", fontSize: 9, fontWeight: 700 }}>✓</span>
                : <span style={{ fontSize: 9, color: i === step ? "#00C896" : "#1A2840", fontFamily: "monospace" }}>{String(i + 1).padStart(2, "0")}</span>
              }
            </div>
            <span style={{ fontSize: 8, fontFamily: "monospace", letterSpacing: "0.08em", color: i === step ? "#E8EBF0" : i < step ? "#00C896" : "#1A2840" }}>
              {label}
            </span>
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === 0 && (
          <Slide key="s0">
            <SH title="Physiological Baseline" sub="Cơ sở tính Adaptation Capacity + Fatigue Tolerance Index." />
            <G2>
              <NI label="CHIỀU CAO (cm)" val={form.height} set={v => u("height", v)} ph="170" />
              <NI label="CÂN NẶNG (kg)" val={form.weight} set={v => u("weight", v)} ph="65"  />
              <NI label="TUỔI"           val={form.age}    set={v => u("age", v)}    ph="32"  />
            </G2>
            <SI label="GIỚI TÍNH" val={form.sex} set={v => u("sex", v)} opts={[["","—"],["male","Nam"],["female","Nữ"],["other","Khác"]]} />
            <PNav onNext={() => setStep(1)} ok={form.height && form.weight && form.age && form.sex} />
          </Slide>
        )}
        {step === 1 && (
          <Slide key="s1">
            <SH title="Running Experience" sub="Experience Weight Factor calibrates all engine outputs." />
            <OG label="LEVEL" val={form.level} set={v => u("level", v)} opts={["beginner","intermediate","advanced","elite"]} />
            <G2>
              <NI label="SỐ ULTRA HOÀN THÀNH"   val={form.ultraCount}  set={v => u("ultraCount", v)}  ph="0" />
              <NI label="RACE DÀI NHẤT (km)"    val={form.longestRace} set={v => u("longestRace", v)} ph="50" />
              <NI label="NĂM TẬP LUYỆN"         val={form.trainingAge} set={v => u("trainingAge", v)} ph="2" />
            </G2>
            <PNav onBack={() => setStep(0)} onNext={() => setStep(2)} ok={form.level} />
          </Slide>
        )}
        {step === 2 && (
          <Slide key="s2">
            <SH title="Foot Morphology" sub="Input cho Gear Engine — shoe fit + terrain compatibility." />
            <OG label="ĐỘ RỘNG BÀN CHÂN" val={form.footWidth} set={v => u("footWidth", v)} opts={["narrow","standard","wide","extra-wide"]} sm />
            <OG label="ARCH TYPE"         val={form.archType}  set={v => u("archType", v)}  opts={["flat","neutral","high"]} />
            <OG label="PRONATION"         val={form.pronation} set={v => u("pronation", v)} opts={["supination","neutral","overpronation"]} sm />
            <PNav onBack={() => setStep(1)} onNext={() => setStep(3)} ok={form.footWidth && form.archType && form.pronation} />
          </Slide>
        )}
        {step === 3 && (
          <Slide key="s3">
            <SH title="Recovery Baseline" sub="Context Engine modifier cho training load calculations." />
            <Slider label="NGỦ TRUNG BÌNH" min={4} max={10} step={0.5} val={form.avgSleep}        set={v => u("avgSleep", v)}        display={`${form.avgSleep}h`} />
            <Slider label="RECOVERY QUALITY" min={1} max={10} val={form.recoveryQuality} set={v => u("recoveryQuality", v)} display={`${form.recoveryQuality}/10`} />
            <PNav onBack={() => setStep(2)} onNext={finish} ok label={saving ? "INITIALIZING..." : "INITIALIZE ENGINES →"} />
          </Slide>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Profile micro-components ──────────────────────────────────────────────────
const Slide = ({ children, k }) => (
  <motion.div key={k} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.18 }} style={{ paddingBottom: 32 }}>
    {children}
  </motion.div>
);
const SH = ({ title, sub }) => (
  <>
    <h2 style={pr.title}>{title}</h2>
    <p style={pr.sub}>{sub}</p>
  </>
);
const G2 = ({ children }) => <div style={pr.g2}>{children}</div>;
const NI = ({ label, val, set, ph }) => (
  <div>
    <label style={pr.lbl}>{label}</label>
    <input style={{ ...pr.inp, marginTop: 4 }} type="number" inputMode="decimal" value={val} onChange={e => set(e.target.value)} placeholder={ph} />
  </div>
);
const SI = ({ label, val, set, opts }) => (
  <div style={{ marginBottom: 14 }}>
    <label style={pr.lbl}>{label}</label>
    <select style={{ ...pr.inp, marginTop: 4 }} value={val} onChange={e => set(e.target.value)}>
      {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </div>
);
const OG = ({ label, val, set, opts, sm }) => (
  <div style={{ marginBottom: 14 }}>
    <label style={pr.lbl}>{label}</label>
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${opts.length <= 3 ? opts.length : 2}, 1fr)`, gap: 6, marginTop: 6 }}>
      {opts.map(o => (
        <button key={o} style={{ ...pr.optBtn, fontSize: sm ? 10 : 11, borderColor: val === o ? "rgba(0,200,150,0.3)" : "#1A2840", color: val === o ? "#00C896" : "#2A3A52", background: val === o ? "rgba(0,200,150,0.06)" : "transparent" }} onClick={() => set(o)}>
          {o.charAt(0).toUpperCase() + o.slice(1)}
        </button>
      ))}
    </div>
  </div>
);
const Slider = ({ label, min, max, step = 1, val, set, display }) => (
  <div style={{ marginBottom: 16 }}>
    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
      <label style={pr.lbl}>{label}</label>
      <span style={{ fontSize: 11, color: "#00C896", fontFamily: "monospace" }}>{display}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={val} onChange={e => set(e.target.value)} style={{ width: "100%", accentColor: "#00C896" }} />
  </div>
);
const PNav = ({ onBack, onNext, ok, label }) => (
  <div style={pr.nav}>
    {onBack && <button style={pr.backBtn} onClick={onBack}>← BACK</button>}
    <button style={{ ...pr.nextBtn, opacity: ok ? 1 : 0.35, cursor: ok ? "pointer" : "not-allowed" }} onClick={ok ? onNext : undefined} disabled={!ok}>
      {label ?? "NEXT →"}
    </button>
  </div>
);

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = {
  root:       { height: "100vh", display: "flex", flexDirection: "column", background: "#080C14", color: "#E8EBF0", fontFamily: "'DM Mono','Courier New',monospace", maxWidth: 480, margin: "0 auto" },
  header:     { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px 10px", borderBottom: "0.5px solid rgba(255,255,255,0.05)", background: "rgba(8,12,20,0.96)", backdropFilter: "blur(10px)", position: "sticky", top: 0, zIndex: 50, flexShrink: 0 },
  wordmarkRow:{ display: "flex", alignItems: "center", gap: 8 },
  brand:      { fontSize: 13, fontWeight: 700, letterSpacing: "0.14em", color: "#E8EBF0" },
  brandSub:   { display: "block", fontSize: 8, letterSpacing: "0.18em", color: "#2A3A52", marginTop: -1 },
  headerRight:{ display: "flex", alignItems: "center", gap: 8 },
  warnDot:    { width: 7, height: 7, borderRadius: "50%", background: "#EF9F27", boxShadow: "0 0 6px rgba(239,159,39,0.5)", cursor: "pointer", animation: "pulse 2s ease-in-out infinite" },
  activePill: { display: "flex", alignItems: "center", gap: 4, background: "rgba(0,200,150,0.06)", border: "0.5px solid rgba(0,200,150,0.15)", borderRadius: 12, padding: "3px 8px" },
  activeDot:  { width: 4, height: 4, borderRadius: "50%", background: "#00C896" },
  activeLabel:{ fontSize: 8, letterSpacing: "0.12em", color: "#00C896", fontFamily: "monospace" },
  avatar:     { width: 26, height: 26, borderRadius: "50%", border: "0.5px solid rgba(0,200,150,0.2)" },
  iconBtn:    { background: "none", border: "none", cursor: "pointer", color: "#2A3A52", display: "flex", alignItems: "center", padding: 4 },
  main:       { flex: 1, overflowY: "auto", overflowX: "hidden", paddingBottom: 64, WebkitOverflowScrolling: "touch" },
  nav:        { position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 480, background: "rgba(8,12,20,0.97)", backdropFilter: "blur(12px)", borderTop: "0.5px solid rgba(255,255,255,0.05)", display: "flex", padding: "6px 0 calc(6px + env(safe-area-inset-bottom))", zIndex: 100 },
  navBtn:     { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "7px 2px", background: "none", border: "none", cursor: "pointer" },
  navLabel:   { fontSize: 8, letterSpacing: "0.07em", fontFamily: "monospace", fontWeight: 500 },
};

const pg = {
  page:        { padding: "16px 16px 0" },
  greetRow:    { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 },
  greetSub:    { fontSize: 10, color: "#2A3A52", letterSpacing: "0.1em", fontFamily: "monospace", marginBottom: 3 },
  greetName:   { fontSize: 26, fontFamily: "'DM Serif Display',serif", fontWeight: 400, color: "#E8EBF0" },
  dateBadge:   { background: "#0D1321", border: "0.5px solid #1A2840", borderRadius: 8, padding: "8px 12px" },
  dateText:    { fontSize: 11, color: "#2A3A52", letterSpacing: "0.1em", fontFamily: "monospace" },
  setupCard:   { background: "#0D1321", border: "0.5px solid rgba(239,159,39,0.2)", borderRadius: 10, padding: 16, marginBottom: 20 },
  setupTop:    { display: "flex", alignItems: "center", gap: 8, marginBottom: 10 },
  pulse:       { width: 6, height: 6, borderRadius: "50%", background: "#EF9F27", display: "inline-block", animation: "pulse 2s ease-in-out infinite" },
  setupLabel:  { fontSize: 9, letterSpacing: "0.14em", color: "#EF9F27", fontFamily: "monospace", fontWeight: 600 },
  setupDesc:   { fontSize: 12, color: "#3A4A5E", lineHeight: 1.6, marginBottom: 14, fontFamily: "monospace" },
  setupBtn:    { display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", padding: "11px 14px", background: "rgba(0,200,150,0.06)", border: "0.5px solid rgba(0,200,150,0.2)", borderRadius: 7, color: "#00C896", fontSize: 11, letterSpacing: "0.08em", cursor: "pointer", fontFamily: "monospace", fontWeight: 600 },
  scoreGrid:   { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 20 },
  sCard:       { background: "#0D1321", border: "0.5px solid #1A2840", borderRadius: 8, padding: "12px 12px 10px" },
  sVal:        { display: "block", fontSize: 24, fontFamily: "'DM Serif Display',serif", marginBottom: 2 },
  sLabel:      { display: "block", fontSize: 8, color: "#1A2840", letterSpacing: "0.12em", fontFamily: "monospace", marginBottom: 8 },
  sTrack:      { height: 2, background: "#1A2840", borderRadius: 1, overflow: "hidden" },
  sFill:       { height: "100%", borderRadius: 1 },
  secLabel:    { fontSize: 9, letterSpacing: "0.16em", color: "#2A3A52", fontFamily: "monospace", fontWeight: 600, marginBottom: 10 },
  actionList:  { display: "flex", flexDirection: "column", gap: 6, marginBottom: 20 },
  actionBtn:   { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", background: "#0D1321", border: "0.5px solid #1A2840", borderRadius: 8, cursor: "pointer", color: "#2A3A52", textAlign: "left" },
  actionLabel: { display: "block", fontSize: 12, color: "#4A5A6E", fontFamily: "monospace", marginBottom: 2 },
  actionHint:  { display: "block", fontSize: 9, color: "#1A2840", letterSpacing: "0.08em", fontFamily: "monospace" },
  motto:       { textAlign: "center", fontSize: 9, color: "#1A2840", letterSpacing: "0.12em", fontFamily: "monospace", paddingTop: 16, paddingBottom: 8, borderTop: "0.5px solid rgba(255,255,255,0.03)" },
};

const pr = {
  page:   { padding: "16px 16px 0" },
  steps:  { display: "flex", marginBottom: 24 },
  stepItem:{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 5 },
  dot:    { width: 22, height: 22, borderRadius: "50%", border: "1px solid", display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.3s" },
  title:  { fontSize: 20, fontFamily: "'DM Serif Display',serif", fontWeight: 400, color: "#E8EBF0", marginBottom: 6 },
  sub:    { fontSize: 11, color: "#2A3A52", lineHeight: 1.6, fontFamily: "monospace", marginBottom: 20 },
  lbl:    { fontSize: 9, letterSpacing: "0.12em", color: "#2A3A52", fontFamily: "monospace", fontWeight: 600 },
  g2:     { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 },
  inp:    { width: "100%", background: "#0D1321", border: "0.5px solid #1A2840", borderRadius: 6, color: "#E8EBF0", fontSize: 13, padding: "9px 11px", outline: "none", fontFamily: "monospace", boxSizing: "border-box" },
  optBtn: { padding: "9px 8px", background: "transparent", border: "0.5px solid", borderRadius: 6, cursor: "pointer", letterSpacing: "0.04em", fontFamily: "monospace", transition: "all 0.15s", textAlign: "center" },
  nav:    { display: "flex", gap: 8, marginTop: 24, paddingTop: 16, borderTop: "0.5px solid rgba(255,255,255,0.05)" },
  backBtn:{ padding: "11px 16px", background: "transparent", border: "0.5px solid #1A2840", borderRadius: 7, color: "#2A3A52", fontSize: 10, letterSpacing: "0.1em", cursor: "pointer", fontFamily: "monospace" },
  nextBtn:{ flex: 1, padding: "11px", background: "rgba(0,200,150,0.08)", border: "0.5px solid rgba(0,200,150,0.25)", borderRadius: 7, color: "#00C896", fontSize: 10, letterSpacing: "0.1em", fontFamily: "monospace", fontWeight: 600, transition: "opacity 0.2s" },
};

function ZMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
      <rect width="28" height="28" rx="3" fill="#00C896" fillOpacity="0.08" stroke="#00C896" strokeWidth="0.5" />
      <path d="M7 8h14L7 20h14" stroke="#00C896" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
