/* App shell — topbar, tab routing, theme provider, tweaks panel */

const { useState: useStateA, useEffect: useEffectA } = React;

const TABS = [
  { id: "dashboard", label: "Dashboard",   icon: I.grid },
  { id: "races",  label: "Races",         icon: I.flag },
  { id: "gear",   label: "Gear Registry", icon: I.gear },
  { id: "users",  label: "Users",         icon: I.user },
  { id: "import", label: "Import",        icon: I.upload, accent: true },
  { id: "seed",   label: "Seed",          icon: I.database, accent: true },
];

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "variant": "topo",
  "showTopo": true,
  "dashLayout": "command"
}/*EDITMODE-END*/;

function App({ initialTab = "dashboard" }) {
  const [tweaks, setTweak] = window.useTweaks ? window.useTweaks(TWEAK_DEFAULTS) : [TWEAK_DEFAULTS, ()=>{}];
  const theme = window.THEMES[tweaks.variant] || window.THEMES.topo;
  const dark = theme.mode === "dark";

  const [activeTab, setActiveTab] = useStateA(initialTab);

  return (
    <window.ThemeContext.Provider value={theme}>
      <div
        data-screen-label={`ZenX Admin — ${theme.name} — ${TABS.find(t=>t.id===activeTab)?.label}`}
        style={{
          height: "100vh", width: "100%",
          display: "flex", flexDirection: "column",
          background: theme.c.bg, color: theme.c.ink,
          fontFamily: theme.font.body,
          overflow: "hidden",
        }}
      >
        <TopBar theme={theme} activeTab={activeTab} setActiveTab={setActiveTab} />
        <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
          {activeTab === "dashboard" && (
            tweaks.dashLayout === "command"
              ? <DashboardBTab theme={theme} onNavigateToRace={() => setActiveTab("races")} />
              : <DashboardTab theme={theme} onNavigateToRace={() => setActiveTab("races")} />
          )}
          {activeTab === "races"  && <RacesTab  theme={theme} />}
          {activeTab === "gear"   && <GearTab   theme={theme} />}
          {activeTab === "users"  && <UsersTab  theme={theme} />}
          {activeTab === "import" && <ImportTab theme={theme} />}
          {activeTab === "seed"   && <SeedTab   theme={theme} />}
        </div>

        {/* Tweaks panel */}
        {window.TweaksPanel && (
          <window.TweaksPanel title="Tweaks">
            <window.TweakSection label="Variant">
              <window.TweakRadio
                value={tweaks.variant}
                onChange={v => setTweak("variant", v)}
                options={[
                  { value: "topo", label: "Topo Atlas" },
                  { value: "bib",  label: "Race Bib" },
                ]}
              />
              <div style={{ fontSize: 11, color: "var(--twk-muted, #888)", marginTop: 8, lineHeight: 1.5, padding: "0 2px" }}>
                {theme.id === "topo"
                  ? "Refined dark mode. Topographic contour ambient, alpenglow gold + glacier teal accents."
                  : "Kraft paper feel. Race-bib red + marshal orange, condensed display type."}
              </div>
            </window.TweakSection>
            <window.TweakSection label="Dashboard layout">
              <window.TweakRadio
                value={tweaks.dashLayout}
                onChange={v => setTweak("dashLayout", v)}
                options={[
                  { value: "command", label: "Command Center" },
                  { value: "health",  label: "Registry Health" },
                ]}
              />
              <div style={{ fontSize: 11, color: "var(--twk-muted, #888)", marginTop: 8, lineHeight: 1.5, padding: "0 2px" }}>
                {tweaks.dashLayout === "command"
                  ? "Dense bento: KPI strip, data pipeline, race-calendar timeline, geography, gear donut, contributors, missing-data heatmap."
                  : "Operational read view: stat tiles, milestone alerts, activity log, sortable race-health table."}
              </div>
            </window.TweakSection>
            <window.TweakSection label="Visuals">
              <window.TweakToggle
                value={tweaks.showTopo}
                onChange={v => setTweak("showTopo", v)}
                label="Topographic background"
              />
            </window.TweakSection>
          </window.TweaksPanel>
        )}
      </div>
    </window.ThemeContext.Provider>
  );
}

// ──────────────────────────────────────────
// TOP BAR
// ──────────────────────────────────────────
function TopBar({ theme, activeTab, setActiveTab }) {
  const t = theme;
  const dark = t.mode === "dark";
  return (
    <div style={{
      flexShrink: 0,
      background: t.c.sidebarBg,
      borderBottom: `1px solid ${dark ? "#1A2128" : "#2A2620"}`,
      position: "relative",
      overflow: "hidden",
    }}>
      <TopoPattern theme={t} opacity={dark ? 0.4 : 0.4} />
      <div style={{
        position: "relative",
        height: 60, padding: "0 20px",
        display: "flex", alignItems: "center", gap: 16,
      }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <ZenXLogo theme={t} />
          <span style={{
            fontFamily: t.font.mono, fontSize: 9, fontWeight: 700,
            letterSpacing: "0.2em", textTransform: "uppercase",
            color: t.c.trail,
            border: `1px solid ${t.c.trailBorder}`,
            background: t.c.trailBg,
            padding: "2px 7px", borderRadius: 3,
          }}>Admin</span>
        </div>

        {/* Tabs (centered, take main space) */}
        <div style={{ marginLeft: "auto", display: "flex", gap: 2, alignItems: "center" }}>
          {TABS.map(tab => (
            <TabButton key={tab.id} theme={t} tab={tab}
              active={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)} />
          ))}
        </div>

        <div style={{ width: 1, height: 22, background: dark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.08)" }} />

        {/* User */}
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 6,
            background: `linear-gradient(135deg, ${t.c.summit}, ${t.c.trail})`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontFamily: t.font.display, fontWeight: 800, fontSize: 11,
            color: t.mode === "dark" ? "#0A0E12" : "#FFF",
          }}>PH</div>
          <button title="Sign out" style={{
            background: "transparent", border: `1px solid ${t.c.bloodBorder}`,
            borderRadius: 6, padding: "5px 10px",
            fontFamily: t.font.mono, fontSize: 10, fontWeight: 600,
            letterSpacing: "0.1em", textTransform: "uppercase",
            color: t.c.blood, cursor: "pointer",
          }}>Sign out</button>
        </div>
      </div>
    </div>
  );
}

function TabButton({ theme, tab, active, onClick }) {
  const t = theme;
  const dark = t.mode === "dark";
  const accentColor = tab.accent ? t.c.summit : t.c.trail;
  return (
    <button onClick={onClick} style={{
      display: "flex", alignItems: "center", gap: 6,
      background: active ? `${accentColor}1F` : "transparent",
      border: `1px solid ${active ? `${accentColor}55` : "transparent"}`,
      borderRadius: 6, padding: "7px 10px",
      fontFamily: t.font.mono, fontSize: 10, fontWeight: 700,
      letterSpacing: "0.12em", textTransform: "uppercase",
      color: active ? accentColor : (dark ? "#7A8B8E" : "#B5AB94"),
      cursor: "pointer", transition: "all 0.12s",
      whiteSpace: "nowrap",
    }}
    onMouseEnter={e => !active && (e.currentTarget.style.color = dark ? "#C9D4D2" : "#E8E2D4")}
    onMouseLeave={e => !active && (e.currentTarget.style.color = dark ? "#7A8B8E" : "#B5AB94")}
    >
      {tab.icon("currentColor", 13)}
      <span>{tab.label}</span>
    </button>
  );
}

// ─── ZenX wordmark — drawn ───
function ZenXLogo({ theme }) {
  const t = theme;
  const dark = t.mode === "dark";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <svg width="22" height="22" viewBox="0 0 32 32" fill="none">
        {/* topographic peak motif */}
        <path d="M2 26 L10 14 L15 20 L19 12 L24 18 L30 6" stroke={t.c.summit} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M2 22 L9 12 L14 17 L19 8 L24 14 L30 2" stroke={t.c.trail} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.55" />
        <circle cx="10" cy="14" r="1.5" fill={t.c.summit} />
        <circle cx="19" cy="12" r="1.5" fill={t.c.glacier} />
      </svg>
      <span style={{
        fontFamily: t.font.display, fontSize: 18, fontWeight: 800,
        letterSpacing: "0.02em",
        color: dark ? "#EAEFE9" : "#F1ECE2",
      }}>ZenX</span>
    </div>
  );
}

window.App = App;
