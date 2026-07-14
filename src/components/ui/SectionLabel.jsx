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
  letterSpacing: "var(--z-tracking-label)",
  fontFamily: "var(--z-font-body)",
  fontWeight: 800,
  marginBottom: "var(--z-space-15)",
  marginTop: "var(--z-space-1)",
  color: color ?? "var(--z-t1)",
  textTransform: "uppercase",
});

const accentRuleStyle = {
  height: 1,
  flex: 1,
  minWidth: "var(--z-space-8)",
  borderRadius: "var(--z-radius-pill)",
  background: "linear-gradient(90deg, rgba(var(--z-accent-rgb), 0.72) 0%, rgba(var(--z-accent-rgb), 0.18) 42%, rgba(var(--z-border-rgb), 0) 100%)",
};

const underlineRuleStyle = {
  width: "var(--z-space-9)",
  height: 1,
  borderRadius: "var(--z-radius-pill)",
  background: "linear-gradient(90deg, rgba(var(--z-accent-rgb), 0.95), rgba(var(--z-accent-rgb), 0.24), rgba(var(--z-border-rgb), 0))",
};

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
        marginBottom: "var(--z-space-15)", marginTop: "var(--z-space-3)",
        ...style,
      }}>
        <div style={{ width: 3, height: "var(--z-space-3)", borderRadius: "var(--z-radius-sm)", background: "var(--z-accent)", flexShrink: 0 }}/>
        <p style={{
          fontSize: "var(--z-text-xs)", letterSpacing: "var(--z-tracking-label)",
          fontFamily: "var(--z-font-body)", fontWeight: 800,
          color: color ?? "var(--z-t1)",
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
        fontSize: "var(--z-text-md)", letterSpacing: "var(--z-tracking-label)",
        fontFamily: "var(--z-font-body)", fontWeight: 800,
        marginBottom: "var(--z-space-25)", marginTop: "var(--z-space-5)",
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

  if (variant === "underline") {
    return (
      <div
        style={{
          marginTop: "var(--z-space-1)",
          marginBottom: "var(--z-space-25)",
          ...style,
        }}
      >
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--z-space-25)",
        }}>
          <p style={{ ...defaultLabelStyle(color), margin: 0 }}>
            {children}
          </p>
          <LabelHint hint={hint} />
        </div>
        <div aria-hidden="true" style={{ ...underlineRuleStyle, marginTop: "var(--z-space-1)" }} />
      </div>
    );
  }

  if (variant === "rule" || variant === "default" || withRule || why || meta) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--z-space-3)",
          marginTop: "var(--z-space-1)",
          marginBottom: "var(--z-space-15)",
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
        <span aria-hidden="true" style={accentRuleStyle} />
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
