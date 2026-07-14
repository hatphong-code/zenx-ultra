import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "../firebase";
import { useLang } from "../lib/i18n";
import { getAthleteProfile } from "../lib/db/profileDb";
import { ensureUserDoc } from "../lib/db/userDb";
import { getRaces } from "../lib/db/userRaceDb";
import { getRecentWeeklySignals, aggregateWeekFromSessionSignals, getActivePlan, getWeeklySignalsRecent, enrichStrengthActivity, writeWeeklySignalsFromSessionSignals } from "../lib/db/trainingDb";
import { detectTrainingBlock } from "../lib/engines/blockEngine";
import BlockBadge from "../components/ui/BlockBadge";
import { computeInjuryPreventionSignal, computeWeeklyFeatures } from "../lib/engines/signalEngine";
import { buildHomeLoadInsight, buildHomeWeekSeries, selectHomeOverviewContext } from "../lib/engines/homeOverviewEngine";
import { buildHomeActions } from "../lib/engines/homeActionEngine";
import { matchPlanToActuals } from "../lib/engines/planEngine";
import { getActivitiesForDisplay, getSessionSignalsRecent } from "../lib/db/integrationDb";
import { aggregateAthleteQuals, QUAL_SYSTEMS, getQualBadges, UTMB_CAT_COLOR } from "../lib/engines/qualificationSystems.js";
import { toNum, getWeekId } from "../lib/utils";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import LangToggle    from "../components/ui/LangToggle";
import SectionLabel  from "../components/ui/SectionLabel";
import { ActionText, HelperText, Kicker, MetricLabel, MetricValue } from "../components/ui";
import { localizePlanNote } from "../lib/i18n/planNotes";
import { theme } from "../lib/theme/tokens";
import { applyThemeVars } from "../lib/theme/applyThemeVars";
import { useTheme } from "../lib/theme/ThemeProvider";
import { resolvePrimaryRace } from "../lib/domain/raceCampaign";
import { buildRaceDayIntelFeed } from "../lib/engines/raceDayIntelEngine";

const TrainingPage = lazy(() => import("./TrainingPage"));
const RacePage = lazy(() => import("./RacePage"));
const GearPage = lazy(() => import("./GearPage"));
const CoachPage = lazy(() => import("./CoachPage"));
const AthleteProfilePage = lazy(() => import("./ProfilePage"));

// â”€â”€ Icons â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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
  // Sync icon ? used in header sync pill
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
  return d.toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US");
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

function userDisplayName(user) {
  const fullName = user?.displayName?.trim();
  if (fullName) return fullName;
  const emailName = user?.email?.split("@")?.[0]?.trim();
  return emailName || "Athlete";
}

function selectTargetRace(races = [], now = new Date()) {
  return resolvePrimaryRace(races, now);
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
  return { ...tk, mode, navDim: mode === "light" ? "var(--z-nav-warm-dim)" : "var(--z-dim)" };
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

const STRENGTH_ENRICH_OPTIONS = [
  ["legs", "L", "Legs"],
  ["core", "C", "Core"],
  ["calves", "V", "Calves"],
  ["glutes", "G", "Glutes"],
  ["posterior_chain", "P", "Posterior"],
  ["upper", "U", "Upper"],
  ["mobility", "M", "Mobility"],
  ["full_body", "F", "Full Body"],
];

function isStrengthActivity(activity) {
  const raw = [
    activity?.activityType,
    activity?.type,
    activity?.sportType,
    activity?.rawType,
  ].filter(Boolean).join(" ").toLowerCase();
  return raw.includes("strength") || raw.includes("weighttraining") || raw.includes("weight_training");
}

function needsStrengthFocus(activity) {
  const focus = activity?.strengthFocus ?? activity?.userEnrichment?.strengthFocus ?? [];
  return isStrengthActivity(activity) && (!Array.isArray(focus) || focus.length === 0);
}

function activityStartDate(activity) {
  // Keep Dashboard aligned with Training History: prefer UTC startDate first.
  return timestampToDate(activity?.startDate) ?? timestampToDate(activity?.startDateLocal) ?? timestampToDate(activity?.date);
}

function isBeforeToday(activity) {
  const date = activityStartDate(activity);
  if (!date) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date < today;
}

function strengthFocusLabel(key, lang = "en") {
  const labels = {
    legs: lang === "vi" ? "Chân" : "Legs",
    core: lang === "vi" ? "Core" : "Core",
    calves: lang === "vi" ? "Bắp chân" : "Calves",
    glutes: lang === "vi" ? "Mông" : "Glutes",
    posterior_chain: lang === "vi" ? "Chuỗi sau" : "Posterior",
    upper: lang === "vi" ? "Thân trên" : "Upper",
    mobility: lang === "vi" ? "Mobility" : "Mobility",
    full_body: lang === "vi" ? "Toàn thân" : "Full Body",
  };
  return labels[key] ?? key;
}

// â”€â”€ Provider Sync Pill â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Shows provider logo in header with spinning green ring when syncing.
// Forward-compatible: add Garmin/COROS logo when those providers go live.

const PROVIDER_LOGO = {
  strava: {
    bg: "var(--z-brand-strava)",
    svg: (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
        <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169"/>
      </svg>
    ),
  },
  garmin: {
    bg: "var(--z-brand-garmin)",
    svg: <span style={{ fontSize: "var(--z-text-xs)", fontWeight: 700, color: "var(--z-white)", lineHeight: 1 }}>G</span>,
  },
  coros: {
    bg: "var(--z-brand-coros)",
    svg: <span style={{ fontSize: "var(--z-text-xs)", fontWeight: 700, color: "var(--z-white)", lineHeight: 1 }}>C</span>,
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
        display: "flex", alignItems: "center", gap: "var(--z-space-15)",
        padding: "var(--z-space-1) var(--z-space-25) var(--z-space-1) var(--z-space-1)",
        borderRadius: "var(--z-radius-pill)",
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
        {/* Spinning green ring only when syncing */}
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
        {/* Done pulse ring after sync */}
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
      <span style={{ fontSize: "var(--z-text-xs)", color: pillColor, fontFamily:"var(--z-font-sans)", letterSpacing: "0.04em" }}>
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

// â”€â”€ Root Dashboard â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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
        // Fetch role ? only used to show/hide Admin link
        const snap = await getDoc(doc(db, "users", user.uid));
        if (snap.exists()) setUserRole(snap.data().role ?? null);
      } catch (e) {
        console.error("Dashboard init error:", e);
      } finally {
        setReady(true);
      }
    })();
  }, [user?.uid]);

  // â”€â”€ Auto-sync on app open â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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
                  style={{ ...S.userMenu, background: z.mode === "light" ? "var(--z-warm-card)" : "var(--z-bg)", borderColor: z.border }}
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
            <Suspense fallback={<SplashPanel />}>
              {tab === "overview" && <OverviewPage user={user} profile={profile} ready={ready} goTo={goToTab} syncStatus={syncStatus}/>}
              {tab === "training" && (hasProfile ? <TrainingPage uid={user?.uid} initialTab={navigationIntent?.subTab} initialSessionDraft={navigationIntent?.sessionDraft} initialHistoryView={navigationIntent?.historyView} initialActivityTypeFilter={navigationIntent?.activityTypeFilter} onCoachTrigger={() => goToTab("coach", { subTab:"plan" })}/> : <Gate label="Signal Engine" goTo={goToTab}/>)}
              {tab === "race"     && (hasProfile ? <RacePage     uid={user?.uid} initialTab={navigationIntent?.subTab} initialRaceId={navigationIntent?.raceId}/> : <Gate label="Race Intelligence" goTo={goToTab}/>)}
              {tab === "coach"    && (hasProfile ? <CoachPage    uid={user?.uid} initialTab={navigationIntent?.subTab ?? "week"} initialPrompt={navigationIntent?.initialPrompt}/> : <Gate label="AI Coach" goTo={goToTab}/>)}
              {tab === "gear"     && (hasProfile ? <GearPage     uid={user?.uid} athleteProfile={profile}/> : <Gate label="Gear Engine" goTo={goToTab}/>)}
              {tab === "profile"  && (
                <>
                  {ready ? (
                    <AthleteProfilePage
                      uid={user?.uid}
                      user={user}
                      existing={profile}
                      onSaved={p => setProfile(p)}
                    />
                  ) : (
                    <SplashPanel />
                  )}
                </>
              )}
            </Suspense>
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

// â”€â”€ Score card status helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function scoreStatus(val, invert = false, t = null) {
  const bands = t?.common?.scoreBands ?? {};
  const high = invert ? val <= 30 : val >= 75;
  const mid  = invert ? val <= 55 : val >= 45;
  if (high) return { label: bands.optimal ?? "OPTIMAL", col: "var(--z-accent)" };
  if (mid)  return { label: bands.watch ?? "WATCH", col: "var(--z-amber)" };
  return { label: bands.critical ?? "CRITICAL", col: "var(--z-red)" };
}

// â”€â”€ Overview â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

function ApfBadge({ assessment, lang }) {
  if (!assessment) return null;
  const active = assessment.status === "active";
  const color = active ? "var(--z-accent)" : "var(--z-dim)";
  return (
    <div style={{ display:"inline-flex", alignItems:"center", gap:"var(--z-space-2)", marginTop:"var(--z-space-2)", padding:"var(--z-space-1) var(--z-space-2)", borderRadius:"var(--z-radius-sm)", border:`1px solid color-mix(in srgb, ${color} 25%, transparent)`, background:`color-mix(in srgb, ${color} 6%, transparent)` }}>
      <span style={{ color, fontSize:"var(--z-text-xs)", fontFamily:"var(--z-font-sans)", letterSpacing:"0.1em" }}>APF ? {String(assessment.tier).toUpperCase()}</span>
      <span style={{ color:"var(--z-t1)", fontSize:"var(--z-text-md)", fontFamily:"var(--z-font-serif)" }}>{assessment.score}</span>
      <span style={{ color:"var(--z-dim)", fontSize:"var(--z-text-xs)", fontFamily:"var(--z-font-sans)" }}>{active ? assessment.dataFreshness?.confidence?.toUpperCase() : (lang === "vi" ? "ĐANG THU THẬP" : "COLLECTING")}</span>
    </div>
  );
}

function OverviewPage({ user, profile, ready, goTo, syncStatus }) {
  const { t, lang }  = useLang();
  const f      = profile?._features;
  const name   = userDisplayName(user);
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
  const [pendingStrengthFocus, setPendingStrengthFocus] = useState([]);
  const [strengthFocusDrafts, setStrengthFocusDrafts] = useState({});
  const [strengthFocusSaving, setStrengthFocusSaving] = useState(null);
  const [strengthFocusRefreshKey, setStrengthFocusRefreshKey] = useState(0);

  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    if (!user?.uid || !profile) {
      setPendingStrengthFocus([]);
      return;
    }
    let cancelled = false;
    getActivitiesForDisplay(db, user.uid, 30)
      .then(activities => {
        if (cancelled) return;
        setPendingStrengthFocus(activities.filter(needsStrengthFocus));
      })
      .catch(() => {
        if (!cancelled) setPendingStrengthFocus([]);
      });
    return () => { cancelled = true; };
  }, [user?.uid, profile, syncStatus?.status, syncStatus?.lastAt, strengthFocusRefreshKey]);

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
    // Live aggregate for current week ? always up-to-date regardless of saved signal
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
    // Merge: live activity metrics + saved context (sleep/stress) ? recompute features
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
  const injuryPrevention = computeInjuryPreventionSignal(overviewWeeks, f ?? {});
  const contextualActions = buildHomeActions({
    adherence: homeAdherence,
    races: upcomingRaces,
    currentWeekId,
    completedWeeks: recentWeeks,
    homeReadiness,
  });
  const racePlanContext = buildHomeRacePlanContext({ activePlan, races: upcomingRaces, currentWeekId });
  const raceDayIntel = buildRaceDayIntelFeed({
    races: upcomingRaces,
    weeklyFeatures: effectiveWeek?._features ?? {},
    now: new Date(),
  });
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
        completedWeekId: focusWeek?.weekId ?? "?",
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
        focusWeek?.weekId ?? "?",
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
  const openRaceDayIntel = signal => {
    if (signal.action === "view_coach") {
      goTo("coach", { subTab: "chat" });
      return;
    }
    const subTab = signal.action === "view_prediction"
      ? "predict"
      : signal.action === "review_update"
        ? "journey"
        : "prepare";
    goTo("race", { subTab, raceId: raceDayIntel.raceId });
  };
  const saveDashboardStrengthFocus = async activity => {
    const selected = strengthFocusDrafts[activity.id] ?? [];
    if (!selected.length) return;
    setStrengthFocusSaving(activity.id);
    try {
      await enrichStrengthActivity(user.uid, activity.id, { strengthFocus: selected });
      const d = activityStartDate(activity) ?? new Date();
      await writeWeeklySignalsFromSessionSignals(user.uid, getWeekId(d)).catch(() => null);
      aggregateWeekFromSessionSignals(user.uid, currentWeekId)
        .then(agg => { if (agg) setLiveWeekAgg(agg); })
        .catch(() => {});
      setPendingStrengthFocus(prev => prev.filter(item => item.id !== activity.id));
      setStrengthFocusDrafts(prev => {
        const next = { ...prev };
        delete next[activity.id];
        return next;
      });
      setStrengthFocusRefreshKey(v => v + 1);
    } catch (e) {
      console.warn("save dashboard strength focus", e);
    } finally {
      setStrengthFocusSaving(null);
    }
  };
  const overdueStrengthFocus = pendingStrengthFocus.filter(isBeforeToday);
  const freshStrengthFocus = pendingStrengthFocus.filter(activity => !isBeforeToday(activity));
  const updateStrengthDraft = (activityId, value) => {
    setStrengthFocusDrafts(prev => ({ ...prev, [activityId]: value }));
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
            <motion.div style={{ marginTop: "var(--z-space-25)" }} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
              <TrainingPlanBadge context={racePlanContext} t={t} />
            </motion.div>
          ) : blockResult && (
            <motion.div style={{ marginTop: "var(--z-space-25)" }} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
              <BlockBadge blockResult={blockResult} t={t} fontFamily="var(--z-font-sans)" />
            </motion.div>
          )}
          <ApfBadge assessment={profile?.apfAssessment} lang={lang} />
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

      {/* Monday banner ? new week plan prompt */}
      <AnimatePresence>
        {showBanner && (
          <motion.div
            style={P.mondayBanner}
            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
          >
            <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:"var(--z-space-2)" }}>
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", alignItems:"center", gap:"var(--z-space-15)", marginBottom: "var(--z-space-15)" }}>
                  <span style={{ width:5, height:5, borderRadius:"50%", background:"var(--z-purple)", display:"inline-block" }}/>
                  <span style={{ fontSize:"var(--z-text-sm)", letterSpacing:"0.14em", color:"var(--z-purple)", fontFamily:"var(--z-font-sans)", fontWeight:700 }}>
                    {t.mondayBanner.title}
                  </span>
                </div>
                <p style={{ fontSize:"var(--z-text-md)", color:"var(--z-muted)", fontFamily:"var(--z-font-sans)", lineHeight:1.6, margin:"var(--z-space-0)", marginBottom:"var(--z-space-25)" }}>
                  {t.mondayBanner.desc}
                </p>
                <button
                  style={{ padding:"var(--z-space-2) var(--z-space-3)", background:"rgba(var(--z-purple-rgb), 0.1)", border:"1px solid rgba(var(--z-purple-rgb), 0.25)", borderRadius:"var(--z-radius-sm)", color:"var(--z-purple)", fontSize:"var(--z-text-md)", letterSpacing:"0.08em", fontFamily:"var(--z-font-sans)", fontWeight:700, cursor:"pointer" }}
                  onClick={() => goTo("coach", "week")}
                >
                  {t.mondayBanner.cta}
                </button>
              </div>
              <button
                style={{ background:"none", border:"none", color:"var(--z-dim)", cursor:"pointer", fontSize:"var(--z-text-lg)", padding:"var(--z-space-0)", lineHeight:1, flexShrink:0 }}
                onClick={() => setShowBanner(false)}
              >×</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <StrengthFocusNudge
        activities={freshStrengthFocus}
        drafts={strengthFocusDrafts}
        onDraftChange={updateStrengthDraft}
        onSave={saveDashboardStrengthFocus}
        savingId={strengthFocusSaving}
        lang={lang}
        onOpenHistory={() => goTo("training", { subTab: "history", historyView: "activities", activityTypeFilter: "strength" })}
      />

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

          {raceDayIntel.active && (
            <RaceDayIntelFeed feed={raceDayIntel} lang={lang} onAction={openRaceDayIntel} />
          )}



          {todayPlanItems.length > 0 && (
            <TodayPlanSection
              items={todayPlanItems}
              supportActions={contextualActions.supportActions}
              t={t}
              lang={lang}
              onAction={openContextAction}
            />
          )}

          <SectionLabel variant="underline" hint={t.overview.engineScoresHint}>{t.profile.engineScores}</SectionLabel>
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
            <SectionLabel>{(t.overview.trainingLoad8 || "TRAINING LOAD ? 8 WEEKS").replace(/\b8\b/, "12")}</SectionLabel>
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
              {injuryPrevention.status !== "insufficient_data" && (
                <div style={{ marginTop:"var(--z-space-25)", padding:"var(--z-space-2) var(--z-space-25)", borderRadius:"var(--z-radius-sm)", border:`1px solid ${injuryPrevention.status === "high" ? "rgba(var(--z-red-rgb), 0.28)" : injuryPrevention.status === "caution" ? "rgba(var(--z-amber-rgb), 0.28)" : "rgba(var(--z-accent-rgb), 0.22)"}`, color:injuryPrevention.status === "high" ? "var(--z-red)" : injuryPrevention.status === "caution" ? "var(--z-amber)" : "var(--z-accent)", fontSize:"var(--z-text-xs)", fontFamily:"var(--z-font-sans)", lineHeight:1.5 }}>
                  LOAD BALANCE {injuryPrevention.loadBalanceScore}/100 ? ACWR {injuryPrevention.acwr} ? {injuryPrevention.recommendation.replace(/_/g, " ").toUpperCase()}
                </div>
              )}
            </motion.div>
          </section>

          {actionsReady && (overdueStrengthFocus.length > 0 || contextualActions.nextActions.length > 0) && (
            <>
              <SectionLabel>{t.overview.nextActions}</SectionLabel>
              <StrengthFocusNudge
                activities={overdueStrengthFocus}
                drafts={strengthFocusDrafts}
                onDraftChange={updateStrengthDraft}
                onSave={saveDashboardStrengthFocus}
                savingId={strengthFocusSaving}
                lang={lang}
                overdue
                onOpenHistory={() => goTo("training", { subTab: "history", historyView: "activities", activityTypeFilter: "strength" })}
              />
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
                          <ActionText transform="none" style={P.actionLabel}>{copy.label}</ActionText>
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

function RaceDayIntelFeed({ feed, lang, onAction }) {
  const isVi = lang === "vi";
  const copy = {
    race_update: [isVi ? "RACE VỪA CẬP NHẬT" : "RACE UPDATE", isVi ? "Thông tin quan trọng đã thay đổi. Xem và xác nhận trước khi khóa chiến lược." : "Critical race information changed. Review it before locking strategy."],
    readiness_risk: [isVi ? "READINESS CẦN CHÚ Ý" : "READINESS NEEDS ATTENTION", isVi ? `Xác suất hoàn thành hiện tại ${feed.signals.find(s => s.id === "readiness_risk")?.value}%. Ưu tiên quyết định an toàn.` : `Current finish probability is ${feed.signals.find(s => s.id === "readiness_risk")?.value}%. Prioritize a safe decision.`],
    cutoff_risk: [isVi ? "CUTOFF ĐANG SÁT" : "TIGHT CUTOFF", isVi ? "Biên cutoff dưới một giờ. Cần khóa pacing theo checkpoint." : "Cutoff margin is under one hour. Lock checkpoint pacing."],
    protect_recovery: [isVi ? "BẢO VỆ HỒI PHỤC" : "PROTECT RECOVERY", isVi ? "Mệt mỏi đang cao. Không cố nhồi thêm thể lực sát race." : "Fatigue is elevated. Do not chase extra fitness this close to race day."],
    gear_incomplete: [isVi ? "GEAR CHƯA HOÀN TẤT" : "GEAR INCOMPLETE", isVi ? `Còn ${feed.signals.find(s => s.id === "gear_incomplete")?.value} mục bắt buộc chưa xác nhận.` : `${feed.signals.find(s => s.id === "gear_incomplete")?.value} mandatory item(s) remain unchecked.`],
    weather_stale: [isVi ? "CẦN CẬP NHẬT THỜI TIẾT" : "REFRESH WEATHER", isVi ? "Snapshot thời tiết chưa có hoặc đã quá 24 giờ." : "Weather snapshot is missing or more than 24 hours old."],
    weather_risk: [isVi ? "RỦI RO THỜI TIẾT" : "WEATHER RISK", isVi ? "Nhiệt độ hoặc khả năng mưa cần điều chỉnh gear và hydration." : "Heat or rain probability requires gear and hydration adjustment."],
    readiness_snapshot: [isVi ? "CHỐT READINESS" : "READINESS SNAPSHOT", isVi ? "Kiểm tra dự báo hiện tại và xác định các khoảng trống còn xử lý được." : "Review the current prediction and close only the gaps that remain actionable."],
    strategy_lock: [isVi ? "KHÓA CHIẾN LƯỢC" : "LOCK STRATEGY", isVi ? "Khóa pacing, cutoff và fueling. Từ đây ưu tiên ổn định hơn thử nghiệm." : "Lock pacing, cutoff and fueling. Stability now matters more than experimentation."],
    final_checks: [isVi ? "KIỂM TRA CUỐI" : "FINAL CHECKS", isVi ? "Chuyển sang checklist, gear, thời tiết và logistics thiết yếu." : "Move to essential checklist, gear, weather and logistics."],
    race_eve: [isVi ? "RACE EVE" : "RACE EVE", isVi ? "Không thêm việc mới. Xác nhận gear, fueling và giờ xuất phát rồi nghỉ." : "Add nothing new. Confirm gear, fueling and start time, then rest."],
    race_day: [isVi ? "RACE DAY" : "RACE DAY", isVi ? "Thực thi kế hoạch đã khóa. Theo checkpoint và điều chỉnh bằng bằng chứng thực tế." : "Execute the locked plan. Follow checkpoints and adjust from real evidence."],
  };
  return (
    <motion.section style={{ ...P.card, border:"1px solid color-mix(in srgb, var(--z-indigo) 28%, var(--z-border-muted))" }} initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", marginBottom:"var(--z-space-25)" }}>
        <p style={{ ...P.focusKicker, margin:"var(--z-space-0)", color:"var(--z-indigo)" }}>{isVi ? "RACE-DAY INTELLIGENCE" : "RACE-DAY INTELLIGENCE"}</p>
        <span style={{ color:"var(--z-t1)", fontFamily:"var(--z-font-serif)", fontSize:"var(--z-text-lg)" }}>{feed.daysToRace === 0 ? "RACE DAY" : `D-${feed.daysToRace}`}</span>
      </div>
      <div style={{ color:"var(--z-muted)", fontSize:"var(--z-text-sm)", fontFamily:"var(--z-font-sans)", marginBottom:"var(--z-space-25)" }}>{feed.raceName}</div>
      <div style={{ display:"grid", gap:"var(--z-space-2)" }}>
        {feed.signals.map(signal => {
          const [title, description] = copy[signal.id] ?? [signal.id, ""];
          const color = signal.severity === "critical" ? "var(--z-red)" : signal.severity === "warning" ? "var(--z-amber)" : "var(--z-indigo)";
          return (
            <button key={signal.id} type="button" onClick={() => onAction(signal)} style={{
              width:"100%", textAlign:"left", padding:"var(--z-space-25) var(--z-space-25)", borderRadius:"var(--z-radius-sm)", cursor:"pointer",
              border:`1px solid color-mix(in srgb, ${color} 24%, var(--z-border-muted))`, background:`color-mix(in srgb, ${color} 5%, transparent)`,
            }}>
              <div style={{ color, fontSize:"var(--z-text-xs)", fontFamily:"var(--z-font-sans)", letterSpacing:"0.09em", marginBottom:"var(--z-space-05)" }}>{title}</div>
              <div style={{ color:"var(--z-muted)", fontSize:"var(--z-text-sm)", lineHeight:1.5 }}>{description}</div>
            </button>
          );
        })}
      </div>
    </motion.section>
  );
}

function TodayPlanSection({ items, supportActions, t, lang, onAction }) {
  const TYPE_COL = {
    easy:"var(--z-activity-easy)", long:"var(--z-accent)", tempo:"var(--z-amber)",
    interval:"var(--z-purple)", strength:"var(--z-muted)", crosstrain:"var(--z-activity-crosstrain)",
  };
  const supportByWorkout = new Map(supportActions.map(action => [action.workoutId, action]));

  return (
    <motion.section style={P.card} initial={{ opacity:0, y:6 }} animate={{ opacity:1, y:0 }}>
      <SectionLabel style={{ marginBottom:"var(--z-space-25)" }}>{t.overview.todayActivity}</SectionLabel>
      {items.map((item, index) => {
        const col = TYPE_COL[item.type] ?? "var(--z-dim)";
        const typeLabel = t.coach?.planTypes?.[item.type] ?? item.type;
        const supportAction = supportByWorkout.get(item.workoutId ?? `${item.day}-${item.type}`);
        const statusMeta = getTodayPlanStatusMeta(item, lang);
        return (
          <div key={item.workoutId ?? `${item.day}-${item.type}-${index}`} style={{ paddingTop:index ? "var(--z-space-3)" : "var(--z-space-0)", marginTop:index ? "var(--z-space-3)" : "var(--z-space-0)", borderTop:index ? "1px solid var(--z-border-muted)" : "none" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"var(--z-space-2)" }}>
              <span style={{ fontSize:"var(--z-text-sm)", color:col, fontFamily:"var(--z-font-sans)", letterSpacing:"0.08em", background:`color-mix(in srgb, ${col} 9%, transparent)`, border:`1px solid color-mix(in srgb, ${col} 25%, transparent)`, borderRadius:"var(--z-radius-sm)", padding:"var(--z-space-05) var(--z-space-2)" }}>
                {typeLabel.toUpperCase()}
              </span>
              {statusMeta && (
                <span style={{ ...P.todayPlanStatus, color:statusMeta.color, borderColor:`color-mix(in srgb, ${statusMeta.color} 24%, transparent)`, background:`color-mix(in srgb, ${statusMeta.color} 7%, transparent)` }}>
                  {statusMeta.label}
                </span>
              )}
            </div>
            <div style={{ display:"flex", gap:"var(--z-space-4)", flexWrap:"wrap" }}>
              {item.targetKm > 0 && <PlanMetric value={item.targetKm} unit="km" />}
              {item.targetDurationMin > 0 && <PlanMetric value={item.targetDurationMin} unit={t.training.minuteShort} />}
              {item.targetVertM > 0 && <PlanMetric value={`+${item.targetVertM}`} unit="m D+" />}
            </div>
            {item.note && <p style={{ fontSize:"var(--z-text-md)", color:"var(--z-muted)", fontFamily:"var(--z-font-sans)", lineHeight:1.65, margin:"var(--z-space-2) var(--z-space-0) var(--z-space-0)" }}>{localizePlanNote(item.note, lang)}</p>}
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
  const suffix = actualLabel ? ` ? ${actualLabel}` : "";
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
  return <div><span style={{ fontSize:"var(--z-text-xl)", fontFamily:"var(--z-font-serif)", color:"var(--z-t1)" }}>{value}</span><span style={{ fontSize:"var(--z-text-sm)", color:"var(--z-dim)", fontFamily:"var(--z-font-sans)", marginLeft:3 }}>{unit}</span></div>;
}

function WeekStat({ value, unit, label, valueCol }) {
  return (
    <div style={P.weekStat}>
    <div style={{ display: "flex", alignItems: "baseline", gap: "var(--z-space-05)" }}>
        <MetricValue style={{ ...P.weekStatVal, color: valueCol ?? "var(--z-t1)" }}>{value}</MetricValue>
        <MetricLabel style={P.weekStatUnit}>{unit}</MetricLabel>
      </div>
      <MetricLabel style={P.weekStatLabel}>{label}</MetricLabel>
    </div>
  );
}
function WeekStatDivider() {
  return <div style={{ width: 1, height: 32, background: "var(--z-border-muted)", flexShrink: 0 }} />;
}

function StrengthFocusChipGroup({ activityId, values, onChange, lang }) {
  const selected = new Set(values);
  return (
    <div style={P.strengthChipGroup}>
      {STRENGTH_ENRICH_OPTIONS.map(([key, icon]) => {
        const on = selected.has(key);
        return (
          <button
            key={key}
            type="button"
            onClick={() => {
              const next = new Set(selected);
              on ? next.delete(key) : next.add(key);
              onChange(activityId, Array.from(next));
            }}
            style={{
              ...P.strengthChip,
              borderColor: on ? "color-mix(in srgb, var(--z-indigo) 55%, transparent)" : "var(--z-border-muted)",
              color: on ? "var(--z-indigo)" : "var(--z-dim)",
              background: on ? "color-mix(in srgb, var(--z-indigo) 9%, transparent)" : "transparent",
            }}
          >
            {icon} {on ? "✓ " : ""}{strengthFocusLabel(key, lang)}
          </button>
        );
      })}
    </div>
  );
}

function StrengthFocusNudge({ activities, drafts, onDraftChange, onSave, savingId, lang, overdue = false, onOpenHistory }) {
  if (!activities.length) return null;
  const visible = activities.slice(0, overdue ? 2 : 3);
  const title = overdue
    ? (lang === "vi" ? "CẦN BỔ SUNG NHÓM CƠ" : "STRENGTH FOCUS NEEDED")
    : (lang === "vi" ? "STRENGTH VỪA ĐỒNG BỘ" : "SYNCED STRENGTH WORK");
  const desc = overdue
    ? (lang === "vi"
      ? "Một số bài sức mạnh từ ngày trước chưa có nhóm cơ. Bổ sung để Coach hiểu đúng tải hỗ trợ."
      : "Some previous strength sessions are missing muscle focus. Add it so Coach can read support load correctly.")
    : (lang === "vi"
      ? "Strava đã ghi nhận bài sức mạnh nhưng chưa có nhóm cơ. Bạn có thể bổ sung nhanh tại đây."
      : "Strava synced strength work without muscle focus. You can enrich it here.");

  return (
    <motion.section
      style={{
        ...P.strengthNudge,
        borderColor: overdue ? "rgba(var(--z-amber-rgb), 0.32)" : "rgba(var(--z-indigo-rgb), 0.26)",
      }}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div style={P.strengthNudgeTop}>
        <div>
          <Kicker as="p" style={{ ...P.strengthNudgeKicker, color: overdue ? "var(--z-amber)" : "var(--z-indigo)" }}>{title}</Kicker>
          <HelperText style={P.strengthNudgeDesc}>{desc}</HelperText>
        </div>
        {activities.length > visible.length && (
          <span style={P.strengthCount}>+{activities.length - visible.length}</span>
        )}
      </div>
      <div style={P.strengthActivityList}>
        {visible.map(activity => {
          const date = activityStartDate(activity);
          const selected = drafts[activity.id] ?? [];
          return (
            <div key={activity.id} style={P.strengthActivityCard}>
              <div style={P.strengthActivityHead}>
                <div style={{ minWidth: 0 }}>
                  <div style={P.strengthActivityName}>{activity.name ?? activity.title ?? (lang === "vi" ? "Bài sức mạnh" : "Strength session")}</div>
                  <div style={P.strengthActivityMeta}>
                    {date ? date.toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US", { day:"2-digit", month:"2-digit" }) : "—"}
                    {(activity.movingTimeSec || activity.durationSec) ? ` · ${Math.round((activity.movingTimeSec ?? activity.durationSec) / 60)}'` : ""}
                    {activity.calories ? ` · ${Math.round(activity.calories)} kcal` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!selected.length || savingId === activity.id}
                  onClick={() => onSave(activity)}
                  style={{
                    ...P.strengthSaveBtn,
                    opacity: selected.length && savingId !== activity.id ? 1 : 0.48,
                    cursor: selected.length && savingId !== activity.id ? "pointer" : "default",
                  }}
                >
                  {savingId === activity.id ? "..." : (lang === "vi" ? "LƯU" : "SAVE")}
                </button>
              </div>
              <StrengthFocusChipGroup
                activityId={activity.id}
                values={selected}
                onChange={onDraftChange}
                lang={lang}
              />
            </div>
          );
        })}
      </div>
      {onOpenHistory && (
        <button type="button" style={P.strengthHistoryBtn} onClick={onOpenHistory}>
          {lang === "vi" ? "LỊCH SỬ TẬP LUYỆN" : "TRAINING HISTORY"} <Ic.Chevron />
        </button>
      )}
    </motion.section>
  );
}

function SCard({ label, val, col, status, hint }) {
  return (
    <div style={P.sCard}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "var(--z-space-05)" }}>
        <span style={{ ...P.sVal, color: col }}>{val}</span>
        <span style={{ ...P.sStatus, color: status.col, borderColor: `color-mix(in srgb, ${status.col} 19%, transparent)`, background: `color-mix(in srgb, ${status.col} 5%, transparent)` }}>
          {status.label}
        </span>
      </div>
      <MetricLabel style={P.sLabel}>{label}</MetricLabel>
      {hint && <HelperText as="span" style={P.sHint}>{hint}</HelperText>}
      <div style={{ ...P.sTrack, marginTop: "var(--z-space-2)" }}>
        <motion.div style={{ ...P.sFill, background: col }}
          initial={{ width: 0 }} animate={{ width: `${Math.min(val, 100)}%` }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}/>
      </div>
    </div>
  );
}

// â”€â”€ Gate â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function Gate({ label, goTo }) {
  const { t } = useLang();
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:"55vh", gap:"var(--z-space-4)", padding:"var(--z-space-0) var(--z-space-6)" }}>
      <p style={{ fontSize:"var(--z-text-base)", color:"var(--z-dim)", letterSpacing:"0.16em", fontFamily:"var(--z-font-sans)" }}>{t.overview.engineLocked}</p>
      <p style={{ fontSize:"var(--z-text-xl)", color:"var(--z-dim)", fontFamily:"var(--z-font-serif)", textAlign:"center" }}>{label}</p>
      <p style={{ fontSize:"var(--z-text-base)", color:"var(--z-dim)", fontFamily:"var(--z-font-sans)", textAlign:"center" }}>{t.overview.requiresProfile}</p>
      <button style={gateBtn} onClick={() => goTo("profile")}>
        <span>{t.overview.setupBtn}</span><Ic.Chevron/>
      </button>
    </div>
  );
}
function SplashPanel() {
  return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", minHeight:"45vh" }}>
      <span style={{ fontSize:"var(--z-text-sm)", color:"var(--z-dim)", fontFamily:"var(--z-font-sans)", letterSpacing:"0.16em" }}>
        LOADING PROFILE
      </span>
    </div>
  );
}
const gateBtn = {
  display:"flex", alignItems:"center", justifyContent:"space-between",
  padding:"var(--z-space-25) var(--z-space-4)", background:"rgba(var(--z-accent-rgb), 0.06)",
  border:"1px solid rgba(var(--z-accent-rgb), 0.2)", borderRadius:"var(--z-radius-md)",
  color:"var(--z-accent)", fontSize:"var(--z-text-base)", letterSpacing:"0.08em",
  cursor:"pointer", fontFamily:"var(--z-font-sans)", fontWeight:600,
  width:"100%", maxWidth:280,
};

// â”€â”€ Race Qualifications Panel â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
/**
 * Athlete's qualification overview across all completed races.
 * Shows: UTMB Running Stones total, ITRA max points, WTM finishes, TOR points, ATM points.
 * Analogous to the UTMB "My Achievements" page ? runner sees journey + vision.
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
    <div style={{ textAlign:"center", padding:"var(--z-space-4) var(--z-space-0)",
      fontSize:"var(--z-text-sm)", color:"var(--z-dim)", fontFamily:"var(--z-font-sans)", letterSpacing:"0.1em" }}>
      ...
    </div>
  );

  if (!quals || quals.completedRaceCount === 0) return (
    <div style={{ background:"rgba(var(--z-bg-rgb), 0.15)", border:"1px dashed var(--z-border-muted)",
      borderRadius:"var(--z-radius-md)", padding:"var(--z-space-35)", marginBottom:"var(--z-space-4)", textAlign:"center" }}>
      <div style={{ fontSize:"var(--z-text-sm)", color:"var(--z-dim)", fontFamily:"var(--z-font-sans)",
        letterSpacing:"0.07em", marginBottom:"var(--z-space-1)" }}>
        {t.profile.noQuals ?? "No qualification data yet"}
      </div>
      <div style={{ fontSize:"var(--z-text-xs)", color:"var(--z-dim)", fontFamily:"var(--z-font-sans)", letterSpacing:"0.05em" }}>
        {t.profile.qualsHint ?? "Complete races linked to registry to track qualifications"}
      </div>
    </div>
  );

  // Build display cards for systems with data
  const cards = [];

  if (quals.utmb.stonesTotal > 0) {
    cards.push({
      system: "UTMB",
      icon:   "◆",
      color:  "var(--z-qual-utmb)",
      main:   quals.utmb.stonesTotal,
      unit:   "Running Stones",
      sub:    `${quals.utmb.races.length} race${quals.utmb.races.length > 1 ? "s" : ""}`,
      races:  quals.utmb.races.map(r => ({
        label: r.name,
        detail: `${r.category ?? ""} ◆${r.stones}`,
        year:  r.year,
        color: UTMB_CAT_COLOR[r.category] ?? "var(--z-qual-utmb)",
      })),
    });
  }

  if (quals.itra.pointsMax > 0) {
    cards.push({
      system: "ITRA",
      icon:   "★",
      color:  "var(--z-qual-itra)",
      main:   quals.itra.pointsMax,
      unit:   "ITRA Points (best)",
      sub:    `${quals.itra.races.length} qualified race${quals.itra.races.length > 1 ? "s" : ""}`,
      races:  quals.itra.races.map(r => ({
        label:  r.name,
        detail: `${r.points}pts ${r.rating ? `★${r.rating}` : ""}`,
        year:   r.year,
        color:  "var(--z-qual-itra)",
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
        detail: `${r.points}pts${r.tier ? ` ? ${r.tier}` : ""}`,
        year:   r.year,
        color:  "var(--z-amber)",
      })),
    });
  }

  if (quals.tor.pointsTotal > 0) {
    cards.push({
      system: "TOR",
      icon:   "◎",
      color:  "var(--z-purple)",
      main:   quals.tor.pointsTotal,
      unit:   "Tor des Géants pts",
      sub:    `${quals.tor.races.length} qualifier${quals.tor.races.length > 1 ? "s" : ""}`,
      races:  quals.tor.races.map(r => ({
        label:  r.name,
        detail: `${r.series ?? "TOR"} ? ${r.points}pts`,
        year:   r.year,
        color:  "var(--z-purple)",
      })),
    });
  }

  if (quals.wtm.count > 0) {
    cards.push({
      system: "WTM",
      icon:   "⛰",
      color:  "var(--z-qual-wtm)",
      main:   quals.wtm.count,
      unit:   "World Trail Major finish",
      sub:    quals.wtm.races.map(r => r.name).join(", "),
      races:  quals.wtm.races.map(r => ({
        label:  r.name,
        detail: "World Trail Major",
        year:   r.year,
        color:  "var(--z-qual-wtm)",
      })),
    });
  }

  if (!cards.length) return null;

  return (
    <div style={{ marginBottom:"calc(var(--z-space-4) + var(--z-space-1))" }}>
      <p style={{ fontSize:"var(--z-text-sm)", letterSpacing:"0.16em", color:"var(--z-dim)", fontFamily:"var(--z-font-sans)", marginBottom:"var(--z-space-2)", fontWeight:700 }}>{t.profile.qualifications ?? "RACE QUALIFICATIONS"}</p>

      {cards.map(card => (
        <QualCard key={card.system} card={card}/>
      ))}

      <div style={{ fontSize:"var(--z-text-xs)", color:"var(--z-dim)", fontFamily:"var(--z-font-sans)",
        letterSpacing:"0.05em", textAlign:"center", marginTop:"var(--z-space-15)" }}>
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
        borderRadius:"var(--z-radius-md)", padding:"var(--z-space-3) var(--z-space-35)", marginBottom:"var(--z-space-2)",
        cursor: card.races.length > 0 ? "pointer" : "default" }}
      onClick={() => card.races.length > 0 && setExpanded(p => !p)}
      whileTap={{ scale: 0.99 }}
    >
      <div style={{ display:"flex", alignItems:"center", gap:"var(--z-space-25)" }}>
        {/* Icon */}
        <div style={{ width:36, height:36, borderRadius:"var(--z-radius-md)", flexShrink:0,
          background:`color-mix(in srgb, ${card.color} 8%, transparent)`, border:`1px solid color-mix(in srgb, ${card.color} 19%, transparent)`,
          display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:"var(--z-text-lg)", color:card.color }}>
          {card.icon}
        </div>
        {/* Main value */}
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ display:"flex", alignItems:"baseline", gap:"var(--z-space-1)" }}>
            <span style={{ fontSize:"var(--z-text-2xl)", fontFamily:"var(--z-font-serif)",
              color:card.color, lineHeight:1 }}>
              {card.main}
            </span>
            <span style={{ fontSize:"var(--z-text-xs)", color:`color-mix(in srgb, ${card.color} 60%, transparent)`, fontFamily:"var(--z-font-sans)",
              letterSpacing:"0.06em" }}>
              {card.unit}
            </span>
          </div>
          <div style={{ fontSize:"var(--z-text-xs)", color:"var(--z-dim)", fontFamily:"var(--z-font-sans)",
            letterSpacing:"0.05em", marginTop: "var(--z-space-05)" }}>
            {card.sub}
          </div>
        </div>
        {/* System label */}
        <div style={{ fontSize:"var(--z-text-sm)", color:card.color, fontFamily:"var(--z-font-sans)",
          letterSpacing:"0.12em", fontWeight:700, flexShrink:0 }}>
          {card.system}
          {card.races.length > 0 && (
            <span style={{ fontSize:"var(--z-text-xs)", color:"var(--z-dim)", marginLeft:4 }}>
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
            <div style={{ borderTop:`1px solid color-mix(in srgb, ${card.color} 13%, transparent)`, marginTop:"var(--z-space-25)", paddingTop:"var(--z-space-2)" }}>
              {card.races.map((r, i) => (
                <div key={i} style={{ display:"flex", justifyContent:"space-between",
                  alignItems:"center", padding:"var(--z-space-1) var(--z-space-0)",
                  borderBottom: i < card.races.length-1 ? "1px solid var(--z-border)" : "none" }}>
                  <div>
                    <span style={{ fontSize:"var(--z-text-sm)", color:"var(--z-t2)", fontFamily:"var(--z-font-sans)" }}>
                      {r.label}
                    </span>
                    {r.year && (
                      <span style={{ fontSize:"var(--z-text-xs)", color:"var(--z-dim)", fontFamily:"var(--z-font-sans)",
                        marginLeft:6 }}>
                        {r.year}
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize:"var(--z-text-sm)", color:r.color, fontFamily:"var(--z-font-sans)",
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

// â”€â”€ ZenX Logo mark â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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
            fontSize="var(--z-text-xs)" fontFamily="var(--z-font-sans)">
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
              fontSize="var(--z-text-xs)" fontFamily="var(--z-font-sans)">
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

// â”€â”€ Styles â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const S = {
  root:        { height:"100vh",display:"flex",flexDirection:"column",background:"var(--z-bg)",color:"var(--z-t1)",fontFamily:"var(--z-font-sans)",maxWidth:480,margin:"0 auto",boxShadow:"0 18px 70px rgba(0,0,0,0.28)" },
  header:      { display:"flex",alignItems:"center",justifyContent:"space-between",padding:"var(--z-space-3) var(--z-space-4) var(--z-space-25)",borderBottom:"1px solid var(--z-border)",background:"rgba(var(--z-bg-rgb), 0.96)",backdropFilter:"blur(10px)",position:"sticky",top:0,zIndex:50,flexShrink:0 },
  wordmarkRow: { display:"flex",alignItems:"center",gap:"var(--z-space-2)" },
  brand:       { fontSize:"var(--z-text-base)",fontWeight:600,letterSpacing:"0.14em",color:"var(--z-t1)" },
  brandSub:    { display:"block",fontSize:"var(--z-text-xs)",letterSpacing:"0.18em",color:"var(--z-dim)",marginTop:-1 },
  headerRight: { display:"flex",alignItems:"center",gap:"var(--z-space-2)" },
  warnDot:     { width:8,height:8,borderRadius:"50%",background:"var(--z-amber)",boxShadow:"0 0 6px rgba(var(--z-amber-rgb), 0.5)",cursor:"pointer",animation:"pulse 2s ease-in-out infinite" },
  activePill:  { display:"flex",alignItems:"center",gap:"var(--z-space-1)",background:"rgba(var(--z-accent-rgb), 0.06)",border:"1px solid rgba(var(--z-accent-rgb), 0.15)",borderRadius:"var(--z-radius-pill)",padding:"var(--z-space-1) var(--z-space-25)" },
  activeDot:   { width:4,height:4,borderRadius:"50%",background:"var(--z-accent)" },
  activeLabel: { fontSize:"var(--z-text-sm)",letterSpacing:"0.12em",color:"var(--z-accent)",fontFamily:"var(--z-font-sans)" },
  modePill:    { display:"flex",alignItems:"center",gap:"var(--z-space-1)",border:"1px solid",borderRadius:"var(--z-radius-pill)",padding:"var(--z-space-1) var(--z-space-25)",fontSize:"var(--z-text-xs)",letterSpacing:"0.12em",fontFamily:"var(--z-font-sans)" },
  themeBtn:    { display:"flex",alignItems:"center",justifyContent:"center",background:"none",border:"none",borderRadius:"var(--z-radius-sm)",padding:"var(--z-space-1) var(--z-space-15)",cursor:"pointer" },
  avatar:      { width:26,height:26,borderRadius:"50%",border:"1px solid rgba(var(--z-accent-rgb), 0.2)" },
  iconBtn:     { background:"none",border:"none",cursor:"pointer",color:"var(--z-dim)",display:"flex",alignItems:"center",padding:"var(--z-space-1)" },
  main:        { flex:1,overflowY:"auto",overflowX:"hidden",paddingBottom: "64px",WebkitOverflowScrolling:"touch" },
  nav:         { position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:480,background:"rgba(var(--z-bg-rgb), 0.97)",backdropFilter:"blur(12px)",borderTop:"1px solid var(--z-border)",display:"flex",padding:"var(--z-space-15) var(--z-space-0) calc(var(--z-space-15) + env(safe-area-inset-bottom))",zIndex:100 },
  navBtn:      { flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:"var(--z-space-05)",padding:"var(--z-space-2) var(--z-space-05)",background:"none",border:"none",cursor:"pointer",position:"relative" },
  navMarker:   { position:"absolute",top:0,width:20,height:2,borderRadius:"var(--z-radius-sm)" },
  navLabel:    { fontSize:"var(--z-text-xs)",letterSpacing:"0.06em",fontFamily:"var(--z-font-sans)",fontWeight:500,textTransform:"uppercase",whiteSpace:"nowrap",lineHeight:1.1 },
  navLabelVi:  { fontSize:"var(--z-text-xs)",letterSpacing:"0.01em" },
  // Account menu
  userMenu:    { position:"absolute",top:"calc(100% + 8px)",right:0,width:200,background:"var(--z-bg)",border:"1px solid var(--z-border)",borderRadius:"var(--z-radius-md)",padding:"var(--z-space-15) var(--z-space-0)",zIndex:200,boxShadow:"0 8px 24px rgba(0,0,0,0.35)" },
  menuEmail:   { fontSize:"var(--z-text-sm)",color:"var(--z-dim)",fontFamily:"var(--z-font-sans)",letterSpacing:"0.06em",padding:"var(--z-space-15) var(--z-space-35) var(--z-space-2)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" },
  menuDivider: { height:1,background:"var(--z-border)",margin:"var(--z-space-05) var(--z-space-0)" },
  menuItem:    { display:"flex",alignItems:"center",gap:"var(--z-space-2)",width:"100%",padding:"var(--z-space-25) var(--z-space-35)",background:"none",border:"none",color:"var(--z-label)",fontSize:"var(--z-text-md)",letterSpacing:"0.08em",fontFamily:"var(--z-font-sans)",cursor:"pointer",textAlign:"left" },
};

const P = {
  page:        { padding:"var(--z-space-4) var(--z-space-4) var(--z-space-0)", display:"flex", flexDirection:"column", gap:"var(--z-space-35)" },
  greetRow:    { display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--z-space-3)",marginBottom:"var(--z-space-05)" },
  greetSub:    { fontSize:"var(--z-text-base)",color:"var(--z-muted)",letterSpacing:"0.08em",marginBottom:"var(--z-space-1)" },
  greetName:   { fontSize:"var(--z-text-3xl)",fontFamily:"var(--z-font-serif)",fontWeight:400,color:"var(--z-t1)",lineHeight:1 },
  greetMeta:   { fontSize:"var(--z-text-xs)",color:"var(--z-dim)",letterSpacing:"0.08em",fontFamily:"var(--z-font-sans)",marginTop:"var(--z-space-2)" },
  dateStack:   { flexShrink:0,display:"flex",flexDirection:"column",alignItems:"flex-end",gap:"var(--z-space-05)",paddingTop:"var(--z-space-1)" },
  dateText:    { fontSize:"var(--z-text-sm)",color:"var(--z-muted)",letterSpacing:"0.04em",fontFamily:"var(--z-font-sans)",whiteSpace:"nowrap" },
  dateWeek:    { fontSize:"var(--z-text-xs)",color:"var(--z-dim)",letterSpacing:"0.04em",fontFamily:"var(--z-font-sans)",whiteSpace:"nowrap" },
  trainingPlanBadge:{ display:"inline-flex",alignItems:"center",gap:"var(--z-space-2)",maxWidth:260,padding:"var(--z-space-15) var(--z-space-3)",borderRadius:"var(--z-radius-pill)",background:"rgba(var(--z-accent-rgb), 0.08)",border:"1px solid rgba(var(--z-accent-rgb), 0.24)",color:"var(--z-accent)" },
  trainingPlanDot: { width:7,height:7,borderRadius:"50%",background:"var(--z-accent)",flexShrink:0 },
  trainingPlanBadgeText:{ minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",fontSize:"var(--z-text-xs)",fontFamily:"var(--z-font-sans)",fontWeight:600,letterSpacing:"0.06em",textTransform:"uppercase" },
  setupCard:   { background:"var(--z-panel)",border:"1px solid rgba(var(--z-amber-rgb), 0.25)",borderRadius:"var(--z-radius-lg)",padding:"var(--z-card-pad)",marginBottom:"var(--z-space-1)" },
  setupTop:    { display:"flex",alignItems:"center",gap:"var(--z-space-2)",marginBottom:"var(--z-space-25)" },
  pulse:       { width:6,height:6,borderRadius:"50%",background:"var(--z-amber)",display:"inline-block",animation:"pulse 2s ease-in-out infinite" },
  setupLabel:  { fontSize:"var(--z-text-base)",letterSpacing:"0.14em",color:"var(--z-amber)",fontFamily:"var(--z-font-sans)",fontWeight:700 },
  setupDesc:   { fontSize:"var(--z-text-base)",color:"var(--z-muted)",lineHeight:1.6,marginBottom:"var(--z-space-35)",fontFamily:"var(--z-font-sans)" },
  setupBtn:    { display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",padding:"var(--z-space-25) var(--z-space-35)",background:"rgba(var(--z-accent-rgb), 0.06)",border:"1px solid rgba(var(--z-accent-rgb), 0.2)",borderRadius:"var(--z-radius-sm)",color:"var(--z-accent)",fontSize:"var(--z-text-base)",letterSpacing:"0.08em",cursor:"pointer",fontFamily:"var(--z-font-sans)",fontWeight:700 },
  focusCard:   { background:"var(--z-card)",border:"1px solid var(--z-border)",borderRadius:"var(--z-radius-md)",padding:"var(--z-card-pad)",position:"relative" },
  focusAccentLine:{ position:"absolute",top:0,left:0,width:132,height:2,background:"linear-gradient(90deg, var(--z-amber), rgba(var(--z-amber-rgb), 0))",borderRadius:"var(--z-radius-sm)" },
  focusTop:    { display:"flex",alignItems:"center",gap:"var(--z-space-4)" },
  focusText:   { flex:1,minWidth:0 },
  focusSub:    { fontSize:"var(--z-text-sm)",color:"var(--z-muted)",letterSpacing:"0.06em",marginBottom:"var(--z-space-1)" },
  focusKicker: { fontSize:"var(--z-text-sm)",color:"var(--z-dim)",letterSpacing:"0.16em",fontFamily:"var(--z-font-sans)",fontWeight:500,marginBottom:"var(--z-space-35)" },
  focusTitle:  { fontSize:"var(--z-text-xl)",fontFamily:"var(--z-font-serif)",fontWeight:400,color:"var(--z-t1)",lineHeight:1.12,marginBottom:"var(--z-space-2)" },
  focusCopy:   { fontSize:"var(--z-text-md)",color:"var(--z-t2)",lineHeight:1.55,margin:"var(--z-space-0)" },
  gaugeWrap:   { position:"relative",width:132,height:132,flexShrink:0 },
  gaugeCenter: { position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:"var(--z-space-05)" },
  gaugeValue:  { fontSize:"var(--z-text-3xl)",fontFamily:"var(--z-font-sans)",fontWeight:500,color:"var(--z-t1)",lineHeight:0.98 },
  gaugeSub:    { fontSize:"var(--z-text-xs)",color:"var(--z-dim)",letterSpacing:"0.1em",fontFamily:"var(--z-font-sans)" },
  gaugeBand:   { fontSize:"var(--z-text-xs)",letterSpacing:"0.14em",fontFamily:"var(--z-font-sans)",fontWeight:700 },
  signalStrip: { display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:"var(--z-space-2)",marginTop:"var(--z-space-35)",paddingTop:"var(--z-space-35)",borderTop:"1px solid var(--z-border-muted)" },
  signalMini:  { minWidth:0,textAlign:"center",position:"relative" },
  signalTopLine:{ display:"inline-flex",alignItems:"center",justifyContent:"center",gap:"var(--z-space-1)",minHeight:22 },
  signalIcon:  { display:"inline-flex",alignItems:"center",height:16 },
  signalValueWrap:{ display:"flex",alignItems:"baseline",gap:"var(--z-space-05)" },
  signalValue: { display:"block",fontSize:"var(--z-text-lg)",fontWeight:600,fontFamily:"var(--z-font-sans)",lineHeight:1.1 },
  signalUnit:  { fontSize:"var(--z-text-xs)",color:"var(--z-dim)",fontFamily:"var(--z-font-sans)" },
  signalLabelRow:{ display:"flex",alignItems:"center",justifyContent:"center",gap:"var(--z-space-1)",minWidth:0,marginTop:"var(--z-space-1)" },
  signalLabel: { display:"block",minWidth:0,fontSize:"var(--z-text-xs)",color:"var(--z-muted)",letterSpacing:"0.03em",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",textAlign:"center" },
  signalInfoBtn:{ width:13,height:13,borderRadius:"50%",display:"inline-flex",alignItems:"center",justifyContent:"center",background:"transparent",border:"1px solid",fontSize:"var(--z-text-xs)",lineHeight:1,fontFamily:"var(--z-font-sans)",padding:"var(--z-space-0)",cursor:"pointer",flexShrink:0 },
  signalHint:  { position:"absolute",bottom:"calc(100% + var(--z-space-2))",width:"min(238px, calc(100vw - 48px))",padding:"var(--z-space-25) var(--z-space-25)",borderRadius:"var(--z-radius-lg)",border:"1px solid var(--z-border-muted)",background:"var(--z-panel)",color:"var(--z-muted)",boxShadow:"0 16px 34px rgba(0,0,0,0.34)",fontSize:"var(--z-text-sm)",lineHeight:1.45,fontFamily:"var(--z-font-sans)",letterSpacing:"0.01em",zIndex:70,textAlign:"left" },
  scoreGrid:   { display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--z-space-2)" },
  sCard:       { background:"var(--z-card)",border:"1px solid var(--z-border)",borderRadius:"var(--z-radius-md)",padding:"var(--z-space-35) var(--z-space-35) var(--z-space-3)" },
  sVal:        { display:"block",fontSize:"var(--z-text-2xl)",fontFamily:"var(--z-font-sans)",fontWeight:500,lineHeight:1 },
  sStatus:     { fontSize:"var(--z-text-xs)",letterSpacing:"0.1em",fontFamily:"var(--z-font-sans)",fontWeight:700,padding:"var(--z-space-05) var(--z-space-15)",borderRadius:"var(--z-radius-sm)",border:"1px solid",flexShrink:0,marginTop:"var(--z-space-05)" },
  sLabel:      { display:"block",fontSize:"var(--z-text-xs)",color:"var(--z-label)",letterSpacing:"0.09em",fontFamily:"var(--z-font-sans)",marginTop:"var(--z-space-2)",marginBottom:"var(--z-space-05)",textTransform:"uppercase" },
  sHint:       { display:"block",fontSize:"var(--z-text-xs)",color:"var(--z-dim)",letterSpacing:"0.04em",lineHeight:1.35,marginBottom:"var(--z-space-1)" },
  sTrack:      { height:4,background:"var(--z-border-muted)",borderRadius:"var(--z-radius-sm)",overflow:"hidden" },
  sFill:       { height:"100%",borderRadius:"var(--z-radius-sm)" },
  loadSection: { display:"flex",flexDirection:"column",gap:"var(--z-space-2)" },
  loadCard:    { background:"var(--z-card)",border:"1px solid var(--z-border)",borderRadius:"var(--z-radius-md)",padding:"var(--z-space-35) var(--z-space-4) var(--z-space-3)" },
  loadLegend:  { display:"flex",alignItems:"center",gap:"var(--z-space-35)",marginBottom:"var(--z-space-25)" },
  legendItem:  { display:"inline-flex",alignItems:"center",gap:"var(--z-space-15)",fontSize:"var(--z-text-xs)",color:"var(--z-muted)",fontFamily:"var(--z-font-sans)",letterSpacing:"0.02em" },
  legendMark:  { display:"inline-block",height:8 },
  loadChart:   { display:"block",marginBottom:"var(--z-space-25)" },
  loadNote:    { fontSize:"var(--z-text-sm)",color:"var(--z-muted)",lineHeight:1.5,margin:"var(--z-space-25) var(--z-space-0) var(--z-space-0)" },
  // Weekly block
  weekBlock:   { background:"var(--z-card)",border:"1px solid var(--z-border)",borderRadius:"var(--z-radius-md)",padding:"var(--z-space-35) var(--z-space-35)",marginBottom: "var(--z-space-0)" },
  weekHeader:  { display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"var(--z-space-3)" },
  weekTitle:   { fontSize:"var(--z-text-sm)",letterSpacing:"0.14em",color:"var(--z-dim)",fontFamily:"var(--z-font-sans)",fontWeight:700 },
  weekId:      { fontSize:"var(--z-text-sm)",color:"var(--z-muted)",fontFamily:"var(--z-font-sans)",letterSpacing:"0.08em" },
  weekStats:   { display:"flex",alignItems:"center",gap: "var(--z-space-0)",justifyContent:"space-around" },
  weekStat:    { display:"flex",flexDirection:"column",alignItems:"center",gap:"var(--z-space-05)",flex:1 },
  weekStatVal: { fontSize:"var(--z-text-xl)",fontFamily:"var(--z-font-serif)",fontWeight:400,lineHeight:1 },
  weekStatUnit:{ fontSize:"var(--z-text-xs)",color:"var(--z-dim)",fontFamily:"var(--z-font-sans)",letterSpacing:"0.06em" },
  weekStatLabel:{ fontSize:"var(--z-text-xs)",color:"var(--z-dim)",letterSpacing:"0.1em",fontFamily:"var(--z-font-sans)",textAlign:"center" },
  // Actions
  actionList:  { display:"flex",flexDirection:"column",gap:"var(--z-space-2)",marginBottom:"var(--z-space-15)" },
  actionBtn:   { display:"flex",alignItems:"center",justifyContent:"space-between",padding:"var(--z-space-3) var(--z-space-35)",background:"var(--z-card)",border:"1px solid var(--z-border)",borderRadius:"var(--z-radius-md)",cursor:"pointer",color:"var(--z-muted)",textAlign:"left" },
  actionLeft:  { display:"flex",alignItems:"center",gap:"var(--z-space-3)" },
  actionIconWrap: { width:34,height:34,borderRadius:"var(--z-radius-md)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 },
  actionLabel: { display:"block",fontSize:"var(--z-text-base)",color:"var(--z-t1)",fontFamily:"var(--z-font-sans)",letterSpacing:"var(--z-tracking-normal)",marginBottom:"var(--z-space-05)" },
  actionHint:  { display:"block",fontSize:"var(--z-text-sm)",color:"var(--z-muted)",letterSpacing:"0.08em",fontFamily:"var(--z-font-sans)" },
  strengthNudge:{ background:"var(--z-card)",border:"1px solid",borderRadius:"var(--z-radius-lg)",padding:"var(--z-space-3) var(--z-space-35)",display:"flex",flexDirection:"column",gap:"var(--z-space-25)" },
  strengthNudgeTop:{ display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:"var(--z-space-25)" },
  strengthNudgeKicker:{ margin:"var(--z-space-0)",fontSize:"var(--z-text-xs)",letterSpacing:"0.14em",fontFamily:"var(--z-font-sans)",fontWeight:800 },
  strengthNudgeDesc:{ margin:"var(--z-space-1) var(--z-space-0) var(--z-space-0)",fontSize:"var(--z-text-sm)",color:"var(--z-muted)",fontFamily:"var(--z-font-sans)",lineHeight:1.45 },
  strengthCount:{ flexShrink:0,minWidth:28,height:24,borderRadius:"var(--z-radius-pill)",display:"inline-flex",alignItems:"center",justifyContent:"center",border:"1px solid var(--z-border-muted)",color:"var(--z-muted)",fontSize:"var(--z-text-xs)",fontFamily:"var(--z-font-sans)" },
  strengthActivityList:{ display:"flex",flexDirection:"column",gap:"var(--z-space-2)" },
  strengthActivityCard:{ padding:"var(--z-space-25) var(--z-space-25)",borderRadius:"var(--z-radius-md)",border:"1px solid var(--z-border-muted)",background:"rgba(var(--z-bg-rgb), 0.2)" },
  strengthActivityHead:{ display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:"var(--z-space-25)",marginBottom:"var(--z-space-25)" },
  strengthActivityName:{ color:"var(--z-t1)",fontSize:"var(--z-text-md)",fontFamily:"var(--z-font-sans)",fontWeight:800,letterSpacing:"0.03em",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis" },
  strengthActivityMeta:{ marginTop: "var(--z-space-1)",color:"var(--z-dim)",fontSize:"var(--z-text-xs)",fontFamily:"var(--z-font-sans)",letterSpacing:"0.04em" },
  strengthChipGroup:{ display:"flex",flexWrap:"wrap",gap:"var(--z-space-15)" },
  strengthChip:{ padding:"var(--z-space-15) var(--z-space-2)",borderRadius:"var(--z-radius-sm)",border:"1px solid",fontSize:"var(--z-text-xs)",letterSpacing:"0.03em",fontFamily:"var(--z-font-sans)",background:"transparent" },
  strengthSaveBtn:{ flexShrink:0,padding:"var(--z-space-15) var(--z-space-25)",borderRadius:"var(--z-radius-sm)",border:"1px solid rgba(var(--z-accent-rgb), 0.25)",background:"rgba(var(--z-accent-rgb), 0.08)",color:"var(--z-accent)",fontSize:"var(--z-text-xs)",fontFamily:"var(--z-font-sans)",fontWeight:800,letterSpacing:"0.08em" },
  strengthHistoryBtn:{ width:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:"var(--z-space-2)",padding:"var(--z-space-2) var(--z-space-25)",borderRadius:"var(--z-radius-sm)",border:"1px solid rgba(var(--z-indigo-rgb), 0.22)",background:"rgba(var(--z-indigo-rgb), 0.06)",color:"var(--z-indigo)",fontSize:"var(--z-text-xs)",fontFamily:"var(--z-font-sans)",fontWeight:800,letterSpacing:"0.07em",cursor:"pointer" },
  todayPlanStatus:{ fontSize:"var(--z-text-xs)",border:"1px solid",borderRadius:"var(--z-radius-sm)",padding:"var(--z-space-05) var(--z-space-2)",fontFamily:"var(--z-font-sans)",letterSpacing:"0.06em",whiteSpace:"nowrap",textTransform:"uppercase" },
  supportAction:{ width:"100%",marginTop:"var(--z-space-25)",padding:"var(--z-space-25) var(--z-space-25)",display:"flex",alignItems:"center",justifyContent:"space-between",borderRadius:"var(--z-radius-sm)",border:"1px solid color-mix(in srgb, var(--z-accent) 28%, transparent)",background:"color-mix(in srgb, var(--z-accent) 7%, transparent)",color:"var(--z-accent)",fontSize:"var(--z-text-sm)",fontFamily:"var(--z-font-sans)",letterSpacing:"0.04em",cursor:"pointer" },
  motto:       { textAlign:"center",fontSize:"var(--z-text-xs)",color:"var(--z-dim)",letterSpacing:"0.08em",fontFamily:"var(--z-font-sans)",paddingTop:"var(--z-space-2)",paddingBottom:"var(--z-space-1)" },
  mondayBanner:{ background:"rgba(var(--z-purple-rgb), 0.06)",border:"1px solid rgba(var(--z-purple-rgb), 0.2)",borderRadius:"var(--z-radius-lg)",padding:"var(--z-space-3) var(--z-space-35)",marginBottom:"var(--z-space-4)" },
};


