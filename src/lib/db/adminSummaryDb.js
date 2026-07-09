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

import { auth, db } from "../../firebase";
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
const DASHBOARD_STATE_DOC = "adminSummary/dashboardState";
const RING_BUFFER_SIZE   = 50;
const REBUILD_DASHBOARD_AGGREGATES_URL =
  "https://asia-southeast1-zenx-ultra.cloudfunctions.net/rebuildDashboardAggregates";

export const DEFAULT_IMPORT_PROFILES = {
  profiles: {
    utmb_service_counts: {
      id: "utmb_service_counts",
      label: "UTMB service count packages",
      description: "Maps UTMB-style +2..+7 checkpoint service codes to canonical service flags.",
      match: {
        seriesIds: ["utmb_world_series"],
        keywords: ["utmb", "ccc", "occ", "mcc", "tds", "ptl", "sur"],
        serviceCountOnly: true,
      },
      serviceCounts: {
        "+2": {
          label: "+2 Drink / WC / organisation bus",
          services: ["drink_supply", "wc", "organisation_bus"],
          hasServices: true,
          hasRealFood: false,
          hasDroppingBag: false,
        },
        "+3": {
          label: "+3 Aid station / Naak / medical / WC",
          services: ["aid_station", "naak_products", "medical", "wc"],
          hasServices: true,
          hasRealFood: false,
          hasDroppingBag: false,
        },
        "+4": {
          label: "+4 Aid station / Naak / medical / WC / organisation bus",
          services: ["aid_station", "naak_products", "medical", "wc", "organisation_bus"],
          hasServices: true,
          hasRealFood: false,
          hasDroppingBag: false,
        },
        "+5": {
          label: "+5 Warm meal / Naak / medical / rest / WC / organisation bus",
          services: ["aid_station_warm_meal", "naak_products", "medical", "rest_area", "wc", "organisation_bus"],
          hasServices: true,
          hasRealFood: true,
          hasDroppingBag: false,
        },
        "+6": {
          label: "+6 Warm meal / rest / organisation bus / drop bag",
          services: ["aid_station_warm_meal", "naak_products", "medical", "rest_area", "wc", "organisation_bus", "drop_bag"],
          hasServices: true,
          hasRealFood: true,
          hasDroppingBag: true,
        },
        "+7": {
          label: "+7 Full service / drop bag",
          services: ["aid_station_warm_meal", "naak_products", "medical", "rest_area", "wc", "organisation_bus", "drop_bag"],
          hasServices: true,
          hasRealFood: true,
          hasDroppingBag: true,
        },
      },
    },
  },
  seededAt: new Date().toISOString(),
};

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

export function subscribeDashboardState(callback) {
  const ref = doc(db, "adminSummary", "dashboardState");
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        callback(snap.data());
      } else {
        callback({ widgets: null, userStats: null, gearRegistry: null });
      }
    },
    (err) => {
      console.error("[adminSummaryDb] subscribeDashboardState error:", err);
      callback({ widgets: null, userStats: null, gearRegistry: null });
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

  const defaultDataLogConfig = {
    features: {
      "race.field_updated":       { enabled: true, level: "full" },
      "race.field_resolved":      { enabled: true, level: "full" },
      "race.fields_imported":     { enabled: true, level: "summary" },
      "race.gpx_imported":        { enabled: true, level: "summary" },
      "race.checkpoints_written": { enabled: true, level: "summary" },
      "race.gear_updated":        { enabled: true, level: "summary" },
      "race.note_added":          { enabled: true, level: "full" },
      "edition.duplicated":       { enabled: true, level: "minimal" },
    },
    levels: {
      full:    { logFrom: true,  logTo: true,  logNote: true,  logBy: true },
      summary: { logFrom: false, logTo: true,  logNote: true,  logBy: true },
      minimal: { logFrom: false, logTo: false, logNote: false, logBy: true },
    },
    overrides: {},
    seededAt: new Date().toISOString(),
  };

  const defaultAffiliate = {
    status: "planned",
    trackingMode: "server_proxy",
    legalApproved: false,
    partnerProgramEnabled: false,
    dashboardWidgetEnabled: false,
    attributionWindowDays: 30,
    defaultCommissionPct: 0,
    allowedPartnerDomains: [],
    notes: "Server-side affiliate tracking proxy is required before production activation.",
    seededAt: new Date().toISOString(),
  };

  const defaultPermissions = {
    roles: {
      admin: {
        label: "Admin",
        description: "Full system access",
        permissions: { all: true },
      },
      race_data: {
        label: "Race Data",
        description: "Manage race registry, imports, and data quality",
        permissions: {
          dashboard: "read", races: "write", gear: "read", users: "read",
          import: "write", seed: "read", config: "read", activity: "write",
        },
      },
      marketing: {
        label: "Marketing",
        description: "Manage gear and affiliate surfaces",
        permissions: {
          dashboard: "read", races: "read", gear: "write", users: "read",
          import: "none", seed: "none", config: "read", activity: "read",
        },
      },
      partner_rel: {
        label: "Partner Relations",
        description: "Read registry and add partner notes",
        permissions: {
          dashboard: "read", races: "read", gear: "read", users: "none",
          import: "none", seed: "none", config: "read", activity: "read",
        },
      },
      viewer: {
        label: "Viewer",
        description: "Read-only admin access",
        permissions: {
          dashboard: "read", races: "read", gear: "read", users: "none",
          import: "none", seed: "none", config: "read", activity: "read",
        },
      },
    },
    staff: {},
    seededAt: new Date().toISOString(),
  };

  const systemRef = doc(db, "adminConfig", "system");
  const milestonesRef = doc(db, "adminConfig", "milestones");
  const dashboardWidgetsRef = doc(db, "adminConfig", "dashboardWidgets");
  const permissionsRef = doc(db, "adminConfig", "permissions");
  const dataLogConfigRef = doc(db, "adminConfig", "dataLogConfig");
  const importProfilesRef = doc(db, "adminConfig", "importProfiles");
  const affiliateRef = doc(db, "adminConfig", "affiliate");
  const [systemSnap, milestonesSnap, dashboardWidgetsSnap, permissionsSnap, dataLogConfigSnap, importProfilesSnap, affiliateSnap] = await Promise.all([
    getDoc(systemRef),
    getDoc(milestonesRef),
    getDoc(dashboardWidgetsRef),
    getDoc(permissionsRef),
    getDoc(dataLogConfigRef),
    getDoc(importProfilesRef),
    getDoc(affiliateRef),
  ]);

  if (!systemSnap.exists()) await setDoc(systemRef, defaultSystem);
  if (!milestonesSnap.exists()) await setDoc(milestonesRef, defaultMilestones);
  if (!dashboardWidgetsSnap.exists()) await setDoc(dashboardWidgetsRef, defaultDashboardWidgets);
  if (!permissionsSnap.exists()) await setDoc(permissionsRef, defaultPermissions);
  if (!dataLogConfigSnap.exists()) await setDoc(dataLogConfigRef, defaultDataLogConfig);
  if (!importProfilesSnap.exists()) await setDoc(importProfilesRef, DEFAULT_IMPORT_PROFILES);
  if (!affiliateSnap.exists()) await setDoc(affiliateRef, defaultAffiliate);

  const dashboardWidgets = dashboardWidgetsSnap.exists()
    ? dashboardWidgetsSnap.data()
    : defaultDashboardWidgets;
  await setDoc(doc(db, "adminSummary", "dashboardState"), {
    widgets: dashboardWidgets.widgets,
    widgetsUpdatedAt: new Date().toISOString(),
  }, { merge: true });

  return {
    system: systemSnap.exists() ? systemSnap.data() : defaultSystem,
    milestones: milestonesSnap.exists() ? milestonesSnap.data() : defaultMilestones,
    dashboardWidgets,
    permissions: permissionsSnap.exists() ? permissionsSnap.data() : defaultPermissions,
    dataLogConfig: dataLogConfigSnap.exists() ? dataLogConfigSnap.data() : defaultDataLogConfig,
    importProfiles: importProfilesSnap.exists() ? importProfilesSnap.data() : DEFAULT_IMPORT_PROFILES,
    affiliate: affiliateSnap.exists() ? affiliateSnap.data() : defaultAffiliate,
  };
}

/**
 * Load all adminConfig docs in one go
 * Returns { system, permissions, dataLogConfig, milestones }
 * Missing docs return null (not yet seeded)
 */
export async function loadAllAdminConfig() {
  const docIds = ["system", "permissions", "dataLogConfig", "milestones", "dashboardWidgets", "importProfiles", "affiliate"];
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
    return { system: null, permissions: null, dataLogConfig: null, milestones: null, importProfiles: null, affiliate: null };
  }
}

function mergeImportProfilesWithDefaults(config) {
  const incoming = config && typeof config === "object" ? config : {};
  const defaultProfiles = DEFAULT_IMPORT_PROFILES.profiles || {};
  const incomingProfiles = incoming.profiles || {};
  const profiles = { ...incomingProfiles };

  Object.entries(defaultProfiles).forEach(([profileId, defaultProfile]) => {
    const current = profiles[profileId] || {};
    profiles[profileId] = {
      ...defaultProfile,
      ...current,
      match: {
        ...(defaultProfile.match || {}),
        ...(current.match || {}),
      },
      serviceCounts: {
        ...(defaultProfile.serviceCounts || {}),
        ...(current.serviceCounts || {}),
      },
    };
  });

  return {
    ...DEFAULT_IMPORT_PROFILES,
    ...incoming,
    profiles,
  };
}

export async function loadImportProfilesConfig() {
  try {
    const ref = doc(db, "adminConfig", "importProfiles");
    const snap = await getDoc(ref);
    const merged = mergeImportProfilesWithDefaults(snap.exists() ? snap.data() : null);
    if (!snap.exists() || JSON.stringify(snap.data()) !== JSON.stringify(merged)) {
      await setDoc(ref, merged);
    }
    return merged;
  } catch (e) {
    console.error("[adminSummaryDb] loadImportProfilesConfig error:", e);
    return null;
  }
}

/**
 * Load only Dashboard widget config.
 * Keeps AdminDashboardTab inside its ≤3-doc read contract:
 * raceHealth + recentActivity + dashboardWidgets.
 */
export async function loadDashboardWidgetConfig() {
  try {
    const snap = await getDoc(doc(db, "adminSummary", "dashboardState"));
    if (snap.exists() && snap.data()?.widgets) return { widgets: snap.data().widgets };

    const fallback = await getDoc(doc(db, "adminConfig", "dashboardWidgets"));
    if (fallback.exists()) {
      const data = fallback.data();
      await setDoc(doc(db, "adminSummary", "dashboardState"), {
        widgets: data.widgets ?? null,
        widgetsUpdatedAt: new Date().toISOString(),
      }, { merge: true });
      return data;
    }
    return null;
  } catch (e) {
    console.error("[adminSummaryDb] loadDashboardWidgetConfig error:", e);
    return null;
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
      await setDoc(doc(db, "adminConfig", configId), payload, { merge: true });
    } else {
      await setDoc(doc(db, "adminConfig", configId), payload);
    }
    if (configId === "dashboardWidgets") {
      await setDoc(doc(db, "adminSummary", "dashboardState"), {
        widgets: payload.widgets ?? null,
        widgetsUpdatedAt: payload.updatedAt,
      }, { merge: true });
    }
  } catch (e) {
    console.error("[adminSummaryDb] saveAdminConfig error:", e);
    throw e;
  }
}

export async function rebuildDashboardAggregatesAdmin() {
  const user = auth.currentUser;
  if (!user) throw new Error("Admin authentication required");
  const token = await user.getIdToken();
  const res = await fetch(REBUILD_DASHBOARD_AGGREGATES_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({}),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Failed to rebuild dashboard aggregates");
  return json;
}
