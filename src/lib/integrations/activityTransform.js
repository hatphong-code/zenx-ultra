/**
 * activityTransform.js
 * Pure transform functions. No Firestore ops, no side effects.
 *
 * Responsibility:
 * - Map Strava activity API response → ZenX internal activity schema
 * - Compute dedupeKey for cross-provider deduplication
 * - All logic here is deterministic and testable in isolation
 *
 * ZenX activity schema (users/{uid}/activities/{provider_activityId}):
 * {
 *   provider:         string   — API pipeline source ("strava", "garmin", ...)
 *   providerId:       string   — provider's own activity ID
 *   aiAllowed:        boolean  — from providerPolicy; AI/ML systems check this
 *   attribution:      string|null — display attribution string if required by terms
 *   distanceKm:       number
 *   movingTimeSec:    number
 *   elevationGainM:   number
 *   avgHr:            number|null
 *   maxHr:            number|null
 *   avgCadence:       number|null  — steps/min
 *   startDate:        string   — ISO 8601 UTC
 *   startDateLocal:   string   — ISO 8601 local (for display)
 *   activityType:     string   — "Run"|"TrailRun"|"Walk"|"Hike"|...
 *   name:             string   — activity title from provider
 *   dedupeKey:        string   — hash used for cross-provider dedup
 *   duplicateOf:      string|null — Firestore doc ID of canonical if this is a dupe
 *   syncedAt:         string   — ISO 8601 UTC, set at write time
 * }
 */

import { getProviderPolicy } from "./providerPolicy.js";

// ─── Strava activity type mapping ─────────────────────────────────────────────

const STRAVA_TYPE_MAP = {
  Run: "Run",
  TrailRun: "TrailRun",
  Walk: "Walk",
  Hike: "Hike",
  VirtualRun: "VirtualRun",
  Ride: "Ride",
  VirtualRide: "VirtualRide",
  Swim: "Swim",
  WeightTraining: "Strength",
  Yoga: "Yoga",
  Workout: "Workout",
};

/**
 * Map a Strava API activity object → ZenX activity schema.
 * Does NOT set syncedAt or duplicateOf — those are set at write time.
 *
 * @param {object} stravaActivity — raw object from Strava GET /athlete/activities
 * @returns {object} ZenX activity (ready to write to Firestore, minus syncedAt/duplicateOf)
 */
export function transformStravaActivity(stravaActivity) {
  const policy = getProviderPolicy("strava");

  const distanceKm = parseFloat(
    ((stravaActivity.distance ?? 0) / 1000).toFixed(3)
  );
  const elevationGainM = parseFloat(
    (stravaActivity.total_elevation_gain ?? 0).toFixed(1)
  );
  const movingTimeSec = stravaActivity.moving_time ?? 0;
  const startDate = stravaActivity.start_date ?? null; // UTC ISO
  const startDateLocal = stravaActivity.start_date_local ?? null;

  return {
    provider: "strava",
    providerId: String(stravaActivity.id),
    aiAllowed: policy.aiAllowed,                        // always false for Strava
    attribution: "Powered by Strava",                   // required by Strava terms
    distanceKm,
    movingTimeSec,
    elevationGainM,
    avgHr: stravaActivity.average_heartrate ?? null,
    maxHr: stravaActivity.max_heartrate ?? null,
    avgCadence: stravaActivity.average_cadence
      ? Math.round(stravaActivity.average_cadence * 2) // Strava cadence = one-foot; multiply for steps/min
      : null,
    startDate,
    startDateLocal,
    activityType: STRAVA_TYPE_MAP[stravaActivity.type] ?? stravaActivity.type ?? "Unknown",
    name: stravaActivity.name ?? "",
    dedupeKey: computeDedupeKey(startDate, distanceKm),
    duplicateOf: null,                                  // resolved by dedup at write time
    // syncedAt set by caller
  };
}

/**
 * Compute a dedupeKey for cross-provider deduplication.
 * Two activities are considered the same workout if they share:
 * - same start time (rounded to nearest 5 minutes → absorbs GPS clock skew)
 * - same distance (within 2% tolerance → absorbs GPS variance between devices)
 *
 * Format: "YYYYMMDD_HHMM_<distKm rounded to 0.1>"
 * Example: "20260601_0630_12.3"
 *
 * @param {string|null} startDateISO — UTC ISO string
 * @param {number} distanceKm
 * @returns {string}
 */
export function computeDedupeKey(startDateISO, distanceKm) {
  if (!startDateISO) return `unknown_${Math.round(distanceKm * 10)}`;

  const d = new Date(startDateISO);
  if (isNaN(d.getTime())) return `invalid_${Math.round(distanceKm * 10)}`;

  // Round minutes to nearest 5
  const roundedMin = Math.round(d.getUTCMinutes() / 5) * 5;
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(roundedMin % 60).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");

  // Round distance to nearest 0.1 km (2% tolerance for ~5km absorbs 100m GPS drift)
  const distBucket = Math.round(distanceKm * 10) / 10;

  return `${yyyy}${mo}${dd}_${hh}${mm}_${distBucket}`;
}

/**
 * Build the Firestore document ID for a provider activity.
 * Format: "{provider}_{providerId}"
 * Example: "strava_12345678"
 *
 * @param {string} provider
 * @param {string} providerId
 * @returns {string}
 */
export function activityDocId(provider, providerId) {
  return `${provider}_${providerId}`;
}

/**
 * Transform an array of Strava activities.
 * Returns only activities with a valid startDate and distance > 0.
 *
 * @param {object[]} stravaActivities
 * @returns {object[]} transformed ZenX activities
 */
export function transformStravaActivities(stravaActivities) {
  return (stravaActivities ?? [])
    .filter(a => a.id && a.start_date && (a.distance ?? 0) > 0)
    .map(transformStravaActivity);
}
