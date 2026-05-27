// ZenX Ultra — Gear DB (Shoes + Trail Poles)
import {
  collection, doc, addDoc, getDocs, updateDoc,
  query, orderBy, serverTimestamp,
} from "firebase/firestore";
import { db } from "../../firebase";
import { computeShoeFeatures, computePoleFeatures } from "../engines/gearEngine";

const shoesCol = (uid) => collection(db, `users/${uid}/shoes`);
const polesCol = (uid) => collection(db, `users/${uid}/poles`);
const shoeRef  = (uid, id) => doc(db, `users/${uid}/shoes/${id}`);
const poleRef  = (uid, id) => doc(db, `users/${uid}/poles/${id}`);

// ── Shoes ─────────────────────────────────────────────────────────────────────
export async function addShoe(uid, shoeData, athleteProfile = null) {
  const features = computeShoeFeatures(shoeData, athleteProfile);
  const ref = await addDoc(shoesCol(uid), {
    ...shoeData, _features: features,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getShoes(uid) {
  const q    = query(shoesCol(uid), orderBy("createdAt", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function logShoeKm(uid, shoeId, addKm, addVert, currentShoe, athleteProfile) {
  const newKm   = (currentShoe.lifecycle?.totalKm        ?? 0) + addKm;
  const newVert = (currentShoe.lifecycle?.totalVerticalM ?? 0) + addVert;
  const updated = { ...currentShoe, lifecycle: { ...currentShoe.lifecycle, totalKm: newKm, totalVerticalM: newVert } };
  const features = computeShoeFeatures(updated, athleteProfile);
  await updateDoc(shoeRef(uid, shoeId), {
    "lifecycle.totalKm": newKm,
    "lifecycle.totalVerticalM": newVert,
    "_features": features,
    updatedAt: serverTimestamp(),
  });
  return features;
}

// ── Trail Poles ───────────────────────────────────────────────────────────────
export async function addPole(uid, poleData, athleteProfile = null) {
  const features = computePoleFeatures(poleData, athleteProfile);
  const ref = await addDoc(polesCol(uid), {
    ...poleData, _features: features,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getPoles(uid) {
  const q    = query(polesCol(uid), orderBy("createdAt", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function logPoleKm(uid, poleId, addKm, addVert, currentPole, athleteProfile) {
  const newKm   = (currentPole.lifecycle?.totalKm        ?? 0) + addKm;
  const newVert = (currentPole.lifecycle?.totalVerticalM ?? 0) + addVert;
  const updated = { ...currentPole, lifecycle: { ...currentPole.lifecycle, totalKm: newKm, totalVerticalM: newVert } };
  const features = computePoleFeatures(updated, athleteProfile);
  await updateDoc(poleRef(uid, poleId), {
    "lifecycle.totalKm": newKm,
    "lifecycle.totalVerticalM": newVert,
    "_features": features,
    updatedAt: serverTimestamp(),
  });
  return features;
}
