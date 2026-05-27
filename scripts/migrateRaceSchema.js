/**
 * ZenX Ultra — Migration Script: D3-F0a → D3-S1 Schema
 * Version: v1.0 (D3-S1)
 * 
 * Breaking change migration:
 *   users/{uid}/races/{docId}.distanceKey → .raceId + .eventId + .editionId
 * 
 * Strategy: DUAL-SUPPORT during transition
 *   - Add new fields (eventId, editionId, raceId) from distanceKey mapping
 *   - Keep distanceKey as deprecated field (don't delete immediately)
 *   - After D3-S3 deploy + testing → run cleanup to remove distanceKey
 * 
 * Run from AdminPage (AdminUsersTab > Migration section).
 * 
 * IMPORTANT: This is a best-effort migration.
 * Races that can't be mapped will be flagged with _migrationStatus: "needs_review"
 */

import {
  collection,
  getDocs,
  doc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";

// ─────────────────────────────────────────────────────────────────────────────
// DISTANCE KEY → RACE ID MAPPING
// ─────────────────────────────────────────────────────────────────────────────
// Maps old D3-F0a distanceKey (used in users/{uid}/races) → new schema IDs
// Pattern: { distanceKey_pattern: { eventId, editionYearFn, raceIdFn } }

/**
 * Attempt to resolve a user's race doc (with distanceKey) to new schema IDs.
 * Returns null if cannot resolve.
 * 
 * @param {object} userRaceDoc - users/{uid}/races/{docId} data
 * @returns {{ eventId, editionId, raceId } | null}
 */
function resolveRaceIds(userRaceDoc) {
  const { distanceKey, raceId: existingRaceId, editionId: existingEditionId } = userRaceDoc;

  // Already migrated
  if (existingRaceId && existingEditionId) {
    return { alreadyMigrated: true };
  }

  if (!distanceKey) return null;

  // distanceKey format from D3-F0a: "vmm_2026_50k", "pts_2025_182k", etc.
  // Pattern: {eventId}_{year}_{distance}
  const match = distanceKey.match(/^([a-z]+)_(\d{4})_(.+)$/);
  if (!match) return null;

  const [, baseEventId, year, distancePart] = match;

  // Build candidate IDs
  const eventId = baseEventId;

  // Edition ID patterns: "{eventId}_{year}"
  // Note: some events have custom edition IDs (cmtr_chiang_dao_2026)
  // For migration, use simple pattern and flag for review if ambiguous
  const editionId = `${baseEventId}_${year}`;

  // Race ID patterns: "{editionId}_{distancePart}"
  const raceId = `${editionId}_${distancePart}`;

  return { eventId, editionId, raceId, alreadyMigrated: false };
}

// ─────────────────────────────────────────────────────────────────────────────
// MIGRATION RUNNER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Run migration for all users' race docs.
 * 
 * @param {Firestore} db
 * @param {function} onProgress - callback(message: string)
 * @returns {Promise<MigrationResult>}
 */
export async function runRaceMigration(db, onProgress = () => {}) {
  const result = {
    total: 0,
    alreadyMigrated: 0,
    migrated: 0,
    needsReview: 0,
    noDistanceKey: 0,
    errors: 0,
    errorMessages: [],
  };

  try {
    onProgress("Loading users...");
    const usersSnap = await getDocs(collection(db, "users"));
    onProgress(`Found ${usersSnap.size} users`);

    for (const userDoc of usersSnap.docs) {
      const uid = userDoc.id;

      try {
        const racesSnap = await getDocs(collection(db, "users", uid, "races"));

        for (const raceDoc of racesSnap.docs) {
          result.total++;
          const data = raceDoc.data();

          try {
            // Check if already has new fields
            if (data.raceId && data.editionId && data.eventId) {
              result.alreadyMigrated++;
              continue;
            }

            if (!data.distanceKey) {
              // Old format without distanceKey — mark for review
              await updateDoc(doc(db, "users", uid, "races", raceDoc.id), {
                _migrationStatus: "no_distance_key",
                _migratedAt: serverTimestamp(),
              });
              result.noDistanceKey++;
              onProgress(`  ⚠ ${uid}/${raceDoc.id}: no distanceKey`);
              continue;
            }

            const resolved = resolveRaceIds(data);

            if (!resolved) {
              // Can't auto-resolve
              await updateDoc(doc(db, "users", uid, "races", raceDoc.id), {
                _migrationStatus: "needs_review",
                _migrationNote: `Cannot resolve distanceKey: ${data.distanceKey}`,
                _migratedAt: serverTimestamp(),
              });
              result.needsReview++;
              onProgress(`  ⚠ ${uid}/${raceDoc.id}: needs review (${data.distanceKey})`);
              continue;
            }

            if (resolved.alreadyMigrated) {
              result.alreadyMigrated++;
              continue;
            }

            const { eventId, editionId, raceId } = resolved;

            // Write new fields (keep distanceKey as deprecated)
            await updateDoc(doc(db, "users", uid, "races", raceDoc.id), {
              eventId,
              editionId,
              raceId,
              _migrationStatus: "migrated_v3",
              _migratedAt: serverTimestamp(),
              // Build minimal stale flags
              _staleFlags: data._staleFlags || {
                rsi: false,
                prediction: false,
                fueling: false,
              },
            });

            result.migrated++;
            onProgress(`  ✓ ${uid}/${raceDoc.id}: ${data.distanceKey} → ${eventId}/${editionId}/${raceId}`);

          } catch (raceErr) {
            result.errors++;
            result.errorMessages.push(`${uid}/${raceDoc.id}: ${raceErr.message}`);
          }
        }

      } catch (userErr) {
        result.errors++;
        result.errorMessages.push(`User ${uid}: ${userErr.message}`);
      }
    }

    onProgress(`\n✅ Migration complete:`);
    onProgress(`   Total: ${result.total}`);
    onProgress(`   Already migrated: ${result.alreadyMigrated}`);
    onProgress(`   Migrated: ${result.migrated}`);
    onProgress(`   Needs review: ${result.needsReview}`);
    onProgress(`   No distanceKey: ${result.noDistanceKey}`);
    onProgress(`   Errors: ${result.errors}`);

    return result;

  } catch (e) {
    return {
      ...result,
      errors: result.errors + 1,
      errorMessages: [...result.errorMessages, `Fatal: ${e.message}`],
    };
  }
}

/**
 * DRY RUN: Analyze without writing.
 * Returns summary of what would happen.
 */
export async function dryRunRaceMigration(db, onProgress = () => {}) {
  const result = {
    total: 0,
    alreadyMigrated: 0,
    wouldMigrate: 0,
    needsReview: 0,
    noDistanceKey: 0,
    examples: [],
  };

  const usersSnap = await getDocs(collection(db, "users"));

  for (const userDoc of usersSnap.docs) {
    const uid = userDoc.id;
    const racesSnap = await getDocs(collection(db, "users", uid, "races"));

    for (const raceDoc of racesSnap.docs) {
      result.total++;
      const data = raceDoc.data();

      if (data.raceId && data.editionId && data.eventId) {
        result.alreadyMigrated++;
        continue;
      }

      if (!data.distanceKey) {
        result.noDistanceKey++;
        continue;
      }

      const resolved = resolveRaceIds(data);

      if (!resolved) {
        result.needsReview++;
        if (result.examples.length < 5) {
          result.examples.push({ type: "needs_review", uid, docId: raceDoc.id, distanceKey: data.distanceKey });
        }
      } else {
        result.wouldMigrate++;
        if (result.examples.length < 5) {
          result.examples.push({
            type: "would_migrate",
            uid, docId: raceDoc.id,
            from: data.distanceKey,
            to: resolved,
          });
        }
      }
    }
  }

  onProgress(`Dry run complete: ${result.total} total, ${result.wouldMigrate} to migrate, ${result.needsReview} needs review`);
  return result;
}

/**
 * Cleanup: Remove deprecated distanceKey + _migrationStatus fields
 * Run ONLY after D3-S3 is fully deployed and tested.
 */
export async function cleanupMigrationFields(db, onProgress = () => {}) {
  const { deleteField } = await import("firebase/firestore");

  const usersSnap = await getDocs(collection(db, "users"));
  let count = 0;

  for (const userDoc of usersSnap.docs) {
    const uid = userDoc.id;
    const racesSnap = await getDocs(collection(db, "users", uid, "races"));

    for (const raceDoc of racesSnap.docs) {
      const data = raceDoc.data();
      if (data._migrationStatus === "migrated_v3" && data.raceId) {
        await updateDoc(doc(db, "users", uid, "races", raceDoc.id), {
          distanceKey: deleteField(),
          _migrationStatus: deleteField(),
          _migrationNote: deleteField(),
          _migratedAt: deleteField(),
        });
        count++;
      }
    }
  }

  onProgress(`Cleanup complete: removed deprecated fields from ${count} race docs`);
  return { cleaned: count };
}
