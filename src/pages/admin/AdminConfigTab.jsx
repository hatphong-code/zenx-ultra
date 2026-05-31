// src/pages/admin/AdminConfigTab.jsx
// ZenX Ultra — Config System MVP
// Design: Topo Atlas dark — tokens from adminTokens.js
// Phase D3: General + Milestones tabs (live)
// Phase D4: Permissions + DataLog (locked)
// Phase D5: Registry + Import Profiles (locked)

import { useState, useEffect } from "react";
import {
  ADMIN_COLORS, ADMIN_S, ADMIN_TYPE, ADMIN_RADIUS,
} from "./adminTokens";
import {
  loadAllAdminConfig, saveAdminConfig, seedAdminConfig,
} from "../../lib/db/adminSummaryDb";

// ── Shared sub-components ─────────────────────────────────────────────────────

function FieldLabel({ children }) {
  return <div style={{ ...ADMIN_TYPE.label, marginBottom: 6 }}>{children}</div>;
}

function ConfigInput({ label, value, onChange, type = "text", hint }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <FieldLabel>{label}</FieldLabel>
      <input
        type={type}
        value={value ?? ""}
        onChange={e => onChange(type === "number" ? Number(e.target.value) : e.target.value)}
        style={{ ...ADMIN_S.input, marginBottom: 0 }}
      />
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

function SaveBar({ onSave, saving, saved, error }) {
  return (
    <div style={{
      ...ADMIN_S.rowBetween,
      justifyContent: "flex-end",
      marginTop: 20, paddingTop: 14,
      borderTop: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    }}>
      {error && <span style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.accentRed, marginRight: "auto" }}>{error}</span>}
      {saved && !saving && <span style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.accentBlue }}>✓ Saved</span>}
      <button
        onClick={onSave}
        disabled={saving}
        style={{
          ...ADMIN_S.btn,
          ...ADMIN_S.btnPrimary,
          opacity: saving ? 0.6 : 1,
          cursor: saving ? "not-allowed" : "pointer",
        }}
      >
        {saving ? "Saving…" : "Save Changes"}
      </button>
    </div>
  );
}

// ── General tab ───────────────────────────────────────────────────────────────
function GeneralTab({ config, onSave }) {
  const [form,   setForm]   = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved,  setSaved]  = useState(false);
  const [error,  setError]  = useState(null);

  useEffect(() => {
    if (config) setForm(JSON.parse(JSON.stringify(config)));
  }, [config]);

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
    setSaving(true); setError(null);
    try { await onSave("system", form, false); setSaved(true); }
    catch (e) { setError(e.message); }
    setSaving(false);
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
            hint="Default: 2% — distance values within this delta are flagged as conflict"
          />
          <ConfigInput
            label="Elevation Conflict Threshold (%)"
            type="number"
            value={((form.conflictThresholds?.elevationGain ?? 0.05) * 100).toFixed(1)}
            onChange={v => set("conflictThresholds.elevationGain", Number(v) / 100)}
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

      <SaveBar onSave={handleSave} saving={saving} saved={saved} error={error} />
    </div>
  );
}

// ── Milestones tab ────────────────────────────────────────────────────────────
const PHASE_OPTIONS    = ["race_book", "gpx_track", "gpx_complete", "conflicts_resolved", "gear_confirmed"];
const PRIORITY_OPTIONS = ["low", "medium", "high", "critical"];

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

function MilestonesTab({ config, onSave }) {
  const [templates, setTemplates] = useState(null);
  const [saving,    setSaving]    = useState(false);
  const [saved,     setSaved]     = useState(false);
  const [error,     setError]     = useState(null);
  const [newId,     setNewId]     = useState("");

  useEffect(() => {
    if (config?.templates) setTemplates(JSON.parse(JSON.stringify(config.templates)));
  }, [config]);

  const handleSave = async () => {
    setSaving(true); setError(null);
    try { await onSave("milestones", { templates }, false); setSaved(true); }
    catch (e) { setError(e.message); }
    setSaving(false);
  };

  const addSeries = () => {
    const id = newId.trim().toLowerCase().replace(/\s+/g, "_");
    if (!id || templates[id]) return;
    setTemplates(prev => ({ ...prev, [id]: [{ phase: "race_book", daysBeforeRace: 30, priority: "medium" }] }));
    setNewId(""); setSaved(false);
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

      <SaveBar onSave={handleSave} saving={saving} saved={saved} error={error} />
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
  { id: "raceCalendar",    label: "Race Calendar",      desc: "Timeline by month — needs complete startDate data",dataReady: false },
  { id: "affiliateStats",  label: "Affiliate Stats",    desc: "Click & conversion tracking — Phase D4+",          dataReady: false },
];

const DEFAULT_WIDGETS = {
  statCards: true, pipelineBar: true, missingData: true,
  milestoneAlerts: true, activityStream: true,
  contributors: false, geography: false,
  userStats: false, gearRegistry: false,
  raceCalendar: false, affiliateStats: false,
};

function DashboardWidgetsTab({ config, onSave }) {
  const saved_cfg = config?.widgets || {};
  const [form,   setForm]   = useState({ ...DEFAULT_WIDGETS, ...saved_cfg });
  const [saving, setSaving] = useState(false);
  const [saved,  setSaved]  = useState(false);
  const [error,  setError]  = useState(null);

  const toggle = (id) => {
    setForm(prev => ({ ...prev, [id]: !prev[id] }));
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true); setError(null);
    try {
      await onSave("dashboardWidgets", { widgets: form }, false);
      setSaved(true);
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const ready   = WIDGET_REGISTRY.filter(w =>  w.dataReady);
  const planned = WIDGET_REGISTRY.filter(w => !w.dataReady);

  return (
    <div style={{ maxWidth: 560 }}>
      <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textSubtle, marginBottom: 20, lineHeight: 1.6 }}>
        Toggle widgets on or off depending on data availability.
        Widgets marked <span style={{ color: ADMIN_COLORS.textSubtle, fontFamily: ADMIN_TYPE.fontMono }}>NOT READY</span> will
        be hidden in the dashboard until enabled.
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
                  style={{
                    width: 40, height: 22, borderRadius: ADMIN_RADIUS.pill,
                    border: "none", flexShrink: 0, cursor: "pointer",
                    background: form[w.id] ? ADMIN_COLORS.accentBlue : ADMIN_COLORS.surfaceBorder,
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

      <SaveBar onSave={handleSave} saving={saving} saved={saved} error={error} />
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
const CONFIG_TABS = [
  { id: "general",    label: "General",         phase: null },
  { id: "milestones", label: "Milestones",       phase: null },
  { id: "dashboard",  label: "Dashboard",        phase: null },
  { id: "permissions",label: "Permissions",      phase: "D4", locked: true },
  { id: "datalog",    label: "DataLog",          phase: "D4", locked: true },
  { id: "registry",   label: "Registry",         phase: "D4", locked: true },
  { id: "import",     label: "Import Profiles",  phase: "D5", locked: true },
];

export default function AdminConfigTab() {
  const [active,  setActive]  = useState("general");
  const [config,  setConfig]  = useState({});
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seeded,  setSeeded]  = useState(false);
  const [seedErr, setSeedErr] = useState(null);

  useEffect(() => {
    setLoading(true);
    loadAllAdminConfig().then(setConfig).finally(() => setLoading(false));
  }, []);

  const handleSave = async (docId, data) => {
    await saveAdminConfig(docId, data, false);
    setConfig(prev => ({ ...prev, [docId]: data }));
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

  const noConfig = !config.system && !config.milestones;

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
              onClick={() => !tab.locked && setActive(tab.id)}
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
              <span>{tab.label}</span>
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
                Config not yet seeded
              </div>
              <div style={{ ...ADMIN_TYPE.sm, color: ADMIN_COLORS.textMuted }}>
                Seed default config values to Firestore to get started.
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

        {active === "general"     && <GeneralTab          config={config.system}           onSave={handleSave} />}
        {active === "milestones"  && <MilestonesTab       config={config.milestones}       onSave={handleSave} />}
        {active === "dashboard"   && <DashboardWidgetsTab config={config.dashboardWidgets} onSave={handleSave} />}
        {active === "permissions" && <LockedTab label="Permissions & Roles"     phase="D4" />}
        {active === "datalog"     && <LockedTab label="DataLog Configuration"   phase="D4" />}
        {active === "registry"    && <LockedTab label="Registry Management"     phase="D4" />}
        {active === "import"      && <LockedTab label="Import Profiles"          phase="D5" />}
      </div>
    </div>
  );
}