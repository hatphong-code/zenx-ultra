// AdminImportTab.jsx
// AI-powered race data import — paste any text/JSON, Claude extracts to ZenX schema
// Calls extractRaceData Cloud Function (CORS-safe proxy to Anthropic API)

import { useState, useRef } from "react";
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../firebase";
import { GEAR_ITEMS } from "../../lib/engines/gearItemRegistry";





// ─── STYLES ──────────────────────────────────────────────────────────────────

const S = {
  root: { padding: "0 0 60px" },

  // Steps
  steps: { display: "flex", gap: 0, marginBottom: 28, borderBottom: "1px solid #1E2D42", paddingBottom: 16 },
  step: (active, done) => ({
    display: "flex", alignItems: "center", gap: 8, padding: "4px 16px 4px 0",
    opacity: done ? 1 : active ? 1 : 0.4,
  }),
  stepDot: (active, done) => ({
    width: 20, height: 20, borderRadius: "50%", flexShrink: 0,
    display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: 9, fontWeight: 700,
    background: done ? "rgba(0,200,150,0.15)" : active ? "rgba(108,126,240,0.15)" : "rgba(74,94,114,0.15)",
    border: `1px solid ${done ? "#00C896" : active ? "#6C7EF0" : "#2D3A4F"}`,
    color: done ? "#00C896" : active ? "#6C7EF0" : "#4A5E72",
  }),
  stepLabel: (active, done) => ({
    fontSize: 10, letterSpacing: "0.12em", textTransform: "uppercase",
    color: done ? "#00C896" : active ? "#6C7EF0" : "#4A5E72",
  }),
  stepArrow: { fontSize: 10, color: "#2D3A4F", padding: "0 4px" },

  // Input area
  inputCard: { background: "#1E2535", border: "1px solid #1E2D42", borderRadius: 9, padding: "18px 20px", marginBottom: 14 },
  inputLabel: { fontSize: 10, color: "#7FA898", letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 10, display: "block" },
  textarea: {
    width: "100%", boxSizing: "border-box",
    background: "#0A0F1A", border: "1px solid #1E2D42", borderRadius: 7,
    color: "#C8DED8", fontSize: 11, padding: "12px 14px", lineHeight: 1.7,
    fontFamily: "'DM Mono', monospace", resize: "vertical", outline: "none",
    minHeight: 180,
  },
  exampleRow: { display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 },
  exampleBtn: {
    fontSize: 9, letterSpacing: "0.1em", textTransform: "uppercase",
    padding: "3px 9px", borderRadius: 4, cursor: "pointer",
    border: "1px solid #1E2D42", background: "transparent", color: "#4A5E72",
  },

  // Action button
  extractBtn: (disabled) => ({
    display: "flex", alignItems: "center", gap: 8,
    padding: "11px 20px", borderRadius: 8, cursor: disabled ? "not-allowed" : "pointer",
    background: disabled ? "rgba(74,94,114,0.08)" : "rgba(108,126,240,0.1)",
    border: `1px solid ${disabled ? "#1E2D42" : "rgba(108,126,240,0.3)"}`,
    color: disabled ? "#4A5E72" : "#6C7EF0",
    fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase",
    fontFamily: "inherit", fontWeight: 700, marginBottom: 20,
  }),

  // Thinking
  thinking: {
    display: "flex", alignItems: "center", gap: 10,
    padding: "12px 16px", borderRadius: 8, marginBottom: 16,
    background: "rgba(108,126,240,0.06)", border: "1px solid rgba(108,126,240,0.15)",
    fontSize: 11, color: "#6C7EF0",
  },

  // Error
  errorBox: {
    padding: "12px 14px", borderRadius: 8, marginBottom: 16,
    background: "rgba(224,85,85,0.08)", border: "1px solid rgba(224,85,85,0.2)",
    fontSize: 11, color: "#E05555", lineHeight: 1.7,
  },

  // Preview
  previewCard: { background: "#1E2535", border: "1px solid #1E2D42", borderRadius: 9, padding: "18px 20px", marginBottom: 12 },
  previewTitle: { fontSize: 11, color: "#6C7EF0", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 14, fontWeight: 700 },
  previewGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 20px", marginBottom: 12 },
  previewRow: { display: "flex", flexDirection: "column", gap: 2 },
  previewKey: { fontSize: 9, color: "#4A5E72", letterSpacing: "0.12em", textTransform: "uppercase" },
  previewVal: { fontSize: 12, color: "#C8DED8" },
  nullVal: { fontSize: 12, color: "#2D3A4F", fontStyle: "italic" },

  // Confidence
  confBar: (score) => ({
    height: 4, borderRadius: 2, marginTop: 4,
    background: `linear-gradient(90deg, ${score >= 70 ? "#00C896" : score >= 45 ? "#EF9F27" : "#E05555"} ${score}%, #2D3A4F ${score}%)`,
  }),
  confLabel: (score) => ({
    fontSize: 10, color: score >= 70 ? "#00C896" : score >= 45 ? "#EF9F27" : "#E05555",
  }),

  // Distance preview
  distCard: {
    background: "rgba(255,255,255,0.02)", border: "1px solid #1E2D42",
    borderRadius: 7, padding: "10px 12px", marginBottom: 6,
  },
  distKey: { fontSize: 11, color: "#6C7EF0", fontFamily: "monospace", fontWeight: 700 },
  distMeta: { fontSize: 10, color: "#7FA898", marginLeft: 10 },
  gearTag: (type) => ({
    display: "inline-block", fontSize: 9, padding: "1px 6px", borderRadius: 3,
    marginRight: 4, marginTop: 4,
    background: type === "dsq" ? "rgba(224,85,85,0.1)" : type === "rec" ? "rgba(74,94,114,0.15)" : "rgba(0,200,150,0.08)",
    color: type === "dsq" ? "#E05555" : type === "rec" ? "#7FA898" : "#00C896",
    border: type === "dsq" ? "1px solid rgba(224,85,85,0.2)" : type === "rec" ? "1px solid #1E2D42" : "1px solid rgba(0,200,150,0.15)",
  }),

  // Diff badges
  diffNew: { fontSize: 9, letterSpacing: "0.1em", textTransform: "uppercase", padding: "1px 6px", borderRadius: 3, background: "rgba(0,200,150,0.12)", color: "#00C896", border: "1px solid rgba(0,200,150,0.2)", marginLeft: 8 },
  diffUpdate: { fontSize: 9, letterSpacing: "0.1em", textTransform: "uppercase", padding: "1px 6px", borderRadius: 3, background: "rgba(239,159,39,0.12)", color: "#EF9F27", border: "1px solid rgba(239,159,39,0.2)", marginLeft: 8 },
  diffSame: { fontSize: 9, letterSpacing: "0.1em", textTransform: "uppercase", padding: "1px 6px", borderRadius: 3, background: "rgba(74,94,114,0.12)", color: "#4A5E72", border: "1px solid #1E2D42", marginLeft: 8 },

  // Import button
  importBtn: (disabled) => ({
    display: "flex", alignItems: "center", gap: 8,
    padding: "13px 24px", borderRadius: 8, cursor: disabled ? "not-allowed" : "pointer",
    background: disabled ? "rgba(74,94,114,0.08)" : "rgba(0,200,150,0.08)",
    border: `1px solid ${disabled ? "#1E2D42" : "rgba(0,200,150,0.25)"}`,
    color: disabled ? "#4A5E72" : "#00C896",
    fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase",
    fontFamily: "inherit", fontWeight: 700, marginTop: 16,
  }),

  // Success
  successBox: {
    padding: "14px 16px", borderRadius: 8, marginTop: 16,
    background: "rgba(0,200,150,0.06)", border: "1px solid rgba(0,200,150,0.2)",
    fontSize: 12, color: "#00C896", lineHeight: 1.8,
  },
};

// ─── EXAMPLE INPUTS ──────────────────────────────────────────────────────────

const EXAMPLES = [
  {
    label: "Race website text",
    text: `Vietnam Mountain Marathon 2026
Date: September 18, 2026 | Location: Sapa, Lao Cai
Organizer: Topas Travel | Website: vietnamtrailseries.com

Distances:
- 70K: 70km, 4200m elevation, 20h cutoff
  Mandatory: headlamp, jacket, emergency blanket, 1.5L water, whistle, nutrition, GPS watch, phone
- 42K: 42km, 2500m elevation, 13h cutoff  
  Mandatory: headlamp, jacket, 1.5L water, phone
- 21K: 21km, 1200m elevation, 7h cutoff
  Mandatory: jacket, 1L water, phone`,
  },
  {
    label: "Minimal JSON",
    text: JSON.stringify({
      race: "Dalat Ultra Trail 2027",
      date: "2027-03-15",
      distances: [
        { dist: "70km", vert: "3600m", cutoff: "18h", mandatory: ["phone","headlamp","jacket"] },
        { dist: "42km", vert: "2100m", cutoff: "12h", mandatory: ["phone","headlamp"] },
      ]
    }, null, 2),
  },
];

// ─── MAIN ─────────────────────────────────────────────────────────────────────

export default function AdminImportTab() {
  const [step,       setStep]       = useState(1);
  const [input,      setInput]      = useState("");
  const [images,     setImages]     = useState([]); // [{ base64, mediaType, name }]
  const [dragOver,   setDragOver]   = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extracted,  setExtracted]  = useState(null);
  const [diff,       setDiff]       = useState(null);
  const [error,      setError]      = useState(null);
  const [importing,  setImporting]  = useState(false);
  const [importLog,  setImportLog]  = useState([]);
  const logRef   = useRef(null);
  const fileRef  = useRef(null);

  // ── Image helpers ────────────────────────────────────────────────────────────

  function fileToBase64(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload  = () => res(r.result.split(",")[1]);
      r.onerror = () => rej(new Error("Read failed"));
      r.readAsDataURL(file);
    });
  }

  async function addFiles(files) {
    const allowed = ["image/jpeg","image/png","image/gif","image/webp"];
    const valid   = Array.from(files).filter(f => allowed.includes(f.type)).slice(0, 5); // max 5
    if (!valid.length) return;
    const newImgs = await Promise.all(valid.map(async f => ({
      base64:    await fileToBase64(f),
      mediaType: f.type,
      name:      f.name,
      preview:   URL.createObjectURL(f),
    })));
    setImages(prev => [...prev, ...newImgs].slice(0, 5));
  }

  function removeImage(idx) {
    setImages(prev => prev.filter((_, i) => i !== idx));
  }

  // Paste handler — catch images pasted from clipboard
  function handlePaste(e) {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItems = items.filter(i => i.type.startsWith("image/"));
    if (imgItems.length) {
      e.preventDefault();
      const files = imgItems.map(i => i.getAsFile()).filter(Boolean);
      addFiles(files);
    }
    // Text paste falls through to textarea naturally
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    addFiles(e.dataTransfer.files);
  }

  // ── Step 1: Extract via Cloud Function ─────────────────────────────────────

  async function handleExtract() {
    if (!input.trim() && images.length === 0) return;
    setExtracting(true);
    setError(null);
    setExtracted(null);
    setDiff(null);

    try {
      const knownItemIds = Object.keys(GEAR_ITEMS).join(", ");
      const fnUrl = `https://asia-southeast1-zenx-ultra.cloudfunctions.net/extractRaceData`;

      const res = await fetch(fnUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: input,
          knownItemIds,
          images: images.map(img => ({ base64: img.base64, mediaType: img.mediaType })),
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Server error ${res.status}`);
      }

      const { result, error: fnError } = await res.json();
      if (fnError) throw new Error(fnError);

      const parsed = JSON.parse(result);

      if (!parsed.raceEvent || !parsed.edition || !Array.isArray(parsed.distances)) {
        throw new Error("AI response missing required fields: raceEvent, edition, or distances");
      }

      const diffResult = await checkDiff(parsed);
      setExtracted(parsed);
      setDiff(diffResult);
      setStep(2);
    } catch (e) {
      setError(e.message);
    } finally {
      setExtracting(false);
    }
  }

  // ── Diff check ─────────────────────────────────────────────────────────────

  async function checkDiff(parsed) {
    const { raceEvent, edition } = parsed;
    try {
      const [evSnap, edSnap] = await Promise.all([
        getDoc(doc(db, "raceEvents", raceEvent.id)),
        getDoc(doc(db, "raceEvents", raceEvent.id, "editions", edition.editionId)),
      ]);
      return {
        event:   evSnap.exists() ? "update" : "new",
        edition: edSnap.exists() ? "update" : "new",
      };
    } catch {
      return { event: "new", edition: "new" };
    }
  }

  // ── Step 2: Import to Firestore ─────────────────────────────────────────────

  async function handleImport() {
    if (!extracted) return;
    setImporting(true);
    setImportLog([]);

    const { raceEvent, edition, distances } = extracted;
    const log = (msg, type = "ok") => setImportLog(prev => [...prev, { msg, type }]);

    try {
      // Write raceEvent
      const { id: eventId, ...eventData } = raceEvent;
      await setDoc(doc(db, "raceEvents", eventId), { ...eventData, updatedAt: serverTimestamp() }, { merge: true });
      log(`✓ raceEvents/${eventId} (${diff?.event === "new" ? "created" : "updated"})`);

      // Build distances map
      const distancesMap = {};
      for (const d of distances) {
        const { key, ...distData } = d;
        distancesMap[key] = {
          ...distData,
          raceBookVersion: "v1",
          raceBookUpdatedAt: serverTimestamp(),
        };
      }
      log(`✓ ${distances.length} distances prepared`);

      // Write edition with distances
      const { editionId, ...editionData } = edition;
      await setDoc(
        doc(db, "raceEvents", eventId, "editions", editionId),
        { ...editionData, distances: distancesMap, updatedAt: serverTimestamp() },
        { merge: true }
      );
      log(`✓ raceEvents/${eventId}/editions/${editionId} (${diff?.edition === "new" ? "created" : "updated"})`);
      log(`✓ Import complete — ${distances.length} distances, ${distances.reduce((s,d) => s + (d.mandatoryGear?.length||0), 0)} mandatory gear rules`);

      setStep(3);
    } catch (e) {
      log(`✗ Error: ${e.message}`, "error");
    } finally {
      setImporting(false);
    }
  }

  function reset() {
    setStep(1);
    setInput("");
    setImages([]);
    setExtracted(null);
    setDiff(null);
    setError(null);
    setImportLog([]);
  }

  // ─── RENDER ─────────────────────────────────────────────────────────────────

  const STEPS = [
    { n: 1, label: "Input" },
    { n: 2, label: "Review" },
    { n: 3, label: "Imported" },
  ];

  return (
    <div style={S.root}>

      {/* Step indicator */}
      <div style={S.steps}>
        {STEPS.map((s, i) => (
          <div key={s.n} style={{ display: "flex", alignItems: "center" }}>
            <div style={S.step(step === s.n, step > s.n)}>
              <div style={S.stepDot(step === s.n, step > s.n)}>
                {step > s.n ? "✓" : s.n}
              </div>
              <span style={S.stepLabel(step === s.n, step > s.n)}>{s.label}</span>
            </div>
            {i < STEPS.length - 1 && <span style={S.stepArrow}>›</span>}
          </div>
        ))}
      </div>

      {/* ── STEP 1: INPUT ── */}
      {step === 1 && (
        <>
          <div style={S.inputCard}
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onPaste={handlePaste}
          >
            <label style={S.inputLabel}>
              Paste race data — website text, PDF content, JSON, free text, or images
            </label>

            {/* Textarea */}
            <textarea
              style={S.textarea}
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder={"Paste anything:\n• Race website text\n• PDF race book content\n• JSON data\n• Free text description\n\nOr drop / paste images below.\nClaude will extract and normalize to ZenX schema."}
            />

            {/* Image drop zone */}
            <div
              style={{
                marginTop: 10,
                border: `1px dashed ${dragOver ? "#6C7EF0" : "#1E2D42"}`,
                borderRadius: 7,
                padding: images.length ? "10px 12px" : "14px 12px",
                background: dragOver ? "rgba(108,126,240,0.04)" : "transparent",
                transition: "all 0.15s",
                cursor: "pointer",
              }}
              onClick={() => fileRef.current?.click()}
            >
              {images.length === 0 ? (
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 16, opacity: 0.4 }}>🖼</span>
                  <div>
                    <div style={{ fontSize: 11, color: dragOver ? "#6C7EF0" : "#4A5E72" }}>
                      Drop images here · Paste from clipboard · Click to upload
                    </div>
                    <div style={{ fontSize: 9, color: "#2D3A4F", marginTop: 2, letterSpacing: "0.1em" }}>
                      JPG / PNG / WEBP · Max 5 images · Race book screenshots, mandatory gear lists, etc.
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start" }}>
                  {images.map((img, idx) => (
                    <div key={idx} style={{ position: "relative" }}>
                      <img
                        src={img.preview}
                        alt={img.name}
                        style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 5, border: "1px solid #1E2D42", display: "block" }}
                      />
                      <button
                        onClick={e => { e.stopPropagation(); removeImage(idx); }}
                        style={{
                          position: "absolute", top: -6, right: -6,
                          width: 16, height: 16, borderRadius: "50%",
                          background: "#E05555", border: "none", color: "#fff",
                          fontSize: 9, cursor: "pointer", display: "flex",
                          alignItems: "center", justifyContent: "center", padding: 0,
                        }}
                      >✕</button>
                    </div>
                  ))}
                  {images.length < 5 && (
                    <div style={{
                      width: 72, height: 72, border: "1px dashed #1E2D42", borderRadius: 5,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      color: "#4A5E72", fontSize: 20,
                    }}>+</div>
                  )}
                </div>
              )}
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              multiple
              style={{ display: "none" }}
              onChange={e => addFiles(e.target.files)}
            />

            <div style={S.exampleRow}>
              <span style={{ fontSize: 9, color: "#4A5E72", alignSelf: "center", letterSpacing: "0.1em" }}>EXAMPLES:</span>
              {EXAMPLES.map(ex => (
                <button key={ex.label} style={S.exampleBtn} onClick={() => setInput(ex.text)}>
                  {ex.label}
                </button>
              ))}
            </div>
          </div>

          {error && <div style={S.errorBox}>⚠ {error}</div>}

          <button
            style={S.extractBtn((!input.trim() && images.length === 0) || extracting)}
            disabled={(!input.trim() && images.length === 0) || extracting}
            onClick={handleExtract}
          >
            {extracting
              ? <><Spinner /> Extracting…</>
              : <><span>⟡</span> Extract with AI</>
            }
          </button>

          {extracting && (
            <div style={S.thinking}>
              <Spinner />
              Claude is reading and normalizing race data to ZenX schema…
            </div>
          )}
        </>
      )}

      {/* ── STEP 2: PREVIEW & REVIEW ── */}
      {step === 2 && extracted && (
        <>
          {/* Confidence */}
          <div style={{ ...S.previewCard, marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={S.previewTitle}>AI Confidence</span>
              <span style={S.confLabel(extracted.confidence?.overall ?? 0)}>
                {extracted.confidence?.overall ?? "—"} / 100
              </span>
            </div>
            <div style={S.confBar(extracted.confidence?.overall ?? 0)} />
            {extracted.confidence?.notes && (
              <div style={{ fontSize: 11, color: "#7FA898", marginTop: 8, lineHeight: 1.6 }}>
                {extracted.confidence.notes}
              </div>
            )}
          </div>

          {/* Race Event */}
          <div style={S.previewCard}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 14 }}>
              <span style={S.previewTitle}>Race Event</span>
              {diff?.event === "new"
                ? <span style={S.diffNew}>NEW</span>
                : <span style={S.diffUpdate}>UPDATE</span>
              }
            </div>
            <div style={S.previewGrid}>
              {[
                ["ID", extracted.raceEvent.id],
                ["Short Name", extracted.raceEvent.nameShort],
                ["Long Name", extracted.raceEvent.nameLong],
                ["Region", extracted.raceEvent.regionId],
                ["Location", extracted.raceEvent.location],
                ["Organizer", extracted.raceEvent.organizer],
                ["Difficulty", extracted.raceEvent.difficultyTier],
                ["Month", extracted.raceEvent.typicalMonth],
              ].map(([k, v]) => (
                <div key={k} style={S.previewRow}>
                  <span style={S.previewKey}>{k}</span>
                  <span style={v ? S.previewVal : S.nullVal}>{v ?? "—"}</span>
                </div>
              ))}
            </div>
            {(extracted.raceEvent.tags || []).length > 0 && (
              <div>
                {extracted.raceEvent.tags.map(t => (
                  <span key={t} style={{ ...S.gearTag("rec"), marginRight: 4 }}>{t}</span>
                ))}
              </div>
            )}
          </div>

          {/* Edition */}
          <div style={S.previewCard}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 14 }}>
              <span style={S.previewTitle}>Edition</span>
              {diff?.edition === "new"
                ? <span style={S.diffNew}>NEW</span>
                : <span style={S.diffUpdate}>UPDATE</span>
              }
            </div>
            <div style={S.previewGrid}>
              {[
                ["Edition ID",    extracted.edition.editionId],
                ["Display Name",  extracted.edition.displayName],
                ["Race Date",     extracted.edition.currentRaceDate],
                ["Announced",     extracted.edition.announcedDate],
                ["Status",        extracted.edition.status],
                ["Postponed From",extracted.edition.postponedFrom],
              ].map(([k, v]) => (
                <div key={k} style={S.previewRow}>
                  <span style={S.previewKey}>{k}</span>
                  <span style={v ? S.previewVal : S.nullVal}>{v ?? "—"}</span>
                </div>
              ))}
            </div>
            {extracted.edition.notes && (
              <div style={{ fontSize: 11, color: "#EF9F27", marginTop: 8 }}>⚠ {extracted.edition.notes}</div>
            )}
          </div>

          {/* Distances */}
          <div style={S.previewCard}>
            <span style={S.previewTitle}>
              Distances ({extracted.distances.length})
            </span>
            {extracted.distances.map(d => (
              <div key={d.key} style={S.distCard}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <span style={S.distKey}>{d.key}</span>
                  <span style={S.distMeta}>{d.distanceKm}km</span>
                  <span style={S.distMeta}>{d.elevationGain}m D+</span>
                  <span style={S.distMeta}>{d.totalCutoffHrs}h cutoff</span>
                  <span style={S.distMeta}>{d.terrainType}</span>
                  {d.isMultiDay && <span style={{ ...S.gearTag("dsq"), color: "#8B6FD4", background: "rgba(139,111,212,0.1)", border: "1px solid rgba(139,111,212,0.2)" }}>multi-day</span>}
                </div>
                <div>
                  {(d.mandatoryGear || []).map(g => (
                    <span key={g.itemId} style={S.gearTag(g.penaltyType === "dsq" ? "dsq" : "time")}>
                      {g.itemId} {g.penaltyType === "time" ? "(+t)" : ""}
                    </span>
                  ))}
                  {(d.recommendedGear || []).map(id => (
                    <span key={id} style={S.gearTag("rec")}>{id}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Import log */}
          {importLog.length > 0 && (
            <div style={{ background:"#0A0F1A", border:"1px solid #1E2D42", borderRadius:8, padding:"12px 14px", fontFamily:"monospace", fontSize:11, lineHeight:1.8, marginTop:8 }}>
              {importLog.map((l, i) => (
                <div key={i} style={{ color: l.type === "error" ? "#E05555" : "#00C896" }}>{l.msg}</div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8 }}>
            <button
              style={S.importBtn(importing)}
              disabled={importing}
              onClick={handleImport}
            >
              {importing ? <><Spinner /> Importing…</> : "↑ Import to Firestore"}
            </button>
            <button
              style={{ ...S.importBtn(false), background: "transparent", border: "1px solid #1E2D42", color: "#7FA898" }}
              onClick={() => setStep(1)}
            >
              ← Back
            </button>
          </div>
        </>
      )}

      {/* ── STEP 3: DONE ── */}
      {step === 3 && (
        <div style={S.successBox}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>
            ✓ Import successful
          </div>
          <div style={{ fontSize: 11, color: "#7FA898", marginBottom: 16, lineHeight: 1.7 }}>
            {extracted?.raceEvent?.nameShort} — {extracted?.edition?.displayName}<br/>
            {extracted?.distances?.length} distances written to Firestore.
          </div>
          {importLog.map((l, i) => (
            <div key={i} style={{ fontSize: 11, color: l.type === "error" ? "#E05555" : "#00C896" }}>{l.msg}</div>
          ))}
          <button
            style={{ ...S.importBtn(false), marginTop: 20, background: "rgba(108,126,240,0.08)", border: "1px solid rgba(108,126,240,0.25)", color: "#6C7EF0" }}
            onClick={reset}
          >
            ← Import Another Race
          </button>
        </div>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <span style={{ display: "inline-block", animation: "spin 0.8s linear infinite", fontSize: 13 }}>⟳</span>
  );
}
