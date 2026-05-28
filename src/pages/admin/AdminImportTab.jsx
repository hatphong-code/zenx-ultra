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
  writeAiImport,
  writeAiCheckpoints,
  batchSaveCheckpoints,
  updateRaceGpxData,
  enrichCheckpointsWithGpx,
  saveRaceAdmin,
} from "../../lib/db/adminDb";
import {
  parseTrackFile,
  parseStationsFile,
  matchWaypointsToCps,
  detectGpxType,
  readFileAsText,
  formatFileSize,
} from "../../lib/engines/gpxParser";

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
  fontMono:     "'JetBrains Mono', ui-monospace, monospace",
};

// ─── SHARED STYLE OBJECT (used by Mode1/2/3 sub-components) ──────────────────
const S = {
  root: { color: T.ink, fontFamily: T.fontBody },
  card: {
    background: T.surface, border: `1px solid ${T.border}`,
    borderRadius: 10, padding: "18px 20px", marginBottom: 14,
  },
  label: {
    fontSize: 10, color: T.inkSubtle, marginBottom: 6, display: "block",
    letterSpacing: "0.14em", textTransform: "uppercase",
    fontFamily: T.fontMono, fontWeight: 600,
  },
  input: {
    background: T.surfaceInset, border: `1px solid ${T.border}`, borderRadius: 6,
    color: T.ink, fontSize: 13, padding: "8px 10px", width: "100%",
    outline: "none", boxSizing: "border-box", fontFamily: T.fontBody,
  },
  textarea: {
    background: T.surfaceInset, border: `1px solid ${T.border}`, borderRadius: 6,
    color: T.ink, fontSize: 13, padding: "10px 12px", width: "100%",
    outline: "none", boxSizing: "border-box", resize: "vertical",
    fontFamily: T.fontBody, minHeight: 100,
  },
  btn: {
    padding: "8px 16px", borderRadius: 6, border: "none", cursor: "pointer",
    fontSize: 12, fontWeight: 600, fontFamily: T.fontBody,
  },
  btnPrimary: { background: T.trail, color: "#0A0E12" },
  btnSecondary: { background: T.surfaceAlt, color: T.inkMuted, border: `1px solid ${T.border}` },
  btnDanger: { background: T.bloodBg, color: T.blood, border: `1px solid ${T.bloodBorder}` },
  row: { display: "flex", gap: 8, alignItems: "center" },
  formGroup: { marginBottom: 14 },
  dropzone: {
    border: `2px dashed ${T.borderStrong}`, borderRadius: 10, padding: "40px 24px",
    textAlign: "center", cursor: "pointer",
    background: T.surfaceInset, transition: "all 0.2s",
  },
  dropzoneActive: { borderColor: T.glacier, background: T.glacierBg },
  preview: {
    background: T.surfaceInset, border: `1px solid ${T.border}`, borderRadius: 8,
    padding: 12, fontSize: 11, color: T.inkMuted, fontFamily: T.fontMono,
    maxHeight: 300, overflow: "auto",
  },
  cpRow: {
    display: "grid", gridTemplateColumns: "72px 1fr 64px 72px 90px 120px",
    gap: 8, alignItems: "center", padding: "6px 0",
    borderBottom: `1px solid ${T.border}22`,
  },
  badge: {
    fontSize: 9, padding: "2px 5px", borderRadius: 3, fontWeight: 700,
    letterSpacing: "0.06em", textTransform: "uppercase", display: "inline-block",
  },
  progressBar: {
    background: T.surfaceInset, borderRadius: 4, height: 6, overflow: "hidden", marginTop: 8,
  },
  progressFill: { background: T.glacier, height: "100%", transition: "width 0.3s" },
};

function Badge({ label, color = "#3C4853" }) {
  return <span style={{ ...S.badge, background: `${color}22`, color, border: `1px solid ${color}44` }}>{label}</span>;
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
        width: 44, height: 44, borderRadius: 10, margin: "0 auto 12px",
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
        ? <div style={{ fontSize: 12, color: T.glacier, marginTop: 6 }}>📎 {fileName}</div>
        : null
      }
      <button style={{
        marginTop: 14, padding: "6px 14px", borderRadius: 6, cursor: "pointer",
        background: T.surfaceAlt, border: `1px solid ${T.border}`,
        color: T.inkMuted, fontFamily: T.fontBody, fontSize: 12, fontWeight: 600,
      }}>or browse files</button>
    </div>
  );
}


function Mode1Import({ db }) {
  const [step, setStep] = useState("input"); // input | review | done
  const [inputText, setInputText] = useState("");
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [error, setError] = useState(null);

  async function handleExtract() {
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
      const fnResponse = await fetch(
        "https://asia-southeast1-zenx-ultra.cloudfunctions.net/extractRaceData",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            images: base64Images,   // raw base64 strings — function handles both formats
            text: inputText || "",
            mode: "race",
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
    setLoading(true);
    setError(null);
    try {
      // Transform Cloud Function schema → writeAiImport schema
      // CF returns: { raceEvent: { id, ... }, edition: { editionId, ... }, distances: [] }
      // writeAiImport expects: { event: { id, ... }, edition: { id, ... }, races: [] }
      let importPayload = result;
      if (result?.raceEvent && !result?.event) {
        const { editionId, ...editionRest } = result.edition || {};
        importPayload = {
          event: { ...result.raceEvent },
          edition: { id: editionId, ...editionRest },
          races: (result.distances || []).map((d, i) => ({
            id: d.key ? `${result.edition?.editionId}_${d.key}` : `${result.edition?.editionId}_race_${i}`,
            name: d.key || `Race ${i + 1}`,
            ...d,
          })),
        };
      }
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
        <div style={{ fontSize: 13, color: "#E8F2EE", fontWeight: 600, marginBottom: 12 }}>Mode 1 — Full Race Import</div>
        <div style={{ fontSize: 12, color: "#7FA898", marginBottom: 16 }}>
          Upload race poster images or paste race announcement text. Claude vision extracts event/edition/race data.
        </div>

        {step === "input" && (
          <>
            <label style={S.label}>Paste text (optional)</label>
            <textarea
              style={{ ...S.textarea, minHeight: 100, marginBottom: 12 }}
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
              <div style={{ fontSize: 12, color: "#A0BEB6", marginBottom: 12 }}>
                {images.length} image(s) added
              </div>
            )}
            {error && <div style={{ color: "#E05555", fontSize: 12, marginBottom: 8 }}>⚠ {error}</div>}
            <button style={{ ...S.btn, ...S.btnPrimary }} onClick={handleExtract} disabled={loading || (!inputText && images.length === 0)}>
              {loading ? "Extracting..." : "Extract with AI"}
            </button>
          </>
        )}

        {step === "review" && result && (
          <>
            <div style={{ fontSize: 12, color: "#A0BEB6", marginBottom: 8 }}>Review extracted data:</div>
            <div style={S.preview}>{JSON.stringify(result, null, 2)}</div>
            {error && <div style={{ color: "#E05555", fontSize: 12, margin: "8px 0" }}>⚠ {error}</div>}
            <div style={{ ...S.row, marginTop: 12 }}>
              <button style={{ ...S.btn, ...S.btnSecondary }} onClick={() => setStep("input")}>← Back</button>
              <button style={{ ...S.btn, ...S.btnPrimary }} onClick={handleImport} disabled={loading}>
                {loading ? "Importing..." : "Import to Firestore"}
              </button>
            </div>
          </>
        )}

        {step === "done" && (
          <div style={{ color: "#00C896", fontSize: 13 }}>
            ✓ Imported: {importResult?.written?.event} / {importResult?.written?.edition} / {importResult?.written?.races} races
            <div style={{ marginTop: 8 }}>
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
// MODE 2: Checkpoint Import từ cut-off table image
// ─────────────────────────────────────────────────────────────────────────────

function Mode2Import({ db }) {
  const [step, setStep] = useState("select"); // select | upload | review | done
  const [events, setEvents] = useState([]);
  const [editions, setEditions] = useState([]);
  const [races, setRacesData] = useState([]);
  const [eventId, setEventId] = useState("");
  const [editionId, setEditionId] = useState("");
  const [raceId, setRaceId] = useState("");
  const [images, setImages] = useState([]);
  const [inputMode, setInputMode] = useState("image"); // "image" | "text" | "file"
  const [textInput, setTextInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkpoints, setCheckpoints] = useState([]);
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [error, setError] = useState(null);

  // Load events
  React.useEffect(() => {
    import("../../lib/db/adminDb").then(m => m.getRaceEvents(db)).then(setEvents).catch(() => {});
  }, [db]);

  async function loadEditions(eid) {
    setEventId(eid);
    setEditionId(""); setRaceId("");
    const eds = await getEditionById(db, eid, "").catch(() => null);
    const m = await import("../../lib/db/adminDb");
    const edList = await m.getEditions(db, eid);
    setEditions(edList);
  }

  async function loadRaces(eid, edid) {
    setEditionId(edid);
    setRaceId("");
    const m = await import("../../lib/db/adminDb");
    const r = await m.getRaces(db, eid, edid);
    setRacesData(r);
  }

  // Parse structured file (CSV, HTML, TSV) → plain text for AI
  async function parseFileToText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("File read failed"));
      reader.onload = e => {
        const raw = e.target.result;
        const name = file.name.toLowerCase();

        if (name.endsWith(".csv") || name.endsWith(".tsv")) {
          // CSV/TSV: convert to labeled rows so model maps columns correctly
          const sep = name.endsWith(".tsv") ? "\t" : ",";
          const lines = raw.split(/\r?\n/).filter(l => l.trim());
          if (lines.length < 2) { resolve(raw); return; }
          // Parse header
          const headers = lines[0].split(sep).map(h => h.replace(/^"|"$/g, "").trim());
          // Convert each data row to "Header: value" pairs — unambiguous for model
          const labeled = lines.slice(1).map(line => {
            // Handle quoted CSV fields
            const cells = [];
            let cur = "", inQ = false;
            for (const ch of line + sep) {
              if (ch === '"') { inQ = !inQ; }
              else if (ch === sep[0] && !inQ) { cells.push(cur.trim()); cur = ""; }
              else cur += ch;
            }
            return headers.map((h, i) => `${h}: ${cells[i] ?? ""}`).join(" | ");
          });
          resolve([headers.join(" | "), ...labeled].join("\n"));

        } else if (name.endsWith(".html") || name.endsWith(".htm")) {
          // HTML (incl. Excel .htm export): convert table → TSV text
          // Preserve empty cells so column alignment is maintained
          const div = document.createElement("div");
          div.innerHTML = raw;
          const rows = [];
          div.querySelectorAll("tr").forEach(tr => {
            const cells = [...tr.querySelectorAll("td,th")].map(c => {
              return c.textContent.replace(/\u00a0/g, " ").trim();
            });
            if (cells.some(c => c.length > 0)) rows.push(cells);
          });
          if (rows.length >= 2) {
            // Convert to labeled format: header: value | header: value
            const headers = rows[0];
            const labeled = [headers.join(" | ")];
            for (const row of rows.slice(1)) {
              labeled.push(headers.map((h, i) => `${h}: ${row[i] ?? ""}`).join(" | "));
            }
            resolve(labeled.join("\n"));
          } else {
            resolve(rows.map(r => r.join("\t")).join("\n"));
          }

        } else {
          // .txt etc — pass raw
          resolve(raw);
        }
      };
      // Excel exports (HTML + CSV) use windows-1252; others utf-8
      const fname = file.name.toLowerCase();
      const enc = (fname.endsWith(".htm") || fname.endsWith(".html") || fname.endsWith(".csv"))
        ? "windows-1252"
        : "utf-8";
      reader.readAsText(file, enc);
    });
  }

  async function handleExtract() {
    const hasImage = inputMode === "image" && images.length > 0;
    const hasText  = inputMode === "text"  && textInput.trim().length > 0;
    const hasFile  = inputMode === "file"  && images.length > 0; // images[] reused for file
    if (!raceId || (!hasImage && !hasText && !hasFile)) return;
    setLoading(true);
    setError(null);

    try {
      let base64Images = [];
      let textPayload = "";

      if (inputMode === "image") {
        base64Images = await Promise.all(
          images.map(file => new Promise((res, rej) => {
            const r = new FileReader();
            r.onload = e => res(e.target.result.split(",")[1]);
            r.onerror = () => rej(new Error("Read failed"));
            r.readAsDataURL(file);
          }))
        );
      } else if (inputMode === "text") {
        // Convert pasted text to labeled CSV so model can't confuse Fastest/Slowest with Cut Off
        // Strategy: detect if first line has headers, then convert to key:value rows
        const lines = textInput.trim().split(/\n/).filter(l => l.trim());
        if (lines.length >= 2) {
          // Detect separator: tab-separated or space-separated
          const firstLine = lines[0];
          const sep = firstLine.includes("\t") ? "\t" : /  +/.test(firstLine) ? /  +/ : null;
          if (sep && firstLine.toLowerCase().includes("point") || firstLine.toLowerCase().includes("cut")) {
            // Has header row — convert to labeled rows
            const headers = firstLine.split(sep).map(h => h.trim()).filter(Boolean);
            const labeledRows = [headers.join(" | ")];
            for (const line of lines.slice(1)) {
              const cells = line.split(sep).map(c => c.trim());
              // Map each cell to its header
              const labeled = headers.map((h, i) => `${h}: ${cells[i] ?? ""}`).join(" | ");
              labeledRows.push(labeled);
            }
            textPayload = labeledRows.join("\n");
          } else {
            // No clear header — prepend column mapping hint
            textPayload = "Columns in order: Point, Altitude(M), Dist(km cumulative), Dist.inter(km segment), ElevGain(M cumulative), ElevLoss(M cumulative), Fastest, Slowest, CutOff, Services.\nCut Off is column 9 (second-to-last). Do NOT use Fastest or Slowest as cutoff.\n\n" + textInput.trim();
          }
        } else {
          textPayload = textInput.trim();
        }
      } else if (inputMode === "file") {
        // Parse file → text
        textPayload = await parseFileToText(images[0]);
      }

      // Call Cloud Function via fetch
      const fnResponse = await fetch(
        "https://asia-southeast1-zenx-ultra.cloudfunctions.net/extractRaceData",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            images: base64Images,
            mode: "checkpoints",
            text: textPayload,
          }),
        }
      );
      const fnData = await fnResponse.json().catch(() => ({}));
      // Extract JSON array from any string (handles fences, preamble, 502 raw)
      function extractJsonArray(str) {
        if (!str) return null;
        const start = str.indexOf("[");
        const end = str.lastIndexOf("]");
        if (start === -1 || end <= start) return null;
        try { return JSON.parse(str.slice(start, end + 1)); } catch { return null; }
      }
      // Try success response first, then fallback to raw (server parse failed but model was OK)
      const sourceStr = fnData.text || fnData.result || fnData.raw || "";
      const parsed = extractJsonArray(sourceStr);
      if (!parsed) {
        const detail = fnData.raw ? `\nModel said: ${fnData.raw.slice(0, 200)}` : "";
        throw new Error((fnData.error || "No JSON array in response") + detail);
      }
      // Post-process: compute segmentElevGain from cumulativeElevGain
      const cps = Array.isArray(parsed) ? parsed : [];
      const processed = cps.map((cp, i) => {
        const prev = i > 0 ? cps[i - 1] : null;
        const cumGain = cp.cumulativeElevGain ?? cp.segmentElevGain;
        const cumLoss = cp.cumulativeElevLoss ?? cp.segmentElevLoss;
        const prevCumGain = prev ? (prev.cumulativeElevGain ?? null) : 0;
        const prevCumLoss = prev ? (prev.cumulativeElevLoss ?? null) : 0;
        const segGain = (cumGain != null && prevCumGain != null)
          ? Math.round(cumGain - prevCumGain)
          : cp.segmentElevGain;
        const segLoss = (cumLoss != null && prevCumLoss != null)
          ? Math.round(cumLoss - prevCumLoss)
          : cp.segmentElevLoss;
        return {
          ...cp,
          segmentElevGain: segGain,
          segmentElevLoss: segLoss,
          cumulativeElevGain: cumGain,
          cumulativeElevLoss: cumLoss,
        };
      });
      setCheckpoints(processed);
      setStep("review");
    } catch (e) {
      setError(`Extract failed: ${e.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleImport() {
    setLoading(true);
    setError(null);
    try {
      await writeAiCheckpoints(db, eventId, editionId, raceId, checkpoints, replaceExisting);
      setStep("done");
    } catch (e) {
      setError(`Import failed: ${e.message}`);
    } finally {
      setLoading(false);
    }
  }

  const selectedRace = races.find(r => r.id === raceId);

  return (
    <div>
      <div style={S.card}>
        <div style={{ fontSize: 13, color: "#E8F2EE", fontWeight: 600, marginBottom: 4 }}>Mode 2 — Checkpoint Import</div>
        <div style={{ fontSize: 12, color: "#7FA898", marginBottom: 16 }}>
          Upload image, paste text, or drop a file. Claude extracts checkpoints with distances, cutoff times, and services.
        </div>

        {/* Race selector */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 16 }}>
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
            <select style={S.input} value={raceId} onChange={e => setRaceId(e.target.value)} disabled={!editionId}>
              <option value="">— select race —</option>
              {races.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
        </div>

        {selectedRace && (
          <div style={{ fontSize: 12, color: "#A0BEB6", marginBottom: 12 }}>
            Selected: <strong style={{ color: "#E8F2EE" }}>{selectedRace.name}</strong> · {selectedRace.distanceKm}km · {selectedRace.totalCutoffHrs}h cutoff
            <Badge label={selectedRace.dataPhase} color="#EF9F27" />
          </div>
        )}

        {/* Input mode selector + upload */}
        {step === "select" && raceId && (
          <>
            {/* Tab switcher */}
            <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
              {[
                { id: "image", label: "📷 Image",     hint: "JPG/PNG screenshot" },
                { id: "text",  label: "✎ Paste text", hint: "Copy from website" },
                { id: "file",  label: "⊡ File",        hint: "CSV / HTML / TSV" },
              ].map(tab => {
                const active = inputMode === tab.id;
                return (
                  <button key={tab.id}
                    onClick={() => { setInputMode(tab.id); setImages([]); setTextInput(""); setError(null); }}
                    style={{
                      padding: "6px 12px", borderRadius: 6, cursor: "pointer",
                      fontFamily: T.fontMono, fontSize: 10, fontWeight: 600,
                      letterSpacing: "0.10em", textTransform: "uppercase",
                      background: active ? T.summitBg : "transparent",
                      border: `1px solid ${active ? T.summitBorder : T.border}`,
                      color: active ? T.summit : T.inkSubtle,
                      transition: "all 0.12s",
                    }}
                    title={tab.hint}
                  >{tab.label}</button>
                );
              })}
            </div>

            {/* Image mode */}
            {inputMode === "image" && (
              <>
                <Dropzone
                  accept="image/jpeg,image/png,image/webp"
                  label="Drop cut-off table image (JPG/PNG)"
                  onFile={f => setImages(prev => [...prev.slice(0, 2), f])}
                />
                {images.length > 0 && (
                  <div style={{ fontSize: 12, color: T.glacier, marginBottom: 8 }}>
                    {images.length} image(s) ready
                  </div>
                )}
              </>
            )}

            {/* Text paste mode */}
            {inputMode === "text" && (
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 11, color: T.inkSubtle, marginBottom: 6 }}>
                  Paste checkpoint table text (from website, PDF copy, etc.)
                </div>
                <textarea
                  value={textInput}
                  onChange={e => setTextInput(e.target.value)}
                  placeholder={"Point\tAltitude\tDist\tCutoff\n---\nCourmayeur\t1221\t0\t—\nTête de la Tronche\t2541\t9.5\t—"}
                  style={{
                    ...S.textarea, minHeight: 180, fontSize: 11,
                    fontFamily: T.fontMono, letterSpacing: "0.02em",
                  }}
                />
                {textInput.length > 0 && (
                  <div style={{ fontSize: 11, color: T.inkSubtle, marginTop: 4 }}>
                    {textInput.split("\n").length} lines · {textInput.length} chars
                  </div>
                )}
              </div>
            )}

            {/* File mode */}
            {inputMode === "file" && (
              <>
                <div style={{ fontSize: 11, color: T.inkSubtle, marginBottom: 6 }}>
                  Upload CSV, HTML, or TSV file exported from race website or spreadsheet
                </div>
                <Dropzone
                  accept=".csv,.tsv,.html,.htm,.txt"
                  label="Drop file (CSV / HTML / TSV)"
                  onFile={f => setImages([f])}
                />
                {images.length > 0 && (
                  <div style={{ fontSize: 12, color: T.glacier, marginBottom: 8 }}>
                    📎 {images[0].name} ({(images[0].size / 1024).toFixed(1)} KB)
                  </div>
                )}
              </>
            )}

            <label style={{ ...S.label, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, marginTop: 8 }}>
              <input type="checkbox" checked={replaceExisting} onChange={e => setReplaceExisting(e.target.checked)} />
              Replace existing checkpoints (recommended)
            </label>
            {error && <div style={{ color: T.blood, fontSize: 12, margin: "8px 0" }}>⚠ {error}</div>}
            <button
              style={{ ...S.btn, ...S.btnPrimary, marginTop: 8 }}
              onClick={handleExtract}
              disabled={loading || (inputMode === "image" && images.length === 0) || (inputMode === "text" && !textInput.trim()) || (inputMode === "file" && images.length === 0)}
            >
              {loading ? "Extracting checkpoints..." : "Extract with AI"}
            </button>
          </>
        )}

        {/* Review */}
        {step === "review" && (
          <>
            <div style={{ fontSize: 12, color: "#A0BEB6", marginBottom: 8 }}>
              Extracted {checkpoints.length} checkpoints — review before importing:
            </div>
            <div style={{ background: "#0D1622", borderRadius: 8, padding: "8px 10px", marginBottom: 12, maxHeight: 340, overflow: "auto", minWidth: 0 }}>
              {/* Header */}
              <div style={{ ...S.cpRow, fontSize: 10, color: "#4A5E72", paddingBottom: 6, borderBottom: "1px solid #1E2D42" }}>
                <span>Code</span><span>Name</span><span>Km</span><span>Seg D+</span><span>Cutoff</span><span>Services</span>
              </div>
              {checkpoints.map((cp, i) => (
                <div key={cp.id} style={S.cpRow}>
                  <span style={{ fontSize: 12, color: "#00C896", fontWeight: 600 }}>{cp.code}</span>
                  <span style={{ fontSize: 11, color: "#C8DED8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cp.name || "—"}</span>
                  <span style={{ fontSize: 12, color: "#A0BEB6" }}>{cp.distanceFromStartKm}</span>
                  <span style={{ fontSize: 11, color: "#7FA898" }}>{cp.segmentElevGain ? `+${cp.segmentElevGain}m` : "—"}</span>
                  <span style={{ fontSize: 10, color: cp.cutoffArrivalDatetime ? "#E8F2EE" : "#4A5E72" }}>
                    {(() => {
                      const c = cp.cutoffArrivalDatetime;
                      if (!c) return "—";
                      // HH:MM format — show as-is
                      // Always try to extract HH:MM pattern first
                      const m = c.match(/(\d{1,2}:\d{2})/);
                      if (m) return m[1];
                      // ISO datetime fallback
                      if (c.includes("T")) return c.slice(11, 16);
                      return c.slice(0, 8);
                    })()}
                  </span>
                  <span style={{ fontSize: 10, display: "flex", gap: 3, flexWrap: "wrap", alignItems: "center" }}>
                    {cp.hasRealFood && <span title="Real food available" style={{ background: "rgba(0,200,150,0.15)", color: "#00C896", padding: "1px 5px", borderRadius: 3, fontWeight: 600 }}>FOOD</span>}
                    {cp.hasDroppingBag && <span title="Drop bag" style={{ background: "rgba(108,126,240,0.15)", color: "#6C7EF0", padding: "1px 5px", borderRadius: 3, fontWeight: 600 }}>BAG</span>}
                    {cp.hasServices && !cp.hasRealFood && !cp.hasDroppingBag && (
                      <span style={{ color: "#7FA898", fontSize: 10 }}>
                        {cp.services && cp.services.length > 0 ? `${cp.services.length} svc` : "svc"}
                      </span>
                    )}
                    {!cp.hasServices && <span style={{ color: "#3C4853" }}>—</span>}
                  </span>
                </div>
              ))}
            </div>
            {error && <div style={{ color: "#E05555", fontSize: 12, marginBottom: 8 }}>⚠ {error}</div>}
            <div style={S.row}>
              <button style={{ ...S.btn, ...S.btnSecondary }} onClick={() => setStep("select")}>← Back</button>
              <button style={{ ...S.btn, ...S.btnPrimary }} onClick={handleImport} disabled={loading}>
                {loading ? "Importing..." : `Import ${checkpoints.length} Checkpoints`}
              </button>
            </div>
          </>
        )}

        {step === "done" && (
          <div style={{ color: "#00C896", fontSize: 13 }}>
            ✓ {checkpoints.length} checkpoints imported. Race dataPhase → race_book.
            <div style={{ marginTop: 8 }}>
              <button style={{ ...S.btn, ...S.btnSecondary }} onClick={() => { setStep("select"); setImages([]); setCheckpoints([]); }}>
                Import Another Race
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MODE 3: GPX Import
// ─────────────────────────────────────────────────────────────────────────────

function Mode3Import({ db }) {
  const [events, setEvents] = useState([]);
  const [editions, setEditions] = useState([]);
  const [races, setRacesData] = useState([]);
  const [existingCps, setExistingCps] = useState([]);
  const [eventId, setEventId] = useState("");
  const [editionId, setEditionId] = useState("");
  const [raceId, setRaceId] = useState("");
  const [gpxFile, setGpxFile] = useState(null);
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
    setLoading(true);
    setError(null);
    try {
      await updateRaceGpxData(db, eventId, editionId, raceId, {
        distanceKm: parseResult.distanceKm,
        elevationGain: parseResult.elevationGain,
        elevationLoss: parseResult.elevationLoss,
        minElevation: parseResult.minElevation,
        maxElevation: parseResult.maxElevation,
        startLat: parseResult.startLat,
        startLon: parseResult.startLon,
        finishLat: parseResult.finishLat,
        finishLon: parseResult.finishLon,
        trackpointCount: parseResult.trackpointCount,
        trackUrl: null, // TODO: upload to Firebase Storage
      });
      setStep("done");
    } catch (e) {
      setError(`Apply failed: ${e.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleApplyStations() {
    if (!matchResult || !raceId) return;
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
        stationsUrl: null, // TODO: Firebase Storage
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
        <div style={{ fontSize: 13, color: "#E8F2EE", fontWeight: 600, marginBottom: 4 }}>Mode 3 — GPX Import</div>
        <div style={{ fontSize: 12, color: "#7FA898", marginBottom: 16 }}>
          <strong style={{ color: "#C8DED8" }}>Track file:</strong> Extracts cumulative distance, D+/D-, elevation range, start/finish coords.<br />
          <strong style={{ color: "#C8DED8" }}>Stations file:</strong> Extracts CP waypoints and matches them to existing checkpoints by code.
        </div>

        {/* Race selector */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 12 }}>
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
          <div style={{ fontSize: 12, color: "#A0BEB6", marginBottom: 12 }}>
            <strong style={{ color: "#E8F2EE" }}>{selectedRace.name}</strong> · {existingCps.length} checkpoints in DB ·{" "}
            <Badge label={selectedRace.dataPhase} color="#6C7EF0" />
          </div>
        )}

        {step === "select" && (
          <>
            {!raceId && (
              <div style={{
                padding: "12px 14px", borderRadius: 6, marginBottom: 10,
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
            <div style={{ fontSize: 12, color: "#00C896", fontWeight: 600, marginBottom: 8 }}>✓ Track parsed ({parseResult.processingTimeMs}ms)</div>
            <div style={{ background: "#0D1622", borderRadius: 8, padding: 12, marginBottom: 12 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 12 }}>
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
            <button style={{ ...S.btn, ...S.btnPrimary }} onClick={handleApplyTrack} disabled={loading}>
              Apply to Race Doc
            </button>
          </div>
        )}

        {/* Stations results */}
        {step === "parsed" && parseResult?.success && gpxType === "stations" && (
          <div>
            <div style={{ fontSize: 12, color: "#00C896", fontWeight: 600, marginBottom: 8 }}>
              ✓ {parseResult.waypointCount} waypoints parsed
            </div>
            {matchResult && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, color: "#A0BEB6", marginBottom: 6 }}>
                  Matched {matchResult.filter(m => m.matchedCpId).length} / {matchResult.length} to existing CPs:
                </div>
                <div style={{ background: "#0D1622", borderRadius: 8, padding: 8, maxHeight: 240, overflow: "auto" }}>
                  {matchResult.map((m, i) => (
                    <div key={i} style={{ ...S.row, justifyContent: "space-between", padding: "4px 0", fontSize: 11, borderBottom: "1px solid #1E2D4215" }}>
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
              <div style={{ fontSize: 12, color: "#EF9F27", marginBottom: 12 }}>
                ⚠ No checkpoints in DB for this race. Import checkpoints first (Mode 2), then re-run GPX stations import.
              </div>
            )}
            <button
              style={{ ...S.btn, ...S.btnPrimary }}
              onClick={handleApplyStations}
              disabled={loading || !matchResult || matchResult.filter(m => m.matchedCpId).length === 0}
            >
              Apply {matchResult?.filter(m => m.matchedCpId).length || 0} Matches to Checkpoints
            </button>
          </div>
        )}

        {step === "done" && (
          <div style={{ color: "#00C896", fontSize: 13 }}>
            ✓ GPX data applied. Race doc updated.
            <div style={{ marginTop: 8 }}>
              <button style={{ ...S.btn, ...S.btnSecondary }} onClick={() => { setStep("select"); setGpxFile(null); setParseResult(null); setMatchResult(null); }}>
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
const ICONS = {
  flag:     (c, s=16) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 21V4l8 3 8-3v13l-8 3-8-3z"/><path d="M4 4v17"/></svg>,
  clock:    (c, s=16) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>,
  mountain: (c, s=16) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 20l5-9 4 7 3-5 6 7H3z"/></svg>,
};

const MODES = [
  { id: 1, kicker: "Mode 01", name: "Race Import",          desc: "Posters, race sheets → event + edition + races",     icon: ICONS.flag,     color: "#F4B860" },
  { id: 2, kicker: "Mode 02", name: "Checkpoint Table",     desc: "Cut-off table images → checkpoints with cutoffs",    icon: ICONS.clock,    color: "#E27D60" },
  { id: 3, kicker: "Mode 03", name: "GPX Track / Stations", desc: "Track file → distance & D+ · Stations → CP coords",  icon: ICONS.mountain, color: "#4FB3A9" },
];

export default function AdminImportTab({ db }) {
  const [mode, setMode] = useState(1);

  return (
    <div style={{ color: T.ink, fontFamily: T.fontBody }}>
      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <div style={{
          fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
          letterSpacing: "0.20em", textTransform: "uppercase",
          color: T.inkFaint, marginBottom: 8,
        }}>AI Ingestion</div>
        <div style={{
          fontFamily: T.fontDisplay, fontSize: 28, fontWeight: 700,
          color: T.ink, letterSpacing: "-0.015em", lineHeight: 1.05,
        }}>Drop a poster. Get a race.</div>
        <div style={{ fontFamily: T.fontBody, fontSize: 13, color: T.inkMuted, marginTop: 6, maxWidth: 580 }}>
          Claude vision extracts structured race data from posters, cut-off tables, and GPX files — review then commit.
        </div>
      </div>

      {/* Mode cards */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 20 }}>
        {MODES.map(m => {
          const active = mode === m.id;
          return (
            <button key={m.id} onClick={() => setMode(m.id)} style={{
              background: active ? T.surface : T.surfaceAlt,
              border: `1px solid ${active ? m.color : T.border}`,
              borderRadius: 10, padding: "14px 16px", textAlign: "left", cursor: "pointer",
              boxShadow: active ? `0 0 0 3px ${m.color}20` : "none",
              transition: "all 0.15s",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <div style={{
                  width: 32, height: 32, borderRadius: 6,
                  background: `${m.color}1F`, border: `1px solid ${m.color}55`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>{m.icon(m.color, 15)}</div>
                <span style={{
                  fontFamily: T.fontMono, fontSize: 9, fontWeight: 700,
                  letterSpacing: "0.18em", textTransform: "uppercase", color: m.color,
                }}>{m.kicker}</span>
              </div>
              <div style={{ fontFamily: T.fontDisplay, fontSize: 15, fontWeight: 700, color: T.ink, letterSpacing: "-0.005em" }}>{m.name}</div>
              <div style={{ fontFamily: T.fontBody, fontSize: 12, color: T.inkMuted, marginTop: 4, lineHeight: 1.5 }}>{m.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Workbench — 2 col: left=mode content, right=recent imports */}
      <div style={{
        background: T.surface, border: `1px solid ${T.border}`,
        borderRadius: 12, overflow: "hidden",
        display: "grid", gridTemplateColumns: "1fr 1fr",
      }}>
        {/* Left: mode content — key forces remount on mode switch, resetting all state */}
        <div style={{ padding: 24, borderRight: `1px solid ${T.border}` }}>
          {mode === 1 && <Mode1Import key="m1" db={db} />}
          {mode === 2 && <Mode2Import key="m2" db={db} />}
          {mode === 3 && <Mode3Import key="m3" db={db} />}
        </div>

        {/* Right: recent imports (static for now) */}
        <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{
            fontFamily: T.fontMono, fontSize: 9, fontWeight: 600,
            letterSpacing: "0.18em", textTransform: "uppercase", color: T.inkFaint,
            marginBottom: 4,
          }}>Recent imports</div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {[
              { kind: "race",       label: "VHU 2027 — poster",      ago: "12 min ago", items: 4,  status: "success" },
              { kind: "checkpoint", label: "VMM 100M — cutoffs.jpg",  ago: "1 hr ago",   items: 14, status: "success" },
              { kind: "gpx",        label: "VHU 100K — track.gpx",   ago: "3 hr ago",   items: 1,  status: "success" },
              { kind: "race",       label: "CMTR 2026 — flyer.png",  ago: "Yesterday",  items: 3,  status: "review"  },
            ].map((imp, i) => {
              const statusColor = imp.status === "success" ? T.glacier : imp.status === "review" ? T.summit : T.blood;
              const KindIcon = imp.kind === "race" ? ICONS.flag : imp.kind === "checkpoint" ? ICONS.clock : ICONS.mountain;
              return (
                <div key={i} style={{
                  display: "flex", alignItems: "center", gap: 12, padding: "10px 12px",
                  background: T.surfaceInset, border: `1px solid ${T.border}`,
                  borderLeft: `3px solid ${statusColor}`, borderRadius: 6,
                }}>
                  <div style={{
                    width: 28, height: 28, borderRadius: 6, background: `${statusColor}1A`,
                    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                  }}>{KindIcon(statusColor, 13)}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontFamily: T.fontBody, fontSize: 12, fontWeight: 600, color: T.ink }}>{imp.label}</div>
                    <div style={{ fontFamily: T.fontMono, fontSize: 10, color: T.inkSubtle, marginTop: 1 }}>
                      {imp.ago} · {imp.items} items
                    </div>
                  </div>
                  <span style={{
                    padding: "2px 8px", borderRadius: 3, fontFamily: T.fontMono,
                    fontSize: 9, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase",
                    background: `${statusColor}18`, color: statusColor, border: `1px solid ${statusColor}30`,
                  }}>{imp.status}</span>
                </div>
              );
            })}
          </div>

          <div style={{
            marginTop: 8, padding: "12px 14px",
            background: T.skyBg, border: `1px solid ${T.skyBorder}`,
            borderRadius: 8, fontFamily: T.fontBody, fontSize: 12, color: T.sky, lineHeight: 1.5,
          }}>
            <strong style={{ color: T.ink }}>💡 Tip.</strong> For best results, include the full event poster
            plus a clear shot of the distances/dates table. Claude handles Vietnamese and English.
          </div>
        </div>
      </div>
    </div>
  );
}