export default function SectionLabel({ children, color, style, variant = "default" }) {
  const mono = "var(--z-font-mono)";

  if (variant === "group") {
    return (
      <div style={{
        display: "flex", alignItems: "center", gap: 8,
        marginBottom: 10, marginTop: 14,
        ...style,
      }}>
        <div style={{ width: 3, height: 12, borderRadius: 2, background: "var(--z-accent)", flexShrink: 0 }}/>
        <p style={{
          fontSize: 10, letterSpacing: "0.18em",
          fontFamily: mono, fontWeight: 700,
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
        fontSize: 11, letterSpacing: "0.18em",
        fontFamily: mono, fontWeight: 700,
        marginBottom: 12, marginTop: 20,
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
      fontSize: 11, letterSpacing: "0.16em",
      fontFamily: mono, fontWeight: 700,
      marginBottom: 10, marginTop: 4,
      color: color ?? "var(--z-muted)",
      textTransform: "uppercase",
      ...style,
    }}>
      {children}
    </p>
  );
}
