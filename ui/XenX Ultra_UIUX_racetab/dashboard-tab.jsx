/* DASHBOARD TAB — read-heavy registry health overview (spec §2) */

const { useState: useStateD, useMemo: useMemoD } = React;

// ─── Helpers ──────────────────────────────────────────────────────────────────
function relTime(iso) {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000), hr = Math.floor(min / 60), day = Math.floor(hr / 24);
  if (min < 2) return "now";
  if (min < 60) return `${min}m`;
  if (hr < 24) return `${hr}h`;
  if (day < 7) return `${day}d`;
  return new Date(iso).toLocaleDateString("en-GB", { month: "short", day: "numeric" });
}
function fmtDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
const PHASE_LABEL = { announced: "Announced", race_book: "Race Book", gpx_track: "GPX Track", gpx_complete: "GPX Complete" };
const MS_LABEL = { race_book: "Race Book", gpx_track: "GPX Track", gpx_complete: "GPX Complete", conflicts_resolved: "Conflicts", gear_confirmed: "Gear" };

// ─── Milestone pill (deadline countdown) ───
function MilestonePill({ m, theme }) {
  const t = theme;
  if (!m) return <span style={{ color: t.c.inkFaint, fontFamily: t.font.mono, fontSize: 11 }}>—</span>;
  const urgent = !m.overdue && m.daysRemaining <= 14;
  const color = m.overdue ? t.c.blood : urgent ? t.c.summit : t.c.inkMuted;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, minWidth: 0 }}>
      <span style={{ fontFamily: t.font.mono, fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: t.c.inkMuted, whiteSpace: "nowrap" }}>
        {MS_LABEL[m.type] ?? m.type}
      </span>
      <span style={{
        fontFamily: t.font.mono, fontSize: 10, fontWeight: 700, color,
        background: m.overdue ? t.c.bloodBg : urgent ? t.c.summitBg : "transparent",
        border: `1px solid ${m.overdue ? t.c.bloodBorder : urgent ? t.c.summitBorder : "transparent"}`,
        borderRadius: 4, padding: m.overdue || urgent ? "1px 6px" : "1px 0", whiteSpace: "nowrap",
      }}>
        {m.overdue ? `OVERDUE ${Math.abs(m.daysRemaining)}d` : `T−${m.daysRemaining}d`}
      </span>
    </span>
  );
}

// ─── Issue / conflict count chip ───
function CountChip({ count, kind, theme }) {
  const t = theme;
  if (!count) return <span style={{ color: t.c.glacier, fontSize: 12, fontFamily: t.font.mono }}>✓</span>;
  const c = kind === "conflict" ? t.c.blood : t.c.summit;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", justifyContent: "center",
      minWidth: 20, height: 20, padding: "0 5px",
      borderRadius: 5, background: c.startsWith("#") ? `${c}1A` : c, color: c,
      border: `1px solid ${c}44`,
      fontFamily: t.font.mono, fontSize: 11, fontWeight: 700,
    }}>{count}</span>
  );
}

// ─── Phase tag ───
function PhaseTag({ phase, theme }) {
  const t = theme;
  const c = window.getPhaseColor(phase, t);
  return <Pill theme={t} color={c} mono>{PHASE_LABEL[phase] ?? phase}</Pill>;
}

// ─── Action meta ───
const ACTION_META = (t) => ({
  field_updated:       { label: "Field",    color: t.c.sky },
  field_resolved:      { label: "Resolved", color: t.c.glacier },
  gpx_imported:        { label: "GPX",      color: t.c.glacier },
  checkpoints_written: { label: "CPs",      color: t.c.purple },
  gear_updated:        { label: "Gear",     color: t.c.summit },
  edition_duplicated:  { label: "Edition",  color: t.c.trail },
  note_added:          { label: "Note",     color: t.c.inkMuted },
});
const ACTION_FILTERS = [
  { v: "all", l: "All" }, { v: "field_updated", l: "Fields" }, { v: "field_resolved", l: "Resolved" },
  { v: "gpx_imported", l: "GPX" }, { v: "checkpoints_written", l: "CPs" }, { v: "gear_updated", l: "Gear" }, { v: "note_added", l: "Notes" },
];
const DATE_FILTERS = [{ v: 1, l: "24h" }, { v: 7, l: "7d" }, { v: 30, l: "30d" }, { v: 0, l: "All" }];

// ─── Filter pill ───
function FPill({ active, onClick, theme, children }) {
  const t = theme;
  return (
    <button onClick={onClick} style={{
      background: active ? t.c.glacierBg : "transparent",
      color: active ? t.c.glacier : t.c.inkSubtle,
      border: `1px solid ${active ? t.c.glacierBorder : t.c.border}`,
      borderRadius: 5, padding: "3px 9px",
      fontFamily: t.font.mono, fontSize: 10, fontWeight: 600, letterSpacing: "0.06em",
      cursor: "pointer", transition: "all 0.12s", whiteSpace: "nowrap",
    }}>{children}</button>
  );
}

// ─── Section card header ───
function CardHead({ theme, children, count, right }) {
  const t = theme;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Kicker theme={t} size={10}>{children}</Kicker>
        {count !== undefined && (
          <span style={{
            fontFamily: t.font.mono, fontSize: 10, fontWeight: 600, color: t.c.inkMuted,
            background: t.c.surfaceInset, border: `1px solid ${t.c.border}`,
            borderRadius: 999, padding: "1px 7px",
          }}>{count}</span>
        )}
      </div>
      {right}
    </div>
  );
}

// ──────────────────────────────────────────
// MAIN
// ──────────────────────────────────────────
function DashboardTab({ theme, onNavigateToRace }) {
  const t = theme;
  const D = window.ZENX.DASHBOARD;
  const today = new Date("2026-05-30T00:00:00");

  const [sortBy, setSortBy]   = useStateD("issues");
  const [sortDir, setSortDir] = useStateD("desc");
  const [search, setSearch]   = useStateD("");
  const [actFilter, setActFilter]   = useStateD("all");
  const [actRange, setActRange]     = useStateD(7);

  const races = D.raceHealth;

  // Stats
  const totalRaces  = races.length;
  const totalIssues = races.reduce((s, r) => s + r.issueCount, 0);
  const totalConf   = races.reduce((s, r) => s + r.conflictCount, 0);
  const gpxCov = totalRaces
    ? Math.round(races.filter(r => r.dataPhase === "gpx_track" || r.dataPhase === "gpx_complete").length / totalRaces * 100)
    : 0;

  // Milestone alerts — future races, due within 30d or overdue
  const alerts = races
    .filter(r => r.nextMilestone && (!r.startDate || new Date(r.startDate) >= today))
    .filter(r => r.nextMilestone.overdue || r.nextMilestone.daysRemaining <= 30)
    .sort((a, b) => a.nextMilestone.daysRemaining - b.nextMilestone.daysRemaining);

  // Activity filter
  const acts = D.activity.filter(e => {
    if (actFilter !== "all" && e.action !== actFilter) return false;
    if (actRange > 0 && new Date(e.ts).getTime() < Date.now() - actRange * 86400000) return false;
    return true;
  });
  const meta = ACTION_META(t);

  // Table sort + search
  const rows = useMemoD(() => {
    const filtered = races.filter(r => !search ||
      r.displayName.toLowerCase().includes(search.toLowerCase()) ||
      r.eventName.toLowerCase().includes(search.toLowerCase()));
    const order = { announced: 0, race_book: 1, gpx_track: 2, gpx_complete: 3 };
    return [...filtered].sort((a, b) => {
      let va, vb;
      if (sortBy === "issues")      { va = a.issueCount; vb = b.issueCount; }
      else if (sortBy === "conflicts") { va = a.conflictCount; vb = b.conflictCount; }
      else if (sortBy === "phase")  { va = order[a.dataPhase] ?? 0; vb = order[b.dataPhase] ?? 0; }
      else if (sortBy === "date")   { va = a.startDate ? new Date(a.startDate).getTime() : 0; vb = b.startDate ? new Date(b.startDate).getTime() : 0; }
      else if (sortBy === "milestone") { va = a.nextMilestone ? a.nextMilestone.daysRemaining : 1e9; vb = b.nextMilestone ? b.nextMilestone.daysRemaining : 1e9; }
      else { va = a.displayName; vb = b.displayName; }
      if (typeof va === "string") return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
      return sortDir === "asc" ? va - vb : vb - va;
    });
  }, [races, search, sortBy, sortDir]);

  const handleSort = (col) => {
    if (sortBy === col) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortBy(col); setSortDir("desc"); }
  };
  const SortIcon = ({ col }) => sortBy !== col ? <span style={{ opacity: 0.25, marginLeft: 4, fontSize: 8 }}>↕</span>
    : <span style={{ marginLeft: 4, fontSize: 8, color: t.c.glacier }}>{sortDir === "asc" ? "▲" : "▼"}</span>;

  const GRID = "minmax(0,2.4fr) 110px 64px 76px minmax(0,1.5fr) 116px";

  return (
    <div style={{ height: "100%", overflow: "auto", padding: "20px 32px 40px", position: "relative" }}>
      <TopoPattern theme={t} opacity={t.mode === "dark" ? 0.28 : 0.4} />
      <div style={{ position: "relative", maxWidth: 1320, margin: "0 auto" }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 22, gap: 16 }}>
          <div>
            <Kicker theme={t}>Overview</Kicker>
            <div style={{ fontFamily: t.font.display, fontSize: 28, fontWeight: 700, color: t.c.ink, marginTop: 4, letterSpacing: "-0.015em", lineHeight: 1 }}>
              Registry Health
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <StatusDot color={t.c.glacier} pulse />
            <span style={{ fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted }}>
              Synced <span style={{ color: t.c.ink }}>{relTime(D.updatedAt)} ago</span> · <span style={{ color: t.c.inkSubtle }}>2 reads</span>
            </span>
          </div>
        </div>

        {/* Stat tiles */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 18 }}>
          {[
            { label: "Total Races",  value: totalRaces,    color: t.c.ink,     sub: `${races.filter(r=>r.dataPhase!=="gpx_complete").length} in progress` },
            { label: "Open Issues",  value: totalIssues,   color: totalIssues ? t.c.summit : t.c.glacier, sub: `${races.filter(r=>r.issueCount>0).length} races affected` },
            { label: "Conflicts",    value: totalConf,     color: totalConf ? t.c.blood : t.c.glacier,    sub: `${races.filter(r=>r.conflictCount>0).length} unresolved` },
            { label: "GPX Coverage", value: `${gpxCov}%`,  color: gpxCov >= 70 ? t.c.glacier : gpxCov >= 40 ? t.c.summit : t.c.blood, sub: `${races.filter(r=>r.dataPhase==="gpx_track"||r.dataPhase==="gpx_complete").length} of ${totalRaces} tracked`, bar: gpxCov },
          ].map(s => (
            <div key={s.label} style={{
              background: t.c.surface, border: `1px solid ${t.c.border}`,
              borderTop: `3px solid ${s.color}`, borderRadius: 8, padding: "14px 16px",
            }}>
              <Kicker theme={t} size={9}>{s.label}</Kicker>
              <div style={{ fontFamily: t.font.display, fontSize: 32, fontWeight: 700, color: s.color, marginTop: 6, letterSpacing: "-0.02em", lineHeight: 1 }}>
                {s.value}
              </div>
              {s.bar !== undefined && (
                <div style={{ height: 3, borderRadius: 2, background: t.c.surfaceInset, marginTop: 10, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${s.bar}%`, background: s.color, borderRadius: 2 }} />
                </div>
              )}
              <div style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle, marginTop: s.bar !== undefined ? 6 : 8 }}>{s.sub}</div>
            </div>
          ))}
        </div>

        {/* Two-column: Milestones + Activity */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 18 }}>

          {/* Milestone Alerts */}
          <div style={{ background: t.c.surface, border: `1px solid ${t.c.border}`, borderRadius: 10, padding: "14px 16px", display: "flex", flexDirection: "column" }}>
            <CardHead theme={t} count={alerts.length}
              right={<span style={{ fontFamily: t.font.mono, fontSize: 9, color: t.c.inkSubtle, letterSpacing: "0.08em", textTransform: "uppercase" }}>Future · ≤30d</span>}>
              Upcoming Milestones
            </CardHead>
            {alerts.length === 0 ? (
              <div style={{ color: t.c.glacier, fontFamily: t.font.body, fontSize: 13, padding: "6px 0" }}>✓ All upcoming milestones on track</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 6, overflowY: "auto", maxHeight: 286 }}>
                {alerts.map(r => {
                  const m = r.nextMilestone;
                  const c = m.overdue ? t.c.blood : t.c.summit;
                  return (
                    <div key={r.raceId} onClick={() => onNavigateToRace?.(r)} style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
                      padding: "9px 12px", borderRadius: 7, flexShrink: 0,
                      background: m.overdue ? t.c.bloodBg : t.c.summitBg,
                      border: `1px solid ${c}33`, borderLeft: `3px solid ${c}`,
                      cursor: "pointer", transition: "filter 0.12s",
                    }}
                    onMouseEnter={e => e.currentTarget.style.filter = "brightness(1.12)"}
                    onMouseLeave={e => e.currentTarget.style.filter = "none"}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontFamily: t.font.body, fontSize: 13, fontWeight: 600, color: t.c.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.displayName}</div>
                        <div style={{ marginTop: 3 }}><MilestonePill m={m} theme={t} /></div>
                      </div>
                      <span style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle, flexShrink: 0, whiteSpace: "nowrap" }}>{fmtDate(r.startDate)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Activity */}
          <div style={{ background: t.c.surface, border: `1px solid ${t.c.border}`, borderRadius: 10, padding: "14px 16px", display: "flex", flexDirection: "column" }}>
            <CardHead theme={t} count={`${acts.length}/50`}>Recent Activity</CardHead>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 6 }}>
              {ACTION_FILTERS.map(o => <FPill key={o.v} theme={t} active={actFilter === o.v} onClick={() => setActFilter(o.v)}>{o.l}</FPill>)}
            </div>
            <div style={{ display: "flex", gap: 5, marginBottom: 10 }}>
              {DATE_FILTERS.map(o => <FPill key={o.v} theme={t} active={actRange === o.v} onClick={() => setActRange(o.v)}>{o.l}</FPill>)}
            </div>
            <div style={{ overflowY: "auto", flex: 1, maxHeight: 232 }}>
              {acts.length === 0 ? (
                <div style={{ color: t.c.inkSubtle, fontFamily: t.font.body, fontSize: 12, padding: "6px 0" }}>No activity in range</div>
              ) : acts.map((e, i) => {
                const am = meta[e.action] ?? { label: e.action, color: t.c.inkSubtle };
                return (
                  <div key={i} style={{
                    display: "grid", gridTemplateColumns: "40px 14px 1fr 44px", gap: 8, alignItems: "flex-start",
                    padding: "7px 0", borderBottom: i < acts.length - 1 ? `1px solid ${t.c.border}` : "none",
                  }}>
                    <span style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle, paddingTop: 2 }}>{relTime(e.ts)}</span>
                    <span style={{ width: 7, height: 7, borderRadius: "50%", background: am.color, marginTop: 5 }} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ fontFamily: t.font.mono, fontSize: 9, fontWeight: 700, color: am.color, letterSpacing: "0.08em", textTransform: "uppercase" }}>{am.label}</span>
                        {e.field && <span style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkMuted }}>{e.field}</span>}
                      </div>
                      <div style={{ fontFamily: t.font.body, fontSize: 12, color: t.c.inkMuted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginTop: 1 }}>{e.displayName}</div>
                      {e.note && <div style={{ fontFamily: t.font.body, fontSize: 11, fontStyle: "italic", color: t.c.inkSubtle, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginTop: 1 }}>“{e.note}”</div>}
                    </div>
                    <span style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle, textAlign: "right", paddingTop: 2 }}>{e.by}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Race Health table */}
        <div style={{ background: t.c.surface, border: `1px solid ${t.c.border}`, borderRadius: 10, padding: "14px 16px" }}>
          <CardHead theme={t} count={rows.length}
            right={<div style={{ width: 220 }}><Input theme={t} value={search} onChange={setSearch} placeholder="Search races…" prefix="🔎" /></div>}>
            Race Health
          </CardHead>

          {/* table header */}
          <div style={{ display: "grid", gridTemplateColumns: GRID, gap: 10, padding: "0 10px 8px", borderBottom: `1px solid ${t.c.border}` }}>
            {[
              { col: "name", l: "Race" }, { col: "phase", l: "Phase" }, { col: "issues", l: "Issues" },
              { col: "conflicts", l: "Conflicts" }, { col: "milestone", l: "Next Milestone" }, { col: "date", l: "Race Date" },
            ].map(h => (
              <div key={h.col} onClick={() => handleSort(h.col)} style={{
                fontFamily: t.font.mono, fontSize: 9, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase",
                color: sortBy === h.col ? t.c.ink : t.c.inkSubtle, cursor: "pointer", userSelect: "none",
                display: "flex", alignItems: "center", textAlign: h.col === "date" ? "right" : "left",
                justifyContent: h.col === "date" ? "flex-end" : "flex-start",
              }}>{h.l}<SortIcon col={h.col} /></div>
            ))}
          </div>

          {/* rows */}
          <div style={{ maxHeight: 420, overflowY: "auto" }}>
            {rows.map((r, i) => (
              <div key={r.raceId} onClick={() => onNavigateToRace?.(r)} style={{
                display: "grid", gridTemplateColumns: GRID, gap: 10, alignItems: "center",
                padding: "10px 10px", borderBottom: i < rows.length - 1 ? `1px solid ${t.c.border}` : "none",
                cursor: "pointer", transition: "background 0.1s",
              }}
              onMouseEnter={e => e.currentTarget.style.background = t.c.surfaceInset}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontFamily: t.font.body, fontSize: 13, fontWeight: 600, color: t.c.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.displayName}</div>
                  <div style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginTop: 1 }}>{r.eventName}</div>
                </div>
                <div><PhaseTag phase={r.dataPhase} theme={t} /></div>
                <div><CountChip count={r.issueCount} kind="issue" theme={t} /></div>
                <div><CountChip count={r.conflictCount} kind="conflict" theme={t} /></div>
                <div style={{ minWidth: 0 }}><MilestonePill m={r.nextMilestone} theme={t} /></div>
                <div style={{ fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted, textAlign: "right" }}>{fmtDate(r.startDate)}</div>
              </div>
            ))}
            {rows.length === 0 && <div style={{ padding: "28px 0", textAlign: "center", color: t.c.inkSubtle, fontFamily: t.font.body, fontSize: 13 }}>No races match “{search}”</div>}
          </div>
        </div>

        {/* Affiliate footer — D4+ placeholder */}
        <div style={{
          marginTop: 14, background: t.c.surface, border: `1px solid ${t.c.border}`, borderRadius: 10,
          padding: "12px 18px", display: "flex", alignItems: "center", gap: 22, position: "relative", overflow: "hidden",
        }}>
          <Pill theme={t} color={t.c.purple}>D4+ preview</Pill>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <span style={{ fontFamily: t.font.display, fontSize: 18, fontWeight: 700, color: t.c.ink }}>{D.affiliate.clicks}</span>
            <span style={{ fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted }}>gear clicks · this month</span>
          </div>
          <div style={{ width: 1, height: 16, background: t.c.border }} />
          <span style={{ fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted }}>Est. conversions <span style={{ color: t.c.glacier, fontWeight: 600 }}>{D.affiliate.conversions}</span></span>
          <div style={{ width: 1, height: 16, background: t.c.border }} />
          <span style={{ fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted }}>Top item <span style={{ color: t.c.ink }}>{D.affiliate.topItem}</span></span>
          <span style={{ marginLeft: "auto", fontFamily: t.font.mono, fontSize: 11, color: t.c.summit }}>≈ {D.affiliate.revenue}M₫</span>
        </div>

      </div>
    </div>
  );
}

Object.assign(window, { DashboardTab });
