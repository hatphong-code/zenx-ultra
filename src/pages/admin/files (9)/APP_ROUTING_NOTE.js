// ─── App.jsx ROUTING NOTE — D3 Admin UI ─────────────────────────────────────
//
// Thêm route /admin vào App.jsx (hoặc router config của project):
//
// 1. Import AdminPage:
//    import AdminPage from "./pages/admin/AdminPage";
//
// 2. Thêm route (React Router v6 example):
//    <Route path="/admin" element={<AdminPage user={currentUser} />} />
//
// 3. Nếu dùng hash-based routing (SPA trên Firebase):
//    Thêm case "admin" trong switch(page) pattern hiện tại của Dashboard.jsx:
//
//    // Trong Dashboard.jsx nav handler:
//    case "admin":
//      return <AdminPage user={user} />;
//
// 4. Thêm link Admin vào sidebar/nav (chỉ hiện khi role === "admin"):
//    - Fetch role từ Firestore khi user login
//    - Store vào state hoặc context
//    - Conditionally render admin nav item
//
// ─── Sidebar nav item (example) ──────────────────────────────────────────────
//
//    {userRole === "admin" && (
//      <button
//        style={{ /* use existing nav button styles */ }}
//        onClick={() => setPage("admin")}
//      >
//        ⚙ Admin
//      </button>
//    )}
//
// ─── Role fetch (add to Dashboard.jsx useEffect after auth) ──────────────────
//
//    // After user auth resolves:
//    import { doc, getDoc } from "firebase/firestore";
//    const userSnap = await getDoc(doc(db, "users", user.uid));
//    const role = userSnap.data()?.role || "user";
//    setUserRole(role); // new state: const [userRole, setUserRole] = useState("user");
//
// ─── Files affected ───────────────────────────────────────────────────────────
//
//    src/pages/admin/AdminPage.jsx       ← NEW (shell + auth guard)
//    src/pages/admin/AdminRacesTab.jsx   ← NEW
//    src/pages/admin/AdminGearTab.jsx    ← NEW
//    src/pages/admin/AdminUsersTab.jsx   ← NEW
//    src/hooks/useAdminGuard.js          ← NEW
//    src/lib/db/adminDb.js               ← NEW
//    src/lib/i18n/vi.js                  ← ADD admin namespace (see admin_i18n_additions.js)
//    src/lib/i18n/en.js                  ← ADD admin namespace (see admin_i18n_additions.js)
//    App.jsx / Dashboard.jsx             ← ADD route + role fetch + nav item
