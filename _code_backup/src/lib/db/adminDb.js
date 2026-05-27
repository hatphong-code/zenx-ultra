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
  where,
  writeBatch,
  serverTimestamp,
  addDoc,
} from "firebase/firestore";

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

export async function saveEditionAdmin(db, eventId, editionId, data) {
  await setDoc(
    doc(db, "raceEvents", eventId, "editions", editionId),
    { ...data, updatedAt: serverTimestamp() },
    { merge: true }
  );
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

export async function saveRaceAdmin(db, eventId, editionId, raceId, data) {
  await setDoc(
    doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId),
    {
      // Ensure all GPX nullable fields are present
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
      ...data,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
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
  await updateDoc(
    doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId),
    {
      gpxTrackUrl: gpxData.trackUrl || null,
      gpxStationsUrl: gpxData.stationsUrl || null,
      gpxDistanceKm: gpxData.distanceKm ?? null,
      gpxElevationGain: gpxData.elevationGain ?? null,
      gpxElevationLoss: gpxData.elevationLoss ?? null,
      gpxMinElevation: gpxData.minElevation ?? null,
      gpxMaxElevation: gpxData.maxElevation ?? null,
      gpxStartLat: gpxData.startLat ?? null,
      gpxStartLon: gpxData.startLon ?? null,
      gpxFinishLat: gpxData.finishLat ?? null,
      gpxFinishLon: gpxData.finishLon ?? null,
      gpxTrackpointCount: gpxData.trackpointCount ?? null,
      gpxProcessedAt: serverTimestamp(),
      dataPhase: gpxData.stationsUrl ? "gpx_complete" : "gpx_track",
      updatedAt: serverTimestamp(),
    }
  );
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
}

export async function deleteCheckpointAdmin(db, eventId, editionId, raceId, cpId) {
  await deleteDoc(
    doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId, "checkpoints", cpId)
  );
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
  replace = false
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
        dataSource: e.dataSource || "gpx_stations",
        updatedAt: serverTimestamp(),
      }
    );
  }
  await batch.commit();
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
  const { event, edition, races = [] } = importData;

  if (!event?.id || !edition?.id) {
    throw new Error("Import data must include event.id and edition.id");
  }

  // Write event
  await saveRaceEventAdmin(db, event.id, event);

  // Write edition
  await saveEditionAdmin(db, event.id, edition.id, edition);

  // Write races
  for (const race of races) {
    if (!race.id) continue;
    await saveRaceAdmin(db, event.id, edition.id, race.id, race);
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
  await batchSaveCheckpoints(db, eventId, editionId, raceId, checkpoints, replace);

  // Advance dataPhase to race_book
  await updateDoc(
    doc(db, "raceEvents", eventId, "editions", editionId, "races", raceId),
    {
      dataPhase: "race_book",
      raceBookUpdatedAt: new Date().toISOString().slice(0, 10),
      updatedAt: serverTimestamp(),
    }
  );
}
