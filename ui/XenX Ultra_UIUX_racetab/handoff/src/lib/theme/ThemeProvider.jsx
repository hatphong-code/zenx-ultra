/* ZenX Ultra — ThemeProvider + useTheme hook.
 *
 * Owns the user's dark/light choice (persisted under the SAME key the app already
 * uses: "zenx-ultra-theme"), writes the CSS vars on every change, and exposes
 * { mode, setMode, toggle, palette } to the tree.
 *
 * Usage (App.jsx, wrapping the authed Dashboard tree):
 *
 *   import { ThemeProvider } from "./lib/theme/ThemeProvider";
 *   <ThemeProvider><Dashboard .../></ThemeProvider>
 *
 * Then anywhere:
 *   const { mode, toggle } = useTheme();
 *
 * Components no longer pass `z` tokens around — they read CSS vars (var(--z-*)).
 */

import { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { applyThemeVars } from "./applyThemeVars";

const THEME_KEY = "zenx-ultra-theme";
const PALETTE = "cool"; // brand default; flip to "warm" only if product decides to

const ThemeCtx = createContext({ mode: "dark", setMode: () => {}, toggle: () => {}, palette: PALETTE });

function readInitialMode() {
  try { return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark"; }
  catch { return "dark"; }
}

export function ThemeProvider({ children, palette = PALETTE }) {
  const [mode, setModeState] = useState(readInitialMode);

  // apply CSS vars on mount + whenever mode/palette changes
  useEffect(() => { applyThemeVars(mode, document.documentElement, palette); }, [mode, palette]);

  const setMode = useCallback((next) => {
    const m = next === "light" ? "light" : "dark";
    setModeState(m);
    try { localStorage.setItem(THEME_KEY, m); } catch {}
  }, []);

  const toggle = useCallback(() => {
    setModeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try { localStorage.setItem(THEME_KEY, next); } catch {}
      return next;
    });
  }, []);

  const value = useMemo(() => ({ mode, setMode, toggle, palette }), [mode, setMode, toggle, palette]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useTheme() {
  return useContext(ThemeCtx);
}

export { THEME_KEY };
