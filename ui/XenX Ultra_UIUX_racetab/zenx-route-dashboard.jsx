/* ZenX Ultra — "ROUTE" dashboard (Concept C)
   Same content as the card-stack Dashboard, new visual language: topographic
   backplate + a continuous route spine of checkpoint stages, altimeter hero.
   Reuses Z/za/band/ZI/ZBadge/ZLoadChart/ZElevation/ZLifeRing + zenx-route-ui. */

const { useState: useRS } = React;

const RTWEAKS = /*EDITMODE-BEGIN*/{
  "topo": true,
  "spine": true,
  "density": "full"
}/*EDITMODE-END*/;

function RouteApp() {
  const [lang, setLang] = useRS("vi");
  const [tab, setTab] = useRS("home");
  const [tw, setTweak] = useTweaks(RTWEAKS);
  const t = RL[lang];
  const minimal = tw.density === "minimal";

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", background: Z.BG, color: Z.T1, fontFamily: Z.mono, position: "relative", overflow: "hidden" }}>
      <RHeader t={t} lang={lang} setLang={setLang} minimal={minimal} />
      <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", paddingBottom: 74, WebkitOverflowScrolling: "touch", position: "relative" }}>
        <TopoBg show={tw.spine === false ? false : tw.topo !== false} />
        <div style={{ position: "relative", padding: "18px 16px 0" }}>
          <Trailhead t={t} lang={lang} />
          <RouteBody t={t} lang={lang} minimal={minimal} spine={tw.spine !== false} />
        </div>
      </div>
      <RNav t={t} tab={tab} setTab={setTab} />

      <TweaksPanel title="Tweaks">
        <TweakSection label="Hình ảnh / Visual" />
        <TweakRadio label="Mật độ"
          value={minimal ? "minimal" : "full"}
          options={[{ value: "minimal", label: "Tối giản" }, { value: "full", label: "Đầy đủ" }]}
          onChange={(v) => setTweak("density", v)} />
        <TweakToggle label="Đường route (spine)" value={tw.spine !== false} onChange={(v) => setTweak("spine", v)} />
        <TweakToggle label="Họa tiết địa hình (topo)" value={tw.topo !== false} onChange={(v) => setTweak("topo", v)} />
        <p style={{ margin: "2px 0 0", fontSize: 10.5, lineHeight: 1.45, color: "rgba(41,38,27,.55)" }}>
          {minimal ? "Tối giản — chỉ tiêu điểm, cuộc đua & AI Coach." : "Đầy đủ — toàn bộ trạm: engine, tải, đua, trang bị, môi trường, coach, hành động."}
        </p>
      </TweaksPanel>
    </div>
  );
}

// ── Top bar ─────────────────────────────────────────────────────────────────
function RHeader({ t, lang, setLang }) {
  return (
    <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "52px 16px 11px", borderBottom: `1px solid ${Z.BORDER}`, background: za(Z.BG, 0.96), backdropFilter: "blur(10px)", flexShrink: 0, position: "relative", zIndex: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
        <svg width="25" height="25" viewBox="0 0 28 28" fill="none">
          <rect width="28" height="28" rx="3" fill={za(Z.GREEN, 0.08)} stroke={Z.GREEN} strokeWidth="1" />
          <path d="M7 8h14L7 20h14" stroke={Z.GREEN} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div style={{ lineHeight: 1 }}>
          <span style={{ fontSize: 14, fontWeight: 500, letterSpacing: "0.14em", color: Z.T1 }}>ZENX</span>
          <span style={{ display: "block", fontSize: 10, letterSpacing: "0.18em", color: Z.DIM, marginTop: 2 }}>ULTRA</span>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
        <button onClick={() => setLang(lang === "vi" ? "en" : "vi")} style={{ background: "none", border: `1px solid ${Z.BORDER}`, borderRadius: 6, color: Z.MUTED, fontSize: 10, fontFamily: Z.mono, letterSpacing: "0.1em", padding: "5px 8px", cursor: "pointer", minHeight: 30 }}>
          {lang === "vi" ? "VI" : "EN"}
        </button>
        <div style={{ width: 28, height: 28, borderRadius: "50%", border: `1px solid ${za(Z.GREEN, 0.25)}`, background: `linear-gradient(135deg, ${za(Z.GREEN, 0.3)}, ${za(Z.PURPLE, 0.3)})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: Z.T1 }}>P</div>
      </div>
    </header>
  );
}

// ── Trailhead (context) ──────────────────────────────────────────────────────
function Trailhead({ t, lang }) {
  const h = new Date().getHours();
  const hi = h < 12 ? t.morning : h < 18 ? t.afternoon : t.evening;
  const dateStr = new Date().toLocaleDateString(lang === "vi" ? "vi-VN" : "en-GB", { weekday: "short", day: "2-digit", month: "short" }).toUpperCase();
  return (
    <div style={{ marginBottom: 22 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: Z.mono, fontSize: 9.5, letterSpacing: "0.16em", color: Z.DIM }}>
        <span style={{ color: Z.MUTED }}>{t.today}</span>
        <span>·</span><span>{dateStr}</span>
        <span>·</span><span>{t.week}</span>
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: 9 }}>
        <div>
          <div style={{ fontSize: 12, color: Z.MUTED, letterSpacing: "0.06em" }}>{hi}</div>
          <h1 style={{ fontFamily: Z.serif, fontSize: 32, fontWeight: 400, color: Z.T1, margin: "3px 0 0", lineHeight: 1 }}>{RDATA.name}</h1>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: Z.GREEN, boxShadow: `0 0 7px ${Z.GREEN}` }} />
          <span style={{ fontSize: 9.5, color: Z.DIM, letterSpacing: "0.06em" }}>{t.sync}</span>
        </div>
      </div>
    </div>
  );
}

// ── Route body — ordered checkpoint stages ───────────────────────────────────
function RouteBody({ t, lang, minimal, spine }) {
  const rb = band(RDATA.readiness);
  const all = [
    { id: "focus",  accent: rb.c,     meta: t.readiness, pinned: true,  render: () => <FocusStage t={t} lang={lang} /> },
    { id: "engine", accent: Z.INDIGO, meta: t.engineWhy, render: () => <EngineStage t={t} /> },
    { id: "load",   accent: Z.GREEN,  meta: t.loadWhy,   render: () => <LoadStage t={t} /> },
    { id: "race",   accent: Z.RED,    meta: t.raceWhy,   render: () => <RaceStage t={t} compact={minimal} /> },
    { id: "gear",   accent: Z.AMBER,  meta: t.gearWhy,   render: () => <GearStage t={t} /> },
    { id: "cond",   accent: Z.INDIGO, meta: t.condWhy,   render: () => <CondStage t={t} /> },
    { id: "coach",  accent: Z.PURPLE, meta: t.coachWhy,  pinned: true,  render: () => <CoachStage t={t} /> },
    { id: "actions",accent: Z.MUTED,  meta: t.actionsWhy,render: () => <ActionsStage t={t} /> },
  ];
  const labelMap = { focus: t.focus, engine: t.engine, load: t.loadTitle, race: t.raceIntel, gear: t.gear, cond: t.conditions, coach: t.coach, actions: t.actions };
  const visible = minimal ? all.filter(s => ["focus", "race", "coach"].includes(s.id)) : all;

  // spine OFF → render stages as plain editorial sections (no rail)
  if (!spine) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
        {visible.map((s, i) => (
          <section key={s.id}>
            <FlatHead index={pad(i + 1)} accent={s.accent} label={labelMap[s.id]} meta={s.meta} pinned={s.pinned} />
            {s.render()}
          </section>
        ))}
        <p style={{ textAlign: "center", fontSize: 9.5, color: Z.DIM, letterSpacing: "0.14em", padding: "6px 0 10px" }}>{t.finish}</p>
      </div>
    );
  }

  return (
    <Route>
      {visible.map((s, i) => (
        <Leg key={s.id} index={pad(i + 1)} accent={s.accent} label={labelMap[s.id]} meta={s.meta}
          pinned={s.pinned} first={i === 0} last={false}>
          {s.render()}
        </Leg>
      ))}
      <RouteEnd>
        <p style={{ fontSize: 9.5, color: Z.DIM, letterSpacing: "0.14em", paddingBottom: 10 }}>{t.finish}</p>
      </RouteEnd>
    </Route>
  );
}
function pad(n) { return String(n).padStart(2, "0"); }
function FlatHead({ index, accent, label, meta, pinned }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 13 }}>
      <span style={{ fontFamily: Z.mono, fontSize: 10, color: accent, letterSpacing: "0.1em" }}>{index}</span>
      <span style={{ fontFamily: Z.mono, fontSize: 11, color: Z.LABEL, letterSpacing: "0.18em", textTransform: "uppercase" }}>{label}</span>
      <span style={{ flex: 1, height: 1, background: Z.BORDER, minWidth: 8 }} />
      {meta && <span style={{ fontFamily: Z.mono, fontSize: 9, color: Z.DIM, letterSpacing: "0.06em" }}>{meta}</span>}
    </div>
  );
}

// ── 01 · FOCUS (altimeter hero) ──────────────────────────────────────────────
function FocusStage({ t, lang }) {
  const rb = band(RDATA.readiness);
  return (
    <div>
      <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
        <AltimeterDial value={RDATA.readiness} size={150} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 10.5, color: Z.MUTED, letterSpacing: "0.06em", marginBottom: 6 }}>{t.readiness}</div>
          <h2 style={{ fontFamily: Z.serif, fontSize: 22, fontWeight: 400, color: Z.T1, margin: 0, lineHeight: 1.12, textWrap: "balance" }}>{t.directive}</h2>
        </div>
      </div>
      <p style={{ fontSize: 12, color: Z.T2, lineHeight: 1.55, margin: "14px 0 0" }}>{t.reason}</p>
      {/* signal strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", marginTop: 16, paddingTop: 15, borderTop: `1px solid ${Z.BORDER}` }}>
        {RDATA.signals.map((v, i) => (
          <div key={v.key} style={{ display: "flex", flexDirection: "column", gap: 4, paddingLeft: i ? 11 : 0, borderLeft: i ? `1px solid ${Z.BORDER}` : "none" }}>
            <span style={{ color: Z.DIM, display: "flex" }}>{v.icon(13)}</span>
            <div style={{ display: "flex", alignItems: "baseline", gap: 1 }}>
              <span style={{ fontSize: 18, color: v.col, fontWeight: 500 }}>{v.val}</span>
              {v.unit && <span style={{ fontSize: 9, color: Z.DIM }}>{v.unit}</span>}
            </div>
            <span style={{ fontSize: 9, color: Z.MUTED, letterSpacing: "0.02em", lineHeight: 1.25 }}>{t[v.key]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── 02 · ENGINE ──────────────────────────────────────────────────────────────
function EngineStage({ t }) {
  return (
    <div>{RDATA.scores.map((s, i) => <EngineRow key={s.key} t={t} s={s} first={i === 0} />)}</div>
  );
}

// ── 03 · LOAD ────────────────────────────────────────────────────────────────
function LoadStage({ t }) {
  return (
    <div>
      <div style={{ display: "flex", gap: 14, marginBottom: 12 }}>
        <RLegend color={Z.GREEN} label={t.loadBars} bar />
        <RLegend color={Z.INDIGO} label={t.loadLine} />
      </div>
      <ZLoadChart weeks={RDATA.weeks} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 14, paddingTop: 14, borderTop: `1px solid ${Z.BORDER}` }}>
        <RStat val={RDATA.weekKm} unit="km" label={t.kmThis} />
        <RStat val={RDATA.weekVert.toLocaleString()} unit="m+" label={t.vertThis} divider />
        <RStat val={RDATA.acwr.toFixed(2)} unit="" label={t.acwr} color={RDATA.acwr > 1.3 ? Z.AMBER : Z.GREEN} divider />
      </div>
      <p style={{ fontSize: 11, color: Z.MUTED, lineHeight: 1.5, margin: "13px 0 0" }}>{t.blockNote}</p>
    </div>
  );
}

// ── 04 · RACE ────────────────────────────────────────────────────────────────
function RaceStage({ t, compact }) {
  const r = RDATA.race;
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: compact ? 4 : 14 }}>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ fontFamily: Z.serif, fontSize: 18, fontWeight: 400, color: Z.T1, margin: 0, lineHeight: 1.12 }}>{r.name}</h3>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 7, flexWrap: "wrap" }}>
            <ZBadge color={Z.GREEN}>{r.tag}</ZBadge>
            <span style={{ fontSize: 11, color: Z.MUTED }}>{r.dist} km · {r.climb} D+</span>
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 3, justifyContent: "flex-end" }}>
            <span style={{ fontFamily: Z.mono, fontSize: 28, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>{r.days}</span>
            <span style={{ fontSize: 11, color: Z.MUTED }}>{t.daysLeft}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 5, justifyContent: "flex-end", marginTop: 7 }}>
            <span style={{ fontSize: 15, fontWeight: 500, color: Z.RED, fontFamily: Z.mono }}>RSI {r.rsi}</span>
            <ZBadge color={Z.RED}>{t.severe}</ZBadge>
          </div>
        </div>
      </div>
      {!compact && (
        <>
          <ZElevation profile={r.profile} cps={r.cps} riskFromKm={r.riskFromKm} />
          <div style={{ display: "flex", alignItems: "flex-start", gap: 8, background: za(Z.RED, 0.07), border: `1px solid ${za(Z.RED, 0.2)}`, borderRadius: 8, padding: "10px 12px", marginTop: 13 }}>
            <span style={{ color: Z.RED, flexShrink: 0, fontSize: 13, lineHeight: 1.3 }}>⚠</span>
            <p style={{ fontSize: 11.5, color: Z.T2, lineHeight: 1.45, margin: 0 }}>{t.execRisk}</p>
          </div>
        </>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 15, paddingTop: 14, borderTop: `1px solid ${Z.BORDER}` }}>
        <RStat label={t.finishProb} val={r.finishProb} unit="%" color={Z.GREEN} small />
        <RStat label={t.cutBuffer} val={r.cutBuffer} color={Z.AMBER} divider small />
        <RStat label={t.paceReq} val={r.paceReq} unit="/km" color={Z.T1} divider small />
      </div>
    </div>
  );
}

// ── 05 · GEAR ────────────────────────────────────────────────────────────────
function GearStage({ t }) {
  return (
    <div>
      {RDATA.gear.map((g, i) => (
        <div key={g.name} style={{ display: "flex", alignItems: "center", gap: 13, padding: "13px 0", borderTop: i ? `1px solid ${Z.BORDER}` : "none" }}>
          <ZLifeRing value={g.pct} color={g.color} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12.5, color: Z.T1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.name}</div>
            <div style={{ fontSize: 10.5, color: Z.MUTED, marginTop: 4 }}>{g.meta}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
            <ZBadge color={g.color}>{t[g.statusKey]}</ZBadge>
            <ZBadge color={g.ready ? Z.GREEN : Z.AMBER} style={{ fontSize: 8.5 }}>{g.ready ? t.raceReady : t.notReady}</ZBadge>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── 06 · CONDITIONS ──────────────────────────────────────────────────────────
function CondStage({ t }) {
  const w = RDATA.weather;
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 5 }}>
          <span style={{ fontFamily: Z.mono, fontSize: 30, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>{w.temp}°</span>
          <span style={{ fontSize: 11, color: Z.MUTED }}>{t.feels} {w.feels}°</span>
        </div>
        <span style={{ fontSize: 10.5, color: Z.MUTED, textAlign: "right", maxWidth: 150 }}>{w.cond}</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 14, paddingTop: 14, borderTop: `1px solid ${Z.BORDER}` }}>
        <CondStat icon={ZI.drop} val={`${w.humidity}%`} label={t.humidity} color={Z.INDIGO} />
        <CondStat icon={ZI.wind} val={`${w.wind} km/h`} label={t.windL} divider />
        <CondStat icon={ZI.therm} val={t.moderate} label={t.thermal} color={Z.AMBER} divider small />
      </div>
    </div>
  );
}
function CondStat({ icon, val, label, color, divider, small }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingLeft: divider ? 14 : 0, borderLeft: divider ? `1px solid ${Z.BORDER_MUTED}` : "none" }}>
      <span style={{ color: color || Z.MUTED, display: "flex" }}>{icon(14)}</span>
      <span style={{ fontSize: small ? 12 : 15, color: small ? color : Z.T1, fontWeight: 500, fontFamily: Z.mono }}>{val}</span>
      <span style={{ fontSize: 9.5, color: Z.MUTED, letterSpacing: "0.04em" }}>{label}</span>
    </div>
  );
}

// ── 07 · COACH ───────────────────────────────────────────────────────────────
function CoachStage({ t }) {
  return (
    <div style={{ display: "flex", gap: 13 }}>
      <span style={{ width: 30, height: 30, borderRadius: 8, background: za(Z.PURPLE, 0.14), border: `1px solid ${za(Z.PURPLE, 0.28)}`, color: Z.PURPLE, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{ZI.brain(16)}</span>
      <div style={{ flex: 1, minWidth: 0, borderLeft: `2px solid ${za(Z.PURPLE, 0.4)}`, paddingLeft: 13 }}>
        <p style={{ fontSize: 12.5, color: Z.T2, lineHeight: 1.6, margin: 0 }}>{t.coachMsg}</p>
        <button style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 13, background: za(Z.PURPLE, 0.1), border: `1px solid ${za(Z.PURPLE, 0.28)}`, borderRadius: 7, color: Z.PURPLE, fontSize: 11, fontFamily: Z.mono, fontWeight: 500, letterSpacing: "0.06em", padding: "9px 13px", cursor: "pointer", minHeight: 40 }}>
          {t.coachAction} {ZI.chevron(13)}
        </button>
      </div>
    </div>
  );
}

// ── 08 · ACTIONS ─────────────────────────────────────────────────────────────
function ActionsStage({ t }) {
  const acts = [
    { label: t.logTraining, hint: t.logHint, icon: ZI.pen, c: Z.GREEN },
    { label: t.calcRSI, hint: t.rsiHint, icon: ZI.flag, c: Z.INDIGO },
    { label: t.askCoach, hint: t.askHint, icon: ZI.msg, c: Z.PURPLE },
    { label: t.checkGear, hint: t.gearHint, icon: ZI.shield, c: Z.AMBER },
  ];
  return (
    <div>
      {acts.map((a, i) => (
        <button key={a.label} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", background: "transparent", border: "none", borderTop: i ? `1px solid ${Z.BORDER}` : "none", padding: "12px 0", cursor: "pointer", minHeight: 44, fontFamily: Z.mono }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ width: 32, height: 32, borderRadius: 8, background: za(a.c, 0.1), color: a.c, display: "flex", alignItems: "center", justifyContent: "center" }}>{a.icon(15)}</span>
            <div style={{ textAlign: "left" }}>
              <div style={{ fontSize: 12.5, color: Z.T1 }}>{a.label}</div>
              <div style={{ fontSize: 9.5, color: Z.DIM, marginTop: 2, letterSpacing: "0.04em" }}>{a.hint}</div>
            </div>
          </div>
          <span style={{ color: Z.DIM }}>{ZI.chevron(14)}</span>
        </button>
      ))}
    </div>
  );
}

// ── Bottom nav ───────────────────────────────────────────────────────────────
function RNav({ t, tab, setTab }) {
  const items = [
    { id: "home", icon: ZI.home }, { id: "training", icon: ZI.mtn }, { id: "race", icon: ZI.target },
    { id: "coach", icon: ZI.brain }, { id: "gear", icon: ZI.shoe }, { id: "profile", icon: ZI.user },
  ];
  return (
    <nav style={{ flexShrink: 0, height: 60, background: za(Z.BG, 0.97), backdropFilter: "blur(12px)", borderTop: `1px solid ${Z.BORDER}`, display: "flex", paddingBottom: "calc(2px + env(safe-area-inset-bottom))", position: "absolute", bottom: 0, left: 0, right: 0, zIndex: 20 }}>
      {items.map(it => {
        const active = tab === it.id;
        const col = active ? Z.GREEN : Z.MUTED;
        return (
          <button key={it.id} onClick={() => setTab(it.id)} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, background: "none", border: "none", cursor: "pointer", position: "relative", minHeight: 48 }}>
            {active && <span style={{ position: "absolute", top: 0, width: 20, height: 2, background: Z.GREEN, borderRadius: 1 }} />}
            <span style={{ color: col, display: "flex" }}>{it.icon(18)}</span>
            <span style={{ fontSize: 9, color: col, letterSpacing: "0.05em", textTransform: "uppercase", fontFamily: Z.mono }}>{t.nav[it.id]}</span>
          </button>
        );
      })}
    </nav>
  );
}

window.RouteApp = RouteApp;
