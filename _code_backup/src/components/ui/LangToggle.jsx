import { useLang } from "../../lib/i18n";

export default function LangToggle() {
  const { lang, toggleLang } = useLang();
  return (
    <button onClick={toggleLang} style={{
      background: "transparent",
      border: "1px solid #2D3A4F",
      borderRadius: 6,
      color: "#A0BEB6",
      fontSize: 12,
      fontFamily: "monospace",
      letterSpacing: "0.08em",
      padding: "3px 10px",
      cursor: "pointer",
    }}>
      {lang === "vi" ? "EN" : "VI"}
    </button>
  );
}
