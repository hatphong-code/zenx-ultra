const DB_NAME = "zenx-ultra-offline";
const DB_VERSION = 3;
const BUNDLE_STORE = "raceBundles";
const CHECKIN_STORE = "raceCheckins";
const CORRECTION_STORE = "raceCheckinCorrections";

function openDb() {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("offline_storage_unavailable"));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(BUNDLE_STORE)) db.createObjectStore(BUNDLE_STORE, { keyPath: "key" });
      if (!db.objectStoreNames.contains(CHECKIN_STORE)) db.createObjectStore(CHECKIN_STORE, { keyPath: "id" });
      if (!db.objectStoreNames.contains(CORRECTION_STORE)) db.createObjectStore(CORRECTION_STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact(storeName, mode, operation) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const request = operation(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export function saveOfflineRaceBundle(bundle) {
  return transact(BUNDLE_STORE, "readwrite", store => store.put(bundle));
}

export function deleteOfflineRaceBundle(uid, raceId) {
  return transact(BUNDLE_STORE, "readwrite", store => store.delete(`${uid}:${raceId}`));
}

export function getOfflineRaceBundle(uid, raceId) {
  return transact(BUNDLE_STORE, "readonly", store => store.get(`${uid}:${raceId}`));
}

export async function listOfflineRaceBundles(uid) {
  const rows = await transact(BUNDLE_STORE, "readonly", store => store.getAll());
  return (rows ?? []).filter(row => row.uid === uid).sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
}

export function saveLocalRaceDayCheckin(checkin) {
  return transact(CHECKIN_STORE, "readwrite", store => store.put(checkin));
}

export async function listLocalRaceDayCheckins(uid, raceId) {
  const rows = await transact(CHECKIN_STORE, "readonly", store => store.getAll());
  return (rows ?? []).filter(row => row.uid === uid && row.raceId === raceId).sort((a, b) => String(a.checkedAt).localeCompare(String(b.checkedAt)));
}

export function saveLocalRaceDayCheckinCorrection(correction) {
  return transact(CORRECTION_STORE, "readwrite", store => store.put(correction));
}

export async function listLocalRaceDayCheckinCorrections(uid, raceId) {
  const rows = await transact(CORRECTION_STORE, "readonly", store => store.getAll());
  return (rows ?? []).filter(row => row.uid === uid && row.raceId === raceId).sort((a, b) => String(a.correctedAt).localeCompare(String(b.correctedAt)));
}
