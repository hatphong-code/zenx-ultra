/* AdminRacesTab — fully clickable, theme-aware
   Layout: continent rail → events list → event detail + editions → races
   Race edit/add opens a side drawer (overlays the right pane)
*/

const { useState: useStateR, useMemo: useMemoR } = React;

function RacesTab({ theme }) {
  const t = theme;
  const D = window.ZENX;

  // ── state
  const [continent, setContinent] = useStateR("asia");
  const [eventId, setEventId]     = useStateR("vhu");
  const [editionId, setEditionId] = useStateR("vhu_2027");
  const [search, setSearch]       = useStateR("");
  const [drawer, setDrawer]       = useStateR(null); // { mode: "edit"|"new", race }

  const filteredEvents = useMemoR(() => {
    let evs = D.EVENTS.filter(e => {
      const country = D.COUNTRIES.find(c => c.id === e.countryCode);
      return country?.continentId === continent;
    });
    if (search) {
      const s = search.toLowerCase();
      evs = evs.filter(e =>
        e.nameShort.toLowerCase().includes(s) ||
        e.nameLong.toLowerCase().includes(s) ||
        e.location.toLowerCase().includes(s)
      );
    }
    return evs.sort((a,b) => a.nameShort.localeCompare(b.nameShort));
  }, [continent, search]);

  const event = D.EVENTS.find(e => e.id === eventId);
  const editions = D.EDITIONS[eventId] || [];
  const edition = editions.find(e => e.id === editionId) || editions[0];
  const races = (edition && D.RACES[edition.id]) || [];

  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "260px 1fr 1.6fr",
      height: "100%",
      minHeight: 0,
      position: "relative",
    }}>
      {/* ─── LEFT: BROWSE ─── */}
      <BrowseRail
        theme={t}
        continents={D.CONTINENTS}
        countries={D.COUNTRIES}
        events={D.EVENTS}
        continent={continent} setContinent={setContinent}
        filteredEvents={filteredEvents}
        eventId={eventId} setEventId={(id) => { setEventId(id); const eds = D.EDITIONS[id]||[]; setEditionId(eds[0]?.id); }}
        search={search} setSearch={setSearch}
      />

      {/* ─── CENTER: EVENT DETAIL + EDITIONS ─── */}
      <EventDetailPane
        theme={t}
        event={event}
        editions={editions}
        editionId={editionId} setEditionId={setEditionId}
      />

      {/* ─── RIGHT: RACES ─── */}
      <RacesPane
        theme={t}
        edition={edition}
        races={races}
        onEdit={(race) => setDrawer({ mode: "edit", race })}
        onAdd={() => setDrawer({ mode: "new", race: null })}
      />

      {/* ─── DRAWER (race edit/add) ─── */}
      {drawer && (
        <RaceDrawer
          theme={t}
          mode={drawer.mode}
          race={drawer.race}
          edition={edition}
          onClose={() => setDrawer(null)}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// BROWSE RAIL — continents → events list
// ─────────────────────────────────────────────────────────
function BrowseRail({ theme, continents, countries, events, continent, setContinent, filteredEvents, eventId, setEventId, search, setSearch }) {
  const t = theme;
  const dark = t.mode === "dark";
  return (
    <div style={{
      background: t.c.sidebarBg,
      borderRight: `1px solid ${t.c.borderStrong}`,
      display: "flex", flexDirection: "column", overflow: "hidden",
      position: "relative",
    }}>
      <TopoPattern theme={t} opacity={dark ? 0.5 : 0.25} />
      <div style={{ position: "relative", display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
        {/* Header */}
        <div style={{ padding: "14px 16px 10px", borderBottom: `1px solid ${dark ? "#1A2128" : "#2A2620"}` }}>
          <Kicker theme={t} color={dark ? "rgba(244,184,96,0.6)" : "rgba(244,184,96,0.7)"}>Atlas</Kicker>
          <div style={{
            fontFamily: t.font.display, fontSize: 18, fontWeight: 700,
            color: dark ? t.c.ink : "#F1ECE2", marginTop: 2, letterSpacing: "-0.01em",
          }}>Race Registry</div>
        </div>

        {/* Continents row */}
        <div style={{ padding: "12px 12px 8px", display: "flex", flexWrap: "wrap", gap: 4 }}>
          {continents.map(c => {
            const active = continent === c.id;
            const disabled = c.count === 0;
            return (
              <button
                key={c.id}
                onClick={() => !disabled && setContinent(c.id)}
                disabled={disabled}
                style={{
                  flex: "1 1 calc(50% - 4px)",
                  background: active ? `${t.c.summit}20` : "transparent",
                  border: `1px solid ${active ? t.c.summitBorder : (dark ? "#1A2128" : "#2A2620")}`,
                  borderRadius: 6, padding: "8px 10px",
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  cursor: disabled ? "not-allowed" : "pointer",
                  opacity: disabled ? 0.35 : 1,
                  transition: "all 0.15s",
                  textAlign: "left",
                }}
              >
                <span style={{
                  fontFamily: t.font.body, fontSize: 11, fontWeight: 600,
                  color: active ? t.c.summit : (dark ? "#C9D4D2" : "#E8E2D4"),
                  letterSpacing: "0.02em",
                }}>{c.nameEn}</span>
                <span style={{
                  fontFamily: t.font.mono, fontSize: 10,
                  color: active ? t.c.summit : (dark ? "#5C6E73" : "#9A9075"),
                }}>{c.count}</span>
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div style={{ padding: "4px 12px 12px" }}>
          <div style={{
            display: "flex", alignItems: "center", gap: 8,
            background: dark ? "#070A0D" : "#0F0D0A",
            border: `1px solid ${dark ? "#1A2128" : "#2A2620"}`,
            borderRadius: 6, padding: "6px 10px",
          }}>
            {I.search(dark ? "#5C6E73" : "#9A9075", 12)}
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="filter events…"
              style={{
                flex: 1, background: "transparent", border: "none", outline: "none",
                color: dark ? t.c.ink : "#F1ECE2",
                fontFamily: t.font.mono, fontSize: 11,
              }}
            />
          </div>
        </div>

        {/* Events list */}
        <div style={{
          padding: "0 8px 12px",
          fontFamily: t.font.mono, fontSize: 9, fontWeight: 600,
          letterSpacing: "0.18em", textTransform: "uppercase",
          color: dark ? "rgba(244,184,96,0.45)" : "rgba(244,184,96,0.55)",
          margin: "4px 8px 6px 14px",
        }}>
          Events · {filteredEvents.length}
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "0 8px 16px" }}>
          {filteredEvents.map(e => {
            const country = window.ZENX.COUNTRIES.find(c => c.id === e.countryCode);
            const active = eventId === e.id;
            return (
              <button
                key={e.id}
                onClick={() => setEventId(e.id)}
                style={{
                  width: "100%", textAlign: "left",
                  background: active ? `linear-gradient(90deg, ${t.c.summit}22 0%, transparent 100%)` : "transparent",
                  border: "none",
                  borderLeft: `2px solid ${active ? t.c.summit : "transparent"}`,
                  padding: "8px 12px",
                  display: "flex", alignItems: "center", gap: 10,
                  cursor: "pointer",
                  transition: "background 0.12s",
                  borderRadius: active ? "0 6px 6px 0" : 0,
                }}
                onMouseEnter={ev => !active && (ev.currentTarget.style.background = dark ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.04)")}
                onMouseLeave={ev => !active && (ev.currentTarget.style.background = "transparent")}
              >
                {/* Vertical "elevation marker" badge */}
                <div style={{
                  display: "flex", flexDirection: "column", alignItems: "center",
                  width: 32, flexShrink: 0,
                }}>
                  <div style={{
                    fontFamily: t.font.display,
                    fontSize: 11, fontWeight: 700,
                    color: active ? t.c.summit : (dark ? "#C9D4D2" : "#E8E2D4"),
                    letterSpacing: "0.02em",
                  }}>{country?.flag}</div>
                  <div style={{
                    fontFamily: t.font.mono, fontSize: 8,
                    color: dark ? "#5C6E73" : "#9A9075",
                    marginTop: 1, letterSpacing: "0.1em", textTransform: "uppercase",
                  }}>{e.countryCode}</div>
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{
                    fontFamily: t.font.display, fontSize: 13, fontWeight: 700,
                    color: active ? t.c.summit : (dark ? t.c.ink : "#F1ECE2"),
                    letterSpacing: "0.02em",
                  }}>
                    {e.nameShort}
                    {e.isFlagship && <span style={{ marginLeft: 6, color: t.c.summit, fontSize: 10 }}>★</span>}
                  </div>
                  <div style={{
                    fontFamily: t.font.body, fontSize: 11,
                    color: dark ? "#7A8B8E" : "#B5AB94",
                    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                  }}>{e.location}</div>
                </div>
              </button>
            );
          })}

          <button
            onClick={() => {}}
            style={{
              width: "100%", marginTop: 10,
              background: "transparent",
              border: `1px dashed ${dark ? "#2A3540" : "#5C5547"}`,
              borderRadius: 6, padding: "10px",
              color: dark ? "#7A8B8E" : "#B5AB94",
              fontFamily: t.font.mono, fontSize: 10,
              letterSpacing: "0.12em", textTransform: "uppercase",
              cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
            }}
          >
            {I.plus(dark ? "#7A8B8E" : "#B5AB94", 11)} New Event
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// EVENT DETAIL PANE
// ─────────────────────────────────────────────────────────
function EventDetailPane({ theme, event, editions, editionId, setEditionId }) {
  const t = theme;
  if (!event) return <div style={{ padding: 24, color: t.c.inkSubtle }}>Select an event</div>;

  return (
    <div style={{
      background: t.c.surface, borderRight: `1px solid ${t.c.border}`,
      display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0,
    }}>
      {/* Header */}
      <div style={{
        padding: "16px 20px 14px",
        borderBottom: `1px solid ${t.c.border}`,
        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
        flexShrink: 0,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <Kicker theme={t}>Event</Kicker>
          <div style={{
            fontFamily: t.font.display, fontSize: 22, fontWeight: 700,
            color: t.c.ink, letterSpacing: "-0.01em", lineHeight: 1.1,
          }}>{event.nameShort}</div>
          {event.isFlagship && (
            <span style={{
              background: t.c.summitBg, color: t.c.summit,
              border: `1px solid ${t.c.summitBorder}`,
              borderRadius: 3, padding: "2px 7px",
              fontFamily: t.font.mono, fontSize: 9, fontWeight: 700,
              letterSpacing: "0.16em", textTransform: "uppercase",
              whiteSpace: "nowrap",
            }}>★ Flagship</span>
          )}
        </div>
        <Btn theme={t} variant="ghost" size="sm" icon={I.edit("currentColor", 11)}>Edit</Btn>
      </div>

      <div style={{ flex: 1, overflowY: "auto" }}>
        {/* Event meta */}
        <div style={{ padding: "16px 20px" }}>
          <div style={{
            fontFamily: t.font.display, fontSize: 17, fontWeight: 600,
            color: t.c.ink, lineHeight: 1.25, marginBottom: 10, letterSpacing: "-0.01em",
          }}>{event.nameLong}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}>
            {I.pin(t.c.inkSubtle, 12)}
            <span style={{ fontSize: 12, color: t.c.inkMuted, fontFamily: t.font.body }}>
              {event.location} · {event.countryCode.toUpperCase()}
            </span>
          </div>
          {event.characterNotes && (
            <div style={{
              fontFamily: t.font.body, fontSize: 13, color: t.c.inkMuted,
              lineHeight: 1.55, marginBottom: 14,
              padding: "10px 12px",
              borderLeft: `2px solid ${t.c.summitBorder}`,
              background: t.c.surfaceInset,
              borderRadius: "0 4px 4px 0",
            }}>{event.characterNotes}</div>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
            {(event.tags || []).map(tag => (
              <span key={tag} style={{
                fontFamily: t.font.mono, fontSize: 10,
                color: t.c.inkMuted,
                background: t.c.surfaceInset,
                border: `1px solid ${t.c.border}`,
                borderRadius: 3, padding: "3px 7px",
                letterSpacing: "0.04em",
              }}>{tag}</span>
            ))}
          </div>
        </div>

        {/* Editions section */}
        <div style={{
          padding: "12px 20px 8px",
          borderTop: `1px solid ${t.c.border}`,
          display: "flex", alignItems: "center", justifyContent: "space-between",
        }}>
          <Kicker theme={t}>Editions · {editions.length}</Kicker>
          <Btn theme={t} variant="ghost" size="sm" icon={I.plus("currentColor", 11)}>New</Btn>
        </div>

        <div style={{ padding: "0 16px 20px" }}>
          {editions.length === 0 && (
            <div style={{ padding: "20px 4px", color: t.c.inkSubtle, fontSize: 12 }}>
              No editions yet.
            </div>
          )}
          {editions.map(ed => {
            const active = editionId === ed.id;
            const statusColor = window.getStatusColor(ed.status, t);
            return (
              <div
                key={ed.id}
                onClick={() => setEditionId(ed.id)}
                style={{
                  background: active ? `${t.c.summit}10` : t.c.surfaceAlt,
                  border: `1px solid ${active ? t.c.summitBorder : t.c.border}`,
                  borderRadius: 8,
                  padding: "12px 14px",
                  marginBottom: 8,
                  cursor: "pointer",
                  position: "relative",
                  transition: "all 0.15s",
                }}
              >
                {active && (
                  <div style={{
                    position: "absolute", left: -1, top: 12, bottom: 12, width: 3,
                    background: t.c.summit, borderRadius: 2,
                  }} />
                )}
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 6 }}>
                  <div style={{
                    fontFamily: t.font.display, fontSize: 15, fontWeight: 700,
                    color: t.c.ink, letterSpacing: "-0.005em",
                  }}>{ed.displayName}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <Pill theme={t} color={statusColor}>{ed.status}</Pill>
                  </div>
                </div>
                <div style={{
                  fontFamily: t.font.mono, fontSize: 11,
                  color: t.c.inkMuted, letterSpacing: "0.02em",
                  display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap",
                }}>
                  <span>{ed.eventStartDate}</span>
                  {ed.eventEndDate !== ed.eventStartDate && <span>→ {ed.eventEndDate}</span>}
                  <span style={{ color: t.c.inkFaint }}>·</span>
                  <span style={{ color: t.c.inkMuted }}>{ed.organizer}</span>
                </div>
                {active && (
                  <div style={{
                    marginTop: 10, display: "flex", gap: 6,
                    paddingTop: 10, borderTop: `1px dashed ${t.c.border}`,
                  }}>
                    <Btn theme={t} variant="ghost" size="sm" icon={I.copy("currentColor", 10)}>Clone</Btn>
                    <Btn theme={t} variant="ghost" size="sm" icon={I.edit("currentColor", 10)}>Edit</Btn>
                    <div style={{ flex: 1 }} />
                    <span style={{
                      fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle,
                      display: "flex", alignItems: "center", gap: 4,
                    }}>
                      <a href={`https://${ed.website}`} target="_blank" rel="noreferrer" style={{ color: t.c.glacier, textDecoration: "none" }}>↗ {ed.website}</a>
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// RACES PANE
// ─────────────────────────────────────────────────────────
function RacesPane({ theme, edition, races, onEdit, onAdd }) {
  const t = theme;
  if (!edition) return null;
  const sorted = [...races].sort((a,b) => b.distanceKm - a.distanceKm);

  // Compute combined stats
  const totalDist = sorted.reduce((s,r) => s+r.distanceKm, 0).toFixed(1);
  const maxElev   = Math.max(...sorted.map(r => r.elevationGain));

  return (
    <div style={{
      background: t.c.bg,
      display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0, position: "relative",
    }}>
      <TopoPattern theme={t} opacity={t.mode === "dark" ? 0.4 : 0.5} />
      <div style={{ position: "relative", display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
        {/* Header */}
        <div style={{
          padding: "16px 24px 14px",
          borderBottom: `1px solid ${t.c.border}`,
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
          flexShrink: 0,
          background: `${t.c.surface}80`,
          backdropFilter: "blur(8px)",
        }}>
          <div>
            <Kicker theme={t}>{edition.displayName} · Races</Kicker>
            <div style={{ display: "flex", alignItems: "baseline", gap: 14, marginTop: 6, flexWrap: "wrap" }}>
              <div style={{
                fontFamily: t.font.display, fontSize: 22, fontWeight: 700,
                color: t.c.ink, letterSpacing: "-0.01em", lineHeight: 1.1,
              }}>{sorted.length} race{sorted.length !== 1 ? "s" : ""}</div>
              <div style={{
                fontFamily: t.font.mono, fontSize: 12, color: t.c.inkMuted,
                letterSpacing: "0.02em", lineHeight: 1.2,
              }}>
                {totalDist} km total · ↑ up to {maxElev.toLocaleString("en-US")} m
              </div>
            </div>
          </div>
          <Btn theme={t} variant="primary" size="md" icon={I.plus("currentColor", 12)} onClick={onAdd}>Add Race</Btn>
        </div>

        {/* Race cards */}
        <div style={{ flex: 1, overflowY: "auto", padding: "16px 24px 32px" }}>
          {sorted.map(race => (
            <RaceCard key={race.id} theme={t} race={race} onEdit={() => onEdit(race)} />
          ))}

          {sorted.length === 0 && (
            <div style={{
              padding: "60px 20px", textAlign: "center",
              color: t.c.inkSubtle, fontFamily: t.font.body, fontSize: 13,
            }}>
              No races yet. Click <strong style={{ color: t.c.trail }}>+ Add Race</strong>.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// RACE CARD — elevation profile, distance/D+/cutoff, badges
// ─────────────────────────────────────────────────────────
function RaceCard({ theme, race, onEdit }) {
  const t = theme;
  const dark = t.mode === "dark";
  const diffColor = window.getDifficultyColor(race.difficultyTier, t);
  const phaseColor = window.getPhaseColor(race.dataPhase, t);

  return (
    <div style={{
      background: t.c.surface,
      border: `1px solid ${t.c.border}`,
      borderRadius: 10,
      marginBottom: 12,
      overflow: "hidden",
      position: "relative",
      boxShadow: dark
        ? "0 1px 0 rgba(255,255,255,0.02), 0 8px 24px rgba(0,0,0,0.25)"
        : "0 1px 0 rgba(0,0,0,0.04), 0 4px 16px rgba(0,0,0,0.04)",
      transition: "border-color 0.15s, transform 0.1s",
    }}
    onMouseEnter={e => (e.currentTarget.style.borderColor = t.c.borderStrong)}
    onMouseLeave={e => (e.currentTarget.style.borderColor = t.c.border)}
    >
      {/* Difficulty stripe — left edge */}
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 3, background: diffColor }} />

      <div style={{ padding: "16px 20px 16px 22px" }}>
        {/* Top row: name + tier + actions */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12, gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
              <DiffBadge tier={race.difficultyTier} theme={t} />
              <div style={{
                fontFamily: t.font.display,
                fontSize: 20, fontWeight: 700,
                color: t.c.ink, letterSpacing: "-0.01em", lineHeight: 1.1,
              }}>{race.name}</div>
            </div>
            <div style={{
              fontFamily: t.font.mono, fontSize: 11, color: t.c.inkSubtle,
              letterSpacing: "0.04em",
            }}>{race.id}</div>
          </div>
          <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
            <Pill theme={t} color={phaseColor}>{race.dataPhase.replace("_", " ")}</Pill>
            <button
              onClick={onEdit}
              style={{
                background: t.c.surfaceInset, border: `1px solid ${t.c.border}`,
                borderRadius: 5, padding: "4px 8px",
                color: t.c.inkMuted, cursor: "pointer",
                display: "flex", alignItems: "center", gap: 4,
                fontFamily: t.font.body, fontSize: 11, fontWeight: 600,
              }}
            >{I.edit("currentColor", 11)} Edit</button>
          </div>
        </div>

        {/* Stats row — 3 stats inline */}
        <div style={{
          display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1,
          background: t.c.border, borderRadius: 8, overflow: "hidden",
          border: `1px solid ${t.c.border}`, marginBottom: 10,
        }}>
          <Stat theme={t} label="Distance"  value={race.distanceKm} unit="km" />
          <Stat theme={t} label="Elev"      value={`↑${race.elevationGain.toLocaleString("en-US")}`} unit="m" color={t.c.summit} />
          <Stat theme={t} label="Cutoff"    value={race.totalCutoffHrs} unit="h" color={t.c.trail} />
        </div>

        {/* Elevation profile — full width */}
        <div style={{
          background: t.c.surfaceInset,
          borderRadius: 8,
          padding: "10px 14px 6px",
          border: `1px solid ${t.c.border}`,
        }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
            <Kicker theme={t} size={9}>Elevation profile</Kicker>
            <span style={{
              fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle,
            }}>{Math.min(...race.profile)}–{Math.max(...race.profile)} m · {race.checkpointCount} CPs</span>
          </div>
          <div style={{ width: "100%", overflow: "hidden" }}>
            <svg viewBox="0 0 400 56" preserveAspectRatio="none" style={{ display: "block", width: "100%", height: 56 }}>
              <ElevationProfileInline profile={race.profile} theme={t} stroke={diffColor} width={400} height={56} />
            </svg>
          </div>
        </div>

        {/* Bottom: pills + meta */}
        <div style={{
          marginTop: 14, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6,
        }}>
          {/* Start */}
          <span style={{
            display: "inline-flex", alignItems: "center", gap: 5,
            fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted,
            padding: "3px 8px", borderRadius: 4,
            background: t.c.surfaceInset, border: `1px solid ${t.c.border}`,
          }}>
            {I.clock(t.c.inkSubtle, 11)}
            {race.startDate} · {race.startTime}
          </span>

          {/* Terrain + Category */}
          <Pill theme={t}>{race.terrainType}</Pill>
          <Pill theme={t} outlined>{race.raceCategory}</Pill>

          {/* Qualifications */}
          {race.qualifications.map((q, i) => {
            const qColor = q.body === "utmb" ? t.c.sky : t.c.glacier;
            const stoneStr = q.body === "utmb" ? `${q.value} stones` : `${q.body.toUpperCase()} ${q.value || ""}`.trim();
            return (
              <Pill key={i} theme={t} color={qColor}>
                {q.body === "utmb" && I.stone(qColor, 9)}
                {stoneStr}
              </Pill>
            );
          })}

          <div style={{ flex: 1 }} />

          <span style={{
            fontFamily: t.font.mono, fontSize: 10,
            color: t.c.inkSubtle, letterSpacing: "0.04em",
          }}>
            {race.checkpointCount} CPs · {race.mandatoryGear} gear items
          </span>
        </div>
      </div>
    </div>
  );
}

function Stat({ theme, label, value, unit, color, mono }) {
  const t = theme;
  return (
    <div style={{
      background: t.c.surface,
      padding: "8px 12px",
    }}>
      <div style={{
        fontFamily: t.font.mono, fontSize: 9, fontWeight: 600,
        letterSpacing: "0.14em", textTransform: "uppercase",
        color: t.c.inkSubtle, whiteSpace: "nowrap",
      }}>{label}</div>
      <div style={{
        display: "flex", alignItems: "baseline", gap: 3, marginTop: 2,
        lineHeight: 1.05,
      }}>
        <span style={{
          fontFamily: t.font.display,
          fontSize: 18, fontWeight: 700,
          color: color || t.c.ink, letterSpacing: "-0.01em",
          lineHeight: 1.05,
        }}>{value}</span>
        {unit && <span style={{
          fontFamily: t.font.mono, fontSize: 11,
          color: t.c.inkMuted, fontWeight: 500,
        }}>{unit}</span>}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// RACE DRAWER (edit/add)
// ─────────────────────────────────────────────────────────
function RaceDrawer({ theme, mode, race, edition, onClose }) {
  const t = theme;
  const [form, setForm] = useStateR(() => race || {
    name: "", distanceKm: "", elevationGain: "", totalCutoffHrs: "",
    startDate: edition?.eventStartDate || "", startTime: "05:00",
    terrainType: "technical", difficultyTier: "A", raceCategory: "50K",
    isMultiDay: false, dataPhase: "announced", qualifications: [],
  });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const utmbStones = form.qualifications?.find(q => q.body === "utmb")?.value || null;

  function setQual(body, value) {
    const existing = (form.qualifications || []).filter(q => q.body !== body);
    if (value) existing.push({ body, value });
    set("qualifications", existing);
  }

  return (
    <>
      {/* Overlay */}
      <div
        onClick={onClose}
        style={{
          position: "absolute", inset: 0,
          background: t.mode === "dark" ? "rgba(7,10,13,0.7)" : "rgba(20,16,8,0.45)",
          backdropFilter: "blur(2px)",
          zIndex: 50,
          animation: "zenx-fade-in 0.2s ease both",
        }}
      />
      {/* Drawer */}
      <div style={{
        position: "absolute", top: 0, right: 0, bottom: 0,
        width: "min(620px, 70%)",
        background: t.c.surface,
        borderLeft: `1px solid ${t.c.borderStrong}`,
        boxShadow: t.mode === "dark" ? "-24px 0 60px rgba(0,0,0,0.55)" : "-24px 0 60px rgba(0,0,0,0.18)",
        zIndex: 60,
        display: "flex", flexDirection: "column",
        animation: "zenx-slide-in 0.25s cubic-bezier(0.2,0.7,0.2,1) both",
        overflow: "hidden",
      }}>
        {/* Drawer header */}
        <div style={{
          padding: "18px 24px 16px",
          borderBottom: `1px solid ${t.c.border}`,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          background: t.c.surfaceAlt,
          flexShrink: 0,
        }}>
          <div>
            <Kicker theme={t}>{mode === "new" ? "New Race" : "Edit Race"}</Kicker>
            <div style={{
              fontFamily: t.font.display, fontSize: 22, fontWeight: 700,
              color: t.c.ink, marginTop: 2, letterSpacing: "-0.01em", lineHeight: 1,
            }}>{form.name || (mode === "new" ? "Untitled race" : "—")}</div>
          </div>
          <button onClick={onClose} style={{
            background: t.c.surfaceInset, border: `1px solid ${t.c.border}`,
            borderRadius: 6, padding: 8, color: t.c.inkMuted, cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>{I.x("currentColor", 14)}</button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>
          <Kicker theme={t}>Basics</Kicker>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 8, marginBottom: 20 }}>
            <div style={{ gridColumn: "1 / -1" }}>
              <Field theme={t} label="Race name">
                <Input theme={t} value={form.name} onChange={v => set("name", v)} placeholder="100K Langbiang" />
              </Field>
            </div>
            <Field theme={t} label="Distance">
              <Input theme={t} type="number" value={form.distanceKm} onChange={v => set("distanceKm", v)} suffix="km" mono />
            </Field>
            <Field theme={t} label="Elevation gain">
              <Input theme={t} type="number" value={form.elevationGain} onChange={v => set("elevationGain", v)} suffix="m" mono />
            </Field>
            <Field theme={t} label="Cutoff">
              <Input theme={t} type="number" value={form.totalCutoffHrs} onChange={v => set("totalCutoffHrs", v)} suffix="hrs" mono />
            </Field>
            <Field theme={t} label="Category">
              <Select theme={t} value={form.raceCategory} onChange={v => set("raceCategory", v)}
                options={["5K","10K","20K","50K","100K","100M","200K+"].map(v => ({ value: v, label: v }))} />
            </Field>
          </div>

          <Kicker theme={t}>Schedule</Kicker>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 8, marginBottom: 20 }}>
            <Field theme={t} label="Start date">
              <Input theme={t} type="date" value={form.startDate} onChange={v => set("startDate", v)} mono />
            </Field>
            <Field theme={t} label="Start time">
              <Input theme={t} type="time" value={form.startTime} onChange={v => set("startTime", v)} mono />
            </Field>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{
                display: "flex", alignItems: "center", gap: 8,
                cursor: "pointer", color: t.c.inkMuted, fontFamily: t.font.body, fontSize: 12,
              }}>
                <input type="checkbox" checked={!!form.isMultiDay} onChange={e => set("isMultiDay", e.target.checked)} />
                Multi-day race (crosses midnight)
              </label>
            </div>
          </div>

          <Kicker theme={t}>Classification</Kicker>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 8, marginBottom: 20 }}>
            <Field theme={t} label="Difficulty">
              <div style={{ display: "flex", gap: 4 }}>
                {["B","A","S","SS"].map(tier => (
                  <button key={tier} onClick={() => set("difficultyTier", tier)} style={{
                    flex: 1, background: form.difficultyTier === tier ? window.getDifficultyColor(tier, t) : t.c.surfaceInset,
                    border: `1px solid ${form.difficultyTier === tier ? window.getDifficultyColor(tier, t) : t.c.border}`,
                    color: form.difficultyTier === tier ? (t.mode === "dark" ? "#0A0E12" : "#FFFFFF") : t.c.inkMuted,
                    borderRadius: 6, padding: "8px 0", cursor: "pointer",
                    fontFamily: t.font.display, fontWeight: 700, fontSize: 14, letterSpacing: "0.04em",
                  }}>{tier}</button>
                ))}
              </div>
            </Field>
            <Field theme={t} label="Terrain">
              <Select theme={t} value={form.terrainType} onChange={v => set("terrainType", v)}
                options={[{value:"technical",label:"Technical"},{value:"moderate",label:"Moderate"},{value:"runnable",label:"Runnable"}]} />
            </Field>
          </div>

          <Kicker theme={t}>Qualifications</Kicker>
          <div style={{
            marginTop: 8, marginBottom: 20,
            background: t.c.surfaceInset, border: `1px solid ${t.c.border}`,
            borderRadius: 8, padding: 14,
          }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, alignItems: "end" }}>
              <Field theme={t} label="UTMB Running Stones" hint="0 = not a qualifier">
                <Select theme={t} value={utmbStones || ""} onChange={v => setQual("utmb", v ? parseInt(v) : null)}
                  options={[{value:"",label:"—"},{value:"1",label:"1 stone"},{value:"2",label:"2 stones"},{value:"3",label:"3 stones"},{value:"4",label:"4 stones"},{value:"6",label:"6 stones"}]} />
              </Field>
              <Field theme={t} label="ITRA points">
                <Select theme={t} value={form.qualifications?.find(q=>q.body==="itra")?.value || ""}
                  onChange={v => setQual("itra", v ? parseInt(v) : null)}
                  options={[{value:"",label:"—"},{value:"1",label:"1"},{value:"2",label:"2"},{value:"3",label:"3"},{value:"4",label:"4"},{value:"5",label:"5"},{value:"6",label:"6"}]} />
              </Field>
            </div>
            {utmbStones && (
              <div style={{
                marginTop: 12, padding: "10px 12px",
                background: t.c.skyBg, border: `1px solid ${t.c.skyBorder}`,
                borderRadius: 6,
                display: "flex", alignItems: "center", gap: 8,
                fontFamily: t.font.body, fontSize: 12, color: t.c.sky,
              }}>
                {I.stone(t.c.sky, 12)}
                <span><strong>{utmbStones} Running Stones</strong> — qualifies for UTMB World Series entry</span>
              </div>
            )}
          </div>

          <Kicker theme={t}>Data phase</Kicker>
          <div style={{ display: "flex", gap: 6, marginTop: 8, marginBottom: 8 }}>
            {[
              { id: "announced",    label: "Announced",    desc: "Date + distances only" },
              { id: "race_book",    label: "Race book",    desc: "+ checkpoints + cutoffs" },
              { id: "gpx_track",    label: "GPX track",    desc: "+ track file & coords" },
              { id: "gpx_complete", label: "Complete",     desc: "Stations matched to CPs" },
            ].map(p => {
              const active = form.dataPhase === p.id;
              const color = window.getPhaseColor(p.id, t);
              return (
                <button key={p.id} onClick={() => set("dataPhase", p.id)} style={{
                  flex: 1, padding: "8px 8px",
                  background: active ? `${color}1F` : t.c.surfaceInset,
                  border: `1px solid ${active ? color : t.c.border}`,
                  borderRadius: 6, cursor: "pointer",
                  textAlign: "left",
                }}>
                  <div style={{
                    fontFamily: t.font.display, fontSize: 12, fontWeight: 700,
                    color: active ? color : t.c.ink, letterSpacing: "0.01em",
                  }}>{p.label}</div>
                  <div style={{ fontSize: 10, color: t.c.inkSubtle, marginTop: 2, fontFamily: t.font.body }}>{p.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding: "14px 24px",
          borderTop: `1px solid ${t.c.border}`,
          background: t.c.surfaceAlt,
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
          flexShrink: 0,
        }}>
          {mode === "edit" ? (
            <Btn theme={t} variant="danger" size="md" icon={I.trash("currentColor", 11)}>Delete</Btn>
          ) : <div />}
          <div style={{ display: "flex", gap: 8 }}>
            <Btn theme={t} variant="ghost" size="md" onClick={onClose}>Cancel</Btn>
            <Btn theme={t} variant="primary" size="md" onClick={onClose}>
              {mode === "new" ? "Create Race" : "Save Changes"}
            </Btn>
          </div>
        </div>
      </div>
    </>
  );
}

window.RacesTab = RacesTab;
