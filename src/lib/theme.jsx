import { createContext, useContext, useState, useEffect } from "react";

const ThemeContext = createContext({ dark: false, toggle: () => {} });

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("arcova-theme") === "dark"; } catch { return false; }
  });

  useEffect(() => {
    try { localStorage.setItem("arcova-theme", dark ? "dark" : "light"); } catch {}
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }, [dark]);

  return (
    <ThemeContext.Provider value={{ dark, toggle: () => setDark((p) => !p) }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() { return useContext(ThemeContext); }

// Dark mode palette (matches the attached branding)
export const dark = {
  bg: "#0a0a0a",
  bgCard: "#141414",
  bgCardHover: "#1a1a1a",
  bgSidebar: "#0a0a0a",
  bgHeader: "#0f0f0f",
  bgInput: "#1a1a1a",
  border: "#1e1e1e",
  borderSubtle: "#161616",
  text: "#e5e5e5",
  textSecondary: "#888888",
  textMuted: "#555555",
  accent: "#22c55e",      // green — on track
  accentRed: "#ef4444",   // off track
  accentAmber: "#f59e0b",  // at risk
  accentPurple: "#a855f7",
  accentBlue: "#3b82f6",
  // Muted status badge colors for dark mode
  statusColors: {
    Backlog: { bg: "#1e1e1e", text: "#777777" },
    "To Do": { bg: "#17253a", text: "#5b8fd9" },
    "In Progress": { bg: "#2a2410", text: "#c9a020" },
    "In Review": { bg: "#2a1a10", text: "#c97a30" },
    Done: { bg: "#0f2a18", text: "#4caf6a" },
  },
  badgeBg: "#1e1e1e",
  badgeText: "#999999",
  badgeActiveBg: "#1a2332",
  badgeActiveText: "#6b9fff",
  // Task link in updates/mentions
  linkBg: "#1a2332",
  linkText: "#6b9fff",
};

// Light mode palette (current)
export const light = {
  bg: "#f6f8fb",
  bgCard: "#ffffff",
  bgCardHover: "#f8fafc",
  bgSidebar: "#0f172a",
  bgHeader: "#ffffff",
  bgInput: "#ffffff",
  border: "#e8ecf1",
  borderSubtle: "#f1f5f9",
  text: "#0f172a",
  textSecondary: "#64748b",
  textMuted: "#94a3b8",
  accent: "#22c55e",
  accentRed: "#ef4444",
  accentAmber: "#eab308",
  accentPurple: "#a855f7",
  accentBlue: "#3b82f6",
  statusColors: null, // use STATUS_COLORS from constants in light mode
  badgeBg: "#f1f5f9",
  badgeText: "#64748b",
  badgeActiveBg: "#eff6ff",
  badgeActiveText: "#3b82f6",
  linkBg: "#eff6ff",
  linkText: "#3b82f6",
};

export function useColors() {
  const { dark: isDark } = useTheme();
  return isDark ? dark : light;
}

// Get theme-aware status colors
export function useStatusStyle(status, c) {
  if (c.statusColors && c.statusColors[status]) return c.statusColors[status];
  // Fall back to constants
  const fallback = { Backlog: { bg: "#f1f5f9", text: "#64748b" }, "To Do": { bg: "#eff6ff", text: "#3b82f6" }, "In Progress": { bg: "#fefce8", text: "#ca8a04" }, "In Review": { bg: "#fff7ed", text: "#ea580c" }, Done: { bg: "#f0fdf4", text: "#16a34a" } };
  return fallback[status] || fallback.Backlog;
}
