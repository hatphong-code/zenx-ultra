// AdminUsersTab.jsx
// Shows user list, allows role toggle user ↔ admin

import { useState, useEffect } from "react";
import { getUsers, setUserRole } from "../../lib/db/adminDb";

const S = {
  root: { padding: "0 0 40px" },
  toolbar: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
  count: { fontSize: 11, color: "#7FA898", letterSpacing: "0.12em", textTransform: "uppercase" },
  table: { width: "100%", borderCollapse: "collapse" },
  th: {
    textAlign: "left", fontSize: 10, color: "#4A5E72", letterSpacing: "0.16em",
    textTransform: "uppercase", paddingBottom: 8, borderBottom: "1px solid #1E2D42",
  },
  tr: { borderBottom: "1px solid #1E2D42" },
  td: { padding: "12px 0", fontSize: 12, color: "#C8DED8", verticalAlign: "middle" },
  email: { color: "#E8F2EE", fontSize: 12 },
  uid: { fontSize: 10, color: "#4A5E72", fontFamily: "monospace", marginTop: 2 },
  badge: (role) => ({
    display: "inline-block", fontSize: 9, letterSpacing: "0.14em",
    textTransform: "uppercase", padding: "2px 7px", borderRadius: 4,
    background: role === "admin" ? "rgba(108,126,240,0.15)" : "rgba(160,190,182,0.08)",
    color: role === "admin" ? "#6C7EF0" : "#7FA898",
    border: `1px solid ${role === "admin" ? "rgba(108,126,240,0.3)" : "rgba(160,190,182,0.15)"}`,
  }),
  btn: (active) => ({
    fontSize: 10, letterSpacing: "0.12em", textTransform: "uppercase",
    padding: "4px 10px", borderRadius: 5, border: "1px solid #1E2D42",
    background: active ? "rgba(224,85,85,0.1)" : "rgba(0,200,150,0.08)",
    color: active ? "#E05555" : "#00C896",
    cursor: "pointer", transition: "opacity 0.15s",
  }),
  loading: { fontSize: 12, color: "#7FA898", padding: "24px 0" },
  error: { fontSize: 12, color: "#E05555", padding: "24px 0" },
};

export default function AdminUsersTab({ db }) {
  const [users, setUsers]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [saving, setSaving]   = useState(null);

  useEffect(() => {
    if (db) load();
  }, [db]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const list = await getUsers(db);
      list.sort((a, b) => {
        if (a.role === "admin" && b.role !== "admin") return -1;
        if (b.role === "admin" && a.role !== "admin") return 1;
        return (a.email || "").localeCompare(b.email || "");
      });
      setUsers(list);
    } catch (e) {
      console.error(e);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleRole(user) {
    const newRole = user.role === "admin" ? "user" : "admin";
    setSaving(user.id);
    try {
      await setUserRole(db, user.id, newRole);
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, role: newRole } : u));
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(null);
    }
  }

  if (loading) return <div style={S.loading}>Loading users…</div>;
  if (error)   return <div style={S.error}>⚠ {error}</div>;

  return (
    <div style={S.root}>
      <div style={S.toolbar}>
        <span style={S.count}>{users.length} users</span>
      </div>
      <table style={S.table}>
        <thead>
          <tr>
            <th style={S.th}>User</th>
            <th style={S.th}>Role</th>
            <th style={S.th}>Display Name</th>
            <th style={{ ...S.th, textAlign: "right" }}>Action</th>
          </tr>
        </thead>
        <tbody>
          {users.map(u => (
            <tr key={u.id} style={S.tr}>
              <td style={S.td}>
                <div style={S.email}>{u.email || "—"}</div>
                <div style={S.uid}>{u.id}</div>
              </td>
              <td style={S.td}>
                <span style={S.badge(u.role)}>{u.role || "user"}</span>
              </td>
              <td style={S.td}>{u.displayName || "—"}</td>
              <td style={{ ...S.td, textAlign: "right" }}>
                <button
                  style={S.btn(u.role === "admin")}
                  disabled={saving === u.id}
                  onClick={() => toggleRole(u)}
                >
                  {saving === u.id ? "…" : u.role === "admin" ? "Remove Admin" : "Make Admin"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
