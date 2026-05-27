export default function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <div style={{
      background: "rgba(224,85,85,0.12)",
      border: "1px solid rgba(224,85,85,0.3)",
      borderRadius: 7, padding: "10px 14px",
      marginBottom: 12, fontSize: 13,
      color: "#E05555", fontFamily: "monospace",
    }}>
      {message}
    </div>
  );
}
