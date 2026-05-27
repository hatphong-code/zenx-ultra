/**
 * AdminSeedTab v2 (D3-S1)
 * Browser-based seed runner cho schema v3.0 + migration runner
 * 
 * Replace: src/pages/admin/AdminSeedTab.jsx
 */

import React, { useState } from "react";
import { runSeedV3, getSeedSummary } from "../../lib/engines/seedRaces";
import { runRaceMigration, dryRunRaceMigration } from "../../../scripts/migrateRaceSchema";

const S = {
  card: {
    background: "#1E2535", border: "1px solid #1E2D42", borderRadius: 9,
    padding: "16px 18px", marginBottom: 16,
  },
  title: { fontSize: 13, color: "#E8F2EE", fontWeight: 600, marginBottom: 4 },
  desc: { fontSize: 12, color: "#7FA898", marginBottom: 12, lineHeight: 1.6 },
  btn: {
    padding: "8px 16px", borderRadius: 7, border: "none", cursor: "pointer",
    fontSize: 12, fontWeight: 600, marginRight: 8,
  },
  btnPrimary: { background: "#00C896", color: "#080C14" },
  btnSecondary: { background: "#2D3A4F", color: "#C8DED8" },
  btnWarning: { background: "rgba(239,159,39,0.15)", color: "#EF9F27", border: "1px solid rgba(239,159,39,0.3)" },
  btnDanger: { background: "rgba(224,85,85,0.15)", color: "#E05555", border: "1px solid rgba(224,85,85,0.3)" },
  log: {
    background: "#0D1622", border: "1px solid #1E2D42", borderRadius: 7,
    padding: 12, fontFamily: "monospace", fontSize: 11, color: "#A0BEB6",
    maxHeight: 300, overflow: "auto", whiteSpace: "pre-wrap",
    lineHeight: 1.7,
  },
  statBox: {
    background: "#141C2A", border: "1px solid #1E2D42", borderRadius: 7,
    padding: "8px 12px", marginBottom: 12,
    display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8,
  },
  stat: { textAlign: "center" },
  statVal: { fontSize: 18, fontWeight: 700, color: "#00C896" },
  statLabel: { fontSize: 10, color: "#4A5E72", letterSpacing: "0.08em", textTransform: "uppercase" },
  warn: {
    background: "rgba(239,159,39,0.08)", border: "1px solid rgba(239,159,39,0.3)",
    borderRadius: 7, padding: "10px 12px", marginBottom: 12, fontSize: 12, color: "#EF9F27",
  },
  row: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" },
};

export default function AdminSeedTab({ db }) {
  const [seedLog, setSeedLog] = useState([]);
  const [migLog, setMigLog] = useState([]);
  const [running, setRunning] = useState(null);
  const [seedResult, setSeedResult] = useState(null);
  const [migResult, setMigResult] = useState(null);

  const summary = getSeedSummary();

  function addSeedLog(msg) {
    setSeedLog(prev => [...prev, msg]);
  }

  function addMigLog(msg) {
    setMigLog(prev => [...prev, msg]);
  }

  async function handleSeed() {
    if (!window.confirm(`Run Seed v3? This will WRITE ${summary.events} events, ${summary.editions} editions, ${summary.races} races to Firestore.\n\nExisting docs with same IDs will be overwritten (merge).`)) return;
    setRunning("seed");
    setSeedLog([]);
    setSeedResult(null);
    try {
      const result = await runSeedV3(db, addSeedLog);
      setSeedResult(result);
    } catch (e) {
      addSeedLog(`FATAL: ${e.message}`);
    } finally {
      setRunning(null);
    }
  }

  async function handleMigrationDryRun() {
    setRunning("mig-dry");
    setMigLog([]);
    setMigResult(null);
    try {
      const result = await dryRunRaceMigration(db, addMigLog);
      setMigResult({ ...result, isDryRun: true });
    } catch (e) {
      addMigLog(`FATAL: ${e.message}`);
    } finally {
      setRunning(null);
    }
  }

  async function handleMigration() {
    if (!window.confirm("Run migration? This will update users' race docs: distanceKey → eventId/editionId/raceId.\n\nDocs that can't be auto-resolved will be flagged for review.")) return;
    setRunning("mig");
    setMigLog([]);
    setMigResult(null);
    try {
      const result = await runRaceMigration(db, addMigLog);
      setMigResult(result);
    } catch (e) {
      addMigLog(`FATAL: ${e.message}`);
    } finally {
      setRunning(null);
    }
  }

  return (
    <div style={{ paddingBottom: 40 }}>

      {/* ── SEED V3 ── */}
      <div style={S.card}>
        <div style={S.title}>Seed Races v3 — Schema v3.0</div>
        <div style={S.desc}>
          Writes continents, countries, series, race events, editions, and races to Firestore using the canonical schema v3.0.<br />
          <strong style={{ color: "#E8F2EE" }}>Safe to re-run</strong> — uses setDoc with merge, existing data preserved.
        </div>

        {/* Stats */}
        <div style={S.statBox}>
          {[
            [summary.continents, "Continents"],
            [summary.countries, "Countries"],
            [summary.series, "Series"],
            [summary.events, "Events"],
            [summary.editions, "Editions"],
            [summary.races, "Races"],
          ].map(([v, l]) => (
            <div key={l} style={S.stat}>
              <div style={S.statVal}>{v}</div>
              <div style={S.statLabel}>{l}</div>
            </div>
          ))}
        </div>

        <div style={S.warn}>
          ⚠ This replaces the D3-F0a seed. raceTemplates/ folder is now obsolete — delete after confirming seed data is correct.
        </div>

        <div style={S.row}>
          <button
            style={{ ...S.btn, ...S.btnPrimary }}
            onClick={handleSeed}
            disabled={!!running}
          >
            {running === "seed" ? "Running..." : "Run Seed v3"}
          </button>
        </div>

        {seedLog.length > 0 && (
          <div style={{ ...S.log, marginTop: 12 }}>
            {seedLog.join("\n")}
          </div>
        )}

        {seedResult && (
          <div style={{
            marginTop: 8, fontSize: 12, color: seedResult.success ? "#00C896" : "#EF9F27",
          }}>
            {seedResult.success
              ? `✓ Seed complete: ${seedResult.counts.events} events · ${seedResult.counts.editions} editions · ${seedResult.counts.races} races`
              : `⚠ Completed with ${seedResult.counts.errors} errors`
            }
            {seedResult.errors.length > 0 && (
              <div style={{ color: "#E05555", marginTop: 4 }}>
                {seedResult.errors.slice(0, 5).join("\n")}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── MIGRATION ── */}
      <div style={S.card}>
        <div style={S.title}>Race Schema Migration — D3-F0a → D3-S1</div>
        <div style={S.desc}>
          Updates <code style={{ color: "#6C7EF0" }}>users/{"{"}{"}uid"}{"}"}/races</code> docs from <code style={{ color: "#EF9F27" }}>distanceKey</code> to new <code style={{ color: "#00C896" }}>eventId/editionId/raceId</code> fields.<br />
          Dual-support: keeps distanceKey as deprecated field. Run cleanup only after D3-S3 deployed.
        </div>

        <div style={S.warn}>
          ⚠ Run "Dry Run" first to preview what will change before executing migration.
        </div>

        <div style={S.row}>
          <button
            style={{ ...S.btn, ...S.btnSecondary }}
            onClick={handleMigrationDryRun}
            disabled={!!running}
          >
            {running === "mig-dry" ? "Analyzing..." : "Dry Run (preview)"}
          </button>
          <button
            style={{ ...S.btn, ...S.btnWarning }}
            onClick={handleMigration}
            disabled={!!running}
          >
            {running === "mig" ? "Migrating..." : "Run Migration"}
          </button>
        </div>

        {migLog.length > 0 && (
          <div style={{ ...S.log, marginTop: 12 }}>
            {migLog.join("\n")}
          </div>
        )}

        {migResult && (
          <div style={{ marginTop: 8, fontSize: 12 }}>
            {migResult.isDryRun ? (
              <span style={{ color: "#6C7EF0" }}>
                📊 Dry run: {migResult.wouldMigrate} to migrate · {migResult.needsReview} needs review · {migResult.alreadyMigrated} already done
              </span>
            ) : (
              <span style={{ color: "#00C896" }}>
                ✓ Migration: {migResult.migrated} migrated · {migResult.needsReview} needs review · {migResult.errors} errors
              </span>
            )}
          </div>
        )}
      </div>

      {/* ── CLEANUP INFO ── */}
      <div style={{ ...S.card, background: "#141C2A" }}>
        <div style={{ fontSize: 11, color: "#4A5E72", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 8 }}>Cleanup (After D3-S3)</div>
        <div style={{ fontSize: 12, color: "#7FA898", lineHeight: 1.6 }}>
          After D3-S3 is fully deployed and tested, run cleanup to remove deprecated fields:<br />
          <code style={{ color: "#A0BEB6" }}>distanceKey</code>, <code style={{ color: "#A0BEB6" }}>_migrationStatus</code>, <code style={{ color: "#A0BEB6" }}>_migrationNote</code>, <code style={{ color: "#A0BEB6" }}>_migratedAt</code><br /><br />
          Also delete: <code style={{ color: "#EF9F27" }}>raceTemplates/</code> folder (obsolete D3-F0a templates)
        </div>
      </div>
    </div>
  );
}
