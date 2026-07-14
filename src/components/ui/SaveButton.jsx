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
        width: "100%", padding: "var(--z-space-35)",
        background: saved ? "rgba(var(--z-accent-rgb), 0.10)" : "rgba(var(--z-accent-rgb), 0.07)",
        border: `1px solid ${saved ? "rgba(var(--z-accent-rgb), 0.55)" : "rgba(var(--z-accent-rgb), 0.25)"}`,
        borderRadius: "var(--z-radius-md)", fontSize: "var(--z-text-base)",
        letterSpacing: "var(--z-tracking-caps)", fontFamily: "var(--z-font-body)",
        fontWeight: 700, color: "var(--z-accent)",
        opacity: isDisabled ? 0.35 : 1,
        cursor: isDisabled ? "not-allowed" : "pointer",
        transition: "background 0.2s, border-color 0.2s, opacity 0.2s",
        marginTop: "var(--z-space-2)",
        // Minimum touch target
        minHeight: 48,
        display: "flex", alignItems: "center", justifyContent: "center", gap: "var(--z-space-2)",
      }}
    >
      {saved ? (
        <>{savedLabel ?? "SAVED"}</>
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
