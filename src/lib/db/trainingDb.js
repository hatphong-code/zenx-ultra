// ZenX Ultra — Training DB v2.1 (sessions + weekly signals + session signals rollup)
// v2.0: aggregateWeekFromSessions() — weekly signal now computed FROM sessions
// v2.1: writeWeeklySignalsFromSessionSignals() — roll up from sessionSignals collection
import {
  collection, doc, addDoc, setDoc, getDoc, getDocs, updateDoc, deleteDoc,
  query, orderBy, limit, where, serverTimestamp, Timestamp, writeBatch,
} from "firebase/firestore";
import { db } from "../../firebase";
import { computeWeeklyFeatures } from "../engines/signalEngine";
import { computeWeeklyRecoveryContext } from "../engines/recoveryContextEngine";
import { buildRaceContextTransition } from "../engines/planContinuityEngine";
import {
  manualActivityToActivity,
  activityToSessionSignal,
  classifyFuelingRequirement,
} from "../integrations/activityTransform";

const sessCol = (uid) => collection(db, `users/${uid}/trainingSessions`);
const weekCol = (uid) => collection(db, `users/${uid}/weeklySignals`);
const weekRef = (uid, weekId) => doc(db, `users/${uid}/weeklySignals/${weekId}`);
const recoveryCol = (uid) => collection(db, `users/${uid}/recoveryCheckins`);
const recoveryRef = (uid, dateKey) => doc(db, `users/${uid}/recoveryCheckins/${dateKey}`);
const activityRef = (uid, activityId) => doc(db, `users/${uid}/activities/${activityId}`);
const sessionSignalRef = (uid, signalId) => doc(db, `users/${uid}/sessionSignals/${signalId}`);

// ── Helpers ──────────────────────────────────────────────────────────────────

/** weekId format: "2026-W21" — ISO week */
function getWeekBounds(weekId) {
  // Guard: null/undefined/malformed weekId → return epoch so callers can detect invalid result
  if (!weekId || typeof weekId !== "string" || !weekId.includes("-W")) {
    console.warn("[trainingDb] getWeekBounds: invalid weekId", weekId);
    return { monday: new Date(0), sunday: new Date(0) };
  }
  // Parse "2026-W21" → Monday 00:00 and Sunday 23:59 of that week
  const [yearStr, wStr] = weekId.split("-W");
  const year = parseInt(yearStr);
  const week = parseInt(wStr);

  // Jan 4 is always in week 1 (ISO 8601)
  const jan4  = new Date(year, 0, 4);
  const dayOfWeek = jan4.getDay() || 7; // 1=Mon..7=Sun
  const monday = new Date(jan4);
  monday.setDate(jan4.getDate() - (dayOfWeek - 1) + (week - 1) * 7);
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  return { monday, sunday };
}

/** Surface is trail */
function isTrailSurface(s) {
  return s?.runSurface === "trail";
}

// ── Session CRUD ─────────────────────────────────────────────────────────────

export async function addTrainingSession(uid, data) {
  if (data?.activityType === "strength") {
    const enriched = await tryEnrichExistingStrengthActivity(uid, data).catch(error => {
      console.warn("addTrainingSession: strength enrichment lookup failed", error);
      return null;
    });
    if (enriched?.activityId) {
      await addDoc(sessCol(uid), {
        ...data,
        source: "manual_enrichment",
        enrichedActivityId: enriched.activityId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return enriched.activityId;
    }
  }
  // Legacy write (trainingSessions) — kept for backward compat with getRecentSessions
  const ref = await addDoc(sessCol(uid), {
    ...data,
    source:    "manual",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Pipeline write: activities/{manual_<id>} + sessionSignals/{manual_<id>}
  // This puts manual sessions into the unified pipeline alongside Strava data
  try {
    const providerId = ref.id;
    const activity   = manualActivityToActivity(data, providerId);
    const docId      = `manual_${providerId}`;
    const now        = new Date().toISOString();
    const actRef     = doc(db, "users", uid, "activities", docId);

    // Write activity
    await setDoc(actRef, { ...activity, id: docId, syncedAt: now });

    // Write sessionSignal immediately (no batch needed for single write)
    const signal = activityToSessionSignal({ ...activity, id: docId });
    const sigRef = doc(db, "users", uid, "sessionSignals", docId);
    const dateTs = signal.date instanceof Date ? Timestamp.fromDate(signal.date) : null;
    await setDoc(sigRef, { ...signal, date: dateTs, createdAt: serverTimestamp() });
  } catch (e) {
    // Pipeline write is best-effort — legacy write already succeeded
    console.warn("addTrainingSession: pipeline write failed", e);
  }

  return ref.id;
}

export async function enrichStrengthActivity(uid, activityId, enrichment = {}) {
  if (!uid || !activityId) throw new Error("Missing uid/activityId");
  const focus = Array.isArray(enrichment.strengthFocus)
    ? [...new Set(enrichment.strengthFocus.filter(Boolean))]
    : [];
  const perceivedEffort = Number(enrichment.perceivedEffort);
  const userEnrichment = {
    strengthFocus: focus,
    strengthFocusSource: "user_enrichment",
    perceivedEffort: Number.isFinite(perceivedEffort) && perceivedEffort > 0 ? perceivedEffort : null,
    notes: enrichment.notes ?? null,
    updatedAt: new Date().toISOString(),
  };
  const payload = {
    strengthFocus: focus,
    strengthFocusSource: "user_enrichment",
    userEnrichment,
    updatedAt: serverTimestamp(),
  };
  if (userEnrichment.perceivedEffort) payload.perceivedEffort = userEnrichment.perceivedEffort;

  await Promise.all([
    setDoc(activityRef(uid, activityId), payload, { merge: true }),
    setDoc(sessionSignalRef(uid, activityId), {
      strengthFocus: payload.strengthFocus,
      strengthFocusSource: payload.strengthFocusSource,
      perceivedEffort: payload.perceivedEffort ?? null,
      userEnrichment,
      updatedAt: serverTimestamp(),
    }, { merge: true }),
  ]);
  return { activityId, strengthFocus: focus };
}

async function tryEnrichExistingStrengthActivity(uid, data) {
  const focus = Array.isArray(data?.strengthFocus) ? data.strengthFocus.filter(Boolean) : [];
  if (!focus.length) return null;
  const date = data.date instanceof Date ? data.date : data.date ? new Date(data.date) : null;
  if (!date || isNaN(date.getTime())) return null;
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 1);

  const snap = await getDocs(query(
    sigCol(uid),
    where("date", ">=", Timestamp.fromDate(start)),
    where("date", "<", Timestamp.fromDate(end))
  ));
  const durationSec = Number(data.duration ?? 0) * 60;
  const target = snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter(sig => {
      const type = String(sig.activityType ?? "").toLowerCase();
      const source = String(sig.source ?? "");
      const hasFocus = Array.isArray(sig.strengthFocus) && sig.strengthFocus.length > 0;
      return (type.includes("strength") || type.includes("weight")) && !source.includes("manual") && !hasFocus;
    })
    .sort((a, b) => Math.abs(durationSec - Number(a.durationSec ?? 0)) - Math.abs(durationSec - Number(b.durationSec ?? 0)))[0];

  if (!target?.id) return null;
  return enrichStrengthActivity(uid, target.id, {
    strengthFocus: focus,
    perceivedEffort: data.perceivedEffort,
    notes: data.notes,
  });
}

export async function getRecentSessions(uid, count = 10) {
  const q    = query(sessCol(uid), orderBy("date", "desc"), limit(count));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getRecoveryExceptionsForWeek(uid, weekId) {
  const snap = await getDocs(query(recoveryCol(uid), where("weekId", "==", weekId)));
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => String(b.dateKey).localeCompare(String(a.dateKey)));
}

export async function saveRecoveryException(uid, data) {
  await setDoc(recoveryRef(uid, data.dateKey), {
    dateKey: data.dateKey,
    weekId: data.weekId,
    sleepHours: data.sleepHours ?? null,
    stressLevel: data.stressLevel ?? null,
    updatedAt: serverTimestamp(),
  }, { merge: true });
  return syncWeeklyRecoveryContext(uid, data.weekId);
}

export async function deleteRecoveryException(uid, dateKey, weekId) {
  await deleteDoc(recoveryRef(uid, dateKey));
  return syncWeeklyRecoveryContext(uid, weekId);
}

export async function syncWeeklyRecoveryContext(uid, weekId) {
  const exceptions = await getRecoveryExceptionsForWeek(uid, weekId);
  const context = computeWeeklyRecoveryContext(exceptions);
  await saveWeeklyContext(uid, weekId, context);
  return { exceptions, context };
}

// ── Weekly aggregation ────────────────────────────────────────────────────────

/**
 * aggregateWeekFromSessions
 * Queries all sessions in weekId's date range and computes aggregate signals.
 * Returns the aggregated signal object (does NOT save to Firestore).
 */
export async function aggregateWeekFromSessions(uid, weekId) {
  const { monday, sunday } = getWeekBounds(weekId);

  const q    = query(sessCol(uid),
    where("date", ">=", monday),
    where("date", "<=", sunday),
    orderBy("date", "asc")
  );
  const snap = await getDocs(q);
  const sessions = snap.docs.map(d => ({ id: d.id, ...d.data() }));

  if (sessions.length === 0) return null;

  // ── Aggregate run metrics ─────────────────────────────────────────────────
  let totalDistance        = 0;
  let totalVertical        = 0;
  let longestRunKm         = 0;
  let sessionCount         = sessions.length;
  let hadBackToBack        = false;
  let hadNightRun          = false;
  let nightTotalHours      = 0;
  let hadStrengthSession   = false;
  let strengthSessionCount = 0;
  let strengthDurationMin  = 0;
  let coreDurationMin      = 0;
  let crossTrainSessionCount = 0;
  let crossTrainDurationMin = 0;
  let crossTrainLoad       = 0;
  let supportSessionCount  = 0;
  let runSessionCount      = 0;
  const strengthFocusCounts = {};
  let trailSessionCount    = 0;
  let fuelingTrailSessions = 0;
  let fuelingEligibleSessionCount = 0;
  let fuelingObservedSessionCount = 0;
  let fueledEligibleSessionCount = 0;
  let gelRatioSum          = 0;
  let gelRatioCount        = 0;
  let legFatigueLoad       = 0;  // 0–100

  // Back-to-back detection: sessions on consecutive dates
  const dateSet = new Set();

  for (const s of sessions) {
    const actType  = s.activityType ?? "run";
    const distance = s.distance ?? 0;
    const vertical = s.verticalGain ?? 0;

    // Date for B2B detection
    const d = s.date?.toDate ? s.date.toDate() : new Date(s.date);
    if (!isNaN(d)) {
      const dateKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      dateSet.add(dateKey);
    }

    if (actType === "strength") {
      hadStrengthSession = true;
      strengthSessionCount++;
      supportSessionCount++;
      const durationMin = Number(s.duration ?? 0);
      strengthDurationMin += durationMin;
      // Leg fatigue: full_body=60, legs=80, core/upper=20
      const focus = s.strengthFocus ?? [];
      for (const key of focus) strengthFocusCounts[key] = (strengthFocusCounts[key] ?? 0) + 1;
      if (focus.includes("core")) coreDurationMin += durationMin;
      const legLoad = focus.includes("legs") ? 80
        : focus.includes("full_body") ? 60
        : 20;
      legFatigueLoad = Math.max(legFatigueLoad, legLoad);
      continue; // strength doesn't contribute to running metrics
    }

    if (actType === "cross_train") {
      const durationMin = Number(s.duration ?? 0);
      const rpe = Number(s.perceivedEffort ?? 5);
      crossTrainSessionCount++;
      supportSessionCount++;
      crossTrainDurationMin += durationMin;
      crossTrainLoad += durationMin * rpe;
      continue;
    }

    // Run session
    runSessionCount++;
    totalDistance += distance;
    totalVertical += vertical;
    if (distance > longestRunKm) longestRunKm = distance;

    // Night modifiers
    const nightHrs = s.nightDurationHours ?? (s.nightRunning ? 1 : 0);
    if (nightHrs > 0) {
      hadNightRun     = true;
      nightTotalHours += nightHrs;
    }

    const fuelingRequirement = classifyFuelingRequirement(Number(s.duration ?? 0) * 60);
    if (fuelingRequirement === "recommended") {
      fuelingEligibleSessionCount++;
      if (typeof s.fuelingUsed === "boolean") {
        fuelingObservedSessionCount++;
        if (s.fuelingUsed) fueledEligibleSessionCount++;
      }
    }

    // Trail metadata retained for compatibility; fueling eligibility is duration-based.
    if (isTrailSurface(s)) {
      trailSessionCount++;
      if (s.fuelingUsed) {
        fuelingTrailSessions++;
        if (s.gelRatio !== undefined && s.gelRatio !== null) {
          gelRatioSum   += s.gelRatio;
          gelRatioCount++;
        }
      }
    }
  }

  // Back-to-back: any 2 consecutive calendar days with sessions
  const sortedDates = Array.from(dateSet).sort();
  for (let i = 1; i < sortedDates.length; i++) {
    const [y1, m1, d1] = sortedDates[i - 1].split("-").map(Number);
    const [y2, m2, d2] = sortedDates[i].split("-").map(Number);
    const a = new Date(y1, m1, d1);
    const b = new Date(y2, m2, d2);
    const diffDays = Math.round((b - a) / 86400000);
    if (diffDays === 1) { hadBackToBack = true; break; }
  }

  const avgGelRatio = gelRatioCount > 0
    ? Math.round(gelRatioSum / gelRatioCount)
    : 50; // default if no fueling data

  return {
    totalDistance:        Math.round(totalDistance * 10) / 10,
    totalVertical:        Math.round(totalVertical),
    longestRunKm:         Math.round(longestRunKm * 10) / 10,
    sessionCount,
    hadBackToBack,
    hadNightRun,
    nightTotalHours:      Math.round(nightTotalHours * 10) / 10,
    hadStrengthSession,
    strengthSessionCount,
    strengthDurationMin: Math.round(strengthDurationMin),
    coreDurationMin: Math.round(coreDurationMin),
    strengthFocusCounts,
    crossTrainSessionCount,
    crossTrainDurationMin: Math.round(crossTrainDurationMin),
    crossTrainLoad: Math.round(crossTrainLoad),
    supportSessionCount,
    runSessionCount,
    trailSessionCount,
    fuelingTrailSessions,
    fuelingEligibleSessionCount,
    fuelingObservedSessionCount,
    fueledEligibleSessionCount,
    avgGelRatio,
    legFatigueLoad,
    // fuelingConsistency kept for legacy compat — computed from trail sessions
    fuelingConsistency: trailSessionCount > 0
      ? Math.round((fuelingTrailSessions / trailSessionCount) * 100)
      : 0,
  };
}

// ── Weekly signal save ────────────────────────────────────────────────────────

/**
 * saveWeeklySignal
 * Merges aggregated session data with context (sleep, stress) → computes features → saves.
 *
 * @param {string} uid
 * @param {string} weekId       — "2026-W21"
 * @param {object} signalData   — aggregated from sessions + context fields
 */
export async function saveWeeklySignal(uid, weekId, signalData) {
  const features = computeWeeklyFeatures(signalData);
  await setDoc(weekRef(uid, weekId), {
    weekId,
    ...signalData,
    _features:  features,
    computedAt: serverTimestamp(),
  }, { merge: true });
  return features;
}

export async function getRecentWeeklySignals(uid, count = 8) {
  const q    = query(weekCol(uid), orderBy("weekId", "desc"), limit(count));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

/**
 * saveWeeklyContext
 * Save only sleep/stress context for a week — independent of session aggregation.
 * Sets manualOverride:true so sync pipeline never overwrites this context.
 * Called from Week Log tab even when no synced sessions exist.
 *
 * @param {string} uid
 * @param {string} weekId
 * @param {object} context — { avgSleepHours, avgStressLevel }
 */
export async function saveWeeklyContext(uid, weekId, context) {
  const ref      = weekRef(uid, weekId);
  const existing = await getDoc(ref);
  const base     = existing.exists() ? existing.data() : {};

  // D5-fix: re-aggregate live activity metrics so snapshot is always current.
  // Activity data (totalDistance, sessions...) changes with every Strava sync —
  // it must never be frozen from a previous save.
  const liveAgg = await aggregateWeekFromSessionSignals(uid, weekId).catch(() => null);

  const merged = {
    ...base,
    ...(liveAgg ?? {}),          // overlay fresh activity metrics
    weekId,
    avgSleepHours:  Number.isFinite(Number(context.avgSleepHours)) ? Number(context.avgSleepHours) : 7,
    avgStressLevel: Number.isFinite(Number(context.avgStressLevel)) ? Number(context.avgStressLevel) : 5,
    recoveryIssueDays: context.recoveryIssueDays ?? 0,
    sleepIssueDays: context.sleepIssueDays ?? 0,
    stressIssueDays: context.stressIssueDays ?? 0,
    recoveryContextSource: context.recoveryContextSource ?? "daily_exceptions",
    manualOverride: true,
  };
  const features = computeWeeklyFeatures(merged);
  await setDoc(ref, { ...merged, _features: features, computedAt: serverTimestamp() }, { merge: true });
  return features;
}
// ─── Session Signals → Weekly Rollup ─────────────────────────────────────────
//
// D4-INT-S3: aggregate sessionSignals for one week → write weeklySignals/{weekId}.
// Merge rule:
//   manualOverride === true  → skip (manual entry wins, never overwritten by sync)
//   doc not found            → write new
//   syncedFromActivities true → overwrite (fresher sync data)
//   manual doc, no override  → overwrite (sync wins over stale manual)

const sigCol = (uid) => collection(db, `users/${uid}/sessionSignals`);

/**
 * aggregateWeekFromSessionSignals
 * Reads sessionSignals for weekId's date range and computes aggregate metrics.
 * Returns null if no signals found.
 * Output shape is compatible with saveWeeklySignal / computeWeeklyFeatures.
 *
 * @param {string} uid
 * @param {string} weekId — "2026-W23"
 * @returns {object|null}
 */
export async function aggregateWeekFromSessionSignals(uid, weekId) {
  if (!weekId || typeof weekId !== "string" || !weekId.includes("-W")) {
    console.warn("[trainingDb] aggregateWeekFromSessionSignals: invalid weekId", weekId);
    return null;
  }
  const { monday, sunday } = getWeekBounds(weekId);

  const q    = query(sigCol(uid),
    where("date", ">=", Timestamp.fromDate(monday)),
    where("date", "<=", Timestamp.fromDate(sunday)),
    orderBy("date", "asc")
  );
  const snap = await getDocs(q);
  const sigs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  if (sigs.length === 0) return null;

  let totalDistance      = 0;
  let totalVertical      = 0;
  let longestRunKm       = 0;
  let hadNightRun        = false;
  let nightTotalHours    = 0;
  let trailSessionCount  = 0;
  const dateSet          = new Set();
  const hrValues         = [];

  let hadStrengthSession   = false;
  let strengthSessionCount = 0;
  let strengthDurationMin = 0;
  let coreDurationMin = 0;
  let crossTrainSessionCount = 0;
  let crossTrainDurationMin = 0;
  let crossTrainLoad = 0;
  let supportSessionCount = 0;
  let runSessionCount = 0;
  let legFatigueLoad = 0;
  const strengthFocusCounts = {};
  let fuelingTrailSessions = 0;
  let fuelingEligibleSessionCount = 0;
  let fuelingObservedSessionCount = 0;
  let fueledEligibleSessionCount = 0;
  let gelRatioSum          = 0;
  let gelRatioCount        = 0;

  for (const s of sigs) {
    const actType = s.activityType ?? "Run";
    const isRun = ["Run", "TrailRun", "Hike", "Walk", "VirtualRun"].includes(actType);
    const isStrength = ["Strength", "WeightTraining"].includes(actType) || s.strengthFocus;
    const isCross    = ["CrossTraining", "Ride", "Swim", "Yoga"].includes(actType);

    // Date for back-to-back detection (all session types)
    const dateField = s.date;
    const d = dateField?.toDate ? dateField.toDate()
            : dateField instanceof Date ? dateField
            : dateField ? new Date(dateField) : null;
    if (d && !isNaN(d)) {
      dateSet.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
    }

    // Strength/CrossTraining: preserve support load, skip running metrics.
    if (isStrength) {
      const durationMin = Number(s.durationSec ?? 0) / 60;
      const focus = Array.isArray(s.strengthFocus) ? s.strengthFocus : [];
      hadStrengthSession = true;
      strengthSessionCount++;
      supportSessionCount++;
      strengthDurationMin += durationMin;
      for (const key of focus) strengthFocusCounts[key] = (strengthFocusCounts[key] ?? 0) + 1;
      if (focus.includes("core")) coreDurationMin += durationMin;
      const legLoad = focus.includes("legs") ? 80 : focus.includes("full_body") ? 60 : focus.length ? 20 : 35;
      legFatigueLoad = Math.max(legFatigueLoad, legLoad);
      continue;
    }
    if (isCross) {
      const durationMin = Number(s.durationSec ?? 0) / 60;
      const rpe = Number(s.perceivedEffort ?? 5);
      crossTrainSessionCount++;
      supportSessionCount++;
      crossTrainDurationMin += durationMin;
      crossTrainLoad += durationMin * rpe;
      continue;
    }
    if (!isRun)     { continue; }
    runSessionCount++;

    const dist = s.distanceKm    ?? 0;
    const vert = s.elevationGainM ?? 0;

    totalDistance += dist;
    totalVertical += vert;
    if (dist > longestRunKm) longestRunKm = dist;

    if (s.isNightSession)  { hadNightRun = true; nightTotalHours += s.nightHours ?? 0; }
    const fuelingRequirement = s.fuelingRequirement
      ?? classifyFuelingRequirement(s.durationSec ?? 0);
    if (fuelingRequirement === "recommended") {
      fuelingEligibleSessionCount++;
      const providerDerived = String(s.source ?? "").endsWith("_derived");
      const observed = s.fuelingDataStatus === "reported"
        || (!providerDerived && typeof s.fuelingUsed === "boolean");
      if (observed) {
        fuelingObservedSessionCount++;
        if (s.fuelingUsed === true) fueledEligibleSessionCount++;
      }
    }
    if (s.surface === "trail") {
      trailSessionCount++;
      // Fueling data from manual sessions
      if (s.fuelingUsed) {
        fuelingTrailSessions++;
        if (s.gelRatio != null) { gelRatioSum += s.gelRatio; gelRatioCount++; }
      }
    }
    if (s.avgHr) hrValues.push(s.avgHr);
  }

  // Back-to-back: consecutive calendar days
  let hadBackToBack = false;
  const sortedDates = Array.from(dateSet).sort();
  for (let i = 1; i < sortedDates.length; i++) {
    const [y1, m1, d1] = sortedDates[i - 1].split("-").map(Number);
    const [y2, m2, d2] = sortedDates[i].split("-").map(Number);
    const diff = Math.round((new Date(y2, m2, d2) - new Date(y1, m1, d1)) / 86400000);
    if (diff === 1) { hadBackToBack = true; break; }
  }

  const avgHrWeek = hrValues.length
    ? Math.round(hrValues.reduce((a, b) => a + b, 0) / hrValues.length)
    : null;

  const avgGelRatio = gelRatioCount > 0
    ? Math.round(gelRatioSum / gelRatioCount)
    : null;

  return {
    totalDistance:   Math.round(totalDistance * 10) / 10,
    totalVertical:   Math.round(totalVertical),
    longestRunKm:    Math.round(longestRunKm * 10) / 10,
    sessionCount:    sigs.length,
    hadBackToBack,
    hadNightRun,
    nightTotalHours: Math.round(nightTotalHours * 10) / 10,
    hadStrengthSession,
    strengthSessionCount,
    strengthDurationMin: Math.round(strengthDurationMin),
    coreDurationMin: Math.round(coreDurationMin),
    strengthFocusCounts,
    crossTrainSessionCount,
    crossTrainDurationMin: Math.round(crossTrainDurationMin),
    crossTrainLoad: Math.round(crossTrainLoad),
    supportSessionCount,
    runSessionCount,
    trailSessionCount,
    fuelingTrailSessions,
    fuelingEligibleSessionCount,
    fuelingObservedSessionCount,
    fueledEligibleSessionCount,
    avgGelRatio,
    legFatigueLoad,
    fuelingConsistency: trailSessionCount > 0
      ? Math.round((fuelingTrailSessions / trailSessionCount) * 100)
      : 0,
    // Biometrics — available from sessionSignals
    avgHr: avgHrWeek,
    // Source metadata
    source:               "session_signals",
    syncedFromActivities: true,
  };
}

/**
 * writeWeeklySignalsFromSessionSignals
 * Aggregates sessionSignals for weekId and saves to weeklySignals/{weekId}.
 *
 * Merge rule:
 * - manualOverride:true → skip
 * - else → write/overwrite with aggregated data
 *
 * Note: does NOT set sleepHours/stressLevel/energyLevel — these come from the
 * manual weekly form. If an existing manual doc has them, merge:true preserves them.
 *
 * @param {string} uid
 * @param {string} weekId
 * @returns {"written"|"skipped"|"no_data"}
 */
export async function writeWeeklySignalsFromSessionSignals(uid, weekId) {
  const ref      = weekRef(uid, weekId);
  const existing = await getDoc(ref);
  const existingData = existing.exists() ? existing.data() : null;

  const agg = await aggregateWeekFromSessionSignals(uid, weekId);
  if (!agg) return "no_data";

  if (existingData?.manualOverride === true) {
    // User has set sleep/stress context — preserve it, but ALWAYS refresh activity metrics.
    // Activity data changes with every Strava sync; must never stay frozen from a previous save.
    const merged = {
      ...agg,                                          // fresh activity metrics
      weekId,
      avgSleepHours:  existingData.avgSleepHours  ?? 7,
      avgStressLevel: existingData.avgStressLevel ?? 5,
      recoveryIssueDays: existingData.recoveryIssueDays ?? 0,
      sleepIssueDays: existingData.sleepIssueDays ?? 0,
      stressIssueDays: existingData.stressIssueDays ?? 0,
      recoveryContextSource: existingData.recoveryContextSource ?? "daily_exceptions",
      manualOverride: true,
    };
    const features = computeWeeklyFeatures(merged);
    await setDoc(ref, { ...merged, _features: features, computedAt: serverTimestamp() },
      { merge: true });
    return "merged";
  }

  await saveWeeklySignal(uid, weekId, agg);
  return "written";
}
// ── Active Plan ───────────────────────────────────────────────────────────────
// D5: coachPlans status lifecycle — "draft" → "active" → "archived"
// Only one plan should be active at a time.

const plansCol = (uid) => collection(db, `users/${uid}/coachPlans`);
const planRef  = (uid, id) => doc(db, `users/${uid}/coachPlans/${id}`);
const planFeedbackCol = (uid) => collection(db, `users/${uid}/coachPlanFeedback`);
const planCalibrationRef = (uid) => doc(db, `users/${uid}/coachPreferences/planCalibration`);
const levelAssessmentRef = (uid) => doc(db, `users/${uid}/levelAssessments/current`);
const macroPlanRef = (uid, id) => doc(db, `users/${uid}/macroPlans/${id}`);
const coachPlanningModuleRef = (uid, id) => doc(db, `users/${uid}/coachPlanningModules/${id}`);
const macroPlanReviewsCol = (uid) => collection(db, `users/${uid}/macroPlanReviews`);

/**
 * saveActivePlan
 * Promotes a coachPlan doc to status:"active".
 * Does NOT archive previous active plan — history query handles ordering.
 *
 * @param {string} uid
 * @param {string} planDocId
 */
export async function saveActivePlan(uid, planDocId, continuity = null) {
  const activeQ = query(plansCol(uid), where("status", "==", "active"));
  const activeSnap = await getDocs(activeQ);
  const batch = writeBatch(db);

  activeSnap.docs.forEach(d => {
    if (d.id !== planDocId) {
      batch.update(d.ref, {
        status:     "archived",
        archivedAt: serverTimestamp(),
        supersededByPlanId: planDocId,
        "contextState.status": "superseded",
      });
    }
  });

  batch.update(planRef(uid, planDocId), {
    status:      "active",
    activatedAt: serverTimestamp(),
    "contextState.status": "active",
    ...(continuity?.parentPlanId ? {
      lineageId: continuity.lineageId ?? continuity.parentPlanId,
      parentPlanId: continuity.parentPlanId,
      planVersion: continuity.nextVersion ?? 2,
      continuity,
    } : {}),
  });
  await batch.commit();
}

export async function markActivePlanContextTransition(uid, change = {}) {
  const activePlan = await getActivePlan(uid);
  if (!activePlan) return null;
  const transition = buildRaceContextTransition({ activePlan, ...change });
  if (!transition) return null;
  await updateDoc(planRef(uid, activePlan.id), {
    contextState: transition,
    contextChangedAt: serverTimestamp(),
  });
  return { planId: activePlan.id, transition };
}

export async function restoreActivePlanContext(uid, planId, raceId) {
  await updateDoc(planRef(uid, planId), {
    contextState: {
      version: "race_context_transition_v1",
      status: "active",
      toRaceId: raceId ?? null,
      reason: "planning_race_restored",
    },
    contextChangedAt: serverTimestamp(),
  });
}

/**
 * deleteCoachPlan
 * Removes a coach plan document. Callers should only use this for drafts.
 *
 * @param {string} uid
 * @param {string} planDocId
 */
export async function deleteCoachPlan(uid, planDocId) {
  await deleteDoc(planRef(uid, planDocId));
}

/**
 * getActivePlan
 * Returns the most recently activated plan, or null.
 *
 * @param  {string} uid
 * @returns {object|null}
 */
export async function getActivePlan(uid) {
  // No orderBy — avoids composite index requirement.
  // Single equality filter is sufficient; limit(1) for efficiency.
  const q = query(
    plansCol(uid),
    where("status", "==", "active"),
    limit(10)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const plans = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  plans.sort((a, b) => {
    const at = a.activatedAt?.toDate?.()?.getTime?.() ?? 0;
    const bt = b.activatedAt?.toDate?.()?.getTime?.() ?? 0;
    return bt - at;
  });
  return plans[0];
}

export async function getPlansForWeek(uid, weekId, count = 10) {
  const q = query(
    plansCol(uid),
    where("weekId", "==", weekId),
    limit(count)
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getCoachPlanPreferences(uid) {
  const snap = await getDoc(planCalibrationRef(uid));
  if (!snap.exists()) return defaultPlanCalibration();
  return { ...defaultPlanCalibration(), ...snap.data() };
}

export async function saveCoachPlanFeedback(uid, feedback = {}) {
  const reasons = Array.isArray(feedback.reasons)
    ? feedback.reasons.map(r => String(r ?? "").trim()).filter(Boolean)
    : [String(feedback.reason ?? "").trim()].filter(Boolean);
  const reason = reasons[0] ?? "";
  if (!reason) return getCoachPlanPreferences(uid);

  const current = await getCoachPlanPreferences(uid);
  const delta = reasons.reduce((sum, r) => {
    const d = feedbackDelta(r);
    return {
      volume: sum.volume + d.volume,
      intensity: sum.intensity + d.intensity,
      longRun: sum.longRun + d.longRun,
      vertical: sum.vertical + d.vertical,
    };
  }, { volume: 0, intensity: 0, longRun: 0, vertical: 0 });
  const next = {
    volumeToleranceBias: clampBias(current.volumeToleranceBias + delta.volume, -0.10, 0.10),
    intensityToleranceBias: clampBias(current.intensityToleranceBias + delta.intensity, -0.12, 0.08),
    longRunToleranceBias: clampBias(current.longRunToleranceBias + delta.longRun, -0.05, 0.08),
    verticalToleranceBias: clampBias(current.verticalToleranceBias + delta.vertical, -0.08, 0.08),
    feedbackCount: (current.feedbackCount ?? 0) + 1,
    lastFeedbackReason: reasons.join("+"),
    lastFeedbackNote: String(feedback.note ?? "").slice(0, 240),
    updatedAt: serverTimestamp(),
  };

  await addDoc(planFeedbackCol(uid), {
    ...feedback,
    reason,
    reasons,
    note: String(feedback.note ?? "").slice(0, 500),
    delta,
    createdAt: serverTimestamp(),
  });
  await setDoc(planCalibrationRef(uid), next, { merge: true });
  return { ...current, ...next, updatedAt: new Date() };
}

export async function saveLevelAssessment(uid, assessment = {}) {
  const payload = {
    ...assessment,
    updatedAt: serverTimestamp(),
  };
  await setDoc(levelAssessmentRef(uid), payload, { merge: true });
  return { id: "current", ...assessment };
}

export async function saveMacroPlan(uid, macroPlan = {}) {
  const raceKey = String(macroPlan?.targetRace?.id ?? macroPlan?.targetRace?.name ?? "general")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48) || "general";
  const planId = `${raceKey}_${macroPlan?.startWeekId ?? "current"}`;
  await setDoc(macroPlanRef(uid, planId), {
    ...macroPlan,
    id: planId,
    updatedAt: serverTimestamp(),
  }, { merge: true });
  return { id: planId, ...macroPlan };
}

export async function saveCoachPlanningModule(uid, planningModule = {}) {
  const raceKey = String(planningModule?.targetRace?.id ?? planningModule?.targetRace?.name ?? "general")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48) || "general";
  const planId = `${raceKey}_${planningModule?.targetWeekId ?? "current"}`;
  await setDoc(coachPlanningModuleRef(uid, planId), {
    ...planningModule,
    id: planId,
    updatedAt: serverTimestamp(),
  }, { merge: true });
  return { id: planId, ...planningModule };
}

export async function applyFullPlanReview(uid, {
  activePlanId,
  macroPlan,
  planningModule,
  signals = [],
  note = "",
} = {}) {
  if (!activePlanId || !macroPlan?.weeks?.length || !planningModule) {
    throw new Error("activePlanId, macroPlan and planningModule are required");
  }
  const savedMacro = await saveMacroPlan(uid, macroPlan);
  const savedModule = await saveCoachPlanningModule(uid, {
    ...planningModule,
    macroPlan,
    macroPlanId: savedMacro.id,
  });
  await updateDoc(planRef(uid, activePlanId), {
    macroPlanId: savedMacro.id,
    planningModuleId: savedModule.id,
    planningModule: {
      version: planningModule.version,
      targetWeekId: planningModule.targetWeekId,
      targetRace: planningModule.targetRace,
      planningCalendar: planningModule.planningCalendar,
      postRaceTransition: planningModule.postRaceTransition,
      relationship: planningModule.relationship,
      timeline: planningModule.timeline,
      roadmap: macroPlan.weeks,
      macroPlan,
      rationale: planningModule.rationale,
      contracts: planningModule.contracts,
    },
    fullPlanReviewedAt: serverTimestamp(),
  });
  await addDoc(macroPlanReviewsCol(uid), {
    activePlanId,
    macroPlanId: savedMacro.id,
    planningModuleId: savedModule.id,
    signals,
    note: String(note ?? "").slice(0, 500),
    status: "applied",
    createdAt: serverTimestamp(),
  });
  return { macroPlan: savedMacro, planningModule: savedModule };
}

function defaultPlanCalibration() {
  return {
    volumeToleranceBias: 0,
    intensityToleranceBias: 0,
    longRunToleranceBias: 0,
    verticalToleranceBias: 0,
    feedbackCount: 0,
  };
}

function feedbackDelta(reason) {
  switch (reason) {
    case "too_easy":
      return { volume: 0.08, intensity: 0.03, longRun: 0.02, vertical: 0.01 };
    case "too_hard":
      return { volume: -0.04, intensity: -0.03, longRun: -0.01, vertical: 0 };
    case "too_much_volume":
      return { volume: -0.05, intensity: 0, longRun: -0.02, vertical: 0 };
    case "too_much_intensity":
      return { volume: 0, intensity: -0.05, longRun: 0, vertical: 0 };
    case "need_more_vert":
      return { volume: 0.02, intensity: 0, longRun: 0, vertical: 0.07 };
    case "prefer_longer_long_run":
      return { volume: 0.03, intensity: 0, longRun: 0.06, vertical: 0.01 };
    case "prefer_more_recovery":
      return { volume: -0.02, intensity: -0.03, longRun: -0.01, vertical: 0 };
    default:
      return { volume: 0, intensity: 0, longRun: 0, vertical: 0 };
  }
}

function clampBias(value, min, max) {
  return Math.round(Math.min(max, Math.max(min, Number(value) || 0)) * 100) / 100;
}

/**
 * getWeeklySignalsRecent
 * Load N most recent weeklySignals for Block Engine input.
 * Returns array newest-first (sorted by weekId DESC).
 *
 * @param {string} uid
 * @param {number} weeksBack - number of weeks to fetch (default 4)
 * @returns {Promise<Array>}
 */
export async function getWeeklySignalsRecent(uid, weeksBack = 4) {
  try {
    const q = query(weekCol(uid), orderBy("weekId", "desc"), limit(weeksBack));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ weekId: d.id, ...d.data() }));
  } catch (err) {
    console.error("[trainingDb] getWeeklySignalsRecent error:", err);
    return [];
  }
}
