// AdminUsersTab.jsx
// v2.0 — dark theme (adminTokens.topo)
// Same imports, same props, same exports. Behavior preserved.
// Adds: search, role filter, row hover, loading skeleton, empty state,
// proper Topo Atlas tokens (no more orphan hex colors).

import { useState, useEffect, useMemo } from "react";
import { getUsers, setUserRole } from "../../lib/db/adminDb";
import { runAdminLearningMigration } from "../../lib/api/adminMigrationApi";
import {
  ADMIN_COLORS,
  ADMIN_S,
  ADMIN_TYPE,
  ADMIN_SHADOW,
} from "./adminTokens";

export default function AdminUsersTab({ db, can = () => true }) {
  const [users, setUsers]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [saving, setSaving]   = useState(null);
  const [hoverId, setHoverId] = useState(null);

  // toolbar state
  const [search, setSearch]   = useState("");
  const [filter, setFilter]   = useState("all"); // all | admin | user

  useEffect(() => {
    if (db) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const list = await getUsers(db);
      list.sort((a, b) => {
        if (a.role === "admin" && b.role !== "admin") return -1;
        if (b.role === "admin" && a.role !== "admin") return 1;
        return (a.email || "").localeCompare(b.email || "");
      });
      setUsers(list);
    } catch (e) {
      console.error(e);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleRole(user) {
    if (!can("users", "write")) return;
    const newRole = user.role === "admin" ? "user" : "admin";
    setSaving(user.id);
    try {
      await setUserRole(db, user.id, newRole);
      setUsers(prev =>
        prev.map(u => (u.id === user.id ? { ...u, role: newRole } : u))
      );
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(null);
    }
  }

  // ── derived ──
  const counts = useMemo(() => {
    const admins = users.filter(u => u.role === "admin").length;
    return { total: users.length, admins, users: users.length - admins };
  }, [users]);

  const filtered = useMemo(() => {
    let list = users;
    if (filter !== "all") {
      list = list.filter(u =>
        filter === "admin" ? u.role === "admin" : u.role !== "admin"
      );
    }
    if (search.trim()) {
      const s = search.toLowerCase();
      list = list.filter(u =>
        (u.email || "").toLowerCase().includes(s) ||
        (u.displayName || "").toLowerCase().includes(s) ||
        (u.id || "").toLowerCase().includes(s)
      );
    }
    return list;
  }, [users, filter, search]);

  // ── render ──
  return (
    <div style={STYLES.root}>
      {/* ─── HEADER ─── */}
      <div style={STYLES.header}>
        <div>
          <div style={STYLES.kicker}>Admin · Access</div>
          <h2 style={STYLES.title}>Users</h2>
        </div>
        <div style={STYLES.statRow}>
          <Stat label="Total"  value={counts.total}  color={ADMIN_COLORS.textPrimary} />
          <Stat label="Admins" value={counts.admins} color={ADMIN_COLORS.accentGreen} />
          <Stat label="Users"  value={counts.users}  color={ADMIN_COLORS.textMuted} />
        </div>
      </div>

      {/* ─── TOOLBAR ─── */}
      <div style={STYLES.toolbar}>
        <div style={STYLES.searchBox}>
          <SearchGlyph color={ADMIN_COLORS.textSubtle} size={13} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search email, name, or UID…"
            style={STYLES.searchInput}
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              style={STYLES.searchClear}
              aria-label="Clear search"
              title="Clear"
            >✕</button>
          )}
        </div>

        <div style={STYLES.segmented}>
          {[
            { id: "all",   label: "All",    n: counts.total  },
            { id: "admin", label: "Admins", n: counts.admins },
            { id: "user",  label: "Users",  n: counts.users  },
          ].map(opt => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => setFilter(opt.id)}
                style={{
                  ...STYLES.segBtn,
                  ...(active ? STYLES.segBtnActive : null),
                }}
              >
                {opt.label}
                <span style={{
                  ...ADMIN_S.countPill,
                  background: active
                    ? "rgba(244,184,96,0.12)"
                    : ADMIN_COLORS.surfaceSunken,
                  color: active
                    ? ADMIN_COLORS.accentGreen
                    : ADMIN_COLORS.textMuted,
                }}>{opt.n}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── BODY ─── */}
      <LearningMigrationPanel canWrite={can("users", "write")} />

      {loading ? (
        <SkeletonRows />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState search={search} filter={filter} />
      ) : (
        <div style={STYLES.tableWrap}>
          <table style={STYLES.table}>
            <thead>
              <tr>
                <th style={STYLES.th}>User</th>
                <th style={STYLES.th}>Role</th>
                <th style={STYLES.th}>Display Name</th>
                <th style={{ ...STYLES.th, textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(u => {
                const isAdmin = u.role === "admin";
                const isHover = hoverId === u.id;
                const isSaving = saving === u.id;
                return (
                  <tr
                    key={u.id}
                    onMouseEnter={() => setHoverId(u.id)}
                    onMouseLeave={() => setHoverId(null)}
                    style={{
                      ...STYLES.tr,
                      background: isHover
                        ? ADMIN_COLORS.surfaceBase
                        : "transparent",
                    }}
                  >
                    <td style={STYLES.td}>
                      <div style={STYLES.userRow}>
                        <Avatar email={u.email} isAdmin={isAdmin} />
                        <div style={{ minWidth: 0 }}>
                          <div style={STYLES.email} title={u.email}>
                            {u.email || "—"}
                          </div>
                          <div style={STYLES.uid} title={u.id}>{u.id}</div>
                        </div>
                      </div>
                    </td>
                    <td style={STYLES.td}>
                      <RoleBadge role={u.role} />
                    </td>
                    <td style={STYLES.td}>
                      <span style={{
                        color: u.displayName
                          ? ADMIN_COLORS.textSecondary
                          : ADMIN_COLORS.textSubtle,
                        fontStyle: u.displayName ? "normal" : "italic",
                      }}>
                        {u.displayName || "—"}
                      </span>
                    </td>
                    <td style={{ ...STYLES.td, textAlign: "right" }}>
                      <RoleToggleBtn
                        isAdmin={isAdmin}
                        saving={isSaving}
                        disabled={!can("users", "write")}
                        onClick={() => toggleRole(u)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────

function LearningMigrationPanel({ canWrite }) {
  const [operations, setOperations] = useState({});
  const definitions = [
    {
      id: "outcomeBaseline",
      title: "Outcome learning baseline",
      description: "Preserves declared pre-ZenX experience before activating learned race counters.",
    },
    {
      id: "predictionCalibration",
      title: "Prediction calibration backfill",
      description: "Builds missing historical learning summaries and athlete calibration profiles.",
    },
  ];

  async function execute(definition, apply) {
    const current = operations[definition.id] || {};
    if (apply) {
      if (!current.dryRunReady) return;
      const accepted = window.confirm(`Apply ${definition.title} to production? The latest dry run reported no errors.`);
      if (!accepted) return;
    }
    setOperations(prev => ({ ...prev, [definition.id]: { ...prev[definition.id], running: apply ? "apply" : "dry", error: null } }));
    try {
      const report = await runAdminLearningMigration(definition.id, { apply });
      const errors = Array.isArray(report.errors) ? report.errors : [];
      setOperations(prev => ({
        ...prev,
        [definition.id]: {
          running: null,
          report,
          error: errors.length ? `${errors.length} record(s) failed; inspect report before retrying.` : null,
          dryRunReady: !apply && errors.length === 0,
          applied: apply && errors.length === 0,
        },
      }));
    } catch (error) {
      setOperations(prev => ({ ...prev, [definition.id]: { ...prev[definition.id], running: null, error: error.message, dryRunReady: false } }));
    }
  }

  return (
    <section style={{ marginBottom: "calc(var(--z-space-4) + var(--z-space-1))", padding: "var(--z-space-4)", border:`1px solid ${ADMIN_COLORS.accentAmberBorder}`, borderRadius: "var(--z-radius-lg)", background:ADMIN_COLORS.surfaceSunken, boxShadow:ADMIN_SHADOW.sm }}>
      <div style={{ display:"flex", justifyContent:"space-between", gap: "var(--z-space-35)", alignItems:"flex-start", flexWrap:"wrap", marginBottom: "var(--z-space-3)" }}>
        <div>
          <div style={{ ...ADMIN_TYPE.caption, color:ADMIN_COLORS.accentAmber, marginBottom: "var(--z-space-15)", letterSpacing:"0.16em" }}>PRODUCTION DATA UTILITIES</div>
          <div style={{ color:ADMIN_COLORS.textPrimary, fontFamily:ADMIN_TYPE.fontDisplay, fontSize:18, fontWeight:700 }}>Learning operations</div>
          <div style={{ color:ADMIN_COLORS.textMuted, fontSize:12, lineHeight:1.55, marginTop: "var(--z-space-1)", maxWidth:620 }}>
            These jobs update athlete learning state. Always run Dry run first; Apply is enabled only after a clean dry run.
          </div>
        </div>
        <span style={{
          color:ADMIN_COLORS.accentAmber,
          background:ADMIN_COLORS.accentAmberBg,
          border:`1px solid ${ADMIN_COLORS.accentAmberBorder}`,
          borderRadius: "var(--z-radius-pill)",
          padding: "var(--z-space-1) var(--z-space-2)",
          fontSize:10,
          fontFamily:ADMIN_TYPE.fontMono,
          whiteSpace:"nowrap",
        }}>
          DRY-RUN REQUIRED
        </span>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(320px, 1fr))", gap: "var(--z-space-3)" }}>
        {definitions.map(definition => {
          const state = operations[definition.id] || {};
          return (
            <div key={definition.id} style={{ padding: "var(--z-space-35)", border:`1px solid ${state.applied ? ADMIN_COLORS.accentGreenBorder : state.dryRunReady ? ADMIN_COLORS.accentAmberBorder : ADMIN_COLORS.surfaceBorder}`, borderRadius: "var(--z-radius-md)", background:ADMIN_COLORS.surfaceBase }}>
              <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap: "var(--z-space-25)", marginBottom: "var(--z-space-15)" }}>
                <div style={{ color:ADMIN_COLORS.textPrimary, fontWeight:700, fontSize:13 }}>{definition.title}</div>
                <span style={{ color:state.applied ? ADMIN_COLORS.accentGreen : state.dryRunReady ? ADMIN_COLORS.accentAmber : ADMIN_COLORS.textSubtle, fontSize:9, fontFamily:ADMIN_TYPE.fontMono, letterSpacing:"0.12em", textTransform:"uppercase" }}>
                  {state.applied ? "Applied" : state.dryRunReady ? "Ready" : "Dry run first"}
                </span>
              </div>
              <div style={{ color:ADMIN_COLORS.textMuted, fontSize:11, lineHeight:1.5, margin: "var(--z-space-15) var(--z-space-0) var(--z-space-25)" }}>{definition.description}</div>
              <div style={{ display:"flex", gap: "var(--z-space-15)", flexWrap:"wrap", marginBottom: "var(--z-space-25)" }}>
                <span style={STYLES.stepPill}>1. Dry run</span>
                <span style={STYLES.stepPill}>2. Review report</span>
                <span style={STYLES.stepPill}>3. Apply</span>
              </div>
              {state.report && <MigrationReport report={state.report} />}
              {state.error && <div style={{ color:ADMIN_COLORS.accentRed, fontSize:11, marginBottom: "var(--z-space-2)" }}>{state.error}</div>}
              {state.applied && <div style={{ color:ADMIN_COLORS.accentGreen, fontSize:11, marginBottom: "var(--z-space-2)" }}>Production apply completed.</div>}
              <div style={{ display:"flex", gap: "var(--z-space-2)" }}>
                <MigrationButton label={state.running === "dry" ? "Running dry run..." : "Dry run"} disabled={!canWrite || Boolean(state.running)} onClick={() => execute(definition, false)} />
                <MigrationButton label={state.running === "apply" ? "Applying..." : "Apply"} danger disabled={!canWrite || Boolean(state.running) || !state.dryRunReady} onClick={() => execute(definition, true)} />
              </div>
            </div>
          );
        })}
      </div>
      {!canWrite && <div style={{ color:ADMIN_COLORS.textSubtle, fontSize:10, marginTop: "var(--z-space-2)" }}>Users write permission is required.</div>}
    </section>
  );
}

function MigrationReport({ report }) {
  const fields = ["users", "eligibleUsers", "migrated", "skipped", "learningBackfilled", "profilesWritten", "activeProfiles", "collectingProfiles"];
  const entries = fields.filter(key => report[key] != null).map(key => [key, report[key]]);
  return (
    <div style={{ display:"flex", flexWrap:"wrap", gap: "var(--z-space-15)", marginBottom: "var(--z-space-25)" }}>
      <span style={{ color:report.dryRun ? ADMIN_COLORS.accentAmber : ADMIN_COLORS.accentGreen, fontSize:10, fontFamily:ADMIN_TYPE.fontMono }}>{report.dryRun ? "DRY RUN" : "APPLIED"}</span>
      {entries.map(([key, value]) => <span key={key} style={{ color:ADMIN_COLORS.textMuted, fontSize:10, fontFamily:ADMIN_TYPE.fontMono }}>{key}: {value}</span>)}
    </div>
  );
}

function MigrationButton({ label, disabled, danger = false, onClick }) {
  const color = danger ? ADMIN_COLORS.accentRed : ADMIN_COLORS.accentGreen;
  return (
    <button onClick={onClick} disabled={disabled} style={{
      ...ADMIN_S.btn, padding: "var(--z-space-15) var(--z-space-25)", fontSize:10, fontFamily:ADMIN_TYPE.fontMono,
      color, background:"transparent", border:`1px solid ${danger ? ADMIN_COLORS.accentRedBorder : ADMIN_COLORS.accentGreenBorder}`,
      opacity:disabled ? 0.4 : 1, cursor:disabled ? "not-allowed" : "pointer",
    }}>{label}</button>
  );
}

function Stat({ label, value, color }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "var(--z-space-05)" }}>
      <div style={{
        fontFamily: ADMIN_TYPE.fontDisplay,
        fontSize: 22, fontWeight: 700, color,
        lineHeight: 1, letterSpacing: "-0.01em",
      }}>{value}</div>
      <div style={{
        ...ADMIN_TYPE.caption,
        color: ADMIN_COLORS.textSubtle,
        fontSize: 9, letterSpacing: "0.18em",
      }}>{label}</div>
    </div>
  );
}

function Avatar({ email, isAdmin }) {
  const initial = (email || "?").trim().charAt(0).toUpperCase();
  return (
    <div style={{
      width: 30, height: 30, flexShrink: 0,
      borderRadius: "var(--z-radius-sm)",
      background: isAdmin
        ? ADMIN_COLORS.accentGreenBg
        : ADMIN_COLORS.surfaceSunken,
      border: `1px solid ${
        isAdmin ? ADMIN_COLORS.accentGreenBorder : ADMIN_COLORS.surfaceBorder
      }`,
      color: isAdmin ? ADMIN_COLORS.accentGreen : ADMIN_COLORS.textMuted,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: ADMIN_TYPE.fontDisplay,
      fontSize: 13, fontWeight: 700,
      letterSpacing: 0,
    }}>{initial}</div>
  );
}

function RoleBadge({ role }) {
  const isAdmin = role === "admin";
  return (
    <span style={{
      ...ADMIN_S.badge,
      background: isAdmin
        ? ADMIN_COLORS.accentGreenBg
        : "rgba(255,255,255,0.04)",
      color: isAdmin ? ADMIN_COLORS.accentGreen : ADMIN_COLORS.textMuted,
      border: `1px solid ${
        isAdmin ? ADMIN_COLORS.accentGreenBorder : ADMIN_COLORS.surfaceBorder
      }`,
    }}>
      {isAdmin && <DotGlyph color={ADMIN_COLORS.accentGreen} />}
      {role || "user"}
    </span>
  );
}

function RoleToggleBtn({ isAdmin, saving, disabled, onClick }) {
  const [hover, setHover] = useState(false);
  const bg = isAdmin
    ? (hover ? "rgba(194,84,80,0.18)" : ADMIN_COLORS.accentRedBg)
    : (hover ? "rgba(244,184,96,0.18)" : ADMIN_COLORS.accentGreenBg);
  const color = isAdmin ? ADMIN_COLORS.accentRed : ADMIN_COLORS.accentGreen;
  const border = isAdmin ? ADMIN_COLORS.accentRedBorder : ADMIN_COLORS.accentGreenBorder;
  return (
    <button
      onClick={onClick}
      disabled={saving || disabled}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        ...ADMIN_S.btn,
        background: bg,
        color,
        border: `1px solid ${border}`,
        fontFamily: ADMIN_TYPE.fontMono,
        fontSize: 10,
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        padding: "var(--z-space-15) var(--z-space-3)",
        cursor: saving ? "wait" : disabled ? "not-allowed" : "pointer",
        opacity: saving || disabled ? 0.6 : 1,
        transition: "background 0.12s, border-color 0.12s, opacity 0.12s",
        display: "inline-flex", alignItems: "center", gap: "var(--z-space-15)",
      }}
    >
      {disabled ? (
        "Read Only"
      ) : saving ? (
        <>
          <Spinner color={color} size={10} />
          <span>Saving…</span>
        </>
      ) : isAdmin ? (
        "Remove Admin"
      ) : (
        "Make Admin"
      )}
    </button>
  );
}

function SkeletonRows() {
  return (
    <div style={STYLES.tableWrap}>
      <table style={STYLES.table}>
        <thead>
          <tr>
            <th style={STYLES.th}>User</th>
            <th style={STYLES.th}>Role</th>
            <th style={STYLES.th}>Display Name</th>
            <th style={{ ...STYLES.th, textAlign: "right" }}>Action</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 6 }).map((_, i) => (
            <tr key={i} style={STYLES.tr}>
              <td style={STYLES.td}>
                <div style={STYLES.userRow}>
                  <div style={{ ...STYLES.skel, width: 30, height: 30, borderRadius: "var(--z-radius-sm)" }} />
                  <div>
                    <div style={{ ...STYLES.skel, width: 180, height: 11, marginBottom: "var(--z-space-15)" }} />
                    <div style={{ ...STYLES.skel, width: 120, height: 9 }} />
                  </div>
                </div>
              </td>
              <td style={STYLES.td}><div style={{ ...STYLES.skel, width: 50, height: 16, borderRadius: "var(--z-radius-sm)" }} /></td>
              <td style={STYLES.td}><div style={{ ...STYLES.skel, width: 100, height: 11 }} /></td>
              <td style={{ ...STYLES.td, textAlign: "right" }}>
                <div style={{ ...STYLES.skel, width: 90, height: 22, borderRadius: "var(--z-radius-sm)", display: "inline-block" }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EmptyState({ search, filter }) {
  const reason =
    search ? "No users match your search."
    : filter === "admin" ? "No admins yet — promote any user to grant access."
    : filter === "user"  ? "Every user is currently an admin."
    : "No users have signed in yet.";
  return (
    <div style={STYLES.empty}>
      <UserGlyph color={ADMIN_COLORS.textDisabled} size={28} />
      <div style={{ marginTop: "var(--z-space-25)", color: ADMIN_COLORS.textMuted, fontSize: 13 }}>{reason}</div>
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div style={{
      padding: "var(--z-space-5) calc(var(--z-space-4) + var(--z-space-1))",
      background: ADMIN_COLORS.accentRedBg,
      border: `1px solid ${ADMIN_COLORS.accentRedBorder}`,
      borderRadius: "var(--z-radius-md)",
      color: ADMIN_COLORS.accentRed,
      display: "flex", alignItems: "center", gap: "var(--z-space-35)",
      marginTop: "var(--z-space-2)",
    }}>
      <div style={{ flexShrink: 0, fontSize: 18 }}>⚠</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: "var(--z-space-1)" }}>Failed to load users</div>
        <div style={{ fontSize: 12, opacity: 0.85, wordBreak: "break-word" }}>{message}</div>
      </div>
      <button
        onClick={onRetry}
        style={{
          ...ADMIN_S.btn,
          background: "transparent",
          color: ADMIN_COLORS.accentRed,
          border: `1px solid ${ADMIN_COLORS.accentRedBorder}`,
          fontSize: 11,
          padding: "var(--z-space-15) var(--z-space-3)",
          flexShrink: 0,
        }}
      >Retry</button>
    </div>
  );
}

// ─── Glyphs ──────────────────────────────────────────────────
function SearchGlyph({ color = "currentColor", size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.5-4.5" />
    </svg>
  );
}

function UserGlyph({ color = "currentColor", size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </svg>
  );
}

function DotGlyph({ color }) {
  return (
    <span style={{
      display: "inline-block", width: 5, height: 5, borderRadius: "50%",
      background: color, marginRight: 4,
    }} />
  );
}

function Spinner({ color, size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ animation: "adminUsersSpin 0.9s linear infinite" }}>
      <circle cx="12" cy="12" r="9" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="14 28" opacity="0.85" />
    </svg>
  );
}

// Inject spinner keyframes once
if (typeof document !== "undefined" && !document.getElementById("admin-users-anim")) {
  const style = document.createElement("style");
  style.id = "admin-users-anim";
  style.textContent = `
    @keyframes adminUsersSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes adminUsersSkel { 0%,100% { opacity: 0.5; } 50% { opacity: 0.85; } }
  `;
  document.head.appendChild(style);
}

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
const STYLES = {
  root: {
    padding: "var(--z-space-0) var(--z-space-0) 40px",
    color: ADMIN_COLORS.textPrimary,
    fontFamily: ADMIN_TYPE.fontFamily,
  },

  header: {
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: "var(--z-space-5)",
    marginBottom: "calc(var(--z-space-4) + var(--z-space-1))",
    paddingBottom: "calc(var(--z-space-4) + var(--z-space-1))",
    borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
  },
  kicker: {
    ...ADMIN_TYPE.caption,
    color: ADMIN_COLORS.accentGreen,
    marginBottom: "var(--z-space-15)",
  },
  title: {
    margin: 0,
    fontFamily: ADMIN_TYPE.fontDisplay,
    fontSize: 24, fontWeight: 700,
    color: ADMIN_COLORS.textPrimary,
    letterSpacing: "-0.01em",
  },
  statRow: {
    display: "flex", gap: "var(--z-space-6)", alignItems: "flex-end",
  },

  toolbar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "var(--z-space-3)",
    marginBottom: "var(--z-space-35)",
    flexWrap: "wrap",
  },
  searchBox: {
    display: "flex", alignItems: "center", gap: "var(--z-space-2)",
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: "var(--z-radius-sm)",
    padding: "var(--z-space-0) var(--z-space-25)",
    minWidth: 280,
    flex: "1 1 320px",
    maxWidth: 480,
    height: 34,
  },
  searchInput: {
    flex: 1, minWidth: 0,
    background: "transparent",
    border: "none", outline: "none",
    color: ADMIN_COLORS.textPrimary,
    fontFamily: ADMIN_TYPE.fontFamily,
    fontSize: 13,
    padding: "var(--z-space-2) var(--z-space-0)",
  },
  searchClear: {
    background: "transparent",
    border: "none",
    color: ADMIN_COLORS.textSubtle,
    cursor: "pointer",
    fontSize: 11,
    padding: "var(--z-space-05) var(--z-space-1)",
    borderRadius: "var(--z-radius-sm)",
    flexShrink: 0,
  },

  segmented: {
    display: "flex",
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: "var(--z-radius-sm)",
    padding: "var(--z-space-05)",
    gap: "var(--z-space-05)",
    flexShrink: 0,
  },
  segBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: "var(--z-space-15)",
    background: "transparent",
    border: "1px solid transparent",
    color: ADMIN_COLORS.textMuted,
    fontFamily: ADMIN_TYPE.fontFamily,
    fontSize: 11,
    fontWeight: 600,
    padding: "var(--z-space-15) var(--z-space-25)",
    borderRadius: "var(--z-radius-sm)",
    cursor: "pointer",
    letterSpacing: "0.02em",
    transition: "background 0.12s, color 0.12s, border-color 0.12s",
  },
  segBtnActive: {
    background: ADMIN_COLORS.surfaceBase,
    border: `1px solid ${ADMIN_COLORS.borderStrong}`,
    color: ADMIN_COLORS.textPrimary,
    boxShadow: ADMIN_SHADOW.sm,
  },

  tableWrap: {
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: "var(--z-radius-md)",
    overflow: "hidden",
    boxShadow: ADMIN_SHADOW.sm,
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
  },
  th: {
    textAlign: "left",
    fontFamily: ADMIN_TYPE.fontMono,
    fontSize: 10,
    fontWeight: 600,
    color: ADMIN_COLORS.textSubtle,
    letterSpacing: "0.16em",
    textTransform: "uppercase",
    padding: "var(--z-space-25) var(--z-space-4)",
    background: ADMIN_COLORS.surfaceBase,
    borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
  },
  tr: {
    borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    transition: "background 0.1s",
  },
  td: {
    padding: "var(--z-space-3) var(--z-space-4)",
    fontSize: 12,
    color: ADMIN_COLORS.textSecondary,
    verticalAlign: "middle",
  },

  userRow: {
    display: "flex", alignItems: "center", gap: "var(--z-space-25)", minWidth: 0,
  },
  email: {
    color: ADMIN_COLORS.textPrimary,
    fontSize: 13,
    fontWeight: 500,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    maxWidth: 320,
  },
  uid: {
    fontSize: 10,
    color: ADMIN_COLORS.textSubtle,
    fontFamily: ADMIN_TYPE.fontMono,
    marginTop: "var(--z-space-05)",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    maxWidth: 280,
    letterSpacing: "0.02em",
  },

  empty: {
    padding: "var(--z-space-9) calc(var(--z-space-4) + var(--z-space-1))",
    textAlign: "center",
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px dashed ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: "var(--z-radius-md)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
  },

  skel: {
    display: "block",
    background: `linear-gradient(90deg, ${ADMIN_COLORS.surfaceBase} 0%, ${ADMIN_COLORS.surfaceRaised} 50%, ${ADMIN_COLORS.surfaceBase} 100%)`,
    backgroundSize: "200% 100%",
    borderRadius: "var(--z-radius-sm)",
    animation: "adminUsersSkel 1.4s ease-in-out infinite",
  },
  stepPill: {
    color: ADMIN_COLORS.textSubtle,
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: "var(--z-radius-pill)",
    padding: "var(--z-space-1) var(--z-space-2)",
    fontSize: 9,
    fontFamily: ADMIN_TYPE.fontMono,
    letterSpacing: "0.04em",
  },
};
