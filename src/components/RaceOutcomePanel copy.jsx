// src/components/RaceOutcomePanel.jsx
// Sprint B2 — Post-Race Intelligence
// Renders the post-race checklist form for COMPLETED / DNF / DNS races.
// Parent (RacePage) passes: race, uid, t, onSaved

import { useState, useEffect } from "react";
import { saveRaceOutcome, getRaceOutcome } from "../lib/db/raceDb";
import SaveButton from "./ui/SaveButton";
import ErrorBanner from "./ui/ErrorBanner";
import SectionLabel from "./ui/SectionLabel";

// ─── Constants ────────────────────────────────────────────────────────────────

const HEALTH_OPTIONS = ["great", "good", "ok", "struggled", "injured"];
const FUELING_OPTIONS = ["perfect", "good", "ok", "underfueled", "overfueled"];
const DNF_ROOT_CAUSES = [
  "training_volume", "pace", "fueling", "health",
  "weather", "gear", "mental", "cutoff",
];
const DNS_REASONS = ["injury", "illness", "personal", "scheduling"];

// ─── Styles ───────────────────────────────────────────────────────────────────

const S = {
  root: {
    marginTop: 16,
    background: "#1E2535",
    borderRadius: 9,
    border: "1px solid #1E2D42",
    padding: "20px 20px 24px",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  title: {
    fontSize: 13,
    fontWeight: 600,
    color: "#E8F2EE",
    letterSpacing: "0.04em",
  },
  savedBadge: {
    fontSize: 11,
    fontWeight: 600,
    color: "#00C896",
    letterSpacing: "0.1em",
    textTransform: "uppercase",
    background: "rgba(0,200,150,0.1)",
    padding: "3px 10px",
    borderRadius: 4,
  },
  row: {
    marginBottom: 16,
  },
  label: {
    fontSize: 11,
    fontWeight: 500,
    color: "#7FA898",
    letterSpacing: "0.1em",
    textTransform: "uppercase",
    marginBottom: 6,
  },
  input: {
    width: "100%",
    background: "#0D1622",
    border: "1px solid #1E2D42",
    borderRadius: 7,
    padding: "10px 12px",
    fontSize: 13,
    color: "#E8F2EE",
    outline: "none",
    boxSizing: "border-box",
  },
  textarea: {
    width: "100%",
    background: "#0D1622",
    border: "1px solid #1E2D42",
    borderRadius: 7,
    padding: "10px 12px",
    fontSize: 13,
    color: "#E8F2EE",
    outline: "none",
    boxSizing: "border-box",
    resize: "vertical",
    minHeight: 72,
    fontFamily: "inherit",
  },
  select: {
    width: "100%",
    background: "#0D1622",
    border: "1px solid #1E2D42",
    borderRadius: 7,
    padding: "10px 12px",
    fontSize: 13,
    color: "#E8F2EE",
    outline: "none",
    appearance: "none",
    cursor: "pointer",
  },
  chipRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: (active) => ({
    padding: "6px 14px",
    borderRadius: 6,
    fontSize: 12,
    fontWeight: 500,
    cursor: "pointer",
    border: `1px solid ${active ? "#00C896" : "#1E2D42"}`,
    background: active ? "rgba(0,200,150,0.12)" : "transparent",
    color: active ? "#00C896" : "#A0BEB6",
    transition: "all 0.15s",
    userSelect: "none",
  }),
  starRow: {
    display: "flex",
    gap: 8,
    alignItems: "center",
  },
  star: (active) => ({
    fontSize: 22,
    cursor: "pointer",
    color: active ? "#F7C940" : "#2D3A4F",
    transition: "color 0.1s",
    userSelect: "none",
  }),
  divider: {
    height: 1,
    background: "#1E2D42",
    margin: "20px 0",
  },
  editLink: {
    fontSize: 12,
    color: "#6C7EF0",
    cursor: "pointer",
    textDecoration: "underline",
    userSelect: "none",
  },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function labelKey(t, namespace, key) {
  return t?.race?.raceOutcome?.[key] ?? key;
}

function SelectField({ label, value, onChange, options, placeholder }) {
  return (
    <div style={S.row}>
      <div style={S.label}>{label}</div>
      <select style={S.select} value={value ?? ""} onChange={e => onChange(e.target.value || null)}>
        <option value="">{placeholder ?? "—"}</option>
        {options.map(o => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

function ChipField({ label, value, onChange, options }) {
  return (
    <div style={S.row}>
      <div style={S.label}>{label}</div>
      <div style={S.chipRow}>
        {options.map(o => (
          <div
            key={o.value}
            style={S.chip(value === o.value)}
            onClick={() => onChange(value === o.value ? null : o.value)}
          >{o.label}</div>
        ))}
      </div>
    </div>
  );
}

function TextInput({ label, value, onChange, placeholder }) {
  return (
    <div style={S.row}>
      <div style={S.label}>{label}</div>
      <input
        style={S.input}
        value={value ?? ""}
        onChange={e => onChange(e.target.value || null)}
        placeholder={placeholder ?? ""}
      />
    </div>
  );
}

function TextArea({ label, value, onChange, placeholder }) {
  return (
    <div style={S.row}>
      <div style={S.label}>{label}</div>
      <textarea
        style={S.textarea}
        value={value ?? ""}
        onChange={e => onChange(e.target.value || null)}
        placeholder={placeholder ?? ""}
      />
    </div>
  );
}

function StarRating({ label, value, onChange }) {
  return (
    <div style={S.row}>
      <div style={S.label}>{label}</div>
      <div style={S.starRow}>
        {[1, 2, 3, 4, 5].map(n => (
          <span
            key={n}
            style={S.star(value >= n)}
            onClick={() => onChange(value === n ? null : n)}
          >★</span>
        ))}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function RaceOutcomePanel({ race, uid, t, onSaved }) {
  const [form, setForm] = useState({});
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(true);

  const ro = t?.race?.raceOutcome ?? {};
  const status = race?.status;

  // Load existing outcome on mount
  useEffect(() => {
    if (!uid || !race?.id) return;
    getRaceOutcome(uid, race.id)
      .then(data => {
        if (data) {
          setForm(data);
          setEditing(false);
          setSaved(true);
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [uid, race?.id]);

  function set(key, val) {
    setForm(prev => ({ ...prev, [key]: val }));
    setSaved(false);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      await saveRaceOutcome(uid, race.id, { ...form, status });
      setSaved(true);
      setEditing(false);
      onSaved?.();
    } catch (e) {
      setError(e.message ?? "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) return null;

  // ── Title ──
  const titleKey = status === "completed" ? "completedTitle"
    : status === "dnf" ? "dnfTitle"
    : "dnsTitle";

  // ── Health options ──
  const healthOpts = HEALTH_OPTIONS.map(v => ({
    value: v,
    label: ro[`health${v.charAt(0).toUpperCase() + v.slice(1)}`] ?? v,
  }));

  // ── Fueling options ──
  const fuelingOpts = FUELING_OPTIONS.map(v => ({
    value: v,
    label: ro[`fueling${v.charAt(0).toUpperCase() + v.slice(1)}`] ?? v,
  }));

  // ── DNF root cause options ──
  const dnfCauseOpts = DNF_ROOT_CAUSES.map(v => {
    const camelKey = "dnfCause" + v.split("_").map(p => p.charAt(0).toUpperCase() + p.slice(1)).join("");
    return { value: v, label: ro[camelKey] ?? v };
  });

  // ── DNS reason options ──
  const dnsReasonOpts = DNS_REASONS.map(v => ({
    value: v,
    label: ro[`dnsReason${v.charAt(0).toUpperCase() + v.slice(1)}`] ?? v,
  }));

  return (
    <div style={S.root}>
      {/* Header */}
      <div style={S.header}>
        <div style={S.title}>{ro[titleKey]}</div>
        {saved && !editing && (
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={S.savedBadge}>{ro.savedBadge ?? "Saved"}</div>
            <span style={S.editLink} onClick={() => setEditing(true)}>
              {ro.editOutcome ?? "Edit"}
            </span>
          </div>
        )}
      </div>

      {error && <ErrorBanner message={error} />}

      {/* ── COMPLETED form ── */}
      {status === "completed" && editing && (
        <>
          <TextInput
            label={ro.officialFinishTime}
            value={form.officialFinishTime}
            onChange={v => set("officialFinishTime", v)}
            placeholder={ro.officialFinishTimePlaceholder}
          />
          <ChipField
            label={ro.healthStatus}
            value={form.healthStatus}
            onChange={v => set("healthStatus", v)}
            options={healthOpts}
          />
          <ChipField
            label={ro.fuelingAssessment}
            value={form.fuelingAssessment}
            onChange={v => set("fuelingAssessment", v)}
            options={fuelingOpts}
          />
          <TextArea
            label={ro.injuryNotes}
            value={form.injuryNotes}
            onChange={v => set("injuryNotes", v)}
            placeholder={ro.injuryNotesPlaceholder}
          />
          <TextArea
            label={ro.additionalNotes}
            value={form.notes}
            onChange={v => set("notes", v)}
            placeholder={ro.notesPlaceholder}
          />
          <StarRating
            label={ro.rating}
            value={form.rating}
            onChange={v => set("rating", v)}
          />
        </>
      )}

      {/* ── DNF form ── */}
      {status === "dnf" && editing && (
        <>
          <TextInput
            label={ro.dnfKm}
            value={form.dnfKm != null ? String(form.dnfKm) : null}
            onChange={v => set("dnfKm", v ? parseFloat(v) : null)}
            placeholder={ro.dnfKmPlaceholder}
          />
          <SelectField
            label={ro.dnfRootCause}
            value={form.dnfRootCause}
            onChange={v => set("dnfRootCause", v)}
            options={dnfCauseOpts}
            placeholder="—"
          />
          <TextArea
            label={ro.dnfNotes}
            value={form.dnfNotes}
            onChange={v => set("dnfNotes", v)}
            placeholder={ro.notesPlaceholder}
          />
        </>
      )}

      {/* ── DNS form ── */}
      {status === "dns" && editing && (
        <>
          <SelectField
            label={ro.dnsReason}
            value={form.dnsReason}
            onChange={v => set("dnsReason", v)}
            options={dnsReasonOpts}
            placeholder="—"
          />
          <TextArea
            label={ro.dnsNotes}
            value={form.dnsNotes}
            onChange={v => set("dnsNotes", v)}
            placeholder={ro.notesPlaceholder}
          />
        </>
      )}

      {/* ── Saved read-only summary ── */}
      {!editing && saved && (
        <div style={{ color: "#A0BEB6", fontSize: 13, lineHeight: 1.7 }}>
          {status === "completed" && (
            <>
              {form.officialFinishTime && <div>⏱ {form.officialFinishTime}</div>}
              {form.healthStatus && <div>💪 {healthOpts.find(o => o.value === form.healthStatus)?.label}</div>}
              {form.fuelingAssessment && <div>🍌 {fuelingOpts.find(o => o.value === form.fuelingAssessment)?.label}</div>}
              {form.rating && <div>{"★".repeat(form.rating)}{"☆".repeat(5 - form.rating)}</div>}
              {form.notes && <div style={{ marginTop: 6, color: "#7FA898", fontStyle: "italic" }}>{form.notes}</div>}
            </>
          )}
          {status === "dnf" && (
            <>
              {form.dnfKm != null && <div>📍 km {form.dnfKm}</div>}
              {form.dnfRootCause && <div>⚡ {dnfCauseOpts.find(o => o.value === form.dnfRootCause)?.label}</div>}
              {form.dnfNotes && <div style={{ marginTop: 6, color: "#7FA898", fontStyle: "italic" }}>{form.dnfNotes}</div>}
            </>
          )}
          {status === "dns" && (
            <>
              {form.dnsReason && <div>📋 {dnsReasonOpts.find(o => o.value === form.dnsReason)?.label}</div>}
              {form.dnsNotes && <div style={{ marginTop: 6, color: "#7FA898", fontStyle: "italic" }}>{form.dnsNotes}</div>}
            </>
          )}
        </div>
      )}

      {/* ── Save button ── */}
      {editing && (
        <div style={{ marginTop: 20 }}>
          <SaveButton
            onSave={handleSave}
            saving={saving}
            saved={saved}
            label={ro.saveOutcome}
            savedLabel={ro.saved}
          />
        </div>
      )}
    </div>
  );
}
