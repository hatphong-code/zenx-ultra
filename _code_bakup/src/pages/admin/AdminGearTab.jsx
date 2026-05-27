// AdminGearTab.jsx
// Displays gearItemRegistry items. Read-only viewer for now — edit deferred to D4.
// Affiliate layer activation: set affiliateUrl + partnerId per product.

import { useState, useEffect } from "react";
import * as gearItemRegistryModule from "../../lib/engines/gearItemRegistry";

const CATEGORIES = ["safety", "navigation", "clothing", "hydration", "nutrition", "gear", "medical", "accessory"];

const S = {
  root: { padding: "0 0 40px" },
  toolbar: { display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" },
  filterBtn: (active) => ({
    fontSize: 10, letterSpacing: "0.13em", textTransform: "uppercase",
    padding: "4px 10px", borderRadius: 5,
    border: `1px solid ${active ? "#6C7EF0" : "#1E2D42"}`,
    background: active ? "rgba(108,126,240,0.12)" : "transparent",
    color: active ? "#6C7EF0" : "#7FA898",
    cursor: "pointer",
  }),
  count: { fontSize: 11, color: "#7FA898", letterSpacing: "0.12em", textTransform: "uppercase", marginLeft: "auto", alignSelf: "center" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 10 },
  card: {
    background: "#1E2535", border: "1px solid #1E2D42", borderRadius: 9,
    padding: "14px 16px",
  },
  cardTop: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 8 },
  itemId: { fontSize: 10, color: "#4A5E72", fontFamily: "monospace" },
  itemName: { fontSize: 13, color: "#E8F2EE", fontWeight: 500, marginBottom: 2 },
  catBadge: (cat) => {
    const colors = {
      mandatory_safety: { bg: "rgba(224,85,85,0.12)", color: "#E05555", border: "rgba(224,85,85,0.25)" },
      navigation:       { bg: "rgba(108,126,240,0.12)", color: "#6C7EF0", border: "rgba(108,126,240,0.25)" },
      nutrition:        { bg: "rgba(0,200,150,0.10)", color: "#00C896", border: "rgba(0,200,150,0.2)" },
      clothing:         { bg: "rgba(139,111,212,0.12)", color: "#8B6FD4", border: "rgba(139,111,212,0.25)" },
      recovery:         { bg: "rgba(239,159,39,0.12)", color: "#EF9F27", border: "rgba(239,159,39,0.25)" },
      optional:         { bg: "rgba(74,94,114,0.2)", color: "#7FA898", border: "rgba(74,94,114,0.3)" },
    };
    const c = colors[cat] || colors.optional;
    return {
      fontSize: 9, letterSpacing: "0.14em", textTransform: "uppercase",
      padding: "2px 7px", borderRadius: 4,
      background: c.bg, color: c.color, border: `1px solid ${c.border}`,
    };
  },
  metaRow: { display: "flex", gap: 16, marginBottom: 8, flexWrap: "wrap" },
  metaItem: { fontSize: 10, color: "#7FA898" },
  metaVal: { color: "#A0BEB6" },
  productsLabel: { fontSize: 10, color: "#4A5E72", letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 4, marginTop: 8 },
  product: {
    fontSize: 11, color: "#C8DED8", padding: "5px 8px",
    background: "rgba(255,255,255,0.03)", borderRadius: 5,
    marginBottom: 4, border: "1px solid #1E2D42",
  },
  affiliateBadge: {
    display: "inline-block", fontSize: 9, letterSpacing: "0.12em", textTransform: "uppercase",
    padding: "1px 5px", borderRadius: 3, background: "rgba(247,201,64,0.12)",
    color: "#F7C940", border: "1px solid rgba(247,201,64,0.25)", marginLeft: 6,
  },
  emptyAff: { fontSize: 10, color: "#4A5E72", fontStyle: "italic" },
};

export default function AdminGearTab() {
  const [filter, setFilter] = useState("all");
  const [items, setItems]   = useState([]);

  useEffect(() => {
    const registry =
      gearItemRegistryModule?.GEAR_ITEMS ??
      gearItemRegistryModule?.default ??
      {};
    const arr = Object.values(registry);
    setItems(arr);
  }, []);

  const filtered = filter === "all" ? items : items.filter(i => i.category === filter);

  return (
    <div style={S.root}>
      <div style={S.toolbar}>
        <button style={S.filterBtn(filter === "all")} onClick={() => setFilter("all")}>All</button>
        {CATEGORIES.map(c => (
          <button key={c} style={S.filterBtn(filter === c)} onClick={() => setFilter(c)}>
            {c.replace("_", " ")}
          </button>
        ))}
        <span style={S.count}>{filtered.length} items</span>
      </div>

      <div style={S.grid}>
        {filtered.map(item => (
          <div key={item.itemId} style={S.card}>
            <div style={S.cardTop}>
              <div>
                <div style={S.itemName}>{item.nameEn || item.itemId}</div>
                <div style={S.itemId}>{item.itemId}</div>
              </div>
              <span style={S.catBadge(item.category)}>{item.category?.replace("_", " ")}</span>
            </div>

            {item.nameVi && (
              <div style={{ fontSize: 11, color: "#7FA898", marginBottom: 6 }}>{item.nameVi}</div>
            )}

            <div style={S.metaRow}>
              {item.weightG && (
                <span style={S.metaItem}>Weight: <span style={S.metaVal}>{item.weightG}g</span></span>
              )}
              {item.isConsumable !== undefined && (
                <span style={S.metaItem}>Consumable: <span style={S.metaVal}>{item.isConsumable ? "yes" : "no"}</span></span>
              )}
              {item.checklistPriority && (
                <span style={S.metaItem}>Priority: <span style={S.metaVal}>{item.checklistPriority}</span></span>
              )}
            </div>

            <div style={S.productsLabel}>Products ({(item.products || []).length})</div>
            {(item.products || []).length === 0
              ? <div style={S.emptyAff}>No products linked</div>
              : (item.products || []).map((p, i) => (
                <div key={i} style={S.product}>
                  <span>{p.brand} {p.model}</span>
                  {p.priceVnd && <span style={{ color: "#7FA898", marginLeft: 8 }}>
                    {(p.priceVnd / 1000).toFixed(0)}k VND
                  </span>}
                  {p.affiliateUrl
                    ? <span style={S.affiliateBadge}>AFFILIATE</span>
                    : <span style={{ ...S.affiliateBadge, background: "rgba(74,94,114,0.15)", color: "#4A5E72", border: "1px solid rgba(74,94,114,0.2)" }}>no link</span>
                  }
                </div>
              ))
            }
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <div style={{ fontSize: 12, color: "#4A5E72", padding: "24px 0" }}>
          No items in registry. Check gearItemRegistry.js is imported correctly.
        </div>
      )}
    </div>
  );
}
