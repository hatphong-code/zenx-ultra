export default function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <div style={{
      background: "rgba(var(--z-red-rgb), 0.08)",
      border: "1px solid rgba(var(--z-red-rgb), 0.25)",
      borderRadius: 8, padding: "10px 14px",
      marginBottom: 12, fontSize: 12,
      color: "var(--z-red)", fontFamily: "var(--z-font-mono)",
      letterSpacing: "0.04em", lineHeight: 1.5,
    }}>
      ! {message}
    </div>
  );
}
