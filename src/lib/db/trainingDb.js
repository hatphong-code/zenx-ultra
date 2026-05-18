// ZenX Ultra — Training DB (sessions + weekly signals)
import {
  collection, doc, addDoc, setDoc, getDocs,
  query, orderBy, limit, serverTimestamp,
} from "firebase/firestore";
import { db } from "../../firebase";
import { computeWeeklyFeatures } from "../engines/signalEngine";

const sessCol = (uid) => collection(db, `users/${uid}/trainingSessions`);
const weekCol = (uid) => collection(db, `users/${uid}/weeklySignals`);
const weekRef = (uid, weekId) => doc(db, `users/${uid}/weeklySignals/${weekId}`);

export async function addTrainingSession(uid, data) {
  const ref = await addDoc(sessCol(uid), {
    ...data,
    source: data.source ?? "manual",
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

export async function saveWeeklySignal(uid, weekId, signalData) {
  const features = computeWeeklyFeatures(signalData);
  await setDoc(weekRef(uid, weekId), {
    weekId, ...signalData,
    _features: features,
    computedAt: serverTimestamp(),
  }, { merge: true });
  return features;
}

export async function getRecentWeeklySignals(uid, count = 8) {
  const q    = query(weekCol(uid), orderBy("weekId", "desc"), limit(count));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}
