import { doc, setDoc } from "firebase/firestore";
import { db } from "../../firebase";
import { buildRaceDayCheckin, buildRaceDayCheckinCorrection } from "../engines/raceDayExecutionEngine";
import { listLocalRaceDayCheckinCorrections, listLocalRaceDayCheckins, saveLocalRaceDayCheckin, saveLocalRaceDayCheckinCorrection } from "./raceBundleDb";

export async function recordRaceDayCheckin(bundle, cpLabel, checkedAt = new Date()) {
  const checkin = buildRaceDayCheckin({ bundle, cpLabel, checkedAt });
  await saveLocalRaceDayCheckin(checkin);
  return checkin;
}

export async function syncRaceDayCheckins(uid, raceId) {
  if (typeof navigator !== "undefined" && !navigator.onLine) return { synced: 0, pending: true };
  const rows = await listLocalRaceDayCheckins(uid, raceId);
  let synced = 0;
  for (const row of rows.filter(item => item.syncStatus !== "synced")) {
    const payload = { ...row };
    delete payload.syncStatus;
    await setDoc(doc(db, `users/${uid}/races/${raceId}/raceDayCheckins/${row.id.replace(/[^a-zA-Z0-9_-]/g, "_")}`), payload);
    await saveLocalRaceDayCheckin({ ...row, syncStatus: "synced" });
    synced++;
  }
  const corrections = await listLocalRaceDayCheckinCorrections(uid, raceId);
  for (const row of corrections.filter(item => item.syncStatus !== "synced")) {
    const payload = { ...row };
    delete payload.syncStatus;
    await setDoc(doc(db, `users/${uid}/races/${raceId}/raceDayCheckinCorrections/${row.id.replace(/[^a-zA-Z0-9_-]/g, "_")}`), payload);
    await saveLocalRaceDayCheckinCorrection({ ...row, syncStatus:"synced" });
    synced++;
  }
  return { synced, pending: false };
}

export async function correctRaceDayCheckin(bundle, originalCheckin, correctedAt = new Date()) {
  const correction = buildRaceDayCheckinCorrection({ bundle, originalCheckin, correctedAt });
  await saveLocalRaceDayCheckinCorrection(correction);
  return correction;
}
