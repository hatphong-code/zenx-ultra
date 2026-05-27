// AdminPage.jsx v4 — Light theme admin shell
// D3-S2 UI redesign

import { useState } from "react";
import { db } from "../../firebase";
import { useAdminGuard } from "../../hooks/useAdminGuard";
import AdminRacesTab  from "./AdminRacesTab";
import AdminGearTab   from "./AdminGearTab";
import AdminUsersTab  from "./AdminUsersTab";
import AdminImportTab from "./AdminImportTab";
import AdminSeedTab   from "./AdminSeedTab";
import { ADMIN_COLORS } from "./adminTokens";

const TABS = [
  { id: "races",  label: "Races",        icon: null },
  { id: "gear",   label: "Gear Registry", icon: null },
  { id: "users",  label: "Users",         icon: null },
  { id: "import", label: "Import",        icon: "⟡", accent: ADMIN_COLORS.accentGreen },
  { id: "seed",   label: "Seed",          icon: "⚙", accent: ADMIN_COLORS.accentAmber },
];

// Tabs that use full-height 3-panel layout (no padding wrapper)
const FULL_HEIGHT_TABS = ["races"];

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
    padding: "0 20px",
    display: "flex", alignItems: "center",
    height: 48, gap: 12, flexShrink: 0,
    boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
  },

  logo: {
    fontSize: 14, fontWeight: 800, letterSpacing: "0.06em",
    color: ADMIN_COLORS.textPrimary, textTransform: "uppercase",
    fontFamily: "'Inter', sans-serif",
  },

  adminBadge: {
    fontSize: 9, fontWeight: 700, letterSpacing: "0.14em",
    textTransform: "uppercase", padding: "2px 6px", borderRadius: 3,
    background: ADMIN_COLORS.accentRedBg,
    color: ADMIN_COLORS.accentRed,
    border: `1px solid ${ADMIN_COLORS.accentRedBorder}`,
  },

  divider: {
    width: 1, height: 18,
    background: ADMIN_COLORS.surfaceBorder,
    marginLeft: 4, flexShrink: 0,
  },

  tabs: {
    display: "flex", gap: 1, marginLeft: 4,
  },

  tab: (active, accent) => ({
    fontSize: 11, fontWeight: active ? 600 : 500,
    letterSpacing: "0.03em",
    padding: "6px 14px", borderRadius: 6,
    cursor: "pointer", whiteSpace: "nowrap", border: "none",
    background: active
      ? (accent ? accent + "15" : ADMIN_COLORS.accentBlueBg)
      : "transparent",
    color: active
      ? (accent || ADMIN_COLORS.accentBlue)
      : ADMIN_COLORS.textMuted,
    transition: "all 0.12s",
    position: "relative",
  }),

  tabIndicator: (active, accent) => ({
    position: "absolute", bottom: 0, left: "50%",
    transform: "translateX(-50%)",
    width: active ? "70%" : 0,
    height: 2,
    borderRadius: 2,
    background: accent || ADMIN_COLORS.accentBlue,
    transition: "width 0.15s",
  }),

  closeBtn: {
    marginLeft: "auto", flexShrink: 0,
    fontSize: 11, fontWeight: 500,
    padding: "5px 12px", borderRadius: 6,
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
    padding: "24px 32px",
    maxWidth: 1100, width: "100%",
    margin: "0 auto", boxSizing: "border-box",
  },

  // Access denied / loading states
  center: {
    display: "flex", alignItems: "center", justifyContent: "center",
    flex: 1, flexDirection: "column", gap: 12,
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
  const { isAdmin, loading, denied } = useAdminGuard(user);
  const [activeTab, setActiveTab] = useState("races");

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
            style={{ ...S.closeBtn, marginLeft: 0, marginTop: 8 }}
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
          <AdminRacesTab db={db} />
        </div>
      ) : (
        <div style={S.contentPadded}>
          {activeTab === "gear"   && <AdminGearTab db={db} />}
          {activeTab === "users"  && <AdminUsersTab db={db} />}
          {activeTab === "import" && <AdminImportTab db={db} />}
          {activeTab === "seed"   && <AdminSeedTab db={db} />}
        </div>
      )}

    </div>
  );
}