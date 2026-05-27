// AdminRacesTab.jsx v2 — full CRUD: events, editions, distances, mandatory gear

import { useState, useEffect } from "react";
import {
  getRaceEvents, saveRaceEvent, deleteRaceEvent,
  getEditions, getEdition, saveEdition, deleteEdition,
  getRegions, bumpRaceBookVersion,
} from "../../lib/db/adminDb";
import { GEAR_ITEMS } from "../../lib/engines/gearItemRegistry";

// ─── STYLES ──────────────────────────────────────────────────────────────────

const S = {
  root: { padding: "0 0 60px" },
  panels: { display: "flex", gap: 16, alignItems: "flex-start" },
  leftPanel: { width: 280, flexShrink: 0 },
  rightPanel: { flex: 1, minWidth: 0, overflow: "hidden" },

  // Buttons
  btn: (v = "primary") => ({
    fontSize: 10, letterSpacing: "0.13em", textTransform: "uppercase",
    padding: "6px 14px", borderRadius: 6, cursor: "pointer", whiteSpace: "nowrap",
    border: v === "danger"  ? "1px solid rgba(224,85,85,0.3)"
          : v === "ghost"   ? "1px solid #1E2D42"
          : v === "indigo"  ? "1px solid rgba(108,126,240,0.3)"
          :                   "1px solid rgba(0,200,150,0.25)",
    background: v === "danger"  ? "rgba(224,85,85,0.08)"
              : v === "ghost"   ? "transparent"
              : v === "indigo"  ? "rgba(108,126,240,0.1)"
              :                   "rgba(0,200,150,0.08)",
    color: v === "danger"  ? "#E05555"
         : v === "ghost"   ? "#7FA898"
         : v === "indigo"  ? "#6C7EF0"
         :                   "#00C896",
  }),

  // Event list
  eventItem: (active) => ({
    padding: "10px 12px", borderRadius: 8, cursor: "pointer",
    border: `1px solid ${active ? "rgba(108,126,240,0.4)" : "#1E2D42"}`,
    background: active ? "rgba(108,126,240,0.07)" : "#1E2535",
    marginBottom: 4,
  }),
  eventName: { fontSize: 12, color: "#E8F2EE", fontWeight: 500 },
  eventMeta: { fontSize: 10, color: "#7FA898", marginTop: 2 },

  // Section header
  secHeader: {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    marginBottom: 10, marginTop: 18,
  },
  secLabel: {
    fontSize: 10, color: "#4A5E72", letterSpacing: "0.16em",
    textTransform: "uppercase",
  },

  // Cards
  card: {
    background: "#1E2535", border: "1px solid #1E2D42",
    borderRadius: 9, padding: "14px 16px", marginBottom: 8,
  },
  activeCard: {
    background: "rgba(0,200,150,0.04)", border: "1px solid rgba(0,200,150,0.25)",
    borderRadius: 9, padding: "14px 16px", marginBottom: 8,
  },

  statusBadge: (s) => {
    const m = { active:{bg:"rgba(0,200,150,0.12)",c:"#00C896"}, announced:{bg:"rgba(108,126,240,0.12)",c:"#6C7EF0"}, completed:{bg:"rgba(74,94,114,0.18)",c:"#7FA898"}, cancelled:{bg:"rgba(224,85,85,0.12)",c:"#E05555"} };
    const x = m[s] || m.announced;
    return { display:"inline-block", fontSize:9, letterSpacing:"0.14em", textTransform:"uppercase", padding:"2px 6px", borderRadius:4, background:x.bg, color:x.c };
  },
  penaltyBadge: (p) => ({
    fontSize: 9, letterSpacing: "0.12em", textTransform: "uppercase",
    padding: "2px 6px", borderRadius: 3,
    background: p === "dsq" ? "rgba(224,85,85,0.12)" : "rgba(239,159,39,0.12)",
    color: p === "dsq" ? "#E05555" : "#EF9F27",
    border: p === "dsq" ? "1px solid rgba(224,85,85,0.2)" : "1px solid rgba(239,159,39,0.2)",
  }),

  // Form
  formWrap: {
    background: "#1A2335", border: "1px solid #1E2D42",
    borderRadius: 9, padding: "16px 18px", marginBottom: 12,
  },
  formTitle: { fontSize: 11, color: "#6C7EF0", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 14, fontWeight: 700 },
  fieldGroup: { marginBottom: 10 },
  lbl: { fontSize: 10, color: "#7FA898", letterSpacing: "0.13em", textTransform: "uppercase", marginBottom: 4, display: "block" },
  inp: {
    width: "100%", boxSizing: "border-box",
    background: "#0D1622", border: "1px solid #1E2D42", borderRadius: 7,
    color: "#E8F2EE", fontSize: 12, padding: "7px 10px", outline: "none", fontFamily: "inherit",
  },
  sel: {
    width: "100%", boxSizing: "border-box",
    background: "#0D1622", border: "1px solid #1E2D42", borderRadius: 7,
    color: "#E8F2EE", fontSize: 12, padding: "7px 10px", fontFamily: "inherit",
  },
  grid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 },
  grid3: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 },
  formActions: { display: "flex", gap: 8, marginTop: 14 },

  // Msg
  msg: (t) => ({
    fontSize: 11, padding: "8px 12px", borderRadius: 7, marginBottom: 10,
    background: t === "error" ? "rgba(224,85,85,0.08)" : "rgba(0,200,150,0.08)",
    border: `1px solid ${t === "error" ? "rgba(224,85,85,0.2)" : "rgba(0,200,150,0.2)"}`,
    color: t === "error" ? "#E05555" : "#00C896",
  }),

  // Gear row in distance
  gearRow: {
    display: "flex", alignItems: "center", gap: 8,
    padding: "6px 0", borderBottom: "1px solid rgba(30,45,66,0.6)",
  },
  gearName: { flex: 1, fontSize: 11, color: "#C8DED8" },
  gearId: { fontSize: 10, color: "#4A5E72", fontFamily: "monospace" },

  // Distance block
  distBlock: {
    background: "rgba(255,255,255,0.02)", border: "1px solid #1E2D42",
    borderRadius: 8, padding: "12px 14px", marginBottom: 8,
  },
  distHeader: { display: "flex", alignItems: "center", gap: 10, marginBottom: 8 },
  distKey: { fontSize: 12, color: "#6C7EF0", fontFamily: "monospace", fontWeight: 700, flex: 1 },
  distMeta: { fontSize: 10, color: "#7FA898" },
};

// ─── GEAR ITEM OPTIONS (for selector) ────────────────────────────────────────
const GEAR_OPTIONS = Object.values(GEAR_ITEMS).map(g => ({
  value: g.id,
  label: `${g.id} — ${g.name}`,
  defaultPenalty: g.defaultPenalty === "dsq" ? "dsq" : "time",
}));

const TERRAIN_OPTIONS = ["technical", "moderate", "runnable"];
const STATUS_OPTIONS   = ["announced", "active", "completed", "cancelled"];

// ─── EMPTY FORMS ─────────────────────────────────────────────────────────────
const emptyEventForm = () => ({
  id: "", nameShort: "", nameLong: "", regionId: "", location: "",
  organizer: "", orgCode: "", website: "", typicalMonth: "",
  difficultyTier: "A", tags: "",
});
const emptyEditionForm = () => ({
  id: "", displayName: "", announcedDate: "", currentRaceDate: "",
  status: "announced", postponedFrom: "", notes: "",
});
const emptyDistForm = () => ({
  key: "", distanceKm: "", elevationGain: "", totalCutoffHrs: "",
  terrainType: "technical", isMultiDay: false,
});
const emptyGearForm = () => ({ itemId: GEAR_OPTIONS[0]?.value || "", penaltyType: "dsq" });

// ─── MAIN ─────────────────────────────────────────────────────────────────────

export default function AdminRacesTab() {
  const [regions,        setRegions]        = useState([]);
  const [events,         setEvents]         = useState([]);
  const [activeEventId,  setActiveEventId]  = useState(null);
  const [editions,       setEditions]       = useState([]);
  const [activeEdition,  setActiveEdition]  = useState(null); // full edition doc
  const [activeDistKey,  setActiveDistKey]  = useState(null);

  // Forms
  const [eventForm,  setEventForm]  = useState(null); // null = hidden
  const [editionForm,setEditionForm]= useState(null);
  const [distForm,   setDistForm]   = useState(null); // null | { mode:"new"|"edit", data }
  const [gearForm,   setGearForm]   = useState(null); // null | { distKey }
  const [dupModal,   setDupModal]   = useState(null); // null | { sourceEdition, newYear }
  const [expandedDist, setExpandedDist] = useState(new Set()); // expanded distance keys

  const [saving,  setSaving]  = useState(false);
  const [bumping, setBumping] = useState(null);
  const [msg,     setMsg]     = useState(null);

  useEffect(() => { loadAll(); }, []);
  useEffect(() => { if (activeEventId) loadEditions(activeEventId); }, [activeEventId]);

  async function loadAll() {
    try {
      const [r, e] = await Promise.all([getRegions(), getRaceEvents()]);
      setRegions(r);
      setEvents(e);
    } catch (e) { flash(e.message, "error"); }
  }

  async function loadEditions(eventId) {
    try {
      const eds = await getEditions(eventId);
      setEditions(eds);
      setActiveEdition(null);
      setActiveDistKey(null);
    } catch (e) { flash(e.message, "error"); }
  }

  async function selectEdition(ed) {
    // ed already has full data from list
    setActiveEdition(ed);
    setActiveDistKey(null);
    setDistForm(null);
    setGearForm(null);
  }

  function flash(text, type = "ok") {
    setMsg({ text, type });
    setTimeout(() => setMsg(null), 3000);
  }

  // ── EVENT CRUD ──────────────────────────────────────────────────────────────

  async function submitEvent() {
    if (!eventForm.id || !eventForm.nameShort) { flash("ID and short name required", "error"); return; }
    setSaving(true);
    try {
      const { id, tags, ...rest } = eventForm;
      await saveRaceEvent(id, { ...rest, tags: tags.split(",").map(s => s.trim()).filter(Boolean) });
      await loadAll();
      setActiveEventId(id);
      setEventForm(null);
      flash("Race event saved ✓");
    } catch (e) { flash(e.message, "error"); }
    finally { setSaving(false); }
  }

  async function removeEvent(id) {
    if (!window.confirm("Delete this race event and all editions?")) return;
    try {
      await deleteRaceEvent(id);
      if (activeEventId === id) { setActiveEventId(null); setEditions([]); setActiveEdition(null); }
      await loadAll();
      flash("Deleted ✓");
    } catch (e) { flash(e.message, "error"); }
  }

  // ── EDITION CRUD ────────────────────────────────────────────────────────────

  async function submitEdition() {
    if (!editionForm.id || !editionForm.displayName) { flash("ID and display name required", "error"); return; }
    setSaving(true);
    try {
      const { id, ...rest } = editionForm;
      // Preserve existing distances when editing
      const existing = editions.find(e => e.id === id);
      const distances = existing?.distances || {};
      await saveEdition(activeEventId, id, { ...rest, distances });
      const eds = await getEditions(activeEventId);
      setEditions(eds);
      const updated = eds.find(e => e.id === id);
      if (updated) setActiveEdition(updated);
      setEditionForm(null);
      flash("Edition saved ✓");
    } catch (e) { flash(e.message, "error"); }
    finally { setSaving(false); }
  }

  async function removeEdition(editionId) {
    if (!window.confirm("Delete this edition?")) return;
    try {
      await deleteEdition(activeEventId, editionId);
      const eds = await getEditions(activeEventId);
      setEditions(eds);
      setActiveEdition(null);
      setActiveDistKey(null);
      flash("Deleted ✓");
    } catch (e) { flash(e.message, "error"); }
  }

  async function confirmDuplicate() {
    const { sourceEdition, newYear } = dupModal;
    if (!newYear || newYear.length !== 4 || isNaN(newYear)) {
      flash("Enter a valid 4-digit year", "error"); return;
    }
    setSaving(true);
    try {
      const sourceYear = sourceEdition.id.match(/\d{4}/)?.[0] || "";
      const newId      = sourceYear ? sourceEdition.id.replace(sourceYear, newYear) : `${sourceEdition.id}_${newYear}`;
      const newDisplay = sourceYear ? sourceEdition.displayName.replace(sourceYear, newYear) : `${sourceEdition.displayName} ${newYear}`;
      const eds = await getEditions(activeEventId);
      if (eds.find(e => e.id === newId)) { flash(`Edition "${newId}" already exists`, "error"); setSaving(false); return; }
      const clonedDistances = {};
      for (const [dk, dist] of Object.entries(sourceEdition.distances || {})) {
        clonedDistances[dk] = { ...dist, startDate: null, startTime: null, raceBookVersion: "v1", raceBookUpdatedAt: null };
      }
      await saveEdition(activeEventId, newId, {
        displayName: newDisplay, announcedDate: null, currentRaceDate: null,
        status: "announced", postponedFrom: null,
        notes: `Duplicated from ${sourceEdition.displayName}`,
        distances: clonedDistances,
      });
      const refreshed = await getEditions(activeEventId);
      setEditions(refreshed);
      const created = refreshed.find(e => e.id === newId);
      if (created) setActiveEdition(created);
      setDupModal(null);
      flash(`Duplicated → ${newDisplay} ✓`);
    } catch (e) { flash(e.message, "error"); }
    finally { setSaving(false); }
  }

  function toggleDist(dk) {
    setExpandedDist(prev => {
      const next = new Set(prev);
      if (next.has(dk)) next.delete(dk);
      else next.add(dk);
      return next;
    });
  }

  // ── DISTANCE CRUD ───────────────────────────────────────────────────────────

  async function submitDist() {
    const { key, distanceKm, elevationGain, totalCutoffHrs, terrainType, isMultiDay } = distForm.data;
    if (!key || !distanceKm || !elevationGain || !totalCutoffHrs) {
      flash("All distance fields required", "error"); return;
    }
    setSaving(true);
    try {
      const updatedDistances = {
        ...(activeEdition.distances || {}),
        [key]: {
          distanceKm:    parseFloat(distanceKm),
          elevationGain: parseInt(elevationGain),
          totalCutoffHrs:parseFloat(totalCutoffHrs),
          terrainType,
          isMultiDay,
          mandatoryGear: activeEdition.distances?.[key]?.mandatoryGear || [],
          recommendedGear: activeEdition.distances?.[key]?.recommendedGear || [],
          raceBookVersion: activeEdition.distances?.[key]?.raceBookVersion || "v1",
        },
      };
      const { distances: _, ...edRest } = activeEdition;
      await saveEdition(activeEventId, activeEdition.id, { ...edRest, distances: updatedDistances });
      const refreshed = { ...activeEdition, distances: updatedDistances };
      setActiveEdition(refreshed);
      setEditions(prev => prev.map(e => e.id === activeEdition.id ? refreshed : e));
      setDistForm(null);
      flash(`Distance "${key}" saved ✓`);
    } catch (e) { flash(e.message, "error"); }
    finally { setSaving(false); }
  }

  async function removeDist(distKey) {
    if (!window.confirm(`Delete distance "${distKey}"?`)) return;
    try {
      const updatedDistances = { ...(activeEdition.distances || {}) };
      delete updatedDistances[distKey];
      const { distances: _, ...edRest } = activeEdition;
      await saveEdition(activeEventId, activeEdition.id, { ...edRest, distances: updatedDistances });
      const refreshed = { ...activeEdition, distances: updatedDistances };
      setActiveEdition(refreshed);
      setEditions(prev => prev.map(e => e.id === activeEdition.id ? refreshed : e));
      if (activeDistKey === distKey) setActiveDistKey(null);
      flash("Deleted ✓");
    } catch (e) { flash(e.message, "error"); }
  }

  // ── MANDATORY GEAR CRUD ─────────────────────────────────────────────────────

  async function submitGear() {
    const { itemId, penaltyType } = gearForm;
    if (!itemId) { flash("Select a gear item", "error"); return; }
    const distKey = activeDistKey;
    setSaving(true);
    try {
      const dist = activeEdition.distances[distKey];
      const existing = dist.mandatoryGear || [];
      // Prevent duplicate
      const filtered = existing.filter(g => g.itemId !== itemId);
      const updated = [...filtered, { itemId, penaltyType }];
      const updatedDistances = {
        ...activeEdition.distances,
        [distKey]: { ...dist, mandatoryGear: updated },
      };
      const { distances: _, ...edRest } = activeEdition;
      await saveEdition(activeEventId, activeEdition.id, { ...edRest, distances: updatedDistances });
      const refreshed = { ...activeEdition, distances: updatedDistances };
      setActiveEdition(refreshed);
      setEditions(prev => prev.map(e => e.id === activeEdition.id ? refreshed : e));
      setGearForm(null);
      flash(`Gear "${itemId}" added ✓`);
    } catch (e) { flash(e.message, "error"); }
    finally { setSaving(false); }
  }

  async function removeGear(distKey, itemId) {
    try {
      const dist = activeEdition.distances[distKey];
      const updated = (dist.mandatoryGear || []).filter(g => g.itemId !== itemId);
      const updatedDistances = {
        ...activeEdition.distances,
        [distKey]: { ...dist, mandatoryGear: updated },
      };
      const { distances: _, ...edRest } = activeEdition;
      await saveEdition(activeEventId, activeEdition.id, { ...edRest, distances: updatedDistances });
      const refreshed = { ...activeEdition, distances: updatedDistances };
      setActiveEdition(refreshed);
      setEditions(prev => prev.map(e => e.id === activeEdition.id ? refreshed : e));
      flash("Removed ✓");
    } catch (e) { flash(e.message, "error"); }
  }

  async function handleBump(distKey) {
    setBumping(distKey);
    try {
      const next = await bumpRaceBookVersion(activeEventId, activeEdition.id, distKey);
      // Update local state
      const updatedDistances = {
        ...activeEdition.distances,
        [distKey]: { ...activeEdition.distances[distKey], raceBookVersion: next },
      };
      const refreshed = { ...activeEdition, distances: updatedDistances };
      setActiveEdition(refreshed);
      setEditions(prev => prev.map(e => e.id === activeEdition.id ? refreshed : e));
      flash(`${distKey} → ${next}`);
    } catch (e) { flash(e.message, "error"); }
    finally { setBumping(null); }
  }

  const activeEvent = events.find(e => e.id === activeEventId);

  // ─── RENDER ─────────────────────────────────────────────────────────────────

  return (
    <div style={S.root}>
      {msg && <div style={S.msg(msg.type)}>{msg.text}</div>}

      <div style={S.panels}>

        {/* ── LEFT: Event list ── */}
        <div style={S.leftPanel}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
            <span style={S.secLabel}>{events.length} events</span>
            <button style={S.btn()} onClick={() => setEventForm(emptyEventForm())}>+ Event</button>
          </div>

          {events.map(ev => (
            <div key={ev.id} style={S.eventItem(ev.id === activeEventId)}
              onClick={() => { setActiveEventId(ev.id); setEventForm(null); setEditionForm(null); }}>
              <div style={S.eventName}>{ev.nameShort}</div>
              <div style={S.eventMeta}>{ev.location} · {ev.typicalMonth || "—"}</div>
            </div>
          ))}
        </div>

        {/* ── RIGHT ── */}
        <div style={S.rightPanel}>

          {/* Event form */}
          {eventForm && (
            <div style={S.formWrap}>
              <div style={S.formTitle}>{eventForm.id ? "Edit Event" : "New Race Event"}</div>
              <div style={S.grid2}>
                <div style={S.fieldGroup}>
                  <label style={S.lbl}>ID (slug) *</label>
                  <input style={S.inp} value={eventForm.id} placeholder="vmm"
                    onChange={e => setEventForm(p => ({ ...p, id: e.target.value }))} />
                </div>
                <div style={S.fieldGroup}>
                  <label style={S.lbl}>Short Name *</label>
                  <input style={S.inp} value={eventForm.nameShort} placeholder="VMM"
                    onChange={e => setEventForm(p => ({ ...p, nameShort: e.target.value }))} />
                </div>
              </div>
              <div style={S.fieldGroup}>
                <label style={S.lbl}>Long Name</label>
                <input style={S.inp} value={eventForm.nameLong}
                  onChange={e => setEventForm(p => ({ ...p, nameLong: e.target.value }))} />
              </div>
              <div style={S.grid2}>
                <div style={S.fieldGroup}>
                  <label style={S.lbl}>Region</label>
                  <select style={S.sel} value={eventForm.regionId}
                    onChange={e => setEventForm(p => ({ ...p, regionId: e.target.value }))}>
                    <option value="">— select —</option>
                    {regions.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
                <div style={S.fieldGroup}>
                  <label style={S.lbl}>Location</label>
                  <input style={S.inp} value={eventForm.location}
                    onChange={e => setEventForm(p => ({ ...p, location: e.target.value }))} />
                </div>
              </div>
              <div style={S.grid2}>
                <div style={S.fieldGroup}>
                  <label style={S.lbl}>Organizer</label>
                  <input style={S.inp} value={eventForm.organizer}
                    onChange={e => setEventForm(p => ({ ...p, organizer: e.target.value }))} />
                </div>
                <div style={S.fieldGroup}>
                  <label style={S.lbl}>Org Code</label>
                  <input style={S.inp} value={eventForm.orgCode}
                    onChange={e => setEventForm(p => ({ ...p, orgCode: e.target.value }))} />
                </div>
              </div>
              <div style={S.grid3}>
                <div style={S.fieldGroup}>
                  <label style={S.lbl}>Typical Month</label>
                  <input style={S.inp} value={eventForm.typicalMonth} placeholder="9"
                    onChange={e => setEventForm(p => ({ ...p, typicalMonth: e.target.value }))} />
                </div>
                <div style={S.fieldGroup}>
                  <label style={S.lbl}>Difficulty</label>
                  <select style={S.sel} value={eventForm.difficultyTier}
                    onChange={e => setEventForm(p => ({ ...p, difficultyTier: e.target.value }))}>
                    {["B","A","S","SS"].map(d => <option key={d}>{d}</option>)}
                  </select>
                </div>
                <div style={S.fieldGroup}>
                  <label style={S.lbl}>Website</label>
                  <input style={S.inp} value={eventForm.website}
                    onChange={e => setEventForm(p => ({ ...p, website: e.target.value }))} />
                </div>
              </div>
              <div style={S.fieldGroup}>
                <label style={S.lbl}>Tags (comma separated)</label>
                <input style={S.inp} value={eventForm.tags} placeholder="technical, mountain, flagship"
                  onChange={e => setEventForm(p => ({ ...p, tags: e.target.value }))} />
              </div>
              <div style={S.formActions}>
                <button style={S.btn()} onClick={submitEvent} disabled={saving}>{saving ? "Saving…" : "Save Event"}</button>
                <button style={S.btn("ghost")} onClick={() => setEventForm(null)}>Cancel</button>
              </div>
            </div>
          )}

          {/* Event header */}
          {activeEvent && !eventForm && (
            <div style={{ display:"flex", alignItems:"flex-start", gap:12, marginBottom:14, flexWrap:"wrap" }}>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:14, color:"#E8F2EE", fontWeight:600, wordBreak:"break-word" }}>
                  {activeEvent.nameLong || activeEvent.nameShort}
                </div>
                <div style={{ fontSize:11, color:"#7FA898", marginTop:2 }}>
                  {activeEvent.organizer} · {activeEvent.regionId}
                </div>
              </div>
              <div style={{ display:"flex", gap:6, flexShrink:0 }}>
                <button style={S.btn("ghost")} onClick={() => setEventForm({ ...activeEvent, tags: (activeEvent.tags||[]).join(", ") })}>Edit</button>
                <button style={S.btn("danger")} onClick={() => removeEvent(activeEventId)}>Delete</button>
              </div>
            </div>
          )}

          {/* No event selected */}
          {!activeEventId && !eventForm && (
            <div style={{ fontSize:12, color:"#4A5E72", padding:"24px 0" }}>
              Select a race event to manage editions.
            </div>
          )}

          {/* Editions section */}
          {activeEventId && activeEvent && !eventForm && (
            <>
              <div style={S.secHeader}>
                <span style={S.secLabel}>{editions.length} editions</span>
                <button style={S.btn()} onClick={() => { setEditionForm(emptyEditionForm()); setActiveEdition(null); }}>+ Edition</button>
              </div>


              {/* Edition list — distances expand inline */}
              {editions.map(ed => {
                const isActive = activeEdition?.id === ed.id;
                const isEditingEdition = editionForm?.id === ed.id;
                return (
                  <div key={ed.id}>
                    {/* Edition card */}
                    <div
                      style={isActive ? S.activeCard : S.card}
                      onClick={() => { selectEdition(ed); setEditionForm(null); }}
                    >
                      <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
                        <span style={{ fontSize:12, color:"#E8F2EE", fontWeight:500, flex:1 }}>{ed.displayName}</span>
                        <span style={S.statusBadge(ed.status)}>{ed.status}</span>
                        <button style={{ ...S.btn("ghost"), padding:"3px 8px", fontSize:9 }}
                          onClick={ev => { ev.stopPropagation(); setEditionForm({ ...ed }); setActiveEdition(ed); }}>Edit</button>
                        <button style={{ ...S.btn("indigo"), padding:"3px 8px", fontSize:9 }}
                          onClick={ev => { ev.stopPropagation(); setDupModal({ sourceEdition: ed, newYear: String(new Date().getFullYear() + 1) }); }}>⊕ Dup</button>
                        <button style={{ ...S.btn("danger"), padding:"3px 8px", fontSize:9 }}
                          onClick={ev => { ev.stopPropagation(); removeEdition(ed.id); }}>Del</button>
                      </div>
                      <div style={{ fontSize:10, color:"#7FA898", marginTop:4 }}>
                        {ed.currentRaceDate}
                        {ed.postponedFrom && <span style={{ color:"#EF9F27", marginLeft:8 }}>↷ postponed</span>}
                        <span style={{ color:"#2D3A4F", marginLeft:8 }}>· {Object.keys(ed.distances||{}).length} distances</span>
                      </div>
                    </div>

                    {/* Inline edition edit form */}
                    {isEditingEdition && editionForm && (
                      <div style={{ ...S.formWrap, margin:"10px 0 0", padding:"14px 16px" }}>
                        <div style={S.formTitle}>Edit — {ed.displayName}</div>
                        <div style={S.grid2}>
                          <div style={S.fieldGroup}>
                            <label style={S.lbl}>Display Name *</label>
                            <input style={S.inp} value={editionForm.displayName}
                              onChange={e => setEditionForm(p => ({ ...p, displayName: e.target.value }))} />
                          </div>
                          <div style={S.fieldGroup}>
                            <label style={S.lbl}>Status</label>
                            <select style={S.sel} value={editionForm.status}
                              onChange={e => setEditionForm(p => ({ ...p, status: e.target.value }))}>
                              {STATUS_OPTIONS.map(s => <option key={s}>{s}</option>)}
                            </select>
                          </div>
                        </div>
                        <div style={S.grid2}>
                          <div style={S.fieldGroup}>
                            <label style={S.lbl}>Announced Date</label>
                            <input style={S.inp} type="date" value={editionForm.announcedDate||""}
                              onChange={e => setEditionForm(p => ({ ...p, announcedDate: e.target.value }))} />
                          </div>
                          <div style={S.fieldGroup}>
                            <label style={S.lbl}>Race Date</label>
                            <input style={S.inp} type="date" value={editionForm.currentRaceDate||""}
                              onChange={e => setEditionForm(p => ({ ...p, currentRaceDate: e.target.value }))} />
                          </div>
                        </div>
                        <div style={S.grid2}>
                          <div style={S.fieldGroup}>
                            <label style={S.lbl}>Postponed From</label>
                            <input style={S.inp} type="date" value={editionForm.postponedFrom||""}
                              onChange={e => setEditionForm(p => ({ ...p, postponedFrom: e.target.value||null }))} />
                          </div>
                          <div style={S.fieldGroup}>
                            <label style={S.lbl}>Notes</label>
                            <input style={S.inp} value={editionForm.notes||""}
                              onChange={e => setEditionForm(p => ({ ...p, notes: e.target.value }))} />
                          </div>
                        </div>
                        <div style={S.formActions}>
                          <button style={S.btn()} onClick={submitEdition} disabled={saving}>{saving ? "Saving…" : "Save Edition"}</button>
                          <button style={S.btn("ghost")} onClick={() => setEditionForm(null)}>Cancel</button>
                        </div>
                      </div>
                    )}

                    {/* Distances — inline below active edition card */}
                    {isActive && !isEditingEdition && (
                      <div style={{
                        margin: "0 0 8px 0",
                        background: "rgba(0,200,150,0.02)",
                        border: "1px solid rgba(0,200,150,0.12)",
                        borderTop: "none",
                        borderRadius: "0 0 9px 9px",
                        padding: "12px 14px 14px",
                      }}>
                        {/* Distances header */}
                        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
                          <span style={{ fontSize:10, color:"#4A5E72", letterSpacing:"0.13em", textTransform:"uppercase" }}>
                            Distances — {ed.displayName}
                          </span>
                          <button style={S.btn("indigo")} onClick={() => { setDistForm({ mode:"new", data: emptyDistForm() }); setGearForm(null); }}>+ Distance</button>
                        </div>

                        {/* New Distance form */}
                        {distForm && distForm.mode === "new" && (
                          <div style={S.formWrap}>
                            <div style={S.formTitle}>New Distance</div>
                            <div style={S.grid3}>
                              <div style={S.fieldGroup}>
                                <label style={S.lbl}>Key *</label>
                                <input style={S.inp} value={distForm.data.key} placeholder="50k"
                                  onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, key: e.target.value } }))} />
                              </div>
                              <div style={S.fieldGroup}>
                                <label style={S.lbl}>Distance (km) *</label>
                                <input style={S.inp} type="number" value={distForm.data.distanceKm} placeholder="50"
                                  onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, distanceKm: e.target.value } }))} />
                              </div>
                              <div style={S.fieldGroup}>
                                <label style={S.lbl}>D+ (m) *</label>
                                <input style={S.inp} type="number" value={distForm.data.elevationGain} placeholder="3500"
                                  onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, elevationGain: e.target.value } }))} />
                              </div>
                            </div>
                            <div style={S.grid3}>
                              <div style={S.fieldGroup}>
                                <label style={S.lbl}>Cutoff (hrs) *</label>
                                <input style={S.inp} type="number" value={distForm.data.totalCutoffHrs} placeholder="15"
                                  onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, totalCutoffHrs: e.target.value } }))} />
                              </div>
                              <div style={S.fieldGroup}>
                                <label style={S.lbl}>Terrain</label>
                                <select style={S.sel} value={distForm.data.terrainType}
                                  onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, terrainType: e.target.value } }))}>
                                  {TERRAIN_OPTIONS.map(t => <option key={t}>{t}</option>)}
                                </select>
                              </div>
                              <div style={S.fieldGroup}>
                                <label style={S.lbl}>Multi-Day</label>
                                <select style={S.sel} value={distForm.data.isMultiDay ? "yes" : "no"}
                                  onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, isMultiDay: e.target.value === "yes" } }))}>
                                  <option value="no">No</option>
                                  <option value="yes">Yes</option>
                                </select>
                              </div>
                            </div>
                            <div style={S.grid2}>
                              <div style={S.fieldGroup}>
                                <label style={S.lbl}>Start Date</label>
                                <input style={S.inp} type="date" value={distForm.data.startDate||""}
                                  onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, startDate: e.target.value } }))} />
                              </div>
                              <div style={S.fieldGroup}>
                                <label style={S.lbl}>Start Time</label>
                                <input style={S.inp} type="time" value={distForm.data.startTime||""}
                                  onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, startTime: e.target.value } }))} />
                              </div>
                            </div>
                            <div style={S.formActions}>
                              <button style={S.btn("indigo")} onClick={submitDist} disabled={saving}>{saving ? "Saving…" : "Save Distance"}</button>
                              <button style={S.btn("ghost")} onClick={() => setDistForm(null)}>Cancel</button>
                            </div>
                          </div>
                        )}

                        {Object.keys(ed.distances||{}).length === 0 && !distForm && (
                          <div style={{ fontSize:11, color:"#4A5E72", padding:"4px 0 8px" }}>No distances yet.</div>
                        )}

                        {/* Distance rows — sorted desc */}
                        {Object.entries(ed.distances||{})
                          .sort(([,a],[,b]) => (b.distanceKm||0) - (a.distanceKm||0))
                          .map(([dk, dist]) => {
                            const isExpanded = expandedDist.has(dk);
                            const isEditingThis = distForm?.data?.key === dk && distForm?.mode === "edit";
                            const hasGearForm = gearForm && activeDistKey === dk;
                            const showBody = isExpanded || isEditingThis || hasGearForm;
                            return (
                              <div key={dk} style={S.distBlock}>
                                {/* Collapsed header */}
                                <div
                                  style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer", userSelect:"none" }}
                                  onClick={() => { toggleDist(dk); setDistForm(null); setGearForm(null); }}
                                >
                                  <span style={{ fontSize:14, color:"#6C7EF0", width:20, textAlign:"center", flexShrink:0, lineHeight:1 }}>
                                    {showBody ? "▾" : "▸"}
                                  </span>
                                  <span style={S.distKey}>{dk}</span>
                                  <span style={S.distMeta}>{dist.distanceKm}km · {dist.elevationGain}m D+ · {dist.totalCutoffHrs}h</span>
                                  {dist.startDate && (
                                    <span style={{ ...S.distMeta, color:"#6C7EF0", marginLeft:2 }}>
                                      {dist.startDate}{dist.startTime ? ` ${dist.startTime}` : ""}
                                    </span>
                                  )}
                                  <span style={{ fontSize:9, color:"#4A5E72", marginLeft:2 }}>{(dist.mandatoryGear||[]).length} gear</span>
                                  <span style={{ ...S.distMeta, color:"#F7C940", marginLeft:2 }}>{dist.raceBookVersion||"v1"}</span>
                                  <div style={{ display:"flex", gap:4, marginLeft:"auto" }} onClick={e => e.stopPropagation()}>
                                    <button style={{ ...S.btn("ghost"), padding:"2px 7px", fontSize:9 }}
                                      onClick={() => { setDistForm({ mode:"edit", data: { key:dk, distanceKm:dist.distanceKm, elevationGain:dist.elevationGain, totalCutoffHrs:dist.totalCutoffHrs, terrainType:dist.terrainType||"technical", isMultiDay:dist.isMultiDay||false, startDate:dist.startDate||"", startTime:dist.startTime||"" } }); setActiveDistKey(dk); setGearForm(null); setExpandedDist(prev => new Set([...prev, dk])); }}>
                                      Edit
                                    </button>
                                    <button style={{ ...S.btn("ghost"), padding:"2px 7px", fontSize:9, color:"#F7C940", border:"1px solid rgba(247,201,64,0.25)" }}
                                      disabled={bumping === dk} onClick={() => handleBump(dk)}>
                                      {bumping === dk ? "…" : "↑ver"}
                                    </button>
                                    <button style={{ ...S.btn("danger"), padding:"2px 7px", fontSize:9 }} onClick={() => removeDist(dk)}>Del</button>
                                  </div>
                                </div>

                                {/* Expanded body */}
                                {showBody && (
                                  <div style={{ marginTop:10, paddingTop:10, borderTop:"1px solid #1E2D42" }}>
                                    {/* Edit form */}
                                    {isEditingThis && (
                                      <div style={{ ...S.formWrap, marginBottom:12 }}>
                                        <div style={S.formTitle}>Edit — {distForm.data.key}</div>
                                        <div style={S.grid3}>
                                          <div style={S.fieldGroup}>
                                            <label style={S.lbl}>Key</label>
                                            <input style={{ ...S.inp, opacity:0.5 }} value={distForm.data.key} disabled />
                                          </div>
                                          <div style={S.fieldGroup}>
                                            <label style={S.lbl}>Distance (km)</label>
                                            <input style={S.inp} type="number" value={distForm.data.distanceKm}
                                              onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, distanceKm: e.target.value } }))} />
                                          </div>
                                          <div style={S.fieldGroup}>
                                            <label style={S.lbl}>D+ (m)</label>
                                            <input style={S.inp} type="number" value={distForm.data.elevationGain}
                                              onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, elevationGain: e.target.value } }))} />
                                          </div>
                                        </div>
                                        <div style={S.grid3}>
                                          <div style={S.fieldGroup}>
                                            <label style={S.lbl}>Cutoff (hrs)</label>
                                            <input style={S.inp} type="number" value={distForm.data.totalCutoffHrs}
                                              onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, totalCutoffHrs: e.target.value } }))} />
                                          </div>
                                          <div style={S.fieldGroup}>
                                            <label style={S.lbl}>Terrain</label>
                                            <select style={S.sel} value={distForm.data.terrainType}
                                              onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, terrainType: e.target.value } }))}>
                                              {TERRAIN_OPTIONS.map(t => <option key={t}>{t}</option>)}
                                            </select>
                                          </div>
                                          <div style={S.fieldGroup}>
                                            <label style={S.lbl}>Multi-Day</label>
                                            <select style={S.sel} value={distForm.data.isMultiDay ? "yes" : "no"}
                                              onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, isMultiDay: e.target.value === "yes" } }))}>
                                              <option value="no">No</option>
                                              <option value="yes">Yes</option>
                                            </select>
                                          </div>
                                        </div>
                                        <div style={S.grid2}>
                                          <div style={S.fieldGroup}>
                                            <label style={S.lbl}>Start Date</label>
                                            <input style={S.inp} type="date" value={distForm.data.startDate||""}
                                              onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, startDate: e.target.value } }))} />
                                          </div>
                                          <div style={S.fieldGroup}>
                                            <label style={S.lbl}>Start Time</label>
                                            <input style={S.inp} type="time" value={distForm.data.startTime||""}
                                              onChange={e => setDistForm(p => ({ ...p, data: { ...p.data, startTime: e.target.value } }))} />
                                          </div>
                                        </div>
                                        <div style={S.formActions}>
                                          <button style={S.btn("indigo")} onClick={submitDist} disabled={saving}>{saving ? "Saving…" : "Save Distance"}</button>
                                          <button style={S.btn("ghost")} onClick={() => setDistForm(null)}>Cancel</button>
                                        </div>
                                      </div>
                                    )}

                                    {/* Mandatory gear */}
                                    <div style={{ fontSize:10, color:"#4A5E72", letterSpacing:"0.13em", textTransform:"uppercase", marginBottom:6 }}>
                                      Mandatory Gear ({(dist.mandatoryGear||[]).length})
                                      <button style={{ ...S.btn("indigo"), padding:"2px 8px", fontSize:9, marginLeft:10 }}
                                        onClick={() => { setActiveDistKey(dk); setGearForm(emptyGearForm()); setDistForm(null); }}>
                                        + Gear
                                      </button>
                                    </div>

                                    {/* Gear add form */}
                                    {hasGearForm && (
                                      <div style={{ ...S.formWrap, marginBottom:10, padding:"12px 14px" }}>
                                        <div style={{ display:"flex", gap:8, alignItems:"flex-end", flexWrap:"wrap" }}>
                                          <div style={{ flex:2, minWidth:160 }}>
                                            <label style={S.lbl}>Gear Item</label>
                                            <select style={S.sel} value={gearForm.itemId}
                                              onChange={e => {
                                                const opt = GEAR_OPTIONS.find(o => o.value === e.target.value);
                                                setGearForm(p => ({ ...p, itemId: e.target.value, penaltyType: opt?.defaultPenalty || "dsq" }));
                                              }}>
                                              {GEAR_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                            </select>
                                          </div>
                                          <div style={{ flex:1, minWidth:80 }}>
                                            <label style={S.lbl}>Penalty</label>
                                            <select style={S.sel} value={gearForm.penaltyType}
                                              onChange={e => setGearForm(p => ({ ...p, penaltyType: e.target.value }))}>
                                              <option value="dsq">DSQ</option>
                                              <option value="time">+Time</option>
                                            </select>
                                          </div>
                                          <button style={{ ...S.btn("indigo"), alignSelf:"flex-end" }} onClick={submitGear} disabled={saving}>{saving ? "…" : "Add"}</button>
                                          <button style={{ ...S.btn("ghost"), alignSelf:"flex-end" }} onClick={() => setGearForm(null)}>✕</button>
                                        </div>
                                      </div>
                                    )}

                                    {(dist.mandatoryGear||[]).map(g => (
                                      <div key={g.itemId} style={S.gearRow}>
                                        <span style={S.gearId}>{g.itemId}</span>
                                        <span style={S.gearName}>{GEAR_ITEMS[g.itemId]?.name || g.itemId}</span>
                                        <span style={S.penaltyBadge(g.penaltyType)}>{g.penaltyType}</span>
                                        <button style={{ background:"none", border:"none", color:"#E05555", cursor:"pointer", fontSize:12, padding:"0 4px" }}
                                          onClick={() => removeGear(dk, g.itemId)}>✕</button>
                                      </div>
                                    ))}
                                    {(dist.mandatoryGear||[]).length === 0 && !hasGearForm && (
                                      <div style={{ fontSize:10, color:"#2D3A4F" }}>No mandatory gear.</div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })
                        }
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Edition form — new edition */}
              {editionForm && !editionForm.id && (
                <div style={S.formWrap}>
                  <div style={S.formTitle}>New Edition</div>
                  <div style={S.grid2}>
                    <div style={S.fieldGroup}>
                      <label style={S.lbl}>Edition ID *</label>
                      <input style={S.inp} value={editionForm.id} placeholder="vmm_2025"
                        onChange={e => setEditionForm(p => ({ ...p, id: e.target.value }))} />
                    </div>
                    <div style={S.fieldGroup}>
                      <label style={S.lbl}>Display Name *</label>
                      <input style={S.inp} value={editionForm.displayName} placeholder="VMM 2025"
                        onChange={e => setEditionForm(p => ({ ...p, displayName: e.target.value }))} />
                    </div>
                  </div>
                  <div style={S.grid2}>
                    <div style={S.fieldGroup}>
                      <label style={S.lbl}>Announced Date</label>
                      <input style={S.inp} type="date" value={editionForm.announcedDate}
                        onChange={e => setEditionForm(p => ({ ...p, announcedDate: e.target.value }))} />
                    </div>
                    <div style={S.fieldGroup}>
                      <label style={S.lbl}>Race Date</label>
                      <input style={S.inp} type="date" value={editionForm.currentRaceDate}
                        onChange={e => setEditionForm(p => ({ ...p, currentRaceDate: e.target.value }))} />
                    </div>
                  </div>
                  <div style={S.grid2}>
                    <div style={S.fieldGroup}>
                      <label style={S.lbl}>Status</label>
                      <select style={S.sel} value={editionForm.status}
                        onChange={e => setEditionForm(p => ({ ...p, status: e.target.value }))}>
                        {STATUS_OPTIONS.map(s => <option key={s}>{s}</option>)}
                      </select>
                    </div>
                    <div style={S.fieldGroup}>
                      <label style={S.lbl}>Postponed From</label>
                      <input style={S.inp} type="date" value={editionForm.postponedFrom || ""}
                        onChange={e => setEditionForm(p => ({ ...p, postponedFrom: e.target.value || null }))} />
                    </div>
                  </div>
                  <div style={S.fieldGroup}>
                    <label style={S.lbl}>Notes</label>
                    <input style={S.inp} value={editionForm.notes || ""}
                      onChange={e => setEditionForm(p => ({ ...p, notes: e.target.value }))} />
                  </div>
                  <div style={S.formActions}>
                    <button style={S.btn()} onClick={submitEdition} disabled={saving}>{saving ? "Saving…" : "Save Edition"}</button>
                    <button style={S.btn("ghost")} onClick={() => setEditionForm(null)}>Cancel</button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── Duplicate Edition Modal ── */}
      {dupModal && (
        <div style={{
          position:"fixed", inset:0, zIndex:2000,
          background:"rgba(8,12,20,0.85)", backdropFilter:"blur(4px)",
          display:"flex", alignItems:"center", justifyContent:"center",
        }} onClick={() => setDupModal(null)}>
          <div style={{
            background:"#1A2335", border:"1px solid #1E2D42", borderRadius:12,
            padding:"24px 28px", width:360, boxShadow:"0 20px 60px rgba(0,0,0,0.6)",
          }} onClick={e => e.stopPropagation()}>
            <div style={{ fontSize:12, color:"#6C7EF0", letterSpacing:"0.12em", textTransform:"uppercase", fontWeight:700, marginBottom:6 }}>
              Duplicate Edition
            </div>
            <div style={{ fontSize:12, color:"#7FA898", marginBottom:16, lineHeight:1.6 }}>
              Clone <span style={{ color:"#E8F2EE" }}>{dupModal.sourceEdition.displayName}</span> sang năm mới.
              Tất cả distances và mandatory gear được copy. Dates sẽ được reset.
            </div>
            <div style={{ background:"rgba(255,255,255,0.03)", borderRadius:7, padding:"10px 12px", marginBottom:16, fontSize:11, color:"#7FA898" }}>
              <div style={{ marginBottom:4 }}>
                <span style={{ color:"#4A5E72" }}>Source: </span>
                <span style={{ color:"#C8DED8", fontFamily:"monospace" }}>{dupModal.sourceEdition.id}</span>
              </div>
              <div>
                <span style={{ color:"#4A5E72" }}>Distances: </span>
                <span style={{ color:"#C8DED8" }}>{Object.keys(dupModal.sourceEdition.distances||{}).sort((a,b)=>(dupModal.sourceEdition.distances[b].distanceKm||0)-(dupModal.sourceEdition.distances[a].distanceKm||0)).join(", ")||"none"}</span>
              </div>
            </div>
            <div style={{ marginBottom:16 }}>
              <label style={{ fontSize:10, color:"#7FA898", letterSpacing:"0.13em", textTransform:"uppercase", marginBottom:6, display:"block" }}>
                New Year *
              </label>
              <input
                style={{
                  width:"100%", boxSizing:"border-box",
                  background:"#0D1622", border:"1px solid #1E2D42", borderRadius:7,
                  color:"#E8F2EE", fontSize:18, padding:"10px 12px", outline:"none",
                  fontFamily:"monospace", letterSpacing:"0.2em", textAlign:"center",
                }}
                value={dupModal.newYear}
                maxLength={4}
                placeholder="2027"
                autoFocus
                onChange={e => setDupModal(p => ({ ...p, newYear: e.target.value }))}
                onKeyDown={e => { if (e.key==="Enter") confirmDuplicate(); if (e.key==="Escape") setDupModal(null); }}
              />
              {dupModal.newYear.length === 4 && !isNaN(dupModal.newYear) && (
                <div style={{ fontSize:10, color:"#4A5E72", marginTop:6, textAlign:"center" }}>
                  → <span style={{ color:"#6C7EF0", fontFamily:"monospace" }}>
                    {dupModal.sourceEdition.id.replace(/\d{4}/, dupModal.newYear)}
                  </span>
                </div>
              )}
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <button
                style={{
                  flex:1, padding:"10px", borderRadius:7, cursor:saving?"not-allowed":"pointer",
                  background:"rgba(108,126,240,0.1)", border:"1px solid rgba(108,126,240,0.3)",
                  color:"#6C7EF0", fontSize:11, letterSpacing:"0.1em", textTransform:"uppercase",
                  fontFamily:"inherit", fontWeight:700,
                }}
                disabled={saving}
                onClick={confirmDuplicate}
              >
                {saving ? "Duplicating…" : "⊕ Duplicate"}
              </button>
              <button
                style={{
                  padding:"10px 16px", borderRadius:7, cursor:"pointer",
                  border:"1px solid #1E2D42", background:"transparent",
                  color:"#7FA898", fontSize:11, letterSpacing:"0.1em",
                  textTransform:"uppercase", fontFamily:"inherit",
                }}
                onClick={() => setDupModal(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
