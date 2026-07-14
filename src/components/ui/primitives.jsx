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
  fontBody: "var(--z-font-body)",
  fontDisplay: "var(--z-font-display)",
  fontSans: "var(--z-font-body)",
  fontMono: "var(--z-font-body)",
  fontSerif: "var(--z-font-display)",
  space1: "var(--z-space-1)",
  space2: "var(--z-space-2)",
  space3: "var(--z-space-3)",
  space4: "var(--z-space-4)",
  space5: "var(--z-space-5)",
  radiusSm: "var(--z-radius-sm)",
  radiusMd: "var(--z-radius-md)",
  cardPad: "var(--z-card-pad)",
  textXs: "var(--z-text-xs)",
  textSm: "var(--z-text-sm)",
  textMd: "var(--z-text-md)",
  textBase: "var(--z-text-base)",
  textLg: "var(--z-text-lg)",
  textXl: "var(--z-text-xl)",
  text2xl: "var(--z-text-2xl)",
  text3xl: "var(--z-text-3xl)",
  trackingWide: "var(--z-tracking-wide)",
  trackingCaps: "var(--z-tracking-caps)",
  leadingRelaxed: "var(--z-leading-relaxed)",
};

export function PageHeader({ title, meta, eyebrow, action, style }) {
  return (
    <header style={{ margin: `0 0 var(--z-space-4)`, ...style }}>
      {eyebrow && (
        <div style={{
          color: C.textDim, fontFamily: C.fontBody, fontSize: C.textXs,
          letterSpacing: C.trackingCaps, textTransform: "uppercase", marginBottom: C.space2,
        }}>
          {eyebrow}
        </div>
      )}
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: C.space3 }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{
            margin: 0, color: C.textPrimary, fontFamily: C.fontDisplay,
            fontSize: C.text3xl, fontWeight: 800, lineHeight: "var(--z-leading-tight)",
          }}>
            {title}
          </h1>
          {meta && (
            <div style={{
              marginTop: C.space1, color: C.textDim, fontFamily: C.fontBody,
              fontSize: C.textSm, letterSpacing: C.trackingWide,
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
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${tabs.length}, 1fr)`, borderBottom: "1px solid var(--z-border)", marginBottom: C.space4 }}>
      {tabs.map(([id, label]) => (
        <button key={id} onClick={() => onChange(id)} style={{
          minWidth: 0, padding: "var(--z-space-25) var(--z-space-1)", background: "none", border: "none",
          borderBottom: `2px solid ${active === id ? C.accent : "transparent"}`,
          fontSize: C.textSm, letterSpacing: C.trackingCaps, cursor: "pointer",
          fontFamily: C.fontBody, fontWeight: 700, lineHeight: "var(--z-leading-normal)",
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
      background, border: "1px solid var(--z-border)", borderRadius: C.radiusMd,
      padding: C.cardPad, ...style,
    }}>
      {children}
    </section>
  );
}

export function MetricCard({ value, label, meta, color = C.textPrimary, style }) {
  return (
    <ZCard style={{ textAlign: "center", padding: "var(--z-space-35) var(--z-space-3)", ...style }}>
      <div style={{
        color, fontFamily: C.fontDisplay, fontSize: C.text2xl,
        fontWeight: 800, lineHeight: 1,
      }}>
        {value}
      </div>
      <div style={{
        marginTop: C.space2, color: C.textDim, fontFamily: C.fontBody,
        fontSize: C.textXs, letterSpacing: C.trackingWide,
      }}>
        {label}
      </div>
      {meta && <div style={{ marginTop: C.space1, color: C.textDim, fontSize: C.textSm }}>{meta}</div>}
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
        minHeight: 36, padding: "var(--z-space-2) var(--z-space-35)", borderRadius: C.radiusSm,
        border: isPrimary
          ? "1px solid rgba(var(--z-accent-rgb), 0.36)"
          : isDanger
          ? "1px solid rgba(var(--z-red-rgb), 0.28)"
          : "1px solid var(--z-border-muted)",
        background: isPrimary ? "rgba(var(--z-accent-rgb), 0.12)" : "transparent",
        color: isPrimary ? C.accent : isDanger ? C.danger : C.textLabel,
        fontFamily: C.fontBody, fontSize: C.textSm, fontWeight: 700,
        letterSpacing: C.trackingCaps, cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.45 : 1, ...style,
      }}
    >
      {children}
    </button>
  );
}

export function EmptyState({ title, body, action, style }) {
  return (
    <ZCard style={{ padding: "calc(var(--z-space-4) + var(--z-space-05)) var(--z-space-4)", textAlign: "center", ...style }}>
      <h3 style={{ margin: 0, color: C.textPrimary, fontFamily: C.fontDisplay, fontSize: C.textXl, fontWeight: 800 }}>
        {title}
      </h3>
      {body && <p style={{ margin: "var(--z-space-2) var(--z-space-0) var(--z-space-0)", color: C.textDim, fontSize: C.textBase, lineHeight: C.leadingRelaxed }}>{body}</p>}
      {action && <div style={{ marginTop: C.space3 }}>{action}</div>}
    </ZCard>
  );
}

export function SettingRow({ label, sublabel, action, onClick, style }) {
  const interactive = typeof onClick === "function";
  const content = (
    <>
      <div style={{ minWidth: 0 }}>
        <div style={{ color: C.textPrimary, fontSize: C.textBase, fontWeight: 700 }}>{label}</div>
        {sublabel && <div style={{ marginTop: C.space1, color: C.textDim, fontSize: C.textSm, lineHeight: "var(--z-leading-normal)" }}>{sublabel}</div>}
      </div>
      {action && <div style={{ flexShrink: 0 }}>{action}</div>}
    </>
  );
  const rowStyle = {
    width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
    gap: C.space3, padding: "var(--z-space-35) var(--z-space-0)", background: "transparent", border: "none",
    borderBottom: "1px solid var(--z-border-muted)", textAlign: "left", ...style,
  };

  return interactive ? (
    <button onClick={onClick} style={{ ...rowStyle, cursor: "pointer" }}>{content}</button>
  ) : (
    <div style={rowStyle}>{content}</div>
  );
}
