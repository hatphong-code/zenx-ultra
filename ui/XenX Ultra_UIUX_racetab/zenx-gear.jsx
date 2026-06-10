/* ZenX Ultra — GEAR tab · 3 real subtabs (faithful to production app)
   List · Add Shoe · Add Pole.  Reuses Z / za / ZI / ZBadge / ZLifeRing
   + ZSubtabs / ZSecLabel. Exports ZGear({ lang, view }). */

const { useState: useGrS } = React;

const GR = {
  vi: {
    title: "TRANG BỊ", why: "vòng đời giày & gậy",
    sub: { list: "Danh sách", "add shoe": "Thêm giày", "add pole": "Thêm gậy" },
    raceReady: "SẴN SÀNG ĐUA", notReady: "CHƯA SẴN SÀNG", monitor: "THEO DÕI", good: "TỐT",
    remain: "còn lại", logKm: "GHI KM", gearIntel: "PHÂN TÍCH TRANG BỊ",
    fitScore: "ĐIỂM PHÙ HỢP", intel: [
      { k: "Điểm địa hình", v: 82, c: "GREEN" },
      { k: "Điểm độ bám", v: 64, c: "AMBER" },
      { k: "Điểm mũi giày", v: 78, c: "GREEN" },
    ],
    replaceSoon: "△ SẮP THAY — Lên kế hoạch thay mới", monitorNote: "Đệm còn tốt — theo dõi sau km 1 200.",
    // forms
    addShoe: "THÊM GIÀY", addPole: "THÊM GẬY",
    brand: "THƯƠNG HIỆU", model: "MẪU", version: "PHIÊN BẢN",
    geometry: "HÌNH DẠNG", geos: ["Trung tính", "Ổn định", "Max đệm"],
    drop: "DROP", lugDepth: "ĐỘ BÁM", stack: "STACK", weight: "TRỌNG LƯỢNG",
    toebox: "MŨI GIÀY", toeboxes: ["Hẹp", "Vừa", "Rộng"],
    heelStability: "ỔN ĐỊNH GÓT", terrainSuit: "ĐỘ PHÙ HỢP ĐỊA HÌNH",
    currentKm: "KM HIỆN TẠI", currentVert: "ĐỘ CAO HIỆN TẠI", lifespan: "MỤC TIÊU VÒNG ĐỜI",
    tipWear: "MÒN ĐẦU GẬY", material: "VẬT LIỆU", materials: ["Carbon", "Nhôm"],
    foldType: "KIỂU GẬY", foldTypes: ["Gấp Z", "Lồng"],
    addGear: "THÊM →", shoeName: "Tên giày sẽ hiện ở đây", poleName: "Tên gậy sẽ hiện ở đây",
  },
  en: {
    title: "GEAR", why: "shoe & pole lifecycle",
    sub: { list: "List", "add shoe": "Add shoe", "add pole": "Add pole" },
    raceReady: "RACE READY", notReady: "NOT READY", monitor: "MONITOR", good: "HEALTHY",
    remain: "left", logKm: "LOG KM", gearIntel: "GEAR INTELLIGENCE",
    fitScore: "FIT SCORE", intel: [
      { k: "Terrain score", v: 82, c: "GREEN" },
      { k: "Lug score", v: 64, c: "AMBER" },
      { k: "Toebox score", v: 78, c: "GREEN" },
    ],
    replaceSoon: "△ REPLACE SOON — Plan a fresh pair", monitorNote: "Cushioning still good — monitor past km 1,200.",
    addShoe: "ADD SHOE", addPole: "ADD POLE",
    brand: "BRAND", model: "MODEL", version: "VERSION",
    geometry: "GEOMETRY", geos: ["Neutral", "Stability", "Max cushion"],
    drop: "DROP", lugDepth: "LUG DEPTH", stack: "STACK", weight: "WEIGHT",
    toebox: "TOEBOX", toeboxes: ["Narrow", "Medium", "Wide"],
    heelStability: "HEEL STABILITY", terrainSuit: "TERRAIN SUITABILITY",
    currentKm: "CURRENT KM", currentVert: "CURRENT VERT", lifespan: "LIFESPAN TARGET",
    tipWear: "TIP WEAR", material: "MATERIAL", materials: ["Carbon", "Aluminum"],
    foldType: "FOLD TYPE", foldTypes: ["Z-fold", "Telescopic"],
    addGear: "ADD →", shoeName: "Shoe name appears here", poleName: "Pole name appears here",
  },
};

// shoe spec detail keyed by gear name
const SHOE_SPEC = {
  drop: "4 mm", lug: "5 mm", stack: "29 mm", weight: "230 g",
};

function ZGear({ lang = "vi", view = "list" }) {
  const t = GR[lang];
  const valid = ["list", "add shoe", "add pole"];
  const [v, setV] = useGrS(valid.includes(view) ? view : "list");
  return (
    <div style={{ padding: "16px 16px 0", display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <h1 style={{ fontFamily: Z.serif, fontSize: 24, fontWeight: 400, color: Z.T1, margin: 0, lineHeight: 1 }}>{t.title}</h1>
        <div style={{ fontSize: 10.5, color: Z.DIM, fontFamily: Z.mono, letterSpacing: "0.06em", marginTop: 5 }}>{t.why}</div>
      </div>
      <window.ZSubtabs items={valid} labels={t.sub} active={v} onChange={setV} accent={Z.ACCENT} />
      {v === "list" && <GearList t={t} onAdd={() => setV("add shoe")} />}
      {v === "add shoe" && <AddShoe t={t} onDone={() => setV("list")} />}
      {v === "add pole" && <AddPole t={t} onDone={() => setV("list")} />}
      <GrFoot />
    </div>
  );
}

// ── List ─────────────────────────────────────────────────────────────────────
function GearList({ t, onAdd }) {
  const D = window.ZDATA;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {D.gear.map((g, gi) => {
          const statusCol = g.statusKey === "monitor" ? Z.AMBER : Z.GREEN;
          const isShoe = gi === 0;
          return (
            <div key={g.name} style={{ background: Z.CARD, border: `1px solid ${g.statusKey === "monitor" ? za(statusCol, 0.25) : Z.BORDER}`, borderRadius: 12, padding: 15 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
                <ZLifeRing value={g.pct} color={statusCol} size={58} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, color: Z.T1, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.name}</div>
                  <div style={{ fontSize: 10.5, color: Z.MUTED, marginTop: 3, fontFamily: Z.mono }}>{g.meta}</div>
                  <div style={{ marginTop: 7, display: "flex", gap: 6 }}>
                    <ZBadge color={g.ready ? Z.GREEN : Z.AMBER} style={{ fontSize: 9 }}>{g.ready ? t.raceReady : t.notReady}</ZBadge>
                  </div>
                </div>
                <ZBadge color={statusCol}>{t[g.statusKey]}</ZBadge>
              </div>
              {/* shoe spec strip */}
              {isShoe && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", marginTop: 13, paddingTop: 12, borderTop: `1px solid ${Z.BORDER_MUTED}` }}>
                  {[["DROP", SHOE_SPEC.drop], ["LUG", SHOE_SPEC.lug], ["STACK", SHOE_SPEC.stack], ["WT", SHOE_SPEC.weight]].map(([k, val], i) => (
                    <div key={k} style={{ textAlign: "center", borderRight: i < 3 ? `1px solid ${Z.BORDER_MUTED}` : "none" }}>
                      <div style={{ fontSize: 12.5, color: Z.T2, fontFamily: Z.mono, fontWeight: 500 }}>{val}</div>
                      <div style={{ fontSize: 8.5, color: Z.DIM, fontFamily: Z.mono, letterSpacing: "0.06em", marginTop: 3 }}>{k}</div>
                    </div>
                  ))}
                </div>
              )}
              {/* monitor note + log km */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 12, paddingTop: 11, borderTop: `1px solid ${Z.BORDER_MUTED}` }}>
                <span style={{ fontSize: 10, color: g.statusKey === "monitor" ? Z.AMBER : Z.MUTED, lineHeight: 1.4, flex: 1, minWidth: 0 }}>{g.statusKey === "monitor" ? t.replaceSoon : t.monitorNote}</span>
                <button style={{ display: "flex", alignItems: "center", gap: 5, background: za(Z.ACCENT, 0.08), border: `1px solid ${za(Z.ACCENT, 0.25)}`, borderRadius: 6, color: Z.ACCENT, fontSize: 9.5, fontFamily: Z.mono, letterSpacing: "0.06em", padding: "7px 10px", cursor: "pointer", minHeight: 32, flexShrink: 0 }}>{ZI.pen(11)} {t.logKm}</button>
              </div>
            </div>
          );
        })}
      </div>

      {/* gear intel */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <window.ZSecLabel>{t.gearIntel}</window.ZSecLabel>
        <div style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14, paddingBottom: 13, borderBottom: `1px solid ${Z.BORDER_MUTED}` }}>
            <ZLifeRing value={75} color={Z.GREEN} size={54} />
            <div>
              <div style={{ fontSize: 9.5, color: Z.DIM, letterSpacing: "0.08em", fontFamily: Z.mono }}>{t.fitScore}</div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 3, marginTop: 4 }}>
                <span style={{ fontSize: 26, fontFamily: Z.mono, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>75</span>
                <span style={{ fontSize: 11, color: Z.DIM, fontFamily: Z.mono }}>/100</span>
              </div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {t.intel.map((s, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontSize: 11.5, color: Z.T2 }}>{s.k}</span>
                  <span style={{ fontSize: 11, color: Z[s.c], fontFamily: Z.mono }}>{s.v}</span>
                </div>
                <div style={{ height: 4, borderRadius: 2, background: Z.BORDER_MUTED, overflow: "hidden" }}>
                  <div style={{ height: 4, borderRadius: 2, background: Z[s.c], width: `${s.v}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={onAdd} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 7, background: "transparent", border: `1px dashed ${Z.BORDER_MUTED}`, borderRadius: 10, color: Z.MUTED, fontSize: 10.5, fontFamily: Z.mono, fontWeight: 500, letterSpacing: "0.05em", padding: "13px 8px", cursor: "pointer", minHeight: 46 }}>
          {ZI.shoe(15)} + {t.addShoe}
        </button>
      </div>
    </div>
  );
}

// ── Add Shoe ─────────────────────────────────────────────────────────────────
function AddShoe({ t, onDone }) {
  const [geo, setGeo] = useGrS(0);
  const [toe, setToe] = useGrS(1);
  const [heel, setHeel] = useGrS(70);
  const [terr, setTerr] = useGrS(85);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <window.ZSecLabel>{t.addShoe}</window.ZSecLabel>
      {/* live name preview */}
      <div style={{ background: za(Z.ACCENT, 0.05), border: `1px solid ${za(Z.ACCENT, 0.2)}`, borderRadius: 10, padding: "13px 15px", display: "flex", alignItems: "center", gap: 11 }}>
        <span style={{ color: Z.ACCENT, display: "flex" }}>{ZI.shoe(20)}</span>
        <span style={{ fontSize: 13, color: Z.DIM, fontFamily: Z.sans }}>{t.shoeName}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <GField label={t.brand} value="Salomon" />
        <GField label={t.model} value="S/Lab Cross" />
      </div>
      <GField label={t.geometry}><GSeg options={t.geos} active={geo} onChange={setGeo} /></GField>
      <GField label={t.toebox}><GSeg options={t.toeboxes} active={toe} onChange={setToe} /></GField>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <GInput label={t.drop} value="4" unit="mm" />
        <GInput label={t.lugDepth} value="5" unit="mm" />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <GInput label={t.stack} value="29" unit="mm" />
        <GInput label={t.weight} value="230" unit="g" />
      </div>

      <GSlider label={t.heelStability} value={heel} onChange={setHeel} />
      <GSlider label={t.terrainSuit} value={terr} onChange={setTerr} />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
        <GInput label={t.currentKm} value="0" unit="km" />
        <GInput label={t.currentVert} value="0" unit="m" />
        <GInput label={t.lifespan} value="1 500" unit="km" />
      </div>

      <button onClick={onDone} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: za(Z.ACCENT, 0.12), border: `1px solid ${za(Z.ACCENT, 0.3)}`, borderRadius: 10, color: Z.ACCENT, fontSize: 11.5, fontFamily: Z.mono, fontWeight: 500, letterSpacing: "0.06em", padding: "13px 14px", cursor: "pointer", minHeight: 46 }}>
        {t.addGear}
      </button>
    </div>
  );
}

// ── Add Pole ─────────────────────────────────────────────────────────────────
function AddPole({ t, onDone }) {
  const [mat, setMat] = useGrS(0);
  const [fold, setFold] = useGrS(0);
  const [tip, setTip] = useGrS(0);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <window.ZSecLabel>{t.addPole}</window.ZSecLabel>
      <div style={{ background: za(Z.GREEN, 0.05), border: `1px solid ${za(Z.GREEN, 0.2)}`, borderRadius: 10, padding: "13px 15px", display: "flex", alignItems: "center", gap: 11 }}>
        <span style={{ color: Z.GREEN, display: "flex" }}>{ZI.flag(18)}</span>
        <span style={{ fontSize: 13, color: Z.DIM, fontFamily: Z.sans }}>{t.poleName}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <GField label={t.brand} value="Black Diamond" />
        <GField label={t.model} value="Carbon Z" />
      </div>
      <GField label={t.material}><GSeg options={t.materials} active={mat} onChange={setMat} /></GField>
      <GField label={t.foldType}><GSeg options={t.foldTypes} active={fold} onChange={setFold} /></GField>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <GInput label={t.weight} value="290" unit="g" />
        <GInput label={t.lifespan} value="1 200" unit="km" />
      </div>

      <GField label={t.tipWear}>
        <GSeg options={["0–25%", "25–50%", "50–75%", "75%+"]} active={tip} onChange={setTip} />
      </GField>

      <button onClick={onDone} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: za(Z.GREEN, 0.12), border: `1px solid ${za(Z.GREEN, 0.3)}`, borderRadius: 10, color: Z.GREEN, fontSize: 11.5, fontFamily: Z.mono, fontWeight: 500, letterSpacing: "0.06em", padding: "13px 14px", cursor: "pointer", minHeight: 46 }}>
        {t.addGear}
      </button>
    </div>
  );
}

// ── form helpers (gear-scoped) ───────────────────────────────────────────────
function GField({ label, value, children }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <span style={{ fontSize: 9.5, color: Z.DIM, letterSpacing: "0.1em", fontFamily: Z.mono, textTransform: "uppercase" }}>{label}</span>
      {children || <div style={{ background: Z.PANEL, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: "11px 13px", fontSize: 13, color: Z.T1, fontFamily: Z.sans }}>{value}</div>}
    </div>
  );
}
function GInput({ label, value, unit }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      <span style={{ fontSize: 9, color: Z.DIM, letterSpacing: "0.06em", fontFamily: Z.mono }}>{label}</span>
      <div style={{ display: "flex", alignItems: "baseline", gap: 4, background: Z.PANEL, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: "11px 12px" }}>
        <span style={{ fontSize: 14, color: Z.T1, fontFamily: Z.mono, fontWeight: 500 }}>{value}</span>
        {unit && <span style={{ fontSize: 9.5, color: Z.DIM, fontFamily: Z.mono }}>{unit}</span>}
      </div>
    </div>
  );
}
function GSeg({ options, active, onChange }) {
  return (
    <div style={{ display: "flex", gap: 4, background: Z.PANEL, border: `1px solid ${Z.BORDER}`, borderRadius: 9, padding: 3 }}>
      {options.map((o, i) => {
        const on = active === i;
        return <button key={i} onClick={() => onChange(i)} style={{ flex: 1, background: on ? za(Z.ACCENT, 0.14) : "transparent", border: `1px solid ${on ? za(Z.ACCENT, 0.3) : "transparent"}`, borderRadius: 6, color: on ? Z.ACCENT : Z.MUTED, fontSize: 10.5, fontFamily: Z.sans, padding: "8px 3px", cursor: "pointer", minHeight: 36, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{o}</button>;
      })}
    </div>
  );
}
function GSlider({ label, value, onChange }) {
  const col = value >= 70 ? Z.GREEN : value >= 45 ? Z.AMBER : Z.RED;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ fontSize: 9.5, color: Z.DIM, letterSpacing: "0.1em", fontFamily: Z.mono }}>{label}</span>
        <span style={{ fontSize: 12, color: col, fontFamily: Z.mono, fontWeight: 500 }}>{value}<span style={{ color: Z.DIM, fontSize: 9 }}>/100</span></span>
      </div>
      <div style={{ display: "flex", gap: 3 }}>
        {Array.from({ length: 10 }, (_, i) => (i + 1) * 10).map(n => {
          const on = value >= n - 5;
          return <button key={n} onClick={() => onChange(n)} style={{ flex: 1, height: 26, borderRadius: 4, background: on ? col : Z.BORDER_MUTED, border: "none", cursor: "pointer", opacity: on ? 1 : 0.5 }} aria-label={`${label} ${n}`} />;
        })}
      </div>
    </div>
  );
}
function GrFoot() {
  return <p style={{ textAlign: "center", fontSize: 10, color: Z.DIM, letterSpacing: "0.08em", padding: "6px 0 4px", fontFamily: Z.mono }}>MEASURE · MODEL · PREDICT · ADAPT</p>;
}

window.ZGear = ZGear;
