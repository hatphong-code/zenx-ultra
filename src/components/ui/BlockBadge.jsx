/**
 * BlockBadge.jsx — Training Block indicator
 * ZenX Ultra | themed on CSS tokens (var(--z-*)) so it flips dark/light.
 * Each block reads a semantic token; the pill is a consistent tinted chip.
 */

import React from "react";

// training block → semantic theme token
const BLOCK_TOK = {
  Base:     "indigo",   // foundation
  Build:    "accent",   // progressive overload (brand green)
  Peak:     "amber",    // intensity
  Taper:    "purple",   // protect & sharpen
  Race:     "red",      // race week
  Recovery: "muted",    // enforced rest (neutral)
};

const tint = (tok, a) => `rgba(var(--z-${tok}-rgb), ${a})`;
const cvar = (tok) => `var(--z-${tok})`;

export default function BlockBadge({ blockResult, t }) {
  if (!blockResult) return null;

  const { currentBlock, blockWeek, blockConfidence, weeklyTrend } = blockResult;
  const tok       = BLOCK_TOK[currentBlock] ?? "muted";
  const label     = t?.[`block${currentBlock}`] || t?.coach?.[`block${currentBlock}`] || currentBlock;
  const weekLabel = t?.blockWeekLabel || t?.coach?.blockWeekLabel || "Week";
  const isLowConf = blockConfidence < 0.55;

  return (
    <div style={{
      display: "inline-flex", alignItems: "center", gap: 8,
      padding: "6px 12px", borderRadius: 999,
      background: tint(tok, 0.1),
      border: `1px solid ${tint(tok, 0.28)}`,
      width: "fit-content",
    }}>
      <span style={{
        width: 7, height: 7, borderRadius: "50%",
        background: cvar(tok), flexShrink: 0, opacity: isLowConf ? 0.4 : 1,
      }} />
      <span style={{
        fontFamily: "var(--z-font-mono)", fontSize: 11, fontWeight: 600,
        letterSpacing: "0.1em", color: cvar(tok), textTransform: "uppercase",
        opacity: isLowConf ? 0.55 : 1,
      }}>
        {label}
      </span>
      {!isLowConf && (
        <span style={{ fontFamily: "var(--z-font-mono)", fontSize: 10, color: "var(--z-dim)", letterSpacing: "0.06em" }}>
          {weekLabel} {blockWeek}
        </span>
      )}
      {isLowConf && (
        <span style={{ fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)" }}>~</span>
      )}
      {!isLowConf && weeklyTrend?.avgKm > 0 && (
        <span style={{ fontFamily: "var(--z-font-mono)", fontSize: 10, color: "var(--z-dim)", letterSpacing: "0.04em" }}>
          · {weeklyTrend.avgKm}km
        </span>
      )}
    </div>
  );
}
