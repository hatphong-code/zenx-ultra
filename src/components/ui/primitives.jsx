export const C = {
  bg: "var(--z-bg)",
  surface: "var(--z-panel)",
  border: "var(--z-border-muted)",
  accent: "var(--z-accent)",
  warning: "var(--z-amber)",
  danger: "var(--z-red)",
  purple: "var(--z-purple)",
  indigo: "var(--z-indigo)",
  textPrimary: "var(--z-t1)",
  textBody: "var(--z-t2)",
  textLabel: "var(--z-label)",
  textDim: "var(--z-muted)",
  fontSans: "var(--z-font-sans)",
  fontMono: "var(--z-font-mono)",
  fontSerif: "var(--z-font-serif)",
};

export function PageHeader({ title, meta, eyebrow, action, style }) {
  return (
    <header style={{ margin: "0 0 18px", ...style }}>
      {eyebrow && (
        <div style={{
          color: C.textDim, fontFamily: C.fontMono, fontSize: 10,
          letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 7,
        }}>
          {eyebrow}
        </div>
      )}
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{
            margin: 0, color: C.textPrimary, fontFamily: C.fontSerif,
            fontSize: 27, fontWeight: 800, lineHeight: 1.02,
          }}>
            {title}
          </h1>
          {meta && (
            <div style={{
              marginTop: 5, color: C.textDim, fontFamily: C.fontMono,
              fontSize: 11, letterSpacing: "0.06em",
            }}>
              {meta}
            </div>
          )}
        </div>
        {action}
      </div>
    </header>
  );
}

export function TabBar({ tabs, active, onChange }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${tabs.length}, 1fr)`, borderBottom: "1px solid var(--z-border)", marginBottom: 16 }}>
      {tabs.map(([id, label]) => (
        <button key={id} onClick={() => onChange(id)} style={{
          minWidth: 0, padding: "10px 4px", background: "none", border: "none",
          borderBottom: `2px solid ${active === id ? C.accent : "transparent"}`,
          fontSize: 11, letterSpacing: "0.1em", cursor: "pointer",
          fontFamily: C.fontMono, fontWeight: 700, lineHeight: 1.2,
          textTransform: "uppercase", transition: "all 0.15s",
          WebkitFontSmoothing: "antialiased", textRendering: "geometricPrecision",
          color: active === id ? C.accent : C.textDim,
        }}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function ZCard({ children, style, tone = "card" }) {
  const background = tone === "panel" ? "var(--z-panel)" : "var(--z-card)";
  return (
    <section style={{
      background, border: "1px solid var(--z-border)", borderRadius: 9,
      padding: 16, ...style,
    }}>
      {children}
    </section>
  );
}

export function MetricCard({ value, label, meta, color = C.textPrimary, style }) {
  return (
    <ZCard style={{ textAlign: "center", padding: "14px 10px", ...style }}>
      <div style={{
        color, fontFamily: C.fontSerif, fontSize: 26,
        fontWeight: 800, lineHeight: 1,
      }}>
        {value}
      </div>
      <div style={{
        marginTop: 8, color: C.textDim, fontFamily: C.fontMono,
        fontSize: 10, letterSpacing: "0.06em",
      }}>
        {label}
      </div>
      {meta && <div style={{ marginTop: 5, color: C.textDim, fontSize: 11 }}>{meta}</div>}
    </ZCard>
  );
}

export function Button({ children, onClick, disabled, variant = "ghost", style, type = "button", title }) {
  const isPrimary = variant === "primary";
  const isDanger = variant === "danger";
  return (
    <button
      type={type}
      title={title}
      onClick={onClick}
      disabled={disabled}
      style={{
        minHeight: 36, padding: "8px 14px", borderRadius: 7,
        border: isPrimary
          ? "1px solid rgba(var(--z-accent-rgb), 0.36)"
          : isDanger
          ? "1px solid rgba(var(--z-red-rgb), 0.28)"
          : "1px solid var(--z-border-muted)",
        background: isPrimary ? "rgba(var(--z-accent-rgb), 0.12)" : "transparent",
        color: isPrimary ? C.accent : isDanger ? C.danger : C.textLabel,
        fontFamily: C.fontMono, fontSize: 11, fontWeight: 700,
        letterSpacing: "0.08em", cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.45 : 1, ...style,
      }}
    >
      {children}
    </button>
  );
}

export function EmptyState({ title, body, action, style }) {
  return (
    <ZCard style={{ padding: "18px 16px", textAlign: "center", ...style }}>
      <h3 style={{ margin: 0, color: C.textPrimary, fontFamily: C.fontSerif, fontSize: 20, fontWeight: 800 }}>
        {title}
      </h3>
      {body && <p style={{ margin: "8px 0 0", color: C.textDim, fontSize: 13, lineHeight: 1.5 }}>{body}</p>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </ZCard>
  );
}

export function SettingRow({ label, sublabel, action, onClick, style }) {
  const interactive = typeof onClick === "function";
  const content = (
    <>
      <div style={{ minWidth: 0 }}>
        <div style={{ color: C.textPrimary, fontSize: 13, fontWeight: 700 }}>{label}</div>
        {sublabel && <div style={{ marginTop: 4, color: C.textDim, fontSize: 11, lineHeight: 1.35 }}>{sublabel}</div>}
      </div>
      {action && <div style={{ flexShrink: 0 }}>{action}</div>}
    </>
  );
  const rowStyle = {
    width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
    gap: 12, padding: "14px 0", background: "transparent", border: "none",
    borderBottom: "1px solid var(--z-border-muted)", textAlign: "left", ...style,
  };

  return interactive ? (
    <button onClick={onClick} style={{ ...rowStyle, cursor: "pointer" }}>{content}</button>
  ) : (
    <div style={rowStyle}>{content}</div>
  );
}
