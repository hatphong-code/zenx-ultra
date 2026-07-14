// ZenX Ultra — RaceOutcomePanel.jsx
// Sprint B2: Post-race checklist (COMPLETED / DNF / DNS)
// Sprint B3: AI Re-Plan CTA + inline result display
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { saveRaceOutcome, getRaceOutcome } from "../lib/db/userRaceDb";
import { getAthleteProfile } from "../lib/db/profileDb";
import { getRecentWeeklySignals } from "../lib/db/trainingDb";
import { computeAthleteFeatures } from "../lib/engines/athleteEngine";
import { buildRaceDiary, buildRaceDiarySharePayload, prepareRaceDiaryDraft } from "../lib/engines/raceDiaryEngine";
import { getRaceDiary, recordRaceDiaryShare, saveRaceDiaryRevision } from "../lib/db/raceDiaryDb";

const POST_RACE_URL = "https://asia-southeast1-zenx-ultra.cloudfunctions.net/generatePostRacePlan";
const plansCol = (uid) => collection(db, `users/${uid}/coachPlans`);
const mix = (color, pct) => `color-mix(in srgb, ${color} ${pct}%, transparent)`;

// ─── Labels & options ──────────────────────────────────────────────────────────
const HEALTH_STATUS_OPTIONS = ["excellent", "good", "sore_but_ok", "injury_minor", "injury_serious"];
const FUELING_OPTIONS        = ["excellent", "good", "struggled_late", "bonked", "gi_issues"];
const DNF_CAUSES             = [
  "training_volume", "pace", "fueling", "health",
  "weather", "gear", "mental", "cutoff",
];
const DNS_REASONS            = ["injury", "illness", "personal", "scheduling"];

// ─── Star Rating ───────────────────────────────────────────────────────────────
function StarRating({ value, onChange, disabled }) {
  const [hover, setHover] = useState(0);
  return (
    <div style={{ display: "flex", gap: "var(--z-space-1)" }}>
      {[1, 2, 3, 4, 5].map(s => (
        <button
          key={s}
          disabled={disabled}
          style={{
            background: "none", border: "none", cursor: disabled ? "default" : "pointer",
            fontSize: 20, color: s <= (hover || value) ? "var(--z-yellow)" : "var(--z-border-muted)",
            padding: "var(--z-space-05) var(--z-space-1)", lineHeight: 1, transition: "color 0.15s",
          }}
          onMouseEnter={() => !disabled && setHover(s)}
          onMouseLeave={() => setHover(0)}
          onClick={() => !disabled && onChange(s)}
        >★</button>
      ))}
    </div>
  );
}

// ─── Chip selector ─────────────────────────────────────────────────────────────
function ChipSelect({ options, value, onChange, disabled, getLabel }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--z-space-15)" }}>
      {options.map(opt => (
        <button
          key={opt}
          disabled={disabled}
          style={{
            padding: "var(--z-space-15) var(--z-space-3)",
            background: value === opt ? "rgba(var(--z-accent-rgb), 0.12)" : "transparent",
            border: `1px solid ${value === opt ? "rgba(var(--z-accent-rgb), 0.4)" : "var(--z-border-muted)"}`,
            borderRadius: "var(--z-radius-sm)", cursor: disabled ? "default" : "pointer",
            fontSize: 11, fontFamily: "var(--z-font-body)", letterSpacing: "0.06em",
            color: value === opt ? "var(--z-accent)" : "var(--z-muted)",
            transition: "all 0.15s",
          }}
          onClick={() => !disabled && onChange(opt === value ? null : opt)}
        >
          {getLabel ? getLabel(opt) : opt}
        </button>
      ))}
    </div>
  );
}

// ─── Field label ───────────────────────────────────────────────────────────────
function FieldLabel({ children }) {
  return (
    <span style={{ fontSize: 10, letterSpacing: "0.14em", color: "var(--z-muted)", fontFamily: "var(--z-font-body)", textTransform: "uppercase", display: "block", marginBottom: "var(--z-space-15)" }}>
      {children}
    </span>
  );
}

// ─── AI Re-Plan Panel ──────────────────────────────────────────────────────────
function AiRePlanPanel({ raceOutcome, uid, lang, t }) {
  const [loading,   setLoading]   = useState(false);
  const [planText,  setPlanText]  = useState(null);
  const [saved,     setSaved]     = useState(false);
  const [err,       setErr]       = useState(null);
  const [expanded,  setExpanded]  = useState(false);

  async function generateRePlan() {
    if (loading) return;
    setLoading(true); setErr(null); setPlanText(null); setSaved(false);
    try {
      // Load athlete + latest weekly for context
      const [rawProfile, weeklies] = await Promise.all([
        getAthleteProfile(uid).catch(() => null),
        getRecentWeeklySignals(uid, 1).catch(() => []),
      ]);
      // _features is not persisted to Firestore — compute on-the-fly from raw profile
      const athlete = rawProfile
        ? { ...rawProfile, _features: computeAthleteFeatures(rawProfile) }
        : null;

      const res = await fetch(POST_RACE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raceOutcome,
          athlete,
          weekly: weeklies[0] ?? null,
          lang,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error ?? `HTTP ${res.status}`);
      }

      const data = await res.json();
      const text = data.content?.[0]?.text;
      if (!text) throw new Error("Empty response");

      setPlanText(text);
      setExpanded(true);

      // Auto-save to coachPlans
      await addDoc(plansCol(uid), {
        weekId:        `post_race_${raceOutcome.raceId ?? "unknown"}`,
        generatedAt:   serverTimestamp(),
        type:          "post_race_recovery",
        raceId:        raceOutcome.raceId ?? null,
        raceName:      raceOutcome.raceName ?? null,
        raceStatus:    raceOutcome.status,
        prompt:        `Post-race recovery plan for ${raceOutcome.raceName ?? "race"}`,
        response:      text,
        contextSnapshot: { raceOutcome },
      });
      setSaved(true);
    } catch (e) {
      setErr(e.message?.includes("fetch") ? t.raceOutcome.replanError : `${t.raceOutcome.replanError}: ${e.message}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ marginTop: "var(--z-space-3)", borderTop: "1px solid var(--z-border)", paddingTop: "var(--z-space-3)" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--z-space-25)" }}>
        <span style={{ fontSize: 11, letterSpacing: "0.14em", color: "var(--z-purple)", fontFamily: "var(--z-font-body)", textTransform: "uppercase" }}>
          ✦ {t.raceOutcome.replanTitle}
        </span>
        {planText && (
          <button
            style={{ fontSize: 10, color: "var(--z-muted)", background: "none", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-1) var(--z-space-25)", cursor: "pointer", fontFamily: "var(--z-font-body)", letterSpacing: "0.08em" }}
            onClick={() => setExpanded(e => !e)}
          >
            {expanded ? t.raceOutcome.replanCollapse : t.raceOutcome.replanExpand}
          </button>
        )}
      </div>

      {/* Subtitle */}
      {!planText && !loading && (
        <p style={{ fontSize: 12, color: "var(--z-muted)", fontFamily: "var(--z-font-body)", lineHeight: 1.55, margin: "var(--z-space-0) var(--z-space-0) var(--z-space-3)" }}>
          {t.raceOutcome.replanSubtitle}
        </p>
      )}

      {/* Error */}
      {err && (
        <div style={{ padding: "var(--z-space-2) var(--z-space-3)", background: "rgba(var(--z-red-rgb), 0.07)", border: "1px solid rgba(var(--z-red-rgb), 0.18)", borderRadius: "var(--z-radius-sm)", marginBottom: "var(--z-space-25)" }}>
          <span style={{ fontSize: 11, color: "var(--z-red)", fontFamily: "var(--z-font-body)" }}>⚠ {err}</span>
        </div>
      )}

      {/* Generate button */}
      {!planText && (
        <button
          style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: "var(--z-space-2)",
            width: "100%", padding: "var(--z-space-3)",
            background: "rgba(var(--z-purple-rgb), 0.08)", border: "1px solid rgba(var(--z-purple-rgb), 0.25)",
            borderRadius: "var(--z-radius-md)", color: "var(--z-purple)", fontSize: 12, letterSpacing: "0.1em",
            fontFamily: "var(--z-font-body)", fontWeight: 700, cursor: loading ? "not-allowed" : "pointer",
            opacity: loading ? 0.65 : 1, transition: "opacity 0.2s",
          }}
          onClick={generateRePlan}
          disabled={loading}
        >
          {loading ? (
            <>
              <motion.span
                style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--z-purple)", display: "inline-block" }}
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.1, repeat: Infinity }}
              />
              {t.raceOutcome.replanGenerating}
            </>
          ) : `✦ ${t.raceOutcome.replanGenerate}`}
        </button>
      )}

      {/* Plan output */}
      <AnimatePresence>
        {planText && expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            style={{ overflow: "hidden" }}
          >
            <div style={{ marginTop: "var(--z-space-25)", background: "rgba(var(--z-purple-rgb), 0.04)", border: "1px solid rgba(var(--z-purple-rgb), 0.15)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-35) var(--z-space-35)" }}>
              {saved && (
                <div style={{ marginBottom: "var(--z-space-2)", fontSize: 10, color: "var(--z-accent)", fontFamily: "var(--z-font-body)", letterSpacing: "0.1em" }}>
                  ✓ {t.raceOutcome.replanSaved}
                </div>
              )}
              <pre style={{ fontSize: 12, color: "var(--z-t2)", fontFamily: "var(--z-font-body)", whiteSpace: "pre-wrap", lineHeight: 1.75, margin: 0 }}>
                {planText}
              </pre>
              <div style={{ marginTop: "var(--z-space-3)", fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", lineHeight: 1.5 }}>
                ⓘ {t.raceOutcome.replanNote}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Regenerate after first plan */}
      {planText && !loading && (
        <button
          style={{ marginTop: "var(--z-space-2)", background: "none", border: "none", color: "var(--z-dim)", fontSize: 11, fontFamily: "var(--z-font-body)", cursor: "pointer", padding: "var(--z-space-0)", letterSpacing: "0.06em" }}
          onClick={generateRePlan}
        >
          ↻ {t.raceOutcome.replanRegenerate}
        </button>
      )}
    </div>
  );
}

function RaceDiaryPanel({ uid, race, outcome, lang }) {
  const generated = buildRaceDiary({ race, outcome, learningSummary:race.learningSummary, lang });
  const [draft, setDraft] = useState(() => prepareRaceDiaryDraft(generated));
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (!uid || !race?.id || !generated) return;
    let active = true;
    getRaceDiary(uid, race.id).then(saved => {
      if (active) setDraft(prepareRaceDiaryDraft(generated, saved));
    }).catch(() => {});
    return () => { active = false; };
  }, [uid, race?.id, outcome?.status]);

  if (!draft) return null;

  async function save() {
    setBusy(true); setMessage(null);
    try {
      const saved = await saveRaceDiaryRevision(uid, race.id, draft);
      setDraft(previous => ({ ...previous, revision:saved.revision }));
      setEditing(false);
      setMessage(lang === "vi" ? `Đã lưu revision ${saved.revision}` : `Revision ${saved.revision} saved`);
    } catch (error) {
      setMessage(error.message);
    } finally { setBusy(false); }
  }

  async function share() {
    setBusy(true); setMessage(null);
    try {
      const payload = buildRaceDiarySharePayload(draft);
      let method = "clipboard";
      if (navigator.share) {
        await navigator.share(payload);
        method = "system_share";
      } else {
        await navigator.clipboard.writeText(payload.text);
      }
      await recordRaceDiaryShare(uid, race.id, method);
      setMessage(lang === "vi" ? "Đã chia sẻ theo yêu cầu của bạn" : "Shared by your explicit action");
    } catch (error) {
      if (error?.name !== "AbortError") setMessage(error.message);
    } finally { setBusy(false); }
  }

  return (
    <div style={{ marginTop: "var(--z-space-3)", borderTop:"1px solid var(--z-border)", paddingTop: "var(--z-space-3)" }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom: "var(--z-space-2)" }}>
        <FieldLabel>{lang === "vi" ? "NHẬT KÝ RACE · RIÊNG TƯ" : "RACE DIARY · PRIVATE"}</FieldLabel>
        <span style={{ fontSize:10, color:"var(--z-dim)", fontFamily: "var(--z-font-body)" }}>REV {draft.revision}</span>
      </div>
      {editing ? <>
        <input value={draft.title} onChange={event => setDraft(previous => ({ ...previous, title:event.target.value }))} style={{ ...inputStyle, marginBottom: "var(--z-space-2)" }}/>
        <textarea value={draft.text} onChange={event => setDraft(previous => ({ ...previous, text:event.target.value }))} style={{ ...inputStyle, minHeight:150, resize:"vertical", marginBottom: "var(--z-space-2)" }}/>
        <div style={{ display:"flex", gap: "var(--z-space-15)" }}>
          <button onClick={save} disabled={busy || !draft.text.trim()} style={diaryButtonStyle}>{busy ? "..." : (lang === "vi" ? "LƯU REVISION" : "SAVE REVISION")}</button>
          <button onClick={() => setEditing(false)} disabled={busy} style={diaryButtonStyle}>{lang === "vi" ? "HUỶ" : "CANCEL"}</button>
        </div>
      </> : <>
        <pre style={{ margin: "var(--z-space-0) var(--z-space-0) var(--z-space-25)", whiteSpace:"pre-wrap", color:"var(--z-t2)", fontSize:12, lineHeight:1.65, fontFamily: "var(--z-font-body)" }}>{draft.text}</pre>
        <div style={{ display:"flex", gap: "var(--z-space-15)" }}>
          <button onClick={() => setEditing(true)} disabled={busy} style={diaryButtonStyle}>{lang === "vi" ? "CHỈNH SỬA" : "EDIT"}</button>
          <button onClick={share} disabled={busy} style={diaryButtonStyle}>{lang === "vi" ? "CHIA SẺ CÓ CHỦ ĐÍCH" : "SHARE EXPLICITLY"}</button>
        </div>
      </>}
      {message && <div style={{ marginTop: "var(--z-space-2)", fontSize:10, color:"var(--z-accent)", fontFamily: "var(--z-font-body)" }}>{message}</div>}
    </div>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────
export default function RaceOutcomePanel({ race, uid, t, onSaved }) {
  const lang = t?.lang ?? "en";

  const [loading,  setLoading]  = useState(false);
  const [saving,   setSaving]   = useState(false);
  const [saved,    setSaved]    = useState(false);
  const [editing,  setEditing]  = useState(false);
  const [outcome,  setOutcome]  = useState(null); // saved outcome from Firestore

  // COMPLETED fields
  const [finishTime,         setFinishTime]         = useState("");
  const [healthStatus,       setHealthStatus]        = useState(null);
  const [fuelingAssessment,  setFuelingAssessment]   = useState(null);
  const [injuryNotes,        setInjuryNotes]         = useState("");
  const [notes,              setNotes]               = useState("");
  const [rating,             setRating]              = useState(0);

  // DNF fields
  const [dnfKm,       setDnfKm]       = useState("");
  const [dnfRootCause, setDnfRootCause] = useState(null);
  const [dnfNotes,    setDnfNotes]    = useState("");

  // DNS fields
  const [dnsReason,   setDnsReason]   = useState(null);
  const [dnsNotes,    setDnsNotes]    = useState("");

  const status = race?.status;

  // Load existing outcome on mount
  useEffect(() => {
    if (!uid || !race?.id) return;
    setLoading(true);
    getRaceOutcome(uid, race.id)
      .then(data => {
        if (data) {
          setOutcome(data);
          // Populate edit fields
          if (status === "completed") {
            setFinishTime(data.officialFinishTime ?? "");
            setHealthStatus(data.healthStatus ?? null);
            setFuelingAssessment(data.fuelingAssessment ?? null);
            setInjuryNotes(data.injuryNotes ?? "");
            setNotes(data.notes ?? "");
            setRating(data.rating ?? 0);
          } else if (status === "dnf") {
            setDnfKm(data.dnfKm ?? "");
            setDnfRootCause(data.dnfRootCause ?? null);
            setDnfNotes(data.dnfNotes ?? "");
          } else if (status === "dns") {
            setDnsReason(data.dnsReason ?? null);
            setDnsNotes(data.dnsNotes ?? "");
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [uid, race?.id]);

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    try {
      let payload = { raceId: race.id, status };
      if (status === "completed") {
        payload = { ...payload, officialFinishTime: finishTime, healthStatus, fuelingAssessment, injuryNotes, notes, rating };
      } else if (status === "dnf") {
        payload = { ...payload, dnfKm: dnfKm ? parseFloat(dnfKm) : null, dnfRootCause, dnfNotes };
      } else if (status === "dns") {
        payload = { ...payload, dnsReason, dnsNotes };
      }
      await saveRaceOutcome(uid, race.id, payload);
      setOutcome(payload);
      setSaved(true);
      setEditing(false);
      onSaved?.();
    } catch {
      // silent — user can retry
    } finally {
      setSaving(false);
    }
  }

  // i18n helpers
  const lo = t?.raceOutcome ?? {};
  const getHealthLabel   = (v) => lo[`health_${v}`]   ?? v;
  const getFuelingLabel  = (v) => lo[`fueling_${v}`]  ?? v;
  const getDnfCauseLabel = (v) => lo[`dnf_${v}`]      ?? v;
  const getDnsLabel      = (v) => lo[`dns_${v}`]      ?? v;

  const showForm   = !outcome || editing;
  const showPanel  = outcome && !editing;

  const panelBorderColor =
    status === "completed" ? "rgba(var(--z-accent-rgb), 0.2)" :
    status === "dnf"       ? "rgba(var(--z-amber-rgb), 0.2)" :
    "rgba(var(--z-dim-rgb), 0.3)";

  const panelHeaderColor =
    status === "completed" ? "var(--z-accent)" :
    status === "dnf"       ? "var(--z-amber)" :
    "var(--z-muted)";

  const statusBadge =
    status === "completed" ? (lo.badgeCompleted ?? "COMPLETED") :
    status === "dnf"       ? (lo.badgeDNF ?? "DNF") :
    (lo.badgeDNS ?? "DNS");

  if (!status || !["completed", "dnf", "dns"].includes(status)) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ background: "var(--z-panel)", border: `1px solid ${panelBorderColor}`, borderRadius: "var(--z-radius-md)", padding: "var(--z-space-35) var(--z-space-4)", marginTop: "var(--z-space-25)" }}
    >
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--z-space-3)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-2)" }}>
          <span style={{ fontSize: 10, letterSpacing: "0.16em", color: panelHeaderColor, fontFamily: "var(--z-font-body)", textTransform: "uppercase", fontWeight: 700 }}>
            {lo.title ?? "RACE OUTCOME"}
          </span>
          <span style={{ fontSize: 10, padding: "var(--z-space-05) var(--z-space-2)", background: mix(panelHeaderColor, 10), border: `1px solid ${mix(panelHeaderColor, 20)}`, borderRadius: "var(--z-radius-sm)", color: panelHeaderColor, fontFamily: "var(--z-font-body)", letterSpacing: "0.08em" }}>
            {statusBadge}
          </span>
        </div>
        {showPanel && (
          <button
            style={{ fontSize: 10, color: "var(--z-muted)", background: "none", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-1) var(--z-space-25)", cursor: "pointer", fontFamily: "var(--z-font-body)", letterSpacing: "0.08em" }}
            onClick={() => { setEditing(true); setSaved(false); }}
          >
            {lo.edit ?? "EDIT"}
          </button>
        )}
      </div>

      {loading && (
        <div style={{ display: "flex", gap: "var(--z-space-15)", marginBottom: "var(--z-space-2)" }}>
          {[70, 50, 60].map((w, i) => (
            <motion.div key={i} style={{ height: 10, borderRadius: "var(--z-radius-sm)", background: "var(--z-border-muted)", width: `${w}%` }}
              animate={{ opacity: [0.4, 0.7, 0.4] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.15 }} />
          ))}
        </div>
      )}

      {!loading && race.learningSummary?.performanceCalibration && (
        <div style={{ padding: "var(--z-space-25) var(--z-space-25)", marginBottom: "var(--z-space-25)", borderRadius: "var(--z-radius-sm)", background: "rgba(var(--z-indigo-rgb), 0.06)", border: "1px solid rgba(var(--z-indigo-rgb), 0.18)" }}>
          <FieldLabel>{lang === "vi" ? "HỌC TỪ KẾT QUẢ" : "POST-RACE LEARNING"}</FieldLabel>
          {race.learningSummary.performanceCalibration.finishTimeComparable && (
            <Row
              label={lang === "vi" ? "So với dự đoán" : "Vs prediction"}
              value={`${race.learningSummary.performanceCalibration.finishTimeErrorHours > 0 ? "+" : ""}${race.learningSummary.performanceCalibration.finishTimeErrorHours}h · ${race.learningSummary.performanceCalibration.direction?.replaceAll("_", " ")}`}
            />
          )}
          <Row
            label={lang === "vi" ? "Kinh nghiệm tích lũy" : "Experience aggregate"}
            value={`${race.learningSummary.experienceAggregate?.completedTrailRaces ?? 0} finished · ${race.learningSummary.experienceAggregate?.longestCompletedKm ?? 0}km max`}
          />
        </div>
      )}

      {/* ── Read-only summary ── */}
      {showPanel && !loading && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-2)" }}>
          {status === "completed" && (
            <>
              {outcome.officialFinishTime && (
                <Row label={lo.finishTimeLabel ?? "Finish Time"} value={outcome.officialFinishTime} />
              )}
              {outcome.healthStatus && (
                <Row label={lo.healthStatusLabel ?? "Health"} value={getHealthLabel(outcome.healthStatus)} />
              )}
              {outcome.fuelingAssessment && (
                <Row label={lo.fuelingLabel ?? "Fueling"} value={getFuelingLabel(outcome.fuelingAssessment)} />
              )}
              {outcome.injuryNotes && (
                <Row label={lo.injuryNotesLabel ?? "Injuries"} value={outcome.injuryNotes} />
              )}
              {outcome.rating > 0 && (
                <Row label={lo.ratingLabel ?? "Rating"} value={"★".repeat(outcome.rating) + "☆".repeat(5 - outcome.rating)} />
              )}
              {outcome.notes && (
                <Row label={lo.notesLabel ?? "Notes"} value={outcome.notes} />
              )}
            </>
          )}
          {status === "dnf" && (
            <>
              {outcome.dnfKm && <Row label={lo.dnfKmLabel ?? "DNF at km"} value={`km ${outcome.dnfKm}`} />}
              {outcome.dnfRootCause && <Row label={lo.dnfCauseLabel ?? "Root Cause"} value={getDnfCauseLabel(outcome.dnfRootCause)} />}
              {outcome.dnfNotes && <Row label={lo.dnfNotesLabel ?? "Notes"} value={outcome.dnfNotes} />}
            </>
          )}
          {status === "dns" && (
            <>
              {outcome.dnsReason && <Row label={lo.dnsReasonLabel ?? "Reason"} value={getDnsLabel(outcome.dnsReason)} />}
              {outcome.dnsNotes  && <Row label={lo.dnsNotesLabel  ?? "Notes"} value={outcome.dnsNotes} />}
            </>
          )}
        </div>
      )}

      {/* ── Edit / Create form ── */}
      {showForm && !loading && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-35)" }}>

          {/* COMPLETED form */}
          {status === "completed" && (
            <>
              <div>
                <FieldLabel>{lo.finishTimeLabel ?? "Official Finish Time"}</FieldLabel>
                <input
                  type="text"
                  value={finishTime}
                  onChange={e => setFinishTime(e.target.value)}
                  placeholder="HH:MM:SS"
                  style={{ ...inputStyle }}
                />
              </div>
              <div>
                <FieldLabel>{lo.healthStatusLabel ?? "Health Status"}</FieldLabel>
                <ChipSelect options={HEALTH_STATUS_OPTIONS} value={healthStatus} onChange={setHealthStatus} getLabel={getHealthLabel} />
              </div>
              <div>
                <FieldLabel>{lo.fuelingLabel ?? "Fueling Assessment"}</FieldLabel>
                <ChipSelect options={FUELING_OPTIONS} value={fuelingAssessment} onChange={setFuelingAssessment} getLabel={getFuelingLabel} />
              </div>
              <div>
                <FieldLabel>{lo.injuryNotesLabel ?? "Injury Notes"}</FieldLabel>
                <textarea value={injuryNotes} onChange={e => setInjuryNotes(e.target.value)}
                  placeholder={lo.injuryNotesPlaceholder ?? "Any injuries or pain points..."}
                  style={{ ...inputStyle, minHeight: 56, resize: "vertical" }} />
              </div>
              <div>
                <FieldLabel>{lo.ratingLabel ?? "Race Experience Rating"}</FieldLabel>
                <StarRating value={rating} onChange={setRating} />
              </div>
              <div>
                <FieldLabel>{lo.notesLabel ?? "Overall Notes"}</FieldLabel>
                <textarea value={notes} onChange={e => setNotes(e.target.value)}
                  placeholder={lo.notesPlaceholder ?? "What went well, what to improve..."}
                  style={{ ...inputStyle, minHeight: 64, resize: "vertical" }} />
              </div>
            </>
          )}

          {/* DNF form */}
          {status === "dnf" && (
            <>
              <div>
                <FieldLabel>{lo.dnfKmLabel ?? "DNF at km"}</FieldLabel>
                <input type="number" value={dnfKm} onChange={e => setDnfKm(e.target.value)}
                  placeholder="e.g. 42" style={{ ...inputStyle, width: 100 }} />
              </div>
              <div>
                <FieldLabel>{lo.dnfCauseLabel ?? "Root Cause"}</FieldLabel>
                <ChipSelect options={DNF_CAUSES} value={dnfRootCause} onChange={setDnfRootCause} getLabel={getDnfCauseLabel} />
              </div>
              <div>
                <FieldLabel>{lo.dnfNotesLabel ?? "Notes"}</FieldLabel>
                <textarea value={dnfNotes} onChange={e => setDnfNotes(e.target.value)}
                  placeholder={lo.dnfNotesPlaceholder ?? "What happened?"}
                  style={{ ...inputStyle, minHeight: 64, resize: "vertical" }} />
              </div>
            </>
          )}

          {/* DNS form */}
          {status === "dns" && (
            <>
              <div>
                <FieldLabel>{lo.dnsReasonLabel ?? "Reason"}</FieldLabel>
                <ChipSelect options={DNS_REASONS} value={dnsReason} onChange={setDnsReason} getLabel={getDnsLabel} />
              </div>
              <div>
                <FieldLabel>{lo.dnsNotesLabel ?? "Notes"}</FieldLabel>
                <textarea value={dnsNotes} onChange={e => setDnsNotes(e.target.value)}
                  placeholder={lo.dnsNotesPlaceholder ?? "Any additional context..."}
                  style={{ ...inputStyle, minHeight: 56, resize: "vertical" }} />
              </div>
            </>
          )}

          {/* Save button */}
          <div style={{ display: "flex", gap: "var(--z-space-2)" }}>
            <button
              style={{
                flex: 1, padding: "var(--z-space-3)",
                background: "rgba(var(--z-accent-rgb), 0.08)", border: "1px solid rgba(var(--z-accent-rgb), 0.25)",
                borderRadius: "var(--z-radius-md)", color: "var(--z-accent)", fontSize: 12, letterSpacing: "0.1em",
                fontFamily: "var(--z-font-body)", fontWeight: 700, cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.65 : 1, transition: "opacity 0.2s",
              }}
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? (lo.saving ?? "SAVING...") : (lo.save ?? "SAVE OUTCOME")}
            </button>
            {editing && (
              <button
                style={{ padding: "var(--z-space-3) var(--z-space-4)", background: "none", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", color: "var(--z-muted)", fontSize: 12, fontFamily: "var(--z-font-body)", cursor: "pointer" }}
                onClick={() => { setEditing(false); setSaved(false); }}
              >
                {lo.cancel ?? "CANCEL"}
              </button>
            )}
          </div>

          {saved && (
            <div style={{ fontSize: 11, color: "var(--z-accent)", fontFamily: "var(--z-font-body)", letterSpacing: "0.08em", textAlign: "center" }}>
              ✓ {lo.savedConfirm ?? "Outcome saved"}
            </div>
          )}
        </div>
      )}

      {/* ── AI Re-Plan (Sprint B3) — only shown when outcome is saved ── */}
      {outcome && !editing && (
        <AiRePlanPanel
          raceOutcome={{
            raceId:          race.id,
            raceName:        race.name,
            raceDistanceKm:  race.structure?.distanceKm,
            raceVerticalM:   race.structure?.verticalGainM,
            status,
            // completed
            officialFinishTime: outcome.officialFinishTime,
            healthStatus:       outcome.healthStatus,
            fuelingAssessment:  outcome.fuelingAssessment,
            injuryNotes:        outcome.injuryNotes,
            notes:              outcome.notes,
            rating:             outcome.rating,
            // dnf
            dnfKm:       outcome.dnfKm,
            dnfRootCause: outcome.dnfRootCause,
            dnfNotes:    outcome.dnfNotes,
            // dns
            dnsReason:   outcome.dnsReason,
            dnsNotes:    outcome.dnsNotes,
          }}
          uid={uid}
          lang={lang}
          t={t}
        />
      )}

      {outcome && !editing && <RaceDiaryPanel uid={uid} race={race} outcome={outcome} lang={lang}/>}
    </motion.div>
  );
}

// ─── Helpers ───────────────────────────────────────────────────────────────────
function Row({ label, value }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--z-space-3)" }}>
      <span style={{ fontSize: 10, letterSpacing: "0.1em", color: "var(--z-muted)", fontFamily: "var(--z-font-body)", textTransform: "uppercase", flexShrink: 0, paddingTop: "var(--z-space-05)" }}>{label}</span>
      <span style={{ fontSize: 12, color: "var(--z-t2)", fontFamily: "var(--z-font-body)", textAlign: "right" }}>{value}</span>
    </div>
  );
}

const inputStyle = {
  width: "100%", boxSizing: "border-box",
  background: "var(--z-card)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-sm)",
  color: "var(--z-t1)", fontSize: 13, padding: "var(--z-space-25) var(--z-space-3)", outline: "none",
  fontFamily: "var(--z-font-body)", lineHeight: 1.5, transition: "border-color 0.2s",
};

const diaryButtonStyle = {
  background:"none", border:"1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-sm)",
  color:"var(--z-muted)", padding: "var(--z-space-15) var(--z-space-25)", fontSize:10, fontFamily: "var(--z-font-body)", cursor:"pointer",
};
