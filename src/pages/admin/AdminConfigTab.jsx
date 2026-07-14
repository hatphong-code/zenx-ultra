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
import { doc, getDoc, setDoc } from "firebase/firestore";
import AdminSeedTab from "./AdminSeedTab";
import {
  deleteContinentAdmin,
  deleteCountryAdmin,
  deleteSeriesAdmin,
  getContinents,
  getCountries,
  getSeries,
  getUsers,
  saveContinentAdmin,
  saveCountryAdmin,
  saveSeriesAdmin,
  setUserRole,
} from "../../lib/db/adminDb";

const clone = (value) => JSON.parse(JSON.stringify(value));

const PERMISSION_AREAS = ["dashboard", "races", "gear", "users", "import", "seed", "config", "activity", "affiliates"];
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
        import: "none", seed: "none", config: "read", activity: "read", affiliates: "write",
      },
    },
    partner_rel: {
      label: "Partner Relations",
      description: "Read registry and add partner notes",
      permissions: {
        dashboard: "read", races: "read", gear: "read", users: "none",
        import: "none", seed: "none", config: "read", activity: "read", affiliates: "read",
      },
    },
    viewer: {
      label: "Viewer",
      description: "Read-only admin access",
      permissions: {
        dashboard: "read", races: "read", gear: "read", users: "none",
        import: "none", seed: "none", config: "read", activity: "read", affiliates: "none",
      },
    },
  },
  staff: {},
};

const DEFAULT_DATA_LOG_CONFIG = {
  features: {
    "race.field_updated":       { enabled: true, level: "full" },
    "race.field_resolved":      { enabled: true, level: "full" },
    "race.fields_imported":     { enabled: true, level: "summary" },
    "race.gpx_imported":        { enabled: true, level: "summary" },
    "race.checkpoints_written": { enabled: true, level: "summary" },
    "race.gear_updated":        { enabled: true, level: "summary" },
    "race.note_added":          { enabled: true, level: "full" },
    "edition.duplicated":       { enabled: true, level: "minimal" },
  },
  levels: {
    full:    { logFrom: true,  logTo: true,  logNote: true,  logBy: true },
    summary: { logFrom: false, logTo: true,  logNote: true,  logBy: true },
    minimal: { logFrom: false, logTo: false, logNote: false, logBy: true },
  },
  overrides: {},
};

const DEFAULT_AFFILIATE_CONFIG = {
  status: "planned",
  trackingMode: "server_proxy",
  legalApproved: false,
  partnerProgramEnabled: false,
  dashboardWidgetEnabled: false,
  attributionWindowDays: 30,
  defaultCommissionPct: 0,
  allowedPartnerDomains: [],
  notes: "Server-side affiliate tracking proxy is required before production activation.",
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
  return <div style={{ ...ADMIN_TYPE.label, marginBottom: "var(--z-space-15)" }}>{children}</div>;
}

function ConfigInput({ label, value, onChange, type = "text", hint, error, disabled = false }) {
  return (
    <div style={{ marginBottom: "var(--z-space-35)" }}>
      <FieldLabel>{label}</FieldLabel>
      <input
        type={type}
        value={value ?? ""}
        disabled={disabled}
        onChange={e => onChange(type === "number" ? Number(e.target.value) : e.target.value)}
        style={{
          ...ADMIN_S.input,
          marginBottom: "var(--z-space-0)",
          borderColor: error ? ADMIN_COLORS.accentRed : ADMIN_COLORS.surfaceBorder,
          opacity: disabled ? 0.7 : 1,
        }}
      />
      {error && <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.accentRed, marginTop: "var(--z-space-1)" }}>{error}</div>}
      {hint && <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginTop: "var(--z-space-1)" }}>{hint}</div>}
    </div>
  );
}

function ConfigToggle({ label, value, onChange, hint }) {
  return (
    <div style={{ ...ADMIN_S.rowBetween, marginBottom: "var(--z-space-3)" }}>
      <div>
        <div style={{ ...ADMIN_TYPE.md, color: ADMIN_COLORS.textPrimary }}>{label}</div>
        {hint && <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginTop: "var(--z-space-05)" }}>{hint}</div>}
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
      marginTop: "calc(var(--z-space-4) + var(--z-space-1))", paddingTop: "var(--z-space-35)",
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
function ConfigTabIntro({ eyebrow, title, description, status = "live", metrics = [] }) {
  const meta = CONFIG_STATUS_META[status] ?? CONFIG_STATUS_META.live;
  const visibleMetrics = metrics.filter(Boolean);

  return (
    <div style={{ ...ADMIN_S.card, marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" }}>
      <div style={{ ...ADMIN_S.rowBetween, alignItems: "flex-start", gap: "var(--z-space-35)", flexWrap: "wrap" }}>
        <div style={{ minWidth: 0, flex: "1 1 280px" }}>
          <div style={{ ...ADMIN_TYPE.label, color: meta.color, marginBottom: "var(--z-space-15)" }}>
            {eyebrow}
          </div>
          <h2 style={{ ...ADMIN_TYPE.h2, margin: "var(--z-space-0) var(--z-space-0) var(--z-space-15)" }}>{title}</h2>
          <p style={{ ...ADMIN_TYPE.base, color: ADMIN_COLORS.textMuted, lineHeight: 1.6, margin: 0, maxWidth: 760 }}>
            {description}
          </p>
        </div>
        <span style={{
          ...ADMIN_TYPE.xs,
          color: meta.color,
          background: meta.bg,
          border: `1px solid ${meta.border}`,
          borderRadius: ADMIN_RADIUS.pill,
          padding: "var(--z-space-1) var(--z-space-2)",
          fontFamily: ADMIN_TYPE.fontMono,
          whiteSpace: "nowrap",
        }}>
          {meta.label}
        </span>
      </div>

      {visibleMetrics.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--z-space-2)", marginTop: "var(--z-space-35)" }}>
          {visibleMetrics.map(item => (
            <span
              key={item.label}
              style={{
                ...ADMIN_TYPE.xs,
                color: item.color || ADMIN_COLORS.textSecondary,
                background: ADMIN_COLORS.surfaceSunken,
                border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
                borderRadius: ADMIN_RADIUS.pill,
                padding: "var(--z-space-15) var(--z-space-2)",
                fontFamily: ADMIN_TYPE.fontMono,
              }}
            >
              {item.label}: {item.value}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function ConfigCardGrid({ children, min = 300 }) {
  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`,
      gap: "var(--z-space-35)",
      alignItems: "start",
      marginBottom: "calc(var(--z-space-4) + var(--z-space-1))",
    }}>
      {children}
    </div>
  );
}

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

function GeneralTab({ config, onSave, onDirtyChange, viewportWidth = 1024 }) {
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

  if (!form) return <div style={{ ...ADMIN_TYPE.base, color: ADMIN_COLORS.textSubtle, padding: "calc(var(--z-space-4) + var(--z-space-1))" }}>Loading config…</div>;

  return (
    <div style={{ maxWidth: 1120 }}>
      <ConfigTabIntro
        eyebrow="System Config"
        title="General Settings"
        description="Platform defaults, conflict thresholds and global maintenance switches used across admin and athlete-facing surfaces."
        status="live"
        metrics={[
          { label: "language", value: form.defaultLanguage.toUpperCase() },
          { label: "distance threshold", value: `${((form.conflictThresholds?.distanceKm ?? 0.02) * 100).toFixed(1)}%` },
          { label: "elevation threshold", value: `${((form.conflictThresholds?.elevationGain ?? 0.05) * 100).toFixed(1)}%` },
        ]}
      />

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
        gridTemplateAreas: viewportWidth < 760 ? `"language" "thresholds" "features"` : `"language thresholds" "features thresholds"`,
        gap: "var(--z-space-35)",
        alignItems: "start",
        marginBottom: "calc(var(--z-space-4) + var(--z-space-1))",
      }}>
      {/* Language */}
      <div style={{ marginBottom: "var(--z-space-0)", gridArea: "language" }}>
        <FieldLabel>Section — Language</FieldLabel>
        <div style={{ ...ADMIN_S.cardInset }}>
          <FieldLabel>Default Language</FieldLabel>
          <div style={{ display: "flex", gap: "var(--z-space-2)" }}>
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
      <div style={{ marginBottom: "var(--z-space-0)", gridArea: "thresholds" }}>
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
      <div style={{ marginBottom: "var(--z-space-0)", gridArea: "features" }}>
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
      gap: "var(--z-space-2)", alignItems: "center",
      padding: "var(--z-space-2) var(--z-space-0)",
      borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    }}>
      <select
        value={milestone.phase ?? milestone.type ?? ""}
        onChange={e => onChange({ ...milestone, phase: e.target.value, type: e.target.value })}
        style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)", padding: "var(--z-space-15) var(--z-space-2)", fontSize: 12, fontFamily: ADMIN_TYPE.fontMono }}
      >
        {PHASE_OPTIONS.map(p => <option key={p} value={p}>{p}</option>)}
      </select>

      <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-1)" }}>
        <span style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle }}>T-</span>
        <input
          type="number"
          value={milestone.daysBeforeRace ?? 30}
          onChange={e => onChange({ ...milestone, daysBeforeRace: Number(e.target.value) })}
          style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)", padding: "var(--z-space-15) var(--z-space-15)", fontSize: 12, textAlign: "center", width: "100%", fontFamily: ADMIN_TYPE.fontMono }}
        />
        <span style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle }}>d</span>
      </div>

      <select
        value={milestone.priority ?? "medium"}
        onChange={e => onChange({ ...milestone, priority: e.target.value })}
        style={{
          ...ADMIN_S.input, marginBottom: "var(--z-space-0)", padding: "var(--z-space-15) var(--z-space-15)", fontSize: 11,
          color: PRIORITY_COLOR[milestone.priority ?? "medium"] ?? ADMIN_COLORS.textPrimary,
        }}
      >
        {PRIORITY_OPTIONS.map(p => <option key={p} value={p}>{p}</option>)}
      </select>

      <button
        onClick={onDelete}
        style={{ ...ADMIN_S.btn, ...ADMIN_S.btnGhost, padding: "var(--z-space-1) var(--z-space-15)", fontSize: 13 }}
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
    <div style={{ ...ADMIN_S.cardInset, marginBottom: "var(--z-space-3)" }}>
      <div style={{ ...ADMIN_S.rowBetween, marginBottom: "var(--z-space-25)" }}>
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
      <div style={{ display: "grid", gridTemplateColumns: "1fr 90px 90px 28px", gap: "var(--z-space-2)", marginBottom: "var(--z-space-1)" }}>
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
          marginTop: "var(--z-space-25)", width: "100%",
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

  if (!templates) return <div style={{ ...ADMIN_TYPE.base, color: ADMIN_COLORS.textSubtle, padding: "calc(var(--z-space-4) + var(--z-space-1))" }}>Loading config…</div>;

  const seriesOrder = Object.keys(templates).filter(k => k !== "default").concat("default").filter(k => templates[k]);

  return (
    <div style={{ maxWidth: 1120 }}>
      <ConfigTabIntro
        eyebrow="Race Data Operations"
        title="Milestone Templates"
        description="Configure deadline templates per race series. Dashboard uses these rules to compute upcoming alerts and the next required race-data milestone."
        status="live"
        metrics={[
          { label: "series", value: seriesOrder.length },
          { label: "default template", value: templates.default?.length || 0 },
        ]}
      />
      {validation.length > 0 && (
        <div style={{
          ...ADMIN_TYPE.sm,
          color: ADMIN_COLORS.accentRed,
          background: ADMIN_COLORS.accentRedBg,
          border: `1px solid ${ADMIN_COLORS.accentRedBorder}`,
          borderRadius: ADMIN_RADIUS.md,
          padding: "var(--z-space-2) var(--z-space-25)",
          marginBottom: "var(--z-space-3)",
        }}>
          {validation[0]}
        </div>
      )}

      <ConfigCardGrid min={420}>
        {seriesOrder.map(sid => (
          <SeriesBlock
            key={sid}
            seriesId={sid}
            milestones={templates[sid] ?? []}
            onChange={updated => { setTemplates(prev => ({ ...prev, [sid]: updated })); setSaved(false); }}
            onDelete={() => { const c = { ...templates }; delete c[sid]; setTemplates(c); setSaved(false); }}
          />
        ))}
      </ConfigCardGrid>

      {/* Add series */}
      <div style={{
        display: "flex", gap: "var(--z-space-2)", alignItems: "center",
        padding: "var(--z-space-25) var(--z-space-3)", marginBottom: "var(--z-space-15)",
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
      <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" }}>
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
  { id: "pipelineBar",     label: "Data Pipeline Bar",  desc: "Phase distribution - Announced -> Geo Complete",   dataReady: true  },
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
    <div style={{ maxWidth: 1120 }}>
      <ConfigTabIntro
        eyebrow="Admin Dashboard"
        title="Dashboard Widgets"
        description="Control which operational widgets appear on the Admin dashboard. Widgets without ready data stay hidden until the underlying aggregate is available."
        status="live"
        metrics={[
          { label: "enabled", value: Object.values(form).filter(Boolean).length },
          { label: "available", value: ready.length },
          { label: "planned", value: planned.length },
        ]}
      />

      <ConfigCardGrid min={320}>
      <div style={{ ...ADMIN_S.cardInset, marginBottom: "var(--z-space-0)" }}>
        <div style={{ ...ADMIN_TYPE.md, color: ADMIN_COLORS.textSecondary, marginBottom: "var(--z-space-1)" }}>Aggregate Data</div>
        <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginBottom: "var(--z-space-25)" }}>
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
          <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.accentBlue, marginTop: "var(--z-space-2)" }}>
            Rebuilt: {rebuilt.userStats?.total ?? 0} users · {rebuilt.gearRegistry?.total ?? 0} gear items
          </div>
        )}
      </div>

      {/* Ready widgets */}
      <div style={{ marginBottom: "var(--z-space-0)" }}>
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
      <div style={{ marginBottom: "var(--z-space-0)" }}>
        <FieldLabel>Planned — Enable When Ready</FieldLabel>
        <div style={{ ...ADMIN_S.cardInset }}>
          {planned.map(w => (
            <div key={w.id} style={{ ...ADMIN_TYPE.base, marginBottom: "var(--z-space-35)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <div style={{ ...ADMIN_TYPE.md, color: ADMIN_COLORS.textSecondary }}>{w.label}</div>
                  <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginTop: "var(--z-space-05)" }}>{w.desc}</div>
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
                  display: "inline-block", marginTop: "var(--z-space-1)",
                  fontSize: 9, letterSpacing: "0.1em", textTransform: "uppercase",
                  color: ADMIN_COLORS.textSubtle,
                  background: ADMIN_COLORS.surfaceSunken,
                  padding: "var(--z-space-05) var(--z-space-15)", borderRadius: ADMIN_RADIUS.sm,
                  fontFamily: ADMIN_TYPE.fontMono,
                }}>
                  data not ready
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      </ConfigCardGrid>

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

function normalizeAffiliateConfig(config = {}) {
  const next = {
    ...DEFAULT_AFFILIATE_CONFIG,
    ...(config ?? {}),
    allowedPartnerDomains: Array.isArray(config?.allowedPartnerDomains)
      ? config.allowedPartnerDomains
      : String(config?.allowedPartnerDomains ?? "")
        .split("\n")
        .map(item => item.trim())
        .filter(Boolean),
  };
  next.attributionWindowDays = Number(next.attributionWindowDays || 0);
  next.defaultCommissionPct = Number(next.defaultCommissionPct || 0);
  next.status = next.partnerProgramEnabled && next.legalApproved ? "ready" : "planned";
  return next;
}

function AffiliateTab({ config, onSave, canWrite, onDirtyChange }) {
  const [form, setForm] = useState(() => normalizeAffiliateConfig(config));
  const [base, setBase] = useState(() => normalizeAffiliateConfig(config));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const next = normalizeAffiliateConfig(config);
    setForm(next);
    setBase(next);
    setSaved(false);
    setError(null);
  }, [config]);

  const dirty = JSON.stringify(form) !== JSON.stringify(base);
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  const set = (key, value) => {
    setForm(prev => normalizeAffiliateConfig({ ...prev, [key]: value }));
    setSaved(false);
  };

  async function handleSave() {
    if (!canWrite) return;
    setSaving(true);
    setError(null);
    try {
      const payload = normalizeAffiliateConfig(form);
      await onSave("affiliate", payload, false);
      setBase(payload);
      setForm(payload);
      setSaved(true);
      onDirtyChange?.(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const canActivate = form.legalApproved && form.partnerProgramEnabled && form.trackingMode === "server_proxy";

  return (
    <div>
      <h2 style={{ ...ADMIN_TYPE.h2, marginBottom: "var(--z-space-15)" }}>Affiliate & Partner Config</h2>
      <p style={{ ...ADMIN_TYPE.base, color: ADMIN_COLORS.textMuted, marginBottom: "calc(var(--z-space-4) + var(--z-space-1))", lineHeight: 1.65 }}>
        Foundation surface for future gear partner and affiliate tracking. Production activation remains blocked until legal approval and server-side tracking proxy are ready.
      </p>

      <div style={{
        ...ADMIN_S.card,
        marginBottom: "var(--z-space-4)",
        borderColor: canActivate ? ADMIN_COLORS.accentBlueBorder : ADMIN_COLORS.accentAmberBorder,
        background: canActivate ? ADMIN_COLORS.accentBlueBg : ADMIN_COLORS.accentAmberBg,
      }}>
        <div style={{ ...ADMIN_S.rowBetween, alignItems: "flex-start", gap: "var(--z-space-35)" }}>
          <div>
            <div style={{ ...ADMIN_TYPE.label, color: canActivate ? ADMIN_COLORS.accentBlue : ADMIN_COLORS.accentAmber }}>
              {canActivate ? "READY FOR PROXY IMPLEMENTATION" : "PLANNED / NOT ACTIVE"}
            </div>
            <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textMuted, marginTop: "var(--z-space-1)", lineHeight: 1.55 }}>
              Tracking mode: {form.trackingMode}. Dashboard affiliate widget remains data-blocked until click/conversion events exist.
            </div>
          </div>
          <span style={{
            ...ADMIN_TYPE.xs,
            color: canActivate ? ADMIN_COLORS.accentBlue : ADMIN_COLORS.accentAmber,
            border: `1px solid ${canActivate ? ADMIN_COLORS.accentBlueBorder : ADMIN_COLORS.accentAmberBorder}`,
            borderRadius: ADMIN_RADIUS.pill,
            padding: "var(--z-space-1) var(--z-space-2)",
            fontFamily: ADMIN_TYPE.fontMono,
          }}>
            {form.status.toUpperCase()}
          </span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "var(--z-space-35)" }}>
        <div style={ADMIN_S.card}>
          <FieldLabel>Activation gates</FieldLabel>
          <ConfigToggle label="Legal approved" value={!!form.legalApproved} onChange={v => set("legalApproved", v)} hint="Must be approved before any public affiliate tracking." />
          <ConfigToggle label="Partner program enabled" value={!!form.partnerProgramEnabled} onChange={v => set("partnerProgramEnabled", v)} hint="Internal commercial switch; does not create tracking by itself." />
          <ConfigToggle label="Dashboard widget enabled" value={!!form.dashboardWidgetEnabled} onChange={v => set("dashboardWidgetEnabled", v)} hint="Only useful after affiliateStats data is available." />
        </div>

        <div style={ADMIN_S.card}>
          <FieldLabel>Tracking policy</FieldLabel>
          <ConfigInput label="Tracking mode" value={form.trackingMode} onChange={v => set("trackingMode", v)} hint="Canonical value is server_proxy. Client-only tracking must not be revived." disabled={!canWrite} />
          <ConfigInput label="Attribution window (days)" type="number" value={form.attributionWindowDays} onChange={v => set("attributionWindowDays", v)} disabled={!canWrite} />
          <ConfigInput label="Default commission (%)" type="number" value={form.defaultCommissionPct} onChange={v => set("defaultCommissionPct", v)} disabled={!canWrite} />
        </div>
      </div>

      <div style={{ ...ADMIN_S.card, marginTop: "var(--z-space-35)" }}>
        <ConfigInput label="Allowed partner domains" value={(form.allowedPartnerDomains ?? []).join("\n")} onChange={v => set("allowedPartnerDomains", v)} hint="One domain per line, e.g. partner.vn. Used later by the proxy allowlist." disabled={!canWrite} />
        <ConfigInput label="Notes" value={form.notes} onChange={v => set("notes", v)} disabled={!canWrite} />
      </div>

      {!canWrite && (
        <div style={{ ...ADMIN_TYPE.base, fontSize: 11, color: ADMIN_COLORS.textSubtle, marginTop: "var(--z-space-2)" }}>
          Read-only - config write access required to modify Affiliate policy.
        </div>
      )}

      <SaveBar
        onSave={handleSave}
        onReset={() => { setForm(base); setError(null); setSaved(false); }}
        saving={saving}
        saved={saved}
        dirty={dirty}
        error={error}
        disabled={!canWrite}
      />
    </div>
  );
}

function DataLogTab({ config, onSave, canWrite, onDirtyChange }) {
  const [form, setForm] = useState(() => normalizeDataLogConfig(config));
  const [base, setBase] = useState(() => normalizeDataLogConfig(config));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);
  const [newOverrideKey, setNewOverrideKey] = useState("");
  const [newOverrideLevel, setNewOverrideLevel] = useState("summary");

  useEffect(() => {
    const next = normalizeDataLogConfig(config);
    setBase(clone(next));
    setForm(clone(next));
    setSaved(false);
    setError(null);
  }, [config]);

  const dirty = JSON.stringify(form) !== JSON.stringify(base);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const levelIds = Object.keys(form.levels);
  const featureRows = Object.entries(form.features).sort(([a], [b]) => a.localeCompare(b));
  const overrideRows = Object.entries(form.overrides).sort(([a], [b]) => a.localeCompare(b));

  const updateFeature = (featureKey, patch) => {
    setForm(prev => ({
      ...prev,
      features: {
        ...prev.features,
        [featureKey]: {
          ...prev.features[featureKey],
          ...patch,
        },
      },
    }));
    setSaved(false);
  };

  const updateLevelFlag = (levelName, flag, value) => {
    setForm(prev => ({
      ...prev,
      levels: {
        ...prev.levels,
        [levelName]: {
          ...prev.levels[levelName],
          [flag]: value,
        },
      },
    }));
    setSaved(false);
  };

  const addOverride = () => {
    const key = newOverrideKey.trim();
    if (!key) return;
    setForm(prev => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        [key]: { level: newOverrideLevel },
      },
    }));
    setNewOverrideKey("");
    setNewOverrideLevel("summary");
    setSaved(false);
  };

  const removeOverride = (key) => {
    setForm(prev => {
      const overrides = { ...prev.overrides };
      delete overrides[key];
      return { ...prev, overrides };
    });
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true); setError(null);
    try {
      const payload = normalizeDataLogConfig(form);
      await onSave("dataLogConfig", payload);
      setBase(clone(payload));
      setForm(clone(payload));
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
    <div style={{ maxWidth: 1120 }}>
      <ConfigTabIntro
        eyebrow="Audit Policy"
        title="DataLog Configuration"
        description="Configure audit granularity for Admin race writes. Existing appendDataLog call sites read this policy automatically."
        status="live"
        metrics={[
          { label: "features", value: featureRows.length },
          { label: "levels", value: levelIds.length },
          { label: "overrides", value: overrideRows.length },
        ]}
      />

      <div style={{ ...ADMIN_S.cardInset, marginBottom: "calc(var(--z-space-4) + var(--z-space-1))", overflowX: "auto" }}>
        <div style={{ ...ADMIN_S.rowBetween, marginBottom: "var(--z-space-3)", gap: "var(--z-space-3)", alignItems: "flex-start" }}>
          <div>
            <div style={{ ...ADMIN_TYPE.md, fontWeight: 700, color: ADMIN_COLORS.textPrimary }}>Feature Policies</div>
            <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginTop: "var(--z-space-1)" }}>
              Enable or disable each audit feature and choose how much detail is retained.
            </div>
          </div>
          <span style={{ ...ADMIN_S.badge, ...ADMIN_S.badgeActive }}>{featureRows.length} features</span>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720 }}>
          <thead>
            <tr>
              <th style={permissionTh}>Feature</th>
              <th style={permissionTh}>Enabled</th>
              <th style={permissionTh}>Level</th>
              <th style={permissionTh}>Stored fields</th>
            </tr>
          </thead>
          <tbody>
            {featureRows.map(([featureKey, feature]) => {
              const level = form.levels[feature.level] || {};
              const stored = [
                level.logFrom ? "from" : null,
                level.logTo ? "to" : null,
                level.logNote ? "note" : null,
                level.logBy ? "actor" : null,
              ].filter(Boolean).join(", ") || "actor only";
              return (
                <tr key={featureKey}>
                  <td style={permissionTd}>
                    <div style={{ ...ADMIN_TYPE.md, color: ADMIN_COLORS.textPrimary, fontFamily: ADMIN_TYPE.fontMono }}>{featureKey}</div>
                  </td>
                  <td style={permissionTd}>
                    <ConfigToggle
                      label={feature.enabled ? "On" : "Off"}
                      value={feature.enabled}
                      onChange={value => canWrite && !saving && updateFeature(featureKey, { enabled: value })}
                    />
                  </td>
                  <td style={permissionTd}>
                    <select
                      value={feature.level}
                      onChange={e => updateFeature(featureKey, { level: e.target.value })}
                      disabled={!canWrite || saving}
                      style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)", minWidth: 120 }}
                    >
                      {levelIds.map(levelId => <option key={levelId} value={levelId}>{levelId}</option>)}
                    </select>
                  </td>
                  <td style={permissionTd}>
                    <span style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle }}>{stored}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "var(--z-space-35)" }}>
        <div style={{ ...ADMIN_S.cardInset }}>
          <div style={{ ...ADMIN_TYPE.md, fontWeight: 700, marginBottom: "var(--z-space-25)" }}>Level Definitions</div>
          {levelIds.map(levelName => (
            <div key={levelName} style={{ padding: "var(--z-space-25) var(--z-space-0)", borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}` }}>
              <div style={{ ...ADMIN_TYPE.md, color: ADMIN_COLORS.textPrimary, fontFamily: ADMIN_TYPE.fontMono, marginBottom: "var(--z-space-2)" }}>{levelName}</div>
              {["logFrom", "logTo", "logNote", "logBy"].map(flag => (
                <ConfigToggle
                  key={flag}
                  label={flag}
                  value={!!form.levels[levelName]?.[flag]}
                  onChange={value => canWrite && !saving && updateLevelFlag(levelName, flag, value)}
                />
              ))}
            </div>
          ))}
        </div>

        <div style={{ ...ADMIN_S.cardInset }}>
          <div style={{ ...ADMIN_TYPE.md, fontWeight: 700, marginBottom: "var(--z-space-1)" }}>Overrides</div>
          <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginBottom: "var(--z-space-3)", lineHeight: 1.45 }}>
            Optional race or series override keys. Call sites may pass an overrideKey; if absent, feature policy is used.
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 110px auto", gap: "var(--z-space-2)", marginBottom: "var(--z-space-3)" }}>
            <input
              value={newOverrideKey}
              onChange={e => setNewOverrideKey(e.target.value)}
              placeholder="utmb_mb or small_local_race"
              disabled={!canWrite || saving}
              style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)" }}
            />
            <select
              value={newOverrideLevel}
              onChange={e => setNewOverrideLevel(e.target.value)}
              disabled={!canWrite || saving}
              style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)" }}
            >
              {levelIds.map(levelId => <option key={levelId} value={levelId}>{levelId}</option>)}
            </select>
            <button
              onClick={addOverride}
              disabled={!canWrite || saving || !newOverrideKey.trim()}
              style={{ ...ADMIN_S.btn, ...ADMIN_S.btnPrimary, opacity: canWrite && newOverrideKey.trim() ? 1 : 0.55 }}
            >
              Add
            </button>
          </div>
          {overrideRows.length === 0 ? (
            <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSubtle, padding: "calc(var(--z-space-4) + var(--z-space-1)) var(--z-space-0)" }}>No overrides configured.</div>
          ) : (
            overrideRows.map(([key, override]) => (
              <div key={key} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 100px auto", gap: "var(--z-space-2)", alignItems: "center", padding: "var(--z-space-2) var(--z-space-0)", borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}` }}>
                <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textPrimary, fontFamily: ADMIN_TYPE.fontMono, overflow: "hidden", textOverflow: "ellipsis" }}>{key}</div>
                <select
                  value={override.level}
                  onChange={e => setForm(prev => ({ ...prev, overrides: { ...prev.overrides, [key]: { level: e.target.value } } }))}
                  disabled={!canWrite || saving}
                  style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)" }}
                >
                  {levelIds.map(levelId => <option key={levelId} value={levelId}>{levelId}</option>)}
                </select>
                <button onClick={() => removeOverride(key)} disabled={!canWrite || saving} style={{ ...ADMIN_S.btn, ...ADMIN_S.btnGhost }}>
                  Remove
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {!canWrite && (
        <div style={{ ...ADMIN_TYPE.base, fontSize: 11, color: ADMIN_COLORS.textSubtle, marginTop: "var(--z-space-3)" }}>
          Read-only - config write access required to modify DataLog policy.
        </div>
      )}

      <SaveBar
        onSave={handleSave}
        onReset={handleReset}
        saving={saving}
        saved={saved}
        dirty={dirty}
        error={error}
        disabled={!canWrite}
      />
    </div>
  );
}

function LockedTab({ label, phase }) {
  return (
    <div style={{ ...ADMIN_S.emptyState, padding: "calc(var(--z-space-9) + var(--z-space-1)) var(--z-space-7)" }}>
      <div style={{ fontSize: 28, marginBottom: "var(--z-space-3)" }}>🔒</div>
      <div style={{ ...ADMIN_TYPE.lg, fontWeight: 600, color: ADMIN_COLORS.textSecondary, marginBottom: "var(--z-space-15)" }}>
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
    <div style={{ maxWidth: 1120 }}>
      <ConfigTabIntro
        eyebrow="Access Control"
        title="Permissions Matrix"
        description="Configure role permissions and assign staff roles. Admin remains the only superuser role."
        status="live"
        metrics={[
          { label: "roles", value: roleIds.length },
          { label: "areas", value: PERMISSION_AREAS.length },
          { label: "staff", value: staffUsers.length },
        ]}
      />

      <FieldLabel>Role Schema</FieldLabel>
      <div style={{ ...ADMIN_S.cardInset, marginBottom: "calc(var(--z-space-4) + var(--z-space-1))", overflowX: "auto" }}>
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
                          style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)", padding: "var(--z-space-15) var(--z-space-15)", fontSize: 11 }}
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
      <div style={{ ...ADMIN_S.cardInset, marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" }}>
        {loadingUsers ? (
          <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSubtle }}>Loading users...</div>
        ) : users.length === 0 ? (
          <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSubtle }}>No users found.</div>
        ) : (
          <div style={{ display: "grid", gap: "var(--z-space-2)" }}>
            {users.map(user => (
              <div key={user.id} style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: "var(--z-space-3)", alignItems: "center", paddingBottom: "var(--z-space-2)", borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}` }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ ...ADMIN_TYPE.md, color: ADMIN_COLORS.textPrimary }}>{user.email || user.id}</div>
                  <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle }}>{user.displayName || user.id}</div>
                </div>
                <select
                  value={user.role ?? "user"}
                  onChange={e => assignRole(user, e.target.value)}
                  style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)" }}
                >
                  <option value="user">user</option>
                  {roleIds.map(roleId => <option key={roleId} value={roleId}>{roleId}</option>)}
                </select>
              </div>
            ))}
          </div>
        )}
        <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginTop: "var(--z-space-25)" }}>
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
  padding: "var(--z-space-2) var(--z-space-15)",
  borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
};

const permissionTd = {
  padding: "var(--z-space-2) var(--z-space-15)",
  borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
  verticalAlign: "top",
};

const BASELINE_CONTINENTS = [
  { id: "asia", name: "Asia", nameEn: "Asia", order: 1 },
  { id: "europe", name: "Europe", nameEn: "Europe", order: 2 },
  { id: "oceania", name: "Oceania", nameEn: "Oceania", order: 3 },
  { id: "africa", name: "Africa", nameEn: "Africa", order: 4 },
  { id: "north_america", name: "North America", nameEn: "North America", order: 5 },
  { id: "south_america", name: "South America", nameEn: "South America", order: 6 },
];

const BASELINE_COUNTRIES = [
  { code: "VN", name: "Vietnam", nameEn: "Vietnam", continentId: "asia", aliases: ["Viet Nam"] },
  { code: "TH", name: "Thailand", nameEn: "Thailand", continentId: "asia", aliases: [] },
  { code: "HK", name: "Hong Kong", nameEn: "Hong Kong", continentId: "asia", aliases: [] },
  { code: "CN", name: "China", nameEn: "China", continentId: "asia", aliases: ["Great Wall", "Chinese"] },
  { code: "MY", name: "Malaysia", nameEn: "Malaysia", continentId: "asia", aliases: [] },
  { code: "ID", name: "Indonesia", nameEn: "Indonesia", continentId: "asia", aliases: [] },
  { code: "SG", name: "Singapore", nameEn: "Singapore", continentId: "asia", aliases: [] },
  { code: "PH", name: "Philippines", nameEn: "Philippines", continentId: "asia", aliases: [] },
  { code: "KH", name: "Cambodia", nameEn: "Cambodia", continentId: "asia", aliases: [] },
  { code: "LA", name: "Laos", nameEn: "Laos", continentId: "asia", aliases: ["Lao PDR"] },
  { code: "MM", name: "Myanmar", nameEn: "Myanmar", continentId: "asia", aliases: ["Burma"] },
  { code: "JP", name: "Japan", nameEn: "Japan", continentId: "asia", aliases: [] },
  { code: "KR", name: "South Korea", nameEn: "South Korea", continentId: "asia", aliases: ["Korea"] },
  { code: "TW", name: "Taiwan", nameEn: "Taiwan", continentId: "asia", aliases: [] },
  { code: "IN", name: "India", nameEn: "India", continentId: "asia", aliases: [] },
  { code: "NP", name: "Nepal", nameEn: "Nepal", continentId: "asia", aliases: [] },
  { code: "AU", name: "Australia", nameEn: "Australia", continentId: "oceania", aliases: [] },
  { code: "NZ", name: "New Zealand", nameEn: "New Zealand", continentId: "oceania", aliases: ["Aotearoa"] },
  { code: "FR", name: "France", nameEn: "France", continentId: "europe", aliases: [] },
  { code: "CH", name: "Switzerland", nameEn: "Switzerland", continentId: "europe", aliases: ["Swiss"] },
  { code: "IT", name: "Italy", nameEn: "Italy", continentId: "europe", aliases: [] },
  { code: "ES", name: "Spain", nameEn: "Spain", continentId: "europe", aliases: [] },
  { code: "PT", name: "Portugal", nameEn: "Portugal", continentId: "europe", aliases: [] },
  { code: "DE", name: "Germany", nameEn: "Germany", continentId: "europe", aliases: [] },
  { code: "AT", name: "Austria", nameEn: "Austria", continentId: "europe", aliases: [] },
  { code: "NO", name: "Norway", nameEn: "Norway", continentId: "europe", aliases: [] },
  { code: "SE", name: "Sweden", nameEn: "Sweden", continentId: "europe", aliases: [] },
  { code: "GB", name: "United Kingdom", nameEn: "United Kingdom", continentId: "europe", aliases: ["UK", "Great Britain", "England", "Scotland", "Wales"] },
  { code: "OM", name: "Oman", nameEn: "Oman", continentId: "asia", aliases: [] },
  { code: "AE", name: "United Arab Emirates", nameEn: "United Arab Emirates", continentId: "asia", aliases: ["UAE"] },
  { code: "SA", name: "Saudi Arabia", nameEn: "Saudi Arabia", continentId: "asia", aliases: [] },
  { code: "TR", name: "Turkey", nameEn: "Turkey", continentId: "asia", aliases: ["Turkiye", "Türkiye"] },
  { code: "US", name: "United States", nameEn: "United States", continentId: "north_america", aliases: ["USA", "United States of America"] },
  { code: "CA", name: "Canada", nameEn: "Canada", continentId: "north_america", aliases: [] },
  { code: "MX", name: "Mexico", nameEn: "Mexico", continentId: "north_america", aliases: [] },
  { code: "CR", name: "Costa Rica", nameEn: "Costa Rica", continentId: "north_america", aliases: [] },
  { code: "BR", name: "Brazil", nameEn: "Brazil", continentId: "south_america", aliases: [] },
  { code: "AR", name: "Argentina", nameEn: "Argentina", continentId: "south_america", aliases: [] },
  { code: "CL", name: "Chile", nameEn: "Chile", continentId: "south_america", aliases: [] },
  { code: "PE", name: "Peru", nameEn: "Peru", continentId: "south_america", aliases: [] },
  { code: "CO", name: "Colombia", nameEn: "Colombia", continentId: "south_america", aliases: [] },
  { code: "ZA", name: "South Africa", nameEn: "South Africa", continentId: "africa", aliases: ["RSA"] },
  { code: "MA", name: "Morocco", nameEn: "Morocco", continentId: "africa", aliases: [] },
  { code: "KE", name: "Kenya", nameEn: "Kenya", continentId: "africa", aliases: [] },
];

function normalizeCountryForm(country = {}) {
  const code = String(country.id || country.code || "").trim().toUpperCase().slice(0, 2);
  return {
    code,
    name: country.name || country.nameEn || "",
    nameEn: country.nameEn || country.name || "",
    continentId: country.continentId || "",
    aliasesText: Array.isArray(country.aliases) ? country.aliases.join(", ") : "",
  };
}

function normalizeSeriesForm(series = {}) {
  return {
    id: series.id || "",
    name: series.name || "",
    shortName: series.shortName || "",
    organizer: series.organizer || "",
    website: series.website || "",
    description: series.description || "",
  };
}

function normalizeAliases(text) {
  return String(text || "")
    .split(",")
    .map(v => v.trim())
    .filter(Boolean)
    .filter((value, index, arr) => arr.findIndex(v => v.toLowerCase() === value.toLowerCase()) === index);
}

function RegistryTab({ canWrite = false, initialEditorMode = "country" }) {
  const [continents, setContinents] = useState([]);
  const [countries, setCountries] = useState([]);
  const [series, setSeries] = useState([]);
  const [continentForm, setContinentForm] = useState({ id: "", name: "", nameEn: "", order: 1 });
  const [countryForm, setCountryForm] = useState(normalizeCountryForm());
  const [seriesForm, setSeriesForm] = useState(normalizeSeriesForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [search, setSearch] = useState("");
  const [continentFilter, setContinentFilter] = useState("all");
  const [editorMode, setEditorMode] = useState(initialEditorMode);
  const [countrySort, setCountrySort] = useState({ key: "country", dir: "asc" });
  const [viewportWidth, setViewportWidth] = useState(
    typeof window === "undefined" ? 1440 : window.innerWidth
  );

  const loadRegistry = useCallback(async () => {
    const [nextContinents, nextCountries, nextSeries] = await Promise.all([
      getContinents(db).catch(() => []),
      getCountries(db).catch(() => []),
      getSeries(db).catch(() => []),
    ]);
    setContinents(nextContinents);
    setCountries(nextCountries);
    setSeries(nextSeries);
  }, []);

  useEffect(() => {
    loadRegistry();
  }, [loadRegistry]);

  useEffect(() => {
    if (initialEditorMode) setEditorMode(initialEditorMode);
  }, [initialEditorMode]);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const countryCountByContinent = countries.reduce((acc, country) => {
    const id = country.continentId || "unknown";
    acc[id] = (acc[id] || 0) + 1;
    return acc;
  }, {});

  const continentRows = continents
    .slice()
    .sort((a, b) => Number(a.order || 99) - Number(b.order || 99) || (a.nameEn || a.name || "").localeCompare(b.nameEn || b.name || ""));

  const countryRows = countries
    .slice()
    .filter(country => {
      if (continentFilter !== "all" && country.continentId !== continentFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      const haystack = [
        country.id, country.code, country.name, country.nameEn, country.continentId,
        ...(country.aliases || []),
      ].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(q);
    })
    .sort((a, b) => {
      const dir = countrySort.dir === "desc" ? -1 : 1;
      if (countrySort.key === "code") {
        return dir * String(a.id || a.code || "").localeCompare(String(b.id || b.code || ""));
      }
      return dir * String(a.nameEn || a.name || "").localeCompare(String(b.nameEn || b.name || ""));
    });

  const seriesRows = series
    .slice()
    .filter(item => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      const haystack = [
        item.id, item.name, item.shortName, item.organizer, item.website, item.description,
      ].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(q);
    })
    .sort((a, b) => String(a.name || a.id || "").localeCompare(String(b.name || b.id || "")));

  const handleSeedBaseline = async () => {
    if (!canWrite) return;
    setSaving(true); setError(null); setSaved(false);
    try {
      for (const continent of BASELINE_CONTINENTS) {
        await saveContinentAdmin(db, continent.id, continent);
      }
      for (const country of BASELINE_COUNTRIES) {
        await saveCountryAdmin(db, country.code, country);
      }
      await loadRegistry();
      setSaved(true);
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const handleSaveContinent = async () => {
    if (!canWrite) return;
    const id = String(continentForm.id || "").trim().toLowerCase();
    if (!id || !continentForm.nameEn) {
      setError("Continent id and English name are required.");
      return;
    }
    setSaving(true); setError(null); setSaved(false);
    try {
      await saveContinentAdmin(db, id, {
        id,
        name: continentForm.name || continentForm.nameEn,
        nameEn: continentForm.nameEn,
        order: Number(continentForm.order || 99),
      });
      setContinentForm({ id: "", name: "", nameEn: "", order: continents.length + 1 });
      await loadRegistry();
      setSaved(true);
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const handleSaveCountry = async () => {
    if (!canWrite) return;
    const code = String(countryForm.code || "").trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code) || !countryForm.nameEn || !countryForm.continentId) {
      setError("Country code, English name, and continent are required.");
      return;
    }
    setSaving(true); setError(null); setSaved(false);
    try {
      await saveCountryAdmin(db, code, {
        code,
        name: countryForm.name || countryForm.nameEn,
        nameEn: countryForm.nameEn,
        continentId: countryForm.continentId,
        aliases: normalizeAliases(countryForm.aliasesText),
      });
      setCountryForm(normalizeCountryForm());
      await loadRegistry();
      setSaved(true);
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const handleDeleteCountry = async (country) => {
    if (!canWrite) return;
    const code = country.id || country.code;
    if (!window.confirm(`Delete country "${country.nameEn || country.name || code}"? Existing events using ${code} will keep their countryCode.`)) return;
    setSaving(true); setError(null); setSaved(false);
    try {
      await deleteCountryAdmin(db, code);
      await loadRegistry();
      setSaved(true);
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const handleSaveSeries = async () => {
    if (!canWrite) return;
    const id = String(seriesForm.id || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
    if (!id || !seriesForm.name) {
      setError("Series id and name are required.");
      return;
    }
    setSaving(true); setError(null); setSaved(false);
    try {
      await saveSeriesAdmin(db, id, {
        id,
        name: seriesForm.name,
        shortName: seriesForm.shortName || "",
        organizer: seriesForm.organizer || "",
        website: seriesForm.website || "",
        description: seriesForm.description || "",
      });
      setSeriesForm(normalizeSeriesForm());
      await loadRegistry();
      setSaved(true);
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const handleDeleteSeries = async (item) => {
    if (!canWrite) return;
    if (!window.confirm(`Delete series "${item.name || item.id}"? Existing events using this series will keep their seriesId.`)) return;
    setSaving(true); setError(null); setSaved(false);
    try {
      await deleteSeriesAdmin(db, item.id);
      await loadRegistry();
      setSaved(true);
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const handleDeleteContinent = async (continent) => {
    if (!canWrite) return;
    const linked = countries.filter(c => c.continentId === continent.id).length;
    if (linked > 0) {
      setError(`Cannot delete ${continent.nameEn || continent.id}: ${linked} countries still reference it.`);
      return;
    }
    if (!window.confirm(`Delete continent "${continent.nameEn || continent.id}"?`)) return;
    setSaving(true); setError(null); setSaved(false);
    try {
      await deleteContinentAdmin(db, continent.id);
      await loadRegistry();
      setSaved(true);
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const inputDisabled = !canWrite || saving;
  const toggleCountrySort = (key) => {
    setCountrySort(prev => ({
      key,
      dir: prev.key === key && prev.dir === "asc" ? "desc" : "asc",
    }));
  };
  const sortMark = (key) => countrySort.key === key ? (countrySort.dir === "asc" ? " ↑" : " ↓") : "";

  const compact = viewportWidth < 1180;

  return (
    <div style={{ display: "grid", gridTemplateColumns: compact ? "minmax(0, 1fr)" : "minmax(0, 1fr) minmax(280px, 32%)", gap: "var(--z-space-35)", alignItems: "start" }}>
      <div style={{ order: compact ? 1 : 2, position: compact ? "static" : "sticky", top: 0, minWidth: 0 }}>
        <div style={{ ...ADMIN_S.cardInset, marginBottom: "var(--z-space-35)" }}>
          <div style={{ ...ADMIN_S.rowBetween, alignItems: "flex-start", gap: "var(--z-space-3)", marginBottom: "var(--z-space-3)" }}>
            <div>
              <div style={{ ...ADMIN_TYPE.lg, fontWeight: 700, marginBottom: "var(--z-space-1)" }}>Registry</div>
              <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textMuted, lineHeight: 1.45 }}>
                Geography and series source of truth for Admin Races and Import Mode 1.
              </div>
            </div>
            <span style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, fontFamily: ADMIN_TYPE.fontMono, whiteSpace: "nowrap" }}>
              {continents.length} / {countries.length} / {series.length}
            </span>
          </div>
          <button
            onClick={handleSeedBaseline}
            disabled={inputDisabled}
            style={{ ...ADMIN_S.btn, ...ADMIN_S.btnPrimary, opacity: inputDisabled ? 0.55 : 1, width: "100%", justifyContent: "center", marginBottom: "var(--z-space-3)" }}
          >
            {saving ? "Saving..." : "Seed Geography Baseline"}
          </button>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "var(--z-space-15)" }}>
            <button
              onClick={() => setEditorMode("continent")}
              style={{
                ...ADMIN_S.btn,
                justifyContent: "center",
                background: editorMode === "continent" ? ADMIN_COLORS.accentBlueBg : ADMIN_COLORS.surfaceSunken,
                border: `1px solid ${editorMode === "continent" ? ADMIN_COLORS.accentBlueBorder : ADMIN_COLORS.surfaceBorder}`,
                color: editorMode === "continent" ? ADMIN_COLORS.accentBlue : ADMIN_COLORS.textSecondary,
              }}
            >
              Continent
            </button>
            <button
              onClick={() => setEditorMode("country")}
              style={{
                ...ADMIN_S.btn,
                justifyContent: "center",
                background: editorMode === "country" ? ADMIN_COLORS.accentBlueBg : ADMIN_COLORS.surfaceSunken,
                border: `1px solid ${editorMode === "country" ? ADMIN_COLORS.accentBlueBorder : ADMIN_COLORS.surfaceBorder}`,
                color: editorMode === "country" ? ADMIN_COLORS.accentBlue : ADMIN_COLORS.textSecondary,
              }}
            >
              Country
            </button>
            <button
              onClick={() => setEditorMode("series")}
              style={{
                ...ADMIN_S.btn,
                justifyContent: "center",
                background: editorMode === "series" ? ADMIN_COLORS.accentBlueBg : ADMIN_COLORS.surfaceSunken,
                border: `1px solid ${editorMode === "series" ? ADMIN_COLORS.accentBlueBorder : ADMIN_COLORS.surfaceBorder}`,
                color: editorMode === "series" ? ADMIN_COLORS.accentBlue : ADMIN_COLORS.textSecondary,
              }}
            >
              Series
            </button>
          </div>
        </div>

        {editorMode === "continent" && (
        <div style={{ ...ADMIN_S.cardInset, marginBottom: "var(--z-space-35)" }}>
          <FieldLabel>Continent</FieldLabel>
          <ConfigInput label="ID" value={continentForm.id} onChange={v => setContinentForm(f => ({ ...f, id: String(v).toLowerCase().replace(/[^a-z0-9_]/g, "_") }))} hint="Example: asia, europe, north_america" />
          <ConfigInput label="Name" value={continentForm.name} onChange={v => setContinentForm(f => ({ ...f, name: v }))} />
          <ConfigInput label="Name EN" value={continentForm.nameEn} onChange={v => setContinentForm(f => ({ ...f, nameEn: v }))} />
          <ConfigInput label="Order" type="number" value={continentForm.order} onChange={v => setContinentForm(f => ({ ...f, order: v }))} />
          <button onClick={handleSaveContinent} disabled={inputDisabled} style={{ ...ADMIN_S.btn, ...ADMIN_S.btnPrimary, opacity: inputDisabled ? 0.55 : 1 }}>
            Save Continent
          </button>
        </div>
        )}

        {editorMode === "country" && (
        <div style={{ ...ADMIN_S.cardInset }}>
          <FieldLabel>Country</FieldLabel>
          <ConfigInput label="Country Code" value={countryForm.code} onChange={v => setCountryForm(f => ({ ...f, code: String(v).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2) }))} hint="ISO-3166 alpha-2, e.g. VN, CN, CH" />
          <ConfigInput label="Name" value={countryForm.name} onChange={v => setCountryForm(f => ({ ...f, name: v }))} />
          <ConfigInput label="Name EN" value={countryForm.nameEn} onChange={v => setCountryForm(f => ({ ...f, nameEn: v }))} />
          <div style={{ marginBottom: "var(--z-space-35)" }}>
            <FieldLabel>Continent</FieldLabel>
            <select
              value={countryForm.continentId}
              onChange={e => setCountryForm(f => ({ ...f, continentId: e.target.value }))}
              disabled={inputDisabled}
              style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)" }}
            >
              <option value="">Select continent</option>
              {continents.map(continent => (
                <option key={continent.id} value={continent.id}>{continent.nameEn || continent.name || continent.id}</option>
              ))}
            </select>
          </div>
          <ConfigInput label="Aliases" value={countryForm.aliasesText} onChange={v => setCountryForm(f => ({ ...f, aliasesText: v }))} hint="Comma-separated hints for AI, e.g. Great Wall, Swiss" />
          <button onClick={handleSaveCountry} disabled={inputDisabled} style={{ ...ADMIN_S.btn, ...ADMIN_S.btnPrimary, opacity: inputDisabled ? 0.55 : 1 }}>
            Save Country
          </button>
        </div>
        )}

        {editorMode === "series" && (
        <div style={{ ...ADMIN_S.cardInset }}>
          <FieldLabel>Series</FieldLabel>
          <ConfigInput label="Series ID" value={seriesForm.id} onChange={v => setSeriesForm(f => ({ ...f, id: String(v).toLowerCase().replace(/[^a-z0-9_]/g, "_") }))} hint="Stable id, e.g. utmb_world_series" />
          <ConfigInput label="Short Name" value={seriesForm.shortName} onChange={v => setSeriesForm(f => ({ ...f, shortName: v }))} />
          <ConfigInput label="Full Name" value={seriesForm.name} onChange={v => setSeriesForm(f => ({ ...f, name: v }))} />
          <ConfigInput label="Organizer" value={seriesForm.organizer} onChange={v => setSeriesForm(f => ({ ...f, organizer: v }))} />
          <ConfigInput label="Website" value={seriesForm.website} onChange={v => setSeriesForm(f => ({ ...f, website: v }))} />
          <ConfigInput label="Description" value={seriesForm.description} onChange={v => setSeriesForm(f => ({ ...f, description: v }))} />
          <button onClick={handleSaveSeries} disabled={inputDisabled} style={{ ...ADMIN_S.btn, ...ADMIN_S.btnPrimary, opacity: inputDisabled ? 0.55 : 1 }}>
            Save Series
          </button>
        </div>
        )}

        {error && <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.accentRed, marginTop: "var(--z-space-3)" }}>{error}</div>}
        {saved && !error && <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.accentBlue, marginTop: "var(--z-space-3)" }}>Saved</div>}
      </div>

      <div style={{ order: compact ? 2 : 1, minWidth: 0 }}>
        <div style={{ ...ADMIN_S.rowBetween, marginBottom: "var(--z-space-25)" }}>
          <div>
            <div style={{ ...ADMIN_TYPE.md, fontWeight: 700 }}>Registry Database</div>
            <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle }}>
              {continents.length} continents / {countries.length} countries / {series.length} series
            </div>
          </div>
        </div>

        <div style={{ ...ADMIN_S.cardInset, marginBottom: "var(--z-space-35)" }}>
          <FieldLabel>Continents</FieldLabel>
          <div style={registryContinentHeaderStyle}>
            <div>Code</div>
            <div>Full name</div>
            <div style={{ textAlign: "right" }}>Countries</div>
            <div />
          </div>
          {continentRows.map(continent => {
            const count = countryCountByContinent[continent.id] || 0;
            return (
              <div key={continent.id} style={registryContinentRowStyle}>
                <button
                  onClick={() => { setEditorMode("continent"); setContinentForm({ id: continent.id, name: continent.name || "", nameEn: continent.nameEn || "", order: continent.order || 99 }); }}
                  style={{ ...registryLinkStyle, fontFamily: ADMIN_TYPE.fontMono, color: ADMIN_COLORS.accentBlue }}
                >
                  {continent.id}
                </button>
                <button
                  onClick={() => { setEditorMode("continent"); setContinentForm({ id: continent.id, name: continent.name || "", nameEn: continent.nameEn || "", order: continent.order || 99 }); }}
                  style={{ ...registryLinkStyle, justifyContent: "flex-start" }}
                >
                  {continent.nameEn || continent.name}
                </button>
                <button
                  onClick={() => setContinentFilter(continentFilter === continent.id ? "all" : continent.id)}
                  style={{
                    ...ADMIN_TYPE.sm,
                    justifySelf: "end",
                    border: `1px solid ${continentFilter === continent.id ? ADMIN_COLORS.accentBlueBorder : ADMIN_COLORS.surfaceBorder}`,
                    background: continentFilter === continent.id ? ADMIN_COLORS.accentBlueBg : ADMIN_COLORS.surfaceSunken,
                    color: continentFilter === continent.id ? ADMIN_COLORS.accentBlue : ADMIN_COLORS.textSecondary,
                    borderRadius: ADMIN_RADIUS.pill,
                    padding: "var(--z-space-05) var(--z-space-2)",
                    cursor: "pointer",
                    fontFamily: ADMIN_TYPE.fontMono,
                  }}
                >
                  {count}
                </button>
                <button onClick={() => handleDeleteContinent(continent)} disabled={inputDisabled} style={registryDeleteStyle}>Delete</button>
              </div>
            );
          })}
        </div>

        <div style={{ ...ADMIN_S.cardInset }}>
          <FieldLabel>Countries</FieldLabel>
          <div style={{ display: "flex", gap: "var(--z-space-2)", alignItems: "center", marginBottom: "var(--z-space-3)", flexWrap: "wrap" }}>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search code, country, alias..."
              style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)", minWidth: 170, flex: 1 }}
            />
            <select
              value={continentFilter}
              onChange={e => setContinentFilter(e.target.value)}
              style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)", width: 160 }}
            >
              <option value="all">All continents</option>
              {continentRows.map(continent => (
                <option key={continent.id} value={continent.id}>{continent.nameEn || continent.name || continent.id}</option>
              ))}
            </select>
            <span style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, whiteSpace: "nowrap" }}>
              {countryRows.length}/{countries.length}
            </span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "58px minmax(96px, 1fr) 96px minmax(86px, 1fr) 54px", gap: "var(--z-space-2)", padding: "var(--z-space-0) var(--z-space-0) var(--z-space-2)", borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}` }}>
            <button onClick={() => toggleCountrySort("code")} style={registryHeaderButtonStyle}>Code{sortMark("code")}</button>
            <button onClick={() => toggleCountrySort("country")} style={registryHeaderButtonStyle}>Country{sortMark("country")}</button>
            {["Continent", "Aliases", ""].map(label => <div key={label} style={ADMIN_TYPE.label}>{label}</div>)}
          </div>
          <div style={{ maxHeight: "calc(100vh - 420px)", minHeight: 320, overflowY: "auto", paddingRight: "var(--z-space-1)" }}>
            {countryRows.map(country => {
              const code = country.id || country.code;
              const continent = continents.find(c => c.id === country.continentId);
              return (
                <div key={code} style={{ display: "grid", gridTemplateColumns: "58px minmax(96px, 1fr) 96px minmax(86px, 1fr) 54px", gap: "var(--z-space-2)", alignItems: "center", padding: "var(--z-space-2) var(--z-space-0)", borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}` }}>
                  <button onClick={() => { setEditorMode("country"); setCountryForm(normalizeCountryForm(country)); }} style={{ ...registryLinkStyle, justifyContent: "flex-start", fontFamily: ADMIN_TYPE.fontMono, color: ADMIN_COLORS.accentBlue }}>{code}</button>
                  <button onClick={() => { setEditorMode("country"); setCountryForm(normalizeCountryForm(country)); }} style={{ ...registryLinkStyle, justifyContent: "flex-start" }}>{country.nameEn || country.name}</button>
                  <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSecondary }}>{continent?.nameEn || country.continentId || "-"}</div>
                  <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle }}>{(country.aliases || []).join(", ") || "-"}</div>
                  <button onClick={() => handleDeleteCountry(country)} disabled={inputDisabled} style={registryDeleteStyle}>Delete</button>
                </div>
              );
            })}
            {countryRows.length === 0 && (
              <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSubtle, padding: "var(--z-space-6) var(--z-space-0)", textAlign: "center" }}>
                No countries match the current filter.
              </div>
            )}
          </div>
        </div>

        <div style={{ ...ADMIN_S.cardInset, marginTop: "var(--z-space-35)" }}>
          <FieldLabel>Series</FieldLabel>
          <div style={registrySeriesHeaderStyle}>
            <div>ID</div>
            <div>Name</div>
            <div>Organizer</div>
            <div />
          </div>
          {seriesRows.map(item => (
            <div key={item.id} style={registrySeriesRowStyle}>
              <button
                onClick={() => { setEditorMode("series"); setSeriesForm(normalizeSeriesForm(item)); }}
                style={{ ...registryLinkStyle, justifyContent: "flex-start", fontFamily: ADMIN_TYPE.fontMono, color: ADMIN_COLORS.accentBlue }}
              >
                {item.id}
              </button>
              <button
                onClick={() => { setEditorMode("series"); setSeriesForm(normalizeSeriesForm(item)); }}
                style={{ ...registryLinkStyle, justifyContent: "flex-start" }}
              >
                {item.name || item.shortName || item.id}
              </button>
              <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSecondary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {item.organizer || "-"}
              </div>
              <button onClick={() => handleDeleteSeries(item)} disabled={inputDisabled} style={registryDeleteStyle}>Delete</button>
            </div>
          ))}
          {seriesRows.length === 0 && (
            <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSubtle, padding: "calc(var(--z-space-4) + var(--z-space-1)) var(--z-space-0)", textAlign: "center" }}>
              No series match the current filter.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const registryRowStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--z-space-2)",
  padding: "var(--z-space-2) var(--z-space-0)",
  borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
};

const registryContinentHeaderStyle = {
  display: "grid",
  gridTemplateColumns: "minmax(108px, .8fr) minmax(120px, 1fr) 72px 54px",
  gap: "var(--z-space-25)",
  padding: "var(--z-space-0) var(--z-space-0) var(--z-space-2)",
  borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
  ...ADMIN_TYPE.label,
};

const registryContinentRowStyle = {
  display: "grid",
  gridTemplateColumns: "minmax(108px, .8fr) minmax(120px, 1fr) 72px 54px",
  gap: "var(--z-space-25)",
  alignItems: "center",
  padding: "var(--z-space-2) var(--z-space-0)",
  borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
};

const registrySeriesHeaderStyle = {
  display: "grid",
  gridTemplateColumns: "minmax(110px, .8fr) minmax(140px, 1fr) minmax(90px, 1fr) 54px",
  gap: "var(--z-space-25)",
  padding: "var(--z-space-0) var(--z-space-0) var(--z-space-2)",
  borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
  ...ADMIN_TYPE.label,
};

const registrySeriesRowStyle = {
  display: "grid",
  gridTemplateColumns: "minmax(110px, .8fr) minmax(140px, 1fr) minmax(90px, 1fr) 54px",
  gap: "var(--z-space-25)",
  alignItems: "center",
  padding: "var(--z-space-2) var(--z-space-0)",
  borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
};

const registryLinkStyle = {
  display: "flex",
  alignItems: "center",
  gap: "var(--z-space-25)",
  minWidth: 0,
  background: "transparent",
  border: "none",
  color: ADMIN_COLORS.textPrimary,
  cursor: "pointer",
  padding: "var(--z-space-0)",
  textAlign: "left",
  fontFamily: ADMIN_TYPE.fontFamily,
  fontSize: 13,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const registryHeaderButtonStyle = {
  ...ADMIN_TYPE.label,
  background: "transparent",
  border: "none",
  padding: "var(--z-space-0)",
  textAlign: "left",
  cursor: "pointer",
  color: ADMIN_COLORS.textSubtle,
  fontFamily: ADMIN_TYPE.fontMono,
};

const registryDeleteStyle = {
  ...ADMIN_S.btn,
  ...ADMIN_S.btnGhost,
  padding: "var(--z-space-1) var(--z-space-1)",
  fontSize: 10,
  color: ADMIN_COLORS.textSubtle,
  opacity: 0.75,
};

function normalizeImportProfilesConfig(config = {}) {
  const profiles = config?.profiles && typeof config.profiles === "object" ? config.profiles : {};
  return {
    ...config,
    profiles: Object.fromEntries(Object.entries(profiles).map(([key, profile]) => {
      const id = String(profile?.id || key || "").trim();
      return [id || key, {
        id: id || key,
        label: profile?.label || id || key,
        description: profile?.description || "",
        match: {
          seriesIds: Array.isArray(profile?.match?.seriesIds) ? profile.match.seriesIds : [],
          keywords: Array.isArray(profile?.match?.keywords) ? profile.match.keywords : [],
          serviceCountOnly: profile?.match?.serviceCountOnly === true,
        },
        serviceCounts: profile?.serviceCounts && typeof profile.serviceCounts === "object" ? profile.serviceCounts : {},
      }];
    })),
  };
}

function profileToForm(profile = {}) {
  return {
    id: profile.id || "",
    label: profile.label || "",
    description: profile.description || "",
    seriesIdsText: (profile.match?.seriesIds || []).join(", "),
    keywordsText: (profile.match?.keywords || []).join(", "),
    serviceCountOnly: profile.match?.serviceCountOnly === true,
    serviceRows: Object.entries(profile.serviceCounts || {})
      .sort(([a], [b]) => Number(a.replace("+", "")) - Number(b.replace("+", "")))
      .map(([key, rule]) => ({
        key,
        label: rule?.label || "",
        servicesText: Array.isArray(rule?.services) ? rule.services.join(", ") : "",
        hasServices: rule?.hasServices !== false,
        hasRealFood: rule?.hasRealFood === true,
        hasDroppingBag: rule?.hasDroppingBag === true,
      })),
  };
}

function formToProfile(form) {
  const id = String(form.id || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
  const serviceCounts = {};
  for (const row of form.serviceRows || []) {
    const rawKey = String(row.key || "").trim();
    if (!rawKey) continue;
    const key = rawKey.startsWith("+") ? rawKey : `+${rawKey}`;
    serviceCounts[key] = {
      label: row.label || key,
      services: normalizeAliases(row.servicesText).map(v => v.toLowerCase().replace(/[^a-z0-9_]/g, "_")),
      hasServices: row.hasServices !== false,
      hasRealFood: row.hasRealFood === true,
      hasDroppingBag: row.hasDroppingBag === true,
    };
  }
  return {
    id,
    label: form.label || id,
    description: form.description || "",
    match: {
      seriesIds: normalizeAliases(form.seriesIdsText).map(v => v.toLowerCase().replace(/[^a-z0-9_]/g, "_")),
      keywords: normalizeAliases(form.keywordsText).map(v => v.toLowerCase()),
      serviceCountOnly: form.serviceCountOnly === true,
    },
    serviceCounts,
  };
}

function ImportProfilesStructuredTab({ config, onSave, canWrite, onDirtyChange }) {
  const [base, setBase] = useState(() => normalizeImportProfilesConfig(config));
  const [draft, setDraft] = useState(() => normalizeImportProfilesConfig(config));
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState(() => profileToForm());
  const [rawText, setRawText] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const next = normalizeImportProfilesConfig(config);
    const firstId = Object.keys(next.profiles)[0] || "";
    setBase(clone(next));
    setDraft(clone(next));
    setSelectedId(firstId);
    setForm(profileToForm(next.profiles[firstId]));
    setRawText(JSON.stringify(next, null, 2));
    setSaved(false);
    setError("");
  }, [config]);

  const selectedDraftForm = selectedId ? profileToForm(draft.profiles?.[selectedId]) : profileToForm();
  const dirty = JSON.stringify(draft) !== JSON.stringify(base) || JSON.stringify(form) !== JSON.stringify(selectedDraftForm);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const profileIds = Object.keys(draft.profiles || {}).sort();

  const commitFormToDraft = (nextForm = form) => {
    const profile = formToProfile(nextForm);
    if (!profile.id) {
      setError("Profile ID is required.");
      return null;
    }
    setDraft(prev => {
      const profiles = { ...(prev.profiles || {}) };
      if (selectedId && selectedId !== profile.id) delete profiles[selectedId];
      profiles[profile.id] = profile;
      const next = { ...prev, profiles };
      setRawText(JSON.stringify(next, null, 2));
      return next;
    });
    setSelectedId(profile.id);
    setForm(profileToForm(profile));
    setSaved(false);
    setError("");
    return profile;
  };

  const selectProfile = (id) => {
    if (selectedId) commitFormToDraft();
    setSelectedId(id);
    setForm(profileToForm(draft.profiles[id]));
    setError("");
  };

  const addProfile = () => {
    const id = `profile_${profileIds.length + 1}`;
    const profile = {
      id,
      label: "New service profile",
      description: "",
      match: { seriesIds: [], keywords: [], serviceCountOnly: true },
      serviceCounts: {},
    };
    setDraft(prev => {
      const next = { ...prev, profiles: { ...(prev.profiles || {}), [id]: profile } };
      setRawText(JSON.stringify(next, null, 2));
      return next;
    });
    setSelectedId(id);
    setForm(profileToForm(profile));
    setSaved(false);
  };

  const deleteProfile = (id) => {
    if (!id || !window.confirm(`Delete import profile "${id}"?`)) return;
    setDraft(prev => {
      const profiles = { ...(prev.profiles || {}) };
      delete profiles[id];
      const next = { ...prev, profiles };
      const firstId = Object.keys(profiles)[0] || "";
      setSelectedId(firstId);
      setForm(profileToForm(profiles[firstId]));
      setRawText(JSON.stringify(next, null, 2));
      return next;
    });
    setSaved(false);
  };

  const updateServiceRow = (index, patch) => {
    setForm(prev => ({
      ...prev,
      serviceRows: prev.serviceRows.map((row, i) => i === index ? { ...row, ...patch } : row),
    }));
    setSaved(false);
  };

  const addServiceRow = () => {
    setForm(prev => ({
      ...prev,
      serviceRows: [
        ...(prev.serviceRows || []),
        { key: "+", label: "", servicesText: "", hasServices: true, hasRealFood: false, hasDroppingBag: false },
      ],
    }));
    setSaved(false);
  };

  const removeServiceRow = (index) => {
    setForm(prev => ({
      ...prev,
      serviceRows: prev.serviceRows.filter((_, i) => i !== index),
    }));
    setSaved(false);
  };

  const applyRawJson = () => {
    try {
      const payload = normalizeImportProfilesConfig(JSON.parse(rawText));
      const firstId = Object.keys(payload.profiles)[0] || "";
      setDraft(payload);
      setSelectedId(firstId);
      setForm(profileToForm(payload.profiles[firstId]));
      setError("");
      setSaved(false);
    } catch (e) {
      setError(`Invalid JSON: ${e.message}`);
    }
  };

  const handleSave = async () => {
    setSaving(true); setError(""); setSaved(false);
    try {
      let payload = draft;
      if (selectedId) {
        const profile = formToProfile(form);
        if (!profile.id) throw new Error("Profile ID is required.");
        const profiles = { ...(draft.profiles || {}) };
        if (selectedId !== profile.id) delete profiles[selectedId];
        profiles[profile.id] = profile;
        payload = normalizeImportProfilesConfig({ ...draft, profiles });
      }
      await onSave("importProfiles", payload);
      setBase(clone(payload));
      setDraft(clone(payload));
      setSelectedId(Object.keys(payload.profiles)[0] || "");
      setRawText(JSON.stringify(payload, null, 2));
      setSaved(true);
      onDirtyChange?.(false);
    } catch (e) {
      setError(e.message);
    }
    setSaving(false);
  };

  const handleReset = () => {
    const firstId = Object.keys(base.profiles)[0] || "";
    setDraft(clone(base));
    setSelectedId(firstId);
    setForm(profileToForm(base.profiles[firstId]));
    setRawText(JSON.stringify(base, null, 2));
    setSaved(false);
    setError("");
    onDirtyChange?.(false);
  };

  const inputDisabled = !canWrite || saving;
  const selectedProfile = selectedId ? draft.profiles[selectedId] : null;

  return (
    <div style={{ maxWidth: 1120 }}>
      <ConfigTabIntro
        eyebrow="AI Admin Import"
        title="Service Mapping Profiles"
        description="Structured editor for checkpoint service vocabularies. Import Mode 2 reads this same Firestore document for service-count package decoding."
        status="live"
        metrics={[
          { label: "profiles", value: profileIds.length },
          { label: "selected", value: selectedProfile?.label || selectedId || "none" },
          { label: "packages", value: Object.keys(selectedProfile?.serviceCounts || {}).length },
        ]}
      />

      <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 280px) minmax(0, 1fr)", gap: "var(--z-space-35)", alignItems: "start" }}>
        <div style={{ ...ADMIN_S.cardInset }}>
          <div style={{ ...ADMIN_S.rowBetween, marginBottom: "var(--z-space-25)" }}>
            <FieldLabel>Profiles</FieldLabel>
            <button onClick={addProfile} disabled={inputDisabled} style={{ ...ADMIN_S.btn, ...ADMIN_S.btnPrimary, padding: "var(--z-space-1) var(--z-space-2)", opacity: inputDisabled ? 0.55 : 1 }}>
              Add
            </button>
          </div>
          {profileIds.length === 0 && <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSubtle }}>No profiles yet.</div>}
          {profileIds.map(id => {
            const profile = draft.profiles[id];
            const active = id === selectedId;
            return (
              <button
                key={id}
                onClick={() => selectProfile(id)}
                style={{
                  width: "100%",
                  textAlign: "left",
                  background: active ? ADMIN_COLORS.accentBlueBg : "transparent",
                  border: `1px solid ${active ? ADMIN_COLORS.accentBlueBorder : ADMIN_COLORS.surfaceBorder}`,
                  borderRadius: ADMIN_RADIUS.md,
                  padding: "var(--z-space-25) var(--z-space-25)",
                  marginBottom: "var(--z-space-2)",
                  cursor: "pointer",
                  color: ADMIN_COLORS.textPrimary,
                  fontFamily: ADMIN_TYPE.fontFamily,
                }}
              >
                <div style={{ ...ADMIN_TYPE.md, fontWeight: 700 }}>{profile.label || id}</div>
                <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginTop: "var(--z-space-1)" }}>
                  {(profile.match?.seriesIds || []).join(", ") || "keyword/service match"} - {Object.keys(profile.serviceCounts || {}).length} packages
                </div>
              </button>
            );
          })}
        </div>

        <div style={{ minWidth: 0 }}>
          {selectedProfile ? (
            <div style={{ ...ADMIN_S.cardInset, marginBottom: "var(--z-space-35)" }}>
              <div style={{ ...ADMIN_S.rowBetween, alignItems: "flex-start", gap: "var(--z-space-3)", marginBottom: "var(--z-space-3)" }}>
                <div>
                  <div style={{ ...ADMIN_TYPE.md, fontWeight: 700, color: ADMIN_COLORS.textPrimary }}>Profile Detail</div>
                  <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle }}>Matching rules + service package decoder.</div>
                </div>
                <button onClick={() => deleteProfile(selectedId)} disabled={inputDisabled} style={{ ...ADMIN_S.btn, ...ADMIN_S.btnGhost, color: ADMIN_COLORS.accentRed }}>
                  Delete
                </button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "var(--z-space-3)" }}>
                <ConfigInput disabled={inputDisabled} label="Profile ID" value={form.id} onChange={v => setForm(f => ({ ...f, id: v }))} hint="Stable id, e.g. utmb_service_counts" />
                <ConfigInput disabled={inputDisabled} label="Label" value={form.label} onChange={v => setForm(f => ({ ...f, label: v }))} />
              </div>
              <ConfigInput disabled={inputDisabled} label="Description" value={form.description} onChange={v => setForm(f => ({ ...f, description: v }))} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "var(--z-space-3)" }}>
                <ConfigInput disabled={inputDisabled} label="Series IDs" value={form.seriesIdsText} onChange={v => setForm(f => ({ ...f, seriesIdsText: v }))} hint="Comma-separated, e.g. utmb_world_series" />
                <ConfigInput disabled={inputDisabled} label="Keywords" value={form.keywordsText} onChange={v => setForm(f => ({ ...f, keywordsText: v }))} hint="Comma-separated event/race keywords" />
              </div>
              <ConfigToggle
                label="Match service-count-only imports"
                value={form.serviceCountOnly}
                onChange={value => !inputDisabled && setForm(f => ({ ...f, serviceCountOnly: value }))}
                hint="Use this profile when imported checkpoints contain serviceCount values."
              />
              <button onClick={() => commitFormToDraft()} disabled={inputDisabled} style={{ ...ADMIN_S.btn, ...ADMIN_S.btnPrimary, opacity: inputDisabled ? 0.55 : 1 }}>
                Apply Profile Changes
              </button>
            </div>
          ) : (
            <div style={{ ...ADMIN_S.emptyState, marginBottom: "var(--z-space-35)" }}>Create an import profile to begin.</div>
          )}

          {selectedProfile && (
            <div style={{ ...ADMIN_S.cardInset, marginBottom: "var(--z-space-35)", overflowX: "auto" }}>
              <div style={{ ...ADMIN_S.rowBetween, marginBottom: "var(--z-space-3)" }}>
                <FieldLabel>Service Count Packages</FieldLabel>
                <button onClick={addServiceRow} disabled={inputDisabled} style={{ ...ADMIN_S.btn, ...ADMIN_S.btnPrimary, padding: "var(--z-space-1) var(--z-space-2)", opacity: inputDisabled ? 0.55 : 1 }}>
                  Add Package
                </button>
              </div>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 820 }}>
                <thead>
                  <tr>
                    <th style={permissionTh}>Key</th>
                    <th style={permissionTh}>Label</th>
                    <th style={permissionTh}>Services CSV</th>
                    <th style={permissionTh}>Food</th>
                    <th style={permissionTh}>Drop bag</th>
                    <th style={permissionTh}></th>
                  </tr>
                </thead>
                <tbody>
                  {(form.serviceRows || []).map((row, index) => (
                    <tr key={`${row.key}-${index}`}>
                      <td style={permissionTd}><input value={row.key} disabled={inputDisabled} onChange={e => updateServiceRow(index, { key: e.target.value })} style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)", width: 58 }} /></td>
                      <td style={permissionTd}><input value={row.label} disabled={inputDisabled} onChange={e => updateServiceRow(index, { label: e.target.value })} style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)", minWidth: 180 }} /></td>
                      <td style={permissionTd}><input value={row.servicesText} disabled={inputDisabled} onChange={e => updateServiceRow(index, { servicesText: e.target.value })} style={{ ...ADMIN_S.input, marginBottom: "var(--z-space-0)", minWidth: 240 }} /></td>
                      <td style={permissionTd}><input type="checkbox" disabled={inputDisabled} checked={row.hasRealFood} onChange={e => updateServiceRow(index, { hasRealFood: e.target.checked, hasServices: true })} /></td>
                      <td style={permissionTd}><input type="checkbox" disabled={inputDisabled} checked={row.hasDroppingBag} onChange={e => updateServiceRow(index, { hasDroppingBag: e.target.checked, hasServices: true })} /></td>
                      <td style={permissionTd}><button onClick={() => removeServiceRow(index)} disabled={inputDisabled} style={{ ...ADMIN_S.btn, ...ADMIN_S.btnGhost }}>Remove</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {(form.serviceRows || []).length === 0 && (
                <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSubtle, padding: "calc(var(--z-space-4) + var(--z-space-1)) var(--z-space-0)" }}>No service count packages configured.</div>
              )}
            </div>
          )}

          <div style={{ ...ADMIN_S.cardInset }}>
            <FieldLabel>Advanced JSON</FieldLabel>
            <textarea
              value={rawText}
              onChange={e => { setRawText(e.target.value); setSaved(false); }}
              disabled={inputDisabled}
              spellCheck={false}
              style={{ ...ADMIN_S.input, minHeight: 220, resize: "vertical", fontFamily: ADMIN_TYPE.fontMono, fontSize: 11, lineHeight: 1.55, opacity: canWrite ? 1 : 0.75 }}
            />
            <div style={{ ...ADMIN_S.rowBetween, gap: "var(--z-space-25)", flexWrap: "wrap" }}>
              <div style={{ ...ADMIN_TYPE.xs, color: error ? ADMIN_COLORS.accentRed : saved ? ADMIN_COLORS.accentBlue : ADMIN_COLORS.textSubtle }}>
                {error || (saved ? "Saved" : "Raw JSON is advanced mode; click Apply JSON before saving if edited.")}
              </div>
              <button onClick={applyRawJson} disabled={inputDisabled} style={{ ...ADMIN_S.btn, ...ADMIN_S.btnGhost, opacity: inputDisabled ? 0.55 : 1 }}>
                Apply JSON
              </button>
            </div>
          </div>
        </div>
      </div>

      <SaveBar
        onSave={handleSave}
        onReset={handleReset}
        saving={saving}
        saved={saved}
        dirty={dirty}
        error={error}
        disabled={!canWrite}
      />
    </div>
  );
}

function ImportProfilesTab({ config, onSave, canWrite, onDirtyChange }) {
  const baseText = JSON.stringify(config || { profiles: {} }, null, 2);
  const [text, setText] = useState(baseText);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setText(baseText);
    setError("");
    setSaved(false);
  }, [baseText]);

  useEffect(() => {
    onDirtyChange?.(text !== baseText);
  }, [text, baseText, onDirtyChange]);

  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null;
  }

  const profiles = parsed?.profiles && typeof parsed.profiles === "object"
    ? Object.values(parsed.profiles).filter(Boolean)
    : [];

  async function handleSave() {
    setError("");
    setSaved(false);
    let payload;
    try {
      payload = JSON.parse(text);
    } catch (e) {
      setError(`Invalid JSON: ${e.message}`);
      return;
    }
    if (!payload || typeof payload !== "object" || !payload.profiles) {
      setError("Import profiles must be a JSON object with a profiles map.");
      return;
    }
    await onSave("importProfiles", payload);
    setText(JSON.stringify(payload, null, 2));
    setSaved(true);
  }

  return (
    <div style={{ maxWidth: 980 }}>
      <div style={{ marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" }}>
        <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.accentAmber, letterSpacing: "0.16em", textTransform: "uppercase", marginBottom: "var(--z-space-1)" }}>
          Import Profiles
        </div>
        <h2 style={{ ...ADMIN_TYPE.lg, margin: 0, color: ADMIN_COLORS.textPrimary }}>Service Mapping Profiles</h2>
        <p style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textMuted, margin: "var(--z-space-1) var(--z-space-0) var(--z-space-0)", maxWidth: 640 }}>
          Source-of-truth for import-specific vocabularies, including UTMB-style checkpoint service counts.
        </p>
      </div>

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
        gap: "var(--z-space-3)",
        marginBottom: "var(--z-space-35)",
      }}>
        {profiles.map(profile => (
          <div key={profile.id || profile.label} style={{ ...ADMIN_S.cardInset }}>
            <div style={{ ...ADMIN_TYPE.md, fontWeight: 700, color: ADMIN_COLORS.textPrimary }}>
              {profile.label || profile.id}
            </div>
            <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.textSubtle, marginTop: "var(--z-space-1)" }}>
              {(profile.match?.seriesIds || []).join(", ") || "keyword match"} · {Object.keys(profile.serviceCounts || {}).length} service packages
            </div>
          </div>
        ))}
      </div>

      <div style={{ ...ADMIN_S.cardInset }}>
        <FieldLabel>Profile JSON</FieldLabel>
        <textarea
          value={text}
          onChange={e => { setText(e.target.value); setSaved(false); }}
          disabled={!canWrite}
          spellCheck={false}
          style={{
            ...ADMIN_S.input,
            minHeight: 420,
            resize: "vertical",
            fontFamily: ADMIN_TYPE.fontMono,
            fontSize: 11,
            lineHeight: 1.55,
            opacity: canWrite ? 1 : 0.75,
          }}
        />
        <div style={{ ...ADMIN_S.rowBetween, gap: "var(--z-space-25)", flexWrap: "wrap" }}>
          <div style={{ ...ADMIN_TYPE.xs, color: error ? ADMIN_COLORS.accentRed : saved ? ADMIN_COLORS.accentBlue : ADMIN_COLORS.textSubtle }}>
            {error || (saved ? "Saved" : canWrite ? "Edit profiles here; Import Mode 2 reads this document." : "Read-only. Requires config:write to edit.")}
          </div>
          <button
            onClick={handleSave}
            disabled={!canWrite}
            style={{ ...ADMIN_S.btn, ...ADMIN_S.btnPrimary, opacity: canWrite ? 1 : 0.5 }}
          >
            Save Import Profiles
          </button>
        </div>
      </div>
    </div>
  );
}


// ─── Integrations Tab ─────────────────────────────────────────────────────────
// Provider readiness panel — configure per-provider credentials + platform toggle.
// Firestore: adminConfig/integrations
// When API credentials arrive: admin checks "Credentials configured" → toggles
// "Platform enabled" → S4 implementation reads this to show connect button to users.

const INTEGRATION_PROVIDERS = [
  {
    id: "garmin", label: "Garmin", rank: 1, aiAllowed: true,
    phase: "D4-INT-S4", implemented: false, color: "#005EB8",
    devPortal: "https://developer.garmin.com/",
    devPortalLabel: "Garmin Developer Portal",
    attribution: '"Garmin [device model]" attribution required',
    paidNote: null,
    approvalLabel: "Developer Program — approval required",
  },
  {
    id: "coros", label: "COROS", rank: 2, aiAllowed: true,
    phase: "D4-INT-S4", implemented: false, color: "#E8173A",
    devPortal: "https://developer.coros.com/",
    devPortalLabel: "COROS Developer Portal",
    attribution: null,
    paidNote: null,
    approvalLabel: "API Application — approval required",
  },
  {
    id: "suunto", label: "Suunto", rank: 3, aiAllowed: true,
    phase: "D5+", implemented: false, color: "#4D9BF0",
    devPortal: "https://www.suunto.com/en-us/microsite_suuntoapp/sports-api/",
    devPortalLabel: "Suunto Sports API",
    attribution: null,
    paidNote: null,
    approvalLabel: "Partner API — partner-only, phase D5+",
  },
  {
    id: "strava", label: "Strava", rank: 4, aiAllowed: false,
    phase: "D4-INT-S2", implemented: true, color: "#FC4C02",
    devPortal: "https://www.strava.com/settings/api",
    devPortalLabel: "Strava API Settings",
    attribution: '"Powered by Strava" logo required',
    paidNote: "User subscription required from 30/06/2026",
    approvalLabel: null,
  },
];

const INT_DOC_ID  = "integrations";
const INT_DOC_REF = () => doc(db, "adminConfig", INT_DOC_ID);

const INT_DEFAULTS = {
  garmin:  { credentialsConfigured: false, platformEnabled: false },
  coros:   { credentialsConfigured: false, platformEnabled: false },
  suunto:  { credentialsConfigured: false, platformEnabled: false },
  strava:  { credentialsConfigured: true,  platformEnabled: true, aiAllowedOverride: false },
};

function normalizeIntegrations(data = {}) {
  const out = {};
  for (const p of INTEGRATION_PROVIDERS) {
    out[p.id] = { ...INT_DEFAULTS[p.id], ...(data[p.id] ?? {}) };
  }
  return out;
}

function IntegrationProviderCard({ provider, state, onChange, canWrite }) {
  const { credentialsConfigured, platformEnabled } = state;
  const isReady   = credentialsConfigured && platformEnabled;
  const isPartial = credentialsConfigured && !platformEnabled;

  const statusColor = isReady   ? "#00C896"
                    : isPartial ? "#F5A623"
                    : ADMIN_COLORS.textSubtle;
  const statusLabel = isReady   ? "● Active"
                    : isPartial ? "○ Credentials ready — not enabled"
                    : "○ Awaiting credentials";

  return (
    <div style={{
      background: ADMIN_COLORS.surfaceCard,
      border: `1px solid ${provider.implemented ? provider.color + "40" : ADMIN_COLORS.surfaceBorder}`,
      borderRadius: ADMIN_RADIUS.card, padding: "calc(var(--z-space-4) + var(--z-space-1)) calc(var(--z-space-4) + var(--z-space-1))", marginBottom: "var(--z-space-3)",
    }}>
      {/* Header row */}
      <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-25)", marginBottom: "var(--z-space-25)" }}>
        {/* Rank */}
        <span style={{
          fontSize: 10, fontFamily: "var(--z-font-body)", letterSpacing: "0.08em",
          color: provider.color, border: `1px solid ${provider.color}60`,
          borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-05) var(--z-space-15)",
        }}>#{provider.rank}</span>

        {/* Name */}
        <span style={{ ...ADMIN_TYPE.label, color: provider.color, fontSize: 15, fontWeight: 600 }}>
          {provider.label}
        </span>

        {/* AI badge */}
        <span style={{
          fontSize: 10, fontFamily: "var(--z-font-body)", letterSpacing: "0.06em",
          color: provider.aiAllowed ? "#00C896" : "#FF6B6B",
          border: `1px solid ${provider.aiAllowed ? "#00C89640" : "#FF6B6B40"}`,
          borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-05) var(--z-space-15)",
        }}>
          {provider.aiAllowed ? "AI ✓" : "AI ✗"}
        </span>

        {/* Phase badge */}
        <span style={{
          fontSize: 10, fontFamily: "var(--z-font-body)", letterSpacing: "0.06em",
          color: ADMIN_COLORS.textSubtle, marginLeft: "auto",
        }}>{provider.phase}</span>
      </div>

      {/* Status */}
      <div style={{ ...ADMIN_TYPE.base, fontSize: 12, color: statusColor, marginBottom: "var(--z-space-3)" }}>
        {statusLabel}
      </div>

      {/* Meta notes */}
      {(provider.approvalLabel || provider.paidNote || provider.attribution) && (
        <div style={{ marginBottom: "var(--z-space-35)", display: "flex", flexDirection: "column", gap: "var(--z-space-1)" }}>
          {provider.approvalLabel && (
            <span style={{ ...ADMIN_TYPE.base, fontSize: 11, color: ADMIN_COLORS.textSubtle }}>
              ⚠ {provider.approvalLabel}
            </span>
          )}
          {provider.paidNote && (
            <span style={{ ...ADMIN_TYPE.base, fontSize: 11, color: "#F5A623" }}>
              💳 {provider.paidNote}
            </span>
          )}
          {provider.attribution && (
            <span style={{ ...ADMIN_TYPE.base, fontSize: 11, color: ADMIN_COLORS.textSubtle }}>
              © {provider.attribution}
            </span>
          )}
        </div>
      )}

      {/* Toggles */}
      <div style={{ display: "flex", gap: "var(--z-space-5)", marginBottom: "var(--z-space-35)" }}>
        {[
          ["credentialsConfigured", "Credentials configured"],
          ["platformEnabled",       "Platform enabled for users"],
        ].map(([field, label]) => (
          <label key={field} style={{
            display: "flex", alignItems: "center", gap: "var(--z-space-2)", cursor: canWrite ? "pointer" : "default",
          }}>
            <input
              type="checkbox"
              checked={state[field] ?? false}
              disabled={!canWrite}
              onChange={e => onChange(provider.id, field, e.target.checked)}
              style={{ accentColor: provider.color, width: 14, height: 14 }}
            />
            <span style={{ ...ADMIN_TYPE.base, fontSize: 12,
              color: state[field] ? ADMIN_COLORS.textPrimary : ADMIN_COLORS.textSubtle }}>
              {label}
            </span>
          </label>
        ))}
      </div>

      {/* Strava AI override — only shown for Strava card */}
      {provider.id === "strava" && (
        <div style={{ marginBottom: "var(--z-space-35)", padding: "var(--z-space-25) var(--z-space-3)",
          background: state.aiAllowedOverride ? "#00C89610" : "#FF6B6B0A",
          border: `1px solid ${state.aiAllowedOverride ? "#00C89640" : "#FF6B6B30"}`,
          borderRadius: "var(--z-radius-sm)",
        }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: "var(--z-space-25)" }}>
            {/* Toggle pill */}
            <button
              disabled={!canWrite}
              onClick={() => canWrite && onChange(provider.id, "aiAllowedOverride", !(state.aiAllowedOverride ?? false))}
              style={{
                flexShrink: 0, marginTop: "var(--z-space-05)",
                width: 36, height: 20, borderRadius: "var(--z-radius-lg)", border: "none",
                background: state.aiAllowedOverride ? "#00C896" : "#2D3A4F",
                cursor: canWrite ? "pointer" : "default",
                position: "relative", transition: "background 0.2s",
              }}
            >
              <span style={{
                position: "absolute", top: 3,
                left: state.aiAllowedOverride ? 18 : 3,
                width: 14, height: 14, borderRadius: "50%",
                background: state.aiAllowedOverride ? "#0A1A2A" : "#5A7A72",
                transition: "left 0.2s",
              }}/>
            </button>
            <div>
              <span style={{ ...ADMIN_TYPE.base, fontSize: 12,
                color: state.aiAllowedOverride ? "#00C896" : ADMIN_COLORS.textSubtle }}>
                AI/ML override — allow Strava data in ZenX engines
              </span>
              <div style={{ ...ADMIN_TYPE.base, fontSize: 11, color: ADMIN_COLORS.textSubtle, marginTop: "var(--z-space-1)" }}>
                Default: OFF (Strava API terms prohibit AI/ML use).
                Only enable if Strava officially removes this restriction.
                {state.aiAllowedOverride && (
                  <span style={{ color: "#EF9F27", marginLeft: 6 }}>
                    ⚠ Override active — new activities will be written aiAllowed:true
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dev portal link */}
      <a href={provider.devPortal} target="_blank" rel="noopener noreferrer" style={{
        ...ADMIN_TYPE.base, fontSize: 11, color: provider.color,
        textDecoration: "none", letterSpacing: "0.04em",
      }}>
        ↗ {provider.devPortalLabel}
      </a>
    </div>
  );
}

function IntegrationsTab({ canWrite = false }) {
  const [form,    setForm]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving,  setSaving]  = useState(null);  // provider id being saved
  const [error,   setError]   = useState(null);

  useEffect(() => {
    setLoading(true);
    getDoc(INT_DOC_REF())
      .then(snap => setForm(normalizeIntegrations(snap.exists() ? snap.data() : {})))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleToggle = async (providerId, field, value) => {
    if (!canWrite) return;
    const next = { ...form, [providerId]: { ...form[providerId], [field]: value } };
    setForm(next);
    setSaving(providerId);
    setError(null);
    try {
      await setDoc(INT_DOC_REF(), next, { merge: true });
    } catch (e) {
      setError(e.message);
      setForm(form); // revert on error
    } finally {
      setSaving(null);
    }
  };

  if (loading) return (
    <div style={{ padding: "var(--z-space-6)", color: ADMIN_COLORS.textSubtle, ...ADMIN_TYPE.base }}>
      Loading integrations…
    </div>
  );

  return (
    <div style={{ maxWidth: 1120 }}>
      <ConfigTabIntro
        eyebrow="Device Providers"
        title="Provider Integrations"
        description="Configure which device providers are active on the platform. Credentials are checked before enabling platform access; AI/ML eligibility remains governed by providerPolicy.js."
        status="live"
        metrics={[
          { label: "providers", value: INTEGRATION_PROVIDERS.length },
          { label: "ai allowed", value: INTEGRATION_PROVIDERS.filter(provider => provider.aiAllowed).length },
          { label: "enabled", value: form ? Object.values(form).filter(item => item?.platformEnabled).length : 0 },
        ]}
      />
      {/* AI firewall note */}
      <div style={{
        background: "#FF6B6B0D", border: "1px solid #FF6B6B30",
        borderRadius: ADMIN_RADIUS.card, padding: "var(--z-space-25) var(--z-space-35)", marginBottom: "calc(var(--z-space-4) + var(--z-space-1))", marginTop: "var(--z-space-4)",
      }}>
        <span style={{ ...ADMIN_TYPE.base, fontSize: 11, color: "#FF6B6B" }}>
          ✗ AI-blocked providers (Strava): data stored for display only.
          Activities are transformed to <code style={{ fontFamily: "var(--z-font-body)" }}>sessionSignals</code> (aiAllowed:true) before entering the Signal → Prediction → Coach pipeline.
        </span>
      </div>

      {error && (
        <div style={{ background: "#FF4D4D18", border: "1px solid #FF4D4D40",
          borderRadius: ADMIN_RADIUS.card, padding: "var(--z-space-25) var(--z-space-35)", marginBottom: "var(--z-space-4)",
          ...ADMIN_TYPE.base, fontSize: 12, color: "#FF6B6B" }}>
          {error}
        </div>
      )}

      {/* Provider cards */}
      {form && (
        <ConfigCardGrid min={340}>
          {INTEGRATION_PROVIDERS.map(provider => (
            <IntegrationProviderCard
              key={provider.id}
              provider={provider}
              state={form[provider.id]}
              onChange={handleToggle}
              canWrite={canWrite && saving !== provider.id}
            />
          ))}
        </ConfigCardGrid>
      )}

      {!canWrite && (
        <div style={{ ...ADMIN_TYPE.base, fontSize: 11, color: ADMIN_COLORS.textSubtle, marginTop: "var(--z-space-2)" }}>
          Read-only — config write access required to modify.
        </div>
      )}
    </div>
  );
}

const CONFIG_TABS = [
  { id: "general",      label: "General",         status: "live",    desc: "System defaults, thresholds and maintenance switches" },
  { id: "milestones",   label: "Milestones",      status: "live",    desc: "Race data deadline templates by series" },
  { id: "dashboard",    label: "Dashboard",       status: "live",    desc: "Admin dashboard widget visibility and aggregate rebuild" },
  { id: "permissions",  label: "Permissions",     status: "live",    desc: "Role matrix and staff assignment" },
  { id: "integrations", label: "Integrations",    status: "live",    desc: "Provider policy and sync readiness controls" },
  { id: "datalog",      label: "DataLog",         status: "live",    desc: "Audit granularity for race data writes" },
  { id: "registry",     label: "Registry",        status: "live",    desc: "Continents, countries and series registry" },
  { id: "seed",         label: "Data Utilities",  status: "ops",     desc: "Safe admin backfills, dry-runs and seed utilities" },
  { id: "import",       label: "Import Profiles", status: "live",    desc: "AI import matching profiles and service count packages" },
  { id: "affiliate",    label: "Affiliate",       status: "planned", desc: "Partner readiness gates and future server-proxy tracking" },
];

const CONFIG_STATUS_META = {
  live:    { label: "LIVE",    color: ADMIN_COLORS.accentBlue,  bg: ADMIN_COLORS.accentBlueBg,  border: ADMIN_COLORS.accentBlueBorder },
  ops:     { label: "OPS",     color: ADMIN_COLORS.accentPurple, bg: ADMIN_COLORS.accentPurpleBg, border: "rgba(167,139,201,0.30)" },
  planned: { label: "PLANNED", color: ADMIN_COLORS.accentAmber, bg: ADMIN_COLORS.accentAmberBg, border: ADMIN_COLORS.accentAmberBorder },
  blocked: { label: "BLOCKED", color: ADMIN_COLORS.accentRed,   bg: ADMIN_COLORS.accentRedBg,   border: ADMIN_COLORS.accentRedBorder },
};

function ConfigHealthStat({ label, value, color }) {
  return (
    <div style={{
      background: ADMIN_COLORS.surfaceSunken,
      border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
      borderRadius: ADMIN_RADIUS.md,
      padding: "var(--z-space-25) var(--z-space-25)",
      minWidth: 0,
    }}>
      <div style={{ color, fontSize: 18, lineHeight: 1, fontWeight: 700, fontFamily: ADMIN_TYPE.fontMono }}>
        {value}
      </div>
      <div style={{
        ...ADMIN_TYPE.xs,
        color: ADMIN_COLORS.textSubtle,
        marginTop: "var(--z-space-15)",
        fontFamily: ADMIN_TYPE.fontMono,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      }}>
        {label}
      </div>
    </div>
  );
}

export default function AdminConfigTab({ can = () => true, initialTab = "general", registryMode = "country" }) {
  const [active,  setActive]  = useState(initialTab || "general");
  const [config,  setConfig]  = useState({});
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seeded,  setSeeded]  = useState(false);
  const [seedErr, setSeedErr] = useState(null);
  const [dirtyByTab, setDirtyByTab] = useState({});
  const [viewportWidth, setViewportWidth] = useState(
    typeof window === "undefined" ? 1440 : window.innerWidth
  );

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (initialTab) setActive(initialTab);
  }, [initialTab]);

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

  const noConfig = !config.system || !config.milestones || !config.dashboardWidgets || !config.permissions || !config.dataLogConfig || !config.importProfiles || !config.affiliate;
  const activeTab = CONFIG_TABS.find(tab => tab.id === active) ?? CONFIG_TABS[0];
  const activeStatus = CONFIG_STATUS_META[activeTab.status] ?? CONFIG_STATUS_META.live;
  const configHealth = {
    total: CONFIG_TABS.length,
    live: CONFIG_TABS.filter(tab => tab.status === "live").length,
    ops: CONFIG_TABS.filter(tab => tab.status === "ops").length,
    planned: CONFIG_TABS.filter(tab => tab.status === "planned").length,
    missingDocs: [
      ["system", config.system],
      ["milestones", config.milestones],
      ["dashboardWidgets", config.dashboardWidgets],
      ["permissions", config.permissions],
      ["dataLogConfig", config.dataLogConfig],
      ["importProfiles", config.importProfiles],
      ["affiliate", config.affiliate],
    ].filter(([, value]) => !value).map(([key]) => key),
  };

  return (
    <div style={{ display: "flex", height: "100%", fontFamily: ADMIN_TYPE.fontFamily, color: ADMIN_COLORS.textPrimary }}>

      {/* Left sub-nav */}
      <div style={{
        width: viewportWidth < 980 ? 122 : 176, flexShrink: 0,
        borderRight: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
        background: ADMIN_COLORS.sidebarBg,
        padding: "var(--z-space-4) var(--z-space-0)",
        maxHeight: "100%",
        overflowY: "auto",
        overflowX: "hidden",
        WebkitOverflowScrolling: "touch",
        overscrollBehavior: "contain",
        scrollbarGutter: "stable",
      }}>
        {CONFIG_TABS.map(tab => {
          const isActive = active === tab.id;
          const statusMeta = CONFIG_STATUS_META[tab.status] ?? CONFIG_STATUS_META.live;
          return (
            <button
              key={tab.id}
              onClick={() => !tab.locked && handleTabChange(tab.id)}
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                width: "100%", padding: viewportWidth < 980 ? "8px 10px" : "8px 16px",
                background: isActive ? ADMIN_COLORS.sidebarActive : "none",
                border: "none",
                borderLeft: isActive ? `3px solid ${ADMIN_COLORS.sidebarAccent}` : "3px solid transparent",
                textAlign: "left",
                cursor: tab.locked ? "default" : "pointer",
                color: tab.locked ? ADMIN_COLORS.textSubtle
                  : isActive ? ADMIN_COLORS.sidebarTextActive
                  : ADMIN_COLORS.sidebarText,
                fontSize: viewportWidth < 980 ? 12 : 13,
                fontFamily: ADMIN_TYPE.fontFamily,
                fontWeight: isActive ? 600 : 400,
                transition: "background 0.1s, color 0.1s",
              }}
            >
              <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{tab.label}{dirtyByTab[tab.id] ? " *" : ""}</span>
              {tab.locked ? (
                <span style={{
                  ...ADMIN_TYPE.xs,
                  color: ADMIN_COLORS.textSubtle,
                  background: ADMIN_COLORS.surfaceSunken,
                  padding: "var(--z-space-05) var(--z-space-15)",
                  borderRadius: ADMIN_RADIUS.sm,
                  fontFamily: ADMIN_TYPE.fontMono,
                }}>
                  {tab.phase}
                </span>
              ) : (
                <span style={{
                  ...ADMIN_TYPE.xs,
                  color: statusMeta.color,
                  background: statusMeta.bg,
                  border: `1px solid ${statusMeta.border}`,
                  padding: viewportWidth < 980 ? "1px 4px" : "1px 5px",
                  borderRadius: ADMIN_RADIUS.sm,
                  fontFamily: ADMIN_TYPE.fontMono,
                  fontSize: viewportWidth < 980 ? 8 : 9,
                  marginLeft: 8,
                  flexShrink: 0,
                }}>
                  {statusMeta.label}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Right content */}
      <div style={{
        flex: 1,
        minWidth: 0,
        padding: viewportWidth < 980 ? "18px 16px 40px" : "22px 26px",
        overflowY: "auto",
        overflowX: "hidden",
        background: ADMIN_COLORS.pageBg,
      }}>

        <div style={{
          ...ADMIN_S.card,
          marginBottom: "calc(var(--z-space-4) + var(--z-space-1))",
          display: "grid",
          gridTemplateColumns: viewportWidth < 1100 ? "1fr" : "1.5fr 1fr",
          gap: "var(--z-space-35)",
          alignItems: "center",
        }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-2)", marginBottom: "var(--z-space-15)", flexWrap: "wrap" }}>
              <h2 style={{ ...ADMIN_TYPE.h2, margin: 0 }}>Admin Config</h2>
              <span style={{
                ...ADMIN_TYPE.xs,
                color: activeStatus.color,
                background: activeStatus.bg,
                border: `1px solid ${activeStatus.border}`,
                borderRadius: ADMIN_RADIUS.pill,
                padding: "var(--z-space-1) var(--z-space-2)",
                fontFamily: ADMIN_TYPE.fontMono,
              }}>
                {activeStatus.label}
              </span>
              {hasUnsavedChanges && (
                <span style={{
                  ...ADMIN_TYPE.xs,
                  color: ADMIN_COLORS.accentAmber,
                  background: ADMIN_COLORS.accentAmberBg,
                  border: `1px solid ${ADMIN_COLORS.accentAmberBorder}`,
                  borderRadius: ADMIN_RADIUS.pill,
                  padding: "var(--z-space-1) var(--z-space-2)",
                  fontFamily: ADMIN_TYPE.fontMono,
                }}>
                  UNSAVED
                </span>
              )}
            </div>
            <div style={{ ...ADMIN_TYPE.base, color: ADMIN_COLORS.textMuted, lineHeight: 1.6 }}>
              {activeTab.desc}
            </div>
          </div>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: "var(--z-space-2)",
          }}>
            <ConfigHealthStat label="Live" value={configHealth.live} color={ADMIN_COLORS.accentBlue} />
            <ConfigHealthStat label="Ops" value={configHealth.ops} color={ADMIN_COLORS.accentPurple} />
            <ConfigHealthStat label="Planned" value={configHealth.planned} color={ADMIN_COLORS.accentAmber} />
            <ConfigHealthStat label="Missing" value={configHealth.missingDocs.length} color={configHealth.missingDocs.length ? ADMIN_COLORS.accentRed : ADMIN_COLORS.accentBlue} />
          </div>
        </div>

        {/* Seed prompt */}
        {noConfig && (
          <div style={{
            ...ADMIN_S.rowBetween,
            background: ADMIN_COLORS.accentAmberBg,
            border: `1px solid ${ADMIN_COLORS.accentAmberBorder}`,
            borderRadius: ADMIN_RADIUS.lg,
            padding: "var(--z-space-3) var(--z-space-4)",
            marginBottom: "var(--z-space-5)",
            alignItems: "flex-start",
          }}>
            <div>
              <div style={{ ...ADMIN_TYPE.md, fontWeight: 600, color: ADMIN_COLORS.accentAmber, marginBottom: "var(--z-space-1)" }}>
                Config missing or incomplete
              </div>
              <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textMuted }}>
                Seed default config values for any missing Config System docs.
              </div>
              {seedErr && <div style={{ ...ADMIN_TYPE.xs, color: ADMIN_COLORS.accentRed, marginTop: "var(--z-space-1)" }}>{seedErr}</div>}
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

        {active === "general"     && <GeneralTab          config={config.system}           onSave={handleSave} onDirtyChange={dirty => setTabDirty("general", dirty)} viewportWidth={viewportWidth} />}
        {active === "milestones"  && <MilestonesTab       config={config.milestones}       onSave={handleSave} onDirtyChange={dirty => setTabDirty("milestones", dirty)} />}
        {active === "dashboard"   && <DashboardWidgetsTab config={config.dashboardWidgets} onSave={handleSave} onDirtyChange={dirty => setTabDirty("dashboard", dirty)} />}
        {active === "permissions" && (
          can("config", "write")
            ? <PermissionsTab config={config.permissions} onSave={handleSave} onDirtyChange={dirty => setTabDirty("permissions", dirty)} />
            : <LockedTab label="Permissions require config write access" phase="ADMIN" />
        )}
        {active === "integrations" && (
          <IntegrationsTab canWrite={can("config", "write")} />
        )}
        {active === "datalog"     && (
          <DataLogTab
            config={config.dataLogConfig}
            onSave={handleSave}
            canWrite={can("config", "write")}
            onDirtyChange={dirty => setTabDirty("datalog", dirty)}
          />
        )}
        {active === "registry"    && <RegistryTab canWrite={can("config", "write")} initialEditorMode={registryMode} />}
        {active === "seed"        && (
          can("seed", "read")
            ? <AdminSeedTab db={db} can={can} />
            : <LockedTab label="Data Utilities require seed access" phase="ADMIN" />
        )}
        {active === "import"      && (
          <ImportProfilesStructuredTab
            config={config.importProfiles}
            onSave={handleSave}
            canWrite={can("config", "write")}
            onDirtyChange={dirty => setTabDirty("import", dirty)}
          />
        )}
        {active === "affiliate"   && (
          <AffiliateTab
            config={config.affiliate}
            onSave={handleSave}
            canWrite={can("config", "write")}
            onDirtyChange={dirty => setTabDirty("affiliate", dirty)}
          />
        )}
      </div>
    </div>
  );
}

function normalizeDataLogConfig(config = {}) {
  const levels = { ...DEFAULT_DATA_LOG_CONFIG.levels, ...(config?.levels ?? {}) };
  const features = { ...DEFAULT_DATA_LOG_CONFIG.features, ...(config?.features ?? {}) };
  Object.keys(features).forEach(featureKey => {
    const feature = features[featureKey] ?? {};
    features[featureKey] = {
      enabled: feature.enabled !== false,
      level: levels[feature.level] ? feature.level : "full",
    };
  });

  const overrides = {};
  Object.entries(config?.overrides ?? {}).forEach(([key, override]) => {
    const normalizedKey = String(key || "").trim();
    if (!normalizedKey) return;
    overrides[normalizedKey] = {
      level: levels[override?.level] ? override.level : "full",
    };
  });

  return { features, levels, overrides };
}
