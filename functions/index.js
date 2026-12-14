// ZenX Ultra  -  Cloud Functions v2.6
// functions/index.js
// Added: rebuildRaceHealth (onDocumentWritten trigger for adminSummary)

const { onRequest } = require("firebase-functions/v2/https");
const { onDocumentCreated, onDocumentWritten } = require("firebase-functions/v2/firestore");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const { initializeApp, getApps } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const {
  COACH_RESPONSE_SCHEMA,
  buildCoachEvidenceBundle,
  buildCoachSystem,
  getIsoWeekId,
  localDateParts,
  parseCoachResponse,
  sanitizeMessages,
} = require("./coachRuntime");
const { reconcileActivityRaceOutcomes } = require("./raceOutcomeRuntime");
const { persistPostRaceLearning } = require("./postRaceLearningRuntime");
const { migrateOutcomeLearningBaselines } = require("./outcomeLearningBaselineMigrationRuntime");
const { backfillPredictionCalibrations } = require("./predictionCalibrationBackfillRuntime");
const { computeApfAssessment } = require("./apfRuntime");
const { computeZenxScoreModel } = require("./zenxScoreRuntime");

if (!getApps().length) initializeApp();

const anthropicKey    = defineSecret("ANTHROPIC_API_KEY");
const openWeatherKey  = defineSecret("OPENWEATHER_API_KEY");
const stravaSecret    = defineSecret("STRAVA_CLIENT_SECRET");

const COACH_CHAT_MODEL = "claude-sonnet-5-5";
const COACH_PLAN_MODEL = "claude-haiku-5-5";

exports.reconcileRaceOutcomeOnActivity = onDocumentCreated(
  { document: "users/{uid}/activities/{activityId}", region: "asia-southeast1" },
  async event => {
    const snapshot = event.data;
    if (!snapshot?.exists) return;
    try {
      await reconcileActivityRaceOutcomes({
        db: getFirestore(),
        uid: event.params.uid,
        activity: { id: event.params.activityId, ...snapshot.data() },
        FieldValue,
        logger,
      });
    } catch (error) {
      logger.error("reconcileRaceOutcomeOnActivity failed", {
        uid: event.params.uid,
        activityId: event.params.activityId,
        message: error.message,
      });
    }
  }
);

exports.buildPostRaceLearningOnOutcome = onDocumentWritten(
  { document: "users/{uid}/races/{raceId}", region: "asia-southeast1" },
  async event => {
    const before = event.data?.before?.data() ?? null;
    const after = event.data?.after?.data() ?? null;
    const signature = race => race?.outcome
      ? [
          race.outcome.status,
          race.outcome.source,
          race.outcome.confidence,
          race.outcome.evidence?.activityId,
          race.fuelingOutcome?.gelRatioPct,
          race.fuelingOutcome?.gutIssues,
          race.fuelingOutcome?.realFoodOk,
          race.fuelingOutcome?.liquidCarbsUsed,
        ].join("|")
      : null;
    if (!after?.outcome || signature(before) === signature(after)) return;
    try {
      await persistPostRaceLearning({
        db: getFirestore(),
        uid: event.params.uid,
        raceId: event.params.raceId,
        artifactId: event.id,
        FieldValue,
        logger,
      });
    } catch (error) {
      logger.error("buildPostRaceLearningOnOutcome failed", {
        uid: event.params.uid,
        raceId: event.params.raceId,
        message: error.message,
      });
    }
  }
);

exports.refreshPostRaceLearningOnDetails = onDocumentWritten(
  { document: "users/{uid}/raceOutcomes/{raceId}", region: "asia-southeast1" },
  async event => {
    if (!event.data?.after?.exists) return;
    try {
      await persistPostRaceLearning({
        db: getFirestore(),
        uid: event.params.uid,
        raceId: event.params.raceId,
        artifactId: event.id,
        FieldValue,
        logger,
      });
    } catch (error) {
      logger.error("refreshPostRaceLearningOnDetails failed", {
        uid: event.params.uid,
        raceId: event.params.raceId,
        message: error.message,
      });
    }
  }
);

exports.migrateOutcomeLearningBaselinesAdmin = onRequest(
  { region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
    try {
      const db = getFirestore();
      await requireAdmin(req, db, "users", "write");
      const apply = req.body?.apply === true;
      const report = await migrateOutcomeLearningBaselines(db, FieldValue, {
        dryRun: !apply,
        onProgress: message => logger.info("outcome baseline migration", { message }),
      });
      return res.status(report.errors.length ? 207 : 200).json(report);
    } catch (error) {
      logger.error("migrateOutcomeLearningBaselinesAdmin failed", { message: error.message });
      return res.status(error.status || 500).json({ error: error.message });
    }
  }
);

exports.backfillPredictionCalibrationsAdmin = onRequest(
  { region: "asia-southeast1", timeoutSeconds: 540 },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
    try {
      const db = getFirestore();
      await requireAdmin(req, db, "users", "write");
      const apply = req.body?.apply === true;
      const report = await backfillPredictionCalibrations(db, FieldValue, {
        dryRun: !apply,
        onProgress: message => logger.info("prediction calibration backfill", { message }),
      });
      return res.status(report.errors.length ? 207 : 200).json(report);
    } catch (error) {
      logger.error("backfillPredictionCalibrationsAdmin failed", { message: error.message });
      return res.status(error.status || 500).json({ error: error.message });
    }
  }
);

exports.refreshApfOnWeeklySignal = onDocumentWritten(
  { document:"users/{uid}/weeklySignals/{weekId}", region:"asia-southeast1" },
  async event => {
    if (!event.data?.after?.exists) return;
    const db = getFirestore();
    const uid = event.params.uid;
    try {
      const profileRef = db.doc(`users/${uid}/ultraProfile/data`);
      const [profileSnap, weeksSnap, sessionsSnap, racesSnap] = await Promise.all([
        profileRef.get(),
        db.collection(`users/${uid}/weeklySignals`).orderBy("weekId", "desc").limit(8).get(),
        db.collection(`users/${uid}/sessionSignals`).orderBy("date", "desc").limit(100).get(),
        db.collection(`users/${uid}/races`).get(),
      ]);
      const profile = profileSnap.exists ? profileSnap.data() : {};
      const assessment = computeApfAssessment({
        profile,
        weeklySignals:weeksSnap.docs.map(doc => ({ id:doc.id, ...doc.data() })),
        sessions:sessionsSnap.docs.map(doc => ({ id:doc.id, ...doc.data() })),
        races:racesSnap.docs.map(doc => ({ id:doc.id, ...doc.data() })),
        previous:profile.apfAssessment ?? null,
      });
      const zenxScoreModel = computeZenxScoreModel({
        apf:assessment,
        weeklySignals:weeksSnap.docs.map(doc => ({ id:doc.id, ...doc.data() })),
        races:racesSnap.docs.map(doc => ({ id:doc.id, ...doc.data() })),
        injurySignal:weeksSnap.docs[0]?.data()?.injuryPrevention ?? null,
        previous:profile.zenxScoreModel ?? null,
      });
      await profileRef.set({
        apfTier:assessment.tier,
        apfScore:assessment.score,
        apfSubScores:assessment.subScores,
        apfAssessment:assessment,
        apfUpdatedAt:FieldValue.serverTimestamp(),
        zenxScoreModel,
        zenxScoreUpdatedAt:FieldValue.serverTimestamp(),
      }, { merge:true });
    } catch (error) {
      logger.error("refreshApfOnWeeklySignal failed", { uid, weekId:event.params.weekId, message:error.message });
    }
  }
);

// ── Strava integration constants ────────────────────────────────────────────
// Client ID is public per OAuth spec. Secret lives in Secret Manager.
const STRAVA_CLIENT_ID   = "254801";
const STRAVA_SCOPE       = "read,activity:read_all";
const STRAVA_AUTH_URL    = "https://www.strava.com/oauth/authorize";
const STRAVA_TOKEN_URL   = "https://www.strava.com/oauth/token";
const STRAVA_DEAUTH_URL  = "https://www.strava.com/oauth/deauthorize";
// App base + callback (callback domain registered on Strava = ultra.zenx.asia)
const APP_BASE           = "https://ultra.zenx.asia";
const STRAVA_REDIRECT_URI = `${APP_BASE}/strava/callback`;
const STRAVA_STATE_TTL_MS = 10 * 60 * 1000; // 10 min

// ── CORS helper ───────────────────────────────────────────────────────────────
const ALLOWED_ORIGINS = [
  "https://zenx-ultra.web.app",
  "https://zenx.asia",
  "https://ultra.zenx.asia",
  "http://localhost:5173",
  "http://localhost:3000",
];

function setCORS(req, res) {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
  }
  res.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type,Authorization");
}

function anthropicErrorMessage(data, fallback) {
  if (!data) return fallback;
  if (typeof data.error === "string") return data.error;
  if (typeof data.error?.message === "string") return data.error.message;
  if (typeof data.message === "string") return data.message;
  try { return JSON.stringify(data.error ?? data); } catch (_) { return fallback; }
}

// ── rebuildRaceHealth ─────────────────────────────────────────────────────────
// Trigger: any write to raceEvents/{eventId}/editions/{editionId}/races/{raceId}
// Action: rebuild adminSummary/raceHealth (full rebuild, ~300 races max)
//         append to adminSummary/recentActivity ring buffer (max 50)
//
// Decision: FULL REBUILD strategy (locked 2026-05-30)
// ~300 races × minimal fields ≈ 50ms, ~15KB doc. Simple, no partial-update races.

exports.rebuildRaceHealth = onDocumentWritten(
  { document: "raceEvents/{eventId}/editions/{editionId}/races/{raceId}", region: "asia-southeast1" },
  async (event) => {
    const db = getFirestore();

    try {
      // ── 1. Read milestone config (or use defaults) ──────────────────────────
      let milestoneConfig = {};
      try {
        const cfgSnap = await db.doc("adminConfig/milestones").get();
        if (cfgSnap.exists) milestoneConfig = cfgSnap.data()?.templates ?? {};
      } catch (_) { /* use defaults if config not yet seeded */ }

      const defaultMilestones = [
        { phase: "race_book",    daysBeforeRace: 30, priority: "medium" },
        { phase: "gpx_track",   daysBeforeRace: 14, priority: "medium" },
        { phase: "gpx_complete",daysBeforeRace: 7,  priority: "medium" },
      ];

      function getMilestoneTemplate(seriesId) {
        return milestoneConfig[seriesId] ?? milestoneConfig["default"] ?? defaultMilestones;
      }

      // ── 2. Load all events ──────────────────────────────────────────────────
      const eventsSnap = await db.collection("raceEvents").get();
      const raceRows = [];

      for (const eventDoc of eventsSnap.docs) {
        const eventData = eventDoc.data();
        const editionsSnap = await eventDoc.ref.collection("editions").get();

        for (const editionDoc of editionsSnap.docs) {
          const editionData = editionDoc.data();
          const racesSnap = await editionDoc.ref.collection("races").get();

          for (const raceDoc of racesSnap.docs) {
            const race = raceDoc.data();

            // ── Compute issue & conflict counts ──────────────────────────────
            const missingFields = [];
            const unresolvedConflicts = [];

            // Required fields check
            if (!race.distanceKm)     missingFields.push("distanceKm");
            if (!race.elevationGain)  missingFields.push("elevationGain");
            if (!race.totalCutoffHrs) missingFields.push("totalCutoffHrs");
            if (!race.terrainType)    missingFields.push("terrainType");
            if (!race.qualifications?.length) missingFields.push("qualifications");
            if (!race.mandatoryGear?.length)  missingFields.push("mandatoryGear");
            if (!race.elevationProfile?.length) missingFields.push("gpxTrack");

            // Checkpoint coverage check
            let checkpointCount = 0;
            try {
              const cpSnap = await raceDoc.ref.collection("checkpoints").count().get();
              checkpointCount = cpSnap.data().count;
            } catch (_) {}
            if (checkpointCount === 0) missingFields.push("checkpoints");

            // Cutoff coverage: any checkpoint missing cutoffArrivalDatetime
            if (checkpointCount > 0) {
              try {
                const cpDocs = await raceDoc.ref.collection("checkpoints").get();
                const missingCutoff = cpDocs.docs.some(cp => !cp.data().cutoffArrivalDatetime);
                if (missingCutoff) missingFields.push("cutoffs");
              } catch (_) {}
            }

            // Conflict detection from _fieldSources
            const sources = race._fieldSources ?? {};
            for (const [field, src] of Object.entries(sources)) {
              if (src.conflict && !src.resolvedAt) {
                unresolvedConflicts.push({
                  field,
                  delta: src.conflictDelta ?? null,
                  sources: src.conflictSources ?? [],
                });
              }
            }

            // ── Compute next milestone ────────────────────────────────────────
            const startDate = race.startDate
              ? new Date(race.startDate)
              : (editionData.eventStartDate ? new Date(editionData.eventStartDate) : null);

            let nextMilestone = null;
            if (startDate) {
              const template = getMilestoneTemplate(eventData.seriesId);
              const currentPhase = race.dataPhase ?? "announced";
              const phaseOrder = ["announced", "race_book", "gpx_track", "gpx_complete"];
              const currentIdx = phaseOrder.indexOf(currentPhase);

              for (const m of template) {
                if (!m.phase) continue;
                const mIdx = phaseOrder.indexOf(m.phase);
                if (mIdx <= currentIdx) continue; // already done

                const expectedBy = new Date(startDate);
                expectedBy.setDate(expectedBy.getDate() - m.daysBeforeRace);
                const now = new Date();
                const daysRemaining = Math.round((expectedBy - now) / 86400000);

                nextMilestone = {
                  type: m.phase,
                  expectedBy: expectedBy.toISOString(),
                  daysRemaining,
                  overdue: daysRemaining < 0,
                  priority: m.priority,
                };
                break; // first incomplete milestone only
              }
            }

            // ── DataLog: last entry ───────────────────────────────────────────
            let lastDataLogEntry = null;
            let lastUpdatedBy = null;
            try {
              const logSnap = await raceDoc.ref
                .collection("dataLog")
                .orderBy("ts", "desc")
                .limit(1)
                .get();
              if (!logSnap.empty) {
                const e = logSnap.docs[0].data();
                lastDataLogEntry = e.ts?.toDate?.()?.toISOString() ?? e.ts ?? null;
                lastUpdatedBy = e.by ?? null;
              }
            } catch (_) { /* dataLog may not exist yet */ }

            raceRows.push({
              raceId:     raceDoc.id,
              eventId:    eventDoc.id,
              editionId:  editionDoc.id,
              displayName: `${eventData.nameShort ?? eventData.nameLong ?? "?"} · ${race.name ?? race.distanceKm + "K"}`,
              eventName:  eventData.nameLong ?? eventData.nameShort ?? "",
              countryCode: eventData.countryCode ?? null,
              startDate:  startDate?.toISOString() ?? null,
              dataPhase:  race.dataPhase ?? "announced",
              issueCount: missingFields.length + unresolvedConflicts.length,
              conflictCount: unresolvedConflicts.length,
              missingFields,
              unresolvedConflicts,
              lastDataLogEntry,
              lastUpdatedBy,
              nextMilestone,
            });
          }
        }
      }

      // ── 3. Write adminSummary/raceHealth ─────────────────────────────────────
      await db.doc("adminSummary/raceHealth").set({
        updatedAt: new Date().toISOString(),
        races: raceRows,
      });

      logger.info("rebuildRaceHealth complete", {
        raceCount: raceRows.length,
        triggered: event.params,
      });

    } catch (err) {
      logger.error("rebuildRaceHealth error", err);
      // Don't throw — background trigger failure should not block user writes
    }
  }
);

async function rebuildDashboardUserStats(db) {
  const snap = await db.collection("users").get();
  const now = Date.now();
  const cut30 = now - 30 * 86400000;
  const cut7 = now - 7 * 86400000;
  let active30 = 0;
  let active7 = 0;
  const countryMap = {};

  snap.docs.forEach(doc => {
    const data = doc.data();
    const updated = data.updatedAt || data.createdAt;
    if (updated) {
      const ts = updated.toDate ? updated.toDate().getTime() : new Date(updated).getTime();
      if (ts > cut30) active30++;
      if (ts > cut7) active7++;
    }

    const country =
      data.nationality ||
      data.country ||
      data.profile?.nationality ||
      data.profile?.country ||
      data.ultraProfile?.nationality ||
      "unknown";
    const code = String(country || "unknown").toUpperCase().slice(0, 2);
    countryMap[code] = (countryMap[code] || 0) + 1;
  });

  const countries = Object.entries(countryMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([code, count]) => ({ code, count }));

  const userStats = {
    updatedAt: new Date().toISOString(),
    total: snap.size,
    active30,
    active7,
    countries,
  };

  await db.doc("adminSummary/dashboardState").set({ userStats }, { merge: true });
  return userStats;
}

exports.rebuildDashboardUserStats = onDocumentWritten(
  { document: "users/{uid}", region: "asia-southeast1" },
  async () => {
    try {
      const stats = await rebuildDashboardUserStats(getFirestore());
      logger.info("rebuildDashboardUserStats complete", { total: stats.total });
    } catch (err) {
      logger.error("rebuildDashboardUserStats error", err);
    }
  }
);

async function rebuildDashboardGearRegistry(db) {
  const snap = await db.collection("gearItems").get();
  const byCategory = {};
  let products = 0;
  let withAffiliate = 0;
  let critical = 0;

  snap.docs.forEach(doc => {
    const item = doc.data();
    const category = item.category || "other";
    byCategory[category] = (byCategory[category] || 0) + 1;
    const itemProducts = Array.isArray(item.products) ? item.products : [];
    products += itemProducts.length;
    if (itemProducts.some(p => p.affiliateUrl)) withAffiliate++;
    if (item.checklistPriority === "critical") critical++;
  });

  const total = snap.size;
  const categories = Object.entries(byCategory)
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({ category, count }));

  const gearRegistry = {
    updatedAt: new Date().toISOString(),
    total,
    categories,
    products,
    withAffiliate,
    affiliatePct: total ? Math.round((withAffiliate / total) * 100) : 0,
    critical,
  };

  await db.doc("adminSummary/dashboardState").set({ gearRegistry }, { merge: true });
  return gearRegistry;
}

exports.rebuildDashboardGearRegistry = onDocumentWritten(
  { document: "gearItems/{itemId}", region: "asia-southeast1" },
  async () => {
    try {
      const stats = await rebuildDashboardGearRegistry(getFirestore());
      logger.info("rebuildDashboardGearRegistry complete", { total: stats.total });
    } catch (err) {
      logger.error("rebuildDashboardGearRegistry error", err);
    }
  }
);

exports.rebuildDashboardAggregates = onRequest(
  { region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

    const db = getFirestore();
    try {
      await requireAdmin(req, db, "dashboard", "write");
      const widgetSnap = await db.doc("adminConfig/dashboardWidgets").get();
      const widgets = widgetSnap.exists ? (widgetSnap.data()?.widgets ?? null) : null;
      const [userStats, gearRegistry] = await Promise.all([
        rebuildDashboardUserStats(db),
        rebuildDashboardGearRegistry(db),
      ]);
      if (widgets) {
        await db.doc("adminSummary/dashboardState").set({
          widgets,
          widgetsUpdatedAt: new Date().toISOString(),
        }, { merge: true });
      }
      res.json({ ok: true, widgets, userStats, gearRegistry });
    } catch (err) {
      logger.error("rebuildDashboardAggregates error", err);
      res.status(err.status || 500).json({ error: err.message });
    }
  }
);

// ── appendRecentActivity (HTTP, called from admin client) ────────────────────
function roleHasPermission(roleDef, area, level = "read") {
  if (roleDef?.permissions?.all) return true;
  const value = roleDef?.permissions?.[area] || "none";
  if (value === "write") return true;
  return level === "read" && value === "read";
}

async function requireAdmin(req, db, area = "dashboard", level = "read") {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    const err = new Error("Missing Authorization bearer token");
    err.status = 401;
    throw err;
  }

  const decoded = await getAuth().verifyIdToken(match[1]);
  const userSnap = await db.doc(`users/${decoded.uid}`).get();
  const role = userSnap.exists ? userSnap.data()?.role : null;
  let allowed = role === "admin";
  if (!allowed && role) {
    const permSnap = await db.doc("adminConfig/permissions").get();
    const roleDef = permSnap.exists ? permSnap.data()?.roles?.[role] : null;
    allowed = roleHasPermission(roleDef, area, level);
  }
  if (!allowed) {
    const err = new Error("Permission denied");
    err.status = 403;
    throw err;
  }
  return { ...decoded, role };
}

// requireAuth: verify a Firebase ID token for ANY signed-in user (not admin-gated).
// Used by per-user integration endpoints (Strava connect/disconnect).
async function requireAuth(req) {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    const err = new Error("Missing Authorization bearer token");
    err.status = 401;
    throw err;
  }
  return await getAuth().verifyIdToken(match[1]);
}

// Admin-only endpoint to append a dataLog entry to the ring buffer (non-blocking)
// Body: { raceId, displayName, action, field, by, note }
exports.appendRecentActivity = onRequest(
  { region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

    try {
      const db = getFirestore();
      const adminUser = await requireAdmin(req, db, "activity", "write");
      const { raceId, displayName, action, field, by, note } = req.body;

      const entry = {
        ts: new Date().toISOString(),
        raceId: raceId ?? "",
        displayName: displayName ?? "",
        action: action ?? "updated",
        field: field ?? null,
        by: by ?? adminUser.email ?? adminUser.uid ?? "admin",
        note: note ?? null,
      };

      // Ring buffer: read, append, trim to 50, write back
      const ref = db.doc("adminSummary/recentActivity");
      const snap = await ref.get();
      const existing = snap.exists ? (snap.data()?.entries ?? []) : [];
      const updated = [entry, ...existing].slice(0, 50);

      await ref.set({ entries: updated });
      res.json({ ok: true });
    } catch (err) {
      logger.error("appendRecentActivity error", err);
      res.status(err.status || 500).json({ error: err.message });
    }
  }
);

// ── askCoach ──────────────────────────────────────────────────────────────────
async function enforceCoachRateLimit(db, uid, now = new Date()) {
  const ref = db.doc(`coachRateLimits/${uid}`);
  const dayKey = localDateParts(now).dateKey;
  await db.runTransaction(async transaction => {
    const snap = await transaction.get(ref);
    const data = snap.exists ? snap.data() : {};
    const windowStartedAt = data.windowStartedAt?.toDate?.() ?? new Date(0);
    const resetWindow = now - windowStartedAt >= 10 * 60 * 1000;
    const windowCount = resetWindow ? 0 : Number(data.windowCount ?? 0);
    const dailyCount = data.dayKey === dayKey ? Number(data.dailyCount ?? 0) : 0;
    if (windowCount >= 30 || dailyCount >= 300) {
      const err = new Error("Coach request limit reached. Please try again later.");
      err.status = 429;
      throw err;
    }
    transaction.set(ref, {
      uid,
      dayKey,
      dailyCount: dailyCount + 1,
      windowStartedAt: resetWindow ? now : windowStartedAt,
      windowCount: windowCount + 1,
      updatedAt: now,
    }, { merge: true });
  });
}

async function loadCoachEvidence(db, uid, planningContext) {
  const since = new Date(Date.now() - 28 * 86400000);
  const [profileSnap, weeksSnap, sessionsSnap, racesSnap, plansSnap] = await Promise.all([
    db.doc(`users/${uid}/ultraProfile/data`).get(),
    db.collection(`users/${uid}/weeklySignals`).orderBy("weekId", "desc").limit(8).get(),
    db.collection(`users/${uid}/sessionSignals`).where("date", ">=", since).orderBy("date", "desc").limit(100).get(),
    db.collection(`users/${uid}/races`).orderBy("raceDate", "asc").limit(30).get(),
    db.collection(`users/${uid}/coachPlans`).where("status", "==", "active").limit(10).get(),
  ]);
  const rows = snap => snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  const activePlans = rows(plansSnap).sort((a, b) =>
    (b.activatedAt?.toDate?.()?.getTime?.() ?? 0) - (a.activatedAt?.toDate?.()?.getTime?.() ?? 0)
  );
  const currentWeekId = getIsoWeekId(new Date());
  return buildCoachEvidenceBundle({
    profile: profileSnap.exists ? profileSnap.data() : null,
    weeks: rows(weeksSnap),
    // Personal beta: every ZenX sessionSignal is eligible for Coach evidence.
    sessions: rows(sessionsSnap),
    races: rows(racesSnap),
    activePlan: activePlans.find(plan => plan.weekId === currentWeekId) ?? activePlans[0] ?? null,
    planningContext,
    now: new Date(),
  });
}

exports.askCoach = onRequest(
  { secrets: [anthropicKey], region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
    try {
      const user = await requireAuth(req);
      const db = getFirestore();
      await enforceCoachRateLimit(db, user.uid);
      const messages = sanitizeMessages(req.body?.messages);
      const lang = req.body?.lang === "vi" ? "vi" : "en";
      const planningContextJson = req.body?.planningContext && typeof req.body.planningContext === "object"
        ? JSON.stringify(req.body.planningContext)
        : "";
      const planningContext = planningContextJson && planningContextJson.length <= 6000
        ? JSON.parse(planningContextJson)
        : null;
      const evidence = await loadCoachEvidence(db, user.uid, planningContext);
      const system = buildCoachSystem(evidence, lang);
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key":    anthropicKey.value(),
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: COACH_CHAT_MODEL,
          max_tokens: 4096,
          system,
          messages,
          output_config: { format: { type: "json_schema", schema: COACH_RESPONSE_SCHEMA } },
        }),
      });
      const data = await response.json();
      if (!response.ok || data.error) {
        const message = anthropicErrorMessage(data, `Anthropic HTTP ${response.status}`);
        logger.error("askCoach upstream error", { status: response.status, message, error: data.error ?? null });
        return res.status(response.status || 500).json({ error: message });
      }
      logger.info("askCoach usage", { stop_reason: data.stop_reason, usage: data.usage });
      if (data.stop_reason === "max_tokens") {
        return res.status(502).json({ error: "Coach response was cut off. Please try again." });
      }
      const structured = parseCoachResponse(data);
      res.json({
        ...structured,
        _meta: {
          model: COACH_CHAT_MODEL,
          evidenceVersion: evidence.version,
          evidenceAsOf: evidence.asOf,
          currentWeekId: evidence.currentWeekId,
          dataQuality: evidence.dataQuality,
        },
      });
    } catch (err) {
      logger.error("askCoach error", err);
      res.status(err.status || 500).json({ error: err.message });
    }
  }
);

// ── generatePlan ──────────────────────────────────────────────────────────────
exports.generatePlan = onRequest(
  { secrets: [anthropicKey], region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    try {
      const { system, messages, prompt, max_tokens = 1500 } = req.body;
      const safeMessages = Array.isArray(messages)
        ? messages
            .filter(m => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string" && m.content.trim())
            .map(m => ({ role: m.role, content: m.content.trim() }))
        : [];
      const planMessages = safeMessages.length > 0
        ? safeMessages
        : [{
            role: "user",
            content: typeof prompt === "string" && prompt.trim()
              ? prompt.trim()
              : "Generate a structured weekly training plan using only the engine outputs and constraints in the system prompt.",
          }];
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key":    anthropicKey.value(),
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({ model: COACH_PLAN_MODEL, max_tokens, system, messages: planMessages }),
      });
      const data = await response.json();
      if (!response.ok || data.error) {
        const message = anthropicErrorMessage(data, `Anthropic HTTP ${response.status}`);
        logger.error("generatePlan upstream error", { status: response.status, message, error: data.error ?? null });
        return res.status(response.status || 500).json({ error: message });
      }
      res.json(data);
    } catch (err) {
      logger.error("generatePlan error", err);
      res.status(500).json({ error: err.message });
    }
  }
);

// ── getWeather ────────────────────────────────────────────────────────────────
exports.getWeather = onRequest(
  { secrets: [openWeatherKey], region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");

    const { city, raceDate } = req.query;
    if (!city) return res.status(400).json({ error: "city is required" });

    const apiKey  = openWeatherKey.value();
    const baseUrl = "https://api.openweathermap.org/data/2.5";
    const units   = "metric";

    const now       = new Date();
    const raceDt    = raceDate ? new Date(raceDate) : null;
    const daysUntil = raceDt
      ? Math.round((raceDt.setHours(12, 0, 0, 0) - now.getTime()) / 86400000)
      : null;

    try {
      const url = `${baseUrl}/forecast?q=${encodeURIComponent(city)}&units=${units}&appid=${apiKey}`;
      const raw = await fetch(url);
      if (!raw.ok) {
        const txt = await raw.text();
        if (raw.status === 404) return res.status(404).json({ error: "city_not_found", city });
        throw new Error(`OWM forecast ${raw.status}: ${txt}`);
      }
      const data = await raw.json();
      const list = data.list ?? [];

      const useRaceDate = daysUntil !== null && daysUntil >= 0 && daysUntil <= 5;
      let targetEntries;
      let mode;

      if (useRaceDate) {
        const noonTs = raceDt.getTime();
        const sorted = [...list].sort((a, b) =>
          Math.abs(a.dt * 1000 - noonTs) - Math.abs(b.dt * 1000 - noonTs)
        );
        targetEntries = sorted.slice(0, 8);
        mode = "forecast";
      } else {
        targetEntries = list.slice(0, 8);
        mode = "current";
      }

      const temps   = targetEntries.map(e => e.main?.temp ?? 25);
      const minTemp = Math.round(Math.min(...temps) * 10) / 10;
      const maxTemp = Math.round(Math.max(...temps) * 10) / 10;
      const avgTemp = Math.round((temps.reduce((s, v) => s + v, 0) / temps.length) * 10) / 10;

      logger.info("getWeather", { city, mode, daysUntil, minTemp, maxTemp });

      res.json({
        mode,
        daysUntil,
        summary: { minTemp, maxTemp, avgTemp },
        data,
      });

    } catch (err) {
      logger.error("getWeather error", { city, err: err.message });
      if (err.message.includes("404")) {
        return res.status(404).json({ error: "city_not_found", city });
      }
      res.status(500).json({ error: err.message });
    }
  }
);

// ── generatePostRacePlan ──────────────────────────────────────────────────────
exports.generatePostRacePlan = onRequest(
  { secrets: [anthropicKey], region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST")   return res.status(405).json({ error: "Method Not Allowed" });

    try {
      const { raceOutcome, athlete, weekly, lang } = req.body;
      if (!raceOutcome) return res.status(400).json({ error: "raceOutcome required" });

      const isVi = lang === "vi";

      const systemPrompt = `You are ZenX Ultra AI Coach generating a POST-RACE RECOVERY AND RETURN-TO-TRAINING PLAN.

Philosophy: "System over Emotion" · "Stillness in Motion"
Respond in ${isVi ? "Vietnamese" : "English"}.

CRITICAL RULES:
- Base ALL recommendations on the race outcome data provided below.
- Acknowledge what happened (finish, DNF, DNS) before prescribing anything.
- Recovery timeline MUST match race distance and athlete health status.
- Be specific: days, intensities, volume targets.
- Flag any injury or health signals FIRST.
- Do NOT fabricate data. If data is missing, note it.

RACE OUTCOME:
- Race: ${raceOutcome.raceName ?? "Unknown race"}
- Distance: ${raceOutcome.raceDistanceKm ?? "N/A"}km · D+: ${raceOutcome.raceVerticalM ?? "N/A"}m
- Status: ${raceOutcome.status?.toUpperCase() ?? "UNKNOWN"}
${raceOutcome.status === "completed" ? `
- Official Finish Time: ${raceOutcome.officialFinishTime ?? "not recorded"}
- Health Status Post-Race: ${raceOutcome.healthStatus ?? "not recorded"}
- Fueling Assessment: ${raceOutcome.fuelingAssessment ?? "not recorded"}
- Injury Notes: ${raceOutcome.injuryNotes ?? "none"}
- Rating: ${raceOutcome.rating ?? "not rated"} / 5
- Notes: ${raceOutcome.notes ?? "none"}` : ""}
${raceOutcome.status === "dnf" ? `
- DNF at km: ${raceOutcome.dnfKm ?? "unknown"}
- Root Cause: ${raceOutcome.dnfRootCause ?? "not specified"}
- DNF Notes: ${raceOutcome.dnfNotes ?? "none"}` : ""}
${raceOutcome.status === "dns" ? `
- DNS Reason: ${raceOutcome.dnsReason ?? "not specified"}
- DNS Notes: ${raceOutcome.dnsNotes ?? "none"}` : ""}

ATHLETE ENGINE OUTPUTS:
- Adaptation Capacity: ${athlete?._features?.adaptationCapacityScore ?? "N/A"} / 100
- Fatigue Tolerance: ${athlete?._features?.fatigueTolerance ?? "N/A"} / 100
- Injury Risk Sensitivity: ${athlete?._features?.injuryRiskSensitivity ?? "N/A"} / 100
- Level: ${athlete?.experience?.level ?? "N/A"} · Training age: ${athlete?.experience?.trainingAge ?? "N/A"}yr

LAST TRAINING WEEK:
- Volume: ${weekly?.totalDistance ?? "N/A"}km · Vertical: ${weekly?.totalVertical ?? "N/A"}m
- Readiness: ${weekly?._features?.overallWeeklyReadiness ?? "N/A"} / 100

OUTPUT FORMAT  -  return exactly this structure:

## POST-RACE PLAN · ${raceOutcome.raceName ?? "RACE"}

### OUTCOME ASSESSMENT
[2-3 sentences acknowledging what happened, citing specific data points]

### HEALTH & INJURY FLAGS
[List any flags from health status or injury notes. If none: "No immediate flags."]

### RECOVERY TIMELINE
**Week 1 (Complete Rest):** [specific guidance]
**Week 2 (Active Recovery):** [specific guidance  -  light movement, no running]
**Week 3 (Return-to-Run):** [specific volume + intensity targets]
**Week 4 (Build-back):** [targets if no flags, or extended recovery if injured]

### NEXT RACE READINESS
- Earliest return to full training: [timeframe]
- Next race recommendation: [type + distance range]
- Key focus before next race: [1-2 specific items based on outcome]

### COACH NOTE
[1-2 sentences citing at least one specific data point from outcome.]`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type":      "application/json",
          "x-api-key":         anthropicKey.value(),
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model:      "claude-sonnet-5-5",
          max_tokens: 1500,
          system:     systemPrompt,
          messages: [{
            role:    "user",
            content: isVi
              ? `Tạo kế hoạch phục hồi sau race "${raceOutcome.raceName ?? "race"}".`
              : `Generate the post-race recovery plan for "${raceOutcome.raceName ?? "this race"}".`,
          }],
        }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        logger.error("generatePostRacePlan anthropic error", errBody);
        return res.status(502).json({ error: errBody?.error?.message ?? `Anthropic HTTP ${response.status}` });
      }

      const data = await response.json();
      const text = data.content?.[0]?.text;
      if (!text) return res.status(502).json({ error: "Empty response from model" });

      res.json({ content: [{ type: "text", text }] });

    } catch (err) {
      logger.error("generatePostRacePlan error", err);
      res.status(500).json({ error: err.message });
    }
  }
);

// ── extractRaceData ───────────────────────────────────────────────────────────
exports.extractRaceData = onRequest(
  { secrets: [anthropicKey], region: "asia-southeast1", timeoutSeconds: 120, memory: "512MiB" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST")   return res.status(405).json({ error: "Method Not Allowed" });

    try {
      const { text, knownItemIds, knownCountries = [], images = [], mode = "race" } = req.body;
      if (!text && (!images || images.length === 0)) {
        return res.status(400).json({ error: "text or images required" });
      }
      await requireAdmin(req, getFirestore(), "import", "write");

      const cpPrompt = "You are a JSON extraction API. Output ONLY a raw JSON array. No text before, no text after, no markdown fences, no explanation. Start your response with [ and end with ].\n\nExtract checkpoint data from the cut-off table.\n\nEach object: { \"id\": \"cp_000\", \"code\": \"START\", \"name\": null, \"order\": 0, \"distanceFromStartKm\": 0, \"segmentDistanceKm\": 0, \"segmentElevGain\": null, \"segmentElevLoss\": null, \"cumulativeElevGain\": null, \"cumulativeElevLoss\": null, \"cutoffArrivalDatetime\": null, \"cutoffDepartureDatetime\": null, \"hasDroppingBag\": false, \"hasRealFood\": false, \"hasServices\": false, \"assistanceAllowed\": true, \"services\": [], \"lat\": null, \"lon\": null, \"elevationM\": null, \"dataSource\": \"ai_parsed\" }\n\nRules:\n- id: cp_ + 3-digit index (cp_000, cp_001...)\n- code: use sequential CP1/CP2... unless source clearly labels differently (A1/W4/etc). Never invent W-prefix from service count.\n- order: 0=START, ascending, last=FINISH\n- distanceFromStartKm: cumulative km from start\n- segmentDistanceKm: distance from previous CP (column 'from last CP/WS', 'inter', 'segment')\n- cutoffArrivalDatetime: ONLY from columns named Cut Off/Cutoff/Barrier/Time limit. NEVER Fastest or Slowest. null if empty.\n- ELEVATION RULES: read column name. Has 'from last CP', 'from last WS', 'from prev', 'segment', 'inter' = per-segment, set segmentElevGain/segmentElevLoss directly (copy value as-is). Has 'cumulative' or 'total' = set cumulativeElevGain/cumulativeElevLoss. Bare 'Elevation Gain/Loss' no qualifier: increasing values = cumulative, fluctuating = per-segment.\n- segmentElevGain: fill directly if per-segment source. null if cumulative source.\n- segmentElevLoss: fill directly if per-segment source. null if cumulative source.\n- cumulativeElevGain: fill if cumulative source. null if per-segment source.\n- cumulativeElevLoss: fill if cumulative source. null if per-segment source.\n- services[]: array of canonical service IDs present at this CP. Map from any service description:\n  \"aid_station\"  -  basic aid, water, electrolyte (Aid-station, Ravitaillement)\n  \"aid_station_warm_meal\"  -  hot food, soup, rice, pasta, real food (Aid-station with warm meal, Repas chaud)\n  \"drop_bag\"  -  spare bag / drop bag (Spare bag, Sac de depot)\n  \"rest_area\"  -  cot, mat, rest area (Rest area, Espace repos)\n  \"medical\"  -  medical, emergency, doctor (Emergency, Medical)\n  \"naak_products\"  -  commercial nutrition gels/bars (Naak, Nutrition produits)\n  \"organisation_bus\"  -  transport out (Organisation bus, Bus)\n  \"wc\"  -  toilets (WC, Toilettes)\n  \"drink_supply\"  -  water/drink only, no food (Drink supply, Eau)\n- hasRealFood: true if services contains \"aid_station_warm_meal\"\n- hasDroppingBag: true if services contains \"drop_bag\"\n- hasServices: true if services array is non-empty\n- Services column with number (+3, +5) means that many services  -  try to identify from context or icons. If only a count with no details, set hasServices:true but leave services:[]\n- CRITICAL: output ONLY the JSON array, nothing else";

      const countryRegistry = Array.isArray(knownCountries)
        ? knownCountries
            .filter(c => c && (c.code || c.id))
            .map(c => ({
              code: String(c.code || c.id).toUpperCase(),
              name: c.name || c.nameEn || c.code || c.id,
              nameEn: c.nameEn || c.name || c.code || c.id,
              continentId: c.continentId || null,
              aliases: Array.isArray(c.aliases) ? c.aliases.filter(Boolean).slice(0, 12) : [],
            }))
            .slice(0, 300)
        : [];
      const countryCodeOptions = countryRegistry.length
        ? countryRegistry.map(c => c.code).join("|") + "|null"
        : "null";
      const countryRegistryText = countryRegistry.length
        ? JSON.stringify(countryRegistry)
        : "[]";

      const racePrompt = "You are a race data extraction AI for ZenX Ultra.\n\nExtract race information and return ONLY valid JSON. No preamble, no markdown, no explanation.\n\nSchema: { \"raceEvent\": { \"id\": \"slug\", \"nameShort\": \"VMM\", \"nameLong\": \"Full name\", \"countryCode\": \"" + countryCodeOptions + "\", \"countryName\": \"Vietnam\", \"regionId\": \"tay_bac|bac_trung_bo|dong_bac|tay_nguyen|duyen_hai|other\", \"location\": \"City, Province\", \"organizer\": \"Name\", \"orgCode\": \"slug\", \"website\": null, \"typicalMonth\": null, \"difficultyTier\": \"B|A|S|SS\", \"tags\": [], \"characterNotes\": \"\" }, \"edition\": { \"editionId\": \"vmm_2026\", \"displayName\": \"VMM 2026\", \"announcedDate\": null, \"eventStartDate\": \"YYYY-MM-DD\", \"eventEndDate\": \"YYYY-MM-DD\", \"status\": \"announced\", \"postponedFrom\": null, \"notes\": null, \"raceBookVersion\": \"v1\" }, \"distances\": [{ \"key\": \"100k\", \"distanceKm\": 100, \"elevationGain\": 5000, \"totalCutoffHrs\": 28, \"terrainType\": \"technical\", \"isMultiDay\": false, \"mandatoryGear\": [], \"recommendedGear\": [] }], \"confidence\": { \"overall\": 75, \"notes\": \"\", \"reviewRequired\": false }, \"evidence\": { \"sourceType\": \"poster|race_book|website_text|unknown\", \"sourceLabel\": \"visible title or document name\", \"fieldEvidence\": [{ \"field\": \"edition.eventStartDate\", \"value\": \"YYYY-MM-DD\", \"sourceText\": \"short copied phrase\", \"confidence\": 0.0, \"reviewRequired\": false }] } }\n\nCountry registry source of truth:\n" + countryRegistryText + "\n\nRules:\n- Evidence is mandatory for dates, distances, elevationGain, totalCutoffHrs, countryCode, organizer and raceBookVersion when present. Keep sourceText short.\n- Mark reviewRequired true for any field inferred from layout, icon, filename, weak OCR or conflicting source text.\n- countryCode MUST be one of the codes in Country registry source of truth, or null if the country cannot be confidently matched.\n- Use country name, English name, aliases, location text, and event title to match against the registry. Do not invent country codes.\n- Never infer a country from a 2-letter substring inside a word. Example: CH is Switzerland only, never China.\n- countryName should be copied from the matched registry entry when countryCode is matched.\n- Always include edition.eventStartDate when a race date is present. Use edition.eventEndDate only when the source has an end date; otherwise repeat eventStartDate.\n- Do not fill checkpoints here. Checkpoints and service icon tables belong to checkpoint/service import modes.\n\nKnown gear itemIds: " + (knownItemIds || "headlamp, backup_headlamp, emergency_blanket, whistle, first_aid_kit, phone, gps_watch, jacket, hydration_vest, trekking_pole");

      const gearPrompt = "You are a JSON extraction API for race mandatory/recommended gear matrices. Output ONLY a raw JSON object. No markdown, no explanation.\n\nExtract the official gear list from the provided image/text/PDF-rendered image. Preserve the matrix shape across all race distances.\n\nSchema: { \"sourceLabel\": \"official document label\", \"rows\": [{ \"section\": \"mandatory|recommended|mandatory_hot|mandatory_cold|recommended_hot|recommended_cold\", \"item\": \"source item text in English if present\", \"sourceText\": \"full original row text\", \"penaltyType\": \"dsq|time|warn\", \"conditionTag\": null, \"officialNote\": null, \"officialNoteVi\": null, \"races\": { \"70km\": true, \"50km\": \"1.0L\", \"21km\": true, \"10km\": false } }], \"footnotes\": { \"1\": \"note text\" }, \"confidence\": { \"overall\": 0, \"notes\": \"\" } }\n\nRules:\n- Return one row per gear requirement, not one row per race.\n- `races` keys MUST copy the distance/column labels from the source table, e.g. \"100M\", \"100KM\", \"70km\", \"50km\", \"21km\", \"10km\".\n- Cell values: true for checkmark/required, false for blank/not required, or exact text for quantities/variants such as \"0.5L\", \"1.0L\", \"200 kcal/hour\".\n- section: use recommended for Recommended Kit. Use mandatory_hot / mandatory_cold when the document is explicitly hot/cold/bad-weather kit.\n- penaltyType: DSQ/Huy ket qua/disqualification => \"dsq\". Time penalty => \"time\". Warning => \"warn\". If blank but section is mandatory, use \"dsq\".\n- Do NOT invent product/brand recommendations. This is official requirement extraction only.\n- item text should be normalized enough for Gear Registry matching, but sourceText must preserve the official row wording.\n- Copy footnotes and row notes into officialNote/officialNoteVi when clearly attached to a row. Otherwise keep them in footnotes.\n- Known Gear Registry itemIds for reference only. Prefer source item text over guessing itemId. Known itemIds: " + (knownItemIds || "[]");

      const servicePrompt = "You are a JSON extraction API for trail race checkpoint service images. Output ONLY a raw JSON array. No markdown, no explanation.\n\nExtract service availability from official checkpoint/service images, icons, legends, or aid-station tables. This mode is for non-UTMB races where service details may be shown as icons instead of +2/+5 service counts.\n\nEach object: { \"code\": \"CP1\", \"name\": \"Checkpoint name\", \"order\": null, \"distanceFromStartKm\": null, \"services\": [\"aid_station\"], \"hasServices\": true, \"hasRealFood\": false, \"hasDroppingBag\": false, \"assistanceAllowed\": true, \"serviceRaw\": \"original visible text/icons\", \"evidence\": { \"sourceText\": \"short copied label from image\", \"confidence\": 0.0, \"notes\": \"why this mapping was chosen\" } }\n\nCanonical services:\n- \"aid_station\" - basic aid, snacks, fruit, electrolyte, general refreshment\n- \"aid_station_warm_meal\" - hot/real food, meal, soup, rice, pasta, cháo, cơm, mì\n- \"drop_bag\" - drop bag, baggage, personal bag, bag drop\n- \"rest_area\" - rest/sleep area, cot, tent rest\n- \"medical\" - medical, first aid, doctor, emergency\n- \"naak_products\" - commercial nutrition gels/bars such as Naak\n- \"organisation_bus\" - bus, evacuation, transport out\n- \"wc\" - toilets, restroom, WC\n- \"drink_supply\" - water/drink only, hydration only\n\nRules:\n- Return one row per checkpoint/service station visible in the source.\n- Use source checkpoint code if visible. Otherwise use null for code and preserve name.\n- Do not invent distances or cutoffs. Only fill distanceFromStartKm when visible in the service image/table.\n- Map icons by legend when present. If icon meaning is ambiguous, leave services empty, set hasServices true only if it is clearly a service station, and explain in evidence.notes.\n- hasRealFood is true only for real/hot/substantial food. Water/banana/snack-only is not real food.\n- hasDroppingBag is true only when drop bag/baggage/personal bag is explicitly present.\n- assistanceAllowed should be false only if the source clearly says no assistance/support crew.\n- evidence.confidence is 0..1 and should be lower for inferred icon mappings.\n- CRITICAL: output ONLY the JSON array, nothing else";

      const systemPrompt = mode === "checkpoints"
        ? cpPrompt
        : mode === "gear_matrix"
          ? gearPrompt
          : mode === "service_image"
            ? servicePrompt
            : racePrompt;

      function detectMediaType(b64) {
        if (!b64) return "image/jpeg";
        const h = b64.substring(0, 12);
        if (h.startsWith("iVBORw"))  return "image/png";
        if (h.startsWith("/9j/"))    return "image/jpeg";
        if (h.startsWith("R0lGOD")) return "image/gif";
        if (h.startsWith("UklGR"))  return "image/webp";
        return "image/jpeg";
      }

      const userContent = [];
      for (const img of images) {
        if (typeof img === "string" && img.length > 0) {
          userContent.push({ type: "image", source: { type: "base64", media_type: detectMediaType(img), data: img } });
        } else if (img && img.base64) {
          userContent.push({ type: "image", source: { type: "base64", media_type: img.mediaType || detectMediaType(img.base64), data: img.base64 } });
        }
      }
      const textContent = text && text.trim()
        ? (mode === "checkpoints" ? ("Context: " + text) : mode === "gear_matrix" ? ("Extract gear matrix from:\n\n" + text) : mode === "service_image" ? ("Extract checkpoint services from:\n\n" + text) : ("Extract race data from:\n\n" + text))
        : (mode === "checkpoints" ? "Extract all checkpoint data from the image(s)." : mode === "gear_matrix" ? "Extract the mandatory/recommended gear matrix from the image(s)." : mode === "service_image" ? "Extract all checkpoint service information from the image(s)." : "Extract all race data from the image(s).");
      userContent.push({ type: "text", text: textContent });

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": anthropicKey.value(), "anthropic-version": "2023-06-01" },
        body: JSON.stringify({
          model: "claude-sonnet-5-5",
          max_tokens: mode === "checkpoints" ? 8000 : mode === "gear_matrix" ? 6000 : mode === "service_image" ? 6000 : 2500,
          system: systemPrompt,
          messages: [{ role: "user", content: userContent }],
        }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        logger.error("extractRaceData anthropic error", errBody);
        return res.status(502).json({ error: errBody.error ? errBody.error.message : ("Anthropic HTTP " + response.status) });
      }

      const data = await response.json();
      const rawText = data.content && data.content[0] ? data.content[0].text : "";
      logger.info("extractRaceData", { mode, chars: rawText.length, first100: rawText.slice(0, 100) });

      const firstArr = rawText.indexOf("[");
      const firstObj = rawText.indexOf("{");
      let clean;
      if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
        const last = rawText.lastIndexOf("]");
        clean = last > firstArr ? rawText.slice(firstArr, last + 1) : rawText;
      } else if (firstObj !== -1) {
        const last = rawText.lastIndexOf("}");
        clean = last > firstObj ? rawText.slice(firstObj, last + 1) : rawText;
      } else {
        clean = rawText.trim();
      }

      let parsed;
      try {
        parsed = JSON.parse(clean);
      } catch (parseErr) {
        logger.error("extractRaceData non-JSON", { mode, rawLen: rawText.length, cleanLast100: clean.slice(-100), err: parseErr.message });
        return res.status(502).json({ error: "Model returned non-JSON response", raw: rawText.slice(0, 500), cleanLast100: clean.slice(-100) });
      }

      const finalClean = JSON.stringify(parsed);
      res.json({ result: finalClean, text: finalClean });

    } catch (err) {
      logger.error("extractRaceData error", err);
      res.status(err.status || 500).json({ error: err.message });
    }
  }
);

// ════════════════════════════════════════════════════════════════════════════
// D4-INT-S1 — Strava OAuth Connect
// stravaConnectStart  → mint state nonce, return authorize URL (Firebase-authed)
// stravaOAuthCallback → exchange code, store tokens (browser redirect target)
// stravaDisconnect    → deauthorize at Strava, clear tokens (Firebase-authed)
// ════════════════════════════════════════════════════════════════════════════

// ── stravaConnectStart ──────────────────────────────────────────────────────
// POST, Firebase-authed. Body: {} . Returns { authorizeUrl }.
// Mints a single-use nonce bound to the caller's uid to defend against CSRF.
exports.stravaConnectStart = onRequest(
  { region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

    try {
      const db = getFirestore();
      const user = await requireAuth(req);

      // Single-use state nonce, bound to uid, short TTL
      const nonce = `${user.uid}_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
      await db.doc(`stravaOAuthState/${nonce}`).set({
        uid: user.uid,
        createdAt: Date.now(),
      });

      const params = new URLSearchParams({
        client_id: STRAVA_CLIENT_ID,
        redirect_uri: STRAVA_REDIRECT_URI,
        response_type: "code",
        approval_prompt: "auto",
        scope: STRAVA_SCOPE,
        state: nonce,
      });
      res.json({ authorizeUrl: `${STRAVA_AUTH_URL}?${params.toString()}` });
    } catch (err) {
      logger.error("stravaConnectStart error", err);
      res.status(err.status || 500).json({ error: err.message });
    }
  }
);

// ── stravaOAuthCallback ─────────────────────────────────────────────────────
// GET. Strava redirects the user's browser here with ?code & ?state (or ?error).
// Not Firebase-authed (it's a browser redirect) — trust comes from the state nonce.
// On success/failure, redirects the browser back to the app Settings page.
exports.stravaOAuthCallback = onRequest(
  { secrets: [stravaSecret], region: "asia-southeast1" },
  async (req, res) => {
    const db = getFirestore();
    const redirectApp = (status, reason) => {
      const qs = new URLSearchParams({ strava: status });
      if (reason) qs.set("reason", reason);
      return res.redirect(302, `${APP_BASE}/?${qs.toString()}`);
    };

    try {
      const { code, state, error: oauthError, scope } = req.query;

      if (oauthError) {
        logger.warn("stravaOAuthCallback denied", { oauthError });
        return redirectApp("denied", String(oauthError));
      }
      if (!code || !state) return redirectApp("error", "missing_params");

      // Verify + consume the state nonce
      const stateRef = db.doc(`stravaOAuthState/${state}`);
      const stateSnap = await stateRef.get();
      if (!stateSnap.exists) return redirectApp("error", "bad_state");

      const { uid, createdAt } = stateSnap.data();
      await stateRef.delete(); // single-use
      if (!uid || Date.now() - (createdAt || 0) > STRAVA_STATE_TTL_MS) {
        return redirectApp("error", "expired_state");
      }

      // Exchange authorization code for tokens
      const tokenRes = await fetch(STRAVA_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: STRAVA_CLIENT_ID,
          client_secret: stravaSecret.value(),
          code,
          grant_type: "authorization_code",
        }),
      });
      const token = await tokenRes.json();
      if (!tokenRes.ok || !token.access_token) {
        logger.error("stravaOAuthCallback token exchange failed", { status: tokenRes.status, token });
        return redirectApp("error", "token_exchange");
      }

      const athlete = token.athlete || {};
      const athleteName = [athlete.firstname, athlete.lastname].filter(Boolean).join(" ").trim() || null;
      const grantedScope = typeof scope === "string" ? scope : STRAVA_SCOPE;
      const nowIso = new Date().toISOString();

      // Tokens → CF-only collection (rules deny all client access)
      await db.doc(`stravaTokens/${uid}`).set({
        provider: "strava",
        accessToken: token.access_token,
        refreshToken: token.refresh_token,
        expiresAt: token.expires_at,        // unix seconds
        scope: grantedScope,
        athleteId: athlete.id ?? null,
        updatedAt: nowIso,
      });

      // Client-visible integration status (no secrets)
      await db.doc(`users/${uid}/integrations/strava`).set({
        provider: "strava",
        connected: true,
        syncEnabled: true,
        athleteId: athlete.id ?? null,
        athleteName,
        scope: grantedScope,
        connectedAt: nowIso,
        lastSyncAt: null,
        lastSyncStatus: null,
        syncCursor: null,
      }, { merge: true });

      logger.info("stravaOAuthCallback connected", { uid, athleteId: athlete.id });
      return redirectApp("connected");
    } catch (err) {
      logger.error("stravaOAuthCallback error", err);
      return redirectApp("error", "server");
    }
  }
);

// ── stravaDisconnect ────────────────────────────────────────────────────────
// POST, Firebase-authed. Deauthorizes at Strava, deletes tokens, flips flags.
// History (already-synced Strava activities) is intentionally PRESERVED.
exports.stravaDisconnect = onRequest(
  { region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

    try {
      const db = getFirestore();
      const user = await requireAuth(req);
      const tokenRef = db.doc(`stravaTokens/${user.uid}`);
      const tokenSnap = await tokenRef.get();

      // Best-effort deauthorize at Strava (don't block local cleanup on failure)
      if (tokenSnap.exists) {
        const accessToken = tokenSnap.data()?.accessToken;
        if (accessToken) {
          try {
            await fetch(STRAVA_DEAUTH_URL, {
              method: "POST",
              headers: { Authorization: `Bearer ${accessToken}` },
            });
          } catch (deauthErr) {
            logger.warn("stravaDisconnect deauthorize failed (continuing)", { uid: user.uid, msg: deauthErr.message });
          }
        }
        await tokenRef.delete();
      }

      await db.doc(`users/${user.uid}/integrations/strava`).set({
        connected: false,
        syncEnabled: false,
        disconnectedAt: new Date().toISOString(),
      }, { merge: true });

      res.json({ ok: true });
    } catch (err) {
      logger.error("stravaDisconnect error", err);
      res.status(err.status || 500).json({ error: err.message });
    }
  }
);

// ════════════════════════════════════════════════════════════════════════════
// D4-INT-S2 — Strava Activity Sync
// stravaSync — POST, Firebase-authed.
//   Reads stravaTokens/{uid} (Admin SDK, CF-only path).
//   Fetches athlete activities from Strava API (cursor-based, max 5 pages/call).
//   Transforms → ZenX activity schema, dedup-aware batch-writes to
//   users/{uid}/activities/{strava_activityId}.
//   Updates users/{uid}/integrations/strava: lastSyncAt, lastSyncStatus, syncCursor.
// ════════════════════════════════════════════════════════════════════════════

const STRAVA_API_BASE   = "https://www.strava.com/api/v3";
const STRAVA_PAGE_SIZE  = 100;   // Strava max per page
const STRAVA_MAX_PAGES  = 5;     // max pages per CF call → 500 activities max per trigger
const STRAVA_SUPPORT_LOOKBACK_DAYS = 14;
const PROVIDER_RANK     = { garmin: 1, coros: 2, suunto: 3, strava: 4, manual: 9, gpx: 9 };

// ── Strava activity type map ─────────────────────────────────────────────────
const STRAVA_TYPE_MAP = {
  Run: "Run", TrailRun: "TrailRun", Walk: "Walk", Hike: "Hike",
  VirtualRun: "VirtualRun", Ride: "Ride", VirtualRide: "VirtualRide",
  Swim: "Swim", WeightTraining: "Strength", Yoga: "Yoga", Workout: "Workout",
};
const STRENGTH_FOCUS_KEYWORDS = [
  ["core", ["core", "abs", "abdominal", "plank", "trunk"]],
  ["legs", ["leg", "legs", "quad", "quads", "squat", "lunge", "hamstring"]],
  ["calves", ["calf", "calves", "soleus", "gastrocnemius"]],
  ["glutes", ["glute", "glutes", "hip thrust", "bridge"]],
  ["posterior_chain", ["posterior", "deadlift", "hinge", "back extension"]],
  ["upper", ["upper", "chest", "shoulder", "back", "pull", "push", "bench", "row"]],
  ["mobility", ["mobility", "stretch", "yoga", "prehab", "rehab", "activation"]],
  ["full_body", ["full body", "full-body", "total body", "circuit"]],
];
function inferStrengthFocusFromText(...parts) {
  const text = parts.filter(Boolean).join(" ").toLowerCase();
  if (!text) return [];
  const focus = [];
  for (const [key, keywords] of STRENGTH_FOCUS_KEYWORDS) {
    if (keywords.some(word => text.includes(word))) focus.push(key);
  }
  return [...new Set(focus)];
}
const STRAVA_NON_DISTANCE_TYPES = new Set(["WeightTraining", "Yoga", "Workout"]);
function isSupportedStravaActivity(a) {
  if (!a?.id || !a?.start_date) return false;
  if ((a.distance ?? 0) > 0) return true;
  return STRAVA_NON_DISTANCE_TYPES.has(a.type);
}
function mergeStravaActivities(target, incoming) {
  const seen = new Set(target.map((a) => String(a.id)));
  let added = 0;
  for (const activity of incoming) {
    const id = String(activity?.id ?? "");
    if (!id || seen.has(id)) continue;
    target.push(activity);
    seen.add(id);
    added++;
  }
  return added;
}

// ── Transform one Strava activity → ZenX schema ──────────────────────────────
function transformStravaActivity(a) {
  const distanceKm     = parseFloat(((a.distance ?? 0) / 1000).toFixed(3));
  const elevationGainM = parseFloat((a.total_elevation_gain ?? 0).toFixed(1));
  const startDate      = a.start_date ?? null;
  const activityType    = STRAVA_TYPE_MAP[a.type] ?? a.type ?? "Unknown";
  const inferredStrengthFocus = activityType === "Strength"
    ? inferStrengthFocusFromText(a.name, a.description)
    : [];

  // dedupeKey: date + time rounded to 5-min + distance bucket 0.1km
  // Absorbs GPS clock skew between devices and minor GPS distance variance.
  let dedupeKey = `unknown_${Math.round(distanceKm * 10)}`;
  if (startDate) {
    const d = new Date(startDate);
    if (!isNaN(d.getTime())) {
      const roundedMin = Math.round(d.getUTCMinutes() / 5) * 5;
      const hh   = String(d.getUTCHours()).padStart(2, "0");
      const mm   = String(roundedMin % 60).padStart(2, "0");
      const yyyy = d.getUTCFullYear();
      const mo   = String(d.getUTCMonth() + 1).padStart(2, "0");
      const dd   = String(d.getUTCDate()).padStart(2, "0");
      dedupeKey  = `${yyyy}${mo}${dd}_${hh}${mm}_${Math.round(distanceKm * 10) / 10}`;
    }
  }

  return {
    provider:       "strava",
    providerId:     String(a.id),
    aiAllowed:      false,         // ALWAYS false — Strava terms prohibit AI/ML use
    attribution:    "Powered by Strava",  // Required by Strava API terms
    distanceKm,
    movingTimeSec:  a.moving_time ?? 0,
    elevationGainM,
    avgHr:          a.average_heartrate ?? null,
    maxHr:          a.max_heartrate ?? null,
    avgCadence:     a.average_cadence ? Math.round(a.average_cadence * 2) : null, // one-foot → steps/min
    calories:       a.calories ?? null,
    startDate,
    startDateLocal: a.start_date_local ?? null,
    activityType,
    name:           a.name ?? "",
    strengthFocus:  inferredStrengthFocus.length ? inferredStrengthFocus : null,
    strengthFocusSource: inferredStrengthFocus.length ? "provider_text_inferred" : null,
    dedupeKey,
    duplicateOf:    null,  // resolved below during dedup
  };
}

exports.stravaSync = onRequest(
  { secrets: [stravaSecret], region: "asia-southeast1" },
  async (req, res) => {
    setCORS(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

    const db = getFirestore();
    let uid;

    try {
      const user = await requireAuth(req);
      uid = user.uid;
    } catch (err) {
      return res.status(401).json({ error: err.message });
    }

    // ── Load integration status ─────────────────────────────────────────────
    const intRef = db.doc(`users/${uid}/integrations/strava`);
    const intSnap = await intRef.get();
    if (!intSnap.exists || !intSnap.data().connected) {
      return res.status(400).json({ error: "Strava not connected" });
    }
    const integration = intSnap.data();
    if (!integration.syncEnabled) {
      return res.status(200).json({ ok: true, message: "syncEnabled is false — skipped", written: 0 });
    }

    // ── Load tokens (CF-only — Admin SDK bypasses rules) ────────────────────
    const tokenSnap = await db.doc(`stravaTokens/${uid}`).get();
    if (!tokenSnap.exists) {
      return res.status(400).json({ error: "Strava token missing — please reconnect" });
    }
    let tokenDoc = tokenSnap.data();

    // ── Refresh access token if expiring within 5 min ───────────────────────
    const nowEpoch = Math.floor(Date.now() / 1000);
    if ((tokenDoc.expiresAt ?? 0) < nowEpoch + 300) {
      try {
        const refreshRes = await fetch(STRAVA_TOKEN_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            client_id:     STRAVA_CLIENT_ID,
            client_secret: stravaSecret.value(),
            grant_type:    "refresh_token",
            refresh_token: tokenDoc.refreshToken,
          }),
        });
        if (!refreshRes.ok) throw new Error(`Token refresh HTTP ${refreshRes.status}`);
        const refreshed = await refreshRes.json();
        tokenDoc = { ...tokenDoc, accessToken: refreshed.access_token, refreshToken: refreshed.refresh_token, expiresAt: refreshed.expires_at };
        await db.doc(`stravaTokens/${uid}`).update({
          accessToken:  refreshed.access_token,
          refreshToken: refreshed.refresh_token,
          expiresAt:    refreshed.expires_at,
          updatedAt:    new Date().toISOString(),
        });
      } catch (err) {
        logger.error("stravaSync token refresh failed", { uid, msg: err.message });
        await intRef.update({ lastSyncAt: FieldValue.serverTimestamp(), lastSyncStatus: "error", lastSyncError: `Token refresh failed: ${err.message}`, lastSyncCount: 0 });
        return res.status(200).json({ ok: false, error: "token_refresh_failed" });
      }
    }

    // ── Fetch activities from Strava ─────────────────────────────────────────
    const syncCursor = integration.syncCursor ?? null; // epoch seconds; null = full history
    const allRaw = [];
    let hasMore = false;

    try {
      for (let page = 1; page <= STRAVA_MAX_PAGES; page++) {
        const params = new URLSearchParams({ per_page: STRAVA_PAGE_SIZE, page });
        if (syncCursor != null) params.set("after", syncCursor);

        const apiRes = await fetch(`${STRAVA_API_BASE}/athlete/activities?${params}`, {
          headers: { Authorization: `Bearer ${tokenDoc.accessToken}` },
        });

        if (apiRes.status === 429) {
          logger.warn("stravaSync rate limited", { uid });
          await intRef.update({ lastSyncAt: FieldValue.serverTimestamp(), lastSyncStatus: "rate_limited", lastSyncError: "Strava rate limit — try again later", lastSyncCount: 0 });
          return res.status(200).json({ ok: false, error: "rate_limited" });
        }
        if (apiRes.status === 401) {
          await intRef.update({ lastSyncAt: FieldValue.serverTimestamp(), lastSyncStatus: "error", lastSyncError: "Token invalid — please reconnect Strava", lastSyncCount: 0 });
          return res.status(200).json({ ok: false, error: "token_invalid" });
        }
        if (!apiRes.ok) throw new Error(`Strava API HTTP ${apiRes.status}`);

        const page_activities = await apiRes.json();
        if (!page_activities.length) break;

        allRaw.push(...page_activities);

        if (page_activities.length < STRAVA_PAGE_SIZE) break; // last page
        if (page === STRAVA_MAX_PAGES) { hasMore = true; break; }
      }

      // Older syncs dropped zero-distance support sessions. A small lookback
      // lets Sync Now recover recent Strength/Yoga/Workout items after this fix.
      if (syncCursor != null) {
        const lookbackAfter = Math.max(
          0,
          Math.floor(Date.now() / 1000) - STRAVA_SUPPORT_LOOKBACK_DAYS * 24 * 60 * 60
        );
        const params = new URLSearchParams({
          per_page: STRAVA_PAGE_SIZE,
          page: 1,
          after: lookbackAfter,
        });
        const supportRes = await fetch(`${STRAVA_API_BASE}/athlete/activities?${params}`, {
          headers: { Authorization: `Bearer ${tokenDoc.accessToken}` },
        });

        if (supportRes.status === 429) {
          logger.warn("stravaSync support lookback rate limited", { uid });
        } else if (supportRes.ok) {
          const recentActivities = await supportRes.json();
          const added = mergeStravaActivities(
            allRaw,
            recentActivities.filter((a) => (a.distance ?? 0) <= 0 && STRAVA_NON_DISTANCE_TYPES.has(a.type))
          );
          if (added > 0) logger.info("stravaSync support lookback recovered activities", { uid, added });
        } else {
          logger.warn("stravaSync support lookback failed", { uid, status: supportRes.status });
        }
      }
    } catch (err) {
      logger.error("stravaSync fetch error", { uid, msg: err.message });
      await intRef.update({ lastSyncAt: FieldValue.serverTimestamp(), lastSyncStatus: "error", lastSyncError: err.message, lastSyncCount: 0 });
      return res.status(200).json({ ok: false, error: "fetch_failed", message: err.message });
    }

    // No new activities
    if (!allRaw.length) {
      await intRef.update({ lastSyncAt: FieldValue.serverTimestamp(), lastSyncStatus: "ok", lastSyncError: null, lastSyncCount: 0 });
      return res.status(200).json({ ok: true, written: 0, skipped: 0, duplicates: 0, hasMore: false });
    }

    // ── Transform + dedup-aware batch write ──────────────────────────────────
    const activities = allRaw
      .filter(isSupportedStravaActivity)
      .map(transformStravaActivity);

    const now = new Date().toISOString();
    let written = 0, skipped = 0, duplicates = 0;
    const CHUNK = 400;

    for (let i = 0; i < activities.length; i += CHUNK) {
      const chunk = activities.slice(i, i + CHUNK);
      const batch = db.batch();
      const secondaryUpdates = []; // mark lower-rank existing docs as duplicateOf

      for (const activity of chunk) {
        const docId = `${activity.provider}_${activity.providerId}`;
        const ref = db.doc(`users/${uid}/activities/${docId}`);

        // 1. Exact doc exists → idempotent re-sync, skip
        const existing = await ref.get();
        if (existing.exists) { skipped++; continue; }

        // 2. Check dedupeKey — find any existing activity with same workout signature
        let duplicateOf = null;
        const dupeSnap = await db.collection(`users/${uid}/activities`)
          .where("dedupeKey", "==", activity.dedupeKey)
          .limit(2)
          .get();

        if (!dupeSnap.empty) {
          const existingDocs = dupeSnap.docs.map(d => ({ id: d.id, ...d.data() }));
          const bestExisting = existingDocs.reduce((best, d) =>
            (PROVIDER_RANK[d.provider] ?? 99) < (PROVIDER_RANK[best.provider] ?? 99) ? d : best
          );
          const existingRank = PROVIDER_RANK[bestExisting.provider] ?? 99;
          const incomingRank = PROVIDER_RANK[activity.provider] ?? 99; // 4 for Strava

          if (existingRank < incomingRank) {
            // Existing is higher priority → mark incoming as duplicate
            duplicateOf = bestExisting.id;
            duplicates++;
          } else {
            // Incoming is higher priority → existing becomes the duplicate
            secondaryUpdates.push({ id: bestExisting.id, duplicateOf: docId });
          }
        }

        batch.set(ref, { ...activity, duplicateOf, syncedAt: now });
        written++;
      }

      await batch.commit();

      // Apply secondary updates outside the batch (update existing lower-rank docs)
      for (const upd of secondaryUpdates) {
        await db.doc(`users/${uid}/activities/${upd.id}`).update({ duplicateOf: upd.duplicateOf });
      }
    }

    // ── Update sync cursor to latest activity start_date ────────────────────
    const latestEpoch = allRaw.reduce((max, a) => {
      const ts = a.start_date ? Math.floor(new Date(a.start_date).getTime() / 1000) : 0;
      return ts > max ? ts : max;
    }, syncCursor ?? 0);

    await intRef.update({
      lastSyncAt:     FieldValue.serverTimestamp(),
      lastSyncStatus: "ok",
      lastSyncError:  null,
      lastSyncCount:  written,
      syncCursor:     latestEpoch > 0 ? latestEpoch : syncCursor,
    });

    logger.info("stravaSync complete", { uid, written, skipped, duplicates, hasMore });
    return res.status(200).json({ ok: true, written, skipped, duplicates, hasMore });
  }
);
