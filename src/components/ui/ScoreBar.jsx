import { motion } from "framer-motion";

function toTitleCase(str) {
  return str
    .toLowerCase()
    .split(" ")
    .map(word => word.length > 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word)
    .join(" ");
}

export default function ScoreBar({ label, value = 0, color = "var(--z-accent)", hint, invert = false }) {
  // invert: bar fills from right (lower = better), used for risk/wear scores
  const hasValue = Number.isFinite(value);
  const displayValue = !hasValue ? 0 : invert ? Math.max(1, 100 - value) : Math.max(1, value);

  return (
    <div style={{ marginBottom: "var(--z-space-3)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "var(--z-space-1)" }}>
        <div>
          <span style={S.lbl}>{toTitleCase(label)}</span>
          {hint && <span style={S.hint}>{hint}</span>}
        </div>
        <span style={{ ...S.lbl, color: "var(--z-t2)", fontWeight: 600, marginLeft: "var(--z-space-2)", flexShrink: 0 }}>{hasValue ? value : "N/A"}</span>
      </div>
      <div style={S.track}>
        <motion.div
          style={{ ...S.fill, background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${displayValue}%` }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </div>
  );
}

const S = {
  lbl:   { fontSize: "var(--z-text-md)", color: "var(--z-label)", fontFamily: "var(--z-font-body)", letterSpacing: "var(--z-tracking-caps)", display: "block", lineHeight: "var(--z-leading-normal)" },
  hint:  { fontSize: "var(--z-text-xs)", color: "var(--z-dim)", fontFamily: "var(--z-font-body)", letterSpacing: "var(--z-tracking-normal)", display: "block", marginTop: "var(--z-space-05)", lineHeight: "var(--z-leading-normal)" },
  track: { height: 4, background: "var(--z-border-muted)", borderRadius: "var(--z-radius-sm)", overflow: "hidden" },
  fill:  { height: "100%", borderRadius: "var(--z-radius-sm)" },
};
