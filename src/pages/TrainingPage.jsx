import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLang } from "../lib/i18n";
import {
  addTrainingSession, getRecentSessions,
  saveWeeklyContext, getRecentWeeklySignals,
  aggregateWeekFromSessions, aggregateWeekFromSessionSignals,
  writeWeeklySignalsFromSessionSignals, getActivePlan,
  syncWeeklyRecoveryContext, saveRecoveryException, deleteRecoveryException,
  enrichStrengthActivity,
} from "../lib/db/trainingDb";
import { getActivitiesForDisplay, writeSessionSignals, getStravaIntegration, getSessionSignalsRecent } from "../lib/db/integrationDb";
import { db } from "../firebase";
import { computeWeeklyFeatures } from "../lib/engines/signalEngine";
import { computeWeeklyRecoveryContext } from "../lib/engines/recoveryContextEngine";
import { matchPlanToActuals } from "../lib/engines/planEngine";
import { getWeekId, toNum } from "../lib/utils";
import { localizePlanNote } from "../lib/i18n/planNotes";
import SectionLabel from "../components/ui/SectionLabel";
import ErrorBanner  from "../components/ui/ErrorBanner";
import SaveButton   from "../components/ui/SaveButton";
import ScoreBar     from "../components/ui/ScoreBar";
import { PageHeader, TabBar } from "../components/ui";

// ── Score status ───────────────────────────────────────────────────────────────
function scoreStatus(score, invert = false, t = null) {
  const bands = t?.common?.scoreBands ?? {};
  const s = invert ? 100 - score : score;
  if (s >= 70) return { label: bands.optimal ?? "OPTIMAL", color: "var(--z-accent)" };
  if (s >= 50) return { label: bands.watch ?? "WATCH", color: "var(--z-amber)" };
  return { label: bands.critical ?? "CRITICAL", color: "var(--z-red)" };
}

// ── Format helpers ─────────────────────────────────────────────────────────────
function fmtDuration(sec) {
  const s  = Math.round(sec ?? 0);
  const h  = Math.floor(s / 3600);
  const m  = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${m}m`;
}

// Source badge config for synced activities
const ACTIVITY_SOURCE = {
  strava: { color: "#FC4C02", label: "Strava" },
  garmin: { color: "#005EB8", label: "Garmin" },
  manual: { color: "var(--z-accent)", label: "Manual" },
  gpx:    { color: "var(--z-dim)", label: "GPX"    },
};

function SourceBadge({ provider, showDisplayOnly, t }) {
  const cfg = ACTIVITY_SOURCE[provider] ?? { color: "var(--z-dim)", label: provider };
  const label = provider === "manual" ? (t?.training?.manual ?? cfg.label) : cfg.label;
  return (
    <span style={{
      fontSize: 10, fontFamily: "var(--z-font-body)", letterSpacing: "0.08em",
      color: cfg.color, border: `1px solid color-mix(in srgb, ${cfg.color} 38%, transparent)`,
      borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-05) var(--z-space-15)", lineHeight: 1.4,
    }}>
      {label}{showDisplayOnly ? " ·" : ""}
    </span>
  );
}

function safeVal(v, suffix = "") {
  if (v === null || v === undefined || v === "" || v === 0) return "—";
  return `${v}${suffix}`;
}

const num = (v, fallback = 0) => Number.isFinite(Number(v)) ? Number(v) : fallback;
const clampPct = (v) => Math.max(0, Math.min(100, Math.round(num(v))));
const round1 = (v) => Math.round(num(v) * 10) / 10;
const pctOf = (actual, target) => target > 0 ? Math.max(0, Math.min(999, Math.round((actual / target) * 100))) : null;
const trainingCopy = (lang = "en") => lang === "vi"
  ? {
      completedThisWeek: "ĐÃ THỰC HIỆN TUẦN NÀY",
      weekInProgress: "TUẦN ĐANG DIỄN RA",
      provisional: "Tạm tính",
      currentWeekGuard: "Tuần hiện tại chưa kết thúc; các điểm tải và ACWR chỉ là tạm tính theo dữ liệu đã đồng bộ đến hôm nay.",
      sessions: "buổi",
      noTarget: "chưa có mục tiêu",
      loadStatus: "TRẠNG THÁI TẢI",
      loadKicker: "TẢI CẤP / MẠN",
      loadInProgress: "Tuần đang diễn ra nên ACWR thấp có thể chỉ phản ánh các buổi còn lại chưa hoàn thành. Dùng để theo dõi nhịp thực thi, không xem như kết luận tải tuần.",
      loadLow: "Tải tuần này đang thấp so với nền 28 ngày. Phù hợp nếu đây là tuần phục hồi; nếu là tuần build thì tăng dần theo plan.",
      loadControlled: "Tải đang trong vùng kiểm soát. Giữ kích thích aerobic và theo dõi phục hồi sau buổi dài.",
      loadHigh: "Tải cấp đang cao hơn nền mạn. Giảm tăng tải đột ngột và ưu tiên hồi phục nếu có dấu hiệu mệt.",
      ctlHint: "CTL: nền tải/thể lực tích lũy. Cao hơn thường nghĩa là nền chịu tải tốt hơn.",
      atlHint: "ATL: tải ngắn hạn/mệt mỏi gần đây. Cao hơn nghĩa là cơ thể đang hấp thụ nhiều tải hơn.",
      formHint: "Phong độ: độ tươi mới tương đối. Dương là tươi hơn; quá cao kéo dài trong tuần build có thể là tải chưa đủ.",
      trendTitle: "THỂ LỰC · MỆT MỎI · PHONG ĐỘ",
      trendFitness: "Thể lực",
      trendVolume: "Tải tuần",
      trendReadiness: "Sẵn sàng",
      trendInsightUp: "Sẵn sàng đang hồi phục; giữ nhịp theo plan và tránh tăng tải đột ngột.",
      trendInsightDown: "Sẵn sàng giảm nhẹ sau tải gần đây; ưu tiên kiểm soát cường độ và hồi phục.",
      trendInsightFlat: "Xu hướng ổn định; tiếp tục bám kế hoạch và theo dõi phản ứng sau buổi dài.",
      weekPlanPreview: "KẾ HOẠCH TUẦN",
      noActivePlan: "Chưa có Coach Plan active cho tuần này.",
      today: "HÔM NAY",
      next: "TIẾP THEO",
      completed: "ĐÃ XONG",
    }
  : {
      completedThisWeek: "COMPLETED THIS WEEK",
      weekInProgress: "WEEK IN PROGRESS",
      provisional: "Provisional",
      currentWeekGuard: "The current week is still in progress; load and ACWR are provisional based on synced data through today.",
      sessions: "sessions",
      noTarget: "no target",
      loadStatus: "LOAD STATUS",
      loadKicker: "ACUTE / CHRONIC LOAD",
      loadInProgress: "This week is still in progress, so a low ACWR may simply reflect remaining sessions not completed yet. Use it as execution tracking, not a final weekly verdict.",
      loadLow: "This week's load is low versus the 28-day base. That fits a recovery week; in a build week, progress gradually toward the plan.",
      loadControlled: "Load is inside the controlled range. Keep aerobic stimulus and monitor recovery after the long session.",
      loadHigh: "Acute load is above the chronic base. Avoid sudden spikes and prioritize recovery if fatigue signs appear.",
      ctlHint: "CTL: accumulated load / fitness base. Higher usually means better load tolerance.",
      atlHint: "ATL: short-term load / recent fatigue. Higher means the body is absorbing more load now.",
      formHint: "Form: relative freshness. Positive means fresher; too high for too long in a build week can signal under-loading.",
      trendTitle: "FITNESS · FATIGUE · FORM",
      trendFitness: "Fitness",
      trendVolume: "Weekly load",
      trendReadiness: "Readiness",
      trendInsightUp: "Readiness is recovering; follow the plan and avoid sudden load jumps.",
      trendInsightDown: "Readiness has eased after recent load; keep intensity controlled and protect recovery.",
      trendInsightFlat: "Trend is stable; keep following the plan and watch the response after the long session.",
      weekPlanPreview: "WEEK PLAN",
      noActivePlan: "No active Coach Plan for this week yet.",
      today: "TODAY",
      next: "NEXT",
      completed: "DONE",
    };
const planDayLabel = (day, t) => t.coach?.planDays?.[day] ?? day.toUpperCase();
const PLAN_DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const JS_DAY_TO_PLAN_DAY = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const planDayIndex = (day) => PLAN_DAY_ORDER.indexOf(day) >= 0 ? PLAN_DAY_ORDER.indexOf(day) : 99;
const planStatusLabel = (status, item, todayKey, t) => {
  const ui = t.coach?.ui ?? {};
  const labels = {
    done: ui.done ?? "DONE",
    over: ui.over ?? "OVER",
    short: ui.short ?? "SHORT",
    missed: ui.missed ?? "MISSED",
    rest: t.coach?.planTypes?.rest ?? "REST",
    upcoming: ui.upcoming ?? "UPCOMING",
    today: ui.today ?? "TODAY",
    no_data: item?.day === todayKey ? (ui.today ?? "TODAY") : (ui.upcoming ?? "UPCOMING"),
  };
  return labels[status] ?? String(status ?? "").replaceAll("_", " ").toUpperCase();
};
const briefText = (value, max = 86) => {
  const text = String(value ?? "").trim();
  return text.length > max ? `${text.slice(0, max).trim()}…` : text;
};

function weekFeatures(wk) {
  if (!wk) return {};
  return wk._features ?? wk;
}

function weekReadiness(wk) {
  return clampPct(weekFeatures(wk).overallWeeklyReadiness);
}

function formatHours(hours) {
  const h = num(hours);
  if (!h) return "—";
  const whole = Math.floor(h);
  const mins = Math.round((h - whole) * 60);
  return `${whole}:${String(mins).padStart(2, "0")}`;
}

function calcAcwr(current, weeks = []) {
  const currentKm = num(current?.totalDistance);
  const base = weeks.slice(1, 5).map(w => num(w.totalDistance)).filter(v => v > 0);
  const chronic = base.length ? base.reduce((a, b) => a + b, 0) / base.length : currentKm || 1;
  return chronic > 0 ? currentKm / chronic : 1;
}

function weekTrainingLoad(wk) {
  const f = weekFeatures(wk);
  const km = num(wk?.totalDistance);
  const vert = num(wk?.totalVertical);
  const hours = num(wk?.totalDurationHours);
  const support = num(f.supportLoadIndex) / 4;
  return Math.max(0, Math.round(
    km +
    (vert / 100) * 1.2 +
    hours * 4 +
    support
  ));
}

function buildTrainingLoadModel(weeks = []) {
  const rows = [...weeks]
    .filter(w => w?.weekId)
    .sort((a, b) => String(a.weekId).localeCompare(String(b.weekId)));
  let ctl = null;
  let atl = null;
  const ctlAlpha = 1 - Math.exp(-7 / 42);
  const atlAlpha = 1 - Math.exp(-7 / 7);
  return rows.map(w => {
    const load = weekTrainingLoad(w);
    ctl = ctl == null ? load : ctl + ctlAlpha * (load - ctl);
    atl = atl == null ? load : atl + atlAlpha * (load - atl);
    const fitness = Math.round(ctl);
    const fatigue = Math.round(atl);
    const form = Math.round(ctl - atl);
    return { ...w, trainingLoad: load, ctl: fitness, atl: fatigue, form };
  });
}

function acwrStatus(acwr) {
  if (acwr < 0.8) return { label: "THẤP", color: "var(--z-indigo)" };
  if (acwr <= 1.3) return { label: "TỐI ƯU", color: "var(--z-accent)" };
  if (acwr <= 1.5) return { label: "CẢNH BÁO", color: "var(--z-amber)" };
  return { label: "NẶNG", color: "var(--z-red)" };
}

function activityTime(item) {
  const s = item.data;
  if (item.type === "manual") return num(s.duration);
  return num(s.movingTimeSec ?? s.movingTime) / 60;
}

function activityKm(item) {
  const s = item.data;
  if (item.type === "manual") return num(s.distance);
  return num(s.distanceKm) || num(s.distance) / 1000;
}

function activityVert(item) {
  const s = item.data;
  return item.type === "manual"
    ? num(s.verticalGain)
    : num(s.elevationGainM ?? s.totalElevationGain);
}

function titleCaseActivityType(value) {
  return String(value ?? "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, ch => ch.toUpperCase());
}

function localizeActivityName(item, t) {
  const s = item.data;
  const labels = t.training?.activityNames ?? {};
  if (item.type === "manual") {
    const typeKey = String(s.activityType ?? "").toLowerCase();
    return s.notes
      || labels[typeKey]
      || titleCaseActivityType(s.activityType)
      || labels.session
      || "Session";
  }

  const rawName = String(s.name || "").trim();
  const normalized = rawName.toLowerCase().replace(/\s+/g, " ");
  const genericName = labels[normalized];
  if (genericName) return genericName;

  const typeKey = String(s.activityType || s.type || "").toLowerCase().replace(/\s+/g, "_");
  return rawName
    || labels[typeKey]
    || titleCaseActivityType(s.activityType || s.type)
    || labels.activity
    || "Activity";
}

function localizeActivityType(value, t) {
  const labels = t.training?.activityNames ?? {};
  const raw = String(value ?? "").trim();
  if (!raw) return labels.activity || "Activity";
  const normalized = raw.toLowerCase().replace(/\s+/g, "_");
  const spaced = raw.toLowerCase().replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\s+/g, " ");
  const snakeFromCamel = raw.replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase();
  return labels[normalized]
    || labels[snakeFromCamel]
    || labels[spaced]
    || titleCaseActivityType(raw);
}

function classifyHistoryActivity(item = {}, source = "synced") {
  const type = String(item.activityType ?? item.type ?? "").toLowerCase();
  const name = String(item.name ?? item.notes ?? "").toLowerCase();
  if (type.includes("strength") || name.includes("strength")) return "strength";
  if (source === "manual") {
    if (type === "run" && item.runSurface === "trail") return "trail";
    if (type === "run") return "run";
    return "other";
  }
  const raw = `${type} ${name}`.toLowerCase();
  if (raw.includes("trail")) return "trail";
  if (raw.includes("run")) return "run";
  return "other";
}

function activityOptionLabel(key, fallback, t) {
  return t.training?.activityNames?.[key] ?? fallback;
}

function formatActivityDate(value, lang, options = { day: "2-digit", month: "short" }) {
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(lang === "vi" ? "vi-VN" : "en-GB", options);
}

function formatActivityWeekday(value, lang) {
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US", { weekday: "short" });
}

function overnightLabel(hours, t) {
  const base = t.training?.overnight ?? "OVERNIGHT";
  return hours > 0 ? `${base} ${hours}h` : base;
}

function formatMinutes(value, t) {
  return `${value} ${t.training?.minuteShort ?? "min"}`;
}

function currentWeekProgressRatio(date = new Date()) {
  const day = date.getDay() || 7; // Mon=1 ... Sun=7
  const elapsedDays = Math.max(1, Math.min(7, day));
  return elapsedDays / 7;
}

function currentWeekSnapshot(source, weekId) {
  return {
    ...source,
    totalDistance: round1(source?.totalDistance ?? 0),
    totalVertical: Math.round(num(source?.totalVertical)),
    longestRunKm: round1(source?.longestRunKm ?? 0),
    sessionCount: Number(source?.sessionCount ?? 0),
    totalDurationHours: Number(source?.totalDurationHours ?? 0),
    _features: source?._features ?? computeWeeklyFeatures(source ?? {}),
    weekId,
  };
}

function activityIntensity(item) {
  const s = item.data;
  const raw = `${s.name ?? ""} ${s.activityType ?? ""} ${s.type ?? ""} ${s.roadSubType ?? ""} ${s.trailTerrain ?? ""}`.toLowerCase();
  if (raw.includes("interval") || raw.includes("tempo") || raw.includes("technical")) return "hard";
  if (raw.includes("long") || raw.includes("vert") || raw.includes("trail")) return "moderate";
  return "easy";
}

function isoWeekIdFromDate(date) {
  if (!(date instanceof Date) || isNaN(date.getTime())) return null;
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + 4 - (d.getDay() || 7));
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function activityDateLabel(ts, lang = "vi") {
  const d = new Date(ts);
  if (isNaN(d.getTime())) return "—";
  const locale = lang === "vi" ? "vi-VN" : "en-GB";
  const day = d.toLocaleDateString(locale, { weekday: "short" });
  const date = d.toLocaleDateString(locale, { day: "2-digit", month: "2-digit" });
  return `${day} · ${date}`;
}

function buildWeekActivities(syncedActivities, sessions) {
  const currentWeekId = getWeekId();
  const synced = syncedActivities
    .filter(a => a.provider !== "manual")
    .map(a => ({ type: "synced", data: a, ts: new Date(a.startDate ?? a.startDateLocal).getTime() }))
    .filter(a => Number.isFinite(a.ts) && isoWeekIdFromDate(new Date(a.ts)) === currentWeekId);
  const manual = sessions
    .map(s => {
      const d = s.date?.toDate ? s.date.toDate() : s.date ? new Date(s.date) : null;
      return { type: "manual", data: s, ts: d?.getTime?.() ?? 0 };
    })
    .filter(s => Number.isFinite(s.ts) && isoWeekIdFromDate(new Date(s.ts)) === currentWeekId);
  return [...synced, ...manual].sort((a, b) => b.ts - a.ts);
}

// ── Trend arrow ────────────────────────────────────────────────────────────────
function TrendArrow({ current, previous }) {
  if (previous === undefined || previous === null) return null;
  const diff = current - previous;
  if (Math.abs(diff) < 3) return <span style={{ color: "var(--z-dim)", fontSize: 11 }}>→</span>;
  if (diff > 0) return <span style={{ color: "var(--z-accent)", fontSize: 11 }}>↑ +{diff}</span>;
  return <span style={{ color: "var(--z-red)", fontSize: 11 }}>↓ {Math.abs(diff)}</span>;
}

// ── Activity config ────────────────────────────────────────────────────────────
// Manual sessions cover non-GPS work. Runs/GPS activities come from provider
// sync (Strava now; Garmin/COROS later).
// activityType: strength | cross_train
// runSurface:   road | trail
// roadSubType:  easy | tempo | interval | long_run | recovery | vert
// trailTerrain: trail_easy | trail_technical | mixed
const ACTIVITY_TYPES = {
  strength:    { icon: "💪", color: "var(--z-indigo)", label: "Strength" },
  cross_train: { icon: "🚴", color: "var(--z-dim)", label: "Cross-train" },
};

// Road sub-types
const ROAD_SUBTYPES = [
  ["easy",      "🟢", "var(--z-accent)", "Easy"],
  ["tempo",     "🟡", "var(--z-amber)", "Tempo"],
  ["interval",  "🔴", "var(--z-red)", "Interval"],
  ["long_run",  "🔵", "var(--z-indigo)", "Long Run"],
  ["recovery",  "💤", "var(--z-dim)", "Recovery"],
];
// Uphill Training — separate group, both involve elevation gain
const UPHILL_SUBTYPES = [
  ["vert",      "⛰️",  "var(--z-purple)", "Vert"],       // outdoor: D+ (m) entered by user
  ["treadmill", "🏃", "var(--z-indigo)", "Treadmill"],   // indoor: gradient% → D+ equivalent computed
];

// Trail terrain — distance + D+ describe session fully, no sub-type needed
const TRAIL_TERRAINS = [
  ["trail_easy",      "🌿", "var(--z-accent)", "Trail Easy"],
  ["trail_technical", "⛰️",  "var(--z-purple)", "Trail Technical"],
  ["mixed",           "🔀", "var(--z-amber)", "Mixed"],
];

const STRENGTH_FOCUS_OPTIONS = [
  ["legs",       "🦵", "Legs"],
  ["core",       "🔷", "Core"],
  ["upper",      "💪", "Upper"],
  ["full_body",  "⚡", "Full Body"],
];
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

const FUELING_FREQ_OPTIONS = [
  ["30",    "Every 30 min"],
  ["45",    "Every 45 min"],
  ["60",    "Every 60 min"],
  ["90",    "Every 90 min"],
  ["adhoc", "Ad-hoc"],
];

const isTrail = (surface) => surface === "trail";

// ── UI primitives ──────────────────────────────────────────────────────────────
function Chip({ label, value, onChange, color = "var(--z-accent)" }) {
  return (
    <button onClick={() => onChange(!value)} style={{
      padding: "var(--z-space-2) var(--z-space-35)", borderRadius: "var(--z-radius-sm)", border: "1px solid",
      fontSize: 13, letterSpacing: "0.04em", cursor: "pointer",
      fontFamily: "var(--z-font-body)", transition: "all 0.15s", background: "transparent",
      borderColor: value ? `color-mix(in srgb, ${color} 50%, transparent)` : "var(--z-border-muted)",
      color:       value ? color : "var(--z-muted)",
      backgroundColor: value ? `color-mix(in srgb, ${color} 8%, transparent)` : "transparent",
    }}>
      {value ? "✓ " : ""}{label}
    </button>
  );
}

function MultiChip({ options, values, onChange }) {
  // options: [[key, icon, label], ...]
  // values: Set or array of selected keys
  const selected = new Set(values);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--z-space-2)" }}>
      {options.map(([key, icon, label]) => {
        const on = selected.has(key);
        return (
          <button key={key} onClick={() => {
            const next = new Set(selected);
            on ? next.delete(key) : next.add(key);
            onChange(Array.from(next));
          }} style={{
            padding: "var(--z-space-2) var(--z-space-3)", borderRadius: "var(--z-radius-sm)", border: "1px solid",
            fontSize: 12, letterSpacing: "0.05em", cursor: "pointer",
            fontFamily: "var(--z-font-body)", transition: "all 0.15s",
            borderColor: on ? "color-mix(in srgb, var(--z-indigo) 50%, transparent)" : "var(--z-border-muted)",
            color:       on ? "var(--z-indigo)" : "var(--z-dim)",
            backgroundColor: on ? "color-mix(in srgb, var(--z-indigo) 8%, transparent)" : "transparent",
          }}>
            {icon} {on ? "✓ " : ""}{label}
          </button>
        );
      })}
    </div>
  );
}

function Stat({ v, l }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 13, color: "var(--z-t2)", fontFamily: "var(--z-font-body)" }}>{v}</div>
      <div style={{ fontSize: 11, color: "var(--z-dim)", letterSpacing: "0.08em", fontFamily: "var(--z-font-body)", marginTop: "var(--z-space-05)" }}>{l}</div>
    </div>
  );
}

function ProgressStat({ value, target, label, pct }) {
  const width = pct == null ? 0 : Math.max(2, Math.min(100, pct));
  return (
    <div>
      <div style={{ fontSize:22, fontFamily:"var(--z-font-serif)", color:"var(--z-t1)", lineHeight:1 }}>{value}</div>
      <div style={{ marginTop: "var(--z-space-1)", color:"var(--z-dim)", fontSize:10, fontFamily:"var(--z-font-mono)", letterSpacing:"0.08em" }}>
        {target ? `/ ${target}` : "—"} · {label}
      </div>
      <div style={{ height:3, borderRadius: "var(--z-radius-pill)", background:"var(--z-border-muted)", overflow:"hidden", marginTop: "var(--z-space-2)" }}>
        <span style={{ display:"block", width:`${width}%`, height:"100%", background:"var(--z-accent)" }} />
      </div>
    </div>
  );
}

function Badge({ label, color = "var(--z-amber)" }) {
  return (
    <span style={{ fontSize: 11, letterSpacing: "0.1em", color, border: `1px solid color-mix(in srgb, ${color} 31%, transparent)`, padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)", fontFamily: "var(--z-font-body)" }}>
      {label}
    </span>
  );
}

function LoadStatusCard({ current, weeks, lang, isCurrentWeek = false }) {
  const [openMetricHint, setOpenMetricHint] = useState(null);
  const copy = trainingCopy(lang);
  const acwr = calcAcwr(current, weeks);
  const st = acwrStatus(acwr);
  const loadModel = buildTrainingLoadModel(weeks);
  const currentModel = loadModel.at(-1) ?? { ctl: 0, atl: 0, form: 0 };
  const ctl = currentModel.ctl;
  const atl = currentModel.atl;
  const form = currentModel.form;
  const marker = Math.max(0, Math.min(100, ((acwr - 0.6) / 1.2) * 100));
  const note = isCurrentWeek ? copy.loadInProgress : acwr < 0.8 ? copy.loadLow : acwr > 1.3 ? copy.loadHigh : copy.loadControlled;
  return (
    <section style={F.statusCard}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap: "var(--z-space-3)" }}>
        <div>
          <div style={F.kicker}>{copy.loadKicker}</div>
          <div style={{ fontSize:10, color:"var(--z-dim)", fontFamily:"var(--z-font-mono)", letterSpacing:"0.08em", marginTop: "var(--z-space-1)" }}>
            ACWR · 7d ÷ 28d {isCurrentWeek ? `· ${copy.provisional}` : ""}
          </div>
        </div>
        <div style={{ textAlign:"right" }}>
          <div style={{ fontSize:30, color:"var(--z-t1)", fontFamily:"var(--z-font-serif)", lineHeight:1 }}>{acwr.toFixed(2)}</div>
          <div style={{ fontSize:10, color:st.color, fontFamily:"var(--z-font-mono)", letterSpacing:"0.14em", fontWeight:700 }}>{st.label}</div>
        </div>
      </div>
      <div style={{ position:"relative", height:34, margin: "var(--z-space-35) var(--z-space-0) var(--z-space-4)" }}>
        <div style={{ position:"absolute", left:0, right:0, top:10, height:9, borderRadius: "var(--z-radius-pill)",
          background:"linear-gradient(90deg, var(--z-indigo) 0 48%, var(--z-accent) 48% 68%, var(--z-amber) 68% 82%, var(--z-red) 82% 100%)", opacity:.68 }} />
        <div style={{ position:"absolute", left:`${marker}%`, top:3, width:2, height:24, background:"var(--z-t1)", borderRadius: "var(--z-radius-sm)" }} />
        {[0.8, 1.0, 1.3, 1.5].map(v => (
          <span key={v} style={{ position:"absolute", left:`${Math.max(0, Math.min(100, ((v - 0.6) / 1.2) * 100))}%`, top:24, transform:"translateX(-50%)",
            fontSize:9, color:"var(--z-dim)", fontFamily:"var(--z-font-mono)" }}>{v}</span>
        ))}
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3, 1fr)", gap: "var(--z-space-3)", borderTop:"1px solid var(--z-border-muted)", paddingTop: "var(--z-space-35)" }}>
        <MetricDot label={lang === "vi" ? "THỂ LỰC" : "FITNESS"} value={ctl} color="var(--z-accent)" sub="CTL" hint={copy.ctlHint} open={openMetricHint === "ctl"} onToggle={() => setOpenMetricHint(openMetricHint === "ctl" ? null : "ctl")} />
        <MetricDot label={lang === "vi" ? "MỆT MỎI" : "FATIGUE"} value={atl} color="var(--z-indigo)" sub="ATL" hint={copy.atlHint} open={openMetricHint === "atl"} onToggle={() => setOpenMetricHint(openMetricHint === "atl" ? null : "atl")} />
        <MetricDot label={lang === "vi" ? "PHONG ĐỘ" : "FORM"} value={form > 0 ? `+${form}` : form} color="var(--z-accent)" sub={form >= 0 ? (lang === "vi" ? "TƯƠI MỚI" : "FRESH") : (lang === "vi" ? "TẢI CAO" : "LOADED")} hint={copy.formHint} open={openMetricHint === "form"} onToggle={() => setOpenMetricHint(openMetricHint === "form" ? null : "form")} />
      </div>
      {openMetricHint && (
        <div
          role="status"
          style={{
            marginTop: "var(--z-space-3)", padding: "var(--z-space-25) var(--z-space-3)", borderRadius: "var(--z-radius-md)",
            border:"1px solid var(--z-border-muted)", background:"var(--z-panel)",
            color:"var(--z-muted)", fontSize:11, lineHeight:1.55,
            fontFamily:"var(--z-font-mono)", letterSpacing:"0.01em",
          }}
        >
          {openMetricHint === "ctl" ? copy.ctlHint : openMetricHint === "atl" ? copy.atlHint : copy.formHint}
        </div>
      )}
      <div style={F.insightBox}>{note}</div>
    </section>
  );
}

function MetricDot({ label, value, color, sub, hint, open, onToggle }) {
  return (
    <div style={{ minWidth:0 }}>
      <div style={{ display:"flex", alignItems:"center", gap: "var(--z-space-15)", fontSize:11, color:"var(--z-muted)", fontFamily:"var(--z-font-mono)" }}>
        <span style={{ width:7, height:7, borderRadius:"50%", background:color }} />{label}
        {hint && (
          <button
            type="button"
            aria-label={hint}
            aria-expanded={open}
            onClick={onToggle}
            style={{
              width:16, height:16, borderRadius:"50%", display:"inline-flex", alignItems:"center", justifyContent:"center",
              border:"1px solid var(--z-border-muted)", color:open ? "var(--z-accent)" : "var(--z-dim)",
              background:"transparent", fontSize:10, fontFamily:"var(--z-font-mono)", cursor:"pointer", padding: "var(--z-space-0)", flexShrink:0,
            }}
          >
            i
          </button>
        )}
      </div>
      <div style={{ fontSize:25, color:"var(--z-t1)", fontWeight:700, lineHeight:1.1, marginTop: "var(--z-space-15)" }}>{value}</div>
      <div style={{ fontSize:9, color:color, fontFamily:"var(--z-font-mono)", letterSpacing:"0.12em", marginTop: "var(--z-space-1)" }}>{sub}</div>
    </div>
  );
}

function TrendPanel({ weeks, lang }) {
  const copy = trainingCopy(lang);
  const rows = buildTrainingLoadModel([...weeks].slice(0, 12));
  const chartRows = rows.length ? rows : buildTrainingLoadModel([{ weekId:getWeekId(), totalDistance:0, totalVertical:0, totalDurationHours:0 }]);
  const last = rows.at(-1);
  const prev = rows.at(-2);
  const formDelta = last && prev ? num(last.form) - num(prev.form) : 0;
  const insight = formDelta >= 5
    ? (lang === "vi" ? "Form đang tươi hơn: tải ngắn hạn thấp hơn nền tích lũy. Phù hợp cho hồi phục/taper; trong build thì vẫn cần đủ kích thích theo plan." : "Form is getting fresher: short-term load is below the accumulated base. Good for recovery/taper; in build weeks, keep enough stimulus in the plan.")
    : formDelta <= -5
      ? (lang === "vi" ? "Form đang âm hơn: tải ngắn hạn cao hơn nền tích lũy. Giữ cường độ có kiểm soát và theo dõi hồi phục." : "Form is more negative: short-term load is above the accumulated base. Keep intensity controlled and watch recovery.")
      : (lang === "vi" ? "CTL/ATL đang ổn định; tiếp tục bám kế hoạch và theo dõi phản ứng sau buổi dài." : "CTL/ATL are stable; keep following the plan and watch the response after the long session.");
  const W = 320;
  const H = 188;
  const left = 34;
  const right = 302;
  const top = 20;
  const base = 132;
  const plotW = right - left;
  const xAt = (i) => chartRows.length === 1 ? left : left + i * (plotW / (chartRows.length - 1));
  const values = chartRows.flatMap(w => [num(w.ctl), num(w.atl), num(w.form)]);
  const yMin = Math.min(-20, ...values);
  const yMax = Math.max(20, ...values);
  const yPad = Math.max(8, Math.round((yMax - yMin) * 0.12));
  const domainMin = yMin - yPad;
  const domainMax = yMax + yPad;
  const yScale = (value) => base - ((num(value) - domainMin) / Math.max(1, domainMax - domainMin)) * (base - top);
  const maxLoad = Math.max(1, ...chartRows.map(w => num(w.trainingLoad)));
  const yLoad = (load) => base - (num(load) / maxLoad) * (base - top);
  const linePoints = (key) => chartRows.map((w, i) => `${xAt(i)},${yScale(w[key])}`).join(" ");
  const xLabelEvery = chartRows.length > 8 ? 2 : 1;
  const zeroY = yScale(0);
  const fitnessLabel = copy.trendFitness ?? (lang === "vi" ? "Thể lực" : "Fitness");
  const fatigueLabel = copy.trendFatigue ?? (lang === "vi" ? "Mệt mỏi" : "Fatigue");
  const formLabel = copy.trendForm ?? (lang === "vi" ? "Phong độ" : "Form");
  return (
    <section style={F.chartCard}>
      <div style={F.chartLegend}>
        <LegendItem kind="line" color="var(--z-accent)" label={fitnessLabel} />
        <LegendItem kind="line" color="var(--z-indigo)" label={fatigueLabel} />
        <LegendItem kind="dash" color="var(--z-amber)" label={formLabel} />
        <LegendItem kind="bar" color="var(--z-purple)" label={copy.trendVolume} />
        <span style={{ marginLeft:"auto", color:"var(--z-muted)" }}>{lang === "vi" ? "12 TUẦN" : "12 WEEKS"}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="188" style={{ display:"block", marginTop: "var(--z-space-2)" }}>
        <defs>
          <linearGradient id="trainArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--z-indigo)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--z-indigo)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[domainMax, 0, domainMin].map(score => {
          const y = yScale(score);
          return (
            <g key={score}>
              <line x1={left} x2={right} y1={y} y2={y} stroke="var(--z-border-muted)" strokeOpacity=".55" />
              <text x={4} y={y + 3} fill="var(--z-dim)" fontSize="9" fontFamily="var(--z-font-mono)">{Math.round(score)}</text>
            </g>
          );
        })}
        <line x1={left} x2={right} y1={zeroY} y2={zeroY} stroke="var(--z-amber)" strokeOpacity=".35" strokeDasharray="4 4" />
        <text x={4} y={14} fill="var(--z-dim)" fontSize="9" fontFamily="var(--z-font-mono)">LOAD</text>
        <text x={right - 28} y={14} fill="var(--z-dim)" fontSize="9" fontFamily="var(--z-font-mono)">CTL/ATL</text>
        <line x1={left} x2={right} y1={base} y2={base} stroke="var(--z-border-muted)" />
        {chartRows.map((w, i) => {
          const x = xAt(i);
          const h = Math.max(3, base - yLoad(w.trainingLoad));
          const weekNo = String(w.weekId ?? "").split("-W")[1] ?? "";
          return (
            <g key={`${w.weekId}-${i}`}>
              <rect x={x - 4} y={base - h} width="8" height={h} rx="2" fill="var(--z-purple)" opacity={i === chartRows.length - 1 ? ".50" : ".30"}>
                <title>{`${w.weekId}: load ${w.trainingLoad} · CTL ${w.ctl} · ATL ${w.atl} · Form ${w.form}`}</title>
              </rect>
              {i % xLabelEvery === 0 || i === chartRows.length - 1 ? (
                <text x={x} y={154} textAnchor="middle" fill="var(--z-dim)" fontSize="9" fontFamily="var(--z-font-mono)">{weekNo}</text>
              ) : null}
            </g>
          );
        })}
        <polyline points={linePoints("ctl")} fill="none" stroke="var(--z-accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={linePoints("atl")} fill="none" stroke="var(--z-indigo)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={linePoints("form")} fill="none" stroke="var(--z-amber)" strokeWidth="1.8" strokeDasharray="4 4" strokeLinecap="round" strokeLinejoin="round" />
        {chartRows.map((w, i) => (
          <circle key={`${w.weekId}-ctl`} cx={xAt(i)} cy={yScale(w.ctl)} r={i === chartRows.length - 1 ? 3 : 2} fill="var(--z-accent)" />
        ))}
        <text x={left} y={174} fill="var(--z-dim)" fontSize="9" fontFamily="var(--z-font-mono)">{lang === "vi" ? "Tuần ISO" : "ISO week"}</text>
      </svg>
      <p style={{ margin: "var(--z-space-2) var(--z-space-0) var(--z-space-0)", color:"var(--z-muted)", fontSize:12, lineHeight:1.55 }}>{insight}</p>
    </section>
  );
}

function LegendItem({ kind, color, label }) {
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap: "var(--z-space-15)", whiteSpace:"nowrap" }}>
      {kind === "bar" ? (
        <i style={{ width:8, height:12, borderRadius: "var(--z-radius-sm)", background:color, display:"inline-block" }} />
      ) : (
        <i style={{
          width:18, height:0, borderTop:`2px ${kind === "dash" ? "dashed" : "solid"} ${color}`,
          display:"inline-block",
        }} />
      )}
      {label}
    </span>
  );
}

function IntensityPanel({ activities, t }) {
  const buckets = activities.reduce((acc, item) => {
    acc[activityIntensity(item)] += activityTime(item);
    return acc;
  }, { easy:0, moderate:0, hard:0 });
  const total = Math.max(1, buckets.easy + buckets.moderate + buckets.hard);
  const pct = {
    easy: Math.round((buckets.easy / total) * 100),
    moderate: Math.round((buckets.moderate / total) * 100),
    hard: Math.round((buckets.hard / total) * 100),
  };
  const good = pct.easy >= 70 && pct.hard <= 15;
  return (
    <section style={F.chartCard}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom: "var(--z-space-35)" }}>
        <div style={F.kicker}>{t.training.timeBased}</div>
        <span style={{ ...F.badge, color:good ? "var(--z-accent)" : "var(--z-amber)", borderColor:good ? "rgba(var(--z-accent-rgb), .35)" : "rgba(var(--z-amber-rgb), .35)" }}>
          {good ? t.training.polarizationGood : t.training.needsBalance} · {pct.easy}/{pct.hard}
        </span>
      </div>
      <div style={{ height:14, borderRadius: "var(--z-radius-pill)", overflow:"hidden", display:"flex", background:"var(--z-border-muted)" }}>
        <span style={{ width:`${pct.easy}%`, background:"var(--z-accent)" }} />
        <span style={{ width:`${pct.moderate}%`, background:"var(--z-amber)" }} />
        <span style={{ width:`${pct.hard}%`, background:"var(--z-red)" }} />
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3, 1fr)", gap: "var(--z-space-2)", marginTop: "var(--z-space-35)" }}>
        <IntensityStat label={t.training.easyIntensity} value={pct.easy} color="var(--z-accent)" />
        <IntensityStat label={t.training.moderateIntensity} value={pct.moderate} color="var(--z-amber)" />
        <IntensityStat label={t.training.hardIntensity} value={pct.hard} color="var(--z-red)" />
      </div>
      <p style={{ margin: "var(--z-space-35) var(--z-space-0) var(--z-space-0)", color:"var(--z-muted)", fontSize:12 }}>{t.training.aerobicReference}</p>
    </section>
  );
}

function IntensityStat({ label, value, color }) {
  return <span style={{ fontSize:12, color:"var(--z-muted)", fontFamily:"var(--z-font-mono)" }}><i style={{ display:"inline-block", width:8, height:8, borderRadius: "var(--z-radius-sm)", background:color, marginRight:6 }} />{label} {value}%</span>;
}

function InfoButton({ hint }) {
  const [open, setOpen] = useState(false);
  if (!hint) return null;
  return (
    <span style={{ position:"relative", display:"inline-flex" }}>
      <button
        type="button"
        aria-label={hint}
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        style={{
          width:16, height:16, borderRadius:"50%", display:"inline-flex", alignItems:"center", justifyContent:"center",
          border:"1px solid var(--z-border-muted)", color:open ? "var(--z-accent)" : "var(--z-dim)",
          background:"transparent", fontSize:10, fontFamily:"var(--z-font-mono)", cursor:"pointer", padding: "var(--z-space-0)",
        }}
      >
        i
      </button>
      {open && (
        <span
          role="status"
          style={{
            position:"absolute", right:0, top:"calc(100% + 6px)", zIndex:24,
            width:"min(250px, calc(100vw - 56px))", padding: "var(--z-space-25) var(--z-space-25)",
            borderRadius: "var(--z-radius-md)", border:"1px solid var(--z-border-muted)", background:"var(--z-panel)",
            color:"var(--z-muted)", boxShadow:"0 12px 28px rgba(0,0,0,0.25)",
            fontSize:11, lineHeight:1.55, fontFamily:"var(--z-font-mono)", letterSpacing:"0.01em",
          }}
        >
          {hint}
        </span>
      )}
    </span>
  );
}

function InfoSectionLabel({ children, hint }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap: "var(--z-space-25)", marginTop: "var(--z-space-1)", marginBottom: "var(--z-space-25)", position:"relative" }}>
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
            fontFamily:"var(--z-font-mono)", cursor:"pointer", flexShrink:0, background:"transparent", padding: "var(--z-space-0)",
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
            width:"min(280px, calc(100vw - 48px))", padding: "var(--z-space-25) var(--z-space-3)",
            borderRadius: "var(--z-radius-lg)", border:"1px solid var(--z-border-muted)",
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

function EnginePanel({ current, t }) {
  const f = weekFeatures(current);
  const rows = [
    [t.profile.adaptation, weekReadiness(current), "accent", false],
    [t.profile.fatigueTol, clampPct(f.weeklyLoadDensity), "indigo", false],
    [t.profile.expFactor, clampPct(f.longRunReadinessScore), "purple", false],
    [t.profile.injRisk, clampPct(100 - weekReadiness(current)), "amber", true],
  ];
  return (
    <section style={F.engineCard}>
      {rows.map(([label, value, tok, invert], i) => {
        const status = scoreStatus(value, invert, t);
        return (
        <div key={label} style={{ display:"grid", gridTemplateColumns:"56px 1fr", gap: "var(--z-space-25)", padding:i ? "12px 0 0" : 0, marginTop:i ? 12 : 0, borderTop:i ? "1px solid var(--z-border-muted)" : "none" }}>
          <div style={{ fontSize:28, color:`var(--z-${tok})`, fontFamily:"var(--z-font-mono)", fontWeight:700, lineHeight:1 }}>{value}</div>
          <div>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap: "var(--z-space-2)" }}>
              <span style={{ fontSize:13, color:"var(--z-t1)", fontWeight:700 }}>{label}</span>
              <span style={{ fontSize:9, color:status.color, fontFamily:"var(--z-font-mono)", letterSpacing:"0.12em" }}>{status.label}</span>
            </div>
            <div style={{ height:3, borderRadius: "var(--z-radius-pill)", background:"var(--z-border-muted)", marginTop: "var(--z-space-2)", overflow:"hidden" }}>
              <span style={{ display:"block", width:`${value}%`, height:"100%", background:`var(--z-${tok})` }} />
            </div>
          </div>
        </div>
        );
      })}
    </section>
  );
}

function ActivityWeekPanel({ activities, t, lang }) {
  if (!activities.length) {
    return <div style={{ ...F.histCard, textAlign:"center", padding: "var(--z-space-5) var(--z-space-4)" }}><p style={F.empty}>{t.training.noSessionsThisWeek}</p></div>;
  }
  return (
    <div style={{ display:"flex", flexDirection:"column", gap: "var(--z-space-2)" }}>
      {activities.slice(0, 6).map((item, i) => {
        const s = item.data;
        const name = localizeActivityName(item, t);
        const intensity = activityIntensity(item);
        const color = intensity === "hard" ? "var(--z-amber)" : intensity === "moderate" ? "var(--z-indigo)" : "var(--z-accent)";
        const dateLabel = activityDateLabel(item.ts, lang);
        const km = activityKm(item);
        const vert = activityVert(item);
        const mins = activityTime(item);
        return (
          <div key={`${item.ts}-${i}`} style={F.activityCard}>
            <span style={{ width:8, height:8, borderRadius:"50%", background:color, flexShrink:0 }} />
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ color:"var(--z-t1)", fontWeight:700, fontSize:13, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{name}</div>
              <div style={{ display:"flex", gap: "var(--z-space-15)", alignItems:"center", marginTop: "var(--z-space-1)", color:"var(--z-dim)", fontSize:10, fontFamily:"var(--z-font-mono)" }}>
                <span>{dateLabel}</span>{item.type !== "manual" ? <SourceBadge provider={s.provider} t={t} /> : <Badge label={t.training.manual} color="var(--z-muted)" />}
              </div>
            </div>
            <div style={{ textAlign:"right", flexShrink:0 }}>
              <div style={{ color:"var(--z-t1)", fontWeight:700, fontSize:14 }}>{km ? `${km.toFixed(0)} km` : `${Math.round(mins)}'`}</div>
              <div style={{ color:"var(--z-muted)", fontSize:10, fontFamily:"var(--z-font-mono)", marginTop: "var(--z-space-1)" }}>
                {vert ? `${Math.round(vert).toLocaleString()} m+` : ""}{vert && mins ? " · " : ""}{mins ? formatHours(mins / 60) : ""}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function NF({ label, value, onChange, ph, unit }) {
  return (
    <div>
      <label style={F.lbl}>{label}{unit && <span style={{ color: "var(--z-dim)" }}> ({unit})</span>}</label>
      <input style={{ ...F.inp, marginTop: "var(--z-space-15)" }} type="number" inputMode="decimal"
        value={value} onChange={e => onChange(e.target.value)} placeholder={ph}/>
    </div>
  );
}
function DF({ label, value, onChange }) {
  return (
    <div>
      <label style={F.lbl}>{label}</label>
      <input style={{ ...F.inp, marginTop: "var(--z-space-15)" }} type="date" value={value} onChange={e => onChange(e.target.value)}/>
    </div>
  );
}
function InfoHint({ label, title, body, scale }) {
  const [open, setOpen] = useState(false);
  return (
    <span style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
      <button
        type="button"
        aria-label={`${label}: ${title}`}
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        style={{
          width: 22, height: 22, display: "inline-flex", alignItems: "center", justifyContent: "center",
          padding: "var(--z-space-0)", border: 0, background: "transparent",
          color: "var(--z-accent)", cursor: "pointer",
          fontSize: 16, fontFamily: "var(--z-font-mono)", lineHeight: 1,
          opacity: open ? 1 : 0.82,
        }}>
        ⓘ
      </button>
      {open && (
        <span role="note" style={{
          position: "absolute", zIndex: 20, top: 24, left: 0,
          width: 260, maxWidth: "calc(100vw - 48px)",
          boxSizing: "border-box", padding: "var(--z-space-3) var(--z-space-3)", borderRadius: "var(--z-radius-md)",
          border: "1px solid var(--z-border)", background: "var(--z-panel)",
          boxShadow: "0 10px 30px rgba(0,0,0,0.22)", color: "var(--z-muted)",
          fontSize: 11, fontFamily: "var(--z-font-mono)", lineHeight: 1.55,
          whiteSpace: "normal",
        }}>
          <strong style={{ display: "block", color: "var(--z-t1)", marginBottom: "var(--z-space-1)" }}>{title}</strong>
          <span style={{ display: "block" }}>{body}</span>
          <span style={{ display: "block", color: "var(--z-dim)", marginTop: "var(--z-space-15)" }}>{scale}</span>
        </span>
      )}
    </span>
  );
}

function SF({ label, value, onChange, options, style, info }) {
  return (
    <div style={{ marginBottom: "var(--z-space-3)", ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-15)" }}>
        <label style={F.lbl}>{label}</label>
        {info && <InfoHint label={label} {...info} />}
      </div>
      <select style={{ ...F.inp, marginTop: "var(--z-space-15)" }} value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}
function SLR({ label, value, min, max, step = 1, onChange, display, accent = "var(--z-accent)", hint }) {
  return (
    <div style={{ marginBottom: "var(--z-space-4)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "var(--z-space-15)" }}>
        <div>
          <label style={F.lbl}>{label}</label>
          {hint && <div style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", marginTop: "var(--z-space-05)" }}>{hint}</div>}
        </div>
        <span style={{ fontSize: 13, color: accent, fontFamily: "var(--z-font-body)", fontWeight: 600 }}>{display}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(e.target.value)} style={{ width: "100%", accentColor: accent }}/>
    </div>
  );
}

// ── History weekly card ────────────────────────────────────────────────────────
function WeekCard({ wk, prevScore, i, t, defaultExpanded = false }) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const score  = wk._features?.overallWeeklyReadiness ?? 0;
  const status = scoreStatus(score, false, t);
  const f      = wk._features ?? {};

  return (
    <motion.div style={F.histCard}
      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "var(--z-space-25)" }}>
        <div>
          <span style={{ fontSize: 13, color: "var(--z-muted)", fontFamily: "var(--z-font-body)" }}>{wk.weekId}</span>
          <div style={{ marginTop: "var(--z-space-1)" }}>
            <span style={{ fontSize: 11, letterSpacing: "0.1em", color: status.color, border: `1px solid color-mix(in srgb, ${status.color} 25%, transparent)`, padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)", fontFamily: "var(--z-font-body)" }}>
              {status.label}
            </span>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <span style={{ fontSize: 26, fontFamily: "var(--z-font-serif)", color: status.color }}>{score}</span>
          <div style={{ fontSize: 11, marginTop: "var(--z-space-05)" }}>
            <TrendArrow current={score} previous={prevScore}/>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: "calc(var(--z-space-4) + var(--z-space-1))", marginBottom: "var(--z-space-2)" }}>
        <Stat v={safeVal(wk.totalDistance, "km")}  l={t.training.statDist}/>
        <Stat v={safeVal(wk.totalVertical, "m+")}   l={t.training.statVert}/>
        <Stat v={safeVal(wk.longestRunKm, "km")}    l={t.training.statLong}/>
        <Stat v={safeVal(wk.sessionCount)}           l={t.training.statSess}/>
      </div>

      {/* v2 fueling data */}
      {(Number.isFinite(wk.avgGelRatio) && wk.fuelingObservedSessionCount > 0) && (
        <div style={{ marginBottom: "var(--z-space-2)", display: "flex", gap: "var(--z-space-2)", alignItems: "center" }}>
          <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)" }}>
            {t.training.fuelingData}:
          </span>
          <Badge label={`GEL ${wk.avgGelRatio}%`} color="var(--z-amber)"/>
          <Badge label={`${t.training.realFood} ${100 - wk.avgGelRatio}%`} color="var(--z-accent)"/>
        </div>
      )}

      <div style={{ display: "flex", gap: "var(--z-space-15)", marginBottom: "var(--z-space-2)" }}>
        {wk.hadBackToBack      && <Badge label="B2B"/>}
        {wk.hadNightRun        && <Badge label={overnightLabel(wk.nightTotalHours, t)} color="var(--z-purple)"/>}
        {wk.hadStrengthSession && <Badge label={t.training.strengthShort} color="var(--z-indigo)"/>}
      </div>

      <button onClick={() => setExpanded(e => !e)}
        style={{ background: "none", border: "none", cursor: "pointer", fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", letterSpacing: "0.08em", padding: "var(--z-space-0)" }}>
        {expanded ? `▲ ${t.training.hideSignals}` : `▼ ${t.training.showSignals}`}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden", marginTop: "var(--z-space-25)" }}>
            <div style={{ borderTop: "1px solid var(--z-border-muted)", paddingTop: "var(--z-space-3)" }}>
              <ScoreBar label={t.training.sigLoad}     value={f.weeklyLoadDensity ?? 0}/>
              <ScoreBar label={t.training.sigVert}     value={f.verticalStressIndex ?? 0}/>
              <ScoreBar label={t.training.sigLongRun}  value={f.longRunReadinessScore ?? 0}/>
              <ScoreBar label={t.training.sigFueling}  value={f.fuelingConsistencyScore}/>
              <ScoreBar label={t.training.sigStrength} value={f.strengthSupportIndex ?? 0} color="var(--z-indigo)"/>
              {f.nightRunAdaptationScore > 0 && <ScoreBar label={t.training.sigNight} value={f.nightRunAdaptationScore} color="var(--z-purple)"/>}
              {/* Sleep/stress modifiers */}
              {f.sleepModifier !== undefined && (
                <div style={{ marginTop: "var(--z-space-2)", fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)" }}>
                  {t.training.sleepModifier}: <span style={{ color: f.sleepModifier >= 0 ? "var(--z-accent)" : "var(--z-red)" }}>{f.sleepModifier >= 0 ? "+" : ""}{f.sleepModifier}</span>
                  {" · "}
                  {t.training.stressModifier}: <span style={{ color: f.stressModifier >= 0 ? "var(--z-accent)" : "var(--z-red)" }}>{f.stressModifier >= 0 ? "+" : ""}{f.stressModifier}</span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function TrainingPage({ uid, initialTab, initialSessionDraft, initialHistoryView, initialActivityTypeFilter, onCoachTrigger }) {
  const { t, lang } = useLang();
  const [mode,    setMode]    = useState(initialTab ?? "training");

  // Refresh weekly signals from Firestore whenever user opens the History tab.
  // Also re-aggregates current week's metrics so data is never stale after Strava sync.
  useEffect(() => {
    if (mode !== "history" || !uid) return;
    const currentWeekId = getWeekId();
    writeWeeklySignalsFromSessionSignals(uid, currentWeekId)
      .catch(() => {})
      .finally(() => {
        getRecentWeeklySignals(uid, 12).then(setWeeks).catch(() => {});
      });
  }, [mode, uid]);
  const [saving,  setSaving]  = useState(false);
  const [saved,   setSaved]   = useState(false);
  const [error,   setError]   = useState(null);
  const [preview, setPreview] = useState(null);
  const [weeks,   setWeeks]   = useState([]);
  const [sessions,setSessions]= useState([]);
  const [activePlan, setActivePlan] = useState(null);
  const [sessionSignals, setSessionSignals] = useState([]);
  const [showCoachTrigger, setShowCoachTrigger] = useState(false);
  // D4-INT-S3 — synced activities
  const [syncedActivities,  setSyncedActivities]  = useState([]);
  const [stravaConnected,   setStravaConnected]   = useState(false);
  const [activityBackfill,  setActivityBackfill]  = useState(false);
  const [activityFilter,    setActivityFilter]    = useState('7d');
  const [activityTypeFilter,setActivityTypeFilter]= useState(initialActivityTypeFilter ?? "all");
  const [historyView,       setHistoryView]       = useState(initialHistoryView ?? "weeks");
  const [visibleWeekCount,  setVisibleWeekCount]  = useState(6);
  const [strengthEnrichDrafts, setStrengthEnrichDrafts] = useState({});
  const [strengthEnrichSaving, setStrengthEnrichSaving] = useState(null);
  const backfilledRef = useRef(false);

  useEffect(() => {
    if (initialTab) setMode(initialTab);
    if (initialHistoryView) setHistoryView(initialHistoryView);
    if (initialActivityTypeFilter) setActivityTypeFilter(initialActivityTypeFilter);
  }, [initialTab, initialHistoryView, initialActivityTypeFilter]);

  // ── Week Log context fields (only remaining manual inputs) ────────────────
  const [context, setContext] = useState({
    avgSleepHours: "7",
    avgStressLevel: "5",
  });
  const [recoveryExceptions, setRecoveryExceptions] = useState([]);
  const [recoveryEntry, setRecoveryEntry] = useState({
    dateKey: new Date().toISOString().split("T")[0],
    poorSleep: false,
    sleepHours: "6",
    highStress: false,
    stressLevel: "7",
  });
  const wr = (k, v) => setRecoveryEntry(p => ({ ...p, [k]: v }));

  // ── Session form state ─────────────────────────────────────────────────────
  const defaultSess = {
    date:              new Date().toISOString().split("T")[0],
    activityType:      "strength",   // strength | cross_train
    runSurface:        "road",       // road | trail
    roadSubType:       "easy",       // easy | tempo | interval | long_run | recovery | vert
    trailTerrain:      "trail_easy", // trail_easy | trail_technical | mixed
    strengthFocus:     [],
    distance:          "",
    duration:          "",
    verticalGain:      "",           // D+ — only for trail or road vert
    perceivedEffort:   "6",
    // Road Uphill specific
    maxGradient:       "",           // % for treadmill sub-type
    // Trail modifiers
    nightRunning:      false,
    nightDurationHours:"0",
    backToBack:        false,
    // Fueling (trail only)
    fuelingUsed:       false,
    gelRatio:          "50",
    fuelingFrequency:  "45",
    // Notes
    notes:             "",
  };
  const [sess, setSess] = useState(() => ({ ...defaultSess, ...(initialSessionDraft ?? {}) }));
  const ws = (k, v) => setSess(p => ({ ...p, [k]: v }));

  const showRunFields    = sess.activityType === "run";
  const showStrFields    = sess.activityType === "strength";
  const showTrailFields  = showRunFields && isTrail(sess.runSurface);
  const showRoadFields   = showRunFields && !isTrail(sess.runSurface);
  const isVertSession    = showRoadFields && sess.roadSubType === "vert";
  const isTreadmill      = showRoadFields && sess.roadSubType === "treadmill";
  const isUphillSession  = isVertSession || isTreadmill;
  const showDPlus        = showTrailFields || isVertSession;  // D+ for trail + outdoor vert
  const showGradient     = isTreadmill;                       // gradient for treadmill
  const showFueling      = showTrailFields;                   // fueling trail only

  // ── Load data ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return;
    getRecentWeeklySignals(uid, 12).then(setWeeks).catch(console.error);
    getRecentSessions(uid, 8).then(setSessions).catch(console.error);
    getActivePlan(uid).then(setActivePlan).catch(() => setActivePlan(null));
    getSessionSignalsRecent(db, uid, 14).then(setSessionSignals).catch(() => setSessionSignals([]));
    syncWeeklyRecoveryContext(uid, getWeekId())
      .then(({ exceptions: items, context: recovery }) => {
        setRecoveryExceptions(items);
        setContext({
          avgSleepHours: String(recovery.avgSleepHours),
          avgStressLevel: String(recovery.avgStressLevel),
        });
      })
      .catch(() => {});

    // D4-INT-S3 — load synced activities + backfill session signals once per mount
    let cancelled = false;
    async function loadActivities() {
      try {
        const integration = await getStravaIntegration(uid);
        if (!cancelled) setStravaConnected(!!integration?.connected);

        const acts = await getActivitiesForDisplay(db, uid, 120);
        if (!cancelled) setSyncedActivities(acts);

        // Backfill sessionSignals + weekly rollup once per component session
        if (acts.length > 0 && !backfilledRef.current) {
          backfilledRef.current = true;
          setActivityBackfill(true);
          try {
            await writeSessionSignals(db, uid, acts, 60);
            // Rollup weeks covered by synced activities (up to 8)
            const weekIds = [...new Set(
              acts
                .filter(a => a.startDate || a.startDateLocal)
                .map(a => {
                  // Prefer startDate (UTC with Z suffix) — timezone-agnostic in all envs
                  const raw = a.startDate ?? a.startDateLocal;
                  const d = new Date(raw);
                  if (isNaN(d.getTime())) return null; // guard: skip corrupt activities
                  const tmp = new Date(d.getFullYear(), d.getMonth(), d.getDate());
                  tmp.setDate(tmp.getDate() + 4 - (tmp.getDay() || 7));
                  const yr = new Date(tmp.getFullYear(), 0, 1);
                  const wn = Math.ceil((((tmp - yr) / 86400000) + 1) / 7);
                  return `${tmp.getFullYear()}-W${String(wn).padStart(2,"0")}`;
                })
                .filter(Boolean) // drop nulls from corrupt activities
            )].sort().reverse().slice(0, 8);
            for (const wkId of weekIds) {
              await writeWeeklySignalsFromSessionSignals(uid, wkId);
            }
            // Refresh weekly signals so WeekCards reflect new data
            const fresh = await getRecentWeeklySignals(uid, 12);
            if (!cancelled) setWeeks(fresh);
            const freshSignals = await getSessionSignalsRecent(db, uid, 14).catch(() => []);
            if (!cancelled) setSessionSignals(freshSignals);
          } catch (e) { console.error("backfill", e); }
          finally { if (!cancelled) setActivityBackfill(false); }
        }
      } catch (e) {
        if (e.code === "failed-precondition" && e.message?.includes("building")) {
          // Firestore index still building — silent, user sees empty list
          console.warn("Firestore index building — retry in a minute.");
        } else {
          console.error("loadActivities", e);
        }
      }
    }
    loadActivities();
    return () => { cancelled = true; };
  }, [uid]);

  // ── Live preview: aggregate from sessionSignals (unified: Strava + manual) ──
  // Falls back to manual sessions if no sessionSignals exist yet.
  const refreshPreview = useCallback(async () => {
    if (!uid) return;
    try {
      const weekId = getWeekId();
      // Primary: sessionSignals (includes Strava + manual via pipeline)
      let agg = await aggregateWeekFromSessionSignals(uid, weekId);
      // Fallback: legacy manual sessions only
      if (!agg) agg = await aggregateWeekFromSessions(uid, weekId);
      if (agg) {
        const features = computeWeeklyFeatures({
          ...agg,
          avgSleepHours:  toNum(context.avgSleepHours),
          avgStressLevel: toNum(context.avgStressLevel),
        });
        setPreview({ ...agg, ...features });
      } else {
        // No sessions at all — still show context sliders (preview null = save context only)
        setPreview(null);
      }
    } catch (e) { console.error(e); }
  }, [uid, context]);

  useEffect(() => { refreshPreview(); }, [refreshPreview]);

  // ── Save session ───────────────────────────────────────────────────────────
  async function doSaveSession() {
    if (!["strength", "cross_train"].includes(sess.activityType)) {
      setError(t.training.runSyncedFromProvider ?? "GPS activities are synced from providers.");
      return;
    }
    if (!sess.duration) { setError(t.errors.enterDuration); return; }
    setSaving(true); setError(null);
    try {
      const dateVal = new Date(sess.date);
      const payload = {
        date:            dateVal,
        dateKey:         sess.date,
        activityType:    sess.activityType,
        perceivedEffort: toNum(sess.perceivedEffort),
        notes:           sess.notes,
      };

      if (sess.activityType === "run") {
        payload.runSurface = sess.runSurface;
        payload.distance   = toNum(sess.distance);
        payload.duration   = toNum(sess.duration);

        if (isTrail(sess.runSurface)) {
          // Trail session
          payload.trailTerrain       = sess.trailTerrain;
          payload.verticalGain       = toNum(sess.verticalGain);   // D+
          payload.backToBack         = sess.backToBack;
          payload.nightRunning       = sess.nightRunning;
          payload.nightDurationHours = sess.nightRunning ? toNum(sess.nightDurationHours) : 0;
          payload.fuelingUsed        = sess.fuelingUsed;
          payload.gelRatio           = sess.fuelingUsed ? toNum(sess.gelRatio) : null;
          payload.fuelingFrequency   = sess.fuelingUsed ? sess.fuelingFrequency : null;
        } else {
          // Road session
          payload.roadSubType = sess.roadSubType;
          if (isVertSession) {
            // Outdoor vert — user enters actual D+
            payload.verticalGain = toNum(sess.verticalGain);
          } else if (isTreadmill) {
            // Treadmill — compute D+ equivalent: distance(km) × gradient(%) × 10
            const dist = toNum(sess.distance);
            const grad = toNum(sess.maxGradient);
            payload.maxGradient        = grad;
            payload.verticalGainEquiv  = dist > 0 && grad > 0
              ? Math.round(dist * grad / 100 * 1000)
              : 0;
            // verticalGain = equivalent for aggregation purposes
            payload.verticalGain = payload.verticalGainEquiv;
          }
        }
      }

      if (sess.activityType === "strength") {
        payload.strengthFocus = sess.strengthFocus;
        payload.duration      = toNum(sess.duration);
      }

      if (sess.activityType === "cross_train") {
        payload.duration = toNum(sess.duration);
      }

      await addTrainingSession(uid, payload);
      await writeWeeklySignalsFromSessionSignals(uid, getWeekId(dateVal)).catch(() => null);
      const fresh = await getRecentSessions(uid, 8);
      getRecentWeeklySignals(uid, 12).then(setWeeks).catch(() => {});
      getSessionSignalsRecent(db, uid, 14).then(setSessionSignals).catch(() => {});
      setSessions(fresh);
      setSess(defaultSess);
      setSaved(true);
      await refreshPreview(); // update live preview after new session
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      console.error(e);
      setError(t.errors.saveFailed + ": " + e.message);
    } finally { setSaving(false); }
  }

  // ── Save weekly signal ───────────────────────────────────────────────────────
  // When sessions exist: aggregate + context → full weeklySignal
  // When no sessions:    context-only save (sleep/stress still valuable for Coach)
  async function doSaveWeek() {
    setSaving(true); setError(null);
    try {
      const weekId = getWeekId();
      await saveWeeklyContext(uid, weekId, computeWeeklyRecoveryContext(recoveryExceptions));

      const fresh = await getRecentWeeklySignals(uid, 12);
      setWeeks(fresh);
      setSaved(true);
      setShowCoachTrigger(true);
      setTimeout(() => { setSaved(false); setMode("history"); }, 1200);
    } catch (e) {
      console.error(e);
      setError(t.errors.saveFailed + ": " + e.message);
    } finally { setSaving(false); }
  }

  async function doSaveRecoveryIssue() {
    if (!recoveryEntry.poorSleep && !recoveryEntry.highStress) {
      setError(t.training.selectRecoveryIssue);
      return;
    }
    setSaving(true); setError(null);
    try {
      const date = new Date(`${recoveryEntry.dateKey}T12:00:00`);
      const weekId = getWeekId(date);
      if (weekId !== getWeekId()) {
        setError(t.training.recoveryCurrentWeekOnly);
        return;
      }
      const result = await saveRecoveryException(uid, {
        dateKey: recoveryEntry.dateKey,
        weekId,
        sleepHours: recoveryEntry.poorSleep ? toNum(recoveryEntry.sleepHours) : null,
        stressLevel: recoveryEntry.highStress ? toNum(recoveryEntry.stressLevel) : null,
      });
      setRecoveryExceptions(result.exceptions);
      setContext({
        avgSleepHours: String(result.context.avgSleepHours),
        avgStressLevel: String(result.context.avgStressLevel),
      });
      setRecoveryEntry(p => ({ ...p, poorSleep: false, highStress: false }));
      setSaved(true);
      await refreshPreview();
      setTimeout(() => setSaved(false), 1800);
    } catch (e) {
      console.error(e);
      setError(t.errors.saveFailed + ": " + e.message);
    } finally { setSaving(false); }
  }

  async function saveStrengthEnrichment(activity) {
    const selected = strengthEnrichDrafts[activity.id] ?? [];
    if (!selected.length) return;
    setStrengthEnrichSaving(activity.id);
    setError(null);
    try {
      await enrichStrengthActivity(uid, activity.id, { strengthFocus: selected });
      setSyncedActivities(prev => prev.map(act => act.id === activity.id
        ? {
            ...act,
            strengthFocus: selected,
            strengthFocusSource: "user_enrichment",
            userEnrichment: {
              ...(act.userEnrichment ?? {}),
              strengthFocus: selected,
              strengthFocusSource: "user_enrichment",
              updatedAt: new Date().toISOString(),
            },
          }
        : act
      ));
      const d = new Date(activity.startDate ?? activity.startDateLocal ?? Date.now());
      await writeWeeklySignalsFromSessionSignals(uid, getWeekId(d)).catch(() => null);
      getSessionSignalsRecent(db, uid, 14).then(setSessionSignals).catch(() => {});
      getRecentWeeklySignals(uid, 12).then(setWeeks).catch(() => {});
      await refreshPreview();
    } catch (e) {
      console.error(e);
      setError(t.errors.saveFailed + ": " + e.message);
    } finally {
      setStrengthEnrichSaving(null);
    }
  }

  async function doDeleteRecoveryIssue(item) {
    setSaving(true); setError(null);
    try {
      const result = await deleteRecoveryException(uid, item.dateKey, item.weekId);
      setRecoveryExceptions(result.exceptions);
      setContext({
        avgSleepHours: String(result.context.avgSleepHours),
        avgStressLevel: String(result.context.avgStressLevel),
      });
      await refreshPreview();
    } catch (e) {
      setError(t.errors.saveFailed + ": " + e.message);
    } finally { setSaving(false); }
  }

  // ── Activity type selector ─────────────────────────────────────────────────
  function ActivityTypeSelector() {
    return (
      <div style={{ display: "flex", gap: "var(--z-space-2)", marginBottom: "var(--z-space-4)" }}>
        {Object.entries(ACTIVITY_TYPES).map(([key, cfg]) => (
          <button key={key} onClick={() => ws("activityType", key)} style={{
            flex: 1, padding: "var(--z-space-25) var(--z-space-0)", borderRadius: "var(--z-radius-md)", border: "1px solid",
            fontSize: 12, letterSpacing: "0.06em", cursor: "pointer",
            fontFamily: "var(--z-font-body)", transition: "all 0.15s",
            borderColor: sess.activityType === key ? `color-mix(in srgb, ${cfg.color} 50%, transparent)` : "var(--z-border-muted)",
            color:       sess.activityType === key ? cfg.color : "var(--z-dim)",
            backgroundColor: sess.activityType === key ? `color-mix(in srgb, ${cfg.color} 8%, transparent)` : "transparent",
          }}>
            {cfg.icon} {activityOptionLabel(key, cfg.label, t)}
          </button>
        ))}
      </div>
    );
  }

  // ── Surface selector (Road / Trail) ─────────────────────────────────────────
  function SurfaceSelector() {
    return (
      <div style={{ display: "flex", gap: "var(--z-space-2)", marginBottom: "var(--z-space-35)" }}>
        {[["road", "🏙️", "var(--z-muted)", t.training.road], ["trail", "🌿", "var(--z-accent)", t.training.trail]].map(([key, icon, color, label]) => (
          <button key={key} onClick={() => ws("runSurface", key)} style={{
            flex: 1, padding: "var(--z-space-25) var(--z-space-0)", borderRadius: "var(--z-radius-sm)", border: "1px solid",
            fontSize: 13, letterSpacing: "0.06em", cursor: "pointer",
            fontFamily: "var(--z-font-body)", transition: "all 0.15s",
            borderColor: sess.runSurface === key ? `color-mix(in srgb, ${color} 50%, transparent)` : "var(--z-border-muted)",
            color:       sess.runSurface === key ? color : "var(--z-dim)",
            backgroundColor: sess.runSurface === key ? `color-mix(in srgb, ${color} 8%, transparent)` : "transparent",
          }}>
            {icon} {label}
          </button>
        ))}
      </div>
    );
  }

  // ── Road sub-type selector — 2 groups ───────────────────────────────────
  function RoadSubTypeSelector() {
    function SubBtn({ k, icon, color, label }) {
      const on = sess.roadSubType === k;
      return (
        <button onClick={() => ws("roadSubType", k)} style={{
          padding: "var(--z-space-2) var(--z-space-3)", borderRadius: "var(--z-radius-sm)", border: "1px solid",
          fontSize: 12, letterSpacing: "0.05em", cursor: "pointer",
          fontFamily: "var(--z-font-body)", transition: "all 0.15s",
          borderColor: on ? `color-mix(in srgb, ${color} 50%, transparent)` : "var(--z-border-muted)",
          color:       on ? color : "var(--z-dim)",
          backgroundColor: on ? `color-mix(in srgb, ${color} 8%, transparent)` : "transparent",
        }}>
          {icon} {label}
        </button>
      );
    }
    return (
      <div style={{ marginBottom: "var(--z-space-35)" }}>
        {/* Group 1 — Run Type */}
        <label style={F.lbl}>{t.training.runType}</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--z-space-2)", marginTop: "var(--z-space-2)", marginBottom: "var(--z-space-3)" }}>
          {ROAD_SUBTYPES.map(([k, icon, color, label]) => (
            <SubBtn key={k} k={k} icon={icon} color={color} label={activityOptionLabel(k, label, t)}/>
          ))}
        </div>
        {/* Group 2 — Uphill Training */}
        <label style={{ ...F.lbl, color: "var(--z-purple)" }}>{t.training.uphillTraining}</label>
        <div style={{ display: "flex", gap: "var(--z-space-2)", marginTop: "var(--z-space-2)" }}>
          {UPHILL_SUBTYPES.map(([k, icon, color, label]) => (
            <SubBtn key={k} k={k} icon={icon} color={color} label={activityOptionLabel(k, label, t)}/>
          ))}
        </div>
      </div>
    );
  }

  // ── Trail terrain selector ────────────────────────────────────────────────
  function TrailTerrainSelector() {
    return (
      <div style={{ marginBottom: "var(--z-space-35)" }}>
        <label style={F.lbl}>{t.training.trailTerrain}</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--z-space-2)", marginTop: "var(--z-space-2)" }}>
          {TRAIL_TERRAINS.map(([key, icon, color, label]) => (
            <button key={key} onClick={() => ws("trailTerrain", key)} style={{
              padding: "var(--z-space-2) var(--z-space-3)", borderRadius: "var(--z-radius-sm)", border: "1px solid",
              fontSize: 12, letterSpacing: "0.05em", cursor: "pointer",
              fontFamily: "var(--z-font-body)", transition: "all 0.15s",
              borderColor: sess.trailTerrain === key ? `color-mix(in srgb, ${color} 50%, transparent)` : "var(--z-border-muted)",
              color:       sess.trailTerrain === key ? color : "var(--z-dim)",
              backgroundColor: sess.trailTerrain === key ? `color-mix(in srgb, ${color} 8%, transparent)` : "transparent",
            }}>
              {icon} {activityOptionLabel(key, label, t)}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const weekActivities = buildWeekActivities(syncedActivities, sessions);
  const currentWeekId = getWeekId();
  const storedCurrentWeek = weeks.find(w => w.weekId === currentWeekId) ?? null;
  const currentWeek = currentWeekSnapshot(preview ?? storedCurrentWeek, currentWeekId);
  const trendWeeks = [
    currentWeek,
    ...weeks.filter(w => w.weekId !== currentWeekId),
  ];
  const weekProgressRatio = currentWeekProgressRatio();
  const currentActivePlan = activePlan?.weekId === currentWeekId ? activePlan : null;
  const overviewCopy = trainingCopy(lang);
  const planAdherenceOverview = currentActivePlan?.planItems?.length
    ? matchPlanToActuals(currentActivePlan.planItems, currentActivePlan.weekId, sessionSignals)
    : null;
  const actualKm = round1(currentWeek.totalDistance ?? 0);
  const actualVert = Math.round(num(currentWeek.totalVertical));
  const actualSessions = Number(currentWeek.sessionCount ?? 0);
  const actualHours = Number(currentWeek.totalDurationHours ?? 0);
  const targetKm = round1(currentActivePlan?.weekTargets?.totalKm ?? 0);
  const projectedKm = targetKm > 0 ? round1(actualKm / weekProgressRatio) : null;
  const targetSessions = Number(currentActivePlan?.weekTargets?.sessionCount ?? planAdherenceOverview?.weekSummary?.plannedActiveCount ?? 0);
  const planVertTarget = currentActivePlan?.planItems?.reduce((sum, item) => sum + num(item.targetVertM), 0) ?? 0;
  const targetVert = Math.round(planVertTarget);
  const kmPct = pctOf(actualKm, targetKm);
  const sessionPct = pctOf(actualSessions, targetSessions);
  const vertPct = pctOf(actualVert, targetVert);

  return (
    <div style={F.page}>
      <PageHeader title={lang === "vi" ? "TẬP LUYỆN" : "TRAINING"} meta={currentWeekId} />

      {/* Tabs */}
      <TabBar
        tabs={[["training", t.training.tabOverview], ["log", t.training.weekLog], ["session", t.training.session], ["history", t.training.history]]}
        active={mode}
        onChange={(id) => { setMode(id); setError(null); }}
      />

      <ErrorBanner message={error}/>


      {/* ── TRAINING OVERVIEW ── */}
      {mode === "training" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: "var(--z-space-6)" }}>

          {/* Progress header card */}
          <section style={F.progressCard}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap: "var(--z-space-25)", marginBottom: "var(--z-space-3)" }}>
              <span style={F.kicker}>{overviewCopy.completedThisWeek} · {overviewCopy.weekInProgress}</span>
              <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily:"var(--z-font-mono)" }}>
                {kmPct != null ? `${kmPct}%` : overviewCopy.noTarget}
              </span>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3, 1fr)", gap: "var(--z-space-25)" }}>
              <ProgressStat value={`${actualKm}km`} target={targetKm > 0 ? `${targetKm}km` : null} label="KM" pct={kmPct} />
              <ProgressStat value={actualSessions} target={targetSessions > 0 ? targetSessions : null} label={overviewCopy.sessions} pct={sessionPct} />
              <ProgressStat value={`${actualVert.toLocaleString()}m+`} target={targetVert > 0 ? `${targetVert.toLocaleString()}m+` : null} label="D+" pct={vertPct} />
            </div>
            <div style={{ display:"flex", justifyContent:"space-between", gap: "var(--z-space-25)", marginTop: "var(--z-space-3)", paddingTop: "var(--z-space-25)", borderTop:"1px solid var(--z-border-muted)" }}>
              <span style={{ color:"var(--z-dim)", fontSize:11, fontFamily:"var(--z-font-mono)" }}>
                {actualHours > 0 ? `${Math.floor(actualHours)}:${String(Math.round((actualHours % 1) * 60)).padStart(2, "0")}h` : "—"}
                {projectedKm != null ? ` · ${overviewCopy.provisional} ${projectedKm}km` : ""}
              </span>
              <span style={{ color:"var(--z-muted)", fontSize:11, fontFamily:"var(--z-font-mono)", textAlign:"right" }}>
                {targetKm > 0
                  ? (lang === "vi" ? `Mục tiêu tuần: ${targetKm}km · ${targetSessions} buổi` : `Weekly target: ${targetKm}km · ${targetSessions} sessions`)
                  : (lang === "vi" ? "Chưa có mục tiêu plan tuần" : "No weekly plan target")}
              </span>
            </div>
            <div style={{ marginTop: "var(--z-space-25)", color:"var(--z-dim)", fontSize:11, lineHeight:1.5, fontFamily:"var(--z-font-mono)" }}>
              {overviewCopy.currentWeekGuard}
            </div>
          </section>

          <SectionLabel>{overviewCopy.loadStatus}</SectionLabel>
          <LoadStatusCard current={currentWeek} weeks={trendWeeks} lang={lang} isCurrentWeek />

          <SectionLabel>{overviewCopy.trendTitle}</SectionLabel>
          <TrendPanel weeks={trendWeeks} lang={lang} />

          {/* Week label */}
          {currentActivePlan?.planItems?.length > 0 ? (() => {
            const planWeekId = currentActivePlan.weekId;
            const planAdherence = planAdherenceOverview;
            const resultByWorkoutId = new Map((planAdherence?.dayResults ?? []).map(item => [item.workoutId, item]));
            const statusColor = {
              done: "var(--z-accent)", over: "var(--z-dim)", short: "var(--z-amber)",
              missed: "var(--z-red)", today: "var(--z-accent)", upcoming: "var(--z-dim)",
              rest: "var(--z-border-muted)", bonus: "var(--z-indigo)", no_data: "var(--z-dim)",
            };
            const typeColor = {
              easy: "var(--z-accent)", long: "var(--z-accent)", tempo: "var(--z-amber)",
              interval: "var(--z-purple)", strength: "var(--z-indigo)", crosstrain: "var(--z-dim)",
              rest: "var(--z-border-muted)",
            };
            const todayKey = JS_DAY_TO_PLAN_DAY[new Date().getDay()];
            const todayPlanIndex = planDayIndex(todayKey);
            const sortedPlanItems = currentActivePlan.planItems
              .map((item, index) => ({ ...item, _uiIndex: index }))
              .sort((a, b) => planDayIndex(a.day) - planDayIndex(b.day) || a._uiIndex - b._uiIndex);
            const todayItems = sortedPlanItems.filter(item => item.day === todayKey && item.type !== "rest");
            const nextActive = sortedPlanItems
              .find(item => item.type !== "rest" && planDayIndex(item.day) > todayPlanIndex);
            const nextItems = nextActive
              ? sortedPlanItems.filter(item => item.day === nextActive.day && item.type !== "rest")
              : [];
            const visibleItemsRaw = todayItems.length
              ? [...todayItems, ...nextItems]
              : nextItems.length
              ? nextItems
              : sortedPlanItems.filter(item => item.type !== "rest").slice(0, 3);
            const visibleItems = visibleItemsRaw.slice(0, 4);
            const completed = planAdherence?.weekSummary?.completedCount ?? 0;
            const planned = planAdherence?.weekSummary?.plannedActiveCount ?? 0;
            const weekPlanLabels = t.training?.weekPlan ?? {};
            return (
              <>
              <SectionLabel>{overviewCopy.weekPlanPreview} · {currentWeekId}</SectionLabel>
              <div style={{ background:"var(--z-panel)", border:"1px solid var(--z-border-muted)",
                borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-3) var(--z-space-35)", marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" }}>
                <div style={{ display:"flex", justifyContent:"space-between",
                  alignItems:"center", gap: "var(--z-space-2)", marginBottom: "var(--z-space-25)" }}>
                  <span style={{ fontSize:11, color:"var(--z-accent)", fontFamily: "var(--z-font-body)",
                    letterSpacing:"0.12em", fontWeight:700 }}>
                    {weekPlanLabels.execution ?? "THIS WEEK EXECUTION"} · {planWeekId}
                  </span>
                  <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily: "var(--z-font-body)" }}>
                    {completed}/{planned || 0} · {planAdherence?.weekSummary?.adherencePct ?? 0}%
                  </span>
                </div>
                {visibleItems.map((item, index) => {
                  const itemId = item.workoutId ?? `${item.day}:${item.type}:${item._uiIndex ?? index}`;
                  const dr = item.workoutId
                    ? resultByWorkoutId.get(item.workoutId)
                    : (planAdherence?.dayResults ?? []).find(d => d.day === item.day && d.type === item.type);
                  const st = dr?.status ?? "no_data";
                  const col = typeColor[item.type] ?? "var(--z-dim)";
                  return (
                    <div key={itemId} style={{ display:"flex", flexDirection:"column",
                      gap: "var(--z-space-1)", padding: "var(--z-space-2) var(--z-space-0)", borderTop:"1px solid rgba(var(--z-border-muted-rgb), 0.55)" }}>
                      <div style={{ display:"flex", alignItems:"center", gap: "var(--z-space-2)" }}>
                        <span style={{ width:28, fontSize:10, color:"var(--z-dim)",
                          fontFamily: "var(--z-font-body)", letterSpacing:"0.08em", flexShrink:0 }}>
                          {planDayLabel(item.day, t)}
                        </span>
                        <span style={{ width:7, height:7, borderRadius:"50%",
                          background:col, flexShrink:0 }}/>
                        <span style={{ fontSize:11, color:col,
                          fontFamily: "var(--z-font-body)", letterSpacing:"0.04em", flex:1 }}>
                          {st === "done" || st === "over" ? overviewCopy.completed : item.day === todayKey ? overviewCopy.today : overviewCopy.next}
                        </span>
                        <span style={{ fontSize:10, color:statusColor[st] ?? "var(--z-dim)",
                          fontFamily: "var(--z-font-body)", letterSpacing:"0.06em", flexShrink:0 }}>
                          {planStatusLabel(st, item, todayKey, t)}
                        </span>
                      </div>
                      <div style={{ paddingLeft: "43px", display:"flex", flexDirection:"column", gap: "var(--z-space-05)" }}>
                        {(item.targetKm > 0 || item.targetDurationMin > 0 || item.targetVertM > 0) && (
                          <span style={{ fontSize:11, color:"var(--z-t1)", fontFamily: "var(--z-font-body)" }}>
                            {[item.targetKm > 0 && `${item.targetKm}km`,
                              item.targetDurationMin > 0 && formatMinutes(item.targetDurationMin, t),
                              item.targetVertM > 0 && `D+${item.targetVertM}m`
                            ].filter(Boolean).join(" · ")}
                          </span>
                        )}
                        {item.note && (
                          <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily: "var(--z-font-body)",
                            lineHeight:1.5, whiteSpace:"pre-wrap" }}>
                            {briefText(localizePlanNote(item.note, lang))}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div style={{ display:"flex", justifyContent:"space-between", gap: "var(--z-space-2)",
                  borderTop:"1px solid rgba(var(--z-border-muted-rgb), 0.55)", paddingTop: "var(--z-space-25)", marginTop: "var(--z-space-05)" }}>
                  <span style={{ fontSize:11, color:"var(--z-dim)", fontFamily: "var(--z-font-body)", letterSpacing:"0.06em" }}>
                    {weekPlanLabels.target ?? "PLAN TARGET"}
                  </span>
                  <span style={{ fontSize:11, color:"var(--z-muted)", fontFamily: "var(--z-font-body)", textAlign:"right" }}>
                    {weekPlanLabels.targetSummary
                      ? weekPlanLabels.targetSummary(
                          currentActivePlan.weekTargets?.totalKm ?? 0,
                          currentActivePlan.weekTargets?.sessionCount ?? planned,
                          currentActivePlan.weekTargets?.longRunKm ?? 0
                        )
                      : `${currentActivePlan.weekTargets?.totalKm ?? 0}km · ${currentActivePlan.weekTargets?.sessionCount ?? planned} sessions · long ${currentActivePlan.weekTargets?.longRunKm ?? 0}km`}
                  </span>
                </div>
              </div>
              </>
            );
          })() : (
            <>
              <SectionLabel>{overviewCopy.weekPlanPreview} · {currentWeekId}</SectionLabel>
              <div style={{ ...F.histCard, marginBottom: "calc(var(--z-space-4) + var(--z-space-1))", textAlign:"center", padding: "calc(var(--z-space-4) + var(--z-space-1)) var(--z-space-4)" }}>
                <p style={{ ...F.empty, margin:0 }}>{overviewCopy.noActivePlan}</p>
              </div>
            </>
          )}

          <SectionLabel>{t.training.weekActivities}</SectionLabel>
          <ActivityWeekPanel activities={weekActivities} t={t} lang={lang} />
          <div style={{ ...F.miniNote, marginTop: "var(--z-space-2)", marginBottom: "var(--z-space-4)" }}>
            {t.training.actualsMatchedFromProvider}
          </div>

          <SectionLabel>{t.training.intensityDistribution}</SectionLabel>
          <IntensityPanel activities={weekActivities} t={t} />

          <InfoSectionLabel hint={t.training.engineScoresHint}>{t.profile.engineScores}</InfoSectionLabel>
          <EnginePanel current={currentWeek} t={t} />

          {/* Daily activity timeline */}
          {false && (() => {
            const now = Date.now();
            const cutoff = now - 8 * 86400000; // 8 days back

            // Build day-grouped list from synced activities + manual sessions
            const syncedThisWeek = syncedActivities
              .filter(a => a.provider !== "manual")
              .filter(a => {
                const d = a.startDate ?? a.startDateLocal;
                return d ? new Date(d).getTime() >= cutoff : false;
              });

            const manualThisWeek = sessions.filter(s => {
              const d = s.date?.toDate ? s.date.toDate() : s.date ? new Date(s.date) : null;
              return d ? d.getTime() >= cutoff : false;
            });

            // Combine + sort newest first
            const allItems = [
              ...syncedThisWeek.map(a => ({
                type: "synced", data: a,
                ts: new Date(a.startDate ?? a.startDateLocal).getTime(),
                dayLabel: formatActivityDate(new Date(a.startDate ?? a.startDateLocal), lang, { weekday: "short", month: "short", day: "numeric" }),
              })),
              ...manualThisWeek.map(s => {
                const d = s.date?.toDate ? s.date.toDate() : new Date(s.date);
                return { type: "manual", data: s, ts: d.getTime(),
                  dayLabel: formatActivityDate(d, lang, { weekday: "short", month: "short", day: "numeric" }) };
              }),
            ].sort((a, b) => b.ts - a.ts);

            if (allItems.length === 0) {
              return (
                <div style={{ ...F.histCard, textAlign: "center", padding: "var(--z-space-5) var(--z-space-4)" }}>
                  <p style={{ fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", margin: 0 }}>
                    {stravaConnected ? t.training.noSessionsThisWeek : t.training.noSessionsYet}
                  </p>
                </div>
              );
            }

            // Group by day
            const byDay = [];
            for (const item of allItems) {
              const last = byDay[byDay.length - 1];
              if (last && last.dayLabel === item.dayLabel) {
                last.items.push(item);
              } else {
                byDay.push({ dayLabel: item.dayLabel, items: [item] });
              }
            }

            const todayStr = new Date().toDateString();
            const yesterdayStr = new Date(Date.now() - 86400000).toDateString();

            return (
              <>
                <SectionLabel>{t.training.recentActuals}</SectionLabel>
                {byDay.slice(0, 3).map((group, gi) => {
              // Friendly day label
              const d = new Date(group.items[0].ts);
              const dStr = d.toDateString();
              const friendlyLabel = dStr === todayStr ? t.training.today
                : dStr === yesterdayStr ? t.training.yesterday
                : formatActivityWeekday(d, lang);

              return (
                <div key={gi} style={{ marginBottom: "var(--z-space-2)" }}>
                  {/* Day header row */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
                    marginBottom: "var(--z-space-1)", padding: "var(--z-space-0) var(--z-space-05)" }}>
                    <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)",
                      letterSpacing: "0.1em", textTransform: "uppercase" }}>
                      {friendlyLabel}
                    </span>
                    {/* Day total distance */}
                    {(() => {
                      const totalKm = group.items.reduce((sum, item) => {
                        const km = item.type === "synced"
                          ? Number(item.data.distanceKm ?? ((item.data.distance ?? 0) / 1000))
                          : Number(item.data.distance ?? 0);
                        return sum + km;
                      }, 0);
                      const totalVert = group.items.reduce((sum, item) => {
                        const v = item.type === "synced"
                          ? Number(item.data.elevationGainM ?? item.data.totalElevationGain ?? 0)
                          : Number(item.data.verticalGain ?? 0);
                        return sum + v;
                      }, 0);
                      return (
                        <span style={{ fontSize: 11, color: "var(--z-muted)", fontFamily: "var(--z-font-body)" }}>
                          {totalKm > 0 ? `${totalKm.toFixed(0)} km` : ""}
                          {totalVert > 0 ? ` · ${Math.round(totalVert).toLocaleString()} m+` : ""}
                        </span>
                      );
                    })()}
                  </div>

                  {/* Activity rows */}
                  {group.items.map((item, ii) => {
                    const isManual = item.type === "manual";
                    const s = item.data;

                    // Determine activity label
                    const actLabel = localizeActivityName(item, t);

                    // Determine intensity dot color
                    const sourceType = (s.activityType ?? s.type ?? "").toLowerCase();
                    const dotColor = isManual
                      ? (s.activityType === "strength" ? "var(--z-indigo)"
                        : s.roadSubType === "interval" || s.trailTerrain === "trail_technical" ? "var(--z-amber)"
                        : "var(--z-accent)")
                      : (sourceType.includes("run") ? "var(--z-accent)"
                        : sourceType.includes("ride") ? "var(--z-indigo)"
                        : "var(--z-dim)");

                    const kmDisplay = isManual
                      ? (s.distance ? `${Number(s.distance).toFixed(0)} km` : null)
                      : (Number(s.distanceKm ?? 0) > 0
                        ? `${Number(s.distanceKm).toFixed(1)} km`
                        : s.distance ? `${(s.distance / 1000).toFixed(1)} km` : null);

                    const durDisplay = isManual
                      ? (s.duration ? `${s.duration} ${t.training.minuteShort}` : null)
                      : (s.movingTimeSec
                        ? `${Math.round(s.movingTimeSec / 60)} ${t.training.minuteShort}`
                        : s.movingTime ? `${Math.round(s.movingTime / 60)} ${t.training.minuteShort}` : null);

                    const vertDisplay = isManual
                      ? (s.verticalGain ? `+${Number(s.verticalGain).toFixed(0)} m` : null)
                      : (Number(s.elevationGainM ?? s.totalElevationGain ?? 0) > 0
                        ? `+${Math.round(Number(s.elevationGainM ?? s.totalElevationGain))} m`
                        : null);

                    return (
                      <div key={ii} style={{
                        display: "flex", alignItems: "center", gap: "var(--z-space-25)",
                        background: "var(--z-panel)", border: "1px solid var(--z-border-muted)",
                        borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25) var(--z-space-35)", marginBottom: "var(--z-space-1)",
                      }}>
                        {/* Intensity dot */}
                        <span style={{
                          width: 8, height: 8, borderRadius: "50%",
                          background: dotColor, flexShrink: 0,
                          boxShadow: `0 0 6px color-mix(in srgb, ${dotColor} 38%, transparent)`,
                        }}/>
                        {/* Name */}
                        <span style={{ flex: 1, fontSize: 13, color: "var(--z-t1)",
                          fontFamily: "var(--z-font-body)", letterSpacing: "0.02em",
                          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {actLabel}
                        </span>
                        {/* Metrics */}
                        <div style={{ display: "flex", gap: "var(--z-space-2)", alignItems: "center", flexShrink: 0 }}>
                          {kmDisplay && (
                            <span style={{ fontSize: 12, color: "var(--z-muted)", fontFamily: "var(--z-font-body)" }}>
                              {kmDisplay}
                            </span>
                          )}
                          {durDisplay && (
                            <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)" }}>
                              {durDisplay}
                            </span>
                          )}
                          {vertDisplay && (
                            <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)" }}>
                              {vertDisplay}
                            </span>
                          )}
                          {!isManual && <SourceBadge provider={s.provider} t={t}/>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
                })}
              </>
            );
          })()}

        </motion.div>
      )}

      {/* ── WEEK LOG ── */}
      {mode === "log" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: "var(--z-space-6)" }}>
          <SectionLabel>{t.training.thisWeek} · {getWeekId()}</SectionLabel>
          <div style={{ ...F.miniNote, marginBottom: "var(--z-space-3)" }}>{t.training.weekLogRole}</div>

          {/* Auto-aggregated summary from sessions */}
          {preview ? (
            <div style={{ ...F.signalCard, marginBottom: "var(--z-space-4)" }}>
              <div style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", letterSpacing: "0.08em", marginBottom: "var(--z-space-25)" }}>
                {t.training.aggregatedFromSessions}
              </div>
              <div style={{ display: "flex", gap: "calc(var(--z-space-4) + var(--z-space-1))", marginBottom: "var(--z-space-3)" }}>
                <Stat v={safeVal(preview.totalDistance, "km")}  l={t.training.statDist}/>
                <Stat v={safeVal(preview.totalVertical, "m+")}   l={t.training.statVert}/>
                <Stat v={safeVal(preview.longestRunKm, "km")}    l={t.training.statLong}/>
                <Stat v={safeVal(preview.sessionCount)}           l={t.training.statSess}/>
              </div>
              {Number.isFinite(preview.avgGelRatio) && preview.fuelingObservedSessionCount > 0 && (
                <div style={{ display: "flex", gap: "var(--z-space-2)", marginBottom: "var(--z-space-25)" }}>
                  <Badge label={`GEL ${preview.avgGelRatio}%`} color="var(--z-amber)"/>
                  <Badge label={`${t.training.realFood} ${100 - preview.avgGelRatio}%`} color="var(--z-accent)"/>
                  <Badge label={`${preview.fuelingTrailSessions}/${preview.trailSessionCount} ${t.training.trailFueled}`} color="var(--z-dim)"/>
                </div>
              )}
              <div style={{ display: "flex", gap: "var(--z-space-15)" }}>
                {preview.hadBackToBack      && <Badge label="B2B"/>}
                {preview.hadNightRun        && <Badge label={overnightLabel(preview.nightTotalHours, t)} color="var(--z-purple)"/>}
                {preview.hadStrengthSession && <Badge label={t.training.strengthShort} color="var(--z-indigo)"/>}
              </div>
            </div>
          ) : (
            <div style={{ ...F.histCard, marginBottom: "var(--z-space-4)", textAlign: "center", padding: "calc(var(--z-space-4) + var(--z-space-1)) var(--z-space-4)" }}>
              <p style={{ fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", margin: 0 }}>
                {stravaConnected ? t.training.noSessionsThisWeek : t.training.noSessionsYet}
              </p>
            </div>
          )}

          {/* Recovery is exception-based: no entry means normal. */}
          <SectionLabel>{t.training.recoveryCheckin}</SectionLabel>
          <div style={{ ...F.histCard, marginBottom: "var(--z-space-4)" }}>
            <div style={{ fontSize: 13, color: "var(--z-t1)", lineHeight: 1.5, marginBottom: "var(--z-space-1)" }}>
              {t.training.recoveryDefault}
            </div>
            <div style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", lineHeight: 1.5, marginBottom: "var(--z-space-35)" }}>
              {t.training.recoveryOnlyWhenNeeded}
            </div>

            <label style={F.lbl}>{t.training.date}</label>
            <input type="date" value={recoveryEntry.dateKey}
              max={new Date().toISOString().split("T")[0]}
              onChange={e => wr("dateKey", e.target.value)}
              style={{ ...F.inp, marginTop: "var(--z-space-15)", marginBottom: "var(--z-space-3)" }}/>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--z-space-2)", marginBottom: "var(--z-space-35)" }}>
              <button type="button" onClick={() => wr("poorSleep", !recoveryEntry.poorSleep)}
                style={{
                  ...F.typeBtn,
                  borderColor: recoveryEntry.poorSleep ? "var(--z-red)" : "var(--z-border-muted)",
                  color: recoveryEntry.poorSleep ? "var(--z-red)" : "var(--z-muted)",
                  background: recoveryEntry.poorSleep ? "color-mix(in srgb, var(--z-red) 8%, transparent)" : "transparent",
                }}>
                {t.training.poorSleep}
              </button>
              <button type="button" onClick={() => wr("highStress", !recoveryEntry.highStress)}
                style={{
                  ...F.typeBtn,
                  borderColor: recoveryEntry.highStress ? "var(--z-amber)" : "var(--z-border-muted)",
                  color: recoveryEntry.highStress ? "var(--z-amber)" : "var(--z-muted)",
                  background: recoveryEntry.highStress ? "color-mix(in srgb, var(--z-amber) 8%, transparent)" : "transparent",
                }}>
                {t.training.highStress}
              </button>
            </div>

            {recoveryEntry.poorSleep && (
              <SLR label={t.training.sleepHours} min={3} max={6.5} step={0.5}
                value={recoveryEntry.sleepHours} onChange={v => wr("sleepHours", v)}
                display={`${recoveryEntry.sleepHours}h`}/>
            )}
            {recoveryEntry.highStress && (
              <SLR label={t.training.stressLevel} min={6} max={10}
                value={recoveryEntry.stressLevel} onChange={v => wr("stressLevel", v)}
                display={`${recoveryEntry.stressLevel}/10`} accent="var(--z-amber)"/>
            )}

            <button type="button" onClick={doSaveRecoveryIssue} disabled={saving}
              style={{ ...F.coachTrigger, width: "100%", justifyContent: "center", marginTop: "var(--z-space-05)" }}>
              {t.training.saveRecoveryIssue}
            </button>

            <div style={{ marginTop: "var(--z-space-3)", paddingTop: "var(--z-space-25)", borderTop: "1px solid var(--z-border-muted)", fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)" }}>
              {t.training.weeklyRecoverySummary
                .replace("{sleep}", context.avgSleepHours)
                .replace("{stress}", context.avgStressLevel)}
            </div>
          </div>

          {recoveryExceptions.length > 0 && (
            <div style={{ marginBottom: "var(--z-space-4)" }}>
              {recoveryExceptions.map(item => (
                <div key={item.dateKey} style={{ ...F.histCard, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div>
                    <div style={{ fontSize: 12, color: "var(--z-t1)", fontFamily: "var(--z-font-body)" }}>{item.dateKey}</div>
                    <div style={{ fontSize: 11, color: "var(--z-dim)", marginTop: "var(--z-space-1)" }}>
                      {item.sleepHours != null ? `${item.sleepHours}h ${t.training.sleepShort}` : ""}
                      {item.sleepHours != null && item.stressLevel != null ? " · " : ""}
                      {item.stressLevel != null ? `${t.training.stressShort} ${item.stressLevel}/10` : ""}
                    </div>
                  </div>
                  <button type="button" onClick={() => doDeleteRecoveryIssue(item)}
                    style={{ border: 0, background: "transparent", color: "var(--z-red)", cursor: "pointer", fontFamily: "var(--z-font-body)", fontSize: 11 }}>
                    {t.training.remove}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Signal preview */}
          {preview && (
            <motion.div style={F.signalCard} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <SectionLabel color="var(--z-accent)">{t.training.signalPreview}</SectionLabel>
              <ScoreBar label={t.training.sigLoad}     value={preview.weeklyLoadDensity     ?? 0}/>
              <ScoreBar label={t.training.sigVert}     value={preview.verticalStressIndex   ?? 0}/>
              <ScoreBar label={t.training.sigLongRun}  value={preview.longRunReadinessScore ?? 0}/>
              <ScoreBar label={t.training.sigFueling}  value={preview.fuelingConsistencyScore}/>
              <ScoreBar label={t.training.sigStrength} value={preview.strengthSupportIndex  ?? 0} color="var(--z-indigo)"/>
              {preview.hadNightRun && <ScoreBar label={t.training.sigNight} value={preview.nightRunAdaptationScore ?? 0} color="var(--z-purple)"/>}
              <div style={F.readRow}>
                <div>
                  <span style={{ fontSize: 13, color: "var(--z-muted)", fontFamily: "var(--z-font-body)", letterSpacing: "0.08em" }}>{t.training.overallReady}</span>
                  <div style={{ marginTop: "var(--z-space-1)" }}>
                    {(() => {
                      const st = scoreStatus(preview.overallWeeklyReadiness, false, t);
                      return <span style={{ fontSize: 11, letterSpacing: "0.1em", color: st.color, border: `1px solid color-mix(in srgb, ${st.color} 25%, transparent)`, padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)", fontFamily: "var(--z-font-body)" }}>{st.label}</span>;
                    })()}
                  </div>
                </div>
                <span style={{ fontSize: 36, fontFamily: "var(--z-font-serif)", color: scoreStatus(preview.overallWeeklyReadiness, false, t).color }}>
                  {preview.overallWeeklyReadiness}
                </span>
              </div>
            </motion.div>
          )}

          <SaveButton onClick={doSaveWeek} saving={saving} saved={saved}
            label={preview ? t.training.saveSignal : t.training.saveContext}
            savedLabel={t.training.signalSaved}/>

          <AnimatePresence>
            {showCoachTrigger && onCoachTrigger && (
              <motion.button style={F.coachTrigger}
                initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                onClick={() => { setShowCoachTrigger(false); onCoachTrigger(); }}>
                <svg width="14" height="14" viewBox="0 0 28 28" fill="none" style={{ flexShrink: 0 }}>
                  <path d="M7 8h14L7 20h14" stroke="var(--z-purple)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                {t.coachTrigger.label}
              </motion.button>
            )}
          </AnimatePresence>
        </motion.div>
      )}

      {/* ── SESSION ── */}
      {mode === "session" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: "var(--z-space-6)" }}>
          <SectionLabel>{t.training.logSession}</SectionLabel>
          <div style={{ ...F.miniNote, marginBottom: "var(--z-space-3)" }}>{t.training.sessionRole}</div>

          {/* Activity type */}
          <label style={{ ...F.lbl, marginBottom: "var(--z-space-2)", display: "block" }}>{t.training.activityType}</label>
          <ActivityTypeSelector/>

          {/* Context banner: Run sessions sync from device — manual still valuable for Strength/Cross */}
          {sess.activityType === "run" && stravaConnected && (
            <div style={{ marginBottom: "var(--z-space-35)", padding: "var(--z-space-25) var(--z-space-3)",
              background: "#FC4C0208", border: "1px solid #FC4C0230",
              borderRadius: "var(--z-radius-sm)", display: "flex", alignItems: "center", gap: "var(--z-space-2)" }}>
              <SourceBadge provider="strava" t={t} />
              <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", letterSpacing: "0.04em" }}>
                {t.training.runSyncedFromProvider}
              </span>
            </div>
          )}

          {/* Date */}
          <div style={{ marginBottom: "var(--z-space-35)" }}>
            <DF label={t.training.date} value={sess.date} onChange={v => ws("date", v)}/>
          </div>

          {/* Run fields */}
          {showRunFields && (
            <>
              {/* Road / Trail surface selector */}
              <label style={{ ...F.lbl, display: "block", marginBottom: "var(--z-space-2)" }}>{t.training.surface}</label>
              <SurfaceSelector/>

              {/* Common metrics */}
              <div style={F.grid2}>
                <NF label={t.training.totalKm}  value={sess.distance} onChange={v => ws("distance", v)} ph="18"  unit="km"/>
                <NF label={t.training.duration} value={sess.duration} onChange={v => ws("duration", v)} ph="120" unit={t.training.minuteShort}/>
              </div>

              <SF label={t.training.rpe} value={sess.perceivedEffort}
                onChange={v => ws("perceivedEffort", v)}
                options={[1,2,3,4,5,6,7,8,9,10].map(n => [String(n), `${n}/10`])}/>

              {/* ── ROAD fields ── */}
              {showRoadFields && (
                <>
                  <RoadSubTypeSelector/>

                  {/* Uphill-specific fields */}
                  <AnimatePresence>
                    {isUphillSession && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden" }}>
                        {/* Vert: user enters actual D+ */}
                        {isVertSession && (
                          <NF label={`${t.training.elevationGain} D+`} value={sess.verticalGain}
                            onChange={v => ws("verticalGain", v)} ph="800" unit="m"/>
                        )}
                        {/* Treadmill: gradient → D+ equivalent auto-computed */}
                        {isTreadmill && (
                          <>
                            <NF label={t.training.maxGradient} value={sess.maxGradient}
                              onChange={v => ws("maxGradient", v)} ph="15" unit="%"/>
                            {sess.maxGradient && sess.distance && (
                              <div style={{ fontSize: 11, color: "var(--z-purple)", fontFamily: "var(--z-font-body)", marginBottom: "var(--z-space-3)", marginTop: -8 }}>
                                D+ equivalent ≈ {Math.round(toNum(sess.distance) * toNum(sess.maxGradient) / 100 * 1000)}m
                              </div>
                            )}
                          </>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}

              {/* ── TRAIL fields ── */}
              {showTrailFields && (
                <>
                  <TrailTerrainSelector/>

                  {/* Trail modifiers */}
                  <SectionLabel>{t.training.modifiers}</SectionLabel>
                  <div style={{ display: "flex", gap: "var(--z-space-2)", marginBottom: "var(--z-space-3)", flexWrap: "wrap" }}>
                    <Chip label={`🌙 ${t.training.nightRun}`}   value={sess.nightRunning} onChange={v => ws("nightRunning", v)} color="var(--z-purple)"/>
                    <Chip label={`⚡ ${t.training.backToBack}`} value={sess.backToBack}   onChange={v => ws("backToBack", v)}   color="var(--z-amber)"/>
                  </div>

                  {/* Night duration */}
                  <AnimatePresence>
                    {sess.nightRunning && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden" }}>
                        <SLR label={t.training.nightDuration} min={0.5} max={12} step={0.5}
                          value={sess.nightDurationHours} onChange={v => ws("nightDurationHours", v)}
                          display={`${sess.nightDurationHours}h`} accent="var(--z-purple)"
                          hint={t.training.nightDurationHint}/>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Fueling — trail only */}
                  <SectionLabel>{t.training.fueling}</SectionLabel>
                  <div style={{ marginBottom: "var(--z-space-3)" }}>
                    <Chip label={t.training.fuelingUsed} value={sess.fuelingUsed} onChange={v => ws("fuelingUsed", v)} color="var(--z-amber)"/>
                  </div>
                  <AnimatePresence>
                    {sess.fuelingUsed && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden" }}>
                        <SLR
                          label={t.training.gelRatio}
                          min={0} max={100} step={5}
                          value={sess.gelRatio}
                          onChange={v => ws("gelRatio", v)}
                          display={`GEL ${sess.gelRatio}% · ${t.training.realFood} ${100 - toNum(sess.gelRatio)}%`}
                          accent="var(--z-amber)"
                          hint={t.training.gelRatioHint}/>
                        <SF label={t.training.fuelingFreq} value={sess.fuelingFrequency}
                          onChange={v => ws("fuelingFrequency", v)}
                          options={FUELING_FREQ_OPTIONS.map(([value, label]) => [
                            value,
                            value === "adhoc"
                              ? (lang === "vi" ? "Linh hoạt" : label)
                              : (lang === "vi" ? `Mỗi ${value} phút` : label),
                          ])}/>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}
            </>
          )}

          {/* Strength fields */}
          {showStrFields && (
            <>
              <NF label={t.training.duration} value={sess.duration} onChange={v => ws("duration", v)} ph="60" unit={t.training.minuteShort}/>
              <div style={{ marginBottom: "var(--z-space-35)", marginTop: "var(--z-space-3)" }}>
                <label style={{ ...F.lbl, display: "block", marginBottom: "var(--z-space-2)" }}>{t.training.strengthFocus}</label>
                <MultiChip
                  options={STRENGTH_FOCUS_OPTIONS.map(([key, icon, label]) => [key, icon, activityOptionLabel(key, label, t)])}
                  values={sess.strengthFocus}
                  onChange={v => ws("strengthFocus", v)}/>
              </div>
              <SF label={t.training.rpe} value={sess.perceivedEffort} onChange={v => ws("perceivedEffort", v)}
                info={{ title: t.training.rpeInfoTitle, body: t.training.rpeInfoBody, scale: t.training.rpeInfoScale }}
                options={[1,2,3,4,5,6,7,8,9,10].map(n => [String(n), `${n}/10`])}/>
            </>
          )}

          {/* Cross-train fields */}
          {sess.activityType === "cross_train" && (
            <div style={F.grid2}>
              <NF label={t.training.duration} value={sess.duration}  onChange={v => ws("duration", v)}  ph="60"  unit={t.training.minuteShort}/>
              <SF label={t.training.rpe}      value={sess.perceivedEffort} onChange={v => ws("perceivedEffort", v)}
                info={{ title: t.training.rpeInfoTitle, body: t.training.rpeInfoBody, scale: t.training.rpeInfoScale }}
                options={[1,2,3,4,5,6,7,8,9,10].map(n => [String(n), `${n}/10`])} style={{ marginBottom: "var(--z-space-0)" }}/>
            </div>
          )}

          {/* Notes */}
          <div style={{ marginBottom: "var(--z-space-4)", marginTop: "var(--z-space-2)" }}>
            <label style={F.lbl}>{t.training.notes}</label>
            <textarea style={{ ...F.inp, height: 72, resize: "none", marginTop: "var(--z-space-15)", display: "block" }}
              value={sess.notes} onChange={e => ws("notes", e.target.value)} placeholder={t.training.notesPlaceholder}/>
          </div>

          <SaveButton onClick={doSaveSession}
            disabled={!sess.duration}
            saving={saving} saved={saved}
            label={t.training.logBtn} savedLabel={t.training.sessionSaved}/>
        </motion.div>
      )}

      {/* ── HISTORY ── */}
      {mode === "history" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingBottom: "var(--z-space-6)" }}>
          <SectionLabel>{t.training.history}</SectionLabel>
          <div style={{ ...F.miniNote, marginBottom: "var(--z-space-3)" }}>{t.training.historyRole}</div>

          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap: "var(--z-space-15)", marginBottom: "var(--z-space-35)" }}>
            {[
              ["weeks", lang === "vi" ? "TUẦN" : "WEEKS"],
              ["activities", lang === "vi" ? "HOẠT ĐỘNG" : "ACTIVITIES"],
            ].map(([key, label]) => (
              <button key={key} onClick={() => setHistoryView(key)}
                style={{
                  padding: "var(--z-space-25) var(--z-space-25)",
                  borderRadius: "var(--z-radius-sm)",
                  border:`1px solid ${historyView === key ? "var(--z-accent)" : "var(--z-border-muted)"}`,
                  background:historyView === key ? "rgba(var(--z-accent-rgb), 0.1)" : "var(--z-panel)",
                  color:historyView === key ? "var(--z-accent)" : "var(--z-muted)",
                  fontSize:11,
                  fontFamily: "var(--z-font-body)",
                  letterSpacing:"0.1em",
                  cursor:"pointer",
                }}>
                {label}
              </button>
            ))}
          </div>

          {historyView === "weeks" && (<>
            <SectionLabel>{t.training.weeklySigs}</SectionLabel>
            {weeks.length === 0
              ? <p style={F.empty}>{t.training.noWeekly}</p>
              : <>
                  {weeks.slice(0, visibleWeekCount).map((wk, i) => (
                    <WeekCard key={wk.weekId} wk={wk} prevScore={weeks[i + 1]?._features?.overallWeeklyReadiness} i={i} t={t} defaultExpanded={i === 0}/>
                  ))}
                  {visibleWeekCount < weeks.length && (
                    <button onClick={() => setVisibleWeekCount(c => Math.min(c + 6, weeks.length))}
                      style={{ width:"100%", marginTop: "var(--z-space-15)", marginBottom: "var(--z-space-2)", padding: "var(--z-space-25) var(--z-space-0)",
                        border:"1px dashed var(--z-border-muted)", borderRadius: "var(--z-radius-md)",
                        background:"transparent", color:"var(--z-dim)", fontSize:11,
                        fontFamily: "var(--z-font-body)", letterSpacing:"0.08em", cursor:"pointer" }}>
                      {lang === "vi" ? `XEM THÊM ${weeks.length - visibleWeekCount} TUẦN` : `SHOW ${weeks.length - visibleWeekCount} MORE WEEKS`}
                    </button>
                  )}
                </>
            }
          </>)}

          {/* ── Activity Log — unified (synced + manual), chronological ─── */}
          {historyView === "activities" && (<>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
            marginTop: "var(--z-space-0)", marginBottom: "var(--z-space-25)" }}>
            <SectionLabel style={{ margin: 0 }}>
              {t.training.activityHistory}
              {activityBackfill && (
                <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)",
                  marginLeft: 8, letterSpacing: "0.04em" }}>
                  {t.training.activityBackfill}
                </span>
              )}
            </SectionLabel>
            {/* Filter pills */}
            {syncedActivities.length > 0 && (
              <div style={{ display: "flex", gap: "var(--z-space-1)" }}>
                {[["7d", "7D"], ["4w", "4W"], ["all", "ALL"]].map(([key, label]) => (
                  <button key={key} onClick={() => setActivityFilter(key)}
                    style={{
                      background:   activityFilter === key ? "rgba(var(--z-accent-rgb), 0.12)" : "none",
                      border:       `1px solid ${activityFilter === key ? "var(--z-accent)" : "var(--z-border-muted)"}`,
                      borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-1) var(--z-space-25)",
                      fontSize: 10, letterSpacing: "0.1em", fontFamily: "var(--z-font-body)",
                      color:    activityFilter === key ? "var(--z-accent)" : "var(--z-dim)",
                      cursor:   "pointer",
                    }}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ display:"flex", gap: "var(--z-space-15)", flexWrap:"wrap", marginBottom: "var(--z-space-3)" }}>
            {[
              ["all", lang === "vi" ? "TẤT CẢ" : "ALL"],
              ["run", "RUN"],
              ["trail", "TRAIL"],
              ["strength", lang === "vi" ? "STRENGTH" : "STRENGTH"],
              ["other", lang === "vi" ? "KHÁC" : "OTHER"],
            ].map(([key, label]) => (
              <button key={key} onClick={() => setActivityTypeFilter(key)}
                style={{
                  background: activityTypeFilter === key ? "rgba(var(--z-indigo-rgb), 0.12)" : "transparent",
                  border: `1px solid ${activityTypeFilter === key ? "var(--z-indigo)" : "var(--z-border-muted)"}`,
                  borderRadius: "var(--z-radius-pill)",
                  padding: "var(--z-space-1) var(--z-space-25)",
                  color: activityTypeFilter === key ? "var(--z-indigo)" : "var(--z-dim)",
                  fontSize:10,
                  fontFamily: "var(--z-font-body)",
                  letterSpacing:"0.08em",
                  cursor:"pointer",
                }}>
                {label}
              </button>
            ))}
          </div>

          {(() => {
            // Build unified activity list: synced activities + manual sessions
            // Manual sessions from trainingSessions are displayed with full detail
            // Synced activities from activities collection displayed as compact rows
            // All sorted by date desc, filtered by window

            const now    = Date.now();
            const MS     = { "7d": 7 * 86400000, "4w": 28 * 86400000, "all": Infinity };
            const cutoff = now - (MS[activityFilter] ?? MS["7d"]);

            // Synced activities (Strava/Garmin/etc) — compact display
            const filteredSynced = syncedActivities
              .filter(act => act.provider !== "manual")  // manual are in sessions list
              .filter(act => {
                const d = act.startDateLocal ?? act.startDate;
                return d ? new Date(d).getTime() >= cutoff : true;
              })
              .filter(act => activityTypeFilter === "all" || classifyHistoryActivity(act, "synced") === activityTypeFilter);

            // Manual sessions — detailed display, convert date for sorting
            const filteredManual = sessions.filter(s => {
              const d = s.date?.toDate ? s.date.toDate() : s.date ? new Date(s.date) : null;
              return d ? d.getTime() >= cutoff : true;
            }).filter(s => activityTypeFilter === "all" || classifyHistoryActivity(s, "manual") === activityTypeFilter);

            const hasAnything = filteredSynced.length > 0 || filteredManual.length > 0;
            const summary = {
              count: filteredSynced.length + filteredManual.length,
              km: round1(
                filteredSynced.reduce((sum, act) => sum + num(act.distanceKm) + (act.distanceKm ? 0 : num(act.distance) / 1000), 0)
                + filteredManual.reduce((sum, s) => sum + num(s.distance), 0)
              ),
              vert: Math.round(
                filteredSynced.reduce((sum, act) => sum + num(act.elevationGainM ?? act.totalElevationGain), 0)
                + filteredManual.reduce((sum, s) => sum + num(s.verticalGain), 0)
              ),
              sec: Math.round(
                filteredSynced.reduce((sum, act) => sum + num(act.movingTimeSec ?? act.movingTime), 0)
                + filteredManual.reduce((sum, s) => sum + num(s.duration) * 60, 0)
              ),
              strength: filteredSynced.filter(act => classifyHistoryActivity(act, "synced") === "strength").length
                + filteredManual.filter(s => classifyHistoryActivity(s, "manual") === "strength").length,
            };

            if (!hasAnything) {
              return (
                <p style={F.empty}>
                  {stravaConnected || sessions.length > 0
                    ? t.training.noActivities
                    : t.training.connectToSync}
                </p>
              );
            }

            return (
              <>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(5, minmax(0, 1fr))", gap: "var(--z-space-15)", marginBottom: "var(--z-space-3)" }}>
                  {[
                    [summary.count, t.training.statSess ?? "SESS"],
                    [summary.km > 0 ? `${summary.km}km` : "—", t.training.statDist ?? "DIST"],
                    [summary.vert > 0 ? `${summary.vert}m+` : "—", t.training.statVert ?? "D+"],
                    [summary.sec > 0 ? fmtDuration(summary.sec) : "—", t.training.statTime ?? "TIME"],
                    [summary.strength || "—", t.training.strengthShort ?? "STR"],
                  ].map(([value, label]) => (
                    <div key={label} style={{ background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-2) var(--z-space-1)", textAlign:"center" }}>
                      <div style={{ fontSize:13, color:"var(--z-t1)", fontFamily:"var(--z-font-mono)", fontWeight:700 }}>{value}</div>
                      <div style={{ fontSize:9, color:"var(--z-dim)", fontFamily:"var(--z-font-mono)", letterSpacing:"0.08em", marginTop: "var(--z-space-05)" }}>{label}</div>
                    </div>
                  ))}
                </div>

                {/* Synced activities (compact rows) */}
                {filteredSynced.slice(0, 60).map(act => {
                  const srcProvider = act.provider ?? "manual";
                  const d = act.startDate ?? act.startDateLocal ?? "";
                  const dateLabel = d ? formatActivityDate(d, lang) : "—";
                  const durStr  = fmtDuration(act.movingTimeSec ?? 0);
                  const distStr = act.distanceKm ? `${act.distanceKm.toFixed(1)}km` : null;
                  const vertStr = (act.elevationGainM ?? 0) > 0 ? `D+${Math.round(act.elevationGainM)}m` : null;
                  const isStrengthAct = String(act.activityType ?? "").toLowerCase().includes("strength");
                  const strengthFocus = Array.isArray(act.strengthFocus) ? act.strengthFocus : [];
                  const needsStrengthFocus = isStrengthAct && strengthFocus.length === 0;
                  const draftFocus = strengthEnrichDrafts[act.id] ?? [];
                  const hrStr   = act.avgHr ? `♡ ${Math.round(act.avgHr)}` : null;

                  return (
                    <div key={act.id} style={{ ...F.histCard, marginBottom: "var(--z-space-15)", padding: "var(--z-space-3) var(--z-space-35)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-2)", flexWrap: "wrap", minWidth: 0 }}>
                          <span style={{ fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", flexShrink: 0 }}>{dateLabel}</span>
                          <span style={{ fontSize: 12, color: "var(--z-label)", fontFamily: "var(--z-font-body)", letterSpacing: "0.06em", flexShrink: 0 }}>
                            {localizeActivityType(act.activityType ?? act.type ?? "run", t)}
                          </span>
                          {[distStr, vertStr, durStr, hrStr].filter(Boolean).map((v, idx) => (
                            <span key={idx} style={{ fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-body)" }}>{v}</span>
                          ))}
                        </div>
                        <div style={{ flexShrink: 0, marginLeft: 8 }}>
                          <SourceBadge provider={srcProvider} showDisplayOnly={false} t={t} />
                        </div>
                      </div>
                      {act.name && (
                        <div style={{ marginTop: "var(--z-space-1)", fontSize: 11, color: "var(--z-dim)",
                          fontFamily: "var(--z-font-body)", overflow: "hidden", textOverflow: "ellipsis",
                          whiteSpace: "nowrap" }}>
                          {localizeActivityName({ type: "synced", data: act }, t)}
                        </div>
                      )}
                      {isStrengthAct && strengthFocus.length > 0 && (
                        <div style={{ marginTop: "var(--z-space-15)", display: "flex", gap: "var(--z-space-15)", flexWrap: "wrap" }}>
                          {strengthFocus.map(key => (
                            <span key={key} style={{ fontSize: 10, color: "var(--z-indigo)", fontFamily: "var(--z-font-body)",
                              border: "1px solid color-mix(in srgb, var(--z-indigo) 35%, transparent)", borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-05) var(--z-space-15)" }}>
                              {activityOptionLabel(key, key, t)}
                            </span>
                          ))}
                        </div>
                      )}
                      {needsStrengthFocus && (
                        <div style={{ marginTop: "var(--z-space-2)", paddingTop: "var(--z-space-2)", borderTop: "1px solid var(--z-border-muted)" }}>
                          <div style={{ fontSize: 10.5, color: "var(--z-muted)", fontFamily: "var(--z-font-body)", marginBottom: "var(--z-space-2)" }}>
                            {lang === "vi" ? "Bổ sung nhóm cơ cho buổi Strength này:" : "Add muscle focus for this Strength activity:"}
                          </div>
                          <MultiChip
                            options={STRENGTH_ENRICH_OPTIONS.map(([key, icon, label]) => [key, icon, activityOptionLabel(key, label, t)])}
                            values={draftFocus}
                            onChange={v => setStrengthEnrichDrafts(prev => ({ ...prev, [act.id]: v }))}
                          />
                          <button
                            type="button"
                            disabled={!draftFocus.length || strengthEnrichSaving === act.id}
                            onClick={() => saveStrengthEnrichment(act)}
                            style={{
                              marginTop: "var(--z-space-2)",
                              padding: "var(--z-space-2) var(--z-space-3)",
                              borderRadius: "var(--z-radius-sm)",
                              border: "1px solid var(--z-border-muted)",
                              background: draftFocus.length ? "color-mix(in srgb, var(--z-indigo) 12%, transparent)" : "transparent",
                              color: draftFocus.length ? "var(--z-indigo)" : "var(--z-dim)",
                              fontSize: 10.5,
                              fontFamily: "var(--z-font-body)",
                              cursor: draftFocus.length ? "pointer" : "not-allowed",
                            }}
                          >
                            {strengthEnrichSaving === act.id
                              ? (lang === "vi" ? "ĐANG LƯU..." : "SAVING...")
                              : (lang === "vi" ? "LƯU FOCUS" : "SAVE FOCUS")}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Manual sessions (detailed rows) */}
                {filteredManual.length > 0 && (
                  <>
                    {syncedActivities.filter(a => a.provider !== "manual").length > 0 && (
                      <div style={{ borderTop: "1px solid var(--z-border)", margin: "var(--z-space-35) var(--z-space-0) var(--z-space-25)",
                        paddingTop: "var(--z-space-25)", display: "flex", alignItems: "center", gap: "var(--z-space-2)" }}>
                        <span style={{ fontSize: 11, color: "var(--z-dim)", fontFamily: "var(--z-font-body)",
                          letterSpacing: "0.1em" }}>{t.training.manualSessionsLabel}</span>
                        <SourceBadge provider="manual" t={t} />
                      </div>
                    )}
                    {filteredManual.map(s => {
                      const act     = s.activityType ?? "run";
                      const actCfg  = ACTIVITY_TYPES[act] ?? { icon: "•", color: "var(--z-dim)", label: "Session" };
                      const surface = s.runSurface ?? "road";
                      const rpe     = toNum(s.perceivedEffort);
                      const rpeCol  = rpe >= 8 ? "var(--z-red)" : rpe >= 6 ? "var(--z-amber)" : "var(--z-accent)";

                      let runIcon = "🏃", runLabel = "RUN", runColor = "var(--z-accent)";
                      if (act === "run") {
                        if (surface === "trail") {
                          const tc = TRAIL_TERRAINS.find(([k]) => k === (s.trailTerrain ?? "trail_easy")) ?? TRAIL_TERRAINS[0];
                          runIcon = tc[1]; runLabel = activityOptionLabel(tc[0], tc[3], t).toUpperCase(); runColor = tc[2];
                        } else {
                          const rc = ROAD_SUBTYPES.find(([k]) => k === (s.roadSubType ?? "easy")) ?? ROAD_SUBTYPES[0];
                          runIcon = rc[1]; runLabel = activityOptionLabel(rc[0], rc[3], t).toUpperCase(); runColor = rc[2];
                        }
                      }

                      return (
                        <div key={s.id} style={{ ...F.histCard, marginBottom: "var(--z-space-15)" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--z-space-2)" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-2)" }}>
                              <span style={{ fontSize: 15 }}>{act === "run" ? runIcon : actCfg.icon}</span>
                              <span style={{ fontSize: 13, color: act === "run" ? runColor : actCfg.color, fontFamily: "var(--z-font-body)", letterSpacing: "0.06em" }}>
                                {act === "run" ? runLabel : activityOptionLabel(act, actCfg.label, t).toUpperCase()}
                              </span>
                              <SourceBadge provider="manual" t={t} />
                              {act === "run" && surface === "trail" && s.backToBack  && <Badge label="B2B" color="var(--z-amber)"/>}
                              {act === "run" && surface === "trail" && s.nightRunning && <Badge label={s.nightDurationHours > 0 ? `🌙 ${s.nightDurationHours}h` : "🌙"} color="var(--z-purple)"/>}
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-25)" }}>
                              {rpe > 0 && <span style={{ fontSize: 12, color: rpeCol, fontFamily: "var(--z-font-body)" }}>RPE {s.perceivedEffort}</span>}
                              <span style={{ fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-body)" }}>{formatActivityDate(s.date, lang)}</span>
                            </div>
                          </div>

                          {act === "run" && (
                            <div style={{ display: "flex", gap: "calc(var(--z-space-4) + var(--z-space-1))", marginBottom: s.fuelingUsed ? 8 : 0 }}>
                              <Stat v={safeVal(s.distance, "km")}  l={t.training.statDist}/>
                              <Stat v={safeVal(s.duration, ` ${t.training.minuteShort}`)} l={t.training.statTime}/>
                              {(surface === "trail" || s.roadSubType === "vert") && s.verticalGain
                                ? <Stat v={`${s.verticalGain}m`} l="D+"/> : null}
                              {s.roadSubType === "treadmill" && s.maxGradient
                                ? <Stat v={`${s.maxGradient}%`} l="GRAD"/> : null}
                              {s.roadSubType === "treadmill" && s.verticalGainEquiv
                                ? <Stat v={`~${s.verticalGainEquiv}m`} l="D+ eq."/> : null}
                            </div>
                          )}
                          {act === "strength" && (
                            <div style={{ display: "flex", gap: "calc(var(--z-space-4) + var(--z-space-1))" }}>
                              <Stat v={safeVal(s.duration, ` ${t.training.minuteShort}`)} l={t.training.statTime}/>
                              <Stat v={s.strengthFocus?.map(key => activityOptionLabel(key, key, t)).join(", ") || "—"} l={t.training.strengthFocus}/>
                            </div>
                          )}
                          {act === "cross_train" && (
                            <div style={{ display: "flex", gap: "calc(var(--z-space-4) + var(--z-space-1))" }}>
                              <Stat v={safeVal(s.duration, ` ${t.training.minuteShort}`)} l={t.training.statTime}/>
                            </div>
                          )}
                          {s.fuelingUsed && (
                            <div style={{ marginTop: "var(--z-space-15)", display: "flex", gap: "var(--z-space-2)" }}>
                              <Badge label={`GEL ${s.gelRatio}%`} color="var(--z-amber)"/>
                              <Badge label={`${t.training.realFood} ${100 - s.gelRatio}%`} color="var(--z-accent)"/>
                              {s.fuelingFrequency && s.fuelingFrequency !== "adhoc" && (
                                <Badge label={`/${formatMinutes(s.fuelingFrequency, t)}`} color="var(--z-dim)"/>
                              )}
                            </div>
                          )}
                          {s.notes && (
                            <div style={{ marginTop: "var(--z-space-2)", fontSize: 12, color: "var(--z-dim)", fontFamily: "var(--z-font-body)",
                              fontStyle: "italic", borderTop: "1px solid var(--z-border-muted)", paddingTop: "var(--z-space-15)" }}>
                              {s.notes}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
              </>
            );
          })()}
          </>)}
        </motion.div>
      )}
    </div>
  );
}

const F = {
  page:      { padding: "var(--z-space-35) var(--z-space-4) var(--z-space-0)" },
  lbl:       { fontSize: 12, letterSpacing: "0.1em", color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", fontWeight: 600 },
  inp:       { width: "100%", background: "var(--z-panel)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-sm)", color: "var(--z-t1)", fontSize: 14, padding: "var(--z-space-25) var(--z-space-3)", outline: "none", fontFamily: "var(--z-font-sans)", boxSizing: "border-box" },
  typeBtn:   { padding: "var(--z-space-25) var(--z-space-2)", border: "1px solid", borderRadius: "var(--z-radius-sm)", cursor: "pointer", fontFamily: "var(--z-font-mono)", fontSize: 11, letterSpacing: "0.05em" },
  grid2:     { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--z-space-25)", marginBottom: "var(--z-space-35)" },
  signalCard:{ background: "var(--z-panel)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-4)", marginBottom: "var(--z-space-4)" },
  readRow:   { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "var(--z-space-4)", paddingTop: "var(--z-space-35)", borderTop: "1px solid var(--z-border-muted)" },
  histCard:  { background: "var(--z-panel)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-35) var(--z-space-4)", marginBottom: "var(--z-space-2)" },
  empty:     { fontSize: 13, color: "var(--z-dim)", fontFamily: "var(--z-font-body)", textAlign: "center", padding: "var(--z-space-6) var(--z-space-0)", letterSpacing: "0.04em" },
  miniNote:  { color:"var(--z-dim)", fontSize:11, lineHeight:1.5, fontFamily:"var(--z-font-mono)", letterSpacing:"0.02em" },
  kicker:    { fontSize: 10, color: "var(--z-muted)", fontFamily: "var(--z-font-mono)", letterSpacing: "0.16em", fontWeight: 700 },
  badge:     { fontSize: 10, fontFamily: "var(--z-font-mono)", letterSpacing: "0.08em", border: "1px solid", borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-1) var(--z-space-2)", fontWeight: 700 },
  progressCard:{ background: "var(--z-panel)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-35) var(--z-space-4)", marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" },
  statusCard:{ background: "var(--z-panel)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-lg)", padding: "calc(var(--z-space-4) + var(--z-space-1)) var(--z-space-4)", marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" },
  insightBox:{ marginTop: "var(--z-space-4)", padding: "var(--z-space-3) var(--z-space-35)", borderRadius: "var(--z-radius-md)", border: "1px solid rgba(var(--z-accent-rgb), 0.28)", background: "rgba(var(--z-accent-rgb), 0.07)", color: "var(--z-muted)", fontSize: 12, lineHeight: 1.55, textAlign: "center" },
  chartCard: { background: "var(--z-panel)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-4) var(--z-space-4) var(--z-space-3)", marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" },
  chartLegend:{ display:"flex", alignItems:"center", gap:"var(--z-space-25) var(--z-space-35)", flexWrap:"wrap", color:"var(--z-muted)", fontSize:11, fontFamily:"var(--z-font-mono)" },
  engineCard:{ background: "var(--z-panel)", border: "1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-4) calc(var(--z-space-4) + var(--z-space-1))", marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" },
  activityCard:{ display:"flex", alignItems:"center", gap: "var(--z-space-3)", background:"var(--z-panel)", border:"1px solid var(--z-border-muted)", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-35) var(--z-space-35)" },
  coachTrigger: { display: "flex", alignItems: "center", gap: "var(--z-space-2)", width: "100%", marginTop: "var(--z-space-25)", padding: "var(--z-space-3) var(--z-space-35)", background: "rgba(var(--z-purple-rgb), 0.08)", border: "1px solid rgba(var(--z-purple-rgb), 0.2)", borderRadius: "var(--z-radius-md)", color: "var(--z-purple)", fontSize: 13, letterSpacing: "0.06em", fontFamily: "var(--z-font-body)", cursor: "pointer", textAlign: "left" },
};
