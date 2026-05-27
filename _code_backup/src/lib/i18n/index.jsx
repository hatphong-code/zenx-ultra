import { createContext, useContext, useState, useEffect, useCallback } from "react";
import vi from "./vi";
import en from "./en";

const LANGS = { vi, en };
const LangContext = createContext(null);

// Lazy Firestore import — avoids loading firebase/firestore at startup
async function syncLangToFirestore(uid, lang) {
  if (!uid) return;
  try {
    const { doc, updateDoc } = await import("firebase/firestore");
    const { db } = await import("../../firebase");
    await updateDoc(doc(db, `users/${uid}`), {
      "preferences.language": lang,
    });
  } catch {
    // Non-critical — localStorage is source of truth for session
  }
}

async function loadLangFromFirestore(uid) {
  if (!uid) return null;
  try {
    const { doc, getDoc } = await import("firebase/firestore");
    const { db } = await import("../../firebase");
    const snap = await getDoc(doc(db, `users/${uid}`));
    return snap.exists() ? (snap.data()?.preferences?.language ?? null) : null;
  } catch {
    return null;
  }
}

export function LangProvider({ children, uid }) {
  const [lang, setLang] = useState(
    () => localStorage.getItem("zenx_lang") || "vi"
  );

  // On mount: if uid provided, load lang from Firestore and reconcile
  useEffect(() => {
    if (!uid) return;
    loadLangFromFirestore(uid).then((remoteLang) => {
      if (remoteLang && remoteLang !== lang) {
        // Firestore wins — user may have switched device
        localStorage.setItem("zenx_lang", remoteLang);
        setLang(remoteLang);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  const toggleLang = useCallback(() => {
    const next = lang === "vi" ? "en" : "vi";
    localStorage.setItem("zenx_lang", next);
    setLang(next);
    syncLangToFirestore(uid, next);
  }, [lang, uid]);

  return (
    <LangContext.Provider value={{ lang, toggleLang, t: LANGS[lang] }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang must be used inside LangProvider");
  return ctx;
}
