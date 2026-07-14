/**
 * StravaConnect.jsx — S2 additions
 *
 * Adds to the existing S1 StravaConnect component:
 * - "Sync Now" button (calls stravaSync CF)
 * - Last sync status display (lastSyncAt, lastSyncStatus, lastSyncCount)
 * - Polling: after sync, re-read integration doc to refresh UI
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * This file is the COMPLETE replacement for StravaConnect.jsx from S1.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { useState, useEffect } from "react";
import { doc, onSnapshot, updateDoc } from "firebase/firestore";
import { db, auth } from "../firebase";
import { useLang } from "../lib/i18n";

const CF_BASE = import.meta.env.VITE_CF_BASE ?? "https://asia-southeast1-zenx-ultra.cloudfunctions.net";

const S = {
  card: {
    background: "var(--z-card)",
    borderRadius: "var(--z-radius-md)",
    border: "1px solid var(--z-border)",
    padding: "var(--z-space-35) var(--z-space-4)",
    display: "flex",
    flexDirection: "column",
    gap: "var(--z-space-3)",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "var(--z-space-3)",
  },
  logoRow: {
    display: "flex",
    alignItems: "center",
    gap: "var(--z-space-25)",
  },
  logoBox: {
    width: 32,
    height: 32,
    borderRadius: "var(--z-radius-md)",
    background: "var(--z-brand-strava)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  title: {
    fontSize: 14,
    fontWeight: 600,
    color: "var(--z-t1)",
    margin: 0,
  },
  subtitle: {
    fontSize: 12,
    color: "var(--z-muted)",
    margin: 0,
  },
  meta: {
    fontSize: 11,
    color: "var(--z-muted)",
    margin: "var(--z-space-1) var(--z-space-0) var(--z-space-0)",
  },
  badge: (connected) => ({
    fontSize: 10,
    fontWeight: 600,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    padding: "var(--z-space-1) var(--z-space-2)",
    borderRadius: "var(--z-radius-sm)",
    background: connected ? "rgba(var(--z-accent-rgb), 0.12)" : "rgba(var(--z-dim-rgb), 0.25)",
    color: connected ? "var(--z-accent)" : "var(--z-dim)",
    flexShrink: 0,
  }),
  syncStatus: {
    fontSize: 11,
    color: "var(--z-muted)",
  },
  syncStatusError: {
    fontSize: 11,
    color: "var(--z-red)",
  },
  btnConnect: {
    background: "var(--z-brand-strava)",
    color: "var(--z-white)",
    border: "none",
    borderRadius: "var(--z-radius-sm)",
    padding: "var(--z-space-25) calc(var(--z-space-4) + var(--z-space-1))",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    minHeight: 36,
    flexShrink: 0,
  },
  btnSync: {
    background: "transparent",
    color: "var(--z-accent)",
    border: "1px solid rgba(var(--z-accent-rgb), 0.3)",
    borderRadius: "var(--z-radius-sm)",
    padding: "var(--z-space-2) var(--z-space-4)",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
    minHeight: 36,
    flexShrink: 0,
  },
  btnSyncing: {
    background: "transparent",
    color: "var(--z-muted)",
    border: "1px solid var(--z-border-muted)",
    borderRadius: "var(--z-radius-sm)",
    padding: "var(--z-space-2) var(--z-space-4)",
    fontSize: 12,
    fontWeight: 600,
    cursor: "not-allowed",
    minHeight: 36,
    flexShrink: 0,
  },
  btnDisconnect: {
    background: "transparent",
    color: "var(--z-red)",
    border: "none",
    borderRadius: "var(--z-radius-sm)",
    padding: "var(--z-space-2) var(--z-space-2)",
    fontSize: 11,
    fontWeight: 600,
    cursor: "pointer",
    minHeight: 36,
    flexShrink: 0,
  },
  toggleRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "var(--z-space-3)",
    borderTop: "1px solid var(--z-border-muted)",
    borderBottom: "1px solid var(--z-border-muted)",
    padding: "var(--z-space-3) var(--z-space-0)",
  },
  toggleLabel: {
    fontSize: 12,
    color: "var(--z-label)",
  },
  toggleHint: {
    display: "block",
    marginTop: "var(--z-space-1)",
    fontSize: 10,
    color: "var(--z-dim)",
  },
  toggle: (on) => ({
    width: 36,
    height: 20,
    borderRadius: "var(--z-radius-lg)",
    background: on ? "var(--z-accent)" : "var(--z-border-muted)",
    border: "none",
    cursor: "pointer",
    position: "relative",
    transition: "background 0.2s",
    flexShrink: 0,
  }),
  toggleThumb: (on) => ({
    position: "absolute",
    top: 3,
    left: on ? 18 : 3,
    width: 14,
    height: 14,
    borderRadius: "50%",
    background: "var(--z-white)",
    transition: "left 0.2s",
  }),
  footer: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "var(--z-space-3)",
    flexWrap: "wrap",
  },
  footerMeta: {
    fontSize: 11,
    color: "var(--z-muted)",
    margin: 0,
  },
  actionGroup: {
    display: "flex",
    alignItems: "center",
    gap: "var(--z-space-2)",
    flexWrap: "wrap",
    justifyContent: "flex-end",
  },
};

// ─── Strava logo SVG ──────────────────────────────────────────────────────────

function StravaLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
      <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169" />
    </svg>
  );
}

// ─── Format sync timestamp ────────────────────────────────────────────────────

function formatSyncTime(ts) {
  if (!ts) return null;
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const now = new Date();
  const diffMin = Math.floor((now - d) / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return d.toLocaleDateString();
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function StravaConnect({ uid }) {
  const { t } = useLang();

  const [integration, setIntegration] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState(null); // { type: "ok"|"error", text }
  const [disconnecting, setDisconnecting] = useState(false);

  // Real-time listener on integration doc
  useEffect(() => {
    if (!uid) return;
    const ref = doc(db, "users", uid, "integrations", "strava");
    const unsub = onSnapshot(
      ref,
      snap => setIntegration(snap.exists() ? snap.data() : null),
      () => setIntegration(null)
    );
    return unsub;
  }, [uid]);

  // ── Connect ────────────────────────────────────────────────────────────────
  const handleConnect = async () => {
    try {
      const idToken = await auth.currentUser.getIdToken();
      const res = await fetch(`${CF_BASE}/stravaConnectStart`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      });
      const { authorizeUrl } = await res.json();
      window.location.href = authorizeUrl;
    } catch {
      setSyncMsg({ type: "error", text: t.integrations?.connectError ?? "Failed to connect" });
    }
  };

  // ── Sync Now ───────────────────────────────────────────────────────────────
  const handleSync = async () => {
    if (syncing) return;
    setSyncing(true);
    setSyncMsg(null);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const res = await fetch(`${CF_BASE}/stravaSync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (data.ok) {
        const count = data.written ?? 0;
        setSyncMsg({
          type: "ok",
          text: count === 0
            ? (t.integrations?.syncUpToDate ?? "Already up to date")
            : (t.integrations?.syncSuccess ?? `${count} activities synced`).replace("{count}", count),
        });
      } else {
        const errKey = data.error === "rate_limited" ? "syncRateLimited" : "syncError";
        setSyncMsg({ type: "error", text: t.integrations?.[errKey] ?? data.message ?? "Sync failed" });
      }
    } catch {
      setSyncMsg({ type: "error", text: t.integrations?.syncError ?? "Sync failed" });
    } finally {
      setSyncing(false);
    }
  };

  // ── Toggle syncEnabled ─────────────────────────────────────────────────────
  const handleToggleSync = async () => {
    if (!uid) return;
    const ref = doc(db, "users", uid, "integrations", "strava");
    await updateDoc(ref, { syncEnabled: !integration?.syncEnabled });
  };

  // ── Disconnect ─────────────────────────────────────────────────────────────
  const handleDisconnect = async () => {
    if (disconnecting) return;
    setDisconnecting(true);
    try {
      const idToken = await auth.currentUser.getIdToken();
      await fetch(`${CF_BASE}/stravaDisconnect`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      });
      // Integration doc cleared by CF; onSnapshot will update state
    } catch {
      setSyncMsg({ type: "error", text: t.integrations?.disconnectError ?? "Disconnect failed" });
    } finally {
      setDisconnecting(false);
    }
  };

  const connected = integration?.connected === true;
  const syncEnabled = integration?.syncEnabled === true;
  const lastSyncAt = integration?.lastSyncAt;
  const lastSyncStatus = integration?.lastSyncStatus;
  const lastSyncCount = integration?.lastSyncCount ?? 0;
  const athleteName = integration?.athleteName;
  const syncSummary = lastSyncAt
    ? lastSyncStatus === "error"
      ? `⚠ ${t.integrations?.syncFailed ?? "Sync failed"} · ${formatSyncTime(lastSyncAt)}`
      : lastSyncStatus === "rate_limited"
      ? `⚠ ${t.integrations?.syncRateLimited ?? "Rate limited"} · ${formatSyncTime(lastSyncAt)}`
      : `✓ ${formatSyncTime(lastSyncAt)}${lastSyncCount > 0 ? ` · ${lastSyncCount} ${t.integrations?.activities ?? "activities"}` : ""}`
    : (connected ? (t.integrations?.neverSynced ?? "Not synced yet") : null);

  return (
    <div style={S.card}>
      {/* Header */}
      <div style={S.header}>
        <div style={S.logoRow}>
          <div style={S.logoBox}><StravaLogo /></div>
          <div>
            <p style={S.title}>Strava</p>
            {connected && athleteName && <p style={S.subtitle}>{athleteName}</p>}
            {connected && syncSummary && (
              <p style={lastSyncStatus === "error" || lastSyncStatus === "rate_limited" ? S.syncStatusError : S.meta}>
                {syncSummary}
              </p>
            )}
          </div>
        </div>
        <span style={S.badge(connected)}>
          {connected
            ? (t.integrations?.connected ?? "Connected")
            : (t.integrations?.notConnected ?? "Not connected")}
        </span>
      </div>

      {/* Actions */}
      {!connected ? (
        <button style={S.btnConnect} onClick={handleConnect}>
          {t.integrations?.connectStrava ?? "Connect Strava"}
        </button>
      ) : (
        <>
          {/* Sync toggle */}
          <div style={S.toggleRow}>
            <span style={S.toggleLabel}>
              {t.integrations?.autoSync ?? "Sync activities"}
              <span style={S.toggleHint}>
                {syncEnabled
                  ? (t.integrations?.autoSyncOn ?? "Auto import is on")
                  : (t.integrations?.autoSyncOff ?? "Manual sync only")}
              </span>
            </span>
            <button style={S.toggle(syncEnabled)} onClick={handleToggleSync} aria-label="Toggle sync">
              <span style={S.toggleThumb(syncEnabled)} />
            </button>
          </div>

          {/* Sync row */}
          <div style={S.footer}>
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
              {syncMsg && (
                <p style={syncMsg.type === "error" ? S.syncStatusError : { ...S.syncStatus, color: "var(--z-accent)" }}>
                  {syncMsg.text}
                </p>
              )}
              {!syncMsg && <p style={S.footerMeta}>Powered by Strava</p>}
            </div>
            <div style={S.actionGroup}>
              <button
                style={syncing ? S.btnSyncing : S.btnSync}
                onClick={handleSync}
                disabled={syncing}
              >
                {syncing
                  ? (t.integrations?.syncing ?? "Syncing…")
                  : (t.integrations?.syncNow ?? "Sync now")}
              </button>
              <button
                style={S.btnDisconnect}
                onClick={handleDisconnect}
                disabled={disconnecting}
              >
                {t.integrations?.disconnect ?? "Disconnect"}
              </button>
            </div>
          </div>

        </>
      )}
    </div>
  );
}
