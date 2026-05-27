import { motion } from "framer-motion";

function toTitleCase(str) {
  return str
    .toLowerCase()
    .split(" ")
    .map(word => word.length > 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word)
    .join(" ");
}

export default function ScoreBar({ label, value = 0, color = "#00C896" }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={S.lbl}>{toTitleCase(label)}</span>
        <span style={{ ...S.lbl, color: "#D4E8E2", fontWeight: 600 }}>{value}</span>
      </div>
      <div style={S.track}>
        <motion.div
          style={{ ...S.fill, background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(1, value)}%` }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </div>
  );
}
const S = {
  lbl:   { fontSize: 13, color: "#A0BEB6", fontFamily: "monospace", letterSpacing: "0.02em" },
  track: { height: 3, background: "#2D3A4F", borderRadius: 2, overflow: "hidden" },
  fill:  { height: "100%", borderRadius: 2 },
};