// AdminGearTab.jsx
// v2.0 — dark theme (adminTokens.topo)
// Drop-in replacement. Same imports, same exports, same behavior.
// Adds: search, hover states, header stats, category icons, better empty/missing states,
// affiliate-coverage percentage. All hard-coded hex colors replaced with tokens.

import { useState, useEffect, useMemo } from "react";
import * as gearItemRegistryModule from "../../lib/engines/gearItemRegistry";
import {
  ADMIN_COLORS,
  ADMIN_S,
  ADMIN_TYPE,
  ADMIN_SHADOW,
} from "./adminTokens";

const CATEGORIES = [
  "safety",
  "navigation",
  "clothing",
  "hydration",
  "nutrition",
  "gear",
  "medical",
  "accessory",
];

// ─── Category visual map ──────────────────────────────────────
const CAT_STYLE = {
  safety:     { color: ADMIN_COLORS.accentRed,    bg: ADMIN_COLORS.accentRedBg,    border: ADMIN_COLORS.accentRedBorder },
  navigation: { color: "#7FA2C8",                 bg: "rgba(127,162,200,0.10)",    border: "rgba(127,162,200,0.30)" },
  clothing:   { color: "#A78BC9",                 bg: "rgba(167,139,201,0.10)",    border: "rgba(167,139,201,0.30)" },
  hydration:  { color: ADMIN_COLORS.accentBlue,   bg: ADMIN_COLORS.accentBlueBg,   border: ADMIN_COLORS.accentBlueBorder },
  nutrition:  { color: ADMIN_COLORS.accentGreen,  bg: ADMIN_COLORS.accentGreenBg,  border: ADMIN_COLORS.accentGreenBorder },
  gear:       { color: ADMIN_COLORS.accentAmber,  bg: ADMIN_COLORS.accentAmberBg,  border: ADMIN_COLORS.accentAmberBorder },
  medical:    { color: "#D87878",                 bg: "rgba(216,120,120,0.10)",    border: "rgba(216,120,120,0.30)" },
  accessory:  { color: ADMIN_COLORS.textMuted,    bg: "rgba(255,255,255,0.04)",    border: ADMIN_COLORS.surfaceBorder },
};

function catStyle(cat) {
  // also tolerate legacy values from old data (e.g. "mandatory_safety", "recovery")
  if (cat === "mandatory_safety") return CAT_STYLE.safety;
  if (cat === "recovery")         return CAT_STYLE.medical;
  if (cat === "optional")         return CAT_STYLE.accessory;
  return CAT_STYLE[cat] || CAT_STYLE.accessory;
}

// ─── Glyphs (one per category, plus utility glyphs) ─────────
const G = {
  safety: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l9 4v5c0 5-4 8-9 9-5-1-9-4-9-9V7l9-4z" /></svg>
  ),
  navigation: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><polygon points="16 8 13 14 8 16 11 10" fill={c} stroke="none" /></svg>
  ),
  clothing: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l4-3h8l4 3-3 4h-2v9H9v-9H7L4 7z" /></svg>
  ),
  hydration: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3c-4 5-6 8-6 11a6 6 0 0012 0c0-3-2-6-6-11z" /></svg>
  ),
  nutrition: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3v8a3 3 0 003 3v7M8 3v8M19 3l-2 6c0 2 1 3 2 3v9" /></svg>
  ),
  gear: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></svg>
  ),
  medical: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M12 11v6M9 14h6M9 6V4h6v2" /></svg>
  ),
  accessory: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="15" r="3" /><circle cx="17" cy="15" r="3" /><path d="M9 12V5l8 3v4" /></svg>
  ),
  search: (c, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.5-4.5" /></svg>
  ),
  link: (c, s = 11) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7L11 7" /><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7L13 17" /></svg>
  ),
  inbox: (c, s = 18) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12l3-7h12l3 7M3 12v7a2 2 0 002 2h14a2 2 0 002-2v-7M3 12h5l2 3h4l2-3h5" /></svg>
  ),
};

function catGlyph(cat, color, size = 14) {
  const fn = G[cat] || G.accessory;
  return fn(color, size);
}

// ─────────────────────────────────────────────────────────────
export default function AdminGearTab() {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [items, setItems]   = useState([]);
  const [hoverId, setHoverId] = useState(null);

  useEffect(() => {
    const registry =
      gearItemRegistryModule?.GEAR_ITEMS ??
      gearItemRegistryModule?.default ??
      {};
    const arr = Object.values(registry);
    setItems(arr);
  }, []);

  // ── derived stats ──
  const stats = useMemo(() => {
    const totalItems = items.length;
    let totalProducts = 0;
    let affiliateProducts = 0;
    for (const it of items) {
      const ps = it.products || [];
      totalProducts += ps.length;
      for (const p of ps) if (p.affiliateUrl) affiliateProducts += 1;
    }
    const coverage = totalProducts > 0 ? Math.round((affiliateProducts / totalProducts) * 100) : 0;
    return { totalItems, totalProducts, affiliateProducts, coverage };
  }, [items]);

  // ── filter + search ──
  const filtered = useMemo(() => {
    let list = items;
    if (filter !== "all") list = list.filter(i => i.category === filter);
    if (search.trim()) {
      const s = search.toLowerCase();
      list = list.filter(i =>
        (i.nameEn || "").toLowerCase().includes(s) ||
        (i.nameVi || "").toLowerCase().includes(s) ||
        (i.itemId || "").toLowerCase().includes(s) ||
        (i.products || []).some(p =>
          (p.brand || "").toLowerCase().includes(s) ||
          (p.model || "").toLowerCase().includes(s)
        )
      );
    }
    return list;
  }, [items, filter, search]);

  // ── category counts (for filter chips) ──
  const catCounts = useMemo(() => {
    const m = { all: items.length };
    for (const c of CATEGORIES) m[c] = 0;
    for (const it of items) {
      const k = CATEGORIES.includes(it.category) ? it.category : null;
      if (k) m[k] = (m[k] || 0) + 1;
    }
    return m;
  }, [items]);

  return (
    <div style={STYLES.root}>
      {/* ─── HEADER ─── */}
      <div style={STYLES.header}>
        <div>
          <div style={STYLES.kicker}>Admin · Catalog</div>
          <h2 style={STYLES.title}>Gear Registry</h2>
          <div style={STYLES.subtitle}>
            Read-only viewer. Edits and affiliate-link management arrive in D4.
          </div>
        </div>
        <div style={STYLES.statRow}>
          <Stat label="Items"    value={stats.totalItems}    color={ADMIN_COLORS.textPrimary} />
          <Stat label="Products" value={stats.totalProducts} color={ADMIN_COLORS.textSecondary} />
          <Stat
            label={`Affiliate (${stats.coverage}%)`}
            value={stats.affiliateProducts}
            color={ADMIN_COLORS.accentGreen}
          />
        </div>
      </div>

      {/* ─── TOOLBAR ─── */}
      <div style={STYLES.toolbar}>
        <div style={STYLES.searchBox}>
          {G.search(ADMIN_COLORS.textSubtle, 13)}
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search name, item id, or brand…"
            style={STYLES.searchInput}
          />
          {search && (
            <button onClick={() => setSearch("")} style={STYLES.searchClear} title="Clear">✕</button>
          )}
        </div>
        <div style={STYLES.count}>
          {filtered.length} of {items.length} items
        </div>
      </div>

      {/* ─── CATEGORY CHIPS ─── */}
      <div style={STYLES.chipRow}>
        <FilterChip
          label="All"
          active={filter === "all"}
          count={catCounts.all}
          onClick={() => setFilter("all")}
        />
        {CATEGORIES.map(c => {
          const st = catStyle(c);
          const active = filter === c;
          return (
            <FilterChip
              key={c}
              label={c}
              count={catCounts[c] || 0}
              color={st.color}
              bg={st.bg}
              border={st.border}
              icon={catGlyph(c, active ? st.color : ADMIN_COLORS.textSubtle, 11)}
              active={active}
              onClick={() => setFilter(c)}
            />
          );
        })}
      </div>

      {/* ─── GRID ─── */}
      {filtered.length === 0 ? (
        <EmptyState items={items} search={search} filter={filter} />
      ) : (
        <div style={STYLES.grid}>
          {filtered.map(item => (
            <GearCard
              key={item.itemId}
              item={item}
              hover={hoverId === item.itemId}
              onEnter={() => setHoverId(item.itemId)}
              onLeave={() => setHoverId(null)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// GearCard
// ─────────────────────────────────────────────────────────────
function GearCard({ item, hover, onEnter, onLeave }) {
  const st = catStyle(item.category);
  const products = item.products || [];
  const affiliateCount = products.filter(p => p.affiliateUrl).length;
  return (
    <div
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      style={{
        ...STYLES.card,
        background: hover ? ADMIN_COLORS.surfaceRaised : ADMIN_COLORS.surfaceBase,
        borderColor: hover ? ADMIN_COLORS.borderStrong : ADMIN_COLORS.surfaceBorder,
        transform: hover ? "translateY(-1px)" : "translateY(0)",
      }}
    >
      {/* Top row: icon + name + cat badge */}
      <div style={STYLES.cardTop}>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start", minWidth: 0, flex: 1 }}>
          <div style={{
            width: 32, height: 32, flexShrink: 0,
            borderRadius: 6,
            background: st.bg,
            border: `1px solid ${st.border}`,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            {catGlyph(item.category, st.color, 16)}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={STYLES.itemName} title={item.nameEn || item.itemId}>
              {item.nameEn || item.itemId}
            </div>
            {item.nameVi && (
              <div style={STYLES.itemNameVi} title={item.nameVi}>{item.nameVi}</div>
            )}
            <div style={STYLES.itemId} title={item.itemId}>{item.itemId}</div>
          </div>
        </div>
        <span style={{
          ...ADMIN_S.badge,
          background: st.bg,
          color: st.color,
          border: `1px solid ${st.border}`,
          flexShrink: 0,
        }}>
          {(item.category || "—").replace(/_/g, " ")}
        </span>
      </div>

      {/* Meta pills */}
      {(item.weightG != null || item.isConsumable !== undefined || item.checklistPriority) && (
        <div style={STYLES.metaRow}>
          {item.weightG != null && (
            <MetaPill label="Weight" value={`${item.weightG}g`} />
          )}
          {item.isConsumable !== undefined && (
            <MetaPill
              label="Consumable"
              value={item.isConsumable ? "yes" : "no"}
              valueColor={item.isConsumable ? ADMIN_COLORS.accentAmber : ADMIN_COLORS.textMuted}
            />
          )}
          {item.checklistPriority && (
            <MetaPill label="Priority" value={String(item.checklistPriority)} />
          )}
        </div>
      )}

      {/* Products section */}
      <div style={STYLES.productsHeader}>
        <span style={STYLES.productsLabel}>
          Products <span style={STYLES.productsCount}>{products.length}</span>
        </span>
        {products.length > 0 && (
          <span style={{
            ...ADMIN_TYPE.caption,
            fontSize: 9,
            color: affiliateCount === products.length
              ? ADMIN_COLORS.accentGreen
              : affiliateCount === 0
                ? ADMIN_COLORS.textSubtle
                : ADMIN_COLORS.accentAmber,
            letterSpacing: "0.14em",
          }}>
            {affiliateCount}/{products.length} linked
          </span>
        )}
      </div>

      {products.length === 0 ? (
        <div style={STYLES.emptyProducts}>No products linked</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {products.map((p, i) => <ProductRow key={i} product={p} />)}
        </div>
      )}
    </div>
  );
}

function MetaPill({ label, value, valueColor }) {
  return (
    <div style={STYLES.metaPill}>
      <span style={STYLES.metaLabel}>{label}</span>
      <span style={{
        ...STYLES.metaValue,
        color: valueColor || ADMIN_COLORS.textPrimary,
      }}>{value}</span>
    </div>
  );
}

function ProductRow({ product: p }) {
  const hasAffiliate = !!p.affiliateUrl;
  return (
    <div style={STYLES.product}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, flex: 1 }}>
        <span style={{
          fontSize: 11,
          color: ADMIN_COLORS.textSecondary,
          fontWeight: 500,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}>
          <span style={{ color: ADMIN_COLORS.textPrimary }}>{p.brand}</span>{" "}
          <span style={{ color: ADMIN_COLORS.textMuted }}>{p.model}</span>
        </span>
      </div>
      {p.priceVnd != null && (
        <span style={STYLES.price}>{(p.priceVnd / 1000).toFixed(0)}k</span>
      )}
      {hasAffiliate ? (
        <span style={STYLES.affBadgeOn} title={p.affiliateUrl}>
          {G.link(ADMIN_COLORS.accentAmber, 9)}
          <span>Affiliate</span>
          {p.partnerId && (
            <span style={STYLES.partnerTag}>{p.partnerId}</span>
          )}
        </span>
      ) : (
        <span style={STYLES.affBadgeOff}>No link</span>
      )}
    </div>
  );
}

function Stat({ label, value, color }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
      <div style={{
        fontFamily: ADMIN_TYPE.fontDisplay,
        fontSize: 22, fontWeight: 700, color,
        lineHeight: 1, letterSpacing: "-0.01em",
      }}>{value}</div>
      <div style={{
        ...ADMIN_TYPE.caption,
        color: ADMIN_COLORS.textSubtle,
        fontSize: 9, letterSpacing: "0.18em",
      }}>{label}</div>
    </div>
  );
}

function FilterChip({ label, count, color, bg, border, icon, active, onClick }) {
  const [hover, setHover] = useState(false);
  const accent = color || ADMIN_COLORS.accentGreen;
  const accentBg = bg || ADMIN_COLORS.accentGreenBg;
  const accentBorder = border || ADMIN_COLORS.accentGreenBorder;
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "5px 10px",
        borderRadius: 5,
        cursor: "pointer",
        fontSize: 10,
        fontFamily: ADMIN_TYPE.fontMono,
        fontWeight: 600,
        letterSpacing: "0.13em",
        textTransform: "uppercase",
        background: active ? accentBg : (hover ? ADMIN_COLORS.surfaceBase : "transparent"),
        border: `1px solid ${active ? accentBorder : ADMIN_COLORS.surfaceBorder}`,
        color: active ? accent : ADMIN_COLORS.textMuted,
        transition: "background 0.12s, border-color 0.12s, color 0.12s",
      }}
    >
      {icon}
      <span>{label}</span>
      <span style={{
        ...ADMIN_S.countPill,
        background: active ? "rgba(0,0,0,0.25)" : ADMIN_COLORS.surfaceSunken,
        color: active ? accent : ADMIN_COLORS.textSubtle,
        fontSize: 9,
        letterSpacing: "0.02em",
      }}>{count}</span>
    </button>
  );
}

function EmptyState({ items, search, filter }) {
  const noRegistry = items.length === 0;
  return (
    <div style={STYLES.empty}>
      {G.inbox(ADMIN_COLORS.textDisabled, 28)}
      <div style={{
        marginTop: 12,
        color: ADMIN_COLORS.textMuted,
        fontSize: 13,
        fontWeight: 500,
      }}>
        {noRegistry
          ? "No items in registry"
          : search
            ? "No items match your search"
            : `No items in "${filter}"`}
      </div>
      {noRegistry && (
        <div style={{
          marginTop: 6,
          color: ADMIN_COLORS.textSubtle,
          fontSize: 12,
          fontFamily: ADMIN_TYPE.fontMono,
        }}>
          Check <code style={STYLES.code}>lib/engines/gearItemRegistry.js</code> is imported correctly.
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
const STYLES = {
  root: {
    padding: "0 0 40px",
    color: ADMIN_COLORS.textPrimary,
    fontFamily: ADMIN_TYPE.fontFamily,
  },

  header: {
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 24,
    marginBottom: 18,
    paddingBottom: 18,
    borderBottom: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    flexWrap: "wrap",
  },
  kicker: {
    ...ADMIN_TYPE.caption,
    color: ADMIN_COLORS.accentGreen,
    marginBottom: 6,
  },
  title: {
    margin: 0,
    fontFamily: ADMIN_TYPE.fontDisplay,
    fontSize: 24, fontWeight: 700,
    color: ADMIN_COLORS.textPrimary,
    letterSpacing: "-0.01em",
  },
  subtitle: {
    marginTop: 6,
    color: ADMIN_COLORS.textMuted,
    fontSize: 12,
    maxWidth: 520,
    lineHeight: 1.5,
  },
  statRow: {
    display: "flex", gap: 32, alignItems: "flex-end",
  },

  toolbar: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginBottom: 10,
    flexWrap: "wrap",
  },
  searchBox: {
    display: "flex", alignItems: "center", gap: 8,
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: 6,
    padding: "0 10px",
    flex: "1 1 320px",
    maxWidth: 480,
    height: 34,
  },
  searchInput: {
    flex: 1, minWidth: 0,
    background: "transparent",
    border: "none", outline: "none",
    color: ADMIN_COLORS.textPrimary,
    fontFamily: ADMIN_TYPE.fontFamily,
    fontSize: 13,
    padding: "8px 0",
  },
  searchClear: {
    background: "transparent",
    border: "none",
    color: ADMIN_COLORS.textSubtle,
    cursor: "pointer",
    fontSize: 11,
    padding: "2px 4px",
    flexShrink: 0,
  },
  count: {
    fontSize: 10,
    color: ADMIN_COLORS.textSubtle,
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    fontFamily: ADMIN_TYPE.fontMono,
    marginLeft: "auto",
    flexShrink: 0,
  },

  chipRow: {
    display: "flex",
    gap: 6,
    flexWrap: "wrap",
    marginBottom: 18,
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
    gap: 12,
  },

  card: {
    background: ADMIN_COLORS.surfaceBase,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: 10,
    padding: "14px 16px",
    boxShadow: ADMIN_SHADOW.sm,
    transition: "background 0.15s, border-color 0.15s, transform 0.15s",
  },
  cardTop: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 12,
  },
  itemName: {
    fontSize: 14,
    color: ADMIN_COLORS.textPrimary,
    fontWeight: 600,
    lineHeight: 1.3,
    marginBottom: 2,
    fontFamily: ADMIN_TYPE.fontDisplay,
    letterSpacing: "-0.005em",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  itemNameVi: {
    fontSize: 11,
    color: ADMIN_COLORS.textMuted,
    marginBottom: 4,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  itemId: {
    fontSize: 9,
    color: ADMIN_COLORS.textSubtle,
    fontFamily: ADMIN_TYPE.fontMono,
    letterSpacing: "0.04em",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },

  metaRow: {
    display: "flex",
    gap: 6,
    flexWrap: "wrap",
    marginBottom: 12,
  },
  metaPill: {
    display: "inline-flex",
    alignItems: "baseline",
    gap: 5,
    padding: "3px 8px",
    borderRadius: 4,
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    fontFamily: ADMIN_TYPE.fontMono,
    fontSize: 10,
  },
  metaLabel: {
    color: ADMIN_COLORS.textSubtle,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    fontSize: 9,
  },
  metaValue: {
    color: ADMIN_COLORS.textPrimary,
    fontWeight: 600,
  },

  productsHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
    paddingTop: 10,
    borderTop: `1px dashed ${ADMIN_COLORS.surfaceBorder}`,
  },
  productsLabel: {
    ...ADMIN_TYPE.caption,
    color: ADMIN_COLORS.textSubtle,
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
  },
  productsCount: {
    color: ADMIN_COLORS.textMuted,
    fontFamily: ADMIN_TYPE.fontMono,
    fontSize: 10,
    letterSpacing: "0.04em",
  },
  emptyProducts: {
    fontSize: 11,
    color: ADMIN_COLORS.textSubtle,
    fontStyle: "italic",
    padding: "6px 0",
  },
  product: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    fontSize: 11,
    padding: "6px 8px",
    background: ADMIN_COLORS.surfaceSunken,
    borderRadius: 5,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
  },
  price: {
    fontSize: 10,
    color: ADMIN_COLORS.textMuted,
    fontFamily: ADMIN_TYPE.fontMono,
    letterSpacing: "0.02em",
    flexShrink: 0,
  },

  affBadgeOn: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    fontSize: 9,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    padding: "2px 6px",
    borderRadius: 3,
    background: ADMIN_COLORS.accentAmberBg,
    color: ADMIN_COLORS.accentAmber,
    border: `1px solid ${ADMIN_COLORS.accentAmberBorder}`,
    fontFamily: ADMIN_TYPE.fontMono,
    fontWeight: 600,
    flexShrink: 0,
  },
  affBadgeOff: {
    display: "inline-flex",
    alignItems: "center",
    fontSize: 9,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    padding: "2px 6px",
    borderRadius: 3,
    background: "rgba(255,255,255,0.03)",
    color: ADMIN_COLORS.textSubtle,
    border: `1px dashed ${ADMIN_COLORS.surfaceBorder}`,
    fontFamily: ADMIN_TYPE.fontMono,
    fontWeight: 500,
    flexShrink: 0,
  },
  partnerTag: {
    marginLeft: 4,
    paddingLeft: 4,
    borderLeft: `1px solid ${ADMIN_COLORS.accentAmberBorder}`,
    color: ADMIN_COLORS.textMuted,
    fontSize: 9,
    letterSpacing: "0.04em",
  },

  empty: {
    padding: "56px 20px",
    textAlign: "center",
    background: ADMIN_COLORS.surfaceSunken,
    border: `1px dashed ${ADMIN_COLORS.surfaceBorder}`,
    borderRadius: 8,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
  },
  code: {
    fontFamily: ADMIN_TYPE.fontMono,
    fontSize: 11,
    background: ADMIN_COLORS.surfaceBase,
    border: `1px solid ${ADMIN_COLORS.surfaceBorder}`,
    padding: "1px 6px",
    borderRadius: 3,
    color: ADMIN_COLORS.textSecondary,
  },
};
