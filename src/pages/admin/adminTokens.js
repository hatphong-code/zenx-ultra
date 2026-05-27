// src/pages/admin/adminTokens.js
// ZenX Admin — Light Design System
// v1.0 — D3-S2 UI
//
// Philosophy: Clean tool UI — Notion/Linear inspired.
// High information density, sharp typography, minimal chrome.
// Completely separate from app dark theme.

// ─── COLOR PALETTE ────────────────────────────────────────────────────────────

export const ADMIN_COLORS = {
  // Backgrounds
  pageBg:       "#F4F5F7",   // page / root bg — cool off-white
  surfaceBase:  "#FFFFFF",   // panels, cards
  surfaceRaised:"#FFFFFF",   // modals, dropdowns (shadow-elevated)
  surfaceSunken:"#F0F2F5",   // input bg, code bg, nested sections
  surfaceBorder:"#E3E6EA",   // inner borders (light)
  borderStrong: "#CDD1D8",   // stronger borders

  // Text
  textPrimary:  "#111827",   // headings, primary content
  textSecondary:"#374151",   // body, labels
  textMuted:    "#6B7280",   // secondary labels, hints
  textSubtle:   "#9CA3AF",   // placeholders, very muted
  textDisabled: "#D1D5DB",

  // Accent — keep ZenX green but more saturated on light bg
  accentGreen:  "#059669",   // primary action, success
  accentGreenBg:"#ECFDF5",   // green tinted bg
  accentGreenBorder: "#6EE7B7",

  accentBlue:   "#2563EB",   // links, info
  accentBlueBg: "#EFF6FF",
  accentBlueBorder: "#BFDBFE",

  accentAmber:  "#D97706",   // warning
  accentAmberBg:"#FFFBEB",
  accentAmberBorder: "#FDE68A",

  accentRed:    "#DC2626",   // danger, error
  accentRedBg:  "#FEF2F2",
  accentRedBorder: "#FECACA",

  accentPurple: "#7C3AED",   // coach / AI
  accentPurpleBg: "#F5F3FF",

  // Qualification body colors (on light bg — darker versions)
  utmbColor:    "#1D4ED8",   // UTMB — deeper blue
  itraColor:    "#065F46",   // ITRA — deep green
  vtsColor:     "#B91C1C",   // VTS — deep red
  ursColor:     "#6D28D9",   // URS — deep purple
  aimColor:     "#92400E",   // AIM — deep amber

  // Sidebar
  sidebarBg:    "#1A1F2E",   // dark sidebar — contrast against light main
  sidebarText:  "#9CA3B8",
  sidebarTextActive: "#FFFFFF",
  sidebarActive:"#252D3F",
  sidebarBorder:"#252D3F",
  sidebarAccent:"#10B981",   // green accent on dark bg
};

// ─── TYPOGRAPHY ───────────────────────────────────────────────────────────────

export const ADMIN_TYPE = {
  fontFamily:   "'Inter', 'SF Pro Text', -apple-system, BlinkMacSystemFont, sans-serif",
  fontMono:     "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",

  // Scale
  xs:   { fontSize: 10, lineHeight: "14px" },
  sm:   { fontSize: 11, lineHeight: "16px" },
  base: { fontSize: 12, lineHeight: "18px" },
  md:   { fontSize: 13, lineHeight: "20px" },
  lg:   { fontSize: 14, lineHeight: "20px" },
  xl:   { fontSize: 16, lineHeight: "24px" },
  "2xl":{ fontSize: 18, lineHeight: "28px" },

  // Semantic
  label:   { fontSize: 11, fontWeight: 500, letterSpacing: "0.04em", color: ADMIN_COLORS.textMuted },
  caption: { fontSize: 10, fontWeight: 500, letterSpacing: "0.08em", textTransform: "uppercase", color: ADMIN_COLORS.textSubtle },
  heading: { fontSize: 13, fontWeight: 600, color: ADMIN_COLORS.textPrimary },
  code:    { fontFamily: "'JetBrains Mono', monospace", fontSize: 11 },
};

// ─── SPACING ──────────────────────────────────────────────────────────────────

export const ADMIN_SPACE = {
  xs: 4, sm: 6, md: 8, lg: 12, xl: 16, "2xl": 24, "3xl": 32,
};

// ─── RADIUS ───────────────────────────────────────────────────────────────────

export const ADMIN_RADIUS = {
  sm:  4,
  md:  6,
  lg:  8,
  xl:  10,
  pill: 999,
};

// ─── SHADOWS ──────────────────────────────────────────────────────────────────

export const ADMIN_SHADOW = {
  sm:  "0 1px 2px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.04)",
  md:  "0 2px 6px rgba(0,0,0,0.07), 0 1px 3px rgba(0,0,0,0.05)",
  lg:  "0 4px 16px rgba(0,0,0,0.10), 0 2px 6px rgba(0,0,0,0.06)",
  xl:  "0 8px 32px rgba(0,0,0,0.12), 0 4px 12px rgba(0,0,0,0.08)",
  modal: "0 20px 60px rgba(0,0,0,0.18), 0 8px 24px rgba(0,0,0,0.10)",
};

// ─── COMPONENT STYLES ─────────────────────────────────────────────────────────
// Pre-built style objects — import and spread into component styles

export const ADMIN_S = {

  // Layout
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

  panelHeader: {
    padding: "12px 14px 10px",
    borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    flexShrink: 0,
  },

  panelBody: {
    flex: 1,
    overflow: "auto",
    padding: "6px 0",
  },

  // Sidebar (left panel — stays dark)
  sidebarPanel: {
    background: ADMIN_COLORS.sidebarBg,
    borderRight: `1px solid ${ADMIN_COLORS.sidebarBorder}`,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },

  sidebarHeader: {
    padding: "12px 14px 10px",
    borderBottom: `1px solid ${ADMIN_COLORS.sidebarBorder}`,
    flexShrink: 0,
  },

  // Section labels (in panels)
  sectionDivider: {
    padding: "10px 14px 4px",
    ...ADMIN_TYPE.caption,
  },

  // List items
  listItem: {
    padding: "7px 14px",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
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
    paddingLeft: 12,
  },

  // Sidebar list items (dark)
  sidebarItem: {
    padding: "7px 14px",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    fontSize: 13,
    color: ADMIN_COLORS.sidebarText,
    transition: "background 0.1s",
    userSelect: "none",
  },

  sidebarItemActive: {
    background: "rgba(16,185,129,0.12)",
    color: "#FFFFFF",
    fontWeight: 600,
    borderLeft: "3px solid #10B981",
    paddingLeft: 11,
  },

  // Cards / content blocks
  card: {
    background: ADMIN_COLORS.surfaceBase,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: ADMIN_RADIUS.lg,
    padding: "14px 16px",
    marginBottom: 10,
    boxShadow: ADMIN_SHADOW.sm,
  },

  cardInset: {
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: ADMIN_RADIUS.md,
    padding: "10px 12px",
    marginBottom: 8,
  },

  // Form elements
  formGroup: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    marginBottom: 2,
  },

  label: {
    fontSize: 11,
    fontWeight: 500,
    color: ADMIN_COLORS.textMuted,
    letterSpacing: "0.04em",
    display: "block",
    marginBottom: 3,
  },

  input: {
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: ADMIN_RADIUS.md,
    color: ADMIN_COLORS.textPrimary,
    fontSize: 13,
    padding: "6px 10px",
    width: "100%",
    outline: "none",
    transition: "border-color 0.15s",
    boxSizing: "border-box",
  },

  select: {
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: ADMIN_RADIUS.md,
    color: ADMIN_COLORS.textPrimary,
    fontSize: 13,
    padding: "6px 10px",
    width: "100%",
    outline: "none",
  },

  // Buttons
  btn: {
    padding: "6px 14px",
    borderRadius: ADMIN_RADIUS.md,
    border: "none",
    cursor: "pointer",
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: "0.02em",
    transition: "opacity 0.1s, background 0.1s",
    whiteSpace: "nowrap",
  },

  btnPrimary: {
    background: ADMIN_COLORS.accentGreen,
    color: "#FFFFFF",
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

  // Badges / pills
  badge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 3,
    padding: "2px 7px",
    borderRadius: ADMIN_RADIUS.sm,
    fontSize: 10,
    fontWeight: 600,
    letterSpacing: "0.06em",
    whiteSpace: "nowrap",
  },

  // Status badges
  badgeAnnounced: { background: ADMIN_COLORS.accentBlueBg,  color: ADMIN_COLORS.accentBlue,  border: `1px solid ${ADMIN_COLORS.accentBlueBorder}` },
  badgeActive:    { background: ADMIN_COLORS.accentGreenBg, color: ADMIN_COLORS.accentGreen, border: `1px solid ${ADMIN_COLORS.accentGreenBorder}` },
  badgeCompleted: { background: ADMIN_COLORS.surfaceSunken, color: ADMIN_COLORS.textMuted,   border: `1px solid ${ADMIN_COLORS.surfaceBorder}` },
  badgeCancelled: { background: ADMIN_COLORS.accentRedBg,   color: ADMIN_COLORS.accentRed,   border: `1px solid ${ADMIN_COLORS.accentRedBorder}` },

  // Difficulty badges
  badgeDiffB:  { background: "#F0FDF4", color: "#15803D", border: "1px solid #BBF7D0" },
  badgeDiffA:  { background: ADMIN_COLORS.accentBlueBg,  color: ADMIN_COLORS.accentBlue,  border: `1px solid ${ADMIN_COLORS.accentBlueBorder}` },
  badgeDiffS:  { background: ADMIN_COLORS.accentAmberBg, color: ADMIN_COLORS.accentAmber, border: `1px solid ${ADMIN_COLORS.accentAmberBorder}` },
  badgeDiffSS: { background: ADMIN_COLORS.accentRedBg,   color: ADMIN_COLORS.accentRed,   border: `1px solid ${ADMIN_COLORS.accentRedBorder}` },

  // Data phase badges
  badgePhaseAnnounced:   { background: ADMIN_COLORS.accentBlueBg,   color: ADMIN_COLORS.accentBlue,   border: `1px solid ${ADMIN_COLORS.accentBlueBorder}` },
  badgePhaseRaceBook:    { background: ADMIN_COLORS.accentAmberBg,  color: ADMIN_COLORS.accentAmber,  border: `1px solid ${ADMIN_COLORS.accentAmberBorder}` },
  badgePhaseGpxTrack:    { background: ADMIN_COLORS.accentGreenBg,  color: ADMIN_COLORS.accentGreen,  border: `1px solid ${ADMIN_COLORS.accentGreenBorder}` },
  badgePhaseGpxComplete: { background: "#F0FDF4", color: "#15803D", border: "1px solid #86EFAC" },

  // Race card — main content card in right panel
  raceCard: {
    background: "#FFFFFF",
    border: "1px solid #E8EAED",
    borderRadius: 8,
    padding: "12px 14px",
    marginBottom: 1,
    boxShadow: "0 1px 2px rgba(0,0,0,0.04), 0 1px 4px rgba(0,0,0,0.02)",
    transition: "box-shadow 0.15s, border-color 0.15s",
    cursor: "default",
  },

  // Panel header — stronger visual presence
  panelHeader: {
    padding: "0 16px",
    borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.04em",
    color: ADMIN_COLORS.textPrimary,
    background: "#FAFBFC",
    minHeight: 44,
    textTransform: "uppercase",
  },

  // Tags (event tags, inline pills)
  tag: {
    display: "inline-flex",
    alignItems: "center",
    padding: "2px 8px",
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 500,
    letterSpacing: "0.04em",
    background: ADMIN_COLORS.surfaceSunken,
    color: ADMIN_COLORS.textMuted,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
  },

  // Count pill (e.g. "7" in sidebar)
  countPill: {
    background: ADMIN_COLORS.surfaceSunken,
    color: ADMIN_COLORS.textMuted,
    borderRadius: ADMIN_RADIUS.pill,
    fontSize: 10,
    fontWeight: 600,
    padding: "1px 6px",
    minWidth: 18,
    textAlign: "center",
  },

  countPillDark: {
    background: "rgba(255,255,255,0.08)",
    color: "rgba(255,255,255,0.4)",
    borderRadius: ADMIN_RADIUS.pill,
    fontSize: 10,
    fontWeight: 600,
    padding: "1px 6px",
    minWidth: 18,
    textAlign: "center",
  },

  // Divider
  divider: {
    height: 1,
    background: ADMIN_COLORS.surfaceBorder,
    margin: "8px 0",
    border: "none",
  },

  // Row / flex helpers
  row: { display: "flex", alignItems: "center", gap: 8 },
  rowBetween: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 },

  // Empty state
  emptyState: {
    padding: "32px 20px",
    textAlign: "center",
    color: ADMIN_COLORS.textSubtle,
    fontSize: 13,
  },

  // Toast / notification
  toast: {
    position: "fixed", bottom: 24, right: 24,
    background: ADMIN_COLORS.textPrimary,
    color: "#FFFFFF",
    borderRadius: ADMIN_RADIUS.lg,
    padding: "10px 16px",
    fontSize: 13,
    fontWeight: 500,
    boxShadow: ADMIN_SHADOW.lg,
    zIndex: 9999,
  },

  // Modal overlay
  overlay: {
    position: "fixed", inset: 0,
    background: "rgba(17,24,39,0.45)",
    backdropFilter: "blur(2px)",
    zIndex: 2000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  modal: {
    background: ADMIN_COLORS.surfaceBase,
    borderRadius: ADMIN_RADIUS.xl,
    padding: 24,
    width: 400,
    maxWidth: "90vw",
    boxShadow: ADMIN_SHADOW.modal,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
  },
};

// ─── HELPERS ──────────────────────────────────────────────────────────────────

/**
 * getDiffBadgeStyle — difficulty tier → badge style
 */
export function getDiffBadgeStyle(tier) {
  return {
    B:  ADMIN_S.badgeDiffB,
    A:  ADMIN_S.badgeDiffA,
    S:  ADMIN_S.badgeDiffS,
    SS: ADMIN_S.badgeDiffSS,
  }[tier] ?? ADMIN_S.badgeDiffA;
}

/**
 * getPhaseBadgeStyle — dataPhase → badge style
 */
export function getPhaseBadgeStyle(phase) {
  return {
    announced:    ADMIN_S.badgePhaseAnnounced,
    race_book:    ADMIN_S.badgePhaseRaceBook,
    gpx_track:    ADMIN_S.badgePhaseGpxTrack,
    gpx_complete: ADMIN_S.badgePhaseGpxComplete,
  }[phase] ?? ADMIN_S.badgePhaseAnnounced;
}

/**
 * getStatusBadgeStyle — edition status → badge style
 */
export function getStatusBadgeStyle(status) {
  return {
    announced: ADMIN_S.badgeAnnounced,
    active:    ADMIN_S.badgeActive,
    completed: ADMIN_S.badgeCompleted,
    cancelled: ADMIN_S.badgeCancelled,
  }[status] ?? ADMIN_S.badgeAnnounced;
}

/**
 * getQualBadgeStyle — qualification body → badge style (light theme)
 */
export function getQualBadgeStyle(bodyId) {
  const map = {
    utmb: { background: "#EFF6FF", color: ADMIN_COLORS.utmbColor, border: "1px solid #BFDBFE" },
    itra: { background: "#ECFDF5", color: ADMIN_COLORS.itraColor, border: "1px solid #6EE7B7" },
    vts:  { background: "#FEF2F2", color: ADMIN_COLORS.vtsColor,  border: "1px solid #FECACA" },
    urs:  { background: "#F5F3FF", color: ADMIN_COLORS.ursColor,  border: "1px solid #DDD6FE" },
    aim:  { background: "#FFFBEB", color: ADMIN_COLORS.aimColor,  border: "1px solid #FDE68A" },
  };
  return map[bodyId] ?? { background: ADMIN_COLORS.surfaceSunken, color: ADMIN_COLORS.textMuted, border: `1px solid ${ADMIN_COLORS.surfaceBorder}` };
}