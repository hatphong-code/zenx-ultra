/* ZenX Ultra — canonical theme tokens (SINGLE SOURCE OF TRUTH)
 * Ported verbatim from the design prototype (zenx-theme.jsx · buildZ()).
 *
 * Two axes:
 *   palette : "cool" (midnight / emerald)  |  "warm" (alpenglow / stone)
 *   mode    : "dark"  |  "light"
 *
 * Status colors (green/indigo/purple/amber/yellow/red) are CONSTANT per mode so
 * the data never lies — only the neutral base + brand ACCENT swing by palette.
 *
 * IMPORTANT: this is the USER/front-end theme only. The Admin app keeps its own
 * "Topo Atlas" palette — do NOT point admin screens at these tokens.
 */

const DISPLAY_FONT = "'Noto Serif Display', Georgia, serif";
const BODY_FONT = "'Hanken Grotesk', system-ui, sans-serif";

export const BRAND_COLORS = {
  white: "#FFFFFF",
  strava: "#FC4C02",
  garmin: "#005EB8",
  coros: "#E8173A",
  googleBlue: "#4285F4",
  googleGreen: "#34A853",
  googleYellow: "#FBBC05",
  googleRed: "#EA4335",
  qualUtmb: "#00AEEF",
  qualItra: "#E94B35",
  qualWtm: "#1DB954",
  qualVts: "#DC2626",
  qualUrs: "#7C3AED",
  qualAim: "#B45309",
  activityEasy: "#4A8E7B",
  activityCrosstrain: "#5E7FA8",
  navWarmDim: "#A8946F",
  warmCard: "#FCF8F0",
};

export const FONTS = {
  display: DISPLAY_FONT,
  body: BODY_FONT,
  // Compatibility aliases while legacy pages are migrated to display/body.
  // They still render only the two canonical app fonts.
  serif: DISPLAY_FONT,
  sans: BODY_FONT,
  mono: BODY_FONT,
};

export const TYPOGRAPHY = {
  textXs: "10px",
  textSm: "11px",
  textMd: "12px",
  textBase: "13px",
  textLg: "16px",
  textXl: "20px",
  text2xl: "26px",
  text3xl: "30px",
  leadingTight: "1.08",
  leadingNormal: "1.35",
  leadingRelaxed: "1.6",
  trackingTight: "0.01em",
  trackingNormal: "0.03em",
  trackingWide: "0.06em",
  trackingCaps: "0.08em",
  trackingLabel: "0.105em",
};

export const SPACING = {
  space0: "0px",
  space05: "2px",
  space1: "4px",
  space15: "6px",
  space2: "8px",
  space25: "10px",
  space3: "12px",
  space35: "14px",
  space4: "16px",
  space5: "24px",
  space6: "32px",
  space7: "40px",
  space8: "48px",
  space9: "56px",
  space10: "64px",
  radiusSm: "6px",
  radiusMd: "9px",
  radiusLg: "12px",
  radiusPill: "999px",
  cardPad: "16px",
  sectionGap: "24px",
};

// semantic status — identical within a mode across palettes
const STATUS_DARK = {
  green: "#00C896", indigo: "#6C7EF0", purple: "#8B6FD4",
  amber: "#EF9F27", yellow: "#F7C940", red: "#E05555",
};
const STATUS_LIGHT = {
  green: "#0E9E78", indigo: "#4F5FD6", purple: "#6E54C0",
  amber: "#C77B12", yellow: "#C99A06", red: "#C8443F",
};

// neutral + brand-accent recipes per palette × mode
const NEUTRALS = {
  cool: {
    dark: {
      accent: "#00C896",
      bg: "#05080D", card: "#0E1522", panel: "#111827",
      border: "#202D44", borderMuted: "#293750",
      t1: "#E8F2EE", t2: "#CFE3DC", label: "#AECEC4", muted: "#90B5AA", dim: "#728E84",
      heroTint: "rgba(8,12,20,0.62)",
      bodyBg: "radial-gradient(1100px 700px at 50% -10%, #0b111b 0%, #04070c 55%, #020409 100%)",
    },
    light: {
      accent: "#0E9E78",
      bg: "#EEF3F1", card: "#FFFFFF", panel: "#F4F8F6",
      border: "#D7E4DE", borderMuted: "#E3EDE8",
      t1: "#13201B", t2: "#2C3D35", label: "#3C5249", muted: "#496055", dim: "#6B8479",
      heroTint: "rgba(12,28,22,0.34)",
      bodyBg: "radial-gradient(1100px 700px at 50% -10%, #f3f7f5 0%, #e6efea 60%, #dde8e2 100%)",
    },
  },
  warm: {
    dark: {
      accent: "#F4B860",
      bg: "#12100B", card: "#211C14", panel: "#241E15",
      border: "#2E2718", borderMuted: "#3C3320",
      t1: "#F3ECDE", t2: "#DBD1BE", label: "#B7A88C", muted: "#90836A", dim: "#5C5440",
      heroTint: "rgba(18,16,11,0.58)",
      bodyBg: "radial-gradient(1100px 700px at 50% -10%, #1c1810 0%, #0f0d08 58%, #0a0805 100%)",
    },
    light: {
      accent: "#C7531C",
      bg: "#F3ECDE", card: "#FCF8F0", panel: "#F7F0E2",
      border: "#E2D5BD", borderMuted: "#ECE2CE",
      t1: "#201910", t2: "#443A28", label: "#5E4F36", muted: "#6A5B41", dim: "#8A7A58",
      heroTint: "rgba(34,24,12,0.32)",
      bodyBg: "radial-gradient(1100px 700px at 50% -10%, #faf3e6 0%, #efe5d2 60%, #e6d9c0 100%)",
    },
  },
};

/** Build a full flat token set for palette × mode. */
export function buildTokens(palette = "cool", mode = "dark") {
  const p = NEUTRALS[palette] ? palette : "cool";
  const m = mode === "light" ? "light" : "dark";
  const status = m === "light" ? STATUS_LIGHT : STATUS_DARK;
  return { ...FONTS, ...TYPOGRAPHY, ...SPACING, ...status, ...NEUTRALS[p][m], _palette: p, _mode: m };
}

/** App theme: Dark is the navy/teal theme; Light is the cream/orange theme. */
export function theme(mode = "dark") {
  return mode === "light" ? buildTokens("warm", "light") : buildTokens("cool", "dark");
}

export { NEUTRALS, STATUS_DARK, STATUS_LIGHT };
