// ZenX Ultra — integrationDb.js
// Client-side DB layer for provider integrations (Strava first).
// D4-INT-S1. Reads the client-visible status doc; calls CFs for OAuth actions.
//
// Boundary: this file owns Firestore reads of integration STATUS only.
// Tokens never touch the client — they live in stravaTokens/{uid} (CF-only).

import {
  doc, onSnapshot, getDoc, updateDoc,
  collection, getDocs, query, where, orderBy, limit,
  writeBatch, serverTimestamp, Timestamp,
} from "firebase/firestore";
import { db, auth } from "../../firebase";
import { activityToSessionSignals, activityDocId } from "../integrations/activityTransform";

const CF_BASE = "https://asia-southeast1-zenx-ultra.cloudfunctions.net";

async function authedPost(fnName, body = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error("not_signed_in");
  const idToken = await user.getIdToken();
  const res = await fetch(`${CF_BASE}/${fnName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `${fnName}_failed`);
  return data;
}

/** Read current Strava integration status once. Returns null if never connected. */
export async function getStravaIntegration(uid) {
  if (!uid) return null;
  const snap = await getDoc(doc(db, `users/${uid}/integrations/strava`));
  return snap.exists() ? snap.data() : null;
}

/** Live subscription to Strava integration status. Returns unsubscribe fn. */
export function watchStravaIntegration(uid, cb) {
  if (!uid) return () => {};
  return onSnapshot(
    doc(db, `users/${uid}/integrations/strava`),
    (snap) => cb(snap.exists() ? snap.data() : null),
    (err) => {
      console.error("watchStravaIntegration", err);
      cb(null);
    }
  );
}

/** Start OAuth: get authorize URL from CF, then redirect the browser to Strava. */
export async function startStravaConnect() {
  const { authorizeUrl } = await authedPost("stravaConnectStart");
  if (!authorizeUrl) throw new Error("no_authorize_url");
  window.location.href = authorizeUrl;
}

/** Disconnect: CF deauthorizes at Strava + clears tokens. History preserved. */
export async function disconnectStrava() {
  return authedPost("stravaDisconnect");
}

/** Toggle background sync on/off (owner-only, field-scoped Firestore rule). */
export async function setStravaSyncEnabled(uid, enabled) {
  if (!uid) throw new Error("no_uid");
  await updateDoc(doc(db, `users/${uid}/integrations/strava`), {
    syncEnabled: !!enabled,
  });
}

/** Parse ?strava= / ?reason= from the OAuth return redirect. */
export function readStravaCallbackParams(search = window.location.search) {
  const p = new URLSearchParams(search);
  const status = p.get("strava");
  if (!status) return null;
  return { status, reason: p.get("reason") || null };
}

// ─── Sync state ───────────────────────────────────────────────────────────────
 
/**
 * Update sync metadata on the integration doc after a sync run.
 * Does NOT touch connected/syncEnabled — those are user-controlled.
 *
 * @param {Firestore} db
 * @param {string} uid
 * @param {string} provider  — "strava"
 * @param {object} opts
 * @param {string} opts.status  — "ok" | "error" | "partial"
 * @param {number|null} opts.cursor  — epoch seconds (after= for next page)
 * @param {string|null} opts.error  — error message if status !== "ok"
 * @param {number} opts.activitiesWritten
 */
export async function updateSyncState(db, uid, provider, { status, cursor, error = null, activitiesWritten = 0 }) {
  const ref = doc(db, "users", uid, "integrations", provider);
  const update = {
    lastSyncAt: serverTimestamp(),
    lastSyncStatus: status,
    lastSyncError: error,
    lastSyncCount: activitiesWritten,
  };
  if (cursor != null) update.syncCursor = cursor;
 
  await updateDoc(ref, update);
}
 
// ─── Activity dedup ───────────────────────────────────────────────────────────
 
/**
 * Check if an activity with a given dedupeKey already exists in the user's
 * activity collection (could be from a higher-rank provider).
 *
 * @param {Firestore} db
 * @param {string} uid
 * @param {string} dedupeKey
 * @returns {object|null} existing activity doc { id, provider, aiAllowed, ... } or null
 */
export async function getActivityByDedupeKey(db, uid, dedupeKey) {
  const q = query(
    collection(db, "users", uid, "activities"),
    where("dedupeKey", "==", dedupeKey),
    limit(2)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  // Return the highest-rank (lowest rank number) existing doc
  const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  return docs[0];
}
 
/**
 * Dedup-aware batch write of transformed activities.
 *
 * For each activity:
 * 1. Check if a doc with the same docId already exists (exact re-sync) → skip
 * 2. Check if a doc with the same dedupeKey exists under a higher-rank provider → mark as duplicate
 * 3. Otherwise write as canonical
 *
 * Strava activities (rank 4) will be marked duplicateOf any existing Garmin/COROS/Suunto doc.
 *
 * @param {Firestore} db
 * @param {string} uid
 * @param {object[]} activities — transformed ZenX activities (from activityTransform.js)
 * @param {Function} getProviderRank — (provider: string) => number
 * @returns {{ written: number, skipped: number, duplicates: number }}
 */
export async function writeActivityBatch(db, uid, activities, getProviderRank) {
  let written = 0;
  let skipped = 0;
  let duplicates = 0;
 
  // Firestore batch max = 500 ops; chunk if needed
  const CHUNK = 400;
  const now = new Date().toISOString();
 
  for (let i = 0; i < activities.length; i += CHUNK) {
    const chunk = activities.slice(i, i + CHUNK);
    const batch = writeBatch(db);
 
    for (const activity of chunk) {
      const docId = activityDocId(activity.provider, activity.providerId);
      const ref = doc(db, "users", uid, "activities", docId);
 
      // 1. Skip if exact doc already exists (idempotent re-sync)
      const existing = await getDoc(ref);
      if (existing.exists()) {
        skipped++;
        continue;
      }
 
      // 2. Check dedup against higher-rank provider
      const dupeDoc = await getActivityByDedupeKey(db, uid, activity.dedupeKey);
      let duplicateOf = null;
      if (dupeDoc) {
        const existingRank = getProviderRank(dupeDoc.provider);
        const incomingRank = getProviderRank(activity.provider);
        if (existingRank < incomingRank) {
          // Existing is higher priority — mark incoming as duplicate
          duplicateOf = dupeDoc.id;
          duplicates++;
        }
        // If incoming rank is lower (better) — existing becomes duplicate.
        // We write canonical incoming and update existing doc.
        if (incomingRank < existingRank) {
          const existingRef = doc(db, "users", uid, "activities", dupeDoc.id);
          batch.update(existingRef, { duplicateOf: docId });
        }
      }
 
      batch.set(ref, {
        ...activity,
        duplicateOf,
        syncedAt: now,
      });
      written++;
    }
 
    await batch.commit();
  }
 
  return { written, skipped, duplicates };
}
 
// ─── Activity reads (used by S3 TrainingPage) ─────────────────────────────────
 
/**
 * Get activities for a user, ordered by startDate desc.
 * Filters out duplicates and optionally filters by activityType.
 *
 * @param {Firestore} db
 * @param {string} uid
 * @param {object} opts
 * @param {number} opts.limitN  — max results (default 50)
 * @param {string|null} opts.type  — filter by activityType (e.g. "Run", "TrailRun")
 * @param {boolean} opts.aiOnly  — only return aiAllowed:true activities
 * @returns {object[]}
 */
export async function getActivities(db, uid, { limitN = 50, type = null, aiOnly = false } = {}) {
  let q = query(
    collection(db, "users", uid, "activities"),
    where("duplicateOf", "==", null),  // canonical only
    orderBy("startDate", "desc"),
    limit(limitN)
  );
 
  // Note: Firestore requires a composite index for multiple where() + orderBy()
  // Index: activities — duplicateOf ASC, startDate DESC (defined in firestore.indexes.json)
 
  const snap = await getDocs(q);
  let docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
 
  if (type) docs = docs.filter(a => a.activityType === type);
  if (aiOnly) docs = docs.filter(a => a.aiAllowed === true);
 
  return docs;
}
// ─── Session Signals ──────────────────────────────────────────────────────────
//
// D4-INT-S3: session signals are ZenX-native objects derived from activities.
// They live in users/{uid}/sessionSignals/{derivedFromId}.
// docId = activity.id ("strava_12345678") → idempotent writes.

/**
 * getActivitiesForDisplay
 * Canonical activities for the Activity History UI.
 * Does NOT filter by aiAllowed — Strava activities are valid for display.
 *
 * @param {Firestore} db
 * @param {string} uid
 * @param {number} limitN
 * @returns {object[]}
 */
export async function getActivitiesForDisplay(db, uid, limitN = 100) {
  const q = query(
    collection(db, "users", uid, "activities"),
    where("duplicateOf", "==", null),
    orderBy("startDate", "desc"),
    limit(limitN)
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

/**
 * writeSessionSignals
 * Converts activities → sessionSignals and writes them to Firestore.
 * Idempotent: docId = activity.id, so re-running overwrites deterministically.
 * Only processes activities from the last `sinceDays` days to limit write volume.
 *
 * @param {Firestore} db
 * @param {string} uid
 * @param {object[]} activities — from getActivitiesForDisplay
 * @param {number} sinceDays    — how far back to backfill (default 60)
 * @returns {{ written: number }}
 */
export async function writeSessionSignals(db, uid, activities, sinceDays = 60) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - sinceDays);

  // Filter to recent activities only (limit write volume during backfill)
  const recent = activities.filter(a => {
    const d = a.startDateLocal
      ? new Date(a.startDateLocal)
      : a.startDate ? new Date(a.startDate) : null;
    return d && d >= cutoff;
  });

  if (recent.length === 0) return { written: 0 };

  const signals = activityToSessionSignals(recent);
  const CHUNK   = 400;
  let written   = 0;

  for (let i = 0; i < signals.length; i += CHUNK) {
    const batch = writeBatch(db);
    for (const signal of signals.slice(i, i + CHUNK)) {
      const ref = doc(db, "users", uid, "sessionSignals", signal.derivedFromId);
      // Convert JS Date → Firestore Timestamp; add createdAt
      // Guard: Invalid Date (activity with null/bad startDate) must not reach Timestamp.fromDate
      const dateTs = signal.date instanceof Date && !isNaN(signal.date.getTime())
        ? Timestamp.fromDate(signal.date)
        : null;
      batch.set(ref, {
        ...signal,
        date:      dateTs,
        createdAt: serverTimestamp(),
      });
      written++;
    }
    await batch.commit();
  }

  return { written };
}

/**
 * getSessionSignalsRecent
 * Recent sessionSignals for Signal Engine + AI Coach context.
 * Returns signals with aiAllowed:true (always, by construction).
 *
 * @param {Firestore} db
 * @param {string} uid
 * @param {number} days   — lookback window (default 28)
 * @param {number} limitN — max results (default 100)
 * @returns {object[]}    — ordered by date desc
 */
export async function getSessionSignalsRecent(db, uid, days = 28, limitN = 100) {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const q = query(
    collection(db, "users", uid, "sessionSignals"),
    where("date", ">=", Timestamp.fromDate(since)),
    orderBy("date", "desc"),
    limit(limitN)
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}