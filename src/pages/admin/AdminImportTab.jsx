/**
 * AdminImportTab v2 (D3-S1)
 * AI-powered import với 3 modes:
 *   Mode 1: Full race import (event + edition + races) — exists from D2
 *   Mode 2: Checkpoint import từ cut-off table image
 *   Mode 3: GPX import (track file → stats | stations file → CP coordinates)
 * 
 * Replace: src/pages/admin/AdminImportTab.jsx
 */

import React, { useState, useRef } from "react";
import {
  getRaceEventById,
  getEditionById,
  getRaces,
  getCheckpoints,
  getCountries,
  listGearItemsAdmin,
  writeAiImport,
  writeAiCheckpoints,
  batchSaveCheckpoints,
  updateRaceGpxData,
  updateRaceGear,
  enrichCheckpointsWithGpx,
  saveRaceAdmin,
} from "../../lib/db/adminDb";
import { loadImportProfilesConfig } from "../../lib/db/adminSummaryDb";
import {
  summarizeGearMatrixPreview,
  summarizeMode1Evidence,
  summarizeServiceMerge,
} from "../../lib/admin/adminImportValidation";
import {
  parseTrackFile,
  parseStationsFile,
  matchWaypointsToCps,
  enrichCpsFromTrack,
  detectGpxType,
  readFileAsText,
  formatFileSize,
} from "../../lib/engines/gpxParser";
import { auth } from "../../firebase";

// ─── TOPO ATLAS TOKENS ────────────────────────────────────────────────────────
const T = {
  bg:           "#0A0E12",
  surface:      "#11171E",
  surfaceAlt:   "#161D26",
  surfaceInset: "#0D1217",
  border:       "#1E2731",
  borderStrong: "#2A3540",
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
  sky:          "#7FA2C8",
  skyBg:        "rgba(127,162,200,0.10)",
  skyBorder:    "rgba(127,162,200,0.30)",
  fontDisplay:  "'Space Grotesk', 'IBM Plex Sans', sans-serif",
  fontBody:     "'IBM Plex Sans', system-ui, sans-serif",
  fontMono:     "var(--z-font-body)",
};

// ─── SHARED STYLE OBJECT (used by Mode1/2/3 sub-components) ──────────────────
const S = {
  root: { color: T.ink, fontFamily: T.fontBody },
  card: {
    background: T.surface, border: `1px solid ${T.border}`,
    borderRadius: "var(--z-radius-lg)", padding: "calc(var(--z-space-4) + var(--z-space-1)) calc(var(--z-space-4) + var(--z-space-1))", marginBottom: "var(--z-space-35)",
  },
  label: {
    fontSize: 10, color: T.inkSubtle, marginBottom: "var(--z-space-15)", display: "block",
    letterSpacing: "0.14em", textTransform: "uppercase",
    fontFamily: T.fontMono, fontWeight: 600,
  },
  input: {
    background: T.surfaceInset, border: `1px solid ${T.border}`, borderRadius: "var(--z-radius-sm)",
    color: T.ink, fontSize: 13, padding: "var(--z-space-2) var(--z-space-25)", width: "100%",
    outline: "none", boxSizing: "border-box", fontFamily: T.fontBody,
  },
  textarea: {
    background: T.surfaceInset, border: `1px solid ${T.border}`, borderRadius: "var(--z-radius-sm)",
    color: T.ink, fontSize: 13, padding: "var(--z-space-25) var(--z-space-3)", width: "100%",
    outline: "none", boxSizing: "border-box", resize: "vertical",
    fontFamily: T.fontBody, minHeight: 100,
  },
  btn: {
    padding: "var(--z-space-2) var(--z-space-4)", borderRadius: "var(--z-radius-sm)", border: "none", cursor: "pointer",
    fontSize: 12, fontWeight: 600, fontFamily: T.fontBody,
  },
  btnPrimary: { background: T.trail, color: "#0A0E12" },
  btnSecondary: { background: T.surfaceAlt, color: T.inkMuted, border: `1px solid ${T.border}` },
  btnDanger: { background: T.bloodBg, color: T.blood, border: `1px solid ${T.bloodBorder}` },
  row: { display: "flex", gap: "var(--z-space-2)", alignItems: "center" },
  formGroup: { marginBottom: "var(--z-space-35)" },
  dropzone: {
    border: `2px dashed ${T.borderStrong}`, borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-7) var(--z-space-5)",
    textAlign: "center", cursor: "pointer",
    background: T.surfaceInset, transition: "all 0.2s",
  },
  dropzoneActive: { borderColor: T.glacier, background: T.glacierBg },
  preview: {
    background: T.surfaceInset, border: `1px solid ${T.border}`, borderRadius: "var(--z-radius-md)",
    padding: "var(--z-space-3)", fontSize: 11, color: T.inkMuted, fontFamily: T.fontMono,
    maxHeight: 300, overflow: "auto",
  },
  cpRow: {
    display: "grid", gridTemplateColumns: "72px 1fr 64px 72px 90px 120px",
    gap: "var(--z-space-2)", alignItems: "center", padding: "var(--z-space-15) var(--z-space-0)",
    borderBottom: `1px solid ${T.border}22`,
  },
  badge: {
    fontSize: 9, padding: "var(--z-space-05) var(--z-space-15)", borderRadius: "var(--z-radius-sm)", fontWeight: 700,
    letterSpacing: "0.06em", textTransform: "uppercase", display: "inline-block",
  },
  progressBar: {
    background: T.surfaceInset, borderRadius: "var(--z-radius-sm)", height: 6, overflow: "hidden", marginTop: "var(--z-space-2)",
  },
  progressFill: { background: T.glacier, height: "100%", transition: "width 0.3s" },
};

async function authHeaders() {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("Admin session expired. Sign in again.");
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

function ReadOnlyNotice({ canExtract, canCommit }) {
  if (canExtract && canCommit) return null;
  return (
    <div style={{
      background: T.summitBg,
      border: `1px solid ${T.summitBorder}`,
      borderRadius: "var(--z-radius-sm)",
      padding: "var(--z-space-25) var(--z-space-3)",
      marginBottom: "var(--z-space-3)",
      fontSize: 12,
      color: T.summit,
      lineHeight: 1.5,
    }}>
      {!canExtract
        ? "Read-only: import:write permission is required to run AI extraction."
        : "Limited access: committing imported data requires import:write and races:write permissions."}
    </div>
  );
}

function Badge({ label, color = "#3C4853" }) {
  return <span style={{ ...S.badge, background: `${color}22`, color, border: `1px solid ${color}44` }}>{label}</span>;
}

function GatePill({ label, ok }) {
  const color = ok ? T.glacier : T.summit;
  return (
    <span style={{
      display:"inline-flex",
      alignItems:"center",
      justifyContent:"space-between",
      gap: "var(--z-space-25)",
      width:"100%",
      padding: "var(--z-space-2) var(--z-space-25)",
      borderRadius: "var(--z-radius-sm)",
      background:`${color}12`,
      border:`1px solid ${color}35`,
      color,
      fontFamily:T.fontMono,
      fontSize:10,
      letterSpacing:"0.08em",
      textTransform:"uppercase",
      boxSizing:"border-box",
    }}>
      <span>{label}</span>
      <strong style={{ color }}>{ok ? "READY" : "BLOCKED"}</strong>
    </span>
  );
}

function slugPart(value, fallback = "race") {
  return String(value || fallback)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48) || fallback;
}

function normalizeDate(value) {
  if (!value) return null;
  const text = String(value).trim();
  const iso = text.match(/\d{4}-\d{2}-\d{2}/);
  if (iso) return iso[0];
  return text;
}

function buildCountryMatcher(countries = []) {
  const byKey = new Map();
  const byCode = new Map();
  for (const country of countries) {
    const id = String(country.id || country.code || "").trim();
    if (id) {
      byCode.set(id.toLowerCase(), id);
      byKey.set(id.toLowerCase(), id);
    }
    for (const value of [country.nameEn, country.name, country.label, ...(country.aliases || [])]) {
      if (value) byKey.set(String(value).trim().toLowerCase(), id || country.code);
    }
  }

  return function resolveCountryCode(...values) {
    const haystack = values.filter(Boolean).map(v => String(v)).join(" ").toLowerCase();
    if (!haystack) return "";

    for (const [key, id] of byKey.entries()) {
      if (!key || !id) continue;
      if (haystack === key) return id;
      if (key.length > 2 && includesCountryPhrase(haystack, key)) return id;
    }

    const explicitCode = values
      .filter(Boolean)
      .map(v => String(v).trim())
      .find(v => /^[a-z]{2}$/i.test(v));
    if (explicitCode) {
      return byCode.get(explicitCode.toLowerCase()) || "";
    }

    return "";
  };
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function includesCountryPhrase(haystack, phrase) {
  const key = String(phrase || "").trim().toLowerCase();
  if (!key) return false;
  const pattern = key
    .split(/\s+/)
    .map(escapeRegExp)
    .join("[\\s\\-]+");
  return new RegExp(`(^|[^a-z0-9])${pattern}([^a-z0-9]|$)`, "i").test(haystack);
}

function buildAiCountryRegistry(countries = []) {
  return countries
    .map(country => {
      const code = String(country.id || country.code || "").trim();
      if (!code) return null;
      return {
        code,
        name: country.name || country.nameEn || code,
        nameEn: country.nameEn || country.name || code,
        continentId: country.continentId || null,
        aliases: Array.isArray(country.aliases) ? country.aliases.filter(Boolean) : [],
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.code.localeCompare(b.code));
}

function normalizeMode1Payload(result, countries = []) {
  if (!result?.raceEvent && result?.event) return result;

  const raceEvent = result?.raceEvent || {};
  const editionRaw = result?.edition || {};
  const resolveCountryCode = buildCountryMatcher(countries);
  const eventId = slugPart(raceEvent.id || raceEvent.nameShort || raceEvent.nameLong, "event");
  const editionId = slugPart(
    editionRaw.editionId || editionRaw.id || `${eventId}_${(editionRaw.currentRaceDate || editionRaw.eventStartDate || "").slice(0, 4)}`,
    `${eventId}_edition`
  );
  const eventStartDate = normalizeDate(editionRaw.eventStartDate || editionRaw.currentRaceDate || editionRaw.startDate || editionRaw.raceDate);
  const eventEndDate = normalizeDate(editionRaw.eventEndDate || editionRaw.endDate) || eventStartDate;
  const countryCode = resolveCountryCode(
    raceEvent.countryCode,
    raceEvent.country,
    raceEvent.countryName,
    raceEvent.location,
    raceEvent.characterNotes,
    result?.countryCode,
    result?.country,
    result?.countryName,
    result?.confidence?.notes
  );
  const { country, countryName, countryCode: _countryCode, continentId: _continentId, ...eventRest } = raceEvent;
  const { editionId: _editionId, id: _id, currentRaceDate, raceDate, startDate, endDate, ...editionRest } = editionRaw;

  return {
    event: {
      ...eventRest,
      id: eventId,
      ...(countryCode ? { countryCode } : {}),
      ...(countryName || country ? { countryName: countryName || country } : {}),
    },
    edition: {
      ...editionRest,
      id: editionId,
      displayName: editionRaw.displayName || `${raceEvent.nameShort || eventId.toUpperCase()} ${eventStartDate?.slice(0, 4) || ""}`.trim(),
      ...(eventStartDate ? { eventStartDate } : {}),
      ...(eventEndDate ? { eventEndDate } : {}),
      status: editionRaw.status || "announced",
    },
    races: (result.distances || []).map((d, i) => {
      const key = slugPart(d.key || d.name || `race_${i + 1}`, `race_${i + 1}`);
      return {
        id: d.id || `${editionId}_${key}`,
        name: d.name || d.key || `Race ${i + 1}`,
        eventId,
        editionId,
        startDate: normalizeDate(d.startDate) || eventStartDate,
        ...d,
      };
    }),
  };
}

function Dropzone({ accept, onFile, label }) {
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState(null);
  const inputRef = React.useRef();

  function handleFile(file) {
    if (!file) return;
    setFileName(`${file.name} (${formatFileSize(file.size)})`);
    onFile(file);
  }

  return (
    <div
      style={{ ...S.dropzone, ...(dragOver ? S.dropzoneActive : {}) }}
      onDragOver={e => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }}
      onClick={() => inputRef.current?.click()}
    >
      <input ref={inputRef} type="file" accept={accept} style={{ display: "none" }}
        onChange={e => handleFile(e.target.files[0])} />
      <div style={{
        width: 44, height: 44, borderRadius: "var(--z-radius-lg)", margin: "0 auto 12px",
        background: T.surface, border: `1px solid ${T.border}`,
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T.summit} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/>
        </svg>
      </div>
      <div style={{ fontFamily: T.fontDisplay, fontSize: 15, fontWeight: 700, color: T.ink }}>
        {label || "Drop a file"}
      </div>
      {fileName
        ? <div style={{ fontSize: 12, color: T.glacier, marginTop: "var(--z-space-15)" }}>📎 {fileName}</div>
        : null
      }
      <button style={{
        marginTop: "var(--z-space-35)", padding: "var(--z-space-15) var(--z-space-35)", borderRadius: "var(--z-radius-sm)", cursor: "pointer",
        background: T.surfaceAlt, border: `1px solid ${T.border}`,
        color: T.inkMuted, fontFamily: T.fontBody, fontSize: 12, fontWeight: 600,
      }}>or browse files</button>
    </div>
  );
}

function fileToBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1]);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

function Mode1Import({ db, canExtract, canCommit }) {
  const [step, setStep] = useState("input"); // input | review | done
  const [inputText, setInputText] = useState("");
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [error, setError] = useState(null);

  async function handleExtract() {
    if (!canExtract) {
      setError("import:write permission required to run AI extraction.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const base64Images = await Promise.all(
        images.map(file => new Promise((res, rej) => {
          const r = new FileReader();
          r.onload = e => res(e.target.result.split(",")[1]);
          r.onerror = () => rej(new Error("Read failed"));
          r.readAsDataURL(file);
        }))
      );

      // Call Cloud Function via fetch (onRequest — avoids direct API key exposure)
      const countries = await getCountries(db).catch(() => []);
      const countryRegistry = buildAiCountryRegistry(countries);

      const fnResponse = await fetch(
        "https://asia-southeast1-zenx-ultra.cloudfunctions.net/extractRaceData",
        {
          method: "POST",
          headers: await authHeaders(),
          body: JSON.stringify({
            images: base64Images,   // raw base64 strings — function handles both formats
            text: inputText || "",
            mode: "race",
            knownCountries: countryRegistry,
          }),
        }
      );
      if (!fnResponse.ok) {
        const errData = await fnResponse.json().catch(() => ({}));
        throw new Error(errData.error || `Function error ${fnResponse.status}`);
      }
      const fnData = await fnResponse.json();
      const text = fnData.text || fnData.result || "";
      const clean = text.replace(/```json|```/g, "").trim();
      setResult(JSON.parse(clean));
      setStep("review");
    } catch (e) {
      setError(`Extract failed: ${e.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleImport() {
    if (!canCommit) {
      setError("import:write and races:write permissions required to import race data.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      // Transform Cloud Function schema → writeAiImport schema
      // CF returns: { raceEvent: { id, ... }, edition: { editionId, ... }, distances: [] }
      // writeAiImport expects: { event: { id, ... }, edition: { id, ... }, races: [] }
      const countries = await getCountries(db).catch(() => []);
      const importPayload = normalizeMode1Payload(result, countries);
      const res = await writeAiImport(db, importPayload);
      setImportResult(res);
      setStep("done");
    } catch (e) {
      setError(`Import failed: ${e.message}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div style={{ ...S.card }}>
        <div style={{ fontSize: 13, color: "#E8F2EE", fontWeight: 600, marginBottom: "var(--z-space-3)" }}>Mode 1 — Full Race Import</div>
        <div style={{ fontSize: 12, color: "#7FA898", marginBottom: "var(--z-space-4)" }}>
          Upload race poster images or paste race announcement text. Claude vision extracts event/edition/race data.
        </div>
        <ReadOnlyNotice canExtract={canExtract} canCommit={canCommit} />

        {step === "input" && (
          <>
            <label style={S.label}>Paste text (optional)</label>
            <textarea
              style={{ ...S.textarea, minHeight: 100, marginBottom: "var(--z-space-3)" }}
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              placeholder="Paste race announcement, distances, dates..."
            />
            <label style={S.label}>Images (JPG/PNG, max 5)</label>
            <Dropzone
              accept="image/jpeg,image/png,image/webp"
              label="Drop race poster/image"
              onFile={f => setImages(prev => [...prev.slice(0, 4), f])}
            />
            {images.length > 0 && (
              <div style={{ fontSize: 12, color: "#A0BEB6", marginBottom: "var(--z-space-3)" }}>
                {images.length} image(s) added
              </div>
            )}
            {error && <div style={{ color: "#E05555", fontSize: 12, marginBottom: "var(--z-space-2)" }}>⚠ {error}</div>}
            <button style={{ ...S.btn, ...S.btnPrimary }} onClick={handleExtract} disabled={loading || !canExtract || (!inputText && images.length === 0)}>
              {loading ? "Extracting..." : "Extract with AI"}
            </button>
          </>
        )}

        {step === "review" && result && (
          <>
            <div style={{ fontSize: 12, color: "#A0BEB6", marginBottom: "var(--z-space-2)" }}>Review extracted data:</div>
            {(() => {
              const evidenceSummary = summarizeMode1Evidence(result);
              return (
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                  gap: "var(--z-space-2)",
                  marginBottom: "var(--z-space-25)",
                }}>
                  {[
                    ["Source", evidenceSummary.sourceType],
                    ["Evidence", evidenceSummary.totalEvidence],
                    ["Review", evidenceSummary.reviewCount],
                    ["Low conf", evidenceSummary.lowConfidenceCount],
                  ].map(([label, value]) => (
                    <div key={label} style={{ background: T.surfaceInset, border: `1px solid ${evidenceSummary.reviewRequired && label === "Review" ? T.summitBorder : T.border}`, borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-2) var(--z-space-25)" }}>
                      <div style={{ fontFamily: T.fontMono, fontSize: 9, color: T.inkFaint, letterSpacing: "0.12em", textTransform: "uppercase" }}>{label}</div>
                      <div style={{ fontFamily: T.fontDisplay, fontSize: 16, fontWeight: 700, color: evidenceSummary.reviewRequired && label === "Review" ? T.summit : T.ink }}>{value || "-"}</div>
                    </div>
                  ))}
                </div>
              );
            })()}
            {summarizeMode1Evidence(result).reviewItems.length > 0 && (
              <div style={{ background: T.summitBg, border: `1px solid ${T.summitBorder}`, borderRadius: "var(--z-radius-md)", padding: "var(--z-space-2) var(--z-space-25)", marginBottom: "var(--z-space-25)", color: T.summit, fontSize: 12 }}>
                {summarizeMode1Evidence(result).reviewItems.slice(0, 4).map((item, index) => (
                  <div key={index}>REVIEW - {item.field}: {item.sourceText || item.value || "check source"} ({Math.round(Number(item.confidence ?? 0) * 100)}%)</div>
                ))}
              </div>
            )}
            <div style={S.preview}>{JSON.stringify(result, null, 2)}</div>
            {error && <div style={{ color: "#E05555", fontSize: 12, margin: "var(--z-space-2) var(--z-space-0)" }}>⚠ {error}</div>}
            <div style={{ ...S.row, marginTop: "var(--z-space-3)" }}>
              <button style={{ ...S.btn, ...S.btnSecondary }} onClick={() => setStep("input")}>← Back</button>
              <button style={{ ...S.btn, ...S.btnPrimary }} onClick={handleImport} disabled={loading || !canCommit}>
                {loading ? "Importing..." : "Import to Firestore"}
              </button>
            </div>
          </>
        )}

        {step === "done" && (
          <div style={{ color: "#00C896", fontSize: 13 }}>
            ✓ Imported: {importResult?.written?.event} / {importResult?.written?.edition} / {importResult?.written?.races} races
            <div style={{ marginTop: "var(--z-space-2)" }}>
              <button style={{ ...S.btn, ...S.btnSecondary }} onClick={() => { setStep("input"); setResult(null); setImages([]); setInputText(""); }}>
                Import Another
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MODE 2: Checkpoint Import — Merged deterministic parser
// ─────────────────────────────────────────────────────────────────────────────

// ── Delimiter detection (DeepSeek) ───────────────────────────────────────────
function detectDelimiter(lines) {
  const sample = lines.slice(0, Math.min(5, lines.length)).join("\n");
  const counts = {
    "\t":   (sample.match(/\t/g) || []).length,
    ",":    (sample.match(/,/g) || []).length,
    "  ":   (sample.match(/  +/g) || []).length,
    "|":    (sample.match(/\|/g) || []).length,
  };
  const maxCount = Math.max(...Object.values(counts));
  if (maxCount === 0) return " ";
  const best = Object.entries(counts).find(([, v]) => v === maxCount)[0];
  return best === "  " ? /\s{2,}/ : best;
}

// ── Parse line to cells ───────────────────────────────────────────────────────
function parseLineToCells(line, delimiter) {
  if (delimiter === "\t") return line.split("\t").map(c => c.trim());
  if (delimiter instanceof RegExp) return line.split(delimiter).filter(Boolean).map(c => c.trim());
  if (delimiter === ",") {
    const cells = []; let cur = "", inQ = false;
    for (const ch of line + ",") {
      if (ch === '"') { inQ = !inQ; }
      else if (ch === "," && !inQ) { cells.push(cur.trim()); cur = ""; }
      else cur += ch;
    }
    return cells.map(c => c.replace(/^"|"$/g, ""));
  }
  return line.split(/\s+/).filter(Boolean);
}

// ── Infer column types ────────────────────────────────────────────────────────
function inferColumnTypes(rows, colCount) {
  return Array.from({ length: colCount }, (_, col) => {
    let hasTime = false, hasNum = false, hasText = false;
    for (const row of rows) {
      const v = (row[col] || "").trim();
      if (!v || v === "—" || v === "-") continue;
      if (/(mon|tue|wed|thu|fri|sat|sun)/i.test(v) || /\d{1,2}:\d{2}/.test(v)) hasTime = true;
      else if (/^\d+(\.\d+)?$/.test(v) || /^\+\d+$/.test(v)) hasNum = true;
      else hasText = true;
    }
    return hasTime ? "time" : hasNum ? "number" : hasText ? "text" : "unknown";
  });
}

// ── Score a line as header candidate (DeepSeek) ───────────────────────────────
function scoreHeaderLine(cells, lineIdx, allLines) {
  let score = 0;
  const text = cells.join(" ").toLowerCase();
  if (/\(m\)|\(km\)|altitude|distance|elevation|cutoff|services/i.test(text)) score += 30;
  if (/gain|loss|fastest|slowest|point|station|inter/i.test(text)) score += 20;
  if (cells.reduce((s, c) => s + c.length, 0) / cells.length < 15) score += 10;
  const numericCount = cells.filter(c => /^\d+(\.\d+)?$/.test(c.trim())).length;
  if (numericCount === 0) score += 15;
  if (numericCount < cells.length / 2) score += 10;
  if (lineIdx > 0 && lineIdx < 3) score += 5;
  if (/(mon|tue|wed|thu|fri|sat|sun)/i.test(text)) score -= 20; // times = data not header
  if (lineIdx + 1 < allLines.length) {
    if (Math.abs(allLines[lineIdx + 1].length - cells.length) <= 2) score += 20;
  }
  return score;
}

// ── Map headers to field names (merged alias list) ────────────────────────────
const HEADER_FIELD_MAP = [
  { field: "name",                 patterns: [/point|cp|water\s*station|station|checkpoint|tr[aạ]m|lieu|location/i] },
  { field: "elevationM",           patterns: [/altitude|alt\b|\balt\s*\(m\)/i] },
  { field: "distanceFromStartKm",  patterns: [/cumulative\s*dist|total\s*dist|^dist[^.i]*\(km\)$|^distance$|^km$/i] },
  { field: "segmentDistanceKm",    patterns: [/dist.*inter|from\s*last|from\s*prev|segment.*km|\bleg\b|split|đoạn/i] },

  // Per-segment elevation — has "from last CP/WS", "from prev", "segment", "inter"
  { field: "segmentElevGain",      patterns: [/gain.*from\s*(last|prev)|from\s*(last|prev).*gain|elev.*gain.*from|segment.*gain|gain.*inter/i] },
  { field: "segmentElevLoss",      patterns: [/loss.*from\s*(last|prev)|from\s*(last|prev).*loss|elev.*loss.*from|segment.*loss|loss.*inter/i] },

  // Cumulative elevation — has "cumulative", "total"
  { field: "cumulativeElevGain",   patterns: [/cumul.*gain|gain.*cumul|total.*gain|^d\+\s*(\(m\))?$|^gain\s*\(m\)$/i] },
  { field: "cumulativeElevLoss",   patterns: [/cumul.*loss|loss.*cumul|total.*loss|^d-\s*(\(m\))?$|^loss\s*\(m\)$/i] },

  // Ambiguous bare "Elevation Gain/Loss" — autoDetectElevationType() will resolve
  { field: "_elevGainAmbiguous",   patterns: [/^elevation\s*gain(\s*\(m\))?$|^elev\.?\s*gain(\s*\(m\))?$|^climb(\s*\(m\))?$/i] },
  { field: "_elevLossAmbiguous",   patterns: [/^elevation\s*loss(\s*\(m\))?$|^elev\.?\s*loss(\s*\(m\))?$|^descent(\s*\(m\))?$/i] },

  { field: "fastest",              patterns: [/fastest|best\s*time|nhanh|leader/i] },
  { field: "slowest",              patterns: [/slowest|ch[aậ]m|last\s*runner/i] },
  { field: "cutoffArrivalDatetime",patterns: [/cut.?off|cutoff|barrier|time\s*limit|limite|c[aắ]t|gate/i] },
  { field: "services",             patterns: [/services|facilities|ti[eệ]n|supplies|amenities|available/i] },
];

// ── Auto-detect if ambiguous elevation column is cumulative or per-segment ────
// Heuristic: if values are monotonically increasing (>80%) → cumulative
function autoDetectElevationType(values) {
  const nums = values.map(v => parseFloat(v)).filter(n => !isNaN(n) && n >= 0);
  if (nums.length < 3) return "segment";
  let monotonic = 0;
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] >= nums[i-1]) monotonic++;
  }
  return (monotonic / (nums.length - 1)) > 0.80 ? "cumulative" : "segment";
}

function mapHeader(header) {
  const h = header.toLowerCase().trim();
  for (const { field, patterns } of HEADER_FIELD_MAP) {
    if (patterns.some(p => p.test(h))) return field;
  }
  return null;
}

// ── Detect table structure (header + rows) ────────────────────────────────────
function detectTableStructure(lines, delimiter) {
  const parsed = lines.map(l => parseLineToCells(l, delimiter));
  if (parsed.length < 2) return { headerIdx: -1, headers: [], rows: parsed };

  // Score each of first 5 lines as potential header
  let bestIdx = 0, bestScore = -1;
  for (let i = 0; i < Math.min(5, parsed.length); i++) {
    const s = scoreHeaderLine(parsed[i], i, parsed);
    if (s > bestScore) { bestScore = s; bestIdx = i; }
  }

  // Require minimum score to accept as header
  if (bestScore < 20) return { headerIdx: -1, headers: [], rows: parsed };

  const headers = parsed[bestIdx];
  const rows = parsed.slice(bestIdx + 1).filter(r =>
    r.some(c => c.trim()) && Math.abs(r.length - headers.length) <= 2
  );

  return { headerIdx: bestIdx, headers, rows };
}

// ── Parse time string ─────────────────────────────────────────────────────────
function parseTimeStr(s) {
  if (!s || !s.trim()) return null;
  const t = s.trim();
  const m = t.match(/(\d{1,2}):(\d{2})/);
  if (m) {
    // Check for AM/PM
    const ampm = t.match(/(AM|PM)/i);
    let h = parseInt(m[1]);
    if (ampm) {
      if (ampm[1].toUpperCase() === "PM" && h !== 12) h += 12;
      else if (ampm[1].toUpperCase() === "AM" && h === 12) h = 0;
    }
    return `${String(h).padStart(2,"0")}:${m[2]}`;
  }
  return null;
}

// ── Parse services — conservative: only set hasServices, no guessing ──────────
function toNumberOrNull(value) {
  if (value == null || value === "") return null;
  const n = parseFloat(String(value).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : null;
}

function parseServicesField(val) {
  const s = (val || "").trim();
  if (!s || s === "—") return { hasServices: false, services: [], hasRealFood: false, hasDroppingBag: false };
  // "+N" format — count only, no details
  if (/^\+?\d+$/.test(s)) {
    const n = parseInt(s.replace("+",""));
    return { hasServices: n > 0, services: [], hasRealFood: false, hasDroppingBag: false };
  }
  // Named services — map to canonical IDs
  const raw = s.split(/[,/; ]+/).map(x => x.trim().toUpperCase()).filter(Boolean);
  const canonical = [];
  for (const r of raw) {
    if (/WARM|MEAL|REPAS|FOOD|SOUP|HOT/.test(r)) canonical.push("aid_station_warm_meal");
    else if (/AID|RAVIT|STATION/.test(r)) canonical.push("aid_station");
    else if (/BAG|DROP|SAC/.test(r)) canonical.push("drop_bag");
    else if (/REST|REPOS/.test(r)) canonical.push("rest_area");
    else if (/MED|EMERG|DOCTOR/.test(r)) canonical.push("medical");
    else if (/NAAK|GEL|BAR|NUTRI/.test(r)) canonical.push("naak_products");
    else if (/BUS|TRANSPORT/.test(r)) canonical.push("organisation_bus");
    else if (/WC|TOILET/.test(r)) canonical.push("wc");
    else if (/DRINK|WATER|EAU/.test(r)) canonical.push("drink_supply");
  }
  const unique = [...new Set(canonical)];
  return {
    hasServices: unique.length > 0,
    services: unique,
    hasRealFood: unique.includes("aid_station_warm_meal"),
    hasDroppingBag: unique.includes("drop_bag"),
  };
}

// ── Assign CP codes ───────────────────────────────────────────────────────────
function parseServicesFieldV2(val) {
  const s = (val || "").trim();
  if (!s || s === "—" || s === "\u00E2\u20AC\u201D" || s === "\u00C3\u00A2\u00E2\u201A\u00AC\u00E2\u20AC\u009D" || s === "-") {
    return { hasServices: false, services: [], serviceCount: null, serviceRaw: "", hasRealFood: false, hasDroppingBag: false };
  }
  if (/^\+?\d+$/.test(s)) {
    const n = parseInt(s.replace("+", ""));
    return { hasServices: n > 0, services: [], serviceCount: n, serviceRaw: s, hasRealFood: false, hasDroppingBag: false };
  }

  const raw = s.split(/[,/; ]+/).map(x => x.trim()).filter(Boolean);
  const canonical = [];
  for (const r of raw) {
    const token = r.toUpperCase();
    if (/WARM|MEAL|REPAS|FOOD|SOUP|HOT|SANDWICH|BANH|BÁNH|CHA|CHẢ|COM|CƠM|MI|MÌ|THIT|THỊT|CANH|TRUNG|TRỨNG|CHAO|CHÁO|XUC|XÚC|KHOAI/.test(token)) canonical.push("aid_station_warm_meal");
    else if (/AID|RAVIT|STATION/.test(token)) canonical.push("aid_station");
    else if (/BAG|DROP|SAC/.test(token)) canonical.push("drop_bag");
    else if (/REST|REPOS/.test(token)) canonical.push("rest_area");
    else if (/MED|EMERG|DOCTOR/.test(token)) canonical.push("medical");
    else if (/NAAK|GEL|BAR|NUTRI/.test(token)) canonical.push("naak_products");
    else if (/BUS|TRANSPORT/.test(token)) canonical.push("organisation_bus");
    else if (/WC|TOILET/.test(token)) canonical.push("wc");
    else if (/DRINK|WATER|EAU|NUOC|NƯỚC/.test(token)) canonical.push("drink_supply");
  }
  const unique = [...new Set(canonical)];
  return {
    hasServices: true,
    services: unique,
    serviceCount: null,
    serviceRaw: s,
    hasRealFood: unique.includes("aid_station_warm_meal"),
    hasDroppingBag: unique.includes("drop_bag"),
  };
}

function assignCode(name, order, total) {
  if (order === 0) return "START";
  if (order === total - 1) return "FINISH";
  if (/^[A-Z]{1,2}\d+$/.test((name || "").trim())) return name.trim();
  return `CP${order}`;
}

// ── Main deterministic parser ─────────────────────────────────────────────────
function parseCheckpointTableDeterministic(rows) {
  if (!rows || rows.length < 2) return null;

  // Detect delimiter from first few rows joined
  const sample = rows.slice(0, 5).map(r => Array.isArray(r) ? r.join("\t") : r);
  const delim = detectDelimiter(sample);

  // If rows are already parsed (arrays) — skip re-parsing
  let parsedRows = rows;
  if (typeof rows[0] === "string") {
    const lines = rows.filter(l => l.trim());
    const { headers, rows: dataRows } = detectTableStructure(lines, delim);
    if (!headers.length) return null;
    parsedRows = [headers, ...dataRows];
  } else {
    let bestIdx = 0, bestScore = -1;
    for (let i = 0; i < Math.min(5, rows.length); i++) {
      const s = scoreHeaderLine(rows[i], i, rows);
      if (s > bestScore) { bestScore = s; bestIdx = i; }
    }
    if (bestScore >= 20) {
      const headers = rows[bestIdx];
      const dataRows = rows.slice(bestIdx + 1).filter(r =>
        Array.isArray(r) && r.some(c => String(c || "").trim()) && Math.abs(r.length - headers.length) <= 2
      );
      parsedRows = [headers, ...dataRows];
    }
  }

  const headers = parsedRows[0];
  const dataRows = parsedRows.slice(1).filter(r => Array.isArray(r) ? r.some(c => c.trim()) : r.trim());

  // Map headers → fields
  const colMap = {};
  headers.forEach((h, i) => {
    const field = mapHeader(h);
    if (field && !(field in colMap)) colMap[field] = i; // first match wins
  });

  // Resolve ambiguous elevation columns using data pattern detection
  if (colMap._elevGainAmbiguous !== undefined && colMap.cumulativeElevGain === undefined && colMap.segmentElevGain === undefined) {
    const vals = dataRows.map(r => r[colMap._elevGainAmbiguous] || "");
    const type = autoDetectElevationType(vals);
    colMap[type === "cumulative" ? "cumulativeElevGain" : "segmentElevGain"] = colMap._elevGainAmbiguous;
    delete colMap._elevGainAmbiguous;
  }
  if (colMap._elevLossAmbiguous !== undefined && colMap.cumulativeElevLoss === undefined && colMap.segmentElevLoss === undefined) {
    const vals = dataRows.map(r => r[colMap._elevLossAmbiguous] || "");
    const type = autoDetectElevationType(vals);
    colMap[type === "cumulative" ? "cumulativeElevLoss" : "segmentElevLoss"] = colMap._elevLossAmbiguous;
    delete colMap._elevLossAmbiguous;
  }

  if (colMap.name === undefined || colMap.distanceFromStartKm === undefined) return null;

  const get = (row, field) => colMap[field] !== undefined ? (row[colMap[field]] || "").trim() : "";

  const raw = dataRows.map((row, i) => {
    const svc = parseServicesFieldV2(get(row, "services"));
    return {
      _i: i,
      name:               get(row, "name"),
      elevationM:         parseFloat(get(row, "elevationM")) || null,
      distanceFromStartKm: parseFloat(get(row, "distanceFromStartKm")) || 0,
      segmentDistanceKm:  parseFloat(get(row, "segmentDistanceKm")) || null,
      // Store both — segment direct (if "from last CP" column) and cumulative (if "total" column)
      segmentElevGainDirect: parseFloat(get(row, "segmentElevGain")) || null,
      segmentElevLossDirect: parseFloat(get(row, "segmentElevLoss")) || null,
      cumulativeElevGain: parseFloat(get(row, "cumulativeElevGain")) || null,
      cumulativeElevLoss: parseFloat(get(row, "cumulativeElevLoss")) || null,
      cutoffRaw:          get(row, "cutoffArrivalDatetime"),
      cutoffTime:         parseTimeStr(get(row, "cutoffArrivalDatetime")),
      ...svc,
    };
  });

  const total = raw.length;

  return raw.map((cp, i) => {
    const prev = i > 0 ? raw[i - 1] : null;
    // Priority: 1) direct per-segment value, 2) compute from cumulative diff
    const segGain = cp.segmentElevGainDirect != null
      ? cp.segmentElevGainDirect
      : (cp.cumulativeElevGain != null && prev?.cumulativeElevGain != null
          ? Math.round(cp.cumulativeElevGain - prev.cumulativeElevGain) : null);
    const segLoss = cp.segmentElevLossDirect != null
      ? cp.segmentElevLossDirect
      : (cp.cumulativeElevLoss != null && prev?.cumulativeElevLoss != null
          ? Math.round(cp.cumulativeElevLoss - prev.cumulativeElevLoss) : null);
    const segDist = prev != null
      ? Math.round((cp.distanceFromStartKm - prev.distanceFromStartKm) * 10) / 10
      : (cp.segmentDistanceKm || 0);
    const code = assignCode(cp.name, i, total);
    return {
      id:                     `cp_${String(i).padStart(3,"0")}`,
      code,
      name:                   cp.name,
      order:                  i,
      distanceFromStartKm:    cp.distanceFromStartKm,
      segmentDistanceKm:      segDist,
      segmentElevGain:        segGain,
      segmentElevLoss:        segLoss,
      cumulativeElevGain:     cp.cumulativeElevGain,
      cumulativeElevLoss:     cp.cumulativeElevLoss,
      elevationM:             cp.elevationM,
      cutoffArrivalDatetime:  cp.cutoffRaw || null,
      cutoffDepartureDatetime: null,
      hasDroppingBag:         cp.hasDroppingBag,
      hasRealFood:            cp.hasRealFood,
      hasServices:            cp.hasServices,
      services:               cp.services,
      serviceCount:           cp.serviceCount ?? null,
      serviceRaw:             cp.serviceRaw || null,
      assistanceAllowed:      true,
      lat: null, lon: null,
      dataSource:             "deterministic_parse",
    };
  });
}

// ── Parse raw text/file → rows[][] ────────────────────────────────────────────
function parseVerticalCheckpointText(raw) {
  const cells = String(raw || "")
    .split(/\r?\n/)
    .map(v => v.trim())
    .filter(Boolean);
  const headerIdx = cells.findIndex(v => /^point$/i.test(v));
  if (headerIdx === -1) return null;

  const expectedHeaders = [
    /^point$/i,
    /^altitude/i,
    /^dist\s*\(km\)/i,
    /^dist\.\s*inter/i,
    /^elevation\s+gain/i,
    /^elevation\s+loss/i,
    /^fastest$/i,
    /^slowest$/i,
    /^cut\s*off$/i,
    /^services$/i,
  ];
  const headers = cells.slice(headerIdx, headerIdx + expectedHeaders.length);
  if (!expectedHeaders.every((pattern, i) => pattern.test(headers[i] || ""))) return null;

  const values = cells.slice(headerIdx + expectedHeaders.length);
  const rows = [];
  let i = 0;
  const isNumber = v => /^-?\d+(\.\d+)?$/.test(String(v || ""));
  const isTime = v => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+\d{1,2}:\d{2}\s*(AM|PM)$/i.test(String(v || ""));
  const isService = v => /^\+\d+$/.test(String(v || ""));

  while (i < values.length) {
    const name = values[i++];
    if (!name) break;
    const numeric = values.slice(i, i + 5);
    if (numeric.length < 5 || !numeric.every(isNumber)) break;
    i += 5;
    const fastest = values[i++];
    const slowest = values[i++];
    if (!isTime(fastest) || !isTime(slowest)) break;

    let cutoff = "";
    let services = "";
    if (i < values.length && isTime(values[i])) cutoff = values[i++];
    if (i < values.length && isService(values[i])) services = values[i++];

    rows.push([
      name,
      numeric[0],
      numeric[1],
      numeric[2],
      numeric[3],
      numeric[4],
      fastest,
      slowest,
      cutoff,
      services,
    ]);
  }

  return rows.length ? [headers, ...rows] : null;
}

function normalizeCheckpointList(cps, source = "ai_parsed") {
  const rows = Array.isArray(cps) ? cps : [];
  return rows.map((cp, i) => {
    const distanceFromStartKm = toNumberOrNull(cp.distanceFromStartKm) ?? (i === 0 ? 0 : null);
    const code = String(cp.code || assignCode(cp.name, i, rows.length)).trim();
    return {
      ...cp,
      id: cp.id || `cp_${String(i).padStart(3, "0")}`,
      code,
      name: cp.name || code,
      order: Number.isFinite(Number(cp.order)) ? Number(cp.order) : i,
      distanceFromStartKm,
      segmentDistanceKm: toNumberOrNull(cp.segmentDistanceKm),
      segmentElevGain: toNumberOrNull(cp.segmentElevGain),
      segmentElevLoss: toNumberOrNull(cp.segmentElevLoss),
      cumulativeElevGain: toNumberOrNull(cp.cumulativeElevGain),
      cumulativeElevLoss: toNumberOrNull(cp.cumulativeElevLoss),
      elevationM: toNumberOrNull(cp.elevationM),
      cutoffArrivalDatetime: cp.cutoffArrivalDatetime || null,
      cutoffDepartureDatetime: cp.cutoffDepartureDatetime || null,
      hasOfficialCutoff: Boolean(cp.hasOfficialCutoff || cp.cutoffArrivalDatetime),
      hasDroppingBag: Boolean(cp.hasDroppingBag),
      hasRealFood: Boolean(cp.hasRealFood),
      hasServices: Boolean(cp.hasServices || cp.hasRealFood || cp.hasDroppingBag || cp.services?.length),
      services: Array.isArray(cp.services) ? cp.services : [],
      assistanceAllowed: cp.assistanceAllowed !== false,
      lat: toNumberOrNull(cp.lat),
      lon: toNumberOrNull(cp.lon),
      dataSource: cp.dataSource || source,
    };
  }).sort((a, b) => a.order - b.order);
}

function validateCheckpointImport(cps, race) {
  const warnings = [];
  const errors = [];
  if (!cps.length) errors.push("No checkpoints parsed.");

  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i];
    if (!cp.name) warnings.push(`CP ${i + 1}: missing name.`);
    if (cp.distanceFromStartKm == null) warnings.push(`${cp.code || cp.id}: missing cumulative distance.`);
    if (i > 0 && cp.distanceFromStartKm != null && cps[i - 1].distanceFromStartKm != null && cp.distanceFromStartKm < cps[i - 1].distanceFromStartKm) {
      errors.push(`${cp.code || cp.id}: distance decreases from previous checkpoint.`);
    }
  }

  const lastDistance = cps[cps.length - 1]?.distanceFromStartKm;
  if (race?.distanceKm && lastDistance != null) {
    const diff = Math.abs(Number(race.distanceKm) - Number(lastDistance));
    if (diff > Math.max(1, Number(race.distanceKm) * 0.03)) {
      warnings.push(`Finish distance ${lastDistance}km differs from race distance ${race.distanceKm}km.`);
    }
  }

  const cutoffCount = cps.filter(cp => cp.cutoffArrivalDatetime).length;
  if (cps.length > 2 && cutoffCount === 0) warnings.push("No cutoff times found.");
  const serviceCount = cps.filter(cp => cp.hasServices).length;

  return {
    errors,
    warnings,
    stats: {
      checkpoints: cps.length,
      cutoffCount,
      serviceCount,
      lastDistance: lastDistance ?? null,
    },
  };
}

function parseRawToRows(raw, filename) {
  const fname = (filename || "").toLowerCase();
  const verticalRows = parseVerticalCheckpointText(raw);
  if (verticalRows) return verticalRows;

  if (fname.endsWith(".html") || fname.endsWith(".htm")) {
    const div = document.createElement("div");
    div.innerHTML = raw;
    const rows = [];
    div.querySelectorAll("tr").forEach(tr => {
      const cells = [...tr.querySelectorAll("td,th")]
        .map(c => c.textContent.replace(/\u00a0/g, " ").trim());
      if (cells.some(c => c.length > 0)) rows.push(cells);
    });
    return rows;
  }

  // For CSV/TSV/text — return as string lines, let parser detect delimiter
  const lines = raw.split(/\r?\n/).filter(l => l.trim());
  const delim = detectDelimiter(lines);
  return lines.map(l => parseLineToCells(l, delim));
}

// ── Resolve cutoff times → ISO datetime (monotonic) ──────────────────────────
const DOW_MAP = { Mon:0, Tue:1, Wed:2, Thu:3, Fri:4, Sat:5, Sun:6 };

function resolveCutoffDatetimes(checkpoints, raceStartIso) {
  if (!raceStartIso) return checkpoints;

  // Work entirely with "minutes since race start day 00:00" to avoid timezone issues
  // Parse "2026-10-17T04:00" → { year:2026, month:10, day:17, totalMins: 4*60+0 }
  function parseLocalIso(iso) {
    const [datePart, timePart] = iso.split("T");
    const [y, mo, d] = datePart.split("-").map(Number);
    const [h, mi] = (timePart || "00:00").split(":").map(Number);
    return { y, mo, d, h, mi, totalMins: h * 60 + mi };
  }

  // Add minutes to a local datetime object
  function addMins(dt, mins) {
    let totalMins = dt.h * 60 + dt.mi + mins;
    let days = Math.floor(totalMins / 1440);
    totalMins = totalMins % 1440;
    if (totalMins < 0) { totalMins += 1440; days--; }
    const h = Math.floor(totalMins / 60);
    const mi = totalMins % 60;
    // Add days to date
    const base = new Date(dt.y, dt.mo - 1, dt.d + days);
    return { y: base.getFullYear(), mo: base.getMonth()+1, d: base.getDate(), h, mi };
  }

  // Format to ISO string without timezone
  function toIso(dt) {
    return dt.y + "-" +
      String(dt.mo).padStart(2,"0") + "-" +
      String(dt.d).padStart(2,"0") + "T" +
      String(dt.h).padStart(2,"0") + ":" +
      String(dt.mi).padStart(2,"0") + ":00";
  }

  function parseDurationHours(raw) {
    const text = String(raw || "").trim().toLowerCase();
    const match = text.match(/^(\d+(?:[.,]\d+)?)\s*(?:h|hr|hrs|hour|hours)$/i);
    return match ? Number(match[1].replace(",", ".")) : null;
  }

  function normalizeCutoffRaw(raw) {
    return String(raw || "")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function absoluteMinutes(dt) {
    return new Date(dt.y, dt.mo - 1, dt.d, dt.h, dt.mi).getTime() / 60000;
  }

  // Get day-of-week (0=Mon...6=Sun) for a local datetime
  function getDow(dt) {
    const jsDay = new Date(dt.y, dt.mo - 1, dt.d).getDay(); // 0=Sun,1=Mon...
    return (jsDay + 6) % 7; // convert to Mon=0...Sun=6
  }

  const DOW = { mon:0,tue:1,wed:2,thu:3,fri:4,sat:5,sun:6 };
  const raceStart = parseLocalIso(raceStartIso);
  let last = { ...raceStart };

  return checkpoints.map(cp => {
    const raw = normalizeCutoffRaw(cp.cutoffArrivalDatetime);
    if (!raw) return cp;
    // START row: cutoff = race start time = DNS announcement, not a barrier
    if (cp.code === "START" || cp.order === 0) return { ...cp, cutoffArrivalDatetime: null };
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw)) return cp;

    const durationHours = parseDurationHours(raw);
    if (durationHours != null) {
      const candidate = addMins(raceStart, Math.round(durationHours * 60));
      last = { ...candidate };
      return { ...cp, cutoffArrivalDatetime: toIso(candidate), cutoffTimeStr: raw };
    }

    // Parse "HH:MM" or "Fri 10:00 PM" etc.
    let targetH, targetMi, targetDow = null;

    const mDow = raw.match(/^(Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)\s+(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    const mTime = raw.match(/^(\d{1,2}):(\d{2})$/);

    if (mDow) {
      const dayKey = mDow[1].toLowerCase().slice(0,3);
      targetDow = DOW[dayKey];
      targetH = parseInt(mDow[2]);
      targetMi = parseInt(mDow[3]);
      const ampm = (mDow[4] || "").toUpperCase();
      if (ampm === "PM" && targetH !== 12) targetH += 12;
      else if (ampm === "AM" && targetH === 12) targetH = 0;
    } else if (mTime) {
      targetH = parseInt(mTime[1]);
      targetMi = parseInt(mTime[2]);
    } else {
      return cp;
    }

    // Find next occurrence >= last
    // Start from last's date, set to target time
    let candidate = { y: last.y, mo: last.mo, d: last.d, h: targetH, mi: targetMi };

    if (targetDow !== null) {
      // Advance to correct day-of-week
      const lastDow = getDow(last);
      let daysAhead = (targetDow - lastDow + 7) % 7;
      if (daysAhead > 0) {
        const base = new Date(last.y, last.mo - 1, last.d + daysAhead);
        candidate = { y: base.getFullYear(), mo: base.getMonth()+1, d: base.getDate(), h: targetH, mi: targetMi };
      }
    }

    // Ensure candidate >= last (monotonic)
    const lastMins = absoluteMinutes(last);
    const candMins = absoluteMinutes(candidate);
    if (candMins < lastMins) {
      // Advance to the next valid occurrence.
      const advanceDays = targetDow !== null ? 7 : 1;
      const base = new Date(candidate.y, candidate.mo - 1, candidate.d + advanceDays);
      candidate = { y: base.getFullYear(), mo: base.getMonth()+1, d: base.getDate(), h: targetH, mi: targetMi };
    }

    last = { ...candidate };
    return { ...cp, cutoffArrivalDatetime: toIso(candidate), cutoffTimeStr: raw };
  });
}


function hasResolvableCutoffs(cps) {
  return cps.some(cp =>
    cp.cutoffArrivalDatetime &&
    (/^(Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)/i.test(cp.cutoffArrivalDatetime) ||
     /^\d{1,2}:\d{2}$/.test(cp.cutoffArrivalDatetime) ||
     /^\d+(?:[.,]\d+)?\s*(?:h|hr|hrs|hour|hours)$/i.test(cp.cutoffArrivalDatetime))
  );
}

function formatCheckpointCutoffPreview(value) {
  if (!value) return "—";
  const text = String(value);
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return text;
  return `${match[2]}-${match[3]} ${match[4]}:${match[5]}`;
}

function formatCheckpointServicesPreview(cp) {
  if (cp.serviceProfileId && Array.isArray(cp.services) && cp.services.length) return cp.services.join(", ");
  if (cp.serviceCount != null) return `+${cp.serviceCount}`;
  if (cp.serviceRaw) return cp.serviceRaw;
  if (cp.hasRealFood) return "FOOD";
  if (cp.hasDroppingBag) return "BAG";
  if (Array.isArray(cp.services) && cp.services.length) return cp.services.join(", ");
  if (cp.hasServices) return "svc";
  return "—";
}

function asProfileList(importProfiles) {
  const profiles = importProfiles?.profiles;
  if (Array.isArray(profiles)) return profiles.filter(Boolean);
  if (profiles && typeof profiles === "object") return Object.values(profiles).filter(Boolean);
  return [];
}

function findCheckpointServiceProfile(importProfiles, { event, edition, race, checkpoints } = {}) {
  const profiles = asProfileList(importProfiles);
  if (!profiles.length) return null;

  const seriesId = String(event?.seriesId || event?.series || race?.seriesId || "").trim().toLowerCase();
  const haystack = [
    event?.id, event?.nameShort, event?.nameLong, event?.fullName, event?.seriesId,
    edition?.id, edition?.displayName,
    race?.id, race?.name, race?.shortName,
  ].filter(Boolean).join(" ").toLowerCase();

  return profiles.find(profile => {
    const match = profile.match || {};
    const seriesIds = Array.isArray(match.seriesIds) ? match.seriesIds : [];
    if (seriesId && seriesIds.some(id => String(id).toLowerCase() === seriesId)) return true;

    const keywords = Array.isArray(match.keywords) ? match.keywords : [];
    if (keywords.some(keyword => {
      const key = String(keyword || "").trim().toLowerCase();
      return key && haystack.includes(key);
    })) return true;

    return match.serviceCountOnly === true &&
      Array.isArray(checkpoints) &&
      checkpoints.some(cp => cp.serviceCount != null);
  }) || null;
}

function applyCheckpointServiceProfile(cps, profile) {
  if (!profile?.serviceCounts) return cps;
  return cps.map(cp => {
    if (cp.serviceCount == null) return cp;
    const key = `+${Number(cp.serviceCount)}`;
    const rule = profile.serviceCounts[key] || profile.serviceCounts[String(cp.serviceCount)];
    if (!rule) return cp;

    const services = Array.isArray(rule.services) ? rule.services.filter(Boolean) : [];
    const hasDroppingBag = rule.hasDroppingBag ?? services.includes("drop_bag");
    const hasRealFood = rule.hasRealFood ?? services.some(s => String(s).includes("meal") || String(s).includes("food"));
    const hasServices = rule.hasServices ?? services.length > 0;
    return {
      ...cp,
      services,
      hasServices: Boolean(hasServices),
      hasRealFood: Boolean(hasRealFood),
      hasDroppingBag: Boolean(hasDroppingBag),
      serviceProfileId: profile.id || null,
      serviceProfileKey: key,
      serviceProfileLabel: rule.label || profile.label || null,
    };
  });
}

function normalizeServiceExtractionRows(rows = []) {
  return (Array.isArray(rows) ? rows : []).map((row, index) => {
    const services = Array.isArray(row.services) ? row.services.filter(Boolean) : [];
    return {
      ...row,
      id: row.id || `service_${String(index).padStart(3, "0")}`,
      code: row.code ? String(row.code).trim() : "",
      name: row.name ? String(row.name).trim() : "",
      order: Number.isFinite(Number(row.order)) ? Number(row.order) : null,
      distanceFromStartKm: toNumberOrNull(row.distanceFromStartKm),
      services,
      hasServices: Boolean(row.hasServices || services.length),
      hasRealFood: Boolean(row.hasRealFood || services.includes("aid_station_warm_meal")),
      hasDroppingBag: Boolean(row.hasDroppingBag || services.includes("drop_bag")),
      assistanceAllowed: row.assistanceAllowed !== false,
      serviceRaw: row.serviceRaw || row.evidence?.sourceText || "",
      serviceEvidence: row.evidence || null,
      dataSource: "ai_service_image",
    };
  });
}

function serviceMatchScore(cp, row, index) {
  let score = 0;
  const cpCode = String(cp.code || "").trim().toLowerCase();
  const rowCode = String(row.code || "").trim().toLowerCase();
  const cpName = String(cp.name || "").trim().toLowerCase();
  const rowName = String(row.name || "").trim().toLowerCase();
  if (cpCode && rowCode && cpCode === rowCode) score += 100;
  if (cpName && rowName && cpName === rowName) score += 80;
  if (cpName && rowName && (cpName.includes(rowName) || rowName.includes(cpName))) score += 45;
  if (row.order != null && Number(cp.order) === Number(row.order)) score += 35;
  if (row.distanceFromStartKm != null && cp.distanceFromStartKm != null && Math.abs(Number(cp.distanceFromStartKm) - Number(row.distanceFromStartKm)) <= 0.5) score += 30;
  if (!rowCode && !rowName && row.order == null && Number(cp.order) === index) score += 15;
  return score;
}

function mergeServiceRowsIntoCheckpoints(existingCps = [], serviceRows = []) {
  const base = Array.isArray(existingCps) && existingCps.length
    ? existingCps
    : serviceRows.map((row, index) => ({
        id: `cp_${String(index).padStart(3, "0")}`,
        code: row.code || assignCode(row.name, index, serviceRows.length),
        name: row.name || row.code || `Service ${index + 1}`,
        order: row.order ?? index,
        distanceFromStartKm: row.distanceFromStartKm,
        segmentDistanceKm: null,
        segmentElevGain: null,
        segmentElevLoss: null,
        cumulativeElevGain: null,
        cumulativeElevLoss: null,
        cutoffArrivalDatetime: null,
        cutoffDepartureDatetime: null,
        lat: null,
        lon: null,
        elevationM: null,
        assistanceAllowed: true,
        dataSource: "ai_service_image",
      }));

  const used = new Set();
  const checkpoints = base.map((cp, cpIndex) => {
    let best = null;
    let bestScore = 0;
    serviceRows.forEach((row, rowIndex) => {
      if (used.has(rowIndex)) return;
      const score = serviceMatchScore(cp, row, cpIndex);
      if (score > bestScore) {
        best = { row, rowIndex };
        bestScore = score;
      }
    });
    if (!best || bestScore < 30) return cp;
    used.add(best.rowIndex);
    const services = [...new Set([...(cp.services || []), ...(best.row.services || [])])];
    return {
      ...cp,
      services,
      hasServices: Boolean(cp.hasServices || best.row.hasServices || services.length),
      hasRealFood: Boolean(cp.hasRealFood || best.row.hasRealFood),
      hasDroppingBag: Boolean(cp.hasDroppingBag || best.row.hasDroppingBag),
      assistanceAllowed: cp.assistanceAllowed !== false && best.row.assistanceAllowed !== false,
      serviceRaw: best.row.serviceRaw || cp.serviceRaw || null,
      serviceEvidence: best.row.serviceEvidence || cp.serviceEvidence || null,
      serviceMergeScore: bestScore,
      serviceImportSource: "ai_service_image",
      dataSource: cp.dataSource || "ai_service_image",
    };
  });
  return {
    checkpoints,
    matchedCount: used.size,
    unmatchedRows: serviceRows.filter((_, index) => !used.has(index)),
  };
}

function Mode2Import({ db, canExtract, canCommit }) {
  const [step, setStep] = useState("select");
  const [events, setEvents] = useState([]);
  const [editions, setEditions] = useState([]);
  const [races, setRacesData] = useState([]);
  const [eventId, setEventId] = useState("");
  const [editionId, setEditionId] = useState("");
  const [raceId, setRaceId] = useState("");
  const [images, setImages] = useState([]);
  const [inputMode, setInputMode] = useState("image");
  const [textInput, setTextInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkpoints, setCheckpoints] = useState([]);
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [error, setError] = useState(null);
  const [parseMethod, setParseMethod] = useState(null); // "deterministic" | "ai"
  const [raceStartIso, setRaceStartIso] = useState("");
  const [cutoffsResolved, setCutoffsResolved] = useState(false);
  const [importProfiles, setImportProfiles] = useState(null);
  const [serviceMergeSummary, setServiceMergeSummary] = useState(null);

  React.useEffect(() => {
    import("../../lib/db/adminDb").then(m => m.getRaceEvents(db)).then(setEvents).catch(() => {});
  }, [db]);

  React.useEffect(() => {
    loadImportProfilesConfig()
      .then(config => setImportProfiles(config || null))
      .catch(() => setImportProfiles(null));
  }, []);

  async function loadEditions(eid) {
    setEventId(eid); setEditionId(""); setRaceId("");
    const m = await import("../../lib/db/adminDb");
    setEditions(await m.getEditions(db, eid));
  }

  async function loadRaces(eid, edid) {
    setEditionId(edid); setRaceId("");
    const m = await import("../../lib/db/adminDb");
    setRacesData(await m.getRaces(db, eid, edid));
  }

  function handleRaceSelect(rid) {
    setRaceId(rid);
    setCutoffsResolved(false);
    setServiceMergeSummary(null);
    const race = races.find(r => r.id === rid);
    if (race && race.startDate && race.startTime) {
      setRaceStartIso(race.startDate + "T" + race.startTime);
    } else {
      setRaceStartIso("");
    }
  }

  // ── Main extract handler ──────────────────────────────────────────────────
  async function handleExtract() {
    if (!raceId) return;
    if ((inputMode === "image" || inputMode === "service_image") && !canExtract) {
      setError("import:write permission required to run AI extraction.");
      return;
    }
    setLoading(true); setError(null); setParseMethod(null); setServiceMergeSummary(null);

    try {
      // ── IMAGE mode → AI ──────────────────────────────────────────────────
      if (inputMode === "image" || inputMode === "service_image") {
        if (images.length === 0) { setError("Upload at least one image"); setLoading(false); return; }
        const base64Images = await Promise.all(
          images.map(file => new Promise((res, rej) => {
            const r = new FileReader();
            r.onload = e => res(e.target.result.split(",")[1]);
            r.onerror = () => rej(new Error("Read failed"));
            r.readAsDataURL(file);
          }))
        );
        const fnResponse = await fetch(
          "https://asia-southeast1-zenx-ultra.cloudfunctions.net/extractRaceData",
          {
            method: "POST",
            headers: await authHeaders(),
            body: JSON.stringify({ images: base64Images, mode: inputMode === "service_image" ? "service_image" : "checkpoints", text: "" }),
          }
        );
        const fnData = await fnResponse.json().catch(() => ({}));
        function extractJsonArray(str) {
          if (!str) return null;
          const s = str.indexOf("["), e = str.lastIndexOf("]");
          if (s === -1 || e <= s) return null;
          try { return JSON.parse(str.slice(s, e + 1)); } catch { return null; }
        }
        const sourceStr = fnData.text || fnData.result || fnData.raw || "";
        const parsed = extractJsonArray(sourceStr);
        if (!parsed) throw new Error(fnData.error || "No JSON array in response");
        if (inputMode === "service_image") {
          const serviceRows = normalizeServiceExtractionRows(parsed);
          const existingCps = await getCheckpoints(db, eventId, editionId, raceId).catch(() => []);
          const mergeResult = mergeServiceRowsIntoCheckpoints(
            checkpoints.length ? checkpoints : existingCps,
            serviceRows
          );
          setCheckpoints(normalizeCheckpointList(mergeResult.checkpoints, "ai_service_image"));
          setServiceMergeSummary({
            extracted: serviceRows.length,
            matchedCount: mergeResult.matchedCount,
            unmatchedRows: mergeResult.unmatchedRows,
            existingCheckpointCount: existingCps.length,
          });
          setParseMethod("ai_service_image");
          setReplaceExisting(false);
          setCutoffsResolved(false);
          setStep("review");
          return;
        }
        // Post-process: compute segments from cumulative
        const cps = Array.isArray(parsed) ? parsed : [];
        const processed = cps.map((cp, i) => {
          const prev = i > 0 ? cps[i - 1] : null;
          // If AI already provided segmentElevGain directly → use it
          // Only compute from cumulative if segmentElevGain is null/missing
          const hasDirect = cp.segmentElevGain != null && cp.segmentElevGain !== 0;
          if (hasDirect) return cp; // trust AI direct value
          // Compute from cumulative
          const cumGain = cp.cumulativeElevGain;
          const cumLoss = cp.cumulativeElevLoss;
          const prevCumGain = prev ? (prev.cumulativeElevGain ?? null) : 0;
          const prevCumLoss = prev ? (prev.cumulativeElevLoss ?? null) : 0;
          return {
            ...cp,
            segmentElevGain: cumGain != null && prevCumGain != null ? Math.round(cumGain - prevCumGain) : null,
            segmentElevLoss: cumLoss != null && prevCumLoss != null ? Math.round(cumLoss - prevCumLoss) : null,
          };
        });
        const normalized = normalizeCheckpointList(processed, "ai_parsed");
        const serviceProfile = findCheckpointServiceProfile(importProfiles, {
          event: selectedEvent,
          edition: selectedEdition,
          race: selectedRace,
          checkpoints: normalized,
        });
        setCheckpoints(applyCheckpointServiceProfile(normalized, serviceProfile));
        setParseMethod("ai");
        setCutoffsResolved(false);
        setStep("review");
        return;
      }

      // ── TEXT / FILE mode → Deterministic parser ──────────────────────────
      let rawText = "";
      let filename = "";

      if (inputMode === "text") {
        rawText = textInput.trim();
        filename = "input.csv"; // treat as CSV-like
      } else if (inputMode === "file") {
        if (images.length === 0) { setError("Upload a file"); setLoading(false); return; }
        const file = images[0];
        filename = file.name;
        rawText = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error("File read failed"));
          reader.onload = e => resolve(e.target.result);
          const enc = filename.toLowerCase().endsWith(".htm") || filename.toLowerCase().endsWith(".html") || filename.toLowerCase().endsWith(".csv")
            ? "windows-1252" : "utf-8";
          reader.readAsText(file, enc);
        });
      }

      if (!rawText) { setError("No input provided"); setLoading(false); return; }

      // Parse to rows
      const rows = parseRawToRows(rawText, filename);
      if (rows.length < 2) { setError("Could not parse table — need at least header + 1 data row"); setLoading(false); return; }

      // Deterministic parse
      const result = parseCheckpointTableDeterministic(rows);
      if (!result) {
        setError(`Could not detect required columns (name, distance). Headers found: ${rows[0].join(", ")}`);
        setLoading(false); return;
      }

      const normalized = normalizeCheckpointList(result, "deterministic_parse");
      const serviceProfile = findCheckpointServiceProfile(importProfiles, {
        event: selectedEvent,
        edition: selectedEdition,
        race: selectedRace,
        checkpoints: normalized,
      });
      setCheckpoints(applyCheckpointServiceProfile(normalized, serviceProfile));
      setParseMethod("deterministic");
      setCutoffsResolved(false);
      setStep("review");

    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleImport() {
    if (!raceId || checkpoints.length === 0) return;
    if (!canCommit) {
      setError("import:write and races:write permissions required to import checkpoints.");
      return;
    }
    if (
      parseMethod === "ai_service_image" &&
      serviceMergeSummary &&
      serviceMergeSummary.extracted > 0 &&
      serviceMergeSummary.matchedCount === 0
    ) {
      setError("Service image import has zero matched rows. Import checkpoints first or use clearer CP codes/names.");
      return;
    }
    setLoading(true); setError(null);
    try {
      await writeAiCheckpoints(db, eventId, editionId, raceId, checkpoints, replaceExisting);
      setStep("done");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const selectedRace = races.find(r => r.id === raceId);
  const selectedEvent = events.find(e => e.id === eventId);
  const selectedEdition = editions.find(e => e.id === editionId);
  const activeServiceProfile = findCheckpointServiceProfile(importProfiles, {
    event: selectedEvent,
    edition: selectedEdition,
    race: selectedRace,
  });
  const checkpointValidation = validateCheckpointImport(checkpoints, selectedRace);
  const serviceMergeHealth = summarizeServiceMerge(serviceMergeSummary);
  const serviceMergeBlocking = parseMethod === "ai_service_image" && serviceMergeHealth.zeroMatchBlocked;

  return (
    <div style={S.root}>
      {/* Race selector */}
      {step === "select" && (
        <div style={{ marginBottom: "var(--z-space-4)" }}>
          <ReadOnlyNotice canExtract={canExtract} canCommit={canCommit} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "var(--z-space-3)", marginBottom: "var(--z-space-3)" }}>
            <div style={S.formGroup}>
              <label style={S.label}>Event</label>
              <select style={S.input} value={eventId} onChange={e => loadEditions(e.target.value)}>
                <option value="">— select event —</option>
                {events.map(ev => <option key={ev.id} value={ev.id}>{ev.nameShort}</option>)}
              </select>
            </div>
            <div style={S.formGroup}>
              <label style={S.label}>Edition</label>
              <select style={S.input} value={editionId} onChange={e => loadRaces(eventId, e.target.value)} disabled={!eventId}>
                <option value="">— select edition —</option>
                {editions.map(ed => <option key={ed.id} value={ed.id}>{ed.displayName}</option>)}
              </select>
            </div>
            <div style={S.formGroup}>
              <label style={S.label}>Race</label>
              <select style={S.input} value={raceId} onChange={e => handleRaceSelect(e.target.value)} disabled={!editionId}>
                <option value="">— select race —</option>
                {races.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
          </div>

          {selectedRace && (
            <div style={{ fontSize: 12, color: T.inkMuted, marginBottom: "var(--z-space-35)" }}>
              Selected: <strong style={{ color: T.ink }}>{selectedRace.name}</strong>
              {" · "}{selectedRace.distanceKm}km
              {" · "}{selectedRace.totalCutoffHrs}h cutoff
              {selectedRace.dataPhase && (
                <span style={{
                  marginLeft: 8, padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)", fontSize: 10,
                  fontFamily: T.fontMono, fontWeight: 700, letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  background: selectedRace.dataPhase === "announced" ? T.skyBg : T.summitBg,
                  color: selectedRace.dataPhase === "announced" ? T.sky : T.summit,
                  border: `1px solid ${selectedRace.dataPhase === "announced" ? T.skyBorder : T.summitBorder}`,
                }}>{selectedRace.dataPhase.replace("_", " ")}</span>
              )}
              {activeServiceProfile && (
                <span style={{
                  marginLeft: 8, padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)", fontSize: 10,
                  fontFamily: T.fontMono, fontWeight: 700, letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  background: T.glacierBg,
                  color: T.glacier,
                  border: `1px solid ${T.glacierBorder}`,
                }}>{activeServiceProfile.label || activeServiceProfile.id}</span>
              )}
            </div>
          )}

          {raceId && (
            <>
              {/* Input mode tabs */}
              <div style={{ display: "flex", gap: "var(--z-space-15)", marginBottom: "var(--z-space-35)" }}>
                {[
                  { id: "service_image", label: "SERVICE IMAGE", hint: "JPG/PNG service icons" },
                  { id: "image", label: "IMAGE",      hint: "JPG/PNG — uses AI vision" },
                  { id: "text",  label: "PASTE TEXT",  hint: "Copy from website — instant parse" },
                  { id: "file",  label: "FILE",         hint: "CSV / HTML / TSV — instant parse" },
                ].map(tab => {
                  const active = inputMode === tab.id;
                  return (
                    <button key={tab.id}
                      onClick={() => { setInputMode(tab.id); setImages([]); setTextInput(""); setError(null); setServiceMergeSummary(null); }}
                      title={tab.hint}
                      style={{
                        padding: "var(--z-space-15) var(--z-space-3)", borderRadius: "var(--z-radius-sm)", cursor: "pointer",
                        fontFamily: T.fontMono, fontSize: 10, fontWeight: 700,
                        letterSpacing: "0.10em",
                        background: active ? T.summitBg : "transparent",
                        border: `1px solid ${active ? T.summitBorder : T.border}`,
                        color: active ? T.summit : T.inkSubtle,
                        transition: "all 0.12s",
                      }}
                    >{tab.label}</button>
                  );
                })}
                {inputMode !== "image" && inputMode !== "service_image" && (
                  <span style={{
                    marginLeft: 4, fontSize: 10, color: T.glacier,
                    fontFamily: T.fontMono, alignSelf: "center",
                  }}>⚡ instant · $0</span>
                )}
              </div>

              {/* Image mode */}
              {(inputMode === "image" || inputMode === "service_image") && (
                <Dropzone
                  accept="image/jpeg,image/png,image/webp"
                  label={inputMode === "service_image" ? "Drop service / aid-station image (JPG/PNG)" : "Drop cut-off table image (JPG/PNG)"}
                  onFile={f => setImages(prev => [...prev.slice(0, 2), f])}
                />
              )}

              {/* Text paste mode */}
              {inputMode === "text" && (
                <div style={{ marginBottom: "var(--z-space-2)" }}>
                  <div style={{ fontSize: 11, color: T.inkSubtle, marginBottom: "var(--z-space-15)", fontFamily: T.fontBody }}>
                    Paste the checkpoint table (with header row). Works with any tab/comma separated format.
                  </div>
                  <textarea
                    value={textInput}
                    onChange={e => setTextInput(e.target.value)}
                    placeholder={"Point\tAltitude (M)\tDist (km)\tElevation gain (M)\tCut Off\n---\nChamonix\t1043\t0\t0\t\nSaint-Gervais\t811\t22.9\t1078\tFri 10:00 PM"}
                    style={{
                      ...S.textarea, minHeight: 180, fontSize: 11,
                      fontFamily: T.fontMono,
                    }}
                  />
                  {textInput.length > 0 && (
                    <div style={{ fontSize: 11, color: T.inkSubtle, marginTop: "var(--z-space-1)" }}>
                      {textInput.split("\n").length} lines · {textInput.length} chars
                    </div>
                  )}
                </div>
              )}

              {/* File mode */}
              {inputMode === "file" && (
                <>
                  <div style={{ fontSize: 11, color: T.inkSubtle, marginBottom: "var(--z-space-15)" }}>
                    CSV, HTML (.htm), or TSV exported from spreadsheet or race website.
                  </div>
                  <Dropzone
                    accept=".csv,.tsv,.html,.htm,.txt"
                    label="Drop file (CSV / HTML / TSV)"
                    onFile={f => setImages([f])}
                  />
                  {images.length > 0 && (
                    <div style={{ fontSize: 12, color: T.glacier, marginBottom: "var(--z-space-2)" }}>
                      {images[0].name} ({(images[0].size / 1024).toFixed(1)} KB)
                    </div>
                  )}
                </>
              )}

              {/* Replace existing checkbox */}
              <label style={{ ...S.label, cursor: "pointer", display: "flex", alignItems: "center", gap: "var(--z-space-15)", marginTop: "var(--z-space-25)" }}>
                <input type="checkbox" checked={replaceExisting} onChange={e => setReplaceExisting(e.target.checked)} />
                Replace existing checkpoints (recommended)
              </label>

              {error && <div style={{ color: T.blood, fontSize: 12, margin: "var(--z-space-2) var(--z-space-0)" }}>⚠ {error}</div>}

              <button
                style={{ ...S.btn, ...S.btnPrimary, marginTop: "var(--z-space-25)" }}
                onClick={handleExtract}
                disabled={loading ||
                  ((inputMode === "image" || inputMode === "service_image") && !canExtract) ||
                  ((inputMode === "image" || inputMode === "service_image") && images.length === 0) ||
                  (inputMode === "text" && !textInput.trim()) ||
                  (inputMode === "file" && images.length === 0)
                }
              >
                {loading
                  ? ((inputMode === "image" || inputMode === "service_image") ? "Extracting with AI..." : "Parsing...")
                  : (inputMode === "service_image" ? "Extract Services with AI" : inputMode === "image" ? "Extract with AI" : "Parse Checkpoints")}
              </button>
            </>
          )}
        </div>
      )}

      {/* Review */}
      {step === "review" && (
        <div>
          <div style={{ fontSize: 12, marginBottom: "var(--z-space-25)", display: "flex", alignItems: "center", gap: "var(--z-space-25)" }}>
            <span style={{ color: T.inkMuted }}>
              Extracted <strong style={{ color: T.ink }}>{checkpoints.length}</strong> checkpoints — review before importing:
            </span>
            {parseMethod === "deterministic" && (
              <span style={{
                fontSize: 10, padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)",
                fontFamily: T.fontMono, fontWeight: 700, letterSpacing: "0.1em",
                background: T.glacierBg, color: T.glacier, border: `1px solid ${T.glacierBorder}`,
              }}>⚡ DETERMINISTIC</span>
            )}
            {parseMethod === "ai" && (
              <span style={{
                fontSize: 10, padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)",
                fontFamily: T.fontMono, fontWeight: 700, letterSpacing: "0.1em",
                background: T.skyBg, color: T.sky, border: `1px solid ${T.skyBorder}`,
              }}>AI VISION</span>
            )}
            {parseMethod === "ai_service_image" && (
              <span style={{
                fontSize: 10, padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)",
                fontFamily: T.fontMono, fontWeight: 700, letterSpacing: "0.1em",
                background: T.glacierBg, color: T.glacier, border: `1px solid ${T.glacierBorder}`,
              }}>AI SERVICE MERGE</span>
            )}
          </div>

          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: "var(--z-space-2)",
            marginBottom: "var(--z-space-3)",
          }}>
            {[
              ["CPs", checkpointValidation.stats.checkpoints],
              ["Finish km", checkpointValidation.stats.lastDistance ?? "-"],
              ["Cutoffs", checkpointValidation.stats.cutoffCount],
              ["Services", checkpointValidation.stats.serviceCount],
            ].map(([label, value]) => (
              <div key={label} style={{
                background: T.surfaceInset,
                border: `1px solid ${T.border}`,
                borderRadius: "var(--z-radius-sm)",
                padding: "var(--z-space-2) var(--z-space-25)",
              }}>
                <div style={{ fontFamily: T.fontMono, fontSize: 9, color: T.inkFaint, letterSpacing: "0.12em", textTransform: "uppercase" }}>{label}</div>
                <div style={{ fontFamily: T.fontDisplay, fontSize: 18, fontWeight: 700, color: T.ink }}>{value}</div>
              </div>
            ))}
          </div>

          {(checkpointValidation.errors.length > 0 || checkpointValidation.warnings.length > 0) && (
            <div style={{
              background: checkpointValidation.errors.length ? T.bloodBg : T.summitBg,
              border: `1px solid ${checkpointValidation.errors.length ? T.bloodBorder : T.summitBorder}`,
              borderRadius: "var(--z-radius-md)",
              padding: "var(--z-space-25) var(--z-space-3)",
              marginBottom: "var(--z-space-3)",
              fontSize: 12,
              color: checkpointValidation.errors.length ? T.blood : T.summit,
              lineHeight: 1.5,
            }}>
              {[...checkpointValidation.errors, ...checkpointValidation.warnings].slice(0, 5).map((msg, i) => (
                <div key={i}>{checkpointValidation.errors.includes(msg) ? "ERROR" : "WARN"} - {msg}</div>
              ))}
            </div>
          )}

          {parseMethod === "ai_service_image" && serviceMergeSummary && (
            <div style={{
              background: serviceMergeBlocking ? T.bloodBg : serviceMergeSummary.unmatchedRows.length ? T.summitBg : T.glacierBg,
              border: `1px solid ${serviceMergeBlocking ? T.bloodBorder : serviceMergeSummary.unmatchedRows.length ? T.summitBorder : T.glacierBorder}`,
              borderRadius: "var(--z-radius-md)",
              padding: "var(--z-space-25) var(--z-space-3)",
              marginBottom: "var(--z-space-3)",
              fontSize: 12,
              color: serviceMergeBlocking ? T.blood : serviceMergeSummary.unmatchedRows.length ? T.summit : T.glacier,
              lineHeight: 1.5,
            }}>
              <div style={{ fontWeight: 700, marginBottom: "var(--z-space-1)" }}>
                Service image merge: {serviceMergeHealth.matched}/{serviceMergeHealth.extracted} rows matched
              </div>
              {serviceMergeSummary.existingCheckpointCount === 0 && (
                <div>WARN - No existing checkpoints were found; service rows were converted into provisional checkpoint rows.</div>
              )}
              {serviceMergeBlocking && (
                <div>ERROR - No service rows matched checkpoints. Check CP codes/names or import checkpoints first.</div>
              )}
              {serviceMergeSummary.unmatchedRows.length > 0 && !serviceMergeBlocking && (
                <div>
                  WARN - Unmatched service rows: {serviceMergeSummary.unmatchedRows.slice(0, 4).map(row => row.code || row.name || row.id).join(", ")}
                  {serviceMergeSummary.unmatchedRows.length > 4 ? "..." : ""}
                </div>
              )}
            </div>
          )}

          {/* Resolve cutoff datetimes */}
          {hasResolvableCutoffs(checkpoints) && !cutoffsResolved && (
            <div style={{
              background: T.summitBg, border: "1px solid " + T.summitBorder,
              borderRadius: "var(--z-radius-md)", padding: "var(--z-space-3) var(--z-space-35)", marginBottom: "var(--z-space-3)",
            }}>
              <div style={{ fontSize: 12, color: T.summit, fontWeight: 600, marginBottom: "var(--z-space-15)" }}>
                Resolve cutoff dates
              </div>
              <div style={{ fontSize: 11, color: T.inkMuted, marginBottom: "var(--z-space-25)" }}>
                Cutoffs show elapsed hours (16hrs/61.5hrs), clock time, or day-of-week. Enter race start to convert to full ISO datetime:
              </div>
              <div style={{ display: "flex", gap: "var(--z-space-2)", alignItems: "center", flexWrap: "wrap" }}>
                <input
                  type="datetime-local"
                  value={raceStartIso}
                  onChange={e => setRaceStartIso(e.target.value)}
                  style={{
                    background: T.surfaceInset, border: "1px solid " + T.border,
                    borderRadius: "var(--z-radius-sm)", color: T.ink, fontFamily: T.fontMono,
                    fontSize: 12, padding: "var(--z-space-15) var(--z-space-25)", outline: "none",
                    colorScheme: "dark",
                  }}
                />
                <button
                  onClick={() => { setCheckpoints(resolveCutoffDatetimes(checkpoints, raceStartIso)); setCutoffsResolved(true); }}
                  disabled={!raceStartIso}
                  style={{ ...S.btn, ...S.btnPrimary, opacity: raceStartIso ? 1 : 0.5 }}
                >Resolve</button>
                <button
                  onClick={() => setCutoffsResolved(true)}
                  style={{ ...S.btn, ...S.btnSecondary }}
                >Skip</button>
              </div>
            </div>
          )}
          {cutoffsResolved && (
            <div style={{ fontSize: 11, color: T.glacier, fontFamily: T.fontMono,
              padding: "var(--z-space-15) var(--z-space-25)", marginBottom: "var(--z-space-25)",
              background: T.glacierBg, border: "1px solid " + T.glacierBorder, borderRadius: "var(--z-radius-sm)" }}>
              Cutoff times resolved to ISO datetime
            </div>
          )}

          {/* Table header */}
          <div style={{ ...S.cpRow, fontSize: 10, color: T.inkFaint, paddingBottom: "var(--z-space-15)", borderBottom: `1px solid ${T.border}`, fontFamily: T.fontMono, fontWeight: 600, letterSpacing: "0.10em", textTransform: "uppercase" }}>
            <span>Code</span><span>Name</span><span>Km</span><span>Seg D+</span><span>Cutoff</span><span>Services</span>
          </div>

          <div style={{ background: T.surfaceInset, borderRadius: "var(--z-radius-md)", padding: "var(--z-space-1) var(--z-space-25)", marginBottom: "var(--z-space-3)", maxHeight: 380, overflow: "auto" }}>
            {checkpoints.map(cp => (
              <div key={cp.id} style={S.cpRow}>
                <span style={{ fontFamily: T.fontMono, fontWeight: 700, fontSize: 11,
                  color: cp.code === "START" ? T.glacier : cp.code === "FINISH" ? T.summit : T.glacier,
                }}>{cp.code}</span>
                <span style={{ fontSize: 12, color: T.ink }}>{cp.name}</span>
                <span style={{ fontSize: 11, fontFamily: T.fontMono, color: T.inkMuted }}>
                  {cp.distanceFromStartKm || "0"}
                </span>
                <span style={{ fontSize: 11, fontFamily: T.fontMono, color: cp.segmentElevGain ? T.summit : T.inkFaint }}>
                  {cp.segmentElevGain != null ? `+${cp.segmentElevGain}m` : "—"}
                </span>
                <span
                  title={cp.cutoffArrivalDatetime || ""}
                  style={{ fontSize: 11, fontFamily: T.fontMono, fontWeight: cp.cutoffArrivalDatetime ? 600 : 400, color: cp.cutoffArrivalDatetime ? T.ink : T.inkFaint, whiteSpace: "nowrap" }}
                >
                  {formatCheckpointCutoffPreview(cp.cutoffArrivalDatetime)}
                </span>
                <span style={{ fontSize: 10, display: "flex", gap: "var(--z-space-1)", alignItems: "center" }}>
                  {cp.hasRealFood && <span style={{ background: T.glacierBg, color: T.glacier, padding: "var(--z-space-05) var(--z-space-15)", borderRadius: "var(--z-radius-sm)", fontWeight: 700 }}>FOOD</span>}
                  {cp.hasDroppingBag && <span style={{ background: T.skyBg, color: T.sky, padding: "var(--z-space-05) var(--z-space-15)", borderRadius: "var(--z-radius-sm)", fontWeight: 700 }}>BAG</span>}
                  {cp.hasServices && !cp.hasRealFood && !cp.hasDroppingBag && <span title={formatCheckpointServicesPreview(cp)} style={{ color: T.inkMuted }}>{cp.serviceProfileKey || "svc"}</span>}
                  {!cp.hasServices && <span style={{ color: T.inkFaint }}>—</span>}
                </span>
              </div>
            ))}
          </div>

          {error && <div style={{ color: T.blood, fontSize: 12, margin: "var(--z-space-2) var(--z-space-0)" }}>⚠ {error}</div>}
          <div style={{ display: "flex", gap: "var(--z-space-2)" }}>
            <button style={{ ...S.btn, ...S.btnSecondary }} onClick={() => setStep("select")}>← Back</button>
            <button style={{ ...S.btn, ...S.btnPrimary }} onClick={handleImport} disabled={loading || !canCommit || checkpointValidation.errors.length > 0 || serviceMergeBlocking}>
              {loading ? "Importing..." : `Import ${checkpoints.length} Checkpoints`}
            </button>
          </div>
        </div>
      )}

      {step === "done" && (
        <div style={{ color: T.glacier, fontSize: 13 }}>
          ✓ Imported {checkpoints.length} checkpoints
          <div style={{ marginTop: "var(--z-space-2)" }}>
            <button style={{ ...S.btn, ...S.btnSecondary }} onClick={() => { setStep("select"); setCheckpoints([]); setImages([]); setTextInput(""); setError(null); setServiceMergeSummary(null); }}>
              Import Another
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MODE 3: GPX Import
// ─────────────────────────────────────────────────────────────────────────────

function Mode3Import({ db, canCommit }) {
  const [events, setEvents] = useState([]);
  const [editions, setEditions] = useState([]);
  const [races, setRacesData] = useState([]);
  const [existingCps, setExistingCps] = useState([]);
  const [eventId, setEventId] = useState("");
  const [editionId, setEditionId] = useState("");
  const [raceId, setRaceId] = useState("");
  const [gpxFile, setGpxFile] = useState(null);
  const [gpxText, setGpxText] = useState("");
  const [gpxType, setGpxType] = useState(null);
  const [parseResult, setParseResult] = useState(null);
  const [matchResult, setMatchResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState("select"); // select | parsed | done
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState("");

  React.useEffect(() => {
    import("../../lib/db/adminDb").then(m => m.getRaceEvents(db)).then(setEvents).catch(() => {});
  }, [db]);

  async function loadEditions(eid) {
    setEventId(eid); setEditionId(""); setRaceId("");
    const m = await import("../../lib/db/adminDb");
    setEditions(await m.getEditions(db, eid));
  }

  async function loadRaces(eid, edid) {
    setEditionId(edid); setRaceId("");
    const m = await import("../../lib/db/adminDb");
    setRacesData(await m.getRaces(db, eid, edid));
  }

  function handleRaceSelect(rid) {
    setRaceId(rid);
    setCutoffsResolved(false);
    const race = races.find(r => r.id === rid);
    if (race && race.startDate && race.startTime) {
      setRaceStartIso(race.startDate + "T" + race.startTime);
    } else {
      setRaceStartIso("");
    }
  }

  async function loadCps(eid, edid, rid) {
    setRaceId(rid);
    const cps = await getCheckpoints(db, eid, edid, rid);
    setExistingCps(cps);
  }

  async function handleGpxFile(file) {
    setGpxFile(file);
    setParseResult(null);
    setMatchResult(null);
    setError(null);

    try {
      const text = await readFileAsText(file);
      setGpxText(text);
      const type = detectGpxType(text);
      setGpxType(type);

      if (type === "unknown") {
        setError("Could not detect GPX type. File must contain <trkpt> or <wpt> elements.");
        return;
      }

      setLoading(true);
      setProgress("Parsing GPX...");

      if (type === "stations") {
        const result = parseStationsFile(text);
        setParseResult(result);

        if (result.success && existingCps.length > 0) {
          setProgress("Matching waypoints to checkpoints...");
          const matches = matchWaypointsToCps(result.waypoints, existingCps);
          setMatchResult(matches);
        }
      } else {
        // track or mixed — parse as track
        const result = parseTrackFile(text);
        setParseResult(result);
      }

      setStep("parsed");
      setProgress("");
    } catch (e) {
      setError(`Parse error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleApplyTrack() {
    if (!parseResult?.success || !raceId) return;
    if (!canCommit) {
      setError("import:write and races:write permissions required to apply GPX data.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setProgress("Applying GPX track to race...");
      await updateRaceGpxData(db, eventId, editionId, raceId, {
        distanceKm: parseResult.distanceKm,
        elevationGain: parseResult.elevationGain,
        elevationLoss: parseResult.elevationLoss,
        elevationGainMethod: parseResult.elevationGainMethod,
        elevationGainCandidates: parseResult.elevationGainCandidates,
        elevationGainConfidence: parseResult.elevationGainConfidence,
        minElevation: parseResult.minElevation,
        maxElevation: parseResult.maxElevation,
        startLat: parseResult.startLat,
        startLon: parseResult.startLon,
        finishLat: parseResult.finishLat,
        finishLon: parseResult.finishLon,
        trackpointCount: parseResult.trackpointCount,
        elevationProfile: parseResult.elevationProfile || null,
        trackUrl: null, // Storage upload is outside the D3 GPX import scope.
      });
      const latestCps = await getCheckpoints(db, eventId, editionId, raceId);
      setExistingCps(latestCps);
      const cpsWithKm = latestCps.filter(cp => cp.distanceFromStartKm != null);
      if (gpxText && cpsWithKm.length > 0) {
        setProgress("Enriching checkpoint coordinates from track distance...");
        const enrichments = enrichCpsFromTrack(gpxText, cpsWithKm);
        if (enrichments.length > 0) {
          await enrichCheckpointsWithGpx(db, eventId, editionId, raceId, enrichments);
        }
      }
      setStep("done");
    } catch (e) {
      setError(`Apply failed: ${e.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleApplyStations() {
    if (!matchResult || !raceId) return;
    if (!canCommit) {
      setError("import:write and races:write permissions required to apply station matches.");
      return;
    }
    const matched = matchResult.filter(m => m.matchedCpId);
    if (matched.length === 0) {
      setError("No waypoints matched to checkpoints. Check codes.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await enrichCheckpointsWithGpx(
        db, eventId, editionId, raceId,
        matched.map(m => ({
          cpId: m.matchedCpId,
          lat: m.waypoint.lat,
          lon: m.waypoint.lon,
          elevationM: m.waypoint.elevationM,
          gpxWaypointIndex: m.waypoint.index,
          dataSource: "gpx_stations",
        }))
      );
      // Update race dataPhase
      await updateRaceGpxData(db, eventId, editionId, raceId, {
        stationsUrl: null, // Storage upload is outside the D3 GPX import scope.
        distanceKm: parseResult.distanceKm ?? null,
        elevationGain: parseResult.elevationGain ?? null,
      });
      setStep("done");
    } catch (e) {
      setError(`Apply failed: ${e.message}`);
    } finally {
      setLoading(false);
    }
  }

  const selectedRace = races.find(r => r.id === raceId);

  return (
    <div>
      <div style={S.card}>
        <div style={{ fontSize: 13, color: "#E8F2EE", fontWeight: 600, marginBottom: "var(--z-space-1)" }}>Mode 3 — GPX Import</div>
        <div style={{ fontSize: 12, color: "#7FA898", marginBottom: "var(--z-space-4)" }}>
          <strong style={{ color: "#C8DED8" }}>Track file:</strong> Extracts cumulative distance, D+/D-, elevation range, start/finish coords.<br />
          <strong style={{ color: "#C8DED8" }}>Stations file:</strong> Extracts CP waypoints and matches them to existing checkpoints by code.
        </div>
        <ReadOnlyNotice canExtract={true} canCommit={canCommit} />

        {/* Race selector */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "var(--z-space-2)", marginBottom: "var(--z-space-3)" }}>
          <div style={S.formGroup}>
            <label style={S.label}>Event</label>
            <select style={S.input} value={eventId} onChange={e => loadEditions(e.target.value)}>
              <option value="">— select —</option>
              {events.map(ev => <option key={ev.id} value={ev.id}>{ev.nameShort}</option>)}
            </select>
          </div>
          <div style={S.formGroup}>
            <label style={S.label}>Edition</label>
            <select style={S.input} value={editionId} onChange={e => loadRaces(eventId, e.target.value)} disabled={!eventId}>
              <option value="">— select —</option>
              {editions.map(ed => <option key={ed.id} value={ed.id}>{ed.displayName}</option>)}
            </select>
          </div>
          <div style={S.formGroup}>
            <label style={S.label}>Race</label>
            <select style={S.input} value={raceId} onChange={e => loadCps(eventId, editionId, e.target.value)} disabled={!editionId}>
              <option value="">— select —</option>
              {races.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
        </div>

        {selectedRace && (
          <div style={{ fontSize: 12, color: "#A0BEB6", marginBottom: "var(--z-space-3)" }}>
            <strong style={{ color: "#E8F2EE" }}>{selectedRace.name}</strong> · {existingCps.length} checkpoints in DB ·{" "}
            <Badge label={selectedRace.dataPhase} color="#6C7EF0" />
          </div>
        )}

        {step === "select" && (
          <>
            {!raceId && (
              <div style={{
                padding: "var(--z-space-3) var(--z-space-35)", borderRadius: "var(--z-radius-sm)", marginBottom: "var(--z-space-25)",
                background: "rgba(244,184,96,0.08)", border: "1px solid rgba(244,184,96,0.25)",
                fontSize: 12, color: "#F4B860",
              }}>
                ⚠ Select an event, edition, and race above before uploading the GPX file.
              </div>
            )}
            <Dropzone
              accept=".gpx,application/gpx+xml"
              label="Drop .gpx file (track or stations)"
              onFile={file => {
                if (!raceId) {
                  setError("Please select a race first before uploading GPX.");
                  return;
                }
                handleGpxFile(file);
              }}
            />
          </>
        )}

        {loading && <div style={{ color: "#A0BEB6", fontSize: 12 }}>{progress || "Processing..."}</div>}
        {error && <div style={{ color: "#E05555", fontSize: 12 }}>⚠ {error}</div>}

        {/* Track results */}
        {step === "parsed" && parseResult?.success && gpxType === "track" && (
          <div>
            <div style={{ fontSize: 12, color: "#00C896", fontWeight: 600, marginBottom: "var(--z-space-2)" }}>✓ Track parsed ({parseResult.processingTimeMs}ms)</div>
            <div style={{ background: "#0D1622", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-3)", marginBottom: "var(--z-space-3)" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--z-space-15)", fontSize: 12 }}>
                {[
                  ["Distance", `${parseResult.distanceKm} km`],
                  ["D+", `${parseResult.elevationGain} m`],
                  ["D−", `${parseResult.elevationLoss} m`],
                  ["Min elevation", `${parseResult.minElevation} m`],
                  ["Max elevation", `${parseResult.maxElevation} m`],
                  ["Trackpoints", parseResult.trackpointCount.toLocaleString()],
                  ["Start", `${parseResult.startLat?.toFixed(5)}, ${parseResult.startLon?.toFixed(5)}`],
                  ["Finish", `${parseResult.finishLat?.toFixed(5)}, ${parseResult.finishLon?.toFixed(5)}`],
                ].map(([k, v]) => (
                  <div key={k} style={{ ...S.row, justifyContent: "space-between" }}>
                    <span style={{ color: "#7FA898" }}>{k}</span>
                    <span style={{ color: "#E8F2EE", fontWeight: 600 }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>
            {existingCps.length > 0 && (
              <div style={{
                padding: "var(--z-space-2) var(--z-space-25)",
                borderRadius: "var(--z-radius-sm)",
                background: "rgba(79,179,169,0.10)",
                border: "1px solid rgba(79,179,169,0.30)",
                color: "#A0BEB6",
                fontSize: 11,
                marginBottom: "var(--z-space-25)",
              }}>
                Track-distance fallback ready: will enrich {existingCps.filter(cp => cp.distanceFromStartKm != null).length}/{existingCps.length} checkpoints by nearest cumulative GPX distance.
              </div>
            )}
            <button style={{ ...S.btn, ...S.btnPrimary }} onClick={handleApplyTrack} disabled={loading || !canCommit}>
              Apply Track + CP Coordinates
            </button>
          </div>
        )}

        {/* Stations results */}
        {step === "parsed" && parseResult?.success && gpxType === "stations" && (
          <div>
            <div style={{ fontSize: 12, color: "#00C896", fontWeight: 600, marginBottom: "var(--z-space-2)" }}>
              ✓ {parseResult.waypointCount} waypoints parsed
            </div>
            {matchResult && (
              <div style={{ marginBottom: "var(--z-space-3)" }}>
                <div style={{ fontSize: 11, color: "#A0BEB6", marginBottom: "var(--z-space-15)" }}>
                  Matched {matchResult.filter(m => m.matchedCpId).length} / {matchResult.length} to existing CPs:
                </div>
                <div style={{ background: "#0D1622", borderRadius: "var(--z-radius-md)", padding: "var(--z-space-2)", maxHeight: 240, overflow: "auto" }}>
                  {matchResult.map((m, i) => (
                    <div key={i} style={{ ...S.row, justifyContent: "space-between", padding: "var(--z-space-1) var(--z-space-0)", fontSize: 11, borderBottom: "1px solid #1E2D4215" }}>
                      <span style={{ color: "#00C896", fontWeight: 600, width: 80 }}>{m.waypointCode}</span>
                      <span style={{ color: "#A0BEB6", flex: 1 }}>{m.waypoint.name || "—"}</span>
                      <span style={{ color: m.matchedCpId ? "#00C896" : "#E05555" }}>
                        {m.matchedCpId ? `✓ ${m.matchType}` : "unmatched"}
                      </span>
                      <span style={{ color: "#7FA898", width: 120, textAlign: "right" }}>
                        {m.waypoint.lat?.toFixed(4)}, {m.waypoint.lon?.toFixed(4)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {!matchResult && existingCps.length === 0 && (
              <div style={{ fontSize: 12, color: "#EF9F27", marginBottom: "var(--z-space-3)" }}>
                ⚠ No checkpoints in DB for this race. Import checkpoints first (Mode 2), then re-run GPX stations import.
              </div>
            )}
            <button
              style={{ ...S.btn, ...S.btnPrimary }}
              onClick={handleApplyStations}
              disabled={loading || !canCommit || !matchResult || matchResult.filter(m => m.matchedCpId).length === 0}
            >
              Apply {matchResult?.filter(m => m.matchedCpId).length || 0} Matches to Checkpoints
            </button>
          </div>
        )}

        {step === "done" && (
          <div style={{ color: "#00C896", fontSize: 13 }}>
            ✓ GPX data applied. Race doc updated.
            <div style={{ marginTop: "var(--z-space-2)" }}>
              <button style={{ ...S.btn, ...S.btnSecondary }} onClick={() => { setStep("select"); setGpxFile(null); setGpxText(""); setParseResult(null); setMatchResult(null); }}>
                Import Another
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN
// ─────────────────────────────────────────────────────────────────────────────

// ─── ICONS ────────────────────────────────────────────────────────────────────
// MODE 4: Gear Matrix Import
const DEFAULT_GEAR_ALIASES = {
  race_bib: ["race bib", "your own race bib", "so chay", "số chạy"],
  running_pack: ["means of carrying all kit", "race pack", "vest", "hydration vest", "balo", "ba lo"],
  water_container: ["liquid capacity", "water capacity", "1.0l liquid", "0.5l", "1 litre", "1 liter", "túi bình", "binh nuoc"],
  headlamp: ["headlamp", "head torch", "đèn đầu", "den dau"],
  headlamp_backup: ["backup headlamp", "second back up headlamp", "spare headlamp", "đèn đầu dự phòng"],
  headlamp_battery: ["spare batteries", "spare batteries for headlamp", "pin dự phòng", "spare battery"],
  rain_jacket: ["waterproof jacket", "waterproof jacket with hood", "áo khoác không thấm nước"],
  phone_charged: ["mobile phone", "phone with power", "điện thoại di động"],
  emergency_blanket: ["emergency blanket", "foil blanket", "chăn bạc"],
  survival_blanket: ["survival blanket", "bivy sack", "bivvy"],
  food_reserve: ["food", "nutrition", "dinh dưỡng", "dinh duong", "calories"],
  cap_running: ["hat / buff", "cap bandana buff", "hat", "buff", "mũ khăn"],
  whistle: ["whistle", "còi", "coi"],
  first_aid_kit: ["basic first aid kit", "first aid", "sơ cứu", "so cuu"],
  long_leg_trousers: ["long trousers", "leggings", "quần dài", "quan dai"],
  gloves: ["gloves", "găng tay", "gang tay"],
  warm_gloves: ["warm gloves", "waterproof gloves", "thermal gloves"],
  sunscreen: ["sunblock", "sunscreen", "kem chống nắng"],
  sunglasses: ["sunglasses", "kính râm", "kinh ram"],
  gps_watch: ["gps watch", "gpx track loaded", "đồng hồ gps"],
  trail_poles: ["poles", "gậy chạy trail", "gay chay trail"],
  cash: ["cash", "tiền mặt", "tien mat"],
  anti_chafe: ["anti chafing", "anti-chafe", "kem chống trầy"],
  blister_kit: ["tape", "blister", "plasters", "băng dán", "bang dan"],
  powerbank: ["battery pack", "power bank", "sạc dự phòng", "sac du phong"],
  warm_layer_2nd: ["additional top layer", "long sleeve", "áo dài tay dự phòng"],
  rain_pants: ["waterproof pants", "rain pants"],
  beanie: ["beanie", "balaclava", "warm head"],
  saharan_cap: ["saharan cap", "head and neck cover"],
  protective_eyewear: ["protective eyewear", "bad weather eyewear"],
  knife_scissors: ["knife", "scissors"],
  repair_kit: ["repair kit", "sewing kit", "spare laces"],
  dry_sack: ["dry sack", "waterproof bag"],
};

const GEAR_MATRIX_EXAMPLE = `{
  "sourceLabel": "VMM 2025 mandatory kit",
  "rows": [
    {
      "section": "mandatory",
      "item": "Trail running shoes",
      "penaltyType": "dsq",
      "races": { "70km": true, "50km": true, "21km": true, "10km": true }
    },
    {
      "section": "recommended",
      "item": "GPS watch with GPX track loaded",
      "races": { "70km": true, "50km": true, "21km": true, "10km": true }
    },
    {
      "section": "mandatory",
      "item": "1.0L liquid capacity",
      "penaltyType": "dsq",
      "races": { "70km": "1.0L", "50km": "1.0L", "21km": "1.0L", "10km": "0.5L" }
    }
  ],
  "footnotes": {
    "1": "Necessary to pass CP M3 from 12:00.",
    "2": "Sufficient to keep you dry in heavy rain."
  }
}`;

function normalizeGearText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function cellApplies(value) {
  if (value === true) return true;
  if (value === false || value == null) return false;
  const text = String(value).trim().toLowerCase();
  if (!text || ["-", "no", "n", "false", "0", "x"].includes(text)) return false;
  return true;
}

function cellQuantity(value) {
  if (value === true || value == null) return null;
  const text = String(value).trim();
  if (!text || ["✓", "✔", "yes", "true"].includes(text.toLowerCase())) return null;
  return text;
}

function sectionKind(section = "") {
  return normalizeGearText(section).includes("recommend") ? "recommended" : "mandatory";
}

function sectionCondition(section = "", row = {}) {
  const text = normalizeGearText(`${section} ${row.conditionTag || ""}`);
  if (text.includes("hot")) return { condition: "weather", conditionTag: "hot" };
  if (text.includes("cold")) return { condition: "weather", conditionTag: "cold" };
  if (text.includes("weather")) return { condition: "weather", conditionTag: "weather" };
  return { condition: row.condition || null, conditionTag: row.conditionTag || null };
}

function resolveGearItemId(row, gearItems) {
  if (row.itemId && gearItems.some(item => item.id === row.itemId)) {
    return { itemId: row.itemId, confidence: 1, reason: "explicit itemId" };
  }
  const haystack = normalizeGearText([row.item, row.name, row.sourceText].filter(Boolean).join(" "));
  if (!haystack) return { itemId: "", confidence: 0, reason: "empty row" };
  for (const item of gearItems) {
    if (normalizeGearText(item.id) === haystack || normalizeGearText(item.nameEn) === haystack || normalizeGearText(item.nameVi) === haystack) {
      return { itemId: item.id, confidence: 0.98, reason: "catalog exact" };
    }
  }
  for (const [itemId, aliases] of Object.entries(DEFAULT_GEAR_ALIASES)) {
    if (!gearItems.some(item => item.id === itemId)) continue;
    if (aliases.some(alias => haystack.includes(normalizeGearText(alias)))) {
      return { itemId, confidence: 0.9, reason: "alias" };
    }
  }
  for (const item of gearItems) {
    const itemText = normalizeGearText(`${item.nameEn || ""} ${item.nameVi || ""} ${item.id || ""}`);
    const words = itemText.split(/\s+/).filter(w => w.length > 3);
    if (words.length && words.some(word => haystack.includes(word))) {
      return { itemId: item.id, confidence: 0.55, reason: "weak catalog token" };
    }
  }
  return { itemId: "", confidence: 0, reason: "unmapped" };
}

function raceLabels(race) {
  return [
    race.id, race.name, race.displayName, race.shortName, race.raceCategory,
    race.distanceKm != null ? `${race.distanceKm}km` : "",
    race.distanceKm != null ? `${Number(race.distanceKm).toFixed(0)}km` : "",
    race.distanceKm != null ? `${Number(race.distanceKm).toFixed(0)}k` : "",
  ].filter(Boolean).map(normalizeGearText);
}

function resolveRaceColumn(columnLabel, races) {
  const key = normalizeGearText(columnLabel);
  return races.find(race => raceLabels(race).some(label => label === key || label.includes(key) || key.includes(label))) || null;
}

function normalizeGearMatrixPayload(payload) {
  const rows = Array.isArray(payload?.rows) ? payload.rows : [];
  return {
    sourceLabel: payload?.sourceLabel || payload?.label || "Gear Matrix Import",
    sourceUrl: payload?.sourceUrl || null,
    footnotes: payload?.footnotes || {},
    rows: rows.map((row, index) => ({
      sourceRowId: row.sourceRowId || row.id || `gear_row_${String(index + 1).padStart(3, "0")}`,
      section: row.section || row.type || "mandatory",
      item: row.item || row.name || row.sourceText || "",
      itemId: row.itemId || "",
      penaltyType: String(row.penaltyType || row.penalty || "dsq").toLowerCase().includes("time") ? "time"
        : String(row.penaltyType || row.penalty || "dsq").toLowerCase().includes("warn") ? "warn" : "dsq",
      condition: row.condition || null,
      conditionTag: row.conditionTag || null,
      officialNote: row.officialNote || row.note || null,
      officialNoteVi: row.officialNoteVi || row.noteVi || null,
      sourceText: row.sourceText || row.item || row.name || "",
      races: row.races || row.values || row.raceValues || {},
    })),
  };
}

function buildGearMatrixPreview(matrix, races, gearItems) {
  const importId = `${slugPart(matrix.sourceLabel, "gear_matrix")}_${Date.now()}`;
  const racePlans = new Map(races.map(race => [race.id, {
    race,
    mandatoryGear: [],
    recommendedGear: [],
    changes: [],
  }]));
  const unmappedRows = [];

  for (const row of matrix.rows) {
    const mapping = resolveGearItemId(row, gearItems);
    if (!mapping.itemId) {
      unmappedRows.push({ row, mapping });
      continue;
    }
    const kind = sectionKind(row.section);
    const conditionInfo = sectionCondition(row.section, row);
    for (const [column, cell] of Object.entries(row.races || {})) {
      if (!cellApplies(cell)) continue;
      const race = resolveRaceColumn(column, races);
      if (!race) {
        unmappedRows.push({ row, mapping, raceColumn: column, reason: "race column not matched" });
        continue;
      }
      const entry = {
        itemId: mapping.itemId,
        sourceImportId: importId,
        sourceRowId: row.sourceRowId,
        sourceText: row.sourceText || row.item,
        quantityText: cellQuantity(cell),
        officialNote: row.officialNote || null,
        officialNoteVi: row.officialNoteVi || null,
      };
      const plan = racePlans.get(race.id);
      if (kind === "recommended") {
        plan.recommendedGear.push(entry);
      } else {
        plan.mandatoryGear.push({
          ...entry,
          penaltyType: row.penaltyType || "dsq",
          condition: conditionInfo.condition,
          conditionTag: conditionInfo.conditionTag,
        });
      }
    }
  }

  for (const plan of racePlans.values()) {
    const existingMandatory = new Map((plan.race.mandatoryGear || []).map(item => [item.itemId, item]));
    const existingRecommended = new Map((plan.race.recommendedGear || []).map(item => [typeof item === "string" ? item : item.itemId, item]));
    plan.changes = [
      ...plan.mandatoryGear.map(item => ({ type: existingMandatory.has(item.itemId) ? "update" : "add", list: "mandatory", itemId: item.itemId })),
      ...plan.recommendedGear.map(item => ({ type: existingRecommended.has(item.itemId) ? "update" : "add", list: "recommended", itemId: item.itemId })),
    ];
  }

  return {
    importId,
    racePlans: [...racePlans.values()],
    unmappedRows,
    stats: {
      rows: matrix.rows.length,
      races: races.length,
      affectedRaces: [...racePlans.values()].filter(p => p.changes.length).length,
      unmapped: unmappedRows.length,
    },
  };
}

async function applyGearMatrix(db, eventId, editionId, preview, replaceExisting = true) {
  const results = [];
  for (const plan of preview.racePlans) {
    if (!plan.mandatoryGear.length && !plan.recommendedGear.length) continue;
    let mandatory = plan.mandatoryGear;
    let recommended = plan.recommendedGear;
    if (!replaceExisting) {
      const importedMandatory = new Set(mandatory.map(item => item.itemId));
      const importedRecommended = new Set(recommended.map(item => item.itemId));
      mandatory = [
        ...(plan.race.mandatoryGear || []).filter(item => !importedMandatory.has(item.itemId)),
        ...mandatory,
      ];
      recommended = [
        ...(plan.race.recommendedGear || []).filter(item => !importedRecommended.has(typeof item === "string" ? item : item.itemId)),
        ...recommended,
      ];
    }
    await updateRaceGear(db, eventId, editionId, plan.race.id, mandatory, recommended);
    results.push({ raceId: plan.race.id, mandatory: mandatory.length, recommended: recommended.length });
  }
  return results;
}

function Mode4Import({ db, canExtract, canCommit }) {
  const [eventId, setEventId] = useState("");
  const [editionId, setEditionId] = useState("");
  const [event, setEvent] = useState(null);
  const [edition, setEdition] = useState(null);
  const [races, setRaces] = useState([]);
  const [gearItems, setGearItems] = useState([]);
  const [matrixText, setMatrixText] = useState(GEAR_MATRIX_EXAMPLE);
  const [sourceText, setSourceText] = useState("");
  const [images, setImages] = useState([]);
  const [matrix, setMatrix] = useState(null);
  const [preview, setPreview] = useState(null);
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [importResult, setImportResult] = useState(null);

  async function handleExtractGearMatrix() {
    if (!canExtract) {
      setError("import:write permission required to run AI extraction.");
      return;
    }
    if (!sourceText.trim() && images.length === 0) {
      setError("Upload at least one gear matrix image or paste source text.");
      return;
    }
    setLoading(true); setError(""); setPreview(null); setImportResult(null);
    try {
      const base64Images = await Promise.all(images.map(fileToBase64));
      const fnResponse = await fetch(
        "https://asia-southeast1-zenx-6b4b1.cloudfunctions.net/extractRaceData",
        {
          method: "POST",
          headers: await authHeaders(),
          body: JSON.stringify({
            images: base64Images,
            text: sourceText,
            mode: "gear_matrix",
            knownItemIds: gearItems.map(item => item.id).join(", "),
          }),
        }
      );
      const data = await fnResponse.json();
      if (!fnResponse.ok) throw new Error(data.error || "AI extraction failed");
      const resultText = typeof data.result === "string" ? data.result : JSON.stringify(data.result, null, 2);
      const pretty = JSON.stringify(JSON.parse(resultText), null, 2);
      setMatrixText(pretty);
      const normalized = normalizeGearMatrixPayload(JSON.parse(pretty));
      const built = buildGearMatrixPreview(normalized, races, gearItems);
      setMatrix(normalized);
      setPreview(built);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadContext() {
    if (!eventId || !editionId) return;
    setLoading(true); setError(""); setPreview(null); setImportResult(null);
    try {
      const [eventDoc, editionDoc, raceRows, gearRows] = await Promise.all([
        getRaceEventById(db, eventId),
        getEditionById(db, eventId, editionId),
        getRaces(db, eventId, editionId),
        listGearItemsAdmin(db),
      ]);
      setEvent(eventDoc);
      setEdition(editionDoc);
      setRaces(raceRows);
      setGearItems(gearRows);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function parseMatrix() {
    setError(""); setImportResult(null);
    try {
      const payload = JSON.parse(matrixText);
      const normalized = normalizeGearMatrixPayload(payload);
      const built = buildGearMatrixPreview(normalized, races, gearItems);
      setMatrix(normalized);
      setPreview(built);
    } catch (e) {
      setError(`Invalid gear matrix JSON: ${e.message}`);
    }
  }

  async function handleApply() {
    if (!preview || !eventId || !editionId) return;
    if (!canCommit) {
      setError("import:write and races:write permissions required to apply gear matrix.");
      return;
    }
    if (preview.unmappedRows.length > 0) {
      setError("Resolve unmapped gear rows / race columns before applying.");
      return;
    }
    setLoading(true); setError("");
    try {
      const results = await applyGearMatrix(db, eventId, editionId, preview, replaceExisting);
      setImportResult(results);
      setRaces(await getRaces(db, eventId, editionId));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <ReadOnlyNotice canExtract={true} canCommit={canCommit} />
      <div style={{ ...S.card }}>
        <div style={{ fontSize: 13, color: T.ink, fontWeight: 700, marginBottom: "var(--z-space-1)" }}>Mode 4 - Gear Matrix Import</div>
        <div style={{ fontSize: 12, color: T.inkMuted, lineHeight: 1.5 }}>
          Imports official mandatory/recommended gear matrices into race-level gear requirements. Gear items still resolve from Gear Registry.
        </div>
      </div>
      <div style={{ ...S.card }}>
        <label style={S.label}>AI Extract Source</label>
        <Dropzone
          accept="image/*"
          label="Drop mandatory gear matrix image"
          onFile={f => setImages(prev => [...prev.slice(0, 3), f])}
        />
        {images.length > 0 && (
          <div style={{ fontSize: 11, color: T.glacier, marginTop: "var(--z-space-2)" }}>{images.length} image(s) queued</div>
        )}
        <textarea
          style={{ ...S.textarea, minHeight: 90, marginTop: "var(--z-space-25)" }}
          placeholder="Optional: paste source text/OCR from PDF or official page..."
          value={sourceText}
          onChange={e => setSourceText(e.target.value)}
        />
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "var(--z-space-2)", marginTop: "var(--z-space-25)" }}>
          <button style={{ ...S.btn, ...S.btnSecondary }} onClick={() => { setImages([]); setSourceText(""); }}>Clear Source</button>
          <button style={{ ...S.btn, ...S.btnPrimary }} onClick={handleExtractGearMatrix} disabled={loading || !canExtract || !gearItems.length || (!sourceText.trim() && images.length === 0)}>
            {loading ? "Extracting..." : "Extract Gear Matrix with AI"}
          </button>
        </div>
      </div>
      <div style={{ ...S.card }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: "var(--z-space-25)", alignItems: "end" }}>
          <div><label style={S.label}>Event ID</label><input style={S.input} value={eventId} onChange={e => setEventId(e.target.value)} placeholder="mut_utmb" /></div>
          <div><label style={S.label}>Edition ID</label><input style={S.input} value={editionId} onChange={e => setEditionId(e.target.value)} placeholder="mut_utmb_2026" /></div>
          <button style={{ ...S.btn, ...S.btnPrimary }} onClick={loadContext} disabled={loading || !eventId || !editionId}>Load</button>
        </div>
        {(event || edition || races.length || gearItems.length) && (
          <div style={{ marginTop: "var(--z-space-25)", display: "flex", gap: "var(--z-space-2)", flexWrap: "wrap" }}>
            <Badge label={event?.nameShort || eventId} color={T.summit} />
            <Badge label={edition?.id || editionId} color={T.sky} />
            <Badge label={`${races.length} races`} color={T.glacier} />
            <Badge label={`${gearItems.length} gear items`} color={T.trail} />
          </div>
        )}
      </div>
      <div style={{ ...S.card }}>
        <label style={S.label}>Gear Matrix JSON</label>
        <textarea style={{ ...S.textarea, minHeight: 260, fontFamily: T.fontMono, fontSize: 11 }} value={matrixText} onChange={e => setMatrixText(e.target.value)} />
        <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--z-space-25)", marginTop: "var(--z-space-3)", alignItems: "center" }}>
          <label style={{ display: "flex", gap: "var(--z-space-2)", alignItems: "center", fontSize: 12, color: T.inkMuted }}>
            <input type="checkbox" checked={replaceExisting} onChange={e => setReplaceExisting(e.target.checked)} />
            Replace existing gear lists for affected races
          </label>
          <button style={{ ...S.btn, ...S.btnPrimary }} onClick={parseMatrix} disabled={loading || !races.length || !gearItems.length}>Preview Gear Matrix</button>
        </div>
      </div>
      {error && <div style={{ ...S.card, borderColor: T.bloodBorder, background: T.bloodBg, color: T.blood, fontSize: 12 }}>{error}</div>}
      {preview && (
        <div style={{ ...S.card }}>
          {(() => {
            const gearSummary = summarizeGearMatrixPreview(preview);
            return (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "var(--z-space-2)", marginBottom: "var(--z-space-3)" }}>
                {[
                  ["Affected", gearSummary.affectedRaceCount],
                  ["Changes", gearSummary.changeCount],
                  ["Unmapped", gearSummary.unmappedCount],
                  ["Can apply", gearSummary.canApply ? "YES" : "NO"],
                ].map(([label, value]) => (
                  <div key={label} style={{
                    background: T.surfaceInset,
                    border: `1px solid ${label === "Unmapped" && gearSummary.unmappedCount ? T.summitBorder : label === "Can apply" && !gearSummary.canApply ? T.bloodBorder : T.border}`,
                    borderRadius: "var(--z-radius-sm)",
                    padding: "var(--z-space-2) var(--z-space-25)",
                  }}>
                    <div style={{ fontFamily: T.fontMono, fontSize: 9, color: T.inkFaint, letterSpacing: "0.12em", textTransform: "uppercase" }}>{label}</div>
                    <div style={{ fontFamily: T.fontDisplay, fontSize: 16, fontWeight: 700, color: label === "Can apply" && !gearSummary.canApply ? T.blood : label === "Unmapped" && gearSummary.unmappedCount ? T.summit : T.ink }}>{value}</div>
                  </div>
                ))}
              </div>
            );
          })()}
          <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--z-space-25)", marginBottom: "var(--z-space-3)" }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>{matrix?.sourceLabel}</div>
              <div style={{ fontSize: 11, color: T.inkMuted, marginTop: "var(--z-space-1)" }}>
                {preview.stats.rows} rows - {preview.stats.affectedRaces} affected races - {preview.unmappedRows.length} issues
              </div>
            </div>
            <button style={{ ...S.btn, ...S.btnPrimary }} onClick={handleApply} disabled={loading || !canCommit || preview.unmappedRows.length > 0}>
              {loading ? "Applying..." : "Apply Gear Lists"}
            </button>
          </div>
          {preview.unmappedRows.length > 0 && (
            <div style={{ background: T.summitBg, border: `1px solid ${T.summitBorder}`, borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25)", marginBottom: "var(--z-space-3)" }}>
              <div style={{ fontFamily: T.fontMono, fontSize: 9, color: T.summit, textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: "var(--z-space-15)" }}>Needs mapping</div>
              {preview.unmappedRows.slice(0, 8).map((item, i) => (
                <div key={i} style={{ fontSize: 11, color: T.inkMuted, marginBottom: "var(--z-space-1)" }}>
                  {item.raceColumn ? `Race column "${item.raceColumn}"` : `Gear "${item.row.item}"`} - {item.reason || item.mapping.reason}
                </div>
              ))}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-2)" }}>
            {preview.racePlans.filter(plan => plan.changes.length > 0).map(plan => (
              <div key={plan.race.id} style={{ background: T.surfaceInset, border: `1px solid ${T.border}`, borderRadius: "var(--z-radius-md)", padding: "var(--z-space-25)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--z-space-2)" }}>
                  <div style={{ fontWeight: 700, color: T.ink }}>{plan.race.name || plan.race.id}</div>
                  <div style={{ display: "flex", gap: "var(--z-space-15)" }}><Badge label={`${plan.mandatoryGear.length}M`} color={T.blood} /><Badge label={`${plan.recommendedGear.length}R`} color={T.glacier} /></div>
                </div>
                <div style={{ marginTop: "var(--z-space-2)", display: "flex", gap: "var(--z-space-15)", flexWrap: "wrap" }}>
                  {[...plan.mandatoryGear, ...plan.recommendedGear].slice(0, 20).map((item, i) => (
                    <Badge key={`${item.itemId}-${i}`} label={`${item.itemId}${item.quantityText ? ` ${item.quantityText}` : ""}`} color={i < plan.mandatoryGear.length ? T.blood : T.glacier} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {importResult && <div style={{ ...S.card, borderColor: T.glacierBorder, background: T.glacierBg, color: T.glacier, fontSize: 12 }}>Applied gear lists to {importResult.length} races.</div>}
    </div>
  );
}

const ICONS = {
  flag:     (c, s=16) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 21V4l8 3 8-3v13l-8 3-8-3z"/><path d="M4 4v17"/></svg>,
  clock:    (c, s=16) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>,
  mountain: (c, s=16) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 20l5-9 4 7 3-5 6 7H3z"/></svg>,
  kit:      (c, s=16) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 7h12l1 14H5L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/><path d="M9 12h6"/><path d="M9 16h6"/></svg>,
};

const MODES = [
  { id: 1, kicker: "Mode 01", name: "Race Import",          desc: "Posters, race sheets → event + edition + races",     icon: ICONS.flag,     color: "#F4B860" },
  { id: 2, kicker: "Mode 02", name: "Checkpoint Table",     desc: "Cut-off table images → checkpoints with cutoffs",    icon: ICONS.clock,    color: "#E27D60" },
  { id: 3, kicker: "Mode 03", name: "GPX Track / Stations", desc: "Track file → distance & D+ · Stations → CP coords",  icon: ICONS.mountain, color: "#4FB3A9" },
  { id: 4, kicker: "Mode 04", name: "Gear Matrix",          desc: "Mandatory/recommended kit matrix → race gear lists", icon: ICONS.kit,      color: "#9A7AE8" },
];

export default function AdminImportTab({ db, can = () => false }) {
  const [mode, setMode] = useState(1);
  const canExtract = can("import", "write");
  const canCommit = can("import", "write") && can("races", "write");

  return (
    <div style={{ color: T.ink, fontFamily: T.fontBody }}>
      {/* Header */}
      <div style={{ marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" }}>
        <div style={{
          fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
          letterSpacing: "0.20em", textTransform: "uppercase",
          color: T.inkFaint, marginBottom: "var(--z-space-2)",
        }}>AI Ingestion</div>
        <div style={{
          fontFamily: T.fontDisplay, fontSize: 28, fontWeight: 700,
          color: T.ink, letterSpacing: "-0.015em", lineHeight: 1.05,
        }}>Drop a poster. Get a race.</div>
        <div style={{ fontFamily: T.fontBody, fontSize: 13, color: T.inkMuted, marginTop: "var(--z-space-15)", maxWidth: 580 }}>
          Claude vision extracts structured race data from posters, cut-off tables, and GPX files — review then commit.
        </div>
      </div>

      {/* Mode cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "var(--z-space-25)", marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" }}>
        {MODES.map(m => {
          const active = mode === m.id;
          return (
            <button key={m.id} onClick={() => setMode(m.id)} style={{
              background: active ? T.surface : T.surfaceAlt,
              border: `1px solid ${active ? m.color : T.border}`,
              borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-35) var(--z-space-4)", textAlign: "left", cursor: "pointer",
              boxShadow: active ? `0 0 0 3px ${m.color}20` : "none",
              transition: "all 0.15s",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--z-space-2)", marginBottom: "var(--z-space-2)" }}>
                <div style={{
                  width: 32, height: 32, borderRadius: "var(--z-radius-sm)",
                  background: `${m.color}1F`, border: `1px solid ${m.color}55`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>{m.icon(m.color, 15)}</div>
                <span style={{
                  fontFamily: T.fontMono, fontSize: 9, fontWeight: 700,
                  letterSpacing: "0.18em", textTransform: "uppercase", color: m.color,
                }}>{m.kicker}</span>
              </div>
              <div style={{ fontFamily: T.fontDisplay, fontSize: 15, fontWeight: 700, color: T.ink, letterSpacing: "-0.005em" }}>{m.name}</div>
              <div style={{ fontFamily: T.fontBody, fontSize: 12, color: T.inkMuted, marginTop: "var(--z-space-1)", lineHeight: 1.5 }}>{m.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Workbench — 2 col: left=mode content, right=recent imports */}
      <div style={{
        background: T.surface, border: `1px solid ${T.border}`,
        borderRadius: "var(--z-radius-lg)", overflow: "hidden",
        display: "grid", gridTemplateColumns: "1fr 1fr",
      }}>
        {/* Left: mode content — key forces remount on mode switch, resetting all state */}
        <div style={{ padding: "var(--z-space-5)", borderRight: `1px solid ${T.border}` }}>
          {mode === 1 && <Mode1Import key="m1" db={db} canExtract={canExtract} canCommit={canCommit} />}
          {mode === 2 && <Mode2Import key="m2" db={db} canExtract={canExtract} canCommit={canCommit} />}
          {mode === 3 && <Mode3Import key="m3" db={db} canCommit={canCommit} />}
          {mode === 4 && <Mode4Import key="m4" db={db} canExtract={canExtract} canCommit={canCommit} />}
        </div>

        {/* Right: import audit */}
        <div style={{ padding: "var(--z-space-5)", display: "flex", flexDirection: "column", gap: "var(--z-space-3)" }}>
          <div style={{
            fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
            letterSpacing: "0.18em", textTransform: "uppercase", color: T.inkFaint,
            marginBottom: "var(--z-space-1)",
          }}>Import audit</div>

          <div style={{ display: "flex", flexDirection: "column", gap: "var(--z-space-2)" }}>
            <div style={{
              background: T.surfaceInset,
              border: `1px solid ${T.border}`,
              borderRadius: "var(--z-radius-md)",
              padding: "var(--z-space-35) var(--z-space-4)",
              fontFamily: T.fontBody,
              fontSize: 12,
              color: T.inkMuted,
              lineHeight: 1.55,
            }}>
              No import audit feed is wired yet. Successful commits are recorded in race DataLog and Dashboard Activity Stream.
            </div>
            <div style={{
              background: T.surfaceInset,
              border: `1px solid ${T.border}`,
              borderRadius: "var(--z-radius-md)",
              padding: "var(--z-space-35) var(--z-space-4)",
              fontFamily: T.fontBody,
              fontSize: 12,
              color: T.inkMuted,
              lineHeight: 1.7,
            }}>
              <div style={{ fontFamily:T.fontMono, fontSize:9, letterSpacing:"0.14em", textTransform:"uppercase", color:T.inkFaint, marginBottom: "var(--z-space-2)" }}>Operational checks</div>
              <div style={{ display:"grid", gap: "var(--z-space-2)" }}>
                <GatePill label="AI extraction" ok={canExtract} />
                <GatePill label="Registry commit" ok={canCommit} />
                <div style={{ color:T.inkMuted, fontSize:11, lineHeight:1.55, marginTop: "var(--z-space-05)" }}>
                  Flow: extract or parse source data, review evidence and warnings, then commit only after the preview is clean.
                </div>
              </div>
            </div>
          </div>

          <div style={{
            marginTop: "var(--z-space-2)", padding: "var(--z-space-3) var(--z-space-35)",
            background: T.skyBg, border: `1px solid ${T.skyBorder}`,
            borderRadius: "var(--z-radius-md)", fontFamily: T.fontBody, fontSize: 12, color: T.sky, lineHeight: 1.5,
          }}>
            <strong style={{ color: T.ink }}>Tip.</strong> For best results, include the full event poster
            plus a clear shot of the distances/dates table. Claude handles Vietnamese and English.
          </div>
        </div>
      </div>
    </div>
  );
}
