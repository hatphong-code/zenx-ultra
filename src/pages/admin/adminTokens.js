// src/pages/admin/adminTokens.js
// ZenX Admin — TOPO ATLAS theme
// Drop-in replacement: same export shape as the original light tokens.
// Only the values change — every component that imports ADMIN_S / ADMIN_COLORS
// keeps working. Difficulty/phase/qual helpers preserve their signatures.
//
// To activate:
//   1) Replace src/pages/admin/adminTokens.js with this file.
//   2) Add the Google Fonts <link> from the bottom of this comment to index.html.
//   3) (Optional) Tweak the topbar in AdminApp.jsx — see "AdminApp tweaks" below.
//
// Fonts to add to index.html <head>:
//   <link rel="preconnect" href="https://fonts.googleapis.com">
//   <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
//   <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
//
// AdminApp tweaks (optional, in AdminApp.jsx):
//   - S.root.background          → "#0A0E12"
//   - S.root.color               → "#EAEFE9"
//   - S.root.fontFamily          → var(--z-font-body)
//   - S.topBar.background        → "#0C1116"
//   - S.topBar.borderBottom      → "1px solid #1E2731"
//   - S.logo color               → "#F4B860"
//   - S.adminBadge bg/border/clr → trail palette (E27D60)
//   These keep your existing topbar layout but adopt the dark trail aesthetic.

// ─── COLOR PALETTE ────────────────────────────────────────────────────────────

export const ADMIN_COLORS = {
  // Backgrounds — dark midnight, panel surfaces lifted slightly
  pageBg:        "#0A0E12",
  surfaceBase:   "#11171E",
  surfaceRaised: "#1A222D",
  surfaceSunken: "#0D1217",
  surfaceBorder: "#1E2731",
  borderStrong:  "#2A3540",

  // Text — cream summit
  textPrimary:   "#EAEFE9",
  textSecondary: "#C9D4D2",
  textMuted:     "#9FAEA7",
  textSubtle:    "#5C6E73",
  textDisabled:  "#3C4853",

  // Primary accent — alpenglow gold (was green)
  accentGreen:        "#F4B860",
  accentGreenBg:      "rgba(244,184,96,0.10)",
  accentGreenBorder:  "rgba(244,184,96,0.30)",

  // Info — glacier teal (was blue)
  accentBlue:         "#4FB3A9",
  accentBlueBg:       "rgba(79,179,169,0.10)",
  accentBlueBorder:   "rgba(79,179,169,0.30)",

  // Warning — trail sunset (was amber)
  accentAmber:        "#E27D60",
  accentAmberBg:      "rgba(226,125,96,0.10)",
  accentAmberBorder:  "rgba(226,125,96,0.30)",

  // Danger — blood red
  accentRed:          "#C25450",
  accentRedBg:        "rgba(194,84,80,0.12)",
  accentRedBorder:    "rgba(194,84,80,0.30)",

  // Coach / AI — purple
  accentPurple:       "#A78BC9",
  accentPurpleBg:     "rgba(167,139,201,0.10)",
  accentPurpleBorder: "rgba(167,139,201,0.30)",

  // Data visualization accents
  accentIndigo:       "#6C8EEF",
  accentViolet:       "#8B6FD4",
  accentSky:          "#7FA2C8",
  accentMint:         "#57C9BE",
  successGreen:       "#00C896",

  // Qualification body colors (on dark bg)
  utmbColor: "#7FA2C8",   // soft sky for UTMB
  itraColor: "#4FB3A9",   // glacier teal
  vtsColor:  "#C25450",   // blood red
  ursColor:  "#A78BC9",   // purple
  aimColor:  "#F4B860",   // alpenglow

  // Sidebar — slightly darker than page
  sidebarBg:         "#0C1116",
  sidebarText:       "#C9D4D2",
  sidebarTextActive: "#EAEFE9",
  sidebarActive:     "rgba(244,184,96,0.12)",
  sidebarBorder:     "#1A2128",
  sidebarAccent:     "#F4B860",
};

// ─── TYPOGRAPHY ───────────────────────────────────────────────────────────────

export const ADMIN_TYPE = {
  fontFamily: "var(--z-font-body)",
  fontMono:   "var(--z-font-body)",
  // Display family — use for big numbers, headlines:
  fontDisplay: "var(--z-font-heading)",

  xs:   { fontSize: 10, lineHeight: "14px" },
  sm:   { fontSize: 11, lineHeight: "16px" },
  base: { fontSize: 12, lineHeight: "18px" },
  md:   { fontSize: 13, lineHeight: "20px" },
  lg:   { fontSize: 14, lineHeight: "20px" },
  xl:   { fontSize: 16, lineHeight: "24px" },
  "2xl":{ fontSize: 18, lineHeight: "28px" },

  label:   { fontSize: 10, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: ADMIN_COLORS.textSubtle, fontFamily: "var(--z-font-body)" },
  caption: { fontSize: 10, fontWeight: 600, letterSpacing: "0.16em", textTransform: "uppercase", color: ADMIN_COLORS.textSubtle, fontFamily: "var(--z-font-body)" },
  heading: { fontSize: 15, fontWeight: 700, color: ADMIN_COLORS.textPrimary, fontFamily: "var(--z-font-heading)", letterSpacing: "-0.005em" },
  code:    { fontFamily: "var(--z-font-body)", fontSize: 11 },
};

// ─── SPACING ──────────────────────────────────────────────────────────────────

export const ADMIN_SPACE = {
  xs: 4, sm: 6, md: 8, lg: 12, xl: 16, "2xl": 24, "3xl": 32,
};

// ─── RADIUS ───────────────────────────────────────────────────────────────────

export const ADMIN_RADIUS = {
  sm: 4, md: 6, lg: 8, xl: 10, pill: 999,
};

// ─── SHADOWS ──────────────────────────────────────────────────────────────────

export const ADMIN_SHADOW = {
  sm:    "0 1px 2px rgba(0,0,0,0.40), 0 1px 3px rgba(0,0,0,0.20)",
  md:    "0 2px 6px rgba(0,0,0,0.45), 0 1px 3px rgba(0,0,0,0.25)",
  lg:    "0 4px 16px rgba(0,0,0,0.50), 0 2px 6px rgba(0,0,0,0.30)",
  xl:    "0 8px 32px rgba(0,0,0,0.55), 0 4px 12px rgba(0,0,0,0.35)",
  modal: "0 20px 60px rgba(0,0,0,0.70), 0 8px 24px rgba(0,0,0,0.45)",
};

// ─── COMPONENT STYLES ─────────────────────────────────────────────────────────

export const ADMIN_S = {

  root: {
    display: "flex",
    height: "100%",
    background: ADMIN_COLORS.pageBg,
    fontFamily: ADMIN_TYPE.fontFamily,
    color: ADMIN_COLORS.textPrimary,
    overflow: "hidden",
  },

  panel: {
    background: ADMIN_COLORS.surfaceBase,
    borderRight: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },

  panelBody: {
    flex: 1,
    overflow: "auto",
    padding: "var(--z-space-15) var(--z-space-0)",
  },

  sidebarPanel: {
    background: ADMIN_COLORS.sidebarBg,
    borderRight: `1px solid ${ADMIN_COLORS.sidebarBorder}`,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },

  sidebarHeader: {
    padding: "var(--z-space-3) var(--z-space-35) var(--z-space-25)",
    borderBottom: `1px solid ${ADMIN_COLORS.sidebarBorder}`,
    flexShrink: 0,
  },

  sectionDivider: {
    padding: "var(--z-space-25) var(--z-space-35) var(--z-space-1)",
    ...ADMIN_TYPE.caption,
  },

  listItem: {
    padding: "var(--z-space-2) var(--z-space-35)",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "var(--z-space-2)",
    fontSize: 13,
    color: ADMIN_COLORS.textSecondary,
    transition: "background 0.1s",
    userSelect: "none",
  },

  listItemActive: {
    background: ADMIN_COLORS.accentGreenBg,
    color: ADMIN_COLORS.textPrimary,
    fontWeight: 500,
    borderLeft: `2px solid ${ADMIN_COLORS.accentGreen}`,
    paddingLeft: "var(--z-space-3)",
  },

  sidebarItem: {
    padding: "var(--z-space-2) var(--z-space-35)",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "var(--z-space-2)",
    fontSize: 13,
    fontWeight: 500,
    color: ADMIN_COLORS.sidebarText,
    transition: "background 0.1s",
    userSelect: "none",
  },

  sidebarItemActive: {
    background: ADMIN_COLORS.sidebarActive,
    color: ADMIN_COLORS.sidebarTextActive,
    fontWeight: 700,
    borderLeft: `3px solid ${ADMIN_COLORS.sidebarAccent}`,
    paddingLeft: "var(--z-space-3)",
  },

  card: {
    background: ADMIN_COLORS.surfaceBase,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: ADMIN_RADIUS.lg,
    padding: "var(--z-space-35) var(--z-space-4)",
    marginBottom: "var(--z-space-25)",
    boxShadow: ADMIN_SHADOW.sm,
  },

  cardInset: {
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: ADMIN_RADIUS.md,
    padding: "var(--z-space-25) var(--z-space-3)",
    marginBottom: "var(--z-space-2)",
  },

  formGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "var(--z-space-1)",
    marginBottom: "var(--z-space-05)",
  },

  label: {
    fontSize: 10,
    fontWeight: 600,
    color: ADMIN_COLORS.textSubtle,
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    fontFamily: ADMIN_TYPE.fontMono,
    display: "block",
    marginBottom: "var(--z-space-1)",
  },

  input: {
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: ADMIN_RADIUS.md,
    color: ADMIN_COLORS.textPrimary,
    fontSize: 13,
    padding: "var(--z-space-2) var(--z-space-25)",
    width: "100%",
    outline: "none",
    transition: "border-color 0.15s",
    boxSizing: "border-box",
    fontFamily: ADMIN_TYPE.fontFamily,
  },

  select: {
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: ADMIN_RADIUS.md,
    color: ADMIN_COLORS.textPrimary,
    fontSize: 13,
    padding: "var(--z-space-2) var(--z-space-25)",
    width: "100%",
    outline: "none",
  },

  btn: {
    padding: "var(--z-space-2) var(--z-space-35)",
    borderRadius: ADMIN_RADIUS.md,
    border: "none",
    cursor: "pointer",
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: "0.02em",
    transition: "filter 0.15s, background 0.15s",
    whiteSpace: "nowrap",
    fontFamily: ADMIN_TYPE.fontFamily,
  },

  // Primary = trail orange (the bold "save / commit" CTA in the trail palette)
  btnPrimary: {
    background: ADMIN_COLORS.accentAmber,
    color: "#0A0E12",
  },

  btnSecondary: {
    background: ADMIN_COLORS.surfaceSunken,
    color: ADMIN_COLORS.textSecondary,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
  },

  btnDanger: {
    background: ADMIN_COLORS.accentRedBg,
    color: ADMIN_COLORS.accentRed,
    border: `1px solid ${ADMIN_COLORS.accentRedBorder}`,
  },

  btnGhost: {
    background: "transparent",
    color: ADMIN_COLORS.textMuted,
    border: "none",
  },

  badge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "var(--z-space-1)",
    padding: "var(--z-space-05) var(--z-space-2)",
    borderRadius: ADMIN_RADIUS.sm,
    fontSize: 10,
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    whiteSpace: "nowrap",
    fontFamily: ADMIN_TYPE.fontMono,
  },

  // Status badges
  badgeAnnounced: { background: "rgba(127,162,200,0.10)", color: "#7FA2C8", border: "1px solid rgba(127,162,200,0.30)" },
  badgeActive:    { background: ADMIN_COLORS.accentGreenBg, color: ADMIN_COLORS.accentGreen, border: `1px solid ${ADMIN_COLORS.accentGreenBorder}` },
  badgeCompleted: { background: ADMIN_COLORS.surfaceSunken, color: ADMIN_COLORS.textMuted,   border: `1px solid ${ADMIN_COLORS.surfaceBorder}` },
  badgeCancelled: { background: ADMIN_COLORS.accentRedBg,   color: ADMIN_COLORS.accentRed,   border: `1px solid ${ADMIN_COLORS.accentRedBorder}` },

  // Difficulty — gradient from glacier (B) → trail (SS)
  badgeDiffB:  { background: ADMIN_COLORS.accentBlueBg,  color: ADMIN_COLORS.accentBlue,  border: `1px solid ${ADMIN_COLORS.accentBlueBorder}` },
  badgeDiffA:  { background: "rgba(127,162,200,0.10)",   color: "#7FA2C8",                border: "1px solid rgba(127,162,200,0.30)" },
  badgeDiffS:  { background: ADMIN_COLORS.accentGreenBg, color: ADMIN_COLORS.accentGreen, border: `1px solid ${ADMIN_COLORS.accentGreenBorder}` },
  badgeDiffSS: { background: ADMIN_COLORS.accentAmberBg, color: ADMIN_COLORS.accentAmber, border: `1px solid ${ADMIN_COLORS.accentAmberBorder}` },

  // Data phase
  badgePhaseAnnounced:   { background: "rgba(127,162,200,0.10)", color: "#7FA2C8",                border: "1px solid rgba(127,162,200,0.30)" },
  badgePhaseRaceBook:    { background: ADMIN_COLORS.accentGreenBg, color: ADMIN_COLORS.accentGreen, border: `1px solid ${ADMIN_COLORS.accentGreenBorder}` },
  badgePhaseGpxTrack:    { background: ADMIN_COLORS.accentBlueBg,  color: ADMIN_COLORS.accentBlue,  border: `1px solid ${ADMIN_COLORS.accentBlueBorder}` },
  badgePhaseGpxComplete: { background: "rgba(79,179,169,0.16)",    color: "#79CFC4",                border: "1px solid rgba(79,179,169,0.45)" },

  raceCard: {
    background: ADMIN_COLORS.surfaceBase,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: "var(--z-radius-lg)",
    padding: "var(--z-space-35) var(--z-space-4)",
    marginBottom: "var(--z-space-2)",
    boxShadow: ADMIN_SHADOW.sm,
    transition: "border-color 0.15s, box-shadow 0.15s",
    cursor: "default",
  },

  panelHeader: {
    padding: "var(--z-space-0) var(--z-space-4)",
    borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: "0.14em",
    color: ADMIN_COLORS.textPrimary,
    background: ADMIN_COLORS.surfaceBase,
    minHeight: 44,
    textTransform: "uppercase",
    fontFamily: ADMIN_TYPE.fontMono,
  },

  tag: {
    display: "inline-flex",
    alignItems: "center",
    padding: "var(--z-space-05) var(--z-space-2)",
    borderRadius: "var(--z-radius-sm)",
    fontSize: 10,
    fontWeight: 500,
    letterSpacing: "0.04em",
    background: ADMIN_COLORS.surfaceSunken,
    color: ADMIN_COLORS.textMuted,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    fontFamily: ADMIN_TYPE.fontMono,
  },

  countPill: {
    background: ADMIN_COLORS.surfaceSunken,
    color: ADMIN_COLORS.textMuted,
    borderRadius: ADMIN_RADIUS.pill,
    fontSize: 10,
    fontWeight: 600,
    padding: "var(--z-space-05) var(--z-space-15)",
    minWidth: 18,
    textAlign: "center",
    fontFamily: ADMIN_TYPE.fontMono,
  },

  countPillDark: {
    background: "rgba(255,255,255,0.06)",
    color: "rgba(255,255,255,0.5)",
    borderRadius: ADMIN_RADIUS.pill,
    fontSize: 10,
    fontWeight: 600,
    padding: "var(--z-space-05) var(--z-space-15)",
    minWidth: 18,
    textAlign: "center",
    fontFamily: ADMIN_TYPE.fontMono,
  },

  divider: {
    height: 1,
    background: ADMIN_COLORS.surfaceBorder,
    margin: "var(--z-space-2) var(--z-space-0)",
    border: "none",
  },

  row: { display: "flex", alignItems: "center", gap: "var(--z-space-2)" },
  rowBetween: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--z-space-2)" },

  emptyState: {
    padding: "var(--z-space-6) calc(var(--z-space-4) + var(--z-space-1))",
    textAlign: "center",
    color: ADMIN_COLORS.textSubtle,
    fontSize: 13,
  },

  toast: {
    position: "fixed", bottom: 24, right: 24,
    background: ADMIN_COLORS.surfaceRaised,
    color: ADMIN_COLORS.textPrimary,
    border: `1px solid ${ADMIN_COLORS.borderStrong}`,
    borderRadius: ADMIN_RADIUS.lg,
    padding: "var(--z-space-25) var(--z-space-4)",
    fontSize: 13,
    fontWeight: 500,
    boxShadow: ADMIN_SHADOW.lg,
    zIndex: 9999,
  },

  overlay: {
    position: "fixed", inset: 0,
    background: "rgba(7,10,13,0.65)",
    backdropFilter: "blur(2px)",
    zIndex: 2000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  modal: {
    background: ADMIN_COLORS.surfaceBase,
    border: `1px solid ${ADMIN_COLORS.borderStrong}`,
    borderRadius: ADMIN_RADIUS.xl,
    padding: "var(--z-space-5)",
    width: 400,
    maxWidth: "90vw",
    boxShadow: ADMIN_SHADOW.modal,
  },
};

// ─── HELPERS ──────────────────────────────────────────────────────────────────

export function getDiffBadgeStyle(tier) {
  return {
    B:  ADMIN_S.badgeDiffB,
    A:  ADMIN_S.badgeDiffA,
    S:  ADMIN_S.badgeDiffS,
    SS: ADMIN_S.badgeDiffSS,
  }[tier] ?? ADMIN_S.badgeDiffA;
}

export function getPhaseBadgeStyle(phase) {
  return {
    announced:    ADMIN_S.badgePhaseAnnounced,
    race_book:    ADMIN_S.badgePhaseRaceBook,
    gpx_track:    ADMIN_S.badgePhaseGpxTrack,
    gpx_complete: ADMIN_S.badgePhaseGpxComplete,
  }[phase] ?? ADMIN_S.badgePhaseAnnounced;
}

export function getStatusBadgeStyle(status) {
  return {
    announced: ADMIN_S.badgeAnnounced,
    active:    ADMIN_S.badgeActive,
    completed: ADMIN_S.badgeCompleted,
    cancelled: ADMIN_S.badgeCancelled,
  }[status] ?? ADMIN_S.badgeAnnounced;
}

export function getQualBadgeStyle(bodyId) {
  const map = {
    utmb: { background: "rgba(127,162,200,0.10)", color: ADMIN_COLORS.utmbColor, border: "1px solid rgba(127,162,200,0.30)" },
    itra: { background: ADMIN_COLORS.accentBlueBg, color: ADMIN_COLORS.itraColor, border: `1px solid ${ADMIN_COLORS.accentBlueBorder}` },
    vts:  { background: ADMIN_COLORS.accentRedBg,  color: ADMIN_COLORS.vtsColor,  border: `1px solid ${ADMIN_COLORS.accentRedBorder}` },
    urs:  { background: ADMIN_COLORS.accentPurpleBg, color: ADMIN_COLORS.ursColor, border: "1px solid rgba(167,139,201,0.30)" },
    aim:  { background: ADMIN_COLORS.accentGreenBg, color: ADMIN_COLORS.aimColor, border: `1px solid ${ADMIN_COLORS.accentGreenBorder}` },
  };
  return map[bodyId] ?? { background: ADMIN_COLORS.surfaceSunken, color: ADMIN_COLORS.textMuted, border: `1px solid ${ADMIN_COLORS.surfaceBorder}` };
}
