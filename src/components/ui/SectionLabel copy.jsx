export default function SectionLabel({ children, color, style, variant = "default" }) {
  if (variant === "group") {
    return (
      <div style={{
        display: "flex", alignItems: "center", gap: 8,
        marginBottom: 10, marginTop: 14,
        ...style,
      }}>
        <div style={{ width: 3, height: 14, borderRadius: 2, background: "#00C896", flexShrink: 0 }}/>
        <p style={{
          fontSize: 11, letterSpacing: "0.16em",
          fontFamily: "monospace", fontWeight: 700,
          color: "#C8DED8",
          margin: 0,
        }}>
          {children}
        </p>
      </div>
    );
  }

  return (
    <p style={{
      fontSize: 13, letterSpacing: "0.14em",
      fontFamily: "monospace", fontWeight: 700,
      marginBottom: 10, marginTop: 4,
      color: color ?? "#7FA898",
      ...style,
    }}>
      {children}
    </p>
  );
}