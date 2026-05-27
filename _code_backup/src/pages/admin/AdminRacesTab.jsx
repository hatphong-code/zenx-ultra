/**
 * AdminRacesTab v4 (D3-S1)
 * Full CRUD cho race registry schema v3.0
 * 
 * Layout: 3-panel
 *   LEFT:   continent → country → event list
 *   CENTER: event detail + editions
 *   RIGHT:  edition detail + races + (checkpoints count)
 * 
 * Replace: src/pages/admin/AdminRacesTab.jsx
 */

import React, { useState, useEffect, useCallback } from "react";
import {
  getRaceEvents, getEditions, getRaces, getContinents, getCountries, getSeries,
  saveRaceEventAdmin, saveEditionAdmin, saveRaceAdmin, deleteRaceAdmin,
  deleteEditionAdmin, duplicateEditionAdmin, getRaceEventsByCountry,
} from "../../lib/db/adminDb";
import { getCheckpoints } from "../../lib/db/raceRegistryDb";
import QualificationEditor from "./QualificationEditor";
import {
  ADMIN_S, ADMIN_COLORS, ADMIN_SHADOW,
  getDiffBadgeStyle, getPhaseBadgeStyle, getStatusBadgeStyle, getQualBadgeStyle,
} from "./adminTokens";

// Local S — extends ADMIN_S with tab-specific styles
const S = { ...ADMIN_S };

const DATA_PHASE_COLORS = {
  announced:    '#2563EB',
  race_book:    '#D97706',
  gpx_track:    '#059669',
  gpx_complete: '#15803D',
};

const STATUS_COLORS = {
  announced: '#2563EB',
  active:    '#059669',
  completed: '#6B7280',
  cancelled: '#DC2626',
};

function Badge({ label, color = "#9CA3AF" }) {
  return (
    <span style={{ ...S.badge, background: `${color}22`, color, border: `1px solid ${color}44` }}>
      {label}
    </span>
  );
}

function Input({ label, value, onChange, placeholder, type = "text", small }) {
  return (
    <div style={S.formGroup}>
      {label && <label style={S.label}>{label}</label>}
      <input
        type={type}
        value={value || ""}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={{ ...S.input, ...(small ? { fontSize: 12, padding: "6px 8px" } : {}) }}
      />
    </div>
  );
}

function Select({ label, value, onChange, options, small }) {
  return (
    <div style={S.formGroup}>
      {label && <label style={S.label}>{label}</label>}
      <select
        value={value || ""}
        onChange={e => onChange(e.target.value)}
        style={{ ...S.input, ...(small ? { fontSize: 12, padding: "6px 8px" } : {}) }}
      >
        <option value="">— select —</option>
        {options.map(o => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RACE FORM (inline)
// ─────────────────────────────────────────────────────────────────────────────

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
    <div style={{ background: ADMIN_COLORS.surfaceSunken, borderRadius: 8, padding: 14, marginBottom: 8, border: `1px solid ${ADMIN_COLORS.surfaceBorder}` }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Input label="Race Name" value={form.name} onChange={v => set("name", v)} placeholder="VMM 100K" />
        <Input label="Distance (km)" type="number" value={form.distanceKm} onChange={v => set("distanceKm", parseFloat(v))} />
        <Input label="Elevation Gain (m)" type="number" value={form.elevationGain} onChange={v => set("elevationGain", parseFloat(v))} />
        <Input label="Cutoff (hours)" type="number" value={form.totalCutoffHrs} onChange={v => set("totalCutoffHrs", parseFloat(v))} />
        <Input label="Start Date" type="date" value={form.startDate} onChange={v => set("startDate", v)} />
        <Input label="Start Time" type="time" value={form.startTime} onChange={v => set("startTime", v)} />
        <Select label="Terrain" value={form.terrainType} onChange={v => set("terrainType", v)}
          options={[
            { value: "technical", label: "Technical" },
            { value: "moderate", label: "Moderate" },
            { value: "runnable", label: "Runnable" },
          ]}
        />
        <Select label="Difficulty" value={form.difficultyTier} onChange={v => set("difficultyTier", v)}
          options={[
            { value: "B", label: "B — Entry" },
            { value: "A", label: "A — Intermediate" },
            { value: "S", label: "S — Hard" },
            { value: "SS", label: "SS — Elite" },
          ]}
        />
        <Select label="Category" value={form.raceCategory} onChange={v => set("raceCategory", v)}
          options={["5K","10K","20K","50K","100K","100M","200K+"].map(v => ({ value: v, label: v }))}
        />
        {/* Running Stones — read-only, auto-synced from UTMB qualification */}
        <div style={S.formGroup}>
          <label style={S.label}>Running Stones (auto)</label>
          <div style={{
            ...S.input, display: "flex", alignItems: "center", cursor: "default",
            color: form.runningStones ? ADMIN_COLORS.utmbColor : ADMIN_COLORS.textSubtle,
            background: form.runningStones ? ADMIN_COLORS.accentBlueBg : ADMIN_COLORS.surfaceSunken,
            fontSize: 12, fontWeight: form.runningStones ? 600 : 400,
          }}>
            {form.runningStones ? `◆ ${form.runningStones} stones` : "— set via Qualifications"}
          </div>
        </div>
      </div>

      <div style={{ ...S.row, marginTop: 6 }}>
        <label style={{ ...S.label, margin: 0, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
          <input type="checkbox" checked={!!form.isMultiDay} onChange={e => set("isMultiDay", e.target.checked)} />
          Multi-day race
        </label>
      </div>

      <QualificationEditor qualifications={form.qualifications ?? []} onChange={handleQualsChange} />

      <div style={{ ...S.row, marginTop: 14, justifyContent: "flex-end" }}>
        <button style={{ ...S.btn, ...S.btnSecondary }} onClick={onCancel}>Cancel</button>
        <button style={{ ...S.btn, ...S.btnPrimary }} onClick={() => onSave(form)}>Save Race</button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// DUPLICATE EDITION MODAL
// ─────────────────────────────────────────────────────────────────────────────

function DuplicateEditionModal({ edition, eventId, db, onDone, onClose }) {
  const [newYear, setNewYear] = useState(String(new Date().getFullYear() + 1));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleDuplicate() {
    setLoading(true);
    setError(null);
    try {
      const baseId = edition.id.replace(/_\d{4}$/, "");
      const newEditionId = `${baseId}_${newYear}`;
      const yearOffset = parseInt(newYear) - parseInt(edition.eventStartDate?.slice(0, 4) || new Date().getFullYear());

      function shiftYear(dateStr) {
        if (!dateStr) return dateStr;
        const y = parseInt(dateStr.slice(0, 4)) + yearOffset;
        return y + dateStr.slice(4);
      }

      await duplicateEditionAdmin(db, eventId, edition.id, newEditionId, {
        displayName: `${edition.displayName?.replace(/\d{4}/, newYear)}`,
        eventStartDate: shiftYear(edition.eventStartDate),
        eventEndDate: shiftYear(edition.eventEndDate),
        status: "announced",
        postponedFrom: null,
        notes: null,
      });
      onDone(newEditionId);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(17,24,39,0.45)", zIndex: 2000,
      display: "flex", alignItems: "center", justifyContent: "center",
    }}>
      <div style={{ background: "#FFFFFF", borderRadius: 10, padding: 24, width: 360, border: "1px solid #E3E6EA" }}>
        <div style={{ fontSize: 14, color: "#111827", fontWeight: 600, marginBottom: 16 }}>
          Duplicate Edition
        </div>
        <div style={{ fontSize: 12, color: "#6B7280", marginBottom: 16 }}>
          Clone <strong style={{ color: "#111827" }}>{edition.displayName}</strong> to a new year. Races are copied, checkpoints are not.
        </div>
        <Input label="New Year" type="number" value={newYear} onChange={setNewYear} placeholder="2027" />
        {error && <div style={{ color: "#DC2626", fontSize: 12, marginBottom: 8 }}>⚠ {error}</div>}
        <div style={{ ...S.row, justifyContent: "flex-end", marginTop: 8 }}>
          <button style={{ ...S.btn, ...S.btnSecondary }} onClick={onClose}>Cancel</button>
          <button style={{ ...S.btn, ...S.btnPrimary }} onClick={handleDuplicate} disabled={loading}>
            {loading ? "Duplicating..." : "Duplicate"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

export default function AdminRacesTab({ db }) {
  const [continents, setContinents] = useState([]);
  const [countries, setCountries] = useState([]);
  const [series, setSeries] = useState([]);
  const [events, setEvents] = useState([]);
  const [editions, setEditions] = useState([]);
  const [races, setRaces] = useState([]);
  const [checkpointCounts, setCheckpointCounts] = useState({});

  const [selectedContinent, setSelectedContinent] = useState(null);
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [selectedEdition, setSelectedEdition] = useState(null);

  const [editingEvent, setEditingEvent] = useState(false);
  const [editingEdition, setEditingEdition] = useState(false);
  const [addingRace, setAddingRace] = useState(false);
  const [editingRace, setEditingRace] = useState(null);
  const [duplicatingEdition, setDuplicatingEdition] = useState(null);

  const [eventForm, setEventForm] = useState({});
  const [editionForm, setEditionForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  // Load initial data
  useEffect(() => {
    Promise.all([
      getContinents(db).catch(() => []),
      getCountries(db).catch(() => []),
      getSeries(db).catch(() => []),
      getRaceEvents(db).catch(() => []),
    ]).then(([c, co, s, e]) => {
      setContinents(c);
      setCountries(co);
      setSeries(s);
      setEvents(e);
    });
  }, [db]);

  // Load editions when event selected
  useEffect(() => {
    if (!selectedEvent) { setEditions([]); setSelectedEdition(null); return; }
    getEditions(db, selectedEvent.id).then(setEditions);
  }, [selectedEvent]);

  // Load races when edition selected
  useEffect(() => {
    if (!selectedEdition || !selectedEvent) { setRaces([]); return; }
    getRaces(db, selectedEvent.id, selectedEdition.id).then(setRaces);
  }, [selectedEdition, selectedEvent]);

  // Load checkpoint counts for races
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

  // ── Save event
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

  // ── Save edition
  async function handleSaveEdition() {
    setSaving(true);
    try {
      await saveEditionAdmin(db, selectedEvent.id, editionForm.id, editionForm);
      const updated = await getEditions(db, selectedEvent.id);
      setEditions(updated);
      setSelectedEdition({ ...editionForm });
      setEditingEdition(false);
      flash("✓ Edition saved");
    } catch (e) { flash(`⚠ ${e.message}`); }
    finally { setSaving(false); }
  }

  // ── Save race
  async function handleSaveRace(form) {
    setSaving(true);
    try {
      const raceId = form.id || `${selectedEdition.id}_${String(form.distanceKm).replace(".", "")}k`;
      await saveRaceAdmin(db, selectedEvent.id, selectedEdition.id, raceId, { ...form, id: raceId });
      const updated = await getRaces(db, selectedEvent.id, selectedEdition.id);
      setRaces(updated);
      setAddingRace(false);
      setEditingRace(null);
      flash("✓ Race saved");
    } catch (e) { flash(`⚠ ${e.message}`); }
    finally { setSaving(false); }
  }

  // ── Delete race
  async function handleDeleteRace(race) {
    if (!window.confirm(`Delete race "${race.name}"? This also deletes all checkpoints.`)) return;
    try {
      await deleteRaceAdmin(db, selectedEvent.id, selectedEdition.id, race.id);
      setRaces(r => r.filter(x => x.id !== race.id));
      flash("✓ Race deleted");
    } catch (e) { flash(`⚠ ${e.message}`); }
  }

  return (
    <div style={{ ...S.root, height: "100%", overflow: "hidden" }}>

      {/* ── LEFT PANEL: Browse ── */}
      <div style={{ ...S.sidebarPanel, width: 300, flexShrink: 0 }}>
        <div style={{ ...S.sidebarHeader, fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "rgba(255,255,255,0.3)" }}>Browse</div>
        <div style={S.panelBody}>

          {/* Continents */}
          <div style={{ ...S.sectionDivider, color: "rgba(255,255,255,0.3)", borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: 6 }}>Continents</div>
          {continents.map(c => (
            <div
              key={c.id}
              style={{ ...S.sidebarItem, ...(selectedContinent?.id === c.id ? S.sidebarItemActive : {}) }}
              onClick={() => { setSelectedContinent(c); setSelectedCountry(null); setSelectedEvent(null); }}
            >
              <span>{c.nameEn}</span>
              <span style={{ ...S.tag }}>{events.filter(e => countries.find(co => co.id === e.countryCode)?.continentId === c.id).length}</span>
            </div>
          ))}

          {/* Countries */}
          {selectedContinent && (
            <>
              <div style={{ ...S.sectionDivider, color: "rgba(255,255,255,0.3)", borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: 6 }}>{selectedContinent.nameEn}</div>
              {filteredCountries.map(c => (
                <div
                  key={c.id}
                  style={{ ...S.sidebarItem, paddingLeft: 20, ...(selectedCountry?.id === c.id ? S.sidebarItemActive : {}) }}
                  onClick={() => { setSelectedCountry(c); setSelectedEvent(null); }}
                >
                  <span>{c.nameEn}</span>
                  <span style={S.tag}>{events.filter(e => e.countryCode === c.id).length}</span>
                </div>
              ))}
            </>
          )}

          {/* Events */}
          <div style={{ ...S.sectionDivider, color: "rgba(255,255,255,0.3)", borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: 6 }}>Events ({filteredEvents.length})</div>
          {filteredEvents.sort((a, b) => (a.nameShort || "").localeCompare(b.nameShort || "")).map(e => (
            <div
              key={e.id}
              style={{ ...S.sidebarItem, ...(selectedEvent?.id === e.id ? S.sidebarItemActive : {}) }}
              onClick={() => { setSelectedEvent(e); setSelectedEdition(null); setEditingEvent(false); }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 600 }}>{e.nameShort}</div>
                <div style={{ fontSize: 11, color: "#6B7280" }}>{e.location}</div>
              </div>
            </div>
          ))}

          <div style={{ padding: "8px 14px" }}>
            <button
              style={{ ...S.btn, ...S.btnSecondary, width: "100%", fontSize: 11 }}
              onClick={() => {
                setSelectedEvent(null);
                setEditingEvent(true);
                setEventForm({ id: "", nameShort: "", nameLong: "", countryCode: "", location: "", seriesId: null, characterNotes: "", tags: [] });
              }}
            >
              + New Event
            </button>
          </div>
        </div>
      </div>

      {/* ── CENTER PANEL: Event + Editions ── */}
      <div style={{ ...S.panel, flex: 1, minWidth: 0, maxWidth: 480 }}>
        <div style={S.panelHeader}>
          {selectedEvent ? selectedEvent.nameShort : "Event Detail"}
          {selectedEvent && !editingEvent && (
            <button style={{ ...S.btn, ...S.btnSecondary, padding: "4px 8px", fontSize: 11 }} onClick={() => { setEditingEvent(true); setEventForm({ ...selectedEvent }); }}>
              Edit
            </button>
          )}
        </div>
        <div style={S.panelBody}>
          {!selectedEvent && !editingEvent && (
            <div style={{ padding: "24px 14px", color: "#9CA3AF", fontSize: 13 }}>Select an event from the left panel</div>
          )}

          {/* Event form */}
          {editingEvent && (
            <div style={{ padding: "12px 14px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <Input label="Event ID *" value={eventForm.id} onChange={v => setEventForm(f => ({ ...f, id: v }))} placeholder="vmm" />
                <Input label="Short Name *" value={eventForm.nameShort} onChange={v => setEventForm(f => ({ ...f, nameShort: v }))} placeholder="VMM" />
                <Input label="Full Name" value={eventForm.nameLong} onChange={v => setEventForm(f => ({ ...f, nameLong: v }))} placeholder="Vietnam Mountain Marathon" />
                <Select label="Country" value={eventForm.countryCode} onChange={v => setEventForm(f => ({ ...f, countryCode: v }))}
                  options={countries.map(c => ({ value: c.id, label: `${c.nameEn} (${c.id})` }))}
                />
                <Input label="Location" value={eventForm.location} onChange={v => setEventForm(f => ({ ...f, location: v }))} placeholder="Sa Pa, Lào Cai" />
                <Select label="Series (optional)" value={eventForm.seriesId || ""} onChange={v => setEventForm(f => ({ ...f, seriesId: v || null }))}
                  options={series.map(s => ({ value: s.id, label: s.name }))}
                />
              </div>
              <Input label="Character Notes" value={eventForm.characterNotes} onChange={v => setEventForm(f => ({ ...f, characterNotes: v }))} />
              <div style={{ ...S.row, justifyContent: "flex-end" }}>
                <button style={{ ...S.btn, ...S.btnSecondary }} onClick={() => setEditingEvent(false)}>Cancel</button>
                <button style={{ ...S.btn, ...S.btnPrimary }} onClick={handleSaveEvent} disabled={saving}>{saving ? "Saving…" : "Save Event"}</button>
              </div>
            </div>
          )}

          {/* Event info */}
          {selectedEvent && !editingEvent && (
            <div style={{ padding: "10px 14px" }}>
              <div style={{ fontSize: 14, color: "#111827", fontWeight: 600, marginBottom: 2 }}>{selectedEvent.nameLong}</div>
              <div style={{ fontSize: 12, color: "#6B7280", marginBottom: 8 }}>{selectedEvent.location} · {selectedEvent.countryCode}</div>
              {selectedEvent.characterNotes && (
                <div style={{ fontSize: 12, color: "#6B7280", marginBottom: 12, lineHeight: 1.5 }}>{selectedEvent.characterNotes}</div>
              )}
              {(selectedEvent.tags || []).map(t => <span key={t} style={{ ...S.tag, marginRight: 4 }}>{t}</span>)}
            </div>
          )}

          {/* Editions */}
          {selectedEvent && (
            <>
              <div style={{ ...S.sectionDivider, marginTop: 8 }}>
                EDITIONS
                <button
                  style={{ ...S.btn, ...S.btnSecondary, padding: "3px 8px", fontSize: 11, marginLeft: 8 }}
                  onClick={() => {
                    setEditingEdition(true);
                    setEditionForm({
                      id: `${selectedEvent.id}_${new Date().getFullYear()}`,
                      displayName: `${selectedEvent.nameShort} ${new Date().getFullYear()}`,
                      eventStartDate: "", eventEndDate: "",
                      organizer: "", website: "", status: "announced",
                      postponedFrom: null, notes: null,
                    });
                  }}
                >+ New</button>
              </div>

              {editingEdition && (
                <div style={{ padding: "10px 14px", background: "#F0F2F5", margin: "0 8px 8px", borderRadius: 8 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <Input label="Edition ID *" value={editionForm.id} onChange={v => setEditionForm(f => ({ ...f, id: v }))} placeholder="vmm_2026" />
                    <Input label="Display Name" value={editionForm.displayName} onChange={v => setEditionForm(f => ({ ...f, displayName: v }))} placeholder="VMM 2026" />
                    <Input label="Start Date" type="date" value={editionForm.eventStartDate} onChange={v => setEditionForm(f => ({ ...f, eventStartDate: v }))} />
                    <Input label="End Date" type="date" value={editionForm.eventEndDate} onChange={v => setEditionForm(f => ({ ...f, eventEndDate: v }))} />
                    <Input label="Organizer" value={editionForm.organizer} onChange={v => setEditionForm(f => ({ ...f, organizer: v }))} />
                    <Input label="Website" value={editionForm.website} onChange={v => setEditionForm(f => ({ ...f, website: v }))} />
                    <Select label="Status" value={editionForm.status} onChange={v => setEditionForm(f => ({ ...f, status: v }))}
                      options={["announced","active","completed","cancelled"].map(v => ({ value: v, label: v }))}
                    />
                  </div>
                  <div style={{ ...S.row, justifyContent: "flex-end" }}>
                    <button style={{ ...S.btn, ...S.btnSecondary }} onClick={() => setEditingEdition(false)}>Cancel</button>
                    <button style={{ ...S.btn, ...S.btnPrimary }} onClick={handleSaveEdition} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
                  </div>
                </div>
              )}

              {editions.map(ed => (
                <div
                  key={ed.id}
                  style={{
                    padding: "11px 16px", cursor: "pointer",
                    borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
                    background: selectedEdition?.id === ed.id ? ADMIN_COLORS.accentGreenBg : "#FFFFFF",
                    borderLeft: selectedEdition?.id === ed.id ? `3px solid ${ADMIN_COLORS.accentGreen}` : "3px solid transparent",
                    transition: "background 0.1s",
                  }}
                  onClick={() => { setSelectedEdition(ed); setEditingEdition(false); }}
                >
                  <div style={{ ...S.rowBetween, marginBottom: 3 }}>
                    <span style={{ fontWeight: 700, fontSize: 13, color: ADMIN_COLORS.textPrimary }}>{ed.displayName}</span>
                    <div style={{ ...S.row, gap: 6 }}>
                      <span style={{ ...S.badge, ...getStatusBadgeStyle(ed.status) }}>{ed.status}</span>
                      <button
                        style={{ ...S.btn, ...S.btnSecondary, padding: "2px 8px", fontSize: 10 }}
                        onClick={e => { e.stopPropagation(); setDuplicatingEdition(ed); }}
                      >⊕ Clone</button>
                    </div>
                  </div>
                  <div style={{ fontSize: 11, color: ADMIN_COLORS.textMuted }}>
                    {ed.eventStartDate}{ed.eventEndDate && ed.eventEndDate !== ed.eventStartDate ? ` → ${ed.eventEndDate}` : ""}
                    {ed.organizer ? ` · ${ed.organizer}` : ""}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* ── RIGHT PANEL: Races ── */}
      <div style={{ ...S.panel, width: 460, flexShrink: 0 }}>
        <div style={S.panelHeader}>
          {selectedEdition ? `${selectedEdition.displayName} Races` : "Races"}
          {selectedEdition && (
            <button
              style={{ ...S.btn, ...S.btnPrimary, padding: "4px 8px", fontSize: 11 }}
              onClick={() => { setAddingRace(true); setEditingRace(null); }}
            >+ Race</button>
          )}
        </div>
        <div style={S.panelBody}>
          {!selectedEdition && (
            <div style={{ padding: "24px 14px", color: "#9CA3AF", fontSize: 13 }}>Select an edition</div>
          )}

          {selectedEdition && addingRace && (
            <div style={{ padding: "8px 10px" }}>
              <div style={{ fontSize: 11, color: "#6B7280", marginBottom: 8, letterSpacing: "0.08em" }}>NEW RACE</div>
              <RaceFormInline onSave={handleSaveRace} onCancel={() => setAddingRace(false)} />
            </div>
          )}

          {selectedEdition && races.sort((a, b) => b.distanceKm - a.distanceKm).map(race => (
            <div key={race.id}>
              {editingRace?.id === race.id ? (
                <div style={{ padding: "8px 10px" }}>
                  <RaceFormInline
                    race={race}
                    onSave={handleSaveRace}
                    onCancel={() => setEditingRace(null)}
                  />
                </div>
              ) : (
                <div style={{
                  ...S.raceCard, margin: "6px 10px",
                  borderLeft: `3px solid ${race.difficultyTier === "SS" ? "#DC2626" : race.difficultyTier === "S" ? "#D97706" : race.difficultyTier === "A" ? "#2563EB" : "#059669"}`,
                }}>
                  <div style={{ ...S.rowBetween, marginBottom: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: 13, color: "#111827", letterSpacing: "-0.01em" }}>{race.name}</span>
                    <div style={{ ...S.row, gap: 4 }}>
                      {race.difficultyTier && <span style={{ ...S.badge, ...getDiffBadgeStyle(race.difficultyTier) }}>{race.difficultyTier}</span>}
                      <span style={{ ...S.badge, ...getPhaseBadgeStyle(race.dataPhase) }}>{race.dataPhase}</span>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 12, marginBottom: 6, fontSize: 12, color: "#374151", fontWeight: 500 }}>
                    <span>{race.distanceKm}km</span>
                    <span style={{ color: "#6B7280" }}>↑{race.elevationGain}m</span>
                    <span style={{ color: "#6B7280" }}>{race.totalCutoffHrs}h cutoff</span>
                    {race.startDate && <span style={{ color: "#9CA3AF" }}>{race.startDate}</span>}
                  </div>
                  <div style={{ display: "flex", gap: 5, marginBottom: 6, flexWrap: "wrap" }}>
                    <span style={S.tag}>{race.terrainType}</span>
                    <span style={S.tag}>{race.raceCategory}</span>
                    {race.isMultiDay && <span style={{ ...S.tag, background: "#FFF7ED", color: "#C2410C", border: "1px solid #FED7AA" }}>multi-day</span>}
                  </div>
                  {(race.qualifications?.length > 0) && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 6 }}>
                      {race.qualifications.map((q, i) => {
                        const qs = getQualBadgeStyle(q.body);
                        const ICONS = { utmb:"◆", itra:"▲", vts:"●", urs:"●", aim:"●" };
                        const label = q.body === "utmb" && q.value ? `${q.value} 🪨` : q.body.toUpperCase();
                        return <span key={i} style={{ ...S.badge, ...qs }}>{ICONS[q.body] ?? "●"} {label}</span>;
                      })}
                    </div>
                  )}
                  {race.gpxDistanceKm && (
                    <div style={{ fontSize: 11, color: "#059669", marginBottom: 6, fontWeight: 500 }}>✓ GPX: {race.gpxDistanceKm}km · {race.gpxElevationGain}m D+</div>
                  )}
                  <div style={{ fontSize: 11, color: "#9CA3AF", marginBottom: 8 }}>
                    {(race.mandatoryGear || []).length} mandatory items · CPs: {checkpointCounts[race.id] ?? "—"}
                  </div>
                  <div style={{ ...S.row, gap: 6 }}>
                    <button style={{ ...S.btn, ...S.btnSecondary, padding: "4px 10px", fontSize: 11 }} onClick={() => setEditingRace(race)}>Edit</button>
                    <button style={{ ...S.btn, ...S.btnDanger, padding: "4px 10px", fontSize: 11 }} onClick={() => handleDeleteRace(race)}>Delete</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Flash message */}
      {msg && (
        <div style={{
          position: "fixed", bottom: 24, right: 24, background: "#FFFFFF",
          border: "1px solid #E3E6EA", borderRadius: 8, padding: "10px 16px",
          fontSize: 13, color: "#111827", zIndex: 9999,
        }}>
          {msg}
        </div>
      )}

      {/* Duplicate Edition Modal */}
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