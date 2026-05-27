export default function SaveButton({ onClick, disabled, saving, saved, label, savedLabel }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || saving}
      style={{
        width: "100%", padding: "14px",
        background: "rgba(0,200,150,0.08)",
        border: `1px solid ${saved ? "rgba(0,200,150,0.6)" : "rgba(0,200,150,0.3)"}`,
        borderRadius: 9, fontSize: 13,
        letterSpacing: "0.1em", fontFamily: "monospace",
        fontWeight: 700, color: "#00C896",
        opacity: disabled || saving ? 0.4 : 1,
        cursor: disabled || saving ? "not-allowed" : "pointer",
        transition: "all 0.2s", marginTop: 8,
      }}
    >
      {saved ? (savedLabel ?? "✓ SAVED") : saving ? "SAVING..." : label}
    </button>
  );
}
