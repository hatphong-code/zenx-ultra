import { useState } from "react";

function LabelHint({ hint }) {
  const [open, setOpen] = useState(false);
  if (!hint) return null;

  return (
    <span style={{ position: "relative", display: "inline-flex", flexShrink: 0 }}>
      <button
        type="button"
        aria-label={hint}
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        style={{
          width: 18,
          height: 18,
          borderRadius: "50%",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          border: "1px solid var(--z-border-muted)",
          color: open ? "var(--z-accent)" : "var(--z-muted)",
          background: "transparent",
          fontSize: 11,
          fontFamily: "var(--z-font-mono)",
          cursor: "pointer",
          padding: "var(--z-space-0)",
        }}
      >
        i
      </button>
      {open && (
        <span
          role="status"
          style={{
            position: "absolute",
            right: 0,
            top: "calc(100% + 6px)",
            zIndex: 24,
            width: "min(280px, calc(100vw - 48px))",
            padding: "var(--z-space-25) var(--z-space-3)",
            borderRadius: "var(--z-radius-lg)",
            border: "1px solid var(--z-border-muted)",
            background: "var(--z-panel)",
            color: "var(--z-muted)",
            boxShadow: "0 12px 28px rgba(0,0,0,0.25)",
            fontSize: 12,
            lineHeight: 1.55,
            fontFamily: "var(--z-font-mono)",
            letterSpacing: "0.01em",
          }}
        >
          {hint}
        </span>
      )}
    </span>
  );
}

const defaultLabelStyle = (color) => ({
  fontSize: "var(--z-text-md)",
  letterSpacing: "var(--z-tracking-caps)",
  fontFamily: "var(--z-font-display)",
  fontWeight: 400,
  marginBottom: "var(--z-space-2)",
  marginTop: "var(--z-space-1)",
  color: color ?? "var(--z-t1)",
  textTransform: "uppercase",
});

export default function SectionLabel({
  children,
  color,
  hint,
  meta,
  style,
  variant = "default",
  why,
  withRule = false,
}) {
  if (variant === "group") {
    return (
      <div style={{
        display: "flex", alignItems: "center", gap: "var(--z-space-2)",
        marginBottom: "var(--z-space-2)", marginTop: "var(--z-space-3)",
        ...style,
      }}>
        <div style={{ width: 3, height: "var(--z-space-3)", borderRadius: "var(--z-radius-sm)", background: "var(--z-accent)", flexShrink: 0 }}/>
        <p style={{
          fontSize: "var(--z-text-xs)", letterSpacing: "var(--z-tracking-caps)",
          fontFamily: "var(--z-font-body)", fontWeight: 700,
          color: color ?? "var(--z-muted)",
          margin: 0, textTransform: "uppercase",
        }}>
          {children}
        </p>
        <LabelHint hint={hint} />
      </div>
    );
  }

  // "panel" variant: larger section title (use for top-level page sections)
  if (variant === "panel") {
    const panelStyle = {
        fontSize: "var(--z-text-md)", letterSpacing: "var(--z-tracking-caps)",
        fontFamily: "var(--z-font-display)", fontWeight: 400,
        marginBottom: "var(--z-space-3)", marginTop: "var(--z-space-5)",
        color: color ?? "var(--z-t1)",
        textTransform: "uppercase",
      };
    if (!hint) {
      return (
        <p style={{ ...panelStyle, ...style }}>
          {children}
        </p>
      );
    }
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--z-space-25)", ...style }}>
        <p style={panelStyle}>
        {children}
        </p>
        <LabelHint hint={hint} />
      </div>
    );
  }

  if (variant === "rule" || withRule || why || meta) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--z-space-2)",
          marginTop: "var(--z-space-1)",
          marginBottom: "var(--z-space-2)",
          ...style,
        }}
      >
        <span style={{
          ...defaultLabelStyle(color),
          margin: 0,
          whiteSpace: "nowrap",
        }}>
          {children}
        </span>
        <span style={{ flex: 1, height: 1, background: "var(--z-border)", minWidth: 8 }} />
        {(why || meta) && (
          <span style={{
            fontFamily: "var(--z-font-mono)",
            fontSize: 9,
            color: "var(--z-dim)",
            letterSpacing: "0.04em",
            whiteSpace: "nowrap",
          }}>
            {why ?? meta}
          </span>
        )}
        <LabelHint hint={hint} />
      </div>
    );
  }

  // default: section label inside a card or between card groups
  if (hint) {
    return (
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "var(--z-space-25)",
        marginTop: "var(--z-space-1)",
        marginBottom: "var(--z-space-25)",
        ...style,
      }}>
        <p style={{ ...defaultLabelStyle(color), margin: 0 }}>
          {children}
        </p>
        <LabelHint hint={hint} />
      </div>
    );
  }

  return (
    <p style={{ ...defaultLabelStyle(color), ...style }}>
      {children}
    </p>
  );
}
