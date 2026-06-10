/* ZenX Ultra — Race action-button SYSTEM · 2 concepts
   Rendered into the DesignCanvas. Uses the production ZenX tokens (var(--z-*)).
   Concept A — Tiered Action Stack  (semantic multi-hue, everything labeled, DO/MANAGE zones)
   Concept B — Primary + Overflow Console (mono + single accent, progressive disclosure, safe destructive)
*/

/* ─────────────────────────────────────────────────────────────────────────
   Shared button atoms — these ARE the proposed reusable components.
   Variant grammar (same names in both concepts so they map to real tokens):
     primary    · the one forward commit   (teal fill)
     inspect    · analyse / recompute       (indigo ghost)   [Concept A]
     neutral    · manage, low-stakes         (muted ghost)
     ghostText  · quiet text action
     danger     · destructive
   ───────────────────────────────────────────────────────────────────────── */

function Btn({ variant = "neutral", grow, icon, children, mono, style, ...rest }) {
  return (
    <button className={`zbtn zbtn--${variant}`} data-grow={grow ? "1" : undefined}
      style={style} {...rest}>
      {icon && <span className="zbtn__icon">{icon}</span>}
      {children && <span className="zbtn__label">{children}</span>}
    </button>
  );
}

/* tiny shared bits for the in-context mini card */
function MiniCardHead({ rsi = 82, tier = "TIER SS", verdict = "CỰC KỲ KHÓ" }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
      <div>
        <div style={{ display: "flex", gap: 6, marginBottom: 7 }}>
          <span className="pill pill--live">● ACTIVE</span>
          <span className="pill pill--reg">REGISTERED</span>
        </div>
        <div style={{ fontFamily: "var(--z-font-serif)", fontSize: 19, color: "var(--z-t1)", lineHeight: 1.1 }}>
          Ultra-Trail du Mont-Blanc
        </div>
        <div style={{ fontFamily: "var(--z-font-mono)", fontSize: 11, color: "var(--z-dim)", marginTop: 5, letterSpacing: ".04em" }}>
          🇫🇷 ĐUA · Aug 01, 2026 · 171km
        </div>
      </div>
      <div style={{ textAlign: "right", flexShrink: 0 }}>
        <div style={{ fontFamily: "var(--z-font-serif)", fontSize: 34, color: "var(--z-red)", lineHeight: .9 }}>{rsi}</div>
        <div style={{ fontFamily: "var(--z-font-mono)", fontSize: 8, color: "var(--z-dim)", letterSpacing: ".18em" }}>RSI</div>
      </div>
    </div>
  );
}

function TierRow() {
  return (
    <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 13 }}>
      <span className="tier tier--ind">TECHNICAL</span>
      <span className="tier tier--red">TIER SS</span>
      <span className="tier tier--amb">MODERATE CUTOFF</span>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   CONCEPT A — TIERED ACTION STACK
   ════════════════════════════════════════════════════════════════════════ */
function ConceptA_Anatomy() {
  const Row = ({ name, role, freq, children }) => (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 132px", gap: 14, alignItems: "center",
      padding: "13px 0", borderBottom: "1px solid var(--z-border-muted)" }}>
      <div>
        <div style={{ fontFamily: "var(--z-font-mono)", fontSize: 12, color: "var(--z-t1)", fontWeight: 600, letterSpacing: ".04em" }}>{name}</div>
        <div style={{ fontFamily: "var(--z-font-mono)", fontSize: 10.5, color: "var(--z-dim)", marginTop: 3, lineHeight: 1.45 }}>{role}</div>
        <div style={{ fontFamily: "var(--z-font-mono)", fontSize: 9, color: "var(--z-muted)", marginTop: 4, letterSpacing: ".1em" }}>{freq}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>{children}</div>
    </div>
  );
  return (
    <div>
      <div className="ab-kicker">A · TIERED ACTION STACK</div>
      <div className="ab-lede">Mọi nút đều có nhãn. Bốn bậc ngữ nghĩa phân biệt bằng <b>độ đậm</b> + <b>màu chức năng</b>, không phải kích cỡ. Card chia 2 vùng: <b>LÀM</b> (thường xuyên) và <b>QUẢN LÝ</b> (ít, ngăn bằng hairline).</div>
      <div style={{ marginTop: 4 }}>
        <Row name="Primary" role="Hành động cam kết chính — 1 nút/card. Teal đặc, chữ tối." freq="DÙNG NHIỀU">
          <Btn variant="primary" icon="→">DỰ ĐOÁN</Btn>
        </Row>
        <Row name="Inspect" role="Phân tích / tính lại. Indigo ghost. Màu indigo = 'soi xét'." freq="DÙNG NHIỀU">
          <Btn variant="inspect">RSI</Btn>
        </Row>
        <Row name="Neutral" role="Quản lý ít rủi ro. Ghost trung tính, icon + nhãn." freq="THỈNH THOẢNG">
          <Btn variant="neutral" icon="✎">SỬA</Btn>
        </Row>
        <Row name="Danger" role="Phá hủy. Chỉ dạng chữ + đỏ, đậm lên khi hover." freq="HIẾM">
          <Btn variant="danger" icon="🗑">XÓA</Btn>
        </Row>
      </div>
      <div className="ab-note">
        <span style={{ color: "var(--z-accent)" }}>TEAL</span> = tiến tới / cam kết &nbsp;·&nbsp;
        <span style={{ color: "var(--z-indigo)" }}>INDIGO</span> = soi xét / tính &nbsp;·&nbsp;
        <span style={{ color: "var(--z-muted)" }}>XÁM</span> = quản lý &nbsp;·&nbsp;
        <span style={{ color: "var(--z-red)" }}>ĐỎ</span> = phá hủy
      </div>
    </div>
  );
}

function ConceptA_Context() {
  return (
    <div>
      <div className="ab-kicker">A · ÁP DỤNG THỰC TẾ</div>

      {/* My Races active card */}
      <div className="ctx-label">CUỘC ĐUA CỦA TÔI · card active</div>
      <div className="mini-card">
        <MiniCardHead />
        <TierRow />
        {/* DO zone */}
        <div style={{ display: "flex", gap: 8 }}>
          <Btn variant="primary" icon="→" grow>DỰ ĐOÁN</Btn>
          <Btn variant="inspect" style={{ width: 96, flex: "none" }}>RSI</Btn>
        </div>
        {/* divider */}
        <div className="zone-div"><span>QUẢN LÝ</span></div>
        {/* MANAGE zone */}
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Btn variant="neutral" icon="✎" grow>SỬA</Btn>
          <Btn variant="neutral" icon="↩" grow>ĐỔI RACE</Btn>
          <Btn variant="danger" icon="✕" grow>HỦY</Btn>
          <Btn variant="dangerIcon" icon="🗑" aria-label="Xóa" />
        </div>
      </div>

      {/* RSI calc read-only card */}
      <div className="ctx-label" style={{ marginTop: 20 }}>TÍNH RSI · card read-only</div>
      <div className="mini-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
          <div>
            <div style={{ fontFamily: "var(--z-font-serif)", fontSize: 18, color: "var(--z-t1)" }}>Ultra-Trail du Mont-Blanc</div>
            <div style={{ fontFamily: "var(--z-font-mono)", fontSize: 11, color: "var(--z-dim)", marginTop: 5 }}>⏱ 46.5h COT · 🕗 18:00 · 📍 13 CPs</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontFamily: "var(--z-font-serif)", fontSize: 30, color: "var(--z-red)", lineHeight: .9 }}>82</div>
            <div style={{ fontFamily: "var(--z-font-mono)", fontSize: 8, color: "var(--z-dim)", letterSpacing: ".18em" }}>RSI</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Btn variant="primary" icon="→" grow>DỰ ĐOÁN</Btn>
          <Btn variant="neutral" icon="✎" style={{ width: 96, flex: "none" }}>SỬA</Btn>
        </div>
        <div className="zone-div"><span>QUẢN LÝ</span></div>
        <div style={{ display: "flex", gap: 8 }}>
          <Btn variant="neutral" icon="↩" grow>ĐỔI RACE</Btn>
        </div>
      </div>
      <div className="ab-note">Ngữ pháp cố định cho mọi tab: <b>1 primary</b> → <b>0–1 inspect/neutral</b> → <b>dải quản lý</b> sau hairline. Card khác chỉ đổi động từ primary.</div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   CONCEPT B — PRIMARY + OVERFLOW CONSOLE
   ════════════════════════════════════════════════════════════════════════ */
function OverflowMenu({ items, open, onClose }) {
  if (!open) return null;
  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 40 }} />
      <div className="ovf-menu" role="menu">
        {items.map((it, i) => it.div
          ? <div key={i} className="ovf-div" />
          : <button key={i} className={`ovf-item ${it.danger ? "ovf-item--danger" : ""}`} onClick={onClose} role="menuitem">
              <span className="ovf-ic">{it.icon}</span>{it.label}
            </button>
        )}
      </div>
    </>
  );
}

function ConsoleStrip({ primaryLabel, secondary, menuItems }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: "relative" }}>
      <div className="console-strip">
        <Btn variant="primary" icon="→" grow>{primaryLabel}</Btn>
        {secondary && <Btn variant="consoleSec" style={{ flex: "none" }}>{secondary}</Btn>}
        <button className="zbtn zbtn--consoleSec ovf-trigger" aria-label="More"
          aria-expanded={open} onClick={() => setOpen(o => !o)} data-active={open ? "1" : undefined}>⋯</button>
      </div>
      <OverflowMenu items={menuItems} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function ConceptB_Anatomy() {
  return (
    <div>
      <div className="ab-kicker">B · PRIMARY + OVERFLOW CONSOLE</div>
      <div className="ab-lede">Bề mặt card tối giản: tối đa <b>2–3 control</b> hiện + một <b>⋯ overflow</b>. Chrome đơn sắc, <b>một accent</b> cho primary. Đỏ chỉ xuất hiện <b>trong menu</b> → không thể bấm nhầm hành động phá hủy.</div>

      <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 16 }}>
        <div>
          <div className="spec-cap">CONTROL STRIP — một dải duy nhất</div>
          <div className="console-strip">
            <Btn variant="primary" icon="→" grow>DỰ ĐOÁN</Btn>
            <Btn variant="consoleSec" style={{ flex: "none" }}>RSI</Btn>
            <button className="zbtn zbtn--consoleSec" aria-label="More">⋯</button>
          </div>
        </div>
        <div>
          <div className="spec-cap">⋯ OVERFLOW — quản lý gom 1 chỗ, destructive ngăn riêng</div>
          <div className="ovf-menu ovf-menu--static" role="menu">
            <button className="ovf-item"><span className="ovf-ic">✎</span>Sửa race</button>
            <button className="ovf-item"><span className="ovf-ic">↩</span>Đổi race</button>
            <div className="ovf-div" />
            <button className="ovf-item ovf-item--danger"><span className="ovf-ic">✕</span>Hủy đăng ký</button>
            <button className="ovf-item ovf-item--danger"><span className="ovf-ic">🗑</span>Xóa race</button>
          </div>
        </div>
      </div>
      <div className="ab-note"><b>Một</b> accent (teal) duy nhất tô màu &nbsp;·&nbsp; chrome đơn sắc &nbsp;·&nbsp; <span style={{ color: "var(--z-red)" }}>đỏ</span> chỉ trong menu. Cùng một strip dùng cho mọi card ở mọi tab.</div>
    </div>
  );
}

function ConceptB_Context() {
  return (
    <div>
      <div className="ab-kicker">B · ÁP DỤNG THỰC TẾ</div>

      <div className="ctx-label">CUỘC ĐUA CỦA TÔI · card active</div>
      <div className="mini-card">
        <MiniCardHead />
        <TierRow />
        <ConsoleStrip primaryLabel="DỰ ĐOÁN" secondary="RSI" menuItems={[
          { icon: "✎", label: "Sửa race" },
          { icon: "↩", label: "Đổi race" },
          { div: true },
          { icon: "✕", label: "Hủy đăng ký", danger: true },
          { icon: "🗑", label: "Xóa race", danger: true },
        ]} />
        <div className="ab-tip">↑ Bấm <b>⋯</b> để mở menu quản lý</div>
      </div>

      <div className="ctx-label" style={{ marginTop: 20 }}>TÍNH RSI · card read-only</div>
      <div className="mini-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
          <div>
            <div style={{ fontFamily: "var(--z-font-serif)", fontSize: 18, color: "var(--z-t1)" }}>Ultra-Trail du Mont-Blanc</div>
            <div style={{ fontFamily: "var(--z-font-mono)", fontSize: 11, color: "var(--z-dim)", marginTop: 5 }}>⏱ 46.5h COT · 🕗 18:00 · 📍 13 CPs</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontFamily: "var(--z-font-serif)", fontSize: 30, color: "var(--z-red)", lineHeight: .9 }}>82</div>
            <div style={{ fontFamily: "var(--z-font-mono)", fontSize: 8, color: "var(--z-dim)", letterSpacing: ".18em" }}>RSI</div>
          </div>
        </div>
        <ConsoleStrip primaryLabel="DỰ ĐOÁN" secondary={null} menuItems={[
          { icon: "✎", label: "Sửa race" },
          { icon: "↩", label: "Đổi race" },
        ]} />
      </div>
      <div className="ab-note">Mỗi card mọi tab dùng <b>cùng một strip</b>. Chỉ đổi: động từ primary + danh mục trong ⋯. Bề mặt luôn gọn 2 nút.</div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════ */
function ButtonConceptsCanvas() {
  return (
    <DesignCanvas>
      <DCSection id="concept-a" title="Concept A — Tiered Action Stack" subtitle="Đa sắc ngữ nghĩa · mọi nút có nhãn · vùng LÀM / QUẢN LÝ">
        <DCArtboard id="a-anatomy" label="A · Anatomy" width={400} height={560}>
          <div className="ab-pad"><ConceptA_Anatomy /></div>
        </DCArtboard>
        <DCArtboard id="a-context" label="A · In context" width={400} height={680}>
          <div className="ab-pad"><ConceptA_Context /></div>
        </DCArtboard>
      </DCSection>
      <DCSection id="concept-b" title="Concept B — Primary + Overflow Console" subtitle="Đơn sắc · một accent · ẩn dần · destructive an toàn trong ⋯">
        <DCArtboard id="b-anatomy" label="B · Anatomy" width={400} height={560}>
          <div className="ab-pad"><ConceptB_Anatomy /></div>
        </DCArtboard>
        <DCArtboard id="b-context" label="B · In context" width={400} height={620}>
          <div className="ab-pad"><ConceptB_Context /></div>
        </DCArtboard>
      </DCSection>
    </DesignCanvas>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<ButtonConceptsCanvas />);
