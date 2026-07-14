export default function SectionLabel({ children, color, style, variant = "default" }) {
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
          color: "var(--z-muted)",
          margin: 0, textTransform: "uppercase",
        }}>
          {children}
        </p>
      </div>
    );
  }

  // "panel" variant: larger section title (use for top-level page sections)
  if (variant === "panel") {
    return (
      <p style={{
        fontSize: "var(--z-text-md)", letterSpacing: "var(--z-tracking-caps)",
        fontFamily: "var(--z-font-display)", fontWeight: 400,
        marginBottom: "var(--z-space-3)", marginTop: "var(--z-space-5)",
        color: color ?? "var(--z-dim)",
        textTransform: "uppercase",
        ...style,
      }}>
        {children}
      </p>
    );
  }

  // default: section label inside a card or between card groups
  return (
    <p style={{
      fontSize: "var(--z-text-md)", letterSpacing: "var(--z-tracking-caps)",
      fontFamily: "var(--z-font-display)", fontWeight: 400,
      marginBottom: "var(--z-space-2)", marginTop: "var(--z-space-1)",
      color: color ?? "var(--z-muted)",
      textTransform: "uppercase",
      ...style,
    }}>
      {children}
    </p>
  );
}
