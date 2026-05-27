/**
 * AdminApp.jsx — Standalone Admin Root
 * Renders at /admin — completely separate from user Dashboard.
 * No mobile container, no 480px constraint, full desktop layout.
 */

import { useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "../../firebase";
import { useAdminGuard } from "../../hooks/useAdminGuard";
import { db } from "../../firebase";
import AdminRacesTab  from "./AdminRacesTab";
import AdminGearTab   from "./AdminGearTab";
import AdminUsersTab  from "./AdminUsersTab";
import AdminImportTab from "./AdminImportTab";
import AdminSeedTab   from "./AdminSeedTab";

const TABS = [
  { id: "races",  label: "Races" },
  { id: "gear",   label: "Gear Registry" },
  { id: "users",  label: "Users" },
  { id: "import", label: "◈ Import", accent: true },
  { id: "seed",   label: "⊙ Seed",   accent: true },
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
    gap: 16,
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
  tabs: { display: "flex", gap: 2, marginLeft: "auto" },
  tab: (active, accent) => ({
    fontSize: 10, letterSpacing: "0.15em", textTransform: "uppercase",
    padding: "6px 14px", borderRadius: 6, cursor: "pointer",
    border: active
      ? `1px solid ${accent ? "rgba(0,200,150,0.5)" : "rgba(108,126,240,0.4)"}`
      : "1px solid transparent",
    background: active
      ? (accent ? "rgba(0,200,150,0.12)" : "rgba(108,126,240,0.1)")
      : "transparent",
    color: active
      ? (accent ? "#00C896" : "#6C7EF0")
      : (accent ? "#4A8A7A" : "#7FA898"),
    transition: "all 0.15s",
  }),
  userInfo: {
    display: "flex", alignItems: "center", gap: 8, marginLeft: 16,
  },
  email: { fontSize: 11, color: "#4A5E72", fontFamily: "monospace" },
  signOutBtn: {
    fontSize: 10, padding: "4px 10px", borderRadius: 5,
    border: "1px solid #2D3A4F", background: "transparent",
    color: "#7FA898", cursor: "pointer", letterSpacing: "0.08em",
  },
  content: { maxWidth: 1400, margin: "0 auto", padding: "28px 24px" },
  center: {
    display: "flex", alignItems: "center", justifyContent: "center",
    minHeight: "80vh", flexDirection: "column", gap: 12,
  },
  denied: { fontSize: 13, color: "#E05555" },
  loading: { fontSize: 12, color: "#7FA898" },
  hint: { fontSize: 11, color: "#4A5E72", maxWidth: 340, textAlign: "center", lineHeight: 1.6 },
};

export default function AdminApp({ user, onSignOut }) {
  const { isAdmin, loading, denied } = useAdminGuard(user);
  const [activeTab, setActiveTab] = useState("races");

  async function handleSignOut() {
    await signOut(auth);
    // Redirect to root after sign out
    window.location.href = "/";
  }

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
          This area requires admin role. Contact the system administrator for access.
        </span>
        <button style={S.signOutBtn} onClick={handleSignOut}>← Back to App</button>
      </div>
    </div>
  );

  const contentMaxWidth = activeTab === "races" ? 1400 : 1100;

  return (
    <div style={S.root}>
      <div style={S.topBar}>
        <span style={S.logo}>ZenX</span>
        <span style={S.adminBadge}>Admin</span>
        <div style={S.tabs}>
          {TABS.map(t => (
            <button key={t.id} style={S.tab(activeTab === t.id, t.accent)} onClick={() => setActiveTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <div style={S.userInfo}>
          <span style={S.email}>{user?.email}</span>
          <button style={S.signOutBtn} onClick={() => { window.location.href = "/"; }}>← App</button>
          <button style={{ ...S.signOutBtn, color: "#E05555", borderColor: "rgba(224,85,85,0.3)" }} onClick={handleSignOut}>Sign out</button>
        </div>
      </div>

      <div style={{ ...S.content, maxWidth: contentMaxWidth }}>
        {activeTab === "races"  && <AdminRacesTab  db={db}/>}
        {activeTab === "gear"   && <AdminGearTab   db={db}/>}
        {activeTab === "users"  && <AdminUsersTab  db={db}/>}
        {activeTab === "import" && <AdminImportTab db={db}/>}
        {activeTab === "seed"   && <AdminSeedTab   db={db}/>}
      </div>
    </div>
  );
}
