// AdminPage.jsx v4 — Light theme admin shell
// D3-S2 UI redesign

import { useState } from "react";
import { db } from "../../firebase";
import { useAdminGuard } from "../../hooks/useAdminGuard";
import AdminRacesTab  from "./AdminRacesTab";
import AdminGearTab   from "./AdminGearTab";
import AdminUsersTab  from "./AdminUsersTab";
import AdminImportTab from "./AdminImportTab";
import AdminSeedTab        from "./AdminSeedTab";
import AdminDashboardTab  from "./AdminDashboardTab";
import AdminConfigTab     from "./AdminConfigTab";
import { ADMIN_COLORS } from "./adminTokens";

const TABS = [
  { id: "dashboard", label: "Dashboard",    icon: "⬡", accent: ADMIN_COLORS.accentBlue  },
  { id: "races",     label: "Races",        icon: null },
  { id: "gear",      label: "Gear Registry",icon: null },
  { id: "users",     label: "Users",        icon: null },
  { id: "import",    label: "Import",       icon: "⟡", accent: ADMIN_COLORS.accentGreen },
  { id: "seed",      label: "Seed",         icon: "⚙", accent: ADMIN_COLORS.accentAmber },
  { id: "config",    label: "Config",       icon: "⚙", accent: ADMIN_COLORS.accentAmber },
];

// Tabs that use full-height 3-panel layout (no padding wrapper)
const FULL_HEIGHT_TABS = ["races", "dashboard", "config"];

const S = {
  overlay: {
    position: "fixed", inset: 0, zIndex: 1000,
    background: ADMIN_COLORS.pageBg,
    fontFamily: "'Inter', 'SF Pro Text', -apple-system, sans-serif",
    display: "flex", flexDirection: "column", overflow: "hidden",
    color: ADMIN_COLORS.textPrimary,
  },

  // Top bar — clean white bar with subtle border
  topBar: {
    background: "#FFFFFF",
    borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    padding: "var(--z-space-0) var(--z-space-5)",
    display: "flex", alignItems: "center",
    height: 52, gap: "var(--z-space-3)", flexShrink: 0,
    boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
  },

  logo: {
    fontSize: 15, fontWeight: 900, letterSpacing: "0.08em",
    color: "#111827", textTransform: "uppercase",
    fontFamily: "'Inter', sans-serif",
  },

  adminBadge: {
    fontSize: 9, fontWeight: 700, letterSpacing: "0.14em",
    textTransform: "uppercase", padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)",
    background: "#FEF2F2", color: "#DC2626",
    border: "1px solid #FECACA",
  },

  divider: {
    width: 1, height: 20,
    background: "#E5E7EB",
    marginLeft: 4, flexShrink: 0,
  },

  tabs: {
    display: "flex", gap: "var(--z-space-05)", marginLeft: 4,
  },

  tab: (active, accent) => ({
    fontSize: 12, fontWeight: active ? 700 : 500,
    letterSpacing: "0.02em",
    padding: "var(--z-space-2) var(--z-space-4)", borderRadius: "var(--z-radius-sm)",
    cursor: "pointer", whiteSpace: "nowrap", border: "none",
    background: active
      ? (accent ? accent + "18" : "#EFF6FF")
      : "transparent",
    color: active
      ? (accent || "#1D4ED8")
      : "#6B7280",
    transition: "all 0.12s",
  }),

  closeBtn: {
    marginLeft: "auto", flexShrink: 0,
    fontSize: 11, fontWeight: 500,
    padding: "var(--z-space-15) var(--z-space-3)", borderRadius: "var(--z-radius-sm)",
    cursor: "pointer", border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    background: "transparent", color: ADMIN_COLORS.textMuted,
    transition: "background 0.1s",
  },

  userEmail: {
    fontSize: 11, color: ADMIN_COLORS.textSubtle,
    marginRight: 4,
  },

  // Content wrapper — full height for panel layouts, padded for others
  contentFull: {
    flex: 1, overflow: "hidden",
    display: "flex", flexDirection: "column",
  },

  contentPadded: {
    flex: 1, overflowY: "auto",
    padding: "var(--z-space-5) var(--z-space-6)",
    maxWidth: 1100, width: "100%",
    margin: "0 auto", boxSizing: "border-box",
  },

  // Access denied / loading states
  center: {
    display: "flex", alignItems: "center", justifyContent: "center",
    flex: 1, flexDirection: "column", gap: "var(--z-space-3)",
  },

  denied: {
    fontSize: 14, fontWeight: 600, color: ADMIN_COLORS.accentRed,
  },

  loading: {
    fontSize: 12, color: ADMIN_COLORS.textMuted,
  },

  hint: {
    fontSize: 12, color: ADMIN_COLORS.textSubtle,
    maxWidth: 380, textAlign: "center", lineHeight: 1.7,
  },
};

export default function AdminPage({ user, onClose }) {
  const { isAdmin, loading, denied, can } = useAdminGuard(user);
  const [activeTab,   setActiveTab]   = useState("races");
  const [jumpToRace,  setJumpToRace]  = useState(null);

  if (loading) return (
    <div style={S.overlay}>
      <div style={S.center}>
        <span style={S.loading}>Checking permissions…</span>
      </div>
    </div>
  );

  if (denied || !isAdmin) return (
    <div style={S.overlay}>
      <div style={S.center}>
        <span style={S.denied}>⊘ Access denied</span>
        <span style={S.hint}>
          Set <code style={{ color: ADMIN_COLORS.accentBlue }}>role: "admin"</code> in{" "}
          <code style={{ color: ADMIN_COLORS.accentBlue }}>users/{user?.uid || "your-uid"}</code>{" "}
          via Firebase Console.
        </span>
        {onClose && (
          <button
            style={{ ...S.closeBtn, marginLeft: 0, marginTop: "var(--z-space-2)" }}
            onClick={onClose}
          >← Back</button>
        )}
      </div>
    </div>
  );

  const isFull = FULL_HEIGHT_TABS.includes(activeTab);

  return (
    <div style={S.overlay}>

      {/* ── Top Bar ── */}
      <div style={S.topBar}>
        <span style={S.logo}>ZenX</span>
        <span style={S.adminBadge}>Admin</span>
        <div style={S.divider} />

        <div style={S.tabs}>
          {TABS.map(t => (
            <button
              key={t.id}
              style={S.tab(activeTab === t.id, t.accent)}
              onClick={() => setActiveTab(t.id)}
            >
              {t.icon ? `${t.icon} ${t.label}` : t.label}
            </button>
          ))}
        </div>

        {user?.email && (
          <span style={S.userEmail}>{user.email}</span>
        )}

        {onClose && (
          <button style={S.closeBtn} onClick={onClose}>← App</button>
        )}
      </div>

      {/* ── Content ── */}
      {isFull ? (
        <div style={S.contentFull}>
          {activeTab === "dashboard" && (
            <AdminDashboardTab
              onNavigateToRace={({ eventId, editionId, raceId }) => {
                setJumpToRace({ eventId, editionId, raceId });
                setActiveTab("races");
              }}
            />
          )}
          {activeTab === "races" && (
            <AdminRacesTab
              db={db}
              jumpToRace={jumpToRace}
              onJumpHandled={() => setJumpToRace(null)}
            />
          )}
          {activeTab === "config" && <AdminConfigTab />}
        </div>
      ) : (
        <div style={S.contentPadded}>
          {activeTab === "gear"   && <AdminGearTab db={db} />}
          {activeTab === "users"  && <AdminUsersTab db={db} />}
          {activeTab === "import" && <AdminImportTab db={db} can={can} />}
          {activeTab === "seed"   && <AdminSeedTab db={db} can={can} />}
        </div>
      )}

    </div>
  );
}
