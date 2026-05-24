export default function SectionLabel({ children, color, style }) {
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
