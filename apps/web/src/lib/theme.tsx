import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

// Tokens partagés Direction A — bg/surface/text via CSS vars (changent avec le thème),
// accents néon constants entre les deux thèmes.
export const T = {
  bg:       "var(--nm-bg)",
  bgGrad:   "var(--nm-bg-grad)",
  surface:  "var(--nm-surface)",
  surface2: "var(--nm-surface-2)",
  border:   "var(--nm-border)",
  text:     "var(--nm-text)",
  textDim:  "var(--nm-text-dim)",
  textMute: "var(--nm-text-mute)",
  violet:   "#a855f7",
  magenta:  "#ec4899",
  cyan:     "#22d3ee",
  shadow:   "0 0 14px rgba(168,85,247,.2)",
  shadowCyan: "0 0 14px rgba(34,211,238,.15)",
};

export type Theme = "dark" | "light";

interface ThemeContextValue {
  theme: Theme;
  toggle: () => void;
  setTheme: (t: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = "nm_theme";

function loadInitialTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY) as Theme | null;
    if (stored === "dark" || stored === "light") return stored;
  } catch { /* ignore */ }
  return "dark";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(loadInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem(STORAGE_KEY, theme); } catch { /* ignore */ }
  }, [theme]);

  const setTheme = (t: Theme) => setThemeState(t);
  const toggle = () => setThemeState((p) => (p === "dark" ? "light" : "dark"));

  return (
    <ThemeContext.Provider value={{ theme, toggle, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
