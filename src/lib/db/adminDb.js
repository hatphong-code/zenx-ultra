/**
 * ZenX Ultra — Admin DB v2
 * Version: v2.0 (D3-S1)
 * 
 * Firestore operations for admin-managed race data.
 * Schema v3.0: continent → country → series → raceEvent → edition → race → checkpoint
 * 
 * Admin-only: All writes gated by role check in useAdminGuard.
 * Public reads: raceEvents, continents, countries, series (see raceRegistryDb.js)
 */

import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  where,
  writeBatch,
  serverTimestamp,
  addDoc,
} from "firebase/firestore";
import { auth } from "../../firebase";
import { appendActivityEntry } from "./adminSummaryDb";
import { buildRacePublication, diffRacePublications } from "../domain/racePublication";
import { computeRaceAnalysis } from "../engines/raceAnalysisEngine";

async function getCurrentActor(db) {
  const user = auth.currentUser;
  if (!user) {
    return { label: "unknown_admin", email: null, name: null, role: "unknown" };
  }

  let role = "unknown";
  let name = user.displayName || null;
  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    if (snap.exists()) {
      const data = snap.data();
      role = data.role || role;
      name = data.displayName || name;
    }
  } catch (_) {
    // Actor metadata is useful but should never block the data write.
  }

  return {
    label: user.email || name || user.uid,
    email: user.email || null,
    name,
    role,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// CONTINENTS
// ─────────────────────────────────────────────────────────────────────────────

export async function getContinents(db) {
  const snap = await getDocs(query(collection(db, "continents"), orderBy("order")));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function saveContinentAdmin(db, continentId, data) {
  await setDoc(doc(db, "continents", continentId), {
    ...data,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function deleteContinentAdmin(db, continentId) {
  await deleteDoc(doc(db, "continents", continentId));
}

// ─────────────────────────────────────────────────────────────────────────────
// COUNTRIES
// ─────────────────────────────────────────────────────────────────────────────

export async function getCountries(db) {
  const snap = await getDocs(collection(db, "countries"));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getCountriesByContinent(db, continentId) {
  const snap = await getDocs(
    query(collection(db, "countries"), where("continentId", "==", continentId), orderBy("nameEn"))
  );
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function saveCountryAdmin(db, countryCode, data) {
  await setDoc(doc(db, "countries", countryCode), {
    ...data,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function deleteCountryAdmin(db, countryCode) {
  await deleteDoc(doc(db, "countries", countryCode));
}

// ─────────────────────────────────────────────────────────────────────────────
// SERIES
// ─────────────────────────────────────────────────────────────────────────────

export async function getSeries(db) {
  const snap = await getDocs(collection(db, "series"));
  return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) =>
    (a.name || "").localeCompare(b.name || "")
  );
}

export async function saveSeriesAdmin(db, seriesId, data) {
  await setDoc(doc(db, "series", seriesId), {
    ...data,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function deleteSeriesAdmin(db, seriesId) {
  await deleteDoc(doc(db, "series", seriesId));
}

// ─────────────────────────────────────────────────────────────────────────────
// RACE EVENTS
// ─────────────────────────────────────────────────────────────────────────────

export async function getRaceEvents(db) {
  const snap = await getDocs(collection(db, "raceEvents"));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getRaceEventsByCountry(db, countryCode) {
  const snap = await getDocs(
    query(collection(db, "raceEvents"), where("countryCode", "==", countryCode))
  );
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getRaceEventById(db, eventId) {
  const snap = await getDoc(doc(db, "raceEvents", eventId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveRaceEventAdmin(db, eventId, data) {
  await setDoc(doc(db, "raceEvents", eventId), {
    ...data,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function deleteRaceEventAdmin(db, eventId) {
  // Cascade delete: editions → races → checkpoints
  const editions = await getEditions(db, eventId);
  const batch = writeBatch(db);

  for (const edition of editions) {
    const races = await getRaces(db, eventId, edition.id);
    for (const race of races) {
      // Delete checkpoints
      const cps = await getCheckpoints(db, eventId, edition.id, race.id);
      for (const cp of cps) {
        batch.delete(doc(db, "raceEvents", eventId, "editions", edition.id, "races", race.id, "checkpoints", cp.id));
      }
      batch.delete(doc(db, "raceEvents", eventId, "editions", edition.id, "races", race.id));
    }
    batch.delete(doc(db, "raceEvents", eventId, "editions", edition.id));
  }
  batch.delete(doc(db, "raceEvents", eventId));
  await batch.commit();
}

// ─────────────────────────────────────────────────────────────────────────────
// EDITIONS
// ─────────────────────────────────────────────────────────────────────────────

export async function getEditions(db, eventId) {
  const snap = await getDocs(
    query(
      collection(db, "raceEvents", eventId, "editions"),
      orderBy("eventStartDate", "desc")
    )
  );
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getEditionById(db, eventId, editionId) {
  const snap = await getDoc(doc(db, "raceEvents", eventId, "editions", editionId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/**
 * Recomputes and writes `nextEditionDate` on the parent event doc.
 * Called after any edition save or delete so the event list stays filterable
 * without scanning sub-collections at read time.
 *
 * nextEditionDate = earliest eventStartDate among non-completed/cancelled editions
 * whose actual end date (eventEndDate ?? eventStartDate) >= today.
 * Set to null if no upcoming editions exist.
 */
async function refreshEventNextEditionDate(db, eventId) {
  const today = new Date().toISOString().split("T")[0];
  const eds = await getEditions(db, eventId);
  const HIDDEN = ["completed", "cancelled"];
  const upcoming = eds.filter(ed => {
    if (HIDDEN.includes(ed.status)) return false;
    const endDate = ed.eventEndDate ?? ed.eventStartDate ?? null;
    return endDate ? endDate >= today : true;
  });
  upcoming.sort((a, b) => (a.eventStartDate ?? "").localeCompare(b.eventStartDate ?? ""));
  const nextEditionDate = upcoming[0]?.eventStartDate ?? null;
  await updateDoc(doc(db, "raceEvents", eventId), { nextEditionDate });
}

export async function saveEditionAdmin(db, eventId, editionId, data) {
  await setDoc(
    doc(db, "raceEvents", eventId, "editions", editionId),
    { ...data, updatedAt: serverTimestamp() },
    { merge: true }
  );
  await refreshEventNextEditionDate(db, eventId);
}

export async function deleteEditionAdmin(db, eventId, editionId) {
  // Cascade: races → checkpoints
  const races = await getRaces(db, eventId, editionId);
  const batch = writeBatch(db);

  for (const race of races) {
    const cps = await getCheckpoints(db, eventId, editionId, race.id);
    for (const cp of cps) {
      batch.delete(
        doc(db, "raceEvents", eventId, "editions", editionId, "races", race.id, "checkpoints", cp.id)
      );
    }
    batch.delete(doc(db, "raceEvents", eventId, "editions", editionId, "races", race.id));
  }
  batch.delete(doc(db, "raceEvents", eventId, "editions", editionId));
  await batch.commit();
  await refreshEventNextEditionDate(db, eventId);
}

export async function updateRaceQualifications(db, eventId, editionId, raceId, qualifications) {
  // ... (copy từ adminDb.qualifications.js)
}

export async function syncRunningStones(db, eventId, editionId, raceId, qualifications) {
  // ... (copy từ adminDb.qualifications.js)
}

/**
 * Duplicate an edition to a new year.
 * Clones edition metadata + all races (without checkpoints by default).
 * 
 * @param {Firestore} db
 * @param {string} eventId
 * @param {string} sourceEditionId
 * @param {string} newEditionId        - e.g. "vmm_2027"
 * @param {object} overrides           - { displayName, eventStartDate, eventEndDate, status, ... }
 * @param {boolean} includeCheckpoints - Copy checkpoints too (default: false)
 */
export async function duplicateEditionAdmin(
  db,
  eventId,
  sourceEditionId,
  newEditionId,
  overrides = {},
  includeCheckpoints = false
) {
  const sourceEdition = await getEditionById(db, eventId, sourceEditionId);
  if (!sourceEdition) throw new Error(`Edition ${sourceEditionId} not found`);

  const sourceRaces = await getRaces(db, eventId, sourceEditionId);

  // Build new edition doc
  const { id: _id, updatedAt: _updatedAt, ...editionFields } = sourceEdition;
  await saveEditionAdmin(db, eventId, newEditionId, {
    ...editionFields,
    ...overrides,
    status: overrides.status || "announced",
    postponedFrom: null,
    notes: null,
  });

  // Clone races — update IDs and dates
  for (const race of sourceRaces) {
    const { id: _rid, updatedAt: _ru, ...raceFields } = race;
    const newRaceId = race.id.replace(sourceEditionId, newEditionId);

    // Compute new startDate by replacing year
    let newStartDate = race.startDate;
    if (overrides.eventStartDate && race.startDate) {
      const newYear = overrides.eventStartDate.slice(0, 4);
      newStartDate = newYear + race.startDate.slice(4);
    }

    await saveRaceAdmin(db, eventId, newEditionId, newRaceId, {
      ...raceFields,
      startDate: newStartDate,
      // Reset GPX computed fields
      gpxTrackUrl: null,
      gpxStationsUrl: null,
      gpxDistanceKm: null,
      gpxElevationGain: null,
      gpxElevationLoss: null,
      gpxMinElevation: null,
      gpxMaxElevation: null,
      gpxStartLat: null,
      gpxStartLon: null,
      gpxFinishLat: null,
      gpxFinishLon: null,
      gpxTrackpointCount: null,
      gpxProcessedAt: null,
      dataPhase: "announced",
    });
    try {
      await appendDataLog(db, eventId, newEditionId, newRaceId, {
        action: "field_updated", featureKey: "edition.duplicated", source: "manual",
        note:   `Duplicated from ${sourceEditionId}/${race.id}`,
      });
    } catch (e) {
      console.warn("[dataLog] duplicate log failed (non-fatal):", e.message);
    }

    // Optionally clone checkpoints
    if (includeCheckpoints) {
      const sourceCps = await getCheckpoints(db, eventId, sourceEditionId, race.id);
      for (const cp of sourceCps) {
        const { id: _cpid, updatedAt: _cu, ...cpFields } = cp;
        const newCpId = cp.id.replace(sourceEditionId, newEditionId);
        await saveCheckpointAdmin(db, eventId, newEditionId, newRaceId, newCpId, {
          ...cpFields,
          cutoffArrivalDatetime: null,
          cutoffDepartureDatetime: null,
        });
      }
    }
  }

  return { editionId: newEditionId, raceCount: sourceRaces.length };
}

// ─────────────────────────────────────────────────────────────────────────────
// RACES
// ─────────────────────────────────────────────────────────────────────────────

export async function getRaces(db, eventId, editionId) {
  const snap = await getDocs(
    query(
      collection(db, "raceEvents", eventId, "editions", editionId, "races"),
      orderBy("distanceKm", "desc")
    )
  );
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getRaceById(db, eventId, editionId, raceId) {
  const snap = await getDoc(
    doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId)
  );
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

const RACE_CREATE_DEFAULTS = {
  // Nullable computed/import fields should exist on new docs, but must never
  // be re-applied during updates or AI re-imports.
  gpxTrackUrl: null,
  gpxStationsUrl: null,
  gpxDistanceKm: null,
  gpxElevationGain: null,
  gpxElevationLoss: null,
  gpxMinElevation: null,
  gpxMaxElevation: null,
  gpxStartLat: null,
  gpxStartLon: null,
  gpxFinishLat: null,
  gpxFinishLon: null,
  gpxTrackpointCount: null,
  gpxProcessedAt: null,
  elevationProfile: null,
};

const DIFFICULTY_TIER_MAP = {
  1: "B",
  2: "A",
  3: "S",
  4: "SS",
  5: "SS",
  B: "B",
  A: "A",
  S: "S",
  SS: "SS",
};

function normalizeRaceWriteData(data = {}) {
  if (data.difficultyTier == null || data.difficultyTier === "") return data;
  const key = String(data.difficultyTier).trim().toUpperCase();
  return {
    ...data,
    difficultyTier: DIFFICULTY_TIER_MAP[key] || data.difficultyTier,
  };
}

const DEFAULT_DATA_LOG_CONFIG = {
  features: {
    "race.field_updated":       { enabled: true, level: "full" },
    "race.field_resolved":      { enabled: true, level: "full" },
    "race.fields_imported":     { enabled: true, level: "summary" },
    "race.gpx_imported":        { enabled: true, level: "summary" },
    "race.checkpoints_written": { enabled: true, level: "summary" },
    "race.gear_updated":        { enabled: true, level: "summary" },
    "race.note_added":          { enabled: true, level: "full" },
    "edition.duplicated":       { enabled: true, level: "minimal" },
  },
  levels: {
    full:    { logFrom: true,  logTo: true,  logNote: true,  logBy: true },
    summary: { logFrom: false, logTo: true,  logNote: true,  logBy: true },
    minimal: { logFrom: false, logTo: false, logNote: false, logBy: true },
  },
  overrides: {},
};

function normalizeLogCompareValue(value) {
  if (value == null) return "";
  if (Array.isArray(value) || typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function getDataLogFeatureKey(entry = {}) {
  if (entry.featureKey) return entry.featureKey;
  const scope = entry.scope || "race";
  return `${scope}.${entry.action || "note_added"}`;
}

async function getDataLogPolicy(db, entry) {
  let config = DEFAULT_DATA_LOG_CONFIG;
  try {
    const snap = await getDoc(doc(db, "adminConfig", "dataLogConfig"));
    if (snap.exists()) {
      const data = snap.data();
      config = {
        ...DEFAULT_DATA_LOG_CONFIG,
        ...data,
        features: { ...DEFAULT_DATA_LOG_CONFIG.features, ...(data.features || {}) },
        levels: { ...DEFAULT_DATA_LOG_CONFIG.levels, ...(data.levels || {}) },
        overrides: data.overrides || {},
      };
    }
  } catch (_) {
    // Missing config should not block admin writes or audit logging.
  }

  const featureKey = getDataLogFeatureKey(entry);
  const feature = config.features?.[featureKey] || { enabled: true, level: "full" };
  const override = entry.overrideKey ? config.overrides?.[entry.overrideKey] : null;
  const levelName = override?.level || feature.level || "full";
  return {
    enabled: feature.enabled !== false,
    featureKey,
    levelName,
    level: config.levels?.[levelName] || DEFAULT_DATA_LOG_CONFIG.levels.full,
  };
}

function raceDocRef(db, eventId, editionId, raceId) {
  return doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId);
}

export async function createRaceAdmin(db, eventId, editionId, raceId, data) {
  const ref = raceDocRef(db, eventId, editionId, raceId);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    throw new Error(`Race ${raceId} already exists; use updateRaceAdmin/upsertRaceAdmin`);
  }

  await setDoc(
    ref,
    {
      ...RACE_CREATE_DEFAULTS,
      mandatoryGear: [],
      recommendedGear: [],
      qualifications: [],
      specialRules: [],
      dataPhase: "announced",
      ...normalizeRaceWriteData(data),
      id: raceId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }
  );
}

export async function updateRaceAdmin(db, eventId, editionId, raceId, patch) {
  await updateDoc(raceDocRef(db, eventId, editionId, raceId), {
    ...normalizeRaceWriteData(patch),
    id: raceId,
    updatedAt: serverTimestamp(),
  });
}

export async function updateRaceFieldsWithLog(
  db,
  eventId,
  editionId,
  raceId,
  patch,
  {
    prev = null,
    source = "manual",
    note = "",
    displayName = null,
    trackedFields = null,
  } = {}
) {
  const ref = raceDocRef(db, eventId, editionId, raceId);
  const before = prev || (await getDoc(ref)).data() || {};
  const normalizedPatch = normalizeRaceWriteData(patch);

  await updateRaceAdmin(db, eventId, editionId, raceId, normalizedPatch);

  const fields = trackedFields || Object.keys(normalizedPatch);
  for (const field of fields) {
    if (field === "id" || field === "updatedAt") continue;
    const fromVal = before[field];
    const toVal = normalizedPatch[field];
    if (normalizeLogCompareValue(fromVal) === normalizeLogCompareValue(toVal)) continue;

    try {
      await appendDataLog(db, eventId, editionId, raceId, {
        action: "field_updated",
        field,
        from: fromVal ?? null,
        to: toVal ?? null,
        source,
        note,
        displayName,
      });
    } catch (e) {
      console.warn("[dataLog] updateRaceFieldsWithLog append failed (non-fatal):", e.message);
    }
  }
}

export async function upsertRaceAdmin(db, eventId, editionId, raceId, data) {
  const ref = raceDocRef(db, eventId, editionId, raceId);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    await updateRaceAdmin(db, eventId, editionId, raceId, data);
    return { created: false };
  }

  await createRaceAdmin(db, eventId, editionId, raceId, data);
  return { created: true };
}

export async function saveRaceAdmin(db, eventId, editionId, raceId, data) {
  return upsertRaceAdmin(db, eventId, editionId, raceId, data);
}

function stripUndefined(value) {
  if (Array.isArray(value)) return value.map(stripUndefined);
  if (!value || typeof value !== "object" || value instanceof Date || value?.toDate || value?._methodName || value?.constructor?.name?.includes("FieldValue")) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .map(([key, item]) => [key, stripUndefined(item)])
  );
}

export async function publishRaceRevision(db, eventId, editionId, raceId) {
  const ref = raceDocRef(db, eventId, editionId, raceId);
  const [raceSnap, checkpoints] = await Promise.all([
    getDoc(ref),
    getCheckpoints(db, eventId, editionId, raceId),
  ]);
  if (!raceSnap.exists()) throw new Error("Race not found");

  const raw = raceSnap.data();
  const nextRevision = Math.max(0, Number(raw.publicationRevision ?? 0)) + 1;
  const race = stripUndefined(Object.fromEntries(
    Object.entries(raw).filter(([key]) => ![
      "publishedSnapshot", "_analysis", "publicationStage", "publicationRevision",
      "publicationCompleteness", "createdAt", "updatedAt", "publishedAt",
    ].includes(key))
  ));
  const publication = buildRacePublication({ race, checkpoints, revision: nextRevision });
  const analysis = { ...computeRaceAnalysis({ race, checkpoints }), revision: nextRevision };
  const previousHistoryRef = nextRevision > 1
    ? doc(collection(ref, "publicationHistory"), `r${String(nextRevision - 1).padStart(4, "0")}`)
    : null;
  const previousHistory = previousHistoryRef ? await getDoc(previousHistoryRef) : null;
  const changes = diffRacePublications(previousHistory?.exists() ? previousHistory.data() : null, publication);
  publication.changedFields = changes.changedFields;
  publication.criticalFields = changes.criticalFields;
  publication.requiresAcknowledgement = changes.requiresAcknowledgement;
  const historyRef = doc(collection(ref, "publicationHistory"), `r${String(nextRevision).padStart(4, "0")}`);
  const batch = writeBatch(db);
  const publishedAt = serverTimestamp();

  batch.set(historyRef, stripUndefined({ ...publication, raceAnalysis: analysis, immutable: true, publishedAt }));
  batch.update(ref, stripUndefined({
    publishedSnapshot: race,
    publicationRevision: nextRevision,
    publicationStage: publication.publicationStage,
    publicationCompleteness: publication.completeness,
    publicationChangedFields: changes.changedFields,
    publicationCriticalFields: changes.criticalFields,
    publicationRequiresAcknowledgement: changes.requiresAcknowledgement,
    _analysis: analysis,
    publishedAt,
    updatedAt: publishedAt,
  }));
  await batch.commit();

  try {
    await appendDataLog(db, eventId, editionId, raceId, {
      action: "race_revision_published",
      source: "manual",
      to: nextRevision,
      note: `${publication.publicationStage} · RSI ${analysis.score} · confidence ${analysis.confidence}%`,
    });
  } catch (error) {
    console.warn("[dataLog] publishRaceRevision log failed (non-fatal):", error.message);
  }

  return { revision: nextRevision, publication, analysis };
}

async function touchRaceDataQuality(db, eventId, editionId, raceId, reason = "checkpoint_updated") {
  await updateRaceAdmin(db, eventId, editionId, raceId, {
    checkpointUpdatedAt: serverTimestamp(),
    dataQualityUpdatedAt: serverTimestamp(),
    dataQualityTouchReason: reason,
  });
}

function hasFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function hasCheckpointCoordinates(cp) {
  return hasFiniteNumber(cp.lat) && hasFiniteNumber(cp.lon);
}

function hasRaceBookCheckpointData(cp) {
  return (
    hasFiniteNumber(cp.distanceFromStartKm) ||
    hasFiniteNumber(cp.segmentDistanceKm) ||
    hasFiniteNumber(cp.elevationGainM) ||
    hasFiniteNumber(cp.elevationLossM) ||
    !!cp.cutoffArrivalDatetime ||
    !!cp.cutoffElapsed ||
    !!cp.cutoffRaw ||
    !!cp.serviceRaw ||
    !!cp.serviceCount ||
    (Array.isArray(cp.services) && cp.services.length > 0) ||
    cp.hasDropbag === true ||
    cp.hasDroppingBag === true
  );
}

function hasRaceGpxTrack(race) {
  return (
    hasFiniteNumber(race.gpxDistanceKm) ||
    hasFiniteNumber(race.gpxTrackpointCount) ||
    (Array.isArray(race.elevationProfile) && race.elevationProfile.length > 1) ||
    (
      hasFiniteNumber(race.gpxStartLat) &&
      hasFiniteNumber(race.gpxStartLon) &&
      hasFiniteNumber(race.gpxFinishLat) &&
      hasFiniteNumber(race.gpxFinishLon)
    )
  );
}

function checkpointCoordsAreGpxDerived(cps) {
  return cps.some(cp => String(cp.dataSource || "").startsWith("gpx"));
}

export function deriveRaceDataPhaseFromState(race = {}, checkpoints = []) {
  const cps = Array.isArray(checkpoints) ? checkpoints : [];
  const hasGpxTrack = hasRaceGpxTrack(race);
  const hasRaceBook = cps.some(hasRaceBookCheckpointData);
  const coordCount = cps.filter(hasCheckpointCoordinates).length;
  const coordsComplete = cps.length > 0 && coordCount === cps.length;
  const gpxDerivedCoords = checkpointCoordsAreGpxDerived(cps);

  if (coordsComplete && (hasGpxTrack || gpxDerivedCoords)) return "gpx_complete";
  if (hasGpxTrack) return "gpx_track";
  if (hasRaceBook) return "race_book";
  return "announced";
}

export async function deriveRaceDataPhase(db, eventId, editionId, raceId, options = {}) {
  const race = options.race || await getRaceById(db, eventId, editionId, raceId) || {};
  const checkpoints = options.checkpoints || await getCheckpoints(db, eventId, editionId, raceId);
  const phase = deriveRaceDataPhaseFromState(race, checkpoints);
  const previousPhase = race.dataPhase || "announced";
  const coordCount = checkpoints.filter(hasCheckpointCoordinates).length;

  if (phase !== previousPhase) {
    await updateDoc(raceDocRef(db, eventId, editionId, raceId), {
      dataPhase: phase,
      dataPhaseDerivedAt: serverTimestamp(),
      dataPhaseUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  return {
    phase,
    previousPhase,
    changed: phase !== previousPhase,
    checkpointCount: checkpoints.length,
    coordCount,
  };
}

export async function deleteRaceAdmin(db, eventId, editionId, raceId) {
  // Delete checkpoints first
  const cps = await getCheckpoints(db, eventId, editionId, raceId);
  const batch = writeBatch(db);
  for (const cp of cps) {
    batch.delete(
      doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId, "checkpoints", cp.id)
    );
  }
  batch.delete(doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId));
  await batch.commit();
}

/**
 * Update GPX computed fields on a race doc after parsing.
 */
export async function updateRaceGpxData(db, eventId, editionId, raceId, gpxData) {
  const ts = new Date().toISOString();

  // Write race fields + mark gpx fields as source="gpx"
  await updateDoc(
    doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId),
    {
      gpxTrackUrl: gpxData.trackUrl || null,
      gpxStationsUrl: gpxData.stationsUrl || null,
      gpxDistanceKm: gpxData.distanceKm ?? null,
      gpxElevationGain: gpxData.elevationGain ?? null,
      gpxElevationLoss: gpxData.elevationLoss ?? null,
      gpxElevationGainMethod: gpxData.elevationGainMethod ?? null,
      gpxElevationGainCandidates: gpxData.elevationGainCandidates ?? null,
      gpxElevationGainConfidence: gpxData.elevationGainConfidence ?? null,
      gpxMinElevation: gpxData.minElevation ?? null,
      gpxMaxElevation: gpxData.maxElevation ?? null,
      gpxStartLat: gpxData.startLat ?? null,
      gpxStartLon: gpxData.startLon ?? null,
      gpxFinishLat: gpxData.finishLat ?? null,
      gpxFinishLon: gpxData.finishLon ?? null,
      gpxTrackpointCount: gpxData.trackpointCount ?? null,
      gpxProcessedAt: serverTimestamp(),
      elevationProfile: gpxData.elevationProfile ?? null,
      // Record gpx as source for conflict-detectable fields
      "_fieldSources.gpxDistanceKm":    { source: "gpx", resolvedAt: ts, resolvedBy: "import" },
      "_fieldSources.gpxElevationGain": { source: "gpx", resolvedAt: ts, resolvedBy: "import" },
      updatedAt: serverTimestamp(),
    }
  );
  const phaseResult = await deriveRaceDataPhase(db, eventId, editionId, raceId);

  // Append dataLog
  try {
    await appendDataLog(db, eventId, editionId, raceId, {
      action:  "gpx_imported",
      source:  "gpx",
      fields:  ["gpxDistanceKm", "gpxElevationGain", "elevationProfile", "dataPhase"],
      to:      phaseResult.phase,
      note:    `GPX imported — ${gpxData.distanceKm ?? "?"}km · ${gpxData.elevationGain ?? "?"}m D+ · ${gpxData.trackpointCount ?? "?"} pts`,
    });
  } catch (e) {
    console.warn("[dataLog] gpx import log failed (non-fatal):", e.message);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CHECKPOINTS
// ─────────────────────────────────────────────────────────────────────────────

export async function getCheckpoints(db, eventId, editionId, raceId) {
  const snap = await getDocs(
    query(
      collection(
        db, "raceEvents", eventId, "editions", editionId, "races", raceId, "checkpoints"
      ),
      orderBy("order")
    )
  );
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getCheckpointById(db, eventId, editionId, raceId, cpId) {
  const snap = await getDoc(
    doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId, "checkpoints", cpId)
  );
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveCheckpointAdmin(db, eventId, editionId, raceId, cpId, data) {
  const existing = await getCheckpointById(db, eventId, editionId, raceId, cpId);
  await setDoc(
    doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId, "checkpoints", cpId),
    {
      lat: null,
      lon: null,
      elevationM: null,
      gpxWaypointIndex: null,
      runningStones: null,
      dataSource: "manual",
      ...data,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  await touchRaceDataQuality(db, eventId, editionId, raceId, "checkpoint_saved");
  await deriveRaceDataPhase(db, eventId, editionId, raceId);
  try {
    await appendDataLog(db, eventId, editionId, raceId, {
      action: "checkpoints_written",
      source: "manual",
      note: `${existing ? "Updated" : "Created"} checkpoint ${data.code || cpId}`,
    });
  } catch (e) {
    console.warn("[dataLog] saveCheckpointAdmin log failed (non-fatal):", e.message);
  }
}

export async function deleteCheckpointAdmin(db, eventId, editionId, raceId, cpId) {
  const existing = await getCheckpointById(db, eventId, editionId, raceId, cpId);
  await deleteDoc(
    doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId, "checkpoints", cpId)
  );
  await touchRaceDataQuality(db, eventId, editionId, raceId, "checkpoint_deleted");
  await deriveRaceDataPhase(db, eventId, editionId, raceId);
  try {
    await appendDataLog(db, eventId, editionId, raceId, {
      action: "checkpoints_written",
      source: "manual",
      note: `Deleted checkpoint ${existing?.code || cpId}`,
    });
  } catch (e) {
    console.warn("[dataLog] deleteCheckpointAdmin log failed (non-fatal):", e.message);
  }
}

/**
 * Batch write checkpoints (from AI Import or GPX match).
 * @param {Firestore} db
 * @param {string} eventId
 * @param {string} editionId
 * @param {string} raceId
 * @param {Object[]} checkpoints - array of checkpoint objects with id field
 * @param {boolean} replace - if true, delete existing first
 */
export async function batchSaveCheckpoints(
  db,
  eventId,
  editionId,
  raceId,
  checkpoints,
  replace = false,
  touchParent = true
) {
  if (replace) {
    // Delete existing
    const existing = await getCheckpoints(db, eventId, editionId, raceId);
    if (existing.length > 0) {
      const deleteBatch = writeBatch(db);
      for (const cp of existing) {
        deleteBatch.delete(
          doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId, "checkpoints", cp.id)
        );
      }
      await deleteBatch.commit();
    }
  }

  // Write in batches of 500 (Firestore limit)
  const BATCH_SIZE = 499;
  for (let i = 0; i < checkpoints.length; i += BATCH_SIZE) {
    const chunk = checkpoints.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(db);
    for (const cp of chunk) {
      const { id, ...fields } = cp;
      batch.set(
        doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId, "checkpoints", id),
        { lat: null, lon: null, elevationM: null, gpxWaypointIndex: null, dataSource: "manual", ...fields, updatedAt: serverTimestamp() },
        { merge: true }
      );
    }
    await batch.commit();
  }
  if (touchParent) {
    await touchRaceDataQuality(
      db,
      eventId,
      editionId,
      raceId,
      replace ? "checkpoints_replaced" : "checkpoints_saved"
    );
    await deriveRaceDataPhase(db, eventId, editionId, raceId);
  }
}

/**
 * Enrich checkpoints with GPX-derived lat/lon/elevation.
 * @param {Firestore} db
 * @param {string} eventId
 * @param {string} editionId
 * @param {string} raceId
 * @param {Array} enrichments - [{cpId, lat, lon, elevationM, dataSource, gpxWaypointIndex}]
 */
export async function enrichCheckpointsWithGpx(
  db,
  eventId,
  editionId,
  raceId,
  enrichments
) {
  const batch = writeBatch(db);
  for (const e of enrichments) {
    batch.update(
      doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId, "checkpoints", e.cpId),
      {
        lat: e.lat,
        lon: e.lon,
        elevationM: e.elevationM,
        gpxWaypointIndex: e.gpxWaypointIndex ?? null,
        gpxDistanceDeltaKm: e.deltaKm ?? null,
        dataSource: e.dataSource || "gpx_stations",
        updatedAt: serverTimestamp(),
      }
    );
  }
  await batch.commit();
  await touchRaceDataQuality(db, eventId, editionId, raceId, "checkpoints_gpx_enriched");
  await deriveRaceDataPhase(db, eventId, editionId, raceId);
  const sourceLabel = enrichments.some(e => e.dataSource === "gpx_track")
    ? "track distance"
    : "stations match";

  // Append dataLog
  try {
    await appendDataLog(db, eventId, editionId, raceId, {
      action:  "checkpoints_written",
      source:  "gpx",
      note:    `${enrichments.length} CPs enriched with GPX coordinates (${sourceLabel})`,
    });
  } catch (e) {
    console.warn("[dataLog] enrichCheckpointsWithGpx log failed (non-fatal):", e.message);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN USERS
// ─────────────────────────────────────────────────────────────────────────────

export async function getUsers(db) {
  const snap = await getDocs(collection(db, "users"));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function setUserRole(db, uid, role) {
  await updateDoc(doc(db, "users", uid), {
    role,
    updatedAt: serverTimestamp(),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// AI IMPORT
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Atomically write AI-imported race data.
 * Handles: event (upsert) + edition (upsert) + races (upsert).
 * Does NOT write checkpoints — those come via Mode 2 separately.
 * 
 * @param {Firestore} db
 * @param {object} importData - { event, edition, races[] }
 * @returns {Promise<{success: boolean, written: {event, edition, races: number}}>}
 */
export async function writeAiImport(db, importData) {
  const { event, edition, races = [], country = null } = importData;

  if (!event?.id || !edition?.id) {
    throw new Error("Import data must include event.id and edition.id");
  }

  // Write country metadata first when Mode 1 can resolve it, so Atlas grouping works.
  if (country?.code || country?.id) {
    const countryCode = country.code || country.id;
    await saveCountryAdmin(db, countryCode, country);
  }

  // Write event + edition
  await saveRaceEventAdmin(db, event.id, event);
  await saveEditionAdmin(db, event.id, edition.id, edition);

  // Write races + log each
  for (const race of races) {
    if (!race.id) continue;
    await upsertRaceAdmin(db, event.id, edition.id, race.id, race);
    try {
      // Record provenance for key fields written by AI import
      const sourceMap = {};
      const AI_FIELDS = ["distanceKm","elevationGain","totalCutoffHrs","terrainType","startDate","startTime"];
      for (const f of AI_FIELDS) {
        if (race[f] != null) sourceMap[f] = "ai_parsed";
      }
      if (Object.keys(sourceMap).length > 0) {
        await recordFieldSources(db, event.id, edition.id, race.id, sourceMap, "AI Import Mode 1");
      } else {
        await appendDataLog(db, event.id, edition.id, race.id, {
          action: "fields_imported", source: "ai_parsed",
          note: "AI Import Mode 1 — no tracked fields",
        });
      }
    } catch (e) {
      console.warn("[dataLog] writeAiImport log failed (non-fatal):", e.message);
    }
  }

  return {
    success: true,
    written: { event: event.id, edition: edition.id, races: races.length },
  };
}

/**
 * Atomically write AI-parsed checkpoints (Mode 2).
 * @param {Firestore} db
 * @param {string} eventId
 * @param {string} editionId
 * @param {string} raceId
 * @param {Object[]} checkpoints
 * @param {boolean} replace - Delete existing CPs first
 */
export async function writeAiCheckpoints(db, eventId, editionId, raceId, checkpoints, replace = true) {
  await batchSaveCheckpoints(db, eventId, editionId, raceId, checkpoints, replace, false);

  await updateDoc(
    doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId),
    {
      raceBookUpdatedAt: new Date().toISOString().slice(0, 10),
      checkpointUpdatedAt: serverTimestamp(),
      dataQualityUpdatedAt: serverTimestamp(),
      dataQualityTouchReason: replace ? "checkpoints_replaced" : "checkpoints_saved",
      updatedAt: serverTimestamp(),
    }
  );
  const phaseResult = await deriveRaceDataPhase(db, eventId, editionId, raceId);

  // Append dataLog
  try {
    await appendDataLog(db, eventId, editionId, raceId, {
      action:  "checkpoints_written",
      source:  "ai_parsed",
      to:      phaseResult.phase,
      note:    `${checkpoints.length} CPs written via AI Import Mode 2${replace ? " (replace)" : " (merge)"} - phase ${phaseResult.phase}`,
    });
  } catch (e) {
    console.warn("[dataLog] writeAiCheckpoints log failed (non-fatal):", e.message);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GEAR ITEM REGISTRY
// ─────────────────────────────────────────────────────────────────────────────
// Collection: gearItems/{itemId}
// Products stored as array field on the item doc (max ~10/item, fits well under 1MB)
// Signature: (db, ...) — consistent with rest of adminDb

/**
 * List all gear items, sorted by category then nameEn.
 * Optional category filter.
 */
export async function listGearItemsAdmin(db, category = null) {
  // No orderBy — avoids composite index requirement.
  // Sorting done client-side (collection is small, ~30 items).
  let q;
  if (category) {
    q = query(collection(db, "gearItems"), where("category", "==", category));
  } else {
    q = collection(db, "gearItems");
  }
  const snap = await getDocs(q);
  const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  // Sort: category asc, then nameEn asc
  return items.sort((a, b) => {
    const catCmp = (a.category || "").localeCompare(b.category || "");
    if (catCmp !== 0) return catCmp;
    return (a.nameEn || "").localeCompare(b.nameEn || "");
  });
}

/**
 * Get single gear item by Firestore doc ID.
 */
export async function getGearItemAdmin(db, itemId) {
  const snap = await getDoc(doc(db, "gearItems", itemId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/**
 * Create a new gear item.
 * Auto-generates Firestore ID (addDoc).
 *
 * @param {Firestore} db
 * @param {object} data
 *   Required: nameEn, category
 *   Optional: nameVi, description, descriptionVi, weightG, isConsumable,
 *             checklistPriority, usageContext[], products[]
 * @returns {string} new doc ID
 */
export async function createGearItemAdmin(db, data) {
  const ref = await addDoc(collection(db, "gearItems"), {
    products: [],
    usageContext: [],
    isConsumable: false,
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

/**
 * Update gear item fields (partial merge).
 * Does NOT touch products array — use product helpers below.
 */
export async function updateGearItemAdmin(db, itemId, data) {
  await updateDoc(doc(db, "gearItems", itemId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Delete a gear item (and all its embedded products).
 */
export async function deleteGearItemAdmin(db, itemId) {
  await deleteDoc(doc(db, "gearItems", itemId));
}

// ─── Product helpers (embedded array) ────────────────────────────────────────

/**
 * Add a product to a gear item's products[].
 * @param {Firestore} db
 * @param {string} itemId
 * @param {object} product — { brand, model, priceVnd?, affiliateUrl?, partnerId?, notes? }
 * @returns {string} generated product id
 */
export async function addGearProductAdmin(db, itemId, product) {
  const item = await getGearItemAdmin(db, itemId);
  if (!item) throw new Error(`Gear item ${itemId} not found`);
  const products = item.products || [];
  const newProduct = {
    id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    brand: "",
    model: "",
    priceVnd: null,
    affiliateUrl: null,
    partnerId: null,
    notes: "",
    ...product,
  };
  await updateDoc(doc(db, "gearItems", itemId), {
    products: [...products, newProduct],
    updatedAt: serverTimestamp(),
  });
  return newProduct.id;
}

/**
 * Update a single product within a gear item.
 */
export async function updateGearProductAdmin(db, itemId, productId, data) {
  const item = await getGearItemAdmin(db, itemId);
  if (!item) throw new Error(`Gear item ${itemId} not found`);
  const products = (item.products || []).map(p =>
    p.id === productId ? { ...p, ...data } : p
  );
  await updateDoc(doc(db, "gearItems", itemId), {
    products,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Delete a product from a gear item.
 */
export async function deleteGearProductAdmin(db, itemId, productId) {
  const item = await getGearItemAdmin(db, itemId);
  if (!item) throw new Error(`Gear item ${itemId} not found`);
  const products = (item.products || []).filter(p => p.id !== productId);
  await updateDoc(doc(db, "gearItems", itemId), {
    products,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Seed gear items from gearItemRegistry.js static data.
 * Uses itemId as Firestore doc ID if present; otherwise auto-generates.
 * Safe to re-run (merge: true).
 *
 * Usage in AdminSeedTab:
 *   import { GEAR_ITEMS } from "../../lib/engines/gearItemRegistry";
 *   await seedGearItemsAdmin(db, Object.values(GEAR_ITEMS));
 *
 * @param {Firestore} db
 * @param {object[]} items — array from gearItemRegistry
 * @returns {Array<{id, ok, error?}>} results
 */
export async function seedGearItemsAdmin(db, items) {
  const results = [];
  for (const item of items) {
    const docId = item.itemId || item.id;
    try {
      if (docId) {
        await setDoc(
          doc(db, "gearItems", docId),
          {
            products: [],
            usageContext: [],
            isConsumable: false,
            ...item,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        results.push({ id: docId, ok: true });
      } else {
        const id = await createGearItemAdmin(db, item);
        results.push({ id, ok: true });
      }
    } catch (e) {
      results.push({ id: docId || "?", ok: false, error: e.message });
    }
  }
  return results;
}
// ─────────────────────────────────────────────────────────────────────────────
// RACE GEAR LISTS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Update mandatoryGear and recommendedGear arrays on a race doc.
 *
 * mandatoryGear: [{
 *   itemId:         string,                              — ref to gearItems/{itemId}
 *   penaltyType:    "dsq"|"time"|"warn",                 — consequence if missing
 *   condition:      null|"weather_hot"|"weather_cold",   — null = always required
 *   conditionTag:   null|"hot"|"cold"|"bad_weather",     — source-specific condition detail
 *   quantityText:   string|null,                          — e.g. "1.0L", "0.5L"
 *   sourceText:     string|null,                          — source row text from race org document
 *   sourceImportId: string|null,                          — import batch / matrix id
 *   sourceRowId:    string|null,                          — source row id in matrix
 *   officialNote:   string|null,  — verbatim/accurate note from race org official doc
 *   officialNoteVi: string|null,  — Vietnamese translation if available
 * }]
 *
 * recommendedGear: [{
 *   itemId:         string,
 *   quantityText:   string|null,
 *   sourceText:     string|null,
 *   sourceImportId: string|null,
 *   sourceRowId:    string|null,
 *   officialNote:   string|null,  — BTC recommend note (NOT ZenX engine suggestions)
 *   officialNoteVi: string|null,
 * }]
 * NOTE: ZenX engine recommendations are computed at runtime, NOT stored here.
 */
export async function updateRaceGear(db, eventId, editionId, raceId, mandatoryGear, recommendedGear) {
  // Normalize mandatory: ensure schema consistency
  const normalizedMandatory = (mandatoryGear ?? []).map(item => ({
    itemId:          item.itemId,
    penaltyType:     item.penaltyType    ?? "dsq",
    condition:       item.condition      ?? null,
    conditionTag:    item.conditionTag   ?? null,
    quantityText:    item.quantityText   ?? null,
    sourceText:      item.sourceText     ?? null,
    sourceImportId:  item.sourceImportId ?? null,
    sourceRowId:     item.sourceRowId    ?? null,
    officialNote:    item.officialNote   ?? null,
    officialNoteVi:  item.officialNoteVi ?? null,
  }));

  // Normalize recommended: support legacy [itemId] strings + new [{itemId, officialNote}]
  const normalizedRecommended = (recommendedGear ?? []).map(item => {
    if (typeof item === "string") return { itemId: item, officialNote: null, officialNoteVi: null };
    return {
      itemId:          item.itemId,
      quantityText:    item.quantityText   ?? null,
      sourceText:      item.sourceText     ?? null,
      sourceImportId:  item.sourceImportId ?? null,
      sourceRowId:     item.sourceRowId    ?? null,
      officialNote:    item.officialNote   ?? null,
      officialNoteVi:  item.officialNoteVi ?? null,
    };
  });

  await updateDoc(
    doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId),
    {
      mandatoryGear:    normalizedMandatory,
      recommendedGear:  normalizedRecommended,
      updatedAt:        serverTimestamp(),
    }
  );

  // Append dataLog
  try {
    await appendDataLog(db, eventId, editionId, raceId, {
      action: "gear_updated",
      source: "manual",
      note:   `${normalizedMandatory.length}M · ${normalizedRecommended.length}R gear items`,
    });
  } catch (e) {
    console.warn("[dataLog] updateRaceGear log failed (non-fatal):", e.message);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// FIELD SOURCES — provenance tracking per race field
// ─────────────────────────────────────────────────────────────────────────────
//
// Schema: race doc contains _fieldSources map:
//   _fieldSources: {
//     distanceKm:    { source: "manual"|"gpx"|"ai_parsed", resolvedAt: ISO, resolvedBy: "admin" }
//     elevationGain: { source: "manual"|"gpx"|"ai_parsed", resolvedAt: ISO, resolvedBy: "admin" }
//     ...
//   }
//
// Written: when admin resolves a conflict OR when a source writes a field.
// Read: by RaceQualityPanel to show provenance, detect stale conflicts.

/**
 * Resolve a field conflict — set canonical value + record provenance.
 * Atomic: updates both the field value and _fieldSources in one write.
 *
 * @param {Firestore} db
 * @param {string} eventId
 * @param {string} editionId
 * @param {string} raceId
 * @param {string} field       — e.g. "distanceKm", "elevationGain"
 * @param {*}      value       — canonical value to write
 * @param {string} source      — "manual" | "gpx" | "ai_parsed"
 */
export async function resolveFieldConflict(db, eventId, editionId, raceId, field, value, source, note = "") {
  const resolvedAt = new Date().toISOString();
  const actor = await getCurrentActor(db);
  const raceRef = doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId);

  // 1. Update canonical value + provenance map (atomic)
  await updateDoc(raceRef, {
    [field]: value,
    [`_fieldSources.${field}`]: {
      source,
      resolvedAt,
      resolvedBy: actor.label,
      ...(note ? { note } : {}),
    },
    updatedAt: serverTimestamp(),
  });

  // 2. Append to dataLog sub-collection (non-blocking — log failure must not break resolve)
  try {
    await appendDataLog(db, eventId, editionId, raceId, {
      action:  "field_resolved",
      field,
      to:      value,
      source,
      note,
    });
  } catch (e) {
    console.warn("[dataLog] append failed (non-fatal):", e.message);
  }
}

/**
 * Bulk-record field sources after an import (no value change, provenance only).
 * Used by Import Mode 1/2 after writing race data to mark which source wrote each field.
 *
 * @param {Firestore} db
 * @param {string} eventId
 * @param {string} editionId
 * @param {string} raceId
 * @param {Object} sourceMap — { fieldName: "manual"|"gpx"|"ai_parsed", ... }
 */
export async function recordFieldSources(db, eventId, editionId, raceId, sourceMap, note = "") {
  if (!sourceMap || Object.keys(sourceMap).length === 0) return;
  const recordedAt = new Date().toISOString();
  const updates = {};
  for (const [field, source] of Object.entries(sourceMap)) {
    updates[`_fieldSources.${field}`] = {
      source,
      resolvedAt: recordedAt,
      resolvedBy: "import",
      ...(note ? { note } : {}),
    };
  }
  await updateDoc(
    doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId),
    { ...updates, updatedAt: serverTimestamp() }
  );

  // Append single dataLog entry summarising all fields written by this import
  try {
    await appendDataLog(db, eventId, editionId, raceId, {
      action: "fields_imported",
      fields: Object.keys(sourceMap),
      source: Object.values(sourceMap)[0] ?? "import",
      note,
    });
  } catch (e) {
    console.warn("[dataLog] append failed (non-fatal):", e.message);
  }
}
// ─────────────────────────────────────────────────────────────────────────────
// DATA LOG — append-only audit trail per race
// ─────────────────────────────────────────────────────────────────────────────
//
// Sub-collection: raceEvents/{eventId}/editions/{editionId}/races/{raceId}/dataLog/{entryId}
//
// Entry schema:
//   ts:      ISO timestamp (client-side, consistent across entries)
//   action:  "field_resolved" | "field_updated" | "fields_imported" |
//            "gpx_imported"   | "phase_changed" | "checkpoints_written" |
//            "gear_updated"   | "note_added"
//   field:   string (for single-field actions)
//   fields:  string[] (for bulk actions)
//   from:    previous value (optional — caller provides if available)
//   to:      new value (optional)
//   source:  "manual" | "gpx" | "ai_parsed" | "import" | "admin"
//   note:    free-text context (optional)
//   by:      "admin" | "import" | "system"
//
// Rules:
//   - Never delete entries — append-only
//   - Firestore rules: admin write, admin read (same as race doc)
//   - No size limit concern: sub-collection scales independently
//   - Queryable by action, by ts (orderBy)

/**
 * Append one entry to a race's dataLog sub-collection.
 * Called internally by resolveFieldConflict, recordFieldSources, and
 * any other admin operation that mutates race data.
 *
 * @param {Firestore} db
 * @param {string} eventId
 * @param {string} editionId
 * @param {string} raceId
 * @param {object} entry   — { action, field?, fields?, from?, to?, source?, note? }
 * @returns {string}       — new dataLog doc ID
 */
export async function appendDataLog(db, eventId, editionId, raceId, entry) {
  const ts = new Date().toISOString();
  const policy = await getDataLogPolicy(db, entry);
  if (!policy.enabled) return null;

  const actor = entry.by && entry.by !== "admin"
    ? {
      label: entry.by,
      email: entry.byEmail || (String(entry.by).includes("@") ? entry.by : null),
      name: entry.byName || null,
      role: entry.byRole || "system",
    }
    : await getCurrentActor(db);

  const note = entry.note != null ? String(entry.note).trim() : "";
  const logDoc = {
    ts,
    by:     actor.label,
    ...(actor.email ? { byEmail: actor.email } : {}),
    ...(actor.name ? { byName: actor.name } : {}),
    ...(actor.role ? { byRole: actor.role } : {}),
    action: entry.action || "note_added",
    featureKey: policy.featureKey,
    logLevel: policy.levelName,
    ...(entry.field   != null ? { field:   entry.field   } : {}),
    ...(entry.fields  != null ? { fields:  entry.fields  } : {}),
    ...(entry.source  != null ? { source:  entry.source  } : {}),
  };
  if (policy.level.logFrom && entry.from != null) logDoc.from = entry.from;
  if (policy.level.logTo && entry.to != null) logDoc.to = entry.to;
  if (policy.level.logNote && note) logDoc.note = note;

  const ref = await addDoc(
    collection(
      db,
      "raceEvents", eventId,
      "editions",   editionId,
      "races",      raceId,
      "dataLog"
    ),
    logDoc
  );

  // Non-blocking: feed ring buffer for Dashboard Recent Activity
  appendActivityEntry({
    raceId,
    displayName: entry.displayName ?? `${eventId} · ${raceId}`,
    action:      entry.action || "note_added",
    field:       entry.field  ?? null,
    by:          actor.label,
    byEmail:     actor.email,
    byName:      actor.name,
    byRole:      actor.role,
    note:        policy.level.logNote ? (note || null) : null,
  });

  return ref.id;
}

/**
 * Load dataLog entries for a race, newest first.
 * @param {Firestore} db
 * @param {string} eventId
 * @param {string} editionId
 * @param {string} raceId
 * @param {number} limit   — max entries to fetch (default 50)
 * @returns {Array<{id, ts, action, ...}>}
 */
export async function getDataLog(db, eventId, editionId, raceId, maxEntries = 50) {
  const snap = await getDocs(
    query(
      collection(
        db,
        "raceEvents", eventId,
        "editions",   editionId,
        "races",      raceId,
        "dataLog"
      ),
      orderBy("ts", "desc"),
      limit(maxEntries)
    )
  );
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}
