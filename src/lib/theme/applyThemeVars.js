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

// "#00C896" → "0,200,150" ; passes through non-hex (gradients/rgba) as-is for the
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

  // fonts
  el.style.setProperty("--z-font-serif", tk.serif);
  el.style.setProperty("--z-font-sans", tk.sans);
  el.style.setProperty("--z-font-mono", tk.mono);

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
  out["--z-font-serif"] = tk.serif;
  out["--z-font-sans"] = tk.sans;
  out["--z-font-mono"] = tk.mono;
  out["--z-body-bg"] = tk.bodyBg;
  return out;
}
