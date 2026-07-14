import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLang } from "../lib/i18n";

// ─── ZenX brand tokens ───────────────────────────────────────────────────────
// Theme: canonical ZenX warm tokens via --z-* CSS variables
// Font: Noto Serif Display (display) + Hanken Grotesk (body/data)

export default function Login({ setUser, skipHero = false }) {
  const { t } = useLang();
  const [showHero, setShowHero] = useState(!skipHero);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  async function handleGoogleLogin() {
    setLoading(true);
    setError(null);
    try {
      const { getAuth, GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
      const auth = getAuth();
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      setUser(result.user);
    } catch (e) {
      setError(t.login.loginFailed);
      setLoading(false);
    }
  }

  if (showHero) return (
    <div style={styles.root}>
      <div style={styles.grain} />
      <div style={styles.accentLine} />

      {/* Top bar */}
      <motion.div
        style={styles.topBar}
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <span style={styles.topBarLabel}>ZENX</span>
        <span style={styles.topBarSub}>ULTRA</span>
      </motion.div>

      {/* Hero center */}
      <div style={styles.center}>
        <motion.div
          style={styles.logoWrap}
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          <svg width="56" height="56" viewBox="0 0 48 48" fill="none">
            <rect width="48" height="48" rx="4" fill="var(--z-accent)" fillOpacity="0.08" stroke="var(--z-accent)" strokeWidth="0.5"/>
            <path d="M12 14h24L12 34h24" stroke="var(--z-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
          </svg>
        </motion.div>

        <motion.div
          style={{ textAlign: "center" }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        >
          <h1 style={{ ...styles.headline, fontSize: "clamp(28px,6vw,42px)", marginBottom: "var(--z-space-2)" }}>
            Train with intelligence.<br />
            <span style={styles.headlineAccent}>Race with certainty.</span>
          </h1>
          <p style={{ ...styles.sub, fontSize: 13, color: "var(--z-label)", marginTop: "var(--z-space-15)" }}>
            From training signals to race day — your performance intelligence system for ultra trail running.
          </p>
        </motion.div>

        <motion.button
          style={{
            ...styles.loginBtn,
            marginTop: "var(--z-space-2)",
            padding: "var(--z-space-35) var(--z-space-6)",
            background: "rgba(var(--z-accent-rgb), 0.08)",
            borderColor: "rgba(var(--z-accent-rgb), 0.3)",
            color: "var(--z-accent)",
            letterSpacing: "0.1em",
            fontSize: 13,
          }}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          onClick={() => setShowHero(false)}
        >
          ENTER APP →
        </motion.button>
      </div>

      {/* Bottom bar */}
      <motion.div
        style={styles.bottomBar}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.5 }}
      >
        <span style={styles.bottomBarText}>System over Emotion · Stillness in Motion</span>
        <span style={styles.bottomBarText}>ultra.zenx.asia</span>
      </motion.div>
    </div>
  );

  return (
    <div style={styles.root}>
      {/* Grain overlay */}
      <div style={styles.grain} />

      {/* Vertical accent line */}
      <div style={styles.accentLine} />

      {/* Top nav bar */}
      <motion.div
        style={styles.topBar}
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      >
        <span style={styles.topBarLabel}>ZENX</span>
        <span style={styles.topBarSub}>ULTRA · INTELLIGENCE FOR ENDURANCE</span>
      </motion.div>

      {/* Center content */}
      <div style={styles.center}>

        {/* Logo mark */}
        <motion.div
          style={styles.logoWrap}
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
            <rect width="48" height="48" rx="4" fill="var(--z-accent)" fillOpacity="0.08" stroke="var(--z-accent)" strokeWidth="0.5"/>
            <path
              d="M12 14h24L12 34h24"
              stroke="var(--z-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </motion.div>

        {/* Headline */}
        <motion.div
          style={styles.headlineWrap}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        >
          <h1 style={styles.headline}>
            {t.login.headline}<br />
            <span style={styles.headlineAccent}>{t.login.headlineAccent}</span>
          </h1>
          <p style={styles.sub}>
            {t.login.sub.split("\n").map((line, i) => (
              <span key={i}>{line}{i === 0 && <br />}</span>
            ))}
          </p>
        </motion.div>

        {/* Divider with metrics hint */}
        <motion.div
          style={styles.metricsRow}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.35 }}
        >
          {[
            { label: "RSI", hint: "Race Severity Index" },
            { label: "BLOCK", hint: "Training Phase" },
            { label: "SIGNAL", hint: "Weekly Readiness" },
          ].map((m) => (
            <div key={m.label} style={styles.metricChip}>
              <span style={styles.metricLabel}>{m.label}</span>
              <span style={styles.metricHint}>{m.hint}</span>
            </div>
          ))}
        </motion.div>

        {/* Login button */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.45 }}
        >
          <button
            style={{
              ...styles.loginBtn,
              opacity: loading ? 0.6 : 1,
              cursor: loading ? "not-allowed" : "pointer",
            }}
            onClick={handleGoogleLogin}
            disabled={loading}
          >
            {loading ? (
              <span style={styles.btnInner}>
                <Spinner />
                <span>{t.login.connecting}</span>
              </span>
            ) : (
              <span style={styles.btnInner}>
                <GoogleIcon />
                <span>{t.login.continueGoogle}</span>
              </span>
            )}
          </button>

          <AnimatePresence>
            {error && (
              <motion.p
                style={styles.errorMsg}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Footer note */}
        <motion.p
          style={styles.footerNote}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.6 }}
        >
          {t.login.footerNote}
        </motion.p>

        {/* Legal */}
        <motion.p
          style={styles.legalNote}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.7 }}
        >
          By continuing you agree to our{" "}
          <a href="https://ultra.zenx.asia/privacy" target="_blank" rel="noopener noreferrer" style={styles.legalLink}>
            Privacy Policy
          </a>
          {" "}and{" "}
          <a href="https://ultra.zenx.asia/terms" target="_blank" rel="noopener noreferrer" style={styles.legalLink}>
            Terms of Service
          </a>
          .
        </motion.p>
      </div>

      {/* Bottom rule */}
      <motion.div
        style={styles.bottomBar}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8, delay: 0.7 }}
      >
        <span style={styles.bottomBarText}>ZenX Group · System over Emotion</span>
        <span style={styles.bottomBarText}>v1.0 · Phase D0</span>
      </motion.div>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z" fill="var(--z-brand-google-blue)"/>
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z" fill="var(--z-brand-google-green)"/>
      <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z" fill="var(--z-brand-google-yellow)"/>
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z" fill="var(--z-brand-google-red)"/>
    </svg>
  );
}

function Spinner() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ animation: "spin 0.8s linear infinite" }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <circle cx="8" cy="8" r="6" stroke="var(--z-accent)" strokeWidth="1.5" strokeDasharray="28" strokeDashoffset="10" strokeLinecap="round"/>
    </svg>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = {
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
    position: "absolute",
    inset: 0,
    backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E")`,
    backgroundSize: "200px",
    opacity: 0.6,
    pointerEvents: "none",
    zIndex: 0,
  },
  accentLine: {
    position: "absolute",
    left: "50%",
    top: 0,
    bottom: 0,
    width: "1px",
    background: "linear-gradient(to bottom, transparent, rgba(var(--z-accent-rgb), 0.08) 30%, rgba(var(--z-accent-rgb), 0.08) 70%, transparent)",
    zIndex: 0,
  },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    padding: "calc(var(--z-space-4) + var(--z-space-1)) var(--z-space-6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottom: "0.5px solid rgba(255,255,255,0.08)",
    zIndex: 10,
  },
  topBarLabel: {
    fontSize: 15,
    fontWeight: 600,
    letterSpacing: "0.18em",
    color: "var(--z-t1)",
    fontFamily: "var(--z-font-body)",
  },
  topBarSub: {
    fontSize: 14,
    letterSpacing: "0.12em",
    color: "var(--z-label)",
    fontFamily: "var(--z-font-body)",
  },
  center: {
    position: "relative",
    zIndex: 10,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "var(--z-space-6)",
    padding: "var(--z-space-0) var(--z-space-5)",
    maxWidth: 420,
    width: "100%",
  },
  logoWrap: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  headlineWrap: {
    textAlign: "center",
  },
  headline: {
    fontSize: "clamp(32px, 7vw, 52px)",
    fontFamily: "'Noto Serif Display', 'Georgia', serif",
    fontWeight: 400,
    color: "var(--z-t1)",
    lineHeight: 1.15,
    margin: 0,
    letterSpacing: "-0.02em",
  },
  headlineAccent: {
    color: "var(--z-accent)",
  },
  sub: {
    marginTop: "var(--z-space-35)",
    fontSize: 15,
    color: "var(--z-t2)",
    letterSpacing: "0.04em",
    lineHeight: 1.7,
    fontFamily: "var(--z-font-body)",
  },
  metricsRow: {
    display: "flex",
    gap: "var(--z-space-2)",
    width: "100%",
    justifyContent: "center",
  },
  metricChip: {
    flex: 1,
    background: "rgba(var(--z-accent-rgb), 0.04)",
    border: "0.5px solid rgba(var(--z-accent-rgb), 0.12)",
    borderRadius: "var(--z-radius-sm)",
    padding: "var(--z-space-25) var(--z-space-3)",
    display: "flex",
    flexDirection: "column",
    gap: "var(--z-space-1)",
    alignItems: "center",
  },
  metricLabel: {
    fontSize: 15,
    fontWeight: 600,
    color: "var(--z-accent)",
    letterSpacing: "0.12em",
    fontFamily: "var(--z-font-body)",
  },
  metricHint: {
    fontSize: 14,
    color: "var(--z-label)",
    letterSpacing: "0.06em",
    fontFamily: "var(--z-font-body)",
    textAlign: "center",
  },
  loginBtn: {
    width: "100%",
    padding: "var(--z-space-35) var(--z-space-5)",
    background: "transparent",
    border: "0.5px solid rgba(232,235,240,0.15)",
    borderRadius: "var(--z-radius-md)",
    color: "var(--z-t1)",
    fontSize: 14,
    letterSpacing: "0.04em",
    fontFamily: "var(--z-font-body)",
    transition: "border-color 0.2s, background 0.2s",
    outline: "none",
  },
  btnInner: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "var(--z-space-25)",
  },
  errorMsg: {
    marginTop: "var(--z-space-25)",
    fontSize: 15,
    color: "var(--z-red)",
    textAlign: "center",
    letterSpacing: "0.03em",
    fontFamily: "var(--z-font-body)",
  },
  footerNote: {
    fontSize: 14,
    color: "var(--z-border-muted)",
    letterSpacing: "0.08em",
    textAlign: "center",
    fontFamily: "var(--z-font-body)",
  },
  legalNote: {
    fontSize: 11,
    color: "var(--z-label)",
    letterSpacing: "0.04em",
    textAlign: "center",
    lineHeight: 1.6,
    fontFamily: "var(--z-font-body)",
    maxWidth: 320,
    margin: 0,
  },
  legalLink: {
    color: "var(--z-accent)",
    textDecoration: "underline",
    textUnderlineOffset: 3,
    opacity: 0.7,
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: "var(--z-space-4) var(--z-space-6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    borderTop: "0.5px solid rgba(255,255,255,0.07)",
    zIndex: 10,
  },
  bottomBarText: {
    fontSize: 14,
    color: "var(--z-label)",
    letterSpacing: "0.1em",
    fontFamily: "var(--z-font-body)",
  },
};
