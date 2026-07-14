import { motion } from "framer-motion";

const COMMUNITIES = [
  "Chứa Chan Trail Community",
  "Trail Station",
  "Vietnam Trail Runners",
  "CEO Runner Club",
];

const STATS = [
  { value: "100+", label: "Athletes" },
  { value: "47",   label: "Races analyzed" },
  { value: "D5",   label: "Build phase" },
];

export default function AthleteHero({ onEnter }) {
  return (
    <div style={s.root}>
      {/* Grain */}
      <div style={s.grain} />
      <div style={s.accentLine} />

      {/* Top bar */}
      <motion.div
        style={s.topBar}
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <div style={s.logoRow}>
          <svg width="22" height="22" viewBox="0 0 48 48" fill="none">
            <rect width="48" height="48" rx="4" fill="var(--z-accent)" fillOpacity="0.08"
              stroke="var(--z-accent)" strokeWidth="0.5"/>
            <path d="M12 14h24L12 34h24" stroke="var(--z-accent)" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" fill="none"/>
          </svg>
          <span style={s.topBarLabel}>ZENX <span style={{ color: "var(--z-accent)" }}>ULTRA</span></span>
        </div>
        <span style={s.topBarSub}>INTELLIGENCE FOR ENDURANCE</span>
      </motion.div>

      {/* Center */}
      <div style={s.center}>

        {/* Headline */}
        <motion.div
          style={{ textAlign: "center" }}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        >
          <h1 style={s.headline}>
            The trail running community<br />
            <span style={s.headlineAccent}>running on intelligence.</span>
          </h1>
          <p style={s.sub}>
            Join athletes across Southeast Asia who train smarter,<br />
            predict better, and race with certainty.
          </p>
        </motion.div>

        {/* Stats row */}
        <motion.div
          style={s.statsRow}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.25 }}
        >
          {STATS.map((st, i) => (
            <div key={i} style={s.statChip}>
              <span style={s.statValue}>{st.value}</span>
              <span style={s.statLabel}>{st.label}</span>
            </div>
          ))}
        </motion.div>

        {/* Community tags */}
        <motion.div
          style={s.communityRow}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.35 }}
        >
          {COMMUNITIES.map((name, i) => (
            <span key={i} style={s.communityTag}>{name}</span>
          ))}
        </motion.div>

        {/* CTA */}
        <motion.button
          style={s.cta}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.45 }}
          onClick={onEnter}
          onMouseEnter={e => {
            e.currentTarget.style.background = "rgba(var(--z-accent-rgb), 0.14)";
            e.currentTarget.style.borderColor = "rgba(var(--z-accent-rgb), 0.5)";
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = "rgba(var(--z-accent-rgb), 0.08)";
            e.currentTarget.style.borderColor = "rgba(var(--z-accent-rgb), 0.3)";
          }}
        >
          JOIN THE COMMUNITY →
        </motion.button>

        {/* Footer note */}
        <motion.p
          style={s.footerNote}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          Free during beta · Sign in with Google
        </motion.p>
      </div>

      {/* Bottom bar */}
      <motion.div
        style={s.bottomBar}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.65 }}
      >
        <span style={s.bottomText}>System over Emotion · Stillness in Motion</span>
        <span style={s.bottomText}>ultra.zenx.asia</span>
      </motion.div>
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const s = {
  root: {
    minHeight: "100vh",
    background: "var(--z-bg)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
    fontFamily: "var(--z-font-body)",
  },
  grain: {
    position: "absolute", inset: 0,
    backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E")`,
    backgroundSize: "200px", opacity: 0.6,
    pointerEvents: "none", zIndex: 0,
  },
  accentLine: {
    position: "absolute", left: "50%", top: 0, bottom: 0, width: "1px",
    background: "linear-gradient(to bottom, transparent, rgba(var(--z-accent-rgb), 0.08) 30%, rgba(var(--z-accent-rgb), 0.08) 70%, transparent)",
    zIndex: 0,
  },
  topBar: {
    position: "absolute", top: 0, left: 0, right: 0,
    padding: "calc(var(--z-space-4) + var(--z-space-1)) var(--z-space-6)",
    display: "flex", alignItems: "center", justifyContent: "space-between",
    borderBottom: "0.5px solid rgba(255,255,255,0.08)",
    zIndex: 10,
  },
  logoRow: {
    display: "flex", alignItems: "center", gap: "var(--z-space-25)",
  },
  topBarLabel: {
    fontSize: 14, fontWeight: 600, letterSpacing: "0.18em",
    color: "var(--z-t1)",
  },
  topBarSub: {
    fontSize: 11, letterSpacing: "0.12em", color: "var(--z-label)",
  },
  center: {
    position: "relative", zIndex: 10,
    display: "flex", flexDirection: "column",
    alignItems: "center", gap: "var(--z-space-5)",
    padding: "var(--z-space-0) var(--z-space-5)", maxWidth: 480, width: "100%",
  },
  headline: {
    fontSize: "clamp(26px, 5.5vw, 40px)",
    fontFamily: "var(--z-font-display)",
    fontWeight: 400, color: "var(--z-t1)",
    lineHeight: 1.2, margin: 0, letterSpacing: "-0.02em",
    textAlign: "center",
  },
  headlineAccent: { color: "var(--z-accent)" },
  sub: {
    marginTop: "var(--z-space-25)", fontSize: 13, color: "var(--z-t2)",
    letterSpacing: "0.03em", lineHeight: 1.7,
    textAlign: "center",
  },
  statsRow: {
    display: "flex", gap: "var(--z-space-25)", width: "100%", justifyContent: "center",
  },
  statChip: {
    flex: 1,
    background: "rgba(var(--z-accent-rgb), 0.04)",
    border: "0.5px solid rgba(var(--z-accent-rgb), 0.12)",
    borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-25) var(--z-space-2)",
    display: "flex", flexDirection: "column",
    alignItems: "center", gap: "var(--z-space-1)",
  },
  statValue: {
    fontSize: 20, fontWeight: 600, color: "var(--z-accent)",
    letterSpacing: "0.06em",
  },
  statLabel: {
    fontSize: 10, color: "var(--z-label)",
    letterSpacing: "0.08em", textAlign: "center",
    textTransform: "uppercase",
  },
  communityRow: {
    display: "flex", flexWrap: "wrap",
    gap: "var(--z-space-15)", justifyContent: "center",
  },
  communityTag: {
    padding: "var(--z-space-1) var(--z-space-3)",
    border: "0.5px solid rgba(255,255,255,0.1)",
    borderRadius: "var(--z-radius-lg)",
    fontSize: 11, color: "var(--z-t2)",
    letterSpacing: "0.04em",
  },
  cta: {
    padding: "var(--z-space-35) var(--z-space-6)",
    background: "rgba(var(--z-accent-rgb), 0.08)",
    border: "0.5px solid rgba(var(--z-accent-rgb), 0.3)",
    borderRadius: "var(--z-radius-md)",
    color: "var(--z-accent)",
    fontSize: 12, letterSpacing: "0.12em",
    fontFamily: "var(--z-font-body)",
    cursor: "pointer",
    transition: "background 0.2s, border-color 0.2s",
    outline: "none",
  },
  footerNote: {
    fontSize: 11, color: "var(--z-label)",
    letterSpacing: "0.08em", textAlign: "center",
    margin: 0,
  },
  bottomBar: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    padding: "var(--z-space-4) var(--z-space-6)",
    display: "flex", alignItems: "center", justifyContent: "space-between",
    borderTop: "0.5px solid rgba(255,255,255,0.07)",
    zIndex: 10,
  },
  bottomText: {
    fontSize: 11, color: "var(--z-label)", letterSpacing: "0.1em",
  },
};
