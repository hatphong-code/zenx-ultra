import { motion } from "framer-motion";

export default function LifecycleRing({ remaining = 0, size = 80 }) {
  const R    = (size - 10) / 2;
  const cx   = size / 2;
  const cy   = size / 2;
  const circ = 2 * Math.PI * R;
  const color =
    remaining <= 15 ? "#E05555" :
    remaining <= 30 ? "#EF9F27" :
    remaining <= 50 ? "#F7C940" : "#00C896";

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={R} fill="none" stroke="#2D3A4F" strokeWidth={6}/>
      <motion.circle
        cx={cx} cy={cy} r={R} fill="none"
        stroke={color} strokeWidth={6} strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={circ}
        transform={`rotate(-90 ${cx} ${cy})`}
        animate={{ strokeDashoffset: circ - (remaining / 100) * circ }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
      />
      <text x={cx} y={cy + 5} textAnchor="middle"
        fill={color} fontSize={size < 70 ? 14 : 18}
        fontFamily="'DM Serif Display',serif">
        {remaining}
      </text>
    </svg>
  );
}
