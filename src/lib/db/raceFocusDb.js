import { doc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../../firebase";

export async function getRaceFocus(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? (snap.data().planningContext?.raceFocus ?? null) : null;
}

export async function setRaceFocus(uid, campaignId) {
  await updateDoc(doc(db, "users", uid), {
    "planningContext.raceFocus": {
      campaignId,
      confirmedBy: "user",
      confirmedAt: serverTimestamp(),
    },
    updatedAt: serverTimestamp(),
  });
  return campaignId;
}

export async function clearRaceFocus(uid) {
  await updateDoc(doc(db, "users", uid), {
    "planningContext.raceFocus": null,
    updatedAt: serverTimestamp(),
  });
}

