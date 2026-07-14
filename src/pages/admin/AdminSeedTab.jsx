/**
 * AdminSeedTab — PR 5 rebuild (Topo Atlas design reference)
 * Layout: stat tiles hàng ngang + 2-col cards (seed | migration) + health footer
 * Logic: preserved from v2 (runSeedV3, dryRunRaceMigration, runRaceMigration)
 */

import React, { useState } from "react";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { runSeedV3, getSeedSummary } from "../../lib/engines/seedRaces";
import { runRaceMigration, dryRunRaceMigration } from "../../../scripts/migrateRaceSchema";
import {
  getCheckpoints,
  getEditions,
  getRaceEvents,
  getRaces,
  listGearItemsAdmin,
  seedGearItemsAdmin,
} from "../../lib/db/adminDb";
import * as gearItemRegistryModule from "../../lib/engines/gearItemRegistry";

// ─── TOPO ATLAS TOKENS ────────────────────────────────────────────────────────
const T = {
  bg:           "#0A0E12",
  surface:      "#11171E",
  surfaceAlt:   "#161D26",
  surfaceInset: "#0D1217",
  border:       "#1E2731",
  ink:          "#EAEFE9",
  inkMuted:     "#9FAEA7",
  inkSubtle:    "#5C6E73",
  inkFaint:     "#3C4853",
  summit:       "#F4B860",
  summitBg:     "rgba(244,184,96,0.10)",
  summitBorder: "rgba(244,184,96,0.30)",
  glacier:      "#4FB3A9",
  glacierBg:    "rgba(79,179,169,0.10)",
  glacierBorder:"rgba(79,179,169,0.30)",
  trail:        "#E27D60",
  trailBg:      "rgba(226,125,96,0.10)",
  trailBorder:  "rgba(226,125,96,0.30)",
  blood:        "#C25450",
  bloodBg:      "rgba(194,84,80,0.12)",
  bloodBorder:  "rgba(194,84,80,0.30)",
  purple:       "#A78BC9",
  sky:          "#7FA2C8",
  fontDisplay:  "'Space Grotesk', 'IBM Plex Sans', sans-serif",
  fontBody:     "'IBM Plex Sans', system-ui, sans-serif",
  fontMono:     "var(--z-font-body)",
};

// ─── SHARED BUTTON ────────────────────────────────────────────────────────────
function Btn({ children, onClick, variant = "ghost", disabled, icon }) {
  const styles = {
    ghost:   { bg: "transparent",  color: T.inkMuted, border: `1px solid ${T.border}` },
    primary: { bg: T.trail,        color: "#0A0E12",  border: "1px solid transparent" },
    summit:  { bg: T.summit,       color: "#0A0E12",  border: "1px solid transparent" },
    danger:  { bg: T.bloodBg,      color: T.blood,    border: `1px solid ${T.bloodBorder}` },
  };
  const s = styles[variant] || styles.ghost;
  return (
    <button onClick={onClick} disabled={disabled} style={{
      display: "inline-flex", alignItems: "center", gap: "var(--z-space-15)",
      background: s.bg, color: s.color, border: s.border,
      borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-2) var(--z-space-3)",
      fontFamily: T.fontBody, fontSize: 12, fontWeight: 600,
      cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1,
      transition: "filter 0.12s", whiteSpace: "nowrap",
      maxWidth: "100%",
    }}
    onMouseEnter={e => !disabled && (e.currentTarget.style.filter = "brightness(1.1)")}
    onMouseLeave={e => (e.currentTarget.style.filter = "brightness(1)")}
    >{icon && icon}{children}</button>
  );
}

// ─── STATUS DOT ───────────────────────────────────────────────────────────────
function StatusDot({ color }) {
  return (
    <span style={{
      display: "inline-block", width: 8, height: 8, borderRadius: "50%",
      background: color, boxShadow: `0 0 6px ${color}88`,
      flexShrink: 0,
    }}/>
  );
}

// ─── DB ICON ──────────────────────────────────────────────────────────────────
function DbIcon({ color, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="12" cy="5" rx="9" ry="3"/>
      <path d="M3 5v6c0 1.7 4 3 9 3s9-1.3 9-3V5"/>
      <path d="M3 11v6c0 1.7 4 3 9 3s9-1.3 9-3v-6"/>
    </svg>
  );
}

function ArrowUpIcon({ color, size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 19V5M5 12l7-7 7 7"/>
    </svg>
  );
}

function cleanForJson(value) {
  return JSON.parse(JSON.stringify(value, (_key, v) => {
    if (v && typeof v.toDate === "function") return v.toDate().toISOString();
    if (v && typeof v === "object" && "seconds" in v && "nanoseconds" in v) {
      return new Date(v.seconds * 1000 + Math.floor(v.nanoseconds / 1000000)).toISOString();
    }
    return v;
  }));
}

function downloadJson(filename, payload) {
  const blob = new Blob([JSON.stringify(cleanForJson(payload), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function exportEnvelope(type, collections) {
  return {
    meta: {
      type,
      exportedAt: new Date().toISOString(),
      app: "zenx-ultra",
      schema: "admin-data-export-v1",
    },
    collections,
  };
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
export default function AdminSeedTab({ db, can = () => false }) {
  const [seedLog, setSeedLog]       = useState([]);
  const [migLog,  setMigLog]        = useState([]);
  const [running, setRunning]       = useState(null);
  const [seedResult, setSeedResult] = useState(null);
  const [migResult,  setMigResult]  = useState(null);
  const [gearLog,  setGearLog]      = useState([]);
  const [gearResult, setGearResult] = useState(null);
  const [exportLog, setExportLog] = useState([]);
  const [nedLog,    setNedLog]    = useState([]);
  const [nedResult, setNedResult] = useState(null);

  const summary = getSeedSummary();
  const canWrite = can("seed", "write");

  async function buildRaceRegistryExport() {
    const events = await getRaceEvents(db);
    const enrichedEvents = await Promise.all(events.map(async event => {
      const editions = await getEditions(db, event.id);
      const enrichedEditions = await Promise.all(editions.map(async edition => {
        const races = await getRaces(db, event.id, edition.id);
        const enrichedRaces = await Promise.all(races.map(async race => ({
          ...race,
          checkpoints: await getCheckpoints(db, event.id, edition.id, race.id),
        })));
        return { ...edition, races: enrichedRaces };
      }));
      return { ...event, editions: enrichedEditions };
    }));
    return exportEnvelope("race-registry", { raceEvents: enrichedEvents });
  }

  async function buildGearRegistryExport() {
    const gearItems = await listGearItemsAdmin(db);
    return exportEnvelope("gear-registry", { gearItems });
  }

  async function buildAdminConfigExport() {
    const ids = ["system", "permissions", "dataLogConfig", "milestones", "dashboardWidgets", "importProfiles"];
    const snaps = await Promise.all(ids.map(id => getDoc(doc(db, "adminConfig", id))));
    const adminConfig = Object.fromEntries(snaps.map((snap, i) => [
      ids[i],
      snap.exists() ? { id: snap.id, ...snap.data() } : null,
    ]));
    return exportEnvelope("admin-config", { adminConfig });
  }

  function exportFilename(kind) {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    return `zenx-${kind}-${stamp}.json`;
  }

  async function handleExport(kind) {
    setRunning(`export-${kind}`);
    setExportLog([]);
    try {
      const payload = kind === "race-registry"
        ? await buildRaceRegistryExport()
        : kind === "gear-registry"
          ? await buildGearRegistryExport()
          : kind === "admin-config"
            ? await buildAdminConfigExport()
            : exportEnvelope("pre-migration-backup", {
                raceRegistry: (await buildRaceRegistryExport()).collections.raceEvents,
                gearRegistry: (await buildGearRegistryExport()).collections.gearItems,
                adminConfig: (await buildAdminConfigExport()).collections.adminConfig,
              });
      downloadJson(exportFilename(kind), payload);
      setExportLog([`Exported ${kind}`]);
    } catch (e) {
      setExportLog([`FATAL: ${e.message}`]);
    } finally {
      setRunning(null);
    }
  }

  async function handleSeed() {
    if (!canWrite) { alert("seed:write permission required."); return; }
    if (!window.confirm(`Run mock seed? This will WRITE ${summary.events} events, ${summary.editions} editions, ${summary.races} races to Firestore.\n\nExisting docs with same IDs will be overwritten (merge).`)) return;
    setRunning("seed"); setSeedLog([]); setSeedResult(null);
    try {
      const result = await runSeedV3(db, msg => setSeedLog(p => [...p, msg]));
      setSeedResult(result);
    } catch (e) {
      setSeedLog(p => [...p, `FATAL: ${e.message}`]);
    } finally { setRunning(null); }
  }

  async function handleSeedGear() {
    if (!canWrite) { alert("seed:write permission required."); return; }
    const registry = gearItemRegistryModule?.GEAR_ITEMS ?? gearItemRegistryModule?.default ?? {};
    const items = Object.values(registry);
    if (items.length === 0) { alert("gearItemRegistry is empty — nothing to seed."); return; }
    if (!window.confirm(`Seed ${items.length} gear items to Firestore?\n\nSafe to re-run with setDoc merge. Existing items with same ID will be merged.`)) return;
    setRunning("gear"); setGearLog([]); setGearResult(null);
    try {
      setGearLog(["Starting gear seed…"]);
      const results = await seedGearItemsAdmin(db, items);
      const ok = results.filter(r => r.ok).length;
      const fail = results.filter(r => !r.ok).length;
      results.forEach(r => {
        setGearLog(p => [...p, r.ok ? `✓ ${r.id}` : `✗ ${r.id}: ${r.error}`]);
      });
      setGearResult({ ok, fail, total: items.length });
    } catch (e) {
      setGearLog(p => [...p, `FATAL: ${e.message}`]);
    } finally { setRunning(null); }
  }

  async function handleDryRun() {
    setRunning("mig-dry"); setMigLog([]); setMigResult(null);
    try {
      const result = await dryRunRaceMigration(db, msg => setMigLog(p => [...p, msg]));
      setMigResult({ ...result, isDryRun: true });
    } catch (e) {
      setMigLog(p => [...p, `FATAL: ${e.message}`]);
    } finally { setRunning(null); }
  }

  async function handleSeedDryRun() {
    setRunning("seed-dry"); setSeedLog([]); setSeedResult(null);
    try {
      const result = await runSeedV3(db, msg => setSeedLog(p => [...p, msg]), { dryRun: true });
      setSeedResult({ ...result, isDryRun: true });
    } catch (e) {
      setSeedLog(p => [...p, `FATAL: ${e.message}`]);
    } finally { setRunning(null); }
  }

  async function handleMigration() {
    if (!canWrite) { alert("seed:write permission required."); return; }
    if (!window.confirm("Run migration? This will update users' race docs: distanceKey → eventId/editionId/raceId.\n\nDocs that can't be auto-resolved will be flagged for review.")) return;
    setRunning("mig"); setMigLog([]); setMigResult(null);
    try {
      const result = await runRaceMigration(db, msg => setMigLog(p => [...p, msg]));
      setMigResult(result);
    } catch (e) {
      setMigLog(p => [...p, `FATAL: ${e.message}`]);
    } finally { setRunning(null); }
  }

  async function handleMigrateNextEditionDate() {
    if (!canWrite) { alert("seed:write permission required."); return; }
    if (!window.confirm("Backfill nextEditionDate on all raceEvent docs?\n\nThis reads all editions and writes the nearest upcoming startDate to each event doc. Safe to re-run.")) return;
    setRunning("ned"); setNedLog([]); setNedResult(null);
    const today = new Date().toISOString().split("T")[0];
    const HIDDEN = ["completed", "cancelled"];
    let ok = 0, fail = 0;
    try {
      const events = await getRaceEvents(db);
      for (const ev of events) {
        try {
          const eds = await getEditions(db, ev.id);
          const upcoming = eds.filter(ed => {
            if (HIDDEN.includes(ed.status)) return false;
            const endDate = ed.eventEndDate ?? ed.eventStartDate ?? null;
            return endDate ? endDate >= today : true;
          });
          upcoming.sort((a, b) => (a.eventStartDate ?? "").localeCompare(b.eventStartDate ?? ""));
          const nextEditionDate = upcoming[0]?.eventStartDate ?? null;
          await updateDoc(doc(db, "raceEvents", ev.id), { nextEditionDate });
          setNedLog(p => [...p, `✓ ${ev.id} → ${nextEditionDate ?? "null"}`]);
          ok++;
        } catch (e) {
          setNedLog(p => [...p, `✗ ${ev.id}: ${e.message}`]);
          fail++;
        }
      }
      setNedResult({ ok, fail, total: events.length });
    } catch (e) {
      setNedLog(p => [...p, `FATAL: ${e.message}`]);
    } finally { setRunning(null); }
  }

  const STAT_TILES = [
    { label: "Continents", value: summary.continents, color: T.summit  },
    { label: "Countries",  value: summary.countries,  color: T.glacier },
    { label: "Series",     value: summary.series,     color: T.purple  },
    { label: "Events",     value: summary.events,     color: T.sky     },
    { label: "Editions",   value: summary.editions,   color: T.trail   },
    { label: "Races",      value: summary.races,      color: T.summit  },
  ];

  return (
    <div style={{ color: T.ink, fontFamily: T.fontBody, width: "100%", minWidth: 0, overflowX: "hidden" }}>

      {/* Header */}
      <div style={{ marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" }}>
        <div style={{
          fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
          letterSpacing: "0.20em", textTransform: "uppercase",
          color: T.inkFaint, marginBottom: "var(--z-space-2)",
        }}>Data Utilities</div>
        <div style={{
          fontFamily: T.fontDisplay, fontSize: 28, fontWeight: 700,
          color: T.ink, letterSpacing: "-0.015em", lineHeight: 1,
        }}>Mock Seed, Registry Tools &amp; Migration</div>
        <div style={{ fontFamily: T.fontBody, fontSize: 13, color: T.inkMuted, marginTop: "var(--z-space-2)", maxWidth: 720, lineHeight: 1.6 }}>
          Utilities for bootstrap/test data while real race data is still being collected. This is not the final production import workflow.
        </div>
      </div>

      {!canWrite && (
        <div style={{
          background: T.summitBg,
          border: `1px solid ${T.summitBorder}`,
          borderRadius: "var(--z-radius-md)",
          padding: "var(--z-space-25) var(--z-space-35)",
          marginBottom: "var(--z-space-4)",
          fontFamily: T.fontBody,
          fontSize: 12,
          color: T.summit,
        }}>
          Read-only: seed:write permission is required for seed, gear seed, and migration writes. Dry runs remain available.
        </div>
      )}

      {/* Stat tiles */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(104px, 1fr))",
        gap: "var(--z-space-2)",
        marginBottom: "calc(var(--z-space-4) + var(--z-space-1))",
      }}>
        {STAT_TILES.map(({ label, value, color }) => (
          <div key={label} style={{
            background: T.surface, border: `1px solid ${T.border}`,
            borderTop: `3px solid ${color}`, borderRadius: "var(--z-radius-md)", padding: "var(--z-space-3) var(--z-space-35)",
            minWidth: 0,
          }}>
            <div style={{
              fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
              letterSpacing: "0.16em", textTransform: "uppercase",
              color: T.inkSubtle, marginBottom: "var(--z-space-15)",
            }}>{label}</div>
            <div style={{
              fontFamily: T.fontDisplay, fontSize: 28, fontWeight: 700,
              color: T.ink, letterSpacing: "-0.01em", lineHeight: 1,
            }}>{value}</div>
          </div>
        ))}
      </div>

      {/* 4-col: Mock seed + Gear + Migration + Backup/export */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
        gap: "var(--z-space-4)",
        marginBottom: "var(--z-space-4)",
      }}>

        {/* Seed card */}
        <div style={{
          background: T.surface, border: `1px solid ${T.border}`,
          borderRadius: "var(--z-radius-lg)", padding: "calc(var(--z-space-4) + var(--z-space-1))",
          minWidth: 0,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-25)", marginBottom: "var(--z-space-35)" }}>
            <div style={{
              width: 36, height: 36, borderRadius: "var(--z-radius-md)",
              background: T.glacierBg, border: `1px solid ${T.glacierBorder}`,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}><DbIcon color={T.glacier} size={18} /></div>
            <div>
              <div style={{ fontFamily: T.fontDisplay, fontSize: 16, fontWeight: 700, color: T.ink }}>
                Mock Race Seed
              </div>
              <div style={{ fontFamily: T.fontBody, fontSize: 12, color: T.inkMuted, marginTop: "var(--z-space-05)" }}>
                Seeds simulated race registry data for development, QA, and empty-system demos.
              </div>
            </div>
          </div>

          <div style={{
            background: T.summitBg, border: `1px solid ${T.summitBorder}`,
            borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-25) var(--z-space-3)", marginBottom: "var(--z-space-35)",
            fontFamily: T.fontBody, fontSize: 12, color: T.summit, lineHeight: 1.5,
          }}>
            <strong style={{ color: T.ink }}>⚠ Heads up.</strong>{" "}
            This writes mock/test registry data. Existing docs with same IDs will be merged. Run a dry-run first if uncertain.
          </div>

          <div style={{ display: "flex", gap: "var(--z-space-2)", marginBottom: seedLog.length > 0 ? 14 : 0, flexWrap: "wrap" }}>
            <Btn variant="primary" onClick={handleSeed} disabled={!!running || !canWrite}
              icon={<DbIcon color="#0A0E12" size={13} />}>
              {running === "seed" ? "Running..." : "Run Mock Seed"}
            </Btn>
            <Btn variant="ghost" onClick={handleSeedDryRun} disabled={!!running}>
              {running === "seed-dry" ? "Analyzing..." : "Dry Run"}
            </Btn>
          </div>

          {seedLog.length > 0 && (
            <div style={{
              background: T.surfaceInset, border: `1px solid ${T.border}`,
              borderRadius: "var(--z-radius-md)", padding: "var(--z-space-3) var(--z-space-35)",
              fontFamily: T.fontMono, fontSize: 11, lineHeight: 1.7,
              maxHeight: 220, overflowY: "auto",
            }}>
              {seedLog.map((line, i) => (
                <div key={i} style={{
                  color: line.startsWith("✓") ? T.glacier
                       : line.startsWith("✗") || line.startsWith("FATAL") ? T.blood
                       : T.inkMuted,
                }}>{line}</div>
              ))}
              {(running === "seed" || running === "seed-dry") && (
                <div style={{ color: T.summit }}>▌</div>
              )}
            </div>
          )}

          {seedResult && (
            <div style={{ marginTop: "var(--z-space-25)", fontSize: 12, fontFamily: T.fontBody }}>
              {seedResult.success
                ? <span style={{ color: T.glacier }}>{seedResult.isDryRun ? "Dry run complete" : "Seed complete"}: {seedResult.counts?.events} events - {seedResult.counts?.editions} editions - {seedResult.counts?.races} races</span>
                : <span style={{ color: T.summit }}>⚠ Completed with {seedResult.counts?.errors} errors</span>
              }
            </div>
          )}
        </div>

        {/* Gear Registry Seed card */}
        <div style={{
          background: T.surface, border: `1px solid ${T.border}`,
          borderRadius: "var(--z-radius-lg)", padding: "calc(var(--z-space-4) + var(--z-space-1))",
          minWidth: 0,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-25)", marginBottom: "var(--z-space-35)" }}>
            <div style={{
              width: 36, height: 36, borderRadius: "var(--z-radius-md)",
              background: T.summitBg, border: `1px solid ${T.summitBorder}`,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.summit} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3"/>
                <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: T.fontDisplay, fontSize: 16, fontWeight: 700, color: T.ink }}>
                Gear Registry Seed
              </div>
              <div style={{ fontFamily: T.fontBody, fontSize: 12, color: T.inkMuted, marginTop: "var(--z-space-05)" }}>
                Seeds canonical gear definitions from gearItemRegistry.js into Firestore.
              </div>
            </div>
          </div>

          <div style={{
            background: T.glacierBg, border: `1px solid ${T.glacierBorder}`,
            borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-25) var(--z-space-3)", marginBottom: "var(--z-space-35)",
            fontFamily: T.fontBody, fontSize: 12, color: T.glacier, lineHeight: 1.5,
          }}>
            Safe to re-run with <code style={{ fontFamily: T.fontMono, fontSize: 11 }}>setDoc merge</code>.
            {" "}Does not touch race data.
          </div>

          <div style={{ display: "flex", gap: "var(--z-space-2)", marginBottom: gearLog.length > 0 ? 14 : 0, flexWrap: "wrap" }}>
            <Btn variant="summit" onClick={handleSeedGear} disabled={!!running || !canWrite}
              icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0A0E12" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>}>
              {running === "gear" ? "Seeding…" : "Seed Gear Items"}
            </Btn>
          </div>

          {gearLog.length > 0 && (
            <div style={{
              background: T.surfaceInset, border: `1px solid ${T.border}`,
              borderRadius: "var(--z-radius-md)", padding: "var(--z-space-3) var(--z-space-35)",
              fontFamily: T.fontMono, fontSize: 11, lineHeight: 1.7,
              maxHeight: 200, overflowY: "auto",
            }}>
              {gearLog.map((line, i) => (
                <div key={i} style={{
                  color: line.startsWith("✓") ? T.glacier
                       : line.startsWith("✗") || line.startsWith("FATAL") ? T.blood
                       : T.inkMuted,
                }}>{line}</div>
              ))}
              {running === "gear" && <div style={{ color: T.summit }}>▌</div>}
            </div>
          )}

          {gearResult && (
            <div style={{ marginTop: "var(--z-space-25)", fontSize: 12, fontFamily: T.fontBody }}>
              {gearResult.fail === 0
                ? <span style={{ color: T.glacier }}>✓ {gearResult.ok}/{gearResult.total} items seeded</span>
                : <span style={{ color: T.summit }}>⚠ {gearResult.ok} ok · {gearResult.fail} failed</span>
              }
            </div>
          )}
        </div>

        {/* Migration card */}
        <div style={{
          background: T.surface, border: `1px solid ${T.border}`,
          borderRadius: "var(--z-radius-lg)", padding: "calc(var(--z-space-4) + var(--z-space-1))",
          minWidth: 0,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-25)", marginBottom: "var(--z-space-35)" }}>
            <div style={{
              width: 36, height: 36, borderRadius: "var(--z-radius-md)",
              background: T.trailBg, border: `1px solid ${T.trailBorder}`,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}><ArrowUpIcon color={T.trail} size={16} /></div>
            <div>
              <div style={{ fontFamily: T.fontDisplay, fontSize: 16, fontWeight: 700, color: T.ink }}>
                Schema Migration
              </div>
              <div style={{ fontFamily: T.fontBody, fontSize: 12, color: T.inkMuted, marginTop: "var(--z-space-05)" }}>
                D3-F0a → D3-S1
              </div>
            </div>
          </div>

          <div style={{ fontFamily: T.fontBody, fontSize: 12, color: T.inkMuted, lineHeight: 1.6, marginBottom: "var(--z-space-35)" }}>
            Updates user race docs from{" "}
            <code style={{ fontFamily: T.fontMono, color: T.summit, fontSize: 11 }}>distanceKey</code> to{" "}
            <code style={{ fontFamily: T.fontMono, color: T.glacier, fontSize: 11 }}>eventId / editionId / raceId</code>.
          </div>

          {migResult && (
            <div style={{
              padding: "var(--z-space-25) var(--z-space-3)", borderRadius: "var(--z-radius-sm)",
              background: T.surfaceInset, border: `1px solid ${T.border}`,
              marginBottom: "var(--z-space-35)", fontFamily: T.fontMono, fontSize: 12,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "var(--z-space-1)" }}>
                <span style={{ fontSize: 10, color: T.inkSubtle, letterSpacing: "0.1em", textTransform: "uppercase" }}>
                  {migResult.isDryRun ? "Dry run result" : "Migration result"}
                </span>
              </div>
              <div style={{ color: T.ink }}>
                {migResult.isDryRun
                  ? <><span style={{ color: T.glacier }}>{migResult.wouldMigrate}</span> migratable · <span style={{ color: T.summit }}>{migResult.needsReview}</span> need review · <span style={{ color: T.inkSubtle }}>{migResult.alreadyMigrated}</span> already done</>
                  : <><span style={{ color: T.glacier }}>{migResult.migrated}</span> migrated · <span style={{ color: T.summit }}>{migResult.needsReview}</span> need review · <span style={{ color: T.blood }}>{migResult.errors}</span> errors</>
                }
              </div>
            </div>
          )}

          {migLog.length > 0 && (
            <div style={{
              background: T.surfaceInset, border: `1px solid ${T.border}`,
              borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25) var(--z-space-3)", marginBottom: "var(--z-space-3)",
              fontFamily: T.fontMono, fontSize: 11, color: T.inkMuted,
              maxHeight: 150, overflowY: "auto", lineHeight: 1.6,
            }}>
              {migLog.map((line, i) => <div key={i}>{line}</div>)}
            </div>
          )}

          <div style={{ display: "flex", gap: "var(--z-space-2)", flexWrap: "wrap" }}>
            <Btn variant="ghost" onClick={handleDryRun} disabled={!!running}>
              {running === "mig-dry" ? "Analyzing…" : "Dry Run"}
            </Btn>
            <Btn variant="summit" onClick={handleMigration} disabled={!!running || !canWrite}>
              {running === "mig" ? "Migrating…" : "Run Migration"}
            </Btn>
          </div>
        </div>

        {/* nextEditionDate Backfill card */}
        <div style={{
          background: T.surface, border: `1px solid ${T.border}`,
          borderRadius: "var(--z-radius-lg)", padding: "calc(var(--z-space-4) + var(--z-space-1))",
          minWidth: 0,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-25)", marginBottom: "var(--z-space-35)" }}>
            <div style={{
              width: 36, height: 36, borderRadius: "var(--z-radius-md)",
              background: T.glacierBg, border: `1px solid ${T.glacierBorder}`,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.glacier} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: T.fontDisplay, fontSize: 16, fontWeight: 700, color: T.ink }}>
                Backfill Next Edition
              </div>
              <div style={{ fontFamily: T.fontBody, fontSize: 12, color: T.inkMuted, marginTop: "var(--z-space-05)" }}>
                Writes <code style={{ fontFamily: T.fontMono, fontSize: 11, color: T.glacier }}>nextEditionDate</code> to all event docs.
              </div>
            </div>
          </div>

          <div style={{
            background: T.glacierBg, border: `1px solid ${T.glacierBorder}`,
            borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-25) var(--z-space-3)", marginBottom: "var(--z-space-35)",
            fontFamily: T.fontBody, fontSize: 12, color: T.glacier, lineHeight: 1.5,
          }}>
            Safe to re-run. Enables New Race picker to hide events with no upcoming editions.
            After this, <code style={{ fontFamily: T.fontMono, fontSize: 11 }}>adminDb</code> maintains the field automatically.
          </div>

          {nedResult && (
            <div style={{
              padding: "var(--z-space-2) var(--z-space-3)", borderRadius: "var(--z-radius-sm)", marginBottom: "var(--z-space-3)",
              background: T.surfaceInset, border: `1px solid ${T.border}`,
              fontFamily: T.fontMono, fontSize: 12, color: T.ink,
            }}>
              {nedResult.fail === 0
                ? <span style={{ color: T.glacier }}>✓ {nedResult.ok}/{nedResult.total} events updated</span>
                : <span style={{ color: T.summit }}>⚠ {nedResult.ok} ok · {nedResult.fail} failed</span>
              }
            </div>
          )}

          {nedLog.length > 0 && (
            <div style={{
              background: T.surfaceInset, border: `1px solid ${T.border}`,
              borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25) var(--z-space-3)", marginBottom: "var(--z-space-3)",
              fontFamily: T.fontMono, fontSize: 11, lineHeight: 1.7,
              maxHeight: 160, overflowY: "auto",
            }}>
              {nedLog.map((line, i) => (
                <div key={i} style={{
                  color: line.startsWith("✓") ? T.glacier
                       : line.startsWith("✗") || line.startsWith("FATAL") ? T.blood
                       : T.inkMuted,
                }}>{line}</div>
              ))}
              {running === "ned" && <div style={{ color: T.glacier }}>▌</div>}
            </div>
          )}

          <Btn variant="primary" onClick={handleMigrateNextEditionDate} disabled={!!running || !canWrite}>
            {running === "ned" ? "Running…" : "Run Backfill"}
          </Btn>
        </div>

        {/* Backup / Export planned card */}
        <div style={{
          background: T.surface, border: `1px solid ${T.border}`,
          borderRadius: "var(--z-radius-lg)", padding: "calc(var(--z-space-4) + var(--z-space-1))", opacity: 0.82,
          minWidth: 0,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-25)", marginBottom: "var(--z-space-35)" }}>
            <div style={{
              width: 36, height: 36, borderRadius: "var(--z-radius-md)",
              background: "rgba(127,162,200,0.10)", border: "1px solid rgba(127,162,200,0.30)",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}><DbIcon color={T.sky} size={18} /></div>
            <div>
              <div style={{ fontFamily: T.fontDisplay, fontSize: 16, fontWeight: 700, color: T.ink }}>
                Export / Backup
              </div>
              <div style={{ fontFamily: T.fontBody, fontSize: 12, color: T.inkMuted, marginTop: "var(--z-space-05)" }}>
                Production-safe read-only data movement tools.
              </div>
            </div>
          </div>

          <div style={{ fontFamily: T.fontBody, fontSize: 12, color: T.inkMuted, lineHeight: 1.7, marginBottom: "var(--z-space-35)" }}>
            Download local JSON snapshots before bulk imports or migrations. Restore/import is intentionally not enabled yet.
          </div>

          <div style={{
            background: T.surfaceInset,
            border: `1px solid ${T.border}`,
            borderRadius: "var(--z-radius-sm)",
            padding: "var(--z-space-25) var(--z-space-3)",
            fontFamily: T.fontMono,
            fontSize: 10,
            color: T.inkSubtle,
            lineHeight: 1.7,
            display: "flex",
            flexDirection: "column",
            gap: "var(--z-space-15)",
            minWidth: 0,
          }}>
            <Btn variant="ghost" onClick={() => handleExport("race-registry")} disabled={!!running}>
              {running === "export-race-registry" ? "Exporting..." : "Race Registry JSON"}
            </Btn>
            <Btn variant="ghost" onClick={() => handleExport("gear-registry")} disabled={!!running}>
              {running === "export-gear-registry" ? "Exporting..." : "Gear Registry JSON"}
            </Btn>
            <Btn variant="ghost" onClick={() => handleExport("admin-config")} disabled={!!running}>
              {running === "export-admin-config" ? "Exporting..." : "Admin Config JSON"}
            </Btn>
            <Btn variant="summit" onClick={() => handleExport("pre-migration-backup")} disabled={!!running}>
              {running === "export-pre-migration-backup" ? "Exporting..." : "Pre-migration Backup"}
            </Btn>
          </div>
          {exportLog.length > 0 && (
            <div style={{ marginTop: "var(--z-space-25)", fontFamily: T.fontMono, fontSize: 11, color: exportLog[0].startsWith("FATAL") ? T.blood : T.glacier }}>
              {exportLog[0]}
            </div>
          )}
        </div>
      </div>

      {/* Cleanup info */}
      <div style={{
        background: T.surfaceAlt, border: `1px solid ${T.border}`,
        borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-35) calc(var(--z-space-4) + var(--z-space-1))", marginBottom: "var(--z-space-4)",
        minWidth: 0,
      }}>
        <div style={{
          fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
          letterSpacing: "0.16em", textTransform: "uppercase", color: T.inkFaint, marginBottom: "var(--z-space-2)",
        }}>Cleanup (after D3-S3)</div>
        <div style={{ fontSize: 12, color: T.inkMuted, lineHeight: 1.6, fontFamily: T.fontBody }}>
          After D3-S3 is fully deployed and tested, remove deprecated fields:{" "}
          {["distanceKey", "_migrationStatus", "_migrationNote", "_migratedAt"].map(f => (
            <code key={f} style={{ fontFamily: T.fontMono, fontSize: 11, color: T.inkMuted,
              background: T.surfaceInset, border: `1px solid ${T.border}`,
              padding: "var(--z-space-05) var(--z-space-15)", borderRadius: "var(--z-radius-sm)", marginRight: 4 }}>{f}</code>
          ))}<br />
          Also delete:{" "}
          <code style={{ fontFamily: T.fontMono, fontSize: 11, color: T.summit,
            background: T.summitBg, padding: "var(--z-space-05) var(--z-space-15)", borderRadius: "var(--z-radius-sm)" }}>raceTemplates/</code>
          {" "}folder (obsolete D3-F0a templates)
        </div>
      </div>

      {/* Health footer */}
      <div style={{
        background: T.surface, border: `1px solid ${T.border}`,
        borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-3) calc(var(--z-space-4) + var(--z-space-1))",
        display: "flex", alignItems: "center", gap: "var(--z-space-35)",
        flexWrap: "wrap",
        minWidth: 0,
        fontFamily: T.fontMono, fontSize: 11,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-2)" }}>
          <StatusDot color={T.glacier} />
          <span style={{ color: T.inkMuted }}>
            <span style={{ color: T.ink, fontWeight: 600 }}>Firestore</span> · zenx-prod
          </span>
        </div>
        <div style={{ width: 1, height: 14, background: T.border }} />
        <span style={{ color: T.inkMuted }}>Region: <span style={{ color: T.ink }}>asia-southeast1</span></span>
        <div style={{ width: 1, height: 14, background: T.border }} />
        <span style={{ color: T.inkMuted }}>Functions: <span style={{ color: T.glacier }}>healthy</span></span>
      </div>
    </div>
  );
}
