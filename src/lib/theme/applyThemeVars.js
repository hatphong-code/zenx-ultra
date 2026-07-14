/* ZenX Ultra — theme runtime: tokens → CSS custom properties.
 *
 * Sets every brand token as a --z-* variable on a target element (default :root),
 * PLUS an --z-*-rgb triplet for each color so alpha tints work without hand-mixed
 * hex. After this runs, components reference colors as:
 *
 *   color: var(--z-t1)
 *   background: var(--z-card)
 *   border: 1px solid var(--z-border)
 *   background: rgba(var(--z-accent-rgb), 0.12)   // ← tints
 *
 * and the whole UI re-skins on theme change with zero per-component work.
 */

import { buildTokens, theme } from "./tokens";

// Hex color strings are converted to an "r,g,b" triplet; non-hex values pass through for the
// base var, and skips the -rgb companion when it can't be parsed.
function hexToTriplet(hex) {
  if (typeof hex !== "string") return null;
  const m = hex.trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return null;
  const n = m[1];
  return `${parseInt(n.slice(0, 2), 16)},${parseInt(n.slice(2, 4), 16)},${parseInt(n.slice(4, 6), 16)}`;
}

// token key → CSS var base name (camelCase → kebab)
const VAR_NAME = {
  accent: "accent", bg: "bg", card: "card", panel: "panel",
  border: "border", borderMuted: "border-muted",
  t1: "t1", t2: "t2", label: "label", muted: "muted", dim: "dim",
  green: "green", indigo: "indigo", purple: "purple",
  amber: "amber", yellow: "yellow", red: "red",
  heroTint: "hero-tint",
};

/** Write all --z-* (and --z-*-rgb) vars for palette × mode onto `target`. */
function resolveTokens(mode, palette) {
  return palette === "brand" ? theme(mode) : buildTokens(palette, mode);
}

export function applyThemeVars(mode = "dark", target, palette = "brand") {
  const el = target || document.documentElement;
  const tk = resolveTokens(mode, palette);

  for (const [key, name] of Object.entries(VAR_NAME)) {
    const val = tk[key];
    if (val == null) continue;
    el.style.setProperty(`--z-${name}`, val);
    const trip = hexToTriplet(val);
    if (trip) el.style.setProperty(`--z-${name}-rgb`, trip);
  }

  // typography — canonical 2-font system.
  el.style.setProperty("--z-font-display", tk.display);
  el.style.setProperty("--z-font-body", tk.body);
  // Compatibility aliases during page-by-page migration.
  el.style.setProperty("--z-font-serif", tk.display);
  el.style.setProperty("--z-font-sans", tk.body);
  el.style.setProperty("--z-font-mono", tk.body);

  el.style.setProperty("--z-text-xs", tk.textXs);
  el.style.setProperty("--z-text-sm", tk.textSm);
  el.style.setProperty("--z-text-md", tk.textMd);
  el.style.setProperty("--z-text-base", tk.textBase);
  el.style.setProperty("--z-text-lg", tk.textLg);
  el.style.setProperty("--z-text-xl", tk.textXl);
  el.style.setProperty("--z-text-2xl", tk.text2xl);
  el.style.setProperty("--z-text-3xl", tk.text3xl);
  el.style.setProperty("--z-leading-tight", tk.leadingTight);
  el.style.setProperty("--z-leading-normal", tk.leadingNormal);
  el.style.setProperty("--z-leading-relaxed", tk.leadingRelaxed);
  el.style.setProperty("--z-tracking-tight", tk.trackingTight);
  el.style.setProperty("--z-tracking-normal", tk.trackingNormal);
  el.style.setProperty("--z-tracking-wide", tk.trackingWide);
  el.style.setProperty("--z-tracking-caps", tk.trackingCaps);
  el.style.setProperty("--z-tracking-label", tk.trackingLabel);

  el.style.setProperty("--z-space-0", tk.space0);
  el.style.setProperty("--z-space-05", tk.space05);
  el.style.setProperty("--z-space-1", tk.space1);
  el.style.setProperty("--z-space-15", tk.space15);
  el.style.setProperty("--z-space-2", tk.space2);
  el.style.setProperty("--z-space-25", tk.space25);
  el.style.setProperty("--z-space-3", tk.space3);
  el.style.setProperty("--z-space-35", tk.space35);
  el.style.setProperty("--z-space-4", tk.space4);
  el.style.setProperty("--z-space-5", tk.space5);
  el.style.setProperty("--z-space-6", tk.space6);
  el.style.setProperty("--z-space-7", tk.space7);
  el.style.setProperty("--z-space-8", tk.space8);
  el.style.setProperty("--z-space-9", tk.space9);
  el.style.setProperty("--z-space-10", tk.space10);
  el.style.setProperty("--z-radius-sm", tk.radiusSm);
  el.style.setProperty("--z-radius-md", tk.radiusMd);
  el.style.setProperty("--z-radius-lg", tk.radiusLg);
  el.style.setProperty("--z-radius-pill", tk.radiusPill);
  el.style.setProperty("--z-card-pad", tk.cardPad);
  el.style.setProperty("--z-section-gap", tk.sectionGap);

  // page chrome
  el.style.setProperty("--z-body-bg", tk.bodyBg);
  if (el === document.documentElement) {
    document.body.style.background = tk.bodyBg;
    el.style.colorScheme = mode;
  }
  return tk;
}

/** Inline style object (handy for a root container if you prefer not to touch :root). */
export function themeVarStyle(mode = "dark", palette = "brand") {
  const tk = resolveTokens(mode, palette);
  const out = {};
  for (const [key, name] of Object.entries(VAR_NAME)) {
    const val = tk[key];
    if (val == null) continue;
    out[`--z-${name}`] = val;
    const trip = hexToTriplet(val);
    if (trip) out[`--z-${name}-rgb`] = trip;
  }
  out["--z-font-display"] = tk.display;
  out["--z-font-body"] = tk.body;
  out["--z-font-serif"] = tk.display;
  out["--z-font-sans"] = tk.body;
  out["--z-font-mono"] = tk.body;
  out["--z-text-xs"] = tk.textXs;
  out["--z-text-sm"] = tk.textSm;
  out["--z-text-md"] = tk.textMd;
  out["--z-text-base"] = tk.textBase;
  out["--z-text-lg"] = tk.textLg;
  out["--z-text-xl"] = tk.textXl;
  out["--z-text-2xl"] = tk.text2xl;
  out["--z-text-3xl"] = tk.text3xl;
  out["--z-leading-tight"] = tk.leadingTight;
  out["--z-leading-normal"] = tk.leadingNormal;
  out["--z-leading-relaxed"] = tk.leadingRelaxed;
  out["--z-tracking-tight"] = tk.trackingTight;
  out["--z-tracking-normal"] = tk.trackingNormal;
  out["--z-tracking-wide"] = tk.trackingWide;
  out["--z-tracking-caps"] = tk.trackingCaps;
  out["--z-tracking-label"] = tk.trackingLabel;
  out["--z-space-0"] = tk.space0;
  out["--z-space-05"] = tk.space05;
  out["--z-space-1"] = tk.space1;
  out["--z-space-15"] = tk.space15;
  out["--z-space-2"] = tk.space2;
  out["--z-space-25"] = tk.space25;
  out["--z-space-3"] = tk.space3;
  out["--z-space-35"] = tk.space35;
  out["--z-space-4"] = tk.space4;
  out["--z-space-5"] = tk.space5;
  out["--z-space-6"] = tk.space6;
  out["--z-space-7"] = tk.space7;
  out["--z-space-8"] = tk.space8;
  out["--z-space-9"] = tk.space9;
  out["--z-space-10"] = tk.space10;
  out["--z-radius-sm"] = tk.radiusSm;
  out["--z-radius-md"] = tk.radiusMd;
  out["--z-radius-lg"] = tk.radiusLg;
  out["--z-radius-pill"] = tk.radiusPill;
  out["--z-card-pad"] = tk.cardPad;
  out["--z-section-gap"] = tk.sectionGap;
  out["--z-body-bg"] = tk.bodyBg;
  return out;
}
