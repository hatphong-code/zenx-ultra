// ZenX Ultra — Environment DB v1.0
// Firestore: users/{uid}/environmentSnapshots/{raceId}
import {
  doc, getDoc, setDoc, serverTimestamp,
} from "firebase/firestore";
import { db } from "../../firebase";

const envRef = (uid, raceId) =>
  doc(db, `users/${uid}/environmentSnapshots/${raceId}`);

/**
 * saveEnvironmentSnapshot(uid, raceId, weatherData, envFeatures)
 * Upsert — always overwrites with latest fetch
 */
export async function saveEnvironmentSnapshot(uid, raceId, weatherData, envFeatures) {
  await setDoc(envRef(uid, raceId), {
    raceId,
    weatherData,
    envFeatures,
    engineVersion: "1.0",
    savedAt: serverTimestamp(),
  });
}

/**
 * getEnvironmentSnapshot(uid, raceId)
 * Returns null if not found
 */
export async function getEnvironmentSnapshot(uid, raceId) {
  const snap = await getDoc(envRef(uid, raceId));
  return snap.exists() ? snap.data() : null;
}
