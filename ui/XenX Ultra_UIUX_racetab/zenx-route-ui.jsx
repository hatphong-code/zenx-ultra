/* ZenX Ultra — "ROUTE" dashboard concept · visual atoms
   Topographic backplate, route spine + checkpoint nodes, altimeter dial,
   editorial charts. Reuses Z / za / band / ZI from zenx-atoms. Exports to window. */

const RAIL = 40;          // left rail width that holds the route line + nodes
const SPINE_X = 19;       // x of the route line centre, within the rail
const NODE_R = 6;         // node ring radius

// ── Topographic backplate ───────────────────────────────────────────────────
// Faint nested contour rings — reads as an instrument "map plate" behind content.
function TopoBg({ show = true }) {
  if (!show) return null;
  const ring = (cx, cy, n, base, step, sq, col) =>
    Array.from({ length: n }).map((_, i) => (
      <ellipse key={i} cx={cx} cy={cy} rx={base + i * step} ry={(base + i * step) * sq}
        fill="none" stroke={col} strokeWidth="1" />
    ));
  return (
    <svg width="100%" height="100%" viewBox="0 0 390 900" preserveAspectRatio="xMidYMid slice"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.5, pointerEvents: "none" }} aria-hidden="true">
      <g opacity="0.6">{ring(308, 120, 9, 26, 22, 0.82, za(Z.GREEN, 0.05))}</g>
      <g opacity="0.55">{ring(70, 540, 8, 22, 26, 0.9, za(Z.INDIGO, 0.045))}</g>
      <g opacity="0.5">{ring(330, 820, 7, 20, 24, 0.8, za(Z.PURPLE, 0.045))}</g>
    </svg>
  );
}

// ── Route spine wrapper + checkpoint stage ──────────────────────────────────
// All stages share one continuous line; each docks to a coloured node.
function Route({ children }) {
  return <div style={{ position: "relative" }}>{children}</div>;
}

function Leg({ index, accent = Z.MUTED, label, meta, pinned, first, last, children }) {
  return (
    <section style={{ display: "flex", alignItems: "stretch" }}>
      {/* rail */}
      <div style={{ width: RAIL, flexShrink: 0, position: "relative" }}>
        {/* continuous line (no gaps because stages have zero gap; padding lives in content) */}
        <span style={{ position: "absolute", left: SPINE_X, width: 1.5, background: Z.BORDER_MUTED,
          top: first ? 9 : 0, bottom: last ? "auto" : 0, height: last ? 9 : "auto" }} />
        {/* node */}
        <span style={{ position: "absolute", left: SPINE_X - NODE_R, top: 9 - NODE_R, width: NODE_R * 2, height: NODE_R * 2,
          borderRadius: "50%", background: Z.BG, border: `1.5px solid ${accent}`, boxShadow: `0 0 0 3px ${Z.BG}`, zIndex: 2 }}>
          <span style={{ position: "absolute", inset: 2.5, borderRadius: "50%", background: accent }} />
        </span>
        {/* connector tick from node to content */}
        <span style={{ position: "absolute", left: SPINE_X + NODE_R, top: 8, width: RAIL - SPINE_X - NODE_R - 2, height: 1.5, background: za(accent, 0.5) }} />
      </div>
      {/* content */}
      <div style={{ flex: 1, minWidth: 0, paddingBottom: 28 }}>
        <StageHead index={index} accent={accent} label={label} meta={meta} pinned={pinned} />
        {children}
      </div>
    </section>
  );
}

function StageHead({ index, accent, label, meta, pinned }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, height: 18, marginBottom: 13 }}>
      <span style={{ fontFamily: Z.mono, fontSize: 10, color: accent, letterSpacing: "0.1em" }}>{index}</span>
      <span style={{ fontFamily: Z.mono, fontSize: 11, color: Z.LABEL, letterSpacing: "0.18em", textTransform: "uppercase", whiteSpace: "nowrap" }}>{label}</span>
      {pinned && <span style={{ color: accent, display: "flex" }}>{lockGlyph(10)}</span>}
      <span style={{ flex: 1, height: 1, background: Z.BORDER, minWidth: 8 }} />
      {meta && <span style={{ fontFamily: Z.mono, fontSize: 9, color: Z.DIM, letterSpacing: "0.06em", whiteSpace: "nowrap" }}>{meta}</span>}
    </div>
  );
}
function lockGlyph(s = 10) {
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;
}

// terminal flag node, closes the route
function RouteEnd({ children }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start" }}>
      <div style={{ width: RAIL, flexShrink: 0, position: "relative", alignSelf: "stretch" }}>
        <span style={{ position: "absolute", left: SPINE_X, top: 0, height: 9, width: 1.5, background: Z.BORDER_MUTED }} />
        <span style={{ position: "absolute", left: SPINE_X - 1, top: 7, color: Z.DIM }}>{ZI.flag(13)}</span>
      </div>
      <div style={{ flex: 1, minWidth: 0, paddingTop: 4 }}>{children}</div>
    </div>
  );
}

// ── Altimeter dial (readiness hero) ─────────────────────────────────────────
function polar(cx, cy, r, deg) {
  const a = (deg - 90) * Math.PI / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}
function arc(cx, cy, r, a0, a1, steps = 64) {
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const [x, y] = polar(cx, cy, r, a0 + (a1 - a0) * (i / steps));
    d += (i ? "L" : "M") + x.toFixed(2) + "," + y.toFixed(2) + " ";
  }
  return d.trim();
}
function AltimeterDial({ value, size = 168 }) {
  const b = band(value);
  const cx = size / 2, cy = size / 2;
  const A0 = 225, SWEEP = 270;            // start bottom-left, 270° clockwise, gap at bottom
  const aOf = t => A0 + (t / 100) * SWEEP;
  const r = size / 2 - 14;                 // track radius
  const valA = aOf(Math.min(value, 100));
  const zones = [
    { from: 0, to: 45, col: Z.RED },
    { from: 45, to: 70, col: Z.YELLOW },
    { from: 70, to: 100, col: Z.GREEN },
  ];
  const ticks = Array.from({ length: 28 }, (_, i) => A0 + (SWEEP * i) / 27);
  const lab = b === undefined ? "" : (value >= 70 ? b.en : b.en); // band returns vi/en; we want generic
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size}>
        {/* base track */}
        <path d={arc(cx, cy, r, A0, A0 + SWEEP)} fill="none" stroke={Z.BORDER} strokeWidth="2" />
        {/* zone arcs (faint) */}
        {zones.map((z, i) => (
          <path key={i} d={arc(cx, cy, r + 7, aOf(z.from), aOf(z.to))} fill="none" stroke={za(z.col, 0.35)} strokeWidth="2.5" strokeLinecap="butt" />
        ))}
        {/* ticks */}
        {ticks.map((t, i) => {
          const [x1, y1] = polar(cx, cy, r - 4, t);
          const [x2, y2] = polar(cx, cy, r - (i % 3 === 0 ? 11 : 8), t);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={i % 3 === 0 ? Z.MUTED : Z.BORDER_MUTED} strokeWidth="1" />;
        })}
        {/* value arc */}
        <path d={arc(cx, cy, r, A0, valA)} fill="none" stroke={b.c} strokeWidth="4" strokeLinecap="round" />
        {/* value marker */}
        {(() => { const [mx, my] = polar(cx, cy, r, valA); return <circle cx={mx} cy={my} r="4.5" fill={Z.BG} stroke={b.c} strokeWidth="2" />; })()}
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 0 }}>
        <span style={{ fontFamily: Z.mono, fontSize: 46, fontWeight: 500, color: Z.T1, lineHeight: 0.9 }}>{value}</span>
        <span style={{ fontFamily: Z.mono, fontSize: 10, color: Z.DIM, letterSpacing: "0.14em", marginTop: 3 }}>/ 100</span>
        <span style={{ fontFamily: Z.mono, fontSize: 10.5, color: b.c, letterSpacing: "0.18em", marginTop: 7 }}>{lab}</span>
      </div>
    </div>
  );
}

// ── Editorial big-number row (engine scores) ────────────────────────────────
function ESt(val, invert) {
  const high = invert ? val <= 30 : val >= 75;
  const mid = invert ? val <= 55 : val >= 45;
  return high ? "optimal" : mid ? "swatch" : "critical";
}
function EngineRow({ t, s, first }) {
  const stKey = ESt(s.val, s.invert);
  const stCol = stKey === "optimal" ? Z.GREEN : stKey === "swatch" ? Z.AMBER : Z.RED;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "13px 0", borderTop: first ? "none" : `1px solid ${Z.BORDER}` }}>
      <span style={{ fontFamily: Z.mono, fontSize: 32, fontWeight: 500, color: s.color, lineHeight: 1, width: 54, flexShrink: 0, textAlign: "right" }}>{s.val}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontSize: 12.5, color: Z.T1 }}>{t[s.key]}</span>
          <span style={{ fontSize: 9, color: stCol, letterSpacing: "0.1em", whiteSpace: "nowrap" }}>{t[stKey]}</span>
        </div>
        <div style={{ height: 3, borderRadius: 2, background: Z.BORDER_MUTED, overflow: "hidden", margin: "8px 0 5px" }}>
          <div style={{ height: 3, borderRadius: 2, background: s.color, width: `${Math.min(s.val, 100)}%` }} />
        </div>
        <span style={{ fontSize: 9.5, color: Z.DIM }}>{t[s.hint]}</span>
      </div>
    </div>
  );
}

// ── small shared atoms ──────────────────────────────────────────────────────
function RStat({ val, unit, label, color, divider, small }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, paddingLeft: divider ? 14 : 0, borderLeft: divider ? `1px solid ${Z.BORDER_MUTED}` : "none" }}>
      <span style={{ fontSize: 9.5, color: Z.DIM, letterSpacing: "0.06em", textTransform: "uppercase" }}>{label}</span>
      <div style={{ display: "flex", alignItems: "baseline", gap: 2 }}>
        <span style={{ fontSize: small ? 16 : 18, fontWeight: 500, color: color || Z.T1, fontFamily: Z.mono }}>{val}</span>
        {unit && <span style={{ fontSize: 10, color: Z.DIM }}>{unit}</span>}
      </div>
    </div>
  );
}
function RLegend({ color, label, bar }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: bar ? 9 : 14, height: bar ? 9 : 2, borderRadius: bar ? 2 : 1, background: color, display: "inline-block" }} />
      <span style={{ fontSize: 10, color: Z.MUTED, letterSpacing: "0.04em" }}>{label}</span>
    </div>
  );
}

Object.assign(window, { TopoBg, Route, Leg, RouteEnd, AltimeterDial, EngineRow, RStat, RLegend, RAIL });
