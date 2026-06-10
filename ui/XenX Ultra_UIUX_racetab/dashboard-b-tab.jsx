/* DASHBOARD B — "Command Center": a denser, richer cross-section of the registry.
   Bento layout: KPI strip · data pipeline · race calendar timeline · geography ·
   gear registry · contributors · missing-data heatmap · activity stream. */

const { useState: useStateB, useMemo: useMemoB } = React;

// ─── local date helpers ───
function relTimeB(iso) {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000), hr = Math.floor(min / 60), day = Math.floor(hr / 24);
  if (min < 2) return "now";
  if (min < 60) return `${min}m`;
  if (hr < 24) return `${hr}h`;
  if (day < 7) return `${day}d`;
  return new Date(iso).toLocaleDateString("en-GB", { month: "short", day: "numeric" });
}

const PHASE_LABEL_B = { announced: "Announced", race_book: "Race Book", gpx_track: "GPX Track", gpx_complete: "GPX Complete" };
const PHASE_ORDER_B = ["announced", "race_book", "gpx_track", "gpx_complete"];
function phaseColorB(phase, t) {
  return ({ announced: t.c.sky, race_book: t.c.summit, gpx_track: t.c.glacier, gpx_complete: t.c.purple }[phase]) || t.c.inkSubtle;
}

// ─── tiny sparkline ───
function Spark({ data, color, w = 64, h = 22 }) {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data), max = Math.max(...data), range = Math.max(1, max - min);
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 3) - 1.5;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  const last = data[data.length - 1], first = data[0];
  const lx = w, ly = h - ((last - min) / range) * (h - 3) - 1.5;
  return (
    <svg width={w} height={h} style={{ display: "block", overflow: "visible" }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" opacity={0.85} />
      <circle cx={lx} cy={ly} r="2" fill={color} />
    </svg>
  );
}

// ─── donut chart ───
function Donut({ segments, theme, size = 132, thickness = 18, centerLabel, centerSub }) {
  const t = theme;
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const r = (size - thickness) / 2;
  const cx = size / 2, cy = size / 2;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={t.c.surfaceInset} strokeWidth={thickness} />
      {segments.map((s, i) => {
        const frac = s.value / total;
        const len = frac * circ;
        const el = (
          <circle key={i} cx={cx} cy={cy} r={r} fill="none"
            stroke={s.color} strokeWidth={thickness}
            strokeDasharray={`${len} ${circ - len}`}
            strokeDashoffset={-offset}
            transform={`rotate(-90 ${cx} ${cy})`}
            style={{ transition: "stroke-dasharray 0.4s" }} />
        );
        offset += len;
        return el;
      })}
      {centerLabel !== undefined && (
        <>
          <text x={cx} y={cy - 2} textAnchor="middle" fill={t.c.ink}
            style={{ fontFamily: t.font.display, fontSize: 26, fontWeight: 700 }}>{centerLabel}</text>
          <text x={cx} y={cy + 16} textAnchor="middle" fill={t.c.inkSubtle}
            style={{ fontFamily: t.font.mono, fontSize: 9, letterSpacing: "0.12em" }}>{centerSub}</text>
        </>
      )}
    </svg>
  );
}

// ─── horizontal proportion bar ───
function BarRow({ label, value, max, color, theme, suffix, flag }) {
  const t = theme;
  const pct = max ? Math.round((value / max) * 100) : 0;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 38px", gap: 10, alignItems: "center" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
          {flag && <span style={{ fontSize: 13 }}>{flag}</span>}
          <span style={{ fontFamily: t.font.body, fontSize: 12, color: t.c.inkMuted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
        </div>
        <div style={{ height: 6, borderRadius: 3, background: t.c.surfaceInset, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 3, transition: "width 0.4s" }} />
        </div>
      </div>
      <span style={{ fontFamily: t.font.mono, fontSize: 12, fontWeight: 700, color: t.c.ink, textAlign: "right" }}>{value}{suffix || ""}</span>
    </div>
  );
}

// ─── card shell ───
function Panel({ theme, title, count, right, children, style, pad = 16 }) {
  const t = theme;
  return (
    <div style={{ background: t.c.surface, border: `1px solid ${t.c.border}`, borderRadius: 10, padding: pad, display: "flex", flexDirection: "column", minWidth: 0, ...style }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Kicker theme={t} size={10}>{title}</Kicker>
          {count !== undefined && (
            <span style={{ fontFamily: t.font.mono, fontSize: 10, fontWeight: 600, color: t.c.inkMuted, background: t.c.surfaceInset, border: `1px solid ${t.c.border}`, borderRadius: 999, padding: "1px 7px" }}>{count}</span>
          )}
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

// ──────────────────────────────────────────
// MAIN
// ──────────────────────────────────────────
function DashboardBTab({ theme, onNavigateToRace }) {
  const t = theme;
  const Z = window.ZENX;
  const D = Z.DASHBOARD;
  const G = Z.GLOBAL_STATS;
  const today = new Date("2026-05-30T00:00:00");
  const races = D.raceHealth;

  // ── aggregations ──
  const agg = useMemoB(() => {
    const phase = { announced: 0, race_book: 0, gpx_track: 0, gpx_complete: 0 };
    const byCountry = {};
    const byPerson = {};
    const missing = {};
    let issues = 0, conflicts = 0;
    const eventCountry = {};
    Z.EVENTS.forEach(e => { eventCountry[e.id] = e.countryCode; });
    const countryMap = {}; Z.COUNTRIES.forEach(c => countryMap[c.id] = c);

    races.forEach(r => {
      phase[r.dataPhase] = (phase[r.dataPhase] || 0) + 1;
      issues += r.issueCount; conflicts += r.conflictCount;
      const cc = eventCountry[r.eventId];
      if (cc) byCountry[cc] = (byCountry[cc] || 0) + 1;
      const p = r.lastUpdatedBy || "—";
      byPerson[p] = (byPerson[p] || 0) + 1;
      (r.missingFields || []).forEach(f => { missing[f] = (missing[f] || 0) + 1; });
    });

    // activity per person (last 50 buffer)
    const actBy = {};
    D.activity.forEach(a => { if (a.by !== "system") actBy[a.by] = (actBy[a.by] || 0) + 1; });

    const countryRows = Object.entries(byCountry)
      .map(([id, v]) => ({ id, v, c: countryMap[id] }))
      .sort((a, b) => b.v - a.v);

    const personRows = Object.entries(byPerson)
      .map(([id, v]) => ({ id, v, acts: actBy[id] || 0 }))
      .sort((a, b) => (b.v + b.acts) - (a.v + a.acts));

    const missingRows = Object.entries(missing)
      .map(([f, v]) => ({ f, v })).sort((a, b) => b.v - a.v);

    return { phase, byCountry, countryRows, personRows, missingRows, issues, conflicts };
  }, [races]);

  // gear aggregation
  const gear = useMemoB(() => {
    const items = Z.GEAR_ITEMS;
    const byCat = {};
    let critical = 0, products = 0, affiliate = 0;
    items.forEach(it => {
      byCat[it.category] = (byCat[it.category] || 0) + 1;
      if (it.priority === "critical") critical++;
      (it.products || []).forEach(p => { products++; if (p.hasAffiliate) affiliate++; });
    });
    return { count: items.length, byCat, critical, products, affiliate };
  }, []);

  // calendar timeline — group upcoming races by month
  const calendar = useMemoB(() => {
    const months = [];
    let cur = new Date(2026, 5, 1); // Jun 2026
    for (let i = 0; i < 8; i++) { months.push(new Date(cur)); cur.setMonth(cur.getMonth() + 1); }
    const key = (d) => `${d.getFullYear()}-${d.getMonth()}`;
    const buckets = {}; months.forEach(m => buckets[key(m)] = []);
    races.forEach(r => {
      if (!r.startDate) return;
      const d = new Date(r.startDate);
      if (d < today) return;
      const k = `${d.getFullYear()}-${d.getMonth()}`;
      if (buckets[k]) buckets[k].push({ ...r, _d: d });
    });
    return months.map(m => ({
      m, label: m.toLocaleDateString("en-GB", { month: "short" }),
      year: m.getFullYear(),
      races: (buckets[key(m)] || []).sort((a, b) => a._d - b._d),
    }));
  }, [races]);

  const peakMonth = Math.max(1, ...calendar.map(c => c.races.length));
  const totalUpcoming = calendar.reduce((s, c) => s + c.races.length, 0);

  const phaseSegments = PHASE_ORDER_B.map(p => ({ label: PHASE_LABEL_B[p], value: agg.phase[p] || 0, color: phaseColorB(p, t), phase: p }));
  const gpxDone = (agg.phase.gpx_complete || 0);
  const gpxPct = Math.round(((agg.phase.gpx_track || 0) + gpxDone) / races.length * 100);

  // gear category palette
  const gearCatColors = { safety: t.c.blood, hydration: t.c.glacier, clothing: t.c.sky, nutrition: t.c.summit, navigation: t.c.purple, gear: t.c.trail };
  const gearSegments = Object.entries(gear.byCat).map(([k, v]) => ({ label: k, value: v, color: gearCatColors[k] || t.c.inkSubtle }));

  const personName = (id) => ({ phong: "Phong Hạt", minh: "Minh Trần", an: "An Lê", linh: "Linh Nguyễn", duc: "Đức Phạm" }[id]) || id;
  const personRole = (id) => (["phong", "minh"].includes(id) ? "admin" : "editor");
  const maxPerson = Math.max(1, ...agg.personRows.map(p => p.v + p.acts));
  const maxMissing = Math.max(1, ...agg.missingRows.map(m => m.v));
  const MISSING_LABEL = { gpxTrack: "GPX track", mandatoryGear: "Mandatory gear", checkpoints: "Checkpoints", cutoffs: "Cutoffs", qualifications: "Qualifications", elevationGain: "Elevation gain" };

  // KPI tiles
  const kpis = [
    { label: "Races Tracked", value: G.races, color: t.c.ink, delta: "+6", up: true, spark: [58, 60, 61, 63, 65, 65, 68, 71], sub: "across 12 events" },
    { label: "Checkpoints", value: G.checkpoints, color: t.c.glacier, delta: "+28", up: true, spark: [340, 352, 360, 372, 384, 395, 404, 412], sub: "written to DB" },
    { label: "GPX Complete", value: `${gpxPct}%`, color: gpxPct >= 40 ? t.c.summit : t.c.blood, delta: "+4", up: true, spark: [12, 13, 14, 14, 16, 17, 17, 18], sub: `${gpxDone} of ${races.length} final` },
    { label: "Open Issues", value: agg.issues, color: agg.issues ? t.c.summit : t.c.glacier, delta: "−5", up: false, spark: [44, 42, 41, 39, 38, 36, 35, agg.issues], sub: `${agg.conflicts} conflicts` },
    { label: "Active Editions", value: G.editions, color: t.c.sky, delta: "+2", up: true, spark: [18, 19, 20, 21, 22, 22, 23, 24], sub: "6 in prep window" },
    { label: "Gear Clicks", value: D.affiliate.clicks, color: t.c.trail, delta: "+18%", up: true, spark: [70, 84, 96, 105, 118, 127, 138, 147], sub: `≈ ${D.affiliate.revenue}M₫ rev` },
  ];

  return (
    <div style={{ height: "100%", overflow: "auto", padding: "20px 32px 40px", position: "relative" }}>
      <TopoPattern theme={t} opacity={t.mode === "dark" ? 0.28 : 0.4} />
      <div style={{ position: "relative", maxWidth: 1320, margin: "0 auto" }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 20, gap: 16 }}>
          <div>
            <Kicker theme={t}>Overview · Command Center</Kicker>
            <div style={{ fontFamily: t.font.display, fontSize: 28, fontWeight: 700, color: t.c.ink, marginTop: 4, letterSpacing: "-0.015em", lineHeight: 1 }}>
              Registry at a Glance
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <StatusDot color={t.c.glacier} pulse />
            <span style={{ fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted }}>
              Synced <span style={{ color: t.c.ink }}>{relTimeB(D.updatedAt)} ago</span> · <span style={{ color: t.c.inkSubtle }}>live aggregate</span>
            </span>
          </div>
        </div>

        {/* KPI strip */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 10, marginBottom: 14 }}>
          {kpis.map(k => (
            <div key={k.label} style={{ background: t.c.surface, border: `1px solid ${t.c.border}`, borderRadius: 9, padding: "12px 13px" }}>
              <Kicker theme={t} size={9}>{k.label}</Kicker>
              <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 4, marginTop: 6 }}>
                <span style={{ fontFamily: t.font.display, fontSize: 27, fontWeight: 700, color: k.color, letterSpacing: "-0.02em", lineHeight: 1 }}>{k.value}</span>
                <Spark data={k.spark} color={k.color === t.c.ink ? t.c.glacier : k.color} />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8 }}>
                <span style={{ fontFamily: t.font.mono, fontSize: 10, fontWeight: 700, color: k.up ? t.c.glacier : t.c.blood }}>{k.up ? "▲" : "▼"} {k.delta}</span>
                <span style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{k.sub}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Row: pipeline (wide) + geography */}
        <div style={{ display: "grid", gridTemplateColumns: "1.55fr 1fr", gap: 12, marginBottom: 14 }}>

          {/* Data pipeline */}
          <Panel theme={t} title="Data Pipeline" count={races.length}
            right={<span style={{ fontFamily: t.font.mono, fontSize: 9, color: t.c.inkSubtle, letterSpacing: "0.08em", textTransform: "uppercase" }}>announced → complete</span>}>
            {/* stacked progress bar */}
            <div style={{ display: "flex", height: 30, borderRadius: 7, overflow: "hidden", border: `1px solid ${t.c.border}`, marginBottom: 16 }}>
              {phaseSegments.map((s, i) => s.value > 0 && (
                <div key={i} style={{
                  flex: s.value, background: `${s.color}26`, borderRight: i < phaseSegments.length - 1 ? `1px solid ${t.c.surface}` : "none",
                  display: "flex", alignItems: "center", justifyContent: "center", minWidth: 28,
                }}>
                  <span style={{ fontFamily: t.font.mono, fontSize: 12, fontWeight: 700, color: s.color }}>{s.value}</span>
                </div>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10 }}>
              {phaseSegments.map(s => (
                <div key={s.phase} style={{ borderTop: `2px solid ${s.color}`, paddingTop: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ width: 7, height: 7, borderRadius: 2, background: s.color }} />
                    <span style={{ fontFamily: t.font.mono, fontSize: 9, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: t.c.inkMuted }}>{s.label}</span>
                  </div>
                  <div style={{ fontFamily: t.font.display, fontSize: 22, fontWeight: 700, color: t.c.ink, marginTop: 4 }}>{s.value}</div>
                  <div style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle }}>{Math.round(s.value / races.length * 100)}% of total</div>
                </div>
              ))}
            </div>
          </Panel>

          {/* Geography */}
          <Panel theme={t} title="Geography" count={`${agg.countryRows.length} countries`}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {agg.countryRows.map(row => (
                <BarRow key={row.id} theme={t} flag={row.c?.flag}
                  label={row.c?.nameEn || row.id} value={row.v}
                  max={Math.max(...agg.countryRows.map(r => r.v))}
                  color={row.c?.continentId === "asia" ? t.c.summit : t.c.glacier} />
              ))}
            </div>
            <div style={{ marginTop: "auto", paddingTop: 14, display: "flex", gap: 16, borderTop: `1px solid ${t.c.border}`, marginTop: 16 }}>
              {Z.CONTINENTS.filter(c => c.count > 0).map(c => (
                <div key={c.id}>
                  <div style={{ fontFamily: t.font.display, fontSize: 18, fontWeight: 700, color: t.c.ink }}>{c.count}</div>
                  <div style={{ fontFamily: t.font.mono, fontSize: 9, color: t.c.inkSubtle, letterSpacing: "0.06em", textTransform: "uppercase" }}>{c.nameEn}</div>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        {/* Race calendar timeline */}
        <Panel theme={t} title="Race Calendar" count={`${totalUpcoming} upcoming`}
          right={<span style={{ fontFamily: t.font.mono, fontSize: 9, color: t.c.inkSubtle, letterSpacing: "0.08em", textTransform: "uppercase" }}>Jun 2026 → Jan 2027</span>}
          style={{ marginBottom: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${calendar.length}, 1fr)`, gap: 8 }}>
            {calendar.map((mo, i) => {
              const isNow = i === 0;
              return (
                <div key={i} style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                  {/* month header + volume bar */}
                  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontFamily: t.font.mono, fontSize: 11, fontWeight: 700, color: isNow ? t.c.summit : t.c.inkMuted, letterSpacing: "0.04em" }}>
                      {mo.label}{mo.label === "Jan" ? " ’27" : ""}
                    </span>
                    {mo.races.length > 0 && <span style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle }}>{mo.races.length}</span>}
                  </div>
                  <div style={{ height: 4, borderRadius: 2, background: t.c.surfaceInset, marginBottom: 8, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${(mo.races.length / peakMonth) * 100}%`, background: isNow ? t.c.summit : t.c.glacier, borderRadius: 2 }} />
                  </div>
                  {/* race chips */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 4, minHeight: 60 }}>
                    {mo.races.map(r => {
                      const c = phaseColorB(r.dataPhase, t);
                      return (
                        <div key={r.raceId} onClick={() => onNavigateToRace?.(r)} title={`${r.displayName} · ${PHASE_LABEL_B[r.dataPhase]}`} style={{
                          display: "flex", alignItems: "center", gap: 5, padding: "4px 6px", borderRadius: 5,
                          background: `${c}14`, borderLeft: `2px solid ${c}`, cursor: "pointer", transition: "filter 0.12s",
                        }}
                        onMouseEnter={e => e.currentTarget.style.filter = "brightness(1.25)"}
                        onMouseLeave={e => e.currentTarget.style.filter = "none"}>
                          <span style={{ fontFamily: t.font.body, fontSize: 10.5, fontWeight: 600, color: t.c.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{r.displayName}</span>
                          {r.conflictCount > 0 && <span style={{ marginLeft: "auto", width: 5, height: 5, borderRadius: "50%", background: t.c.blood, flexShrink: 0 }} />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          {/* legend */}
          <div style={{ display: "flex", gap: 16, marginTop: 14, paddingTop: 12, borderTop: `1px solid ${t.c.border}`, flexWrap: "wrap" }}>
            {PHASE_ORDER_B.map(p => (
              <div key={p} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ width: 9, height: 9, borderRadius: 2, background: phaseColorB(p, t) }} />
                <span style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkMuted }}>{PHASE_LABEL_B[p]}</span>
              </div>
            ))}
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: "auto" }}>
              <span style={{ width: 5, height: 5, borderRadius: "50%", background: t.c.blood }} />
              <span style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkMuted }}>has conflict</span>
            </div>
          </div>
        </Panel>

        {/* Row: gear donut + contributors + missing-data */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.1fr", gap: 12, marginBottom: 14 }}>

          {/* Gear registry */}
          <Panel theme={t} title="Gear Registry" count={gear.count}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <Donut theme={t} segments={gearSegments} centerLabel={gear.count} centerSub="ITEMS" />
              <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1, minWidth: 0 }}>
                {gearSegments.map(s => (
                  <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: s.color, flexShrink: 0 }} />
                    <span style={{ fontFamily: t.font.body, fontSize: 11, color: t.c.inkMuted, textTransform: "capitalize", flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.label}</span>
                    <span style={{ fontFamily: t.font.mono, fontSize: 11, fontWeight: 700, color: t.c.ink }}>{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 14, paddingTop: 12, borderTop: `1px solid ${t.c.border}` }}>
              {[
                { l: "Critical", v: gear.critical, c: t.c.blood },
                { l: "Products", v: gear.products, c: t.c.ink },
                { l: "Affiliate", v: `${Math.round(gear.affiliate / gear.products * 100)}%`, c: t.c.summit },
              ].map(s => (
                <div key={s.l} style={{ flex: 1 }}>
                  <div style={{ fontFamily: t.font.display, fontSize: 18, fontWeight: 700, color: s.c }}>{s.v}</div>
                  <div style={{ fontFamily: t.font.mono, fontSize: 9, color: t.c.inkSubtle, letterSpacing: "0.06em", textTransform: "uppercase" }}>{s.l}</div>
                </div>
              ))}
            </div>
          </Panel>

          {/* Contributors */}
          <Panel theme={t} title="Contributors" count={agg.personRows.length}>
            <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
              {agg.personRows.map(p => {
                const name = personName(p.id);
                const role = personRole(p.id);
                const total = p.v + p.acts;
                return (
                  <div key={p.id} style={{ display: "grid", gridTemplateColumns: "26px minmax(0,1fr) 32px", gap: 9, alignItems: "center" }}>
                    <div style={{ width: 26, height: 26, borderRadius: 6, background: `linear-gradient(135deg, ${t.c.summit}, ${t.c.trail})`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: t.font.display, fontWeight: 800, fontSize: 10, color: t.mode === "dark" ? "#0A0E12" : "#FFF" }}>
                      {name.split(" ").map(w => w[0]).slice(0, 2).join("")}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ fontFamily: t.font.body, fontSize: 12, fontWeight: 600, color: t.c.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</span>
                        {role === "admin" && <Pill theme={t} color={t.c.trail} mono>admin</Pill>}
                      </div>
                      <div style={{ height: 5, borderRadius: 3, background: t.c.surfaceInset, overflow: "hidden", marginTop: 4 }}>
                        <div style={{ height: "100%", width: `${(total / maxPerson) * 100}%`, background: role === "admin" ? t.c.summit : t.c.glacier, borderRadius: 3 }} />
                      </div>
                    </div>
                    <span style={{ fontFamily: t.font.mono, fontSize: 12, fontWeight: 700, color: t.c.ink, textAlign: "right" }}>{total}</span>
                  </div>
                );
              })}
            </div>
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${t.c.border}`, fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle, lineHeight: 1.5 }}>
              Owned races + DataLog edits · last 50 actions
            </div>
          </Panel>

          {/* Missing-data heatmap */}
          <Panel theme={t} title="Missing Data" count={agg.missingRows.reduce((s, m) => s + m.v, 0)}
            right={<span style={{ fontFamily: t.font.mono, fontSize: 9, color: t.c.blood, letterSpacing: "0.08em", textTransform: "uppercase" }}>needs attention</span>}>
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              {agg.missingRows.map(m => (
                <div key={m.f} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 10, alignItems: "center" }}>
                  <span style={{ fontFamily: t.font.body, fontSize: 12, color: t.c.inkMuted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{MISSING_LABEL[m.f] || m.f}</span>
                  <div style={{ display: "flex", gap: 3 }}>
                    {Array.from({ length: maxMissing }).map((_, i) => (
                      <span key={i} style={{
                        width: 13, height: 13, borderRadius: 3,
                        background: i < m.v ? (m.v >= 5 ? t.c.blood : m.v >= 3 ? t.c.summit : t.c.glacier) : t.c.surfaceInset,
                        border: `1px solid ${i < m.v ? "transparent" : t.c.border}`,
                      }} />
                    ))}
                    <span style={{ fontFamily: t.font.mono, fontSize: 11, fontWeight: 700, color: t.c.ink, marginLeft: 5, width: 16, textAlign: "right" }}>{m.v}</span>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        {/* Activity stream */}
        <Panel theme={t} title="Activity Stream" count={`${D.activity.length} events`}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "2px 28px" }}>
            {D.activity.slice(0, 12).map((e, i) => {
              const META = { field_updated: t.c.sky, field_resolved: t.c.glacier, gpx_imported: t.c.glacier, checkpoints_written: t.c.purple, gear_updated: t.c.summit, edition_duplicated: t.c.trail, note_added: t.c.inkMuted };
              const LBL = { field_updated: "Field", field_resolved: "Resolved", gpx_imported: "GPX", checkpoints_written: "CPs", gear_updated: "Gear", edition_duplicated: "Edition", note_added: "Note" };
              const c = META[e.action] || t.c.inkSubtle;
              return (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "34px 12px 1fr auto", gap: 8, alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${t.c.border}` }}>
                  <span style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle }}>{relTimeB(e.ts)}</span>
                  <span style={{ width: 7, height: 7, borderRadius: "50%", background: c }} />
                  <div style={{ minWidth: 0, display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontFamily: t.font.mono, fontSize: 9, fontWeight: 700, color: c, letterSpacing: "0.06em", textTransform: "uppercase", flexShrink: 0 }}>{LBL[e.action]}</span>
                    <span style={{ fontFamily: t.font.body, fontSize: 12, color: t.c.inkMuted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.displayName}</span>
                  </div>
                  <span style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle, textAlign: "right" }}>{e.by}</span>
                </div>
              );
            })}
          </div>
        </Panel>

      </div>
    </div>
  );
}

Object.assign(window, { DashboardBTab });
