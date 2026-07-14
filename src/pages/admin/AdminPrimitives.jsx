import { ADMIN_COLORS as C, ADMIN_TYPE as T } from "./adminTokens";

export function AdminCard({ children, style }) {
  return (
    <section
      style={{
        background: C.surfaceBase,
        border: `1px solid ${C.surfaceBorder}`,
        borderRadius: "var(--z-radius-lg)",
        padding: `var(--z-space-4) calc(var(--z-space-4) + var(--z-space-1))`,
        ...style,
      }}
    >
      {children}
    </section>
  );
}

export function AdminKicker({ children, color = C.textSubtle, style }) {
  return (
    <span style={{ ...T.label, color, display: "inline-block", ...style }}>
      {children}
    </span>
  );
}

export function AdminTitle({ children, style }) {
  return (
    <h2 style={{ ...T.heading, margin: 0, ...style }}>
      {children}
    </h2>
  );
}

export function AdminHelper({ children, color = C.textMuted, style }) {
  return (
    <p style={{ ...T.base, margin: 0, color, lineHeight: 1.6, ...style }}>
      {children}
    </p>
  );
}

export function AdminMetric({ value, label, color = C.textPrimary, style }) {
  return (
    <div style={{ minWidth: 0, ...style }}>
      <div style={{ ...T["2xl"], color, fontFamily: T.fontDisplay, fontWeight: 700, lineHeight: 1 }}>
        {value}
      </div>
      {label ? <AdminKicker style={{ marginTop: "var(--z-space-15)", fontSize: "var(--z-text-xs)" }}>{label}</AdminKicker> : null}
    </div>
  );
}

export function AdminStatusPill({ children, color = C.accentBlue, style }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: 18,
        padding: "var(--z-space-05) var(--z-space-15)",
        borderRadius: "var(--z-radius-sm)",
        border: `1px solid color-mix(in srgb, ${color} 34%, transparent)`,
        background: `color-mix(in srgb, ${color} 10%, transparent)`,
        color,
        ...T.caption,
        fontSize: 8,
        ...style,
      }}
    >
      {children}
    </span>
  );
}
