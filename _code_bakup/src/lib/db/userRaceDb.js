// ZenX Ultra — Race + Prediction DB · v2.0 · D3-S2
// Changes from v1:
//   • addRace / updateRace accept eventId/editionId/raceId FK + _snapshot
//   • _staleFlags written on create; cleared on explicit recompute
//   • Dual-support: distanceKey (legacy) + raceId (v3) coexist until D3-S3 removes distanceKey
//   • getRacesByRegistry() — query by eventId for admin/analytics
//   • markStale() — set specific stale flags when registry race data changes

import {
  collection, addDoc, getDocs, updateDoc, deleteDoc, doc, setDoc, getDoc,
  query, orderBy, where, serverTimestamp,
} from "firebase/firestore";
import { db } from "../../firebase";
import { computeRSI }        from "../engines/raceEngine";
import { computePrediction } from "../engines/predictionEngine";

const raceCol = (uid) => collection(db, `users/${uid}/races`);
const predCol = (uid) => collection(db, `users/${uid}/predictions`);

// ── Helpers ────────────────────────────────────────────────────────────────────

/**
 * buildSnapshot — extract immutable display fields from a race doc payload.
 * Called on add/update when a registry race link (raceId) is provided.
 * For custom races, snapshot is derived from the form fields directly.
 */
function buildSnapshot(raceData) {
  // Registry-linked race: _snapshot comes pre-built in payload from RacePage
  if (raceData._snapshot) return raceData._snapshot;

  // Custom race: synthesize from legacy structure fields
  const s = raceData.structure ?? {};
  return {
    name:          raceData.name ?? "",
    distanceKm:    s.distanceKm    ?? null,
    elevationGain: s.verticalGainM ?? null,
    totalCutoffHrs:raceData.totalCutoffHrs ?? null,
    startDate:     raceData.raceDate        ?? null,
    startTime:     raceData.startTime       ?? null,
    raceCategory:  null,
    terrainType:   null,
    location:      null,
    countryCode:   null,
    startLocation: null,
    finishLocation:null,
  };
}

/**
 * buildStaleFlags — initial state: all false (just computed)
 */
function freshStaleFlags() {
  return { rsi: false, prediction: false, fueling: false };
}

// ── Write Operations ────────────────────────────────────────────────────────────

/**
 * addRace — create a new race doc
 *
 * Accepts both custom races (legacy) and registry-linked races (v3).
 *
 * Registry race payload shape:
 * {
 *   eventId, editionId, raceId,           ← FK to raceEvents registry
 *   _snapshot: { name, distanceKm, elevationGain, totalCutoffHrs,
 *                startDate, startTime, raceCategory, terrainType },
 *   raceDate,                              ← user's specific race date (Timestamp)
 *   status,
 *   structure,                             ← kept for engine compat (populated from snapshot)
 *   environment,
 *   totalCutoffHrs, startTime,
 * }
 *
 * Custom race payload shape (unchanged from v1):
 * {
 *   name, raceDate, status, raceOrg, isCustom:true,
 *   structure: { distanceKm, verticalGainM, ... },
 *   environment, totalCutoffHrs, startTime,
 * }
 */
export async function addRace(uid, raceData) {
  const rsi      = computeRSI(raceData.structure ?? {}, raceData.environment ?? {});
  const snapshot = buildSnapshot(raceData);

  const doc_data = {
    // ── Registry link (v3) ─────────────────────────────────────────────
    ...(raceData.eventId   ? { eventId:   raceData.eventId }   : {}),
    ...(raceData.editionId ? { editionId: raceData.editionId } : {}),
    ...(raceData.raceId    ? { raceId:    raceData.raceId }    : {}),
    _snapshot: snapshot,

    // ── Stale flags ────────────────────────────────────────────────────
    _staleFlags: freshStaleFlags(),

    // ── Legacy fields (custom + backward compat) ───────────────────────
    name:           raceData.name    ?? snapshot.name,
    raceDate:       raceData.raceDate ?? new Date(),
    status:         raceData.status  ?? "target",
    raceOrg:        raceData.raceOrg ?? "",
    isCustom:       raceData.isCustom ?? !raceData.eventId,   // false if registry-linked
    structure:      raceData.structure ?? {},
    environment:    raceData.environment ?? {},
    totalCutoffHrs: raceData.totalCutoffHrs ?? null,
    startTime:      raceData.startTime ?? "08:00",

    // ── Computed ───────────────────────────────────────────────────────
    _rsi: { ...rsi, rsiVersion: "2.0", computedAt: serverTimestamp() },

    createdAt:  serverTimestamp(),
    updatedAt:  serverTimestamp(),
  };

  // Strip _snapshot key from root if it was passed in — already handled above
  delete doc_data._snapshot_raw;

  const ref = await addDoc(raceCol(uid), doc_data);
  return { id: ref.id, rsi };
}

/**
 * updateRace — update an existing race doc + recompute RSI
 *
 * Merges new data over existing doc.
 * Does NOT reset _staleFlags (they may have been set by registry changes).
 * Call clearStaleFlags() after a manual user recompute.
 */
export async function updateRace(uid, raceId, raceData) {
  const rsi      = computeRSI(raceData.structure ?? {}, raceData.environment ?? {});
  const snapshot = buildSnapshot(raceData);
  const raceRef  = doc(db, `users/${uid}/races/${raceId}`);

  const updates = {
    // Registry link update (only if provided — preserves existing if not)
    ...(raceData.eventId   ? { eventId:   raceData.eventId }   : {}),
    ...(raceData.editionId ? { editionId: raceData.editionId } : {}),
    ...(raceData.raceId    ? { raceId:    raceData.raceId }    : {}),
    _snapshot: snapshot,

    // Legacy
    name:           raceData.name    ?? snapshot.name,
    raceDate:       raceData.raceDate ?? new Date(),
    status:         raceData.status,
    raceOrg:        raceData.raceOrg ?? "",
    isCustom:       raceData.isCustom ?? !raceData.eventId,
    structure:      raceData.structure ?? {},
    environment:    raceData.environment ?? {},
    totalCutoffHrs: raceData.totalCutoffHrs ?? null,
    startTime:      raceData.startTime ?? "08:00",

    // Recomputed RSI — flags cleared on explicit save
    _rsi: { ...rsi, rsiVersion: "2.0", computedAt: serverTimestamp() },
    "_staleFlags.rsi": false,   // RSI was just recomputed

    updatedAt: serverTimestamp(),
  };

  await updateDoc(raceRef, updates);
  return { id: raceId, rsi };
}

/**
 * deleteRace — permanently delete a race doc
 */
export async function deleteRace(uid, raceId) {
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  await deleteDoc(raceRef);
}

/**
 * getRaces — load all races for a user, ordered by date ascending
 */
export async function getRaces(uid) {
  const q    = query(raceCol(uid), orderBy("raceDate", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

/**
 * getRacesByRegistry — query races linked to a specific raceEvents entry
 * Useful for admin analytics: "how many users registered for VMM 2026?"
 *
 * @param {string} uid
 * @param {string} eventId
 * @param {string} [editionId] — optional, narrow by edition
 */
export async function getRacesByRegistry(uid, eventId, editionId) {
  let q = query(raceCol(uid), where("eventId", "==", eventId));
  if (editionId) q = query(raceCol(uid), where("eventId", "==", eventId), where("editionId", "==", editionId));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

/**
 * markStale — set _staleFlags when registry race data changes.
 * Called by admin publish flow when a race doc is updated in registry.
 *
 * @param {string} uid
 * @param {string} raceId
 * @param {object} flags — { rsi?: boolean, prediction?: boolean, fueling?: boolean }
 */
export async function markStale(uid, raceId, flags = {}) {
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  const updates = {};
  if (flags.rsi        != null) updates["_staleFlags.rsi"]        = flags.rsi;
  if (flags.prediction != null) updates["_staleFlags.prediction"]  = flags.prediction;
  if (flags.fueling    != null) updates["_staleFlags.fueling"]     = flags.fueling;
  updates.updatedAt = serverTimestamp();
  await updateDoc(raceRef, updates);
}

/**
 * clearStaleFlags — reset all stale flags after user triggers manual recompute
 */
export async function clearStaleFlags(uid, raceId) {
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  await updateDoc(raceRef, {
    "_staleFlags.rsi":        false,
    "_staleFlags.prediction": false,
    "_staleFlags.fueling":    false,
    updatedAt: serverTimestamp(),
  });
}

// ── Status Operations (unchanged from v1) ─────────────────────────────────────

export async function savePrediction(uid, linkedRaceId, athleteFeatures, weeklyFeatures, rsi, envFeatures = {}) {
  const outputs = computePrediction(athleteFeatures, weeklyFeatures, rsi, envFeatures);
  const ref = await addDoc(predCol(uid), {
    triggeredBy: "manual",
    linkedRaceId,
    inputs: { athleteFeatures, weeklyFeatures, rsi, envFeatures },
    outputs,
    predictionVersion: "1.0",
    modelType: "rule_based",
    confidenceScore: outputs.confidenceScore,
    predictionDate: serverTimestamp(),
    createdAt: serverTimestamp(),
  });
  return { id: ref.id, outputs };
}

export async function saveRaceFuelingOutcome(uid, raceId, outcome) {
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  await updateDoc(raceRef, {
    fuelingOutcome: {
      ...outcome,
      recordedAt: serverTimestamp(),
    },
    status: "completed",
    updatedAt: serverTimestamp(),
  });
}

export async function updateRaceStatus(uid, raceId, status) {
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  await updateDoc(raceRef, { status, updatedAt: serverTimestamp() });
}

export async function cancelRace(uid, raceId, reason, notes = "") {
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  await updateDoc(raceRef, {
    status:           "cancelled",
    cancelledReason:  reason,
    cancelledNotes:   notes,
    cancelledAt:      serverTimestamp(),
    updatedAt:        serverTimestamp(),
  });
}

export async function markRaceDNF(uid, raceId, reason, atCp = "") {
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  await updateDoc(raceRef, {
    status:     "dnf",
    dnfReason:  reason,
    dnfAtCp:    atCp,
    dnfAt:      serverTimestamp(),
    updatedAt:  serverTimestamp(),
  });
}

export async function markRaceDNS(uid, raceId, reason) {
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  await updateDoc(raceRef, {
    status:     "dns",
    dnsReason:  reason,
    dnsAt:      serverTimestamp(),
    updatedAt:  serverTimestamp(),
  });
}

export async function getRaceHistory(uid) {
  const snap = await getDocs(raceCol(uid));
  const completed = snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter(r => r.status === "completed" && r.fuelingOutcome?.gelRatioPct != null);

  if (completed.length === 0) return { avgGelRatio: null, raceCount: 0, races: [] };

  const avg = Math.round(
    completed.reduce((sum, r) => sum + r.fuelingOutcome.gelRatioPct, 0) / completed.length
  );

  return {
    avgGelRatio: avg,
    raceCount:   completed.length,
    races:       completed.map(r => ({
      id:          r.id,
      name:        r.name ?? r._snapshot?.name ?? "",
      gelRatioPct: r.fuelingOutcome.gelRatioPct,
      gutIssues:   r.fuelingOutcome.gutIssues,
    })),
  };
}

export async function saveRaceOutcome(uid, raceId, outcome) {
  const ref = doc(db, `users/${uid}/raceOutcomes/${raceId}`);
  await setDoc(ref, {
    ...outcome,
    raceId,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function getRaceOutcome(uid, raceId) {
  const ref  = doc(db, `users/${uid}/raceOutcomes/${raceId}`);
  const snap = await getDoc(ref);
  return snap.exists() ? snap.data() : null;
}