import { useLang } from "../../lib/i18n";

export default function LangToggle() {
  const { lang, toggleLang } = useLang();
  return (
    <button onClick={toggleLang} style={{
      background: "transparent",
      border: "none",
      borderRadius: "var(--z-radius-sm)",
      color: "var(--z-label)",
      fontSize: 12,
      fontFamily: "var(--z-font-body)",
      letterSpacing: "0.08em",
      padding: "var(--z-space-1) var(--z-space-15)",
      cursor: "pointer",
    }}>
      {lang === "vi" ? "EN" : "VI"}
    </button>
  );
}