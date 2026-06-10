/* ZenX Ultra — "Briefing" concept (Concept B)
   AI-curated daily editorial. Reuses atoms (Z, za, band, ZI, ZLoadChart).
   Demonstrates the Edit-home model: Coach pins + orders defaults; user toggles
   & reorders the rest; data-empty cards auto-hide (opt-in). Exports to window. */

const { useState: useSt, useEffect: useEf } = React;

// ── persistence ──────────────────────────────────────────────────────────────
const LS_ORDER = "zenx_brief_order_v1";
const LS_ON = "zenx_brief_on_v1";
function loadLS(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; }
  catch { return fallback; }
}

// block registry — `pinned` = Coach-locked (cannot disable), `defOn` = default visible
const BLOCKS = [
  { id: "verdict", pinned: true,  defOn: true,  labelKey: "focus",   whyKey: "focusWhy" },
  { id: "prompt",  pinned: false, defOn: true,  contextual: true,    labelKey: "promptTag", whyKey: null },
  { id: "engine",  pinned: false, defOn: true,  labelKey: "engine",  whyKey: "engineWhy" },
  { id: "load",    pinned: false, defOn: true,  labelKey: "load",    whyKey: "loadWhy" },
  { id: "coach",   pinned: true,  defOn: true,  labelKey: "coach",   whyKey: "coachWhy" },
  { id: "actions", pinned: false, defOn: true,  labelKey: "actions", whyKey: "actionsWhy" },
  { id: "race",    pinned: false, defOn: false, labelKey: "race",    whyKey: "raceWhy" },
  { id: "gear",    pinned: false, defOn: false, labelKey: "gearTitle", whyKey: "gearWhy" },
];
const DEF_ORDER = BLOCKS.map(b => b.id);
const META = Object.fromEntries(BLOCKS.map(b => [b.id, b]));

// ── Root ─────────────────────────────────────────────────────────────────────
function BriefingApp() {
  const [lang, setLang] = useSt("vi");
  const [tab, setTab] = useSt("home");
  const [editing, setEditing] = useSt(false);
  const [order, setOrder] = useSt(() => {
    const saved = loadLS(LS_ORDER, null);
    if (!saved) return DEF_ORDER;
    // reconcile with registry (keep saved order, append any new ids)
    const known = saved.filter(id => META[id]);
    return known.concat(DEF_ORDER.filter(id => !known.includes(id)));
  });
  const [on, setOn] = useSt(() => {
    const saved = loadLS(LS_ON, null);
    const base = Object.fromEntries(BLOCKS.map(b => [b.id, b.defOn]));
    return saved ? { ...base, ...saved } : base;
  });
  const t = BL[lang];

  useEf(() => { localStorage.setItem(LS_ORDER, JSON.stringify(order)); }, [order]);
  useEf(() => { localStorage.setItem(LS_ON, JSON.stringify(on)); }, [on]);

  const move = (id, dir) => setOrder(prev => {
    const i = prev.indexOf(id), j = i + dir;
    if (j < 0 || j >= prev.length) return prev;
    const next = [...prev]; [next[i], next[j]] = [next[j], next[i]]; return next;
  });
  const toggle = (id) => { if (META[id].pinned) return; setOn(prev => ({ ...prev, [id]: !prev[id] })); };

  const hiddenCount = order.filter(id => !on[id]).length;

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", background: Z.BG, color: Z.T1, fontFamily: Z.mono, position: "relative" }}>
      <BriefHeader t={t} lang={lang} setLang={setLang} editing={editing} setEditing={setEditing} />
      <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", paddingBottom: 74, WebkitOverflowScrolling: "touch" }}>
        <div style={{ padding: "18px 18px 0", display: "flex", flexDirection: "column", gap: editing ? 10 : 26 }}>
          {!editing && <Greeting t={t} lang={lang} />}
          {editing && <EditBanner t={t} />}

          {order.map((id, idx) => {
            const m = META[id];
            const visible = on[id];
            if (!editing && !visible) return null;
            return (
              <BriefBlock
                key={id} m={m} t={t} editing={editing} visible={visible} idx={idx} total={order.length}
                onToggle={() => toggle(id)} onUp={() => move(id, -1)} onDown={() => move(id, 1)}
              >
                <BlockBody id={id} t={t} lang={lang} />
              </BriefBlock>
            );
          })}

          {!editing && hiddenCount > 0 && (
            <button onClick={() => setEditing(true)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: "transparent", border: `1px dashed ${Z.BORDER_MUTED}`, borderRadius: 9, padding: "13px 14px", cursor: "pointer", fontFamily: Z.mono, minHeight: 46 }}>
              <span style={{ color: Z.DIM, display: "flex" }}>{ZI.chevron(13)}</span>
              <span style={{ fontSize: 11, color: Z.MUTED, letterSpacing: "0.04em" }}>
                {hiddenCount} {t.moreHidden} · <span style={{ color: Z.DIM }}>{t.tapEdit}</span>
              </span>
            </button>
          )}

          <p style={{ textAlign: "center", fontSize: 9.5, color: Z.DIM, letterSpacing: "0.14em", padding: "10px 0 6px" }}>MEASURE · MODEL · PREDICT · ADAPT</p>
        </div>
      </div>
      <BriefNav t={t} tab={tab} setTab={setTab} />
    </div>
  );
}

// ── Header ───────────────────────────────────────────────────────────────────
function BriefHeader({ t, lang, setLang, editing, setEditing }) {
  return (
    <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "52px 18px 12px", borderBottom: `1px solid ${Z.BORDER}`, background: za(Z.BG, 0.96), backdropFilter: "blur(10px)", flexShrink: 0, position: "relative", zIndex: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
        <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
          <rect width="28" height="28" rx="3" fill={za(Z.GREEN, 0.08)} stroke={Z.GREEN} strokeWidth="1" />
          <path d="M7 8h14L7 20h14" stroke={Z.GREEN} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div style={{ lineHeight: 1.1 }}>
          <div style={{ fontSize: 13, fontWeight: 500, letterSpacing: "0.14em", color: Z.T1 }}>ZENX</div>
          <div style={{ fontSize: 9, letterSpacing: "0.1em", color: Z.MUTED, marginTop: 2 }}>{t.brief} · {lang === "vi" ? BDATA.dateVi : BDATA.dateEn}</div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button onClick={() => setLang(lang === "vi" ? "en" : "vi")} style={{ background: "none", border: `1px solid ${Z.BORDER}`, borderRadius: 6, color: Z.MUTED, fontSize: 10, fontFamily: Z.mono, letterSpacing: "0.1em", padding: "5px 8px", cursor: "pointer", minHeight: 30 }}>
          {lang === "vi" ? "VI" : "EN"}
        </button>
        <button onClick={() => setEditing(v => !v)} style={{ display: "flex", alignItems: "center", gap: 5, background: editing ? za(Z.GREEN, 0.12) : "none", border: `1px solid ${editing ? za(Z.GREEN, 0.3) : Z.BORDER}`, borderRadius: 6, color: editing ? Z.GREEN : Z.MUTED, fontSize: 10.5, fontFamily: Z.mono, letterSpacing: "0.06em", padding: "5px 9px", cursor: "pointer", minHeight: 30 }}>
          {!editing && ZI.pen(12)} {editing ? t.done : t.edit}
        </button>
      </div>
    </header>
  );
}

function Greeting({ t, lang }) {
  const h = new Date().getHours();
  const hi = h < 12 ? t.morning : h < 18 ? t.afternoon : t.evening;
  return (
    <div style={{ marginBottom: 2 }}>
      <div style={{ fontSize: 12, color: Z.MUTED, letterSpacing: "0.08em" }}>{hi}</div>
      <h1 style={{ fontFamily: Z.serif, fontSize: 34, fontWeight: 400, color: Z.T1, margin: "4px 0 0", lineHeight: 1 }}>{BDATA.name}</h1>
    </div>
  );
}

function EditBanner({ t }) {
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "flex-start", background: za(Z.GREEN, 0.06), border: `1px solid ${za(Z.GREEN, 0.2)}`, borderRadius: 9, padding: "12px 13px", marginBottom: 4 }}>
      <span style={{ color: Z.GREEN, flexShrink: 0, marginTop: 1 }}>{ZI.brain(15)}</span>
      <p style={{ fontSize: 11, color: Z.T2, lineHeight: 1.5, margin: 0 }}>{t.editBanner}</p>
    </div>
  );
}

// ── Block wrapper (curation rail in edit mode) ───────────────────────────────
function BriefBlock({ m, t, editing, visible, idx, total, onToggle, onUp, onDown, children }) {
  if (editing) {
    return (
      <div style={{ border: `1px solid ${visible ? Z.BORDER : Z.BORDER_MUTED}`, borderRadius: 11, background: visible ? za(Z.CARD, 0.5) : "transparent", overflow: "hidden", opacity: visible ? 1 : 0.6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderBottom: `1px solid ${Z.BORDER}`, background: za(Z.PANEL, 0.5) }}>
          {/* reorder */}
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <ArrowBtn dir="up" onClick={onUp} disabled={idx === 0} />
            <ArrowBtn dir="down" onClick={onDown} disabled={idx === total - 1} />
          </div>
          <span style={{ color: Z.DIM, fontSize: 14, letterSpacing: "-2px", userSelect: "none" }}>⠿</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, color: Z.T1, letterSpacing: "0.08em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t[m.labelKey]}</div>
            <div style={{ fontSize: 9, color: m.pinned ? Z.GREEN : (visible ? Z.MUTED : Z.DIM), letterSpacing: "0.08em", marginTop: 2 }}>
              {m.pinned ? t.pinnedBy.toUpperCase() : m.contextual ? t.auto : (visible ? t.surfaced : t.off)}
            </div>
          </div>
          {/* toggle / lock */}
          {m.pinned ? (
            <span style={{ display: "flex", alignItems: "center", gap: 5, color: Z.GREEN, fontSize: 10, letterSpacing: "0.06em" }}>
              {lockIcon(13)} {t.pinned}
            </span>
          ) : (
            <Toggle on={visible} onClick={onToggle} />
          )}
        </div>
        <div style={{ padding: "12px 14px", maxHeight: visible ? "none" : 0, overflow: "hidden", pointerEvents: "none" }}>
          {visible && children}
        </div>
      </div>
    );
  }
  return <section>{children}</section>;
}

function ArrowBtn({ dir, onClick, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{ width: 22, height: 16, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.25 : 1, padding: 0 }}>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={Z.MUTED} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ transform: dir === "down" ? "rotate(180deg)" : "none" }}><path d="M18 15l-6-6-6 6" /></svg>
    </button>
  );
}
function Toggle({ on, onClick }) {
  return (
    <button onClick={onClick} style={{ width: 40, height: 22, borderRadius: 11, border: "none", flexShrink: 0, cursor: "pointer", background: on ? Z.GREEN : Z.BORDER_MUTED, position: "relative", transition: "background .2s" }}>
      <span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 16, height: 16, borderRadius: "50%", background: "#fff", transition: "left .2s" }} />
    </button>
  );
}
function lockIcon(s = 13) {
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;
}

// ── Block head (label + why + pin chip) ──────────────────────────────────────
function BlockHead({ t, m, accent }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
      <span style={{ fontFamily: Z.mono, fontSize: 11, letterSpacing: "0.16em", color: Z.MUTED, textTransform: "uppercase" }}>{t[m.labelKey]}</span>
      {m.pinned && (
        <span style={{ display: "flex", alignItems: "center", gap: 3, color: Z.GREEN, fontSize: 8.5, letterSpacing: "0.1em", border: `1px solid ${za(Z.GREEN, 0.25)}`, borderRadius: 4, padding: "2px 5px" }}>
          {lockIcon(9)} {t.pinned}
        </span>
      )}
      <span style={{ flex: 1, height: 1, background: Z.BORDER, minWidth: 8 }} />
      {m.whyKey && <span style={{ fontFamily: Z.mono, fontSize: 9, color: Z.DIM, letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{t[m.whyKey]}</span>}
    </div>
  );
}

// ── Block body dispatcher ────────────────────────────────────────────────────
function BlockBody({ id, t, lang }) {
  switch (id) {
    case "verdict": return <VerdictBlock t={t} lang={lang} />;
    case "prompt":  return <PromptBlock t={t} />;
    case "engine":  return <EngineBlock t={t} />;
    case "load":    return <LoadBlock t={t} />;
    case "coach":   return <CoachBlock t={t} />;
    case "actions": return <ActionsBlock t={t} />;
    case "race":    return <RaceBlock t={t} />;
    case "gear":    return <GearBlock t={t} />;
    default: return null;
  }
}

// ── 1. VERDICT (hero) ────────────────────────────────────────────────────────
function VerdictBlock({ t, lang }) {
  const rb = band(BDATA.readiness);
  const bandLabel = BDATA.readiness >= 70 ? t.readyLabel : BDATA.readiness >= 45 ? t.watchLabel : t.riskLabel;
  return (
    <div>
      <BlockHead t={t} m={META.verdict} />
      <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ fontFamily: Z.mono, fontSize: 20, fontWeight: 500, color: Z.T1, margin: 0, lineHeight: 1.28, letterSpacing: "0.01em", textWrap: "balance" }}>{t.directive}</h2>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontFamily: Z.serif, fontSize: 58, fontWeight: 400, color: rb.c, lineHeight: 0.85 }}>{BDATA.readiness}</div>
          <div style={{ fontSize: 9.5, color: Z.DIM, letterSpacing: "0.1em", marginTop: 2 }}>/ 100</div>
          <div style={{ fontSize: 9.5, color: rb.c, letterSpacing: "0.14em", marginTop: 4 }}>{bandLabel}</div>
        </div>
      </div>
      <p style={{ fontSize: 12, color: Z.T2, lineHeight: 1.55, margin: "12px 0 0" }}>{t.reason}</p>

      {/* readiness meter with zone ticks */}
      <div style={{ marginTop: 16 }}>
        <div style={{ position: "relative", height: 6, borderRadius: 3, background: Z.BORDER_MUTED, overflow: "visible" }}>
          <div style={{ height: 6, borderRadius: 3, background: rb.c, width: `${BDATA.readiness}%` }} />
          {[45, 70].map(tk => (
            <span key={tk} style={{ position: "absolute", top: -2, left: `${tk}%`, width: 1.5, height: 10, background: za(Z.BG, 0.9), boxShadow: `0 0 0 1px ${Z.DIM}` }} />
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
          <span style={{ fontSize: 8.5, color: Z.DIM, letterSpacing: "0.08em" }}>{t.riskLabel}</span>
          <span style={{ fontSize: 8.5, color: Z.DIM, letterSpacing: "0.08em" }}>{t.watchLabel}</span>
          <span style={{ fontSize: 8.5, color: Z.DIM, letterSpacing: "0.08em" }}>{t.readyLabel}</span>
        </div>
      </div>

      {/* signal strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", marginTop: 16 }}>
        {BDATA.signals.map((v, i) => (
          <div key={v.key} style={{ display: "flex", flexDirection: "column", gap: 3, paddingLeft: i ? 12 : 0, borderLeft: i ? `1px solid ${Z.BORDER}` : "none" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 1 }}>
              <span style={{ fontSize: 19, color: v.col, fontWeight: 500 }}>{v.val}</span>
              {v.unit && <span style={{ fontSize: 9, color: Z.DIM }}>{v.unit}</span>}
            </div>
            <span style={{ fontSize: 9, color: Z.MUTED, letterSpacing: "0.02em", lineHeight: 1.25 }}>{t[v.key]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── 2. PROMPT (contextual, auto-surfaced) ────────────────────────────────────
function PromptBlock({ t }) {
  const [open, setOpen] = useSt(true);
  if (!open) return null;
  return (
    <div style={{ position: "relative", background: `linear-gradient(180deg, ${za(Z.PURPLE, 0.12)}, ${za(Z.PURPLE, 0.03)})`, border: `1px solid ${za(Z.PURPLE, 0.28)}`, borderRadius: 11, padding: 16 }}>
      <button onClick={() => setOpen(false)} style={{ position: "absolute", top: 12, right: 12, background: "none", border: "none", color: Z.MUTED, cursor: "pointer", fontSize: 15, lineHeight: 1, padding: 2 }}>✕</button>
      <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 9 }}>
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: Z.PURPLE }} />
        <span style={{ fontSize: 10, color: Z.PURPLE, letterSpacing: "0.12em" }}>{t.promptTag}</span>
        <span style={{ fontSize: 8.5, color: Z.DIM, letterSpacing: "0.1em", border: `1px solid ${Z.BORDER_MUTED}`, borderRadius: 4, padding: "1px 5px" }}>{t.auto}</span>
      </div>
      <h3 style={{ fontFamily: Z.mono, fontSize: 15.5, fontWeight: 500, color: Z.T1, margin: 0, lineHeight: 1.3, letterSpacing: "0.01em" }}>{t.promptTitle}</h3>
      <p style={{ fontSize: 11.5, color: Z.T2, lineHeight: 1.5, margin: "8px 0 0", maxWidth: 280 }}>{t.promptBody}</p>
      <button style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 13, background: za(Z.PURPLE, 0.16), border: `1px solid ${za(Z.PURPLE, 0.3)}`, borderRadius: 7, color: Z.PURPLE, fontSize: 11, fontFamily: Z.mono, fontWeight: 500, letterSpacing: "0.06em", padding: "9px 13px", cursor: "pointer", minHeight: 40 }}>
        {t.promptCta} {ZI.chevron(13)}
      </button>
    </div>
  );
}

// ── 3. ENGINE (editorial list) ───────────────────────────────────────────────
function eStatus(val, invert, t) {
  const high = invert ? val <= 30 : val >= 75;
  const mid = invert ? val <= 55 : val >= 45;
  if (high) return { label: t.optimal, col: Z.GREEN };
  if (mid) return { label: t.watch, col: Z.AMBER };
  return { label: t.critical, col: Z.RED };
}
function EngineBlock({ t }) {
  return (
    <div>
      <BlockHead t={t} m={META.engine} />
      <div style={{ display: "flex", flexDirection: "column" }}>
        {BDATA.scores.map((s, i) => {
          const st = eStatus(s.val, s.invert, t);
          return (
            <div key={s.key} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 0", borderTop: i ? `1px solid ${Z.BORDER}` : "none" }}>
              <span style={{ fontFamily: Z.mono, fontSize: 30, fontWeight: 500, color: s.color, lineHeight: 1, width: 52, flexShrink: 0 }}>{s.val}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <span style={{ fontSize: 12.5, color: Z.T1 }}>{t[s.key]}</span>
                  <span style={{ fontSize: 9, color: st.col, letterSpacing: "0.1em" }}>{st.label}</span>
                </div>
                <div style={{ height: 3, borderRadius: 2, background: Z.BORDER_MUTED, overflow: "hidden", margin: "7px 0 4px" }}>
                  <div style={{ height: 3, borderRadius: 2, background: s.color, width: `${Math.min(s.val, 100)}%` }} />
                </div>
                <span style={{ fontSize: 9.5, color: Z.DIM }}>{t[s.hint]}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── 4. LOAD ──────────────────────────────────────────────────────────────────
function LoadBlock({ t }) {
  return (
    <div>
      <BlockHead t={t} m={META.load} />
      <div style={{ display: "flex", gap: 14, marginBottom: 10 }}>
        <Legend2 color={Z.GREEN} label={t.loadBars} bar />
        <Legend2 color={Z.INDIGO} label={t.loadLine} />
      </div>
      <ZLoadChart weeks={BDATA.weeks} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 14, paddingTop: 13, borderTop: `1px solid ${Z.BORDER}` }}>
        <Stat3 val={BDATA.weekKm} unit="km" label={t.kmThis} />
        <Stat3 val={BDATA.weekVert.toLocaleString()} unit="m+" label={t.vertThis} divider />
        <Stat3 val={BDATA.acwr.toFixed(2)} unit="" label={t.acwr} valColor={BDATA.acwr > 1.3 ? Z.AMBER : Z.GREEN} divider />
      </div>
    </div>
  );
}

// ── 5. COACH (pulled-quote letter) ───────────────────────────────────────────
function CoachBlock({ t }) {
  return (
    <div>
      <BlockHead t={t} m={META.coach} />
      <div style={{ display: "flex", gap: 13 }}>
        <span style={{ width: 30, height: 30, borderRadius: 8, background: za(Z.PURPLE, 0.14), border: `1px solid ${za(Z.PURPLE, 0.28)}`, color: Z.PURPLE, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{ZI.brain(16)}</span>
        <div style={{ flex: 1, minWidth: 0, borderLeft: `2px solid ${za(Z.PURPLE, 0.4)}`, paddingLeft: 13 }}>
          <p style={{ fontSize: 12.5, color: Z.T2, lineHeight: 1.6, margin: 0 }}>{t.coachMsg}</p>
          <button style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 12, background: za(Z.PURPLE, 0.1), border: `1px solid ${za(Z.PURPLE, 0.28)}`, borderRadius: 7, color: Z.PURPLE, fontSize: 11, fontFamily: Z.mono, fontWeight: 500, letterSpacing: "0.06em", padding: "9px 12px", cursor: "pointer", minHeight: 40 }}>
            {t.coachCta} {ZI.chevron(13)}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── 6. ACTIONS ───────────────────────────────────────────────────────────────
function ActionsBlock({ t }) {
  const acts = [
    { label: t.logTraining, hint: t.logHint, icon: ZI.pen, c: Z.GREEN },
    { label: t.calcRSI, hint: t.rsiHint, icon: ZI.flag, c: Z.INDIGO },
    { label: t.askCoach, hint: t.askHint, icon: ZI.msg, c: Z.PURPLE },
  ];
  return (
    <div>
      <BlockHead t={t} m={META.actions} />
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {acts.map(a => (
          <button key={a.label} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: "12px 14px", cursor: "pointer", minHeight: 44, fontFamily: Z.mono }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ width: 34, height: 34, borderRadius: 8, background: za(a.c, 0.1), color: a.c, display: "flex", alignItems: "center", justifyContent: "center" }}>{a.icon(16)}</span>
              <div style={{ textAlign: "left" }}>
                <div style={{ fontSize: 13, color: Z.T1 }}>{a.label}</div>
                <div style={{ fontSize: 10, color: Z.DIM, marginTop: 2, letterSpacing: "0.04em" }}>{a.hint}</div>
              </div>
            </div>
            <span style={{ color: Z.DIM }}>{ZI.chevron(14)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── 7. RACE (opt-in) ─────────────────────────────────────────────────────────
function RaceBlock({ t }) {
  const r = BDATA.race;
  return (
    <div>
      <BlockHead t={t} m={META.race} />
      <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: 15 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ fontFamily: Z.serif, fontSize: 16, fontWeight: 400, color: Z.T1, margin: 0, lineHeight: 1.15 }}>{r.name}</h3>
            <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 6 }}>
              <ZBadge color={Z.GREEN}>{r.tag}</ZBadge>
              <span style={{ fontSize: 11, color: Z.MUTED }}>{r.dist} km · {r.climb}</span>
            </div>
          </div>
          <div style={{ textAlign: "right", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 3, justifyContent: "flex-end" }}>
              <span style={{ fontFamily: Z.mono, fontSize: 26, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>{r.days}</span>
              <span style={{ fontSize: 11, color: Z.MUTED }}>{t.daysLeft}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 5, justifyContent: "flex-end", marginTop: 6 }}>
              <span style={{ fontSize: 14, fontWeight: 500, color: Z.RED, fontFamily: Z.mono }}>RSI {r.rsi}</span>
              <ZBadge color={Z.RED}>{t.severe}</ZBadge>
            </div>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 14, paddingTop: 12, borderTop: `1px solid ${Z.BORDER_MUTED}` }}>
          <Stat3 val={r.finishProb} unit="%" label={t.finishProb} valColor={Z.GREEN} small />
          <Stat3 val={r.cutBuffer} unit="" label={t.cutBuffer} valColor={Z.AMBER} divider small />
          <Stat3 val={r.paceReq} unit="" label={t.paceReq} divider small />
        </div>
      </div>
    </div>
  );
}

// ── 8. GEAR (opt-in) ─────────────────────────────────────────────────────────
function GearBlock({ t }) {
  return (
    <div>
      <BlockHead t={t} m={META.gear} />
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {BDATA.gear.map(g => (
          <div key={g.name} style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: 13, display: "flex", alignItems: "center", gap: 12 }}>
            <ZLifeRing value={g.pct} color={g.color} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12.5, color: Z.T1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.name}</div>
              <div style={{ fontSize: 10.5, color: Z.MUTED, marginTop: 3 }}>{g.meta}</div>
            </div>
            <ZBadge color={g.color}>{t[g.statusKey]}</ZBadge>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── small helpers ────────────────────────────────────────────────────────────
function Legend2({ color, label, bar }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: bar ? 9 : 14, height: bar ? 9 : 2, borderRadius: bar ? 2 : 1, background: color, display: "inline-block" }} />
      <span style={{ fontSize: 10, color: Z.MUTED, letterSpacing: "0.04em" }}>{label}</span>
    </div>
  );
}
function Stat3({ val, unit, label, valColor, divider, small }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 3, paddingLeft: divider ? 12 : 0, borderLeft: divider ? `1px solid ${Z.BORDER_MUTED}` : "none" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 2 }}>
        <span style={{ fontSize: small ? 15 : 17, fontWeight: 500, color: valColor || Z.T1, fontFamily: Z.mono }}>{val}</span>
        {unit && <span style={{ fontSize: 10, color: Z.DIM }}>{unit}</span>}
      </div>
      <span style={{ fontSize: 9.5, color: Z.MUTED, letterSpacing: "0.04em" }}>{label}</span>
    </div>
  );
}

// ── Bottom nav ───────────────────────────────────────────────────────────────
function BriefNav({ t, tab, setTab }) {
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

window.BriefingApp = BriefingApp;
