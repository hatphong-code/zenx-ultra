// ZenX Ultra — Race + Prediction DB
import {
  collection, addDoc, getDocs, updateDoc, deleteDoc, doc, setDoc, getDoc,
  query, orderBy, serverTimestamp,
} from "firebase/firestore";
import { db } from "../../firebase";
import { computeRSI }        from "../engines/raceEngine";
import { computePrediction } from "../engines/predictionEngine";

const raceCol = (uid) => collection(db, `users/${uid}/races`);
const predCol = (uid) => collection(db, `users/${uid}/predictions`);

export async function addRace(uid, raceData) {
  const rsi = computeRSI(raceData.structure ?? {}, raceData.environment ?? {});
  const ref = await addDoc(raceCol(uid), {
    ...raceData,
    _rsi: { ...rsi, rsiVersion: "2.0", computedAt: serverTimestamp() },
    status: raceData.status ?? "target",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { id: ref.id, rsi };
}

/**
 * updateRace — update existing race doc + recompute RSI
 */
export async function updateRace(uid, raceId, raceData) {
  const rsi     = computeRSI(raceData.structure ?? {}, raceData.environment ?? {});
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  await updateDoc(raceRef, {
    ...raceData,
    _rsi: { ...rsi, rsiVersion: "2.0", computedAt: serverTimestamp() },
    updatedAt: serverTimestamp(),
  });
  return { id: raceId, rsi };
}

/**
 * deleteRace — permanently delete a race doc
 */
export async function deleteRace(uid, raceId) {
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  await deleteDoc(raceRef);
}

export async function getRaces(uid) {
  const q    = query(raceCol(uid), orderBy("raceDate", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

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

/**
 * saveRaceFuelingOutcome — capture post-race fueling data
 * Called when user marks race as "completed" and fills fueling outcome
 *
 * @param {string} uid
 * @param {string} raceId
 * @param {object} outcome — {
 *   gelUnitsUsed, gelBrandNotes,
 *   realFoodOk, liquidCarbsUsed,
 *   cpFoodAvailability,
 *   totalKcalEstimate, gelRatioPct,
 *   gutIssues,           // "none"|"mild"|"severe"
 *   fuelingNotes,
 * }
 */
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

/**
 * updateRaceStatus — change race status (e.g. registered → completed)
 */
export async function updateRaceStatus(uid, raceId, status) {
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  await updateDoc(raceRef, { status, updatedAt: serverTimestamp() });
}

/**
 * cancelRace — mark a race as cancelled before it starts
 *
 * @param {string} uid
 * @param {string} raceId
 * @param {string} reason — "injury" | "schedule_conflict" | "personal" | "other"
 * @param {string} [notes] — optional free-text note
 */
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

/**
 * markRaceDNF — did not finish
 *
 * @param {string} uid
 * @param {string} raceId
 * @param {string} reason — root cause key
 * @param {string} [atCp]  — checkpoint label where athlete dropped (e.g. "CP3")
 */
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

/**
 * markRaceDNS — did not start
 *
 * @param {string} uid
 * @param {string} raceId
 * @param {string} reason — "injury" | "illness" | "personal" | "scheduling"
 */
export async function markRaceDNS(uid, raceId, reason) {
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  await updateDoc(raceRef, {
    status:     "dns",
    dnsReason:  reason,
    dnsAt:      serverTimestamp(),
    updatedAt:  serverTimestamp(),
  });
}

/**
 * getRaceHistory — aggregate fueling profile from completed races
 * Returns avgGelRatio + raceCount for fuelingEngine hierarchy
 *
 * @param {string} uid
 * @returns {{ avgGelRatio: number|null, raceCount: number, races: array }}
 */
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
      id:            r.id,
      name:          r.name,
      gelRatioPct:   r.fuelingOutcome.gelRatioPct,
      gutIssues:     r.fuelingOutcome.gutIssues,
    })),
  };
}
/**
 * saveRaceOutcome — save post-race checklist to subcollection
 * Path: users/{uid}/raceOutcomes/{raceId}
 *
 * Schema fields (all optional except status):
 * COMPLETED: officialFinishTime, healthStatus, fuelingAssessment,
 *            injuryNotes, notes, rating
 * DNF:       dnfKm, dnfRootCause, dnfNotes
 * DNS:       dnsReason, dnsNotes
 */
export async function saveRaceOutcome(uid, raceId, outcome) {
  const ref = doc(db, `users/${uid}/raceOutcomes/${raceId}`);
  await setDoc(ref, {
    ...outcome,
    raceId,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

/**
 * getRaceOutcome — load post-race checklist
 * Returns data object or null if not found
 */
export async function getRaceOutcome(uid, raceId) {
  const ref  = doc(db, `users/${uid}/raceOutcomes/${raceId}`);
  const snap = await getDoc(ref);
  return snap.exists() ? snap.data() : null;
}