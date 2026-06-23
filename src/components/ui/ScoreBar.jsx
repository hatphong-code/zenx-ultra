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
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <div>
          <span style={S.lbl}>{toTitleCase(label)}</span>
          {hint && <span style={S.hint}>{hint}</span>}
        </div>
        <span style={{ ...S.lbl, color: "var(--z-t2)", fontWeight: 600, marginLeft: 8, flexShrink: 0 }}>{hasValue ? value : "N/A"}</span>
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
  lbl:   { fontSize: 12, color: "var(--z-label)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em", display: "block", lineHeight: 1.3 },
  hint:  { fontSize: 10, color: "var(--z-dim)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.04em", display: "block", marginTop: 1, lineHeight: 1.3 },
  track: { height: 4, background: "var(--z-border-muted)", borderRadius: 2, overflow: "hidden" },
  fill:  { height: "100%", borderRadius: 2 },
};
