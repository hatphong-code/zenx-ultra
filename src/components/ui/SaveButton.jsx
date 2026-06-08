import { motion } from "framer-motion";

export default function SaveButton({ onClick, disabled, saving, saved, label, savedLabel }) {
  const isDisabled = disabled || saving;
  return (
    <motion.button
      onClick={onClick}
      disabled={isDisabled}
      whileTap={!isDisabled ? { scale: 0.98 } : undefined}
      whileHover={!isDisabled ? { backgroundColor: "rgba(var(--z-accent-rgb), 0.13)" } : undefined}
      style={{
        width: "100%", padding: "14px",
        background: saved ? "rgba(var(--z-accent-rgb), 0.10)" : "rgba(var(--z-accent-rgb), 0.07)",
        border: `1px solid ${saved ? "rgba(var(--z-accent-rgb), 0.55)" : "rgba(var(--z-accent-rgb), 0.25)"}`,
        borderRadius: 9, fontSize: 13,
        letterSpacing: "0.1em", fontFamily: "monospace",
        fontWeight: 700, color: "var(--z-accent)",
        opacity: isDisabled ? 0.35 : 1,
        cursor: isDisabled ? "not-allowed" : "pointer",
        transition: "background 0.2s, border-color 0.2s, opacity 0.2s",
        marginTop: 8,
        // Minimum touch target
        minHeight: 48,
        display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
      }}
    >
      {saved ? (
        <><span style={{ fontSize: 14 }}>✓</span>{savedLabel ?? "SAVED"}</>
      ) : saving ? (
        <>
          <span style={S.dot}/>
          SAVING...
        </>
      ) : label}
    </motion.button>
  );
}

const S = {
  dot: {
    width: 6, height: 6, borderRadius: "50%",
    background: "var(--z-accent)", display: "inline-block",
    animation: "pulse 1s ease-in-out infinite",
  },
};