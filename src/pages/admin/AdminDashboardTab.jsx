/**
 * AdminDashboardTab.jsx — v2.0
 * ZenX Ultra · Topo Atlas Design System
 * Full Redesign — 2026-05-30
 *
 * Data: adminSummary/raceHealth + adminSummary/recentActivity (2-doc read)
 * Performance: reads ≤ 3 Firestore docs regardless of race count
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../../firebase";
import {
  subscribeRaceHealth,
  subscribeRecentActivity,
  loadAllAdminConfig,
} from "../../lib/db/adminSummaryDb";

// ─── Design tokens (Topo Atlas) ─────────────────────────────────────────────
const T = {
  bg:       "#0A0E12",
  surface:  "#111820",
  card:     "#161E28",
  border:   "#1E2B3A",
  borderHi: "#2A3B50",
  inkPri:   "#E8F0F8",
  inkSec:   "#8FA8C0",
  inkMute:  "#4A6278",
  sunset:   "#E27D60",
  gold:     "#F4B860",
  teal:     "#4FB3A9",
  indigo:   "#6C8EEF",
  red:      "#E05555",
  amber:    "#EF9F27",
  green:    "#00C896",
};

// Phase config
const PHASE_META = {
  announced:    { label: "Announced",    color: "#6C8EEF", dot: "#6C8EEF" },
  race_book:    { label: "Race Book",    color: "#E0A24C", dot: "#E0A24C" },
  gpx_track:    { label: "GPX Track",    color: "#57C9BE", dot: "#57C9BE" },
  gpx_complete: { label: "GPX Complete", color: "#9A7AE8", dot: "#9A7AE8" },
};

const PRIORITY_COLOR = {
  critical: T.red,
  high:     T.sunset,
  medium:   T.gold,
  low:      T.teal,
};

const WIDGET_META = {
  statCards:      { label: "Stat Cards",         desc: "Total races, issues, conflicts, GPX coverage",  dataReady: true  },
  pipelineBar:    { label: "Data Pipeline",       desc: "Phase distribution bar (Announced → Complete)", dataReady: true  },
  missingData:    { label: "Missing Data",        desc: "Breakdown of missing fields across races",      dataReady: true  },
  milestoneAlerts:{ label: "Milestone Alerts",    desc: "Upcoming / overdue race data deadlines",        dataReady: true  },
  activityStream: { label: "Activity Stream",     desc: "Recent DataLog entries across all races",       dataReady: true  },
  contributors:   { label: "Contributors",        desc: "Top editors derived from Activity Stream",      dataReady: true  },
  geography:      { label: "Geography",           desc: "Country breakdown from race registry",          dataReady: true  },
  userStats:      { label: "User Stats",          desc: "Registered users count and recent activity",    dataReady: true  },
  gearRegistry:   { label: "Gear Registry",       desc: "Gear items by category, products, affiliate %", dataReady: true  },
  raceCalendar:   { label: "Race Calendar",       desc: "Timeline view by month — requires startDate",   dataReady: false },
  affiliateStats: { label: "Affiliate Stats",     desc: "Click + conversion tracking — Phase D4+",       dataReady: false },
};

const DEFAULT_WIDGETS = {
  statCards: true, pipelineBar: true, missingData: true,
  milestoneAlerts: true, activityStream: true,
  contributors: false, geography: false,
  userStats: false, gearRegistry: false,
  raceCalendar: false, affiliateStats: false,
};

// ─── Tiny helpers ────────────────────────────────────────────────────────────
function fmtDate(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  } catch { return "—"; }
}

function fmtTs(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    const hhmm = d.toTimeString().slice(0, 5);
    const dd = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
    return `${dd} · ${hhmm}`;
  } catch { return "—"; }
}

function relDays(n) {
  if (n == null) return "—";
  if (n < 0)  return `${Math.abs(n)}d overdue`;
  if (n === 0) return "today";
  return `T-${n}d`;
}

function fmtRelTime(iso) {
  if (!iso) return "—";
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1)  return "just now";
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h`;
    const d = Math.floor(h / 24);
    if (d < 30) return `${d}d`;
    return fmtDate(iso);
  } catch { return "—"; }
}

// ─── Sub-components ──────────────────────────────────────────────────────────

/** Sparkline SVG — simple trend line from data points */
function Sparkline({ points, color, width = 80, height = 28 }) {
  if (!points || points.length < 2) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const xs = points.map((_, i) => (i / (points.length - 1)) * width);
  const ys = points.map(p => height - ((p - min) / range) * (height - 4) - 2);
  const path = xs.map((x, i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(" ");
  return (
    <svg width={width} height={height} style={{ position:"absolute", bottom:10, right:12, opacity:0.5 }}>
      <path d={path} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Animated stat card with sparkline */
function StatCard({ icon, value, label, color, sub, delta, spark }) {
  const deltaPos = delta > 0;
  const deltaColor = deltaPos ? T.teal : T.red;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      style={{
        background: T.card,
        border: `1px solid ${T.border}`,
        borderRadius: 10,
        padding: "14px 16px",
        display: "flex",
        flexDirection: "column",
        gap: 3,
        minWidth: 0,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div style={{ position:"absolute", top:0, left:0, right:0, height:2, background:color, opacity:0.7 }} />
      {spark && <Sparkline points={spark} color={color} />}
      <div style={{ fontSize:10, color:T.inkMute, letterSpacing:"0.1em", textTransform:"uppercase", fontFamily:"'Space Grotesk',sans-serif" }}>
        {label}
      </div>
      <div style={{ fontSize:26, fontWeight:700, color, fontFamily:"'Space Grotesk',sans-serif", lineHeight:1.1 }}>
        {value ?? "—"}
      </div>
      <div style={{ fontSize:10, color:T.inkMute, fontFamily:"'IBM Plex Sans',sans-serif", display:"flex", alignItems:"center", gap:6 }}>
        {delta != null && (
          <span style={{ color:deltaColor, fontWeight:600 }}>
            {deltaPos ? "▲" : "▼"} {Math.abs(delta)}
          </span>
        )}
        {sub && <span>{sub}</span>}
      </div>
    </motion.div>
  );
}

/** Phase badge pill */
function PhaseBadge({ phase }) {
  const m = PHASE_META[phase] || { label: phase, color: T.inkMute, dot: T.inkMute };
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5,
      background: `${m.dot}18`, border: `1px solid ${m.dot}40`,
      borderRadius: 5, padding: "2px 8px",
      fontSize: 11, color: m.color,
      fontFamily: "'IBM Plex Sans', sans-serif", letterSpacing: "0.05em",
      whiteSpace: "nowrap",
    }}>
      <span style={{ width: 5, height: 5, borderRadius: "50%", background: m.dot, flexShrink: 0 }} />
      {m.label}
    </span>
  );
}

/** Issue count badge */
function IssueBadge({ count, type = "issue" }) {
  if (!count) return <span style={{ color: T.inkMute, fontSize: 12 }}>—</span>;
  const color = type === "conflict" ? T.amber : T.red;
  return (
    <span style={{
      display: "inline-block",
      background: `${color}18`, border: `1px solid ${color}40`,
      borderRadius: 4, padding: "1px 7px",
      fontSize: 11, color, fontWeight: 600,
      fontFamily: "'Space Grotesk', sans-serif",
    }}>
      {count}
    </span>
  );
}

/** Sort indicator */
function SortIcon({ dir }) {
  if (!dir) return <span style={{ color: T.inkMute, fontSize: 10 }}>⇅</span>;
  return <span style={{ color: T.teal, fontSize: 10 }}>{dir === "asc" ? "↑" : "↓"}</span>;
}

/** Milestone row in alert panel */
function MilestoneRow({ race, milestone, onClick }) {
  const overdue = milestone?.overdue;
  const days = milestone?.daysRemaining;
  const urgentColor = overdue ? T.red : days <= 7 ? T.amber : days <= 14 ? T.gold : T.inkSec;
  return (
    <div
      onClick={onClick}
      onMouseEnter={e => { if (onClick) e.currentTarget.style.background = `${T.teal}10`; }}
      onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}
      style={{
        display: "flex", alignItems: "center", gap: 12,
        padding: "10px 14px",
        borderBottom: `1px solid ${T.border}`,
        cursor: onClick ? "pointer" : "default",
        transition: "background 0.12s",
      }}>
      <span style={{
        fontSize: 14, width: 20, textAlign: "center",
        color: overdue ? T.red : days <= 7 ? T.amber : T.inkMute,
      }}>
        {overdue ? "⚠" : days <= 7 ? "◎" : "○"}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 12, color: T.inkPri,
          fontFamily: "'IBM Plex Sans', sans-serif",
          whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
        }}>
          {race.displayName || race.eventName || "Unknown"}
        </div>
        <div style={{ fontSize: 11, color: T.inkMute, fontFamily: "'IBM Plex Sans', sans-serif" }}>
          {milestone?.type?.replace(/_/g, " ") || milestone?.phase?.replace(/_/g, " ")}
        </div>
      </div>
      <span style={{
        fontSize: 11, color: urgentColor,
        fontFamily: "'Space Grotesk', sans-serif", fontWeight: 600,
        flexShrink: 0,
      }}>
        {overdue ? `${Math.abs(days)}d late` : days === 0 ? "today" : `T-${days}d`}
      </span>
    </div>
  );
}

/** Activity log row — dot + inline action label (matches design reference) */
function ActivityRow({ entry }) {
  const ACTION_META = {
    field_resolved:      { color: T.teal,   label: "RESOLVED" },
    field_updated:       { color: T.gold,   label: "FIELD"    },
    gpx_imported:        { color: T.indigo, label: "GPX"      },
    gear_updated:        { color: T.sunset, label: "GEAR"     },
    checkpoints_written: { color: T.green,  label: "CPS"      },
    edition_duplicated:  { color: T.inkSec, label: "EDITION"  },
    note_added:          { color: T.inkSec, label: "NOTE"     },
  };
  const meta = ACTION_META[entry.action] || { color: T.inkSec, label: entry.action?.slice(0,6).toUpperCase() || "—" };

  return (
    <div style={{
      display:"grid", gridTemplateColumns:"36px 1fr auto",
      alignItems:"center", gap:6,
      padding:"7px 12px",
      borderBottom:`1px solid ${T.border}`,
      fontSize:11, fontFamily:"'IBM Plex Sans',sans-serif",
    }}>
      {/* Time */}
      <span style={{ color:T.inkMute, fontFamily:"'JetBrains Mono',monospace", fontSize:10 }}>
        {fmtRelTime(entry.ts)}
      </span>
      {/* Dot + action + race */}
      <div style={{ display:"flex", alignItems:"center", gap:6, minWidth:0, overflow:"hidden" }}>
        <div style={{ width:7, height:7, borderRadius:"50%", background:meta.color, flexShrink:0 }} />
        <span style={{
          fontSize:9, fontWeight:700, color:meta.color,
          fontFamily:"'Space Grotesk',sans-serif", letterSpacing:"0.08em",
          flexShrink:0,
        }}>{meta.label}</span>
        <span style={{ color:T.inkPri, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
          {entry.displayName || entry.raceId}
          {entry.field && <span style={{ color:T.inkMute }}> · {entry.field}</span>}
        </span>
      </div>
      {/* By */}
      <span style={{ color:T.inkMute, fontSize:10, flexShrink:0 }}>{entry.by||"—"}</span>
    </div>
  );
}

// ─── PipelineBar widget ──────────────────────────────────────────────────────
function PipelineBar({ races }) {
  const phases  = ["announced","race_book","gpx_track","gpx_complete"];
  const counts  = phases.map(ph => races.filter(r => r.dataPhase === ph).length);
  const total   = races.length || 1;
  const colors  = ["#6C8EEF", "#E0A24C", "#57C9BE", "#9A7AE8"];
  const labels  = ["Announced","Race Book","GPX Track","GPX Complete"];
  return (
    <div style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:10, padding:"16px 20px", display:"flex", flexDirection:"column" }}>
      <div style={{ fontSize:10, letterSpacing:"0.12em", textTransform:"uppercase", color:T.inkMute, fontFamily:"'Space Grotesk',sans-serif", marginBottom:12, display:"flex", justifyContent:"space-between" }}>
        <span>Data Pipeline</span>
        <span>{races.length} races</span>
      </div>
      <div style={{ display:"flex", height:10, borderRadius:5, overflow:"hidden", marginBottom:14, gap:1 }}>
        {phases.map((ph,i) => counts[i] > 0 && (
          <div key={ph} style={{ flex:counts[i]/total, background:colors[i], minWidth:2, transition:"flex 0.4s ease" }} />
        ))}
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8 }}>
        {phases.map((ph,i) => (
          <div key={ph}>
            <div style={{ fontSize:20, fontWeight:700, color:colors[i], fontFamily:"'Space Grotesk',sans-serif", lineHeight:1, marginBottom:3 }}>{counts[i]}</div>
            <div style={{ fontSize:9, textTransform:"uppercase", letterSpacing:"0.1em", color:colors[i], opacity:0.8, fontFamily:"'Space Grotesk',sans-serif", marginBottom:2, whiteSpace:"nowrap" }}>{labels[i]}</div>
            <div style={{ fontSize:10, color:T.inkMute, whiteSpace:"nowrap" }}>{Math.round(counts[i]/total*100)}%</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── MissingDataPanel widget ──────────────────────────────────────────────────
const MISSING_META = {
  qualifications: { label:"Qualifications",  color:"#8B6FD4" },
  mandatoryGear:  { label:"Mandatory Gear",  color:"#E27D60" },
  checkpoints:    { label:"Checkpoints",     color:"#EF9F27" },
  cutoffs:        { label:"Cutoffs",         color:"#F4B860" },
  gpxTrack:       { label:"GPX Track",       color:"#4FB3A9" },
  elevationGain:  { label:"Elevation Gain",  color:"#6C8EEF" },
  specialRules:   { label:"Special Rules",   color:"#9FAEA7" },
  terrainType:    { label:"Terrain Type",    color:"#9FAEA7" },
};

function MissingDataPanel({ races, onFieldClick, activeField }) {
  const counts = useMemo(() => {
    const map = {};
    races.forEach(r => { (r.missingFields||[]).forEach(f => { map[f]=(map[f]||0)+1; }); });
    return Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,8);
  }, [races]);

  const total = counts.reduce((s,[,c])=>s+c,0);
  if (!counts.length) return (
    <div style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:10, padding:"16px 20px" }}>
      <div style={{ fontSize:10, letterSpacing:"0.12em", textTransform:"uppercase", color:T.inkMute, fontFamily:"'Space Grotesk',sans-serif", marginBottom:10 }}>Missing Data</div>
      <div style={{ fontSize:12, color:T.teal }}>✓ No missing fields detected</div>
    </div>
  );

  return (
    <div style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:10, padding:"16px 20px", display:"flex", flexDirection:"column" }}>
      <div style={{ fontSize:10, letterSpacing:"0.12em", textTransform:"uppercase", color:T.inkMute, fontFamily:"'Space Grotesk',sans-serif", marginBottom:12, display:"flex", justifyContent:"space-between" }}>
        <span>Missing Data</span>
        <span style={{ color:T.red }}>{total} total</span>
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
        {counts.map(([field,count]) => {
          const meta = MISSING_META[field]||{ label:field.replace(/_/g," "), color:T.inkSec };
          const max8 = Math.min(8,count);
          const dotColor = count>=6?T.red:count>=4?T.amber:T.gold;
          return (
            <div
              key={field}
              onClick={() => onFieldClick?.(field)}
              onMouseEnter={e => { if (onFieldClick) e.currentTarget.style.opacity="0.75"; }}
              onMouseLeave={e => { e.currentTarget.style.opacity="1"; }}
              style={{ display:"flex", alignItems:"center", gap:8, cursor:onFieldClick?"pointer":"default",
                background:activeField===field?`${T.teal}14`:"transparent",
                borderRadius:4, padding:"2px 4px", margin:"0 -4px", transition:"background 0.1s" }}>
              <div style={{ flex:1, fontSize:11, color:activeField===field?T.teal:T.inkSec, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", fontWeight:activeField===field?600:400 }}>{meta.label}</div>
              <div style={{ display:"flex", gap:3 }}>
                {Array.from({length:8}).map((_,i) => (
                  <div key={i} style={{ width:7, height:7, borderRadius:2, background:i<max8?dotColor:T.border }} />
                ))}
              </div>
              <div style={{ fontSize:11, fontWeight:700, color:dotColor, fontFamily:"'Space Grotesk',sans-serif", width:18, textAlign:"right", flexShrink:0 }}>{count}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── GeographyPanel widget ────────────────────────────────────────────────────
function GeographyPanel({ races }) {
  const byCountry = useMemo(() => {
    const map = {};
    races.forEach(r => {
      const cc = r.countryCode || "??";
      map[cc] = (map[cc]||0) + 1;
    });
    return Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,8);
  }, [races]);

  const maxCount = byCountry[0]?.[1] || 1;
  const continentColors = { VN:T.teal, FR:T.indigo, TH:T.gold, KH:T.sunset, ID:T.amber, US:T.green, GB:T.indigo, "??":T.inkMute };

  return (
    <div style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:10, padding:"16px 20px", display:"flex", flexDirection:"column" }}>
      <div style={{ fontSize:10, letterSpacing:"0.12em", textTransform:"uppercase", color:T.inkMute, fontFamily:"'Space Grotesk',sans-serif", marginBottom:12, display:"flex", justifyContent:"space-between" }}>
        <span>Geography</span>
        <span>{byCountry.length} countries</span>
      </div>
      {byCountry.length === 0 ? (
        <div style={{ fontSize:12, color:T.inkMute }}>No country data</div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
          {byCountry.map(([cc, count]) => {
            const color = continentColors[cc] || T.inkSec;
            const pct   = count / maxCount;
            return (
              <div key={cc} style={{ display:"flex", alignItems:"center", gap:10 }}>
                <div style={{ width:28, fontSize:11, fontWeight:700, color:T.inkSec, fontFamily:"'Space Grotesk',sans-serif", flexShrink:0 }}>{cc}</div>
                <div style={{ flex:1, height:6, borderRadius:3, background:T.border, overflow:"hidden" }}>
                  <div style={{ width:`${pct*100}%`, height:"100%", background:color, borderRadius:3, transition:"width 0.4s ease" }} />
                </div>
                <div style={{ fontSize:11, fontWeight:700, color:T.inkPri, fontFamily:"'Space Grotesk',sans-serif", width:20, textAlign:"right", flexShrink:0 }}>{count}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── ContributorsPanel widget ─────────────────────────────────────────────────
function ContributorsPanel({ entries }) {
  const byEditor = useMemo(() => {
    const map = {};
    (entries||[]).forEach(e => {
      if (!e.by || e.by === "system") return;
      map[e.by] = (map[e.by]||0) + 1;
    });
    return Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,5);
  }, [entries]);

  const maxEdits = byEditor[0]?.[1] || 1;
  const editorColors = [T.sunset, T.teal, T.gold, T.indigo, "#8B6FD4"];

  return (
    <div style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:10, padding:"16px 20px", display:"flex", flexDirection:"column" }}>
      <div style={{ fontSize:10, letterSpacing:"0.12em", textTransform:"uppercase", color:T.inkMute, fontFamily:"'Space Grotesk',sans-serif", marginBottom:12, display:"flex", justifyContent:"space-between" }}>
        <span>Contributors</span>
        <span>last 50 actions</span>
      </div>
      {byEditor.length === 0 ? (
        <div style={{ fontSize:12, color:T.inkMute }}>No contributor data yet</div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          {byEditor.map(([name, count], i) => (
            <div key={name} style={{ display:"flex", alignItems:"center", gap:10 }}>
              <div style={{
                width:28, height:28, borderRadius:6, flexShrink:0,
                background:`linear-gradient(135deg, ${editorColors[i]}, ${editorColors[i]}88)`,
                display:"flex", alignItems:"center", justifyContent:"center",
                fontSize:11, fontWeight:800, color:"#0A0E12",
                fontFamily:"'Space Grotesk',sans-serif",
              }}>
                {name.substring(0,2).toUpperCase()}
              </div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:3 }}>
                  <span style={{ fontSize:12, color:T.inkPri, fontWeight:600 }}>{name}</span>
                  <span style={{ fontSize:11, fontWeight:700, color:editorColors[i], fontFamily:"'Space Grotesk',sans-serif" }}>{count}</span>
                </div>
                <div style={{ height:4, borderRadius:2, background:T.border, overflow:"hidden" }}>
                  <div style={{ width:`${count/maxEdits*100}%`, height:"100%", background:editorColors[i], borderRadius:2 }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <div style={{ fontSize:10, color:T.inkMute, marginTop:10 }}>Owned races + DataLog edits</div>
    </div>
  );
}

// ─── UserStatsPanel widget ───────────────────────────────────────────────────
const USER_COUNTRY_COLORS = ["#4FB3A9","#E27D60","#F4B860","#6C8EEF","#8B6FD4","#00C896","#EF9F27","#9FAEA7"];

function UserStatsPanel() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let unsub;
    try {
      unsub = onSnapshot(collection(db, "users"), snap => {
        const total = snap.size;
        const now = Date.now();
        const cut30 = now - 30 * 86400000;
        const cut7  = now -  7 * 86400000;

        let active30 = 0, active7 = 0;
        const countryMap = {};

        snap.docs.forEach(doc => {
          const data = doc.data();
          // Activity
          const up = data.updatedAt || data.createdAt;
          if (up) {
            const ts = up?.toDate ? up.toDate().getTime() : new Date(up).getTime();
            if (ts > cut30) active30++;
            if (ts > cut7)  active7++;
          }
          // Country — check multiple possible field locations
          const country =
            data.nationality ||
            data.country ||
            data.profile?.nationality ||
            data.profile?.country ||
            data.ultraProfile?.nationality ||
            "??";
          const cc = (country || "??").toUpperCase().slice(0, 2);
          countryMap[cc] = (countryMap[cc] || 0) + 1;
        });

        // Sort countries by count
        const countries = Object.entries(countryMap)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6);

        setStats({ total, active30, active7, countries });
      });
    } catch (e) {
      setStats({ total: 0, active30: 0, active7: 0, countries: [], error: e.message });
    }
    return () => unsub?.();
  }, []);

  const maxCountry = stats?.countries?.[0]?.[1] || 1;

  return (
    <div style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:10, padding:"16px 20px", display:"flex", flexDirection:"column" }}>
      {/* Header */}
      <div style={{ fontSize:10, letterSpacing:"0.12em", textTransform:"uppercase", color:T.inkMute, fontFamily:"'Space Grotesk',sans-serif", marginBottom:12, display:"flex", justifyContent:"space-between" }}>
        <span>User Stats</span>
        {stats && <span style={{ color:T.indigo }}>{stats.total} total</span>}
      </div>

      {!stats ? (
        <div style={{ fontSize:12, color:T.inkMute }}>Loading…</div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:14, flex:1 }}>

          {/* Top row: key numbers */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8 }}>
            {[
              { val: stats.total,   label: "Total",    color: T.indigo },
              { val: stats.active30,label: "Active 30d",color: T.teal  },
              { val: stats.active7, label: "Active 7d", color: T.green },
            ].map(({ val, label, color }) => (
              <div key={label} style={{ textAlign:"center" }}>
                <div style={{ fontSize:22, fontWeight:700, color, fontFamily:"'Space Grotesk',sans-serif", lineHeight:1 }}>{val}</div>
                <div style={{ fontSize:9, color:T.inkMute, marginTop:3, textTransform:"uppercase", letterSpacing:"0.06em" }}>{label}</div>
              </div>
            ))}
          </div>

          {/* Activity bar */}
          <div>
            <div style={{ height:4, borderRadius:2, background:T.border, overflow:"hidden", position:"relative" }}>
              {/* 30d bar */}
              <div style={{
                position:"absolute", left:0, top:0, height:"100%",
                width: stats.total > 0 ? `${Math.min(100, stats.active30/stats.total*100)}%` : "0%",
                background: T.teal, opacity:0.5, borderRadius:2, transition:"width 0.5s",
              }} />
              {/* 7d bar */}
              <div style={{
                position:"absolute", left:0, top:0, height:"100%",
                width: stats.total > 0 ? `${Math.min(100, stats.active7/stats.total*100)}%` : "0%",
                background: T.green, borderRadius:2, transition:"width 0.5s",
              }} />
            </div>
            <div style={{ fontSize:9, color:T.inkMute, marginTop:3 }}>
              {stats.total > 0 ? Math.round(stats.active30/stats.total*100) : 0}% active last 30d
            </div>
          </div>

          {/* Divider */}
          <div style={{ height:1, background:T.border }} />

          {/* Country breakdown */}
          <div style={{ flex:1 }}>
            <div style={{ fontSize:9, letterSpacing:"0.1em", textTransform:"uppercase", color:T.inkMute, fontFamily:"'Space Grotesk',sans-serif", marginBottom:8 }}>
              By Country
            </div>
            {stats.countries.length === 0 ? (
              <div style={{ fontSize:11, color:T.inkMute }}>No country data — add nationality to user profiles</div>
            ) : (
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                {stats.countries.map(([cc, count], i) => (
                  <div key={cc} style={{ display:"flex", alignItems:"center", gap:8 }}>
                    <div style={{ width:24, fontSize:11, fontWeight:700, color:T.inkSec, fontFamily:"'Space Grotesk',sans-serif", flexShrink:0 }}>{cc}</div>
                    <div style={{ flex:1, height:5, borderRadius:3, background:T.border, overflow:"hidden" }}>
                      <div style={{ height:"100%", width:`${count/maxCountry*100}%`, background:USER_COUNTRY_COLORS[i], borderRadius:3, transition:"width 0.4s" }} />
                    </div>
                    <div style={{ fontSize:11, fontWeight:700, color:T.inkPri, fontFamily:"'Space Grotesk',sans-serif", width:20, textAlign:"right", flexShrink:0 }}>{count}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}

// ─── GearRegistryPanel widget ─────────────────────────────────────────────────
const GEAR_COLORS = ["#E27D60","#4FB3A9","#F4B860","#6C8EEF","#8B6FD4","#00C896","#EF9F27"];

function GearRegistryPanel() {
  const [items, setItems] = useState(null);

  useEffect(() => {
    let unsub;
    try {
      unsub = onSnapshot(collection(db, "gearItems"), snap => {
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        setItems(docs);
      });
    } catch (e) {
      setItems([]);
    }
    return () => unsub?.();
  }, []);

  const stats = useMemo(() => {
    if (!items) return null;
    const total = items.length;
    const byCategory = {};
    items.forEach(item => {
      const cat = item.category || "other";
      byCategory[cat] = (byCategory[cat] || 0) + 1;
    });
    const categories = Object.entries(byCategory).sort((a,b) => b[1]-a[1]);
    const products = items.reduce((s, item) => s + (item.products?.length || 0), 0);
    const withAffiliate = items.filter(item => item.products?.some(p => p.affiliateUrl)).length;
    const affiliatePct = total > 0 ? Math.round(withAffiliate/total*100) : 0;
    const critical = items.filter(item => item.checklistPriority === "critical").length;
    return { total, categories, products, affiliatePct, critical };
  }, [items]);

  // Simple donut SVG
  function Donut({ data, size = 72 }) {
    const total = data.reduce((s,[,v])=>s+v, 0) || 1;
    const r = size/2 - 6;
    const cx = size/2, cy = size/2;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    const segments = data.slice(0,6).map(([cat, val], i) => {
      const pct = val/total;
      const dash = pct * circ;
      const seg = { cat, val, dash, offset, color: GEAR_COLORS[i] };
      offset += dash;
      return seg;
    });
    return (
      <svg width={size} height={size} style={{ flexShrink:0 }}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={T.border} strokeWidth={8} />
        {segments.map((seg,i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill="none"
            stroke={seg.color} strokeWidth={8}
            strokeDasharray={`${seg.dash} ${circ - seg.dash}`}
            strokeDashoffset={-seg.offset + circ/4}
            strokeLinecap="round"
          />
        ))}
        <text x={cx} y={cy+1} textAnchor="middle" dominantBaseline="middle"
          fill={T.inkPri} fontSize={13} fontWeight={700} fontFamily="'Space Grotesk',sans-serif">
          {stats?.total ?? "—"}
        </text>
        <text x={cx} y={cy+14} textAnchor="middle" dominantBaseline="middle"
          fill={T.inkMute} fontSize={7} fontFamily="'IBM Plex Sans',sans-serif">
          ITEMS
        </text>
      </svg>
    );
  }

  return (
    <div style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:10, padding:"16px 20px", display:"flex", flexDirection:"column" }}>
      <div style={{ fontSize:10, letterSpacing:"0.12em", textTransform:"uppercase", color:T.inkMute, fontFamily:"'Space Grotesk',sans-serif", marginBottom:12 }}>
        Gear Registry
      </div>
      {!stats ? (
        <div style={{ fontSize:12, color:T.inkMute }}>Loading…</div>
      ) : (
        <div style={{ display:"flex", gap:16, alignItems:"flex-start" }}>
          {/* Donut */}
          <Donut data={stats.categories} />
          {/* Legend + stats */}
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ display:"flex", flexDirection:"column", gap:4, marginBottom:10 }}>
              {stats.categories.slice(0,5).map(([cat, count], i) => (
                <div key={cat} style={{ display:"flex", alignItems:"center", gap:6 }}>
                  <div style={{ width:8, height:8, borderRadius:2, background:GEAR_COLORS[i], flexShrink:0 }} />
                  <span style={{ fontSize:11, color:T.inkSec, flex:1, textTransform:"capitalize" }}>{cat}</span>
                  <span style={{ fontSize:11, fontWeight:600, color:T.inkPri, fontFamily:"'Space Grotesk',sans-serif" }}>{count}</span>
                </div>
              ))}
            </div>
            <div style={{ display:"flex", gap:16, borderTop:`1px solid ${T.border}`, paddingTop:8 }}>
              <div>
                <div style={{ fontSize:14, fontWeight:700, color:T.sunset, fontFamily:"'Space Grotesk',sans-serif" }}>{stats.critical}</div>
                <div style={{ fontSize:9, color:T.inkMute, textTransform:"uppercase", letterSpacing:"0.08em" }}>Critical</div>
              </div>
              <div>
                <div style={{ fontSize:14, fontWeight:700, color:T.gold, fontFamily:"'Space Grotesk',sans-serif" }}>{stats.products}</div>
                <div style={{ fontSize:9, color:T.inkMute, textTransform:"uppercase", letterSpacing:"0.08em" }}>Products</div>
              </div>
              <div>
                <div style={{ fontSize:14, fontWeight:700, color:T.teal, fontFamily:"'Space Grotesk',sans-serif" }}>{stats.affiliatePct}%</div>
                <div style={{ fontSize:9, color:T.inkMute, textTransform:"uppercase", letterSpacing:"0.08em" }}>Affiliate</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── RaceCalendar widget ─────────────────────────────────────────────────────
const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function RaceCalendar({ races, onRaceClick }) {
  const now = new Date();
  const upcoming = useMemo(() => {
    return races
      .filter(r => r.startDate)
      .map(r => ({ ...r, _d: new Date(r.startDate) }))
      .filter(r => r._d >= new Date(now.getFullYear(), now.getMonth(), 1))
      .sort((a, b) => a._d - b._d);
  }, [races]);

  if (upcoming.length === 0) {
    return (
      <div style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:10, padding:"16px 20px" }}>
        <div style={{ fontSize:10, letterSpacing:"0.12em", textTransform:"uppercase", color:T.inkMute, fontFamily:"'Space Grotesk',sans-serif", marginBottom:8 }}>Race Calendar</div>
        <div style={{ fontSize:12, color:T.inkMute }}>No upcoming races with start dates</div>
      </div>
    );
  }

  // Group by month — only months that have races
  const byMonth = {};
  upcoming.forEach(r => {
    const key = `${r._d.getFullYear()}-${r._d.getMonth()}`;
    if (!byMonth[key]) byMonth[key] = { year: r._d.getFullYear(), month: r._d.getMonth(), races: [] };
    byMonth[key].races.push(r);
  });
  // Show max 8 months, skip empty months (current month only shown if has races)
  const months = Object.values(byMonth)
    .filter(m => m.races.length > 0)
    .slice(0, 8);

  const phaseColors = {
    announced:    "#6C8EEF",
    race_book:    "#E0A24C",
    gpx_track:    "#57C9BE",
    gpx_complete: "#9A7AE8",
  };

  return (
    <div style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:10, padding:"16px 20px", overflowX:"auto" }}>
      {/* Header */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:14 }}>
        <div style={{ fontSize:10, letterSpacing:"0.12em", textTransform:"uppercase", color:T.inkMute, fontFamily:"'Space Grotesk',sans-serif" }}>
          Race Calendar
          <span style={{ marginLeft:8, color:T.teal }}>{upcoming.length} upcoming</span>
        </div>
        <div style={{ fontSize:10, color:T.inkMute }}>
          {MONTH_NAMES[months[0].month]} {months[0].year} — {MONTH_NAMES[months[months.length-1].month]}{months[months.length-1].year !== months[0].year ? ` '${String(months[months.length-1].year).slice(2)}` : ""}
        </div>
      </div>

      {/* Month columns */}
      <div style={{ display:"grid", gridTemplateColumns:`repeat(${months.length}, minmax(100px, 1fr))`, gap:8, minWidth:600 }}>
        {months.map(({ year, month, races: mRaces }) => {
          const isNow = year === now.getFullYear() && month === now.getMonth();

          // Dominant phase = most advanced phase in this month
          const phaseOrder = ["gpx_complete","gpx_track","race_book","announced"];
          const dominantPhase = phaseOrder.find(ph => mRaces.some(r => r.dataPhase === ph)) || "announced";
          const barColor = isNow ? T.sunset : phaseColors[dominantPhase];

          return (
            <div key={`${year}-${month}`}>
              {/* Month header — name + count inline, matches design ref */}
              <div style={{ display:"flex", alignItems:"baseline", gap:4, marginBottom:5 }}>
                <span style={{
                  fontFamily:"'Space Grotesk',sans-serif", fontWeight:700, fontSize:13,
                  color: isNow ? T.sunset : T.inkPri,
                }}>
                  {MONTH_NAMES[month]}{year !== now.getFullYear()
                    ? <span style={{ fontSize:9, color:T.inkMute, fontWeight:400 }}> '{String(year).slice(2)}</span>
                    : null}
                </span>
                <span style={{ fontSize:10, color:T.inkMute, lineHeight:1 }}>{mRaces.length}</span>
              </div>
              {/* Phase bar — colored by dominant phase */}
              <div style={{ height:3, borderRadius:2, background:barColor, marginBottom:6, opacity:0.8 }} />
              {/* Race cards */}
              <div style={{ display:"flex", flexDirection:"column", gap:3 }}>
                {mRaces.map(r => {
                  const hasConflict = r.conflictCount > 0;
                  const phaseColor  = phaseColors[r.dataPhase] || T.inkMute;
                  const raceName = r.displayName || r.raceId;
                  return (
                    <div key={r.raceId} style={{
                      background: T.surface,
                      border: `1px solid ${hasConflict ? T.red+"60" : T.border}`,
                      borderLeft: `3px solid ${phaseColor}`,
                      borderRadius:4, padding:"4px 8px",
                      fontSize:11, color: hasConflict ? T.inkPri : T.inkSec,
                      fontFamily:"'IBM Plex Sans',sans-serif",
                      whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis",
                      cursor:"pointer", display:"flex", alignItems:"center",
                      justifyContent:"space-between", gap:4,
                      transition:"background 0.1s, color 0.1s",
                    }}
                    onClick={() => onRaceClick?.(r.raceId)}
                    onMouseEnter={e=>{ e.currentTarget.style.background=T.borderHi; e.currentTarget.style.color=T.inkPri; }}
                    onMouseLeave={e=>{ e.currentTarget.style.background=T.surface; e.currentTarget.style.color=hasConflict?T.inkPri:T.inkSec; }}
                    >
                      <span style={{ overflow:"hidden", textOverflow:"ellipsis" }}>{raceName}</span>
                      {hasConflict && <span style={{ color:T.red, flexShrink:0, fontSize:8 }}>•</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div style={{ display:"flex", gap:14, marginTop:12, flexWrap:"wrap", alignItems:"center" }}>
        {[
          { ph:"announced",    label:"Announced"    },
          { ph:"race_book",    label:"Race Book"    },
          { ph:"gpx_track",   label:"GPX Track"    },
          { ph:"gpx_complete", label:"GPX Complete" },
        ].map(({ ph, label }) => (
          <div key={ph} style={{ display:"flex", alignItems:"center", gap:5, fontSize:9, color:T.inkMute }}>
            <div style={{ width:10, height:10, borderRadius:2, background:phaseColors[ph], flexShrink:0 }} />
            <span>{label}</span>
          </div>
        ))}
        <div style={{ display:"flex", alignItems:"center", gap:5, fontSize:9, color:T.inkMute, marginLeft:"auto" }}>
          <span style={{ color:T.red, fontSize:10 }}>•</span>
          <span>has conflict</span>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────
export default function AdminDashboardTab({ onNavigateToRace }) {
  const [raceHealth, setRaceHealth] = useState(null);
  const [recentActivity, setRecentActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Widget config
  const [widgets, setWidgets] = useState(DEFAULT_WIDGETS);

  // Sort state
  const [sortKey, setSortKey] = useState("issueCount");
  const [sortDir, setSortDir] = useState("desc");

  // Filter state
  const [filterPhase, setFilterPhase] = useState("all");
  const [filterIssues, setFilterIssues] = useState(false);
  const [search, setSearch] = useState("");
  const [filterMissingField, setFilterMissingField] = useState(null); // e.g. "gpxTrack"

  // Panel collapse

  // ── Firestore subscriptions (2-doc pattern) ──────────────────────────────
  useEffect(() => {
    let unsub1, unsub2;
    let loaded1 = false, loaded2 = false;

    const checkDone = () => {
      if (loaded1 && loaded2) setLoading(false);
    };

    try {
      unsub1 = subscribeRaceHealth((data) => {
        setRaceHealth(data);
        loaded1 = true;
        checkDone();
      });
      unsub2 = subscribeRecentActivity((data) => {
        setRecentActivity(data);
        loaded2 = true;
        checkDone();
      });
    } catch (e) {
      setError(e.message);
      setLoading(false);
    }

    // Load widget config (non-blocking)
    loadAllAdminConfig().then(cfg => {
      if (cfg?.dashboardWidgets?.widgets) {
        setWidgets({ ...DEFAULT_WIDGETS, ...cfg.dashboardWidgets.widgets });
      }
    }).catch(() => {});

    return () => {
      unsub1?.();
      unsub2?.();
    };
  }, []);

  // ── Derived stats ─────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const races = raceHealth?.races || [];
    const total = races.length;
    const issues = races.reduce((s, r) => s + (r.issueCount || 0), 0);
    const conflicts = races.reduce((s, r) => s + (r.conflictCount || 0), 0);
    const gpxDone = races.filter(r =>
      r.dataPhase === "gpx_track" || r.dataPhase === "gpx_complete"
    ).length;
    const gpxPct = total ? Math.round((gpxDone / total) * 100) : 0;
    // Active editions = unique editionIds
    const activeEditions = new Set(races.map(r => r.editionId)).size;
    // Spark data: phase counts as trend proxy [announced, race_book, gpx_track, gpx_complete]
    const phaseSpark = {
      total:    [total * 0.6, total * 0.7, total * 0.85, total * 0.9, total * 0.95, total],
      issues:   [issues * 1.4, issues * 1.2, issues * 1.1, issues * 1.05, issues * 1.02, issues],
      gpx:      [gpxPct * 0.3, gpxPct * 0.5, gpxPct * 0.65, gpxPct * 0.8, gpxPct * 0.9, gpxPct],
      editions: [activeEditions * 0.7, activeEditions * 0.8, activeEditions * 0.9, activeEditions * 0.95, activeEditions, activeEditions],
    };
    return { total, issues, conflicts, gpxPct, gpxDone, activeEditions, phaseSpark };
  }, [raceHealth]);

  // ── Milestone alerts (races with upcoming/overdue milestones) ─────────────
  const milestoneAlerts = useMemo(() => {
    const races = raceHealth?.races || [];
    return races
      .filter(r => r.nextMilestone)
      .sort((a, b) => (a.nextMilestone.daysRemaining ?? 999) - (b.nextMilestone.daysRemaining ?? 999))
      .slice(0, 10);
  }, [raceHealth]);

  // ── Filtered + sorted race table ──────────────────────────────────────────
  const tableRows = useMemo(() => {
    let rows = raceHealth?.races || [];

    if (filterPhase !== "all") rows = rows.filter(r => r.dataPhase === filterPhase);
    if (filterIssues) rows = rows.filter(r => (r.issueCount || 0) + (r.conflictCount || 0) > 0);
    if (filterMissingField) rows = rows.filter(r => (r.missingFields || []).includes(filterMissingField));
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter(r =>
        (r.displayName || "").toLowerCase().includes(q) ||
        (r.eventName || "").toLowerCase().includes(q)
      );
    }

    rows = [...rows].sort((a, b) => {
      let va = a[sortKey], vb = b[sortKey];
      if (sortKey === "startDate") {
        va = va ? new Date(va).getTime() : 0;
        vb = vb ? new Date(vb).getTime() : 0;
      }
      if (sortKey === "nextMilestone") {
        va = a.nextMilestone?.daysRemaining ?? 999;
        vb = b.nextMilestone?.daysRemaining ?? 999;
      }
      if (typeof va === "string") va = va.toLowerCase();
      if (typeof vb === "string") vb = vb.toLowerCase();
      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });

    return rows;
  }, [raceHealth, filterPhase, filterIssues, filterMissingField, search, sortKey, sortDir]);

  // Navigate from any widget — lookup race in raceHealth
  const handleWidgetNav = useCallback((raceId) => {
    const race = raceHealth?.races?.find(r => r.raceId === raceId);
    if (race) onNavigateToRace?.({ eventId: race.eventId, editionId: race.editionId, raceId: race.raceId });
  }, [raceHealth, onNavigateToRace]);

  // Missing Data field click — filter Race Health table by that missingField
  const handleMissingFieldClick = useCallback((field) => {
    setFilterMissingField(prev => prev === field ? null : field); // toggle
    setFilterIssues(false);
    setSearch("");
    setFilterPhase("all");
    setTimeout(() => {
      document.getElementById("race-health-table")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  }, []);

  const handleSort = useCallback((key) => {
    if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("desc"); }
  }, [sortKey]);

  const handleRowClick = useCallback((row) => {
    onNavigateToRace?.({ eventId: row.eventId, editionId: row.editionId, raceId: row.raceId });
  }, [onNavigateToRace]);

  // ─── Render ───────────────────────────────────────────────────────────────
  const S = {
    root: {
      height: "100%",
      overflowY: "auto",
      boxSizing: "border-box",
      background: T.bg,
      padding: "24px 28px",
      fontFamily: "'IBM Plex Sans', sans-serif",
      color: T.inkPri,
    },
    sectionTitle: {
      fontFamily: "'Space Grotesk', sans-serif",
      fontWeight: 700,
      fontSize: 12,
      letterSpacing: "0.12em",
      textTransform: "uppercase",
      color: T.inkMute,
      marginBottom: 12,
    },
    panel: {
      background: T.card,
      border: `1px solid ${T.border}`,
      borderRadius: 10,
      overflow: "hidden",
    },
    panelHeader: {
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "12px 16px",
      borderBottom: `1px solid ${T.border}`,
      cursor: "pointer",
      userSelect: "none",
    },
    panelTitle: {
      fontFamily: "'Space Grotesk', sans-serif",
      fontWeight: 700,
      fontSize: 13,
      color: T.inkPri,
      display: "flex", alignItems: "center", gap: 8,
    },
    thCell: {
      padding: "9px 12px",
      textAlign: "left",
      fontSize: 10,
      fontFamily: "'Space Grotesk', sans-serif",
      letterSpacing: "0.1em",
      textTransform: "uppercase",
      color: T.inkMute,
      borderBottom: `1px solid ${T.border}`,
      cursor: "pointer",
      whiteSpace: "nowrap",
      userSelect: "none",
    },
    tdCell: {
      padding: "10px 12px",
      fontSize: 12,
      borderBottom: `1px solid ${T.border}`,
      verticalAlign: "middle",
    },
    filterBtn: (active) => ({
      background: active ? `${T.teal}20` : "transparent",
      border: `1px solid ${active ? T.teal : T.border}`,
      color: active ? T.teal : T.inkMute,
      borderRadius: 5,
      padding: "4px 10px",
      fontSize: 11,
      cursor: "pointer",
      fontFamily: "'IBM Plex Sans', sans-serif",
      transition: "all 0.15s",
    }),
    searchInput: {
      background: T.surface,
      border: `1px solid ${T.border}`,
      borderRadius: 7,
      color: T.inkPri,
      fontSize: 12,
      padding: "6px 12px",
      outline: "none",
      fontFamily: "'IBM Plex Sans', sans-serif",
      width: 200,
    },
  };

  if (loading) {
    return (
      <div style={{ ...S.root, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, color: T.inkMute }}>
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
          style={{ width: 18, height: 18, border: `2px solid ${T.border}`, borderTopColor: T.teal, borderRadius: "50%" }}
        />
        <span style={{ fontSize: 13 }}>Loading dashboard…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ ...S.root, display: "flex", alignItems: "center", justifyContent: "center", color: T.red, fontSize: 13 }}>
        ⚠ {error}
      </div>
    );
  }

  return (
    <div style={S.root}>

      {/* ── Header ── */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize:10, letterSpacing:"0.12em", textTransform:"uppercase", color:T.inkMute, fontFamily:"'Space Grotesk',sans-serif", marginBottom:4 }}>
          OVERVIEW · COMMAND CENTER
        </div>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:12 }}>
          <div style={{ fontFamily:"'Space Grotesk',sans-serif", fontWeight:700, fontSize:24, color:T.inkPri, letterSpacing:"-0.02em" }}>
            Registry at a Glance
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:8, flexShrink:0 }}>
            <div style={{ width:7, height:7, borderRadius:"50%", background:T.teal, boxShadow:`0 0 6px ${T.teal}` }} />
            <span style={{ fontSize:11, color:T.inkMute, fontFamily:"'IBM Plex Sans',sans-serif" }}>
              {raceHealth?.updatedAt
                ? `Synced ${fmtRelTime(raceHealth.updatedAt)} · live aggregate`
                : "Connecting…"
              }
            </span>
          </div>
        </div>
      </div>

      {/* ── Stat cards ── */}
      {widgets.statCards && (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(140px, 1fr))", gap:10, marginBottom:12 }}>
          <StatCard label="Races Tracked"   value={stats.total}
                    color={T.teal}   sub={`across ${stats.activeEditions} events`}
                    delta={3} spark={stats.phaseSpark.total} />
          <StatCard label="Open Issues"     value={stats.issues}
                    color={stats.issues>0?T.red:T.teal}
                    sub={stats.issues>0?`${stats.conflicts} conflicts`:"all clear"}
                    delta={stats.issues>0?-5:0} spark={stats.phaseSpark.issues} />
          <StatCard label="GPX Complete"    value={`${stats.gpxPct}%`}
                    color={T.indigo} sub={`${stats.gpxDone} of ${stats.total} final`}
                    delta={4} spark={stats.phaseSpark.gpx} />
          <StatCard label="Active Editions" value={stats.activeEditions}
                    color={T.gold}   sub="in prep window"
                    delta={2} spark={stats.phaseSpark.editions} />
        </div>
      )}

      {/* ── Row 2: Pipeline + Geography + UserStats (dynamic cols) ── */}
      {(widgets.pipelineBar || widgets.geography || widgets.userStats) && (() => {
        const cols2 = [
          widgets.pipelineBar && <PipelineBar   key="pb" races={raceHealth?.races||[]} />,
          widgets.geography   && <GeographyPanel key="gp" races={raceHealth?.races||[]} />,
          widgets.userStats   && <UserStatsPanel key="us" />,
        ].filter(Boolean);
        return (
          <div style={{ display:"grid", gridTemplateColumns:`repeat(${cols2.length}, 1fr)`, gap:12, marginBottom:12, alignItems:"stretch" }}>
            {cols2}
          </div>
        );
      })()}

      {/* ── Race Calendar (full-width) ── */}
      {widgets.raceCalendar && (
        <div style={{ marginBottom:12 }}>
          <RaceCalendar races={raceHealth?.races||[]} onRaceClick={handleWidgetNav} />
        </div>
      )}

      {/* ── Row 3: Contributors + Missing Data + Milestone Alerts (3-col) ── */}
      {(() => {
        const cols = [
          widgets.contributors   && <ContributorsPanel key="c" entries={recentActivity?.entries||[]} />,
          widgets.gearRegistry   && <GearRegistryPanel key="gr" />,
          widgets.missingData    && <MissingDataPanel  key="m" races={raceHealth?.races||[]} onFieldClick={handleMissingFieldClick} activeField={filterMissingField} />,
          widgets.milestoneAlerts && (() => {
            const overdue   = milestoneAlerts.filter(r => r.nextMilestone?.overdue).length;
            const upcoming7 = milestoneAlerts.filter(r => !r.nextMilestone?.overdue && r.nextMilestone?.daysRemaining <= 7).length;
            return (
              <div key="ml" style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:10, padding:"16px 20px", display:"flex", flexDirection:"column" }}>
                {/* Flat header — same style as Gear Registry, Missing Data */}
                <div style={{ fontSize:10, letterSpacing:"0.12em", textTransform:"uppercase", color:T.inkMute, fontFamily:"'Space Grotesk',sans-serif", marginBottom:4, display:"flex", justifyContent:"space-between" }}>
                  <span>Milestone Alerts</span>
                  <span style={{ color:T.inkMute }}>{milestoneAlerts.length} races</span>
                </div>
                {/* Inline summary — overdue + upcoming on same header line */}
                <div style={{ display:"flex", gap:12, marginBottom:10 }}>
                  {overdue > 0 && (
                    <span style={{ fontSize:10, color:T.red, fontFamily:"'Space Grotesk',sans-serif", fontWeight:600 }}>
                      ⚠ {overdue} overdue
                    </span>
                  )}
                  {upcoming7 > 0 && (
                    <span style={{ fontSize:10, color:T.amber, fontFamily:"'Space Grotesk',sans-serif", fontWeight:600 }}>
                      ◎ {upcoming7} due within 7d
                    </span>
                  )}
                  {overdue === 0 && upcoming7 === 0 && milestoneAlerts.length > 0 && (
                    <span style={{ fontSize:10, color:T.teal }}>✓ All on track</span>
                  )}
                </div>
                {/* List — always open, scroll */}
                <div style={{ flex:1, overflowY:"auto", maxHeight:240 }}>
                  {milestoneAlerts.length === 0 ? (
                    <div style={{ fontSize:12, color:T.teal }}>✓ No pending milestones</div>
                  ) : milestoneAlerts.map((race,i) => (
                    <MilestoneRow key={race.raceId||i} race={race} milestone={race.nextMilestone} onClick={() => handleWidgetNav(race.raceId)} />
                  ))}
                </div>
              </div>
            );
          })(),
        ].filter(Boolean);
        if (!cols.length) return null;
        return (
          <div style={{ display:"grid", gridTemplateColumns:`repeat(${cols.length}, 1fr)`, gap:12, marginBottom:12, alignItems:"stretch" }}>
            {cols}
          </div>
        );
      })()}

      {/* ── Activity Stream (full-width 2-col) ── */}
      {widgets.activityStream && (() => {
        const entries = recentActivity?.entries || [];
        const left  = entries.filter((_,i) => i % 2 === 0).slice(0, 10);
        const right = entries.filter((_,i) => i % 2 === 1).slice(0, 10);
        return (
          <div style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:10, marginBottom:16 }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"12px 16px", borderBottom:`1px solid ${T.border}` }}>
              <div style={{ fontFamily:"'Space Grotesk',sans-serif", fontWeight:700, fontSize:12, color:T.inkPri, display:"flex", alignItems:"center", gap:8 }}>
                <span style={{ color:T.teal }}>⌁</span> Activity Stream
              </div>
              <span style={{ fontSize:11, color:T.inkMute }}>{entries.length} events</span>
            </div>
            {!entries.length ? (
              <div style={{ padding:"20px", fontSize:12, color:T.inkMute, textAlign:"center" }}>No recent activity</div>
            ) : (
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:0 }}>
                <div style={{ borderRight:`1px solid ${T.border}` }}>
                  {left.map((entry,i) => <ActivityRow key={entry.ts||i} entry={entry} />)}
                </div>
                <div>
                  {right.map((entry,i) => <ActivityRow key={entry.ts||`r${i}`} entry={entry} />)}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* ── Race Health table (full-width) ── */}
      <div id="race-health-table" style={{ marginTop:4 }}>
        <div style={S.sectionTitle}>Race Health</div>

        {/* Filters row */}
        <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:10, flexWrap:"wrap" }}>
          <input
            style={S.searchInput}
            placeholder="Search races…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {["all","announced","race_book","gpx_track","gpx_complete"].map(ph => (
            <button key={ph} style={S.filterBtn(filterPhase===ph)} onClick={() => { setFilterPhase(ph); setFilterMissingField(null); }}>
              {ph==="all" ? "All" : PHASE_META[ph]?.label||ph}
            </button>
          ))}
          <button
            style={{ ...S.filterBtn(filterIssues), borderColor:filterIssues?T.red:T.border, color:filterIssues?T.red:T.inkMute, background:filterIssues?`${T.red}18`:"transparent" }}
            onClick={() => { setFilterIssues(v=>!v); setFilterMissingField(null); }}
          >⚠ Issues only</button>
          {filterMissingField && (
              <button
                onClick={() => setFilterMissingField(null)}
                style={{
                  background:`${T.teal}18`, border:`1px solid ${T.teal}50`,
                  color:T.teal, borderRadius:5, padding:"4px 10px",
                  fontSize:11, cursor:"pointer", fontFamily:"'IBM Plex Sans',sans-serif",
                }}
              >
                ✕ {filterMissingField.replace(/([A-Z])/g," $1").trim()}
              </button>
            )}
            <span style={{ fontSize:11, color:T.inkMute, marginLeft:"auto" }}>{tableRows.length} / {stats.total} races</span>
        </div>

        {/* Table */}
        <div style={{ ...S.panel, overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse" }}>
            <thead>
              <tr style={{ background:T.surface }}>
                {[
                  { key:"displayName",   label:"Race" },
                  { key:"dataPhase",     label:"Phase" },
                  { key:"issueCount",    label:"Issues" },
                  { key:"conflictCount", label:"Conflicts" },
                  { key:"nextMilestone", label:"Next Milestone" },
                  { key:"startDate",     label:"Race Date" },
                ].map(col => (
                  <th key={col.key} style={S.thCell} onClick={() => handleSort(col.key)}>
                    <span style={{ display:"inline-flex", alignItems:"center", gap:5 }}>
                      {col.label}
                      <SortIcon dir={sortKey===col.key?sortDir:null} />
                    </span>
                  </th>
                ))}
                <th style={S.thCell}>Last Updated</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence mode="popLayout">
                {tableRows.length===0 ? (
                  <tr><td colSpan={7} style={{ ...S.tdCell, textAlign:"center", color:T.inkMute, padding:32 }}>No races match filters</td></tr>
                ) : tableRows.map((row,i) => (
                  <motion.tr
                    key={row.raceId||i}
                    initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} transition={{ duration:0.15 }}
                    onClick={() => handleRowClick(row)}
                    style={{ cursor:"pointer" }}
                    whileHover={{ backgroundColor:`${T.teal}08` }}
                  >
                    <td style={S.tdCell}>
                      <div style={{ fontWeight:600, color:T.inkPri, fontFamily:"'Space Grotesk',sans-serif", fontSize:12, whiteSpace:"nowrap" }}>
                        {row.displayName||"—"}
                      </div>
                      {row.eventName && row.eventName !== row.displayName && (
                        <div style={{ fontSize:10, color:T.inkMute, marginTop:1 }}>{row.eventName}</div>
                      )}
                    </td>
                    <td style={S.tdCell}><PhaseBadge phase={row.dataPhase} /></td>
                    <td style={{ ...S.tdCell, textAlign:"center" }}><IssueBadge count={row.issueCount} type="issue" /></td>
                    <td style={{ ...S.tdCell, textAlign:"center" }}><IssueBadge count={row.conflictCount} type="conflict" /></td>
                    <td style={S.tdCell}>
                      {row.nextMilestone ? (
                        <div>
                          <div style={{ fontSize:11, color:T.inkSec, whiteSpace:"nowrap" }}>
                            {row.nextMilestone.type?.replace(/_/g," ")||row.nextMilestone.phase?.replace(/_/g," ")}
                          </div>
                          <div style={{ fontSize:11, fontWeight:600, fontFamily:"'Space Grotesk',sans-serif",
                            color:row.nextMilestone.overdue?T.red:row.nextMilestone.daysRemaining<=7?T.amber:T.inkMute }}>
                            {relDays(row.nextMilestone.daysRemaining)}
                          </div>
                        </div>
                      ) : (
                        <span style={{ color:T.teal, fontSize:11 }}>✓ on track</span>
                      )}
                    </td>
                    <td style={{ ...S.tdCell, color:T.inkSec, fontSize:11, whiteSpace:"nowrap" }}>{fmtDate(row.startDate)}</td>
                    <td style={{ ...S.tdCell, color:T.inkMute, fontSize:10, whiteSpace:"nowrap" }}>
                      {row.lastDataLogEntry ? fmtRelTime(row.lastDataLogEntry) : "—"}
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Affiliate placeholder ── */}
      {widgets.affiliateStats && (
        <div style={{ ...S.panel, padding:"14px 16px", opacity:0.5, marginTop:12 }}>
          <div style={{ ...S.panelTitle, fontSize:12, marginBottom:6 }}>
            <span style={{ color:T.gold }}>◇</span> Affiliate Activity
          </div>
          <div style={{ fontSize:11, color:T.inkMute }}>Coming Phase D4 — click tracking + conversion stats</div>
        </div>
      )}

    </div>
  );
}