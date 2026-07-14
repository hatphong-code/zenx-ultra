/**
 * AdminApp.jsx — Standalone Admin Root
 * PR 2 — Topo Atlas TopBar + full layout
 *
 * Matches design reference: app.jsx
 * Logic unchanged from PR 1.
 */

import { useState, lazy, Suspense } from "react";
import { signOut } from "firebase/auth";
import { auth } from "../../firebase";
import { useAdminGuard } from "../../hooks/useAdminGuard";
import { db } from "../../firebase";

const AdminRacesTab = lazy(() => import("./AdminRacesTab"));
const AdminGearTab = lazy(() => import("./AdminGearTab"));
const AdminUsersTab = lazy(() => import("./AdminUsersTab"));
const AdminImportTab = lazy(() => import("./AdminImportTab"));
const AdminDashboardTab = lazy(() => import("./AdminDashboardTab"));
const AdminConfigTab = lazy(() => import("./AdminConfigTab"));

// ─── TOPO ATLAS TOKENS ────────────────────────────────────────────────────────
const T = {
  bg:           "#0A0E12",
  sidebarBg:    "#0C1116",
  surface:      "#11171E",
  surfaceAlt:   "#161D26",
  surfaceInset: "#0D1217",
  border:       "#1E2731",
  borderAlt:    "#1A2128",

  ink:          "#EAEFE9",
  inkMuted:     "#9FAEA7",
  inkSubtle:    "#5C6E73",

  summit:       "#F4B860",
  summitBg:     "rgba(244,184,96,0.10)",
  summitBorder: "rgba(244,184,96,0.30)",

  glacier:      "#4FB3A9",
  glacierBg:    "rgba(79,179,169,0.10)",
  glacierBorder:"rgba(79,179,169,0.30)",

  trail:        "#E27D60",
  trailBg:      "rgba(226,125,96,0.10)",
  trailBorder:  "rgba(226,125,96,0.30)",

  blood:        "#C25450",
  bloodBg:      "rgba(194,84,80,0.12)",
  bloodBorder:  "rgba(194,84,80,0.30)",

  fontDisplay: "'Space Grotesk', 'IBM Plex Sans', sans-serif",
  fontBody:    "'IBM Plex Sans', system-ui, sans-serif",
  fontMono:    "var(--z-font-body)",
};

// ─── TOPO PATTERN ─────────────────────────────────────────────────────────────
function TopoPattern({ opacity = 0.4 }) {
  const stroke = `rgba(244,184,96,0.06)`;
  const strokeBold = `rgba(244,184,96,0.10)`;
  return (
    <svg
      width="100%" height="100%"
      style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity }}
      preserveAspectRatio="none"
      viewBox="0 0 800 600"
    >
      <defs>
        <pattern id="ap-topo" x="0" y="0" width="800" height="600" patternUnits="userSpaceOnUse">
          <g fill="none" strokeWidth="1">
            {[140,110,80,55,35,22].map((r,i) => (
              <ellipse key={`a${i}`} cx="180" cy="220" rx={r*1.6} ry={r}
                stroke={i%2===0 ? strokeBold : stroke}
                transform="rotate(-12 180 220)" />
            ))}
            {[160,125,95,68,44,26].map((r,i) => (
              <ellipse key={`b${i}`} cx="560" cy="380" rx={r*1.4} ry={r*0.9}
                stroke={i%2===0 ? strokeBold : stroke}
                transform="rotate(18 560 380)" />
            ))}
            {[100,75,52,32,18].map((r,i) => (
              <ellipse key={`c${i}`} cx="700" cy="130" rx={r*1.3} ry={r}
                stroke={stroke}
                transform="rotate(-20 700 130)" />
            ))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#ap-topo)"/>
    </svg>
  );
}

// ─── ZENX LOGO ────────────────────────────────────────────────────────────────
function ZenXLogo() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-2)" }}>
      <svg width="22" height="22" viewBox="0 0 32 32" fill="none">
        <path d="M2 26 L10 14 L15 20 L19 12 L24 18 L30 6"
          stroke={T.summit} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M2 22 L9 12 L14 17 L19 8 L24 14 L30 2"
          stroke={T.trail} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.55" />
        <circle cx="10" cy="14" r="1.5" fill={T.summit} />
        <circle cx="19" cy="12" r="1.5" fill={T.glacier} />
      </svg>
      <span style={{
        fontFamily: T.fontDisplay, fontSize: 18, fontWeight: 800,
        letterSpacing: "0.02em", color: T.ink,
      }}>ZenX</span>
    </div>
  );
}

// ─── TAB BUTTON ───────────────────────────────────────────────────────────────
// Icon SVGs inline (no external dep)
const TAB_ICONS = {
  dashboard: (c) => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>,
  races:  (c) => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 21V4l8 3 8-3v13l-8 3-8-3z"/><path d="M4 4v17"/></svg>,
  gear:   (c) => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 1v3M12 20v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M1 12h3M20 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>,
  users:  (c) => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>,
  import: (c) => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/></svg>,
  seed:   (c) => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v6c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 11v6c0 1.7 4 3 9 3s9-1.3 9-3v-6"/></svg>,
  config: (c) => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M8.46 8.46a5 5 0 0 0 0 7.07"/></svg>,
};

const TABS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "races",     label: "Races" },
  { id: "gear",      label: "Gear" },
  { id: "users",     label: "Users" },
  { id: "import",    label: "Import",  accent: true },
  { id: "config",    label: "Config" },
];

function TabButton({ tab, active, onClick }) {
  const accentColor = tab.accent ? T.summit : T.trail;
  const inactiveColor = "#7A8B8E";
  const Icon = TAB_ICONS[tab.id];
  const color = active ? accentColor : inactiveColor;
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", gap: "var(--z-space-1)",
        background: active ? `${accentColor}1F` : "transparent",
        border: `1px solid ${active ? `${accentColor}55` : "transparent"}`,
        borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-15) var(--z-space-2)",
        fontFamily: T.fontMono, fontSize: 9, fontWeight: 700,
        letterSpacing: "0.06em", textTransform: "uppercase",
        color,
        cursor: "pointer", transition: "all 0.12s",
        whiteSpace: "nowrap",
      }}
      onMouseEnter={e => { if (!active) e.currentTarget.style.color = T.inkMuted; }}
      onMouseLeave={e => { if (!active) e.currentTarget.style.color = inactiveColor; }}
    >
      {Icon && Icon(color)}
      <span>{tab.label}</span>
    </button>
  );
}

// ─── AVATAR ───────────────────────────────────────────────────────────────────
function getInitials(email = "") {
  const parts = email.split("@")[0].split(/[._-]/);
  return parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : email.substring(0, 2).toUpperCase();
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
function AdminPaneFallback() {
  return (
    <div style={{
      height: "100%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: T.inkSubtle,
      fontFamily: T.fontMono,
      fontSize: 11,
      letterSpacing: "0.08em",
      textTransform: "uppercase",
    }}>
      Loading admin module…
    </div>
  );
}

export default function AdminApp({ user }) {
  const { isAdmin, loading, denied, role, can } = useAdminGuard(user);
  const [activeTab,  setActiveTab]  = useState("dashboard");
  const [jumpToRace, setJumpToRace] = useState(null);
  const [configJump, setConfigJump] = useState({ tab: "general", registryMode: "country" });

  async function handleSignOut() {
    await signOut(auth);
    window.location.href = "/";
  }

  const baseStyle = {
    height: "100vh", width: "100%",
    display: "flex", flexDirection: "column",
    background: T.bg, color: T.ink,
    fontFamily: T.fontBody,
    overflow: "hidden",
  };

  const centerStyle = {
    display: "flex", alignItems: "center", justifyContent: "center",
    flex: 1, flexDirection: "column", gap: "var(--z-space-3)",
  };

  if (loading) return (
    <div style={baseStyle}>
      <div style={centerStyle}>
        <span style={{ fontSize: 12, color: T.inkMuted, fontFamily: T.fontMono }}>
          Checking permissions…
        </span>
      </div>
    </div>
  );

  if (denied) return (
    <div style={baseStyle}>
      <div style={centerStyle}>
        <span style={{ fontSize: 13, color: T.blood }}>⊘ Access denied</span>
        <span style={{ fontSize: 11, color: T.inkSubtle, maxWidth: 340, textAlign: "center", lineHeight: 1.6 }}>
          This area requires an Admin System role. Contact the system administrator for access.
        </span>
        <button
          style={{
            fontFamily: T.fontMono, fontSize: 10, letterSpacing: "0.08em",
            padding: "var(--z-space-15) var(--z-space-35)", borderRadius: "var(--z-radius-sm)",
            border: `1px solid ${T.border}`, background: "transparent",
            color: T.inkMuted, cursor: "pointer",
          }}
          onClick={() => { window.location.href = "/"; }}
        >← Back to App</button>
      </div>
    </div>
  );

  const initials = getInitials(user?.email);
  const visibleTabs = TABS.filter(tab => {
    if (tab.id === "dashboard") return can("dashboard", "read");
    if (tab.id === "races") return can("races", "read");
    if (tab.id === "gear") return can("gear", "read");
    if (tab.id === "users") return can("users", "read");
    if (tab.id === "import") return can("import", "read");
    if (tab.id === "config") return can("config", "read");
    return false;
  });

  function selectTab(tabId) {
    const allowed = visibleTabs.some(tab => tab.id === tabId);
    if (!allowed) return;
    if (tabId === "config") {
      setConfigJump({ tab: "general", registryMode: "country" });
    }
    setActiveTab(tabId);
  }

  function openConfigRegistry(registryMode = "country") {
    if (!can("config", "read")) return;
    setConfigJump({ tab: "registry", registryMode });
    setActiveTab("config");
  }

  return (
    <div style={baseStyle}>

      {/* ── TOP BAR ─────────────────────────────────────────────────────────── */}
      <div style={{
        flexShrink: 0,
        background: T.sidebarBg,
        borderBottom: `1px solid ${T.borderAlt}`,
        position: "relative",
        overflow: "hidden",
        overflowY: "hidden",
      }}>
        <TopoPattern opacity={0.4} />
        <div style={{
          position: "relative",
          height: 58, padding: "var(--z-space-0) var(--z-space-2)",
          minWidth: 0,
          display: "flex", alignItems: "center", gap: "var(--z-space-2)",
        }}>
          {/* Logo + admin badge */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "var(--z-space-05)", flexShrink: 0, minWidth: 68 }}>
            <ZenXLogo />
            <span style={{
              fontFamily: T.fontMono, fontSize: 9, fontWeight: 700,
              letterSpacing: "0.16em", textTransform: "uppercase",
              color: T.trail,
              border: `1px solid ${T.trailBorder}`,
              background: T.trailBg,
              padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)",
            }}>{isAdmin ? "Admin" : role}</span>
          </div>

          {/* Tabs — right-aligned */}
          <div style={{ marginLeft: "auto", display: "flex", gap: "var(--z-space-05)", alignItems: "center", flexShrink: 1, minWidth: 0, overflow: "hidden" }}>
            {visibleTabs.map(tab => (
              <TabButton
                key={tab.id}
                tab={tab}
                active={activeTab === tab.id}
                onClick={() => selectTab(tab.id)}
              />
            ))}
          </div>

          {/* Divider */}
          <div style={{ width: 1, height: 22, background: "rgba(255,255,255,0.06)", flexShrink: 0 }} />

          {/* User */}
          <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-15)", flexShrink: 0 }}>
            <div style={{
              width: 28, height: 28, borderRadius: "var(--z-radius-sm)",
              background: `linear-gradient(135deg, ${T.summit}, ${T.trail})`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontFamily: T.fontDisplay, fontWeight: 800, fontSize: 11,
              color: "#0A0E12",
            }}>{initials}</div>
            <button
              onClick={() => { window.location.href = "/"; }}
              style={{
                background: "transparent",
                border: `1px solid ${T.border}`,
                borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-15) var(--z-space-2)",
                fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
                letterSpacing: "0.08em", textTransform: "uppercase",
                color: T.inkMuted, cursor: "pointer",
              }}
            >← App</button>
            <button
              title="Sign out"
              onClick={handleSignOut}
              style={{
                background: "transparent",
                border: `1px solid ${T.bloodBorder}`,
                borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-15) var(--z-space-2)",
                fontFamily: T.fontMono, fontSize: 10, fontWeight: 600,
                letterSpacing: "0.1em", textTransform: "uppercase",
                color: T.blood, cursor: "pointer",
              }}
            >⏻</button>
          </div>
        </div>
      </div>

      {/* ── CONTENT ─────────────────────────────────────────────────────────── */}
      <div style={{ flex: 1, minHeight: 0, position: "relative", overflow: "hidden" }}>
        <Suspense fallback={<AdminPaneFallback />}>
        {/* Full-bleed tabs: no padding */}
        {/* AdminRacesTab always mounted — display:none when inactive to preserve state + jumpToRace flow */}
        <div style={{ display: activeTab === "races" ? "contents" : "none" }}>
          <AdminRacesTab
            db={db}
            jumpToRace={jumpToRace}
            onJumpHandled={() => setJumpToRace(null)}
            can={can}
            onOpenConfigRegistry={openConfigRegistry}
          />
        </div>
        {/* AdminDashboardTab always mounted — same pattern as AdminRacesTab */}
        <div style={{ display: activeTab === "dashboard" ? "contents" : "none" }}>
          <AdminDashboardTab
            onNavigateToRace={({ eventId, editionId, raceId }) => {
              setJumpToRace({ eventId, editionId, raceId });
              selectTab("races");
            }}
          />
        </div>
        {activeTab === "config" && (
          <AdminConfigTab
            can={can}
            initialTab={configJump.tab}
            registryMode={configJump.registryMode}
          />
        )}

        {/* Other tabs: constrained + padded */}
        {!["races", "dashboard", "config"].includes(activeTab) && (
          <div style={{
            height: "100%",
            overflowY: "auto",
            padding: "var(--z-space-6) 40px 48px",
            boxSizing: "border-box",
          }}>
            {activeTab === "gear"   && can("gear", "read")   && <AdminGearTab   db={db} />}
            {activeTab === "users"  && can("users", "read")  && <AdminUsersTab  db={db} can={can} />}
            {activeTab === "import" && can("import", "read") && <AdminImportTab db={db} can={can} />}
          </div>
        )}
        </Suspense>
      </div>
    </div>
  );
}
