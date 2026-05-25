// adminDb.js
// Firestore operations for ZenX Admin layer
// Covers: raceEvents, editions, gearItemRegistry (stub), users

import {
  collection, doc,
  getDocs, getDoc, setDoc, updateDoc, deleteDoc,
  query, orderBy, where,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase"; // adjust if needed

// ─── REGIONS ────────────────────────────────────────────────────────────────

export async function getRegions() {
  const snap = await getDocs(query(collection(db, "regions"), orderBy("order")));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function saveRegion(regionId, data) {
  await setDoc(doc(db, "regions", regionId), data, { merge: true });
}

// ─── RACE EVENTS ─────────────────────────────────────────────────────────────

export async function getRaceEvents() {
  const snap = await getDocs(query(collection(db, "raceEvents"), orderBy("nameShort")));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getRaceEvent(raceId) {
  const snap = await getDoc(doc(db, "raceEvents", raceId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

export async function saveRaceEvent(raceId, data) {
  await setDoc(doc(db, "raceEvents", raceId), {
    ...data,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function deleteRaceEvent(raceId) {
  // Also delete all editions
  const editions = await getEditions(raceId);
  for (const ed of editions) {
    await deleteEdition(raceId, ed.id);
  }
  await deleteDoc(doc(db, "raceEvents", raceId));
}

// ─── EDITIONS ────────────────────────────────────────────────────────────────

export async function getEditions(raceId) {
  const snap = await getDocs(
    query(collection(db, "raceEvents", raceId, "editions"), orderBy("currentRaceDate", "desc"))
  );
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getEdition(raceId, editionId) {
  const snap = await getDoc(doc(db, "raceEvents", raceId, "editions", editionId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

export async function saveEdition(raceId, editionId, data) {
  await setDoc(
    doc(db, "raceEvents", raceId, "editions", editionId),
    { ...data, updatedAt: serverTimestamp() },
    { merge: true }
  );
}

export async function deleteEdition(raceId, editionId) {
  await deleteDoc(doc(db, "raceEvents", raceId, "editions", editionId));
}

// ─── USERS ───────────────────────────────────────────────────────────────────

export async function getUsers() {
  const snap = await getDocs(collection(db, "users"));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function setUserRole(uid, role) {
  await updateDoc(doc(db, "users", uid), { role });
}

// ─── UTILS ───────────────────────────────────────────────────────────────────

// Increment raceBookVersion on an edition-distance when gear rules change
export async function bumpRaceBookVersion(raceId, editionId, distanceKey) {
  const ref = doc(db, "raceEvents", raceId, "editions", editionId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const data = snap.data();
  const current = data.distances?.[distanceKey]?.raceBookVersion || "v1";
  const next = "v" + (parseInt(current.replace("v", ""), 10) + 1);
  await updateDoc(ref, {
    [`distances.${distanceKey}.raceBookVersion`]: next,
    [`distances.${distanceKey}.raceBookUpdatedAt`]: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return next;
}
