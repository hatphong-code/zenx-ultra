/**
 * ZenX Ultra — Race Registry DB v2
 * Version: v2.0 (D3-S1)
 * 
 * Public read functions for race registry data.
 * Used by: RacePage (race picker), ChecklistPage, RSI/Prediction engines.
 * 
 * All reads are public (no auth required).
 * Writes only via adminDb.js.
 */

import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  orderBy,
  where,
} from "firebase/firestore";
import { db as _staticDb } from "../../firebase";

// ─────────────────────────────────────────────────────────────────────────────
// CONTINENTS
// ─────────────────────────────────────────────────────────────────────────────

export async function getContinents(db) {
  const snap = await getDocs(query(collection(db, "continents"), orderBy("order")));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ─────────────────────────────────────────────────────────────────────────────
// COUNTRIES
// ─────────────────────────────────────────────────────────────────────────────

export async function getCountries(db) {
  const snap = await getDocs(collection(db, "countries"));
  return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) =>
    (a.nameEn || "").localeCompare(b.nameEn || "")
  );
}

export async function getCountriesByContinent(db, continentId) {
  const snap = await getDocs(
    query(collection(db, "countries"), where("continentId", "==", continentId))
  );
  return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) =>
    (a.nameEn || "").localeCompare(b.nameEn || "")
  );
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
  return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) =>
    (a.nameShort || "").localeCompare(b.nameShort || "")
  );
}

export async function getRaceEventById(db, eventId) {
  const snap = await getDoc(doc(db, "raceEvents", eventId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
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
 * Get the latest active/announced edition for an event.
 * Useful for default display in race picker.
 */
export async function getLatestEdition(db, eventId) {
  const editions = await getEditions(db, eventId);
  // Already sorted desc by eventStartDate
  return editions.find(e => e.status !== "cancelled") || editions[0] || null;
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
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    id: snap.id,
    ...data,
    ...(data.publishedSnapshot ?? {}),
    revision: data.publicationRevision ?? data.revision ?? 1,
    publicationStage: data.publicationStage ?? data.dataPhase ?? "announced",
    publicationChangedFields: data.publicationChangedFields ?? [],
    publicationCriticalFields: data.publicationCriticalFields ?? [],
    publicationRequiresAcknowledgement: data.publicationRequiresAcknowledgement === true,
    _analysis: data._analysis ?? null,
  };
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

// ─────────────────────────────────────────────────────────────────────────────
// FULL RACE LOAD (used by engines)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Load full race data for use by engines:
 *   raceEngine.js, predictionEngine.js, checklistEngine.js, fuelingEngine.js
 * 
 * Returns: { event, edition, race, checkpoints[] }
 * This replaces the old "edition.distances[distanceKey]" pattern.
 * 
 * @param {Firestore} db
 * @param {string} eventId
 * @param {string} editionId
 * @param {string} raceId
 * @returns {Promise<FullRaceDoc|null>}
 * 
 * @typedef {Object} FullRaceDoc
 * @property {object} event
 * @property {object} edition
 * @property {object} race
 * @property {object[]} checkpoints  - ordered by .order
 */
export async function loadFullRaceDoc(db, eventId, editionId, raceId) {
  const [event, edition, race, checkpoints] = await Promise.all([
    getRaceEventById(db, eventId),
    getEditionById(db, eventId, editionId),
    getRaceById(db, eventId, editionId, raceId),
    getCheckpoints(db, eventId, editionId, raceId),
  ]);

  if (!event || !edition || !race) return null;

  return { event, edition, race, checkpoints };
}

// ─────────────────────────────────────────────────────────────────────────────
// SEARCH / BROWSE (for race picker UI)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get all race events grouped by country, sorted by continent/country.
 * Used by race picker 3-level UI: continent → country → event → edition → race.
 * 
 * @param {Firestore} db
 * @returns {Promise<GroupedRaceEvents>}
 * 
 * @typedef {Object} GroupedRaceEvents
 * @property {object[]} continents
 * @property {object[]} countries
 * @property {object[]} events
 */
export async function getBrowseData(db) {
  const [continents, countries, events] = await Promise.all([
    getContinents(db),
    getCountries(db),
    getRaceEvents(db),
  ]);

  return { continents, countries, events };
}

/**
 * Search race events by name (case-insensitive substring)
 * Simple client-side filter — works fine for current scale (<200 events).
 * 
 * @param {Firestore} db
 * @param {string} searchTerm
 * @returns {Promise<object[]>}
 */
export async function searchRaceEvents(db, searchTerm) {
  if (!searchTerm || searchTerm.length < 2) return [];

  const events = await getRaceEvents(db);
  const term = searchTerm.toLowerCase();

  return events.filter(
    e =>
      e.nameShort?.toLowerCase().includes(term) ||
      e.nameLong?.toLowerCase().includes(term) ||
      e.location?.toLowerCase().includes(term) ||
      e.nameShort?.toLowerCase() === term
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SNAPSHOT BUILDER (for user race link)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build immutable snapshot from race doc.
 * Stored in users/{uid}/races/{docId}._snapshot when user registers for a race.
 * 
 * @param {object} race - Race doc from Firestore
 * @param {object} edition - Edition doc
 * @returns {object}
 */
export function buildRaceSnapshot(race, edition) {
  return {
    name: race.name,
    distanceKm: race.distanceKm,
    elevationGain: race.elevationGain,
    totalCutoffHrs: race.totalCutoffHrs,
    startDate: race.startDate,
    startTime: race.startTime,
    raceCategory: race.raceCategory,
    terrainType: race.terrainType,
    // Store GPX computed if available (more accurate)
    gpxDistanceKm: race.gpxDistanceKm ?? null,
    gpxElevationGain: race.gpxElevationGain ?? null,
    // Edition context
    editionDisplayName: edition.displayName,
    snapshotAt: new Date().toISOString(),
  };
}

/**
 * Check if user's race snapshot is stale compared to current race doc.
 * Returns { stale: bool, fields: string[] } — which fields changed.
 * 
 * @param {object} snapshot - users/{uid}/races/{docId}._snapshot
 * @param {object} currentRace - Current race doc from registry
 * @returns {{ stale: boolean, fields: string[] }}
 */
export function checkSnapshotStaleness(snapshot, currentRace) {
  const CHECK_FIELDS = ["distanceKm", "elevationGain", "totalCutoffHrs", "terrainType"];
  const changedFields = CHECK_FIELDS.filter(
    field => snapshot[field] !== currentRace[field]
  );
  return {
    stale: changedFields.length > 0,
    fields: changedFields,
  };
}

// ── Aliases for RacePage.jsx D3-S2 (no db param, uses static firebase import) ──

export async function getRaceEditions(eventId) {
  return getEditions(_staticDb, eventId);
}

export async function getEditionRaces(eventId, editionId) {
  const races = await getRaces(_staticDb, eventId, editionId);
  return races.map(data => ({
    ...data,
    ...(data.publishedSnapshot ?? {}),
    revision: data.publicationRevision ?? data.revision ?? 1,
    publicationStage: data.publicationStage ?? data.dataPhase ?? "announced",
    publicationChangedFields: data.publicationChangedFields ?? [],
    publicationCriticalFields: data.publicationCriticalFields ?? [],
    publicationRequiresAcknowledgement: data.publicationRequiresAcknowledgement === true,
    _analysis: data._analysis ?? null,
  }));
}

export async function getRaceEventsPublic() {
  return getRaceEvents(_staticDb);
}

export async function getRegistryRace(eventId, editionId, raceId) {
  return getRaceById(_staticDb, eventId, editionId, raceId);
}

// ─────────────────────────────────────────────────────────────────────────────
// GEAR ITEM ENRICHMENT (for ChecklistPage / engine consumption)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * loadEnrichedGearItems — enrich raw gear refs from a race doc with full
 * gearItems catalog data in a single Firestore read.
 *
 * Race doc stores gear as refs only:
 *   mandatoryGear[]  = [{ itemId, penaltyType, condition?, officialNote?, officialNoteVi? }]
 *   recommendedGear[] = [itemId | { itemId, officialNote?, officialNoteVi? }]
 *
 * checklistEngine.normalizeRegistryGearItems() expects enriched objects:
 *   { itemId, penaltyType, condition, officialNote, officialNoteVi,
 *     nameEn, nameVi, category, checklistPriority,
 *     description, descriptionVi, weightG, usageContext[] }
 *
 * Merge order: catalog fields ← race-ref overrides
 *   (penaltyType, condition, officialNote, officialNoteVi come from race ref,
 *    not from the catalog — they are race-specific, not item-global)
 *
 * @param {Array} mandatoryRefs   — race.mandatoryGear[]  [{itemId, penaltyType}]
 * @param {Array} recommendedRefs — race.recommendedGear[] [itemId | {itemId}]
 * @returns {Promise<{ mandatory: object[], recommended: object[] }>}
 *   Each item is the merged object ready for normalizeRegistryGearItems().
 *   Items whose itemId is not found in catalog are silently dropped.
 */
export async function loadEnrichedGearItems(mandatoryRefs = [], recommendedRefs = []) {
  if (mandatoryRefs.length === 0 && recommendedRefs.length === 0) {
    return { mandatory: [], recommended: [] };
  }

  // Load full catalog once
  const snap = await getDocs(collection(_staticDb, "gearItems"));
  const catalog = {};
  snap.docs.forEach(d => { catalog[d.id] = { itemId: d.id, ...d.data() }; });

  // Mandatory: [{itemId, penaltyType, condition?, officialNote?, officialNoteVi?}] → enriched
  // Merge order: catalog base ← ref overrides (penaltyType, condition, officialNote, officialNoteVi)
  // This ensures race-specific fields (condition, officialNote) survive enrichment.
  const mandatory = mandatoryRefs
    .map(ref => {
      const itemId = typeof ref === "string" ? ref : ref?.itemId;
      if (!itemId || !catalog[itemId]) return null;
      return {
        ...catalog[itemId],
        penaltyType:    ref?.penaltyType    ?? null,
        condition:      ref?.condition      ?? null,
        officialNote:   ref?.officialNote   ?? null,
        officialNoteVi: ref?.officialNoteVi ?? null,
      };
    })
    .filter(Boolean);

  // Recommended: [itemId | {itemId, officialNote?, officialNoteVi?}] → enriched
  const recommended = recommendedRefs
    .map(ref => {
      const itemId = typeof ref === "string" ? ref : ref?.itemId;
      if (!itemId || !catalog[itemId]) return null;
      return {
        ...catalog[itemId],
        penaltyType:    null,
        condition:      ref?.condition      ?? null,
        officialNote:   ref?.officialNote   ?? null,
        officialNoteVi: ref?.officialNoteVi ?? null,
      };
    })
    .filter(Boolean);

  return { mandatory, recommended };
}
