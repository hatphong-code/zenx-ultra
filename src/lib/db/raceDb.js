// ZenX Ultra — Race + Prediction DB
import {
  collection, addDoc, getDocs,
  query, orderBy, serverTimestamp,
} from "firebase/firestore";
import { db } from "../../firebase";
import { computeRSI }        from "../engines/raceEngine";
import { computePrediction } from "../engines/predictionEngine";

const raceCol = (uid) => collection(db, `users/${uid}/races`);
const predCol = (uid) => collection(db, `users/${uid}/predictions`);

export async function addRace(uid, raceData) {
  const rsi = computeRSI(raceData.structure ?? {}, raceData.environment ?? {});
  const ref = await addDoc(raceCol(uid), {
    ...raceData,
    _rsi: { ...rsi, rsiVersion: "1.0", computedAt: serverTimestamp() },
    status: raceData.status ?? "target",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { id: ref.id, rsi };
}

export async function getRaces(uid) {
  const q    = query(raceCol(uid), orderBy("raceDate", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function savePrediction(uid, linkedRaceId, athleteFeatures, weeklyFeatures, rsi, envFeatures = {}) {
  const outputs = computePrediction(athleteFeatures, weeklyFeatures, rsi, envFeatures);
  const ref = await addDoc(predCol(uid), {
    triggeredBy: "manual",
    linkedRaceId,
    inputs: { athleteFeatures, weeklyFeatures, rsi, envFeatures },
    outputs,
    predictionVersion: "1.0",
    modelType: "rule_based",
    confidenceScore: outputs.confidenceScore,
    predictionDate: serverTimestamp(),
    createdAt: serverTimestamp(),
  });
  return { id: ref.id, outputs };
}
