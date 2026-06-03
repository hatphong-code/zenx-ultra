/**
 * stravaSync — Cloud Function (HTTP, POST)
 *
 * Syncs Strava activities for a user. Called from client after "Sync Now" button.
 * Reads stravaTokens/{uid} (CF-only path via Admin SDK).
 * Writes to users/{uid}/activities/{provider_activityId}.
 * Updates users/{uid}/integrations/strava sync state.
 *
 * Security:
 * - Requires Firebase ID token (Authorization: Bearer <token>)
 * - Validates uid matches token — users can only sync their own data
 *
 * Strava rate limits (2026):
 * - 200 requests / 15 min
 * - 2000 requests / day
 * - Each page of activities = 1 request (page size 100 = max)
 * - We stop after MAX_PAGES per call to stay safe (cursor picks up on next call)
 *
 * Add to functions/index.js:
 * exports.stravaSync = functions.https.onRequest(stravaSync);
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * PASTE THIS BLOCK INTO functions/index.js
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ─── Constants ────────────────────────────────────────────────────────────────

const STRAVA_API_BASE = "https://www.strava.com/api/v3";
const STRAVA_TOKEN_URL = "https://www.strava.com/oauth/token";
const STRAVA_PAGE_SIZE = 100;   // Strava max per page
const STRAVA_MAX_PAGES = 5;     // max pages per CF call → 500 activities max per call
const STRAVA_DEAUTH_URL = "https://www.strava.com/oauth/deauthorize";

// ─── Helper: refresh Strava access token ──────────────────────────────────────

async function refreshStravaToken(tokenDoc) {
  const { defineSecret } = require("firebase-functions/params");
  // Secrets are already defined at module top in real index.js
  // Here we reference them by name for clarity
  const clientId = process.env.STRAVA_CLIENT_ID;
  const clientSecret = process.env.STRAVA_CLIENT_SECRET;

  const res = await fetch(STRAVA_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
      refresh_token: tokenDoc.refreshToken,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Strava token refresh failed ${res.status}: ${err}`);
  }

  return await res.json();
  // Returns: { access_token, refresh_token, expires_at (epoch), ... }
}

// ─── Helper: fetch one page of Strava activities ──────────────────────────────

async function fetchStravaActivitiesPage(accessToken, after, page) {
  const params = new URLSearchParams({
    per_page: STRAVA_PAGE_SIZE,
    page,
  });
  if (after != null) params.set("after", after);

  const res = await fetch(`${STRAVA_API_BASE}/athlete/activities?${params}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 429) {
    const retryAfter = parseInt(res.headers.get("X-RateLimit-Reset") ?? "900", 10);
    throw Object.assign(new Error("Strava rate limit"), { code: "RATE_LIMITED", retryAfter });
  }

  if (res.status === 401) {
    throw Object.assign(new Error("Strava token invalid"), { code: "TOKEN_INVALID" });
  }

  if (!res.ok) {
    throw new Error(`Strava activities fetch failed ${res.status}`);
  }

  return await res.json(); // array of activity objects
}

// ─── Main CF handler ──────────────────────────────────────────────────────────

/**
 * exports.stravaSync — add this to functions/index.js
 *
 * Body: {} (no body needed — uid comes from auth token)
 * Response: { ok: true, written, skipped, duplicates, hasMore, nextCursor }
 */
const stravaSyncHandler = async (req, res) => {
  // CORS
  res.set("Access-Control-Allow-Origin", req.headers.origin ?? "*");
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(204).send("");
  if (req.method !== "POST") return res.status(405).send("Method not allowed");

  // ── Auth ──────────────────────────────────────────────────────────────────
  const authHeader = req.headers.authorization ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing auth token" });
  }
  const idToken = authHeader.slice(7);

  let uid;
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    uid = decoded.uid;
  } catch {
    return res.status(401).json({ error: "Invalid auth token" });
  }

  // ── Load integration status ───────────────────────────────────────────────
  const intRef = db.doc(`users/${uid}/integrations/strava`);
  const intSnap = await intRef.get();
  if (!intSnap.exists) {
    return res.status(400).json({ error: "Strava not connected" });
  }
  const integration = intSnap.data();

  if (!integration.connected) {
    return res.status(400).json({ error: "Strava not connected" });
  }
  if (!integration.syncEnabled) {
    return res.status(200).json({ ok: true, message: "syncEnabled is false — skipped" });
  }

  // ── Load Strava tokens (CF-only path) ─────────────────────────────────────
  const tokenRef = db.doc(`stravaTokens/${uid}`);
  const tokenSnap = await tokenRef.get();
  if (!tokenSnap.exists) {
    return res.status(400).json({ error: "Strava token missing" });
  }
  let tokenDoc = tokenSnap.data();

  // ── Refresh token if expired (5-min buffer) ───────────────────────────────
  const nowEpoch = Math.floor(Date.now() / 1000);
  if (tokenDoc.expiresAt < nowEpoch + 300) {
    try {
      const refreshed = await refreshStravaToken(tokenDoc);
      tokenDoc = {
        ...tokenDoc,
        accessToken: refreshed.access_token,
        refreshToken: refreshed.refresh_token,
        expiresAt: refreshed.expires_at,
      };
      await tokenRef.update({
        accessToken: refreshed.access_token,
        refreshToken: refreshed.refresh_token,
        expiresAt: refreshed.expires_at,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    } catch (err) {
      await intRef.update({
        lastSyncAt: admin.firestore.FieldValue.serverTimestamp(),
        lastSyncStatus: "error",
        lastSyncError: `Token refresh failed: ${err.message}`,
        lastSyncCount: 0,
      });
      return res.status(200).json({ ok: false, error: "token_refresh_failed" });
    }
  }

  // ── Fetch activities from Strava ───────────────────────────────────────────
  const syncCursor = integration.syncCursor ?? null; // epoch seconds; null = full history
  const allRawActivities = [];
  let hasMore = false;
  let lastActivityEpoch = syncCursor;

  try {
    for (let page = 1; page <= STRAVA_MAX_PAGES; page++) {
      const pageActivities = await fetchStravaActivitiesPage(
        tokenDoc.accessToken,
        syncCursor,
        page
      );

      if (!pageActivities.length) break;

      allRawActivities.push(...pageActivities);

      if (pageActivities.length < STRAVA_PAGE_SIZE) {
        // Last page
        break;
      }

      if (page === STRAVA_MAX_PAGES) {
        hasMore = true;
        // Record the latest start_date_unix as cursor for next call
        const newest = pageActivities.reduce((acc, a) => {
          const ts = a.start_date ? Math.floor(new Date(a.start_date).getTime() / 1000) : 0;
          return ts > acc ? ts : acc;
        }, 0);
        if (newest > 0) lastActivityEpoch = newest;
      }
    }
  } catch (err) {
    const isRateLimit = err.code === "RATE_LIMITED";
    await intRef.update({
      lastSyncAt: admin.firestore.FieldValue.serverTimestamp(),
      lastSyncStatus: isRateLimit ? "rate_limited" : "error",
      lastSyncError: err.message,
      lastSyncCount: 0,
    });
    return res.status(200).json({
      ok: false,
      error: isRateLimit ? "rate_limited" : "fetch_failed",
      message: err.message,
    });
  }

  if (!allRawActivities.length) {
    // No new activities — update lastSyncAt only
    await intRef.update({
      lastSyncAt: admin.firestore.FieldValue.serverTimestamp(),
      lastSyncStatus: "ok",
      lastSyncError: null,
      lastSyncCount: 0,
    });
    return res.status(200).json({ ok: true, written: 0, skipped: 0, duplicates: 0, hasMore: false });
  }

  // ── Transform ─────────────────────────────────────────────────────────────
  const { transformStravaActivities, activityDocId, computeDedupeKey } = require("../src/lib/integrations/activityTransform");
  // Note: In real index.js, import at module top. This comment shows the shape.

  const PROVIDER_RANK = { garmin: 1, coros: 2, suunto: 3, strava: 4, manual: 9, gpx: 9 };
  const getProviderRank = (provider) => PROVIDER_RANK[provider] ?? 99;

  const transformed = transformStravaActivities(allRawActivities);

  // ── Dedup-aware batch write ────────────────────────────────────────────────
  let written = 0;
  let skipped = 0;
  let duplicates = 0;
  const now = new Date().toISOString();
  const CHUNK = 400;

  for (let i = 0; i < transformed.length; i += CHUNK) {
    const chunk = transformed.slice(i, i + CHUNK);
    const batch = db.batch();
    const batchUpdates = []; // secondary updates (mark existing as duplicateOf)

    for (const activity of chunk) {
      const docId = activityDocId(activity.provider, activity.providerId);
      const ref = db.doc(`users/${uid}/activities/${docId}`);

      // 1. Check exact doc existence (idempotent re-sync)
      const existing = await ref.get();
      if (existing.exists) { skipped++; continue; }

      // 2. Check dedupeKey
      const dupeSnap = await db.collection(`users/${uid}/activities`)
        .where("dedupeKey", "==", activity.dedupeKey)
        .limit(2)
        .get();

      let duplicateOf = null;
      if (!dupeSnap.empty) {
        const existingDocs = dupeSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        const bestExisting = existingDocs.reduce((best, d) =>
          getProviderRank(d.provider) < getProviderRank(best.provider) ? d : best
        );
        const existingRank = getProviderRank(bestExisting.provider);
        const incomingRank = getProviderRank(activity.provider); // always 4 for Strava

        if (existingRank < incomingRank) {
          // Existing has higher priority → incoming is duplicate
          duplicateOf = bestExisting.id;
          duplicates++;
        } else {
          // Incoming has higher priority → existing becomes duplicate
          batchUpdates.push({ id: bestExisting.id, duplicateOf: docId });
        }
      }

      batch.set(ref, { ...activity, duplicateOf, syncedAt: now });
      written++;
    }

    await batch.commit();

    // Apply secondary updates (mark lower-rank existing as duplicateOf)
    for (const upd of batchUpdates) {
      await db.doc(`users/${uid}/activities/${upd.id}`).update({ duplicateOf: upd.duplicateOf });
    }
  }

  // ── Update cursor & sync state ─────────────────────────────────────────────
  // Cursor = latest activity start_date epoch across all fetched activities
  const latestEpoch = allRawActivities.reduce((max, a) => {
    const ts = a.start_date ? Math.floor(new Date(a.start_date).getTime() / 1000) : 0;
    return ts > max ? ts : max;
  }, syncCursor ?? 0);

  await intRef.update({
    lastSyncAt: admin.firestore.FieldValue.serverTimestamp(),
    lastSyncStatus: "ok",
    lastSyncError: null,
    lastSyncCount: written,
    syncCursor: latestEpoch > 0 ? latestEpoch : syncCursor,
  });

  return res.status(200).json({
    ok: true,
    written,
    skipped,
    duplicates,
    hasMore,
    nextCursor: hasMore ? (lastActivityEpoch ?? latestEpoch) : null,
  });
};

// ─── Export shape for index.js ────────────────────────────────────────────────
//
// In functions/index.js, add:
//
// const { onRequest } = require("firebase-functions/v2/https");
//
// exports.stravaSync = onRequest(
//   {
//     region: "asia-southeast1",
//     secrets: ["STRAVA_CLIENT_ID", "STRAVA_CLIENT_SECRET"],
//     cors: [
//       "https://zenx-ultra.web.app",
//       "https://zenx.asia",
//       "http://localhost:5173",
//       "http://localhost:3000",
//     ],
//   },
//   stravaSyncHandler
// );

module.exports = { stravaSyncHandler, refreshStravaToken };
