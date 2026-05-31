/**
 * adminSummaryDb.js — v2.0
 * ZenX Ultra · Admin Summary Firestore helpers
 *
 * Performance contract: reads ≤ 2 docs regardless of race count
 * - adminSummary/raceHealth     ← rebuilt on every race write (Cloud Function)
 * - adminSummary/recentActivity ← ring buffer, 50 entries max
 *
 * Non-negotiable rule #19: Dashboard reads ≤ 3 Firestore docs
 */

import { db } from "../../firebase";
import {
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  arrayUnion,
  serverTimestamp,
} from "firebase/firestore";

const RACE_HEALTH_DOC    = "adminSummary/raceHealth";
const RECENT_ACTIVITY_DOC = "adminSummary/recentActivity";
const RING_BUFFER_SIZE   = 50;

// ─── Read helpers ────────────────────────────────────────────────────────────

/**
 * One-time fetch of raceHealth doc
 * Returns { updatedAt, races[] } or null
 */
export async function getRaceHealth() {
  try {
    const snap = await getDoc(doc(db, "adminSummary", "raceHealth"));
    if (!snap.exists()) return null;
    return snap.data();
  } catch (e) {
    console.error("[adminSummaryDb] getRaceHealth error:", e);
    return null;
  }
}

/**
 * One-time fetch of recentActivity doc
 * Returns { entries[] } or null
 */
export async function getRecentActivity() {
  try {
    const snap = await getDoc(doc(db, "adminSummary", "recentActivity"));
    if (!snap.exists()) return null;
    return snap.data();
  } catch (e) {
    console.error("[adminSummaryDb] getRecentActivity error:", e);
    return null;
  }
}

// ─── Realtime subscription helpers ───────────────────────────────────────────

/**
 * Subscribe to raceHealth doc (realtime)
 * Returns unsubscribe function
 *
 * @param {function} callback - called with doc data on each update
 */
export function subscribeRaceHealth(callback) {
  const ref = doc(db, "adminSummary", "raceHealth");
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        callback(snap.data());
      } else {
        // Doc doesn't exist yet — return empty state
        callback({ updatedAt: null, races: [] });
      }
    },
    (err) => {
      console.error("[adminSummaryDb] subscribeRaceHealth error:", err);
      callback({ updatedAt: null, races: [] });
    }
  );
}

/**
 * Subscribe to recentActivity doc (realtime)
 * Returns unsubscribe function
 *
 * @param {function} callback - called with doc data on each update
 */
export function subscribeRecentActivity(callback) {
  const ref = doc(db, "adminSummary", "recentActivity");
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        callback(snap.data());
      } else {
        callback({ entries: [] });
      }
    },
    (err) => {
      console.error("[adminSummaryDb] subscribeRecentActivity error:", err);
      callback({ entries: [] });
    }
  );
}

// ─── Write helpers (client-side ring buffer append) ──────────────────────────

/**
 * Append an entry to the recentActivity ring buffer
 * Called from appendDataLog in adminDb.js — non-blocking
 * Enforces 50-entry cap (rotates oldest)
 *
 * @param {object} entry - { raceId, displayName, action, field, from, to, by, note }
 */
export async function appendActivityEntry(entry) {
  if (!entry || !entry.action) return;

  const ref = doc(db, "adminSummary", "recentActivity");

  try {
    const snap = await getDoc(ref);
    const ts = new Date().toISOString();
    const newEntry = { ...entry, ts };

    if (!snap.exists()) {
      await setDoc(ref, { entries: [newEntry] });
      return;
    }

    const existing = snap.data().entries || [];
    let updated = [newEntry, ...existing]; // prepend newest first
    if (updated.length > RING_BUFFER_SIZE) {
      updated = updated.slice(0, RING_BUFFER_SIZE); // trim oldest
    }

    await updateDoc(ref, { entries: updated });
  } catch (e) {
    // Non-blocking — log but don't throw
    console.warn("[adminSummaryDb] appendActivityEntry failed (non-critical):", e);
  }
}

// ─── Derived helpers ─────────────────────────────────────────────────────────

/**
 * Compute aggregate stats from raceHealth doc
 * @param {object} raceHealth - from subscribeRaceHealth
 */
export function computeDashboardStats(raceHealth) {
  const races = raceHealth?.races || [];
  const total = races.length;
  const issues = races.reduce((s, r) => s + (r.issueCount || 0), 0);
  const conflicts = races.reduce((s, r) => s + (r.conflictCount || 0), 0);
  const gpxDone = races.filter(
    r => r.dataPhase === "gpx_track" || r.dataPhase === "gpx_complete"
  ).length;
  const gpxPct = total ? Math.round((gpxDone / total) * 100) : 0;

  return { total, issues, conflicts, gpxDone, gpxPct };
}

/**
 * Get races with upcoming or overdue milestones, sorted by urgency
 * @param {object} raceHealth
 * @param {number} maxItems
 */
export function getMilestoneAlerts(raceHealth, maxItems = 10) {
  const races = raceHealth?.races || [];
  return races
    .filter(r => r.nextMilestone)
    .sort((a, b) =>
      (a.nextMilestone.daysRemaining ?? 999) - (b.nextMilestone.daysRemaining ?? 999)
    )
    .slice(0, maxItems);
}

// ─── Seed helpers (called from AdminSeedTab) ─────────────────────────────────

/**
 * Seed adminConfig with default values
 * Called once from AdminSeedTab — safe to re-run (overwrites with defaults)
 */
export async function seedAdminConfig() {

  const defaultSystem = {
    defaultLanguage: "vi",
    conflictThresholds: {
      distanceKm: 0.02,
      elevationGain: 0.05,
    },
    affiliateTracking: true,
    maintenanceMode: false,
    seededAt: new Date().toISOString(),
  };

  const defaultMilestones = {
    templates: {
      utmb_world_series: [
        { phase: "race_book",         daysBeforeRace: 60, priority: "high"     },
        { phase: "gpx_track",         daysBeforeRace: 30, priority: "high"     },
        { phase: "gpx_complete",      daysBeforeRace: 14, priority: "medium"   },
        { type: "conflicts_resolved", daysBeforeRace: 7,  priority: "critical" },
        { type: "gear_confirmed",     daysBeforeRace: 3,  priority: "high"     },
      ],
      vts_topas: [
        { phase: "race_book",  daysBeforeRace: 45, priority: "high"   },
        { phase: "gpx_track",  daysBeforeRace: 21, priority: "medium" },
      ],
      default: [
        { phase: "race_book",  daysBeforeRace: 30, priority: "medium" },
        { phase: "gpx_track",  daysBeforeRace: 14, priority: "medium" },
      ],
    },
    seededAt: new Date().toISOString(),
  };

  const defaultDashboardWidgets = {
    widgets: {
      statCards: true, pipelineBar: true, missingData: true,
      milestoneAlerts: true, activityStream: true,
      contributors: false, geography: false,
      userStats: false, gearRegistry: false,
      raceCalendar: false, affiliateStats: false,
    },
    seededAt: new Date().toISOString(),
  };

  await setDoc(doc(db, "adminConfig", "system"),           defaultSystem);
  await setDoc(doc(db, "adminConfig", "milestones"),       defaultMilestones);
  await setDoc(doc(db, "adminConfig", "dashboardWidgets"), defaultDashboardWidgets);

  return { system: defaultSystem, milestones: defaultMilestones, dashboardWidgets: defaultDashboardWidgets };
}

/**
 * Load all adminConfig docs in one go
 * Returns { system, permissions, dataLogConfig, milestones }
 * Missing docs return null (not yet seeded)
 */
export async function loadAllAdminConfig() {
  const docIds = ["system", "permissions", "dataLogConfig", "milestones", "dashboardWidgets"];
  try {
    const snaps = await Promise.all(
      docIds.map(id => getDoc(doc(db, "adminConfig", id)))
    );
    const result = {};
    docIds.forEach((id, i) => {
      result[id] = snaps[i].exists() ? snaps[i].data() : null;
    });
    return result;
  } catch (e) {
    console.error("[adminSummaryDb] loadAllAdminConfig error:", e);
    return { system: null, permissions: null, dataLogConfig: null, milestones: null };
  }
}

/**
 * Save a single adminConfig doc
 * @param {string} configId - "system" | "permissions" | "dataLogConfig" | "milestones"
 * @param {object} data
 * @param {boolean} merge - true = merge, false = overwrite (default)
 */
export async function saveAdminConfig(configId, data, merge = false) {
  try {
    const payload = { ...data, updatedAt: new Date().toISOString() };
    if (merge) {
      await updateDoc(doc(db, "adminConfig", configId), payload);
    } else {
      await setDoc(doc(db, "adminConfig", configId), payload);
    }
  } catch (e) {
    console.error("[adminSummaryDb] saveAdminConfig error:", e);
    throw e;
  }
}