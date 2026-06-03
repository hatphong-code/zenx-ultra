/**
 * providerPolicy.js
 * Single source of truth for provider rank, AI/ML gating, dedup priority,
 * and compliance metadata.
 *
 * Rules:
 * - rank: lower = higher priority canonical source (1 = best)
 * - aiAllowed: may this provider's data feed AI Coach / Prediction ML / ML Pipeline?
 * - attributionRequired: must UI show "Powered by <provider>" per their terms?
 * - needsApproval: requires developer program approval before API access
 * - paid: requires end-user subscription to provider (not ZenX)
 * - personalUse: provider API allows personal-use apps (false = partner-only)
 *
 * Compliance note (verified 2026-06-02):
 * - Strava: API terms 11/2024 + 06/2026 prohibit AI/ML use; paid tier from 30/06/2026
 * - Garmin: AI/ML allowed WITH attribution; requires Developer Program approval
 * - COROS: AI-friendly (official MCP 05/2026); requires API application approval
 * - Suunto: no explicit AI ban but partner-only API (no personal-use) → phase 2
 * - manual/gpx: ZenX-native, always AI-eligible, not subject to dedup against device sources
 *
 * COMPLIANCE TRAP: A Garmin activity synced to Strava and fetched via Strava API
 * carries provider:"strava" (aiAllowed:false). The provider field identifies the
 * API pipeline, NOT the origin device.
 */

const PROVIDER_POLICY = {
  garmin: {
    rank: 1,
    aiAllowed: true,
    attributionRequired: true,   // "Garmin [device model]" per Garmin terms
    needsApproval: true,
    paid: false,
    personalUse: true,
    displayName: "Garmin",
    phase: "D4-INT-S4",          // not yet implemented
  },
  coros: {
    rank: 2,
    aiAllowed: true,
    attributionRequired: false,
    needsApproval: true,
    paid: false,
    personalUse: true,
    displayName: "COROS",
    phase: "D4-INT-S4",
  },
  suunto: {
    rank: 3,
    aiAllowed: true,             // no explicit ban, but treat carefully
    attributionRequired: false,
    needsApproval: true,
    paid: false,
    personalUse: false,          // partner-only API
    displayName: "Suunto",
    phase: "D5+",
  },
  strava: {
    rank: 4,
    aiAllowed: false,            // PROHIBITED by Strava API terms (11/2024, 06/2026)
    attributionRequired: true,   // "Powered by Strava" or Strava logo required
    needsApproval: false,        // self-serve
    paid: true,                  // user must have Strava subscription from 30/06/2026
    personalUse: true,
    displayName: "Strava",
    phase: "D4-INT-S2",
  },
  manual: {
    rank: 9,                     // always canonical for its own entries; never deduped against device
    aiAllowed: true,
    attributionRequired: false,
    needsApproval: false,
    paid: false,
    personalUse: true,
    displayName: "Manual",
    phase: "D1",
  },
  gpx: {
    rank: 9,
    aiAllowed: true,
    attributionRequired: false,
    needsApproval: false,
    paid: false,
    personalUse: true,
    displayName: "GPX",
    phase: "D3",
  },
};

/**
 * Get policy for a given provider.
 * @param {string} provider
 * @returns {object} policy record
 */
export function getProviderPolicy(provider) {
  return PROVIDER_POLICY[provider] ?? {
    rank: 99,
    aiAllowed: false,
    attributionRequired: false,
    needsApproval: false,
    paid: false,
    personalUse: false,
    displayName: provider,
    phase: "unknown",
  };
}

/**
 * Is this provider's data allowed to feed AI/ML systems?
 * Call this at every AI/ML consumer boundary (AI Coach, Prediction ML, ML Pipeline).
 * @param {string} provider
 * @returns {boolean}
 */
export function isAiAllowed(provider) {
  return getProviderPolicy(provider).aiAllowed === true;
}

/**
 * Given two providers, return the one with higher canonical priority (lower rank).
 * Used by dedup logic to pick the canonical activity.
 * @param {string} providerA
 * @param {string} providerB
 * @returns {string} canonical provider
 */
export function canonicalProvider(providerA, providerB) {
  const rankA = getProviderPolicy(providerA).rank;
  const rankB = getProviderPolicy(providerB).rank;
  return rankA <= rankB ? providerA : providerB;
}

export default PROVIDER_POLICY;
