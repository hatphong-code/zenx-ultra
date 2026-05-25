// useAdminGuard.js
// Checks if current user has role === "admin" in Firestore
// Returns { isAdmin, loading, denied }

import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../lib/firebase"; // adjust path if needed

export function useAdminGuard(user) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied]   = useState(false);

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
        const role = snap.data()?.role;
        if (role === "admin") {
          setIsAdmin(true);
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

  return { isAdmin, loading, denied };
}
