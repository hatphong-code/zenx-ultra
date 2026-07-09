const { buildPredictionCalibrationSamples, derivePredictionCalibrationProfile } = require("./predictionCalibrationRuntime");
const { persistPostRaceLearning } = require("./postRaceLearningRuntime");

function canonicalOutcomeStatus(race = {}) {
  if (["finished", "dnf", "dns"].includes(race.outcome?.status)) return race.outcome.status;
  if (race.status === "completed") return "finished";
  return ["dnf", "dns"].includes(race.status) ? race.status : null;
}

function inspectCalibrationBackfill(races = []) {
  const outcomeRaces = races.filter(race => canonicalOutcomeStatus(race));
  const samples = buildPredictionCalibrationSamples(races);
  const sampledRaceIds = new Set(samples.map(sample => sample.raceId));
  const missingLearningRaceIds = outcomeRaces.map(race => race.id).filter(id => !sampledRaceIds.has(id));
  return {
    outcomeRaceCount: outcomeRaces.length,
    sampleCount: samples.length,
    missingLearningRaceIds,
    profile: derivePredictionCalibrationProfile(samples),
  };
}

async function backfillPredictionCalibrations(db, FieldValue, { dryRun = true, onProgress = () => {} } = {}) {
  const report = {
    version: "prediction_calibration_backfill_v1",
    dryRun,
    users: 0,
    eligibleUsers: 0,
    skipped: 0,
    learningBackfilled: 0,
    profilesWritten: 0,
    activeProfiles: 0,
    collectingProfiles: 0,
    details: [],
    errors: [],
  };
  const usersSnap = await db.collection("users").get();
  for (const userDoc of usersSnap.docs) {
    const uid = userDoc.id;
    report.users++;
    try {
      let racesSnap = await db.collection(`users/${uid}/races`).get();
      let races = racesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      let inspection = inspectCalibrationBackfill(races);
      if (!inspection.outcomeRaceCount) {
        report.skipped++;
        continue;
      }
      report.eligibleUsers++;
      const detail = {
        uid,
        outcomeRaceCount: inspection.outcomeRaceCount,
        existingSampleCount: inspection.sampleCount,
        missingLearningRaceIds: inspection.missingLearningRaceIds,
      };
      if (!dryRun) {
        for (const raceId of inspection.missingLearningRaceIds) {
          await persistPostRaceLearning({
            db,
            uid,
            raceId,
            artifactId: `prediction_calibration_backfill_v1_${String(raceId).replace(/[^a-zA-Z0-9_-]/g, "_")}`,
            FieldValue,
          });
          report.learningBackfilled++;
        }
        racesSnap = await db.collection(`users/${uid}/races`).get();
        races = racesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        inspection = inspectCalibrationBackfill(races);
        await db.doc(`users/${uid}/predictionCalibration/current`).set({
          ...inspection.profile,
          sampleRaceIds: buildPredictionCalibrationSamples(races).map(sample => sample.raceId).filter(Boolean),
          backfillVersion: report.version,
          updatedAt: FieldValue.serverTimestamp(),
        });
        report.profilesWritten++;
      }
      if (inspection.profile.status === "active") report.activeProfiles++;
      else report.collectingProfiles++;
      detail.resultingSampleCount = dryRun
        ? inspection.sampleCount + inspection.missingLearningRaceIds.length
        : inspection.sampleCount;
      detail.projectedStatus = detail.resultingSampleCount >= inspection.profile.minimumSamples ? "active_or_metric_dependent" : "collecting";
      report.details.push(detail);
      onProgress(`${dryRun ? "inspect" : "backfilled"} ${uid}: ${detail.resultingSampleCount} samples`);
    } catch (error) {
      report.errors.push({ uid, message: error.message });
    }
  }
  return report;
}

module.exports = { backfillPredictionCalibrations, canonicalOutcomeStatus, inspectCalibrationBackfill };
