import { auth } from "../../firebase";

const CF_BASE = import.meta.env.VITE_CF_BASE ?? "https://asia-southeast1-zenx-ultra.cloudfunctions.net";
const ENDPOINTS = {
  outcomeBaseline: "migrateOutcomeLearningBaselinesAdmin",
  predictionCalibration: "backfillPredictionCalibrationsAdmin",
};

export async function runAdminLearningMigration(kind, { apply = false } = {}) {
  const endpoint = ENDPOINTS[kind];
  if (!endpoint) throw new Error("Unknown learning migration");
  const user = auth.currentUser;
  if (!user) throw new Error("Admin authentication required");
  const token = await user.getIdToken();
  const response = await fetch(`${CF_BASE}/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ apply }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok && response.status !== 207) {
    throw new Error(payload.error || `Migration failed (${response.status})`);
  }
  return payload;
}
