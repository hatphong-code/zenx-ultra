import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "../firebase";
import { useLang } from "../lib/i18n";
import { getAthleteProfile, saveAthleteProfile } from "../lib/db/profileDb";
import { ensureUserDoc } from "../lib/db/userDb";
import { getRaces } from "../lib/db/userRaceDb";
import { getRecentWeeklySignals, aggregateWeekFromSessionSignals, getActivePlan, getWeeklySignalsRecent } from "../lib/db/trainingDb";
import { detectTrainingBlock } from "../lib/engines/blockEngine";
import BlockBadge from "../components/ui/BlockBadge";
import { computeAthleteFeatures } from "../lib/engines/athleteEngine";
import { computeWeeklyFeatures } from "../lib/engines/signalEngine";
import { buildHomeLoadInsight, buildHomeWeekSeries, selectHomeOverviewContext } from "../lib/engines/homeOverviewEngine";
import { buildHomeActions } from "../lib/engines/homeActionEngine";
import { matchPlanToActuals } from "../lib/engines/planEngine";
import { getSessionSignalsRecent } from "../lib/db/integrationDb";
import { aggregateAthleteQuals, QUAL_SYSTEMS, getQualBadges, UTMB_CAT_COLOR } from "../lib/engines/qualificationSystems.js";
import { toNum, getWeekId } from "../lib/utils";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import LangToggle    from "../components/ui/LangToggle";
import SectionLabel  from "../components/ui/SectionLabel";
import { MetricCard, SettingRow } from "../components/ui";
import TrainingPage  from "./TrainingPage";
import RacePage      from "./RacePage";
import GearPage      from "./GearPage";
import CoachPage from "./CoachPage";
import { localizePlanNote } from "../lib/i18n/planNotes";
import StravaConnect from "../components/StravaConnect";
import { theme } from "../lib/theme/tokens";
import { applyThemeVars } from "../lib/theme/applyThemeVars";
import { useTheme } from "../lib/theme/ThemeProvider";

// ── Icons ─────────────────────────────────────────────────────────────────────
const Ic = {
  Activity: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  Mountain: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3L2 21h20L14 3z"/></svg>,
  Target:   () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>,
  Brain:    () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/></svg>,
  Shoe:     () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 16l2-8h6l2 4h4l2-4h2l2 8H2z"/></svg>,
  User:     () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>,
  LogOut:   () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  Chevron:  () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6"/></svg>,
  Switch:   () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>,
  Edit:     () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
  // Action icons
  PenLine:  () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>,
  Flag:     () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>,
  MessageCircle: () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>,
  Shield:   () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
  Sun:      () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>,
  Moon:     () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>,
  Gauge:    () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>,
  Bolt:     () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>,
  Heart:    () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 14c1.5-1.5 3-3.3 3-5.5A4.5 4.5 0 0 0 12 6 4.5 4.5 0 0 0 2 8.5c0 2.2 1.5 4 3 5.5l7 7z"/></svg>,
  // Sync icon — used in header sync pill
  Sync:     () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>,
};

const CF_BASE = import.meta.env.VITE_CF_BASE ?? "https://asia-southeast1-zenx-ultra.cloudfunctions.net";

// Format relative time for sync pill ("just now", "5m ago", "2h ago")
function fmtSyncAge(ts, lang = "en") {
  if (!ts) return null;
  const d = ts instanceof Date ? ts : (ts.toDate ? ts.toDate() : new Date(ts));
  const m = Math.floor((Date.now() - d.getTime()) / 60000);
  if (m < 1) return lang === "vi" ? "vừa xong" : "just now";
  if (m < 60) return lang === "vi" ? `${m} phút trước` : `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return lang === "vi" ? `${h} giờ trước` : `${h}h ago`;
  return d.toLocaleDateString();
}

function formatDashboardDate(date = new Date(), lang = "en") {
  if (lang === "vi") {
    const weekdays = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    return `${weekdays[date.getDay()]}, ${day}/${month}`;
  }

  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month:   "short",
    day:     "numeric",
  });
}

function timestampToDate(value) {
  if (!value) return null;
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function raceDisplayName(race) {
  return race?._snapshot?.name ?? race?.name ?? race?.raceName ?? null;
}

function selectTargetRace(races = [], now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const candidates = races
    .filter(race => {
      const date = timestampToDate(race?.raceDate);
      return date && date >= today && ["target", "registered", "planned"].includes(race?.status ?? "target");
    })
    .sort((a, b) => timestampToDate(a.raceDate) - timestampToDate(b.raceDate));
  return candidates.find(race => race.status === "target")
    ?? candidates.find(race => race.status === "registered")
    ?? candidates[0]
    ?? null;
}

function buildHomeRacePlanContext({ activePlan, races, currentWeekId }) {
  const planningModule = activePlan?.planningModule ?? null;
  const macroPlan = planningModule?.macroPlan ?? activePlan?.macroPlan ?? null;
  const weeks = macroPlan?.weeks ?? planningModule?.roadmap ?? [];
  const macroWeek = activePlan?.macroWeek
    ?? planningModule?.currentMacroWeek
    ?? weeks.find(week => week?.weekId === currentWeekId)
    ?? null;
  const targetRace = planningModule?.targetRace ?? activePlan?.targetRace ?? selectTargetRace(races);
  const weekIndex = macroWeek?.macroWeek
    ?? (weeks.findIndex(week => week?.weekId === currentWeekId) >= 0
      ? weeks.findIndex(week => week?.weekId === currentWeekId) + 1
      : null);
  const totalWeeks = weeks.length || macroPlan?.horizon?.weeksToRace || null;
  return {
    targetRace,
    raceName: raceDisplayName(targetRace),
    macroWeek,
    weekIndex,
    totalWeeks,
    phase: macroWeek?.phase ?? macroWeek?.block ?? null,
  };
}

const NAV_ITEMS = [
  { id: "overview",  key: "home",     Icon: Ic.Activity },
  { id: "training",  key: "training", Icon: Ic.Mountain },
  { id: "coach",     key: "coach",    Icon: Ic.Brain    },
  { id: "race",      key: "race",     Icon: Ic.Target   },
  { id: "gear",      key: "gear",     Icon: Ic.Shoe     },
  { id: "profile",   key: "profile",  Icon: Ic.User     },
];

const THEME_KEY = "zenx-ultra-theme";

// Shell token reads come from the canonical light/dark theme pair. Child
// pages read the same values as CSS vars (set globally via applyThemeVars).
function themeTokens(mode) {
  const tk = theme(mode);
  return { ...tk, mode, navDim: mode === "light" ? "#A8946F" : "var(--z-dim)" };
}

function hexToRgba(hex, alpha) {
  const n = hex.replace("#", "");
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const HOME_SUMMARY_FALLBACK = {
  weekId: "2026-W20",
  totalDistance: 70,
  totalVertical: 2000,
  readiness: 64,
  longRunReady: 73,
  verticalStress: 67,
  avgSleep: 7,
  recoveryQuality: 7,
  acwr: 1.18,
};

// ── Provider Sync Pill ────────────────────────────────────────────────────────
// Shows provider logo in header with spinning green ring when syncing.
// Forward-compatible: add Garmin/COROS logo when those providers go live.

const PROVIDER_LOGO = {
  strava: {
    bg: "#FC4C02",
    svg: (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
        <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169"/>
      </svg>
    ),
  },
  garmin: {
    bg: "#005EB8",
    svg: <span style={{ fontSize: 10, fontWeight: 700, color: "#fff", lineHeight: 1 }}>G</span>,
  },
  coros: {
    bg: "#E8173A",
    svg: <span style={{ fontSize: 10, fontWeight: 700, color: "#fff", lineHeight: 1 }}>C</span>,
  },
};

function ProviderSyncPill({ syncStatus, onClick }) {
  const { t, lang } = useLang();
  if (!syncStatus) return null;
  const provider = syncStatus.provider ?? "strava";
  const logo     = PROVIDER_LOGO[provider] ?? PROVIDER_LOGO.strava;
  const isSyncing = syncStatus.status === "syncing";
  const isError   = syncStatus.status === "error";

  const pillColor  = isError   ? "var(--z-red)"
                   : isSyncing ? "var(--z-accent)"
                   : "var(--z-accent)";
  const pillBg     = isError   ? "rgba(var(--z-red-rgb), 0.08)"
                   : isSyncing ? "rgba(var(--z-accent-rgb), 0.06)"
                   : "rgba(var(--z-accent-rgb), 0.06)";
  const pillBorder = isError   ? "rgba(var(--z-red-rgb), 0.25)"
                   : isSyncing ? "rgba(var(--z-accent-rgb), 0.25)"
                   : "rgba(var(--z-accent-rgb), 0.18)";

  return (
    <div
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", gap: 6,
        padding: "4px 9px 4px 5px",
        borderRadius: 20,
        background: pillBg,
        border: `1px solid ${pillBorder}`,
        cursor: "pointer",
        userSelect: "none",
      }}
    >
      {/* Provider logo with optional spinning ring */}
      <div style={{ position: "relative", width: 18, height: 18, flexShrink: 0 }}>
        {/* Logo circle */}
        <div style={{
          width: 18, height: 18, borderRadius: "50%",
          background: logo.bg,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          {logo.svg}
        </div>
        {/* Spinning green ring — only when syncing */}
        {isSyncing && (
          <motion.div
            style={{
              position: "absolute", inset: -2,
              borderRadius: "50%",
              border: "2px solid transparent",
              borderTopColor: "var(--z-accent)",
              borderRightColor: "var(--z-accent)",
              pointerEvents: "none",
            }}
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
          />
        )}
        {/* Done pulse ring — brief flash after sync */}
        {syncStatus.status === "done" && (
          <motion.div
            style={{
              position: "absolute", inset: -2,
              borderRadius: "50%",
              border: "2px solid var(--z-accent)",
              pointerEvents: "none",
            }}
            initial={{ opacity: 1, scale: 1 }}
            animate={{ opacity: 0, scale: 1.4 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
        )}
      </div>

      {/* Text */}
      <span style={{ fontSize: 10, color: pillColor, fontFamily: "monospace", letterSpacing: "0.04em" }}>
        {isSyncing
          ? t.integrations?.syncing ?? "Syncing…"
          : isError
          ? t.integrations?.syncError ?? "Sync failed"
          : syncStatus.lastAt
          ? fmtSyncAge(syncStatus.lastAt, lang)
          : null}
      </span>
    </div>
  );
}

// ── Root Dashboard ─────────────────────────────────────────────────────────────
export default function Dashboard({ user, onSignOut }) {
  const { t, lang } = useLang();
  const [tab,          setTab]          = useState("overview");
  const [navigationIntent, setNavigationIntent] = useState(null);
  const [profile,      setProfile]      = useState(null);

  // On Strava OAuth return (?strava=...), open the Profile tab where the
  // integration card lives so the connect/disconnect result is visible.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("strava")) {
      setTab("profile");
    }
  }, []);
  const [ready,        setReady]        = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [userRole,     setUserRole]     = useState(null);
  const { mode: themeMode, toggle: toggleThemeMode } = useTheme();
  const menuRef      = useRef(null);
  const autoSyncedRef = useRef(false);
  const [syncStatus,  setSyncStatus]  = useState(null); // null | {status,lastAt,count}
  const z = themeTokens(themeMode);

  useEffect(() => {
    if (!user?.uid) return;
    (async () => {
      try {
        await ensureUserDoc(user.uid, user.email, user.displayName, user.photoURL);
        const p = await getAthleteProfile(user.uid);
        setProfile(p);
        // Fetch role — only used to show/hide Admin link
        const snap = await getDoc(doc(db, "users", user.uid));
        if (snap.exists()) setUserRole(snap.data().role ?? null);
      } catch (e) {
        console.error("Dashboard init error:", e);
      } finally {
        setReady(true);
      }
    })();
  }, [user?.uid]);

  // ── Auto-sync on app open ─────────────────────────────────────────────────
  // Trigger stravaSync CF automatically when:
  //   connected + syncEnabled + lastSyncAt > 15 min ago (or never synced)
  // Guard: runs once per session mount (autoSyncedRef)
  useEffect(() => {
    if (!user?.uid || autoSyncedRef.current) return;
    let cancelled = false;
    async function autoSync() {
      try {
        const snap = await getDoc(doc(db, "users", user.uid, "integrations", "strava"));
        if (!snap.exists() || cancelled) return;
        const data = snap.data();
        if (!data.connected || !data.syncEnabled) return;

        // Show last-sync status in header even if we skip syncing
        if (data.lastSyncAt) setSyncStatus({ status: "idle", lastAt: data.lastSyncAt, provider: "strava" });

        // Throttle: skip if synced within 15 minutes
        const lastAt = data.lastSyncAt?.toDate?.() ?? null;
        const minsAgo = lastAt ? (Date.now() - lastAt.getTime()) / 60000 : Infinity;
        if (minsAgo < 15) return;

        autoSyncedRef.current = true;
        setSyncStatus({ status: "syncing", lastAt: data.lastSyncAt, provider: "strava" });
        const idToken = await auth.currentUser.getIdToken();
        const res = await fetch(`${CF_BASE}/stravaSync`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        });
        const result = await res.json();
        if (!cancelled) {
          setSyncStatus({ status: result.ok ? "done" : "error", lastAt: new Date(), count: result.written ?? 0, provider: "strava" });
        }
      } catch (e) {
        console.warn("auto-sync", e);
      }
    }
    autoSync();
    return () => { cancelled = true; };
  }, [user?.uid]);

  // Close menu on outside click
  useEffect(() => {
    function handleClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowUserMenu(false);
      }
    }
    if (showUserMenu) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showUserMenu]);

  useEffect(() => {
    // ThemeProvider owns mode + persistence; mirror to :root so EVERY child
    // page gets the full --z-* (+ --z-*-rgb) set, incl amber/red/purple/indigo.
    applyThemeVars(themeMode, document.documentElement, "brand");
  }, [themeMode]);

  // toggleThemeMode is provided by useTheme() above (persists to localStorage).

  function goToTab(nextTab, intent = null) {
    const normalizedIntent = typeof intent === "string" ? { subTab: intent } : intent;
    setNavigationIntent(normalizedIntent ? { ...normalizedIntent, tab: nextTab, id: Date.now() } : null);
    setTab(nextTab);
  }

  async function handleSwitchAccount() {
    setShowUserMenu(false);
    try {
      await auth.signOut();
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await signInWithPopup(auth, provider);
      // onAuthStateChanged in App.jsx will handle user update
    } catch (e) {
      console.error("Switch account error:", e);
    }
  }

  const hasProfile = !!profile;
  const rootStyle = {
    ...S.root,
    background: z.bodyBg,
    color: z.t1,
    "--z-bg": z.bg,
    "--z-card": z.card,
    "--z-panel": z.panel,
    "--z-border": z.border,
    "--z-border-muted": z.borderMuted,
    "--z-t1": z.t1,
    "--z-t2": z.t2,
    "--z-label": z.label,
    "--z-muted": z.muted,
    "--z-dim": z.dim,
    "--z-accent": z.accent,
    "--z-nav-dim": z.navDim,
    "--z-body-bg": z.bodyBg,
  };

  return (
    <div style={rootStyle}>
      {/* Header */}
      <header style={{ ...S.header, background: hexToRgba(z.bg, 0.96), borderBottomColor: z.border }}>
        <div style={S.wordmarkRow}>
          <ZMark color={z.accent} />
          <div>
            <span style={{ ...S.brand, color: z.t1 }}>ZENX</span>
            <span style={{ ...S.brandSub, color: z.dim }}>ULTRA</span>
          </div>
        </div>
        <div style={S.headerRight}>
          {ready && !hasProfile && (
            <div style={S.warnDot} onClick={() => goToTab("profile")} title="Setup required"/>
          )}

          <ProviderSyncPill syncStatus={syncStatus} onClick={() => goToTab("profile")} />
          <button
            style={{ ...S.themeBtn, color: z.label, borderColor: z.border }}
            onClick={toggleThemeMode}
            title={themeMode === "dark" ? "Giao diện sáng" : "Giao diện tối"}
            aria-label={themeMode === "dark" ? "Chuyển giao diện sáng" : "Chuyển giao diện tối"}
          >
            {themeMode === "dark" ? <Ic.Sun /> : <Ic.Moon />}
          </button>
          <LangToggle />

          {/* Avatar + Account Menu */}
          <div ref={menuRef} style={{ position: "relative" }}>
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                style={{ ...S.avatar, borderColor: hexToRgba(z.accent, 0.2), cursor: "pointer" }}
                referrerPolicy="no-referrer"
                alt=""
                onClick={() => setShowUserMenu(v => !v)}
              />
            ) : (
              <button style={{ ...S.iconBtn, color: z.dim }} onClick={() => setShowUserMenu(v => !v)}>
                <Ic.User />
              </button>
            )}

            <AnimatePresence>
              {showUserMenu && (
                <motion.div
                  style={{ ...S.userMenu, background: z.mode === "light" ? "#FCF8F0" : "var(--z-bg)", borderColor: z.border }}
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ duration: 0.14 }}
                >
                  <p style={{ ...S.menuEmail, color: z.dim }}>{user?.email}</p>
                  <div style={{ ...S.menuDivider, background: z.border }}/>
                  <button style={S.menuItem} onClick={() => { setShowUserMenu(false); goToTab("profile"); }}>
                    <Ic.User /><span>{t.userMenu.profile}</span>
                  </button>
                  {userRole === "admin" && (
                    <button style={{ ...S.menuItem, color:"var(--z-purple)" }} onClick={() => { window.location.href = "/admin"; }}>
                      <Ic.Shield /><span>Admin</span>
                    </button>
                  )}
                  <button style={S.menuItem} onClick={handleSwitchAccount}>
                    <Ic.Switch /><span>{t.userMenu.switchAccount}</span>
                  </button>
                  <div style={{ ...S.menuDivider, background: z.border }}/>
                  <button style={{ ...S.menuItem, color: "var(--z-red)" }} onClick={() => { setShowUserMenu(false); onSignOut(); }}>
                    <Ic.LogOut /><span>{t.userMenu.signOut}</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* Pages */}
      <main style={S.main}>
        <AnimatePresence mode="wait">
          <motion.div key={tab}
            initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }} transition={{ duration: 0.16 }}
            style={{ minHeight: "100%" }}>
            {tab === "overview" && <OverviewPage user={user} profile={profile} ready={ready} goTo={goToTab}/>}
            {tab === "training" && (hasProfile ? <TrainingPage uid={user?.uid} initialTab={navigationIntent?.subTab} initialSessionDraft={navigationIntent?.sessionDraft} onCoachTrigger={() => goToTab("coach", { subTab:"plan" })}/> : <Gate label="Signal Engine" goTo={goToTab}/>)}
            {tab === "race"     && (hasProfile ? <RacePage     uid={user?.uid} initialTab={navigationIntent?.subTab} initialRaceId={navigationIntent?.raceId}/> : <Gate label="Race Intelligence" goTo={goToTab}/>)}
            {tab === "coach"    && (hasProfile ? <CoachPage    uid={user?.uid} initialTab={navigationIntent?.subTab ?? "week"} initialPrompt={navigationIntent?.initialPrompt}/> : <Gate label="AI Coach" goTo={goToTab}/>)}
            {tab === "gear"     && (hasProfile ? <GearPage     uid={user?.uid} athleteProfile={profile}/> : <Gate label="Gear Engine" goTo={goToTab}/>)}
            {tab === "profile"  && (
              <>
                {ready ? (
                  <ProfilePage
                    uid={user?.uid}
                    user={user}
                    existing={profile}
                    onSaved={p => { setProfile(p); setTab("overview"); }}
                  />
                ) : (
                  <SplashPanel />
                )}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Nav */}
      <nav style={{ ...S.nav, background: hexToRgba(z.bg, 0.97), borderTopColor: z.border }}>
        {NAV_ITEMS.map(({ id, key, Icon }) => {
          const active = tab === id;
          const dim    = !hasProfile && id !== "overview" && id !== "profile";
          const col    = active ? "var(--z-accent)" : dim ? z.navDim : z.muted;
          return (
            <button key={id} style={S.navBtn} onClick={() => goToTab(id)}>
              {active && <span style={{ ...S.navMarker, background: "var(--z-accent)" }} />}
              <span style={{ color: col }}><Icon /></span>
              <span style={{ ...S.navLabel, ...(lang === "vi" ? S.navLabelVi : null), color: col }}>{t.nav[key]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

// ── Score card status helpers ─────────────────────────────────────────────────
function scoreStatus(val, invert = false, t = null) {
  const bands = t?.common?.scoreBands ?? {};
  const high = invert ? val <= 30 : val >= 75;
  const mid  = invert ? val <= 55 : val >= 45;
  if (high) return { label: bands.optimal ?? "OPTIMAL", col: "var(--z-accent)" };
  if (mid)  return { label: bands.watch ?? "WATCH", col: "var(--z-amber)" };
  return { label: bands.critical ?? "CRITICAL", col: "var(--z-red)" };
}

function InfoSectionLabel({ children, hint }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10, marginTop:4, marginBottom:10, position:"relative" }}>
      <SectionLabel style={{ margin:0 }}>{children}</SectionLabel>
      {hint && (
        <button
          type="button"
          aria-label={hint}
          aria-expanded={open}
          onClick={() => setOpen(v => !v)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          style={{
            width:18, height:18, borderRadius:"50%", display:"inline-flex", alignItems:"center", justifyContent:"center",
            border:"1px solid var(--z-border-muted)", color:open ? "var(--z-accent)" : "var(--z-muted)", fontSize:11,
            fontFamily:"var(--z-font-mono)", cursor:"pointer", flexShrink:0, background:"transparent", padding:0,
          }}
        >
          i
        </button>
      )}
      {hint && open && (
        <div
          role="status"
          style={{
            position:"absolute", right:0, top:"calc(100% + 6px)", zIndex:20,
            width:"min(280px, calc(100vw - 48px))", padding:"10px 12px",
            borderRadius:10, border:"1px solid var(--z-border-muted)",
            background:"var(--z-panel)", color:"var(--z-muted)",
            boxShadow:"0 12px 28px rgba(0,0,0,0.25)", fontSize:12,
            lineHeight:1.55, fontFamily:"var(--z-font-mono)", letterSpacing:"0.01em",
          }}
        >
          {hint}
        </div>
      )}
    </div>
  );
}

// ── Overview ──────────────────────────────────────────────────────────────────
function TrainingPlanBadge({ context, t }) {
  const label = t.overview.racePlanBadge({
    raceName: context?.raceName,
    currentWeekIndex: context?.weekIndex,
    totalWeeks: context?.totalWeeks,
  });

  return (
    <div style={P.trainingPlanBadge}>
      <span style={P.trainingPlanDot} />
      <span style={P.trainingPlanBadgeText}>{label}</span>
    </div>
  );
}

function OverviewPage({ user, profile, ready, goTo }) {
  const { t, lang }  = useLang();
  const f      = profile?._features;
  const name   = user?.displayName?.split(" ")[0] ?? "Athlete";
  const h      = new Date().getHours();
  const hi     = h < 12 ? t.overview.goodMorning : h < 18 ? t.overview.goodAfternoon : t.overview.goodEvening;
  const readiness = f
    ? Math.max(0, Math.min(100, Math.round((f.adaptationCapacityScore * 0.35) + (f.fatigueTolerance * 0.25) + ((100 - f.injuryRiskSensitivity) * 0.25) + (Math.round(f.experienceWeightFactor * 100) * 0.15))))
    : null;
  const readinessBand = readiness == null
    ? null
    : readiness >= 70 ? { label: t.overview.readyBand, color: "var(--z-accent)" }
    : readiness >= 45 ? { label: t.overview.watchBand, color: "var(--z-yellow)" }
    : { label: t.overview.atRiskBand, color: "var(--z-red)" };
  const [lastWeek,    setLastWeek]    = useState(null);
  const [recentWeeks, setRecentWeeks] = useState([]);
  const [liveWeekAgg, setLiveWeekAgg] = useState(null);
  const [todayPlanItems, setTodayPlanItems] = useState([]);
  const [homeAdherence, setHomeAdherence] = useState(null);
  const [upcomingRaces, setUpcomingRaces] = useState([]);
  const [activePlan, setActivePlan] = useState(null);
  const [actionsReady, setActionsReady] = useState(false);
  const [hasActivePlan, setHasActivePlan] = useState(false);
  const [planStatusReady, setPlanStatusReady] = useState(false);
  const [blockResult,  setBlockResult]  = useState(null); // Training Block Engine output

  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    if (!user?.uid || !profile) return;
    setHasActivePlan(false);
    setPlanStatusReady(false);
    setTodayPlanItems([]);
    setHomeAdherence(null);
    setUpcomingRaces([]);
    setActivePlan(null);
    setActionsReady(false);
    getRecentWeeklySignals(user.uid, 12)
      .then(rows => {
        setRecentWeeks(rows);
        if (rows.length) setLastWeek(rows[0]);
      })
      .catch(() => {});
    // Live aggregate for current week — always up-to-date regardless of saved signal
    aggregateWeekFromSessionSignals(user.uid, getWeekId())
      .then(agg => { if (agg) setLiveWeekAgg(agg); })
      .catch(() => {});
    // Today's executable plan + actual matching, and the nearest race context.
    Promise.all([
      getActivePlan(user.uid).catch(() => null),
      getSessionSignalsRecent(db, user.uid, 14).catch(() => []),
      getRaces(user.uid).catch(() => []),
    ])
      .then(([plan, sessionSignals, races]) => {
        setUpcomingRaces(races);
        setActivePlan(plan);
        if (!plan?.planItems?.length || (plan.weekId ?? null) !== getWeekId()) return;
        setHasActivePlan(true);
        const adherence = matchPlanToActuals(plan.planItems, plan.weekId, sessionSignals);
        const JS_TO_KEY = ["sun","mon","tue","wed","thu","fri","sat"];
        const todayKey = JS_TO_KEY[new Date().getDay()];
        setHomeAdherence(adherence);
        setTodayPlanItems(adherence.dayResults.filter(item => item.day === todayKey && item.type !== "rest"));
      })
      .finally(() => {
        setPlanStatusReady(true);
        setActionsReady(true);
      });
    // Training Block Engine
    getWeeklySignalsRecent(user.uid, 4)
      .then(weeks => {
        const completedWeeks = weeks.filter(week => week?.weekId && week.weekId < getWeekId());
        const blockWeeks = completedWeeks.length >= 2 ? completedWeeks : weeks;
        if (blockWeeks.length >= 1) setBlockResult(detectTrainingBlock(blockWeeks, null));
      })
      .catch(() => {});
  }, [user?.uid, profile]);

  // Show new-week plan prompt whenever current week has no active plan.
  useEffect(() => {
    if (!planStatusReady || hasActivePlan) {
      setShowBanner(false);
      return;
    }
    if (profile && lastWeek) setShowBanner(true);
  }, [planStatusReady, profile, lastWeek, hasActivePlan]);

  // For current week: overlay live activity metrics on top of saved signal.
  // Saved signal may be stale (snapshot from last "Save" click).
  // Live agg always reflects latest Strava-synced sessions.
  const currentWeekId   = getWeekId();
  const savedCurrentWeek = recentWeeks.find(week => week.weekId === currentWeekId) ?? null;
  const effectiveWeek   = (() => {
    if (!liveWeekAgg) return savedCurrentWeek ?? lastWeek;
    // Merge: live activity metrics + saved context (sleep/stress) → recompute features
    const merged = {
      ...(savedCurrentWeek ?? {}),
      ...liveWeekAgg,
      weekId: currentWeekId,
      // Preserve user-set context from saved signal
      avgSleepHours: savedCurrentWeek?.avgSleepHours ?? 7,
      avgStressLevel: savedCurrentWeek?.avgStressLevel ?? 5,
      recoveryIssueDays: savedCurrentWeek?.recoveryIssueDays ?? 0,
    };
    const freshFeatures = computeWeeklyFeatures(merged);
    return { ...merged, _features: freshFeatures };
  })();

  const weekSummary = effectiveWeek ? {
    weekId:         effectiveWeek.weekId,
    totalDistance:  effectiveWeek.totalDistance  ?? HOME_SUMMARY_FALLBACK.totalDistance,
    totalVertical:  effectiveWeek.totalVertical  ?? HOME_SUMMARY_FALLBACK.totalVertical,
    readiness:      effectiveWeek._features?.overallWeeklyReadiness ?? HOME_SUMMARY_FALLBACK.readiness,
    longRunReady:   effectiveWeek._features?.longRunReadinessScore ?? HOME_SUMMARY_FALLBACK.longRunReady,
    verticalStress: effectiveWeek._features?.verticalStressIndex ?? HOME_SUMMARY_FALLBACK.verticalStress,
    avgSleep:       effectiveWeek.avgSleepHours ?? profile?.sleepBaseline?.avgHours ?? HOME_SUMMARY_FALLBACK.avgSleep,
    recoveryQuality:effectiveWeek.recoveryQuality ?? profile?.sleepBaseline?.recoveryQuality ?? HOME_SUMMARY_FALLBACK.recoveryQuality,
    acwr:           effectiveWeek._features?.acuteChronicRatio ?? effectiveWeek.acwr ?? HOME_SUMMARY_FALLBACK.acwr,
  } : HOME_SUMMARY_FALLBACK;
  const overviewWeeks = effectiveWeek
    ? [effectiveWeek, ...recentWeeks.filter(week => week.weekId !== effectiveWeek.weekId)]
    : recentWeeks;
  const homeContext = selectHomeOverviewContext(overviewWeeks, currentWeekId);
  const focusWeek = homeContext.completedWeek ?? effectiveWeek;
  const homeReadiness = homeContext.homeReadiness;
  const homeReadinessBand = homeReadiness >= 70
    ? { label: t.overview.readyBand, color: "var(--z-accent)" }
    : homeReadiness >= 55
      ? { label: t.overview.watchBand, color: "var(--z-amber)" }
      : homeReadiness >= 35
        ? { label: t.overview.loadManageBand, color: "var(--z-amber)" }
        : { label: t.overview.atRiskBand, color: "var(--z-red)" };
  const weekSeries = buildHomeWeekSeries(overviewWeeks, currentWeekId, 12);
  const loadInsight = buildHomeLoadInsight(weekSeries, currentWeekId);
  const contextualActions = buildHomeActions({
    adherence: homeAdherence,
    races: upcomingRaces,
    currentWeekId,
    completedWeeks: recentWeeks,
    homeReadiness,
  });
  const racePlanContext = buildHomeRacePlanContext({ activePlan, races: upcomingRaces, currentWeekId });
  const hasRacePlanContext = Boolean(racePlanContext.raceName || racePlanContext.weekIndex);
  const isRecoveryBlock = String(blockResult?.currentBlock ?? "").toLowerCase() === "recovery";
  const focusDirective = hasRacePlanContext
    ? t.overview.focusRacePlan
    : isRecoveryBlock
      ? t.overview.focusRecovery
      : homeReadiness >= 70
      ? t.overview.focusProgress
      : homeReadiness >= 35
        ? t.overview.focusDeload
        : t.overview.focusRecovery;
  const focusReason = hasRacePlanContext
    ? t.overview.focusReasonRacePlan({
        raceName: racePlanContext.raceName,
        currentWeekId,
        currentWeekIndex: racePlanContext.weekIndex,
        totalWeeks: racePlanContext.totalWeeks,
        completedWeekId: focusWeek?.weekId ?? "—",
        completedKm: Number(focusWeek?.totalDistance ?? 0).toLocaleString(),
        completedVert: Number(focusWeek?.totalVertical ?? 0).toLocaleString(),
        readiness: homeReadiness,
        phase: racePlanContext.phase,
      })
    : (isRecoveryBlock ? t.overview.focusReasonRecovery : t.overview.focusReason)(
        Math.round(f?.fatigueTolerance ?? 69),
        homeReadiness,
        Number(focusWeek?.totalDistance ?? 0).toLocaleString(),
        Number(focusWeek?.totalVertical ?? 0).toLocaleString(),
        focusWeek?.weekId ?? "—",
      );
  const focusContextLabel = hasRacePlanContext
    ? t.overview.racePlanContext({
        raceName: racePlanContext.raceName,
        currentWeekId,
        currentWeekIndex: racePlanContext.weekIndex,
        totalWeeks: racePlanContext.totalWeeks,
      })
    : t.overview.weeklyReadiness;
  const dashboardDateLabel = formatDashboardDate(new Date(), lang);
  const actionCopy = action => t.overview.contextActions[action.kind](action);
  const openContextAction = action => {
    if (action.kind === "support_log") {
      const activityType = action.planType === "crosstrain" ? "cross_train" : "strength";
      const strengthFocus = activityType === "strength" && action.focus === "core_stability" ? ["core"] : [];
      goTo("training", {
        subTab: "session",
        sessionDraft: {
          date: action.date,
          activityType,
          duration: action.durationMin ? String(action.durationMin) : "",
          strengthFocus,
        },
      });
      return;
    }
    if (action.kind === "race_rsi" || action.kind === "race_prediction") {
      goTo("race", { subTab: action.kind === "race_rsi" ? "rsi" : "predict", raceId: action.raceId });
      return;
    }
    const copy = actionCopy(action);
    goTo("coach", { subTab: "chat", initialPrompt: copy.prompt });
  };

  return (
    <div style={P.page}>
      {/* Greeting */}
      <div style={P.greetRow}>
        <div>
          <p style={P.greetSub}>{hi}</p>
          <h1 style={P.greetName}>{name}</h1>
          {!profile && <p style={P.greetMeta}>{t.common.setup}</p>}
          {hasRacePlanContext ? (
            <motion.div style={{ marginTop: 10 }} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
              <TrainingPlanBadge context={racePlanContext} t={t} />
            </motion.div>
          ) : blockResult && (
            <motion.div style={{ marginTop: 10 }} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
              <BlockBadge blockResult={blockResult} t={t} />
            </motion.div>
          )}
        </div>
        <div style={P.dateStack}>
          <div style={P.dateText}>{dashboardDateLabel}</div>
          <div style={P.dateWeek}>{t.overview.weekLabel(currentWeekId)}</div>
        </div>
      </div>

      {/* Setup CTA */}
      {ready && !profile && (
        <motion.div style={P.setupCard} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div style={P.setupTop}>
            <span style={P.pulse}/>
            <span style={P.setupLabel}>{t.overview.intelligenceOffline}</span>
          </div>
          <p style={P.setupDesc}>{t.overview.setupDesc}</p>
          <button style={P.setupBtn} onClick={() => goTo("profile")}>
            <span>{t.overview.setupBtn}</span><Ic.Chevron />
          </button>
        </motion.div>
      )}

      {/* Monday banner — new week plan prompt */}
      <AnimatePresence>
        {showBanner && (
          <motion.div
            style={P.mondayBanner}
            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
          >
            <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:8 }}>
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:5 }}>
                  <span style={{ width:5, height:5, borderRadius:"50%", background:"var(--z-purple)", display:"inline-block" }}/>
                  <span style={{ fontSize:11, letterSpacing:"0.14em", color:"var(--z-purple)", fontFamily:"monospace", fontWeight:700 }}>
                    {t.mondayBanner.title}
                  </span>
                </div>
                <p style={{ fontSize:12, color:"var(--z-muted)", fontFamily:"monospace", lineHeight:1.6, margin:0, marginBottom:10 }}>
                  {t.mondayBanner.desc}
                </p>
                <button
                  style={{ padding:"8px 12px", background:"rgba(var(--z-purple-rgb), 0.1)", border:"1px solid rgba(var(--z-purple-rgb), 0.25)", borderRadius:6, color:"var(--z-purple)", fontSize:12, letterSpacing:"0.08em", fontFamily:"monospace", fontWeight:700, cursor:"pointer" }}
                  onClick={() => goTo("coach", "week")}
                >
                  {t.mondayBanner.cta}
                </button>
              </div>
              <button
                style={{ background:"none", border:"none", color:"var(--z-dim)", cursor:"pointer", fontSize:16, padding:0, lineHeight:1, flexShrink:0 }}
                onClick={() => setShowBanner(false)}
              >✕</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Score cards */}
      {f && (
        <>
          <motion.section style={P.focusCard} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <span style={P.focusAccentLine} />
            <p style={P.focusKicker}>{t.overview.todayFocus}</p>
            <div style={P.focusTop}>
              <ReadinessGauge value={homeReadiness} band={homeReadinessBand} />
              <div style={P.focusText}>
                <p style={P.focusSub}>{focusContextLabel}</p>
                <h2 style={P.focusTitle}>
                  {focusDirective}
                </h2>
                <p style={P.focusCopy}>{focusReason}</p>
              </div>
            </div>
            <div style={P.signalStrip}>
              <SignalMini icon={<Ic.Mountain />} label={t.overview.longRunReady} value={Math.round(homeContext.longRunReadiness)} color="var(--z-accent)" hint={t.overview.hintLongRunReady} hintAlign="left" />
              <SignalMini icon={<Ic.Bolt />} label={t.overview.verticalStress} value={Math.round(homeContext.verticalStress)} color="var(--z-amber)" hint={t.overview.hintVerticalStress} hintAlign="left" />
              <SignalMini icon={<Ic.Moon />} label={t.overview.avgSleep} value={homeContext.avgSleepHours} unit="h" color="var(--z-indigo)" hint={t.overview.hintAvgSleep} hintAlign="right" />
              <SignalMini icon={<Ic.Heart />} label={t.overview.recoveryIssues} value={homeContext.recoveryIssueDays} color="var(--z-purple)" hint={t.overview.hintRecoveryIssues} hintAlign="right" />
            </div>
          </motion.section>



          {todayPlanItems.length > 0 && (
            <TodayPlanSection
              items={todayPlanItems}
              supportActions={contextualActions.supportActions}
              t={t}
              lang={lang}
              onAction={openContextAction}
            />
          )}

          <InfoSectionLabel hint={t.overview.engineScoresHint}>{t.profile.engineScores}</InfoSectionLabel>
          <div style={P.scoreGrid}>
            <SCard
              label={t.profile.adaptation}
              val={f.adaptationCapacityScore}
              col="var(--z-accent)"
              status={scoreStatus(f.adaptationCapacityScore, false, t)}
              hint={t.overview.hintAdaptation}
            />
            <SCard
              label={t.profile.fatigueTol}
              val={f.fatigueTolerance}
              col="var(--z-indigo)"
              status={scoreStatus(f.fatigueTolerance, false, t)}
              hint={t.overview.hintFatigue}
            />
            <SCard
              label={t.profile.expFactor}
              val={Math.round(f.experienceWeightFactor * 100)}
              col="var(--z-purple)"
              status={scoreStatus(Math.round(f.experienceWeightFactor * 100), false, t)}
              hint={t.overview.hintExp}
            />
            <SCard
              label={t.profile.injRisk}
              val={f.injuryRiskSensitivity}
              col={f.injuryRiskSensitivity > 50 ? "var(--z-red)" : "var(--z-amber)"}
              status={scoreStatus(f.injuryRiskSensitivity, true, t)}
              hint={t.overview.hintInjury}
            />
          </div>

          <section style={P.loadSection}>
            <SectionLabel>{(t.overview.trainingLoad8 || "TRAINING LOAD · 8 WEEKS").replace(/\b8\b/, "12")}</SectionLabel>
            <motion.div
              style={P.loadCard}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
            >
              <div style={P.loadLegend}>
                <Legend color="var(--z-accent)" label={t.overview.weeklyKm} bar />
                <Legend color="var(--z-indigo)" label={t.overview.readinessLine} />
              </div>
              <ZLoadChart weeks={weekSeries} />
              <div style={P.weekStats}>
                <WeekStat value={Number(weekSummary.totalDistance).toLocaleString()} unit="km" label={t.overview.kmThisWeek} />
                <WeekStatDivider />
                <WeekStat value={Number(weekSummary.totalVertical).toLocaleString()} unit="m+" label={t.overview.vertThisWeek} />
                <WeekStatDivider />
                <WeekStat
                  value={Number(weekSummary.acwr).toFixed(2)}
                  unit=""
                  label={t.overview.acwr}
                  valueCol={Number(weekSummary.acwr) > 1.3 ? "var(--z-amber)" : "var(--z-accent)"}
                />
              </div>
              <p style={P.loadNote}>{t.overview.loadInsight(loadInsight)}</p>
            </motion.div>
          </section>

          {actionsReady && contextualActions.nextActions.length > 0 && (
            <>
              <SectionLabel>{t.overview.nextActions}</SectionLabel>
              <div style={P.actionList}>
                {contextualActions.nextActions.map(action => {
                  const copy = actionCopy(action);
                  const isRace = action.kind.startsWith("race_");
                  const accentCol = isRace ? "var(--z-indigo)" : "var(--z-purple)";
                  const ActionIcon = isRace ? Ic.Flag : Ic.MessageCircle;
                  return (
                    <motion.button key={`${action.kind}-${action.raceId ?? currentWeekId}`} style={P.actionBtn} onClick={() => openContextAction(action)} whileTap={{ scale: 0.98 }}>
                      <div style={P.actionLeft}>
                        <div style={{ ...P.actionIconWrap, background: `color-mix(in srgb, ${accentCol} 7%, transparent)`, color: accentCol }}>
                          <ActionIcon />
                        </div>
                        <div>
                          <span style={P.actionLabel}>{copy.label}</span>
                          <span style={P.actionHint}>{copy.hint}</span>
                        </div>
                      </div>
                      <Ic.Chevron/>
                    </motion.button>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      <p style={P.motto}>{t.overview.motto}</p>
    </div>
  );
}

function TodayPlanSection({ items, supportActions, t, lang, onAction }) {
  const TYPE_COL = {
    easy:"#4A8E7B", long:"var(--z-accent)", tempo:"var(--z-amber)",
    interval:"var(--z-purple)", strength:"var(--z-muted)", crosstrain:"#5E7FA8",
  };
  const supportByWorkout = new Map(supportActions.map(action => [action.workoutId, action]));

  return (
    <motion.section style={P.card} initial={{ opacity:0, y:6 }} animate={{ opacity:1, y:0 }}>
      <p style={{ ...P.focusKicker, marginBottom:10 }}>{t.overview.todayActivity}</p>
      {items.map((item, index) => {
        const col = TYPE_COL[item.type] ?? "var(--z-dim)";
        const typeLabel = t.coach?.planTypes?.[item.type] ?? item.type;
        const supportAction = supportByWorkout.get(item.workoutId ?? `${item.day}-${item.type}`);
        const statusMeta = getTodayPlanStatusMeta(item, lang);
        return (
          <div key={item.workoutId ?? `${item.day}-${item.type}-${index}`} style={{ paddingTop:index ? 12 : 0, marginTop:index ? 12 : 0, borderTop:index ? "1px solid var(--z-border-muted)" : "none" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
              <span style={{ fontSize:11, color:col, fontFamily:"var(--z-font-mono)", letterSpacing:"0.08em", background:`color-mix(in srgb, ${col} 9%, transparent)`, border:`1px solid color-mix(in srgb, ${col} 25%, transparent)`, borderRadius:4, padding:"2px 8px" }}>
                {typeLabel.toUpperCase()}
              </span>
              {statusMeta && (
                <span style={{ ...P.todayPlanStatus, color:statusMeta.color, borderColor:`color-mix(in srgb, ${statusMeta.color} 24%, transparent)`, background:`color-mix(in srgb, ${statusMeta.color} 7%, transparent)` }}>
                  {statusMeta.label}
                </span>
              )}
            </div>
            <div style={{ display:"flex", gap:16, flexWrap:"wrap" }}>
              {item.targetKm > 0 && <PlanMetric value={item.targetKm} unit="km" />}
              {item.targetDurationMin > 0 && <PlanMetric value={item.targetDurationMin} unit={t.training.minuteShort} />}
              {item.targetVertM > 0 && <PlanMetric value={`+${item.targetVertM}`} unit="m D+" />}
            </div>
            {item.note && <p style={{ fontSize:12, color:"var(--z-muted)", fontFamily:"var(--z-font-mono)", lineHeight:1.65, margin:"8px 0 0" }}>{localizePlanNote(item.note, lang)}</p>}
            {supportAction && (
              <button type="button" style={P.supportAction} onClick={() => onAction(supportAction)}>
                <span>{t.overview.logSupport(typeLabel, supportAction.durationMin)}</span><Ic.Chevron />
              </button>
            )}
          </div>
        );
      })}
    </motion.section>
  );
}

function getTodayPlanStatusMeta(item, lang = "en") {
  const isVi = lang === "vi";
  const status = item?.status ?? "";
  const actualLabel = getActualPlanLabel(item, isVi);
  const suffix = actualLabel ? ` · ${actualLabel}` : "";
  if (status === "today") return { label: isVi ? "HÔM NAY" : "TODAY", color:"var(--z-accent)" };
  if (status === "done" || status === "completed_as_planned") return { label:`${isVi ? "HOÀN TẤT" : "DONE"}${suffix}`, color:"var(--z-accent)" };
  if (status === "over" || status === "over_completed") return { label:`${isVi ? "VƯỢT" : "OVER"}${suffix}`, color:"var(--z-amber)" };
  if (status === "short") return { label:`${isVi ? "THIẾU" : "SHORT"}${suffix}`, color:"var(--z-yellow)" };
  if (status === "missed") return { label:isVi ? "BỎ LỠ" : "MISSED", color:"var(--z-red)" };
  return null;
}

function getActualPlanLabel(item, isVi) {
  const actualKm = Number(item?.actualKm ?? 0);
  if (actualKm > 0) return `${Number(actualKm.toFixed(1)).toLocaleString(isVi ? "vi-VN" : "en-US")}km`;
  const actualDurationMin = Number(item?.actualDurationMin ?? 0)
    || Math.round(Number(item?.actuals?.[0]?.durationSec ?? item?.actuals?.[0]?.movingTimeSec ?? 0) / 60);
  if (actualDurationMin > 0) return `${actualDurationMin}${isVi ? "p" : "min"}`;
  return "";
}

function PlanMetric({ value, unit }) {
  return <div><span style={{ fontSize:22, fontFamily:"var(--z-font-serif)", color:"var(--z-t1)" }}>{value}</span><span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"var(--z-font-mono)", marginLeft:3 }}>{unit}</span></div>;
}

function WeekStat({ value, unit, label, valueCol }) {
  return (
    <div style={P.weekStat}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 2 }}>
        <span style={{ ...P.weekStatVal, color: valueCol ?? "var(--z-t1)" }}>{value}</span>
        <span style={P.weekStatUnit}>{unit}</span>
      </div>
      <span style={P.weekStatLabel}>{label}</span>
    </div>
  );
}
function WeekStatDivider() {
  return <div style={{ width: 1, height: 32, background: "var(--z-border-muted)", flexShrink: 0 }} />;
}

function SCard({ label, val, col, status, hint }) {
  return (
    <div style={P.sCard}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 2 }}>
        <span style={{ ...P.sVal, color: col }}>{val}</span>
        <span style={{ ...P.sStatus, color: status.col, borderColor: `color-mix(in srgb, ${status.col} 19%, transparent)`, background: `color-mix(in srgb, ${status.col} 5%, transparent)` }}>
          {status.label}
        </span>
      </div>
      <span style={P.sLabel}>{label}</span>
      {hint && <span style={P.sHint}>{hint}</span>}
      <div style={{ ...P.sTrack, marginTop: 8 }}>
        <motion.div style={{ ...P.sFill, background: col }}
          initial={{ width: 0 }} animate={{ width: `${Math.min(val, 100)}%` }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}/>
      </div>
    </div>
  );
}

// ── Gate ──────────────────────────────────────────────────────────────────────
function Gate({ label, goTo }) {
  const { t } = useLang();
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:"55vh", gap:16, padding:"0 32px" }}>
      <p style={{ fontSize:13, color:"var(--z-dim)", letterSpacing:"0.16em", fontFamily:"monospace" }}>{t.overview.engineLocked}</p>
      <p style={{ fontSize:20, color:"var(--z-dim)", fontFamily:"var(--z-font-serif)", textAlign:"center" }}>{label}</p>
      <p style={{ fontSize:13, color:"var(--z-dim)", fontFamily:"monospace", textAlign:"center" }}>{t.overview.requiresProfile}</p>
      <button style={gateBtn} onClick={() => goTo("profile")}>
        <span>{t.overview.setupBtn}</span><Ic.Chevron/>
      </button>
    </div>
  );
}
function SplashPanel() {
  return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", minHeight:"45vh" }}>
      <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.16em" }}>
        LOADING PROFILE
      </span>
    </div>
  );
}
const gateBtn = {
  display:"flex", alignItems:"center", justifyContent:"space-between",
  padding:"11px 16px", background:"rgba(var(--z-accent-rgb), 0.06)",
  border:"1px solid rgba(var(--z-accent-rgb), 0.2)", borderRadius:8,
  color:"var(--z-accent)", fontSize:13, letterSpacing:"0.08em",
  cursor:"pointer", fontFamily:"monospace", fontWeight:600,
  width:"100%", maxWidth:280,
};

// ── Race Qualifications Panel ─────────────────────────────────────────────────
/**
 * Athlete's qualification overview across all completed races.
 * Shows: UTMB Running Stones total, ITRA max points, WTM finishes, TOR points, ATM points.
 * Analogous to the UTMB "My Achievements" page — runner sees journey + vision.
 *
 * Part C of D3-S2 scope.
 */
function RaceQualificationsPanel({ uid, t }) {
  const [quals,   setQuals]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) return;
    getRaces(uid)
      .then(races => {
        const agg = aggregateAthleteQuals(races);
        setQuals(agg);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [uid]);

  if (loading) return (
    <div style={{ textAlign:"center", padding:"16px 0",
      fontSize:11, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.1em" }}>
      ...
    </div>
  );

  if (!quals || quals.completedRaceCount === 0) return (
    <div style={{ background:"rgba(var(--z-bg-rgb), 0.15)", border:"1px dashed var(--z-border-muted)",
      borderRadius:8, padding:"14px", marginBottom:16, textAlign:"center" }}>
      <div style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"monospace",
        letterSpacing:"0.07em", marginBottom:4 }}>
        {t.profile.noQuals ?? "No qualification data yet"}
      </div>
      <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace", letterSpacing:"0.05em" }}>
        {t.profile.qualsHint ?? "Complete races linked to registry to track qualifications"}
      </div>
    </div>
  );

  // Build display cards for systems with data
  const cards = [];

  if (quals.utmb.stonesTotal > 0) {
    cards.push({
      system: "UTMB",
      icon:   "◈",
      color:  "#00AEEF",
      main:   quals.utmb.stonesTotal,
      unit:   "Running Stones",
      sub:    `${quals.utmb.races.length} race${quals.utmb.races.length > 1 ? "s" : ""}`,
      races:  quals.utmb.races.map(r => ({
        label: r.name,
        detail: `${r.category ?? ""} ◈${r.stones}`,
        year:  r.year,
        color: UTMB_CAT_COLOR[r.category] ?? "#00AEEF",
      })),
    });
  }

  if (quals.itra.pointsMax > 0) {
    cards.push({
      system: "ITRA",
      icon:   "★",
      color:  "#E94B35",
      main:   quals.itra.pointsMax,
      unit:   "ITRA Points (best)",
      sub:    `${quals.itra.races.length} qualified race${quals.itra.races.length > 1 ? "s" : ""}`,
      races:  quals.itra.races.map(r => ({
        label:  r.name,
        detail: `${r.points}pts ${r.rating ? `★${r.rating}` : ""}`,
        year:   r.year,
        color:  "#E94B35",
      })),
    });
  }

  if (quals.atm.pointsTotal > 0) {
    cards.push({
      system: "ATM",
      icon:   "▲",
      color:  "var(--z-amber)",
      main:   quals.atm.pointsTotal,
      unit:   "Asia Trail Master pts",
      sub:    `${quals.atm.races.length} race${quals.atm.races.length > 1 ? "s" : ""}`,
      races:  quals.atm.races.map(r => ({
        label:  r.name,
        detail: `${r.points}pts${r.tier ? ` · ${r.tier}` : ""}`,
        year:   r.year,
        color:  "var(--z-amber)",
      })),
    });
  }

  if (quals.tor.pointsTotal > 0) {
    cards.push({
      system: "TOR",
      icon:   "◉",
      color:  "var(--z-purple)",
      main:   quals.tor.pointsTotal,
      unit:   "Tor des Géants pts",
      sub:    `${quals.tor.races.length} qualifier${quals.tor.races.length > 1 ? "s" : ""}`,
      races:  quals.tor.races.map(r => ({
        label:  r.name,
        detail: `${r.series ?? "TOR"} · ${r.points}pts`,
        year:   r.year,
        color:  "var(--z-purple)",
      })),
    });
  }

  if (quals.wtm.count > 0) {
    cards.push({
      system: "WTM",
      icon:   "⛰",
      color:  "#1DB954",
      main:   quals.wtm.count,
      unit:   "World Trail Major finish",
      sub:    quals.wtm.races.map(r => r.name).join(", "),
      races:  quals.wtm.races.map(r => ({
        label:  r.name,
        detail: "World Trail Major",
        year:   r.year,
        color:  "#1DB954",
      })),
    });
  }

  if (!cards.length) return null;

  return (
    <div style={{ marginBottom:20 }}>
      <p style={SUM.sectionLabel}>{t.profile.qualifications ?? "RACE QUALIFICATIONS"}</p>

      {cards.map(card => (
        <QualCard key={card.system} card={card}/>
      ))}

      <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace",
        letterSpacing:"0.05em", textAlign:"center", marginTop:6 }}>
        {t.profile.qualsFooter ?? `${quals.completedRaceCount} completed race${quals.completedRaceCount > 1 ? "s" : ""} tracked`}
      </div>
    </div>
  );
}

function QualCard({ card }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <motion.div
      style={{ background:"var(--z-panel)", border:`1px solid color-mix(in srgb, ${card.color} 15%, transparent)`,
        borderRadius:8, padding:"12px 14px", marginBottom:8,
        cursor: card.races.length > 0 ? "pointer" : "default" }}
      onClick={() => card.races.length > 0 && setExpanded(p => !p)}
      whileTap={{ scale: 0.99 }}
    >
      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
        {/* Icon */}
        <div style={{ width:36, height:36, borderRadius:8, flexShrink:0,
          background:`color-mix(in srgb, ${card.color} 8%, transparent)`, border:`1px solid color-mix(in srgb, ${card.color} 19%, transparent)`,
          display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:18, color:card.color }}>
          {card.icon}
        </div>
        {/* Main value */}
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ display:"flex", alignItems:"baseline", gap:5 }}>
            <span style={{ fontSize:24, fontFamily:"var(--z-font-serif)",
              color:card.color, lineHeight:1 }}>
              {card.main}
            </span>
            <span style={{ fontSize:10, color:`color-mix(in srgb, ${card.color} 60%, transparent)`, fontFamily:"monospace",
              letterSpacing:"0.06em" }}>
              {card.unit}
            </span>
          </div>
          <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace",
            letterSpacing:"0.05em", marginTop:1 }}>
            {card.sub}
          </div>
        </div>
        {/* System label */}
        <div style={{ fontSize:11, color:card.color, fontFamily:"monospace",
          letterSpacing:"0.12em", fontWeight:700, flexShrink:0 }}>
          {card.system}
          {card.races.length > 0 && (
            <span style={{ fontSize:9, color:"var(--z-dim)", marginLeft:4 }}>
              {expanded ? "▲" : "▼"}
            </span>
          )}
        </div>
      </div>

      {/* Race breakdown */}
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }}
            exit={{ opacity:0, height:0 }} style={{ overflow:"hidden" }}>
            <div style={{ borderTop:`1px solid color-mix(in srgb, ${card.color} 13%, transparent)`, marginTop:10, paddingTop:8 }}>
              {card.races.map((r, i) => (
                <div key={i} style={{ display:"flex", justifyContent:"space-between",
                  alignItems:"center", padding:"4px 0",
                  borderBottom: i < card.races.length-1 ? "1px solid var(--z-border)" : "none" }}>
                  <div>
                    <span style={{ fontSize:11, color:"var(--z-t2)", fontFamily:"monospace" }}>
                      {r.label}
                    </span>
                    {r.year && (
                      <span style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"monospace",
                        marginLeft:6 }}>
                        {r.year}
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize:11, color:r.color, fontFamily:"monospace",
                    letterSpacing:"0.06em", fontWeight:600 }}>
                    {r.detail}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Profile Summary (read mode) ───────────────────────────────────────────────
function ProfileSummary({ profile: p, uid, user, onEdit, t, lang }) {
  const [races, setRaces] = useState([]);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    if (!uid) return;
    getRaces(uid).then(setRaces).catch(() => setRaces([]));
  }, [uid]);

  const displayName = user?.displayName?.split(" ")?.slice(-1)?.[0] || user?.displayName || "Phong";
  const initial = (displayName || "P").trim().charAt(0).toUpperCase();
  const levelKey = p.experience?.level || "advanced";
  const levelLabel = t.profile.levels?.[levelKey] ?? levelKey;
  const trainingAge = Number(p.experience?.trainingAge ?? 0);
  const ultraCount = Number(p.experience?.ultraCount ?? 0);
  const longestRace = Number(p.experience?.longestRace ?? 0);
  const completedRaces = races.filter(r => r.status === "completed");
  const hundredMilers = completedRaces.filter(r => Number(r.structure?.distanceKm ?? r.distanceKm ?? 0) >= 160).length
    || (longestRace >= 160 ? 1 : 0);
  const terminalStatuses = ["completed", "cancelled", "dnf", "dns"];
  const raceDateMs = (race) => {
    try {
      const d = race.raceDate?.toDate ? race.raceDate.toDate() : new Date(race.raceDate ?? 0);
      const ms = d.getTime();
      return Number.isFinite(ms) ? ms : 0;
    } catch {
      return 0;
    }
  };
  const activeRaces = [...races]
    .filter(r => !terminalStatuses.includes(r.status))
    .sort((a, b) => raceDateMs(a) - raceDateMs(b));
  const nextRace = activeRaces[0] ?? null;
  const nextRaceKm = nextRace ? Number(nextRace.structure?.distanceKm ?? nextRace.distanceKm ?? nextRace._snapshot?.distanceKm ?? 0) : 0;
  const nextRaceDate = nextRace?.raceDate?.toDate ? nextRace.raceDate.toDate() : nextRace?.raceDate ? new Date(nextRace.raceDate) : null;
  const daysToRace = nextRaceDate && Number.isFinite(nextRaceDate.getTime())
    ? Math.max(0, Math.ceil((nextRaceDate.getTime() - Date.now()) / 86400000))
    : null;
  const nextRaceTag = nextRace?._snapshot?.seriesId || nextRace?._snapshot?.raceCategory || nextRace?.status || "ULTRA";
  const stats = [
    [trainingAge || "-", lang === "vi" ? "Năm chạy" : "Years running"],
    [ultraCount || completedRaces.length || "-", lang === "vi" ? "Cuộc đua" : "Races"],
    [hundredMilers || "-", "100 milers"],
  ];
  const settingsRows = [
    ["athlete", lang === "vi" ? "Hồ sơ vận động viên" : "Athlete profile"],
    ["devices", lang === "vi" ? "Thiết bị & đồng bộ" : "Devices & sync"],
    ["goals", lang === "vi" ? "Mục tiêu mùa giải" : "Season goals"],
    ["units", lang === "vi" ? "Đơn vị & ngôn ngữ" : "Units & language"],
    ["privacy", lang === "vi" ? "Quyền riêng tư dữ liệu" : "Data privacy"],
  ];
  const profileDetailRows = [
    [t.profile.height, `${p.physiology?.height ?? "-"} cm`],
    [t.profile.weight, `${p.physiology?.weight ?? "-"} kg`],
    [t.profile.age, p.physiology?.age ? `${p.physiology.age}` : "-"],
    [t.profile.sex, p.physiology?.sex ?? "-"],
    [t.profile.level, levelLabel],
    [t.profile.ultraCount, `${ultraCount || 0}`],
    [t.profile.longestRace, `${longestRace || 0} km`],
    [t.profile.trainingAge, `${trainingAge || 0}`],
    [lang === "vi" ? "Ngay long run" : "Long run day", formatLongRunDay(p.trainingPreferences?.preferredLongRunDay, lang)],
    [t.profile.footWidth, p.footMorphology?.footWidth ?? "-"],
    [t.profile.archType, p.footMorphology?.archType ?? "-"],
    [t.profile.pronation, p.footMorphology?.pronation ?? "-"],
    [t.profile.avgSleep, `${p.sleepBaseline?.avgHours ?? "-"}h`],
    [t.profile.recoveryQuality, `${p.sleepBaseline?.recoveryQuality ?? "-"}/10`],
  ];
  const plannedProviders = [
    {
      id: "garmin",
      name: "Garmin",
      logo: "G",
      color: "#0A78FF",
      subtitle: lang === "vi" ? "Thiết bị, hoạt động và nhịp tim" : "Device, activity, and heart-rate data",
    },
    {
      id: "coros",
      name: "COROS",
      logo: "C",
      color: "#B8F12D",
      darkText: true,
      subtitle: lang === "vi" ? "Đồng hồ GPS và tải tập luyện" : "GPS watch and training-load data",
    },
    {
      id: "suunto",
      name: "Suunto",
      logo: "S",
      color: "#3A8DFF",
      subtitle: lang === "vi" ? "Hoạt động trail và dữ liệu thiết bị" : "Trail activity and device data",
    },
    {
      id: "apple",
      name: "Apple Health",
      logo: "A",
      color: "var(--z-t1)",
      darkText: true,
      subtitle: lang === "vi" ? "Sức khỏe, giấc ngủ và hoạt động" : "Health, sleep, and activity data",
    },
  ];

  if (detail) {
    return (
      <div style={PR.page}>
        <div style={SUM.detailHead}>
          <button style={SUM.backLink} onClick={() => setDetail(null)}>← {lang === "vi" ? "Hồ sơ" : "Profile"}</button>
          <button style={SUM.iconEditBtn} onClick={onEdit} title={t.profile.editBtn}>
            <Ic.Edit />
          </button>
        </div>

        {detail === "athlete" && (
          <>
            <h2 style={SUM.detailTitle}>{lang === "vi" ? "Hồ sơ vận động viên" : "Athlete profile"}</h2>
            <div style={SUM.detailGrid}>
              {profileDetailRows.map(([label, value]) => (
                <div key={label} style={SUM.detailCell}>
                  <span style={SUM.detailLabel}>{label}</span>
                  <span style={SUM.detailValue}>{value}</span>
                </div>
              ))}
            </div>
          </>
        )}

        {detail === "devices" && (
          <>
            <h2 style={SUM.detailTitle}>{lang === "vi" ? "Thiết bị & đồng bộ" : "Devices & sync"}</h2>
            <p style={SUM.detailSub}>
              {lang === "vi"
                ? "Quản lý nguồn dữ liệu hoạt động. Strava đã sẵn sàng; Garmin, Coros, Suunto và Apple sẽ được bổ sung sau."
                : "Manage activity data sources. Strava is available now; Garmin, Coros, Suunto, and Apple are planned next."}
            </p>
            <div style={SUM.providerStack}>
              <StravaConnect uid={uid} />
              {plannedProviders.map(provider => (
                <div key={provider.id} style={SUM.providerCard} aria-disabled="true">
                  <div style={SUM.providerMain}>
                    <div
                      style={{
                        ...SUM.providerLogo,
                        background: provider.color,
                        color: provider.darkText ? "#071018" : "#fff",
                      }}
                    >
                      {provider.logo}
                    </div>
                    <div>
                      <p style={SUM.providerName}>{provider.name}</p>
                      <p style={SUM.providerSub}>{provider.subtitle}</p>
                    </div>
                  </div>
                  <span style={SUM.providerBadge}>{lang === "vi" ? "SẮP CÓ" : "PLANNED"}</span>
                </div>
              ))}
            </div>
          </>
        )}

        {detail !== "athlete" && detail !== "devices" && (
          <>
            <h2 style={SUM.detailTitle}>{settingsRows.find(([id]) => id === detail)?.[1]}</h2>
            <div style={SUM.placeholderCard}>
              {lang === "vi" ? "Mục này sẽ được cập nhật trong phiên bản tiếp theo." : "This section will be expanded in a later pass."}
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div style={PR.page}>
      <motion.section style={SUM.hero} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
        <div style={SUM.avatar}>{initial}</div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 style={SUM.name}>{displayName}</h2>
          <p style={SUM.runnerMeta}>
            {lang === "vi" ? "Vận động viên Ultra" : "Ultra runner"} · {lang === "vi" ? "Cấp" : "Level"} {levelLabel}
          </p>
        </div>
        <button style={SUM.iconEditBtn} onClick={onEdit} title={t.profile.editBtn}>
          <Ic.Edit />
        </button>
      </motion.section>

      <div style={SUM.statGrid}>
        {stats.map(([value, label]) => (
          <MetricCard key={label} value={value} label={label} />
        ))}
      </div>

      <SectionLabel>{lang === "vi" ? "CUỘC ĐUA TỚI" : "NEXT RACE"}</SectionLabel>
      <motion.section style={SUM.raceCard} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        {nextRace ? (
          <>
            <div style={{ minWidth: 0 }}>
              <h3 style={SUM.raceName}>{nextRace.name}</h3>
              <div style={SUM.raceMeta}>
                <span style={SUM.raceTag}>{String(nextRaceTag).toUpperCase()}</span>
                <span>{nextRaceKm ? `${Math.round(nextRaceKm)} km` : "Ultra"}</span>
              </div>
            </div>
            <div style={SUM.raceCountdown}>
              <span style={SUM.raceDays}>{daysToRace ?? "-"}</span>
              <span style={SUM.raceDaysUnit}>{lang === "vi" ? "ngày" : "days"}</span>
            </div>
          </>
        ) : (
          <div>
            <h3 style={SUM.raceName}>{lang === "vi" ? "Chưa có cuộc đua sắp tới" : "No upcoming race"}</h3>
            <div style={SUM.raceMeta}>{lang === "vi" ? "Thêm race target ở tab Đua" : "Add a target race in the Race tab"}</div>
          </div>
        )}
      </motion.section>

      <section style={SUM.settingsList}>
        {settingsRows.map(([id, label], i) => (
          <SettingRow
            key={id}
            label={label}
            action={<Ic.Chevron />}
            onClick={() => setDetail(id)}
            style={{ borderBottom: i === settingsRows.length - 1 ? "none" : "1px solid var(--z-border-muted)", padding: "15px 14px" }}
          />
        ))}
      </section>

      <RaceQualificationsPanel uid={uid} t={t}/>

      <p style={SUM.motto}>MEASURE · MODEL · PREDICT · ADAPT</p>
    </div>
  );
}

function formatLongRunDay(day, lang) {
  const labels = {
    mon: lang === "vi" ? "Thu 2" : "Monday",
    tue: lang === "vi" ? "Thu 3" : "Tuesday",
    wed: lang === "vi" ? "Thu 4" : "Wednesday",
    thu: lang === "vi" ? "Thu 5" : "Thursday",
    fri: lang === "vi" ? "Thu 6" : "Friday",
    sat: lang === "vi" ? "Thu 7" : "Saturday",
    sun: lang === "vi" ? "Chu nhat" : "Sunday",
  };
  return labels[day] ?? labels.sat;
}

function LegacyProfileSummary({ profile: p, uid, onEdit, t }) {
  const rows = [
    { section: t.profile.physiology, items: [
      { label: t.profile.height,  val: `${p.physiology?.height} cm` },
      { label: t.profile.weight,  val: `${p.physiology?.weight} kg` },
      { label: t.profile.age,     val: `${p.physiology?.age} y.o.` },
      { label: t.profile.sex,     val: p.physiology?.sex },
    ]},
    { section: t.profile.experience, items: [
      { label: t.profile.level,       val: p.experience?.level },
      { label: t.profile.ultraCount,  val: `${p.experience?.ultraCount} races` },
      { label: t.profile.longestRace, val: `${p.experience?.longestRace} km` },
      { label: t.profile.trainingAge, val: `${p.experience?.trainingAge} yrs` },
    ]},
    { section: t.profile.morphology, items: [
      { label: t.profile.footWidth, val: p.footMorphology?.footWidth },
      { label: t.profile.archType,  val: p.footMorphology?.archType },
      { label: t.profile.pronation, val: p.footMorphology?.pronation },
    ]},
    { section: t.profile.recovery, items: [
      { label: t.profile.avgSleep,        val: `${p.sleepBaseline?.avgHours}h` },
      { label: t.profile.recoveryQuality, val: `${p.sleepBaseline?.recoveryQuality}/10` },
    ]},
  ];

  return (
    <div style={PR.page}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20 }}>
        <h2 style={{ ...PR.title, marginBottom:0 }}>{t.profile.title}</h2>
        <motion.button
          style={SUM.editBtn}
          onClick={onEdit}
          whileTap={{ scale: 0.96 }}
        >
          <Ic.Edit /><span>{t.profile.editBtn}</span>
        </motion.button>
      </div>

      {rows.map(({ section, items }) => (
        <div key={section} style={SUM.block}>
          <p style={SUM.sectionLabel}>{section}</p>
          <div style={SUM.grid}>
            {items.map(({ label, val }) => (
              <div key={label} style={SUM.cell}>
                <span style={SUM.cellLabel}>{label}</span>
                <span style={SUM.cellVal}>{val ?? "—"}</span>
              </div>
            ))}
          </div>
        </div>
      ))}

      {p._features && (
        <div style={{ marginTop:8, marginBottom:16 }}>
          <p style={SUM.sectionLabel}>{t.profile.engineScores}</p>
          <div style={SUM.grid}>
            <div style={SUM.cell}>
              <span style={SUM.cellLabel}>{t.profile.adaptation}</span>
              <span style={{ ...SUM.cellVal, color:"var(--z-accent)" }}>{p._features.adaptationCapacityScore}</span>
            </div>
            <div style={SUM.cell}>
              <span style={SUM.cellLabel}>{t.profile.fatigueTol}</span>
              <span style={{ ...SUM.cellVal, color:"var(--z-indigo)" }}>{p._features.fatigueTolerance}</span>
            </div>
            <div style={SUM.cell}>
              <span style={SUM.cellLabel}>{t.profile.expFactor}</span>
              <span style={{ ...SUM.cellVal, color:"var(--z-purple)" }}>{Math.round(p._features.experienceWeightFactor * 100)}</span>
            </div>
            <div style={SUM.cell}>
              <span style={SUM.cellLabel}>{t.profile.injRisk}</span>
              <span style={{ ...SUM.cellVal, color: p._features.injuryRiskSensitivity > 50 ? "var(--z-red)" : "var(--z-amber)" }}>
                {p._features.injuryRiskSensitivity}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Race Qualifications Overview — Part C D3-S2 */}
      <RaceQualificationsPanel uid={uid} t={t}/>
    </div>
  );
}

const SUM = {
  hero:         { display:"flex", alignItems:"center", gap:14, background:"var(--z-card)", border:"1px solid var(--z-border)", borderRadius:10, padding:"18px 16px", position:"relative" },
  avatar:       { width:56, height:56, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, background:"rgba(var(--z-accent-rgb), 0.18)", border:"1px solid rgba(var(--z-accent-rgb), 0.32)", color:"var(--z-t1)", fontFamily:"var(--z-font-serif)", fontSize:25, fontWeight:800 },
  name:         { margin:0, color:"var(--z-t1)", fontFamily:"var(--z-font-serif)", fontSize:24, fontWeight:800, lineHeight:1.05 },
  runnerMeta:   { margin:"6px 0 0", color:"var(--z-muted)", fontSize:12, fontFamily:"var(--z-font-mono)", letterSpacing:"0.05em" },
  iconEditBtn:  { width:32, height:32, borderRadius:8, border:"1px solid var(--z-border-muted)", background:"transparent", color:"var(--z-muted)", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", flexShrink:0 },
  statGrid:     { display:"grid", gridTemplateColumns:"repeat(3, 1fr)", gap:8, margin:"16px 0" },
  raceCard:     { display:"flex", justifyContent:"space-between", alignItems:"center", gap:14, background:"var(--z-card)", border:"1px solid var(--z-border)", borderRadius:9, padding:"16px 14px", marginBottom:16 },
  raceName:     { margin:0, color:"var(--z-t1)", fontSize:14, fontWeight:700, lineHeight:1.25 },
  raceMeta:     { display:"flex", alignItems:"center", gap:8, marginTop:8, color:"var(--z-muted)", fontSize:11, fontFamily:"var(--z-font-mono)", letterSpacing:"0.04em" },
  raceTag:      { color:"var(--z-accent)", background:"rgba(var(--z-accent-rgb), 0.12)", border:"1px solid rgba(var(--z-accent-rgb), 0.25)", borderRadius:4, padding:"2px 6px", fontSize:9, fontWeight:700 },
  raceCountdown:{ display:"flex", alignItems:"baseline", gap:3, flexShrink:0 },
  raceDays:     { color:"var(--z-t1)", fontFamily:"var(--z-font-serif)", fontSize:28, fontWeight:800, lineHeight:1 },
  raceDaysUnit: { color:"var(--z-muted)", fontSize:11, fontFamily:"var(--z-font-mono)" },
  settingsList: { background:"var(--z-card)", border:"1px solid var(--z-border)", borderRadius:10, overflow:"hidden", marginTop:8, marginBottom:18 },
  detailHead:    { display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16 },
  backLink:      { background:"transparent", border:"none", color:"var(--z-muted)", fontSize:11, fontFamily:"var(--z-font-mono)", letterSpacing:"0.1em", cursor:"pointer", textTransform:"uppercase" },
  detailTitle:   { margin:"0 0 14px", color:"var(--z-t1)", fontFamily:"var(--z-font-serif)", fontSize:25, fontWeight:800, lineHeight:1.05 },
  detailSub:     { margin:"-4px 0 14px", color:"var(--z-muted)", fontSize:12, lineHeight:1.55 },
  detailGrid:    { display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 },
  detailCell:    { background:"var(--z-card)", border:"1px solid var(--z-border)", borderRadius:8, padding:"12px 11px" },
  detailLabel:   { display:"block", color:"var(--z-dim)", fontSize:10, fontFamily:"var(--z-font-mono)", letterSpacing:"0.09em", textTransform:"uppercase", marginBottom:6 },
  detailValue:   { display:"block", color:"var(--z-t1)", fontSize:13, fontWeight:700, textTransform:"capitalize" },
  placeholderCard:{ background:"var(--z-card)", border:"1px dashed var(--z-border-muted)", borderRadius:10, padding:"18px 14px", color:"var(--z-muted)", fontSize:12, lineHeight:1.5 },
  providerStack: { display:"flex", flexDirection:"column", gap:10 },
  providerCard:  { display:"flex", alignItems:"center", justifyContent:"space-between", gap:12, background:"var(--z-card)", border:"1px solid var(--z-border)", borderRadius:9, padding:"14px 16px", opacity:0.82 },
  providerMain:  { display:"flex", alignItems:"center", gap:10, minWidth:0 },
  providerLogo:  { width:32, height:32, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, fontSize:14, fontWeight:800, fontFamily:"var(--z-font-mono)" },
  providerName:  { margin:0, color:"var(--z-t1)", fontSize:14, fontWeight:700, lineHeight:1.15 },
  providerSub:   { margin:"4px 0 0", color:"var(--z-muted)", fontSize:11, lineHeight:1.35 },
  providerBadge: { flexShrink:0, border:"1px solid var(--z-border-muted)", borderRadius:4, padding:"3px 7px", color:"var(--z-muted)", fontFamily:"var(--z-font-mono)", fontSize:9, fontWeight:700, letterSpacing:"0.1em" },
  motto:        { textAlign:"center", fontSize:10, color:"var(--z-dim)", letterSpacing:"0.12em", fontFamily:"var(--z-font-mono)", padding:"18px 0 4px" },
  block:        { marginBottom:20 },
  sectionLabel: { fontSize:11, letterSpacing:"0.16em", color:"var(--z-dim)", fontFamily:"monospace", marginBottom:8, fontWeight:700 },
  grid:         { display:"grid", gridTemplateColumns:"1fr 1fr", gap:6 },
  cell:         { background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius:7, padding:"10px 12px" },
  cellLabel:    { display:"block", fontSize:11, letterSpacing:"0.1em", color:"var(--z-dim)", fontFamily:"monospace", marginBottom:4 },
  cellVal:      { display:"block", fontSize:14, color:"var(--z-t1)", fontFamily:"monospace", fontWeight:600, textTransform:"capitalize" },
  editBtn:      { display:"flex", alignItems:"center", gap:5, padding:"7px 12px", background:"rgba(var(--z-accent-rgb), 0.06)", border:"1px solid rgba(var(--z-accent-rgb), 0.2)", borderRadius:6, color:"var(--z-accent)", fontSize:11, letterSpacing:"0.12em", fontFamily:"monospace", fontWeight:700, cursor:"pointer" },
};

// ── Profile Page ──────────────────────────────────────────────────────────────
function ProfilePage({ uid, user, existing, onSaved }) {
  const { t, lang } = useLang();
  // If profile exists → show summary; only enter wizard on explicit edit
  const [editMode, setEditMode] = useState(!existing);
  const profileHydratedRef = useRef(!!existing);
  const [step,     setStep]     = useState(0);
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState(null);
  const [form,     setForm]     = useState({
    height: existing?.physiology?.height ?? "",
    weight: existing?.physiology?.weight ?? "",
    sex:    existing?.physiology?.sex    ?? "",
    age:    existing?.physiology?.age    ?? "",
    level:       existing?.experience?.level       ?? "",
    ultraCount:  existing?.experience?.ultraCount  ?? "0",
    longestRace: existing?.experience?.longestRace ?? "0",
    trainingAge: existing?.experience?.trainingAge ?? "1",
    preferredLongRunDay: existing?.trainingPreferences?.preferredLongRunDay ?? "sat",
    footWidth:  existing?.footMorphology?.footWidth ?? "",
    archType:   existing?.footMorphology?.archType  ?? "",
    pronation:  existing?.footMorphology?.pronation ?? "",
    avgSleep:        existing?.sleepBaseline?.avgHours        ?? "7",
    recoveryQuality: existing?.sleepBaseline?.recoveryQuality ?? "7",
  });

  useEffect(() => {
    if (!existing) return;
    if (!profileHydratedRef.current) {
      setEditMode(false);
      profileHydratedRef.current = true;
    }
    setForm({
      height: existing?.physiology?.height ?? "",
      weight: existing?.physiology?.weight ?? "",
      sex:    existing?.physiology?.sex    ?? "",
      age:    existing?.physiology?.age    ?? "",
      level:       existing?.experience?.level       ?? "",
      ultraCount:  existing?.experience?.ultraCount  ?? "0",
      longestRace: existing?.experience?.longestRace ?? "0",
      trainingAge: existing?.experience?.trainingAge ?? "1",
      preferredLongRunDay: existing?.trainingPreferences?.preferredLongRunDay ?? "sat",
      footWidth:  existing?.footMorphology?.footWidth ?? "",
      archType:   existing?.footMorphology?.archType  ?? "",
      pronation:  existing?.footMorphology?.pronation ?? "",
      avgSleep:        existing?.sleepBaseline?.avgHours        ?? "7",
      recoveryQuality: existing?.sleepBaseline?.recoveryQuality ?? "7",
    });
  }, [existing]);

  const u = (k, v) => setForm(p => ({ ...p, [k]: v }));

  // Show summary if profile exists and not in edit mode
  if (existing && !editMode) {
    return (
      <ProfileSummary
        profile={existing}
        uid={uid}
        user={user}
        onEdit={() => { setStep(0); setEditMode(true); }}
        t={t}
        lang={lang}
      />
    );
  }

  async function finish() {
    if (!uid) return;
    setSaving(true); setError(null);
    try {
      const data = {
        physiology:    { height: toNum(form.height), weight: toNum(form.weight), sex: form.sex, age: toNum(form.age) },
        experience:    { level: form.level, ultraCount: toNum(form.ultraCount), longestRace: toNum(form.longestRace), trainingAge: toNum(form.trainingAge) },
        injuries:      existing?.injuries ?? [],
        footMorphology:{ footWidth: form.footWidth, archType: form.archType, pronation: form.pronation },
        sleepBaseline: { avgHours: toNum(form.avgSleep), recoveryQuality: toNum(form.recoveryQuality) },
        trainingPreferences: { preferredLongRunDay: form.preferredLongRunDay || "sat" },
      };
      await saveAthleteProfile(uid, data);
      onSaved({ ...data, _features: computeAthleteFeatures(data) });
    } catch (e) {
      console.error("saveProfile error:", e);
      setError(t.errors.saveFailed + ": " + e.message);
    } finally {
      setSaving(false);
    }
  }

  const STEPS = [t.profile.physiology, t.profile.experience, t.profile.morphology, t.profile.recovery];

  return (
    <div style={PR.page}>
      {/* Edit mode header — show cancel if editing existing */}
      {existing && editMode && (
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16 }}>
          <span style={{ fontSize:11, letterSpacing:"0.14em", color:"var(--z-amber)", fontFamily:"monospace", fontWeight:700 }}>{t.profile.editingProfile}</span>
          <button
            style={{ background:"none", border:"1px solid var(--z-border-muted)", borderRadius:6, color:"var(--z-muted)", fontSize:11, letterSpacing:"0.1em", fontFamily:"monospace", padding:"5px 10px", cursor:"pointer" }}
            onClick={() => setEditMode(false)}
          >
            {t.profile.cancelEdit}
          </button>
        </div>
      )}

      {/* Steps */}
      <div style={PR.steps}>
        {STEPS.map((label, i) => (
          <div key={i} style={PR.stepItem}>
            <div style={{ ...PR.dot, background: i < step ? "var(--z-accent)" : "transparent", borderColor: i <= step ? "var(--z-accent)" : "var(--z-border-muted)" }}>
              {i < step
                ? <span style={{ color:"var(--z-bg)", fontSize:11, fontWeight:700 }}>✓</span>
                : <span style={{ fontSize:11, color: i === step ? "var(--z-accent)" : "var(--z-dim)", fontFamily:"monospace" }}>{String(i+1).padStart(2,"0")}</span>
              }
            </div>
            <span style={{ fontSize:12, fontFamily:"monospace", letterSpacing:"0.08em", color: i===step?"var(--z-t1)":i<step?"var(--z-accent)":"var(--z-dim)" }}>{label}</span>
          </div>
        ))}
      </div>

      {error && <div style={{ background:"rgba(var(--z-red-rgb), 0.12)", border:"1px solid rgba(var(--z-red-rgb), 0.3)", borderRadius:7, padding:"10px 14px", marginBottom:12, fontSize:13, color:"var(--z-red)", fontFamily:"monospace" }}>{error}</div>}

      <AnimatePresence mode="wait">
        {step === 0 && (
          <Slide key="s0">
            <StepHead title={t.profile.physiology} sub={t.profile.physiologySub}/>
            <Grid2>
              <NI label={t.profile.height} val={form.height} set={v=>u("height",v)} ph="170"/>
              <NI label={t.profile.weight} val={form.weight} set={v=>u("weight",v)} ph="65"/>
              <NI label={t.profile.age}    val={form.age}    set={v=>u("age",v)}    ph="32"/>
            </Grid2>
            <SI label={t.profile.sex} val={form.sex} set={v=>u("sex",v)}
              opts={[["","—"],["male",t.profile.male],["female",t.profile.female],["other",t.profile.other]]}/>
            <PNav onNext={()=>setStep(1)} ok={form.height&&form.weight&&form.age&&form.sex} t={t}/>
          </Slide>
        )}
        {step === 1 && (
          <Slide key="s1">
            <StepHead title={t.profile.experience} sub={t.profile.experienceSub}/>
            <OG label={t.profile.level} val={form.level} set={v=>u("level",v)}
              opts={["beginner","intermediate","advanced","elite"]}
              labels={Object.values(t.profile.levels)}/>
            <Grid2>
              <NI label={t.profile.ultraCount}  val={form.ultraCount}  set={v=>u("ultraCount",v)}  ph="0"/>
              <NI label={t.profile.longestRace} val={form.longestRace} set={v=>u("longestRace",v)} ph="50"/>
              <NI label={t.profile.trainingAge} val={form.trainingAge} set={v=>u("trainingAge",v)} ph="2"/>
            </Grid2>
            <SI label={lang === "vi" ? "Ngay long run" : "Long run day"} val={form.preferredLongRunDay} set={v=>u("preferredLongRunDay",v)}
              opts={[["sat", lang === "vi" ? "Thu 7" : "Saturday"], ["sun", lang === "vi" ? "Chu nhat" : "Sunday"], ["fri", "Friday"], ["thu", "Thursday"]]}/>
            <PNav onBack={()=>setStep(0)} onNext={()=>setStep(2)} ok={form.level} t={t}/>
          </Slide>
        )}
        {step === 2 && (
          <Slide key="s2">
            <StepHead title={t.profile.morphology} sub={t.profile.morphologySub}/>
            <OG label={t.profile.footWidth} val={form.footWidth} set={v=>u("footWidth",v)}
              opts={["narrow","standard","wide","extra-wide"]}
              labels={["Narrow","Standard","Wide","Extra Wide"]} sm/>
            <OG label={t.profile.archType} val={form.archType} set={v=>u("archType",v)}
              opts={["flat","neutral","high"]} labels={["Flat","Neutral","High"]}/>
            <OG label={t.profile.pronation} val={form.pronation} set={v=>u("pronation",v)}
              opts={["supination","neutral","overpronation"]} labels={["Supination","Neutral","Overpronation"]} sm/>
            <PNav onBack={()=>setStep(1)} onNext={()=>setStep(3)} ok={form.footWidth&&form.archType&&form.pronation} t={t}/>
          </Slide>
        )}
        {step === 3 && (
          <Slide key="s3">
            <StepHead title={t.profile.recovery} sub={t.profile.recoverySub}/>
            <SLR label={t.profile.avgSleep} min={4} max={10} step={0.5} val={form.avgSleep} set={v=>u("avgSleep",v)} display={`${form.avgSleep}h`}/>
            <SLR label={t.profile.recoveryQuality} min={1} max={10} val={form.recoveryQuality} set={v=>u("recoveryQuality",v)} display={`${form.recoveryQuality}/10`}/>
            <PNav onBack={()=>setStep(2)} onNext={finish} ok={true} t={t}
              label={saving ? t.profile.saving : existing ? t.profile.saveChanges : t.profile.initEngines}/>
          </Slide>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Profile micro-components ──────────────────────────────────────────────────
const Slide = ({children}) => (
  <motion.div initial={{opacity:0,x:10}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-10}} transition={{duration:0.18}} style={{paddingBottom:32}}>
    {children}
  </motion.div>
);
const StepHead = ({title,sub}) => (
  <>
    <h2 style={PR.title}>{title}</h2>
    <p style={PR.sub}>{sub}</p>
  </>
);
const Grid2 = ({children}) => <div style={PR.g2}>{children}</div>;
const NI = ({label,val,set,ph}) => (
  <div>
    <label style={PR.lbl}>{label}</label>
    <input style={{...PR.inp,marginTop:5}} type="number" inputMode="decimal" value={val} onChange={e=>set(e.target.value)} placeholder={ph}/>
  </div>
);
const SI = ({label,val,set,opts}) => (
  <div style={{marginBottom:14}}>
    <label style={PR.lbl}>{label}</label>
    <select style={{...PR.inp,marginTop:5}} value={val} onChange={e=>set(e.target.value)}>
      {opts.map(([v,l])=><option key={v} value={v}>{l}</option>)}
    </select>
  </div>
);
const OG = ({label,val,set,opts,labels,sm}) => (
  <div style={{marginBottom:14}}>
    <label style={PR.lbl}>{label}</label>
    <div style={{display:"grid",gridTemplateColumns:`repeat(${opts.length<=3?opts.length:2},1fr)`,gap:6,marginTop:6}}>
      {opts.map((o,i)=>(
        <button key={o} style={{...PR.optBtn,fontSize:sm?12:13,borderColor:val===o?"rgba(var(--z-accent-rgb), 0.3)":"var(--z-border-muted)",color:val===o?"var(--z-accent)":"var(--z-label)",background:val===o?"rgba(var(--z-accent-rgb), 0.06)":"transparent"}} onClick={()=>set(o)}>
          {labels?.[i]??(o.charAt(0).toUpperCase()+o.slice(1))}
        </button>
      ))}
    </div>
  </div>
);
const SLR = ({label,min,max,step=1,val,set,display}) => (
  <div style={{marginBottom:16}}>
    <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
      <label style={PR.lbl}>{label}</label>
      <span style={{fontSize:13,color:"var(--z-accent)",fontFamily:"monospace"}}>{display}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={val} onChange={e=>set(e.target.value)} style={{width:"100%",accentColor:"var(--z-accent)"}}/>
  </div>
);
const PNav = ({onBack,onNext,ok,t,label}) => (
  <div style={PR.nav}>
    {onBack && <button style={PR.backBtn} onClick={onBack}>← {t.common.back}</button>}
    <button style={{...PR.nextBtn,opacity:ok?1:0.35,cursor:ok?"pointer":"not-allowed"}} onClick={ok?onNext:undefined} disabled={!ok}>
      {label??`${t.common.next} →`}
    </button>
  </div>
);

// ── ZenX Logo mark ────────────────────────────────────────────────────────────
function ZMark({ color = "var(--z-accent)" }) {
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
      <rect width="28" height="28" rx="3" fill={color} fillOpacity="0.08" stroke={color} strokeWidth="1"/>
      <path d="M7 8h14L7 20h14" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function ReadinessGauge({ value, band }) {
  const size = 132;
  const stroke = 9;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.min(value, 100) / 100);
  return (
    <div style={P.gaugeWrap}>
      <svg width={size} height={size} style={{ transform:"rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--z-border)" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={band.color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={off} />
      </svg>
      <div style={P.gaugeCenter}>
        <span style={P.gaugeValue}>{value}</span>
        <span style={P.gaugeSub}>/ 100</span>
        <span style={{ ...P.gaugeBand, color: band.color }}>{band.label}</span>
      </div>
    </div>
  );
}

function SignalMini({ icon, label, value, unit, color, hint, hintAlign = "left" }) {
  const [open, setOpen] = useState(false);
  const hintStyle = hintAlign === "right"
    ? { ...P.signalHint, right: 0 }
    : { ...P.signalHint, left: 0 };
  return (
    <div style={P.signalMini}>
      <span style={P.signalTopLine}>
        <span style={{ ...P.signalIcon, color }}>{icon}</span>
        <span style={P.signalValueWrap}>
          <span style={{ ...P.signalValue, color }}>{value}</span>
          {unit && <span style={P.signalUnit}>{unit}</span>}
        </span>
      </span>
      <span style={P.signalLabelRow}>
        <span style={P.signalLabel}>{label}</span>
        {hint && (
          <button
            type="button"
            aria-label={hint}
            aria-expanded={open}
            onClick={() => setOpen(v => !v)}
            onBlur={() => setTimeout(() => setOpen(false), 120)}
            style={{ ...P.signalInfoBtn, color: open ? color : "var(--z-dim)", borderColor: open ? color : "var(--z-border-muted)" }}
          >
            i
          </button>
        )}
      </span>
      {hint && open && (
        <div style={hintStyle} role="status">
          {hint}
        </div>
      )}
    </div>
  );
}

function Legend({ color, label, bar = false }) {
  return (
    <span style={P.legendItem}>
      <span style={{ ...P.legendMark, width:bar ? 9 : 12, borderRadius:bar ? 2 : 0, background:color }} />
      {label}
    </span>
  );
}

function ZLoadChart({ weeks }) {
  const YLABEL_W = 18;          // tight left padding for Y labels
  const W = 312;
  const H = 96;
  const CHART_H = 76;
  const pad = 4;
  const chartW = W - YLABEL_W;

  const rawMax = Math.max(...weeks.map(w => w.km), 1);
  // Finer ticks so user sees 20/40/60/80 granularity
  const tickStep = rawMax <= 20 ? 5 : rawMax <= 50 ? 10 : rawMax <= 100 ? 20 : rawMax <= 200 ? 40 : 60;
  const maxTick  = Math.ceil((rawMax * 1.1) / tickStep) * tickStep;

  const ticks = [];
  for (let v = tickStep; v <= maxTick; v += tickStep) ticks.push(v);

  const barH  = v => Math.max(4, (v / maxTick) * CHART_H);
  const bw    = (chartW - pad * 2) / weeks.length;
  const barW  = Math.min(18, bw * 0.65);
  const x     = i => YLABEL_W + pad + i * bw + bw / 2;
  const yBar  = v => H - barH(v);
  const yTick = v => H - (v / maxTick) * CHART_H;
  const ry    = v => H - (v / 100) * (H - 12) - 4;
  const readinessSegments = [];
  let currentSegment = [];
  weeks.forEach((week, index) => {
    if (Number.isFinite(week.readiness)) {
      currentSegment.push(`${x(index)},${ry(week.readiness)}`);
    } else if (currentSegment.length) {
      readinessSegments.push(currentSegment);
      currentSegment = [];
    }
  });
  if (currentSegment.length) readinessSegments.push(currentSegment);

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H + 22}`} style={P.loadChart} aria-label="Training load chart">
      {/* Y-axis grid lines + km labels */}
      {ticks.map(v => (
        <g key={`ytick-${v}`}>
          <line
            x1={YLABEL_W} x2={W}
            y1={yTick(v)} y2={yTick(v)}
            stroke="var(--z-border-muted)" strokeWidth="1" opacity="0.5"
          />
          <text
            x={YLABEL_W - 2} y={yTick(v) + 3}
            textAnchor="end" fill="var(--z-dim)"
            fontSize="7" fontFamily="var(--z-font-mono)">
            {v}
          </text>
        </g>
      ))}

      {/* Bars */}
      {weeks.map((w, i) => {
        const h       = barH(w.km);
        const current = w.current === true;
        return (
          <g key={`${w.label}-${i}`}>
            <rect
              x={x(i) - barW / 2} y={yBar(w.km)}
              width={barW} height={h} rx="2"
              fill={current ? "var(--z-accent)" : "rgba(var(--z-accent-rgb), 0.22)"}
            />
            <text
              x={x(i)} y={H + 17} textAnchor="middle"
              fill={current ? "var(--z-accent)" : "var(--z-dim)"}
              fontSize="8.5" fontFamily="var(--z-font-mono)">
              {w.label}
            </text>
          </g>
        );
      })}

      {/* Readiness line */}
      {readinessSegments.map((segment, index) => (
        <polyline key={`readiness-${index}`} points={segment.join(" ")} fill="none" stroke="var(--z-indigo)"
          strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {weeks.map((w, i) => Number.isFinite(w.readiness) ? (
        <circle key={`dot-${w.label}-${i}`}
          cx={x(i)} cy={ry(w.readiness)} r="2.1" fill="var(--z-indigo)" />
      ) : null)}
    </svg>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const S = {
  root:        { height:"100vh",display:"flex",flexDirection:"column",background:"var(--z-bg)",color:"var(--z-t1)",fontFamily:"'Hanken Grotesk', system-ui, sans-serif",maxWidth:480,margin:"0 auto",boxShadow:"0 18px 70px rgba(0,0,0,0.28)" },
  header:      { display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 16px 10px",borderBottom:"1px solid var(--z-border)",background:"rgba(var(--z-bg-rgb), 0.96)",backdropFilter:"blur(10px)",position:"sticky",top:0,zIndex:50,flexShrink:0 },
  wordmarkRow: { display:"flex",alignItems:"center",gap:8 },
  brand:       { fontSize:14,fontWeight:600,letterSpacing:"0.14em",color:"var(--z-t1)" },
  brandSub:    { display:"block",fontSize:10,letterSpacing:"0.18em",color:"var(--z-dim)",marginTop:-1 },
  headerRight: { display:"flex",alignItems:"center",gap:7 },
  warnDot:     { width:8,height:8,borderRadius:"50%",background:"var(--z-amber)",boxShadow:"0 0 6px rgba(var(--z-amber-rgb), 0.5)",cursor:"pointer",animation:"pulse 2s ease-in-out infinite" },
  activePill:  { display:"flex",alignItems:"center",gap:4,background:"rgba(var(--z-accent-rgb), 0.06)",border:"1px solid rgba(var(--z-accent-rgb), 0.15)",borderRadius:20,padding:"4px 10px" },
  activeDot:   { width:4,height:4,borderRadius:"50%",background:"var(--z-accent)" },
  activeLabel: { fontSize:11,letterSpacing:"0.12em",color:"var(--z-accent)",fontFamily:"monospace" },
  modePill:    { display:"flex",alignItems:"center",gap:4,border:"1px solid",borderRadius:20,padding:"4px 10px",fontSize:9.5,letterSpacing:"0.12em",fontFamily:"monospace" },
  themeBtn:    { display:"flex",alignItems:"center",justifyContent:"center",background:"none",border:"none",borderRadius:6,padding:"4px 6px",cursor:"pointer" },
  avatar:      { width:26,height:26,borderRadius:"50%",border:"1px solid rgba(var(--z-accent-rgb), 0.2)" },
  iconBtn:     { background:"none",border:"none",cursor:"pointer",color:"var(--z-dim)",display:"flex",alignItems:"center",padding:4 },
  main:        { flex:1,overflowY:"auto",overflowX:"hidden",paddingBottom:64,WebkitOverflowScrolling:"touch" },
  nav:         { position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:480,background:"rgba(var(--z-bg-rgb), 0.97)",backdropFilter:"blur(12px)",borderTop:"1px solid var(--z-border)",display:"flex",padding:"6px 0 calc(6px + env(safe-area-inset-bottom))",zIndex:100 },
  navBtn:      { flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3,padding:"7px 2px",background:"none",border:"none",cursor:"pointer",position:"relative" },
  navMarker:   { position:"absolute",top:0,width:20,height:2,borderRadius:1 },
  navLabel:    { fontSize:10,letterSpacing:"0.06em",fontFamily:"monospace",fontWeight:500,textTransform:"uppercase",whiteSpace:"nowrap",lineHeight:1.1 },
  navLabelVi:  { fontSize:10,letterSpacing:"0.01em" },
  // Account menu
  userMenu:    { position:"absolute",top:"calc(100% + 8px)",right:0,width:200,background:"var(--z-bg)",border:"1px solid var(--z-border)",borderRadius:9,padding:"6px 0",zIndex:200,boxShadow:"0 8px 24px rgba(0,0,0,0.35)" },
  menuEmail:   { fontSize:11,color:"var(--z-dim)",fontFamily:"monospace",letterSpacing:"0.06em",padding:"6px 14px 8px",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" },
  menuDivider: { height:1,background:"var(--z-border)",margin:"2px 0" },
  menuItem:    { display:"flex",alignItems:"center",gap:8,width:"100%",padding:"9px 14px",background:"none",border:"none",color:"var(--z-label)",fontSize:12,letterSpacing:"0.08em",fontFamily:"monospace",cursor:"pointer",textAlign:"left" },
};

const P = {
  page:        { padding:"16px 16px 0", display:"flex", flexDirection:"column", gap:14 },
  greetRow:    { display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12,marginBottom:2 },
  greetSub:    { fontSize:13,color:"var(--z-muted)",letterSpacing:"0.08em",marginBottom:4 },
  greetName:   { fontSize:30,fontFamily:"var(--z-font-serif)",fontWeight:400,color:"var(--z-t1)",lineHeight:1 },
  greetMeta:   { fontSize:10,color:"var(--z-dim)",letterSpacing:"0.08em",fontFamily:"monospace",marginTop:8 },
  dateStack:   { flexShrink:0,display:"flex",flexDirection:"column",alignItems:"flex-end",gap:3,paddingTop:5 },
  dateText:    { fontSize:11,color:"var(--z-muted)",letterSpacing:"0.04em",fontFamily:"monospace",whiteSpace:"nowrap" },
  dateWeek:    { fontSize:10,color:"var(--z-dim)",letterSpacing:"0.04em",fontFamily:"monospace",whiteSpace:"nowrap" },
  trainingPlanBadge:{ display:"inline-flex",alignItems:"center",gap:8,maxWidth:260,padding:"6px 12px",borderRadius:999,background:"rgba(var(--z-accent-rgb), 0.08)",border:"1px solid rgba(var(--z-accent-rgb), 0.24)",color:"var(--z-accent)" },
  trainingPlanDot: { width:7,height:7,borderRadius:"50%",background:"var(--z-accent)",flexShrink:0 },
  trainingPlanBadgeText:{ minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",fontSize:10.5,fontFamily:"var(--z-font-mono)",fontWeight:600,letterSpacing:"0.06em",textTransform:"uppercase" },
  setupCard:   { background:"var(--z-panel)",border:"1px solid rgba(var(--z-amber-rgb), 0.25)",borderRadius:10,padding:16,marginBottom:4 },
  setupTop:    { display:"flex",alignItems:"center",gap:8,marginBottom:10 },
  pulse:       { width:6,height:6,borderRadius:"50%",background:"var(--z-amber)",display:"inline-block",animation:"pulse 2s ease-in-out infinite" },
  setupLabel:  { fontSize:13,letterSpacing:"0.14em",color:"var(--z-amber)",fontFamily:"monospace",fontWeight:700 },
  setupDesc:   { fontSize:13,color:"var(--z-muted)",lineHeight:1.6,marginBottom:14,fontFamily:"monospace" },
  setupBtn:    { display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",padding:"11px 14px",background:"rgba(var(--z-accent-rgb), 0.06)",border:"1px solid rgba(var(--z-accent-rgb), 0.2)",borderRadius:7,color:"var(--z-accent)",fontSize:13,letterSpacing:"0.08em",cursor:"pointer",fontFamily:"monospace",fontWeight:700 },
  focusCard:   { background:"var(--z-card)",border:"1px solid var(--z-border)",borderRadius:9,padding:16,position:"relative" },
  focusAccentLine:{ position:"absolute",top:0,left:0,width:132,height:2,background:"linear-gradient(90deg, var(--z-amber), rgba(var(--z-amber-rgb), 0))",borderRadius:2 },
  focusTop:    { display:"flex",alignItems:"center",gap:16 },
  focusText:   { flex:1,minWidth:0 },
  focusSub:    { fontSize:11,color:"var(--z-muted)",letterSpacing:"0.06em",marginBottom:4 },
  focusKicker: { fontSize:11,color:"var(--z-dim)",letterSpacing:"0.16em",fontFamily:"var(--z-font-mono)",fontWeight:500,marginBottom:14 },
  focusTitle:  { fontSize:22,fontFamily:"var(--z-font-serif)",fontWeight:400,color:"var(--z-t1)",lineHeight:1.12,marginBottom:8 },
  focusCopy:   { fontSize:12,color:"var(--z-t2)",lineHeight:1.55,margin:0 },
  gaugeWrap:   { position:"relative",width:132,height:132,flexShrink:0 },
  gaugeCenter: { position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:3 },
  gaugeValue:  { fontSize:34,fontFamily:"var(--z-font-mono)",fontWeight:500,color:"var(--z-t1)",lineHeight:0.98 },
  gaugeSub:    { fontSize:10,color:"var(--z-dim)",letterSpacing:"0.1em",fontFamily:"var(--z-font-mono)" },
  gaugeBand:   { fontSize:10,letterSpacing:"0.14em",fontFamily:"var(--z-font-mono)",fontWeight:700 },
  signalStrip: { display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8,marginTop:14,paddingTop:14,borderTop:"1px solid var(--z-border-muted)" },
  signalMini:  { minWidth:0,textAlign:"center",position:"relative" },
  signalTopLine:{ display:"inline-flex",alignItems:"center",justifyContent:"center",gap:5,minHeight:22 },
  signalIcon:  { display:"inline-flex",alignItems:"center",height:16 },
  signalValueWrap:{ display:"flex",alignItems:"baseline",gap:2 },
  signalValue: { display:"block",fontSize:17,fontWeight:600,fontFamily:"var(--z-font-mono)",lineHeight:1.1 },
  signalUnit:  { fontSize:9,color:"var(--z-dim)",fontFamily:"var(--z-font-mono)" },
  signalLabelRow:{ display:"flex",alignItems:"center",justifyContent:"center",gap:4,minWidth:0,marginTop:4 },
  signalLabel: { display:"block",minWidth:0,fontSize:9,color:"var(--z-muted)",letterSpacing:"0.03em",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",textAlign:"center" },
  signalInfoBtn:{ width:13,height:13,borderRadius:"50%",display:"inline-flex",alignItems:"center",justifyContent:"center",background:"transparent",border:"1px solid",fontSize:8,lineHeight:1,fontFamily:"var(--z-font-mono)",padding:0,cursor:"pointer",flexShrink:0 },
  signalHint:  { position:"absolute",bottom:"calc(100% + 8px)",width:"min(238px, calc(100vw - 48px))",padding:"10px 11px",borderRadius:10,border:"1px solid var(--z-border-muted)",background:"var(--z-panel)",color:"var(--z-muted)",boxShadow:"0 16px 34px rgba(0,0,0,0.34)",fontSize:11,lineHeight:1.45,fontFamily:"var(--z-font-mono)",letterSpacing:"0.01em",zIndex:70,textAlign:"left" },
  scoreGrid:   { display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 },
  sCard:       { background:"var(--z-card)",border:"1px solid var(--z-border)",borderRadius:9,padding:"14px 14px 13px" },
  sVal:        { display:"block",fontSize:26,fontFamily:"monospace",fontWeight:500,lineHeight:1 },
  sStatus:     { fontSize:10,letterSpacing:"0.1em",fontFamily:"monospace",fontWeight:700,padding:"2px 6px",borderRadius:4,border:"1px solid",flexShrink:0,marginTop:2 },
  sLabel:      { display:"block",fontSize:10,color:"var(--z-label)",letterSpacing:"0.09em",fontFamily:"monospace",marginTop:8,marginBottom:3,textTransform:"uppercase" },
  sHint:       { display:"block",fontSize:10,color:"var(--z-dim)",letterSpacing:"0.04em",lineHeight:1.35,marginBottom:4 },
  sTrack:      { height:4,background:"var(--z-border-muted)",borderRadius:2,overflow:"hidden" },
  sFill:       { height:"100%",borderRadius:1 },
  loadSection: { display:"flex",flexDirection:"column",gap:8 },
  loadCard:    { background:"var(--z-card)",border:"1px solid var(--z-border)",borderRadius:9,padding:"14px 16px 12px" },
  loadLegend:  { display:"flex",alignItems:"center",gap:14,marginBottom:10 },
  legendItem:  { display:"inline-flex",alignItems:"center",gap:6,fontSize:10,color:"var(--z-muted)",fontFamily:"var(--z-font-mono)",letterSpacing:"0.02em" },
  legendMark:  { display:"inline-block",height:8 },
  loadChart:   { display:"block",marginBottom:10 },
  loadNote:    { fontSize:11,color:"var(--z-muted)",lineHeight:1.5,margin:"10px 0 0" },
  // Weekly block
  weekBlock:   { background:"var(--z-card)",border:"1px solid var(--z-border)",borderRadius:9,padding:"14px 14px",marginBottom:0 },
  weekHeader:  { display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12 },
  weekTitle:   { fontSize:11,letterSpacing:"0.14em",color:"var(--z-dim)",fontFamily:"monospace",fontWeight:700 },
  weekId:      { fontSize:11,color:"var(--z-muted)",fontFamily:"monospace",letterSpacing:"0.08em" },
  weekStats:   { display:"flex",alignItems:"center",gap:0,justifyContent:"space-around" },
  weekStat:    { display:"flex",flexDirection:"column",alignItems:"center",gap:3,flex:1 },
  weekStatVal: { fontSize:20,fontFamily:"var(--z-font-serif)",fontWeight:400,lineHeight:1 },
  weekStatUnit:{ fontSize:10,color:"var(--z-dim)",fontFamily:"monospace",letterSpacing:"0.06em" },
  weekStatLabel:{ fontSize:10,color:"var(--z-dim)",letterSpacing:"0.1em",fontFamily:"monospace",textAlign:"center" },
  // Actions
  actionList:  { display:"flex",flexDirection:"column",gap:8,marginBottom:6 },
  actionBtn:   { display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 14px",background:"var(--z-card)",border:"1px solid var(--z-border)",borderRadius:9,cursor:"pointer",color:"var(--z-muted)",textAlign:"left" },
  actionLeft:  { display:"flex",alignItems:"center",gap:12 },
  actionIconWrap: { width:34,height:34,borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 },
  actionLabel: { display:"block",fontSize:13,color:"var(--z-t1)",fontFamily:"monospace",marginBottom:2 },
  actionHint:  { display:"block",fontSize:11,color:"var(--z-muted)",letterSpacing:"0.08em",fontFamily:"monospace" },
  todayPlanStatus:{ fontSize:10,border:"1px solid",borderRadius:4,padding:"2px 7px",fontFamily:"var(--z-font-mono)",letterSpacing:"0.06em",whiteSpace:"nowrap",textTransform:"uppercase" },
  supportAction:{ width:"100%",marginTop:10,padding:"9px 11px",display:"flex",alignItems:"center",justifyContent:"space-between",borderRadius:7,border:"1px solid color-mix(in srgb, var(--z-accent) 28%, transparent)",background:"color-mix(in srgb, var(--z-accent) 7%, transparent)",color:"var(--z-accent)",fontSize:11,fontFamily:"var(--z-font-mono)",letterSpacing:"0.04em",cursor:"pointer" },
  motto:       { textAlign:"center",fontSize:10,color:"var(--z-dim)",letterSpacing:"0.08em",fontFamily:"monospace",paddingTop:8,paddingBottom:4 },
  mondayBanner:{ background:"rgba(var(--z-purple-rgb), 0.06)",border:"1px solid rgba(var(--z-purple-rgb), 0.2)",borderRadius:10,padding:"12px 14px",marginBottom:16 },
};

const PR = {
  page:    { padding:"16px 16px 0" },
  steps:   { display:"flex",marginBottom:24 },
  stepItem:{ flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:5 },
  dot:     { width:24,height:24,borderRadius:"50%",border:"1px solid",display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.3s" },
  title:   { fontSize:22,fontFamily:"var(--z-font-serif)",fontWeight:400,color:"var(--z-t1)",marginBottom:6 },
  sub:     { fontSize:13,color:"var(--z-muted)",lineHeight:1.6,fontFamily:"monospace",marginBottom:20 },
  lbl:     { fontSize:12,letterSpacing:"0.12em",color:"var(--z-label)",fontFamily:"monospace",fontWeight:600 },
  g2:      { display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:14 },
  inp:     { width:"100%",background:"var(--z-panel)",border:"1px solid var(--z-border-muted)",borderRadius:7,color:"var(--z-t1)",fontSize:14,padding:"10px 12px",outline:"none",fontFamily:"monospace",boxSizing:"border-box" },
  optBtn:  { padding:"10px 8px",background:"transparent",border:"1px solid",borderRadius:7,cursor:"pointer",letterSpacing:"0.04em",fontFamily:"monospace",transition:"all 0.15s",textAlign:"center" },
  nav:     { display:"flex",gap:8,marginTop:24,paddingTop:16,borderTop:"1px solid var(--z-border)" },
  backBtn: { padding:"11px 16px",background:"transparent",border:"1px solid var(--z-border-muted)",borderRadius:7,color:"var(--z-muted)",fontSize:13,letterSpacing:"0.1em",cursor:"pointer",fontFamily:"monospace" },
  nextBtn: { flex:1,padding:"11px",background:"rgba(var(--z-accent-rgb), 0.08)",border:"1px solid rgba(var(--z-accent-rgb), 0.25)",borderRadius:7,color:"var(--z-accent)",fontSize:13,letterSpacing:"0.1em",fontFamily:"monospace",fontWeight:700,transition:"opacity 0.2s" },
};
