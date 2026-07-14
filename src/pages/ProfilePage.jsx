import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLang } from "../lib/i18n";
import { saveAthleteProfile } from "../lib/db/profileDb";
import { getRaces } from "../lib/db/userRaceDb";
import { getSessionSignalsRecent } from "../lib/db/integrationDb";
import { computeAthleteFeatures } from "../lib/engines/athleteEngine";
import { aggregateAthleteQuals } from "../lib/engines/qualificationSystems";
import { toNum } from "../lib/utils";
import { db } from "../firebase";
import StravaConnect from "../components/StravaConnect";
import { CardTitle, HelperText, Kicker } from "../components/ui";

const DAY_OPTIONS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const LEVELS = ["beginner", "intermediate", "advanced", "elite"];
const FOOT_WIDTHS = ["narrow", "standard", "wide", "extra-wide"];
const ARCH_TYPES = ["flat", "neutral", "high"];
const PRONATION_TYPES = ["supination", "neutral", "overpronation"];
const STRENGTH_FOCUS = ["core", "legs", "calves", "glutes", "posterior_chain", "upper", "mobility", "full_body"];
const INJURY_AREAS = ["knee", "ankle", "achilles", "itb", "plantar", "hip", "back", "calf", "hamstring", "other"];
const GUT_ISSUES = ["nausea", "diarrhea", "bloating", "cramps", "vomiting", "none"];
const tr = (lang, vi, en) => (lang === "vi" ? vi : en);
const VALUE_LABELS = {
  sex: {
    male: ["Nam", "Male"],
    female: ["Nữ", "Female"],
    other: ["Khác", "Other"],
  },
  planningStyle: {
    conservative: ["Thận trọng", "Conservative"],
    balanced: ["Cân bằng", "Balanced"],
    progressive: ["Tăng tiến", "Progressive"],
  },
  healthStatus: {
    healthy: ["Khoẻ mạnh", "Healthy"],
    minor_issue: ["Có vấn đề nhẹ", "Minor issue"],
    injured: ["Đang chấn thương", "Injured"],
    ill: ["Đang bệnh", "Ill"],
  },
  sensitivity: {
    low: ["Thấp", "Low"],
    normal: ["Bình thường", "Normal"],
    high: ["Cao", "High"],
  },
  gelTolerance: {
    none: ["Không dùng", "None"],
    low: ["Thấp", "Low"],
    moderate: ["Vừa", "Moderate"],
    high: ["Cao", "High"],
  },
  fuelType: {
    mixed: ["Kết hợp", "Mixed"],
    gel: ["Gel", "Gel"],
    real_food: ["Đồ ăn thật", "Real food"],
    liquid: ["Carb dạng nước", "Liquid carbs"],
  },
  footWidth: {
    narrow: ["Hẹp", "Narrow"],
    standard: ["Tiêu chuẩn", "Standard"],
    wide: ["Rộng", "Wide"],
    "extra-wide": ["Rất rộng", "Extra wide"],
  },
  archType: {
    flat: ["Vòm thấp", "Flat"],
    neutral: ["Trung tính", "Neutral"],
    high: ["Vòm cao", "High"],
  },
  pronation: {
    supination: ["Lật ngoài", "Supination"],
    neutral: ["Trung tính", "Neutral"],
    overpronation: ["Lật trong", "Overpronation"],
  },
  strengthAccess: {
    home: ["Tại nhà", "Home"],
    gym: ["Phòng gym", "Gym"],
    none: ["Không có", "None"],
  },
  strengthFocus: {
    core: ["Core", "Core"],
    legs: ["Chân", "Legs"],
    calves: ["Bắp chân", "Calves"],
    glutes: ["Mông", "Glutes"],
    posterior_chain: ["Chuỗi sau", "Posterior chain"],
    upper: ["Thân trên", "Upper body"],
    mobility: ["Mobility", "Mobility"],
    full_body: ["Toàn thân", "Full body"],
  },
  injuryArea: {
    knee: ["Gối", "Knee"],
    ankle: ["Cổ chân", "Ankle"],
    achilles: ["Gân Achilles", "Achilles"],
    itb: ["ITB", "ITB"],
    plantar: ["Gan bàn chân", "Plantar"],
    hip: ["Hông", "Hip"],
    back: ["Lưng", "Back"],
    calf: ["Bắp chân", "Calf"],
    hamstring: ["Gân kheo", "Hamstring"],
    other: ["Khác", "Other"],
  },
  gutIssue: {
    nausea: ["Buồn nôn", "Nausea"],
    diarrhea: ["Tiêu chảy", "Diarrhea"],
    bloating: ["Đầy bụng", "Bloating"],
    cramps: ["Đau quặn", "Cramps"],
    vomiting: ["Nôn", "Vomiting"],
    none: ["Không có", "None"],
  },
};
const PROFILE_GUARD_META = {
  physiology: { moduleId: "athlete", engine: "Prediction", color: "var(--z-amber)" },
  experience: { moduleId: "athlete", engine: "Coach", color: "var(--z-amber)" },
  "training preferences": { moduleId: "training", engine: "Coach", color: "var(--z-indigo)" },
  availability: { moduleId: "training", engine: "Coach", color: "var(--z-indigo)" },
  "injury/health": { moduleId: "injury", engine: "Coach safety", color: "var(--z-red)" },
  "fueling/gut": { moduleId: "fueling", engine: "Fueling", color: "var(--z-amber)" },
  "foot/gear": { moduleId: "foot", engine: "Gear", color: "var(--z-purple)" },
  strength: { moduleId: "strength", engine: "Coach support", color: "var(--z-indigo)" },
  privacy: { moduleId: "privacy", engine: "Data policy", color: "var(--z-dim)" },
};

export default function ProfilePage({ uid, user, existing, onSaved }) {
  const { t, lang } = useLang();
  const [editMode, setEditMode] = useState(!existing);
  const [activeModule, setActiveModule] = useState(null);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [races, setRaces] = useState([]);
  const [signals, setSignals] = useState([]);
  const hydrated = useRef(Boolean(existing));
  const [form, setForm] = useState(() => profileToForm(existing));

  useEffect(() => {
    if (!uid) return;
    getRaces(uid).then(setRaces).catch(() => setRaces([]));
    getSessionSignalsRecent(db, uid, 90, 180).then(setSignals).catch(() => setSignals([]));
  }, [uid]);

  useEffect(() => {
    if (!existing) return;
    if (!hydrated.current) {
      hydrated.current = true;
      setEditMode(false);
    }
    setForm(profileToForm(existing));
  }, [existing]);

  const profile = existing ?? null;
  const normalized = useMemo(() => normalizeProfile(profile), [profile]);
  const learned = useMemo(() => buildLearnedProfile({ profile: normalized, races, signals }), [normalized, races, signals]);
  const completeness = useMemo(() => computeProfileCompleteness(normalized), [normalized]);

  async function saveFull(nextForm = form) {
    const data = formToProfile(nextForm, existing);
    await persistProfile(data);
  }

  async function persistProfile(nextProfile) {
    if (!uid) return;
    setSaving(true);
    setError(null);
    try {
      await saveAthleteProfile(uid, nextProfile);
      onSaved?.({ ...nextProfile, _features: computeAthleteFeatures(nextProfile) });
      setEditMode(false);
      setActiveModule(null);
    } catch (e) {
      console.error("saveProfile error:", e);
      setError((t.errors?.saveFailed ?? "Save failed") + ": " + e.message);
    } finally {
      setSaving(false);
    }
  }

  async function savePatch(patch) {
    await persistProfile({
      ...normalized,
      ...patch,
      schemaVersion: "athlete_profile_v2",
      experienceDeclared: patch.experienceDeclared ?? normalized.experienceDeclared,
      experience: patch.experience ?? patch.experienceDeclared ?? normalized.experience,
    });
  }

  if (!profile || editMode) {
    return (
      <OnboardingProfile
        t={t}
        lang={lang}
        form={form}
        setForm={setForm}
        step={step}
        setStep={setStep}
        saving={saving}
        error={error}
        existing={existing}
        onCancel={existing ? () => setEditMode(false) : null}
        onFinish={() => saveFull()}
      />
    );
  }

  if (activeModule) {
    return (
      <ProfileModuleDetail
        uid={uid}
        user={user}
        moduleId={activeModule}
        profile={normalized}
        learned={learned}
        races={races}
        signals={signals}
        t={t}
        lang={lang}
        saving={saving}
        error={error}
        onBack={() => setActiveModule(null)}
        onEditOnboarding={() => { setStep(0); setEditMode(true); }}
        onSavePatch={savePatch}
      />
    );
  }

  return (
    <ProfileCenter
      uid={uid}
      user={user}
      profile={normalized}
      learned={learned}
      races={races}
      completeness={completeness}
      t={t}
      lang={lang}
      onOpen={setActiveModule}
      onEdit={() => { setStep(0); setEditMode(true); }}
    />
  );
}

function ProfileCenter({ uid, user, profile, learned, races, completeness, t, lang, onOpen, onEdit }) {
  const f = profile._features ?? {};
  const displayName = user?.displayName?.trim() || user?.email?.split("@")?.[0]?.trim() || "Athlete";
  const initial = displayName.trim().charAt(0).toUpperCase();
  const levelKey = profile.experienceEffective?.level ?? profile.experience?.level ?? "beginner";
  const levelLabel = t.profile?.levels?.[levelKey] ?? levelKey;
  const modules = buildProfileModules(profile, learned, completeness, lang);
  const guardItems = buildProfileGuardItems(completeness.missing, lang);

  return (
    <div style={ST.page}>
      <section style={ST.hero}>
        <div style={ST.avatar}>{initial}</div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <Kicker as="div" style={ST.kicker}>{lang === "vi" ? "HỒ SƠ VẬN ĐỘNG VIÊN" : "ATHLETE INTELLIGENCE PROFILE"}</Kicker>
          <h2 style={ST.name}>{displayName}</h2>
          <p style={ST.meta}>
            {levelLabel} · {profile.experienceEffective?.trainingAge ?? profile.experience?.trainingAge ?? 0} {tr(lang, "năm chạy", "years running")} · {tr(lang, "Hồ sơ", "Profile")} {completeness.score}/100
          </p>
        </div>
        <button style={ST.iconBtn} onClick={onEdit}>{t.profile?.editBtn ?? tr(lang, "CHỈNH SỬA", "EDIT")}</button>
      </section>

      <section style={ST.completenessCard}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--z-space-3)" }}>
          <div>
            <div style={ST.sectionTitle}>{lang === "vi" ? "ĐỘ ĐẦY ĐỦ DỮ LIỆU" : "PROFILE COMPLETENESS"}</div>
            <HelperText style={ST.muted}>{completeness.missing.length ? buildProfileGuardItems(completeness.missing.slice(0, 2), lang).map(item => item.title).join(" · ") : tr(lang, "Nền dữ liệu đủ tốt để coach.", "Enough baseline for coaching.")}</HelperText>
          </div>
          <strong style={ST.bigScore}>{completeness.score}</strong>
        </div>
        <div style={ST.track}><div style={{ ...ST.fill, width: `${completeness.score}%` }} /></div>
      </section>

      <ProfileGuardPanel items={guardItems} lang={lang} onOpen={onOpen} />

      <div style={ST.scoreGrid}>
        <MiniScore label={t.profile?.adaptation ?? tr(lang, "Thích nghi", "Adaptation")} value={f.adaptationCapacityScore ?? "-"} color="var(--z-accent)" />
        <MiniScore label={t.profile?.fatigueTol ?? tr(lang, "Sức chịu mệt", "Fatigue")} value={f.fatigueTolerance ?? "-"} color="var(--z-indigo)" />
        <MiniScore label={t.profile?.injRisk ?? tr(lang, "Nguy cơ", "Injury")} value={f.injuryRiskSensitivity ?? "-"} color={(f.injuryRiskSensitivity ?? 0) > 50 ? "var(--z-red)" : "var(--z-amber)"} />
        <MiniScore label={t.profile?.expFactor ?? tr(lang, "Kinh nghiệm", "Experience")} value={Math.round((f.experienceWeightFactor ?? 0) * 100)} color="var(--z-purple)" />
      </div>

      <ExperienceLayersPanel profile={profile} learned={learned} lang={lang} />

      <SectionHeader>{lang === "vi" ? "MODULE HỒ SƠ" : "PROFILE MODULES"}</SectionHeader>
      <div style={ST.moduleList}>
        {modules.map(module => (
          <button key={module.id} type="button" style={ST.moduleCard} onClick={() => onOpen(module.id)}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={ST.moduleTop}>
                <span style={{ ...ST.moduleDot, background: module.color }} />
                <CardTitle as="span" style={ST.moduleTitle}>{module.title}</CardTitle>
              </div>
              <p style={ST.moduleText}>{module.summary}</p>
            </div>
            <span style={ST.moduleRight}>
              <span style={{
                ...ST.moduleStatus,
                ...(module.complete === false ? ST.moduleStatusMiss : ST.moduleStatusOk),
              }}>
                {module.statusLabel}
              </span>
              <span style={ST.chev}>›</span>
            </span>
          </button>
        ))}
      </div>

      <RaceQualificationsPanel races={races} lang={lang} />
      <p style={ST.motto}>MEASURE · MODEL · PREDICT · ADAPT</p>
    </div>
  );
}

function ProfileGuardPanel({ items, lang, onOpen }) {
  if (!items.length) return null;
  const visible = items.slice(0, 3);
  const hiddenCount = Math.max(0, items.length - visible.length);
  return (
    <section style={ST.guardCard}>
      <div style={ST.guardHead}>
        <span style={ST.guardKicker}>{lang === "vi" ? "ENGINE GUARD" : "ENGINE GUARD"}</span>
        <span style={ST.guardCount}>{items.length}</span>
      </div>
      <p style={ST.guardIntro}>
        {lang === "vi"
          ? "Các engine vẫn chạy, nhưng độ tin cậy sẽ thấp hơn cho tới khi bổ sung các dữ liệu này."
          : "Engines still run, but confidence is reduced until these profile signals are completed."}
      </p>
      <div style={ST.guardList}>
        {visible.map(item => (
          <button key={item.id} type="button" style={ST.guardRow} onClick={() => onOpen(item.moduleId)}>
            <span style={{ ...ST.moduleDot, background: item.color }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong style={ST.guardTitle}>{item.title}</strong>
              <small style={ST.guardImpact}>{item.impact}</small>
            </span>
            <span style={ST.guardCta}>{item.cta}</span>
          </button>
        ))}
        {hiddenCount > 0 && (
          <div style={ST.guardMore}>
            +{hiddenCount} {lang === "vi" ? "mục khác sẽ được xử lý trong từng module" : "more signals are handled inside modules"}
          </div>
        )}
      </div>
    </section>
  );
}

function ExperienceLayersPanel({ profile, learned, lang }) {
  const declared = profile.experienceDeclared ?? profile.experience ?? {};
  const effective = profile.experienceEffective ?? declared;
  const layerRows = [
    {
      key: "declared",
      label: lang === "vi" ? "Khai báo" : "Declared",
      value: `${toNum(declared.ultraCount)} races · ${toNum(declared.longestRace)}km`,
      meta: lang === "vi" ? "Kinh nghiệm trước ZenX, luôn được bảo toàn." : "Pre-ZenX experience, preserved as baseline.",
    },
    {
      key: "learned",
      label: lang === "vi" ? "Học được" : "Learned",
      value: `${toNum(learned.completedTrailRaces)} races · ${toNum(learned.longestCompletedKm)}km`,
      meta: lang === "vi" ? "Từ outcome, Strava và hoạt động đã đồng bộ." : "From outcomes, Strava, and synced activities.",
    },
    {
      key: "effective",
      label: lang === "vi" ? "Engine dùng" : "Effective",
      value: `${toNum(effective.ultraCount)} races · ${toNum(effective.longestRace)}km`,
      meta: lang === "vi" ? "Lớp tổng hợp dùng cho Coach, Prediction, Gear." : "Merged layer used by Coach, Prediction, Gear.",
      featured: true,
    },
  ];

  return (
    <section style={ST.layerPanel}>
      <div style={ST.layerHead}>
        <div>
          <div style={ST.sectionTitle}>{lang === "vi" ? "LỚP DỮ LIỆU VẬN ĐỘNG VIÊN" : "ATHLETE DATA LAYERS"}</div>
          <HelperText style={ST.muted}>
            {lang === "vi"
              ? "Profile v2 tách rõ dữ liệu bạn khai báo, dữ liệu app học được, và lớp engine thực sự sử dụng."
              : "Profile v2 separates what you declared, what ZenX learned, and what engines actually use."}
          </HelperText>
        </div>
        <span style={ST.engineBadge}>{lang === "vi" ? "V2" : "V2"}</span>
      </div>
      <div style={ST.layerGrid}>
        {layerRows.map(row => (
          <div key={row.key} style={{ ...ST.layerCard, ...(row.featured ? ST.layerCardFeatured : null) }}>
            <span style={ST.layerKicker}>{row.label}</span>
            <strong style={ST.layerValue}>{row.value}</strong>
            <small style={ST.layerMeta}>{row.meta}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

function ProfileModuleDetail({ uid, moduleId, profile, learned, races, signals, t, lang, saving, error, onBack, onEditOnboarding, onSavePatch }) {
  const module = buildProfileModules(profile, learned, computeProfileCompleteness(profile), lang).find(item => item.id === moduleId);
  const [draft, setDraft] = useState(() => moduleDraft(moduleId, profile));
  const set = (key, value) => setDraft(prev => ({ ...prev, [key]: value }));

  useEffect(() => setDraft(moduleDraft(moduleId, profile)), [moduleId, profile]);

  async function save() {
    await onSavePatch(modulePatch(moduleId, draft, profile));
  }

  return (
    <div style={ST.page}>
      <div style={ST.detailHead}>
        <button style={ST.backBtn} onClick={onBack}>← {lang === "vi" ? "Hồ sơ" : "Profile"}</button>
        {moduleId === "athlete" && <button style={ST.ghostBtn} onClick={onEditOnboarding}>{tr(lang, "Thiết lập nhanh", "Wizard")}</button>}
      </div>
      <CardTitle as="h2" style={ST.detailTitle}>{module?.title}</CardTitle>
      <p style={ST.detailSub}>{module?.summary}</p>
      {error && <div style={ST.error}>{error}</div>}

      {moduleId === "athlete" && <AthleteModule profile={profile} learned={learned} t={t} lang={lang} />}
      {moduleId === "training" && <TrainingPrefsForm draft={draft} set={set} lang={lang} />}
      {moduleId === "injury" && <InjuryForm draft={draft} set={set} lang={lang} />}
      {moduleId === "fueling" && <FuelingForm draft={draft} set={set} lang={lang} />}
      {moduleId === "foot" && <FootGearForm draft={draft} set={set} lang={lang} />}
      {moduleId === "strength" && <StrengthModule draft={draft} set={set} signals={signals} lang={lang} />}
      {moduleId === "devices" && <DevicesModule uid={uid} lang={lang} />}
      {moduleId === "privacy" && <PrivacyForm draft={draft} set={set} lang={lang} />}
      {moduleId === "learned" && <LearnedModule learned={learned} races={races} lang={lang} />}

      {!["athlete", "devices", "learned"].includes(moduleId) && (
        <button type="button" style={{ ...ST.primaryBtn, opacity: saving ? 0.65 : 1 }} disabled={saving} onClick={save}>
          {saving ? tr(lang, "ĐANG LƯU...", "SAVING...") : tr(lang, "LƯU MODULE", "SAVE MODULE")}
        </button>
      )}
    </div>
  );
}

function OnboardingProfile({ t, lang, form, setForm, step, setStep, saving, error, existing, onCancel, onFinish }) {
  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  const steps = [t.profile?.physiology, t.profile?.experience, t.profile?.morphology, t.profile?.recovery];
  return (
    <div style={ST.page}>
      {onCancel && (
        <div style={ST.detailHead}>
          <span style={ST.editing}>{t.profile?.editingProfile ?? "EDITING PROFILE"}</span>
          <button style={ST.ghostBtn} onClick={onCancel}>{t.profile?.cancelEdit ?? "Cancel"}</button>
        </div>
      )}
      <div style={ST.steps}>
        {steps.map((label, index) => (
          <button key={label} style={{ ...ST.stepBtn, color: index === step ? "var(--z-accent)" : "var(--z-dim)" }} onClick={() => setStep(index)}>
            <span style={{ ...ST.stepDot, borderColor: index <= step ? "var(--z-accent)" : "var(--z-border-muted)", background: index < step ? "var(--z-accent)" : "transparent" }}>{index < step ? "✓" : index + 1}</span>
            {label}
          </button>
        ))}
      </div>
      {error && <div style={ST.error}>{error}</div>}
      <AnimatePresence mode="wait">
        {step === 0 && (
          <Slide key="phys">
            <StepHead title={t.profile?.physiology} sub={t.profile?.physiologySub} />
            <Grid2>
              <Field label={t.profile?.height} value={form.height} onChange={v => set("height", v)} type="number" />
              <Field label={t.profile?.weight} value={form.weight} onChange={v => set("weight", v)} type="number" />
              <Field label={t.profile?.age} value={form.age} onChange={v => set("age", v)} type="number" />
            </Grid2>
            <Select label={t.profile?.sex} value={form.sex} onChange={v => set("sex", v)} options={[["", "—"], ["male", t.profile?.male], ["female", t.profile?.female], ["other", t.profile?.other]]} />
            <Nav onNext={() => setStep(1)} ok={form.height && form.weight && form.age && form.sex} lang={lang} />
          </Slide>
        )}
        {step === 1 && (
          <Slide key="exp">
            <StepHead title={t.profile?.experience} sub={t.profile?.experienceSub} />
            <OptionGroup label={t.profile?.level} value={form.level} onChange={v => set("level", v)} options={LEVELS.map(level => [level, t.profile?.levels?.[level] ?? level])} />
            <Grid2>
              <Field label={t.profile?.ultraCount} value={form.ultraCount} onChange={v => set("ultraCount", v)} type="number" />
              <Field label={t.profile?.longestRace} value={form.longestRace} onChange={v => set("longestRace", v)} type="number" />
              <Field label={t.profile?.trainingAge} value={form.trainingAge} onChange={v => set("trainingAge", v)} type="number" />
            </Grid2>
            <Select label={tr(lang, "Ngày chạy dài", "Long run day")} value={form.preferredLongRunDay} onChange={v => set("preferredLongRunDay", v)} options={DAY_OPTIONS.map(day => [day, dayLabel(day, lang)])} />
            <Nav onBack={() => setStep(0)} onNext={() => setStep(2)} ok={form.level} lang={lang} />
          </Slide>
        )}
        {step === 2 && (
          <Slide key="foot">
            <StepHead title={t.profile?.morphology} sub={t.profile?.morphologySub} />
            <OptionGroup label={t.profile?.footWidth} value={form.footWidth} onChange={v => set("footWidth", v)} options={FOOT_WIDTHS.map(v => [v, valueLabel("footWidth", v, lang)])} />
            <OptionGroup label={t.profile?.archType} value={form.archType} onChange={v => set("archType", v)} options={ARCH_TYPES.map(v => [v, valueLabel("archType", v, lang)])} />
            <OptionGroup label={t.profile?.pronation} value={form.pronation} onChange={v => set("pronation", v)} options={PRONATION_TYPES.map(v => [v, valueLabel("pronation", v, lang)])} />
            <Nav onBack={() => setStep(1)} onNext={() => setStep(3)} ok={form.footWidth && form.archType && form.pronation} lang={lang} />
          </Slide>
        )}
        {step === 3 && (
          <Slide key="recovery">
            <StepHead title={t.profile?.recovery} sub={t.profile?.recoverySub} />
            <Range label={t.profile?.avgSleep} value={form.avgSleep} onChange={v => set("avgSleep", v)} min={4} max={10} step={0.5} suffix="h" />
            <Range label={t.profile?.recoveryQuality} value={form.recoveryQuality} onChange={v => set("recoveryQuality", v)} min={1} max={10} suffix="/10" />
            <Nav onBack={() => setStep(2)} onNext={onFinish} ok label={saving ? (t.profile?.saving ?? "Saving...") : existing ? (t.profile?.saveChanges ?? "Save changes") : (t.profile?.initEngines ?? "Initialize engines")} lang={lang} />
          </Slide>
        )}
      </AnimatePresence>
    </div>
  );
}

function AthleteModule({ profile, learned, t, lang }) {
  const rows = [
    [t.profile?.height, `${profile.physiology?.height ?? "-"} cm`],
    [t.profile?.weight, `${profile.physiology?.weight ?? "-"} kg`],
    [t.profile?.age, profile.physiology?.age ?? "-"],
    [t.profile?.sex, valueLabel("sex", profile.physiology?.sex, lang)],
    [t.profile?.level, t.profile?.levels?.[profile.experience?.level] ?? profile.experience?.level ?? "-"],
    [tr(lang, "Cấp độ hiệu lực", "Effective level"), t.profile?.levels?.[profile.experienceEffective?.level] ?? profile.experienceEffective?.level ?? "-"],
    [t.profile?.ultraCount, profile.experience?.ultraCount ?? 0],
    [t.profile?.longestRace, `${profile.experience?.longestRace ?? 0} km`],
    [tr(lang, "Race hoàn tất đã học", "Learned finishes"), learned.completedTrailRaces],
    [tr(lang, "Cự ly dài nhất đã học", "Learned longest"), `${learned.longestCompletedKm} km`],
  ];
  return <DetailGrid rows={rows} />;
}

function TrainingPrefsForm({ draft, set, lang }) {
  return (
    <FormStack>
      <Select label={tr(lang, "Ngày chạy dài ưu tiên", "Preferred long-run day")} value={draft.preferredLongRunDay} onChange={v => set("preferredLongRunDay", v)} options={DAY_OPTIONS.map(day => [day, dayLabel(day, lang)])} />
      <Field label={tr(lang, "Số buổi tối đa / tuần", "Max sessions / week")} value={draft.maxSessionsPerWeek} onChange={v => set("maxSessionsPerWeek", v)} type="number" />
      <Field label={tr(lang, "Thời lượng ngày thường tối đa (phút)", "Max weekday duration (min)")} value={draft.maxWeekdayDurationMin} onChange={v => set("maxWeekdayDurationMin", v)} type="number" />
      <Field label={tr(lang, "Thời lượng cuối tuần tối đa (phút)", "Max weekend duration (min)")} value={draft.maxWeekendDurationMin} onChange={v => set("maxWeekendDurationMin", v)} type="number" />
      <OptionGroup label={tr(lang, "Ngày không tập được", "Unavailable days")} multi value={draft.unavailableDays} onChange={v => set("unavailableDays", v)} options={DAY_OPTIONS.map(day => [day, dayLabel(day, lang)])} />
      <Select label={tr(lang, "Phong cách lập kế hoạch", "Planning style")} value={draft.planningStyle} onChange={v => set("planningStyle", v)} options={["conservative", "balanced", "progressive"].map(v => [v, valueLabel("planningStyle", v, lang)])} />
    </FormStack>
  );
}

function InjuryForm({ draft, set, lang }) {
  return (
    <FormStack>
      <Select label={tr(lang, "Tình trạng hiện tại", "Current health state")} value={draft.currentStatus} onChange={v => set("currentStatus", v)} options={["healthy", "minor_issue", "injured", "ill"].map(v => [v, valueLabel("healthStatus", v, lang)])} />
      <OptionGroup label={tr(lang, "Vùng cần chú ý", "Areas to watch")} multi value={draft.watchAreas} onChange={v => set("watchAreas", v)} options={INJURY_AREAS.map(area => [area, valueLabel("injuryArea", area, lang)])} />
      <Select label={tr(lang, "Độ nhạy chấn thương", "Injury sensitivity")} value={draft.sensitivity} onChange={v => set("sensitivity", v)} options={["low", "normal", "high"].map(v => [v, valueLabel("sensitivity", v, lang)])} />
      <TextArea label={tr(lang, "Ghi chú", "Notes")} value={draft.notes} onChange={v => set("notes", v)} />
    </FormStack>
  );
}

function FuelingForm({ draft, set, lang }) {
  return (
    <FormStack>
      <Select label={tr(lang, "Dung nạp gel", "Gel tolerance")} value={draft.gelTolerance} onChange={v => set("gelTolerance", v)} options={["none", "low", "moderate", "high"].map(v => [v, valueLabel("gelTolerance", v, lang)])} />
      <Select label={tr(lang, "Nguồn năng lượng chính", "Primary fuel type")} value={draft.primaryFuelType} onChange={v => set("primaryFuelType", v)} options={["mixed", "gel", "real_food", "liquid"].map(v => [v, valueLabel("fuelType", v, lang)])} />
      <Range label={tr(lang, "Tỉ lệ gel mong muốn", "Preferred gel split")} value={draft.preferredSplit} onChange={v => set("preferredSplit", v)} min={0} max={100} step={5} suffix="%" />
      <OptionGroup label={tr(lang, "Vấn đề tiêu hóa thường gặp", "Common gut issues")} multi value={draft.gutIssues} onChange={v => set("gutIssues", v)} options={GUT_ISSUES.map(issue => [issue, valueLabel("gutIssue", issue, lang)])} />
      <Check label={tr(lang, "Ăn đồ thật ổn trong race", "Real food works in races")} checked={draft.realFoodRaceOk} onChange={v => set("realFoodRaceOk", v)} lang={lang} />
      <Check label={tr(lang, "Dùng carb dạng nước ổn", "Liquid carbs are OK")} checked={draft.liquidCarbsOk} onChange={v => set("liquidCarbsOk", v)} lang={lang} />
    </FormStack>
  );
}

function FootGearForm({ draft, set, lang }) {
  return (
    <FormStack>
      <OptionGroup label={tr(lang, "Bề ngang bàn chân", "Foot width")} value={draft.footWidth} onChange={v => set("footWidth", v)} options={FOOT_WIDTHS.map(v => [v, valueLabel("footWidth", v, lang)])} />
      <OptionGroup label={tr(lang, "Vòm chân", "Arch type")} value={draft.archType} onChange={v => set("archType", v)} options={ARCH_TYPES.map(v => [v, valueLabel("archType", v, lang)])} />
      <OptionGroup label={tr(lang, "Độ lật bàn chân", "Pronation")} value={draft.pronation} onChange={v => set("pronation", v)} options={PRONATION_TYPES.map(v => [v, valueLabel("pronation", v, lang)])} />
      <Select label={tr(lang, "Mức dễ phồng rộp", "Blister tendency")} value={draft.blisterTendency} onChange={v => set("blisterTendency", v)} options={["low", "normal", "high"].map(v => [v, valueLabel("sensitivity", v, lang)])} />
      <Field label={tr(lang, "Cỡ giày", "Shoe size")} value={draft.shoeSize} onChange={v => set("shoeSize", v)} />
    </FormStack>
  );
}

function StrengthModule({ draft, set, signals, lang }) {
  const recentStrength = signals.filter(s => String(s.activityType ?? "").toLowerCase().includes("strength"));
  const focusCounts = {};
  recentStrength.forEach(sig => (sig.strengthFocus ?? []).forEach(key => { focusCounts[key] = (focusCounts[key] ?? 0) + 1; }));
  return (
    <FormStack>
      <DetailGrid rows={[
        [tr(lang, "Strength 90 ngày", "Strength sessions 90d"), recentStrength.length],
        [tr(lang, "Focus đã ghi nhận", "Recorded focus"), Object.keys(focusCounts).length ? Object.entries(focusCounts).map(([k, v]) => `${valueLabel("strengthFocus", k, lang)}:${v}`).join(" · ") : "—"],
      ]} />
      <Select label={tr(lang, "Điều kiện tập strength", "Strength access")} value={draft.strengthAccess} onChange={v => set("strengthAccess", v)} options={["home", "gym", "none"].map(v => [v, valueLabel("strengthAccess", v, lang)])} />
      <OptionGroup label={tr(lang, "Nhóm ưu tiên", "Priority focus")} multi value={draft.priorityFocus} onChange={v => set("priorityFocus", v)} options={STRENGTH_FOCUS.map(key => [key, valueLabel("strengthFocus", key, lang)])} />
      <Field label={tr(lang, "Số buổi strength mục tiêu / tuần", "Target strength sessions / week")} value={draft.targetSessionsPerWeek} onChange={v => set("targetSessionsPerWeek", v)} type="number" />
    </FormStack>
  );
}

function DevicesModule({ uid, lang }) {
  const planned = ["Garmin", "COROS", "Suunto", "Apple Health"];
  return (
    <FormStack>
      <StravaConnect uid={uid} />
      {planned.map(name => (
        <div key={name} style={ST.providerCard}>
          <strong>{name}</strong>
          <span>{tr(lang, "SẮP CÓ", "PLANNED")}</span>
        </div>
      ))}
    </FormStack>
  );
}

function PrivacyForm({ draft, set, lang }) {
  return (
    <FormStack>
      <Check label={tr(lang, "Cho phép dùng dữ liệu ZenX-native cho AI Coach", "Allow ZenX-native data for AI Coach")} checked={draft.aiCoachAllowed} onChange={v => set("aiCoachAllowed", v)} lang={lang} />
      <Check label={tr(lang, "Hiển thị dữ liệu provider trong app", "Show provider data in app")} checked={draft.providerDisplayAllowed} onChange={v => set("providerDisplayAllowed", v)} lang={lang} />
      <Check label={tr(lang, "Cho phép học từ race outcome", "Allow learning from race outcomes")} checked={draft.outcomeLearningAllowed} onChange={v => set("outcomeLearningAllowed", v)} lang={lang} />
      <p style={ST.notice}>{tr(lang, "Dữ liệu Strava được xử lý theo chính sách provider; app ưu tiên dùng tín hiệu ZenX-native đã chuyển hóa cho engine.", "Provider data is handled under provider policy; engines prefer transformed ZenX-native signals.")}</p>
      <div style={ST.legalLinks}>
        <a href="https://ultra.zenx.asia/privacy" target="_blank" rel="noopener noreferrer" style={ST.legalLink}>
          Privacy Policy
        </a>
        <a href="https://ultra.zenx.asia/terms" target="_blank" rel="noopener noreferrer" style={ST.legalLink}>
          Terms of Service
        </a>
      </div>
    </FormStack>
  );
}

function LearnedModule({ learned, races, lang }) {
  return (
    <FormStack>
      <DetailGrid rows={[
        [tr(lang, "Race hoàn tất", "Completed races"), learned.completedTrailRaces],
        [tr(lang, "Cự ly dài nhất", "Longest completed"), `${learned.longestCompletedKm} km`],
        [tr(lang, "D+ dài nhất", "Largest completed D+"), `${learned.longestCompletedVertM} m`],
        [tr(lang, "Mẫu outcome", "Outcome samples"), races.filter(r => r.outcome || ["completed", "finished", "dnf", "dns"].includes(String(r.status).toLowerCase())).length],
      ]} />
      <p style={ST.notice}>{tr(lang, "Phần này chỉ hiển thị dữ liệu học được; không ghi đè kinh nghiệm bạn khai báo ban đầu.", "This shows learned evidence only; it does not overwrite your declared pre-ZenX experience.")}</p>
    </FormStack>
  );
}

function RaceQualificationsPanel({ races, lang }) {
  const quals = aggregateAthleteQuals(races);
  if (!quals || quals.completedRaceCount === 0) return null;
  const cards = [];
  if (quals.utmb.stonesTotal > 0) cards.push(["UTMB", quals.utmb.stonesTotal, "Running Stones", "var(--z-qual-utmb)"]);
  if (quals.itra.pointsMax > 0) cards.push(["ITRA", quals.itra.pointsMax, "Best points", "var(--z-qual-itra)"]);
  if (quals.atm.pointsTotal > 0) cards.push(["ATM", quals.atm.pointsTotal, "Points", "var(--z-amber)"]);
  if (quals.tor.pointsTotal > 0) cards.push(["TOR", quals.tor.pointsTotal, "Points", "var(--z-purple)"]);
  if (quals.wtm.count > 0) cards.push(["WTM", quals.wtm.count, "Finishes", "var(--z-qual-wtm)"]);
  if (!cards.length) return null;
  return (
    <>
      <SectionHeader>{tr(lang, "ĐIỀU KIỆN QUALIFICATION", "RACE QUALIFICATIONS")}</SectionHeader>
      <div style={ST.qualGrid}>
        {cards.map(([system, value, label, color]) => (
          <div key={system} style={{ ...ST.qualCard, borderColor: `color-mix(in srgb, ${color} 22%, transparent)` }}>
            <span style={{ color, fontSize: "var(--z-text-md)", fontWeight: 800 }}>{system}</span>
            <strong style={{ color }}>{value}</strong>
            <small>{label}</small>
          </div>
        ))}
      </div>
    </>
  );
}

function buildProfileModules(profile, learned, completeness, lang) {
  const missing = new Set(completeness?.missing ?? []);
  const statusFor = (key, fallback = null) => {
    if (!key) return fallback ?? tr(lang, "Đang chạy", "Live");
    const isMissing = missing.has(key);
    return isMissing ? tr(lang, "Thiếu", "Missing") : tr(lang, "Đủ", "Ready");
  };
  const completeFor = key => key ? !missing.has(key) : true;
  const raceWord = tr(lang, "race", "races");
  const sessionsPerWeek = tr(lang, "buổi/tuần", "sessions/wk");
  return [
    {
      id: "athlete",
      color: "var(--z-accent)",
      title: tr(lang, "Tổng quan vận động viên", "Athlete Overview"),
      summary: `${profile.experienceEffective?.trainingAge ?? profile.experience?.trainingAge ?? 0}y · ${learned.completedTrailRaces || profile.experience?.ultraCount || 0} ${raceWord} · ${learned.longestCompletedKm || profile.experience?.longestRace || 0}km`,
      complete: completeFor("experience") && completeFor("physiology"),
      statusLabel: completeFor("experience") && completeFor("physiology") ? statusFor("experience") : tr(lang, "Thiếu", "Missing"),
    },
    {
      id: "training",
      color: "var(--z-indigo)",
      title: tr(lang, "Thói quen tập luyện", "Training Preferences"),
      summary: `${dayLabel(profile.trainingPreferences?.preferredLongRunDay ?? "sat", lang)} · ${profile.availability?.maxSessionsPerWeek ?? "—"} ${sessionsPerWeek}`,
      complete: completeFor("training preferences") && completeFor("availability"),
      statusLabel: completeFor("training preferences") && completeFor("availability") ? statusFor("training preferences") : tr(lang, "Thiếu", "Missing"),
    },
    {
      id: "injury",
      color: "var(--z-red)",
      title: tr(lang, "Chấn thương & sức khỏe", "Injury & Health"),
      summary: profile.injuryProfile?.currentStatus ? valueLabel("healthStatus", profile.injuryProfile.currentStatus, lang) : tr(lang, "Chưa khai báo ràng buộc sức khỏe", "No active health constraint declared"),
      complete: completeFor("injury/health"),
      statusLabel: statusFor("injury/health"),
    },
    {
      id: "fueling",
      color: "var(--z-amber)",
      title: tr(lang, "Fueling & dạ dày", "Fueling & Gut"),
      summary: `${valueLabel("fuelType", profile.gutProfile?.primaryFuelType ?? "mixed", lang)} · gel ${valueLabel("gelTolerance", profile.gutProfile?.gelTolerance, lang)}`,
      complete: completeFor("fueling/gut"),
      statusLabel: statusFor("fueling/gut"),
    },
    {
      id: "foot",
      color: "var(--z-purple)",
      title: tr(lang, "Bàn chân & gear fit", "Foot & Gear Fit"),
      summary: `${valueLabel("footWidth", profile.footMorphology?.footWidth, lang)} · ${valueLabel("archType", profile.footMorphology?.archType, lang)} · ${valueLabel("pronation", profile.footMorphology?.pronation, lang)}`,
      complete: completeFor("foot/gear"),
      statusLabel: statusFor("foot/gear"),
    },
    {
      id: "strength",
      color: "var(--z-indigo)",
      title: tr(lang, "Strength profile", "Strength Profile"),
      summary: `${valueLabel("strengthAccess", profile.strengthProfile?.strengthAccess ?? "home", lang)} · ${(profile.strengthProfile?.priorityFocus ?? []).map(key => valueLabel("strengthFocus", key, lang)).join("+") || tr(lang, "đang học focus", "focus collecting")}`,
      complete: completeFor("strength"),
      statusLabel: statusFor("strength"),
    },
    {
      id: "devices",
      color: "var(--z-accent)",
      title: tr(lang, "Thiết bị & đồng bộ", "Devices & Sync"),
      summary: tr(lang, "Strava hiện có; Garmin/COROS/Suunto sắp mở.", "Strava now; Garmin/COROS/Suunto planned."),
      complete: true,
      statusLabel: tr(lang, "Đang chạy", "Live"),
    },
    {
      id: "privacy",
      color: "var(--z-dim)",
      title: tr(lang, "Quyền riêng tư dữ liệu", "Privacy & Data"),
      summary: profile.privacy?.aiCoachAllowed === false ? tr(lang, "AI Coach bị giới hạn", "AI Coach limited") : tr(lang, "AI Coach được phép dùng dữ liệu ZenX-native", "AI Coach enabled for ZenX-native data"),
      complete: completeFor("privacy"),
      statusLabel: statusFor("privacy"),
    },
    {
      id: "learned",
      color: "var(--z-amber)",
      title: tr(lang, "Dữ liệu học được", "Learned Intelligence"),
      summary: `${completeness.score}/100 · ${learned.status === "active" ? tr(lang, "đang học", "active") : tr(lang, "đang thu thập", "collecting")}`,
      complete: true,
      statusLabel: learned.status === "active" ? tr(lang, "Đang học", "Active") : tr(lang, "Đang thu thập", "Collecting"),
    },
  ];
}

function buildProfileGuardItems(missing = [], lang = "en") {
  const labels = {
    physiology: lang === "vi" ? "Sinh lý cơ bản" : "Basic physiology",
    experience: lang === "vi" ? "Kinh nghiệm trail" : "Trail experience",
    "training preferences": lang === "vi" ? "Thói quen tập luyện" : "Training preferences",
    availability: lang === "vi" ? "Lịch rảnh thực tế" : "Real availability",
    "injury/health": lang === "vi" ? "Sức khỏe/chấn thương" : "Health & injury",
    "fueling/gut": lang === "vi" ? "Dạ dày & fueling" : "Gut & fueling",
    "foot/gear": lang === "vi" ? "Bàn chân & gear fit" : "Foot & gear fit",
    strength: lang === "vi" ? "Hồ sơ strength" : "Strength profile",
    privacy: lang === "vi" ? "Quyền dữ liệu" : "Data privacy",
  };
  const impacts = {
    physiology: lang === "vi" ? "Prediction và Fueling dùng baseline bảo thủ." : "Prediction and Fueling use conservative baselines.",
    experience: lang === "vi" ? "Coach chưa đủ chắc về cấp độ lập kế hoạch." : "Coach has lower confidence in planning level.",
    "training preferences": lang === "vi" ? "Lịch tuần có thể chưa khớp thói quen tập." : "Weekly plan may not match training habits.",
    availability: lang === "vi" ? "Coach khó tránh ngày bận và giới hạn thời gian." : "Coach cannot fully respect schedule limits.",
    "injury/health": lang === "vi" ? "Guardrail an toàn dùng mặc định, dễ quá nhẹ hoặc quá mạnh." : "Safety guardrails use defaults and may be too loose/tight.",
    "fueling/gut": lang === "vi" ? "Kế hoạch fueling chưa cá nhân hóa theo khả năng hấp thu." : "Fueling is not personalized to gut tolerance.",
    "foot/gear": lang === "vi" ? "Gợi ý gear thiếu fit theo bàn chân." : "Gear recommendations lack foot-fit context.",
    strength: lang === "vi" ? "Coach support/strength chỉ dùng baseline chung." : "Coach strength support uses generic defaults.",
    privacy: lang === "vi" ? "Engine cần biết phạm vi dữ liệu được phép dùng." : "Engines need explicit data-use scope.",
  };
  return missing.map(id => {
    const meta = PROFILE_GUARD_META[id] ?? { moduleId: "athlete", engine: "Engine", color: "var(--z-muted)" };
    return {
      id,
      ...meta,
      title: labels[id] ?? id,
      impact: `${meta.engine}: ${impacts[id] ?? ""}`,
      cta: lang === "vi" ? "Bổ sung" : "Add",
    };
  });
}

function normalizeProfile(profile = {}) {
  const experienceDeclared = profile.experienceDeclared ?? profile.experience ?? {};
  const experienceLearned = profile.experienceLearned ?? {};
  const experienceEffective = {
    ...experienceDeclared,
    ...profile.experienceEffective,
    ultraCount: Math.max(toNum(experienceDeclared.ultraCount), toNum(experienceLearned.completedTrailRaces)),
    longestRace: Math.max(toNum(experienceDeclared.longestRace), toNum(experienceLearned.longestCompletedKm)),
  };
  return {
    schemaVersion: profile.schemaVersion ?? "athlete_profile_v1",
    ...profile,
    experience: profile.experience ?? experienceDeclared,
    experienceDeclared,
    experienceLearned,
    experienceEffective,
    trainingPreferences: profile.trainingPreferences ?? {},
    availability: profile.availability ?? {},
    injuryProfile: profile.injuryProfile ?? {},
    gutProfile: profile.gutProfile ?? profile._features?.gutProfile ?? {},
    strengthProfile: profile.strengthProfile ?? {},
    privacy: {
      aiCoachAllowed: true,
      providerDisplayAllowed: true,
      outcomeLearningAllowed: true,
      ...(profile.privacy ?? {}),
    },
  };
}

function buildLearnedProfile({ profile, races, signals }) {
  const terminal = new Set(["completed", "finished"]);
  const completed = races.filter(r => terminal.has(String(r.outcome?.status ?? r.status ?? "").toLowerCase()));
  const completedTrailRaces = completed.length || toNum(profile.experienceLearned?.completedTrailRaces);
  const longestCompletedKm = Math.max(toNum(profile.experienceLearned?.longestCompletedKm), ...completed.map(r => toNum(r.structure?.distanceKm ?? r.distanceKm ?? r._snapshot?.distanceKm)));
  const longestCompletedVertM = Math.max(toNum(profile.experienceLearned?.longestCompletedVertM), ...completed.map(r => toNum(r.structure?.verticalGainM ?? r.elevationGain ?? r._snapshot?.elevationGain)));
  const strengthSignals = signals.filter(s => String(s.activityType ?? "").toLowerCase().includes("strength")).length;
  return {
    status: completedTrailRaces || signals.length ? "collecting" : "not_started",
    completedTrailRaces,
    longestCompletedKm,
    longestCompletedVertM,
    strengthSignals,
  };
}

function computeProfileCompleteness(profile) {
  const checks = [
    ["physiology", profile.physiology?.height && profile.physiology?.weight && profile.physiology?.age && profile.physiology?.sex],
    ["experience", profile.experience?.level && profile.experience?.trainingAge != null],
    ["training preferences", profile.trainingPreferences?.preferredLongRunDay],
    ["availability", profile.availability?.maxSessionsPerWeek],
    ["injury/health", profile.injuryProfile?.currentStatus],
    ["fueling/gut", profile.gutProfile?.gelTolerance || profile.gutProfile?.primaryFuelType],
    ["foot/gear", profile.footMorphology?.footWidth && profile.footMorphology?.archType],
    ["strength", profile.strengthProfile?.strengthAccess],
    ["privacy", profile.privacy?.aiCoachAllowed != null],
  ];
  const done = checks.filter(([, ok]) => Boolean(ok)).length;
  return {
    score: Math.round((done / checks.length) * 100),
    missing: checks.filter(([, ok]) => !ok).map(([label]) => label),
  };
}

function profileToForm(profile = {}) {
  return {
    height: profile?.physiology?.height ?? "",
    weight: profile?.physiology?.weight ?? "",
    sex: profile?.physiology?.sex ?? "",
    age: profile?.physiology?.age ?? "",
    level: profile?.experience?.level ?? profile?.experienceDeclared?.level ?? "",
    ultraCount: profile?.experience?.ultraCount ?? profile?.experienceDeclared?.ultraCount ?? "0",
    longestRace: profile?.experience?.longestRace ?? profile?.experienceDeclared?.longestRace ?? "0",
    trainingAge: profile?.experience?.trainingAge ?? profile?.experienceDeclared?.trainingAge ?? "1",
    preferredLongRunDay: profile?.trainingPreferences?.preferredLongRunDay ?? "sat",
    footWidth: profile?.footMorphology?.footWidth ?? "",
    archType: profile?.footMorphology?.archType ?? "",
    pronation: profile?.footMorphology?.pronation ?? "",
    avgSleep: profile?.sleepBaseline?.avgHours ?? "7",
    recoveryQuality: profile?.sleepBaseline?.recoveryQuality ?? "7",
  };
}

function formToProfile(form, existing = {}) {
  const experienceDeclared = {
    level: form.level,
    ultraCount: toNum(form.ultraCount),
    longestRace: toNum(form.longestRace),
    trainingAge: toNum(form.trainingAge),
  };
  return {
    ...normalizeProfile(existing),
    schemaVersion: "athlete_profile_v2",
    physiology: { height: toNum(form.height), weight: toNum(form.weight), sex: form.sex, age: toNum(form.age) },
    experience: experienceDeclared,
    experienceDeclared,
    footMorphology: { footWidth: form.footWidth, archType: form.archType, pronation: form.pronation },
    sleepBaseline: { avgHours: toNum(form.avgSleep), recoveryQuality: toNum(form.recoveryQuality) },
    trainingPreferences: { ...(existing?.trainingPreferences ?? {}), preferredLongRunDay: form.preferredLongRunDay || "sat" },
  };
}

function moduleDraft(moduleId, profile) {
  if (moduleId === "training") return {
    preferredLongRunDay: profile.trainingPreferences?.preferredLongRunDay ?? "sat",
    maxSessionsPerWeek: profile.availability?.maxSessionsPerWeek ?? "",
    maxWeekdayDurationMin: profile.availability?.maxWeekdayDurationMin ?? "",
    maxWeekendDurationMin: profile.availability?.maxWeekendDurationMin ?? "",
    unavailableDays: profile.availability?.unavailableDays ?? [],
    planningStyle: profile.trainingPreferences?.planningStyle ?? "balanced",
  };
  if (moduleId === "injury") return {
    currentStatus: profile.injuryProfile?.currentStatus ?? "healthy",
    watchAreas: profile.injuryProfile?.watchAreas ?? [],
    sensitivity: profile.injuryProfile?.sensitivity ?? "normal",
    notes: profile.injuryProfile?.notes ?? "",
  };
  if (moduleId === "fueling") return {
    gelTolerance: profile.gutProfile?.gelTolerance ?? "moderate",
    primaryFuelType: profile.gutProfile?.primaryFuelType ?? "mixed",
    preferredSplit: profile.gutProfile?.preferredSplit ?? 50,
    gutIssues: profile.gutProfile?.gutIssues ?? [],
    realFoodRaceOk: profile.gutProfile?.realFoodRaceOk ?? true,
    liquidCarbsOk: profile.gutProfile?.liquidCarbsOk ?? true,
  };
  if (moduleId === "foot") return {
    footWidth: profile.footMorphology?.footWidth ?? "standard",
    archType: profile.footMorphology?.archType ?? "neutral",
    pronation: profile.footMorphology?.pronation ?? "neutral",
    blisterTendency: profile.footMorphology?.blisterTendency ?? "normal",
    shoeSize: profile.footMorphology?.shoeSize ?? "",
  };
  if (moduleId === "strength") return {
    strengthAccess: profile.strengthProfile?.strengthAccess ?? "home",
    priorityFocus: profile.strengthProfile?.priorityFocus ?? [],
    targetSessionsPerWeek: profile.strengthProfile?.targetSessionsPerWeek ?? 1,
  };
  if (moduleId === "privacy") return {
    aiCoachAllowed: profile.privacy?.aiCoachAllowed ?? true,
    providerDisplayAllowed: profile.privacy?.providerDisplayAllowed ?? true,
    outcomeLearningAllowed: profile.privacy?.outcomeLearningAllowed ?? true,
  };
  return {};
}

function modulePatch(moduleId, draft, profile) {
  if (moduleId === "training") return {
    trainingPreferences: {
      ...(profile.trainingPreferences ?? {}),
      preferredLongRunDay: draft.preferredLongRunDay,
      planningStyle: draft.planningStyle,
    },
    availability: {
      ...(profile.availability ?? {}),
      maxSessionsPerWeek: toNum(draft.maxSessionsPerWeek),
      maxWeekdayDurationMin: toNum(draft.maxWeekdayDurationMin),
      maxWeekendDurationMin: toNum(draft.maxWeekendDurationMin),
      unavailableDays: draft.unavailableDays ?? [],
    },
  };
  if (moduleId === "injury") return {
    injuryProfile: {
      currentStatus: draft.currentStatus,
      watchAreas: draft.watchAreas ?? [],
      sensitivity: draft.sensitivity,
      notes: draft.notes ?? "",
    },
    injuries: draft.currentStatus === "injured"
      ? [{ area: draft.watchAreas?.[0] ?? "other", severity: draft.sensitivity, notes: draft.notes ?? "", active: true }]
      : profile.injuries ?? [],
  };
  if (moduleId === "fueling") return {
    gutProfile: {
      ...(profile.gutProfile ?? {}),
      gelTolerance: draft.gelTolerance,
      primaryFuelType: draft.primaryFuelType,
      preferredSplit: toNum(draft.preferredSplit),
      gutIssues: draft.gutIssues ?? [],
      realFoodRaceOk: draft.realFoodRaceOk,
      liquidCarbsOk: draft.liquidCarbsOk,
    },
  };
  if (moduleId === "foot") return {
    footMorphology: {
      ...(profile.footMorphology ?? {}),
      footWidth: draft.footWidth,
      archType: draft.archType,
      pronation: draft.pronation,
      blisterTendency: draft.blisterTendency,
      shoeSize: draft.shoeSize,
    },
  };
  if (moduleId === "strength") return {
    strengthProfile: {
      ...(profile.strengthProfile ?? {}),
      strengthAccess: draft.strengthAccess,
      priorityFocus: draft.priorityFocus ?? [],
      targetSessionsPerWeek: toNum(draft.targetSessionsPerWeek),
    },
    trainingPreferences: {
      ...(profile.trainingPreferences ?? {}),
      strengthAccess: draft.strengthAccess,
    },
  };
  if (moduleId === "privacy") return {
    privacy: { ...(profile.privacy ?? {}), ...draft },
  };
  return {};
}

function MiniScore({ label, value, color }) {
  return (
    <div style={ST.scoreCard}>
      <strong style={{ ...ST.scoreValue, color }}>{value}</strong>
      <span style={ST.scoreLabel}>{label}</span>
    </div>
  );
}

function DetailGrid({ rows }) {
  return (
    <div style={ST.detailGrid}>
      {rows.map(([label, value]) => (
        <div key={label} style={ST.detailCell}>
          <span style={ST.detailCellLabel}>{label}</span>
          <strong style={ST.detailCellValue}>{value ?? "—"}</strong>
        </div>
      ))}
    </div>
  );
}

function SectionHeader({ children }) {
  return <div style={ST.sectionTitle}>{children}</div>;
}

function FormStack({ children }) {
  return <div style={ST.formStack}>{children}</div>;
}

function Field({ label, value, onChange, type = "text" }) {
  return (
    <label style={ST.field}>
      <span>{label}</span>
      <input style={ST.input} type={type} inputMode={type === "number" ? "decimal" : undefined} value={value ?? ""} onChange={e => onChange(e.target.value)} />
    </label>
  );
}

function TextArea({ label, value, onChange }) {
  return (
    <label style={ST.field}>
      <span>{label}</span>
      <textarea style={{ ...ST.input, resize: "vertical" }} value={value ?? ""} onChange={e => onChange(e.target.value)} rows={4} />
    </label>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <label style={ST.field}>
      <span>{label}</span>
      <select style={ST.input} value={value ?? ""} onChange={e => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

function Check({ label, checked, onChange, lang = "en" }) {
  return (
    <button type="button" style={ST.checkRow} onClick={() => onChange(!checked)}>
      <span>{label}</span>
      <strong>{checked ? tr(lang, "BẬT", "ON") : tr(lang, "TẮT", "OFF")}</strong>
    </button>
  );
}

function Range({ label, value, onChange, min, max, step = 1, suffix = "" }) {
  return (
    <label style={ST.field}>
      <span>{label} <b style={{ color: "var(--z-accent)" }}>{value}{suffix}</b></span>
      <input type="range" min={min} max={max} step={step} value={value ?? min} onChange={e => onChange(e.target.value)} style={{ accentColor: "var(--z-accent)" }} />
    </label>
  );
}

function OptionGroup({ label, value, onChange, options, multi = false }) {
  const selected = new Set(Array.isArray(value) ? value : value ? [value] : []);
  return (
    <div style={ST.field}>
      <span>{label}</span>
      <div style={ST.optionGrid}>
        {options.map(([key, text]) => {
          const active = selected.has(key);
          return (
            <button key={key} type="button" style={{ ...ST.optionBtn, borderColor: active ? "rgba(var(--z-accent-rgb), 0.38)" : "var(--z-border-muted)", color: active ? "var(--z-accent)" : "var(--z-muted)" }}
              onClick={() => {
                if (!multi) return onChange(key);
                const next = new Set(selected);
                active ? next.delete(key) : next.add(key);
                onChange([...next]);
              }}>
              {text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const Slide = ({ children }) => (
  <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.18 }}>
    {children}
  </motion.div>
);

function StepHead({ title, sub }) {
  return (
    <>
      <CardTitle as="h2" style={ST.detailTitle}>{title}</CardTitle>
      <p style={ST.detailSub}>{sub}</p>
    </>
  );
}

function Grid2({ children }) {
  return <div style={ST.grid2}>{children}</div>;
}

function Nav({ onBack, onNext, ok, label, lang }) {
  return (
    <div style={ST.nav}>
      {onBack && <button style={ST.ghostBtn} onClick={onBack}>← {lang === "vi" ? "Lùi" : "Back"}</button>}
      <button style={{ ...ST.primaryBtn, opacity: ok ? 1 : 0.35 }} disabled={!ok} onClick={onNext}>{label ?? (lang === "vi" ? "Tiếp →" : "Next →")}</button>
    </div>
  );
}

function dayLabel(day, lang) {
  const vi = { mon: "Thứ 2", tue: "Thứ 3", wed: "Thứ 4", thu: "Thứ 5", fri: "Thứ 6", sat: "Thứ 7", sun: "CN" };
  const en = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
  return (lang === "vi" ? vi : en)[day] ?? day;
}

function valueLabel(group, value, lang = "en") {
  if (value == null || value === "") return "—";
  const label = VALUE_LABELS[group]?.[value];
  if (label) return label[lang === "vi" ? 0 : 1];
  return title(value);
}

function title(value) {
  return String(value ?? "").replaceAll("_", " ").replaceAll("-", " ").replace(/\b\w/g, c => c.toUpperCase());
}

const ST = {
  page: { padding: "var(--z-space-4) var(--z-space-4) 72px" },
  hero: { display: "flex", alignItems: "center", gap: "var(--z-space-35)", background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-card-pad)" },
  avatar: { width: 56, height: 56, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(var(--z-accent-rgb), 0.15)", border: "1px solid rgba(var(--z-accent-rgb), 0.32)", color: "var(--z-t1)", fontFamily: "var(--z-font-serif)", fontSize: "var(--z-text-2xl)", fontWeight: 800 },
  kicker: { fontSize: "var(--z-text-xs)", color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.12em", marginBottom: "var(--z-space-15)" },
  name: { margin: 0, color: "var(--z-t1)", fontFamily: "var(--z-font-serif)", fontSize: "var(--z-text-2xl)", lineHeight: 1 },
  meta: { margin: "var(--z-space-15) var(--z-space-0) var(--z-space-0)", color: "var(--z-muted)", fontSize: "var(--z-text-md)", fontFamily: "var(--z-font-mono)" },
  iconBtn: { border: "1px solid var(--z-border-muted)", background: "transparent", color: "var(--z-muted)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-2) var(--z-space-25)", fontSize: "var(--z-text-xs)", fontFamily: "var(--z-font-mono)", cursor: "pointer" },
  completenessCard: { background: "var(--z-panel)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-35)", marginTop: "var(--z-space-3)" },
  guardCard: { background: "rgba(var(--z-amber-rgb), 0.06)", border: "1px solid rgba(var(--z-amber-rgb), 0.22)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-3)", marginTop: "var(--z-space-25)" },
  guardHead: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--z-space-25)" },
  guardKicker: { fontSize: "var(--z-text-xs)", color: "var(--z-amber)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.14em", fontWeight: 800 },
  guardCount: { minWidth: 24, height: 24, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(var(--z-amber-rgb), 0.12)", color: "var(--z-amber)", fontFamily: "var(--z-font-mono)", fontSize: "var(--z-text-md)", fontWeight: 800 },
  guardIntro: { margin: "var(--z-space-2) var(--z-space-0) var(--z-space-25)", color: "var(--z-muted)", fontSize: "var(--z-text-sm)", lineHeight: 1.45 },
  guardList: { display: "flex", flexDirection: "column", gap: "var(--z-space-2)" },
  guardRow: { width: "100%", display: "flex", alignItems: "center", gap: "var(--z-space-25)", textAlign: "left", border: "1px solid var(--z-border)", background: "var(--z-card)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25) var(--z-space-25)", cursor: "pointer" },
  guardTitle: { display: "block", color: "var(--z-t1)", fontSize: "var(--z-text-md)", marginBottom: "var(--z-space-1)" },
  guardImpact: { display: "block", color: "var(--z-muted)", fontSize: "var(--z-text-xs)", lineHeight: 1.35 },
  guardCta: { color: "var(--z-accent)", fontSize: "var(--z-text-xs)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em" },
  guardMore: { color: "var(--z-dim)", fontSize: "var(--z-text-xs)", fontFamily: "var(--z-font-mono)", padding: "var(--z-space-05) var(--z-space-05) var(--z-space-0)" },
  sectionTitle: { fontSize: "var(--z-text-xs)", color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.14em", fontWeight: 800, margin: "var(--z-space-4) var(--z-space-0) var(--z-space-2)" },
  muted: { margin: "var(--z-space-1) var(--z-space-0) var(--z-space-0)", color: "var(--z-muted)", fontSize: "var(--z-text-sm)", lineHeight: 1.45 },
  bigScore: { color: "var(--z-accent)", fontSize: "var(--z-text-3xl)", fontFamily: "var(--z-font-serif)" },
  track: { height: 5, background: "var(--z-border-muted)", borderRadius: "var(--z-radius-md)", overflow: "hidden", marginTop: "var(--z-space-25)" },
  fill: { height: "100%", background: "var(--z-accent)" },
  scoreGrid: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--z-space-2)", marginTop: "var(--z-space-3)" },
  scoreCard: { background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-25) var(--z-space-3)", minHeight: 42, display: "flex", alignItems: "center", justifyContent: "center", gap: "var(--z-space-2)", textAlign: "left" },
  scoreValue: { flexShrink: 0, fontSize: "var(--z-text-lg)", lineHeight: 1, fontFamily: "var(--z-font-serif)", fontWeight: 900 },
  scoreLabel: { color: "var(--z-t1)", fontSize: "var(--z-text-sm)", lineHeight: 1.15, fontWeight: 800, textTransform: "uppercase", wordBreak: "normal", overflowWrap: "break-word" },
  layerPanel: { background: "var(--z-panel)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-3)", marginTop: "var(--z-space-3)" },
  layerHead: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--z-space-3)" },
  engineBadge: { border: "1px solid rgba(var(--z-accent-rgb), 0.25)", background: "rgba(var(--z-accent-rgb), 0.08)", color: "var(--z-accent)", borderRadius: "var(--z-radius-pill)", padding: "var(--z-space-1) var(--z-space-2)", fontSize: "var(--z-text-xs)", fontFamily: "var(--z-font-mono)", fontWeight: 800 },
  layerGrid: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "var(--z-space-2)", marginTop: "var(--z-space-25)" },
  layerCard: { background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25) var(--z-space-25)", minWidth: 0 },
  layerCardFeatured: { borderColor: "rgba(var(--z-accent-rgb), 0.32)", background: "rgba(var(--z-accent-rgb), 0.06)" },
  layerKicker: { display: "block", color: "var(--z-dim)", fontSize: "var(--z-text-xs)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.1em", marginBottom: "var(--z-space-15)" },
  layerValue: { display: "block", color: "var(--z-t1)", fontSize: "var(--z-text-md)", lineHeight: 1.2 },
  layerMeta: { display: "block", color: "var(--z-muted)", fontSize: "var(--z-text-xs)", lineHeight: 1.35, marginTop: "var(--z-space-15)" },
  moduleList: { display: "flex", flexDirection: "column", gap: "var(--z-space-2)" },
  moduleCard: { width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--z-space-25)", textAlign: "left", background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-3) var(--z-space-35)", cursor: "pointer" },
  moduleTop: { display: "flex", alignItems: "center", gap: "var(--z-space-2)" },
  moduleDot: { width: 7, height: 7, borderRadius: "50%", flexShrink: 0 },
  moduleTitle: { color: "var(--z-t1)", fontSize: "var(--z-text-base)", fontWeight: 700 },
  moduleText: { margin: "var(--z-space-1) var(--z-space-0) var(--z-space-0)", color: "var(--z-muted)", fontSize: "var(--z-text-sm)", lineHeight: 1.45 },
  moduleRight: { display: "flex", alignItems: "center", gap: "var(--z-space-2)", flexShrink: 0 },
  moduleStatus: { border: "1px solid", borderRadius: "var(--z-radius-pill)", padding: "var(--z-space-05) var(--z-space-2)", fontSize: "var(--z-text-xs)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em", whiteSpace: "nowrap" },
  moduleStatusOk: { borderColor: "rgba(var(--z-accent-rgb), 0.22)", color: "var(--z-accent)", background: "rgba(var(--z-accent-rgb), 0.06)" },
  moduleStatusMiss: { borderColor: "rgba(var(--z-amber-rgb), 0.28)", color: "var(--z-amber)", background: "rgba(var(--z-amber-rgb), 0.08)" },
  chev: { color: "var(--z-dim)", fontSize: "var(--z-text-xl)" },
  motto: { textAlign: "center", fontSize: "var(--z-text-xs)", color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.1em", marginTop: "calc(var(--z-space-4) + var(--z-space-05))" },
  detailHead: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--z-space-35)" },
  backBtn: { border: "none", background: "transparent", color: "var(--z-muted)", fontSize: "var(--z-text-sm)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em", cursor: "pointer" },
  ghostBtn: { border: "1px solid var(--z-border-muted)", background: "transparent", color: "var(--z-muted)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-2) var(--z-space-25)", fontSize: "var(--z-text-sm)", fontFamily: "var(--z-font-mono)", cursor: "pointer" },
  detailTitle: { margin: "var(--z-space-0) var(--z-space-0) var(--z-space-2)", color: "var(--z-t1)", fontFamily: "var(--z-font-serif)", fontSize: "var(--z-text-2xl)", lineHeight: 1.1 },
  detailSub: { margin: "var(--z-space-0) var(--z-space-0) var(--z-space-4)", color: "var(--z-muted)", fontSize: "var(--z-text-md)", lineHeight: 1.55 },
  error: { background: "rgba(var(--z-red-rgb), 0.12)", border: "1px solid rgba(var(--z-red-rgb), 0.3)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25)", marginBottom: "var(--z-space-3)", color: "var(--z-red)", fontSize: "var(--z-text-md)" },
  formStack: { display: "flex", flexDirection: "column", gap: "var(--z-space-3)" },
  field: { display: "flex", flexDirection: "column", gap: "var(--z-space-15)", color: "var(--z-label)", fontSize: "var(--z-text-sm)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em" },
  input: { width: "100%", boxSizing: "border-box", background: "var(--z-panel)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", color: "var(--z-t1)", padding: "var(--z-space-25) var(--z-space-25)", fontSize: "var(--z-text-base)", fontFamily: "var(--z-font-mono)", outline: "none" },
  optionGrid: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--z-space-2)" },
  optionBtn: { border: "1px solid", background: "transparent", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25) var(--z-space-2)", fontSize: "var(--z-text-sm)", fontFamily: "var(--z-font-mono)", cursor: "pointer" },
  checkRow: { display: "flex", justifyContent: "space-between", alignItems: "center", border: "1px solid var(--z-border)", background: "var(--z-card)", color: "var(--z-t1)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-3) var(--z-space-3)", cursor: "pointer" },
  primaryBtn: { width: "100%", border: "1px solid rgba(var(--z-accent-rgb), 0.28)", background: "rgba(var(--z-accent-rgb), 0.08)", color: "var(--z-accent)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-3)", marginTop: "calc(var(--z-space-4) + var(--z-space-05))", fontFamily: "var(--z-font-mono)", fontWeight: 800, cursor: "pointer" },
  detailGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(172px, 1fr))", gap: "var(--z-space-2)" },
  detailCell: { background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-3) var(--z-space-3) var(--z-space-25)", minHeight: 54, display: "flex", flexDirection: "column", justifyContent: "center", gap: "var(--z-space-15)", overflow: "hidden" },
  detailCellLabel: { color: "var(--z-muted)", fontSize: "var(--z-text-xs)", lineHeight: 1.2, fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em", textTransform: "uppercase", overflowWrap: "anywhere" },
  detailCellValue: { color: "var(--z-t1)", fontSize: "var(--z-text-lg)", lineHeight: 1.2, fontWeight: 800, overflowWrap: "anywhere" },
  notice: { color: "var(--z-muted)", fontSize: "var(--z-text-md)", lineHeight: 1.55, margin: 0 },
  legalLinks: { display: "flex", gap: "var(--z-space-2)", flexWrap: "wrap" },
  legalLink: { border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25) var(--z-space-25)", color: "var(--z-accent)", textDecoration: "none", fontSize: "var(--z-text-sm)", fontFamily: "var(--z-font-mono)" },
  providerCard: { display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-3) var(--z-space-3)", color: "var(--z-muted)" },
  qualGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--z-space-2)" },
  qualCard: { background: "var(--z-card)", border: "1px solid", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25)", display: "flex", flexDirection: "column", gap: "var(--z-space-05)" },
  steps: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "var(--z-space-1)", marginBottom: "calc(var(--z-space-4) + var(--z-space-05))" },
  stepBtn: { display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--z-space-1)", border: "none", background: "transparent", fontSize: "var(--z-text-xs)", fontFamily: "var(--z-font-mono)", cursor: "pointer" },
  stepDot: { width: 24, height: 24, borderRadius: "50%", border: "1px solid", display: "flex", alignItems: "center", justifyContent: "center" },
  editing: { color: "var(--z-amber)", fontSize: "var(--z-text-sm)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.1em" },
  grid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--z-space-2)" },
  nav: { display: "flex", gap: "var(--z-space-2)", marginTop: "calc(var(--z-space-4) + var(--z-space-1))", paddingTop: "var(--z-space-4)", borderTop: "1px solid var(--z-border)" },
};
