/* ZenX Ultra — shared UI primitives (themed to var(--z-*) so the preview's light/dark
   toggle stays coherent). Behaviour 1:1 with production SectionLabel/ScoreBar/ErrorBanner/SaveButton. */

function _toTitleCase(str) {
  return String(str).toLowerCase().split(" ")
    .map(w => w.length ? w.charAt(0).toUpperCase() + w.slice(1) : w).join(" ");
}

// ─── SectionLabel — default | group | panel ──────────────────────────────────
function SectionLabel({ children, color, style, variant = "default" }) {
  if (variant === "group") {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, marginTop: 14, ...style }}>
        <div style={{ width: 3, height: 12, borderRadius: 2, background: "var(--z-accent)", flexShrink: 0 }} />
        <p style={{ fontSize: 10, letterSpacing: "0.18em", fontFamily: "var(--z-font-mono)", fontWeight: 700,
          color: "var(--z-dim)", margin: 0, textTransform: "uppercase" }}>{children}</p>
      </div>
    );
  }
  if (variant === "panel") {
    return (
      <p style={{ fontSize: 11, letterSpacing: "0.18em", fontFamily: "var(--z-font-mono)", fontWeight: 700,
        marginBottom: 12, marginTop: 20, color: color ?? "var(--z-dim)", textTransform: "uppercase", ...style }}>{children}</p>
    );
  }
  return (
    <p style={{ fontSize: 11, letterSpacing: "0.16em", fontFamily: "var(--z-font-mono)", fontWeight: 700,
      marginBottom: 10, marginTop: 4, color: color ?? "var(--z-dim)", textTransform: "uppercase", ...style }}>{children}</p>
  );
}

// ─── ScoreBar ────────────────────────────────────────────────────────────────
function ScoreBar({ label, value = 0, color = "var(--z-accent)", hint, invert = false }) {
  const displayValue = invert ? Math.max(1, 100 - value) : Math.max(1, value);
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <div>
          <span style={{ fontSize: 12, color: "var(--z-label)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em", display: "block", lineHeight: 1.3 }}>{_toTitleCase(label)}</span>
          {hint && <span style={{ fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em", display: "block", marginTop: 1, lineHeight: 1.3 }}>{hint}</span>}
        </div>
        <span style={{ fontSize: 12, color: "var(--z-t2)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em", fontWeight: 600, marginLeft: 8, flexShrink: 0 }}>{value}</span>
      </div>
      <div style={{ height: 4, background: "var(--z-border-muted)", borderRadius: 2, overflow: "hidden" }}>
        <motion.div style={{ height: "100%", borderRadius: 2, background: color }}
          initial={{ width: 0 }} animate={{ width: `${displayValue}%` }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} />
      </div>
    </div>
  );
}

// ─── ErrorBanner ─────────────────────────────────────────────────────────────
function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <div style={{ background: "rgba(var(--z-red-rgb), 0.08)", border: "1px solid rgba(var(--z-red-rgb), 0.25)",
      borderRadius: 8, padding: "10px 14px", marginBottom: 12, fontSize: 12, color: "var(--z-red)",
      fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em", lineHeight: 1.5 }}>⚠ {message}</div>
  );
}

// ─── SaveButton ──────────────────────────────────────────────────────────────
function SaveButton({ onClick, disabled, saving, saved, label, savedLabel }) {
  const isDisabled = disabled || saving;
  return (
    <motion.button onClick={onClick} disabled={isDisabled}
      whileTap={!isDisabled ? { scale: 0.98 } : undefined}
      style={{ width: "100%", padding: "14px",
        background: saved ? "rgba(var(--z-accent-rgb), 0.10)" : "rgba(var(--z-accent-rgb), 0.07)",
        border: `1px solid ${saved ? "rgba(var(--z-accent-rgb), 0.55)" : "rgba(var(--z-accent-rgb), 0.25)"}`,
        borderRadius: 9, fontSize: 13, letterSpacing: "0.1em", fontFamily: "var(--z-font-mono)", fontWeight: 700,
        color: "var(--z-accent)", opacity: isDisabled ? 0.35 : 1, cursor: isDisabled ? "not-allowed" : "pointer",
        transition: "background 0.2s, border-color 0.2s, opacity 0.2s", marginTop: 8, minHeight: 48,
        display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
      {saved ? (<><span style={{ fontSize: 14 }}>✓</span>{savedLabel ?? "SAVED"}</>)
        : saving ? (<><span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--z-accent)", display: "inline-block", animation: "zpulse 1s ease-in-out infinite" }} />SAVING...</>)
        : label}
    </motion.button>
  );
}
