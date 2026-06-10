/* Shared atoms used across tabs */

const { useState, useRef, useEffect } = React;

// ─── Topographic contour background pattern (SVG, theme-aware) ───
function TopoPattern({ theme, opacity = 1, dense = false }) {
  const t = theme;
  const dark = t.mode === "dark";
  const stroke = dark ? "rgba(244,184,96,0.06)" : "rgba(160,120,60,0.07)";
  const strokeBold = dark ? "rgba(244,184,96,0.10)" : "rgba(160,120,60,0.11)";
  // Generate a few concentric blobs to simulate contours
  const seed = dense ? 12 : 6;
  return (
    <svg
      width="100%" height="100%"
      style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity }}
      preserveAspectRatio="none"
      viewBox="0 0 800 600"
    >
      <defs>
        <pattern id="topo-lines" x="0" y="0" width="800" height="600" patternUnits="userSpaceOnUse">
          {/* Mountain summit cluster */}
          <g fill="none" strokeWidth="1">
            {[140, 110, 80, 55, 35, 22].map((r, i) => (
              <ellipse key={`a${i}`} cx="180" cy="220" rx={r * 1.6} ry={r}
                stroke={i % 2 === 0 ? strokeBold : stroke}
                transform="rotate(-12 180 220)" />
            ))}
            {[160, 125, 95, 68, 44, 26].map((r, i) => (
              <ellipse key={`b${i}`} cx="560" cy="380" rx={r * 1.4} ry={r * 0.9}
                stroke={i % 2 === 0 ? strokeBold : stroke}
                transform="rotate(18 560 380)" />
            ))}
            {[100, 75, 52, 32, 18].map((r, i) => (
              <ellipse key={`c${i}`} cx="700" cy="130" rx={r * 1.3} ry={r}
                stroke={stroke}
                transform="rotate(-20 700 130)" />
            ))}
            {[120, 90, 62, 38, 20].map((r, i) => (
              <ellipse key={`d${i}`} cx="80" cy="500" rx={r * 1.5} ry={r * 0.85}
                stroke={i % 2 === 0 ? strokeBold : stroke}
                transform="rotate(35 80 500)" />
            ))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#topo-lines)" />
    </svg>
  );
}

// ─── Elevation profile sparkline ───
function ElevationProfile({ profile, theme, width = 200, height = 44, fill = true, stroke }) {
  if (!profile || profile.length === 0) return null;
  const t = theme;
  const min = Math.min(...profile);
  const max = Math.max(...profile);
  const range = Math.max(1, max - min);
  const pad = 2;
  const w = width - pad * 2;
  const h = height - pad * 2;
  const pts = profile.map((v, i) => {
    const x = pad + (i / (profile.length - 1)) * w;
    const y = pad + h - ((v - min) / range) * h;
    return [x, y];
  });
  const pathLine = pts.map(([x, y], i) => (i === 0 ? "M" : "L") + x.toFixed(1) + " " + y.toFixed(1)).join(" ");
  const pathFill = pathLine + ` L ${pts[pts.length-1][0].toFixed(1)} ${height-pad} L ${pad} ${height-pad} Z`;
  const c = stroke || t.c.summit;
  return (
    <svg width={width} height={height} style={{ display: "block" }}>
      <defs>
        <linearGradient id={`elev-${c.replace(/[^a-z0-9]/gi,'')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor={c} stopOpacity="0.35" />
          <stop offset="100%" stopColor={c} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {fill && <path d={pathFill} fill={`url(#elev-${c.replace(/[^a-z0-9]/gi,'')})`} />}
      <path d={pathLine} fill="none" stroke={c} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

// ─── Elevation profile, inline (no svg wrapper — for embedding) ───
function ElevationProfileInline({ profile, theme, width, height, stroke }) {
  if (!profile || profile.length === 0) return null;
  const t = theme;
  const min = Math.min(...profile);
  const max = Math.max(...profile);
  const range = Math.max(1, max - min);
  const pad = 2;
  const w = width - pad * 2;
  const h = height - pad * 2;
  const pts = profile.map((v, i) => {
    const x = pad + (i / (profile.length - 1)) * w;
    const y = pad + h - ((v - min) / range) * h;
    return [x, y];
  });
  const pathLine = pts.map(([x, y], i) => (i === 0 ? "M" : "L") + x.toFixed(1) + " " + y.toFixed(1)).join(" ");
  const pathFill = pathLine + ` L ${pts[pts.length-1][0].toFixed(1)} ${height-pad} L ${pad} ${height-pad} Z`;
  const c = stroke || t.c.summit;
  const gid = `elev-i-${c.replace(/[^a-z0-9]/gi,'')}-${Math.random().toString(36).slice(2,7)}`;
  return (
    <>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor={c} stopOpacity="0.35" />
          <stop offset="100%" stopColor={c} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={pathFill} fill={`url(#${gid})`} />
      <path d={pathLine} fill="none" stroke={c} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </>
  );
}

// ─── Difficulty Badge ───
function DiffBadge({ tier, theme, large }) {
  const t = theme;
  const c = window.getDifficultyColor(tier, t);
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", justifyContent: "center",
      width: large ? 28 : 22, height: large ? 28 : 22,
      borderRadius: 4,
      background: c, color: t.mode === "dark" ? "#0A0E12" : "#FFFFFF",
      fontFamily: t.font.display, fontWeight: 800, letterSpacing: "0.02em",
      fontSize: large ? 13 : 11,
    }}>{tier}</span>
  );
}

// ─── Pill badge ───
function Pill({ children, color, theme, outlined, mono }) {
  const t = theme;
  const c = color || t.c.inkMuted;
  const bg = c === t.c.inkMuted
    ? (t.mode === "dark" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)")
    : c.startsWith("rgba") ? c : (c + "1A");
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      padding: "2px 8px", borderRadius: 3,
      background: outlined ? "transparent" : bg,
      border: outlined ? `1px solid ${c}` : `1px solid ${c}22`,
      color: c,
      fontFamily: mono ? t.font.mono : t.font.body,
      fontSize: 10, fontWeight: 600,
      letterSpacing: mono ? "0.04em" : "0.06em",
      textTransform: mono ? "none" : "uppercase",
      whiteSpace: "nowrap",
    }}>{children}</span>
  );
}

// ─── Status dot (live indicator) ───
function StatusDot({ color, size = 8, pulse = false }) {
  return (
    <span style={{ position: "relative", display: "inline-flex", width: size, height: size }}>
      <span style={{
        position: "absolute", inset: 0, borderRadius: "50%", background: color,
        boxShadow: `0 0 0 2px ${color}22`,
      }} />
      {pulse && (
        <span style={{
          position: "absolute", inset: 0, borderRadius: "50%", background: color, opacity: 0.6,
          animation: "zenx-pulse 1.6s ease-out infinite",
        }} />
      )}
    </span>
  );
}

// ─── Stamp / kicker label ───
function Kicker({ children, color, theme, size = 10 }) {
  const t = theme;
  return (
    <span style={{
      fontFamily: t.font.mono,
      fontSize: size, fontWeight: 600,
      letterSpacing: "0.18em", textTransform: "uppercase",
      color: color || t.c.inkSubtle,
    }}>{children}</span>
  );
}

// ─── Inline label with hint ───
function Field({ label, children, theme, hint }) {
  const t = theme;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
      {label && (
        <label style={{
          fontFamily: t.font.mono, fontSize: 10, fontWeight: 600,
          letterSpacing: "0.16em", textTransform: "uppercase",
          color: t.c.inkSubtle,
        }}>{label}</label>
      )}
      {children}
      {hint && <span style={{ fontSize: 11, color: t.c.inkSubtle, fontFamily: t.font.body }}>{hint}</span>}
    </div>
  );
}

// ─── Input ───
function Input({ value, onChange, placeholder, type = "text", theme, suffix, prefix, mono, ...rest }) {
  const t = theme;
  return (
    <div style={{
      display: "flex", alignItems: "center",
      background: t.c.surfaceInset, border: `1px solid ${t.c.border}`,
      borderRadius: 6, padding: "0 10px",
      transition: "border-color 0.15s, box-shadow 0.15s",
    }}>
      {prefix && <span style={{ color: t.c.inkSubtle, marginRight: 6, fontFamily: t.font.mono, fontSize: 12 }}>{prefix}</span>}
      <input
        type={type}
        value={value ?? ""}
        onChange={e => onChange?.(e.target.value)}
        placeholder={placeholder}
        style={{
          flex: 1, background: "transparent", border: "none", outline: "none",
          color: t.c.ink, fontFamily: mono ? t.font.mono : t.font.body,
          fontSize: 13, padding: "8px 0", minWidth: 0,
        }}
        {...rest}
      />
      {suffix && <span style={{ color: t.c.inkSubtle, marginLeft: 6, fontFamily: t.font.mono, fontSize: 11 }}>{suffix}</span>}
    </div>
  );
}

// ─── Select ───
function Select({ value, onChange, options, theme, placeholder }) {
  const t = theme;
  return (
    <select
      value={value ?? ""}
      onChange={e => onChange?.(e.target.value)}
      style={{
        background: t.c.surfaceInset, border: `1px solid ${t.c.border}`,
        borderRadius: 6, padding: "8px 10px",
        color: t.c.ink, fontFamily: t.font.body, fontSize: 13,
        outline: "none", width: "100%", cursor: "pointer",
      }}
    >
      {placeholder && <option value="">— {placeholder} —</option>}
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

// ─── Buttons ───
function Btn({ children, onClick, variant = "ghost", theme, size = "md", disabled, icon, style }) {
  const t = theme;
  const pad = size === "sm" ? "5px 10px" : size === "lg" ? "10px 18px" : "7px 14px";
  const fs  = size === "sm" ? 11 : size === "lg" ? 13 : 12;
  let bg, color, border;
  if (variant === "primary") {
    bg = t.c.trail; color = t.mode === "dark" ? "#0A0E12" : "#FFFFFF"; border = "1px solid transparent";
  } else if (variant === "summit") {
    bg = t.c.summit; color = t.mode === "dark" ? "#0A0E12" : "#FFFFFF"; border = "1px solid transparent";
  } else if (variant === "glacier") {
    bg = t.c.glacier; color = t.mode === "dark" ? "#0A0E12" : "#FFFFFF"; border = "1px solid transparent";
  } else if (variant === "danger") {
    bg = t.c.bloodBg; color = t.c.blood; border = `1px solid ${t.c.bloodBorder}`;
  } else if (variant === "ghost") {
    bg = "transparent"; color = t.c.inkMuted; border = `1px solid ${t.c.border}`;
  } else if (variant === "filled") {
    bg = t.c.surfaceAlt; color = t.c.ink; border = `1px solid ${t.c.border}`;
  } else if (variant === "outline") {
    bg = "transparent"; color = t.c.ink; border = `1px solid ${t.c.borderStrong}`;
  }
  return (
    <button
      onClick={onClick} disabled={disabled}
      style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        background: bg, color, border,
        borderRadius: 6, padding: pad, fontSize: fs,
        fontFamily: t.font.body, fontWeight: 600,
        letterSpacing: "0.02em",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        transition: "filter 0.15s, transform 0.05s",
        whiteSpace: "nowrap",
        ...style,
      }}
      onMouseEnter={e => !disabled && (e.currentTarget.style.filter = "brightness(1.08)")}
      onMouseLeave={e => (e.currentTarget.style.filter = "brightness(1)")}
      onMouseDown={e => !disabled && (e.currentTarget.style.transform = "translateY(1px)")}
      onMouseUp={e => (e.currentTarget.style.transform = "translateY(0)")}
    >
      {icon && <span style={{ opacity: 0.9 }}>{icon}</span>}
      {children}
    </button>
  );
}

// ─── Icon glyphs (SVG, theme-aware) ───
const I = {
  mountain: (c = "currentColor", s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 20l5-9 4 7 3-5 6 7H3z"/>
    </svg>
  ),
  flag: (c = "currentColor", s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 21V4l8 3 8-3v13l-8 3-8-3z"/><path d="M4 4v17"/>
    </svg>
  ),
  pin: (c = "currentColor", s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 21s7-6.5 7-12a7 7 0 10-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>
    </svg>
  ),
  clock: (c = "currentColor", s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>
    </svg>
  ),
  arrowUp: (c = "currentColor", s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 19V5"/><path d="M5 12l7-7 7 7"/>
    </svg>
  ),
  plus: (c = "currentColor", s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round">
      <path d="M12 5v14M5 12h14"/>
    </svg>
  ),
  x: (c = "currentColor", s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round">
      <path d="M5 5l14 14M19 5L5 19"/>
    </svg>
  ),
  edit: (c = "currentColor", s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20h4l10-10-4-4L4 16v4z"/><path d="M14 6l4 4"/>
    </svg>
  ),
  copy: (c = "currentColor", s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 012-2h10"/>
    </svg>
  ),
  trash: (c = "currentColor", s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13a2 2 0 002 2h6a2 2 0 002-2l1-13"/>
    </svg>
  ),
  search: (c = "currentColor", s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.5-4.5"/>
    </svg>
  ),
  chevR: (c = "currentColor", s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 6l6 6-6 6"/>
    </svg>
  ),
  chevD: (c = "currentColor", s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9l6 6 6-6"/>
    </svg>
  ),
  globe: (c = "currentColor", s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/>
    </svg>
  ),
  stone: (c = "currentColor", s = 11) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={c}>
      <path d="M12 3l4 3 4 6-4 6-4 3-4-3-4-6 4-6z" opacity="0.85"/>
    </svg>
  ),
  upload: (c = "currentColor", s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/>
    </svg>
  ),
  database: (c = "currentColor", s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v6c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 11v6c0 1.7 4 3 9 3s9-1.3 9-3v-6"/>
    </svg>
  ),
  user: (c = "currentColor", s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>
    </svg>
  ),
  gear: (c = "currentColor", s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3"/>
      <path d="M12 1v3M12 20v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M1 12h3M20 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>
    </svg>
  ),
  spark: (c = "currentColor", s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={c}>
      <path d="M12 2l1.5 6L20 9l-5.5 3 1.5 6-4-4-4 4 1.5-6L4 9l6.5-1z" />
    </svg>
  ),
  grid: (c = "currentColor", s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/>
      <rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>
    </svg>
  ),
};

Object.assign(window, {
  TopoPattern, ElevationProfile, ElevationProfileInline, DiffBadge, Pill, StatusDot, Kicker,
  Field, Input, Select, Btn, I,
});
