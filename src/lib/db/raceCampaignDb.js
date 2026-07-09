import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { db } from "../../firebase";

const campaignRef = (uid, campaignId) => doc(db, `users/${uid}/races/${campaignId}`);
const assessmentCol = (uid, campaignId) =>
  collection(db, `users/${uid}/races/${campaignId}/assessments`);

function stripUndefined(value) {
  if (Array.isArray(value)) return value.map(stripUndefined);
  if (!value || typeof value !== "object" || value instanceof Date || value?.toDate || value?._methodName || value?.constructor?.name?.includes("FieldValue")) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .map(([key, item]) => [key, stripUndefined(item)])
  );
}

/**
 * Append one immutable readiness assessment and atomically move the campaign's
 * active pointer. Root projections keep legacy Home/Coach reads working during
 * the D5.4 dual-read migration.
 */
export async function appendReadinessAssessment(uid, campaignId, artifact) {
  const assessmentRef = doc(assessmentCol(uid, campaignId));
  const rootRef = campaignRef(uid, campaignId);
  const batch = writeBatch(db);
  const computedAt = serverTimestamp();

  batch.set(assessmentRef, stripUndefined({
    ...artifact,
    immutable: true,
    computedAt,
    createdAt: computedAt,
  }));
  batch.update(rootRef, {
    commitment: artifact.campaign.commitment,
    lifecycle: artifact.campaign.lifecycle,
    activeAssessmentId: assessmentRef.id,
    activeRaceAnalysisRevision: artifact.raceAnalysis.revision ?? null,
    pendingRaceUpdate: artifact.changeAwareness?.requiresAcknowledgement ? {
      fromRevision: artifact.changeAwareness.previousRevision,
      toRevision: artifact.changeAwareness.currentRevision,
      changedFields: artifact.changeAwareness.changedFields,
      criticalFields: artifact.changeAwareness.criticalFields,
      assessmentId: assessmentRef.id,
      detectedAt: computedAt,
    } : null,
    intelligenceSummary: {
      rsi: artifact.raceAnalysis.score,
      rsiConfidence: artifact.raceAnalysis.confidence,
      finishProbability: artifact.readiness.outputs.finishProbabilityScore,
      estimatedFinishHrs: artifact.readiness.outputs.estimatedFinishHrs ?? null,
      assessmentId: assessmentRef.id,
      computedAt,
    },
    // Compatibility projections. These are read models, not canonical artifacts.
    _rsi: {
      ...artifact.raceAnalysis.outputs,
      analysisVersion: artifact.raceAnalysis.analysisVersion,
      confidence: artifact.raceAnalysis.confidence,
      status: artifact.raceAnalysis.status,
      estimatedRange: artifact.raceAnalysis.estimatedRange,
      computedAt,
    },
    _prediction: {
      ...artifact.readiness.outputs,
      assessmentVersion: artifact.readiness.assessmentVersion,
      assessmentId: assessmentRef.id,
      computedAt,
    },
    "_staleFlags.rsi": false,
    "_staleFlags.prediction": false,
    updatedAt: computedAt,
  });

  await batch.commit();
  return assessmentRef.id;
}

export async function getLatestReadinessAssessment(uid, campaignId) {
  const snap = await getDocs(query(assessmentCol(uid, campaignId), orderBy("createdAt", "desc"), limit(1)));
  if (snap.empty) return null;
  const item = snap.docs[0];
  return { id: item.id, ...item.data() };
}

export async function getActiveReadinessAssessment(uid, campaignId) {
  const root = await getDoc(campaignRef(uid, campaignId));
  if (!root.exists()) return null;
  const assessmentId = root.data().activeAssessmentId;
  if (!assessmentId) return getLatestReadinessAssessment(uid, campaignId);
  const assessment = await getDoc(doc(assessmentCol(uid, campaignId), assessmentId));
  return assessment.exists() ? { id: assessment.id, ...assessment.data() } : null;
}

export async function acknowledgeRaceUpdate(uid, campaignId) {
  const rootRef = campaignRef(uid, campaignId);
  const batch = writeBatch(db);
  batch.update(rootRef, {
    pendingRaceUpdate: null,
    raceUpdateAcknowledgedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}
