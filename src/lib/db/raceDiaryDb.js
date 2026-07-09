import { collection, doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "../../firebase";

const diaryRef = (uid, raceId) => doc(db, `users/${uid}/raceDiaries/${raceId}`);

export async function getRaceDiary(uid, raceId) {
  const snap = await getDoc(diaryRef(uid, raceId));
  return snap.exists() ? { id:snap.id, ...snap.data() } : null;
}

export async function saveRaceDiaryRevision(uid, raceId, diary) {
  const currentRef = diaryRef(uid, raceId);
  const current = await getDoc(currentRef);
  const revision = Number(current.data()?.revision ?? 0) + 1;
  const revisionRef = doc(collection(currentRef, "revisions"));
  const payload = {
    version:"race_diary_v1",
    raceId,
    title:String(diary.title ?? "").trim().slice(0, 160),
    text:String(diary.text ?? "").trim().slice(0, 12000),
    visibility:"private",
    revision,
    evidence:diary.evidence ?? {},
    updatedAt:serverTimestamp(),
  };
  const batch = writeBatch(db);
  batch.set(currentRef, { ...payload, createdAt:current.exists() ? current.data().createdAt : serverTimestamp() });
  batch.set(revisionRef, { ...payload, immutable:true, createdAt:serverTimestamp() });
  await batch.commit();
  return { ...payload, revision, revisionId:revisionRef.id };
}

export async function recordRaceDiaryShare(uid, raceId, method) {
  const eventRef = doc(collection(diaryRef(uid, raceId), "shareEvents"));
  const batch = writeBatch(db);
  batch.set(eventRef, {
    version:"race_diary_share_v1",
    raceId,
    method,
    consent:"explicit_user_action",
    immutable:true,
    createdAt:serverTimestamp(),
  });
  await batch.commit();
  return eventRef.id;
}
