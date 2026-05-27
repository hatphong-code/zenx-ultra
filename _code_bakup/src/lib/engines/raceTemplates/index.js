/**
 * index.js
 * ZenX Ultra — Race Template Registry
 * D3-F1b: Race Template System
 * Version: v1.0
 *
 * Single import point for all race templates.
 * Add new templates here as new race orgs are onboarded.
 *
 * Usage in checklistEngine.js:
 *   import { resolveTemplate } from "./raceTemplates/index.js";
 *   const template = resolveTemplate(raceData);
 */

import { VMM_TEMPLATE, VMM_DISTANCE_BANDS }   from "./vmm.js";
import { PRENN_TEMPLATE, PRENN_DISTANCE_BANDS } from "./prenn.js";
import { GENERIC_TEMPLATE }                     from "./generic.js";
import { resolveDistanceKey }                   from "./templateSchema.js";

// ─────────────────────────────────────────────
// TEMPLATE REGISTRY
// Add new orgs here. Key = org slug used in raceData.raceOrg
// ─────────────────────────────────────────────

export const TEMPLATE_REGISTRY = {
  vmm:   VMM_TEMPLATE,
  prenn: PRENN_TEMPLATE,
  // btc:   BTC_TEMPLATE,      ← add when available
  // utmb:  UTMB_TEMPLATE,     ← add when available
  // vtr:   VTR_TEMPLATE,      ← add when available
};

// ─────────────────────────────────────────────
// AVAILABLE ORGS (for UI dropdown)
// ─────────────────────────────────────────────

export const AVAILABLE_ORGS = [
  { value: "vmm",   label: "VMM — Vietnam Mountain Marathon" },
  { value: "prenn", label: "Prenn Trail Summit" },
  { value: "",      label: "Other / Generic" },
];

// ─────────────────────────────────────────────
// RESOLVE TEMPLATE
// Main entry point — takes raceData, returns { template, distanceConfig }
// ─────────────────────────────────────────────

/**
 * Resolves the correct template + distance config for a given race.
 *
 * @param {object} raceData  — must include raceOrg (string) and distanceKm (number)
 * @returns {{ template, distanceKey, distanceConfig, isGeneric }}
 */
export function resolveTemplate(raceData) {
  const { raceOrg, distanceKm = 50 } = raceData || {};

  const template = TEMPLATE_REGISTRY[raceOrg] || null;

  if (!template) {
    // No matching org → generic fallback
    return {
      template:       GENERIC_TEMPLATE,
      distanceKey:    "default",
      distanceConfig: GENERIC_TEMPLATE.distances.default,
      isGeneric:      true,
    };
  }

  const distanceBands = template.distanceBands || [];
  const distanceKey   = resolveDistanceKey(distanceKm, distanceBands);
  const distanceConfig = template.distances[distanceKey] || null;

  if (!distanceConfig) {
    // Org found but no config for this distance → generic fallback
    return {
      template:       GENERIC_TEMPLATE,
      distanceKey:    "default",
      distanceConfig: GENERIC_TEMPLATE.distances.default,
      isGeneric:      true,
    };
  }

  return {
    template,
    distanceKey,
    distanceConfig,
    isGeneric: false,
  };
}

// Re-export utilities for convenience
export { resolveDistanceKey, mergeChecklistItems } from "./templateSchema.js";
export { GENERIC_TEMPLATE } from "./generic.js";
