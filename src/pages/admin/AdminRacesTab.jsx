/**
 * AdminRacesTab.jsx — PR 2 (Topo Atlas)
 * 
 * Layout: 3-panel — BrowseRail (260px) | EventPane | RacesPane
 * Design: Topo Atlas dark — matches races-tab.jsx design reference
 * CRUD: all logic from v4 preserved unchanged
 *
 * Replace: src/pages/admin/AdminRacesTab.jsx
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  getRaceEvents,
  getEditions,
  getRaces,
  getContinents,
  getCountries,
  getSeries,
  saveRaceEventAdmin,
  saveEditionAdmin,
  saveRaceAdmin,
  saveCountryAdmin,
  deleteRaceAdmin,
  deleteEditionAdmin,
  deleteRaceEventAdmin,
  duplicateEditionAdmin,
  getRaceEventsByCountry,
  saveSeriesAdmin,
  deleteSeriesAdmin,
  listGearItemsAdmin,
  updateRaceGear,
  updateRaceGpxData,
  resolveFieldConflict,
  getDataLog,
  appendDataLog,
  getCheckpoints as getCheckpointsAdmin,
} from "../../lib/db/adminDb";
import { getCheckpoints } from "../../lib/db/raceRegistryDb";
import QualificationEditor from "./QualificationEditor";
import {
  ADMIN_COLORS, getDiffBadgeStyle, getPhaseBadgeStyle,
  getStatusBadgeStyle, getQualBadgeStyle,
} from "./adminTokens";
import {
  parseTrackFile,
  detectGpxType,
  readFileAsText,
} from "../../lib/engines/gpxParser";

// ─── TOPO ATLAS TOKENS (local) ────────────────────────────────────────────────
const T = {
  bg:           "#0A0E12",
  sidebarBg:    "#0C1116",
  surface:      "#11171E",
  surfaceAlt:   "#161D26",
  surfaceRaised:"#1A222D",
  surfaceInset: "#0D1217",
  border:       "#1E2731",
  borderStrong: "#2A3540",
  borderAlt:    "#1A2128",

  ink:          "#EAEFE9",
  inkMuted:     "#9FAEA7",
  inkSubtle:    "#5C6E73",
  inkFaint:     "#3C4853",

  summit:       "#F4B860",
  summitBg:     "rgba(244,184,96,0.10)",
  summitBorder: "rgba(244,184,96,0.30)",
  summitBold:   "rgba(244,184,96,0.45)",

  glacier:      "#4FB3A9",
  glacierBg:    "rgba(79,179,169,0.10)",
  glacierBorder:"rgba(79,179,169,0.30)",

  trail:        "#E27D60",
  trailBg:      "rgba(226,125,96,0.10)",
  trailBorder:  "rgba(226,125,96,0.30)",

  blood:        "#C25450",
  bloodBg:      "rgba(194,84,80,0.12)",
  bloodBorder:  "rgba(194,84,80,0.30)",

  sky:          "#7FA2C8",
  skyBg:        "rgba(127,162,200,0.10)",
  skyBorder:    "rgba(127,162,200,0.30)",

  purple:       "#A78BC9",
  purpleBg:     "rgba(167,139,201,0.10)",
  purpleBorder: "rgba(167,139,201,0.30)",

  fontDisplay:  "'Space Grotesk', 'IBM Plex Sans', sans-serif",
  fontBody:     "'IBM Plex Sans', system-ui, sans-serif",
  fontMono:     "'JetBrains Mono', ui-monospace, monospace",
};

// ─── COLOR HELPERS ─────────────────────────────────────────────────────────────
function getDiffColor(tier) {
  return { B: T.glacier, A: T.sky, S: T.summit, SS: T.trail }[tier] || T.sky;
}
function getStatusColor(status) {
  return { announced: T.sky, active: T.glacier, completed: T.inkSubtle, cancelled: T.blood }[status] || T.inkSubtle;
}
function getPhaseColor(phase) {
  return { announced: T.sky, race_book: T.summit, gpx_track: T.glacier, gpx_complete: T.glacier }[phase] || T.inkSubtle;
}
function getQualColor(body) {
  return { utmb: T.sky, itra: T.glacier, vts: T.blood, urs: T.purple, aim: T.summit }[body] || T.inkMuted;
}

// ─── TOPO PATTERN ─────────────────────────────────────────────────────────────
function TopoPattern({ opacity = 0.5 }) {
  const stroke = "rgba(244,184,96,0.06)";
  const strokeBold = "rgba(244,184,96,0.10)";
  return (
    <svg width="100%" height="100%"
      style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity }}
      preserveAspectRatio="none" viewBox="0 0 800 600">
      <defs>
        <pattern id="rt-topo" x="0" y="0" width="800" height="600" patternUnits="userSpaceOnUse">
          <g fill="none" strokeWidth="1">
            {[140,110,80,55,35,22].map((r,i) => (
              <ellipse key={`a${i}`} cx="180" cy="220" rx={r*1.6} ry={r}
                stroke={i%2===0 ? strokeBold : stroke} transform="rotate(-12 180 220)" />
            ))}
            {[160,125,95,68,44,26].map((r,i) => (
              <ellipse key={`b${i}`} cx="560" cy="380" rx={r*1.4} ry={r*0.9}
                stroke={i%2===0 ? strokeBold : stroke} transform="rotate(18 560 380)" />
            ))}
            {[100,75,52,32,18].map((r,i) => (
              <ellipse key={`c${i}`} cx="700" cy="130" rx={r*1.3} ry={r}
                stroke={stroke} transform="rotate(-20 700 130)" />
            ))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#rt-topo)"/>
    </svg>
  );
}

// ─── ELEVATION PROFILE SPARKLINE ──────────────────────────────────────────────

/**
 * Generate a plausible elevation profile from race metadata.
 * Used when `race.profile` field is absent from Firestore.
 */
function generateSyntheticProfile(distanceKm, elevationGain, startElev = 1200, points = 24) {
  if (!distanceKm || !elevationGain) return null;
  const gain = Number(elevationGain) || 0;
  const profile = [];
  const seed = (Number(distanceKm) * 7 + gain * 3) % 100;
  const rng = (i) => Math.sin(seed + i * 2.7) * 0.5 + 0.5;
  for (let i = 0; i < points; i++) {
    const t = i / (points - 1);
    let base;
    if (t < 0.4)      base = t / 0.4;
    else if (t < 0.7) base = 1 - (t - 0.4) / 0.6 * 0.3;
    else              base = 0.7 - (t - 0.7) / 0.3 * 0.5;
    const noise = (rng(i) - 0.5) * 0.16;
    profile.push(Math.round(startElev + gain * Math.max(0, base + noise)));
  }
  return profile;
}

function ElevSparkline({ profile, distanceKm, elevationGain, color, height = 52 }) {
  const data = (profile && profile.length >= 2)
    ? profile
    : generateSyntheticProfile(distanceKm, elevationGain);
  if (!data || data.length < 2) return null;
  const width = 400;
  const isSynthetic = !(profile && profile.length >= 2);
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = Math.max(1, max - min);
  const pad = 2;
  const w = width - pad * 2;
  const h = height - pad * 2;
  const pts = data.map((v, i) => [
    pad + (i / (data.length - 1)) * w,
    pad + h - ((v - min) / range) * h,
  ]);
  const line = pts.map(([x,y],i) => `${i===0?"M":"L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const fill = `${line} L${pts[pts.length-1][0].toFixed(1)} ${height-pad} L${pad} ${height-pad} Z`;
  const gid = `eg-${color.replace(/[^a-z0-9]/gi,"")}-${Math.round(min)}`;
  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none"
        style={{ display: "block", width: "100%", height }}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor={color} stopOpacity={isSynthetic ? 0.15 : 0.35} />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={fill} fill={`url(#${gid})`} />
        <path d={line} fill="none" stroke={color}
          strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round"
          opacity={isSynthetic ? 0.45 : 1}
          vectorEffect="non-scaling-stroke" />
      </svg>
      {isSynthetic && (
        <span style={{
          position: "absolute", bottom: 2, right: 0,
          fontFamily: "'JetBrains Mono', monospace", fontSize: 9,
          color: "rgba(244,184,96,0.3)", letterSpacing: "0.08em",
        }}>est.</span>
      )}
    </div>
  );
}

// ─── KICKER LABEL ─────────────────────────────────────────────────────────────
function Kicker({ children, color }) {
  return (
    <span style={{
      fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
      letterSpacing: "0.18em", textTransform: "uppercase",
      color: color || T.inkSubtle,
    }}>{children}</span>
  );
}

// ─── PILL ─────────────────────────────────────────────────────────────────────
function Pill({ children, color, outlined }) {
  const c = color || T.inkMuted;
  const bg = outlined ? "transparent" : `${c}1A`;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      padding: "2px 8px", borderRadius: 3,
      background: bg,
      border: outlined ? `1px solid ${c}` : `1px solid ${c}22`,
      color: c,
      fontFamily: T.fontBody, fontSize: 10, fontWeight: 600,
      letterSpacing: "0.06em", textTransform: "uppercase",
      whiteSpace: "nowrap",
    }}>{children}</span>
  );
}

// ─── INLINE FORM COMPONENTS ───────────────────────────────────────────────────
function fmtAuditNum(value, unit = "", digits = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "-";
  const text = digits > 0 ? n.toFixed(digits) : Math.round(n).toLocaleString("en-US");
  return unit ? `${text}${unit}` : text;
}

function fmtAuditCoord(lat, lon) {
  if (lat == null || lon == null || lat === "" || lon === "") return "-";
  const la = Number(lat);
  const lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return "-";
  return `${la.toFixed(5)}, ${lo.toFixed(5)}`;
}

function parseLocalDateParts(value) {
  if (!value) return null;
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!m) return null;
  return {
    y: Number(m[1]),
    mo: Number(m[2]),
    d: Number(m[3]),
    h: Number(m[4] ?? 0),
    mi: Number(m[5] ?? 0),
  };
}

function localSerialMinutes(parts) {
  if (!parts) return null;
  return Date.UTC(parts.y, parts.mo - 1, parts.d, parts.h, parts.mi) / 60000;
}

function calcCotHoursLocal(cutoffIso, startDate, startTime) {
  const cut = parseLocalDateParts(cutoffIso);
  const start = parseLocalDateParts(`${startDate || ""}T${startTime || "00:00"}`);
  const cutMins = localSerialMinutes(cut);
  const startMins = localSerialMinutes(start);
  if (cutMins == null || startMins == null) return null;
  return Math.round(((cutMins - startMins) / 60) * 100) / 100;
}

function fmtCotHours(hrs) {
  if (hrs == null || hrs === "") return "-";
  const n = Number(hrs);
  if (!Number.isFinite(n)) return "-";
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  const h = Math.floor(abs);
  const m = Math.round((abs - h) * 60);
  return `${sign}${h}h${m ? String(m).padStart(2, "0") : ""}`;
}

function fmtAuditDateTime(value) {
  if (!value) return "-";
  return String(value).replace("T", " ").replace(/:00(?:\.\d+)?(?:Z)?$/, "");
}

function AuditStat({ label, value, color = T.ink }) {
  return (
    <div style={{
      background: T.surfaceInset,
      border: `1px solid ${T.border}`,
      borderRadius: 6,
      padding: "7px 9px",
      minWidth: 0,
    }}>
      <div style={{
        fontFamily: T.fontMono,
        fontSize: 8,
        color: T.inkSubtle,
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        marginBottom: 3,
      }}>{label}</div>
      <div style={{
        fontFamily: T.fontMono,
        fontSize: 11,
        color,
        fontWeight: 700,
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
      }}>{value ?? "-"}</div>
    </div>
  );
}

function GpxAuditPanel({ race, cps }) {
  const profile = Array.isArray(race.elevationProfile)
    ? race.elevationProfile.map(Number).filter(Number.isFinite)
    : [];
  const cpCount = Array.isArray(cps) ? cps.length : 0;
  const coordCount = Array.isArray(cps)
    ? cps.filter(cp => cp.lat != null && cp.lon != null).length
    : 0;
  const minElev = profile.length ? Math.min(...profile) : race.gpxMinElevation;
  const maxElev = profile.length ? Math.max(...profile) : race.gpxMaxElevation;
  const hasGpx = race.gpxDistanceKm != null || profile.length > 1;

  return (
    <div style={{ marginTop: 12 }}>
      <div style={{
        fontFamily: T.fontMono,
        fontSize: 9,
        fontWeight: 700,
        letterSpacing: "0.16em",
        textTransform: "uppercase",
        color: T.inkSubtle,
        marginBottom: 8,
      }}>GPX Source Audit</div>
      <div style={{
        background: T.surfaceInset,
        border: `1px solid ${T.border}`,
        borderRadius: 7,
        padding: 12,
      }}>
        {hasGpx ? (
          <>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
              gap: 6,
              marginBottom: 10,
            }}>
              <AuditStat label="GPX distance" value={fmtAuditNum(race.gpxDistanceKm, " km", 1)} color={T.glacier} />
              <AuditStat label="GPX D+" value={fmtAuditNum(race.gpxElevationGain, " m")} color={T.glacier} />
              <AuditStat label="Official D+" value={fmtAuditNum(race.elevationGain, " m")} color={T.summit} />
              <AuditStat label="Trackpoints" value={race.gpxTrackpointCount?.toLocaleString?.("en-US") ?? "-"} color={T.ink} />
              <AuditStat label="Elevation range" value={`${fmtAuditNum(minElev, " m")} - ${fmtAuditNum(maxElev, " m")}`} color={T.purple} />
              <AuditStat label="CP coords" value={`${coordCount}/${cpCount || "-"}`} color={coordCount === cpCount && cpCount > 0 ? T.glacier : T.trail} />
              <AuditStat label="Start coord" value={fmtAuditCoord(race.gpxStartLat, race.gpxStartLon)} color={T.inkMuted} />
              <AuditStat label="Finish coord" value={fmtAuditCoord(race.gpxFinishLat, race.gpxFinishLon)} color={T.inkMuted} />
            </div>
            <ElevSparkline
              profile={profile}
              distanceKm={race.gpxDistanceKm ?? race.distanceKm}
              elevationGain={race.gpxElevationGain ?? race.elevationGain}
              color={T.glacier}
              height={74}
            />
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: 5,
              fontFamily: T.fontMono,
              fontSize: 9,
              color: T.inkFaint,
            }}>
              <span>0 km</span>
              <span>{profile.length ? `${profile.length} profile samples` : "synthetic preview"}</span>
              <span>{fmtAuditNum(race.gpxDistanceKm ?? race.distanceKm, " km", 1)}</span>
            </div>
          </>
        ) : (
          <div style={{ fontFamily: T.fontBody, fontSize: 12, color: T.inkMuted }}>
            No GPX track data on this race yet.
          </div>
        )}
      </div>
    </div>
  );
}

function CheckpointAuditTable({ race, cps }) {
  if (!Array.isArray(cps) || cps.length === 0) return null;
  const sorted = [...cps].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const explicitOfficialCutoffs = sorted.filter(cp => cp.hasOfficialCutoff === true).length;
  const resolvedCutoffs = sorted.filter(cp => cp.cutoffArrivalDatetime).length;
  const totals = {
    officialCutoffs: explicitOfficialCutoffs || resolvedCutoffs,
    resolvedCutoffs,
    coords: sorted.filter(cp => cp.lat != null && cp.lon != null).length,
    services: sorted.filter(cp => cp.hasServices || (cp.services || []).length > 0).length,
  };

  const thStyle = {
    position: "sticky",
    top: 0,
    background: T.surface,
    color: T.inkSubtle,
    fontFamily: T.fontMono,
    fontSize: 8,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    textAlign: "left",
    padding: "7px 8px",
    borderBottom: `1px solid ${T.borderStrong}`,
    zIndex: 1,
  };
  const tdStyle = {
    padding: "7px 8px",
    borderBottom: `1px solid ${T.border}`,
    color: T.inkMuted,
    fontFamily: T.fontMono,
    fontSize: 10,
    verticalAlign: "top",
    whiteSpace: "nowrap",
  };

  return (
    <div style={{ marginTop: 12 }}>
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 8,
      }}>
        <div style={{
          fontFamily: T.fontMono,
          fontSize: 9,
          fontWeight: 700,
          letterSpacing: "0.16em",
          textTransform: "uppercase",
          color: T.inkSubtle,
        }}>Checkpoint Source Audit</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <Pill color={T.summit}>{totals.resolvedCutoffs}/{totals.officialCutoffs || "-"} cutoffs</Pill>
          <Pill color={totals.coords === sorted.length ? T.glacier : T.trail}>{totals.coords}/{sorted.length} coords</Pill>
          <Pill color={T.sky}>{totals.services}/{sorted.length} services</Pill>
        </div>
      </div>
      <div style={{
        maxHeight: 360,
        overflow: "auto",
        border: `1px solid ${T.border}`,
        borderRadius: 7,
        background: T.surfaceInset,
      }}>
        <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 980 }}>
          <thead>
            <tr>
              {["CP", "Name", "KM", "Seg", "D+", "D-", "Official cutoff", "COT", "Services", "Coords", "Source"].map(h => (
                <th key={h} style={thStyle}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map(cp => {
              const cot = calcCotHoursLocal(cp.cutoffArrivalDatetime, race.startDate, race.startTime);
              const cotBad = Number.isFinite(cot) && cot < 0;
              const services = Array.isArray(cp.services) && cp.services.length
                ? cp.services.join(", ")
                : cp.hasServices ? "yes" : "-";
              return (
                <tr key={cp.id || `${cp.order}-${cp.code}`}>
                  <td style={{ ...tdStyle, color: T.ink, fontWeight: 700 }}>{cp.code || cp.id || "-"}</td>
                  <td style={{ ...tdStyle, maxWidth: 190, overflow: "hidden", textOverflow: "ellipsis" }} title={cp.name || ""}>{cp.name || "-"}</td>
                  <td style={{ ...tdStyle, color: T.ink }}>{fmtAuditNum(cp.distanceFromStartKm, "", 1)}</td>
                  <td style={tdStyle}>{fmtAuditNum(cp.segmentDistanceKm, "", 1)}</td>
                  <td style={{ ...tdStyle, color: cp.segmentElevGain != null || cp.cumulativeElevGain != null ? T.summit : T.inkFaint }}>
                    {cp.segmentElevGain != null ? `+${fmtAuditNum(cp.segmentElevGain)}` : cp.cumulativeElevGain != null ? fmtAuditNum(cp.cumulativeElevGain) : "-"}
                  </td>
                  <td style={tdStyle}>{cp.segmentElevLoss != null ? fmtAuditNum(cp.segmentElevLoss) : cp.cumulativeElevLoss != null ? fmtAuditNum(cp.cumulativeElevLoss) : "-"}</td>
                  <td style={{ ...tdStyle, color: cp.cutoffArrivalDatetime ? T.inkMuted : T.inkFaint }}>
                    {fmtAuditDateTime(cp.cutoffArrivalDatetime)}
                    {cp.hasOfficialCutoff === true && !cp.cutoffArrivalDatetime && (
                      <span style={{ color: T.trail, marginLeft: 5 }}>missing</span>
                    )}
                  </td>
                  <td style={{ ...tdStyle, color: cotBad ? T.blood : cot != null ? T.summit : T.inkFaint, fontWeight: cotBad ? 700 : 600 }}>
                    {fmtCotHours(cot)}
                  </td>
                  <td style={{ ...tdStyle, maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis" }} title={services}>{services}</td>
                  <td style={{ ...tdStyle, color: cp.lat != null && cp.lon != null ? T.glacier : T.trail }}>
                    {fmtAuditCoord(cp.lat, cp.lon)}
                  </td>
                  <td style={tdStyle}>
                    <span style={{ color: cp.dataSource?.includes?.("gpx") ? T.glacier : T.sky }}>{cp.dataSource || "manual"}</span>
                    {cp.gpxWaypointIndex != null && (
                      <span style={{ color: T.inkFaint, marginLeft: 6 }}>#{cp.gpxWaypointIndex}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FormInput({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {label && (
        <label style={{
          fontSize: 10, fontWeight: 600, letterSpacing: "0.14em",
          textTransform: "uppercase", color: T.inkSubtle,
          fontFamily: T.fontMono,
        }}>{label}</label>
      )}
      <input
        type={type}
        value={value || ""}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          background: T.surfaceInset, border: `1px solid ${T.border}`,
          borderRadius: 6, color: T.ink, fontFamily: T.fontBody,
          fontSize: 13, padding: "8px 10px", outline: "none",
          width: "100%", boxSizing: "border-box",
          transition: "border-color 0.15s",
        }}
        onFocus={e => { e.target.style.borderColor = T.summitBorder; }}
        onBlur={e => { e.target.style.borderColor = T.border; }}
      />
    </div>
  );
}

function FormSelect({ label, value, onChange, options }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {label && (
        <label style={{
          fontSize: 10, fontWeight: 600, letterSpacing: "0.14em",
          textTransform: "uppercase", color: T.inkSubtle,
          fontFamily: T.fontMono,
        }}>{label}</label>
      )}
      <select
        value={value || ""}
        onChange={e => onChange(e.target.value)}
        style={{
          background: T.surfaceInset, border: `1px solid ${T.border}`,
          borderRadius: 6, color: T.ink, fontFamily: T.fontBody,
          fontSize: 13, padding: "8px 10px", outline: "none",
          width: "100%", cursor: "pointer",
        }}
      >
        <option value="">— select —</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function Btn({ children, onClick, variant = "ghost", disabled, size = "md" }) {
  const pad = size === "sm" ? "5px 10px" : "7px 14px";
  const fs  = size === "sm" ? 11 : 12;
  const styles = {
    ghost:   { bg: "transparent",  color: T.inkMuted, border: `1px solid ${T.border}` },
    primary: { bg: T.trail,        color: "#0A0E12",  border: "1px solid transparent" },
    summit:  { bg: T.summit,       color: "#0A0E12",  border: "1px solid transparent" },
    danger:  { bg: T.bloodBg,      color: T.blood,    border: `1px solid ${T.bloodBorder}` },
    filled:  { bg: T.surfaceAlt,   color: T.ink,      border: `1px solid ${T.border}` },
  };
  const s = styles[variant] || styles.ghost;
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        background: s.bg, color: s.color, border: s.border,
        borderRadius: 6, padding: pad, fontSize: fs,
        fontFamily: T.fontBody, fontWeight: 600,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        transition: "filter 0.12s",
        whiteSpace: "nowrap",
      }}
      onMouseEnter={e => !disabled && (e.currentTarget.style.filter = "brightness(1.1)")}
      onMouseLeave={e => (e.currentTarget.style.filter = "brightness(1)")}
    >{children}</button>
  );
}

// ─── RACE FORM (inline) ───────────────────────────────────────────────────────
function RaceFormInline({ race, onSave, onCancel }) {
  const [form, setForm] = useState(race || {
    name: "", distanceKm: "", elevationGain: "", totalCutoffHrs: "",
    startDate: "", startTime: "05:00", terrainType: "technical",
    isMultiDay: false, difficultyTier: "A", raceCategory: "50K",
    runningStones: null, mandatoryGear: [], recommendedGear: [], specialRules: [],
    dataPhase: "announced", qualifications: [],
  });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  function handleQualsChange(quals) {
    const utmb = quals.find(q => q.body === "utmb");
    setForm(f => ({ ...f, qualifications: quals, runningStones: utmb?.value ?? null }));
  }

  return (
    <div style={{
      background: T.surfaceInset, border: `1px solid ${T.border}`,
      borderRadius: 10, padding: 16, marginBottom: 8,
    }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <FormInput label="Race Name"         value={form.name}          onChange={v => set("name", v)}               placeholder="VMM 100K" />
        <FormInput label="Distance (km)"     type="number" value={form.distanceKm}    onChange={v => set("distanceKm", parseFloat(v))} />
        <FormInput label="Elevation Gain (m)" type="number" value={form.elevationGain} onChange={v => set("elevationGain", parseFloat(v))} />
        <FormInput label="Cutoff (hours)"    type="number" value={form.totalCutoffHrs} onChange={v => set("totalCutoffHrs", parseFloat(v))} />
        <FormInput label="Start Date"        type="date"   value={form.startDate}     onChange={v => set("startDate", v)} />
        <FormInput label="Start Time"        type="time"   value={form.startTime}     onChange={v => set("startTime", v)} />
        <FormSelect label="Terrain" value={form.terrainType} onChange={v => set("terrainType", v)}
          options={[{value:"technical",label:"Technical"},{value:"moderate",label:"Moderate"},{value:"runnable",label:"Runnable"}]} />
        <div>
          <label style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: T.inkSubtle, fontFamily: T.fontMono, display: "block", marginBottom: 6 }}>Difficulty</label>
          <div style={{ display: "flex", gap: 4 }}>
            {["B","A","S","SS"].map(tier => {
              const active = form.difficultyTier === tier;
              const c = getDiffColor(tier);
              return (
                <button key={tier} onClick={() => set("difficultyTier", tier)} style={{
                  flex: 1,
                  background: active ? c : T.surfaceInset,
                  border: `1px solid ${active ? c : T.border}`,
                  color: active ? "#0A0E12" : T.inkMuted,
                  borderRadius: 6, padding: "7px 0", cursor: "pointer",
                  fontFamily: T.fontDisplay, fontWeight: 700, fontSize: 13, letterSpacing: "0.04em",
                }}>{tier}</button>
              );
            })}
          </div>
        </div>
        <FormSelect label="Category" value={form.raceCategory} onChange={v => set("raceCategory", v)}
          options={["5K","10K","20K","50K","100K","100M","200K+"].map(v => ({ value: v, label: v }))} />
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <label style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: T.inkSubtle, fontFamily: T.fontMono }}>Running Stones (auto)</label>
          <div style={{
            background: form.runningStones ? T.skyBg : T.surfaceInset,
            border: `1px solid ${form.runningStones ? T.skyBorder : T.border}`,
            borderRadius: 6, padding: "8px 10px", fontSize: 12,
            color: form.runningStones ? T.sky : T.inkSubtle,
            fontWeight: form.runningStones ? 600 : 400,
          }}>
            {form.runningStones ? `◆ ${form.runningStones} stones` : "— set via Qualifications"}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 8 }}>
        <label style={{
          display: "flex", alignItems: "center", gap: 8,
          cursor: "pointer", color: T.inkMuted, fontFamily: T.fontBody, fontSize: 12,
        }}>
          <input type="checkbox" checked={!!form.isMultiDay} onChange={e => set("isMultiDay", e.target.checked)} />
          Multi-day race (crosses midnight)
        </label>
      </div>

      {/* Data phase selector */}
      <div style={{ marginTop: 14 }}>
        <Kicker>Data phase</Kicker>
        <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
          {[
            { id: "announced",    label: "Announced",  desc: "Date + distances" },
            { id: "race_book",    label: "Race book",  desc: "+ checkpoints" },
            { id: "gpx_track",    label: "GPX track",  desc: "+ track & coords" },
            { id: "gpx_complete", label: "Complete",   desc: "Stations to CPs" },
          ].map(p => {
            const active = form.dataPhase === p.id;
            const color = getPhaseColor(p.id);
            return (
              <button key={p.id} onClick={() => set("dataPhase", p.id)} style={{
                flex: 1, padding: "8px",
                background: active ? `${color}1F` : T.surfaceInset,
                border: `1px solid ${active ? color : T.border}`,
                borderRadius: 6, cursor: "pointer", textAlign: "left",
              }}>
                <div style={{ fontFamily: T.fontDisplay, fontSize: 11, fontWeight: 700, color: active ? color : T.ink }}>{p.label}</div>
                <div style={{ fontSize: 10, color: T.inkSubtle, marginTop: 2, fontFamily: T.fontBody }}>{p.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      <QualificationEditor qualifications={form.qualifications ?? []} onChange={handleQualsChange} />

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
        <Btn variant="primary" onClick={() => onSave(form)}>Save Race</Btn>
      </div>
    </div>
  );
}

// ─── DUPLICATE EDITION MODAL ──────────────────────────────────────────────────
function DuplicateEditionModal({ edition, eventId, db, onDone, onClose }) {
  const [newYear, setNewYear] = useState(String(new Date().getFullYear() + 1));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleDuplicate() {
    setLoading(true); setError(null);
    try {
      const baseId = edition.id.replace(/_\d{4}$/, "");
      const newEditionId = `${baseId}_${newYear}`;
      const yearOffset = parseInt(newYear) - parseInt(edition.eventStartDate?.slice(0, 4) || new Date().getFullYear());
      function shiftYear(d) { if (!d) return d; return (parseInt(d.slice(0,4)) + yearOffset) + d.slice(4); }
      await duplicateEditionAdmin(db, eventId, edition.id, newEditionId, {
        displayName: `${edition.displayName?.replace(/\d{4}/, newYear)}`,
        eventStartDate: shiftYear(edition.eventStartDate),
        eventEndDate: shiftYear(edition.eventEndDate),
        status: "announced", postponedFrom: null, notes: null,
      });
      onDone(newEditionId);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(7,10,13,0.65)",
      backdropFilter: "blur(2px)", zIndex: 2000,
      display: "flex", alignItems: "center", justifyContent: "center",
    }}>
      <div style={{
        background: T.surface, border: `1px solid ${T.borderStrong}`,
        borderRadius: 10, padding: 24, width: 380,
        boxShadow: "0 20px 60px rgba(0,0,0,0.70)",
      }}>
        <div style={{ fontFamily: T.fontDisplay, fontSize: 16, fontWeight: 700, color: T.ink, marginBottom: 6 }}>
          Duplicate Edition
        </div>
        <div style={{ fontSize: 12, color: T.inkMuted, marginBottom: 16, lineHeight: 1.5 }}>
          Clone <strong style={{ color: T.ink }}>{edition.displayName}</strong> to a new year. Races are copied, checkpoints are not.
        </div>
        <FormInput label="New Year" type="number" value={newYear} onChange={setNewYear} placeholder="2027" />
        {error && <div style={{ color: T.blood, fontSize: 12, marginTop: 8 }}>⚠ {error}</div>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
          <Btn variant="ghost" onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" onClick={handleDuplicate} disabled={loading}>
            {loading ? "Duplicating…" : "Duplicate"}
          </Btn>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BROWSE RAIL (left panel)
// ─────────────────────────────────────────────────────────────────────────────
function BrowseRail({
  continents, countries, events,
  selectedContinent, setSelectedContinent,
  selectedCountry, setSelectedCountry,
  selectedEvent, setSelectedEvent,
  filteredEvents, filteredCountries,
  setEditingEvent, setEventForm,
}) {
  const [search, setSearch] = useState("");

  const displayEvents = useMemo(() => {
    let evs = filteredEvents;
    if (search) {
      const s = search.toLowerCase();
      evs = evs.filter(e =>
        (e.id || "").toLowerCase().includes(s) ||
        (e.nameShort || "").toLowerCase().includes(s) ||
        (e.nameLong || "").toLowerCase().includes(s) ||
        (e.location || "").toLowerCase().includes(s)
      );
    }
    return evs.sort((a, b) => (a.nameShort || "").localeCompare(b.nameShort || ""));
  }, [filteredEvents, search]);

  return (
    <div style={{
      width: "100%", flexShrink: 0,
      background: T.sidebarBg,
      borderRight: `1px solid ${T.borderStrong}`,
      display: "flex", flexDirection: "column", overflow: "hidden",
      position: "relative",
    }}>
      <TopoPattern opacity={0.5} />
      <div style={{ position: "relative", display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>

        {/* Header */}
        <div style={{ padding: "14px 16px 10px", borderBottom: `1px solid ${T.borderAlt}`, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div>
            <Kicker color="rgba(244,184,96,0.6)">Atlas</Kicker>
            <div style={{
              fontFamily: T.fontDisplay, fontSize: 18, fontWeight: 700,
              color: T.ink, marginTop: 2, letterSpacing: "-0.01em",
            }}>Race Registry</div>
          </div>
          <button
            onClick={() => {
              setSelectedEvent(null);
              setEditingEvent(true);
              setEventForm({ id:"", nameShort:"", nameLong:"", countryCode:"", location:"", seriesId:null, characterNotes:"", tags:[] });
            }}
            style={{
              background: T.trailBg, border: `1px solid ${T.trailBorder}`,
              borderRadius: 6, padding: "5px 10px",
              color: T.trail, fontFamily: T.fontMono, fontSize: 10,
              letterSpacing: "0.1em", textTransform: "uppercase",
              cursor: "pointer", whiteSpace: "nowrap",
              display: "flex", alignItems: "center", gap: 5,
            }}
          >+ New Event</button>
        </div>

        {/* Continent grid */}
        <div style={{ padding: "12px 12px 8px", display: "flex", flexWrap: "wrap", gap: 4, flexShrink: 0 }}>
          {continents.map(c => {
            const eventCount = events.filter(e => countries.find(co => co.id === e.countryCode)?.continentId === c.id).length;
            const active = selectedContinent?.id === c.id;
            const disabled = eventCount === 0;
            return (
              <button
                key={c.id}
                onClick={() => !disabled && (active ? setSelectedContinent(null) : (setSelectedContinent(c), setSelectedCountry(null), setSelectedEvent(null)))}
                disabled={disabled}
                style={{
                  flex: "1 1 calc(50% - 4px)",
                  background: active ? T.summitBg : "transparent",
                  border: `1px solid ${active ? T.summitBorder : T.borderAlt}`,
                  borderRadius: 6, padding: "8px 10px",
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  cursor: disabled ? "not-allowed" : "pointer",
                  opacity: disabled ? 0.3 : 1,
                  transition: "all 0.15s", textAlign: "left",
                }}
              >
                <span style={{
                  fontFamily: T.fontBody, fontSize: 11, fontWeight: 600,
                  color: active ? T.summit : "#C9D4D2", letterSpacing: "0.02em",
                }}>{c.nameEn}</span>
                <span style={{
                  fontFamily: T.fontMono, fontSize: 10,
                  color: active ? T.summit : T.inkSubtle,
                }}>{eventCount}</span>
              </button>
            );
          })}
        </div>

        {/* Country filter (if continent selected) */}
        {selectedContinent && filteredCountries.length > 1 && (
          <div style={{ padding: "0 12px 8px", display: "flex", flexWrap: "wrap", gap: 4, flexShrink: 0 }}>
            {filteredCountries.map(c => {
              const cnt = events.filter(e => e.countryCode === c.id).length;
              const active = selectedCountry?.id === c.id;
              return (
                <button key={c.id}
                  onClick={() => active ? setSelectedCountry(null) : (setSelectedCountry(c), setSelectedEvent(null))}
                  style={{
                    padding: "4px 8px", borderRadius: 4, cursor: "pointer",
                    background: active ? T.glacierBg : "transparent",
                    border: `1px solid ${active ? T.glacierBorder : T.borderAlt}`,
                    color: active ? T.glacier : T.inkMuted,
                    fontFamily: T.fontMono, fontSize: 10, fontWeight: 600,
                    letterSpacing: "0.06em", transition: "all 0.12s",
                  }}
                >{c.nameEn} <span style={{ opacity: 0.7 }}>{cnt}</span></button>
              );
            })}
          </div>
        )}

        {/* Search */}
        <div style={{ padding: "4px 12px 10px", flexShrink: 0 }}>
          <div style={{
            display: "flex", alignItems: "center", gap: 8,
            background: "#070A0D", border: `1px solid ${T.borderAlt}`,
            borderRadius: 6, padding: "6px 10px",
          }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={T.inkSubtle} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.5-4.5"/>
            </svg>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="filter events…"
              style={{
                flex: 1, background: "transparent", border: "none", outline: "none",
                color: T.ink, fontFamily: T.fontMono, fontSize: 11,
              }}
            />
          </div>
        </div>

        {/* Events label */}
        <div style={{
          padding: "0 14px 4px", flexShrink: 0,
          fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
          letterSpacing: "0.18em", textTransform: "uppercase",
          color: T.summitBold,
        }}>
          Events · {displayEvents.length}
        </div>

        {/* Events list */}
        <div style={{ flex: 1, overflowY: "auto", padding: "0 8px 12px" }}>
          {displayEvents.map(e => {
            const country = countries.find(c => c.id === e.countryCode);
            const active = selectedEvent?.id === e.id;
            return (
              <button
                key={e.id}
                onClick={() => { setSelectedEvent(e); setEditingEvent(false); }}
                style={{
                  width: "100%", textAlign: "left",
                  background: active
                    ? `linear-gradient(90deg, ${T.summit}22 0%, transparent 100%)`
                    : "transparent",
                  border: "none",
                  borderLeft: `2px solid ${active ? T.summit : "transparent"}`,
                  padding: "8px 12px",
                  display: "flex", alignItems: "center", gap: 10,
                  cursor: "pointer", transition: "background 0.12s",
                  borderRadius: active ? "0 6px 6px 0" : 0,
                }}
                onMouseEnter={ev => { if (!active) ev.currentTarget.style.background = "rgba(255,255,255,0.03)"; }}
                onMouseLeave={ev => { if (!active) ev.currentTarget.style.background = "transparent"; }}
              >
                {/* Flag + country code */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 32, flexShrink: 0 }}>
                  <div style={{
                    fontFamily: T.fontDisplay, fontSize: 14, fontWeight: 700,
                    color: active ? T.summit : "#C9D4D2",
                  }}>{country?.flag || e.countryCode?.toUpperCase()}</div>
                  <div style={{
                    fontFamily: T.fontMono, fontSize: 8,
                    color: T.inkSubtle, marginTop: 1, letterSpacing: "0.1em", textTransform: "uppercase",
                  }}>{e.countryCode}</div>
                </div>
                {/* Name + location */}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{
                    fontFamily: T.fontDisplay, fontSize: 13, fontWeight: 700,
                    color: active ? T.summit : T.ink, letterSpacing: "0.02em",
                    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                  }}>
                    {e.nameShort}
                    {e.nameLong && (
                      <span style={{
                        fontWeight: 400, color: active ? T.summit : T.inkMuted,
                        marginLeft: 5, fontSize: 12,
                      }}>· {e.nameLong}</span>
                    )}
                    {e.isFlagship && <span style={{ marginLeft: 6, color: T.summit, fontSize: 10 }}>★</span>}
                  </div>
                  <div style={{
                    fontFamily: T.fontBody, fontSize: 11, color: "#7A8B8E",
                    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                  }}>{e.location}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export default function AdminRacesTab({ db, jumpToRace, onJumpHandled }) {
  // ── Data state
  const [continents,       setContinents]       = useState([]);
  const [countries,        setCountries]        = useState([]);
  const [series,           setSeries]           = useState([]);
  const [events,           setEvents]           = useState([]);
  const [editions,         setEditions]         = useState([]);
  const [races,            setRaces]            = useState([]);
  const [checkpointCounts, setCheckpointCounts] = useState({});

  // ── Selection state
  const [selectedContinent, setSelectedContinent] = useState(null);
  const [selectedCountry,   setSelectedCountry]   = useState(null);
  const [selectedEvent,     setSelectedEvent]     = useState(null);
  const [selectedEdition,   setSelectedEdition]   = useState(null);

  // ── Edit state
  const [editingEvent,       setEditingEvent]   = useState(false);
  const [editingEdition,     setEditingEdition] = useState(false);
  const [isNewEdition,       setIsNewEdition]   = useState(false);
  const [addingRace,         setAddingRace]     = useState(false);
  const [editingRace,        setEditingRace]    = useState(null);
  const [duplicatingEdition, setDuplicatingEdition] = useState(null);
  const [editingSeries,      setEditingSeries]      = useState(false);
  const [seriesForm,         setSeriesForm]         = useState({});
  const [editingCountry,     setEditingCountry]     = useState(false);
  const [countryForm,        setCountryForm]        = useState({});

  const [eventForm,   setEventForm]   = useState({});
  const [editionForm, setEditionForm] = useState({});
  const [saving,      setSaving]      = useState(false);
  const [msg,         setMsg]         = useState(null);
  const [pendingJump, setPendingJump] = useState(null); // { editionId, raceId } — set by jumpToRace flow
  const [panelLogVer, setPanelLogVer] = useState({});   // { raceId: number } — notify panels to reload log

  // ── Jump from Dashboard → auto-select event/edition/race ──────────────────
  // Runs when jumpToRace changes OR when events finish loading.
  // onJumpHandled called AFTER we've stored pendingJump — not before,
  // so the parent (AdminApp) clears its state only once we've consumed it.
  useEffect(() => {
    if (!jumpToRace) return;
    if (events.length === 0) return; // wait for events to load, effect re-runs when events change
    const evt = events.find(e => e.id === jumpToRace.eventId);
    if (!evt) {
      // Event not found — still clear parent state to avoid infinite loop
      onJumpHandled?.();
      return;
    }
    setSelectedEvent(evt);
    setPendingJump({ editionId: jumpToRace.editionId, raceId: jumpToRace.raceId });
    // Clear parent state AFTER we've stored the pending jump
    onJumpHandled?.();
  }, [jumpToRace, events]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Load initial data
  useEffect(() => {
    Promise.all([
      getContinents(db).catch(() => []),
      getCountries(db).catch(() => []),
      getSeries(db).catch(() => []),
      getRaceEvents(db).catch(() => []),
    ]).then(([c, co, s, e]) => {
      setContinents(c); setCountries(co); setSeries(s); setEvents(e);
    });
  }, [db]);

  // ── Load editions when event selected
  useEffect(() => {
    if (!selectedEvent) { setEditions([]); setSelectedEdition(null); return; }
    getEditions(db, selectedEvent.id).then(eds => {
      setEditions(eds);
      // Resolve pendingJump: auto-select edition after editions load
      if (pendingJump) {
        const ed = eds.find(e => e.id === pendingJump.editionId);
        if (ed) setSelectedEdition(ed);
      }
    });
  }, [selectedEvent]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Load races when edition selected
  useEffect(() => {
    if (!selectedEdition || !selectedEvent) { setRaces([]); return; }
    getRaces(db, selectedEvent.id, selectedEdition.id).then(rs => {
      setRaces(rs);
      // Resolve pendingJump: open race drawer after races load
      if (pendingJump?.raceId) {
        const race = rs.find(r => r.id === pendingJump.raceId);
        if (race) setEditingRace(race);
        setPendingJump(null);
      }
    });
  }, [selectedEdition, selectedEvent]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Load checkpoint counts
  useEffect(() => {
    if (!races.length || !selectedEdition || !selectedEvent) return;
    const counts = {};
    Promise.all(
      races.map(async r => {
        const cps = await getCheckpoints(db, selectedEvent.id, selectedEdition.id, r.id);
        counts[r.id] = cps.length;
      })
    ).then(() => setCheckpointCounts({ ...counts }));
  }, [races]);

  // ── Derived lists
  const filteredEvents = selectedCountry
    ? events.filter(e => e.countryCode === selectedCountry.id)
    : selectedContinent
      ? events.filter(e => {
          const c = countries.find(co => co.id === (typeof e.countryCode === "string" ? e.countryCode : ""));
          return c?.continentId === selectedContinent.id;
        })
      : events;

  const filteredCountries = selectedContinent
    ? countries.filter(c => c.continentId === selectedContinent.id)
    : countries;

  function flash(m) { setMsg(m); setTimeout(() => setMsg(null), 3000); }

  function normalizeTags(tags) {
    if (!tags) return [];
    if (typeof tags === "string") return tags.split(",").map(t => t.trim()).filter(Boolean);
    if (Array.isArray(tags)) {
      // flatten any elements that are comma-separated strings
      return tags.flatMap(t => typeof t === "string" ? t.split(",").map(x => x.trim()).filter(Boolean) : []);
    }
    return [];
  }

  // ── CRUD handlers (unchanged from v4)
  async function handleSaveEvent() {
    setSaving(true);
    try {
      await saveRaceEventAdmin(db, eventForm.id, eventForm);
      const updated = await getRaceEvents(db);
      setEvents(updated);
      setSelectedEvent({ ...eventForm });
      setEditingEvent(false);
      flash("✓ Event saved");
    } catch (e) { flash(`⚠ ${e.message}`); }
    finally { setSaving(false); }
  }

  async function handleSaveEdition() {
    setSaving(true);
    try {
      await saveEditionAdmin(db, selectedEvent.id, editionForm.id, editionForm);
      const updated = await getEditions(db, selectedEvent.id);
      setEditions(updated);
      setSelectedEdition({ ...editionForm });
      setEditingEdition(false);
      setIsNewEdition(false);
      flash("✓ Edition saved");
    } catch (e) { flash(`⚠ ${e.message}`); }
    finally { setSaving(false); }
  }

  async function handleSaveRace(form) {
    setSaving(true);
    try {
      const raceId = form.id || `${selectedEdition.id}_${String(form.distanceKm).replace(".", "")}k`;
      const isNew  = !form.id;
      // Use editingRace as prev snapshot — it is the original race obj before edits,
      // races.find() may be stale if races state hasn't refreshed
      const prev   = isNew ? null : (editingRace || races.find(r => r.id === raceId));

      await saveRaceAdmin(db, selectedEvent.id, selectedEdition.id, raceId, { ...form, id: raceId });

      // Append dataLog — diff tracked fields
      try {
        const TRACKED = [
          "name", "distanceKm", "elevationGain", "totalCutoffHrs",
          "terrainType", "difficultyTier", "raceCategory", "startDate",
          "startTime", "isMultiDay", "dataPhase",
        ];
        if (isNew) {
          await appendDataLog(db, selectedEvent.id, selectedEdition.id, raceId, {
            action: "field_updated", source: "manual",
            note: "race created",
            displayName: `${selectedEvent?.nameShort ?? selectedEvent?.id} · ${form.name ?? raceId}`,
          });
        } else if (prev) {
          for (const field of TRACKED) {
            const fromVal = prev[field];
            const toVal   = form[field];
            if (String(fromVal ?? "") !== String(toVal ?? "")) {
              await appendDataLog(db, selectedEvent.id, selectedEdition.id, raceId, {
                action: "field_updated",
                field,
                from:   fromVal ?? null,
                to:     toVal   ?? null,
                source: "manual",
                displayName: `${selectedEvent?.nameShort ?? selectedEvent?.id} · ${form.name ?? raceId}`,
              });
            }
          }
        }
      } catch (logErr) {
        console.warn("[dataLog] drawer save log failed (non-fatal):", logErr.message);
      }

      const updated = await getRaces(db, selectedEvent.id, selectedEdition.id);
      setRaces(updated);
      // Notify quality panel to reload data log
      setPanelLogVer(v => ({ ...v, [raceId]: (v[raceId] || 0) + 1 }));
      setAddingRace(false);
      setEditingRace(null);
      flash("✓ Race saved");
    } catch (e) { flash(`⚠ ${e.message}`); }
    finally { setSaving(false); }
  }

  async function handleDeleteEvent() {
    if (!selectedEvent) return;
    if (!window.confirm(`Delete event "${selectedEvent.nameShort}"?\nThis will also delete all editions and races. This cannot be undone.`)) return;
    try {
      await deleteRaceEventAdmin(db, selectedEvent.id);
      const updated = await getRaceEvents(db);
      setEvents(updated);
      setSelectedEvent(null);
      setSelectedEdition(null);
      setEditions([]);
      setRaces([]);
      flash("✓ Event deleted");
    } catch (e) { flash(`⚠ ${e.message}`); }
  }

  async function handleDeleteEdition(ed) {
    if (!window.confirm(`Delete edition "${ed.displayName}"?\nAll races and checkpoints in this edition will be deleted.`)) return;
    try {
      await deleteEditionAdmin(db, selectedEvent.id, ed.id);
      const updated = await getEditions(db, selectedEvent.id);
      setEditions(updated);
      if (selectedEdition?.id === ed.id) {
        setSelectedEdition(null);
        setRaces([]);
      }
      flash("✓ Edition deleted");
    } catch (e) { flash(`⚠ ${e.message}`); }
  }

  async function handleSaveSeries() {
    setSaving(true);
    try {
      await saveSeriesAdmin(db, seriesForm.id, seriesForm);
      const updated = await getSeries(db);
      setSeries(updated);
      setEditingSeries(false);
      flash("✓ Series saved");
    } catch (e) { flash(`⚠ ${e.message}`); }
    finally { setSaving(false); }
  }

  async function handleDeleteSeries(s) {
    if (!window.confirm(`Delete series "${s.name}"?`)) return;
    try {
      await deleteSeriesAdmin(db, s.id);
      const updated = await getSeries(db);
      setSeries(updated);
      flash("✓ Series deleted");
    } catch (e) { flash(`⚠ ${e.message}`); }
  }

  async function handleSaveCountry() {
    if (!countryForm.id || !countryForm.nameEn) { flash("⚠ Country code and name required"); return; }
    setSaving(true);
    try {
      const countryCode = String(countryForm.id || "").trim().toUpperCase();
      await saveCountryAdmin(db, countryCode, {
        ...countryForm,
        id: countryCode,
        code: countryCode,
        aliases: String(countryForm.aliasesText || "")
          .split(",")
          .map(v => v.trim())
          .filter(Boolean),
      });
      const updated = await getCountries(db);
      setCountries(updated);
      setEditingCountry(false);
      setCountryForm({});
      flash("✓ Country saved");
    } catch (e) { flash(`⚠ ${e.message}`); }
    finally { setSaving(false); }
  }

  async function handleDeleteRace(race) {
    if (!window.confirm(`Delete race "${race.name}"? This also deletes all checkpoints.`)) return;
    try {
      await deleteRaceAdmin(db, selectedEvent.id, selectedEdition.id, race.id);
      setRaces(r => r.filter(x => x.id !== race.id));
      flash("✓ Race deleted");
    } catch (e) { flash(`⚠ ${e.message}`); }
  }

  // ─── RENDER ─────────────────────────────────────────────────────────────────
  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "20% 38% 1fr",
      height: "100%",
      minHeight: 0,
      position: "relative",
      background: T.bg,
    }}>

      {/* ── LEFT: BROWSE RAIL ── */}
      <BrowseRail
        continents={continents}
        countries={countries}
        events={events}
        selectedContinent={selectedContinent} setSelectedContinent={setSelectedContinent}
        selectedCountry={selectedCountry}     setSelectedCountry={setSelectedCountry}
        selectedEvent={selectedEvent}         setSelectedEvent={setSelectedEvent}
        filteredEvents={filteredEvents}
        filteredCountries={filteredCountries}
        setEditingEvent={setEditingEvent}
        setEventForm={setEventForm}
      />

      {/* ── CENTER: EVENT + EDITIONS ── */}
      <div style={{
        background: T.surface, borderRight: `1px solid ${T.border}`,
        display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0,
      }}>
        {/* Panel header */}
        <div style={{
          padding: "0 20px",
          borderBottom: `1px solid ${T.border}`,
          flexShrink: 0,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          minHeight: 48,
          fontFamily: T.fontMono, fontSize: 11, fontWeight: 700,
          letterSpacing: "0.14em", textTransform: "uppercase",
          color: T.ink, background: T.surface,
        }}>
          <span>{selectedEvent ? selectedEvent.nameShort : "Event Detail"}</span>
          {selectedEvent && !editingEvent && (
            <div style={{ display: "flex", gap: 6 }}>
              <Btn variant="ghost" size="sm"
                onClick={() => {
                  const ev = { ...selectedEvent };
                  if (typeof ev.tags === "string") ev.tags = ev.tags.split(",").map(t => t.trim()).filter(Boolean);
                  ev.tags = normalizeTags(ev.tags);
                  setEditingEvent(true); setEventForm(ev);
                }}>
                Edit
              </Btn>
              <button
                onClick={handleDeleteEvent}
                title="Delete event"
                style={{
                  background: "transparent", border: "none", padding: "4px 6px",
                  borderRadius: 4, color: T.inkFaint, cursor: "pointer",
                  display: "flex", alignItems: "center",
                }}
                onMouseEnter={e => e.currentTarget.style.color = T.blood}
                onMouseLeave={e => e.currentTarget.style.color = T.inkFaint}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13a2 2 0 002 2h6a2 2 0 002-2l1-13"/></svg>
              </button>
            </div>
          )}
        </div>

        <div style={{ flex: 1, overflowY: "auto" }}>
          {/* Empty state */}
          {!selectedEvent && !editingEvent && (
            <div style={{ padding: "24px 20px", color: T.inkSubtle, fontSize: 13 }}>
              Select an event from the left panel
            </div>
          )}

          {/* Event form (new/edit) */}
          {editingEvent && (
            <div style={{ padding: "16px 20px" }}>
              <Kicker>{selectedEvent ? "Edit Event" : "New Event"}</Kicker>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
                {selectedEvent ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <label style={{
                      fontSize: 10, fontWeight: 600, letterSpacing: "0.14em",
                      textTransform: "uppercase", color: T.inkSubtle, fontFamily: T.fontMono,
                    }}>Event ID <span style={{ color: T.inkFaint, fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>(locked)</span></label>
                    <div style={{
                      background: T.surfaceInset, border: `1px solid ${T.border}`,
                      borderRadius: 6, color: T.inkSubtle, fontFamily: T.fontMono,
                      fontSize: 13, padding: "8px 10px", opacity: 0.7, userSelect: "all",
                    }}>{eventForm.id}</div>
                  </div>
                ) : (
                  <FormInput label="Event ID *" value={eventForm.id} onChange={v => setEventForm(f => ({ ...f, id: v }))} placeholder="vmm" />
                )}
                <FormInput label="Short Name *" value={eventForm.nameShort}   onChange={v => setEventForm(f => ({ ...f, nameShort: v }))}    placeholder="VMM" />
                <FormInput label="Full Name"   value={eventForm.nameLong}    onChange={v => setEventForm(f => ({ ...f, nameLong: v }))}     placeholder="Vietnam Mountain Marathon" />
                <div>
                  <FormSelect label="Country" value={eventForm.countryCode} onChange={v => setEventForm(f => ({ ...f, countryCode: v }))}
                    options={countries.map(c => ({ value: c.id, label: `${c.flag || ""} ${c.nameEn} (${c.id})`.trim() }))} />
                  <button
                    type="button"
                    onClick={() => { setEditingCountry(true); setCountryForm({ id: "", nameEn: "", flag: "", continentId: "", aliasesText: "" }); }}
                    style={{
                      marginTop: 4, background: "transparent", border: "none",
                      color: T.glacier, fontFamily: T.fontMono, fontSize: 10,
                      cursor: "pointer", padding: "2px 0", letterSpacing: "0.08em",
                    }}
                  >+ Add country</button>
                </div>
                <FormInput label="Location"    value={eventForm.location}    onChange={v => setEventForm(f => ({ ...f, location: v }))}     placeholder="Sa Pa, Lào Cai" />
                <div>
                  <FormSelect label="Series (optional)" value={eventForm.seriesId || ""}
                    onChange={v => setEventForm(f => ({ ...f, seriesId: v || null }))}
                    options={series.map(s => ({ value: s.id, label: s.name }))} />
                  <button
                    type="button"
                    onClick={() => { setEditingSeries(true); setSeriesForm({ id: "", name: "", shortName: "", organizer: "", website: "" }); }}
                    style={{
                      marginTop: 4, background: "transparent", border: "none",
                      color: T.glacier, fontFamily: T.fontMono, fontSize: 10,
                      cursor: "pointer", padding: "2px 0", letterSpacing: "0.08em",
                    }}
                  >+ Manage series</button>
                </div>
              </div>
              <div style={{ marginTop: 10 }}>
                <FormInput label="Character Notes" value={eventForm.characterNotes}
                  onChange={v => setEventForm(f => ({ ...f, characterNotes: v }))} />
              </div>
              {/* Tags editor */}
              <div style={{ marginTop: 10 }}>
                <label style={{
                  fontSize: 10, fontWeight: 600, letterSpacing: "0.14em",
                  textTransform: "uppercase", color: T.inkSubtle, fontFamily: T.fontMono,
                  display: "block", marginBottom: 6,
                }}>Tags</label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 6 }}>
                  {(eventForm.tags || []).map((tag, i) => (
                    <span key={i} style={{
                      display: "inline-flex", alignItems: "center", gap: 5,
                      padding: "3px 8px", borderRadius: 4,
                      background: T.surfaceInset, border: `1px solid ${T.border}`,
                      fontFamily: T.fontMono, fontSize: 11, color: T.inkMuted,
                    }}>
                      {tag}
                      <button onClick={() => setEventForm(f => ({ ...f, tags: f.tags.filter((_, j) => j !== i) }))}
                        style={{ background: "none", border: "none", color: T.inkFaint, cursor: "pointer", padding: 0, fontSize: 12, lineHeight: 1 }}
                        onMouseEnter={e => e.currentTarget.style.color = T.blood}
                        onMouseLeave={e => e.currentTarget.style.color = T.inkFaint}
                      >×</button>
                    </span>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    placeholder="add tag…"
                    onKeyDown={e => {
                      if (e.key === "Enter" || e.key === ",") {
                        e.preventDefault();
                        const val = e.target.value.replace(/,/g, "").trim().toLowerCase().replace(/\s+/g, "-");
                        if (val && !(eventForm.tags || []).includes(val)) {
                          setEventForm(f => ({ ...f, tags: [...(f.tags || []), val] }));
                        }
                        e.target.value = "";
                      }
                    }}
                    onPaste={e => {
                      e.preventDefault();
                      const pasted = e.clipboardData.getData("text");
                      const newTags = pasted.split(",").map(t => t.trim().toLowerCase().replace(/\s+/g, "-")).filter(Boolean);
                      if (newTags.length) {
                        setEventForm(f => {
                          const existing = f.tags || [];
                          const merged = [...existing, ...newTags.filter(t => !existing.includes(t))];
                          return { ...f, tags: merged };
                        });
                        e.target.value = "";
                      }
                    }}
                    style={{
                      flex: 1, background: T.surfaceInset, border: `1px solid ${T.border}`,
                      borderRadius: 6, color: T.ink, fontFamily: T.fontMono,
                      fontSize: 12, padding: "7px 10px", outline: "none",
                    }}
                    onFocus={e => e.target.style.borderColor = T.summitBorder}
                    onBlur={e => e.target.style.borderColor = T.border}
                  />
                  <span style={{ fontSize: 10, color: T.inkFaint, fontFamily: T.fontMono, alignSelf: "center" }}>Enter, , hoặc paste</span>
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
                <Btn variant="ghost" onClick={() => setEditingEvent(false)}>Cancel</Btn>
                <Btn variant="primary" onClick={handleSaveEvent} disabled={saving}>
                  {saving ? "Saving…" : "Save Event"}
                </Btn>
              </div>
            </div>
          )}

          {/* Event info (view mode) */}
          {selectedEvent && !editingEvent && (
            <div style={{ padding: "16px 20px" }}>
              <div style={{
                fontFamily: T.fontDisplay, fontSize: 17, fontWeight: 600,
                color: T.ink, lineHeight: 1.25, marginBottom: 8, letterSpacing: "-0.01em",
              }}>
                {selectedEvent.nameLong || selectedEvent.nameShort}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={T.inkSubtle} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s7-6.5 7-12a7 7 0 10-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>
                <span style={{ fontSize: 12, color: T.inkMuted }}>
                  {selectedEvent.location} · {(selectedEvent.countryCode || "").toUpperCase()}
                </span>
              </div>
              {selectedEvent.characterNotes && (
                <div style={{
                  fontFamily: T.fontBody, fontSize: 13, color: T.inkMuted,
                  lineHeight: 1.55, marginBottom: 12,
                  padding: "10px 12px",
                  borderLeft: `2px solid ${T.summitBorder}`,
                  background: T.surfaceInset,
                  borderRadius: "0 4px 4px 0",
                }}>{selectedEvent.characterNotes}</div>
              )}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {normalizeTags(selectedEvent.tags).map(tag => (
                  <span key={tag} style={{
                    fontFamily: T.fontMono, fontSize: 10, color: T.inkMuted,
                    background: T.surfaceInset, border: `1px solid ${T.border}`,
                    borderRadius: 3, padding: "3px 7px", letterSpacing: "0.04em",
                  }}>{tag}</span>
                ))}
              </div>
            </div>
          )}

          {/* Editions section */}
          {selectedEvent && (
            <>
              <div style={{
                padding: "12px 20px 8px",
                borderTop: `1px solid ${T.border}`,
                display: "flex", alignItems: "center", justifyContent: "space-between",
              }}>
                <Kicker>Editions · {editions.length}</Kicker>
                <Btn variant="ghost" size="sm"
                  onClick={() => {
                    setEditingEdition(true);
                    setIsNewEdition(true);
                    setEditionForm({
                      id: `${selectedEvent.id}_${new Date().getFullYear()}`,
                      displayName: `${selectedEvent.nameShort} ${new Date().getFullYear()}`,
                      eventStartDate: "", eventEndDate: "",
                      organizer: "", website: "", status: "announced",
                      postponedFrom: null, notes: null,
                    });
                  }}
                >+ New</Btn>
              </div>

              {/* Edition form */}
              {editingEdition && (
                <div style={{ padding: "10px 16px", background: T.surfaceInset, margin: "0 12px 10px", borderRadius: 8, border: `1px solid ${T.border}` }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
                    {isNewEdition ? (
                      <FormInput label="Edition ID *" value={editionForm.id} onChange={v => setEditionForm(f => ({ ...f, id: v }))} placeholder="vmm_2026" />
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <label style={{
                          fontSize: 10, fontWeight: 600, letterSpacing: "0.14em",
                          textTransform: "uppercase", color: T.inkSubtle, fontFamily: T.fontMono,
                        }}>Edition ID <span style={{ color: T.inkFaint, fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>(locked)</span></label>
                        <div style={{
                          background: T.surfaceInset, border: `1px solid ${T.border}`,
                          borderRadius: 6, color: T.inkSubtle, fontFamily: T.fontMono,
                          fontSize: 13, padding: "8px 10px", opacity: 0.7, userSelect: "all",
                        }}>{editionForm.id}</div>
                      </div>
                    )}
                    <FormInput label="Display Name"   value={editionForm.displayName}    onChange={v => setEditionForm(f => ({ ...f, displayName: v }))} />
                    <FormInput label="Start Date"     type="date" value={editionForm.eventStartDate} onChange={v => setEditionForm(f => ({ ...f, eventStartDate: v }))} />
                    <FormInput label="End Date"       type="date" value={editionForm.eventEndDate}   onChange={v => setEditionForm(f => ({ ...f, eventEndDate: v }))} />
                    <FormInput label="Organizer"      value={editionForm.organizer}      onChange={v => setEditionForm(f => ({ ...f, organizer: v }))} />
                    <FormInput label="Website"        value={editionForm.website}        onChange={v => setEditionForm(f => ({ ...f, website: v }))} />
                    <FormSelect label="Status"        value={editionForm.status}         onChange={v => setEditionForm(f => ({ ...f, status: v }))}
                      options={["announced","active","completed","cancelled"].map(v => ({ value: v, label: v }))} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                    <Btn variant="ghost" onClick={() => { setEditingEdition(false); setIsNewEdition(false); }}>Cancel</Btn>
                    <Btn variant="primary" onClick={handleSaveEdition} disabled={saving}>{saving ? "Saving…" : "Save"}</Btn>
                  </div>
                </div>
              )}

              {/* Edition list */}
              <div style={{ padding: "0 12px 16px" }}>
                {editions.map(ed => {
                  const active = selectedEdition?.id === ed.id;
                  const statusColor = getStatusColor(ed.status);
                  return (
                    <div
                      key={ed.id}
                      onClick={() => { setSelectedEdition(ed); setEditingEdition(false); }}
                      style={{
                        background: active ? `${T.summit}10` : T.surfaceAlt,
                        border: `1px solid ${active ? T.summitBorder : T.border}`,
                        borderRadius: 8, padding: "12px 14px", marginBottom: 8,
                        cursor: "pointer", transition: "all 0.15s",
                      }}
                      onMouseEnter={e => { if (!active) e.currentTarget.style.borderColor = T.borderStrong; }}
                      onMouseLeave={e => { if (!active) e.currentTarget.style.borderColor = T.border; }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                        <span style={{ fontFamily: T.fontDisplay, fontWeight: 700, fontSize: 14, color: active ? T.summit : T.ink }}>
                          {ed.displayName}
                        </span>
                        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                          <span style={{
                            fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
                            letterSpacing: "0.1em", textTransform: "uppercase",
                            padding: "2px 7px", borderRadius: 3,
                            background: `${statusColor}18`, color: statusColor,
                            border: `1px solid ${statusColor}40`,
                          }}>{ed.status}</span>
                          <button
                            style={{
                              fontFamily: T.fontMono, fontSize: 9, padding: "3px 8px", borderRadius: 4,
                              background: "transparent", border: `1px solid ${T.border}`,
                              color: T.inkMuted, cursor: "pointer", letterSpacing: "0.08em",
                            }}
                            onClick={e => { e.stopPropagation(); setDuplicatingEdition(ed); }}
                          >⊕ Clone</button>
                          <button
                            style={{
                              fontFamily: T.fontMono, fontSize: 9, padding: "3px 8px", borderRadius: 4,
                              background: "transparent", border: `1px solid ${T.border}`,
                              color: T.inkMuted, cursor: "pointer", letterSpacing: "0.08em",
                            }}
                            onClick={e => {
                              e.stopPropagation();
                              setEditingEdition(true);
                              setIsNewEdition(false);
                              setEditionForm({ ...ed });
                            }}
                          >✎ Edit</button>
                          <button
                            onClick={e => { e.stopPropagation(); handleDeleteEdition(ed); }}
                            title="Delete edition"
                            style={{
                              background: "transparent", border: "none", padding: "4px 5px",
                              borderRadius: 4, color: T.inkFaint, cursor: "pointer",
                              display: "flex", alignItems: "center",
                            }}
                            onMouseEnter={ev => ev.currentTarget.style.color = T.blood}
                            onMouseLeave={ev => ev.currentTarget.style.color = T.inkFaint}
                          >
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13a2 2 0 002 2h6a2 2 0 002-2l1-13"/></svg>
                          </button>
                        </div>
                      </div>
                      <div style={{ fontSize: 12, color: T.inkSubtle, fontFamily: T.fontBody }}>
                        {ed.eventStartDate} → {ed.eventEndDate}
                        {ed.organizer && <span style={{ marginLeft: 8 }}>· {ed.organizer}</span>}
                      </div>
                      {ed.website && (
                        <div style={{ fontSize: 11, color: T.glacier, fontFamily: T.fontMono, marginTop: 4 }}>
                          ↗ {ed.website}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── RIGHT: RACES ── */}
      <div style={{
        background: T.bg, display: "flex", flexDirection: "column",
        overflow: "hidden", minWidth: 0,
      }}>
        {/* Panel header */}
        <div style={{
          padding: "0 20px",
          borderBottom: `1px solid ${T.border}`,
          flexShrink: 0,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          minHeight: 48,
          fontFamily: T.fontMono, fontSize: 11, fontWeight: 700,
          letterSpacing: "0.14em", textTransform: "uppercase",
          color: T.ink, background: T.surface,
        }}>
          <span>
            {selectedEdition ? `${selectedEdition.displayName} · Races` : "Races"}
          </span>
          {selectedEdition && (
            <Btn variant="primary" size="sm"
              onClick={() => { setAddingRace(true); setEditingRace(null); }}>
              + Race
            </Btn>
          )}
        </div>

        <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: "12px", minWidth: 0 }}>
          {!selectedEdition && (
            <div style={{ padding: "24px 8px", color: T.inkSubtle, fontSize: 13 }}>
              Select an edition
            </div>
          )}

          {/* Race cards + quality panel */}
          {selectedEdition && races.sort((a, b) => b.distanceKm - a.distanceKm).map(race => (
            <React.Fragment key={race.id}>
              <RaceCard
                race={race}
                checkpointCount={checkpointCounts[race.id]}
                onEdit={() => { setEditingRace(race); setAddingRace(false); }}
                onDelete={() => handleDeleteRace(race)}
              />
              <RaceQualityPanel
                db={db}
                eventId={selectedEvent?.id}
                editionId={selectedEdition?.id}
                race={race}
                checkpointCount={checkpointCounts[race.id]}
                externalLogVersion={panelLogVer[race.id] || 0}
                onResolved={async () => {
                  const updated = await getRaces(db, selectedEvent.id, selectedEdition.id);
                  setRaces(updated);
                }}
              />
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* ── RACE DRAWER ── */}
      {(addingRace || editingRace) && (
        <RaceDrawer
          mode={editingRace ? "edit" : "new"}
          race={editingRace}
          edition={selectedEdition}
          onSave={handleSaveRace}
          onClose={() => { setAddingRace(false); setEditingRace(null); }}
          onDelete={editingRace ? () => { handleDeleteRace(editingRace); setEditingRace(null); } : undefined}
          saving={saving}
          db={db}
          eventId={selectedEvent?.id}
          editionId={selectedEdition?.id}
        />
      )}

      {/* ── SERIES MANAGEMENT PANEL ── */}
      {editingSeries && (
        <>
          <div onClick={() => setEditingSeries(false)} style={{
            position: "fixed", inset: 0, background: "rgba(7,10,13,0.65)",
            backdropFilter: "blur(2px)", zIndex: 50,
          }}/>
          <div style={{
            position: "fixed", top: "50%", left: "50%",
            transform: "translate(-50%, -50%)",
            background: T.surface, border: `1px solid ${T.borderStrong}`,
            borderRadius: 12, padding: 24, width: 440,
            boxShadow: "0 20px 60px rgba(0,0,0,0.60)",
            zIndex: 60,
          }}>
            <div style={{ fontFamily: T.fontDisplay, fontSize: 16, fontWeight: 700, color: T.ink, marginBottom: 16 }}>
              {seriesForm.id ? "Edit Series" : "New Series"}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
              <FormInput label="Series ID *"  value={seriesForm.id}          onChange={v => setSeriesForm(f => ({ ...f, id: v }))}       placeholder="vts" />
              <FormInput label="Short Name"   value={seriesForm.shortName}   onChange={v => setSeriesForm(f => ({ ...f, shortName: v }))} placeholder="VTS" />
              <div style={{ gridColumn: "1 / -1" }}>
                <FormInput label="Full Name *" value={seriesForm.name}       onChange={v => setSeriesForm(f => ({ ...f, name: v }))}      placeholder="Vietnam Trail Series" />
              </div>
              <FormInput label="Organizer"    value={seriesForm.organizer}   onChange={v => setSeriesForm(f => ({ ...f, organizer: v }))} placeholder="Topas Travel" />
              <FormInput label="Website"      value={seriesForm.website}     onChange={v => setSeriesForm(f => ({ ...f, website: v }))}   placeholder="vietnamtrailseries.com" />
            </div>

            {/* Existing series list */}
            {series.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{
                  fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
                  letterSpacing: "0.16em", textTransform: "uppercase",
                  color: T.inkFaint, marginBottom: 8,
                }}>Existing Series</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 180, overflowY: "auto" }}>
                  {series.map(s => (
                    <div key={s.id} style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      padding: "8px 10px",
                      background: seriesForm.id === s.id ? T.summitBg : T.surfaceInset,
                      border: `1px solid ${seriesForm.id === s.id ? T.summitBorder : T.border}`,
                      borderRadius: 6, cursor: "pointer",
                    }}
                      onClick={() => setSeriesForm({ ...s })}
                    >
                      <div>
                        <span style={{ fontFamily: T.fontBody, fontSize: 12, fontWeight: 600, color: T.ink }}>{s.name}</span>
                        {s.organizer && <span style={{ fontSize: 11, color: T.inkSubtle, marginLeft: 8 }}>{s.organizer}</span>}
                      </div>
                      <button
                        onClick={ev => { ev.stopPropagation(); handleDeleteSeries(s); }}
                        style={{ background: "transparent", border: "none", padding: "3px 5px", color: T.inkFaint, cursor: "pointer", borderRadius: 4 }}
                        onMouseEnter={ev => ev.currentTarget.style.color = T.blood}
                        onMouseLeave={ev => ev.currentTarget.style.color = T.inkFaint}
                      >
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13a2 2 0 002 2h6a2 2 0 002-2l1-13"/></svg>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <button
                onClick={() => setSeriesForm({ id: "", name: "", shortName: "", organizer: "", website: "" })}
                style={{
                  background: "transparent", border: `1px solid ${T.border}`,
                  borderRadius: 6, padding: "6px 12px", color: T.inkMuted,
                  fontFamily: T.fontBody, fontSize: 11, cursor: "pointer",
                }}>+ New Series</button>
              <div style={{ display: "flex", gap: 8 }}>
                <Btn variant="ghost" onClick={() => setEditingSeries(false)}>Cancel</Btn>
                <Btn variant="primary" onClick={handleSaveSeries} disabled={saving || !seriesForm.id || !seriesForm.name}>
                  {saving ? "Saving…" : "Save Series"}
                </Btn>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Country Modal */}
      {editingCountry && (
        <>
          <div onClick={() => { setEditingCountry(false); setCountryForm({}); }} style={{
            position: "fixed", inset: 0, background: "rgba(7,10,13,0.65)",
            backdropFilter: "blur(2px)", zIndex: 50,
          }}/>
          <div style={{
            position: "fixed", top: "50%", left: "50%",
            transform: "translate(-50%, -50%)",
            background: T.surface, border: `1px solid ${T.borderStrong}`,
            borderRadius: 12, padding: 24, width: 400,
            boxShadow: "0 20px 60px rgba(0,0,0,0.60)",
            zIndex: 60,
          }}>
            <div style={{ fontFamily: T.fontDisplay, fontSize: 16, fontWeight: 700, color: T.ink, marginBottom: 16 }}>
              Add Country
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
              <FormInput label="Country Code *" value={countryForm.id} onChange={v => setCountryForm(f => ({ ...f, id: String(v).toUpperCase().replace(/[^A-Z]/g, "").slice(0,2) }))} placeholder="VN" />
              <FormInput label="Flag Emoji"     value={countryForm.flag} onChange={v => setCountryForm(f => ({ ...f, flag: v }))} placeholder="🇻🇳" />
              <div style={{ gridColumn: "1 / -1" }}>
                <FormInput label="Country Name *" value={countryForm.nameEn} onChange={v => setCountryForm(f => ({ ...f, nameEn: v }))} placeholder="Vietnam" />
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <FormSelect label="Continent" value={countryForm.continentId} onChange={v => setCountryForm(f => ({ ...f, continentId: v }))}
                  options={continents.map(c => ({ value: c.id, label: c.nameEn }))} />
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <FormInput label="Aliases" value={countryForm.aliasesText} onChange={v => setCountryForm(f => ({ ...f, aliasesText: v }))} placeholder="Great Wall, Swiss" />
              </div>
            </div>
            {/* Existing countries list */}
            <div style={{ marginBottom: 16 }}>
              <div style={{
                fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
                letterSpacing: "0.16em", textTransform: "uppercase",
                color: T.inkFaint, marginBottom: 8,
              }}>Existing Countries ({countries.length})</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 3, maxHeight: 160, overflowY: "auto" }}>
                {countries.sort((a,b) => a.nameEn.localeCompare(b.nameEn)).map(c => (
                  <div key={c.id}
                    onClick={() => setCountryForm({ ...c, id: (c.id || c.code || "").toUpperCase(), aliasesText: (c.aliases || []).join(", ") })}
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      padding: "6px 10px", borderRadius: 5, cursor: "pointer",
                      background: String(countryForm.id || "").toLowerCase() === String(c.id || c.code || "").toLowerCase() ? T.summitBg : T.surfaceInset,
                      border: `1px solid ${String(countryForm.id || "").toLowerCase() === String(c.id || c.code || "").toLowerCase() ? T.summitBorder : T.border}`,
                    }}>
                    <span style={{ fontFamily: T.fontBody, fontSize: 12, color: T.ink }}>
                      {c.flag} {c.nameEn} <span style={{ color: T.inkSubtle, fontFamily: T.fontMono, fontSize: 10 }}>({c.id})</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <Btn variant="ghost" onClick={() => { setEditingCountry(false); setCountryForm({}); }}>Cancel</Btn>
              <Btn variant="primary" onClick={handleSaveCountry} disabled={saving || !countryForm.id || !countryForm.nameEn}>
                {saving ? "Saving…" : "Save Country"}
              </Btn>
            </div>
          </div>
        </>
      )}

      {/* Flash message */}
      {msg && (
        <div style={{
          position: "fixed", bottom: 24, right: 24,
          background: T.surfaceRaised, border: `1px solid ${T.borderStrong}`,
          borderRadius: 8, padding: "10px 16px",
          fontSize: 13, fontWeight: 500, color: T.ink,
          boxShadow: "0 4px 16px rgba(0,0,0,0.50)",
          zIndex: 9999, fontFamily: T.fontBody,
        }}>
          {msg}
        </div>
      )}

      {/* Duplicate edition modal */}
      {duplicatingEdition && (
        <DuplicateEditionModal
          edition={duplicatingEdition}
          eventId={selectedEvent.id}
          db={db}
          onDone={newId => {
            getEditions(db, selectedEvent.id).then(setEditions);
            setDuplicatingEdition(null);
            flash(`✓ Duplicated → ${newId}`);
          }}
          onClose={() => setDuplicatingEdition(null)}
        />
      )}
    </div>
  );
}

// ─── RACE DRAWER ──────────────────────────────────────────────────────────────
// ─── DRAWER GPX IMPORT ────────────────────────────────────────────────────────
/**
 * Inline GPX Track import for Race Drawer.
 * Track file only — no race selector needed (race context from drawer).
 * Stations import stays in Import tab (needs CP matching UI).
 */
function DrawerGpxImport({ db, eventId, editionId, raceId, race, onApplied }) {
  const [step, setStep]           = useState("idle"); // idle | parsing | parsed | applying | done | error
  const [parseResult, setParseResult] = useState(null);
  const [dragOver, setDragOver]   = useState(false);
  const [errorMsg, setErrorMsg]   = useState(null);
  const fileRef = useRef(null);

  async function handleFile(file) {
    if (!file) return;
    setErrorMsg(null);
    setParseResult(null);

    if (!file.name.toLowerCase().endsWith(".gpx")) {
      setErrorMsg("Only .gpx files supported.");
      return;
    }

    setStep("parsing");
    try {
      const text = await readFileAsText(file);
      const type = detectGpxType(text);
      if (type === "stations") {
        setErrorMsg("This looks like a Stations file (waypoints). Use Import tab → Mode 3 for stations matching.");
        setStep("idle");
        return;
      }
      const result = parseTrackFile(text);
      if (!result.success) {
        setErrorMsg(result.error);
        setStep("idle");
        return;
      }
      setParseResult(result);
      setStep("parsed");
    } catch (e) {
      setErrorMsg(e.message);
      setStep("idle");
    }
  }

  async function handleApply() {
    if (!parseResult || !raceId) return;
    setStep("applying");
    setErrorMsg(null);
    try {
      await updateRaceGpxData(db, eventId, editionId, raceId, {
        distanceKm:       parseResult.distanceKm,
        elevationGain:    parseResult.elevationGain,
        elevationLoss:    parseResult.elevationLoss,
        minElevation:     parseResult.minElevation,
        maxElevation:     parseResult.maxElevation,
        startLat:         parseResult.startLat,
        startLon:         parseResult.startLon,
        finishLat:        parseResult.finishLat,
        finishLon:        parseResult.finishLon,
        trackpointCount:  parseResult.trackpointCount,
        elevationProfile: parseResult.elevationProfile || null,
        trackUrl:         null,
      });
      setStep("done");
      onApplied?.({
        gpxDistanceKm:    parseResult.distanceKm,
        gpxElevationGain: parseResult.elevationGain,
        elevationProfile: parseResult.elevationProfile || null,
      });
    } catch (e) {
      setErrorMsg(e.message);
      setStep("parsed");
    }
  }

  function reset() {
    setStep("idle"); setParseResult(null); setErrorMsg(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  const hasGpx = race?.gpxDistanceKm;

  return (
    <div>
      {/* Current GPX status */}
      {hasGpx && step !== "done" && (
        <div style={{
          display: "flex", alignItems: "center", gap: 6,
          padding: "6px 10px", marginBottom: 10,
          background: `${T.glacier}12`, border: `1px solid ${T.glacier}30`,
          borderRadius: 6, fontSize: 11, color: T.glacier, fontFamily: T.fontMono,
        }}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
          GPX linked · {race.gpxDistanceKm}km · {race.gpxElevationGain ?? race.elevationGain}m D+ · {race.gpxTrackpointCount?.toLocaleString()} pts
          <span style={{ marginLeft: 4, color: T.inkSubtle }}>— Re-import to update</span>
        </div>
      )}

      {/* Drop zone — shown when idle or after done */}
      {(step === "idle" || step === "done") && (
        <>
          {step === "done" && (
            <div style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "6px 10px", marginBottom: 8,
              background: `${T.glacier}12`, border: `1px solid ${T.glacier}30`,
              borderRadius: 6, fontSize: 11, color: T.glacier, fontFamily: T.fontMono,
            }}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
              Applied — elevation profile saved to race doc
            </div>
          )}
          <div
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }}
            onClick={() => fileRef.current?.click()}
            style={{
              border: `1.5px dashed ${dragOver ? T.glacier : T.border}`,
              borderRadius: 8, padding: "14px",
              display: "flex", alignItems: "center", gap: 10,
              cursor: "pointer", transition: "all 0.15s",
              background: dragOver ? `${T.glacier}08` : "transparent",
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.inkSubtle} strokeWidth="2" strokeLinecap="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            <div>
              <div style={{ fontSize: 12, color: T.inkMuted, fontFamily: T.fontBody, fontWeight: 600 }}>
                Drop .gpx track file
              </div>
              <div style={{ fontSize: 10, color: T.inkSubtle, fontFamily: T.fontBody, marginTop: 2 }}>
                Extracts distance, D+/D−, elevation profile, start/finish coords
              </div>
            </div>
            <input ref={fileRef} type="file" accept=".gpx" style={{ display: "none" }}
              onChange={e => handleFile(e.target.files[0])} />
          </div>
        </>
      )}

      {/* Parsing state */}
      {step === "parsing" && (
        <div style={{ fontSize: 12, color: T.inkMuted, fontFamily: T.fontBody, padding: "8px 0" }}>
          Parsing GPX…
        </div>
      )}

      {/* Error */}
      {errorMsg && (
        <div style={{
          marginTop: 8, padding: "8px 10px", borderRadius: 6,
          background: `${T.blood}10`, border: `1px solid ${T.blood}30`,
          fontSize: 11, color: T.blood, fontFamily: T.fontBody,
        }}>⚠ {errorMsg}</div>
      )}

      {/* Parsed preview */}
      {step === "parsed" && parseResult && (
        <div style={{ marginTop: 0 }}>
          <div style={{
            background: T.surfaceInset, border: `1px solid ${T.border}`,
            borderRadius: 8, padding: 12, marginBottom: 10,
          }}>
            {/* Sparkline preview */}
            {parseResult.elevationProfile && (
              <div style={{ marginBottom: 10 }}>
                <ElevSparkline
                  profile={parseResult.elevationProfile}
                  distanceKm={parseResult.distanceKm}
                  elevationGain={parseResult.elevationGain}
                  color={T.glacier}
                  height={44}
                />
              </div>
            )}
            {/* Stats grid */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 16px" }}>
              {[
                ["Distance",   `${parseResult.distanceKm} km`],
                ["D+",         `${parseResult.elevationGain} m`],
                ["D−",         `${parseResult.elevationLoss} m`],
                ["Elevation",  `${parseResult.minElevation}–${parseResult.maxElevation} m`],
                ["Trackpoints",parseResult.trackpointCount?.toLocaleString()],
                ["Profile pts", parseResult.elevationProfile ? `${parseResult.elevationProfile.length} samples` : "—"],
              ].map(([k, v]) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "3px 0",
                  borderBottom: `1px solid ${T.borderAlt}` }}>
                  <span style={{ fontSize: 10, color: T.inkSubtle, fontFamily: T.fontMono,
                    textTransform: "uppercase", letterSpacing: "0.08em" }}>{k}</span>
                  <span style={{ fontSize: 11, color: T.ink, fontFamily: T.fontMono, fontWeight: 600 }}>{v}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={handleApply} disabled={step === "applying"} style={{
              flex: 1, padding: "9px 0", borderRadius: 7, cursor: "pointer",
              background: T.glacier, border: "none",
              color: T.bg, fontFamily: T.fontDisplay, fontSize: 13, fontWeight: 700,
              opacity: step === "applying" ? 0.6 : 1,
            }}>
              {step === "applying" ? "Applying…" : "Apply to Race"}
            </button>
            <button onClick={reset} style={{
              padding: "9px 14px", borderRadius: 7, cursor: "pointer",
              background: "transparent", border: `1px solid ${T.border}`,
              color: T.inkMuted, fontFamily: T.fontBody, fontSize: 12,
            }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── GEAR EDITOR ──────────────────────────────────────────────────────────────
/**
 * GearEditor — edit mandatoryGear[] + recommendedGear[] for a race.
 * mandatoryGear: [{ itemId, penaltyType }]
 * recommendedGear: [itemId, ...]
 * gearItems: gearItems catalog from Firestore (loaded by RaceDrawer)
 */
const PENALTY_OPTIONS = [
  { value: "dsq",  label: "DQ",   color: "#E05555" },
  { value: "time", label: "Time", color: "#EF9F27" },
  { value: "warn", label: "Warn", color: "#6C7EF0" },
];

const CONDITION_OPTIONS = [
  { value: null,      label: "Always" },
  { value: "weather", label: "⚡ Weather" },
];

function GearEditor({ mandatoryGear, recommendedGear, gearItems, gearLoading, onChange,
                        db, eventId, editionId, raceId }) {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("mandatory"); // "mandatory" | "recommended"
  const [editingNote, setEditingNote] = useState(null); // itemId being edited for officialNote
  const [gearSaveStatus, setGearSaveStatus] = useState(null);
  const gearSaveTimer = useRef(null);

  // Auto-save gear to Firestore on every change (debounced 800ms)
  useEffect(() => {
    if (!db || !eventId || !editionId || !raceId) return;
    if (!mandatoryGear?.length && !recommendedGear?.length) return;
    clearTimeout(gearSaveTimer.current);
    setGearSaveStatus("saving");
    gearSaveTimer.current = setTimeout(async () => {
      try {
        await updateRaceGear(db, eventId, editionId, raceId, mandatoryGear, recommendedGear);
        setGearSaveStatus("saved");
        setTimeout(() => setGearSaveStatus(null), 2000);
      } catch (e) {
        console.warn("[GearEditor] auto-save failed:", e.message);
        setGearSaveStatus("error");
      }
    }, 800);
    return () => clearTimeout(gearSaveTimer.current);
  }, [mandatoryGear, recommendedGear, db, eventId, editionId, raceId]);

  // Index for quick lookup
  const itemIndex = useMemo(() => {
    const m = {};
    (gearItems || []).forEach(g => {
      if (g.id)     m[g.id]     = g;
      if (g.itemId) m[g.itemId] = g;
    });
    return m;
  }, [gearItems]);

  // Filtered catalog — exclude already-added items
  const mandatoryIds  = new Set((mandatoryGear  || []).map(x => x.itemId));
  const recommendedIds = new Set((recommendedGear || []).map(r => typeof r === "string" ? r : r.itemId));
  const filtered = useMemo(() => {
    if (!gearItems) return [];
    const q = search.toLowerCase();
    return gearItems.filter(g => {
      const match = !q || g.nameEn?.toLowerCase().includes(q) || g.category?.toLowerCase().includes(q);
      if (activeTab === "mandatory")    return match && !mandatoryIds.has(g.id);
      if (activeTab === "recommended")  return match && !recommendedIds.has(g.id);
      return match;
    });
  }, [gearItems, search, activeTab, mandatoryGear, recommendedGear]);

  // Mandatory handlers
  function addMandatory(itemId) {
    onChange({
      mandatoryGear: [...(mandatoryGear || []), {
        itemId,
        penaltyType:    "dsq",
        condition:      null,
        officialNote:   null,
        officialNoteVi: null,
      }],
      recommendedGear: recommendedGear || [],
    });
  }
  function removeMandatory(itemId) {
    onChange({
      mandatoryGear: (mandatoryGear || []).filter(x => x.itemId !== itemId),
      recommendedGear: recommendedGear || [],
    });
  }
  function setPenalty(itemId, penaltyType) {
    onChange({
      mandatoryGear: (mandatoryGear || []).map(x => x.itemId === itemId ? { ...x, penaltyType } : x),
      recommendedGear: recommendedGear || [],
    });
  }
  function setCondition(itemId, condition) {
    onChange({
      mandatoryGear: (mandatoryGear || []).map(x => x.itemId === itemId ? { ...x, condition } : x),
      recommendedGear: recommendedGear || [],
    });
  }
  function setOfficialNote(itemId, note, isRecommended = false) {
    if (isRecommended) {
      onChange({
        mandatoryGear: mandatoryGear || [],
        recommendedGear: (recommendedGear || []).map(r => {
          const rid = typeof r === "string" ? r : r.itemId;
          if (rid !== itemId) return r;
          return { ...(typeof r === "string" ? { itemId: r } : r), officialNote: note || null };
        }),
      });
    } else {
      onChange({
        mandatoryGear: (mandatoryGear || []).map(x => x.itemId === itemId ? { ...x, officialNote: note || null } : x),
        recommendedGear: recommendedGear || [],
      });
    }
  }

  // Recommended handlers
  function addRecommended(itemId) {
    onChange({
      mandatoryGear: mandatoryGear || [],
      recommendedGear: [...(recommendedGear || []), { itemId, officialNote: null, officialNoteVi: null }],
    });
  }
  function removeRecommended(itemId) {
    onChange({
      mandatoryGear: mandatoryGear || [],
      recommendedGear: (recommendedGear || []).filter(r => (typeof r === "string" ? r : r.itemId) !== itemId),
    });
  }

  // Category color helper
  function catColor(cat) {
    const map = {
      safety: T.blood, navigation: T.sky, clothing: T.glacier,
      nutrition: T.summit, medical: T.purple, footwear: T.trail,
      lighting: T.summit, hydration: T.glacier, signaling: T.blood,
      gear: T.inkMuted, accessory: T.inkMuted, equipment: T.inkMuted,
    };
    return map[(cat || "").toLowerCase()] || T.inkMuted;
  }

  const tabSty = (active) => ({
    flex: 1, padding: "7px 0",
    background: active ? T.surfaceRaised : "transparent",
    border: `1px solid ${active ? T.borderStrong : "transparent"}`,
    borderRadius: 6, cursor: "pointer",
    fontFamily: T.fontBody, fontSize: 11, fontWeight: active ? 600 : 400,
    color: active ? T.ink : T.inkMuted, letterSpacing: "0.03em",
    transition: "all 0.12s",
  });

  return (
    <div>
      {/* Auto-save status indicator */}
      {(gearSaveStatus === "saving" || gearSaveStatus === "saved" || gearSaveStatus === "error") && (
        <div style={{ textAlign: "right", marginBottom: 6 }}>
          {gearSaveStatus === "saving" && (
            <span style={{ fontSize: 9, color: T.inkSubtle, fontFamily: T.fontMono }}>Saving gear…</span>
          )}
          {gearSaveStatus === "saved" && (
            <span style={{ fontSize: 9, color: "#00C896", fontFamily: T.fontMono }}>✓ Gear saved</span>
          )}
          {gearSaveStatus === "error" && (
            <span style={{ fontSize: 9, color: T.blood, fontFamily: T.fontMono }}>⚠ Gear save failed — check connection</span>
          )}
        </div>
      )}
      {/* Tab switcher */}
      <div style={{ display: "flex", gap: 4, marginBottom: 12 }}>
        <button style={tabSty(activeTab === "mandatory")}    onClick={() => setActiveTab("mandatory")}>
          Mandatory {(mandatoryGear || []).length > 0 && (
            <span style={{ marginLeft: 4, background: T.blood, color: "#fff",
              borderRadius: 10, padding: "1px 5px", fontSize: 9, fontWeight: 700 }}>
              {(mandatoryGear || []).length}
            </span>
          )}
        </button>
        <button style={tabSty(activeTab === "recommended")}  onClick={() => setActiveTab("recommended")}>
          Recommended {(recommendedGear || []).length > 0 && (
            <span style={{ marginLeft: 4, background: T.glacier, color: T.bg,
              borderRadius: 10, padding: "1px 5px", fontSize: 9, fontWeight: 700 }}>
              {(recommendedGear || []).length}
            </span>
          )}
        </button>
      </div>

      {/* Current list */}
      {activeTab === "mandatory" && (mandatoryGear || []).length > 0 && (
        <div style={{ marginBottom: 10 }}>
          {(mandatoryGear || []).map(entry => {
            const item = itemIndex[entry.itemId];
            const displayName = item?.nameEn || item?.name || entry.itemId || "—";
            const displayCat  = item?.category || "";
            return (
              <div key={entry.itemId} style={{ marginBottom: 6 }}>
                {/* Main row */}
                <div style={{
                  display: "flex", alignItems: "center", gap: 8,
                  padding: "6px 10px",
                  background: T.surfaceInset,
                  border: `1px solid ${T.border}`,
                  borderLeft: `3px solid ${entry.condition ? "#6C7EF0" : T.blood}`,
                  borderRadius: editingNote === entry.itemId ? "6px 6px 0 0" : 6,
                  minWidth: 0,
                }}>
                  <span style={{ fontSize: 10, color: catColor(displayCat), fontFamily: T.fontMono,
                    textTransform: "uppercase", letterSpacing: "0.08em", flexShrink: 0, minWidth: 68 }}>{displayCat}</span>
                  <span style={{ flex: 1, fontSize: 12, color: T.ink, fontFamily: T.fontBody,
                    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{displayName}</span>
                  {/* Condition selector */}
                  <select
                    value={entry.condition ?? ""}
                    onChange={e => setCondition(entry.itemId, e.target.value || null)}
                    title="When required"
                    style={{
                      background: T.surfaceInset, border: `1px solid ${T.border}`,
                      borderRadius: 4, color: entry.condition ? "#6C7EF0" : T.inkSubtle,
                      fontSize: 9, fontFamily: T.fontMono, padding: "1px 4px",
                      cursor: "pointer", flexShrink: 0,
                    }}
                  >
                    {CONDITION_OPTIONS.map(c => (
                      <option key={c.value ?? ""} value={c.value ?? ""}>{c.label}</option>
                    ))}
                  </select>
                  {/* Penalty selector */}
                  <div style={{ display: "flex", gap: 2, flexShrink: 0 }}>
                    {PENALTY_OPTIONS.map(p => {
                      const active = entry.penaltyType === p.value;
                      return (
                        <button key={p.value} onClick={() => setPenalty(entry.itemId, p.value)} style={{
                          padding: "2px 6px", borderRadius: 4, cursor: "pointer",
                          fontSize: 9, fontWeight: 700, fontFamily: T.fontMono,
                          border: `1px solid ${active ? p.color : T.border}`,
                          background: active ? `${p.color}22` : "transparent",
                          color: active ? p.color : T.inkSubtle,
                          transition: "all 0.1s",
                        }}>{p.label}</button>
                      );
                    })}
                  </div>
                  {/* Note toggle */}
                  <button
                    onClick={() => setEditingNote(editingNote === entry.itemId ? null : entry.itemId)}
                    title="Add official note from race org"
                    style={{
                      background: entry.officialNote ? `${T.summit}22` : "none",
                      border: `1px solid ${entry.officialNote ? T.summit : T.border}`,
                      borderRadius: 4, cursor: "pointer",
                      color: entry.officialNote ? T.summit : T.inkFaint,
                      fontSize: 10, padding: "1px 5px", fontFamily: T.fontMono, flexShrink: 0,
                    }}
                    onMouseEnter={e => e.currentTarget.style.color = T.summit}
                    onMouseLeave={e => e.currentTarget.style.color = entry.officialNote ? T.summit : T.inkFaint}
                  >✎</button>
                  <button onClick={() => removeMandatory(entry.itemId)} style={{
                    background: "none", border: "none", cursor: "pointer",
                    color: T.inkFaint, padding: "0 2px", lineHeight: 1,
                    fontSize: 14, transition: "color 0.1s",
                  }}
                    onMouseEnter={e => e.currentTarget.style.color = T.blood}
                    onMouseLeave={e => e.currentTarget.style.color = T.inkFaint}
                  >×</button>
                </div>
                {/* Official Note textarea — inline expand */}
                {editingNote === entry.itemId && (
                  <div style={{
                    background: T.surfaceInset, borderLeft: `3px solid ${T.summit}`,
                    border: `1px solid ${T.border}`, borderTop: "none",
                    borderRadius: "0 0 6px 6px", padding: "6px 10px",
                  }}>
                    <div style={{ fontSize: 9, color: T.summit, fontFamily: T.fontMono,
                      letterSpacing: "0.08em", marginBottom: 4 }}>OFFICIAL NOTE (from race org doc)</div>
                    <textarea
                      value={entry.officialNote || ""}
                      onChange={e => setOfficialNote(entry.itemId, e.target.value)}
                      placeholder="Paste verbatim or accurate summary from official race document…"
                      rows={3}
                      style={{
                        width: "100%", boxSizing: "border-box",
                        background: "#0D1117", border: `1px solid ${T.summit}44`,
                        borderRadius: 4, color: "#E8F2EE",
                        fontFamily: T.fontBody, fontSize: 11, padding: "6px 8px",
                        resize: "vertical", outline: "none",
                        lineHeight: 1.5,
                      }}
                    />

                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {activeTab === "recommended" && (recommendedGear || []).length > 0 && (
        <div style={{ marginBottom: 10 }}>
          {(recommendedGear || []).map(entry => {
            const entryId = typeof entry === "string" ? entry : entry.itemId;
            const entryNote = typeof entry === "object" ? entry.officialNote : null;
            const item = itemIndex[entryId];
            const displayName = item?.nameEn || item?.name || entryId || "—";
            const displayCat  = item?.category || "";
            const noteKey = `rec_${entryId}`;
            return (
              <div key={entryId} style={{ marginBottom: 6 }}>
                <div style={{
                  display: "flex", alignItems: "center", gap: 8,
                  padding: "6px 10px",
                  background: T.surfaceInset,
                  border: `1px solid ${T.border}`,
                  borderLeft: `3px solid ${T.glacier}`,
                  borderRadius: editingNote === noteKey ? "6px 6px 0 0" : 6,
                  minWidth: 0,
                }}>
                  <span style={{ fontSize: 10, color: catColor(displayCat), fontFamily: T.fontMono,
                    textTransform: "uppercase", letterSpacing: "0.08em", flexShrink: 0, minWidth: 68 }}>{displayCat}</span>
                  <span style={{ flex: 1, fontSize: 12, color: T.ink, fontFamily: T.fontBody,
                    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{displayName}</span>
                  {/* Note toggle */}
                  <button
                    onClick={() => setEditingNote(editingNote === noteKey ? null : noteKey)}
                    title="Add official note from race org"
                    style={{
                      background: entryNote ? `${T.summit}22` : "none",
                      border: `1px solid ${entryNote ? T.summit : T.border}`,
                      borderRadius: 4, cursor: "pointer",
                      color: entryNote ? T.summit : T.inkFaint,
                      fontSize: 10, padding: "1px 5px", fontFamily: T.fontMono, flexShrink: 0,
                    }}
                  >✎</button>
                  <button onClick={() => removeRecommended(entryId)} style={{
                    background: "none", border: "none", cursor: "pointer",
                    color: T.inkFaint, padding: "0 2px", lineHeight: 1,
                    fontSize: 14, transition: "color 0.1s",
                  }}
                    onMouseEnter={e => e.currentTarget.style.color = T.blood}
                    onMouseLeave={e => e.currentTarget.style.color = T.inkFaint}
                  >×</button>
                </div>
                {editingNote === noteKey && (
                  <div style={{
                    background: T.surfaceInset, borderLeft: `3px solid ${T.summit}`,
                    border: `1px solid ${T.border}`, borderTop: "none",
                    borderRadius: "0 0 6px 6px", padding: "6px 10px",
                  }}>
                    <div style={{ fontSize: 9, color: T.summit, fontFamily: T.fontMono,
                      letterSpacing: "0.08em", marginBottom: 4 }}>OFFICIAL NOTE (from race org doc)</div>
                    <textarea
                      value={entryNote || ""}
                      onChange={e => setOfficialNote(entryId, e.target.value, true)}
                      placeholder="Paste verbatim or accurate summary from official race document…"
                      rows={3}
                      style={{
                        width: "100%", boxSizing: "border-box",
                        background: "#0D1117", border: `1px solid ${T.summit}44`,
                        borderRadius: 4, color: "#E8F2EE",
                        fontFamily: T.fontBody, fontSize: 11, padding: "6px 8px",
                        resize: "vertical", outline: "none",
                        lineHeight: 1.5,
                      }}
                    />

                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Search + add from catalog */}
      <div style={{ position: "relative", marginBottom: 8 }}>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={`Search gear catalog to add to ${activeTab}…`}
          style={{
            width: "100%", boxSizing: "border-box",
            background: T.surfaceInset, border: `1px solid ${T.border}`,
            borderRadius: 6, padding: "7px 10px 7px 30px",
            color: T.ink, fontFamily: T.fontBody, fontSize: 12,
            outline: "none",
          }}
        />
        <svg style={{ position: "absolute", left: 9, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}
          width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={T.inkSubtle} strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>
        </svg>
      </div>

      {gearLoading ? (
        <div style={{ fontSize: 11, color: T.inkSubtle, padding: "8px 0", fontFamily: T.fontBody }}>Loading catalog…</div>
      ) : (
        <div style={{
          maxHeight: 180, overflowY: "auto",
          border: filtered.length > 0 ? `1px solid ${T.border}` : "none",
          borderRadius: 6,
        }}>
          {filtered.map(g => (
            <div key={g.id} style={{
              display: "flex", alignItems: "center", gap: 8,
              padding: "6px 10px",
              borderBottom: `1px solid ${T.borderAlt}`,
              cursor: "pointer",
              transition: "background 0.08s",
              minWidth: 0,
            }}
              onMouseEnter={e => e.currentTarget.style.background = T.surfaceRaised}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}
              onClick={() => activeTab === "mandatory" ? addMandatory(g.id) : addRecommended(g.id)}
            >
              <span style={{ fontSize: 10, color: catColor(g.category), fontFamily: T.fontMono,
                textTransform: "uppercase", letterSpacing: "0.08em", minWidth: 72, flexShrink: 0 }}>{g.category}</span>
              <span style={{ flex: 1, fontSize: 12, color: T.inkMuted, fontFamily: T.fontBody,
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{g.nameEn || g.name || g.id}</span>
              <span style={{ fontSize: 10, color: activeTab === "mandatory" ? T.blood : T.glacier,
                fontFamily: T.fontMono, letterSpacing: "0.04em", flexShrink: 0 }}>+ add</span>
            </div>
          ))}
          {filtered.length === 0 && search && (
            <div style={{ padding: "8px 10px", fontSize: 11, color: T.inkSubtle, fontFamily: T.fontBody }}>
              No matching items
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RaceDrawer({ mode, race, edition, onSave, onClose, onDelete, saving, db, eventId, editionId }) {
  const [form, setForm] = useState(race || {
    name: "", distanceKm: "", elevationGain: "", totalCutoffHrs: "",
    startDate: edition?.eventStartDate || "", startTime: "05:00",
    terrainType: "technical", isMultiDay: false,
    difficultyTier: "A", raceCategory: "50K",
    runningStones: null, mandatoryGear: [], recommendedGear: [],
    specialRules: [], dataPhase: "announced", qualifications: [],
  });

  const [gearItems, setGearItems]     = useState([]);
  const [gearLoading, setGearLoading] = useState(true);

  useEffect(() => {
    if (!db) return;
    setGearLoading(true);
    listGearItemsAdmin(db)
      .then(items => setGearItems(items))
      .catch(() => {})
      .finally(() => setGearLoading(false));
  }, [db]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  function handleQualsChange(quals) {
    const utmb = quals.find(q => q.body === "utmb");
    setForm(f => ({ ...f, qualifications: quals, runningStones: utmb?.value ?? null }));
  }

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "fixed", inset: 0,
          background: "rgba(7,10,13,0.65)",
          backdropFilter: "blur(2px)",
          zIndex: 50,
          animation: "zenx-fade-in 0.2s ease both",
        }}
      />

      {/* Drawer panel */}
      <div style={{
        position: "fixed", top: 0, right: 0, bottom: 0,
        width: "min(600px, 65vw)",
        background: T.surface,
        borderLeft: `1px solid ${T.borderStrong}`,
        boxShadow: "-24px 0 60px rgba(0,0,0,0.55)",
        zIndex: 60,
        display: "flex", flexDirection: "column",
        animation: "zenx-slide-in 0.25s cubic-bezier(0.2,0.7,0.2,1) both",
        overflow: "hidden",
      }}>

        {/* Drawer header */}
        <div style={{
          padding: "18px 24px 16px",
          borderBottom: `1px solid ${T.border}`,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          background: T.surfaceAlt, flexShrink: 0,
        }}>
          <div>
            <Kicker>{mode === "new" ? "New Race" : "Edit Race"}</Kicker>
            <div style={{
              fontFamily: T.fontDisplay, fontSize: 22, fontWeight: 700,
              color: T.ink, marginTop: 4, letterSpacing: "-0.01em", lineHeight: 1,
            }}>{form.name || (mode === "new" ? "Untitled race" : "—")}</div>
          </div>
          <button onClick={onClose} style={{
            background: T.surfaceInset, border: `1px solid ${T.border}`,
            borderRadius: 6, padding: 8, color: T.inkMuted, cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg>
          </button>
        </div>

        {/* Drawer body */}
        <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>

          {/* BASICS */}
          <Kicker>Basics</Kicker>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 10, marginBottom: 20 }}>
            <div style={{ gridColumn: "1 / -1" }}>
              <FormInput label="Race name" value={form.name} onChange={v => set("name", v)} placeholder="100K Langbiang" />
            </div>
            <FormInput label="Distance" type="number" value={form.distanceKm} onChange={v => set("distanceKm", parseFloat(v) || "")} placeholder="104.2" />
            <FormInput label="Elevation gain (m)" type="number" value={form.elevationGain} onChange={v => set("elevationGain", parseFloat(v) || "")} placeholder="5500" />
            <div>
              <label style={{
                fontSize: 10, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase",
                color: T.inkSubtle, fontFamily: T.fontMono, display: "block", marginBottom: 6,
              }}>Cutoff</label>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <div style={{ position: "relative", flex: 1 }}>
                  <input
                    type="number" min="0" max="999"
                    value={Math.floor(form.totalCutoffHrs || 0)}
                    onChange={e => {
                      const h = parseInt(e.target.value) || 0;
                      const m = Math.round(((form.totalCutoffHrs || 0) % 1) * 60);
                      set("totalCutoffHrs", h + m / 60);
                    }}
                    style={{
                      width: "100%", boxSizing: "border-box",
                      background: T.surfaceInset, border: `1px solid ${T.border}`,
                      borderRadius: 7, padding: "9px 28px 9px 10px",
                      color: T.ink, fontFamily: T.fontBody, fontSize: 13, outline: "none",
                    }}
                  />
                  <span style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
                    fontSize: 10, color: T.inkSubtle, fontFamily: T.fontMono, pointerEvents: "none" }}>h</span>
                </div>
                <div style={{ position: "relative", flex: 1 }}>
                  <input
                    type="number" min="0" max="59" step="5"
                    value={Math.round(((form.totalCutoffHrs || 0) % 1) * 60)}
                    onChange={e => {
                      const h = Math.floor(form.totalCutoffHrs || 0);
                      const m = Math.min(59, parseInt(e.target.value) || 0);
                      set("totalCutoffHrs", h + m / 60);
                    }}
                    style={{
                      width: "100%", boxSizing: "border-box",
                      background: T.surfaceInset, border: `1px solid ${T.border}`,
                      borderRadius: 7, padding: "9px 28px 9px 10px",
                      color: T.ink, fontFamily: T.fontBody, fontSize: 13, outline: "none",
                    }}
                  />
                  <span style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
                    fontSize: 10, color: T.inkSubtle, fontFamily: T.fontMono, pointerEvents: "none" }}>m</span>
                </div>
              </div>
            </div>
            <FormSelect label="Category" value={form.raceCategory} onChange={v => set("raceCategory", v)}
              options={["5K","10K","20K","50K","100K","100M","200K+"].map(v => ({ value: v, label: v }))} />
          </div>

          {/* SCHEDULE */}
          <Kicker>Schedule</Kicker>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 10, marginBottom: 20 }}>
            <FormInput label="Start date" type="date" value={form.startDate} onChange={v => set("startDate", v)} />
            <FormInput label="Start time" type="time" value={form.startTime} onChange={v => set("startTime", v)} />
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{
                display: "flex", alignItems: "center", gap: 8,
                cursor: "pointer", color: T.inkMuted, fontFamily: T.fontBody, fontSize: 12,
              }}>
                <input type="checkbox" checked={!!form.isMultiDay} onChange={e => set("isMultiDay", e.target.checked)} />
                Multi-day race (crosses midnight)
              </label>
            </div>
          </div>

          {/* CLASSIFICATION */}
          <Kicker>Classification</Kicker>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 10, marginBottom: 20 }}>
            <div>
              <label style={{
                fontSize: 10, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase",
                color: T.inkSubtle, fontFamily: T.fontMono, display: "block", marginBottom: 6,
              }}>Difficulty</label>
              <div style={{ display: "flex", gap: 4 }}>
                {["B","A","S","SS"].map(tier => {
                  const active = form.difficultyTier === tier;
                  const c = getDiffColor(tier);
                  return (
                    <button key={tier} onClick={() => set("difficultyTier", tier)} style={{
                      flex: 1,
                      background: active ? c : T.surfaceInset,
                      border: `1px solid ${active ? c : T.border}`,
                      color: active ? "#0A0E12" : T.inkMuted,
                      borderRadius: 6, padding: "9px 0", cursor: "pointer",
                      fontFamily: T.fontDisplay, fontWeight: 700, fontSize: 14,
                      letterSpacing: "0.04em", transition: "all 0.1s",
                    }}>{tier}</button>
                  );
                })}
              </div>
            </div>
            <FormSelect label="Terrain" value={form.terrainType} onChange={v => set("terrainType", v)}
              options={[
                { value: "technical", label: "Technical" },
                { value: "moderate",  label: "Moderate" },
                { value: "runnable",  label: "Runnable" },
              ]} />
          </div>

          {/* QUALIFICATIONS */}
          <Kicker>Qualifications</Kicker>
          <div style={{
            marginTop: 10, marginBottom: 20,
            background: T.surfaceInset, border: `1px solid ${T.border}`,
            borderRadius: 8, padding: 14,
          }}>
            {/* Running Stones auto display */}
            <div style={{ marginBottom: 12 }}>
              <div style={{
                display: "flex", alignItems: "center", gap: 8,
                padding: "8px 12px",
                background: form.runningStones ? T.skyBg : T.surface,
                border: `1px solid ${form.runningStones ? T.skyBorder : T.border}`,
                borderRadius: 6, fontSize: 12, fontFamily: T.fontBody,
                color: form.runningStones ? T.sky : T.inkSubtle,
                fontWeight: form.runningStones ? 600 : 400,
              }}>
                {form.runningStones
                  ? <><span style={{ fontSize: 11 }}>◆</span> {form.runningStones} Running Stones — qualifies for UTMB World Series entry</>
                  : "No UTMB qualification — set via qualifications below"
                }
              </div>
            </div>
            <QualificationEditor qualifications={form.qualifications ?? []} onChange={handleQualsChange} />
          </div>

          {/* DATA PHASE */}
          <Kicker>Data phase</Kicker>
          <div style={{ display: "flex", gap: 6, marginTop: 10, marginBottom: 8 }}>
            {[
              { id: "announced",    label: "Announced",  desc: "Date + distances only" },
              { id: "race_book",    label: "Race book",  desc: "+ checkpoints + cutoffs" },
              { id: "gpx_track",    label: "GPX track",  desc: "+ track file & coords" },
              { id: "gpx_complete", label: "Complete",   desc: "Stations matched to CPs" },
            ].map(p => {
              const active = form.dataPhase === p.id;
              const color = getPhaseColor(p.id);
              return (
                <button key={p.id} onClick={() => set("dataPhase", p.id)} style={{
                  flex: 1, padding: "8px",
                  background: active ? `${color}1F` : T.surfaceInset,
                  border: `1px solid ${active ? color : T.border}`,
                  borderRadius: 6, cursor: "pointer", textAlign: "left",
                  transition: "all 0.12s",
                }}>
                  <div style={{
                    fontFamily: T.fontDisplay, fontSize: 12, fontWeight: 700,
                    color: active ? color : T.ink,
                  }}>{p.label}</div>
                  <div style={{ fontSize: 10, color: T.inkSubtle, marginTop: 2, fontFamily: T.fontBody }}>{p.desc}</div>
                </button>
              );
            })}
          </div>

          {/* GPX */}
          {mode === "edit" && race?.id && (
            <>
              <Kicker style={{ marginTop: 8 }}>GPX Track</Kicker>
              <div style={{
                marginTop: 10, marginBottom: 20,
                background: T.surfaceInset, border: `1px solid ${T.border}`,
                borderRadius: 8, padding: 14,
              }}>
                <DrawerGpxImport
                  db={db}
                  eventId={eventId}
                  editionId={editionId}
                  raceId={race.id}
                  race={form}
                  onApplied={(gpxData) => setForm(f => ({
                    ...f,
                    gpxDistanceKm:    gpxData.gpxDistanceKm,
                    gpxElevationGain: gpxData.gpxElevationGain,
                    elevationProfile: gpxData.elevationProfile,
                  }))}
                />
              </div>
            </>
          )}

          {/* GEAR */}
          <Kicker style={{ marginTop: 8 }}>Gear</Kicker>
          <div style={{
            marginTop: 10, marginBottom: 20,
            background: T.surfaceInset, border: `1px solid ${T.border}`,
            borderRadius: 8, padding: 14,
          }}>
            <GearEditor
              mandatoryGear={form.mandatoryGear || []}
              recommendedGear={form.recommendedGear || []}
              gearItems={gearItems}
              gearLoading={gearLoading}
              onChange={({ mandatoryGear, recommendedGear }) =>
                setForm(f => ({ ...f, mandatoryGear, recommendedGear }))
              }
              db={db}
              eventId={eventId}
              editionId={editionId}
              raceId={form.id}
            />
          </div>
        </div>

        {/* Drawer footer */}
        <div style={{
          padding: "14px 24px",
          borderTop: `1px solid ${T.border}`,
          background: T.surfaceAlt,
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
          flexShrink: 0,
        }}>
          {mode === "edit" ? (
            <Btn variant="danger" size="md"
              onClick={() => { onClose(); onDelete?.(); }}>
              ⚠ Delete
            </Btn>
          ) : <div />}
          <div style={{ display: "flex", gap: 8 }}>
            <Btn variant="ghost" size="md" onClick={onClose}>Cancel</Btn>
            <Btn variant="primary" size="md" onClick={() => onSave(form)} disabled={saving}>
              {saving ? "Saving…" : (mode === "new" ? "Create Race" : "Save Changes")}
            </Btn>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes zenx-fade-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes zenx-slide-in {
          from { transform: translateX(100%); opacity: 0; }
          to   { transform: translateX(0);    opacity: 1; }
        }
      `}</style>
    </>
  );
}


// ─── RACE CARD ────────────────────────────────────────────────────────────────
// ─── QUICK EDIT HELPERS ───────────────────────────────────────────────────────

/** Reusable inline edit row: number input or select + note + save */
function QuickEditInput({ field, editType, editOptions = {}, value, noteValue, onValue, onNote, onSave, saving }) {
  const { unit = "", step = 1, min = 0, max = 9999, choices = [] } = editOptions;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        {editType === "number" ? (
          <div style={{ position: "relative", flex: 1 }}>
            <input
              type="number" step={step} min={min} max={max}
              value={value}
              onChange={e => onValue(parseFloat(e.target.value) || "")}
              onKeyDown={e => { if (e.key === "Enter" && value !== "") onSave(); }}
              autoFocus
              style={{
                width: "100%", boxSizing: "border-box",
                background: "#0D1217", border: `1px solid ${T.summitBorder}`,
                borderRadius: 5, color: T.ink,
                fontFamily: T.fontDisplay, fontSize: 15, fontWeight: 700,
                padding: `8px ${unit ? "28px" : "10px"} 8px 10px`, outline: "none",
              }}
            />
            {unit && (
              <span style={{
                position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
                fontSize: 10, color: T.inkSubtle, fontFamily: T.fontMono, pointerEvents: "none",
              }}>{unit}</span>
            )}
          </div>
        ) : (
          <div style={{ display: "flex", gap: 5, flex: 1, flexWrap: "wrap" }}>
            {choices.map(c => (
              <button
                key={c}
                onClick={() => onValue(c)}
                style={{
                  padding: "5px 10px", borderRadius: 5, cursor: "pointer",
                  background: value === c ? T.summitBg : T.surfaceInset,
                  border: `1px solid ${value === c ? T.summitBorder : T.border}`,
                  color: value === c ? T.summit : T.inkMuted,
                  fontFamily: T.fontMono, fontSize: 11, fontWeight: 600,
                }}
              >{c}</button>
            ))}
          </div>
        )}
        <button
          onClick={onSave}
          disabled={saving || value === "" || value == null}
          style={{
            padding: "7px 14px", borderRadius: 5, cursor: "pointer", flexShrink: 0,
            background: T.summitBg, border: `1px solid ${T.summitBorder}`,
            color: T.summit, fontFamily: T.fontBody, fontSize: 11, fontWeight: 700,
            opacity: (saving || value === "" || value == null) ? 0.4 : 1,
          }}
        >{saving ? "…" : "Save"}</button>
      </div>
      <input
        value={noteValue}
        onChange={e => onNote(e.target.value)}
        placeholder="Note (optional)"
        style={{
          background: "#0D1217", border: `1px solid ${T.border}`,
          borderRadius: 5, color: T.inkMuted,
          fontFamily: T.fontBody, fontSize: 11,
          padding: "5px 10px", outline: "none",
        }}
        onFocus={e => e.target.style.borderColor = T.borderStrong}
        onBlur={e  => e.target.style.borderColor = T.border}
      />
    </div>
  );
}

/**
 * Always-present quick-edit section for key numeric fields —
 * lets admin correct distanceKm / elevationGain / totalCutoffHrs
 * even when they're not "missing", with full provenance + log.
 */
function QuickEditSection({ race, quickEdits, setQuickEdits, savingEdit, handleQuickEdit }) {
  const FIELDS = [
    { key: "distanceKm",    label: "Distance",      editType: "number", editOptions: { unit: "km", step: 0.1,  min: 1,   max: 500  } },
    { key: "elevationGain", label: "Elevation Gain", editType: "number", editOptions: { unit: "m",  step: 10,   min: 0,   max: 30000 } },
    { key: "totalCutoffHrs",label: "Cutoff",         editType: "number", editOptions: { unit: "h",  step: 0.25, min: 0.5, max: 150  } },
  ];

  const anyOpen = FIELDS.some(f => f.key in quickEdits);

  return (
    <div style={{ marginTop: 12 }}>
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8,
      }}>
        <div style={{
          fontFamily: T.fontMono, fontSize: 9, fontWeight: 700,
          letterSpacing: "0.16em", textTransform: "uppercase", color: T.inkSubtle,
        }}>Quick Edit Fields</div>
        {!anyOpen && (
          <span style={{ fontFamily: T.fontMono, fontSize: 9, color: T.inkFaint }}>
            Click a field to correct value + log change
          </span>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {FIELDS.map(f => {
          const isOpen = f.key in quickEdits;
          const current = race[f.key];
          return (
            <div key={f.key} style={{
              background: T.surfaceInset,
              border: `1px solid ${isOpen ? T.glacierBorder : T.border}`,
              borderRadius: 6, overflow: "hidden",
            }}>
              <div style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "7px 10px", gap: 8,
              }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                  <span style={{ fontFamily: T.fontMono, fontSize: 9, color: T.inkSubtle, textTransform: "uppercase", letterSpacing: "0.1em" }}>
                    {f.label}
                  </span>
                  <span style={{ fontFamily: T.fontDisplay, fontSize: 15, fontWeight: 700, color: T.ink, letterSpacing: "-0.01em" }}>
                    {current != null ? current : <span style={{ color: T.inkFaint, fontSize: 12 }}>—</span>}
                    {current != null && <span style={{ fontFamily: T.fontMono, fontSize: 10, color: T.inkMuted, marginLeft: 3 }}>{f.editOptions.unit}</span>}
                  </span>
                  {race._fieldSources?.[f.key] && (
                    <span style={{
                      fontFamily: T.fontMono, fontSize: 9, color: T.inkFaint,
                      background: T.surfaceInset, border: `1px solid ${T.border}`,
                      borderRadius: 3, padding: "1px 5px",
                    }}>{race._fieldSources[f.key].source}</span>
                  )}
                </div>
                <button
                  onClick={() => setQuickEdits(q => isOpen
                    ? (({ [f.key]: _, [`${f.key}_note`]: __, ...rest }) => rest)(q)
                    : { ...q, [f.key]: current ?? "" }
                  )}
                  style={{
                    background: isOpen ? T.glacierBg : "none",
                    border: `1px solid ${isOpen ? T.glacierBorder : T.border}`,
                    borderRadius: 4, padding: "2px 8px",
                    color: isOpen ? T.glacier : T.inkMuted,
                    cursor: "pointer", fontFamily: T.fontMono, fontSize: 9,
                  }}
                >{isOpen ? "Cancel" : "Edit"}</button>
              </div>
              {isOpen && (
                <div style={{ padding: "0 10px 10px", borderTop: `1px solid ${T.glacierBorder}22` }}>
                  <QuickEditInput
                    field={f.key} editType={f.editType} editOptions={f.editOptions}
                    value={quickEdits[f.key]}
                    noteValue={quickEdits[`${f.key}_note`] || ""}
                    onValue={v => setQuickEdits(q => ({ ...q, [f.key]: v }))}
                    onNote={v  => setQuickEdits(q => ({ ...q, [`${f.key}_note`]: v }))}
                    onSave={() => handleQuickEdit(f.key, quickEdits[f.key])}
                    saving={!!savingEdit[f.key]}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── RACE QUALITY PANEL ───────────────────────────────────────────────────────
/**
 * Data governance tool — shows completeness gaps, GPX conflicts, field provenance.
 * Principle: value + source + confidence per field. Admin resolves, never auto-override.
 */
function RaceQualityPanel({ db, eventId, editionId, race, checkpointCount, onResolved, externalLogVersion }) {
  const [cps,         setCps]         = useState(null);   // null = not loaded yet
  const [resolving,   setResolving]   = useState({});     // { fieldKey: true }
  const [expanded,    setExpanded]    = useState(false);
  const [dataLog,     setDataLog]     = useState(null);   // null = not loaded
  const [logLoading,  setLogLoading]  = useState(false);
  const [logVersion,  setLogVersion]  = useState(0);      // increment to force reload
  const [noteInputs,  setNoteInputs]  = useState({});     // { fieldKey: string }
  const [manualNote,  setManualNote]  = useState("");
  const [addingNote,  setAddingNote]  = useState(false);
  const [savingNote,  setSavingNote]  = useState(false);
  const [quickEdits,  setQuickEdits]  = useState({});   // { fieldKey: draftValue }
  const [savingEdit,  setSavingEdit]  = useState({});   // { fieldKey: true }

  // Load checkpoints for CP-level completeness checks
  // Load once on mount — cps cached, not re-fetched unless race changes
  useEffect(() => {
    if (!race?.id) return;
    if (cps !== null) return; // already loaded
    getCheckpointsAdmin(db, eventId, editionId, race.id)
      .then(setCps)
      .catch(() => setCps([]));
  }, [race?.id]);

  // Load dataLog on mount and whenever logVersion/externalLogVersion bumped
  // Note: NOT gated on `expanded` — load in background so panel is instant when opened
  // and always fresh after Drawer save or internal actions
  useEffect(() => {
    if (!race?.id) return;
    setLogLoading(true);
    getDataLog(db, eventId, editionId, race.id)
      .then(entries => { setDataLog(entries); setLogLoading(false); })
      .catch(() => { setDataLog([]); setLogLoading(false); });
  }, [race?.id, logVersion, externalLogVersion]);

  // ── Conflict detection ────────────────────────────────────────────────────
  const conflicts = [];
  if (race.gpxDistanceKm != null && race.distanceKm != null) {
    const delta = Math.abs(race.gpxDistanceKm - race.distanceKm);
    const pct   = delta / race.distanceKm;
    if (pct > 0.02) {  // >2% threshold
      conflicts.push({
        key:      "distanceKm",
        label:    "Distance",
        unit:     "km",
        manual:   race.distanceKm,
        gpx:      race.gpxDistanceKm,
        delta:    `${delta.toFixed(1)} km (${(pct * 100).toFixed(1)}%)`,
        resolved: race._fieldSources?.distanceKm?.source,
      });
    }
  }
  if (race.gpxElevationGain != null && race.elevationGain != null) {
    const delta = Math.abs(race.gpxElevationGain - race.elevationGain);
    const pct   = delta / race.elevationGain;
    if (pct > 0.05) {  // >5% threshold
      conflicts.push({
        key:      "elevationGain",
        label:    "Elevation Gain",
        unit:     "m",
        manual:   race.elevationGain,
        gpx:      race.gpxElevationGain,
        delta:    `${delta.toFixed(0)} m (${(pct * 100).toFixed(1)}%)`,
        resolved: race._fieldSources?.elevationGain?.source,
      });
    }
  }

  // ── Completeness checks — race level ─────────────────────────────────────
  const raceMissing = [];
  if (!race.startDate || !race.startTime)
    raceMissing.push({ key: "startDate", label: "Start date/time", impact: "cotHrsFromStart → null" });
  if (!race.totalCutoffHrs)
    raceMissing.push({ key: "totalCutoffHrs", label: "Cutoff hours", impact: "no cutoff safety margin",
      editType: "number", editOptions: { unit: "h", step: 0.5, min: 1, max: 100 } });
  if (!race.terrainType)
    raceMissing.push({ key: "terrainType", label: "Terrain type", impact: "RSI terrain multiplier missing",
      editType: "select", editOptions: { choices: ["technical","moderate","runnable"] } });
  if (!race.difficultyTier)
    raceMissing.push({ key: "difficultyTier", label: "Difficulty tier", impact: "no visual tier badge",
      editType: "select", editOptions: { choices: ["S","M","L","XL","XXL"] } });
  if (!race.qualifications?.length)
    raceMissing.push({ key: "qualifications", label: "Qualifications", impact: "no UTMB/ITRA display" });
  if (!race.mandatoryGear?.length)
    raceMissing.push({ key: "mandatoryGear", label: "Mandatory gear", impact: "checklist will be empty" });

  // ── Completeness checks — CP level (only after loaded) ───────────────────
  const cpMissing = [];
  if (cps !== null) {
    const total = cps.length;
    if (total === 0) {
      cpMissing.push({ key: "checkpoints", label: "No checkpoints", impact: "per-CP engine features disabled" });
    } else {
      const officialCutoffCps = cps.filter(cp => cp.hasOfficialCutoff === true);
      const missingCutoff = officialCutoffCps.filter(cp => !cp.cutoffArrivalDatetime && cp.order !== 0).length;
      const missingKm     = cps.filter(cp => cp.distanceFromStartKm == null).length;
      const missingCoords = cps.filter(cp => cp.lat == null).length;
      if (missingCutoff > 0)
        cpMissing.push({ key: "cp_cutoff",  label: `${missingCutoff}/${officialCutoffCps.length} official cutoff CPs missing datetime`, impact: "per-CP cutoff status = null" });
      if (missingKm > 0)
        cpMissing.push({ key: "cp_km",      label: `${missingKm}/${total} CPs missing km mark`, impact: "fueling split incorrect" });
      if (missingCoords > 0)
        cpMissing.push({ key: "cp_coords",  label: `${missingCoords}/${total} CPs missing coordinates`, impact: "no map pin display" });
    }
  }

  // ── Score ─────────────────────────────────────────────────────────────────
  const totalIssues    = conflicts.length + raceMissing.length + (cps !== null ? cpMissing.length : 0);
  const unresolvedConf = conflicts.filter(c => !c.resolved).length;
  const scoreColor     = totalIssues === 0 ? T.glacier
                       : unresolvedConf > 0 ? T.blood
                       : raceMissing.length > 2 ? T.summit
                       : T.trail;

  // ── Resolve handler ───────────────────────────────────────────────────────
  async function handleResolve(conflict, chosenSource) {
    const value = chosenSource === "gpx" ? conflict.gpx : conflict.manual;
    const note  = noteInputs[conflict.key] || "";
    setResolving(r => ({ ...r, [conflict.key]: true }));
    try {
      await resolveFieldConflict(db, eventId, editionId, race.id, conflict.key, value, chosenSource, note);
      setLogVersion(v => v + 1); // reload log
      onResolved?.();
    } catch (e) {
      console.error("resolveFieldConflict failed", e);
    } finally {
      setResolving(r => ({ ...r, [conflict.key]: false }));
    }
  }

  // ── Manual note handler ───────────────────────────────────────────────────
  async function handleSaveNote() {
    if (!manualNote.trim()) return;
    setSavingNote(true);
    try {
      await appendDataLog(db, eventId, editionId, race.id, {
        action: "note_added",
        note:   manualNote.trim(),
        displayName: race?.name ?? race?.id ?? raceId,
      });
      setManualNote("");
      setAddingNote(false);
      setLogVersion(v => v + 1); // reload log
    } catch (e) {
      console.error("appendDataLog failed", e);
    } finally {
      setSavingNote(false);
    }
  }

  // ── Quick edit handler ───────────────────────────────────────────────────
  async function handleQuickEdit(field, value) {
    setSavingEdit(s => ({ ...s, [field]: true }));
    try {
      // Write field + provenance + log in one coordinated set of writes
      await resolveFieldConflict(
        db, eventId, editionId, race.id,
        field, value, "manual",
        quickEdits[`${field}_note`] || ""
      );
      setQuickEdits(q => {
        const next = { ...q };
        delete next[field];
        delete next[`${field}_note`];
        return next;
      });
      setLogVersion(v => v + 1); // reload log
      onResolved?.();
    } catch (e) {
      console.error("quickEdit failed", e);
    } finally {
      setSavingEdit(s => ({ ...s, [field]: false }));
    }
  }

  // ── Source badge ──────────────────────────────────────────────────────────
  function SourceBadge({ source }) {
    if (!source) return null;
    const colors = {
      manual:    { bg: T.skyBg,     border: T.skyBorder,     text: T.sky },
      gpx:       { bg: T.glacierBg, border: T.glacierBorder, text: T.glacier },
      ai_parsed: { bg: T.purpleBg,  border: T.purpleBorder,  text: T.purple },
    };
    const c = colors[source] || colors.manual;
    return (
      <span style={{
        display: "inline-flex", alignItems: "center",
        padding: "1px 6px", borderRadius: 3,
        background: c.bg, border: `1px solid ${c.border}`, color: c.text,
        fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
        letterSpacing: "0.08em", textTransform: "uppercase",
      }}>{source}</span>
    );
  }

  // ── Collapse trigger ──────────────────────────────────────────────────────
  const summaryLabel = totalIssues === 0
    ? "✓ Data complete"
    : `${totalIssues} issue${totalIssues > 1 ? "s" : ""}${unresolvedConf > 0 ? ` · ${unresolvedConf} conflict${unresolvedConf > 1 ? "s" : ""}` : ""}`;

  return (
    <div style={{
      border: `1px solid ${scoreColor}33`,
      borderRadius: 9, marginBottom: 8,
      background: `${scoreColor}07`,
      overflow: "hidden",
    }}>
      {/* Header — always visible */}
      <button
        onClick={() => setExpanded(e => !e)}
        style={{
          width: "100%", background: "none", border: "none",
          padding: "10px 14px",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          cursor: "pointer", gap: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{
            display: "inline-flex", alignItems: "center", justifyContent: "center",
            width: 16, height: 16, borderRadius: "50%",
            background: scoreColor, flexShrink: 0,
          }}>
            <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#0A0E12" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              {totalIssues === 0
                ? <><polyline points="20 6 9 17 4 12"/></>
                : <><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>
              }
            </svg>
          </span>
          <span style={{
            fontFamily: T.fontMono, fontSize: 11, fontWeight: 600,
            color: scoreColor, letterSpacing: "0.04em",
          }}>{summaryLabel}</span>
          {race._fieldSources && (
            <span style={{ fontFamily: T.fontMono, fontSize: 9, color: T.inkFaint }}>
              · {Object.keys(race._fieldSources).length} field{Object.keys(race._fieldSources).length !== 1 ? "s" : ""} tracked
            </span>
          )}
        </div>
        <svg
          width="12" height="12" viewBox="0 0 24 24" fill="none"
          stroke={T.inkSubtle} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          style={{ transform: expanded ? "rotate(180deg)" : "none", transition: "transform 0.15s", flexShrink: 0 }}
        >
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      {/* Expanded body */}
      {expanded && (
        <div style={{ padding: "0 14px 14px", borderTop: `1px solid ${scoreColor}22` }}>

          {/* ── Conflicts ── */}
          {conflicts.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div style={{
                fontFamily: T.fontMono, fontSize: 9, fontWeight: 700,
                letterSpacing: "0.16em", textTransform: "uppercase",
                color: T.inkSubtle, marginBottom: 8,
              }}>Source Conflicts</div>
              {conflicts.map(c => (
                <div key={c.key} style={{
                  background: T.surfaceInset, border: `1px solid ${c.resolved ? T.border : T.bloodBorder}`,
                  borderRadius: 7, padding: "10px 12px", marginBottom: 6,
                }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <span style={{ fontFamily: T.fontBody, fontSize: 12, fontWeight: 600, color: T.ink }}>{c.label}</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontFamily: T.fontMono, fontSize: 10, color: T.inkSubtle }}>Δ {c.delta}</span>
                      {c.resolved && <SourceBadge source={c.resolved} />}
                    </div>
                  </div>
                  {/* Value comparison */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 8 }}>
                    {[
                      { label: "Manual", value: c.manual, src: "manual", color: T.sky },
                      { label: "GPX",    value: c.gpx,    src: "gpx",    color: T.glacier },
                    ].map(opt => {
                      const isCanonical = c.resolved === opt.src;
                      return (
                        <div key={opt.src} style={{
                          background: isCanonical ? `${opt.color}15` : T.surface,
                          border: `1px solid ${isCanonical ? opt.color + "44" : T.border}`,
                          borderRadius: 6, padding: "8px 10px",
                        }}>
                          <div style={{ fontFamily: T.fontMono, fontSize: 9, color: isCanonical ? opt.color : T.inkSubtle, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 3 }}>
                            {opt.label}{isCanonical ? " ✓ canonical" : ""}
                          </div>
                          <div style={{ fontFamily: T.fontDisplay, fontSize: 18, fontWeight: 700, color: isCanonical ? opt.color : T.inkMuted, letterSpacing: "-0.01em" }}>
                            {opt.value}<span style={{ fontSize: 11, fontFamily: T.fontMono, marginLeft: 3 }}>{c.unit}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {/* Note input */}
                  <input
                    value={noteInputs[c.key] || ""}
                    onChange={e => setNoteInputs(n => ({ ...n, [c.key]: e.target.value }))}
                    placeholder="Note (optional) — e.g. official website, pre-race announcement"
                    style={{
                      width: "100%", boxSizing: "border-box",
                      background: T.surfaceInset, border: `1px solid ${T.border}`,
                      borderRadius: 5, color: T.inkMuted,
                      fontFamily: T.fontBody, fontSize: 11,
                      padding: "6px 10px", marginBottom: 6, outline: "none",
                    }}
                    onFocus={e => e.target.style.borderColor = T.borderStrong}
                    onBlur={e  => e.target.style.borderColor = T.border}
                  />
                  {/* Resolve buttons — always available (can re-resolve) */}
                  {!c.resolved ? (
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        disabled={resolving[c.key]}
                        onClick={() => handleResolve(c, "manual")}
                        style={{
                          flex: 1, padding: "6px 10px", borderRadius: 5, cursor: "pointer",
                          background: T.skyBg, border: `1px solid ${T.skyBorder}`,
                          color: T.sky, fontFamily: T.fontBody, fontSize: 11, fontWeight: 600,
                          opacity: resolving[c.key] ? 0.5 : 1,
                        }}
                      >Keep Manual ({c.manual} {c.unit})</button>
                      <button
                        disabled={resolving[c.key]}
                        onClick={() => handleResolve(c, "gpx")}
                        style={{
                          flex: 1, padding: "6px 10px", borderRadius: 5, cursor: "pointer",
                          background: T.glacierBg, border: `1px solid ${T.glacierBorder}`,
                          color: T.glacier, fontFamily: T.fontBody, fontSize: 11, fontWeight: 600,
                          opacity: resolving[c.key] ? 0.5 : 1,
                        }}
                      >Use GPX ({c.gpx} {c.unit})</button>
                    </div>
                  ) : (
                    <button
                      disabled={resolving[c.key]}
                      onClick={() => handleResolve(c, c.resolved === "gpx" ? "manual" : "gpx")}
                      style={{
                        padding: "4px 10px", borderRadius: 5, cursor: "pointer",
                        background: "none", border: `1px solid ${T.border}`,
                        color: T.inkMuted, fontFamily: T.fontMono, fontSize: 10,
                        opacity: resolving[c.key] ? 0.5 : 1,
                      }}
                    >
                      Switch to {c.resolved === "gpx" ? `manual (${c.manual} ${c.unit})` : `GPX (${c.gpx} ${c.unit})`}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* ── Race-level missing ── */}
          {raceMissing.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div style={{
                fontFamily: T.fontMono, fontSize: 9, fontWeight: 700,
                letterSpacing: "0.16em", textTransform: "uppercase",
                color: T.inkSubtle, marginBottom: 8,
              }}>Race Fields Missing</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {raceMissing.map(m => {
                  const isEditing = m.key in quickEdits;
                  return (
                    <div key={m.key} style={{
                      background: T.surfaceInset, border: `1px solid ${isEditing ? T.summitBorder : T.border}`,
                      borderRadius: 6, overflow: "hidden",
                    }}>
                      <div style={{
                        display: "flex", alignItems: "flex-start", justifyContent: "space-between",
                        gap: 8, padding: "7px 10px",
                      }}>
                        <div>
                          <span style={{ fontFamily: T.fontBody, fontSize: 12, color: T.inkMuted, fontWeight: 500 }}>{m.label}</span>
                          <span style={{ fontFamily: T.fontMono, fontSize: 10, color: T.inkFaint, marginLeft: 8 }}>→ {m.impact}</span>
                        </div>
                        <div style={{ display: "flex", gap: 5, alignItems: "center", flexShrink: 0 }}>
                          <span style={{
                            fontFamily: T.fontMono, fontSize: 9, color: T.summit,
                            background: T.summitBg, border: `1px solid ${T.summitBorder}`,
                            borderRadius: 3, padding: "2px 6px",
                          }}>missing</span>
                          {m.editType && (
                            <button
                              onClick={() => setQuickEdits(q => isEditing
                                ? (({ [m.key]: _, [`${m.key}_note`]: __, ...rest }) => rest)(q)
                                : { ...q, [m.key]: "" }
                              )}
                              style={{
                                background: isEditing ? T.summitBg : "none",
                                border: `1px solid ${isEditing ? T.summitBorder : T.border}`,
                                borderRadius: 4, padding: "2px 7px",
                                color: isEditing ? T.summit : T.inkMuted,
                                cursor: "pointer", fontFamily: T.fontMono, fontSize: 9,
                              }}
                            >{isEditing ? "Cancel" : "Fix"}</button>
                          )}
                        </div>
                      </div>
                      {isEditing && m.editType && (
                        <div style={{ padding: "0 10px 10px", borderTop: `1px solid ${T.summitBorder}22` }}>
                          <QuickEditInput
                            field={m.key} editType={m.editType} editOptions={m.editOptions}
                            value={quickEdits[m.key]}
                            noteValue={quickEdits[`${m.key}_note`] || ""}
                            onValue={v => setQuickEdits(q => ({ ...q, [m.key]: v }))}
                            onNote={v => setQuickEdits(q => ({ ...q, [`${m.key}_note`]: v }))}
                            onSave={() => handleQuickEdit(m.key, quickEdits[m.key])}
                            saving={!!savingEdit[m.key]}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Quick edit: numeric fields even when not missing ── */}
          <QuickEditSection
            race={race} quickEdits={quickEdits} setQuickEdits={setQuickEdits}
            savingEdit={savingEdit} handleQuickEdit={handleQuickEdit}
          />

          {/* ── CP-level missing ── */}
          <GpxAuditPanel race={race} cps={cps || []} />
          <CheckpointAuditTable race={race} cps={cps || []} />

          {cps === null ? (
            <div style={{ marginTop: 10, fontFamily: T.fontMono, fontSize: 10, color: T.inkFaint }}>Loading checkpoint data…</div>
          ) : cpMissing.length > 0 ? (
            <div style={{ marginTop: 12 }}>
              <div style={{
                fontFamily: T.fontMono, fontSize: 9, fontWeight: 700,
                letterSpacing: "0.16em", textTransform: "uppercase",
                color: T.inkSubtle, marginBottom: 8,
              }}>Checkpoint Issues</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {cpMissing.map(m => (
                  <div key={m.key} style={{
                    display: "flex", alignItems: "flex-start", justifyContent: "space-between",
                    gap: 8, padding: "7px 10px",
                    background: T.surfaceInset, border: `1px solid ${T.border}`,
                    borderRadius: 6,
                  }}>
                    <div>
                      <span style={{ fontFamily: T.fontBody, fontSize: 12, color: T.inkMuted, fontWeight: 500 }}>{m.label}</span>
                      <span style={{ fontFamily: T.fontMono, fontSize: 10, color: T.inkFaint, marginLeft: 8 }}>→ {m.impact}</span>
                    </div>
                    <span style={{
                      flexShrink: 0,
                      fontFamily: T.fontMono, fontSize: 9, color: T.trail,
                      background: T.trailBg, border: `1px solid ${T.trailBorder}`,
                      borderRadius: 3, padding: "2px 6px",
                    }}>incomplete</span>
                  </div>
                ))}
              </div>
            </div>
          ) : cps.length > 0 ? (
            <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontFamily: T.fontMono, fontSize: 10, color: T.glacier }}>✓ {cps.length} checkpoints complete</span>
            </div>
          ) : null}

          {/* ── Field provenance ── */}
          {race._fieldSources && Object.keys(race._fieldSources).length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div style={{
                fontFamily: T.fontMono, fontSize: 9, fontWeight: 700,
                letterSpacing: "0.16em", textTransform: "uppercase",
                color: T.inkSubtle, marginBottom: 8,
              }}>Field Provenance</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {Object.entries(race._fieldSources).map(([field, meta]) => (
                  <div key={field} style={{
                    display: "flex", alignItems: "center", gap: 5,
                    padding: "4px 8px",
                    background: T.surfaceInset, border: `1px solid ${T.border}`,
                    borderRadius: 5,
                  }}>
                    <span style={{ fontFamily: T.fontMono, fontSize: 10, color: T.inkMuted }}>{field}</span>
                    <SourceBadge source={meta.source} />
                    {meta.resolvedAt && (
                      <span style={{ fontFamily: T.fontMono, fontSize: 9, color: T.inkFaint }}>
                        {meta.resolvedAt.slice(0, 10)}
                      </span>
                    )}
                    {meta.note && (
                      <span style={{ fontFamily: T.fontBody, fontSize: 10, color: T.inkFaint, fontStyle: "italic" }}>
                        "{meta.note}"
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Data Log ── */}
          <div style={{ marginTop: 14, borderTop: `1px solid ${T.border}`, paddingTop: 12 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <div style={{
                fontFamily: T.fontMono, fontSize: 9, fontWeight: 700,
                letterSpacing: "0.16em", textTransform: "uppercase", color: T.inkSubtle,
              }}>
                Data Log{dataLog ? ` · ${dataLog.length} entries` : ""}
              </div>
              <button
                onClick={() => setAddingNote(v => !v)}
                style={{
                  background: "none", border: `1px solid ${T.border}`,
                  borderRadius: 4, padding: "3px 8px",
                  color: T.inkMuted, cursor: "pointer",
                  fontFamily: T.fontMono, fontSize: 9,
                }}
              >+ Note</button>
            </div>

            {/* Manual note input */}
            {addingNote && (
              <div style={{ marginBottom: 8, display: "flex", gap: 6 }}>
                <input
                  value={manualNote}
                  onChange={e => setManualNote(e.target.value)}
                  placeholder="Add a note to the audit trail…"
                  onKeyDown={e => { if (e.key === "Enter") handleSaveNote(); if (e.key === "Escape") { setAddingNote(false); setManualNote(""); } }}
                  autoFocus
                  style={{
                    flex: 1, background: T.surfaceInset, border: `1px solid ${T.borderStrong}`,
                    borderRadius: 5, color: T.ink,
                    fontFamily: T.fontBody, fontSize: 11,
                    padding: "6px 10px", outline: "none",
                  }}
                />
                <button
                  onClick={handleSaveNote}
                  disabled={savingNote || !manualNote.trim()}
                  style={{
                    padding: "6px 12px", borderRadius: 5, cursor: "pointer",
                    background: T.summitBg, border: `1px solid ${T.summitBorder}`,
                    color: T.summit, fontFamily: T.fontBody, fontSize: 11, fontWeight: 600,
                    opacity: (savingNote || !manualNote.trim()) ? 0.4 : 1,
                  }}
                >{savingNote ? "…" : "Save"}</button>
              </div>
            )}

            {/* Log entries */}
            {logLoading ? (
              <div style={{ fontFamily: T.fontMono, fontSize: 10, color: T.inkFaint }}>Loading log…</div>
            ) : dataLog && dataLog.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 3, maxHeight: 220, overflowY: "auto" }}>
                {dataLog.map(entry => {
                  const actionColors = {
                    field_resolved:     T.glacier,
                    fields_imported:    T.purple,
                    gpx_imported:       T.glacier,
                    field_updated:      T.sky,
                    phase_changed:      T.summit,
                    checkpoints_written:T.trail,
                    gear_updated:       T.trail,
                    note_added:         T.inkMuted,
                  };
                  const aColor = actionColors[entry.action] || T.inkMuted;
                  const actionLabel = entry.action?.replace(/_/g, " ");
                  return (
                    <div key={entry.id} style={{
                      display: "flex", alignItems: "flex-start", gap: 8,
                      padding: "6px 8px",
                      background: T.surfaceInset, border: `1px solid ${T.border}`,
                      borderRadius: 5,
                    }}>
                      {/* Timestamp — local time */}
                      <span style={{
                        fontFamily: T.fontMono, fontSize: 9, color: T.inkFaint,
                        flexShrink: 0, paddingTop: 1, minWidth: 80,
                      }}>
                        {entry.ts ? new Date(entry.ts).toLocaleDateString("en-CA") : "—"}
                        <span style={{ display: "block", fontSize: 8 }}>
                          {entry.ts ? new Date(entry.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                        </span>
                      </span>
                      {/* Action badge */}
                      <span style={{
                        flexShrink: 0,
                        fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
                        color: aColor, background: `${aColor}15`,
                        border: `1px solid ${aColor}33`,
                        borderRadius: 3, padding: "1px 5px",
                        textTransform: "uppercase", letterSpacing: "0.06em",
                        alignSelf: "flex-start",
                      }}>{actionLabel}</span>
                      {/* Detail */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        {entry.field && (
                          <span style={{ fontFamily: T.fontMono, fontSize: 10, color: T.inkMuted }}>
                            {entry.field}
                            {entry.from != null && <span style={{ color: T.inkFaint }}> {String(entry.from)} →</span>}
                            {entry.to   != null && <span style={{ color: T.ink }}> {String(entry.to)}</span>}
                            {entry.source && <> <SourceBadge source={entry.source} /></>}
                          </span>
                        )}
                        {entry.fields && (
                          <span style={{ fontFamily: T.fontMono, fontSize: 10, color: T.inkMuted }}>
                            {entry.fields.join(", ")}
                            {entry.source && <> <SourceBadge source={entry.source} /></>}
                          </span>
                        )}
                        {entry.note && (
                          <div style={{
                            fontFamily: T.fontBody, fontSize: 11, color: T.inkMuted,
                            fontStyle: "italic", marginTop: 2,
                          }}>
                            "{entry.note}"
                          </div>
                        )}
                      </div>
                      {/* By */}
                      <span style={{ fontFamily: T.fontMono, fontSize: 9, color: T.inkFaint, flexShrink: 0 }}>
                        {entry.by}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : dataLog && dataLog.length === 0 ? (
              <div style={{ fontFamily: T.fontBody, fontSize: 11, color: T.inkFaint }}>
                No log entries yet.
              </div>
            ) : null}
          </div>

          {/* ── All clear ── */}
          {totalIssues === 0 && (!race._fieldSources || Object.keys(race._fieldSources).length === 0) && (
            <div style={{ marginTop: 4, fontFamily: T.fontBody, fontSize: 12, color: T.inkMuted }}>
              No conflicts detected. Add GPX data to enable conflict detection.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RaceCard({ race, checkpointCount, onEdit, onDelete }) {
  const diffColor  = getDiffColor(race.difficultyTier);
  const phaseColor = getPhaseColor(race.dataPhase);

  return (
    <div
      style={{
        background: T.surface,
        border: `1px solid ${T.border}`,
        borderRadius: 10,
        marginBottom: 10,
        overflow: "hidden",
        position: "relative",
        boxShadow: "0 1px 0 rgba(255,255,255,0.02), 0 8px 24px rgba(0,0,0,0.25)",
        transition: "border-color 0.15s",
      }}
      onMouseEnter={e => (e.currentTarget.style.borderColor = T.borderStrong)}
      onMouseLeave={e => (e.currentTarget.style.borderColor = T.border)}
    >
      {/* Difficulty stripe */}
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 3, background: diffColor }} />

      <div style={{ padding: "16px 20px 14px 22px" }}>
        {/* Top row */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12, gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
              {/* Diff badge */}
              {race.difficultyTier && (
                <span style={{
                  display: "inline-flex", alignItems: "center", justifyContent: "center",
                  width: 24, height: 24, borderRadius: 4,
                  background: diffColor, color: "#0A0E12",
                  fontFamily: T.fontDisplay, fontWeight: 800, fontSize: 12,
                  letterSpacing: "0.02em",
                }}>{race.difficultyTier}</span>
              )}
              <div style={{
                fontFamily: T.fontDisplay, fontSize: 20, fontWeight: 700,
                color: T.ink, letterSpacing: "-0.01em", lineHeight: 1.1,
              }}>{race.name}</div>
            </div>
            <div style={{ fontFamily: T.fontMono, fontSize: 11, color: T.inkSubtle, letterSpacing: "0.04em" }}>
              {race.id}
            </div>
          </div>
          <div style={{ display: "flex", gap: 4, flexShrink: 0, alignItems: "center" }}>
            <span style={{
              display: "inline-flex", alignItems: "center",
              padding: "2px 8px", borderRadius: 3, whiteSpace: "nowrap",
              background: `${phaseColor}1A`, border: `1px solid ${phaseColor}22`,
              color: phaseColor,
              fontFamily: T.fontBody, fontSize: 10, fontWeight: 600,
              letterSpacing: "0.06em", textTransform: "uppercase",
            }}>{race.dataPhase?.replace("_", " ")}</span>
            <button
              onClick={onEdit}
              style={{
                background: T.surfaceInset, border: `1px solid ${T.border}`,
                borderRadius: 5, padding: "4px 8px",
                color: T.inkMuted, cursor: "pointer",
                display: "flex", alignItems: "center", gap: 4,
                fontFamily: T.fontBody, fontSize: 11, fontWeight: 600,
              }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4l10-10-4-4L4 16v4z"/><path d="M14 6l4 4"/></svg>
              Edit
            </button>
          </div>
        </div>

        {/* Stats grid */}
        <div style={{
          display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1,
          background: T.border, borderRadius: 8, overflow: "hidden",
          border: `1px solid ${T.border}`, marginBottom: 10,
        }}>
          {[
            { label: "Distance",  value: race.distanceKm,                    unit: "km" },
            { label: "Elev",      value: `↑${(race.elevationGain || 0).toLocaleString("en-US")}`, unit: "m", color: T.summit },
            { label: "Cutoff",    value: (() => { const h = Math.floor(race.totalCutoffHrs || 0); const m = Math.round(((race.totalCutoffHrs || 0) % 1) * 60); return m > 0 ? `${h}h ${m}m` : `${h}h`; })(), unit: "", color: T.trail },
          ].map(s => (
            <div key={s.label} style={{ background: T.surface, padding: "8px 12px" }}>
              <div style={{
                fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
                letterSpacing: "0.14em", textTransform: "uppercase",
                color: T.inkSubtle,
              }}>{s.label}</div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 3, marginTop: 2 }}>
                <span style={{
                  fontFamily: T.fontDisplay, fontSize: 18, fontWeight: 700,
                  color: s.color || T.ink, letterSpacing: "-0.01em",
                }}>{s.value}</span>
                {s.unit && <span style={{ fontFamily: T.fontMono, fontSize: 11, color: T.inkMuted }}>{s.unit}</span>}
              </div>
            </div>
          ))}
        </div>

        {/* Elevation profile — real GPX data if available, else synthetic */}
        {(race.distanceKm || race.elevationGain) && (
          <div style={{
            background: T.surfaceInset, borderRadius: 8,
            padding: "10px 14px 6px", border: `1px solid ${T.border}`,
            marginBottom: 12,
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
              <Kicker>Elevation profile</Kicker>
              <span style={{ fontFamily: T.fontMono, fontSize: 10, color: T.inkSubtle }}>
                {race.elevationProfile && race.elevationProfile.length > 1
                  ? `${Math.min(...race.elevationProfile)}–${Math.max(...race.elevationProfile)} m`
                  : `↑${(race.elevationGain || 0).toLocaleString("en-US")} m`
                }
                {(checkpointCount != null || race.checkpointCount) ? ` · ${checkpointCount ?? race.checkpointCount ?? 0} CPs` : ""}
              </span>
            </div>
            <ElevSparkline
              profile={race.elevationProfile}
              distanceKm={race.distanceKm}
              elevationGain={race.elevationGain}
              color={diffColor}
            />
          </div>
        )}

        {/* Bottom pills */}
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
          {race.startDate && (
            <span style={{
              display: "inline-flex", alignItems: "center", gap: 5,
              fontFamily: T.fontMono, fontSize: 11, color: T.inkMuted,
              padding: "3px 8px", borderRadius: 4,
              background: T.surfaceInset, border: `1px solid ${T.border}`,
            }}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={T.inkSubtle} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
              {race.startDate} · {race.startTime}
            </span>
          )}
          {race.terrainType && <Pill>{race.terrainType}</Pill>}
          {race.raceCategory && <Pill outlined>{race.raceCategory}</Pill>}
          {race.isMultiDay && <Pill color={T.trail}>multi-day</Pill>}

          {/* Qualifications */}
          {(race.qualifications || []).map((q, i) => {
            const qColor = getQualColor(q.body);
            const icons = { utmb:"◆", itra:"▲", vts:"●", urs:"●", aim:"●" };
            const label = q.body === "utmb" && q.value ? `${q.value} stones` : (q.body.toUpperCase() + (q.value ? ` ${q.value}` : ""));
            return (
              <Pill key={i} color={qColor}>
                {icons[q.body] || "●"} {label}
              </Pill>
            );
          })}

          <div style={{ flex: 1 }} />
        </div>

        {/* Footer: meta + delete */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: T.fontMono, fontSize: 10, color: T.inkFaint }}>
            {(checkpointCount != null || race.checkpointCount) && (
              <span style={{ color: T.inkMuted }}>{checkpointCount ?? race.checkpointCount} CPs</span>
            )}
            {(race.mandatoryGear || []).length > 0 && (
              <span style={{ color: T.inkMuted }}>
                {race.mandatoryGear.length}M
                {(race.recommendedGear || []).length > 0 && <> · {race.recommendedGear.length}R</>}
                {" gear"}
              </span>
            )}
            {race.gpxDistanceKm && (
              <span style={{ color: T.glacier }}>
                ✓ GPX {race.gpxDistanceKm}km · {race.elevationGain ?? race.gpxElevationGain}m D+
              </span>
            )}
          </div>
          <button
            onClick={onDelete}
            title="Delete race"
            style={{
              background: "transparent", border: "none",
              padding: "4px 6px", borderRadius: 4,
              color: T.inkFaint, cursor: "pointer",
              display: "flex", alignItems: "center",
              transition: "color 0.12s",
            }}
            onMouseEnter={e => { e.currentTarget.style.color = T.blood; }}
            onMouseLeave={e => { e.currentTarget.style.color = T.inkFaint; }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13a2 2 0 002 2h6a2 2 0 002-2l1-13"/></svg>
          </button>
        </div>
      </div>
    </div>
  );
}
