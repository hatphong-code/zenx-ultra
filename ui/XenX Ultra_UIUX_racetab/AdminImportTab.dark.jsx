/**
 * AdminImportTab v2.1 (D3-S1) — dark theme (adminTokens.topo)
 * Drop-in replacement. Same imports, same exports, same behavior.
 * Visual refresh only — refactors into clearer sub-components, adds
 * a step indicator per mode, swaps every hex literal for a token.
 *
 * AI-powered import with 3 modes:
 *   Mode 1: Full race import (event + edition + races) — from D2
 *   Mode 2: Checkpoint import from cut-off table image
 *   Mode 3: GPX import (track file → stats | stations file → CP coordinates)
 *
 * Replace: src/pages/admin/AdminImportTab.jsx
 */

import React, { useState, useRef, useEffect } from "react";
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
import {
  ADMIN_COLORS,
  ADMIN_S,
  ADMIN_TYPE,
  ADMIN_SHADOW,
} from "./adminTokens";

// ═════════════════════════════════════════════════════════════════════
// SHARED PRIMITIVES
// ═════════════════════════════════════════════════════════════════════

const G = {
  upload: (c, s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" />
    </svg>
  ),
  paperclip: (c, s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 11l-9 9a5 5 0 01-7-7l9-9a3 3 0 014 4l-9 9a1 1 0 01-2-2l8-8" />
    </svg>
  ),
  check: (c, s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12l5 5L20 7" />
    </svg>
  ),
  warn: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3L2 21h20L12 3z" /><path d="M12 10v5" /><circle cx="12" cy="18" r="0.5" fill={c} />
    </svg>
  ),
  spark: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={c}>
      <path d="M12 2l1.5 6L20 9l-5.5 3 1.5 6-4-4-4 4 1.5-6L4 9l6.5-1z" />
    </svg>
  ),
  map: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 4l-6 2v14l6-2 6 2 6-2V4l-6 2-6-2z" /><path d="M9 4v16M15 6v16" />
    </svg>
  ),
  image: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="M21 15l-5-5-7 7" />
    </svg>
  ),
  flag: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 21V4l8 3 8-3v13l-8 3-8-3z" /><path d="M4 4v17" />
    </svg>
  ),
  copy: (c, s = 12) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="8" y="8" width="12" height="12" rx="2" /><path d="M4 16V6a2 2 0 012-2h10" />
    </svg>
  ),
};

// ─── Step indicator ─────────────────────────────────────────────────
function Stepper({ steps, current }) {
  return (
    <div style={STYLES.stepper}>
      {steps.map((s, i) => {
        const done = i < current;
        const active = i === current;
        const color = done
          ? ADMIN_COLORS.accentGreen
          : active
            ? ADMIN_COLORS.accentAmber
            : ADMIN_COLORS.textSubtle;
        return (
          <React.Fragment key={s}>
            <div style={STYLES.stepItem}>
              <div style={{
                ...STYLES.stepDot,
                background: done
                  ? ADMIN_COLORS.accentGreenBg
                  : active
                    ? ADMIN_COLORS.accentAmberBg
                    : ADMIN_COLORS.surfaceSunken,
                color,
                border: `1px solid ${done ? ADMIN_COLORS.accentGreenBorder : active ? ADMIN_COLORS.accentAmberBorder : ADMIN_COLORS.surfaceBorder}`,
              }}>
                {done ? G.check(color, 11) : <span style={{ fontFamily: ADMIN_TYPE.fontMono }}>{i + 1}</span>}
              </div>
              <div style={{ ...STYLES.stepLabel, color: active ? ADMIN_COLORS.textPrimary : color }}>
                {s}
              </div>
            </div>
            {i < steps.length - 1 && (
              <div style={{
                ...STYLES.stepLine,
                background: i < current
                  ? ADMIN_COLORS.accentGreenBorder
                  : ADMIN_COLORS.surfaceBorder,
              }} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ─── Badge ──────────────────────────────────────────────────────────
function Badge({ label, color }) {
  const c = color || ADMIN_COLORS.textMuted;
  return (
    <span style={{
      ...ADMIN_S.badge,
      background: `${c}1A`,
      color: c,
      border: `1px solid ${c}55`,
      marginLeft: 6,
    }}>{label}</span>
  );
}

// ─── Banner (info/success/error/warning) ────────────────────────────
function Banner({ kind = "info", children, icon }) {
  const palette = {
    info:    { bg: "rgba(127,162,200,0.10)", border: "rgba(127,162,200,0.30)", color: "#7FA2C8" },
    success: { bg: ADMIN_COLORS.accentGreenBg, border: ADMIN_COLORS.accentGreenBorder, color: ADMIN_COLORS.accentGreen },
    error:   { bg: ADMIN_COLORS.accentRedBg,   border: ADMIN_COLORS.accentRedBorder,   color: ADMIN_COLORS.accentRed },
    warning: { bg: ADMIN_COLORS.accentAmberBg, border: ADMIN_COLORS.accentAmberBorder, color: ADMIN_COLORS.accentAmber },
  }[kind];
  return (
    <div style={{
      display: "flex", alignItems: "flex-start", gap: 10,
      padding: "10px 12px",
      background: palette.bg,
      border: `1px solid ${palette.border}`,
      borderRadius: 6,
      color: palette.color,
      fontSize: 12,
      lineHeight: 1.5,
      margin: "8px 0",
    }}>
      <span style={{ flexShrink: 0, lineHeight: 1, marginTop: 1 }}>
        {icon || (kind === "error" || kind === "warning"
          ? G.warn(palette.color, 14)
          : kind === "success"
            ? G.check(palette.color, 14)
            : G.spark(palette.color, 12))}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}

// ─── Label + slot ───────────────────────────────────────────────────
function Field({ label, hint, children, span }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, gridColumn: span ? `span ${span}` : undefined }}>
      {label && (
        <label style={{
          ...ADMIN_TYPE.caption,
          color: ADMIN_COLORS.textSubtle,
          fontSize: 9, letterSpacing: "0.18em",
        }}>{label}</label>
      )}
      {children}
      {hint && (
        <div style={{ fontSize: 11, color: ADMIN_COLORS.textSubtle, fontFamily: ADMIN_TYPE.fontFamily }}>{hint}</div>
      )}
    </div>
  );
}

// ─── Mode card shell ────────────────────────────────────────────────
function ModeCard({ icon, title, subtitle, accent, steps, current, children }) {
  return (
    <div style={STYLES.modeCard}>
      <div style={STYLES.modeCardHeader}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 34, height: 34, flexShrink: 0,
            borderRadius: 7,
            background: `${accent}1A`,
            border: `1px solid ${accent}40`,
            color: accent,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>{icon}</div>
          <div>
            <div style={STYLES.modeCardTitle}>{title}</div>
            <div style={STYLES.modeCardSubtitle}>{subtitle}</div>
          </div>
        </div>
        {steps && <Stepper steps={steps} current={current} />}
      </div>
      <div style={{ padding: "18px 20px 20px" }}>
        {children}
      </div>
    </div>
  );
}

// ─── Primary / secondary buttons (token-driven) ─────────────────────
function PrimaryBtn({ children, onClick, disabled, loading, icon }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      style={{
        ...ADMIN_S.btn,
        ...ADMIN_S.btnPrimary,
        display: "inline-flex", alignItems: "center", gap: 6,
        opacity: disabled || loading ? 0.55 : 1,
        cursor: disabled || loading ? "not-allowed" : "pointer",
        padding: "8px 16px",
        fontSize: 12,
      }}
    >
      {loading ? <Spinner color="#0A0E12" size={11} /> : icon}
      <span>{children}</span>
    </button>
  );
}

function SecondaryBtn({ children, onClick, disabled, icon }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        ...ADMIN_S.btn,
        ...ADMIN_S.btnSecondary,
        display: "inline-flex", alignItems: "center", gap: 6,
        opacity: disabled ? 0.55 : 1,
        cursor: disabled ? "not-allowed" : "pointer",
        padding: "8px 14px",
        fontSize: 12,
      }}
    >
      {icon}
      <span>{children}</span>
    </button>
  );
}

function Spinner({ color, size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ animation: "adminImportSpin 0.9s linear infinite" }}>
      <circle cx="12" cy="12" r="9" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="14 28" />
    </svg>
  );
}

// ─── Dropzone ───────────────────────────────────────────────────────
function Dropzone({ accept, onFile, label, hint, accent }) {
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState(null);
  const inputRef = useRef();
  const ac = accent || ADMIN_COLORS.accentAmber;

  function handleFile(file) {
    if (!file) return;
    setFileName(`${file.name} · ${formatFileSize(file.size)}`);
    onFile(file);
  }

  return (
    <div
      style={{
        ...STYLES.dropzone,
        borderColor: dragOver ? ac : ADMIN_COLORS.surfaceBorder,
        background: dragOver ? `${ac}10` : ADMIN_COLORS.surfaceSunken,
      }}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        style={{ display: "none" }}
        onChange={(e) => handleFile(e.target.files[0])}
      />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        {G.upload(dragOver ? ac : ADMIN_COLORS.textSubtle, 26)}
        <div style={{ fontSize: 13, color: ADMIN_COLORS.textSecondary, fontWeight: 500 }}>
          {label || "Drop file or click to browse"}
        </div>
        {hint && (
          <div style={{
            fontSize: 10,
            color: ADMIN_COLORS.textSubtle,
            fontFamily: ADMIN_TYPE.fontMono,
            letterSpacing: "0.06em",
          }}>{hint}</div>
        )}
        {fileName && (
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            marginTop: 4,
            padding: "4px 10px",
            borderRadius: 4,
            background: ADMIN_COLORS.accentGreenBg,
            border: `1px solid ${ADMIN_COLORS.accentGreenBorder}`,
            color: ADMIN_COLORS.accentGreen,
            fontSize: 11,
            fontFamily: ADMIN_TYPE.fontMono,
            maxWidth: "100%",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}>
            {G.paperclip(ADMIN_COLORS.accentGreen, 11)}
            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{fileName}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── JSON preview ───────────────────────────────────────────────────
function JsonPreview({ data, maxHeight = 300 }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    try {
      navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch (e) { /* noop */ }
  }
  return (
    <div style={{ position: "relative" }}>
      <button onClick={copy} style={STYLES.copyBtn} title="Copy JSON">
        {copied ? G.check(ADMIN_COLORS.accentGreen, 11) : G.copy(ADMIN_COLORS.textSubtle, 11)}
        <span style={{ marginLeft: 4 }}>{copied ? "Copied" : "Copy"}</span>
      </button>
      <pre style={{ ...STYLES.preview, maxHeight }}>{JSON.stringify(data, null, 2)}</pre>
    </div>
  );
}

// ─── Race selector trio (event / edition / race) ────────────────────
function RaceSelector({
  events, editions, races,
  eventId, editionId, raceId,
  onSelectEvent, onSelectEdition, onSelectRace,
  selectedRace, raceMeta,
}) {
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 14 }}>
        <Field label="Event">
          <select style={STYLES.select} value={eventId} onChange={e => onSelectEvent(e.target.value)}>
            <option value="">— select event —</option>
            {events.map(ev => <option key={ev.id} value={ev.id}>{ev.nameShort}</option>)}
          </select>
        </Field>
        <Field label="Edition">
          <select style={STYLES.select} value={editionId} onChange={e => onSelectEdition(e.target.value)} disabled={!eventId}>
            <option value="">— select edition —</option>
            {editions.map(ed => <option key={ed.id} value={ed.id}>{ed.displayName}</option>)}
          </select>
        </Field>
        <Field label="Race">
          <select style={STYLES.select} value={raceId} onChange={e => onSelectRace(e.target.value)} disabled={!editionId}>
            <option value="">— select race —</option>
            {races.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </Field>
      </div>
      {selectedRace && (
        <div style={STYLES.raceMetaBar}>
          <span style={{ fontSize: 12, color: ADMIN_COLORS.textPrimary, fontWeight: 600, fontFamily: ADMIN_TYPE.fontDisplay }}>
            {selectedRace.name}
          </span>
          {raceMeta && (
            <span style={{ fontSize: 11, color: ADMIN_COLORS.textMuted, fontFamily: ADMIN_TYPE.fontMono }}>
              {raceMeta}
            </span>
          )}
          <Badge label={selectedRace.dataPhase} color={ADMIN_COLORS.accentAmber} />
        </div>
      )}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════
// MODE 1 — Full Race Import
// ═════════════════════════════════════════════════════════════════════
function Mode1Import({ db }) {
  const [step, setStep] = useState("input"); // input | review | done
  const [inputText, setInputText] = useState("");
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [error, setError] = useState(null);

  const stepIdx = { input: 0, review: 1, done: 2 }[step];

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
    <ModeCard
      icon={G.flag(ADMIN_COLORS.accentAmber, 18)}
      title="Mode 1 · Full Race Import"
      subtitle="Upload race poster images or paste announcement text. Claude vision extracts event + edition + races."
      accent={ADMIN_COLORS.accentAmber}
      steps={["Input", "Review", "Done"]}
      current={stepIdx}
    >
      {step === "input" && (
        <>
          <Field label="Paste text (optional)">
            <textarea
              style={{ ...STYLES.textarea, minHeight: 110 }}
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              placeholder="Paste race announcement, distances, dates..."
            />
          </Field>
          <div style={{ marginTop: 14 }} />
          <Field label="Images" hint="JPG / PNG / WEBP · up to 5 images. Drop one at a time.">
            <Dropzone
              accept="image/jpeg,image/png,image/webp"
              label="Drop race poster"
              hint="JPG · PNG · WEBP"
              accent={ADMIN_COLORS.accentAmber}
              onFile={f => setImages(prev => [...prev.slice(0, 4), f])}
            />
          </Field>
          {images.length > 0 && (
            <div style={STYLES.imageList}>
              {images.map((f, i) => (
                <span key={i} style={STYLES.imageChip}>
                  {G.image(ADMIN_COLORS.accentAmber, 11)}
                  <span style={{ marginLeft: 6 }}>{f.name}</span>
                  <button
                    onClick={() => setImages(prev => prev.filter((_, j) => j !== i))}
                    style={STYLES.imageChipX}
                    title="Remove"
                  >✕</button>
                </span>
              ))}
            </div>
          )}
          {error && <Banner kind="error">{error}</Banner>}
          <div style={{ marginTop: 16 }}>
            <PrimaryBtn
              onClick={handleExtract}
              loading={loading}
              disabled={!inputText && images.length === 0}
              icon={!loading && G.spark("#0A0E12", 12)}
            >
              {loading ? "Extracting…" : "Extract with AI"}
            </PrimaryBtn>
          </div>
        </>
      )}

      {step === "review" && result && (
        <>
          <Banner kind="success">Extraction complete · review structured data below before writing to Firestore.</Banner>
          <div style={{ marginTop: 10 }}>
            <JsonPreview data={result} maxHeight={340} />
          </div>
          {error && <Banner kind="error">{error}</Banner>}
          <div style={{ marginTop: 14, display: "flex", gap: 8 }}>
            <SecondaryBtn onClick={() => setStep("input")}>← Back</SecondaryBtn>
            <PrimaryBtn onClick={handleImport} loading={loading}>
              {loading ? "Importing…" : "Import to Firestore"}
            </PrimaryBtn>
          </div>
        </>
      )}

      {step === "done" && (
        <>
          <Banner kind="success">
            <div style={{ fontWeight: 600, marginBottom: 2 }}>Import complete</div>
            <div style={{ color: ADMIN_COLORS.textPrimary, fontSize: 12, fontFamily: ADMIN_TYPE.fontMono }}>
              event: {importResult?.written?.event} · edition: {importResult?.written?.edition} · races: {importResult?.written?.races}
            </div>
          </Banner>
          <div style={{ marginTop: 12 }}>
            <SecondaryBtn onClick={() => { setStep("input"); setResult(null); setImages([]); setInputText(""); setImportResult(null); }}>
              Import another
            </SecondaryBtn>
          </div>
        </>
      )}
    </ModeCard>
  );
}

// ═════════════════════════════════════════════════════════════════════
// MODE 2 — Checkpoints from cut-off table image
// ═════════════════════════════════════════════════════════════════════
function Mode2Import({ db }) {
  const [step, setStep] = useState("select");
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

  useEffect(() => {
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
    setLoading(true); setError(null);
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
  const stepIdx = { select: 0, review: 1, done: 2 }[step];

  return (
    <ModeCard
      icon={G.image(ADMIN_COLORS.accentBlue, 18)}
      title="Mode 2 · Checkpoints from Image"
      subtitle="Upload a cut-off table image. Claude vision extracts checkpoints with distances, cutoff times, and services."
      accent={ADMIN_COLORS.accentBlue}
      steps={["Select race", "Review", "Done"]}
      current={stepIdx}
    >
      <RaceSelector
        events={events}
        editions={editions}
        races={races}
        eventId={eventId} editionId={editionId} raceId={raceId}
        onSelectEvent={loadEditions}
        onSelectEdition={(v) => loadRaces(eventId, v)}
        onSelectRace={setRaceId}
        selectedRace={selectedRace}
        raceMeta={selectedRace && `${selectedRace.distanceKm} km · ${selectedRace.totalCutoffHrs}h cutoff`}
      />

      {step === "select" && raceId && (
        <>
          <Field label="Cut-off table images" hint="1–3 images. Stack landscape pages side-by-side or upload separately.">
            <Dropzone
              accept="image/jpeg,image/png,image/webp"
              label="Drop cut-off table image"
              hint="JPG · PNG · WEBP"
              accent={ADMIN_COLORS.accentBlue}
              onFile={f => setImages(prev => [...prev.slice(0, 2), f])}
            />
          </Field>
          {images.length > 0 && (
            <div style={STYLES.imageList}>
              {images.map((f, i) => (
                <span key={i} style={{ ...STYLES.imageChip, background: ADMIN_COLORS.accentBlueBg, border: `1px solid ${ADMIN_COLORS.accentBlueBorder}`, color: ADMIN_COLORS.accentBlue }}>
                  {G.image(ADMIN_COLORS.accentBlue, 11)}
                  <span style={{ marginLeft: 6 }}>{f.name}</span>
                  <button
                    onClick={() => setImages(prev => prev.filter((_, j) => j !== i))}
                    style={{ ...STYLES.imageChipX, color: ADMIN_COLORS.accentBlue }}
                    title="Remove"
                  >✕</button>
                </span>
              ))}
            </div>
          )}
          <label style={STYLES.checkboxRow}>
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={e => setReplaceExisting(e.target.checked)}
              style={STYLES.checkbox}
            />
            <span style={{ fontSize: 12, color: ADMIN_COLORS.textSecondary }}>
              Replace existing checkpoints <span style={{ color: ADMIN_COLORS.textSubtle, fontSize: 11 }}>(recommended)</span>
            </span>
          </label>
          {error && <Banner kind="error">{error}</Banner>}
          <div style={{ marginTop: 8 }}>
            <PrimaryBtn
              onClick={handleExtract}
              loading={loading}
              disabled={images.length === 0}
              icon={!loading && G.spark("#0A0E12", 12)}
            >
              {loading ? "Extracting checkpoints…" : "Extract with AI"}
            </PrimaryBtn>
          </div>
        </>
      )}

      {step === "review" && (
        <>
          <Banner kind="success">
            <div style={{ fontWeight: 600 }}>Extracted {checkpoints.length} checkpoints</div>
            <div style={{ fontSize: 11, opacity: 0.85 }}>Review before importing — distances are cumulative from start.</div>
          </Banner>

          <div style={STYLES.cpTable}>
            <div style={STYLES.cpHeaderRow}>
              <span>Code</span><span>Name</span><span style={{ textAlign: "right" }}>Km</span>
              <span style={{ textAlign: "right" }}>Seg D+</span><span style={{ textAlign: "right" }}>Cutoff</span>
            </div>
            {checkpoints.map((cp, i) => (
              <div
                key={cp.id || i}
                style={{
                  ...STYLES.cpRow,
                  background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.015)",
                }}
              >
                <span style={STYLES.cpCode}>{cp.code}</span>
                <span style={STYLES.cpName} title={cp.name}>{cp.name || "—"}</span>
                <span style={STYLES.cpNum}>{cp.distanceFromStartKm}</span>
                <span style={STYLES.cpElev}>{cp.segmentElevGain ? `+${cp.segmentElevGain}m` : "—"}</span>
                <span style={{
                  ...STYLES.cpCutoff,
                  color: cp.cutoffArrivalDatetime ? ADMIN_COLORS.textPrimary : ADMIN_COLORS.textSubtle,
                }}>
                  {cp.cutoffArrivalDatetime ? cp.cutoffArrivalDatetime.slice(11, 16) : "—"}
                </span>
              </div>
            ))}
          </div>

          {error && <Banner kind="error">{error}</Banner>}
          <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
            <SecondaryBtn onClick={() => setStep("select")}>← Back</SecondaryBtn>
            <PrimaryBtn onClick={handleImport} loading={loading}>
              {loading ? "Importing…" : `Import ${checkpoints.length} checkpoints`}
            </PrimaryBtn>
          </div>
        </>
      )}

      {step === "done" && (
        <>
          <Banner kind="success">
            <div style={{ fontWeight: 600 }}>{checkpoints.length} checkpoints imported</div>
            <div style={{ fontSize: 11, opacity: 0.85 }}>Race <code style={STYLES.code}>dataPhase</code> advanced to <code style={STYLES.code}>race_book</code>.</div>
          </Banner>
          <div style={{ marginTop: 12 }}>
            <SecondaryBtn onClick={() => { setStep("select"); setImages([]); setCheckpoints([]); }}>
              Import another race
            </SecondaryBtn>
          </div>
        </>
      )}
    </ModeCard>
  );
}

// ═════════════════════════════════════════════════════════════════════
// MODE 3 — GPX import
// ═════════════════════════════════════════════════════════════════════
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
  const [step, setStep] = useState("select");
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState("");

  useEffect(() => {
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
      setProgress("Parsing GPX…");

      if (type === "stations") {
        const result = parseStationsFile(text);
        setParseResult(result);
        if (result.success && existingCps.length > 0) {
          setProgress("Matching waypoints to checkpoints…");
          const matches = matchWaypointsToCps(result.waypoints, existingCps);
          setMatchResult(matches);
        }
      } else {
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
    setLoading(true); setError(null);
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
        trackUrl: null,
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
    setLoading(true); setError(null);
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
      await updateRaceGpxData(db, eventId, editionId, raceId, {
        stationsUrl: null,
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
  const stepIdx = { select: 0, parsed: 1, done: 2 }[step];

  return (
    <ModeCard
      icon={G.map(ADMIN_COLORS.accentGreen, 18)}
      title="Mode 3 · GPX Import"
      subtitle={<>
        <strong style={{ color: ADMIN_COLORS.textPrimary, fontWeight: 600 }}>Track file:</strong>{" "}
        cumulative distance, D+/D−, elevation range, start/finish coords.{" "}
        <strong style={{ color: ADMIN_COLORS.textPrimary, fontWeight: 600 }}>Stations file:</strong>{" "}
        CP waypoints matched to existing checkpoints by code.
      </>}
      accent={ADMIN_COLORS.accentGreen}
      steps={["Select race", "Parse GPX", "Done"]}
      current={stepIdx}
    >
      <RaceSelector
        events={events}
        editions={editions}
        races={races}
        eventId={eventId} editionId={editionId} raceId={raceId}
        onSelectEvent={loadEditions}
        onSelectEdition={(v) => loadRaces(eventId, v)}
        onSelectRace={(v) => loadCps(eventId, editionId, v)}
        selectedRace={selectedRace}
        raceMeta={selectedRace && `${existingCps.length} checkpoints in DB`}
      />

      {raceId && step === "select" && (
        <Field label="GPX file" hint=".gpx — auto-detected as track or stations">
          <Dropzone
            accept=".gpx,application/gpx+xml"
            label="Drop .gpx file"
            hint="Track · Stations"
            accent={ADMIN_COLORS.accentGreen}
            onFile={handleGpxFile}
          />
        </Field>
      )}

      {loading && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, color: ADMIN_COLORS.textMuted, fontSize: 12, marginTop: 8 }}>
          <Spinner color={ADMIN_COLORS.accentAmber} size={11} />
          <span>{progress || "Processing…"}</span>
        </div>
      )}
      {error && <Banner kind="error">{error}</Banner>}

      {/* Track */}
      {step === "parsed" && parseResult?.success && gpxType === "track" && (
        <>
          <Banner kind="success">
            <div style={{ fontWeight: 600 }}>Track parsed</div>
            <div style={{ fontSize: 11, opacity: 0.85 }}>{parseResult.processingTimeMs}ms · {parseResult.trackpointCount.toLocaleString()} trackpoints</div>
          </Banner>
          <div style={STYLES.statGrid}>
            {[
              ["Distance",        `${parseResult.distanceKm} km`],
              ["D+",              `${parseResult.elevationGain} m`],
              ["D−",              `${parseResult.elevationLoss} m`],
              ["Min elev.",       `${parseResult.minElevation} m`],
              ["Max elev.",       `${parseResult.maxElevation} m`],
              ["Trackpoints",     parseResult.trackpointCount.toLocaleString()],
              ["Start",           `${parseResult.startLat?.toFixed(5)}, ${parseResult.startLon?.toFixed(5)}`],
              ["Finish",          `${parseResult.finishLat?.toFixed(5)}, ${parseResult.finishLon?.toFixed(5)}`],
            ].map(([k, v]) => (
              <div key={k} style={STYLES.statRowInline}>
                <span style={STYLES.statKey}>{k}</span>
                <span style={STYLES.statVal}>{v}</span>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12 }}>
            <PrimaryBtn onClick={handleApplyTrack} loading={loading}>Apply to race doc</PrimaryBtn>
          </div>
        </>
      )}

      {/* Stations */}
      {step === "parsed" && parseResult?.success && gpxType === "stations" && (
        <>
          <Banner kind="success">
            <div style={{ fontWeight: 600 }}>{parseResult.waypointCount} waypoints parsed</div>
            {matchResult && (
              <div style={{ fontSize: 11, opacity: 0.85 }}>
                Matched {matchResult.filter(m => m.matchedCpId).length}/{matchResult.length} to existing CPs
              </div>
            )}
          </Banner>

          {matchResult && (
            <div style={STYLES.cpTable}>
              <div style={{ ...STYLES.cpHeaderRow, gridTemplateColumns: "70px 1fr 100px 140px" }}>
                <span>Code</span><span>Name</span><span>Match</span><span style={{ textAlign: "right" }}>Coords</span>
              </div>
              {matchResult.map((m, i) => (
                <div key={i} style={{ ...STYLES.cpRow, gridTemplateColumns: "70px 1fr 100px 140px" }}>
                  <span style={STYLES.cpCode}>{m.waypointCode}</span>
                  <span style={STYLES.cpName}>{m.waypoint.name || "—"}</span>
                  <span style={{
                    fontSize: 10, fontFamily: ADMIN_TYPE.fontMono,
                    letterSpacing: "0.08em", textTransform: "uppercase",
                    color: m.matchedCpId ? ADMIN_COLORS.accentGreen : ADMIN_COLORS.accentRed,
                    display: "inline-flex", alignItems: "center", gap: 4,
                  }}>
                    {m.matchedCpId
                      ? <>{G.check(ADMIN_COLORS.accentGreen, 10)} {m.matchType}</>
                      : "unmatched"}
                  </span>
                  <span style={{ ...STYLES.cpCoords, textAlign: "right" }}>
                    {m.waypoint.lat?.toFixed(4)}, {m.waypoint.lon?.toFixed(4)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {!matchResult && existingCps.length === 0 && (
            <Banner kind="warning">
              No checkpoints in DB for this race. Import checkpoints first (Mode 2), then re-run GPX stations import.
            </Banner>
          )}

          <div style={{ marginTop: 12 }}>
            <PrimaryBtn
              onClick={handleApplyStations}
              loading={loading}
              disabled={!matchResult || matchResult.filter(m => m.matchedCpId).length === 0}
            >
              Apply {matchResult?.filter(m => m.matchedCpId).length || 0} matches to checkpoints
            </PrimaryBtn>
          </div>
        </>
      )}

      {step === "done" && (
        <>
          <Banner kind="success">GPX data applied · race doc updated.</Banner>
          <div style={{ marginTop: 12 }}>
            <SecondaryBtn onClick={() => { setStep("select"); setGpxFile(null); setParseResult(null); setMatchResult(null); setGpxType(null); }}>
              Import another
            </SecondaryBtn>
          </div>
        </>
      )}
    </ModeCard>
  );
}

// ═════════════════════════════════════════════════════════════════════
// MAIN
// ═════════════════════════════════════════════════════════════════════
export default function AdminImportTab({ db }) {
  const [mode, setMode] = useState(1);

  const MODES = [
    { id: 1, label: "Race Import",         desc: "Event + edition + races from poster",  icon: G.flag,  accent: ADMIN_COLORS.accentAmber },
    { id: 2, label: "Checkpoints",         desc: "From cut-off table image",             icon: G.image, accent: ADMIN_COLORS.accentBlue  },
    { id: 3, label: "GPX",                 desc: "Track or stations file",               icon: G.map,   accent: ADMIN_COLORS.accentGreen },
  ];

  return (
    <div style={STYLES.root}>
      {/* Header */}
      <div style={STYLES.header}>
        <div>
          <div style={STYLES.kicker}>Admin · Ingestion</div>
          <h2 style={STYLES.title}>AI Import</h2>
          <div style={STYLES.subtitle}>
            Three pipelines: poster → race, cut-off table → checkpoints, GPX → coordinates &amp; stats.
          </div>
        </div>
      </div>

      {/* Mode tabs */}
      <div style={STYLES.modeBar}>
        {MODES.map(m => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              style={{
                ...STYLES.modeTab,
                background: active ? `${m.accent}14` : ADMIN_COLORS.surfaceBase,
                border: `1px solid ${active ? `${m.accent}55` : ADMIN_COLORS.surfaceBorder}`,
              }}
            >
              <div style={{
                width: 28, height: 28, flexShrink: 0,
                borderRadius: 6,
                background: active ? `${m.accent}20` : ADMIN_COLORS.surfaceSunken,
                border: `1px solid ${active ? `${m.accent}55` : ADMIN_COLORS.surfaceBorder}`,
                color: active ? m.accent : ADMIN_COLORS.textSubtle,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                {m.icon(active ? m.accent : ADMIN_COLORS.textSubtle, 14)}
              </div>
              <div style={{ textAlign: "left", minWidth: 0 }}>
                <div style={{
                  fontFamily: ADMIN_TYPE.fontMono,
                  fontSize: 9, fontWeight: 600,
                  letterSpacing: "0.14em", textTransform: "uppercase",
                  color: active ? m.accent : ADMIN_COLORS.textSubtle,
                  marginBottom: 2,
                }}>Mode {m.id}</div>
                <div style={{
                  fontFamily: ADMIN_TYPE.fontDisplay,
                  fontSize: 13, fontWeight: 600,
                  color: active ? ADMIN_COLORS.textPrimary : ADMIN_COLORS.textSecondary,
                  letterSpacing: "-0.005em",
                  whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                }}>{m.label}</div>
                <div style={{
                  fontSize: 11,
                  color: ADMIN_COLORS.textSubtle,
                  whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                }}>{m.desc}</div>
              </div>
            </button>
          );
        })}
      </div>

      {mode === 1 && <Mode1Import db={db} />}
      {mode === 2 && <Mode2Import db={db} />}
      {mode === 3 && <Mode3Import db={db} />}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════
// STYLES
// ═════════════════════════════════════════════════════════════════════
const STYLES = {
  root: {
    padding: "0 0 40px",
    color: ADMIN_COLORS.textPrimary,
    fontFamily: ADMIN_TYPE.fontFamily,
  },

  // header
  header: {
    marginBottom: 20,
    paddingBottom: 18,
    borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
  },
  kicker: {
    ...ADMIN_TYPE.caption,
    color: ADMIN_COLORS.accentGreen,
    marginBottom: 6,
  },
  title: {
    margin: 0,
    fontFamily: ADMIN_TYPE.fontDisplay,
    fontSize: 24, fontWeight: 700,
    color: ADMIN_COLORS.textPrimary,
    letterSpacing: "-0.01em",
  },
  subtitle: {
    marginTop: 6,
    color: ADMIN_COLORS.textMuted,
    fontSize: 12,
    maxWidth: 600,
    lineHeight: 1.5,
  },

  // mode bar
  modeBar: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: 10,
    marginBottom: 20,
  },
  modeTab: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "12px 14px",
    borderRadius: 8,
    cursor: "pointer",
    transition: "background 0.15s, border-color 0.15s",
    fontFamily: ADMIN_TYPE.fontFamily,
    textAlign: "left",
  },

  // mode card
  modeCard: {
    background: ADMIN_COLORS.surfaceBase,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: 10,
    boxShadow: ADMIN_SHADOW.sm,
    overflow: "hidden",
  },
  modeCardHeader: {
    padding: "14px 20px",
    borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    background: ADMIN_COLORS.surfaceSunken,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    flexWrap: "wrap",
  },
  modeCardTitle: {
    fontFamily: ADMIN_TYPE.fontDisplay,
    fontSize: 14, fontWeight: 700,
    color: ADMIN_COLORS.textPrimary,
    letterSpacing: "-0.005em",
  },
  modeCardSubtitle: {
    marginTop: 2,
    fontSize: 11,
    color: ADMIN_COLORS.textMuted,
    maxWidth: 540,
    lineHeight: 1.5,
  },

  // stepper
  stepper: {
    display: "flex",
    alignItems: "center",
    gap: 0,
    flexShrink: 0,
  },
  stepItem: {
    display: "flex",
    alignItems: "center",
    gap: 6,
  },
  stepDot: {
    width: 22, height: 22,
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 10,
    fontWeight: 700,
    transition: "background 0.2s, color 0.2s, border-color 0.2s",
  },
  stepLabel: {
    fontSize: 10,
    fontFamily: ADMIN_TYPE.fontMono,
    fontWeight: 600,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
  },
  stepLine: {
    flex: "0 0 24px",
    height: 1,
    margin: "0 8px",
    transition: "background 0.2s",
  },

  // form
  select: {
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: 6,
    color: ADMIN_COLORS.textPrimary,
    fontSize: 13,
    padding: "8px 10px",
    width: "100%",
    outline: "none",
    fontFamily: ADMIN_TYPE.fontFamily,
    cursor: "pointer",
  },
  textarea: {
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: 6,
    color: ADMIN_COLORS.textPrimary,
    fontSize: 12,
    padding: "10px",
    width: "100%",
    outline: "none",
    boxSizing: "border-box",
    resize: "vertical",
    fontFamily: ADMIN_TYPE.fontMono,
    lineHeight: 1.55,
  },
  raceMetaBar: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "8px 12px",
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: 6,
    marginBottom: 14,
    flexWrap: "wrap",
  },

  // dropzone
  dropzone: {
    border: "2px dashed",
    borderRadius: 8,
    padding: "28px 20px",
    textAlign: "center",
    cursor: "pointer",
    transition: "border-color 0.15s, background 0.15s",
  },

  // image chips
  imageList: {
    display: "flex",
    gap: 6,
    flexWrap: "wrap",
    marginTop: 10,
    marginBottom: 8,
  },
  imageChip: {
    display: "inline-flex",
    alignItems: "center",
    fontSize: 11,
    fontFamily: ADMIN_TYPE.fontMono,
    padding: "4px 4px 4px 8px",
    borderRadius: 4,
    background: ADMIN_COLORS.accentAmberBg,
    border: `1px solid ${ADMIN_COLORS.accentAmberBorder}`,
    color: ADMIN_COLORS.accentAmber,
    maxWidth: 220,
  },
  imageChipX: {
    background: "transparent",
    border: "none",
    color: ADMIN_COLORS.accentAmber,
    cursor: "pointer",
    fontSize: 11,
    padding: "2px 6px",
    marginLeft: 4,
    opacity: 0.7,
  },

  // checkbox
  checkboxRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    margin: "12px 0",
    cursor: "pointer",
    userSelect: "none",
  },
  checkbox: {
    accentColor: ADMIN_COLORS.accentAmber,
    width: 14, height: 14,
    cursor: "pointer",
  },

  // preview
  preview: {
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: 6,
    padding: "12px 14px",
    fontSize: 11,
    color: ADMIN_COLORS.textSecondary,
    fontFamily: ADMIN_TYPE.fontMono,
    overflow: "auto",
    lineHeight: 1.5,
    margin: 0,
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
  },
  copyBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    display: "inline-flex",
    alignItems: "center",
    background: ADMIN_COLORS.surfaceBase,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: 4,
    color: ADMIN_COLORS.textMuted,
    fontSize: 10,
    fontFamily: ADMIN_TYPE.fontMono,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    padding: "3px 8px",
    cursor: "pointer",
    zIndex: 1,
  },

  // cp table
  cpTable: {
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: 6,
    overflow: "hidden",
    maxHeight: 360,
    overflowY: "auto",
    marginTop: 10,
  },
  cpHeaderRow: {
    display: "grid",
    gridTemplateColumns: "70px 1fr 70px 70px 70px",
    gap: 8,
    alignItems: "center",
    padding: "8px 12px",
    background: ADMIN_COLORS.surfaceBase,
    borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    fontSize: 9, fontWeight: 600,
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    color: ADMIN_COLORS.textSubtle,
    fontFamily: ADMIN_TYPE.fontMono,
  },
  cpRow: {
    display: "grid",
    gridTemplateColumns: "70px 1fr 70px 70px 70px",
    gap: 8,
    alignItems: "center",
    padding: "8px 12px",
    fontSize: 12,
    borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}30`,
  },
  cpCode: {
    fontSize: 11, fontWeight: 700,
    color: ADMIN_COLORS.accentAmber,
    fontFamily: ADMIN_TYPE.fontMono,
    letterSpacing: "0.04em",
  },
  cpName: {
    fontSize: 12,
    color: ADMIN_COLORS.textPrimary,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  cpNum: {
    fontSize: 11,
    color: ADMIN_COLORS.textSecondary,
    fontFamily: ADMIN_TYPE.fontMono,
    textAlign: "right",
  },
  cpElev: {
    fontSize: 11,
    color: ADMIN_COLORS.textMuted,
    fontFamily: ADMIN_TYPE.fontMono,
    textAlign: "right",
  },
  cpCutoff: {
    fontSize: 11,
    fontFamily: ADMIN_TYPE.fontMono,
    textAlign: "right",
  },
  cpCoords: {
    fontSize: 10,
    color: ADMIN_COLORS.textMuted,
    fontFamily: ADMIN_TYPE.fontMono,
  },

  // GPX stats grid
  statGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: 4,
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: 6,
    padding: "10px 14px",
    marginTop: 10,
  },
  statRowInline: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "baseline",
    padding: "4px 0",
    gap: 8,
    minWidth: 0,
  },
  statKey: {
    fontSize: 10,
    fontFamily: ADMIN_TYPE.fontMono,
    color: ADMIN_COLORS.textSubtle,
    letterSpacing: "0.10em",
    textTransform: "uppercase",
    flexShrink: 0,
  },
  statVal: {
    fontSize: 12,
    color: ADMIN_COLORS.textPrimary,
    fontWeight: 600,
    fontFamily: ADMIN_TYPE.fontMono,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  code: {
    fontFamily: ADMIN_TYPE.fontMono,
    fontSize: 11,
    padding: "1px 6px",
    borderRadius: 3,
    background: "rgba(0,0,0,0.25)",
    color: "inherit",
  },
};

// Inject spinner keyframes once
if (typeof document !== "undefined" && !document.getElementById("admin-import-anim")) {
  const style = document.createElement("style");
  style.id = "admin-import-anim";
  style.textContent = `@keyframes adminImportSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`;
  document.head.appendChild(style);
}
