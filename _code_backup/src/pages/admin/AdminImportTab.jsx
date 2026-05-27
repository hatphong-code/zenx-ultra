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

const S = {
  root: { padding: "0 0 40px" },
  modeBar: { display: "flex", gap: 8, marginBottom: 20 },
  modeBtn: {
    padding: "8px 16px", borderRadius: 7, border: "none", cursor: "pointer",
    fontSize: 12, fontWeight: 600, letterSpacing: "0.06em",
  },
  modeActive: { background: "#00C896", color: "#080C14" },
  modeInactive: { background: "#2D3A4F", color: "#A0BEB6" },
  card: {
    background: "#1E2535", border: "1px solid #1E2D42", borderRadius: 9,
    padding: "16px 18px", marginBottom: 16,
  },
  label: { fontSize: 11, color: "#7FA898", marginBottom: 4, display: "block", letterSpacing: "0.08em" },
  input: {
    background: "#141C2A", border: "1px solid #1E2D42", borderRadius: 7,
    color: "#E8F2EE", fontSize: 13, padding: "8px 10px", width: "100%",
    outline: "none", boxSizing: "border-box",
  },
  textarea: {
    background: "#141C2A", border: "1px solid #1E2D42", borderRadius: 7,
    color: "#E8F2EE", fontSize: 12, padding: "10px", width: "100%",
    outline: "none", boxSizing: "border-box", resize: "vertical", fontFamily: "monospace",
  },
  btn: {
    padding: "8px 16px", borderRadius: 7, border: "none", cursor: "pointer",
    fontSize: 12, fontWeight: 600,
  },
  btnPrimary: { background: "#00C896", color: "#080C14" },
  btnSecondary: { background: "#2D3A4F", color: "#C8DED8" },
  btnDanger: { background: "rgba(224,85,85,0.15)", color: "#E05555", border: "1px solid rgba(224,85,85,0.3)" },
  row: { display: "flex", gap: 8, alignItems: "center" },
  formGroup: { marginBottom: 12 },
  dropzone: {
    border: "2px dashed #1E2D42", borderRadius: 8, padding: "24px",
    textAlign: "center", cursor: "pointer", marginBottom: 12,
    transition: "border-color 0.2s",
  },
  dropzoneActive: { borderColor: "#00C896", background: "rgba(0,200,150,0.05)" },
  preview: {
    background: "#0D1622", border: "1px solid #1E2D42", borderRadius: 8,
    padding: 12, fontSize: 12, color: "#A0BEB6", fontFamily: "monospace",
    maxHeight: 300, overflow: "auto",
  },
  cpRow: {
    display: "grid", gridTemplateColumns: "80px 1fr 80px 80px 100px",
    gap: 8, alignItems: "center", padding: "6px 0",
    borderBottom: "1px solid #1E2D4220",
  },
  badge: {
    fontSize: 9, padding: "2px 5px", borderRadius: 3, fontWeight: 700,
    letterSpacing: "0.06em", textTransform: "uppercase",
    display: "inline-block",
  },
  progressBar: {
    background: "#141C2A", borderRadius: 4, height: 6, overflow: "hidden",
    marginTop: 8,
  },
  progressFill: { background: "#00C896", height: "100%", transition: "width 0.3s" },
};

function Badge({ label, color = "#4A5E72" }) {
  return <span style={{ ...S.badge, background: `${color}22`, color, border: `1px solid ${color}44` }}>{label}</span>;
}

function Dropzone({ accept, onFile, label }) {
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState(null);
  const inputRef = useRef();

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
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        style={{ display: "none" }}
        onChange={e => handleFile(e.target.files[0])}
      />
      <div style={{ fontSize: 13, color: "#7FA898" }}>{label || "Drop file or click to browse"}</div>
      {fileName && <div style={{ fontSize: 12, color: "#00C896", marginTop: 6 }}>📎 {fileName}</div>}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MODE 1: Full Race Import (unchanged from D2 but integrated)
// ─────────────────────────────────────────────────────────────────────────────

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

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          messages: [{
            role: "user",
            content: [
              ...base64Images.map(b64 => ({
                type: "image",
                source: { type: "base64", media_type: "image/jpeg", data: b64 },
              })),
              {
                type: "text",
                text: `Extract race data and return ONLY valid JSON matching ZenX schema v3.0. No markdown, no explanation.
Schema: { event: { id, nameShort, nameLong, countryCode, location, characterNotes, tags[] }, edition: { id, displayName, eventStartDate, eventEndDate, organizer, website, status }, races: [{ id, name, distanceKm, elevationGain, totalCutoffHrs, startDate, startTime, terrainType, isMultiDay, difficultyTier, raceCategory, runningStones, mandatoryGear[], recommendedGear[], specialRules[], dataPhase }] }
Input text: ${inputText || "(see images)"}`,
              },
            ],
          }],
        }),
      });

      const data = await response.json();
      const text = data.content?.find(c => c.type === "text")?.text || "";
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
      const res = await writeAiImport(db, result);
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

  async function handleExtract() {
    if (!raceId || images.length === 0) return;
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

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          messages: [{
            role: "user",
            content: [
              ...base64Images.map(b64 => ({
                type: "image",
                source: { type: "base64", media_type: "image/jpeg", data: b64 },
              })),
              {
                type: "text",
                text: `Extract checkpoint/cut-off table data. Return ONLY JSON array, no markdown.
Format: [{ "id": "cp_001", "code": "CP101", "name": "Checkpoint Name or null", "order": 1, "distanceFromStartKm": 15.5, "segmentDistanceKm": 15.5, "segmentElevGain": 800, "segmentElevLoss": 200, "cutoffArrivalDatetime": "2026-03-07T10:00:00 or null", "cutoffDepartureDatetime": "2026-03-07T11:00:00 or null", "hasDroppingBag": false, "hasServices": true, "assistanceAllowed": true, "lat": null, "lon": null, "elevationM": null, "dataSource": "ai_parsed" }]
Rules:
- id: "cp_" + zero-padded 3-digit order (cp_001, cp_002...)
- code: extract from table header or row label (CP1, A1, W4, AS1...)  
- START checkpoint always order=0, FINISH is last
- cutoffDatetime: ISO format with date if available, otherwise null
- Parse cumulative distance for distanceFromStartKm
- Segment = cumulative[i] - cumulative[i-1]`,
              },
            ],
          }],
        }),
      });

      const data = await response.json();
      const text = data.content?.find(c => c.type === "text")?.text || "";
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setCheckpoints(Array.isArray(parsed) ? parsed : []);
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
          Upload cut-off table image. Claude vision extracts checkpoints with distances, cutoff times, and services.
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

        {/* Upload */}
        {step === "select" && raceId && (
          <>
            <label style={S.label}>Cut-off table images (1–3 images)</label>
            <Dropzone
              accept="image/jpeg,image/png,image/webp"
              label="Drop cut-off table image (JPG/PNG)"
              onFile={f => setImages(prev => [...prev.slice(0, 2), f])}
            />
            {images.length > 0 && <div style={{ fontSize: 12, color: "#00C896", marginBottom: 8 }}>{images.length} image(s) ready</div>}
            <label style={{ ...S.label, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={replaceExisting} onChange={e => setReplaceExisting(e.target.checked)} />
              Replace existing checkpoints (recommended)
            </label>
            {error && <div style={{ color: "#E05555", fontSize: 12, margin: "8px 0" }}>⚠ {error}</div>}
            <button style={{ ...S.btn, ...S.btnPrimary, marginTop: 8 }} onClick={handleExtract} disabled={loading || images.length === 0}>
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
            <div style={{ background: "#0D1622", borderRadius: 8, padding: "8px 10px", marginBottom: 12, maxHeight: 320, overflow: "auto" }}>
              {/* Header */}
              <div style={{ ...S.cpRow, fontSize: 10, color: "#4A5E72", paddingBottom: 6, borderBottom: "1px solid #1E2D42" }}>
                <span>Code</span><span>Name</span><span>Km</span><span>Seg D+</span><span>Cutoff</span>
              </div>
              {checkpoints.map((cp, i) => (
                <div key={cp.id} style={S.cpRow}>
                  <span style={{ fontSize: 12, color: "#00C896", fontWeight: 600 }}>{cp.code}</span>
                  <span style={{ fontSize: 11, color: "#C8DED8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cp.name || "—"}</span>
                  <span style={{ fontSize: 12, color: "#A0BEB6" }}>{cp.distanceFromStartKm}</span>
                  <span style={{ fontSize: 11, color: "#7FA898" }}>{cp.segmentElevGain ? `+${cp.segmentElevGain}m` : "—"}</span>
                  <span style={{ fontSize: 10, color: cp.cutoffArrivalDatetime ? "#E8F2EE" : "#4A5E72" }}>
                    {cp.cutoffArrivalDatetime ? cp.cutoffArrivalDatetime.slice(11, 16) : "—"}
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

        {raceId && step === "select" && (
          <Dropzone
            accept=".gpx,application/gpx+xml"
            label="Drop .gpx file (track or stations)"
            onFile={handleGpxFile}
          />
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

export default function AdminImportTab({ db }) {
  const [mode, setMode] = useState(1);

  return (
    <div style={S.root}>
      <div style={S.modeBar}>
        {[
          [1, "Mode 1 · Race Import"],
          [2, "Mode 2 · Checkpoints from Image"],
          [3, "Mode 3 · GPX Import"],
        ].map(([m, label]) => (
          <button
            key={m}
            style={{ ...S.modeBtn, ...(mode === m ? S.modeActive : S.modeInactive) }}
            onClick={() => setMode(m)}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 1 && <Mode1Import db={db} />}
      {mode === 2 && <Mode2Import db={db} />}
      {mode === 3 && <Mode3Import db={db} />}
    </div>
  );
}
