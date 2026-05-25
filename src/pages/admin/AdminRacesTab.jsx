// AdminRacesTab.jsx
// Manages raceEvents → editions → distances
// CRUD: raceEvent, edition, distance config, mandatoryGear rules, raceBookVersion bump

import { useState, useEffect } from "react";
import {
  getRaceEvents, getRaceEvent, saveRaceEvent, deleteRaceEvent,
  getEditions, getEdition, saveEdition, deleteEdition,
  getRegions, bumpRaceBookVersion,
} from "../../lib/db/adminDb";

// ─── STYLES ──────────────────────────────────────────────────────────────────

const S = {
  root: { padding: "0 0 40px" },
  toolbar: { display: "flex", gap: 8, alignItems: "center", marginBottom: 20 },
  actionBtn: (variant = "primary") => ({
    fontSize: 10, letterSpacing: "0.13em", textTransform: "uppercase",
    padding: "6px 14px", borderRadius: 6, cursor: "pointer",
    border: variant === "danger" ? "1px solid rgba(224,85,85,0.3)" : "1px solid rgba(0,200,150,0.25)",
    background: variant === "danger" ? "rgba(224,85,85,0.08)" : "rgba(0,200,150,0.08)",
    color: variant === "danger" ? "#E05555" : "#00C896",
  }),
  ghostBtn: {
    fontSize: 10, letterSpacing: "0.13em", textTransform: "uppercase",
    padding: "5px 12px", borderRadius: 6, cursor: "pointer",
    border: "1px solid #1E2D42", background: "transparent", color: "#7FA898",
  },
  // Two-panel layout
  panels: { display: "flex", gap: 12, alignItems: "flex-start" },
  leftPanel: { width: 260, flexShrink: 0 },
  rightPanel: { flex: 1, minWidth: 0 },
  // Event list
  eventList: { display: "flex", flexDirection: "column", gap: 4 },
  eventItem: (active) => ({
    padding: "10px 12px", borderRadius: 8,
    border: `1px solid ${active ? "rgba(108,126,240,0.4)" : "#1E2D42"}`,
    background: active ? "rgba(108,126,240,0.07)" : "#1E2535",
    cursor: "pointer",
  }),
  eventName: { fontSize: 12, color: "#E8F2EE", fontWeight: 500 },
  eventMeta: { fontSize: 10, color: "#7FA898", marginTop: 2 },
  // Edition list
  editionList: { display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 },
  editionCard: (active) => ({
    padding: "10px 14px", borderRadius: 8,
    border: `1px solid ${active ? "rgba(0,200,150,0.35)" : "#1E2D42"}`,
    background: active ? "rgba(0,200,150,0.05)" : "#1E2535",
    cursor: "pointer",
  }),
  editionName: { fontSize: 12, color: "#E8F2EE", fontWeight: 500 },
  statusBadge: (status) => {
    const map = {
      active:    { bg: "rgba(0,200,150,0.12)", c: "#00C896" },
      announced: { bg: "rgba(108,126,240,0.12)", c: "#6C7EF0" },
      completed: { bg: "rgba(74,94,114,0.18)", c: "#7FA898" },
      cancelled: { bg: "rgba(224,85,85,0.12)", c: "#E05555" },
    };
    const m = map[status] || map.announced;
    return {
      display: "inline-block", fontSize: 9, letterSpacing: "0.14em", textTransform: "uppercase",
      padding: "2px 6px", borderRadius: 4, background: m.bg, color: m.c,
    };
  },
  // Form
  formCard: {
    background: "#1E2535", border: "1px solid #1E2D42", borderRadius: 9, padding: "18px 20px",
  },
  formTitle: { fontSize: 12, color: "#C8DED8", fontWeight: 600, marginBottom: 14, letterSpacing: "0.05em" },
  fieldGroup: { marginBottom: 12 },
  label: { fontSize: 10, color: "#7FA898", letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 4, display: "block" },
  input: {
    width: "100%", boxSizing: "border-box",
    background: "#0D1622", border: "1px solid #1E2D42", borderRadius: 7,
    color: "#E8F2EE", fontSize: 12, padding: "8px 10px",
    outline: "none",
  },
  select: {
    width: "100%", boxSizing: "border-box",
    background: "#0D1622", border: "1px solid #1E2D42", borderRadius: 7,
    color: "#E8F2EE", fontSize: 12, padding: "8px 10px",
  },
  row2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 },
  sectionLabel: {
    fontSize: 10, color: "#4A5E72", letterSpacing: "0.16em", textTransform: "uppercase",
    marginBottom: 10, marginTop: 18,
  },
  // Distances
  distanceCard: {
    background: "rgba(255,255,255,0.025)", border: "1px solid #1E2D42",
    borderRadius: 8, padding: "12px 14px", marginBottom: 8,
  },
  distKey: { fontSize: 11, color: "#6C7EF0", fontFamily: "monospace", fontWeight: 600, marginBottom: 8 },
  gearRow: { display: "flex", gap: 6, alignItems: "center", marginBottom: 4 },
  gearItemId: { fontSize: 11, color: "#C8DED8", flex: 1 },
  penaltyBadge: (pt) => ({
    fontSize: 9, letterSpacing: "0.12em", textTransform: "uppercase",
    padding: "1px 6px", borderRadius: 3,
    background: pt === "dsq" ? "rgba(224,85,85,0.12)" : "rgba(239,159,39,0.12)",
    color: pt === "dsq" ? "#E05555" : "#EF9F27",
    border: pt === "dsq" ? "1px solid rgba(224,85,85,0.25)" : "1px solid rgba(239,159,39,0.25)",
  }),
  bumpBtn: {
    fontSize: 9, letterSpacing: "0.12em", textTransform: "uppercase",
    padding: "3px 8px", borderRadius: 4, cursor: "pointer",
    border: "1px solid rgba(247,201,64,0.25)", background: "rgba(247,201,64,0.07)",
    color: "#F7C940",
  },
  raceBookMeta: { fontSize: 10, color: "#7FA898", marginTop: 4 },
  msg: (type) => ({
    fontSize: 11, color: type === "error" ? "#E05555" : "#00C896",
    padding: "8px 12px", borderRadius: 7, marginTop: 10,
    background: type === "error" ? "rgba(224,85,85,0.08)" : "rgba(0,200,150,0.08)",
    border: `1px solid ${type === "error" ? "rgba(224,85,85,0.2)" : "rgba(0,200,150,0.2)"}`,
  }),
};

// ─── MAIN ─────────────────────────────────────────────────────────────────────

export default function AdminRacesTab() {
  const [regions, setRegions]         = useState([]);
  const [events, setEvents]           = useState([]);
  const [activeEventId, setActiveEventId] = useState(null);
  const [editions, setEditions]       = useState([]);
  const [activeEditionId, setActiveEditionId] = useState(null);
  const [editionData, setEditionData] = useState(null);
  const [view, setView]               = useState("list"); // list | eventForm | editionForm
  const [eventForm, setEventForm]     = useState(null);
  const [editionForm, setEditionForm] = useState(null);
  const [msg, setMsg]                 = useState(null);
  const [saving, setSaving]           = useState(false);
  const [bumping, setBumping]         = useState(null); // distKey

  useEffect(() => { loadAll(); }, []);
  useEffect(() => {
    if (activeEventId) loadEditions(activeEventId);
  }, [activeEventId]);

  async function loadAll() {
    try {
      const [r, e] = await Promise.all([getRegions(), getRaceEvents()]);
      setRegions(r);
      setEvents(e);
    } catch (e) { console.error(e); }
  }

  async function loadEditions(eventId) {
    try {
      const eds = await getEditions(eventId);
      setEditions(eds);
      setActiveEditionId(null);
      setEditionData(null);
    } catch (e) { console.error(e); }
  }

  async function selectEdition(editionId) {
    setActiveEditionId(editionId);
    const ed = await getEdition(activeEventId, editionId);
    setEditionData(ed);
  }

  // ── EVENT CRUD ──────────────────────────────────────────────────────────────

  function newEventForm() {
    setEventForm({ id: "", nameShort: "", nameLong: "", regionId: "", location: "", organizer: "", orgCode: "", website: "", typicalMonth: "", difficultyTier: "moderate", tags: "" });
    setView("eventForm");
  }

  function editEventForm(ev) {
    setEventForm({ ...ev, tags: (ev.tags || []).join(", ") });
    setView("eventForm");
  }

  async function submitEventForm() {
    if (!eventForm.id || !eventForm.nameShort) { flashMsg("ID and short name required", "error"); return; }
    setSaving(true);
    try {
      const { id, tags, ...rest } = eventForm;
      await saveRaceEvent(id, { ...rest, tags: tags.split(",").map(s => s.trim()).filter(Boolean) });
      await loadAll();
      setActiveEventId(id);
      setView("list");
      flashMsg("Race event saved ✓");
    } catch (e) { flashMsg(e.message, "error"); }
    finally { setSaving(false); }
  }

  async function removeEvent(id) {
    if (!window.confirm("Delete this race event and all editions?")) return;
    try {
      await deleteRaceEvent(id);
      if (activeEventId === id) setActiveEventId(null);
      await loadAll();
      flashMsg("Deleted ✓");
    } catch (e) { flashMsg(e.message, "error"); }
  }

  // ── EDITION CRUD ────────────────────────────────────────────────────────────

  function newEditionForm() {
    setEditionForm({
      id: "", displayName: "", announcedDate: "", currentRaceDate: "",
      status: "announced", postponedFrom: "", notes: "",
      distances: {},
    });
    setView("editionForm");
  }

  function editEditionForm(ed) {
    setEditionForm({ ...ed });
    setView("editionForm");
  }

  async function submitEditionForm() {
    if (!editionForm.id || !editionForm.displayName) { flashMsg("ID and display name required", "error"); return; }
    if (!activeEventId) return;
    setSaving(true);
    try {
      const { id, ...rest } = editionForm;
      await saveEdition(activeEventId, id, rest);
      await loadEditions(activeEventId);
      setView("list");
      flashMsg("Edition saved ✓");
    } catch (e) { flashMsg(e.message, "error"); }
    finally { setSaving(false); }
  }

  async function removeEdition(editionId) {
    if (!window.confirm("Delete this edition?")) return;
    try {
      await deleteEdition(activeEventId, editionId);
      setActiveEditionId(null);
      setEditionData(null);
      await loadEditions(activeEventId);
      flashMsg("Deleted ✓");
    } catch (e) { flashMsg(e.message, "error"); }
  }

  async function handleBumpVersion(distKey) {
    setBumping(distKey);
    try {
      const next = await bumpRaceBookVersion(activeEventId, activeEditionId, distKey);
      const fresh = await getEdition(activeEventId, activeEditionId);
      setEditionData(fresh);
      flashMsg(`Race book ${distKey} bumped → ${next}`);
    } catch (e) { flashMsg(e.message, "error"); }
    finally { setBumping(null); }
  }

  function flashMsg(text, type = "ok") {
    setMsg({ text, type });
    setTimeout(() => setMsg(null), 3000);
  }

  const activeEvent = events.find(e => e.id === activeEventId);

  // ─── RENDER ─────────────────────────────────────────────────────────────────

  if (view === "eventForm") return (
    <div style={S.root}>
      <div style={S.toolbar}>
        <button style={S.ghostBtn} onClick={() => setView("list")}>← Back</button>
        <span style={{ fontSize: 12, color: "#C8DED8", marginLeft: 4 }}>
          {eventForm.id ? "Edit Race Event" : "New Race Event"}
        </span>
      </div>
      <div style={S.formCard}>
        <div style={S.row2}>
          <div style={S.fieldGroup}>
            <label style={S.label}>ID (slug) *</label>
            <input style={S.input} value={eventForm.id}
              onChange={e => setEventForm(p => ({ ...p, id: e.target.value }))}
              placeholder="vmm" />
          </div>
          <div style={S.fieldGroup}>
            <label style={S.label}>Short Name *</label>
            <input style={S.input} value={eventForm.nameShort}
              onChange={e => setEventForm(p => ({ ...p, nameShort: e.target.value }))}
              placeholder="VMM" />
          </div>
        </div>
        <div style={S.fieldGroup}>
          <label style={S.label}>Long Name</label>
          <input style={S.input} value={eventForm.nameLong}
            onChange={e => setEventForm(p => ({ ...p, nameLong: e.target.value }))}
            placeholder="Vietnam Mountain Marathon" />
        </div>
        <div style={S.row2}>
          <div style={S.fieldGroup}>
            <label style={S.label}>Region</label>
            <select style={S.select} value={eventForm.regionId}
              onChange={e => setEventForm(p => ({ ...p, regionId: e.target.value }))}>
              <option value="">— select —</option>
              {regions.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <div style={S.fieldGroup}>
            <label style={S.label}>Location</label>
            <input style={S.input} value={eventForm.location}
              onChange={e => setEventForm(p => ({ ...p, location: e.target.value }))}
              placeholder="Mù Cang Chải" />
          </div>
        </div>
        <div style={S.row2}>
          <div style={S.fieldGroup}>
            <label style={S.label}>Organizer</label>
            <input style={S.input} value={eventForm.organizer}
              onChange={e => setEventForm(p => ({ ...p, organizer: e.target.value }))} />
          </div>
          <div style={S.fieldGroup}>
            <label style={S.label}>Org Code</label>
            <input style={S.input} value={eventForm.orgCode}
              onChange={e => setEventForm(p => ({ ...p, orgCode: e.target.value }))}
              placeholder="vmm" />
          </div>
        </div>
        <div style={S.row2}>
          <div style={S.fieldGroup}>
            <label style={S.label}>Typical Month</label>
            <input style={S.input} value={eventForm.typicalMonth}
              onChange={e => setEventForm(p => ({ ...p, typicalMonth: e.target.value }))}
              placeholder="September" />
          </div>
          <div style={S.fieldGroup}>
            <label style={S.label}>Difficulty Tier</label>
            <select style={S.select} value={eventForm.difficultyTier}
              onChange={e => setEventForm(p => ({ ...p, difficultyTier: e.target.value }))}>
              {["easy","moderate","hard","extreme"].map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
        </div>
        <div style={S.fieldGroup}>
          <label style={S.label}>Website</label>
          <input style={S.input} value={eventForm.website}
            onChange={e => setEventForm(p => ({ ...p, website: e.target.value }))} />
        </div>
        <div style={S.fieldGroup}>
          <label style={S.label}>Tags (comma separated)</label>
          <input style={S.input} value={eventForm.tags}
            onChange={e => setEventForm(p => ({ ...p, tags: e.target.value }))}
            placeholder="iconic, mountain, flagship" />
        </div>
        {msg && <div style={S.msg(msg.type)}>{msg.text}</div>}
        <div style={{ display: "flex", gap: 8, marginTop: 18 }}>
          <button style={S.actionBtn()} onClick={submitEventForm} disabled={saving}>
            {saving ? "Saving…" : "Save Event"}
          </button>
          <button style={S.ghostBtn} onClick={() => setView("list")}>Cancel</button>
        </div>
      </div>
    </div>
  );

  if (view === "editionForm") return (
    <div style={S.root}>
      <div style={S.toolbar}>
        <button style={S.ghostBtn} onClick={() => setView("list")}>← Back</button>
        <span style={{ fontSize: 12, color: "#C8DED8", marginLeft: 4 }}>
          {editionForm.id ? `Edit Edition — ${editionForm.displayName}` : "New Edition"}
        </span>
      </div>
      <div style={S.formCard}>
        <div style={S.row2}>
          <div style={S.fieldGroup}>
            <label style={S.label}>Edition ID *</label>
            <input style={S.input} value={editionForm.id}
              onChange={e => setEditionForm(p => ({ ...p, id: e.target.value }))}
              placeholder="vmm_2025" />
          </div>
          <div style={S.fieldGroup}>
            <label style={S.label}>Display Name *</label>
            <input style={S.input} value={editionForm.displayName}
              onChange={e => setEditionForm(p => ({ ...p, displayName: e.target.value }))}
              placeholder="VMM 2025" />
          </div>
        </div>
        <div style={S.row2}>
          <div style={S.fieldGroup}>
            <label style={S.label}>Announced Date</label>
            <input style={S.input} type="date" value={editionForm.announcedDate}
              onChange={e => setEditionForm(p => ({ ...p, announcedDate: e.target.value }))} />
          </div>
          <div style={S.fieldGroup}>
            <label style={S.label}>Current Race Date</label>
            <input style={S.input} type="date" value={editionForm.currentRaceDate}
              onChange={e => setEditionForm(p => ({ ...p, currentRaceDate: e.target.value }))} />
          </div>
        </div>
        <div style={S.row2}>
          <div style={S.fieldGroup}>
            <label style={S.label}>Status</label>
            <select style={S.select} value={editionForm.status}
              onChange={e => setEditionForm(p => ({ ...p, status: e.target.value }))}>
              {["announced","active","completed","cancelled"].map(s => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div style={S.fieldGroup}>
            <label style={S.label}>Postponed From</label>
            <input style={S.input} type="date" value={editionForm.postponedFrom || ""}
              onChange={e => setEditionForm(p => ({ ...p, postponedFrom: e.target.value || null }))} />
          </div>
        </div>
        <div style={S.fieldGroup}>
          <label style={S.label}>Notes</label>
          <input style={S.input} value={editionForm.notes || ""}
            onChange={e => setEditionForm(p => ({ ...p, notes: e.target.value }))}
            placeholder="Dời do thời tiết" />
        </div>

        {/* Distance configs — read display only in this form; edit via edition detail */}
        <div style={S.sectionLabel}>Distances ({Object.keys(editionForm.distances || {}).length})</div>
        {Object.keys(editionForm.distances || {}).length === 0
          ? <div style={{ fontSize: 11, color: "#4A5E72" }}>No distances configured. Save edition first, then add distances via edition detail.</div>
          : Object.keys(editionForm.distances).map(k => (
            <div key={k} style={S.distanceCard}>
              <div style={S.distKey}>{k}</div>
              <div style={{ fontSize: 11, color: "#7FA898" }}>
                {editionForm.distances[k].distanceKm}km · {editionForm.distances[k].elevationGain}m D+ · {editionForm.distances[k].totalCutoffHrs}h cutoff
              </div>
            </div>
          ))
        }

        {msg && <div style={S.msg(msg.type)}>{msg.text}</div>}
        <div style={{ display: "flex", gap: 8, marginTop: 18 }}>
          <button style={S.actionBtn()} onClick={submitEditionForm} disabled={saving}>
            {saving ? "Saving…" : "Save Edition"}
          </button>
          <button style={S.ghostBtn} onClick={() => setView("list")}>Cancel</button>
        </div>
      </div>
    </div>
  );

  // ── LIST VIEW ──────────────────────────────────────────────────────────────

  return (
    <div style={S.root}>
      {msg && <div style={S.msg(msg.type)}>{msg.text}</div>}
      <div style={S.panels}>
        {/* LEFT: Race events list */}
        <div style={S.leftPanel}>
          <div style={{ ...S.toolbar, marginBottom: 10 }}>
            <span style={{ fontSize: 10, color: "#7FA898", letterSpacing: "0.12em", textTransform: "uppercase" }}>
              {events.length} events
            </span>
            <button style={S.actionBtn()} onClick={newEventForm}>+ Event</button>
          </div>
          <div style={S.eventList}>
            {events.map(ev => (
              <div key={ev.id} style={S.eventItem(ev.id === activeEventId)}
                onClick={() => setActiveEventId(ev.id)}>
                <div style={S.eventName}>{ev.nameShort}</div>
                <div style={S.eventMeta}>{ev.location} · {ev.typicalMonth || "—"}</div>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT: Editions + detail */}
        <div style={S.rightPanel}>
          {!activeEventId && (
            <div style={{ fontSize: 12, color: "#4A5E72", padding: "24px 0" }}>
              Select a race event to manage editions.
            </div>
          )}

          {activeEventId && activeEvent && (
            <>
              {/* Event header */}
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 14 }}>
                <div>
                  <div style={{ fontSize: 14, color: "#E8F2EE", fontWeight: 600 }}>{activeEvent.nameLong || activeEvent.nameShort}</div>
                  <div style={{ fontSize: 11, color: "#7FA898", marginTop: 2 }}>
                    {activeEvent.organizer} · {activeEvent.regionId}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button style={S.ghostBtn} onClick={() => editEventForm(activeEvent)}>Edit</button>
                  <button style={S.actionBtn("danger")} onClick={() => removeEvent(activeEventId)}>Delete</button>
                </div>
              </div>

              {/* Editions list */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                <span style={{ fontSize: 10, color: "#7FA898", letterSpacing: "0.12em", textTransform: "uppercase" }}>
                  {editions.length} editions
                </span>
                <button style={S.actionBtn()} onClick={newEditionForm}>+ Edition</button>
              </div>

              <div style={S.editionList}>
                {editions.map(ed => (
                  <div key={ed.id} style={S.editionCard(ed.id === activeEditionId)}
                    onClick={() => selectEdition(ed.id)}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={S.editionName}>{ed.displayName}</div>
                      <span style={S.statusBadge(ed.status)}>{ed.status}</span>
                    </div>
                    <div style={{ fontSize: 10, color: "#7FA898", marginTop: 3 }}>
                      {ed.currentRaceDate}
                      {ed.postponedFrom && <span style={{ color: "#EF9F27", marginLeft: 8 }}>↷ postponed</span>}
                    </div>
                  </div>
                ))}
              </div>

              {/* Edition detail */}
              {activeEditionId && editionData && (
                <div style={S.formCard}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                    <div style={S.formTitle}>{editionData.displayName} — Distances</div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button style={S.ghostBtn} onClick={() => editEditionForm(editionData)}>Edit Edition</button>
                      <button style={S.actionBtn("danger")} onClick={() => removeEdition(activeEditionId)}>Delete</button>
                    </div>
                  </div>

                  {editionData.notes && (
                    <div style={{ fontSize: 11, color: "#EF9F27", marginBottom: 10 }}>⚠ {editionData.notes}</div>
                  )}

                  {Object.keys(editionData.distances || {}).length === 0 && (
                    <div style={{ fontSize: 11, color: "#4A5E72" }}>No distances defined for this edition.</div>
                  )}

                  {Object.entries(editionData.distances || {}).map(([dk, dist]) => (
                    <div key={dk} style={S.distanceCard}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                        <div style={S.distKey}>{dk}</div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={S.raceBookMeta}>
                            {dist.raceBookVersion || "v1"}
                          </span>
                          <button style={S.bumpBtn}
                            disabled={bumping === dk}
                            onClick={() => handleBumpVersion(dk)}>
                            {bumping === dk ? "…" : "↑ Bump version"}
                          </button>
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 8 }}>
                        {[
                          ["Distance", `${dist.distanceKm}km`],
                          ["D+", `${dist.elevationGain}m`],
                          ["Cutoff", `${dist.totalCutoffHrs}h`],
                        ].map(([k, v]) => (
                          <div key={k} style={{ fontSize: 11 }}>
                            <span style={{ color: "#4A5E72" }}>{k}: </span>
                            <span style={{ color: "#C8DED8" }}>{v}</span>
                          </div>
                        ))}
                      </div>

                      <div style={{ fontSize: 10, color: "#4A5E72", letterSpacing: "0.13em", textTransform: "uppercase", marginBottom: 6 }}>
                        Mandatory Gear ({(dist.mandatoryGear || []).length})
                      </div>
                      {(dist.mandatoryGear || []).map((g, i) => (
                        <div key={i} style={S.gearRow}>
                          <span style={S.gearItemId}>{g.itemId}</span>
                          <span style={S.penaltyBadge(g.penaltyType)}>{g.penaltyType}</span>
                        </div>
                      ))}
                      {(dist.mandatoryGear || []).length === 0 && (
                        <div style={{ fontSize: 10, color: "#4A5E72" }}>No mandatory gear defined.</div>
                      )}

                      {(dist.recommendedGear || []).length > 0 && (
                        <>
                          <div style={{ fontSize: 10, color: "#4A5E72", letterSpacing: "0.13em", textTransform: "uppercase", marginTop: 8, marginBottom: 4 }}>
                            Recommended ({dist.recommendedGear.length})
                          </div>
                          <div style={{ fontSize: 11, color: "#7FA898" }}>{dist.recommendedGear.join(", ")}</div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
