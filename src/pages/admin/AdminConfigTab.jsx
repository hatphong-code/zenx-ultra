// src/pages/admin/AdminConfigTab.jsx
// ZenX Ultra — Config System MVP
// Design: Topo Atlas dark — tokens from adminTokens.js
// Phase D3: General + Milestones tabs (live)
// Phase D4: Permissions + DataLog (locked)
// Phase D5: Registry + Import Profiles (locked)

import { useState, useEffect, useCallback } from "react";
import {
  ADMIN_COLORS, ADMIN_S, ADMIN_TYPE, ADMIN_RADIUS,
} from "./adminTokens";
import {
  loadAllAdminConfig, rebuildDashboardAggregatesAdmin, saveAdminConfig, seedAdminConfig,
} from "../../lib/db/adminSummaryDb";
import { db } from "../../firebase";
import { getUsers, setUserRole } from "../../lib/db/adminDb";

const clone = (value) => JSON.parse(JSON.stringify(value));

const PERMISSION_AREAS = ["dashboard", "races", "gear", "users", "import", "seed", "config", "activity"];
const PERMISSION_LEVELS = ["none", "read", "write"];
const DEFAULT_PERMISSIONS_CONFIG = {
  roles: {
    admin: {
      label: "Admin",
      description: "Full system access",
      permissions: { all: true },
    },
    race_data: {
      label: "Race Data",
      description: "Manage race registry, imports, and data quality",
      permissions: {
        dashboard: "read", races: "write", gear: "read", users: "read",
        import: "write", seed: "read", config: "read", activity: "write",
      },
    },
    marketing: {
      label: "Marketing",
      description: "Manage gear and affiliate surfaces",
      permissions: {
        dashboard: "read", races: "read", gear: "write", users: "read",
        import: "none", seed: "none", config: "read", activity: "read",
      },
    },
    partner_rel: {
      label: "Partner Relations",
      description: "Read registry and add partner notes",
      permissions: {
        dashboard: "read", races: "read", gear: "read", users: "none",
        import: "none", seed: "none", config: "read", activity: "read",
      },
    },
    viewer: {
      label: "Viewer",
      description: "Read-only admin access",
      permissions: {
        dashboard: "read", races: "read", gear: "read", users: "none",
        import: "none", seed: "none", config: "read", activity: "read",
      },
    },
  },
  staff: {},
};

function normalizePermissionsConfig(config = {}) {
  const roles = { ...DEFAULT_PERMISSIONS_CONFIG.roles, ...(config?.roles ?? {}) };
  Object.keys(roles).forEach(roleId => {
    roles[roleId] = {
      label: roles[roleId].label ?? roleId,
      description: roles[roleId].description ?? "",
      permissions: roleId === "admin"
        ? { all: true }
        : { ...(DEFAULT_PERMISSIONS_CONFIG.roles[roleId]?.permissions ?? {}), ...(roles[roleId].permissions ?? {}) },
    };
  });
  return {
    roles,
    staff: { ...(config?.staff ?? {}) },
  };
}


// ── Shared sub-components ─────────────────────────────────────────────────────

function FieldLabel({ children }) {
  return <div style={{ ...ADMIN_TYPE.label, marginBottom: 6 }}>{children}</div>;
}

function ConfigInput({ label, value, onChange, type = "text", hint, error }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <FieldLabel>{label}</FieldLabel>
      <input
        type={type}
        value={value ?? ""}
        onChange={e => onChange(type === "number" ? Number(e.target.value) : e.target.value)}
        style={{
          ...ADMIN_S.input,
          marginBottom: 0,
          borderColor: error ? ADMIN_COLORS.accentRed : ADMIN_COLORS.surfaceBorder,
        }}
      />
      {error && <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.accentRed, marginTop: 4 }}>{error}</div>}
      {hint && <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

function ConfigToggle({ label, value, onChange, hint }) {
  return (
    <div style={{ ...ADMIN_S.rowBetween, marginBottom: 12 }}>
      <div>
        <div style={{ ...ADMIN_TYPE.md, color: ADMIN_COLORS.textPrimary }}>{label}</div>
        {hint && <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginTop: 2 }}>{hint}</div>}
      </div>
      <button
        onClick={() => onChange(!value)}
        style={{
          width: 40, height: 22, borderRadius: ADMIN_RADIUS.pill,
          border: "none", flexShrink: 0, cursor: "pointer",
          background: value ? ADMIN_COLORS.accentBlue : ADMIN_COLORS.surfaceBorder,
          position: "relative", transition: "background 0.2s",
        }}
      >
        <span style={{
          position: "absolute", top: 3,
          left: value ? 20 : 3,
          width: 16, height: 16, borderRadius: "50%", background: "#fff",
          transition: "left 0.2s",
        }} />
      </button>
    </div>
  );
}

function SaveBar({ onSave, onReset, saving, saved, dirty, error, disabled }) {
  return (
    <div style={{
      ...ADMIN_S.rowBetween,
      justifyContent: "flex-end",
      marginTop: 20, paddingTop: 14,
      borderTop: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    }}>
      {error && <span style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.accentRed, marginRight: "auto" }}>{error}</span>}
      {!error && dirty && !saving && <span style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.accentAmber, marginRight: "auto" }}>Unsaved changes</span>}
      {dirty && (
        <button
          onClick={onReset}
          disabled={saving}
          style={{
            ...ADMIN_S.btn,
            ...ADMIN_S.btnGhost,
            opacity: saving ? 0.6 : 1,
            cursor: saving ? "not-allowed" : "pointer",
          }}
        >
          Reset
        </button>
      )}
      {saved && !saving && <span style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.accentBlue }}>✓ Saved</span>}
      <button
        onClick={onSave}
        disabled={saving || disabled || !dirty}
        style={{
          ...ADMIN_S.btn,
          ...ADMIN_S.btnPrimary,
          opacity: saving || disabled || !dirty ? 0.55 : 1,
          cursor: saving || disabled || !dirty ? "not-allowed" : "pointer",
        }}
      >
        {saving ? "Saving…" : "Save Changes"}
      </button>
    </div>
  );
}

// ── General tab ───────────────────────────────────────────────────────────────
const DEFAULT_SYSTEM_CONFIG = {
  defaultLanguage: "vi",
  conflictThresholds: {
    distanceKm: 0.02,
    elevationGain: 0.05,
  },
  affiliateTracking: true,
  maintenanceMode: false,
};

function normalizeSystemConfig(config = {}) {
  return {
    ...DEFAULT_SYSTEM_CONFIG,
    ...(config ?? {}),
    conflictThresholds: {
      ...DEFAULT_SYSTEM_CONFIG.conflictThresholds,
      ...(config?.conflictThresholds ?? {}),
    },
  };
}

function validateSystemConfig(form) {
  const errors = {};
  if (!["vi", "en"].includes(form.defaultLanguage)) {
    errors.defaultLanguage = "Default language must be vi or en.";
  }
  const distancePct = (form.conflictThresholds?.distanceKm ?? 0) * 100;
  const elevationPct = (form.conflictThresholds?.elevationGain ?? 0) * 100;
  if (!Number.isFinite(distancePct) || distancePct <= 0 || distancePct > 50) {
    errors.distanceKm = "Distance threshold must be between 0.1% and 50%.";
  }
  if (!Number.isFinite(elevationPct) || elevationPct <= 0 || elevationPct > 50) {
    errors.elevationGain = "Elevation threshold must be between 0.1% and 50%.";
  }
  return errors;
}

function GeneralTab({ config, onSave, onDirtyChange }) {
  const [form,   setForm]   = useState(null);
  const [base,   setBase]   = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved,  setSaved]  = useState(false);
  const [error,  setError]  = useState(null);

  useEffect(() => {
    const next = normalizeSystemConfig(config);
    setBase(clone(next));
    setForm(clone(next));
    setSaved(false);
    setError(null);
  }, [config]);

  const dirty = !!form && !!base && JSON.stringify(form) !== JSON.stringify(base);
  const validation = form ? validateSystemConfig(form) : {};
  const hasValidationError = Object.keys(validation).length > 0;

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const set = (path, value) => {
    setForm(prev => {
      const copy  = JSON.parse(JSON.stringify(prev));
      const parts = path.split(".");
      let cur = copy;
      for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
      cur[parts[parts.length - 1]] = value;
      return copy;
    });
    setSaved(false);
  };

  const handleSave = async () => {
    if (hasValidationError) {
      setError("Fix validation errors before saving.");
      return;
    }
    setSaving(true); setError(null);
    try {
      await onSave("system", form, false);
      setBase(clone(form));
      setSaved(true);
      onDirtyChange?.(false);
    }
    catch (e) { setError(e.message); }
    setSaving(false);
  };

  const handleReset = () => {
    setForm(clone(base));
    setSaved(false);
    setError(null);
    onDirtyChange?.(false);
  };

  if (!form) return <div style={{ ...ADMIN_TYPE.base, color: ADMIN_COLORS.textSubtle, padding: 20 }}>Loading config…</div>;

  return (
    <div style={{ maxWidth: 520 }}>

      {/* Language */}
      <div style={{ marginBottom: 20 }}>
        <FieldLabel>Section — Language</FieldLabel>
        <div style={{ ...ADMIN_S.cardInset }}>
          <FieldLabel>Default Language</FieldLabel>
          <div style={{ display: "flex", gap: 8 }}>
            {["vi", "en"].map(lang => (
              <button
                key={lang}
                onClick={() => set("defaultLanguage", lang)}
                style={{
                  ...ADMIN_S.btn,
                  background: form.defaultLanguage === lang ? ADMIN_COLORS.accentBlueBg : "transparent",
                  color:      form.defaultLanguage === lang ? ADMIN_COLORS.accentBlue   : ADMIN_COLORS.textSecondary,
                  border:     `1px solid ${form.defaultLanguage === lang ? ADMIN_COLORS.accentBlueBorder : ADMIN_COLORS.surfaceBorder}`,
                }}
              >
                {lang.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Conflict thresholds */}
      <div style={{ marginBottom: 20 }}>
        <FieldLabel>Section — Conflict Detection Thresholds</FieldLabel>
        <div style={{ ...ADMIN_S.cardInset }}>
          <ConfigInput
            label="Distance Conflict Threshold (%)"
            type="number"
            value={((form.conflictThresholds?.distanceKm ?? 0.02) * 100).toFixed(1)}
            onChange={v => set("conflictThresholds.distanceKm", Number(v) / 100)}
            error={validation.distanceKm}
            hint="Default: 2% — distance values within this delta are flagged as conflict"
          />
          <ConfigInput
            label="Elevation Conflict Threshold (%)"
            type="number"
            value={((form.conflictThresholds?.elevationGain ?? 0.05) * 100).toFixed(1)}
            onChange={v => set("conflictThresholds.elevationGain", Number(v) / 100)}
            error={validation.elevationGain}
            hint="Default: 5% — elevation values within this delta are flagged as conflict"
          />
        </div>
      </div>

      {/* Features */}
      <div style={{ marginBottom: 20 }}>
        <FieldLabel>Section — Features</FieldLabel>
        <div style={{ ...ADMIN_S.cardInset }}>
          <ConfigToggle
            label="Affiliate Tracking"
            value={form.affiliateTracking ?? false}
            onChange={v => set("affiliateTracking", v)}
            hint="Enable UTM param tracking on gear affiliate links"
          />
          <ConfigToggle
            label="Maintenance Mode"
            value={form.maintenanceMode ?? false}
            onChange={v => set("maintenanceMode", v)}
            hint="Show maintenance banner to non-admin users"
          />
        </div>
      </div>

      <SaveBar
        onSave={handleSave}
        onReset={handleReset}
        saving={saving}
        saved={saved}
        dirty={dirty}
        error={error}
        disabled={hasValidationError}
      />
    </div>
  );
}

// ── Milestones tab ────────────────────────────────────────────────────────────
const PHASE_OPTIONS    = ["race_book", "gpx_track", "gpx_complete", "conflicts_resolved", "gear_confirmed"];
const PRIORITY_OPTIONS = ["low", "medium", "high", "critical"];
const DEFAULT_MILESTONE_TEMPLATES = {
  utmb_world_series: [
    { phase: "race_book", daysBeforeRace: 60, priority: "high" },
    { phase: "gpx_track", daysBeforeRace: 30, priority: "high" },
    { phase: "gpx_complete", daysBeforeRace: 14, priority: "medium" },
    { phase: "conflicts_resolved", daysBeforeRace: 7, priority: "critical" },
    { phase: "gear_confirmed", daysBeforeRace: 3, priority: "high" },
  ],
  vts_topas: [
    { phase: "race_book", daysBeforeRace: 45, priority: "high" },
    { phase: "gpx_track", daysBeforeRace: 21, priority: "medium" },
  ],
  default: [
    { phase: "race_book", daysBeforeRace: 30, priority: "medium" },
    { phase: "gpx_track", daysBeforeRace: 14, priority: "medium" },
  ],
};

function normalizeMilestoneTemplates(config = {}) {
  const templates = config?.templates ?? DEFAULT_MILESTONE_TEMPLATES;
  return clone(templates);
}

function validateMilestoneTemplates(templates) {
  const errors = [];
  if (!templates?.default?.length) {
    errors.push("Default template must contain at least one milestone.");
  }
  Object.entries(templates ?? {}).forEach(([seriesId, milestones]) => {
    if (!/^[a-z0-9_]+$/.test(seriesId)) {
      errors.push(`${seriesId}: series id must use lowercase letters, numbers, and underscores.`);
    }
    if (!Array.isArray(milestones) || milestones.length === 0) {
      errors.push(`${seriesId}: must contain at least one milestone.`);
      return;
    }
    const seen = new Set();
    milestones.forEach((m, idx) => {
      const phase = m.phase ?? m.type;
      if (!PHASE_OPTIONS.includes(phase)) {
        errors.push(`${seriesId} #${idx + 1}: invalid phase.`);
      }
      if (!Number.isFinite(Number(m.daysBeforeRace)) || Number(m.daysBeforeRace) < 0 || Number(m.daysBeforeRace) > 365) {
        errors.push(`${seriesId} #${idx + 1}: days before race must be 0-365.`);
      }
      if (!PRIORITY_OPTIONS.includes(m.priority)) {
        errors.push(`${seriesId} #${idx + 1}: invalid priority.`);
      }
      if (seen.has(phase)) {
        errors.push(`${seriesId}: duplicate milestone phase "${phase}".`);
      }
      seen.add(phase);
    });
  });
  return errors;
}

const PRIORITY_COLOR = {
  low:      ADMIN_COLORS.textSubtle,
  medium:   ADMIN_COLORS.textSecondary,
  high:     ADMIN_COLORS.accentAmber,
  critical: ADMIN_COLORS.accentRed,
};

function MilestoneRow({ milestone, onChange, onDelete }) {
  return (
    <div style={{
      display: "grid", gridTemplateColumns: "1fr 90px 90px 28px",
      gap: 8, alignItems: "center",
      padding: "7px 0",
      borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    }}>
      <select
        value={milestone.phase ?? milestone.type ?? ""}
        onChange={e => onChange({ ...milestone, phase: e.target.value, type: e.target.value })}
        style={{ ...ADMIN_S.input, marginBottom: 0, padding: "5px 8px", fontSize: 12, fontFamily: ADMIN_TYPE.fontMono }}
      >
        {PHASE_OPTIONS.map(p => <option key={p} value={p}>{p}</option>)}
      </select>

      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <span style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle }}>T-</span>
        <input
          type="number"
          value={milestone.daysBeforeRace ?? 30}
          onChange={e => onChange({ ...milestone, daysBeforeRace: Number(e.target.value) })}
          style={{ ...ADMIN_S.input, marginBottom: 0, padding: "5px 6px", fontSize: 12, textAlign: "center", width: "100%", fontFamily: ADMIN_TYPE.fontMono }}
        />
        <span style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle }}>d</span>
      </div>

      <select
        value={milestone.priority ?? "medium"}
        onChange={e => onChange({ ...milestone, priority: e.target.value })}
        style={{
          ...ADMIN_S.input, marginBottom: 0, padding: "5px 6px", fontSize: 11,
          color: PRIORITY_COLOR[milestone.priority ?? "medium"] ?? ADMIN_COLORS.textPrimary,
        }}
      >
        {PRIORITY_OPTIONS.map(p => <option key={p} value={p}>{p}</option>)}
      </select>

      <button
        onClick={onDelete}
        style={{ ...ADMIN_S.btn, ...ADMIN_S.btnGhost, padding: "4px 6px", fontSize: 13 }}
      >
        ✕
      </button>
    </div>
  );
}

const SERIES_NAMES = {
  utmb_world_series: "UTMB World Series",
  vts_topas:         "VTS Topas",
  default:           "Default (all series)",
};

function SeriesBlock({ seriesId, milestones, onChange, onDelete }) {
  return (
    <div style={{ ...ADMIN_S.cardInset, marginBottom: 12 }}>
      <div style={{ ...ADMIN_S.rowBetween, marginBottom: 10 }}>
        <div style={{ ...ADMIN_TYPE.md, fontWeight: 700, fontFamily: ADMIN_TYPE.fontDisplay }}>
          {SERIES_NAMES[seriesId] ?? seriesId}
          {seriesId === "default" && (
            <span style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginLeft: 6, fontWeight: 400 }}>
              (fallback)
            </span>
          )}
        </div>
        {seriesId !== "default" && (
          <button onClick={onDelete} style={{ ...ADMIN_S.btn, ...ADMIN_S.btnGhost, fontSize: 11 }}>
            Remove
          </button>
        )}
      </div>

      {/* Column headers */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 90px 90px 28px", gap: 8, marginBottom: 4 }}>
        {["Phase / Checkpoint", "Days Before", "Priority", ""].map((h, i) => (
          <div key={i} style={{ ...ADMIN_TYPE.label }}>{h}</div>
        ))}
      </div>

      {milestones.map((m, idx) => (
        <MilestoneRow
          key={idx}
          milestone={m}
          onChange={updated => {
            const copy = [...milestones]; copy[idx] = updated; onChange(copy);
          }}
          onDelete={() => onChange(milestones.filter((_, i) => i !== idx))}
        />
      ))}

      <button
        onClick={() => onChange([...milestones, { phase: "race_book", daysBeforeRace: 30, priority: "medium" }])}
        style={{
          marginTop: 10, width: "100%",
          ...ADMIN_S.btn, ...ADMIN_S.btnSecondary,
          border: `1px dashed ${ADMIN_COLORS.surfaceBorder}`,
          fontSize: 11,
        }}
      >
        + Add milestone
      </button>
    </div>
  );
}

function MilestonesTab({ config, onSave, onDirtyChange }) {
  const [templates, setTemplates] = useState(null);
  const [base,      setBase]      = useState(null);
  const [saving,    setSaving]    = useState(false);
  const [saved,     setSaved]     = useState(false);
  const [error,     setError]     = useState(null);
  const [newId,     setNewId]     = useState("");

  useEffect(() => {
    const next = normalizeMilestoneTemplates(config);
    setBase(clone(next));
    setTemplates(clone(next));
    setSaved(false);
    setError(null);
  }, [config]);

  const dirty = !!templates && !!base && JSON.stringify(templates) !== JSON.stringify(base);
  const validation = templates ? validateMilestoneTemplates(templates) : [];
  const hasValidationError = validation.length > 0;

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const handleSave = async () => {
    if (hasValidationError) {
      setError(validation[0]);
      return;
    }
    setSaving(true); setError(null);
    try {
      await onSave("milestones", { templates }, false);
      setBase(clone(templates));
      setSaved(true);
      onDirtyChange?.(false);
    }
    catch (e) { setError(e.message); }
    setSaving(false);
  };

  const handleReset = () => {
    setTemplates(clone(base));
    setNewId("");
    setSaved(false);
    setError(null);
    onDirtyChange?.(false);
  };

  const addSeries = () => {
    const id = newId.trim().toLowerCase().replace(/\s+/g, "_");
    if (!/^[a-z0-9_]+$/.test(id)) {
      setError("Series id must use lowercase letters, numbers, and underscores.");
      return;
    }
    if (templates[id]) {
      setError("Series id already exists.");
      return;
    }
    setTemplates(prev => ({ ...prev, [id]: [{ phase: "race_book", daysBeforeRace: 30, priority: "medium" }] }));
    setNewId(""); setSaved(false); setError(null);
  };

  if (!templates) return <div style={{ ...ADMIN_TYPE.base, color: ADMIN_COLORS.textSubtle, padding: 20 }}>Loading config…</div>;

  const seriesOrder = Object.keys(templates).filter(k => k !== "default").concat("default").filter(k => templates[k]);

  return (
    <div style={{ maxWidth: 560 }}>
      <div style={{ ...ADMIN_TYPE.base, color: ADMIN_COLORS.textMuted, marginBottom: 18, lineHeight: 1.6 }}>
        Configure milestone deadlines per race series. Dashboard uses these to compute{" "}
        <span style={{ color: ADMIN_COLORS.accentAmber }}>upcoming alerts</span> and{" "}
        <span style={{ color: ADMIN_COLORS.textSecondary }}>next milestone</span> per race.
      </div>
      {validation.length > 0 && (
        <div style={{
          ...ADMIN_TYPE.sm,
          color: ADMIN_COLORS.accentRed,
          background: ADMIN_COLORS.accentRedBg,
          border: `1px solid ${ADMIN_COLORS.accentRedBorder}`,
          borderRadius: ADMIN_RADIUS.md,
          padding: "8px 10px",
          marginBottom: 12,
        }}>
          {validation[0]}
        </div>
      )}

      {seriesOrder.map(sid => (
        <SeriesBlock
          key={sid}
          seriesId={sid}
          milestones={templates[sid] ?? []}
          onChange={updated => { setTemplates(prev => ({ ...prev, [sid]: updated })); setSaved(false); }}
          onDelete={() => { const c = { ...templates }; delete c[sid]; setTemplates(c); setSaved(false); }}
        />
      ))}

      {/* Add series */}
      <div style={{
        display: "flex", gap: 8, alignItems: "center",
        padding: "10px 12px", marginBottom: 6,
        background: ADMIN_COLORS.surfaceSunken,
        border: `1px dashed ${ADMIN_COLORS.surfaceBorder}`,
        borderRadius: ADMIN_RADIUS.lg,
      }}>
        <input
          value={newId}
          onChange={e => setNewId(e.target.value)}
          onKeyDown={e => e.key === "Enter" && addSeries()}
          placeholder="series_id  (e.g. vmm_series)"
          style={{
            flex: 1, background: "transparent", border: "none", outline: "none",
            ...ADMIN_TYPE.code, color: ADMIN_COLORS.textPrimary,
          }}
        />
        <button onClick={addSeries} style={{ ...ADMIN_S.btn, ...ADMIN_S.btnSecondary }}>
          Add Series
        </button>
      </div>
      <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginBottom: 20 }}>
        ID must match <span style={{ fontFamily: ADMIN_TYPE.fontMono }}>seriesId</span> field in raceEvents docs
      </div>

      <SaveBar
        onSave={handleSave}
        onReset={handleReset}
        saving={saving}
        saved={saved}
        dirty={dirty}
        error={error}
        disabled={hasValidationError}
      />
    </div>
  );
}

// ── Locked tab ────────────────────────────────────────────────────────────────
// ── Dashboard Widgets tab ────────────────────────────────────────────────────
const WIDGET_REGISTRY = [
  { id: "statCards",       label: "Stat Cards",        desc: "Total races, issues, conflicts, GPX coverage",    dataReady: true  },
  { id: "pipelineBar",     label: "Data Pipeline Bar",  desc: "Phase distribution — Announced → GPX Complete",   dataReady: true  },
  { id: "missingData",     label: "Missing Data",       desc: "Field-level breakdown of incomplete races",        dataReady: true  },
  { id: "milestoneAlerts", label: "Milestone Alerts",   desc: "Upcoming & overdue data deadlines per race",       dataReady: true  },
  { id: "activityStream",  label: "Activity Stream",    desc: "Recent DataLog entries across all races",          dataReady: true  },
  { id: "contributors",    label: "Contributors",       desc: "Top editors derived from Activity Stream",         dataReady: true  },
  { id: "geography",       label: "Geography",          desc: "Country breakdown from race registry",             dataReady: true  },
  { id: "userStats",       label: "User Stats",         desc: "Registered users count and recent activity",       dataReady: true  },
  { id: "gearRegistry",    label: "Gear Registry",      desc: "Gear items by category, products, affiliate %",    dataReady: true  },
  { id: "raceCalendar",    label: "Race Calendar",      desc: "Timeline by month — uses aggregated race dates",   dataReady: true  },
  { id: "affiliateStats",  label: "Affiliate Stats",    desc: "Click & conversion tracking — Phase D4+",          dataReady: false },
];

const DEFAULT_WIDGETS = {
  statCards: true, pipelineBar: true, missingData: true,
  milestoneAlerts: true, activityStream: true,
  contributors: false, geography: false,
  userStats: false, gearRegistry: false,
  raceCalendar: false, affiliateStats: false,
};

function normalizeDashboardWidgetConfig(widgets = {}) {
  return { ...DEFAULT_WIDGETS, ...widgets };
}

function DashboardWidgetsTab({ config, onSave, onDirtyChange }) {
  const saved_cfg = config?.widgets || {};
  const [form,   setForm]   = useState(normalizeDashboardWidgetConfig(saved_cfg));
  const [base,   setBase]   = useState(normalizeDashboardWidgetConfig(saved_cfg));
  const [saving, setSaving] = useState(false);
  const [saved,  setSaved]  = useState(false);
  const [error,  setError]  = useState(null);
  const [rebuilding, setRebuilding] = useState(false);
  const [rebuilt, setRebuilt] = useState(null);

  useEffect(() => {
    const next = normalizeDashboardWidgetConfig(config?.widgets || {});
    setBase(next);
    setForm(next);
    setSaved(false);
    setError(null);
  }, [config]);

  const dirty = JSON.stringify(form) !== JSON.stringify(base);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const toggle = (id) => {
    const widget = WIDGET_REGISTRY.find(w => w.id === id);
    if (widget && !widget.dataReady) return;
    setForm(prev => ({ ...prev, [id]: !prev[id] }));
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true); setError(null);
    try {
      await onSave("dashboardWidgets", { widgets: normalizeDashboardWidgetConfig(form) }, false);
      setBase(normalizeDashboardWidgetConfig(form));
      setSaved(true);
      onDirtyChange?.(false);
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const handleReset = () => {
    setForm({ ...base });
    setSaved(false);
    setError(null);
    setRebuilt(null);
    onDirtyChange?.(false);
  };

  const ready   = WIDGET_REGISTRY.filter(w =>  w.dataReady);
  const planned = WIDGET_REGISTRY.filter(w => !w.dataReady);

  const handleRebuild = async () => {
    setRebuilding(true);
    setError(null);
    setRebuilt(null);
    try {
      const result = await rebuildDashboardAggregatesAdmin();
      setRebuilt(result);
    } catch (e) {
      setError(e.message);
    }
    setRebuilding(false);
  };

  return (
    <div style={{ maxWidth: 560 }}>
      <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSubtle, marginBottom: 20, lineHeight: 1.6 }}>
        Toggle widgets on or off depending on data availability.
        Widgets marked <span style={{ color: ADMIN_COLORS.textSubtle, fontFamily: ADMIN_TYPE.fontMono }}>NOT READY</span> will
        be hidden in the dashboard until enabled.
      </div>

      <div style={{ ...ADMIN_S.cardInset, marginBottom: 20 }}>
        <div style={{ ...ADMIN_TYPE.md, color: ADMIN_COLORS.textSecondary, marginBottom: 4 }}>Aggregate Data</div>
        <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginBottom: 10 }}>
          Rebuilds adminSummary/dashboardState for User Stats and Gear Registry without scanning raw collections in Dashboard.
        </div>
        <button
          onClick={handleRebuild}
          disabled={rebuilding}
          style={{
            ...ADMIN_S.btn,
            ...ADMIN_S.btnSecondary,
            opacity: rebuilding ? 0.6 : 1,
            cursor: rebuilding ? "wait" : "pointer",
          }}
        >
          {rebuilding ? "Rebuilding..." : "Rebuild Aggregates"}
        </button>
        {rebuilt?.ok && (
          <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.accentBlue, marginTop: 8 }}>
            Rebuilt: {rebuilt.userStats?.total ?? 0} users · {rebuilt.gearRegistry?.total ?? 0} gear items
          </div>
        )}
      </div>

      {/* Ready widgets */}
      <div style={{ marginBottom: 20 }}>
        <FieldLabel>Available Now</FieldLabel>
        <div style={{ ...ADMIN_S.cardInset }}>
          {ready.map(w => (
            <ConfigToggle
              key={w.id}
              label={w.label}
              value={form[w.id] ?? true}
              onChange={() => toggle(w.id)}
              hint={w.desc}
            />
          ))}
        </div>
      </div>

      {/* Planned widgets */}
      <div style={{ marginBottom: 20 }}>
        <FieldLabel>Planned — Enable When Ready</FieldLabel>
        <div style={{ ...ADMIN_S.cardInset }}>
          {planned.map(w => (
            <div key={w.id} style={{ ...ADMIN_TYPE.base, marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <div style={{ ...ADMIN_TYPE.md, color: ADMIN_COLORS.textSecondary }}>{w.label}</div>
                  <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginTop: 2 }}>{w.desc}</div>
                </div>
                <button
                  onClick={() => toggle(w.id)}
                  disabled={!w.dataReady}
                  style={{
                    width: 40, height: 22, borderRadius: ADMIN_RADIUS.pill,
                    border: "none", flexShrink: 0, cursor: w.dataReady ? "pointer" : "not-allowed",
                    background: form[w.id] ? ADMIN_COLORS.accentBlue : ADMIN_COLORS.surfaceBorder,
                    opacity: w.dataReady ? 1 : 0.5,
                    position: "relative", transition: "background 0.2s",
                  }}
                >
                  <span style={{
                    position: "absolute", top: 3,
                    left: form[w.id] ? 20 : 3,
                    width: 16, height: 16, borderRadius: "50%", background: "#fff",
                    transition: "left 0.2s",
                  }} />
                </button>
              </div>
              {!w.dataReady && !form[w.id] && (
                <div style={{
                  display: "inline-block", marginTop: 4,
                  fontSize: 9, letterSpacing: "0.1em", textTransform: "uppercase",
                  color: ADMIN_COLORS.textSubtle,
                  background: ADMIN_COLORS.surfaceSunken,
                  padding: "1px 6px", borderRadius: ADMIN_RADIUS.sm,
                  fontFamily: ADMIN_TYPE.fontMono,
                }}>
                  data not ready
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <SaveBar
        onSave={handleSave}
        onReset={handleReset}
        saving={saving}
        saved={saved}
        dirty={dirty}
        error={error}
        disabled={false}
      />
    </div>
  );
}

function LockedTab({ label, phase }) {
  return (
    <div style={{ ...ADMIN_S.emptyState, padding: "60px 40px" }}>
      <div style={{ fontSize: 28, marginBottom: 12 }}>🔒</div>
      <div style={{ ...ADMIN_TYPE.lg, fontWeight: 600, color: ADMIN_COLORS.textSecondary, marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSubtle }}>
        Planned for Phase {phase}
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
function PermissionsTab({ config, onSave, onDirtyChange }) {
  const [form, setForm] = useState(() => normalizePermissionsConfig(config));
  const [base, setBase] = useState(() => normalizePermissionsConfig(config));
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const next = normalizePermissionsConfig(config);
    setBase(clone(next));
    setForm(clone(next));
    setSaved(false);
    setError(null);
  }, [config]);

  useEffect(() => {
    let cancelled = false;
    setLoadingUsers(true);
    getUsers(db)
      .then(list => {
        if (cancelled) return;
        setUsers(list.sort((a, b) => (a.email || "").localeCompare(b.email || "")));
      })
      .catch(e => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoadingUsers(false));
    return () => { cancelled = true; };
  }, []);

  const dirty = JSON.stringify(form) !== JSON.stringify(base);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const roleIds = Object.keys(form.roles);
  const staffUsers = users.filter(u => u.role && u.role !== "user");

  const updateRolePermission = (roleId, area, level) => {
    setForm(prev => ({
      ...prev,
      roles: {
        ...prev.roles,
        [roleId]: {
          ...prev.roles[roleId],
          permissions: {
            ...prev.roles[roleId].permissions,
            [area]: level,
          },
        },
      },
    }));
    setSaved(false);
  };

  const assignRole = async (user, roleId) => {
    setError(null);
    try {
      await setUserRole(db, user.id, roleId);
      const nextStaff = { ...form.staff };
      if (roleId === "user") {
        delete nextStaff[user.id];
      } else {
        nextStaff[user.id] = {
          role: roleId,
          email: user.email ?? null,
          displayName: user.displayName ?? null,
          updatedAt: new Date().toISOString(),
        };
      }
      setForm(prev => ({ ...prev, staff: nextStaff }));
      setUsers(prev => prev.map(u => (u.id === user.id ? { ...u, role: roleId } : u)));
      setSaved(false);
    } catch (e) {
      setError(e.message);
    }
  };

  const handleSave = async () => {
    setSaving(true); setError(null);
    try {
      await onSave("permissions", form, false);
      setBase(clone(form));
      setSaved(true);
      onDirtyChange?.(false);
    } catch (e) {
      setError(e.message);
    }
    setSaving(false);
  };

  const handleReset = () => {
    setForm(clone(base));
    setSaved(false);
    setError(null);
    onDirtyChange?.(false);
  };

  return (
    <div style={{ maxWidth: 900 }}>
      <div style={{ ...ADMIN_TYPE.base, color: ADMIN_COLORS.textMuted, marginBottom: 18, lineHeight: 1.6 }}>
        Configure role permissions and assign staff roles. Admin remains the only superuser role.
      </div>

      <FieldLabel>Role Schema</FieldLabel>
      <div style={{ ...ADMIN_S.cardInset, marginBottom: 20, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720 }}>
          <thead>
            <tr>
              <th style={permissionTh}>Role</th>
              {PERMISSION_AREAS.map(area => <th key={area} style={permissionTh}>{area}</th>)}
            </tr>
          </thead>
          <tbody>
            {roleIds.map(roleId => {
              const role = form.roles[roleId];
              const isAdmin = roleId === "admin";
              return (
                <tr key={roleId}>
                  <td style={permissionTd}>
                    <div style={{ ...ADMIN_TYPE.md, color: ADMIN_COLORS.textPrimary, fontWeight: 700 }}>{role.label}</div>
                    <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle }}>{roleId}</div>
                  </td>
                  {PERMISSION_AREAS.map(area => (
                    <td key={area} style={permissionTd}>
                      {isAdmin ? (
                        <span style={{ ...ADMIN_S.badge, ...ADMIN_S.badgeActive }}>all</span>
                      ) : (
                        <select
                          value={role.permissions?.[area] ?? "none"}
                          onChange={e => updateRolePermission(roleId, area, e.target.value)}
                          style={{ ...ADMIN_S.input, marginBottom: 0, padding: "5px 6px", fontSize: 11 }}
                        >
                          {PERMISSION_LEVELS.map(level => <option key={level} value={level}>{level}</option>)}
                        </select>
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <FieldLabel>Staff Assignment</FieldLabel>
      <div style={{ ...ADMIN_S.cardInset, marginBottom: 20 }}>
        {loadingUsers ? (
          <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSubtle }}>Loading users...</div>
        ) : users.length === 0 ? (
          <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSubtle }}>No users found.</div>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {users.map(user => (
              <div key={user.id} style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: 12, alignItems: "center", paddingBottom: 8, borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}` }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ ...ADMIN_TYPE.md, color: ADMIN_COLORS.textPrimary }}>{user.email || user.id}</div>
                  <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle }}>{user.displayName || user.id}</div>
                </div>
                <select
                  value={user.role ?? "user"}
                  onChange={e => assignRole(user, e.target.value)}
                  style={{ ...ADMIN_S.input, marginBottom: 0 }}
                >
                  <option value="user">user</option>
                  {roleIds.map(roleId => <option key={roleId} value={roleId}>{roleId}</option>)}
                </select>
              </div>
            ))}
          </div>
        )}
        <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginTop: 10 }}>
          Active staff: {staffUsers.length}. Role changes update users immediately; Save persists the staff snapshot and role schema.
        </div>
      </div>

      <SaveBar
        onSave={handleSave}
        onReset={handleReset}
        saving={saving}
        saved={saved}
        dirty={dirty}
        error={error}
        disabled={false}
      />
    </div>
  );
}

const permissionTh = {
  ...ADMIN_TYPE.label,
  textAlign: "left",
  padding: "8px 6px",
  borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
};

const permissionTd = {
  padding: "8px 6px",
  borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
  verticalAlign: "top",
};

const CONFIG_TABS = [
  { id: "general",    label: "General",         phase: null },
  { id: "milestones", label: "Milestones",       phase: null },
  { id: "dashboard",  label: "Dashboard",        phase: null },
  { id: "permissions",label: "Permissions",      phase: null },
  { id: "datalog",    label: "DataLog",          phase: "D4", locked: true },
  { id: "registry",   label: "Registry",         phase: "D4", locked: true },
  { id: "import",     label: "Import Profiles",  phase: "D5", locked: true },
];

export default function AdminConfigTab({ can = () => true }) {
  const [active,  setActive]  = useState("general");
  const [config,  setConfig]  = useState({});
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seeded,  setSeeded]  = useState(false);
  const [seedErr, setSeedErr] = useState(null);
  const [dirtyByTab, setDirtyByTab] = useState({});

  useEffect(() => {
    setLoading(true);
    loadAllAdminConfig().then(setConfig).finally(() => setLoading(false));
  }, []);

  const handleSave = async (docId, data) => {
    await saveAdminConfig(docId, data, false);
    setConfig(prev => ({ ...prev, [docId]: data }));
  };

  const hasUnsavedChanges = Object.values(dirtyByTab).some(Boolean);

  const setTabDirty = useCallback((tabId, dirty) => {
    setDirtyByTab(prev => {
      if (prev[tabId] === dirty) return prev;
      return { ...prev, [tabId]: dirty };
    });
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (!hasUnsavedChanges) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const handleTabChange = (tabId) => {
    if (tabId === active) return;
    if (dirtyByTab[active] && !window.confirm("You have unsaved config changes. Discard them and switch tab?")) {
      return;
    }
    setDirtyByTab(prev => ({ ...prev, [active]: false }));
    setActive(tabId);
  };

  const handleSeed = async () => {
    setSeeding(true); setSeedErr(null);
    try {
      await seedAdminConfig();
      setSeeded(true);
      const fresh = await loadAllAdminConfig();
      setConfig(fresh);
    } catch (e) { setSeedErr(e.message); }
    setSeeding(false);
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 200, color: ADMIN_COLORS.textSubtle, ...ADMIN_TYPE.base }}>
        Loading config…
      </div>
    );
  }

  const noConfig = !config.system || !config.milestones || !config.dashboardWidgets || !config.permissions;

  return (
    <div style={{ display: "flex", height: "100%", fontFamily: ADMIN_TYPE.fontFamily, color: ADMIN_COLORS.textPrimary }}>

      {/* Left sub-nav */}
      <div style={{
        width: 176, flexShrink: 0,
        borderRight: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
        background: ADMIN_COLORS.sidebarBg,
        padding: "16px 0",
      }}>
        {CONFIG_TABS.map(tab => {
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => !tab.locked && handleTabChange(tab.id)}
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                width: "100%", padding: "8px 16px",
                background: isActive ? ADMIN_COLORS.sidebarActive : "none",
                border: "none",
                borderLeft: isActive ? `3px solid ${ADMIN_COLORS.sidebarAccent}` : "3px solid transparent",
                textAlign: "left",
                cursor: tab.locked ? "default" : "pointer",
                color: tab.locked ? ADMIN_COLORS.textSubtle
                  : isActive ? ADMIN_COLORS.sidebarTextActive
                  : ADMIN_COLORS.sidebarText,
                fontSize: 13,
                fontFamily: ADMIN_TYPE.fontFamily,
                fontWeight: isActive ? 600 : 400,
                transition: "background 0.1s, color 0.1s",
              }}
            >
              <span>{tab.label}{dirtyByTab[tab.id] ? " *" : ""}</span>
              {tab.locked && (
                <span style={{
                  ...ADMIN_TYPE.xs,
                  color: ADMIN_COLORS.textSubtle,
                  background: ADMIN_COLORS.surfaceSunken,
                  padding: "1px 5px",
                  borderRadius: ADMIN_RADIUS.sm,
                  fontFamily: ADMIN_TYPE.fontMono,
                }}>
                  {tab.phase}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Right content */}
      <div style={{ flex: 1, padding: "22px 26px", overflowY: "auto", background: ADMIN_COLORS.pageBg }}>

        {/* Seed prompt */}
        {noConfig && (
          <div style={{
            ...ADMIN_S.rowBetween,
            background: ADMIN_COLORS.accentAmberBg,
            border: `1px solid ${ADMIN_COLORS.accentAmberBorder}`,
            borderRadius: ADMIN_RADIUS.lg,
            padding: "12px 16px",
            marginBottom: 22,
            alignItems: "flex-start",
          }}>
            <div>
              <div style={{ ...ADMIN_TYPE.md, fontWeight: 600, color: ADMIN_COLORS.accentAmber, marginBottom: 4 }}>
                Config missing or incomplete
              </div>
              <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textMuted }}>
                Seed default config values for any missing Config System docs.
              </div>
              {seedErr && <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.accentRed, marginTop: 4 }}>{seedErr}</div>}
            </div>
            <button
              onClick={handleSeed}
              disabled={seeding}
              style={{
                ...ADMIN_S.btn,
                background: ADMIN_COLORS.accentAmber,
                color: ADMIN_COLORS.pageBg,
                fontWeight: 700,
                opacity: seeding ? 0.7 : 1,
                cursor: seeding ? "not-allowed" : "pointer",
                flexShrink: 0,
              }}
            >
              {seeding ? "Seeding…" : seeded ? "✓ Seeded" : "Seed Defaults"}
            </button>
          </div>
        )}

        {active === "general"     && <GeneralTab          config={config.system}           onSave={handleSave} onDirtyChange={dirty => setTabDirty("general", dirty)} />}
        {active === "milestones"  && <MilestonesTab       config={config.milestones}       onSave={handleSave} onDirtyChange={dirty => setTabDirty("milestones", dirty)} />}
        {active === "dashboard"   && <DashboardWidgetsTab config={config.dashboardWidgets} onSave={handleSave} onDirtyChange={dirty => setTabDirty("dashboard", dirty)} />}
        {active === "permissions" && (
          can("config", "write")
            ? <PermissionsTab config={config.permissions} onSave={handleSave} onDirtyChange={dirty => setTabDirty("permissions", dirty)} />
            : <LockedTab label="Permissions require config write access" phase="ADMIN" />
        )}
        {active === "datalog"     && <LockedTab label="DataLog Configuration"   phase="D4" />}
        {active === "registry"    && <LockedTab label="Registry Management"     phase="D4" />}
        {active === "import"      && <LockedTab label="Import Profiles"          phase="D5" />}
      </div>
    </div>
  );
}
