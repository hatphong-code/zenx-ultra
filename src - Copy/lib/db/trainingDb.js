// ZenX Ultra — Training DB v2.0 (sessions + weekly signals)
// v2.0: aggregateWeekFromSessions() — weekly signal now computed FROM sessions
//       saveWeeklySignal receives aggregated data, not raw form input
import {
  collection, doc, addDoc, setDoc, getDocs,
  query, orderBy, limit, where, serverTimestamp,
} from "firebase/firestore";
import { db } from "../../firebase";
import { computeWeeklyFeatures } from "../engines/signalEngine";

const sessCol = (uid) => collection(db, `users/${uid}/trainingSessions`);
const weekCol = (uid) => collection(db, `users/${uid}/weeklySignals`);
const weekRef = (uid, weekId) => doc(db, `users/${uid}/weeklySignals/${weekId}`);

// ── Helpers ──────────────────────────────────────────────────────────────────

/** weekId format: "2026-W21" — ISO week */
function getWeekBounds(weekId) {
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
  const ref = await addDoc(sessCol(uid), {
    ...data,
    source:    data.source ?? "manual",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getRecentSessions(uid, count = 10) {
  const q    = query(sessCol(uid), orderBy("date", "desc"), limit(count));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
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
  let trailSessionCount    = 0;
  let fuelingTrailSessions = 0;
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
      // Leg fatigue: full_body=60, legs=80, core/upper=20
      const focus = s.strengthFocus ?? [];
      const legLoad = focus.includes("legs") ? 80
        : focus.includes("full_body") ? 60
        : 20;
      legFatigueLoad = Math.max(legFatigueLoad, legLoad);
      continue; // strength doesn't contribute to running metrics
    }

    if (actType === "cross_train") continue; // cross-train: no run metrics

    // Run session
    totalDistance += distance;
    totalVertical += vertical;
    if (distance > longestRunKm) longestRunKm = distance;

    // Night modifiers
    const nightHrs = s.nightDurationHours ?? (s.nightRunning ? 1 : 0);
    if (nightHrs > 0) {
      hadNightRun     = true;
      nightTotalHours += nightHrs;
    }

    // Trail fueling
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
    trailSessionCount,
    fuelingTrailSessions,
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