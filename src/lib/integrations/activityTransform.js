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

// ─── Session Signal Transform ──────────────────────────────────────────────────
//
// activityToSessionSignal converts a ZenX activity (from users/{uid}/activities/)
// into a sessionSignal — a ZenX-native domain object that is always AI-eligible
// (aiAllowed:true) regardless of which provider supplied the raw activity.
//
// sessionSignals/{derivedFromId}  (docId = activity.id for idempotent writes)
//
// Firestore write: caller converts date (JS Date) → Timestamp, adds createdAt.
// This file stays pure — no Firestore imports.

const TRAIL_ACTIVITY_TYPES = new Set(["TrailRun", "Hike"]);
const ROAD_ACTIVITY_TYPES  = new Set(["Run", "Walk", "VirtualRun", "Treadmill", "Workout"]);

function inferSurface(activityType) {
  if (TRAIL_ACTIVITY_TYPES.has(activityType)) return "trail";
  if (ROAD_ACTIVITY_TYPES.has(activityType))  return "road";
  return "other";
}

/**
 * Infer whether a session started at night (20:00–05:00 local time)
 * and estimate how many hours were run in darkness.
 */
function inferNight(startDateLocal, durationHrs) {
  if (!startDateLocal) return { isNightSession: false, nightHours: 0 };
  const d    = new Date(startDateLocal);
  const hour = isNaN(d.getTime()) ? 12 : d.getHours();
  const isNight = hour >= 20 || hour < 5;
  if (!isNight) return { isNightSession: false, nightHours: 0 };

  // Rough estimate: hours remaining in 20:00–05:00 window from start
  let nightHours;
  if (hour >= 20) {
    // e.g. start 22:00, window ends at 05:00 next day = 7 hrs remaining
    nightHours = Math.min(durationHrs, 24 - hour + 5);
  } else {
    // e.g. start 03:00, window ends at 05:00 = 2 hrs remaining
    nightHours = Math.min(durationHrs, 5 - hour);
  }
  return { isNightSession: true, nightHours: Math.round(nightHours * 10) / 10 };
}

/** "strava" → "strava_derived" | "manual"/"gpx" → "manual" */
function deriveSource(provider) {
  if (provider === "manual" || provider === "gpx") return "manual";
  return `${provider}_derived`; // "strava_derived", "garmin_derived"
}

/**
 * ISO week from a local date string like "2026-06-01T07:30:00"
 * Uses local date components, not UTC, so week boundaries match the runner's timezone.
 */
function isoWeekIdFromLocal(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;

  // ISO week: Thu-based week boundary
  const tmp = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  tmp.setDate(tmp.getDate() + 4 - (tmp.getDay() || 7));
  const yearStart = new Date(tmp.getFullYear(), 0, 1);
  const weekNo   = Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7);
  return `${tmp.getFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

/**
 * activityToSessionSignal
 *
 * Maps a ZenX activity (provider-agnostic) → sessionSignal.
 * The result is always aiAllowed:true — it is a ZenX domain object, not
 * a copy of provider data. Fields unavailable from the source default to null/0.
 *
 * @param {object} activity  — ZenX activity from users/{uid}/activities/{id}
 * @returns {object}         — sessionSignal (date is JS Date, not Timestamp)
 */
export function activityToSessionSignal(activity) {
  const startLocal  = activity.startDateLocal ?? activity.startDate ?? null;
  const durationHrs = (activity.movingTimeSec ?? 0) / 3600;

  const surface                     = inferSurface(activity.activityType);
  const { isNightSession, nightHours } = inferNight(startLocal, durationHrs);

  // date as JS Date — caller (integrationDb.writeSessionSignals) converts to Timestamp
  const date   = startLocal ? new Date(startLocal) : null;
  const weekId = isoWeekIdFromLocal(startLocal);

  return {
    // ── Provenance ───────────────────────────────────────────────────────────
    derivedFromId: activity.id,          // "strava_12345678" — used as Firestore docId
    source:        deriveSource(activity.provider),

    // ── Temporal ─────────────────────────────────────────────────────────────
    date,     // JS Date → converted to Timestamp at write time
    weekId,   // "2026-W23"

    // ── ZenX metrics ─────────────────────────────────────────────────────────
    distanceKm:    activity.distanceKm    ?? 0,
    elevationGainM: activity.elevationGainM ?? 0,
    durationSec:   activity.movingTimeSec ?? 0,
    activityType:  activity.activityType  ?? "Run",
    surface,
    isNightSession,
    nightHours,

    // ── Biometrics (nullable — not all providers supply these) ───────────────
    avgHr:     activity.avgHr     ?? null,
    maxHr:     activity.maxHr     ?? null,
    avgCadence: activity.avgCadence ?? null,

    // ── AI gate — always true: this is a ZenX-native object ─────────────────
    aiAllowed: true,
  };
}

/**
 * Batch transform of activities array.
 * Skips activities with no valid startDate or zero distance.
 */
export function activityToSessionSignals(activities) {
  return (activities ?? [])
    .filter(a => a.id && (a.startDateLocal || a.startDate) && (a.distanceKm ?? 0) > 0)
    .map(activityToSessionSignal);
}

// ─── AI Coach Context Builder ─────────────────────────────────────────────────
//
// buildSessionContext formats recent sessionSignals into a text block
// for the askCoach system prompt. Pure function — no Firestore.
//
// Usage in CoachPage.jsx:
//   const sessions = await getSessionSignalsRecent(db, uid, 28);
//   const sessionBlock = buildSessionContext(sessions);
//   // Append to existing system prompt before calling askCoach CF

/**
 * Format a duration in seconds to "1h30" or "45m".
 */
function fmtDurSec(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${m}m`;
}

/**
 * Extract a date string "YYYY-MM-DD" from a sessionSignal date field.
 * Handles JS Date, Firestore Timestamp, or ISO string.
 */
function signalDateStr(dateField) {
  if (!dateField) return "?";
  if (dateField instanceof Date) return dateField.toISOString().slice(0, 10);
  if (typeof dateField.toDate === "function") return dateField.toDate().toISOString().slice(0, 10);
  if (typeof dateField === "string") return dateField.slice(0, 10);
  return "?";
}

/**
 * buildSessionContext
 *
 * Generates a structured text block summarising recent training sessions
 * for injection into the AI Coach system prompt. Designed for ultra running
 * context where multi-week patterns (volume, night running, back-to-back)
 * matter more than individual workouts.
 *
 * @param {object[]} sessionSignals — from getSessionSignalsRecent(), ordered desc
 * @param {number}   recentDays     — window label for the header
 * @returns {string}                — plain text block, empty string if no data
 */
export function buildSessionContext(sessionSignals, recentDays = 28) {
  if (!sessionSignals || sessionSignals.length === 0) return "";

  // Group by weekId, sort weeks descending (recent first)
  const byWeek = {};
  for (const s of sessionSignals) {
    const wk = s.weekId ?? "unknown";
    if (!byWeek[wk]) byWeek[wk] = [];
    byWeek[wk].push(s);
  }
  const weeks = Object.keys(byWeek).sort().reverse();

  const lines = [
    `Training sessions — last ${recentDays} days (${sessionSignals.length} sessions):`,
  ];

  for (const weekId of weeks) {
    const sigs       = byWeek[weekId];
    const totalKm    = sigs.reduce((acc, s) => acc + (s.distanceKm    ?? 0), 0);
    const totalVert  = sigs.reduce((acc, s) => acc + (s.elevationGainM ?? 0), 0);
    const hrValues   = sigs.filter(s => s.avgHr).map(s => s.avgHr);
    const avgHr      = hrValues.length
      ? Math.round(hrValues.reduce((a, b) => a + b, 0) / hrValues.length)
      : null;
    const nightSess  = sigs.filter(s => s.isNightSession).length;
    const trailSess  = sigs.filter(s => s.surface === "trail").length;

    const weekMeta = [
      `${sigs.length} sessions`,
      `${totalKm.toFixed(1)}km`,
      `D+${Math.round(totalVert)}m`,
      avgHr ? `avg HR ${avgHr}` : null,
      nightSess > 0 ? `${nightSess} night` : null,
      trailSess > 0 ? `${trailSess} trail` : null,
    ].filter(Boolean).join(", ");

    lines.push(`  ${weekId}: ${weekMeta}`);

    // Up to 7 sessions per week (ultra weeks can be high volume)
    for (const s of sigs.slice(0, 7)) {
      const dateStr  = signalDateStr(s.date);
      const durStr   = fmtDurSec(s.durationSec ?? 0);
      const hrStr    = s.avgHr ? ` HR:${s.avgHr}` : "";
      const nightStr = s.isNightSession ? ` 🌙${s.nightHours > 0 ? s.nightHours + "h" : ""}` : "";
      const vertStr  = (s.elevationGainM ?? 0) > 0 ? ` D+${Math.round(s.elevationGainM)}m` : "";
      lines.push(
        `    ${dateStr}: ${s.activityType ?? "Run"} ${(s.distanceKm ?? 0).toFixed(1)}km${vertStr} ${durStr}${hrStr}${nightStr}`
      );
    }
  }

  return lines.join("\n");
}