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

const STRENGTH_FOCUS_KEYWORDS = [
  ["core", ["core", "abs", "abdominal", "plank", "trunk"]],
  ["legs", ["leg", "legs", "quad", "quads", "squat", "lunge", "hamstring"]],
  ["calves", ["calf", "calves", "soleus", "gastrocnemius"]],
  ["glutes", ["glute", "glutes", "hip thrust", "bridge"]],
  ["posterior_chain", ["posterior", "deadlift", "hinge", "back extension"]],
  ["upper", ["upper", "chest", "shoulder", "back", "pull", "push", "bench", "row"]],
  ["mobility", ["mobility", "stretch", "yoga", "prehab", "rehab", "activation"]],
  ["full_body", ["full body", "full-body", "total body", "circuit"]],
];

export function inferStrengthFocusFromText(...parts) {
  const text = parts.filter(Boolean).join(" ").toLowerCase();
  if (!text) return [];
  const focus = [];
  for (const [key, keywords] of STRENGTH_FOCUS_KEYWORDS) {
    if (keywords.some(word => text.includes(word))) focus.push(key);
  }
  return [...new Set(focus)];
}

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
  const activityType = STRAVA_TYPE_MAP[stravaActivity.type] ?? stravaActivity.type ?? "Unknown";
  const inferredStrengthFocus = activityType === "Strength"
    ? inferStrengthFocusFromText(stravaActivity.name, stravaActivity.description)
    : [];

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
    calories: stravaActivity.calories ?? null,
    startDate,
    startDateLocal,
    activityType,
    name: stravaActivity.name ?? "",
    strengthFocus: inferredStrengthFocus.length ? inferredStrengthFocus : null,
    strengthFocusSource: inferredStrengthFocus.length ? "provider_text_inferred" : null,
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

const STRAVA_NON_DISTANCE_TYPES = new Set(["WeightTraining", "Yoga", "Workout"]);

export function isSupportedStravaActivity(stravaActivity = {}) {
  if (!stravaActivity.id || !stravaActivity.start_date) return false;
  if ((stravaActivity.distance ?? 0) > 0) return true;
  return STRAVA_NON_DISTANCE_TYPES.has(stravaActivity.type);
}

/**
 * Transform an array of Strava activities.
 * Keeps distance-based activities plus non-distance support activities such as
 * WeightTraining/Yoga/Workout so Strength work can enter the support pipeline.
 *
 * @param {object[]} stravaActivities
 * @returns {object[]} transformed ZenX activities
 */
export function transformStravaActivities(stravaActivities) {
  return (stravaActivities ?? [])
    .filter(isSupportedStravaActivity)
    .map(transformStravaActivity);
}

// ─── Manual Activity Transform ────────────────────────────────────────────────
//
// Converts a manual session form payload (from TrainingPage SESSION tab)
// into the ZenX activity schema for writing to users/{uid}/activities/.
//
// Manual activities:
//   - provider: "manual"
//   - aiAllowed: true  (user-owned data, no 3rd party terms restriction)
//   - providerId: nanoid-style string generated by caller
//   - No attribution required
//
// Activity types mapped from manual form:
//   run/road      → "Run"
//   run/road vert → "Run" (vertical training)
//   run/trail     → "TrailRun"
//   strength      → "Strength"
//   cross_train   → "CrossTraining"

const MANUAL_ACTIVITY_TYPE_MAP = {
  run_road:        "Run",
  run_trail:       "TrailRun",
  strength:        "Strength",
  cross_train:     "CrossTraining",
};

/**
 * manualActivityToActivity
 *
 * Maps a manual session form payload → ZenX activity schema.
 * Caller must supply a unique `providerId` (e.g. crypto.randomUUID() or Date.now()).
 * Caller sets syncedAt at write time.
 *
 * @param {object} sess     — manual session form state (from TrainingPage)
 * @param {string} providerId — unique ID string (caller-generated)
 * @returns {object}          — ZenX activity (ready to write, minus syncedAt)
 */
export function manualActivityToActivity(sess, providerId) {
  const actType = sess.activityType ?? "strength";
  const surface = actType === "run" ? (sess.runSurface ?? "road") : null;
  const typeKey = actType === "run" ? `run_${surface}` : actType;
  const activityType = MANUAL_ACTIVITY_TYPE_MAP[typeKey] ?? "Workout";

  // Date may arrive as a "YYYY-MM-DD" string, JS Date, Firestore Timestamp,
  // or ISO string. Normalize before building provider-agnostic timestamps.
  const dateStr = normalizeManualDate(sess.dateKey ?? sess.date);
  // startDate: ISO UTC approximation (midnight UTC of that day)
  const startDate = `${dateStr}T00:00:00.000Z`;
  // startDateLocal: local midnight
  const startDateLocal = `${dateStr}T00:00:00`;

  const distanceKm    = actType !== "strength" ? (parseFloat(sess.distance) || 0) : 0;
  const durationMin   = parseFloat(sess.duration) || 0;
  const movingTimeSec = Math.round(durationMin * 60);

  // Elevation: trail D+ or road vert D+; treadmill uses computed equiv
  const elevationGainM = parseFloat(
    sess.verticalGain || sess.verticalGainEquiv || 0
  );

  return {
    provider:       "manual",
    providerId:     String(providerId),
    aiAllowed:      true,        // manual data, no API terms restriction
    attribution:    null,
    distanceKm,
    movingTimeSec,
    elevationGainM,
    avgHr:          null,        // manual sessions don't capture HR
    maxHr:          null,
    avgCadence:     null,
    startDate,
    startDateLocal,
    activityType,
    name:           sess.notes ? sess.notes.slice(0, 80) : activityType,
    dedupeKey:      computeDedupeKey(startDate, distanceKm),
    duplicateOf:    null,

    // Manual-specific fields preserved for display + signal enrichment
    runSurface:     surface,
    roadSubType:    actType === "run" && surface === "road" ? (sess.roadSubType ?? "easy") : null,
    trailTerrain:   actType === "run" && surface === "trail" ? (sess.trailTerrain ?? "trail_easy") : null,
    perceivedEffort: parseFloat(sess.perceivedEffort) || null,
    nightRunning:   sess.nightRunning ?? false,
    nightDurationHours: sess.nightRunning ? (parseFloat(sess.nightDurationHours) || 0) : 0,
    backToBack:     sess.backToBack ?? false,
    fuelingUsed:    sess.fuelingUsed ?? false,
    gelRatio:       sess.fuelingUsed ? (parseFloat(sess.gelRatio) || 50) : null,
    fuelingFrequency: sess.fuelingUsed ? (sess.fuelingFrequency ?? null) : null,
    strengthFocus:  actType === "strength" ? (sess.strengthFocus ?? []) : null,
    notes:          sess.notes || null,
    maxGradient:    sess.maxGradient ? (parseFloat(sess.maxGradient) || null) : null,
    // syncedAt set by caller
  };
}

function normalizeManualDate(value) {
  const raw = typeof value?.toDate === "function" ? value.toDate() : value;
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const date = raw instanceof Date ? raw : new Date(raw ?? Date.now());
  if (isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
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
 * "Night adaptation" means overnight/circadian-low exposure, not an ordinary
 * evening workout. A session qualifies only when it reaches 02:00–05:00 local
 * time for at least 30 minutes. nightHours reports its 00:00–05:00 overlap.
 */
export function inferNight(startDateLocal, durationHrs) {
  const match = typeof startDateLocal === "string"
    ? startDateLocal.match(/T(\d{2}):(\d{2})/)
    : null;
  if (!match || !Number.isFinite(durationHrs) || durationHrs <= 0) {
    return { isNightSession: false, nightHours: 0, eveningSession: false };
  }

  const startMin = Number(match[1]) * 60 + Number(match[2]);
  const endMin = startMin + durationHrs * 60;
  const overlap = (a1, a2, b1, b2) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
  const overnightMinutes =
    overlap(startMin, endMin, 0, 5 * 60) +
    overlap(startMin, endMin, 24 * 60, 29 * 60);
  const circadianLowMinutes =
    overlap(startMin, endMin, 2 * 60, 5 * 60) +
    overlap(startMin, endMin, 26 * 60, 29 * 60);
  const isNightSession = circadianLowMinutes >= 30;

  return {
    isNightSession,
    nightHours: isNightSession ? Math.round((overnightMinutes / 60) * 10) / 10 : 0,
    eveningSession: !isNightSession && startMin >= 18 * 60,
  };
}

export function classifyFuelingRequirement(durationSec = 0) {
  const durationMin = Number(durationSec) / 60;
  if (durationMin < 75) return "not_required";
  if (durationMin < 150) return "optional";
  return "recommended";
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
  // Handle Firestore Timestamp objects (.toDate()) or JS Date objects
  const d = typeof dateStr?.toDate === "function" ? dateStr.toDate()
          : dateStr instanceof Date ? dateStr
          : new Date(dateStr);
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
  const { isNightSession, nightHours, eveningSession } = inferNight(startLocal, durationHrs);
  const fuelingRequirement = classifyFuelingRequirement(activity.movingTimeSec);
  const fuelingReported = typeof activity.fuelingUsed === "boolean";

  // date as JS Date — caller (integrationDb.writeSessionSignals) converts to Timestamp.
  // ALWAYS use startDate (UTC ISO with 'Z') — timezone-agnostic in all environments.
  // startDateLocal has no tz suffix → treated as UTC in CF/Node.js → off by +7h for
  // Vietnam evening runs (after 17:00 local = next UTC day).
  const dateSource = activity.startDate ?? startLocal ?? null;
  const date   = dateSource ? new Date(dateSource) : null;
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
    eveningSession,

    // ── Biometrics (nullable — not all providers supply these) ───────────────
    avgHr:     activity.avgHr     ?? null,
    maxHr:     activity.maxHr     ?? null,
    avgCadence: activity.avgCadence ?? null,
    calories:   activity.calories   ?? null,

    // ── Manual-only enrichment fields (null for synced activities) ───────────
    // Preserved from manualActivityToActivity for richer signal aggregation.
    // Strength and cross-train sessions: distanceKm=0, still write for hadStrength tracking.
    perceivedEffort:  activity.perceivedEffort  ?? null,
    backToBack:       activity.backToBack       ?? false,
    fuelingRequirement,
    fuelingDataStatus: fuelingReported ? "reported" : "unknown",
    fuelingUsed:      fuelingReported ? activity.fuelingUsed : null,
    gelRatio:         activity.fuelingUsed ? (activity.gelRatio ?? null) : null,
    fuelingFrequency: activity.fuelingUsed ? (activity.fuelingFrequency ?? null) : null,
    strengthFocus:    activity.strengthFocus    ?? activity.userEnrichment?.strengthFocus ?? null,
    strengthFocusSource: activity.strengthFocusSource ?? activity.userEnrichment?.strengthFocusSource ?? null,
    userEnrichment:   activity.userEnrichment   ?? null,

    // ── AI gate — always true: this is a ZenX-native object ─────────────────
    aiAllowed: true,
  };
}

/**
 * Batch transform of activities array.
 * Skips activities with no valid startDate or zero distance.
 */
export function activityToSessionSignals(activities) {
  const NON_DISTANCE_TYPES = new Set(["Strength", "WeightTraining", "CrossTraining", "Yoga", "Workout"]);
  return (activities ?? [])
    .filter(a => {
      if (!a.id || !(a.startDateLocal || a.startDate)) return false;
      // Strength/CrossTraining: distance is 0 by design — still valid
      if (NON_DISTANCE_TYPES.has(a.activityType)) return true;
      return (a.distanceKm ?? 0) > 0;
    })
    .map(activityToSessionSignal)
    .filter(s => s.date !== null && !isNaN(s.date?.getTime?.())); // drop signals with invalid date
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
    const strengthSess = sigs.filter(s => String(s.activityType ?? "").toLowerCase().includes("strength"));
    const crossSess = sigs.filter(s => {
      const type = String(s.activityType ?? "").toLowerCase();
      return type.includes("cross") || type.includes("ride") || type.includes("swim") || type.includes("yoga");
    });

    const weekMeta = [
      `${sigs.length} sessions`,
      `${totalKm.toFixed(1)}km`,
      `D+${Math.round(totalVert)}m`,
      avgHr ? `avg HR ${avgHr}` : null,
      nightSess > 0 ? `${nightSess} night` : null,
      trailSess > 0 ? `${trailSess} trail` : null,
      strengthSess.length > 0 ? `${strengthSess.length} strength` : null,
      crossSess.length > 0 ? `${crossSess.length} cross-train` : null,
    ].filter(Boolean).join(", ");

    lines.push(`  ${weekId}: ${weekMeta}`);

    // Up to 7 sessions per week (ultra weeks can be high volume)
    for (const s of sigs.slice(0, 7)) {
      const dateStr  = signalDateStr(s.date);
      const durStr   = fmtDurSec(s.durationSec ?? 0);
      const hrStr    = s.avgHr ? ` HR:${s.avgHr}` : "";
      const nightStr = s.isNightSession ? ` 🌙${s.nightHours > 0 ? s.nightHours + "h" : ""}` : "";
      const vertStr  = (s.elevationGainM ?? 0) > 0 ? ` D+${Math.round(s.elevationGainM)}m` : "";
      const focusStr = Array.isArray(s.strengthFocus) && s.strengthFocus.length
        ? ` focus:${s.strengthFocus.join("+")}`
        : "";
      const rpeStr = s.perceivedEffort != null ? ` RPE:${s.perceivedEffort}` : "";
      lines.push(
        `    ${dateStr}: ${s.activityType ?? "Run"} ${(s.distanceKm ?? 0).toFixed(1)}km${vertStr} ${durStr}${focusStr}${rpeStr}${hrStr}${nightStr}`
      );
    }
  }

  return lines.join("\n");
}
