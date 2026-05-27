/**
 * templateSchema.js
 * ZenX Ultra — Race Template System
 * D3-F1b: Race Template Schema + Merge Utilities
 * Version: v1.0
 *
 * Pure utility. No Firestore. No UI.
 * Consumed by checklistEngine.js → computeGearChecklist()
 */

// ─────────────────────────────────────────────
// PENALTY CONSTANTS
// ─────────────────────────────────────────────

export const PENALTY = {
  DSQ:       "DSQ",
  PLUS_1HR:  "+1 HOUR",
  PLUS_45MIN:"+45 MIN",
  PLUS_30MIN:"+30 MIN",
  NONE:      null,
};

// ─────────────────────────────────────────────
// SOURCE CONSTANTS
// ─────────────────────────────────────────────

export const SOURCE = {
  RACE_ORG: "race_org",   // from race mandatory list
  ENGINE:   "engine",     // computed by checklistEngine
};

// ─────────────────────────────────────────────
// TEMPLATE ITEM FACTORY
// Creates a well-typed template gear item.
// ─────────────────────────────────────────────

export function templateItem({
  id,
  label,
  labelVi,
  category    = "mandatory",
  quantity    = 1,
  unit        = "pcs",
  priority    = "critical",
  penalty     = PENALTY.DSQ,
  note        = "",
  noteVi      = "",
  conditions  = null,   // null = always required; fn(distanceKm) → bool
}) {
  return {
    id,
    label,
    labelVi,
    category,
    quantity,
    unit,
    priority,
    penalty,
    source: SOURCE.RACE_ORG,
    note,
    noteVi,
    conditions,
  };
}

// ─────────────────────────────────────────────
// MERGE ENGINE
// Merges race template items with engine-computed items.
// Template items always win on conflict (same id).
// ─────────────────────────────────────────────

export function mergeChecklistItems(templateItems = [], engineItems = []) {
  const merged = new Map();

  // Engine items go in first (lower priority in conflict)
  for (const item of engineItems) {
    merged.set(item.id, { ...item, source: SOURCE.ENGINE });
  }

  // Template items override engine items on same id
  for (const item of templateItems) {
    merged.set(item.id, { ...item, source: SOURCE.RACE_ORG });
  }

  const PRIORITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };
  const CATEGORY_ORDER = [
    "mandatory", "safety", "navigation",
    "hydration", "clothing", "footwear",
    "recovery", "optional",
  ];

  return Array.from(merged.values()).sort((a, b) => {
    const catA = CATEGORY_ORDER.indexOf(a.category);
    const catB = CATEGORY_ORDER.indexOf(b.category);
    if (catA !== catB) return catA - catB;
    return (PRIORITY_ORDER[a.priority] ?? 3) - (PRIORITY_ORDER[b.priority] ?? 3);
  });
}

// ─────────────────────────────────────────────
// DISTANCE RESOLVER
// Maps user-facing distance (km) → template distance key.
// Each template defines its own distance bands.
// ─────────────────────────────────────────────

export function resolveDistanceKey(distanceKm, distanceBands) {
  // distanceBands: array of { key, minKm, maxKm } sorted desc
  for (const band of distanceBands) {
    if (distanceKm >= band.minKm) return band.key;
  }
  return distanceBands[distanceBands.length - 1]?.key || "default";
}
