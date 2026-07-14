import { motion } from "framer-motion";

export default function LifecycleRing({ remaining = 0, size = 80 }) {
  const strokeW = size < 70 ? 5 : 6;
  const R       = (size - strokeW * 2) / 2;
  const cx      = size / 2;
  const cy      = size / 2;
  const circ    = 2 * Math.PI * R;
  const color   =
    remaining <= 15 ? "var(--z-red)" :
    remaining <= 30 ? "var(--z-amber)" :
    remaining <= 50 ? "var(--z-yellow)" : "var(--z-accent)";

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
      {/* Track */}
      <circle cx={cx} cy={cy} r={R} fill="none" stroke="var(--z-border)" strokeWidth={strokeW}/>
      {/* Progress */}
      <motion.circle
        cx={cx} cy={cy} r={R} fill="none"
        stroke={color} strokeWidth={strokeW} strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={circ}
        transform={`rotate(-90 ${cx} ${cy})`}
        animate={{ strokeDashoffset: circ - (Math.min(remaining, 100) / 100) * circ }}
        transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
      />
      {/* Value */}
      <text
        x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle"
        fill={color} fontSize={size < 70 ? 13 : 17}
        fontFamily="var(--z-font-display)"
        fontWeight="400"
      >
        {remaining}
      </text>
      {/* % label */}
      <text
        x={cx} y={cy + (size < 70 ? 13 : 16)} textAnchor="middle" dominantBaseline="middle"
        fill="var(--z-dim)" fontSize={size < 70 ? 8 : 9}
        fontFamily="var(--z-font-body)" letterSpacing="var(--z-tracking-caps)"
      >
        %
      </text>
    </svg>
  );
}
