import { useState, useEffect } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase";
import Login     from "./components/Login";
import Dashboard from "./pages/Dashboard";
import AdminApp  from "./pages/admin/AdminApp";
import { LangProvider } from "./lib/i18n/index.jsx";
import { ThemeProvider } from "./lib/theme/ThemeProvider";

const IS_ADMIN_ROUTE = window.location.pathname.startsWith("/admin");

export default function App() {
  const [user,    setUser]    = useState(undefined);
  const [loading, setLoading] = useState(true);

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
    return (
      <LangProvider uid={null}>
        <Login setUser={setUser} />
      </LangProvider>
    );
  }

  // Admin route — render AdminApp outside Dashboard container
  if (IS_ADMIN_ROUTE) {
    return (
      <LangProvider uid={uid}>
        <AdminApp user={user} onSignOut={handleSignOut} />
      </LangProvider>
    );
  }

  return (
    <LangProvider uid={uid}>
      <ThemeProvider>
        <Dashboard user={user} onSignOut={handleSignOut} />
      </ThemeProvider>
    </LangProvider>
  );
}

function Splash() {
  return (
    <div style={{
      minHeight: "100vh", background: "#080C14",
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", gap: 16,
      fontFamily: "monospace",
    }}>
      <svg width="36" height="36" viewBox="0 0 28 28" fill="none">
        <rect width="28" height="28" rx="3" fill="#00C896" fillOpacity="0.08"
          stroke="#00C896" strokeWidth="0.5"/>
        <path d="M7 8h14L7 20h14" stroke="#00C896" strokeWidth="1.5"
          strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <p style={{ fontSize: 10, letterSpacing: "0.16em", color: "#7FA898" }}>
        INITIALIZING
      </p>
    </div>
  );
}