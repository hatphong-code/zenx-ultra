/* ZenX Ultra — PROFILE tab (Training → zenx-training.jsx, Gear → zenx-gear.jsx).
   Two compare-views: Overview (next race + settings) · Awards (race history).
   Reuses Z / za / ZI / ZBadge + window.ZDATA. Exports ZProfile({ lang, view }). */

const { useState: useScS } = React;

const PR = {
  vi: {
    pLevel: "Vận động viên Ultra · Cấp 3",
    pStats: [{ k: "Năm chạy", v: "6" }, { k: "Cuộc đua", v: "23" }, { k: "100 milers", v: "4" }],
    pSettings: ["Thiết bị & đồng bộ", "Mục tiêu mùa giải", "Đơn vị & ngôn ngữ", "Quyền riêng tư dữ liệu"],
    nextRace: "CUỘC ĐUA TỚI", days: "ngày",
    history: "LỊCH SỬ ĐUA", finished: "HOÀN THÀNH", dnf: "DNF",
    raceHistory: [
      { name: "UTMB CCC", yr: "2025", dist: "101 km", time: "22:14", res: "finished" },
      { name: "Vietnam Mountain Marathon", yr: "2025", dist: "70 km", time: "11:48", res: "rank", rank: "#14" },
      { name: "Dalat Ultra Trail", yr: "2024", dist: "100 km", time: "16:30", res: "finished" },
      { name: "Mont Blanc 90K", yr: "2024", dist: "90 km", time: "—", res: "dnf" },
    ],
  },
  en: {
    pLevel: "Ultra athlete · Tier 3",
    pStats: [{ k: "Years running", v: "6" }, { k: "Races", v: "23" }, { k: "100 milers", v: "4" }],
    pSettings: ["Devices & sync", "Season goals", "Units & language", "Data privacy"],
    nextRace: "NEXT RACE", days: "days",
    history: "RACE HISTORY", finished: "FINISHED", dnf: "DNF",
    raceHistory: [
      { name: "UTMB CCC", yr: "2025", dist: "101 km", time: "22:14", res: "finished" },
      { name: "Vietnam Mountain Marathon", yr: "2025", dist: "70 km", time: "11:48", res: "rank", rank: "#14" },
      { name: "Dalat Ultra Trail", yr: "2024", dist: "100 km", time: "16:30", res: "finished" },
      { name: "Mont Blanc 90K", yr: "2024", dist: "90 km", time: "—", res: "dnf" },
    ],
  },
};

function ZProfile({ lang = "vi", view = "overview" }) {
  const t = PR[lang];
  const D = window.ZDATA;
  const awards = view === "awards";
  return (
    <div style={{ padding: "16px 16px 0", display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 13, padding: 16 }}>
        <div style={{ width: 56, height: 56, borderRadius: "50%", border: `1.5px solid ${za(Z.ACCENT, 0.3)}`, background: `linear-gradient(135deg, ${za(Z.ACCENT, 0.32)}, ${za(Z.PURPLE, 0.32)})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, color: Z.T1, fontFamily: Z.serif, flexShrink: 0 }}>P</div>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontFamily: Z.serif, fontSize: 24, fontWeight: 400, color: Z.T1, margin: 0, lineHeight: 1 }}>{D.name}</h1>
          <div style={{ fontSize: 10.5, color: Z.MUTED, fontFamily: Z.mono, letterSpacing: "0.04em", marginTop: 6 }}>{t.pLevel}</div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
        {t.pStats.map((s, i) => (
          <div key={i} style={{ background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 10, padding: "14px 10px", display: "flex", flexDirection: "column", gap: 5, alignItems: "center" }}>
            <span style={{ fontSize: 24, fontWeight: 500, color: Z.T1, fontFamily: Z.mono, lineHeight: 1 }}>{s.v}</span>
            <span style={{ fontSize: 9.5, color: Z.MUTED, letterSpacing: "0.03em", textAlign: "center" }}>{s.k}</span>
          </div>
        ))}
      </div>

      {awards ? (
        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <window.ZSecLabel>{t.history}</window.ZSecLabel>
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {t.raceHistory.map((r, i) => {
              const dnf = r.res === "dnf";
              const badge = dnf ? { c: Z.RED, txt: t.dnf } : r.res === "rank" ? { c: Z.INDIGO, txt: r.rank } : { c: Z.GREEN, txt: t.finished };
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 10, padding: "12px 14px", opacity: dnf ? 0.72 : 1 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: Z.T1, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.name}</div>
                    <div style={{ fontSize: 10, color: Z.DIM, fontFamily: Z.mono, marginTop: 3 }}>{r.yr} · {r.dist}</div>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <div style={{ fontSize: 13, color: dnf ? Z.DIM : Z.T2, fontFamily: Z.mono }}>{r.time}</div>
                    <div style={{ marginTop: 4 }}><ZBadge color={badge.c} style={{ fontSize: 8.5 }}>{badge.txt}</ZBadge></div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <>
          <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <window.ZSecLabel>{t.nextRace}</window.ZSecLabel>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, padding: 15, gap: 12 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, color: Z.T1, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{D.race.name}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 6 }}>
                  <ZBadge color={Z.GREEN}>{D.race.tag}</ZBadge>
                  <span style={{ fontSize: 10.5, color: Z.MUTED, fontFamily: Z.mono }}>{D.race.dist} km</span>
                </div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 3, justifyContent: "flex-end" }}>
                  <span style={{ fontFamily: Z.mono, fontSize: 24, fontWeight: 500, color: Z.T1, lineHeight: 1 }}>{D.race.days}</span>
                  <span style={{ fontSize: 10, color: Z.MUTED }}>{t.days}</span>
                </div>
              </div>
            </div>
          </section>

          <div style={{ display: "flex", flexDirection: "column", background: Z.CARD, border: `1px solid ${Z.BORDER}`, borderRadius: 11, overflow: "hidden" }}>
            {t.pSettings.map((s, i) => (
              <button key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "transparent", border: "none", borderTop: i ? `1px solid ${Z.BORDER_MUTED}` : "none", padding: "14px 16px", cursor: "pointer", minHeight: 48 }}>
                <span style={{ fontSize: 13, color: Z.T1, fontFamily: Z.sans }}>{s}</span>
                <span style={{ color: Z.DIM }}>{ZI.chevron(15)}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <p style={{ textAlign: "center", fontSize: 10, color: Z.DIM, letterSpacing: "0.08em", padding: "6px 0 4px", fontFamily: Z.mono }}>MEASURE · MODEL · PREDICT · ADAPT</p>
    </div>
  );
}

window.ZProfile = ZProfile;
