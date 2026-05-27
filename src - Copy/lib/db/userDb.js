// ZenX Ultra — User DB
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../firebase";

const userRef = (uid) => doc(db, `users/${uid}`);

export async function ensureUserDoc(uid, email, displayName, photoURL) {
  const ref  = userRef(uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      uid, email, displayName, photoURL,
      products: { ultra: true, trade: false },
      preferences: { language: "vi", timezone: "Asia/Ho_Chi_Minh", unitSystem: "metric", theme: "dark" },
      onboardingCompleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    });
  } else {
    await updateDoc(ref, { lastActiveAt: serverTimestamp() });
  }
}

export async function markOnboardingComplete(uid) {
  await updateDoc(userRef(uid), { onboardingCompleted: true, updatedAt: serverTimestamp() });
}
