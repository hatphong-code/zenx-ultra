import { useLang } from "../../lib/i18n";

export default function LangToggle() {
  const { lang, toggleLang } = useLang();
  return (
    <button onClick={toggleLang} style={{
      background: "transparent",
      border: "none",
      borderRadius: 6,
      color: "var(--z-label)",
      fontSize: 12,
      fontFamily: "var(--z-font-body)",
      letterSpacing: "0.08em",
      padding: "4px 6px",
      cursor: "pointer",
    }}>
      {lang === "vi" ? "EN" : "VI"}
    </button>
  );
}