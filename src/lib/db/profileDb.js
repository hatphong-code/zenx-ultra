// ZenX Ultra — Athlete Profile DB
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../firebase";
import { computeAthleteFeatures } from "../engines/athleteEngine";
import { markOnboardingComplete }  from "./userDb";

const profileRef = (uid) => doc(db, `users/${uid}/ultraProfile/data`);
const predictionCalibrationRef = (uid) => doc(db, `users/${uid}/predictionCalibration/current`);

export async function getAthleteProfile(uid) {
  const snap = await getDoc(profileRef(uid));
  return snap.exists() ? snap.data() : null;
}

export async function getPredictionCalibration(uid) {
  const snap = await getDoc(predictionCalibrationRef(uid));
  return snap.exists() ? snap.data() : null;
}

export async function saveAthleteProfile(uid, profileData) {
  const features = computeAthleteFeatures(profileData);
  await setDoc(profileRef(uid), {
    ...profileData,
    _features: features,
    updatedAt: serverTimestamp(),
  }, { merge: true });
  await markOnboardingComplete(uid);
  return features;
}
