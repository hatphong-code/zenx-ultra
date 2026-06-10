/* Sketches for non-Races tabs */

const { useState: useStateO } = React;

// ──────────────────────────────────────────
// GEAR TAB — registry of mandatory items + affiliate products
// ──────────────────────────────────────────
function GearTab({ theme }) {
  const t = theme;
  const D = window.ZENX;
  const [filter, setFilter] = useStateO("all");

  const CATS = ["all", "safety", "hydration", "navigation", "clothing", "nutrition", "gear"];
  const filtered = filter === "all" ? D.GEAR_ITEMS : D.GEAR_ITEMS.filter(g => g.category === filter);

  return (
    <div style={{ height: "100%", overflow: "auto", padding: "20px 32px 40px", position: "relative" }}>
      <TopoPattern theme={t} opacity={t.mode === "dark" ? 0.3 : 0.4} />
      <div style={{ position: "relative" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 22 }}>
          <div>
            <Kicker theme={t}>Gear Registry</Kicker>
            <div style={{
              fontFamily: t.font.display, fontSize: 28, fontWeight: 700,
              color: t.c.ink, marginTop: 4, letterSpacing: "-0.015em", lineHeight: 1,
            }}>{D.GEAR_ITEMS.length} items <span style={{ color: t.c.inkSubtle, fontSize: 18, fontWeight: 500 }}>across the registry</span></div>
          </div>
          <Btn theme={t} variant="primary" icon={I.plus("currentColor", 12)}>New Item</Btn>
        </div>

        {/* Filters */}
        <div style={{ display: "flex", gap: 6, marginBottom: 18, flexWrap: "wrap" }}>
          {CATS.map(c => {
            const active = filter === c;
            return (
              <button key={c} onClick={() => setFilter(c)} style={{
                background: active ? t.c.summit : t.c.surfaceAlt,
                color: active ? (t.mode === "dark" ? "#0A0E12" : "#FFF") : t.c.inkMuted,
                border: `1px solid ${active ? t.c.summit : t.c.border}`,
                borderRadius: 6, padding: "6px 12px",
                fontFamily: t.font.mono, fontSize: 11, fontWeight: 600,
                letterSpacing: "0.06em", textTransform: "uppercase",
                cursor: "pointer",
              }}>
                {c} {active ? `· ${filtered.length}` : ""}
              </button>
            );
          })}
        </div>

        {/* Cards */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
          gap: 12,
        }}>
          {filtered.map(item => <GearCard key={item.itemId} theme={t} item={item} />)}
        </div>
      </div>
    </div>
  );
}

function GearCard({ theme, item }) {
  const t = theme;
  const catColor = {
    safety: t.c.trail,
    hydration: t.c.sky,
    navigation: t.c.purple,
    clothing: t.c.glacier,
    nutrition: t.c.summit,
    gear: t.c.inkMuted,
  }[item.category] || t.c.inkMuted;

  const priorityColor = item.priority === "critical" ? t.c.blood
    : item.priority === "high" ? t.c.summit : t.c.glacier;

  return (
    <div style={{
      background: t.c.surface,
      border: `1px solid ${t.c.border}`,
      borderRadius: 10, padding: "14px 16px",
      position: "relative", overflow: "hidden",
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 10, gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontFamily: t.font.display, fontSize: 15, fontWeight: 700,
            color: t.c.ink, letterSpacing: "-0.005em", lineHeight: 1.2,
          }}>{item.nameEn}</div>
          <div style={{ fontFamily: t.font.body, fontSize: 12, color: t.c.inkMuted, marginTop: 2 }}>
            {item.nameVi}
          </div>
        </div>
        <Pill theme={t} color={catColor}>{item.category}</Pill>
      </div>

      <div style={{ display: "flex", gap: 16, marginBottom: 12, padding: "8px 0", borderTop: `1px solid ${t.c.border}`, borderBottom: `1px solid ${t.c.border}` }}>
        <Stat2 theme={t} label="Weight"      value={`${item.weightG}g`} />
        <Stat2 theme={t} label="Consumable"  value={item.isConsumable ? "Yes" : "No"} />
        <Stat2 theme={t} label="Priority"    value={item.priority} color={priorityColor} />
      </div>

      <Kicker theme={t} size={9}>Products · {item.products.length}</Kicker>
      <div style={{ marginTop: 6 }}>
        {item.products.map((p, i) => (
          <div key={i} style={{
            display: "flex", alignItems: "center", gap: 8,
            padding: "6px 10px", marginBottom: 4,
            background: t.c.surfaceInset, border: `1px solid ${t.c.border}`,
            borderRadius: 6,
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span style={{ fontFamily: t.font.body, fontSize: 12, color: t.c.ink, fontWeight: 600 }}>{p.brand}</span>
              <span style={{ fontFamily: t.font.body, fontSize: 12, color: t.c.inkMuted, marginLeft: 6 }}>{p.model}</span>
            </div>
            <span style={{ fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted }}>
              {(p.priceVnd / 1000).toFixed(0)}k₫
            </span>
            {p.hasAffiliate
              ? <Pill theme={t} color={t.c.glacier}>↗ link</Pill>
              : <Pill theme={t} color={t.c.inkSubtle}>no link</Pill>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat2({ theme, label, value, color }) {
  const t = theme;
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{
        fontFamily: t.font.mono, fontSize: 9, fontWeight: 600,
        letterSpacing: "0.14em", textTransform: "uppercase",
        color: t.c.inkSubtle,
      }}>{label}</div>
      <div style={{
        fontFamily: t.font.body, fontSize: 12, fontWeight: 600,
        color: color || t.c.ink, marginTop: 2,
      }}>{value}</div>
    </div>
  );
}

// ──────────────────────────────────────────
// USERS TAB
// ──────────────────────────────────────────
function UsersTab({ theme }) {
  const t = theme;
  const D = window.ZENX;
  const [search, setSearch] = useStateO("");
  const list = D.USERS.filter(u =>
    !search || (u.email + u.displayName).toLowerCase().includes(search.toLowerCase())
  );
  const adminCount = D.USERS.filter(u => u.role === "admin").length;

  return (
    <div style={{ height: "100%", overflow: "auto", padding: "20px 32px 40px", position: "relative" }}>
      <TopoPattern theme={t} opacity={t.mode === "dark" ? 0.25 : 0.35} />
      <div style={{ position: "relative" }}>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 22, gap: 16 }}>
          <div>
            <Kicker theme={t}>People</Kicker>
            <div style={{
              fontFamily: t.font.display, fontSize: 28, fontWeight: 700,
              color: t.c.ink, marginTop: 4, letterSpacing: "-0.015em", lineHeight: 1,
            }}>{D.USERS.length} users <span style={{ color: t.c.inkSubtle, fontSize: 18, fontWeight: 500 }}>· {adminCount} admins</span></div>
          </div>
          <div style={{ width: 280 }}>
            <Input theme={t} value={search} onChange={setSearch} placeholder="Search by email or name…" prefix="🔎" />
          </div>
        </div>

        <div style={{
          background: t.c.surface, border: `1px solid ${t.c.border}`,
          borderRadius: 10, overflow: "hidden",
        }}>
          <div style={{
            display: "grid",
            gridTemplateColumns: "1fr 110px 110px 90px 90px 130px",
            padding: "10px 18px",
            background: t.c.surfaceAlt,
            borderBottom: `1px solid ${t.c.border}`,
            fontFamily: t.font.mono, fontSize: 9, fontWeight: 600,
            letterSpacing: "0.16em", textTransform: "uppercase",
            color: t.c.inkSubtle, gap: 12,
          }}>
            <span>User</span><span>Role</span><span>Joined</span>
            <span style={{ textAlign: "right" }}>Races</span>
            <span style={{ textAlign: "right" }}>Last seen</span>
            <span style={{ textAlign: "right" }}>Action</span>
          </div>
          {list.map(u => (
            <div key={u.id} style={{
              display: "grid",
              gridTemplateColumns: "1fr 110px 110px 90px 90px 130px",
              padding: "12px 18px", gap: 12,
              borderBottom: `1px solid ${t.c.border}`,
              alignItems: "center",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                <div style={{
                  width: 34, height: 34, borderRadius: 8,
                  background: `linear-gradient(135deg, ${t.c.summit}40, ${t.c.trail}40)`,
                  border: `1px solid ${t.c.border}`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontFamily: t.font.display, fontSize: 13, fontWeight: 700,
                  color: t.c.ink, flexShrink: 0,
                }}>{u.displayName.split(" ").map(p => p[0]).slice(0,2).join("")}</div>
                <div style={{ minWidth: 0 }}>
                  <div style={{
                    fontFamily: t.font.body, fontSize: 13, fontWeight: 600,
                    color: t.c.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                  }}>{u.displayName}</div>
                  <div style={{
                    fontFamily: t.font.mono, fontSize: 11, color: t.c.inkSubtle,
                    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                  }}>{u.email}</div>
                </div>
              </div>
              <div>
                {u.role === "admin"
                  ? <Pill theme={t} color={t.c.trail}>Admin</Pill>
                  : <Pill theme={t} color={t.c.inkMuted}>User</Pill>}
              </div>
              <div style={{ fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted }}>
                {u.joined}
              </div>
              <div style={{ textAlign: "right", fontFamily: t.font.mono, fontSize: 12, color: t.c.ink, fontWeight: 600 }}>
                {u.races}
              </div>
              <div style={{ textAlign: "right", fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted }}>
                {u.lastSeen}
              </div>
              <div style={{ textAlign: "right" }}>
                <Btn theme={t} variant={u.role === "admin" ? "danger" : "ghost"} size="sm">
                  {u.role === "admin" ? "Demote" : "Make Admin"}
                </Btn>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────
// IMPORT TAB — AI-powered ingestion (3 modes)
// ──────────────────────────────────────────
function ImportTab({ theme }) {
  const t = theme;
  const D = window.ZENX;
  const [mode, setMode] = useStateO(1);

  const MODES = [
    { id: 1, kicker: "Mode 01", name: "Race Import",        desc: "Posters, race sheets → event + edition + races",
      icon: I.flag, color: t.c.summit },
    { id: 2, kicker: "Mode 02", name: "Checkpoint Table",   desc: "Cut-off table images → checkpoints with cutoffs",
      icon: I.clock, color: t.c.trail },
    { id: 3, kicker: "Mode 03", name: "GPX Track / Stations",desc: "Track file → distance & D+ · Stations → CP coords",
      icon: I.mountain, color: t.c.glacier },
  ];

  return (
    <div style={{ height: "100%", overflow: "auto", padding: "20px 32px 40px", position: "relative" }}>
      <TopoPattern theme={t} opacity={t.mode === "dark" ? 0.3 : 0.4} />
      <div style={{ position: "relative", maxWidth: 1100 }}>
        <div style={{ marginBottom: 22 }}>
          <Kicker theme={t}>AI Ingestion</Kicker>
          <div style={{
            fontFamily: t.font.display, fontSize: 28, fontWeight: 700,
            color: t.c.ink, marginTop: 4, letterSpacing: "-0.015em", lineHeight: 1.05,
          }}>Drop a poster. Get a race.</div>
          <div style={{ fontFamily: t.font.body, fontSize: 14, color: t.c.inkMuted, marginTop: 6, maxWidth: 640 }}>
            Claude vision extracts structured race data from posters, cut-off tables, and GPX files — review then commit.
          </div>
        </div>

        {/* Mode selector cards */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 20 }}>
          {MODES.map(m => {
            const active = mode === m.id;
            return (
              <button key={m.id} onClick={() => setMode(m.id)} style={{
                background: active ? t.c.surface : t.c.surfaceAlt,
                border: `1px solid ${active ? m.color : t.c.border}`,
                borderRadius: 10, padding: "14px 16px",
                textAlign: "left", cursor: "pointer",
                position: "relative",
                boxShadow: active ? `0 0 0 3px ${m.color}25` : "none",
                transition: "all 0.15s",
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: 6,
                    background: `${m.color}1F`, border: `1px solid ${m.color}55`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>{m.icon(m.color, 16)}</div>
                  <Kicker theme={t} color={m.color}>{m.kicker}</Kicker>
                </div>
                <div style={{ fontFamily: t.font.display, fontSize: 15, fontWeight: 700, color: t.c.ink, letterSpacing: "-0.005em" }}>{m.name}</div>
                <div style={{ fontFamily: t.font.body, fontSize: 12, color: t.c.inkMuted, marginTop: 4, lineHeight: 1.5 }}>{m.desc}</div>
              </button>
            );
          })}
        </div>

        {/* Workbench */}
        <div style={{
          background: t.c.surface, border: `1px solid ${t.c.border}`,
          borderRadius: 12, overflow: "hidden",
          display: "grid", gridTemplateColumns: "1fr 1fr",
        }}>
          {/* Dropzone */}
          <div style={{
            padding: 24, borderRight: `1px solid ${t.c.border}`,
            display: "flex", flexDirection: "column", gap: 12,
          }}>
            <Kicker theme={t}>Input</Kicker>
            <div style={{
              border: `2px dashed ${t.c.borderStrong}`,
              borderRadius: 10,
              padding: "40px 20px", textAlign: "center",
              background: t.c.surfaceInset,
              transition: "border-color 0.15s",
            }}>
              <div style={{
                width: 48, height: 48, borderRadius: 12, margin: "0 auto 12px",
                background: t.c.surface, border: `1px solid ${t.c.border}`,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>{I.upload(t.c.summit, 22)}</div>
              <div style={{ fontFamily: t.font.display, fontSize: 15, fontWeight: 700, color: t.c.ink }}>
                Drop a {mode === 3 ? ".gpx" : "race"} file
              </div>
              <div style={{ fontFamily: t.font.body, fontSize: 12, color: t.c.inkMuted, marginTop: 4 }}>
                {mode === 3 ? "Track or stations format · max 10 MB" : "PNG, JPG, WebP · max 5 images"}
              </div>
              <div style={{ marginTop: 14 }}>
                <Btn theme={t} variant="filled" size="sm">or browse files</Btn>
              </div>
            </div>
            <Field theme={t} label={mode === 1 ? "Or paste race announcement" : "Notes"}>
              <textarea
                placeholder={mode === 1 ? "Distances, dates, location, organizer…" : "Optional notes for review"}
                style={{
                  width: "100%", minHeight: 100, resize: "vertical",
                  background: t.c.surfaceInset, border: `1px solid ${t.c.border}`,
                  borderRadius: 6, padding: "10px 12px",
                  color: t.c.ink, fontFamily: t.font.body, fontSize: 13,
                  outline: "none", boxSizing: "border-box",
                }}
              />
            </Field>
            <Btn theme={t} variant="primary" size="lg" icon={I.spark("currentColor", 13)}>
              Extract with Claude
            </Btn>
          </div>

          {/* Preview */}
          <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12 }}>
            <Kicker theme={t}>Recent imports</Kicker>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {D.RECENT_IMPORTS.map(imp => {
                const c = imp.status === "review" ? t.c.summit
                       : imp.status === "success" ? t.c.glacier : t.c.blood;
                const kindIcon = imp.kind === "race" ? I.flag : imp.kind === "checkpoint" ? I.clock : I.mountain;
                return (
                  <div key={imp.id} style={{
                    display: "flex", alignItems: "center", gap: 12,
                    padding: "10px 12px",
                    background: t.c.surfaceInset, border: `1px solid ${t.c.border}`,
                    borderLeft: `3px solid ${c}`,
                    borderRadius: 6,
                  }}>
                    <div style={{
                      width: 28, height: 28, borderRadius: 6,
                      background: `${c}1A`,
                      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                    }}>{kindIcon(c, 13)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontFamily: t.font.body, fontSize: 12, fontWeight: 600,
                        color: t.c.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                      }}>{imp.label}</div>
                      <div style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle, marginTop: 1 }}>
                        {imp.ago} · {imp.items} items
                      </div>
                    </div>
                    <Pill theme={t} color={c}>{imp.status}</Pill>
                  </div>
                );
              })}
            </div>

            <div style={{
              marginTop: 8, padding: "12px 14px",
              background: t.c.skyBg, border: `1px solid ${t.c.skyBorder}`,
              borderRadius: 8,
              fontFamily: t.font.body, fontSize: 12, color: t.c.sky, lineHeight: 1.5,
            }}>
              <strong style={{ color: t.c.ink }}>💡 Tip.</strong> For best results, include the full event poster
              plus a clear shot of the distances/dates table. Claude handles Vietnamese and English.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────
// SEED TAB — Database seeding + migrations
// ──────────────────────────────────────────
function SeedTab({ theme }) {
  const t = theme;
  const D = window.ZENX;
  const [running, setRunning] = useStateO(null);
  const [log, setLog] = useStateO([]);

  function runSeed() {
    if (running) return;
    setRunning("seed"); setLog([]);
    const lines = [
      "→ Connecting Firestore (zenx-prod)",
      "→ Reading current snapshot",
      "✓ continents/asia ............ merged",
      "✓ continents/europe .......... merged",
      "✓ countries/vn ............... merged",
      "✓ countries/fr ............... merged",
      "✓ raceEvents/vhu ............. written",
      "✓ raceEvents/vhu/editions/vhu_2027 ... written",
      "✓ raceEvents/vhu/.../races/vhu_2027_100k ... written",
      "✓ raceEvents/vmm ............. merged",
      "✓ 71 races written across 24 editions",
      "✓ Seed complete in 4.2s",
    ];
    let i = 0;
    const intv = setInterval(() => {
      setLog(prev => [...prev, lines[i]]);
      i++;
      if (i >= lines.length) { clearInterval(intv); setRunning(null); }
    }, 200);
  }

  return (
    <div style={{ height: "100%", overflow: "auto", padding: "20px 32px 40px", position: "relative" }}>
      <TopoPattern theme={t} opacity={t.mode === "dark" ? 0.3 : 0.4} />
      <div style={{ position: "relative", maxWidth: 1100 }}>
        <div style={{ marginBottom: 22 }}>
          <Kicker theme={t}>Operations</Kicker>
          <div style={{
            fontFamily: t.font.display, fontSize: 28, fontWeight: 700,
            color: t.c.ink, marginTop: 4, letterSpacing: "-0.015em", lineHeight: 1,
          }}>Seed &amp; Migrations</div>
        </div>

        {/* Seed summary tiles */}
        <div style={{
          display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 8,
          marginBottom: 20,
        }}>
          {[
            ["Continents", D.SEED_SUMMARY.continents, t.c.summit],
            ["Countries",  D.SEED_SUMMARY.countries,  t.c.glacier],
            ["Series",     D.SEED_SUMMARY.series,     t.c.purple],
            ["Events",     D.SEED_SUMMARY.events,     t.c.sky],
            ["Editions",   D.SEED_SUMMARY.editions,   t.c.trail],
            ["Races",      D.SEED_SUMMARY.races,      t.c.summit],
          ].map(([l,v,c]) => (
            <div key={l} style={{
              background: t.c.surface, border: `1px solid ${t.c.border}`,
              borderTop: `3px solid ${c}`,
              borderRadius: 8, padding: "14px 16px",
            }}>
              <Kicker theme={t} size={9}>{l}</Kicker>
              <div style={{
                fontFamily: t.font.display, fontSize: 28, fontWeight: 700,
                color: t.c.ink, marginTop: 4, letterSpacing: "-0.01em", lineHeight: 1,
              }}>{v}</div>
            </div>
          ))}
        </div>

        {/* Cards row */}
        <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 16 }}>
          {/* Seed runner */}
          <div style={{
            background: t.c.surface, border: `1px solid ${t.c.border}`,
            borderRadius: 12, padding: 20,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <div style={{
                width: 36, height: 36, borderRadius: 8,
                background: t.c.glacierBg, border: `1px solid ${t.c.glacierBorder}`,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>{I.database(t.c.glacier, 18)}</div>
              <div>
                <div style={{ fontFamily: t.font.display, fontSize: 16, fontWeight: 700, color: t.c.ink, letterSpacing: "-0.005em" }}>
                  Seed v3 · Schema v3.0
                </div>
                <div style={{ fontFamily: t.font.body, fontSize: 12, color: t.c.inkMuted, marginTop: 1 }}>
                  Writes the canonical registry. Safe to re-run — uses setDoc merge.
                </div>
              </div>
            </div>

            <div style={{
              background: t.c.summitBg, border: `1px solid ${t.c.summitBorder}`,
              borderRadius: 6, padding: "8px 12px", marginBottom: 12,
              fontFamily: t.font.body, fontSize: 12, color: t.c.summit, lineHeight: 1.5,
            }}>
              <strong style={{ color: t.c.ink }}>⚠ Heads up.</strong> Existing docs with same IDs will be merged. Run a dry-run first if uncertain.
            </div>

            <div style={{ display: "flex", gap: 8, marginBottom: log.length > 0 ? 14 : 0 }}>
              <Btn theme={t} variant="primary" size="md" disabled={!!running} onClick={runSeed} icon={I.database("currentColor", 13)}>
                {running === "seed" ? "Running…" : "Run Seed v3"}
              </Btn>
              <Btn theme={t} variant="ghost" size="md">Dry Run</Btn>
              <Btn theme={t} variant="ghost" size="md">Download backup</Btn>
            </div>

            {log.length > 0 && (
              <div style={{
                background: t.c.surfaceInset, border: `1px solid ${t.c.border}`,
                borderRadius: 8, padding: "12px 14px",
                fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted,
                lineHeight: 1.7, maxHeight: 220, overflowY: "auto",
              }}>
                {log.map((l, i) => {
                  const isOk = l.startsWith("✓");
                  const isErr = l.startsWith("✗");
                  return (
                    <div key={i} style={{
                      color: isOk ? t.c.glacier : isErr ? t.c.blood : t.c.inkMuted,
                    }}>{l}</div>
                  );
                })}
                {running && (
                  <div style={{ color: t.c.summit, marginTop: 2 }}>
                    <span style={{ display: "inline-block", animation: "zenx-pulse 1s ease-out infinite" }}>▌</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Migrations */}
          <div style={{
            background: t.c.surface, border: `1px solid ${t.c.border}`,
            borderRadius: 12, padding: 20,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <div style={{
                width: 36, height: 36, borderRadius: 8,
                background: t.c.trailBg, border: `1px solid ${t.c.trailBorder}`,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>{I.arrowUp(t.c.trail, 16)}</div>
              <div>
                <div style={{ fontFamily: t.font.display, fontSize: 16, fontWeight: 700, color: t.c.ink, letterSpacing: "-0.005em" }}>
                  Schema Migration
                </div>
                <div style={{ fontFamily: t.font.body, fontSize: 12, color: t.c.inkMuted, marginTop: 1 }}>
                  D3-F0a → D3-S1
                </div>
              </div>
            </div>

            <div style={{ fontFamily: t.font.body, fontSize: 12, color: t.c.inkMuted, lineHeight: 1.55, marginBottom: 14 }}>
              Updates user race docs from <span style={{ fontFamily: t.font.mono, color: t.c.summit }}>distanceKey</span> to
              <span style={{ fontFamily: t.font.mono, color: t.c.glacier }}> eventId / editionId / raceId</span>.
            </div>

            <div style={{
              padding: 10, borderRadius: 6, background: t.c.surfaceInset, border: `1px solid ${t.c.border}`,
              marginBottom: 14,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle, letterSpacing: "0.1em", textTransform: "uppercase" }}>Last dry run</span>
                <span style={{ fontFamily: t.font.mono, fontSize: 10, color: t.c.inkSubtle }}>2h ago</span>
              </div>
              <div style={{ fontFamily: t.font.mono, fontSize: 12, color: t.c.ink }}>
                <span style={{ color: t.c.glacier }}>1,284</span> migratable · <span style={{ color: t.c.summit }}>17</span> need review · <span style={{ color: t.c.inkSubtle }}>62</span> already done
              </div>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <Btn theme={t} variant="ghost" size="md">Dry Run</Btn>
              <Btn theme={t} variant="summit" size="md">Run Migration</Btn>
            </div>
          </div>
        </div>

        {/* Health footer */}
        <div style={{
          marginTop: 16,
          background: t.c.surface, border: `1px solid ${t.c.border}`,
          borderRadius: 10, padding: "12px 18px",
          display: "flex", alignItems: "center", gap: 24,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <StatusDot color={t.c.glacier} pulse />
            <span style={{ fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted, letterSpacing: "0.06em" }}>
              <span style={{ color: t.c.ink, fontWeight: 600 }}>Firestore</span> · zenx-prod · {D.GLOBAL_STATS.lastSync}
            </span>
          </div>
          <div style={{ width: 1, height: 16, background: t.c.border }} />
          <span style={{ fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted }}>
            Region: <span style={{ color: t.c.ink }}>asia-southeast1</span>
          </span>
          <div style={{ width: 1, height: 16, background: t.c.border }} />
          <span style={{ fontFamily: t.font.mono, fontSize: 11, color: t.c.inkMuted }}>
            Functions: <span style={{ color: t.c.glacier }}>healthy</span>
          </span>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { GearTab, UsersTab, ImportTab, SeedTab });
