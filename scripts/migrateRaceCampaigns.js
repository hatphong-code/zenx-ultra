import { collection, doc, getDoc, getDocs, serverTimestamp, updateDoc } from "firebase/firestore";
import { buildRaceCampaignBackfillPatch } from "../src/lib/domain/raceMigration";

/** D5.4 additive migration. It does not fabricate immutable assessments. */
export async function migrateRaceCampaigns(db, { dryRun = true, onProgress = () => {}, now = new Date() } = {}) {
  const result = { users: 0, races: 0, updated: 0, skipped: 0, errors: [] };
  const users = await getDocs(collection(db, "users"));

  for (const user of users.docs) {
    result.users += 1;
    const profileSnap = await getDoc(doc(db, "users", user.id, "ultraProfile", "data"));
    const profile = profileSnap.exists() ? profileSnap.data() : {};
    const races = await getDocs(collection(db, "users", user.id, "races"));

    for (const raceDoc of races.docs) {
      result.races += 1;
      const race = raceDoc.data();
      if (race.migration?.campaignSchemaVersion === "1.0") {
        result.skipped += 1;
        continue;
      }
      try {
        const patch = buildRaceCampaignBackfillPatch(race, profile, now);
        if (!dryRun) {
          await updateDoc(raceDoc.ref, {
            ...patch,
            migration: { ...patch.migration, migratedAt: serverTimestamp() },
          });
        }
        result.updated += 1;
        onProgress(`${dryRun ? "would update" : "updated"} ${user.id}/${raceDoc.id}`);
      } catch (error) {
        result.errors.push(`${user.id}/${raceDoc.id}: ${error.message}`);
      }
    }
  }
  return result;
}
