// AdminPage.jsx v3 — Desktop-first admin shell
// Tabs: RACES | GEAR REGISTRY | USERS | IMPORT | SEED DB

import { useState } from "react";
import { useAdminGuard } from "../../hooks/useAdminGuard";
import AdminRacesTab  from "./AdminRacesTab";
import AdminGearTab   from "./AdminGearTab";
import AdminUsersTab  from "./AdminUsersTab";
import AdminImportTab from "./AdminImportTab";
import AdminSeedTab   from "./AdminSeedTab";

const TABS = [
  { id: "races",  label: "Races" },
  { id: "gear",   label: "Gear Registry" },
  { id: "users",  label: "Users" },
  { id: "import", label: "Import", accent: "#00C896" },
  { id: "seed",   label: "Seed DB", accent: "#EF9F27" },
];

const S = {
  overlay: {
    position: "fixed", inset: 0, zIndex: 1000,
    background: "#080C14", color: "#E8F2EE",
    fontFamily: "'DM Mono', 'Fira Mono', monospace",
    display: "flex", flexDirection: "column", overflow: "hidden",
  },
  topBar: {
    borderBottom: "1px solid #1E2D42",
    padding: "0 32px", display: "flex", alignItems: "center",
    height: 52, gap: 16, flexShrink: 0, background: "#080C14",
  },
  logo: {
    fontSize: 13, fontWeight: 700, letterSpacing: "0.14em",
    color: "#00C896", textTransform: "uppercase",
  },
  adminBadge: {
    fontSize: 9, letterSpacing: "0.18em", textTransform: "uppercase",
    padding: "2px 7px", borderRadius: 4,
    background: "rgba(224,85,85,0.12)", color: "#E05555",
    border: "1px solid rgba(224,85,85,0.25)",
  },
  divider: { width: 1, height: 20, background: "#1E2D42", marginLeft: 4 },
  tabs: { display: "flex", gap: 2, marginLeft: 8 },
  tab: (active, accent) => ({
    fontSize: 10, letterSpacing: "0.15em", textTransform: "uppercase",
    padding: "6px 16px", borderRadius: 6, cursor: "pointer", whiteSpace: "nowrap",
    border: active ? `1px solid ${accent ? accent + "55" : "rgba(108,126,240,0.4)"}` : "1px solid transparent",
    background: active ? (accent ? accent + "15" : "rgba(108,126,240,0.1)") : "transparent",
    color: active ? (accent || "#6C7EF0") : "#7FA898",
    transition: "all 0.15s",
  }),
  closeBtn: {
    marginLeft: "auto",
    fontSize: 10, letterSpacing: "0.12em", textTransform: "uppercase",
    padding: "5px 14px", borderRadius: 6, cursor: "pointer",
    border: "1px solid #1E2D42", background: "transparent", color: "#4A5E72",
  },
  content: {
    flex: 1, overflowY: "auto", overflowX: "hidden",
    padding: "28px 32px",
    maxWidth: 1200, width: "100%", margin: "0 auto", boxSizing: "border-box",
  },
  center: {
    display: "flex", alignItems: "center", justifyContent: "center",
    flex: 1, flexDirection: "column", gap: 12,
  },
  denied: { fontSize: 13, color: "#E05555" },
  loading: { fontSize: 12, color: "#7FA898" },
  hint: { fontSize: 11, color: "#4A5E72", maxWidth: 380, textAlign: "center", lineHeight: 1.7 },
};

export default function AdminPage({ user, onClose }) {
  const { isAdmin, loading, denied } = useAdminGuard(user);
  const [activeTab, setActiveTab] = useState("races");

  if (loading) return (
    <div style={S.overlay}>
      <div style={S.center}><span style={S.loading}>Checking permissions…</span></div>
    </div>
  );

  if (denied || !isAdmin) return (
    <div style={S.overlay}>
      <div style={S.center}>
        <span style={S.denied}>⊘ Access denied</span>
        <span style={S.hint}>
          Set <code style={{ color: "#6C7EF0" }}>role: "admin"</code> in{" "}
          <code style={{ color: "#6C7EF0" }}>users/{user?.uid || "your-uid"}</code>{" "}
          via Firebase Console.
        </span>
        {onClose && <button style={{ ...S.closeBtn, marginLeft: 0, marginTop: 8 }} onClick={onClose}>← Back</button>}
      </div>
    </div>
  );

  return (
    <div style={S.overlay}>
      <div style={S.topBar}>
        <span style={S.logo}>ZenX</span>
        <span style={S.adminBadge}>Admin</span>
        <div style={S.divider} />
        <div style={S.tabs}>
          {TABS.map(t => (
            <button key={t.id} style={S.tab(activeTab === t.id, t.accent)} onClick={() => setActiveTab(t.id)}>
              {t.id === "import" ? "⟡ Import" : t.id === "seed" ? "⚙ Seed" : t.label}
            </button>
          ))}
        </div>
        {onClose && <button style={S.closeBtn} onClick={onClose}>← App</button>}
      </div>

      <div style={S.content}>
        {activeTab === "races"  && <AdminRacesTab />}
        {activeTab === "gear"   && <AdminGearTab />}
        {activeTab === "users"  && <AdminUsersTab />}
        {activeTab === "import" && <AdminImportTab />}
        {activeTab === "seed"   && <AdminSeedTab />}
      </div>
    </div>
  );
}
