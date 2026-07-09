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

const DAY_OPTIONS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const LEVELS = ["beginner", "intermediate", "advanced", "elite"];
const FOOT_WIDTHS = ["narrow", "standard", "wide", "extra-wide"];
const ARCH_TYPES = ["flat", "neutral", "high"];
const PRONATION_TYPES = ["supination", "neutral", "overpronation"];
const STRENGTH_FOCUS = ["core", "legs", "calves", "glutes", "posterior_chain", "upper", "mobility", "full_body"];
const INJURY_AREAS = ["knee", "ankle", "achilles", "itb", "plantar", "hip", "back", "calf", "hamstring", "other"];
const GUT_ISSUES = ["nausea", "diarrhea", "bloating", "cramps", "vomiting", "none"];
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
  const displayName = user?.displayName?.split(" ")?.slice(-1)?.[0] || user?.displayName || "Athlete";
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
          <div style={ST.kicker}>{lang === "vi" ? "HỒ SƠ VẬN ĐỘNG VIÊN" : "ATHLETE INTELLIGENCE PROFILE"}</div>
          <h2 style={ST.name}>{displayName}</h2>
          <p style={ST.meta}>{levelLabel} · {profile.experienceEffective?.trainingAge ?? profile.experience?.trainingAge ?? 0} {lang === "vi" ? "năm chạy" : "years running"}</p>
        </div>
        <button style={ST.iconBtn} onClick={onEdit}>EDIT</button>
      </section>

      <section style={ST.completenessCard}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
          <div>
            <div style={ST.sectionTitle}>{lang === "vi" ? "ĐỘ ĐẦY ĐỦ DỮ LIỆU" : "PROFILE COMPLETENESS"}</div>
            <p style={ST.muted}>{completeness.missing.length ? completeness.missing.slice(0, 2).join(" · ") : (lang === "vi" ? "Nền dữ liệu đủ tốt để coach." : "Enough baseline for coaching.")}</p>
          </div>
          <strong style={ST.bigScore}>{completeness.score}</strong>
        </div>
        <div style={ST.track}><div style={{ ...ST.fill, width: `${completeness.score}%` }} /></div>
      </section>

      <ProfileGuardPanel items={guardItems} lang={lang} onOpen={onOpen} />

      <div style={ST.scoreGrid}>
        <MiniScore label={t.profile?.adaptation ?? "Adaptation" } value={f.adaptationCapacityScore ?? "-"} color="var(--z-accent)" />
        <MiniScore label={t.profile?.fatigueTol ?? "Fatigue" } value={f.fatigueTolerance ?? "-"} color="var(--z-indigo)" />
        <MiniScore label={t.profile?.injRisk ?? "Injury" } value={f.injuryRiskSensitivity ?? "-"} color={(f.injuryRiskSensitivity ?? 0) > 50 ? "var(--z-red)" : "var(--z-amber)"} />
        <MiniScore label={t.profile?.expFactor ?? "Experience" } value={Math.round((f.experienceWeightFactor ?? 0) * 100)} color="var(--z-purple)" />
      </div>

      <SectionHeader>{lang === "vi" ? "MODULE HỒ SƠ" : "PROFILE MODULES"}</SectionHeader>
      <div style={ST.moduleList}>
        {modules.map(module => (
          <button key={module.id} type="button" style={ST.moduleCard} onClick={() => onOpen(module.id)}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={ST.moduleTop}>
                <span style={{ ...ST.moduleDot, background: module.color }} />
                <span style={ST.moduleTitle}>{module.title}</span>
              </div>
              <p style={ST.moduleText}>{module.summary}</p>
            </div>
            <span style={ST.chev}>›</span>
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
        {items.slice(0, 4).map(item => (
          <button key={item.id} type="button" style={ST.guardRow} onClick={() => onOpen(item.moduleId)}>
            <span style={{ ...ST.moduleDot, background: item.color }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong style={ST.guardTitle}>{item.title}</strong>
              <small style={ST.guardImpact}>{item.impact}</small>
            </span>
            <span style={ST.guardCta}>{item.cta}</span>
          </button>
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
        {moduleId === "athlete" && <button style={ST.ghostBtn} onClick={onEditOnboarding}>{lang === "vi" ? "Wizard" : "Wizard"}</button>}
      </div>
      <h2 style={ST.detailTitle}>{module?.title}</h2>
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
          {saving ? (lang === "vi" ? "ĐANG LƯU..." : "SAVING...") : (lang === "vi" ? "LƯU MODULE" : "SAVE MODULE")}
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
            <Select label={lang === "vi" ? "Ngày long run" : "Long run day"} value={form.preferredLongRunDay} onChange={v => set("preferredLongRunDay", v)} options={DAY_OPTIONS.map(day => [day, dayLabel(day, lang)])} />
            <Nav onBack={() => setStep(0)} onNext={() => setStep(2)} ok={form.level} lang={lang} />
          </Slide>
        )}
        {step === 2 && (
          <Slide key="foot">
            <StepHead title={t.profile?.morphology} sub={t.profile?.morphologySub} />
            <OptionGroup label={t.profile?.footWidth} value={form.footWidth} onChange={v => set("footWidth", v)} options={FOOT_WIDTHS.map(v => [v, title(v)])} />
            <OptionGroup label={t.profile?.archType} value={form.archType} onChange={v => set("archType", v)} options={ARCH_TYPES.map(v => [v, title(v)])} />
            <OptionGroup label={t.profile?.pronation} value={form.pronation} onChange={v => set("pronation", v)} options={PRONATION_TYPES.map(v => [v, title(v)])} />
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
    [t.profile?.sex, profile.physiology?.sex ?? "-"],
    [t.profile?.level, t.profile?.levels?.[profile.experience?.level] ?? profile.experience?.level ?? "-"],
    [lang === "vi" ? "Level hiệu lực" : "Effective level", t.profile?.levels?.[profile.experienceEffective?.level] ?? profile.experienceEffective?.level ?? "-"],
    [t.profile?.ultraCount, profile.experience?.ultraCount ?? 0],
    [t.profile?.longestRace, `${profile.experience?.longestRace ?? 0} km`],
    [lang === "vi" ? "Race hoàn tất đã học" : "Learned finishes", learned.completedTrailRaces],
    [lang === "vi" ? "Cự ly dài nhất đã học" : "Learned longest", `${learned.longestCompletedKm} km`],
  ];
  return <DetailGrid rows={rows} />;
}

function TrainingPrefsForm({ draft, set, lang }) {
  return (
    <FormStack>
      <Select label={lang === "vi" ? "Ngày long run ưu tiên" : "Preferred long-run day"} value={draft.preferredLongRunDay} onChange={v => set("preferredLongRunDay", v)} options={DAY_OPTIONS.map(day => [day, dayLabel(day, lang)])} />
      <Field label={lang === "vi" ? "Số buổi tối đa / tuần" : "Max sessions / week"} value={draft.maxSessionsPerWeek} onChange={v => set("maxSessionsPerWeek", v)} type="number" />
      <Field label={lang === "vi" ? "Thời lượng ngày thường tối đa (phút)" : "Max weekday duration (min)"} value={draft.maxWeekdayDurationMin} onChange={v => set("maxWeekdayDurationMin", v)} type="number" />
      <Field label={lang === "vi" ? "Thời lượng cuối tuần tối đa (phút)" : "Max weekend duration (min)"} value={draft.maxWeekendDurationMin} onChange={v => set("maxWeekendDurationMin", v)} type="number" />
      <OptionGroup label={lang === "vi" ? "Ngày không tập được" : "Unavailable days"} multi value={draft.unavailableDays} onChange={v => set("unavailableDays", v)} options={DAY_OPTIONS.map(day => [day, dayLabel(day, lang)])} />
      <Select label={lang === "vi" ? "Phong cách plan" : "Planning style"} value={draft.planningStyle} onChange={v => set("planningStyle", v)} options={[["conservative", "Conservative"], ["balanced", "Balanced"], ["progressive", "Progressive"]]} />
    </FormStack>
  );
}

function InjuryForm({ draft, set, lang }) {
  return (
    <FormStack>
      <Select label={lang === "vi" ? "Tình trạng hiện tại" : "Current health state"} value={draft.currentStatus} onChange={v => set("currentStatus", v)} options={[["healthy", "Healthy"], ["minor_issue", "Minor issue"], ["injured", "Injured"], ["ill", "Ill"]]} />
      <OptionGroup label={lang === "vi" ? "Vùng cần chú ý" : "Areas to watch"} multi value={draft.watchAreas} onChange={v => set("watchAreas", v)} options={INJURY_AREAS.map(area => [area, title(area)])} />
      <Select label={lang === "vi" ? "Độ nhạy chấn thương" : "Injury sensitivity"} value={draft.sensitivity} onChange={v => set("sensitivity", v)} options={[["low", "Low"], ["normal", "Normal"], ["high", "High"]]} />
      <TextArea label={lang === "vi" ? "Ghi chú" : "Notes"} value={draft.notes} onChange={v => set("notes", v)} />
    </FormStack>
  );
}

function FuelingForm({ draft, set, lang }) {
  return (
    <FormStack>
      <Select label={lang === "vi" ? "Dung nạp gel" : "Gel tolerance"} value={draft.gelTolerance} onChange={v => set("gelTolerance", v)} options={[["none", "None"], ["low", "Low"], ["moderate", "Moderate"], ["high", "High"]]} />
      <Select label={lang === "vi" ? "Nguồn năng lượng chính" : "Primary fuel type"} value={draft.primaryFuelType} onChange={v => set("primaryFuelType", v)} options={[["mixed", "Mixed"], ["gel", "Gel"], ["real_food", "Real food"], ["liquid", "Liquid carbs"]]} />
      <Range label={lang === "vi" ? "Tỉ lệ gel mong muốn" : "Preferred gel split"} value={draft.preferredSplit} onChange={v => set("preferredSplit", v)} min={0} max={100} step={5} suffix="%" />
      <OptionGroup label={lang === "vi" ? "Vấn đề tiêu hóa thường gặp" : "Common gut issues"} multi value={draft.gutIssues} onChange={v => set("gutIssues", v)} options={GUT_ISSUES.map(issue => [issue, title(issue)])} />
      <Check label={lang === "vi" ? "Ăn đồ thật ổn trong race" : "Real food works in races"} checked={draft.realFoodRaceOk} onChange={v => set("realFoodRaceOk", v)} />
      <Check label={lang === "vi" ? "Dùng carb dạng nước ổn" : "Liquid carbs are OK"} checked={draft.liquidCarbsOk} onChange={v => set("liquidCarbsOk", v)} />
    </FormStack>
  );
}

function FootGearForm({ draft, set, lang }) {
  return (
    <FormStack>
      <OptionGroup label={lang === "vi" ? "Bề ngang bàn chân" : "Foot width"} value={draft.footWidth} onChange={v => set("footWidth", v)} options={FOOT_WIDTHS.map(v => [v, title(v)])} />
      <OptionGroup label={lang === "vi" ? "Vòm chân" : "Arch type"} value={draft.archType} onChange={v => set("archType", v)} options={ARCH_TYPES.map(v => [v, title(v)])} />
      <OptionGroup label={lang === "vi" ? "Pronation" : "Pronation"} value={draft.pronation} onChange={v => set("pronation", v)} options={PRONATION_TYPES.map(v => [v, title(v)])} />
      <Select label={lang === "vi" ? "Dễ phồng rộp" : "Blister tendency"} value={draft.blisterTendency} onChange={v => set("blisterTendency", v)} options={[["low", "Low"], ["normal", "Normal"], ["high", "High"]]} />
      <Field label={lang === "vi" ? "Cỡ giày" : "Shoe size"} value={draft.shoeSize} onChange={v => set("shoeSize", v)} />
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
        [lang === "vi" ? "Strength 90 ngày" : "Strength sessions 90d", recentStrength.length],
        [lang === "vi" ? "Focus đã ghi nhận" : "Recorded focus", Object.keys(focusCounts).length ? Object.entries(focusCounts).map(([k, v]) => `${title(k)}:${v}`).join(" · ") : "—"],
      ]} />
      <Select label={lang === "vi" ? "Điều kiện tập strength" : "Strength access"} value={draft.strengthAccess} onChange={v => set("strengthAccess", v)} options={[["home", "Home"], ["gym", "Gym"], ["none", "None"]]} />
      <OptionGroup label={lang === "vi" ? "Nhóm ưu tiên" : "Priority focus"} multi value={draft.priorityFocus} onChange={v => set("priorityFocus", v)} options={STRENGTH_FOCUS.map(key => [key, title(key)])} />
      <Field label={lang === "vi" ? "Số buổi strength mục tiêu / tuần" : "Target strength sessions / week"} value={draft.targetSessionsPerWeek} onChange={v => set("targetSessionsPerWeek", v)} type="number" />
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
          <span>{lang === "vi" ? "SẮP CÓ" : "PLANNED"}</span>
        </div>
      ))}
    </FormStack>
  );
}

function PrivacyForm({ draft, set, lang }) {
  return (
    <FormStack>
      <Check label={lang === "vi" ? "Cho phép dùng dữ liệu ZenX-native cho AI Coach" : "Allow ZenX-native data for AI Coach"} checked={draft.aiCoachAllowed} onChange={v => set("aiCoachAllowed", v)} />
      <Check label={lang === "vi" ? "Hiển thị dữ liệu provider trong app" : "Show provider data in app"} checked={draft.providerDisplayAllowed} onChange={v => set("providerDisplayAllowed", v)} />
      <Check label={lang === "vi" ? "Cho phép học từ race outcome" : "Allow learning from race outcomes"} checked={draft.outcomeLearningAllowed} onChange={v => set("outcomeLearningAllowed", v)} />
      <p style={ST.notice}>{lang === "vi" ? "Strava data được xử lý theo chính sách provider; app ưu tiên dùng tín hiệu ZenX-native đã chuyển hóa cho engine." : "Provider data is handled under provider policy; engines prefer transformed ZenX-native signals."}</p>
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
        [lang === "vi" ? "Race hoàn tất" : "Completed races", learned.completedTrailRaces],
        [lang === "vi" ? "Cự ly dài nhất" : "Longest completed", `${learned.longestCompletedKm} km`],
        [lang === "vi" ? "D+ dài nhất" : "Largest completed D+", `${learned.longestCompletedVertM} m`],
        [lang === "vi" ? "Sample outcome" : "Outcome samples", races.filter(r => r.outcome || ["completed", "finished", "dnf", "dns"].includes(String(r.status).toLowerCase())).length],
      ]} />
      <p style={ST.notice}>{lang === "vi" ? "Phần này chỉ hiển thị dữ liệu học được; không ghi đè kinh nghiệm bạn khai báo ban đầu." : "This shows learned evidence only; it does not overwrite your declared pre-ZenX experience."}</p>
    </FormStack>
  );
}

function RaceQualificationsPanel({ races, lang }) {
  const quals = aggregateAthleteQuals(races);
  if (!quals || quals.completedRaceCount === 0) return null;
  const cards = [];
  if (quals.utmb.stonesTotal > 0) cards.push(["UTMB", quals.utmb.stonesTotal, "Running Stones", "#00AEEF"]);
  if (quals.itra.pointsMax > 0) cards.push(["ITRA", quals.itra.pointsMax, "Best points", "#E94B35"]);
  if (quals.atm.pointsTotal > 0) cards.push(["ATM", quals.atm.pointsTotal, "Points", "var(--z-amber)"]);
  if (quals.tor.pointsTotal > 0) cards.push(["TOR", quals.tor.pointsTotal, "Points", "var(--z-purple)"]);
  if (quals.wtm.count > 0) cards.push(["WTM", quals.wtm.count, "Finishes", "#1DB954"]);
  if (!cards.length) return null;
  return (
    <>
      <SectionHeader>{lang === "vi" ? "QUALIFICATION" : "RACE QUALIFICATIONS"}</SectionHeader>
      <div style={ST.qualGrid}>
        {cards.map(([system, value, label, color]) => (
          <div key={system} style={{ ...ST.qualCard, borderColor: `color-mix(in srgb, ${color} 22%, transparent)` }}>
            <span style={{ color, fontSize: 12, fontWeight: 800 }}>{system}</span>
            <strong style={{ color }}>{value}</strong>
            <small>{label}</small>
          </div>
        ))}
      </div>
    </>
  );
}

function buildProfileModules(profile, learned, completeness, lang) {
  return [
    {
      id: "athlete",
      color: "var(--z-accent)",
      title: lang === "vi" ? "Tổng quan vận động viên" : "Athlete Overview",
      summary: `${profile.experienceEffective?.trainingAge ?? profile.experience?.trainingAge ?? 0}y · ${learned.completedTrailRaces || profile.experience?.ultraCount || 0} races · ${learned.longestCompletedKm || profile.experience?.longestRace || 0}km`,
    },
    {
      id: "training",
      color: "var(--z-indigo)",
      title: lang === "vi" ? "Training Preferences" : "Training Preferences",
      summary: `${dayLabel(profile.trainingPreferences?.preferredLongRunDay ?? "sat", lang)} · ${profile.availability?.maxSessionsPerWeek ?? "—"} sessions/wk`,
    },
    {
      id: "injury",
      color: "var(--z-red)",
      title: lang === "vi" ? "Chấn thương & sức khỏe" : "Injury & Health",
      summary: profile.injuryProfile?.currentStatus ?? (lang === "vi" ? "Chưa khai báo ràng buộc sức khỏe" : "No active health constraint declared"),
    },
    {
      id: "fueling",
      color: "var(--z-amber)",
      title: lang === "vi" ? "Fueling & Gut" : "Fueling & Gut",
      summary: `${profile.gutProfile?.primaryFuelType ?? "mixed"} · gel ${profile.gutProfile?.gelTolerance ?? "—"}`,
    },
    {
      id: "foot",
      color: "var(--z-purple)",
      title: lang === "vi" ? "Foot & Gear Fit" : "Foot & Gear Fit",
      summary: `${profile.footMorphology?.footWidth ?? "—"} · ${profile.footMorphology?.archType ?? "—"} · ${profile.footMorphology?.pronation ?? "—"}`,
    },
    {
      id: "strength",
      color: "var(--z-indigo)",
      title: lang === "vi" ? "Strength Profile" : "Strength Profile",
      summary: `${profile.strengthProfile?.strengthAccess ?? "home"} · ${(profile.strengthProfile?.priorityFocus ?? []).join("+") || "focus collecting"}`,
    },
    {
      id: "devices",
      color: "var(--z-accent)",
      title: lang === "vi" ? "Thiết bị & đồng bộ" : "Devices & Sync",
      summary: lang === "vi" ? "Strava hiện có; Garmin/COROS/Suunto sắp mở." : "Strava now; Garmin/COROS/Suunto planned.",
    },
    {
      id: "privacy",
      color: "var(--z-dim)",
      title: lang === "vi" ? "Quyền riêng tư dữ liệu" : "Privacy & Data",
      summary: profile.privacy?.aiCoachAllowed === false ? "AI Coach limited" : "AI Coach enabled for ZenX-native data",
    },
    {
      id: "learned",
      color: "var(--z-amber)",
      title: lang === "vi" ? "Dữ liệu học được" : "Learned Intelligence",
      summary: `${completeness.score}/100 · ${learned.status}`,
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
    strength: lang === "vi" ? "Strength profile" : "Strength profile",
    privacy: lang === "vi" ? "Quyền dữ liệu" : "Data privacy",
  };
  const impacts = {
    physiology: lang === "vi" ? "Prediction và Fueling dùng baseline bảo thủ." : "Prediction and Fueling use conservative baselines.",
    experience: lang === "vi" ? "Coach chưa đủ chắc về cấp độ lập kế hoạch." : "Coach has lower confidence in planning level.",
    "training preferences": lang === "vi" ? "Lịch tuần có thể chưa khớp thói quen tập." : "Weekly plan may not match training habits.",
    availability: lang === "vi" ? "Coach khó tránh ngày bận và giới hạn thời gian." : "Coach cannot fully respect schedule limits.",
    "injury/health": lang === "vi" ? "Safety guardrail dùng mặc định, dễ quá nhẹ hoặc quá mạnh." : "Safety guardrails use defaults and may be too loose/tight.",
    "fueling/gut": lang === "vi" ? "Fueling plan chưa cá nhân hóa theo khả năng hấp thu." : "Fueling is not personalized to gut tolerance.",
    "foot/gear": lang === "vi" ? "Gear recommendation thiếu fit theo bàn chân." : "Gear recommendations lack foot-fit context.",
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
      <strong style={{ color }}>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function DetailGrid({ rows }) {
  return (
    <div style={ST.detailGrid}>
      {rows.map(([label, value]) => (
        <div key={label} style={ST.detailCell}>
          <span>{label}</span>
          <strong>{value ?? "—"}</strong>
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

function Check({ label, checked, onChange }) {
  return (
    <button type="button" style={ST.checkRow} onClick={() => onChange(!checked)}>
      <span>{label}</span>
      <strong>{checked ? "ON" : "OFF"}</strong>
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
      <h2 style={ST.detailTitle}>{title}</h2>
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

function title(value) {
  return String(value ?? "").replaceAll("_", " ").replaceAll("-", " ").replace(/\b\w/g, c => c.toUpperCase());
}

const ST = {
  page: { padding: "16px 16px 72px" },
  hero: { display: "flex", alignItems: "center", gap: 14, background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: 12, padding: "16px" },
  avatar: { width: 56, height: 56, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(var(--z-accent-rgb), 0.15)", border: "1px solid rgba(var(--z-accent-rgb), 0.32)", color: "var(--z-t1)", fontFamily: "var(--z-font-serif)", fontSize: 26, fontWeight: 800 },
  kicker: { fontSize: 9, color: "var(--z-accent)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.12em", marginBottom: 5 },
  name: { margin: 0, color: "var(--z-t1)", fontFamily: "var(--z-font-serif)", fontSize: 25, lineHeight: 1 },
  meta: { margin: "6px 0 0", color: "var(--z-muted)", fontSize: 12, fontFamily: "var(--z-font-mono)" },
  iconBtn: { border: "1px solid var(--z-border-muted)", background: "transparent", color: "var(--z-muted)", borderRadius: 8, padding: "7px 9px", fontSize: 10, fontFamily: "var(--z-font-mono)", cursor: "pointer" },
  completenessCard: { background: "var(--z-panel)", border: "1px solid var(--z-border)", borderRadius: 11, padding: 14, marginTop: 12 },
  guardCard: { background: "rgba(var(--z-amber-rgb), 0.06)", border: "1px solid rgba(var(--z-amber-rgb), 0.22)", borderRadius: 11, padding: 13, marginTop: 10 },
  guardHead: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 },
  guardKicker: { fontSize: 10, color: "var(--z-amber)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.14em", fontWeight: 800 },
  guardCount: { minWidth: 24, height: 24, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(var(--z-amber-rgb), 0.12)", color: "var(--z-amber)", fontFamily: "var(--z-font-mono)", fontSize: 12, fontWeight: 800 },
  guardIntro: { margin: "8px 0 10px", color: "var(--z-muted)", fontSize: 11.5, lineHeight: 1.45 },
  guardList: { display: "flex", flexDirection: "column", gap: 7 },
  guardRow: { width: "100%", display: "flex", alignItems: "center", gap: 9, textAlign: "left", border: "1px solid var(--z-border)", background: "var(--z-card)", borderRadius: 9, padding: "10px 11px", cursor: "pointer" },
  guardTitle: { display: "block", color: "var(--z-t1)", fontSize: 12, marginBottom: 3 },
  guardImpact: { display: "block", color: "var(--z-muted)", fontSize: 10.5, lineHeight: 1.35 },
  guardCta: { color: "var(--z-accent)", fontSize: 10, fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em" },
  sectionTitle: { fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.14em", fontWeight: 800, margin: "16px 0 8px" },
  muted: { margin: "5px 0 0", color: "var(--z-muted)", fontSize: 11, lineHeight: 1.45 },
  bigScore: { color: "var(--z-accent)", fontSize: 30, fontFamily: "var(--z-font-serif)" },
  track: { height: 5, background: "var(--z-border-muted)", borderRadius: 9, overflow: "hidden", marginTop: 10 },
  fill: { height: "100%", background: "var(--z-accent)" },
  scoreGrid: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 7, marginTop: 12 },
  scoreCard: { background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: 9, padding: "10px 8px", textAlign: "center" },
  moduleList: { display: "flex", flexDirection: "column", gap: 8 },
  moduleCard: { width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, textAlign: "left", background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: 10, padding: "13px 14px", cursor: "pointer" },
  moduleTop: { display: "flex", alignItems: "center", gap: 8 },
  moduleDot: { width: 7, height: 7, borderRadius: "50%", flexShrink: 0 },
  moduleTitle: { color: "var(--z-t1)", fontSize: 13, fontWeight: 700 },
  moduleText: { margin: "5px 0 0", color: "var(--z-muted)", fontSize: 11, lineHeight: 1.45 },
  chev: { color: "var(--z-dim)", fontSize: 22 },
  motto: { textAlign: "center", fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.1em", marginTop: 18 },
  detailHead: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  backBtn: { border: "none", background: "transparent", color: "var(--z-muted)", fontSize: 11, fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em", cursor: "pointer" },
  ghostBtn: { border: "1px solid var(--z-border-muted)", background: "transparent", color: "var(--z-muted)", borderRadius: 8, padding: "8px 11px", fontSize: 11, fontFamily: "var(--z-font-mono)", cursor: "pointer" },
  detailTitle: { margin: "0 0 8px", color: "var(--z-t1)", fontFamily: "var(--z-font-serif)", fontSize: 25, lineHeight: 1.1 },
  detailSub: { margin: "0 0 15px", color: "var(--z-muted)", fontSize: 12, lineHeight: 1.55 },
  error: { background: "rgba(var(--z-red-rgb), 0.12)", border: "1px solid rgba(var(--z-red-rgb), 0.3)", borderRadius: 8, padding: 11, marginBottom: 12, color: "var(--z-red)", fontSize: 12 },
  formStack: { display: "flex", flexDirection: "column", gap: 12 },
  field: { display: "flex", flexDirection: "column", gap: 6, color: "var(--z-label)", fontSize: 11, fontFamily: "var(--z-font-mono)", letterSpacing: "0.06em" },
  input: { width: "100%", boxSizing: "border-box", background: "var(--z-panel)", border: "1px solid var(--z-border-muted)", borderRadius: 8, color: "var(--z-t1)", padding: "10px 11px", fontSize: 13, fontFamily: "var(--z-font-mono)", outline: "none" },
  optionGrid: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 7 },
  optionBtn: { border: "1px solid", background: "transparent", borderRadius: 8, padding: "9px 8px", fontSize: 11, fontFamily: "var(--z-font-mono)", cursor: "pointer" },
  checkRow: { display: "flex", justifyContent: "space-between", alignItems: "center", border: "1px solid var(--z-border)", background: "var(--z-card)", color: "var(--z-t1)", borderRadius: 9, padding: "12px 13px", cursor: "pointer" },
  primaryBtn: { width: "100%", border: "1px solid rgba(var(--z-accent-rgb), 0.28)", background: "rgba(var(--z-accent-rgb), 0.08)", color: "var(--z-accent)", borderRadius: 9, padding: "12px", marginTop: 18, fontFamily: "var(--z-font-mono)", fontWeight: 800, cursor: "pointer" },
  detailGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 },
  detailCell: { background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: 9, padding: "12px 11px" },
  notice: { color: "var(--z-muted)", fontSize: 12, lineHeight: 1.55, margin: 0 },
  legalLinks: { display: "flex", gap: 8, flexWrap: "wrap" },
  legalLink: { border: "1px solid var(--z-border-muted)", borderRadius: 8, padding: "9px 10px", color: "var(--z-accent)", textDecoration: "none", fontSize: 11, fontFamily: "var(--z-font-mono)" },
  providerCard: { display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--z-card)", border: "1px solid var(--z-border)", borderRadius: 9, padding: "12px 13px", color: "var(--z-muted)" },
  qualGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 },
  qualCard: { background: "var(--z-card)", border: "1px solid", borderRadius: 9, padding: 11, display: "flex", flexDirection: "column", gap: 3 },
  steps: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 4, marginBottom: 18 },
  stepBtn: { display: "flex", flexDirection: "column", alignItems: "center", gap: 5, border: "none", background: "transparent", fontSize: 9, fontFamily: "var(--z-font-mono)", cursor: "pointer" },
  stepDot: { width: 24, height: 24, borderRadius: "50%", border: "1px solid", display: "flex", alignItems: "center", justifyContent: "center" },
  editing: { color: "var(--z-amber)", fontSize: 11, fontFamily: "var(--z-font-mono)", letterSpacing: "0.1em" },
  grid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 },
  nav: { display: "flex", gap: 8, marginTop: 20, paddingTop: 15, borderTop: "1px solid var(--z-border)" },
};
