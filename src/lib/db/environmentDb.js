// ZenX Ultra — Environment DB v1.0
import { db } from "../../firebase";
import {
  doc, getDoc, setDoc, serverTimestamp,
} from "firebase/firestore";

// Collection path: users/{uid}/environmentSnapshots/{raceId}
function snapRef(uid, raceId) {
  return doc(db, "users", uid, "environmentSnapshots", raceId);
}

// Save or overwrite environment snapshot for a race
export async function saveEnvironmentSnapshot(uid, raceId, payload) {
  // payload: { weatherData, envFeatures, city }
  await setDoc(snapRef(uid, raceId), {
    ...payload,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

// Get environment snapshot for a race (returns null if not found)
export async function getEnvironmentSnapshot(uid, raceId) {
  const snap = await getDoc(snapRef(uid, raceId));
  return snap.exists() ? snap.data() : null;
}
