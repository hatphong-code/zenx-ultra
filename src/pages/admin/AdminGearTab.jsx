// AdminGearTab.jsx
// v3.0 — Gear Registry CRUD (D3-Admin-Fix2)
// Design: adminTokens.topo (unchanged from v2.0)
// Architecture:
//   - Source of truth: Firestore gearItems/{itemId} (via adminDb)
//   - Fallback: gearItemRegistry.js if db unavailable
//   - UI: grid view (unchanged) + slide-in drawer for create/edit/products

import { useState, useEffect, useMemo, useCallback } from "react";
import * as gearItemRegistryModule from "../../lib/engines/gearItemRegistry";
import {
  listGearItemsAdmin,
  createGearItemAdmin,
  updateGearItemAdmin,
  deleteGearItemAdmin,
  addGearProductAdmin,
  updateGearProductAdmin,
  deleteGearProductAdmin,
} from "../../lib/db/adminDb";
import {
  ADMIN_COLORS,
  ADMIN_S,
  ADMIN_TYPE,
  ADMIN_SHADOW,
} from "./adminTokens";

// ─── Constants ────────────────────────────────────────────────────

const CATEGORIES = [
  "safety", "navigation", "clothing", "hydration",
  "nutrition", "gear", "medical", "accessory",
];

const USAGE_CONTEXTS = [
  "day_race", "night_race", "multiday",
  "hot", "cold", "wet", "technical",
];

const EMPTY_ITEM = {
  nameEn: "", nameVi: "", category: "gear",
  description: "", descriptionVi: "",
  weightG: "", isConsumable: false,
  checklistPriority: "", usageContext: [],
  products: [],
};

const EMPTY_PRODUCT = {
  brand: "", model: "", priceVnd: "",
  affiliateUrl: "", partnerId: "", notes: "",
};

// ─── Category visual map (unchanged from v2.0) ───────────────────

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
  if (cat === "mandatory_safety") return CAT_STYLE.safety;
  if (cat === "recovery")         return CAT_STYLE.medical;
  if (cat === "optional")         return CAT_STYLE.accessory;
  return CAT_STYLE[cat] || CAT_STYLE.accessory;
}

// ─── Glyphs (unchanged from v2.0 + new icons) ───────────────────

const G = {
  safety:     (c, s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l9 4v5c0 5-4 8-9 9-5-1-9-4-9-9V7l9-4z"/></svg>,
  navigation: (c, s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="16 8 13 14 8 16 11 10" fill={c} stroke="none"/></svg>,
  clothing:   (c, s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l4-3h8l4 3-3 4h-2v9H9v-9H7L4 7z"/></svg>,
  hydration:  (c, s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3c-4 5-6 8-6 11a6 6 0 0012 0c0-3-2-6-6-11z"/></svg>,
  nutrition:  (c, s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3v8a3 3 0 003 3v7M8 3v8M19 3l-2 6c0 2 1 3 2 3v9"/></svg>,
  gear:       (c, s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>,
  medical:    (c, s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M12 11v6M9 14h6M9 6V4h6v2"/></svg>,
  accessory:  (c, s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="15" r="3"/><circle cx="17" cy="15" r="3"/><path d="M9 12V5l8 3v4"/></svg>,
  search:     (c, s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.5-4.5"/></svg>,
  link:       (c, s=11) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7L11 7"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7L13 17"/></svg>,
  inbox:      (c, s=18) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12l3-7h12l3 7M3 12v7a2 2 0 002 2h14a2 2 0 002-2v-7M3 12h5l2 3h4l2-3h5"/></svg>,
  plus:       (c, s=13) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>,
  edit:       (c, s=13) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
  trash:      (c, s=13) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6M9 6V4h6v2"/></svg>,
  close:      (c, s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>,
};

function catGlyph(cat, color, size=14) {
  const fn = G[cat] || G.accessory;
  return fn(color, size);
}

// ─── Small shared components (unchanged from v2.0) ───────────────

function MetaPill({ label, value, valueColor }) {
  return (
    <div style={STYLES.metaPill}>
      <span style={STYLES.metaLabel}>{label}</span>
      <span style={{ ...STYLES.metaValue, color: valueColor || ADMIN_COLORS.textPrimary }}>{value}</span>
    </div>
  );
}

function Stat({ label, value, color }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap: "var(--z-space-05)" }}>
      <div style={{ fontFamily:ADMIN_TYPE.fontDisplay, fontSize:22, fontWeight:700, color, lineHeight:1, letterSpacing:"-0.01em" }}>{value}</div>
      <div style={{ ...ADMIN_TYPE.caption, color:ADMIN_COLORS.textSubtle, fontSize:9, letterSpacing:"0.18em" }}>{label}</div>
    </div>
  );
}

function FilterChip({ label, count, color, bg, border, icon, active, onClick }) {
  const [hover, setHover] = useState(false);
  const accent = color || ADMIN_COLORS.accentGreen;
  const accentBg = bg || ADMIN_COLORS.accentGreenBg;
  const accentBorder = border || ADMIN_COLORS.accentGreenBorder;
  return (
    <button onClick={onClick} onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}
      style={{
        display:"inline-flex", alignItems:"center", gap: "var(--z-space-15)", padding: "var(--z-space-15) var(--z-space-25)", borderRadius: "var(--z-radius-sm)",
        cursor:"pointer", fontSize:10, fontFamily:ADMIN_TYPE.fontMono, fontWeight:600,
        letterSpacing:"0.13em", textTransform:"uppercase",
        background: active ? accentBg : (hover ? ADMIN_COLORS.surfaceBase : "transparent"),
        border: `1px solid ${active ? accentBorder : ADMIN_COLORS.surfaceBorder}`,
        color: active ? accent : ADMIN_COLORS.textMuted,
        transition:"background 0.12s, border-color 0.12s, color 0.12s",
      }}>
      {icon}
      <span>{label}</span>
      <span style={{ ...ADMIN_S.countPill, background: active?"rgba(0,0,0,0.25)":ADMIN_COLORS.surfaceSunken, color: active?accent:ADMIN_COLORS.textSubtle, fontSize:9, letterSpacing:"0.02em" }}>{count}</span>
    </button>
  );
}

function EmptyState({ items, search, filter }) {
  const noRegistry = items.length === 0;
  return (
    <div style={STYLES.empty}>
      {G.inbox(ADMIN_COLORS.textDisabled, 28)}
      <div style={{ marginTop: "var(--z-space-3)", color:ADMIN_COLORS.textMuted, fontSize:13, fontWeight:500 }}>
        {noRegistry ? "No items in registry" : search ? "No items match your search" : `No items in "${filter}"`}
      </div>
      {noRegistry && (
        <div style={{ marginTop: "var(--z-space-15)", color:ADMIN_COLORS.textSubtle, fontSize:12, fontFamily:ADMIN_TYPE.fontMono }}>
          Add your first item with the <strong style={{ color:ADMIN_COLORS.accentGreen }}>+ New Item</strong> button.
        </div>
      )}
    </div>
  );
}

// ─── ProductRow ───────────────────────────────────────────────────

function ProductRow({ product:p, onEdit, onDelete }) {
  const hasAffiliate = !!p.affiliateUrl;
  return (
    <div style={{ ...STYLES.product, alignItems:"center" }}>
      <div style={{ flex:1, minWidth:0, display:"flex", alignItems:"center", gap: "var(--z-space-1)" }}>
        <span style={{ fontSize:11, color:ADMIN_COLORS.textPrimary, fontWeight:500, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
          {p.brand}
        </span>{" "}
        <span style={{ fontSize:11, color:ADMIN_COLORS.textMuted, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{p.model}</span>
      </div>
      {p.priceVnd != null && p.priceVnd !== "" && (
        <span style={STYLES.price}>{(Number(p.priceVnd)/1000).toFixed(0)}k</span>
      )}
      {hasAffiliate ? (
        <span style={STYLES.affBadgeOn} title={p.affiliateUrl}>
          {G.link(ADMIN_COLORS.accentAmber, 9)}<span>Affiliate</span>
          {p.partnerId && <span style={STYLES.partnerTag}>{p.partnerId}</span>}
        </span>
      ) : (
        <span style={STYLES.affBadgeOff}>No link</span>
      )}
      {onEdit && (
        <button style={STYLES.iconBtn} onClick={onEdit} title="Edit">
          {G.edit(ADMIN_COLORS.textSubtle, 11)}
        </button>
      )}
      {onDelete && (
        <button style={{ ...STYLES.iconBtn }} onClick={onDelete} title="Delete">
          {G.trash(ADMIN_COLORS.accentRed, 11)}
        </button>
      )}
    </div>
  );
}

// ─── GearCard (unchanged visual, + onClick) ──────────────────────

function GearCard({ item, hover, onEnter, onLeave, onClick }) {
  const st = catStyle(item.category);
  const products = item.products || [];
  const affiliateCount = products.filter(p => p.affiliateUrl).length;
  return (
    <div onMouseEnter={onEnter} onMouseLeave={onLeave} onClick={onClick}
      style={{
        ...STYLES.card, cursor:"pointer",
        background: hover ? ADMIN_COLORS.surfaceRaised : ADMIN_COLORS.surfaceBase,
        borderColor: hover ? ADMIN_COLORS.borderStrong : ADMIN_COLORS.surfaceBorder,
        transform: hover ? "translateY(-1px)" : "translateY(0)",
      }}>
      <div style={STYLES.cardTop}>
        <div style={{ display:"flex", gap: "var(--z-space-25)", alignItems:"flex-start", minWidth:0, flex:1 }}>
          <div style={{ width:32, height:32, flexShrink:0, borderRadius: "var(--z-radius-sm)", background:st.bg, border:`1px solid ${st.border}`, display:"flex", alignItems:"center", justifyContent:"center" }}>
            {catGlyph(item.category, st.color, 16)}
          </div>
          <div style={{ minWidth:0, flex:1 }}>
            <div style={STYLES.itemName} title={item.nameEn || item.itemId}>{item.nameEn || item.itemId || item.id}</div>
            {item.nameVi && <div style={STYLES.itemNameVi} title={item.nameVi}>{item.nameVi}</div>}
            <div style={STYLES.itemId} title={item.itemId || item.id}>{item.itemId || item.id}</div>
          </div>
        </div>
        <span style={{ ...ADMIN_S.badge, background:st.bg, color:st.color, border:`1px solid ${st.border}`, flexShrink:0 }}>
          {(item.category || "—").replace(/_/g," ")}
        </span>
      </div>

      {(item.weightG != null || item.isConsumable !== undefined || item.checklistPriority) && (
        <div style={STYLES.metaRow}>
          {item.weightG != null && item.weightG !== "" && <MetaPill label="Weight" value={`${item.weightG}g`}/>}
          {item.isConsumable !== undefined && <MetaPill label="Consumable" value={item.isConsumable?"yes":"no"} valueColor={item.isConsumable?ADMIN_COLORS.accentAmber:ADMIN_COLORS.textMuted}/>}
          {item.checklistPriority && <MetaPill label="Priority" value={String(item.checklistPriority)}/>}
        </div>
      )}

      <div style={STYLES.productsHeader}>
        <span style={STYLES.productsLabel}>Products <span style={STYLES.productsCount}>{products.length}</span></span>
        {products.length > 0 && (
          <span style={{ ...ADMIN_TYPE.caption, fontSize:9, letterSpacing:"0.14em",
            color: affiliateCount===products.length ? ADMIN_COLORS.accentGreen : affiliateCount===0 ? ADMIN_COLORS.textSubtle : ADMIN_COLORS.accentAmber }}>
            {affiliateCount}/{products.length} linked
          </span>
        )}
      </div>

      {products.length === 0 ? (
        <div style={STYLES.emptyProducts}>No products linked</div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap: "var(--z-space-1)" }}>
          {products.map((p,i) => <ProductRow key={p.id||i} product={p}/>)}
        </div>
      )}
    </div>
  );
}

// ─── ProductForm ──────────────────────────────────────────────────

function ProductForm({ initial, onSave, onCancel, saving }) {
  const [form, setForm] = useState({ ...EMPTY_PRODUCT, ...initial });
  const set = (k,v) => setForm(f => ({ ...f, [k]:v }));
  return (
    <div style={{ background:ADMIN_COLORS.surfaceSunken, border:`1px solid ${ADMIN_COLORS.accentAmberBorder}`, borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-35)", marginBottom: "var(--z-space-25)" }}>
      <div style={STYLES.formRow2}>
        <div>
          <div style={STYLES.fieldLabel}>Brand *</div>
          <input style={STYLES.input} value={form.brand} onChange={e=>set("brand",e.target.value)} placeholder="e.g. Salomon"/>
        </div>
        <div>
          <div style={STYLES.fieldLabel}>Model *</div>
          <input style={STYLES.input} value={form.model} onChange={e=>set("model",e.target.value)} placeholder="e.g. S/LAB Ultra 3"/>
        </div>
      </div>
      <div style={STYLES.formRow2}>
        <div>
          <div style={STYLES.fieldLabel}>Price (VND)</div>
          <input style={STYLES.input} type="number" value={form.priceVnd} onChange={e=>set("priceVnd",e.target.value)} placeholder="3500000"/>
        </div>
        <div>
          <div style={STYLES.fieldLabel}>Partner ID</div>
          <input style={STYLES.input} value={form.partnerId} onChange={e=>set("partnerId",e.target.value)} placeholder="optional"/>
        </div>
      </div>
      <div style={{ marginBottom: "var(--z-space-25)" }}>
        <div style={STYLES.fieldLabel}>Affiliate URL</div>
        <input style={STYLES.input} value={form.affiliateUrl} onChange={e=>set("affiliateUrl",e.target.value)} placeholder="https://..."/>
      </div>
      <div style={{ marginBottom: "var(--z-space-3)" }}>
        <div style={STYLES.fieldLabel}>Notes</div>
        <input style={STYLES.input} value={form.notes} onChange={e=>set("notes",e.target.value)} placeholder="optional"/>
      </div>
      <div style={{ display:"flex", gap: "var(--z-space-2)", justifyContent:"flex-end" }}>
        <button style={STYLES.btnGhost} onClick={onCancel}>Cancel</button>
        <button
          style={{ ...STYLES.btnAccentAmber, opacity:(saving||!form.brand||!form.model)?0.5:1 }}
          onClick={()=>onSave(form)} disabled={saving||!form.brand||!form.model}>
          {saving?"Saving…":"Save Product"}
        </button>
      </div>
    </div>
  );
}

// ─── ItemDrawer ───────────────────────────────────────────────────

function ItemDrawer({ db, item, isNew, onClose, onSaved, onDeleted }) {
  const [mode, setMode]                 = useState(isNew?"edit":"view");
  const [form, setForm]                 = useState(item?{...EMPTY_ITEM,...item}:{...EMPTY_ITEM});
  const [saving, setSaving]             = useState(false);
  const [deleting, setDeleting]         = useState(false);
  const [addingProduct, setAddingProduct] = useState(false);
  const [editingProdId, setEditingProdId] = useState(null);
  const [prodSaving, setProdSaving]     = useState(false);
  const [error, setError]               = useState(null);

  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  const toggleCtx = (ctx) => {
    const arr = form.usageContext||[];
    set("usageContext", arr.includes(ctx)?arr.filter(x=>x!==ctx):[...arr,ctx]);
  };

  const buildPayload = () => ({
    nameEn: form.nameEn, nameVi: form.nameVi||"",
    category: form.category,
    description: form.description||"", descriptionVi: form.descriptionVi||"",
    weightG: form.weightG!==""?Number(form.weightG):null,
    isConsumable: !!form.isConsumable,
    checklistPriority: form.checklistPriority!==""?Number(form.checklistPriority):null,
    usageContext: form.usageContext||[],
  });

  const handleSave = async () => {
    if (!form.nameEn) return;
    setSaving(true); setError(null);
    try {
      if (isNew) {
        const id = await createGearItemAdmin(db, { ...buildPayload(), products:[] });
        onSaved(id, true);
      } else {
        await updateGearItemAdmin(db, item.id, buildPayload());
        setMode("view");
        onSaved(item.id, false);
      }
    } catch(e) { setError(e.message); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${form.nameEn}"? This cannot be undone.`)) return;
    setDeleting(true);
    try { await deleteGearItemAdmin(db, item.id); onDeleted(item.id); }
    catch(e) { setError(e.message); setDeleting(false); }
  };

  const handleAddProd = async (data) => {
    setProdSaving(true);
    try { await addGearProductAdmin(db, item.id, data); setAddingProduct(false); onSaved(item.id, false); }
    catch(e) { setError(e.message); }
    finally { setProdSaving(false); }
  };

  const handleUpdateProd = async (productId, data) => {
    setProdSaving(true);
    try { await updateGearProductAdmin(db, item.id, productId, data); setEditingProdId(null); onSaved(item.id, false); }
    catch(e) { setError(e.message); }
    finally { setProdSaving(false); }
  };

  const handleDeleteProd = async (productId) => {
    if (!window.confirm("Delete this product?")) return;
    try { await deleteGearProductAdmin(db, item.id, productId); onSaved(item.id, false); }
    catch(e) { setError(e.message); }
  };

  const st = catStyle(form.category);
  const products = item?.products||[];

  return (
    <>
      <div onClick={onClose} style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.45)", zIndex:200 }}/>
      <div style={{
        position:"fixed", top:0, right:0, bottom:0, width:480,
        background:ADMIN_COLORS.surfaceBase, borderLeft:`1px solid ${ADMIN_COLORS.surfaceBorder}`,
        boxShadow:"-8px 0 32px rgba(0,0,0,0.35)", zIndex:201,
        display:"flex", flexDirection:"column",
        fontFamily:ADMIN_TYPE.fontFamily, color:ADMIN_COLORS.textPrimary,
        animation:"gearDrawerIn 0.2s ease",
      }}>

        {/* Header */}
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding: "var(--z-space-35) calc(var(--z-space-4) + var(--z-space-1))", borderBottom:`1px solid ${ADMIN_COLORS.surfaceBorder}`, background:ADMIN_COLORS.surfaceSunken, flexShrink:0 }}>
          <div style={{ display:"flex", alignItems:"center", gap: "var(--z-space-25)" }}>
            <div style={{ width:28, height:28, borderRadius: "var(--z-radius-sm)", background:st.bg, border:`1px solid ${st.border}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
              {catGlyph(form.category, st.color, 14)}
            </div>
            <div>
              <div style={{ fontSize:13, fontWeight:600, color:ADMIN_COLORS.textPrimary, fontFamily:ADMIN_TYPE.fontDisplay }}>
                {isNew?"New Gear Item":(form.nameEn||"Gear Item")}
              </div>
              {!isNew && <div style={{ fontSize:9, color:ADMIN_COLORS.textSubtle, fontFamily:ADMIN_TYPE.fontMono, marginTop: "var(--z-space-05)" }}>{item.id}</div>}
            </div>
          </div>
          <div style={{ display:"flex", gap: "var(--z-space-2)", alignItems:"center" }}>
            {!isNew && mode==="view" && <>
              <button style={STYLES.btnGhost} onClick={()=>setMode("edit")}>
                {G.edit(ADMIN_COLORS.textMuted,11)} <span style={{marginLeft:4}}>Edit</span>
              </button>
              <button style={{ ...STYLES.btnGhost, borderColor:ADMIN_COLORS.accentRedBorder, color:ADMIN_COLORS.accentRed }} onClick={handleDelete} disabled={deleting}>
                {G.trash(ADMIN_COLORS.accentRed,11)} <span style={{marginLeft:4}}>{deleting?"…":"Delete"}</span>
              </button>
            </>}
            <button style={{ background:"none", border:"none", cursor:"pointer", padding: "var(--z-space-1)", color:ADMIN_COLORS.textMuted, display:"flex" }} onClick={onClose}>
              {G.close(ADMIN_COLORS.textMuted,16)}
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div style={{ padding: "var(--z-space-25) calc(var(--z-space-4) + var(--z-space-1))", background:ADMIN_COLORS.accentRedBg, color:ADMIN_COLORS.accentRed, fontSize:12, borderBottom:`1px solid ${ADMIN_COLORS.accentRedBorder}` }}>
            ⚠ {error}
          </div>
        )}

        {/* Body */}
        <div style={{ flex:1, padding: "calc(var(--z-space-4) + var(--z-space-1))", overflowY:"auto" }}>

          {/* Identity section */}
          <div style={STYLES.drawerSection}>
            <div style={STYLES.drawerSectionLabel}>Identity</div>
            {mode==="view" ? (
              <div>
                <div style={{ display:"flex", gap: "var(--z-space-15)", flexWrap:"wrap", marginBottom: "var(--z-space-25)" }}>
                  <span style={{ ...ADMIN_S.badge, background:st.bg, color:st.color, border:`1px solid ${st.border}` }}>{(form.category||"—").replace(/_/g," ")}</span>
                  {form.isConsumable && <span style={{ ...ADMIN_S.badge, background:ADMIN_COLORS.accentAmberBg, color:ADMIN_COLORS.accentAmber, border:`1px solid ${ADMIN_COLORS.accentAmberBorder}` }}>Consumable</span>}
                  {form.checklistPriority && <span style={{ ...ADMIN_S.badge, background:ADMIN_COLORS.surfaceSunken, color:ADMIN_COLORS.textMuted, border:`1px solid ${ADMIN_COLORS.surfaceBorder}` }}>Priority {form.checklistPriority}</span>}
                  {form.weightG && <span style={{ ...ADMIN_S.badge, background:ADMIN_COLORS.surfaceSunken, color:ADMIN_COLORS.textMuted, border:`1px solid ${ADMIN_COLORS.surfaceBorder}` }}>{form.weightG}g</span>}
                </div>
                {form.nameVi && <div style={{ fontSize:11, color:ADMIN_COLORS.textMuted, marginBottom: "var(--z-space-15)" }}>{form.nameVi}</div>}
                {form.description && <div style={{ fontSize:12, color:ADMIN_COLORS.textSecondary, lineHeight:1.6, marginBottom: "var(--z-space-1)" }}>{form.description}</div>}
                {form.descriptionVi && <div style={{ fontSize:11, color:ADMIN_COLORS.textMuted, lineHeight:1.6 }}>{form.descriptionVi}</div>}
                {(form.usageContext||[]).length>0 && (
                  <div style={{ display:"flex", gap: "var(--z-space-15)", flexWrap:"wrap", marginTop: "var(--z-space-25)" }}>
                    {form.usageContext.map(ctx=>(
                      <span key={ctx} style={{ padding: "var(--z-space-05) var(--z-space-2)", borderRadius: "var(--z-radius-sm)", fontSize:10, background:ADMIN_COLORS.accentGreenBg, color:ADMIN_COLORS.accentGreen, border:`1px solid ${ADMIN_COLORS.accentGreenBorder}` }}>{ctx}</span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div style={STYLES.formRow2}>
                  <div>
                    <div style={STYLES.fieldLabel}>Name (EN) *</div>
                    <input style={STYLES.input} value={form.nameEn} onChange={e=>set("nameEn",e.target.value)} placeholder="e.g. Trail Running Shoes"/>
                  </div>
                  <div>
                    <div style={STYLES.fieldLabel}>Name (VI)</div>
                    <input style={STYLES.input} value={form.nameVi} onChange={e=>set("nameVi",e.target.value)} placeholder="e.g. Giày chạy trail"/>
                  </div>
                </div>
                <div style={STYLES.formRow2}>
                  <div>
                    <div style={STYLES.fieldLabel}>Category *</div>
                    <select style={STYLES.select} value={form.category} onChange={e=>set("category",e.target.value)}>
                      {CATEGORIES.map(c=><option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <div style={STYLES.fieldLabel}>Weight (g)</div>
                    <input style={STYLES.input} type="number" value={form.weightG} onChange={e=>set("weightG",e.target.value)} placeholder="optional"/>
                  </div>
                </div>
                <div style={STYLES.formRow2}>
                  <div>
                    <div style={STYLES.fieldLabel}>Checklist Priority</div>
                    <input style={STYLES.input} type="number" value={form.checklistPriority} onChange={e=>set("checklistPriority",e.target.value)} placeholder="1–10"/>
                  </div>
                  <div style={{ display:"flex", alignItems:"center", gap: "var(--z-space-2)", paddingTop: "calc(var(--z-space-4) + var(--z-space-1))" }}>
                    <input type="checkbox" id="consumable_ck" checked={form.isConsumable} onChange={e=>set("isConsumable",e.target.checked)} style={{ accentColor:ADMIN_COLORS.accentAmber, width:14, height:14 }}/>
                    <label htmlFor="consumable_ck" style={{ fontSize:12, color:ADMIN_COLORS.textMuted, cursor:"pointer" }}>Consumable</label>
                  </div>
                </div>
                <div style={{ marginBottom: "var(--z-space-25)" }}>
                  <div style={STYLES.fieldLabel}>Description (EN)</div>
                  <textarea style={STYLES.textarea} value={form.description} onChange={e=>set("description",e.target.value)} placeholder="Brief description…"/>
                </div>
                <div style={{ marginBottom: "var(--z-space-25)" }}>
                  <div style={STYLES.fieldLabel}>Description (VI)</div>
                  <textarea style={STYLES.textarea} value={form.descriptionVi} onChange={e=>set("descriptionVi",e.target.value)} placeholder="Mô tả ngắn…"/>
                </div>
                <div>
                  <div style={STYLES.fieldLabel}>Usage Context</div>
                  <div style={{ display:"flex", gap: "var(--z-space-15)", flexWrap:"wrap", marginTop: "var(--z-space-15)" }}>
                    {USAGE_CONTEXTS.map(ctx=>{
                      const active=(form.usageContext||[]).includes(ctx);
                      return (
                        <button key={ctx} onClick={()=>toggleCtx(ctx)} style={{
                          padding: "var(--z-space-1) var(--z-space-25)", borderRadius: "var(--z-radius-sm)", fontSize:10, cursor:"pointer",
                          background: active?ADMIN_COLORS.accentGreenBg:"transparent",
                          color: active?ADMIN_COLORS.accentGreen:ADMIN_COLORS.textMuted,
                          border: `1px solid ${active?ADMIN_COLORS.accentGreenBorder:ADMIN_COLORS.surfaceBorder}`,
                          transition:"all 0.12s",
                        }}>{ctx}</button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Products section — only for existing items */}
          {!isNew && (
            <div style={STYLES.drawerSection}>
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom: "var(--z-space-25)" }}>
                <div style={STYLES.drawerSectionLabel}>
                  Products <span style={{ ...STYLES.productsCount, marginLeft:6 }}>{products.length}</span>
                </div>
                <button style={{ ...STYLES.btnGhost, color:ADMIN_COLORS.accentGreen, borderColor:ADMIN_COLORS.accentGreenBorder }}
                  onClick={()=>{setAddingProduct(a=>!a); setEditingProdId(null);}}>
                  {G.plus(ADMIN_COLORS.accentGreen,11)} <span style={{marginLeft:4}}>Add</span>
                </button>
              </div>

              {addingProduct && (
                <ProductForm onSave={handleAddProd} onCancel={()=>setAddingProduct(false)} saving={prodSaving}/>
              )}

              {products.length===0 && !addingProduct && (
                <div style={STYLES.emptyProducts}>No products linked yet.</div>
              )}

              <div style={{ display:"flex", flexDirection:"column", gap: "var(--z-space-1)" }}>
                {products.map((p,i)=>(
                  editingProdId===p.id ? (
                    <ProductForm key={p.id||i} initial={p}
                      onSave={(data)=>handleUpdateProd(p.id,data)}
                      onCancel={()=>setEditingProdId(null)}
                      saving={prodSaving}/>
                  ) : (
                    <ProductRow key={p.id||i} product={p}
                      onEdit={()=>{setEditingProdId(p.id); setAddingProduct(false);}}
                      onDelete={()=>handleDeleteProd(p.id)}/>
                  )
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer — edit/create mode */}
        {mode==="edit" && (
          <div style={{ padding: "var(--z-space-35) calc(var(--z-space-4) + var(--z-space-1))", borderTop:`1px solid ${ADMIN_COLORS.surfaceBorder}`, background:ADMIN_COLORS.surfaceSunken, display:"flex", gap: "var(--z-space-25)", justifyContent:"flex-end", flexShrink:0 }}>
            <button style={STYLES.btnGhost} onClick={()=>isNew?onClose():setMode("view")}>Cancel</button>
            <button style={{ ...STYLES.btnAccent, opacity:(saving||!form.nameEn)?0.5:1 }} onClick={handleSave} disabled={saving||!form.nameEn}>
              {saving?"Saving…":isNew?"Create Item":"Save Changes"}
            </button>
          </div>
        )}
      </div>

      <style>{`@keyframes gearDrawerIn{from{transform:translateX(24px);opacity:0}to{transform:translateX(0);opacity:1}}`}</style>
    </>
  );
}

// ─── Main Component ───────────────────────────────────────────────

export default function AdminGearTab({ db }) {
  const [filter, setFilter]       = useState("all");
  const [search, setSearch]       = useState("");
  const [items, setItems]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [hoverId, setHoverId]     = useState(null);
  const [drawerItem, setDrawerItem] = useState(null);
  const [drawerIsNew, setDrawerIsNew] = useState(false);

  const loadItems = useCallback(async () => {
    setLoading(true); setLoadError(null);
    try {
      if (db) {
        const data = await listGearItemsAdmin(db);
        setItems(data);
      } else {
        const registry = gearItemRegistryModule?.GEAR_ITEMS ?? gearItemRegistryModule?.default ?? {};
        setItems(Object.values(registry));
      }
    } catch(e) {
      console.error("loadItems error:", e);
      setLoadError(e.message);
      const registry = gearItemRegistryModule?.GEAR_ITEMS ?? gearItemRegistryModule?.default ?? {};
      setItems(Object.values(registry));
    } finally { setLoading(false); }
  }, [db]);

  useEffect(() => { loadItems(); }, [loadItems]);

  const handleSaved = useCallback(async (itemId, wasNew) => {
    if (!db) { await loadItems(); return; }
    try {
      const updated = await listGearItemsAdmin(db);
      setItems(updated);
      const refreshed = updated.find(i=>i.id===itemId);
      if (refreshed) { setDrawerItem(refreshed); setDrawerIsNew(false); }
    } catch(e) { setLoadError(e.message); }
  }, [db, loadItems]);

  const handleDeleted = useCallback(async () => {
    setDrawerItem(null); setDrawerIsNew(false);
    await loadItems();
  }, [loadItems]);

  const stats = useMemo(() => {
    let totalProducts=0, affiliateProducts=0, safetyItems=0;
    for (const it of items) {
      if (it.category === "safety" || it.category === "medical") safetyItems++;
      const ps=it.products||[];
      totalProducts+=ps.length;
      for (const p of ps) if(p.affiliateUrl) affiliateProducts++;
    }
    const coverage=totalProducts>0?Math.round((affiliateProducts/totalProducts)*100):0;
    return { totalItems:items.length, totalProducts, affiliateProducts, coverage, safetyItems };
  }, [items]);

  const filtered = useMemo(() => {
    let list=items;
    if (filter!=="all") list=list.filter(i=>i.category===filter);
    if (search.trim()) {
      const s=search.toLowerCase();
      list=list.filter(i=>
        (i.nameEn||"").toLowerCase().includes(s)||
        (i.nameVi||"").toLowerCase().includes(s)||
        (i.itemId||i.id||"").toLowerCase().includes(s)||
        (i.products||[]).some(p=>(p.brand||"").toLowerCase().includes(s)||(p.model||"").toLowerCase().includes(s))
      );
    }
    return list;
  }, [items,filter,search]);

  const catCounts = useMemo(() => {
    const m={all:items.length};
    for(const c of CATEGORIES) m[c]=0;
    for(const it of items){const k=CATEGORIES.includes(it.category)?it.category:null;if(k)m[k]=(m[k]||0)+1;}
    return m;
  }, [items]);

  return (
    <div style={STYLES.root}>
      {/* Header */}
      <div style={STYLES.header}>
        <div>
          <div style={STYLES.kicker}>Admin · Catalog</div>
          <h2 style={STYLES.title}>Gear Registry</h2>
          <div style={STYLES.subtitle}>
            Vocabulary for mandatory / recommended gear in checklists and race docs.
            {!db && <span style={{ color:ADMIN_COLORS.accentAmber }}> · Read-only (no db)</span>}
          </div>
        </div>
        <div style={{ display:"flex", alignItems:"flex-end", gap: "var(--z-space-5)" }}>
          <div style={STYLES.statRow}>
            <Stat label="Items"    value={stats.totalItems}    color={ADMIN_COLORS.textPrimary}/>
            <Stat label="Products" value={stats.totalProducts} color={ADMIN_COLORS.textSecondary}/>
            <Stat label={`Affiliate (${stats.coverage}%)`} value={stats.affiliateProducts} color={ADMIN_COLORS.accentGreen}/>
          </div>
          {db && (
            <button style={{ ...STYLES.btnAccent, display:"flex", alignItems:"center", gap: "var(--z-space-15)" }}
              onClick={()=>{setDrawerIsNew(true); setDrawerItem(null);}}>
              {G.plus("#fff",12)} New Item
            </button>
          )}
        </div>
      </div>

      <div style={STYLES.opsStrip}>
        <MetaPill label="Affiliate coverage" value={`${stats.coverage}%`} valueColor={stats.coverage >= 50 ? ADMIN_COLORS.accentGreen : ADMIN_COLORS.accentAmber} />
        <MetaPill label="Safety/medical" value={stats.safetyItems} valueColor={ADMIN_COLORS.accentRed} />
        <MetaPill label="Products linked" value={`${stats.totalProducts}/${stats.totalItems}`} valueColor={ADMIN_COLORS.textSecondary} />
        <div style={STYLES.opsHint}>
          Product links are optional. Checklist vocabulary remains canonical even when affiliate coverage is incomplete.
        </div>
      </div>

      {/* Toolbar */}
      <div style={STYLES.toolbar}>
        <div style={STYLES.searchBox}>
          {G.search(ADMIN_COLORS.textSubtle,13)}
          <input type="text" value={search} onChange={e=>setSearch(e.target.value)}
            placeholder="Search name, item id, or brand…" style={STYLES.searchInput}/>
          {search && <button onClick={()=>setSearch("")} style={STYLES.searchClear} title="Clear">✕</button>}
        </div>
        <div style={STYLES.count}>
          {loading?"Loading…":`${filtered.length} of ${items.length} items`}
        </div>
      </div>

      {loadError && (
        <div style={{ padding: "var(--z-space-2) var(--z-space-35)", marginBottom: "var(--z-space-3)", background:ADMIN_COLORS.accentRedBg, color:ADMIN_COLORS.accentRed, fontSize:12, borderRadius: "var(--z-radius-sm)", border:`1px solid ${ADMIN_COLORS.accentRedBorder}` }}>
          ⚠ {loadError} — showing local registry.
        </div>
      )}

      {/* Chips */}
      <div style={STYLES.chipRow}>
        <FilterChip label="All" active={filter==="all"} count={catCounts.all} onClick={()=>setFilter("all")}/>
        {CATEGORIES.map(c=>{
          const st=catStyle(c); const active=filter===c;
          return <FilterChip key={c} label={c} count={catCounts[c]||0} color={st.color} bg={st.bg} border={st.border} icon={catGlyph(c,active?st.color:ADMIN_COLORS.textSubtle,11)} active={active} onClick={()=>setFilter(c)}/>;
        })}
      </div>

      {/* Grid */}
      {loading ? (
        <div style={{ padding: "var(--z-space-7) calc(var(--z-space-4) + var(--z-space-1))", textAlign:"center", color:ADMIN_COLORS.textMuted, fontSize:12 }}>Loading gear registry…</div>
      ) : filtered.length===0 ? (
        <EmptyState items={items} search={search} filter={filter}/>
      ) : (
        <div style={STYLES.grid}>
          {filtered.map(item=>(
            <GearCard key={item.itemId||item.id} item={item}
              hover={hoverId===(item.itemId||item.id)}
              onEnter={()=>setHoverId(item.itemId||item.id)}
              onLeave={()=>setHoverId(null)}
              onClick={()=>{setDrawerItem(item); setDrawerIsNew(false);}}/>
          ))}
        </div>
      )}

      {/* Drawer */}
      {(drawerIsNew || drawerItem) && db && (
        <ItemDrawer
          db={db}
          item={drawerItem}
          isNew={drawerIsNew}
          onClose={()=>{setDrawerItem(null); setDrawerIsNew(false);}}
          onSaved={handleSaved}
          onDeleted={handleDeleted}/>
      )}
    </div>
  );
}

// ─── Styles (unchanged from v2.0 + drawer additions) ─────────────

const STYLES = {
  root: { padding: "var(--z-space-0) var(--z-space-0) 40px", color:ADMIN_COLORS.textPrimary, fontFamily:ADMIN_TYPE.fontFamily },
  header: { display:"flex", alignItems:"flex-end", justifyContent:"space-between", gap: "var(--z-space-5)", marginBottom: "calc(var(--z-space-4) + var(--z-space-1))", paddingBottom: "calc(var(--z-space-4) + var(--z-space-1))", borderBottom:`1px solid ${ADMIN_COLORS.surfaceBorder}`, flexWrap:"wrap" },
  kicker: { ...ADMIN_TYPE.caption, color:ADMIN_COLORS.accentGreen, marginBottom: "var(--z-space-15)" },
  title: { margin:0, fontFamily:ADMIN_TYPE.fontDisplay, fontSize:24, fontWeight:700, color:ADMIN_COLORS.textPrimary, letterSpacing:"-0.01em" },
  subtitle: { marginTop: "var(--z-space-15)", color:ADMIN_COLORS.textMuted, fontSize:12, maxWidth:520, lineHeight:1.5 },
  statRow: { display:"flex", gap: "var(--z-space-6)", alignItems:"flex-end" },
  opsStrip: { display:"flex", alignItems:"center", gap: "var(--z-space-2)", flexWrap:"wrap", background:ADMIN_COLORS.surfaceSunken, border:`1px solid ${ADMIN_COLORS.surfaceBorder}`, borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-25) var(--z-space-3)", marginBottom: "var(--z-space-35)" },
  opsHint: { color:ADMIN_COLORS.textSubtle, fontSize:11, lineHeight:1.45, marginLeft:"auto", maxWidth:460 },

  toolbar: { display:"flex", alignItems:"center", gap: "var(--z-space-3)", marginBottom: "var(--z-space-25)", flexWrap:"wrap" },
  searchBox: { display:"flex", alignItems:"center", gap: "var(--z-space-2)", background:ADMIN_COLORS.surfaceSunken, border:`1px solid ${ADMIN_COLORS.surfaceBorder}`, borderRadius: "var(--z-radius-sm)", padding: "var(--z-space-0) var(--z-space-25)", flex:"1 1 320px", maxWidth:480, height:34 },
  searchInput: { flex:1, minWidth:0, background:"transparent", border:"none", outline:"none", color:ADMIN_COLORS.textPrimary, fontFamily:ADMIN_TYPE.fontFamily, fontSize:13, padding: "var(--z-space-2) var(--z-space-0)" },
  searchClear: { background:"transparent", border:"none", color:ADMIN_COLORS.textSubtle, cursor:"pointer", fontSize:11, padding: "var(--z-space-05) var(--z-space-1)", flexShrink:0 },
  count: { fontSize:10, color:ADMIN_COLORS.textSubtle, letterSpacing:"0.14em", textTransform:"uppercase", fontFamily:ADMIN_TYPE.fontMono, marginLeft:"auto", flexShrink:0 },
  chipRow: { display:"flex", gap: "var(--z-space-15)", flexWrap:"wrap", marginBottom: "calc(var(--z-space-4) + var(--z-space-1))" },
  grid: { display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(320px, 1fr))", gap: "var(--z-space-3)" },

  card: { background:ADMIN_COLORS.surfaceBase, border:`1px solid ${ADMIN_COLORS.surfaceBorder}`, borderRadius: "var(--z-radius-lg)", padding: "var(--z-space-35) var(--z-space-4)", boxShadow:ADMIN_SHADOW.sm, transition:"background 0.15s, border-color 0.15s, transform 0.15s" },
  cardTop: { display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap: "var(--z-space-25)", marginBottom: "var(--z-space-3)" },
  itemName: { fontSize:14, color:ADMIN_COLORS.textPrimary, fontWeight:600, lineHeight:1.3, marginBottom: "var(--z-space-05)", fontFamily:ADMIN_TYPE.fontDisplay, letterSpacing:"-0.005em", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" },
  itemNameVi: { fontSize:11, color:ADMIN_COLORS.textMuted, marginBottom: "var(--z-space-1)", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" },
  itemId: { fontSize:9, color:ADMIN_COLORS.textSubtle, fontFamily:ADMIN_TYPE.fontMono, letterSpacing:"0.04em", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" },
  metaRow: { display:"flex", gap: "var(--z-space-15)", flexWrap:"wrap", marginBottom: "var(--z-space-3)" },
  metaPill: { display:"inline-flex", alignItems:"baseline", gap: "var(--z-space-15)", padding: "var(--z-space-1) var(--z-space-2)", borderRadius: "var(--z-radius-sm)", background:ADMIN_COLORS.surfaceSunken, border:`1px solid ${ADMIN_COLORS.surfaceBorder}`, fontFamily:ADMIN_TYPE.fontMono, fontSize:10 },
  metaLabel: { color:ADMIN_COLORS.textSubtle, letterSpacing:"0.08em", textTransform:"uppercase", fontSize:9 },
  metaValue: { color:ADMIN_COLORS.textPrimary, fontWeight:600 },
  productsHeader: { display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom: "var(--z-space-15)", paddingTop: "var(--z-space-25)", borderTop:`1px dashed ${ADMIN_COLORS.surfaceBorder}` },
  productsLabel: { ...ADMIN_TYPE.caption, color:ADMIN_COLORS.textSubtle, display:"inline-flex", alignItems:"center", gap: "var(--z-space-15)" },
  productsCount: { color:ADMIN_COLORS.textMuted, fontFamily:ADMIN_TYPE.fontMono, fontSize:10, letterSpacing:"0.04em" },
  emptyProducts: { fontSize:11, color:ADMIN_COLORS.textSubtle, fontStyle:"italic", padding: "var(--z-space-15) var(--z-space-0)" },
  product: { display:"flex", alignItems:"center", gap: "var(--z-space-2)", fontSize:11, padding: "var(--z-space-15) var(--z-space-2)", background:ADMIN_COLORS.surfaceSunken, borderRadius: "var(--z-radius-sm)", border:`1px solid ${ADMIN_COLORS.surfaceBorder}` },
  price: { fontSize:10, color:ADMIN_COLORS.textMuted, fontFamily:ADMIN_TYPE.fontMono, letterSpacing:"0.02em", flexShrink:0 },
  affBadgeOn: { display:"inline-flex", alignItems:"center", gap: "var(--z-space-1)", fontSize:9, letterSpacing:"0.12em", textTransform:"uppercase", padding: "var(--z-space-05) var(--z-space-15)", borderRadius: "var(--z-radius-sm)", background:ADMIN_COLORS.accentAmberBg, color:ADMIN_COLORS.accentAmber, border:`1px solid ${ADMIN_COLORS.accentAmberBorder}`, fontFamily:ADMIN_TYPE.fontMono, fontWeight:600, flexShrink:0 },
  affBadgeOff: { display:"inline-flex", alignItems:"center", fontSize:9, letterSpacing:"0.12em", textTransform:"uppercase", padding: "var(--z-space-05) var(--z-space-15)", borderRadius: "var(--z-radius-sm)", background:"rgba(255,255,255,0.03)", color:ADMIN_COLORS.textSubtle, border:`1px dashed ${ADMIN_COLORS.surfaceBorder}`, fontFamily:ADMIN_TYPE.fontMono, fontWeight:500, flexShrink:0 },
  partnerTag: { marginLeft:4, paddingLeft: "var(--z-space-1)", borderLeft:`1px solid ${ADMIN_COLORS.accentAmberBorder}`, color:ADMIN_COLORS.textMuted, fontSize:9, letterSpacing:"0.04em" },
  iconBtn: { background:"none", border:"none", cursor:"pointer", padding: "var(--z-space-05) var(--z-space-1)", borderRadius: "var(--z-radius-sm)", display:"flex", alignItems:"center", flexShrink:0 },
  empty: { padding: "var(--z-space-9) calc(var(--z-space-4) + var(--z-space-1))", textAlign:"center", background:ADMIN_COLORS.surfaceSunken, border:`1px dashed ${ADMIN_COLORS.surfaceBorder}`, borderRadius: "var(--z-radius-md)", display:"flex", flexDirection:"column", alignItems:"center" },
  code: { fontFamily:ADMIN_TYPE.fontMono, fontSize:11, background:ADMIN_COLORS.surfaceBase, border:`1px solid ${ADMIN_COLORS.surfaceBorder}`, padding: "var(--z-space-05) var(--z-space-15)", borderRadius: "var(--z-radius-sm)", color:ADMIN_COLORS.textSecondary },

  // Drawer
  drawerSection: { marginBottom: "var(--z-space-5)", paddingBottom: "calc(var(--z-space-4) + var(--z-space-1))", borderBottom:`1px solid ${ADMIN_COLORS.surfaceBorder}` },
  drawerSectionLabel: { fontSize:9, fontWeight:700, letterSpacing:"0.18em", textTransform:"uppercase", color:ADMIN_COLORS.textSubtle, marginBottom: "var(--z-space-3)" },
  formRow2: { display:"grid", gridTemplateColumns:"1fr 1fr", gap: "var(--z-space-25)", marginBottom: "var(--z-space-25)" },
  fieldLabel: { fontSize:10, color:ADMIN_COLORS.textSubtle, textTransform:"uppercase", letterSpacing:"0.1em", marginBottom: "var(--z-space-1)" },
  input: { width:"100%", background:ADMIN_COLORS.surfaceSunken, border:`1px solid ${ADMIN_COLORS.surfaceBorder}`, borderRadius: "var(--z-radius-sm)", color:ADMIN_COLORS.textPrimary, fontSize:12, padding: "var(--z-space-2) var(--z-space-25)", outline:"none", fontFamily:ADMIN_TYPE.fontFamily, boxSizing:"border-box" },
  select: { width:"100%", background:ADMIN_COLORS.surfaceSunken, border:`1px solid ${ADMIN_COLORS.surfaceBorder}`, borderRadius: "var(--z-radius-sm)", color:ADMIN_COLORS.textPrimary, fontSize:12, padding: "var(--z-space-2) var(--z-space-25)", outline:"none", fontFamily:ADMIN_TYPE.fontFamily, boxSizing:"border-box", cursor:"pointer" },
  textarea: { width:"100%", background:ADMIN_COLORS.surfaceSunken, border:`1px solid ${ADMIN_COLORS.surfaceBorder}`, borderRadius: "var(--z-radius-sm)", color:ADMIN_COLORS.textPrimary, fontSize:12, padding: "var(--z-space-2) var(--z-space-25)", outline:"none", fontFamily:ADMIN_TYPE.fontFamily, boxSizing:"border-box", resize:"vertical", minHeight:60 },
  btnAccent: { background:ADMIN_COLORS.accentGreen, border:"none", borderRadius: "var(--z-radius-sm)", color:"#fff", fontSize:12, fontWeight:600, padding: "var(--z-space-2) var(--z-space-35)", cursor:"pointer", fontFamily:ADMIN_TYPE.fontFamily },
  btnAccentAmber: { background:ADMIN_COLORS.accentAmber, border:"none", borderRadius: "var(--z-radius-sm)", color:"#0A0E12", fontSize:12, fontWeight:600, padding: "var(--z-space-2) var(--z-space-35)", cursor:"pointer", fontFamily:ADMIN_TYPE.fontFamily },
  btnGhost: { background:"transparent", border:`1px solid ${ADMIN_COLORS.surfaceBorder}`, borderRadius: "var(--z-radius-sm)", color:ADMIN_COLORS.textMuted, fontSize:12, padding: "var(--z-space-15) var(--z-space-3)", cursor:"pointer", fontFamily:ADMIN_TYPE.fontFamily, display:"inline-flex", alignItems:"center" },
};

