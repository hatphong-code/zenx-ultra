/* ZenX Ultra — user-facing atoms + tokens (design system v1.1)
   Strictly palette/type/radius-conformant. Exports to window. */

const Z = {
  // bg layers
  BG: "#080C14", CARD: "#1A2335", PANEL: "#1E2535",
  BORDER: "#1E2D42", BORDER_MUTED: "#2D3A4F",
  // text
  T1: "#E8F2EE", T2: "#C8DED8", LABEL: "#A0BEB6", MUTED: "#7FA898", DIM: "#4A5E72",
  // accents
  GREEN: "#00C896", INDIGO: "#6C7EF0", PURPLE: "#8B6FD4",
  AMBER: "#EF9F27", YELLOW: "#F7C940", RED: "#E05555",
  // brand primary (theme-swung: emerald in cool, alpenglow gold in warm)
  ACCENT: "#00C896",
  HERO_TINT: "rgba(8,12,20,0.62)",
  _mode: "dark", _palette: "cool",
  // fonts
  serif: "'DM Serif Display', Georgia, serif",
  sans: "'Hanken Grotesk', system-ui, sans-serif",
  mono: "'DM Mono', ui-monospace, monospace",
};
// alpha helper — derive tint from a hex accent
function za(hex, a) {
  const n = hex.replace("#", "");
  const r = parseInt(n.slice(0, 2), 16), g = parseInt(n.slice(2, 4), 16), b = parseInt(n.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

// readiness band → color + label (vi/en)
function band(v, lang) {
  if (v >= 70) return { c: Z.GREEN, vi: "SẴN SÀNG", en: "READY" };
  if (v >= 45) return { c: Z.YELLOW, vi: "THEO DÕI", en: "WATCH" };
  return { c: Z.RED, vi: "RỦI RO", en: "AT RISK" };
}

// ── Icons (inline, currentColor) ───────────────────────────────────────────
const ZI = {
  home: (s = 18) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  mtn: (s = 18) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3L2 21h20L14 3z"/></svg>,
  target: (s = 18) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>,
  brain: (s = 18) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/></svg>,
  shoe: (s = 18) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 16l2-8h6l2 4h4l2-4h2l2 8H2z"/></svg>,
  user: (s = 18) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>,
  chevron: (s = 14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6"/></svg>,
  pen: (s = 17) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>,
  flag: (s = 17) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>,
  msg: (s = 17) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>,
  shield: (s = 17) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
  clock: (s = 14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>,
  drop: (s = 14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2.7C12 2.7 5 10 5 14.5a7 7 0 0 0 14 0C19 10 12 2.7 12 2.7z"/></svg>,
  wind: (s = 14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h7a3 3 0 1 1-3 3"/></svg>,
  therm: (s = 14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 14.76V5a2 2 0 0 0-4 0v9.76a4 4 0 1 0 4 0z"/></svg>,
  bolt: (s = 14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>,
  heart: (s = 14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 14c1.5-1.5 3-3.3 3-5.5A4.5 4.5 0 0 0 12 6 4.5 4.5 0 0 0 2 8.5c0 2.2 1.5 4 3 5.5l7 7z"/></svg>,
  moon: (s = 14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>,
  sun: (s = 14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>,
  leaf: (s = 14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6"/></svg>,
  gauge: (s = 14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>,
};

// ── SectionLabel ───────────────────────────────────────────────────────────
function ZLabel({ children, variant = "default", style }) {
  const map = {
    default: { fontSize: 11, ls: "0.16em", color: Z.MUTED },
    group: { fontSize: 10, ls: "0.18em", color: Z.MUTED },
    panel: { fontSize: 11, ls: "0.16em", color: Z.DIM },
  }[variant];
  return <div style={{ fontFamily: Z.mono, textTransform: "uppercase", fontSize: map.fontSize, letterSpacing: map.ls, color: map.color, lineHeight: 1, ...style }}>{children}</div>;
}

// ── Badge ──────────────────────────────────────────────────────────────────
function ZBadge({ children, color = Z.INDIGO, style }) {
  return <span style={{ background: za(color, 0.12), color, border: `1px solid ${za(color, 0.2)}`, borderRadius: 4, padding: "2px 7px", fontSize: 10, fontFamily: Z.mono, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.08em", ...style }}>{children}</span>;
}

// ── ScoreBar (4px track) ───────────────────────────────────────────────────
function ZScoreBar({ label, value, color = Z.GREEN, hint, invert = false, delay = 0 }) {
  const fill = invert ? 100 - value : value;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ fontSize: 12, color: Z.LABEL, fontFamily: Z.mono }}>{label}</span>
        <span style={{ fontSize: 12, color: Z.T1, fontFamily: Z.mono }}>{value}</span>
      </div>
      <div style={{ height: 4, borderRadius: 2, background: Z.BORDER_MUTED, overflow: "hidden" }}>
        <div style={{ height: 4, borderRadius: 2, background: color, width: `${Math.min(fill, 100)}%` }} />
      </div>
      {hint && <span style={{ fontSize: 10, color: Z.DIM, fontFamily: Z.mono }}>{hint}</span>}
    </div>
  );
}

// ── Radial gauge (readiness) ───────────────────────────────────────────────
function ZGauge({ value, size = 132, color = Z.GREEN, label }) {
  const sw = 9, r = (size - sw) / 2, c = 2 * Math.PI * r;
  const off = c * (1 - Math.min(value, 100) / 100);
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={Z.BORDER} strokeWidth={sw} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={sw} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={off} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1 }}>
        <span style={{ fontFamily: Z.mono, fontSize: 34, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>{value}</span>
        <span style={{ fontFamily: Z.mono, fontSize: 10, color: Z.DIM, letterSpacing: "0.1em" }}>/ 100</span>
        {label && <span style={{ fontFamily: Z.mono, fontSize: 10, color, letterSpacing: "0.14em", marginTop: 3 }}>{label}</span>}
      </div>
    </div>
  );
}

// ── Lifecycle ring (small) ─────────────────────────────────────────────────
function ZLifeRing({ value, size = 52, color = Z.GREEN }) {
  const sw = Math.max(size / 12, 3), r = (size - sw) / 2, c = 2 * Math.PI * r;
  const off = c * (1 - Math.min(value, 100) / 100);
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={Z.BORDER} strokeWidth={sw} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={sw} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={off} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontFamily: Z.mono, fontSize: 13, fontWeight: 500, color: Z.T1 }}>{value}<span style={{ fontSize: 8, color: Z.DIM }}>%</span></span>
      </div>
    </div>
  );
}

// ── Weekly load chart (bars + readiness line) ──────────────────────────────
function ZLoadChart({ weeks }) {
  const W = 312, H = 96, pad = 6;
  const max = Math.max(...weeks.map(w => w.km)) * 1.12;
  const bw = (W - pad * 2) / weeks.length;
  const x = i => pad + i * bw + bw / 2;
  const ry = v => H - (v / 100) * (H - 12) - 4; // readiness 0..100 mapped
  const linePts = weeks.map((w, i) => `${x(i)},${ry(w.readiness)}`).join(" ");
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H + 22}`} style={{ display: "block" }}>
      {/* baseline grid */}
      {[0.25, 0.5, 0.75].map((g, k) => (
        <line key={k} x1={pad} x2={W - pad} y1={H - g * (H - 12) - 4} y2={H - g * (H - 12) - 4} stroke={za(Z.BORDER_MUTED, 0.45)} strokeWidth="1" />
      ))}
      {/* bars */}
      {weeks.map((w, i) => {
        const bh = (w.km / max) * (H - 14);
        const cur = i === weeks.length - 1;
        return (
          <g key={i}>
            <rect x={x(i) - 9} width={18} rx={2} height={bh} y={H - 4 - bh}
              fill={cur ? Z.GREEN : za(Z.GREEN, 0.22)} />
            <text x={x(i)} y={H + 14} textAnchor="middle" fontSize="8.5" fill={cur ? Z.MUTED : Z.DIM} fontFamily={Z.mono}>{w.label}</text>
          </g>
        );
      })}
      {/* readiness line */}
      <polyline points={linePts} fill="none" stroke={Z.INDIGO} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      {weeks.map((w, i) => (
        <circle key={i} cx={x(i)} cy={ry(w.readiness)} r={i === weeks.length - 1 ? 3 : 2} fill={Z.INDIGO} />
      ))}
    </svg>
  );
}

// ── Elevation profile with risk zone + checkpoints ─────────────────────────
function ZElevation({ profile, cps, riskFromKm }) {
  const W = 312, H = 78, pad = 2;
  const maxKm = profile[profile.length - 1].d;
  const maxE = Math.max(...profile.map(p => p.e)) * 1.08;
  const px = d => pad + (d / maxKm) * (W - pad * 2);
  const py = e => H - (e / maxE) * (H - 8) - 2;
  const area = `M ${px(0)},${H} ` + profile.map(p => `L ${px(p.d)},${py(p.e)}`).join(" ") + ` L ${px(maxKm)},${H} Z`;
  const line = profile.map((p, i) => `${i ? "L" : "M"} ${px(p.d)},${py(p.e)}`).join(" ");
  const riskX = px(riskFromKm);
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H + 16}`} style={{ display: "block" }}>
      <defs>
        <linearGradient id="zelev" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={za(Z.INDIGO, 0.32)} />
          <stop offset="100%" stopColor={za(Z.INDIGO, 0.02)} />
        </linearGradient>
        <linearGradient id="zelevrisk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={za(Z.RED, 0.30)} />
          <stop offset="100%" stopColor={za(Z.RED, 0.02)} />
        </linearGradient>
        <clipPath id="zriskclip"><rect x={riskX} y="0" width={W - riskX} height={H} /></clipPath>
      </defs>
      <path d={area} fill="url(#zelev)" />
      <path d={area} fill="url(#zelevrisk)" clipPath="url(#zriskclip)" />
      <path d={line} fill="none" stroke={Z.INDIGO} strokeWidth="1.4" strokeLinejoin="round" />
      {/* risk boundary */}
      <line x1={riskX} x2={riskX} y1="2" y2={H} stroke={za(Z.RED, 0.5)} strokeWidth="1" strokeDasharray="2 2" />
      {/* checkpoints */}
      {cps.map((cp, i) => {
        const cx = px(cp.km), risk = cp.km >= riskFromKm;
        return (
          <g key={i}>
            <line x1={cx} x2={cx} y1={py(cp.e)} y2={H} stroke={za(risk ? Z.RED : Z.DIM, 0.3)} strokeWidth="0.8" />
            <circle cx={cx} cy={py(cp.e)} r="2.6" fill={Z.BG} stroke={risk ? Z.RED : Z.MUTED} strokeWidth="1.4" />
            <text x={cx} y={H + 13} textAnchor="middle" fontSize="7.5" fontFamily={Z.mono} fill={risk ? Z.RED : Z.DIM}>{cp.code}</text>
          </g>
        );
      })}
    </svg>
  );
}

Object.assign(window, { Z, za, band, ZI, ZLabel, ZBadge, ZScoreBar, ZGauge, ZLifeRing, ZLoadChart, ZElevation });
