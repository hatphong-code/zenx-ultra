import { createContext, useContext, useState } from "react";
import vi from "./vi";
import en from "./en";

const LANGS = { vi, en };
const LangContext = createContext(null);

export function LangProvider({ children }) {
  const [lang, setLang] = useState(
    () => localStorage.getItem("zenx_lang") || "vi"
  );

  function toggleLang() {
    const next = lang === "vi" ? "en" : "vi";
    localStorage.setItem("zenx_lang", next);
    setLang(next);
  }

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
