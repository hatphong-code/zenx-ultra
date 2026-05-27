export default function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <div style={{
      background: "rgba(224,85,85,0.08)",
      border: "1px solid rgba(224,85,85,0.25)",
      borderRadius: 8, padding: "10px 14px",
      marginBottom: 12, fontSize: 12,
      color: "#E05555", fontFamily: "monospace",
      letterSpacing: "0.04em", lineHeight: 1.5,
    }}>
      ⚠ {message}
    </div>
  );
}