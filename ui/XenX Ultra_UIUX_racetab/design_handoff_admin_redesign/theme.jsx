/* Theme system — two trail-running flavored variants */

const TOPO_ATLAS = {
  id: "topo",
  name: "Topo Atlas",
  mode: "dark",
  font: {
    display: "'Space Grotesk', system-ui, sans-serif",
    body:    "'IBM Plex Sans', system-ui, sans-serif",
    mono:    "'JetBrains Mono', ui-monospace, monospace",
  },
  // Deep midnight palette
  c: {
    bg:          "#0A0E12",       // page
    bgInk:       "#070A0D",       // outermost
    surface:     "#11171E",       // panels
    surfaceAlt:  "#161D26",       // alt surface
    surfaceRaised:"#1A222D",      // cards
    surfaceInset:"#0D1217",       // inputs
    border:      "#1E2731",
    borderStrong:"#2A3540",
    sidebarBg:   "#0C1116",

    ink:         "#EAEFE9",       // headings (cream-summit)
    inkMuted:    "#9FAEA7",
    inkSubtle:   "#5C6E73",
    inkFaint:    "#3C4853",

    // Accents — trail palette
    summit:      "#F4B860",       // alpenglow gold
    summitBg:    "rgba(244,184,96,0.10)",
    summitBorder:"rgba(244,184,96,0.30)",

    glacier:     "#4FB3A9",       // teal
    glacierBg:   "rgba(79,179,169,0.10)",
    glacierBorder:"rgba(79,179,169,0.30)",

    trail:       "#E27D60",       // sunset
    trailBg:     "rgba(226,125,96,0.10)",
    trailBorder: "rgba(226,125,96,0.30)",

    blood:       "#C25450",       // danger red
    bloodBg:     "rgba(194,84,80,0.12)",
    bloodBorder: "rgba(194,84,80,0.30)",

    sky:         "#7FA2C8",       // info blue
    skyBg:       "rgba(127,162,200,0.10)",
    skyBorder:   "rgba(127,162,200,0.30)",

    purple:      "#A78BC9",
    purpleBg:    "rgba(167,139,201,0.10)",
    purpleBorder:"rgba(167,139,201,0.30)",
  },
  texture: "topo-dark",
};

const RACE_BIB = {
  id: "bib",
  name: "Race Bib",
  mode: "light",
  font: {
    display: "'Archivo Black', 'Big Shoulders Display', sans-serif",
    body:    "'Manrope', system-ui, sans-serif",
    mono:    "'JetBrains Mono', ui-monospace, monospace",
  },
  c: {
    bg:          "#F1ECE2",       // kraft paper
    bgInk:       "#E7E0D2",
    surface:     "#FBF8F1",
    surfaceAlt:  "#F6F1E6",
    surfaceRaised:"#FFFFFF",
    surfaceInset:"#EEE8D8",
    border:      "#D9D1BE",
    borderStrong:"#9A9075",
    sidebarBg:   "#1A1814",       // dark sidebar in bib mode for contrast

    ink:         "#1B1813",
    inkMuted:    "#5C5547",
    inkSubtle:   "#867D69",
    inkFaint:    "#B5AB94",

    // Race-bib palette
    summit:      "#C7531C",       // bib orange
    summitBg:    "rgba(199,83,28,0.10)",
    summitBorder:"rgba(199,83,28,0.35)",

    glacier:     "#2E6D4F",       // pacer green
    glacierBg:   "rgba(46,109,79,0.10)",
    glacierBorder:"rgba(46,109,79,0.30)",

    trail:       "#D9352A",       // race red (primary)
    trailBg:     "rgba(217,53,42,0.08)",
    trailBorder: "rgba(217,53,42,0.30)",

    blood:       "#A02218",
    bloodBg:     "rgba(160,34,24,0.08)",
    bloodBorder: "rgba(160,34,24,0.25)",

    sky:         "#22507E",
    skyBg:       "rgba(34,80,126,0.08)",
    skyBorder:   "rgba(34,80,126,0.25)",

    purple:      "#553A8A",
    purpleBg:    "rgba(85,58,138,0.08)",
    purpleBorder:"rgba(85,58,138,0.25)",
  },
  texture: "topo-light",
};

window.THEMES = { topo: TOPO_ATLAS, bib: RACE_BIB };
window.ThemeContext = React.createContext(TOPO_ATLAS);
window.useTheme = () => React.useContext(window.ThemeContext);

// Tier colors helper
window.getDifficultyColor = (tier, t) => ({
  B:  t.c.glacier,
  A:  t.c.sky,
  S:  t.c.summit,
  SS: t.c.trail,
}[tier] || t.c.sky);

window.getStatusColor = (status, t) => ({
  announced: t.c.sky,
  active:    t.c.glacier,
  completed: t.c.inkSubtle,
  cancelled: t.c.blood,
}[status] || t.c.inkSubtle);

window.getPhaseColor = (phase, t) => ({
  announced:    t.c.sky,
  race_book:    t.c.summit,
  gpx_track:    t.c.glacier,
  gpx_complete: t.c.glacier,
}[phase] || t.c.inkSubtle);
