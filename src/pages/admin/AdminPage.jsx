// AdminPage.jsx
// Shell for ZenX Admin UI — auth-guarded, tab nav: RACES / GEAR / USERS
// Bootstrap: Firebase Console → users/{uid} → set role: "admin"

import { useState } from "react";
import { useAdminGuard } from "../../hooks/useAdminGuard";
import AdminRacesTab from "./AdminRacesTab";
import AdminGearTab  from "./AdminGearTab";
import AdminUsersTab from "./AdminUsersTab";

const TABS = [
  { id: "races", label: "Races" },
  { id: "gear",  label: "Gear Registry" },
  { id: "users", label: "Users" },
];

const S = {
  root: {
    minHeight: "100vh",
    background: "#080C14",
    color: "#E8F2EE",
    fontFamily: "'DM Mono', 'Fira Mono', monospace",
  },
  topBar: {
    borderBottom: "1px solid #1E2D42",
    padding: "0 24px",
    display: "flex",
    alignItems: "center",
    height: 52,
    gap: 24,
    position: "sticky", top: 0, zIndex: 10,
    background: "#080C14",
  },
  logo: {
    fontSize: 13, fontWeight: 700, letterSpacing: "0.12em",
    color: "#00C896", textTransform: "uppercase",
    fontFamily: "'DM Mono', monospace",
  },
  adminBadge: {
    fontSize: 9, letterSpacing: "0.18em", textTransform: "uppercase",
    padding: "2px 7px", borderRadius: 4,
    background: "rgba(224,85,85,0.12)", color: "#E05555",
    border: "1px solid rgba(224,85,85,0.25)",
  },
  tabs: {
    display: "flex", gap: 2, marginLeft: "auto",
  },
  tab: (active) => ({
    fontSize: 10, letterSpacing: "0.15em", textTransform: "uppercase",
    padding: "6px 14px", borderRadius: 6, cursor: "pointer",
    border: `1px solid ${active ? "rgba(108,126,240,0.4)" : "transparent"}`,
    background: active ? "rgba(108,126,240,0.1)" : "transparent",
    color: active ? "#6C7EF0" : "#7FA898",
    transition: "all 0.15s",
  }),
  content: {
    maxWidth: 1100,
    margin: "0 auto",
    padding: "28px 24px",
  },
  // Auth states
  center: {
    display: "flex", alignItems: "center", justifyContent: "center",
    minHeight: "80vh", flexDirection: "column", gap: 12,
  },
  denied: { fontSize: 13, color: "#E05555" },
  loading: { fontSize: 12, color: "#7FA898" },
  hint: { fontSize: 11, color: "#4A5E72", maxWidth: 340, textAlign: "center", lineHeight: 1.6 },
};

export default function AdminPage({ user }) {
  const { isAdmin, loading, denied } = useAdminGuard(user);
  const [activeTab, setActiveTab] = useState("races");

  if (loading) return (
    <div style={S.root}>
      <div style={S.center}><span style={S.loading}>Checking permissions…</span></div>
    </div>
  );

  if (denied || !isAdmin) return (
    <div style={S.root}>
      <div style={S.center}>
        <span style={S.denied}>⊘ Access denied</span>
        <span style={S.hint}>
          This area requires admin role.
          To bootstrap: set <code style={{ color: "#6C7EF0" }}>role: "admin"</code> in{" "}
          <code style={{ color: "#6C7EF0" }}>users/{user?.uid || "your-uid"}</code> via Firebase Console.
        </span>
      </div>
    </div>
  );

  return (
    <div style={S.root}>
      <div style={S.topBar}>
        <span style={S.logo}>ZenX</span>
        <span style={S.adminBadge}>Admin</span>
        <div style={S.tabs}>
          {TABS.map(t => (
            <button key={t.id} style={S.tab(activeTab === t.id)} onClick={() => setActiveTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div style={S.content}>
        {activeTab === "races" && <AdminRacesTab />}
        {activeTab === "gear"  && <AdminGearTab />}
        {activeTab === "users" && <AdminUsersTab />}
      </div>
    </div>
  );
}
