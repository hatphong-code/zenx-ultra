function statusOf(race = {}) {
  if (race.outcome?.status) return race.outcome.status;
  if (race.status === "completed") return "finished";
  return ["dnf", "dns"].includes(race.status) ? race.status : null;
}

function buildOutcomeLearningBaseline(profile = {}, races = [], now = new Date()) {
  const experience = profile.experience || {};
  const existing = experience.outcomeLearningBaseline || null;
  if (existing?.version === "outcome_learning_baseline_v1" && existing?.status === "ready") {
    return { action: "skip", baseline: existing, reason: "already_ready" };
  }
  const legacyDeclared = existing && !existing.version ? existing : null;
  const declared = {
    completedTrailRaces: Number(legacyDeclared?.completedTrailRaces ?? experience.completedTrailRaces ?? experience.ultraCount ?? 0) || 0,
    ultraCount: Number(legacyDeclared?.ultraCount ?? experience.ultraCount ?? 0) || 0,
    longestCompletedKm: Number(legacyDeclared?.longestCompletedKm ?? experience.longestCompletedKm ?? experience.longestRaceKm ?? 0) || 0,
  };
  const existingOutcomes = races.filter(race => statusOf(race));
  const existingFinished = existingOutcomes.filter(race => statusOf(race) === "finished");
  const baseline = {
    version: "outcome_learning_baseline_v1",
    status: "ready",
    strategy: "preserve_declared_exclude_prebaseline_outcomes",
    declared,
    excludedOutcomeRaceIds: existingOutcomes.map(race => race.id).filter(Boolean).sort(),
    capturedAt: now.toISOString(),
  };
  const warnings = [];
  if (existingFinished.length > declared.completedTrailRaces) warnings.push("finished_outcomes_exceed_declared_count");
  if (legacyDeclared) warnings.push("recovered_legacy_lazy_baseline");
  return { action: "migrate", baseline, warnings };
}

function emptyAggregate() {
  return {
    version: "outcome_experience_aggregate_v1",
    finishedTrailRaces: 0, finishedUltraRaces: 0, completedTrailRaces: 0,
    dnfCount: 0, dnsCount: 0, startedRaceCount: 0, scheduledRaceCount: 0,
    finishRate: null, longestCompletedKm: 0, totalCompletedKm: 0,
  };
}

async function migrateOutcomeLearningBaselines(db, FieldValue, { dryRun = true, now = new Date(), onProgress = () => {} } = {}) {
  const report = { dryRun, users: 0, migrated: 0, skipped: 0, warnings: [], errors: [] };
  const usersSnap = await db.collection("users").get();
  for (const userDoc of usersSnap.docs) {
    report.users++;
    try {
      const profileRef = db.doc(`users/${userDoc.id}/ultraProfile/data`);
      const [profileSnap, racesSnap] = await Promise.all([profileRef.get(), db.collection(`users/${userDoc.id}/races`).get()]);
      const profile = profileSnap.exists ? profileSnap.data() : {};
      const races = racesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const result = buildOutcomeLearningBaseline(profile, races, now);
      if (result.action === "skip") {
        report.skipped++;
        onProgress(`skip ${userDoc.id}: ${result.reason}`);
        continue;
      }
      if (result.warnings.length) report.warnings.push({ uid: userDoc.id, warnings: result.warnings });
      if (!dryRun) {
        const declared = result.baseline.declared;
        const patch = {
          "experience.outcomeLearningBaseline": result.baseline,
          "experience.outcomeLearningActivation": "active",
          "experience.effectiveLearningAggregate": emptyAggregate(),
          "experience.completedTrailRaces": declared.completedTrailRaces,
          "experience.ultraCount": declared.ultraCount,
          "experience.longestCompletedKm": declared.longestCompletedKm,
          "migration.outcomeLearningBaselineVersion": result.baseline.version,
          "migration.outcomeLearningBaselineMigratedAt": FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (profileSnap.exists) await profileRef.update(patch);
        else await profileRef.set({
          experience: {
            outcomeLearningBaseline: result.baseline,
            outcomeLearningActivation: "active",
            effectiveLearningAggregate: emptyAggregate(),
            completedTrailRaces: declared.completedTrailRaces,
            ultraCount: declared.ultraCount,
            longestCompletedKm: declared.longestCompletedKm,
          },
          migration: { outcomeLearningBaselineVersion: result.baseline.version, outcomeLearningBaselineMigratedAt: FieldValue.serverTimestamp() },
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      report.migrated++;
      onProgress(`${dryRun ? "would migrate" : "migrated"} ${userDoc.id}`);
    } catch (error) {
      report.errors.push({ uid: userDoc.id, message: error.message });
    }
  }
  return report;
}

module.exports = { buildOutcomeLearningBaseline, migrateOutcomeLearningBaselines, statusOf };
