// useAdminGuard.js
// Checks if current user can access Admin.
// Returns { isAdmin, loading, denied, role, permissions, can }

import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";

const DEFAULT_ROLE_PERMISSIONS = {
  admin: { all: true },
};

function canWithPermissions(role, permissions, area, level = "read") {
  if (role === "admin") return true;
  const roleDef = permissions?.roles?.[role] ?? DEFAULT_ROLE_PERMISSIONS[role];
  const value = roleDef?.permissions?.[area];
  if (roleDef?.permissions?.all || value === "write") return true;
  return level === "read" && value === "read";
}

export function useAdminGuard(user) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied]   = useState(false);
  const [role, setRole] = useState(null);
  const [permissions, setPermissions] = useState({ roles: DEFAULT_ROLE_PERMISSIONS });

  useEffect(() => {
    if (!user) {
      setLoading(false);
      setDenied(true);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, "users", user.uid));
        if (cancelled) return;
        const userRole = snap.data()?.role ?? "user";
        let permissionDoc = { roles: DEFAULT_ROLE_PERMISSIONS };
        try {
          const permissionSnap = await getDoc(doc(db, "adminConfig", "permissions"));
          if (permissionSnap.exists()) permissionDoc = permissionSnap.data();
        } catch (_) {
          // Admin fallback still works before permissions config is seeded.
        }
        if (cancelled) return;
        setRole(userRole);
        setPermissions(permissionDoc);
        setIsAdmin(userRole === "admin");
        if (canWithPermissions(userRole, permissionDoc, "dashboard", "read")) {
          setDenied(false);
        } else {
          setDenied(true);
        }
      } catch {
        if (!cancelled) setDenied(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.uid]);

  return {
    isAdmin,
    loading,
    denied,
    role,
    permissions,
    can: (area, level = "read") => canWithPermissions(role, permissions, area, level),
  };
}
