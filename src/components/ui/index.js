// ZenX Ultra — Shared UI primitives
import { motion } from "framer-motion";

// ─── Color tokens ─────────────────────────────────────────────────────────────
export const C = {
  bg:       "var(--z-bg)",
  surface:  "var(--z-panel)",
  border:   "var(--z-border-muted)",
  accent:   "var(--z-accent)",
  warning:  "var(--z-amber)",
  danger:   "var(--z-red)",
  purple:   "var(--z-purple)",
  indigo:   "var(--z-indigo)",
  textPrimary:  "var(--z-t1)",
  textBody:     "var(--z-t2)",
  textLabel:    "var(--z-label)",
  textDim:      "var(--z-muted)",
  fontMono: "'DM Mono','Courier New',monospace",
  fontSerif:"'Noto Serif Display','Georgia',serif",
};

// ─── ScoreBar ─────────────────────────────────────────────────────────────────
export function ScoreBar({ label, value, color = C.accent, dim = false }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 14, color: dim ? C.textDim : C.textLabel, fontFamily: C.fontMono, letterSpacing: "0.06em" }}>
          {label}
        </span>
        <span style={{ fontSize: 14, color: dim ? C.textDim : C.textBody, fontFamily: C.fontMono, fontWeight: 600 }}>
          {dim ? "—" : value}
        </span>
      </div>
      <div style={{ height: 3, background: C.border, borderRadius: 2, overflow: "hidden" }}>
        <motion.div
          style={{ height: "100%", borderRadius: 2, background: color }}
          initial={{ width: 0 }}
          animate={{ width: dim ? "0%" : `${Math.max(2, value)}%` }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </div>
  );
}

// ─── LifecycleRing ────────────────────────────────────────────────────────────
export function LifecycleRing({ remaining, size = 80 }) {
  const R    = (size - 10) / 2;
  const cx   = size / 2, cy = size / 2;
  const circ = 2 * Math.PI * R;
  const color =
    remaining <= 15 ? C.danger  :
    remaining <= 30 ? C.warning :
    remaining <= 50 ? "var(--z-yellow)" : C.accent;
  const dash = (remaining / 100) * circ;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={R} fill="none" stroke={C.surface} strokeWidth={6}/>
      <motion.circle
        cx={cx} cy={cy} r={R} fill="none"
        stroke={color} strokeWidth={6} strokeLinecap="round"
        strokeDasharray={circ} strokeDashoffset={circ}
        transform={`rotate(-90 ${cx} ${cy})`}
        animate={{ strokeDashoffset: circ - dash }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
      />
      <text x={cx} y={cy + 5} textAnchor="middle"
        fill={color} fontSize={size < 70 ? 13 : 17}
        fontFamily={C.fontSerif}>
        {remaining}
      </text>
    </svg>
  );
}

// ─── SectionLabel ─────────────────────────────────────────────────────────────
export function SectionLabel({ children, accent = false }) {
  return (
    <p style={{
      fontSize: 13, letterSpacing: "0.14em", fontFamily: C.fontMono,
      fontWeight: 700, marginBottom: 10, marginTop: 4,
      color: accent ? C.accent : C.textDim,
    }}>
      {children}
    </p>
  );
}

// ─── FieldLabel ───────────────────────────────────────────────────────────────
export function FieldLabel({ children }) {
  return (
    <label style={{
      fontSize: 13, letterSpacing: "0.1em", color: C.textLabel,
      fontFamily: C.fontMono, fontWeight: 600, display: "block", marginBottom: 5,
    }}>
      {children}
    </label>
  );
}

// ─── Input ────────────────────────────────────────────────────────────────────
export const inputStyle = {
  width: "100%", background: C.surface, border: `1px solid ${C.border}`,
  borderRadius: 7, color: C.textPrimary, fontSize: 15, padding: "10px 12px",
  outline: "none", fontFamily: C.fontMono, boxSizing: "border-box",
};

// ─── ToggleChip ───────────────────────────────────────────────────────────────
export function ToggleChip({ label, value, onChange }) {
  return (
    <button
      onClick={() => onChange(!value)}
      style={{
        padding: "8px 14px", borderRadius: 6, border: "1px solid",
        fontSize: 14, letterSpacing: "0.04em", cursor: "pointer",
        fontFamily: C.fontMono, transition: "all 0.15s", background: "transparent",
        borderColor: value ? "rgba(var(--z-accent-rgb), 0.5)" : C.border,
        color:       value ? C.accent              : C.textLabel,
        backgroundColor: value ? "rgba(var(--z-accent-rgb), 0.08)" : "transparent",
      }}
    >
      {value ? "✓ " : ""}{label}
    </button>
  );
}

// ─── OptionGrid ───────────────────────────────────────────────────────────────
export function OptionGrid({ options, value, onChange, cols }) {
  const numCols = cols ?? (options.length <= 3 ? options.length : 2);
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${numCols}, 1fr)`, gap: 6, marginTop: 6 }}>
      {options.map(opt => {
        const val = typeof opt === "string" ? opt : opt.value;
        const lbl = typeof opt === "string" ? opt.charAt(0).toUpperCase() + opt.slice(1) : opt.label;
        const sel = value === val;
        return (
          <button key={val} onClick={() => onChange(val)} style={{
            padding: "9px 8px", background: "transparent", border: "1px solid",
            borderRadius: 6, cursor: "pointer", fontSize: 14, letterSpacing: "0.04em",
            fontFamily: C.fontMono, transition: "all 0.15s", textAlign: "center",
            borderColor: sel ? "rgba(var(--z-accent-rgb), 0.4)" : C.border,
            color:       sel ? C.accent              : C.textLabel,
            backgroundColor: sel ? "rgba(var(--z-accent-rgb), 0.08)" : "transparent",
          }}>
            {lbl}
          </button>
        );
      })}
    </div>
  );
}

// ─── SaveButton ───────────────────────────────────────────────────────────────
export function SaveButton({ onClick, disabled, saving, saved, label, savedLabel }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || saving}
      style={{
        width: "100%", padding: "14px",
        background: "rgba(var(--z-accent-rgb), 0.08)",
        border: `1px solid ${saved ? "rgba(var(--z-accent-rgb), 0.6)" : "rgba(var(--z-accent-rgb), 0.3)"}`,
        borderRadius: 9, color: C.accent, fontSize: 14, letterSpacing: "0.1em",
        fontFamily: C.fontMono, fontWeight: 700, transition: "all 0.2s", marginTop: 8,
        opacity: disabled || saving ? 0.4 : 1,
        cursor:  disabled || saving ? "not-allowed" : "pointer",
      }}
    >
      {saved ? (savedLabel ?? "✓ SAVED") : saving ? "SAVING..." : label}
    </button>
  );
}

// ─── ErrorBanner ─────────────────────────────────────────────────────────────
export function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <div style={{
      background: "rgba(var(--z-red-rgb), 0.12)", border: "1px solid rgba(var(--z-red-rgb), 0.3)",
      borderRadius: 7, padding: "10px 14px", marginBottom: 12,
      fontSize: 14, color: C.danger, fontFamily: C.fontMono,
    }}>
      ⚠ {message}
    </div>
  );
}

// ─── Tab bar ─────────────────────────────────────────────────────────────────
export function TabBar({ tabs, active, onChange }) {
  return (
    <div style={{ display: "flex", borderBottom: `1px solid ${C.border}`, marginBottom: 16 }}>
      {tabs.map(([id, label]) => (
        <button key={id} onClick={() => onChange(id)} style={{
          flex: 1, padding: "10px 0", background: "none", border: "none",
          borderBottom: `2px solid ${active === id ? C.accent : "transparent"}`,
          fontSize: 13, letterSpacing: "0.12em", cursor: "pointer",
          fontFamily: C.fontMono, fontWeight: 700, transition: "all 0.15s",
          color: active === id ? C.accent : C.textDim,
        }}>
          {label}
        </button>
      ))}
    </div>
  );
}

// ─── Stat cell ────────────────────────────────────────────────────────────────
export function Stat({ value, label }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 14, color: C.textBody,  fontFamily: C.fontMono }}>{value}</div>
      <div style={{ fontSize: 12, color: C.textDim, fontFamily: C.fontMono, marginTop: 2, letterSpacing: "0.06em" }}>{label}</div>
    </div>
  );
}

// ─── Badge ────────────────────────────────────────────────────────────────────
export function Badge({ label, color = C.warning }) {
  return (
    <span style={{
      fontSize: 12, letterSpacing: "0.1em", color,
      border: `1px solid color-mix(in srgb, ${color} 31%, transparent)`, padding: "2px 7px",
      borderRadius: 4, fontFamily: C.fontMono,
    }}>
      {label}
    </span>
  );
}
