import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.addEventListener("message", event => {
      if (event.data?.type !== "ZENX_SW_ACTIVATED" || !event.data.version) return;
      const key = "zenx-sw-version";
      if (sessionStorage.getItem(key) === event.data.version) return;
      sessionStorage.setItem(key, event.data.version);
      window.location.reload();
    });

    navigator.serviceWorker.register("/sw.js")
      .then(registration => registration.update().catch(() => {}))
      .catch(error => {
        console.warn("Service worker registration failed:", error.message);
      });
  });
}
