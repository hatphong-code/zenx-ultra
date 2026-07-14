import { useState, useEffect, lazy, Suspense } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase";
import Login        from "./components/Login";
import AthleteHero  from "./components/AthleteHero";
import { LangProvider } from "./lib/i18n/index.jsx";
import { ThemeProvider } from "./lib/theme/ThemeProvider";

const IS_ADMIN_ROUTE = window.location.pathname.startsWith("/admin");
const Dashboard = lazy(() => import("./pages/Dashboard"));
const AdminApp = lazy(() => import("./pages/admin/AdminApp"));

export default function App() {
  const [user,    setUser]    = useState(undefined);
  const [loading, setLoading] = useState(true);
  const [showHero, setShowHero] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u ?? null);
      setLoading(false);
    });
    return unsub;
  }, []);

  async function handleSignOut() {
    await signOut(auth);
    setUser(null);
  }

  if (loading) return <Splash />;

  const uid = user?.uid ?? null;

  if (!user) {
    if (showHero) {
      return (
        <LangProvider uid={null}>
          <ThemeProvider>
            <AthleteHero onEnter={() => setShowHero(false)} />
          </ThemeProvider>
        </LangProvider>
      );
    }
    return (
      <LangProvider uid={null}>
        <ThemeProvider>
          <Login setUser={setUser} skipHero />
        </ThemeProvider>
      </LangProvider>
    );
  }

  // Admin route — render AdminApp outside Dashboard container
  if (IS_ADMIN_ROUTE) {
    return (
      <LangProvider uid={uid}>
        <Suspense fallback={<Splash />}>
          <AdminApp user={user} onSignOut={handleSignOut} />
        </Suspense>
      </LangProvider>
    );
  }

  return (
    <LangProvider uid={uid}>
      <ThemeProvider>
        <Suspense fallback={<Splash />}>
          <Dashboard user={user} onSignOut={handleSignOut} />
        </Suspense>
      </ThemeProvider>
    </LangProvider>
  );
}

function Splash() {
  return (
    <div style={{
      minHeight: "100vh", background: "var(--z-body-bg)",
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", gap: "var(--z-space-4)",
      fontFamily: "var(--z-font-body)",
    }}>
      <svg width="36" height="36" viewBox="0 0 28 28" fill="none">
        <rect width="28" height="28" rx="3" fill="var(--z-accent)" fillOpacity="0.08"
          stroke="var(--z-accent)" strokeWidth="0.5"/>
        <path d="M7 8h14L7 20h14" stroke="var(--z-accent)" strokeWidth="1.5"
          strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <p style={{ fontSize: 10, letterSpacing: "0.16em", color: "var(--z-muted)" }}>
        INITIALIZING
      </p>
    </div>
  );
}
