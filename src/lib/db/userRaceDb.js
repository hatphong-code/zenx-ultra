// ZenX Ultra — Race + Prediction DB · v3.0 · D3-S3
// Changes from v2 (D3-S2):
//   • loadRaceWithCheckpoints() — load race doc + checkpoints[] sub-collection
//   • buildRaceEngineInput() — normalize race doc v3 → raceEngine.computeRSI() input
//   • buildPredictionInput() — assemble full prediction input object from race doc
//   • getRaceCheckpoints() — load checkpoints[] for a given race (admin/analytics)
//   • Dual-support preserved: distanceKey (legacy) coexists with raceId (v3)
//   • distanceKey removal deferred to D4 after full user migration confirmed

import {
  collection, addDoc, getDocs, updateDoc, doc, setDoc, getDoc,
  query, orderBy, where, serverTimestamp, writeBatch,
} from "firebase/firestore";
import { db } from "../../firebase";
import { computeRSI, deriveCotHrsFromLocalCutoff } from "../engines/raceEngine";
import { computePrediction } from "../engines/predictionEngine";
import { deriveFuelingLearningProfile } from "../engines/fuelingLearningEngine";
import { buildRaceDistanceChange } from "../engines/raceDistanceChangeEngine";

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
  return { rsi: false, prediction: false, fueling: false, checklist: false };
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
  const baseSnapshot = buildSnapshot(raceData);
  const snapshot = {
    ...baseSnapshot,
    distanceKm:raceData.structure?.distanceKm ?? baseSnapshot.distanceKm,
    elevationGain:raceData.structure?.verticalGainM ?? baseSnapshot.elevationGain,
    totalCutoffHrs:raceData.totalCutoffHrs ?? baseSnapshot.totalCutoffHrs,
  };
  const raceRef  = doc(db, `users/${uid}/races/${raceId}`);
  const currentSnap = await getDoc(raceRef);
  if (!currentSnap.exists()) throw new Error("race_not_found");
  const distanceChange = buildRaceDistanceChange({ raceId, previous:currentSnap.data(), next:{ ...raceData, _snapshot:snapshot } });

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
    "_staleFlags.prediction": Boolean(distanceChange),
    "_staleFlags.fueling": Boolean(distanceChange),
    "_staleFlags.checklist": Boolean(distanceChange),
    ...(distanceChange ? { lastDistanceChange:{ ...distanceChange, changedAt:serverTimestamp() } } : {}),

    updatedAt: serverTimestamp(),
  };

  if (distanceChange) {
    const historyRef = doc(collection(db, `users/${uid}/races/${raceId}/distanceChangeHistory`));
    const batch = writeBatch(db);
    batch.update(raceRef, updates);
    batch.set(historyRef, { ...distanceChange, immutable:true, createdAt:serverTimestamp() });
    await batch.commit();
  } else {
    await updateDoc(raceRef, updates);
  }
  return { id: raceId, rsi, distanceChange };
}

/**
 * deleteRace — permanently delete a race doc
 */
export async function deleteRace(uid, raceId) {
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  await updateDoc(raceRef, {
    status: "archived",
    deletedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/**
 * getRaces — load all races for a user, ordered by date ascending
 */
export async function getRaces(uid) {
  const q    = query(raceCol(uid), orderBy("raceDate", "asc"));
  const snap = await getDocs(q);
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter(race => race.status !== "archived" && !race.deletedAt);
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
  if (flags.checklist  != null) updates["_staleFlags.checklist"]   = flags.checklist;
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
    "_staleFlags.checklist":  false,
    updatedAt: serverTimestamp(),
  });
}

// ── D3-S3: Registry-aware Read Operations ─────────────────────────────────────

/**
 * getRaceCheckpoints — load checkpoints sub-collection for a user's race doc.
 *
 * Checkpoints come from the registry:
 *   raceEvents/{eventId}/editions/{editionId}/races/{raceId}/checkpoints/{cpId}
 *
 * But are DENORMALIZED into the user's race doc at registration time (or lazily
 * loaded here). This function loads from the registry path if available, otherwise
 * falls back to `perCpCutoffs[]` stored on the user race doc (legacy/custom races).
 *
 * Returns checkpoints sorted by `order` ascending.
 *
 * @param {string} uid
 * @param {string} userRaceId — doc id in users/{uid}/races
 * @param {object} raceDoc — the already-loaded race doc (to avoid double-read)
 * @returns {Array} checkpoints — normalized array for engine consumption
 */
export async function getRaceCheckpoints(uid, userRaceId, raceDoc) {
  const { eventId, editionId, raceId } = raceDoc ?? {};
  const perCpCutoffs = raceDoc?.structure?.perCpCutoffs ?? raceDoc?.perCpCutoffs ?? [];

  // Registry path — preferred source
  if (eventId && editionId && raceId) {
    try {
      const cpCol = collection(
        db,
        `raceEvents/${eventId}/editions/${editionId}/races/${raceId}/checkpoints`
      );
      const snap = await getDocs(query(cpCol, orderBy("order", "asc")));
      if (!snap.empty) {
        return snap.docs.map(d => ({ _cpDocId: d.id, ...d.data() }));
      }
    } catch (e) {
      // Fall through to legacy if registry read fails (e.g., not yet migrated)
      console.warn("[userRaceDb] registry checkpoint read failed, falling back:", e?.message);
    }
  }

  // Legacy fallback — perCpCutoffs[] stored on the race doc itself
  if (Array.isArray(perCpCutoffs) && perCpCutoffs.length > 0) {
    return perCpCutoffs.map((cp, i) => ({
      _legacy:              true,
      order:                i + 1,
      code:                 cp.cpLabel ?? `CP${i + 1}`,
      name:                 cp.cpLabel ?? `CP${i + 1}`,
      distanceFromStartKm:  cp.kmMark  ?? null,
      cutoffArrivalDatetime: cp.cotHrsFromStart
        ? _estimateCutoffDatetime(raceDoc, cp.cotHrsFromStart)
        : null,
      hasDroppingBag:       cp.hasDropBag   ?? false,
      hasServices:          cp.hasFood      ?? true,
      assistanceAllowed:    true,
    }));
  }

  return [];
}

/**
 * _estimateCutoffDatetime — internal helper: cotHrsFromStart → ISO datetime string
 * Used when converting legacy perCpCutoffs[] to the new format.
 */
function _estimateCutoffDatetime(raceDoc, cotHrsFromStart) {
  const startDate = raceDoc?._snapshot?.startDate ?? raceDoc?.raceDate;
  const startTime = raceDoc?._snapshot?.startTime ?? raceDoc?.startTime ?? "08:00";
  if (!startDate) return null;

  try {
    const startMs = new Date(`${startDate}T${startTime}:00Z`).getTime();
    const cutoffMs = startMs + cotHrsFromStart * 3600 * 1000;
    return new Date(cutoffMs).toISOString();
  } catch {
    return null;
  }
}

/**
 * loadRaceWithCheckpoints — load a user race doc AND its checkpoints in one call.
 *
 * Returns a single merged object:
 * {
 *   ...raceDoc,
 *   _checkpoints: CheckpointDoc[],   ← sorted by order
 * }
 *
 * This is the primary read function for RacePage + engine consumption in D3-S4.
 *
 * @param {string} uid
 * @param {string} userRaceId
 * @returns {object|null}
 */
export async function loadRaceWithCheckpoints(uid, userRaceId) {
  const raceRef  = doc(db, `users/${uid}/races/${userRaceId}`);
  const raceSnap = await getDoc(raceRef);
  if (!raceSnap.exists()) return null;

  const raceDoc = { id: raceSnap.id, ...raceSnap.data() };
  const checkpoints = await getRaceCheckpoints(uid, userRaceId, raceDoc);

  return { ...raceDoc, _checkpoints: checkpoints };
}

/**
 * buildRaceEngineInput — normalize a loaded race doc (v3) into the shape
 * that raceEngine.computeRSI() expects.
 *
 * Handles both registry-linked races (_snapshot present) and custom races
 * (legacy structure field). Converts Firestore checkpoints[] → perCpCutoffs[].
 *
 * @param {object} raceWithCps — output of loadRaceWithCheckpoints()
 * @returns {{ structure: object, environment: object }}
 */
export function buildRaceEngineInput(raceWithCps) {
  const {
    _snapshot     = {},
    structure     = {},
    environment   = {},
    totalCutoffHrs,
    startTime,
    _checkpoints  = [],
  } = raceWithCps;

  // ── Resolve scalar race fields ──
  // _snapshot (registry) wins; fallback to legacy structure fields.
  const distanceKm    = _snapshot.distanceKm    ?? structure.distanceKm    ?? 50;
  const elevationGain = _snapshot.elevationGain ?? structure.verticalGainM ?? 2000;
  const cutoffHrs     = _snapshot.totalCutoffHrs ?? totalCutoffHrs         ?? null;
  const raceStartTime = _snapshot.startTime      ?? startTime              ?? "08:00";
  const raceStartDate = _snapshot.startDate                                ?? null;
  const terrainType   = _snapshot.terrainType    ?? structure.terrainType  ?? "moderate";

  // ── Convert Firestore checkpoints → perCpCutoffs[] ──────────────────────────
  // raceEngine expects: [{ cpLabel, kmMark, cotHrsFromStart, hasFood, isWaterOnly }]
  // Firestore has:      [{ code, name, order, distanceFromStartKm,
  //                        cutoffArrivalDatetime, hasDroppingBag, hasServices }]
  const perCpCutoffs = _checkpoints
    .filter(cp => cp.distanceFromStartKm != null)
    .map(cp => {
      const cotHrsFromStart = deriveCotHrsFromLocalCutoff(
        cp.cutoffArrivalDatetime,
        raceStartDate,
        raceStartTime
      );

      return {
        cpLabel:          cp.code ?? cp.name ?? `CP${cp.order}`,
        cpName:           cp.name ?? null,
        kmMark:           cp.distanceFromStartKm,
        segmentDistanceKm: cp.segmentDistanceKm ?? null,
        segmentElevGain:  cp.segmentElevGain ?? null,
        segmentElevLoss:  cp.segmentElevLoss ?? null,
        services:         cp.services ?? [],
        cutoffArrivalDatetime: cp.cutoffArrivalDatetime ?? null,
        cotHrsFromStart,
        hasFood:          cp.hasServices ?? true,
        isWaterOnly:      cp.hasServices === false,
        hasDroppingBag:   cp.hasDroppingBag ?? false,
        _lat:             cp.lat  ?? null,
        _lon:             cp.lon  ?? null,
        _elevM:           cp.elevationM ?? null,
      };
    });

  const engineStructure = {
    distanceKm,
    verticalGainM:        elevationGain,
    technicalityIndex:    _technicalityFromTerrain(terrainType),
    totalCutoffHrs:       cutoffHrs,
    startTime:            raceStartTime,
    startDate:            raceStartDate,
    nightExposurePercent: structure.nightExposurePercent ?? _estimateNightExposure(cutoffHrs, raceStartTime),
    altitudeMaxM:         structure.altitudeMaxM         ?? 1000,
    altitudeStartM:       structure.altitudeStartM       ?? 0,
    isMultiDay:           _snapshot.isMultiDay ?? structure.isMultiDay ?? false,
    checkpointCount:      _checkpoints.length > 0 ? _checkpoints.length : (structure.checkpointCount ?? 5),
    perCpCutoffs,
  };

  return { structure: engineStructure, environment };
}

/** _technicalityFromTerrain — convert terrainType string → 0-10 index */
function _technicalityFromTerrain(terrainType) {
  return { runnable: 3, moderate: 5, technical: 8 }[terrainType] ?? 5;
}

/** _estimateNightExposure — rough estimate % of race in darkness given cutoff + start time */
function _estimateNightExposure(cutoffHrs, startTime) {
  if (!cutoffHrs || !startTime) return 0;
  const [h] = startTime.split(":").map(Number);
  const endHour = (h + cutoffHrs) % 24;
  if (cutoffHrs < 8) return 0;
  if (cutoffHrs >= 24) return 40;
  // Simple heuristic: hours between 20:00-06:00 vs total
  const nightHoursTotal = 10; // 20:00 → 06:00 = 10hrs
  const overlap = Math.min(cutoffHrs, nightHoursTotal);
  return Math.round((overlap / cutoffHrs) * 100);
}

/**
 * buildPredictionInput — assemble the full input object for computePrediction().
 *
 * Merges athlete features + weekly features + RSI output + env features.
 * The _distanceKm and _verticalGainM fields are passed through so predictionEngine
 * can run pace estimation without re-reading the race doc.
 *
 * @param {object} rsi             — output of computeRSI()
 * @param {object} raceWithCps     — output of loadRaceWithCheckpoints()
 * @param {object} athleteFeatures — from athleteEngine
 * @param {object} weeklyFeatures  — from signalEngine
 * @param {object} envFeatures     — from environmentEngine
 * @returns {object} — ready to pass as args to computePrediction()
 */
export function buildPredictionInput(rsi, raceWithCps, athleteFeatures, weeklyFeatures, envFeatures = {}) {
  const { _snapshot = {}, structure = {} } = raceWithCps;
  const distanceKm    = _snapshot.distanceKm    ?? structure.distanceKm    ?? 50;
  const elevationGain = _snapshot.elevationGain ?? structure.verticalGainM ?? 2000;

  // Inject raw race dims into RSI object for predictionEngine pace model
  const rsiWithDims = {
    ...rsi,
    _distanceKm:   distanceKm,
    _verticalGainM: elevationGain,
  };

  return {
    athleteFeatures,
    weeklyFeatures,
    rsi:         rsiWithDims,
    envFeatures,
  };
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
  if (status === "completed" || status === "finished") {
    return setRaceOutcome(uid, raceId, { status: "finished", source: "user" });
  }
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  await updateDoc(raceRef, { status, updatedAt: serverTimestamp() });
}

export async function setRaceOutcome(uid, raceId, outcome = {}) {
  const canonicalStatus = outcome.status === "completed" ? "finished" : outcome.status;
  if (!["finished", "dnf", "dns"].includes(canonicalStatus)) throw new Error("invalid_race_outcome");
  const raceRef = doc(db, `users/${uid}/races/${raceId}`);
  const current = await getDoc(raceRef);
  if (!current.exists()) throw new Error("race_not_found");
  const previous = current.data().outcome ?? null;
  const historyRef = doc(collection(db, `users/${uid}/races/${raceId}/outcomeHistory`));
  const legacyStatus = canonicalStatus === "finished" ? "completed" : canonicalStatus;
  const source = outcome.source ?? "user";
  const next = {
    version: "race_outcome_v1",
    status: canonicalStatus,
    source,
    confidence: Number(outcome.confidence ?? (source === "user" ? 100 : 0)),
    evidence: outcome.evidence ?? null,
    reason: outcome.reason ?? null,
    confirmedByUser: source === "user",
    updatedAt: serverTimestamp(),
  };
  const batch = writeBatch(db);
  batch.update(raceRef, {
    status: legacyStatus,
    outcome: next,
    outcomeInference: outcome.inference ?? null,
    updatedAt: serverTimestamp(),
    ...(outcome.metadata ?? {}),
  });
  batch.set(historyRef, {
    version: "race_outcome_event_v1",
    raceId,
    previousStatus: previous?.status ?? null,
    status: canonicalStatus,
    source,
    confidence: next.confidence,
    evidence: next.evidence,
    reason: next.reason,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
  return next;
}

export async function saveRaceOutcomeInference(uid, raceId, inference) {
  await updateDoc(doc(db, `users/${uid}/races/${raceId}`), {
    outcomeInference: { ...inference, evaluatedAt: serverTimestamp() },
    updatedAt: serverTimestamp(),
  });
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
  return setRaceOutcome(uid, raceId, {
    status: "dnf", source: "user", reason,
    metadata: { dnfReason: reason, dnfAtCp: atCp, dnfAt: serverTimestamp() },
  });
}

export async function markRaceDNS(uid, raceId, reason) {
  return setRaceOutcome(uid, raceId, {
    status: "dns", source: "user", reason,
    metadata: { dnsReason: reason, dnsAt: serverTimestamp() },
  });
}

export async function getRaceHistory(uid) {
  const snap = await getDocs(raceCol(uid));
  const allRaces = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  const completed = allRaces.filter(r =>
    (r.outcome?.status === "finished" || r.status === "completed")
    && r.fuelingOutcome?.gelRatioPct != null
  );
  const learningProfile = deriveFuelingLearningProfile(allRaces);

  if (completed.length === 0) return { avgGelRatio: null, raceCount: 0, races: [], learningProfile };

  const avg = Math.round(
    completed.reduce((sum, r) => sum + r.fuelingOutcome.gelRatioPct, 0) / completed.length
  );

  return {
    avgGelRatio: avg,
    raceCount:   completed.length,
    learningProfile,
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
