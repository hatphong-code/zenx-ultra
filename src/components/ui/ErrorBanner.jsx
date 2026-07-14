export default function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <div style={{
      background: "rgba(var(--z-red-rgb), 0.08)",
      border: "1px solid rgba(var(--z-red-rgb), 0.25)",
      borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25) var(--z-space-35)",
      marginBottom: "var(--z-space-3)", fontSize: "var(--z-text-md)",
      color: "var(--z-red)", fontFamily: "var(--z-font-body)",
      letterSpacing: "var(--z-tracking-normal)", lineHeight: "var(--z-leading-relaxed)",
    }}>
      ! {message}
    </div>
  );
}
