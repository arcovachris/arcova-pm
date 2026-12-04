import { createContext, useContext, useState, useEffect } from "react";

const ThemeContext = createContext({ dark: false, toggle: () => {} });

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("projecthq-theme") === "dark"; } catch { return false; }
  });

  useEffect(() => {
    try { localStorage.setItem("projecthq-theme", dark ? "dark" : "light"); } catch {}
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
  sidebarBorder: "#1e1e1e",
  sidebarText: "#e5e5e5",
  sidebarMuted: "#8a8a8a",
  sidebarHoverBg: "#141414",
  sidebarActiveBg: "#1a1a1a",
  sidebarActiveBorder: "#2a2a2a",
  wordmark: "#e5e5e5",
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
  accentBlue: "#3f7186",
  // Muted status badge colors for dark mode
  statusColors: {
    "Not Started": { bg: "#1e1e1e", text: "#8a8a8a" },
    "In Progress": { bg: "#14272b", text: "#5fb3bd" },
    Blocked: { bg: "#2a1514", text: "#e07a70" },
    Complete: { bg: "#0f2a18", text: "#4caf6a" },
    Canceled: { bg: "#1b1a18", text: "#7a766e" },
  },

  badgeBg: "#1e1e1e",
  badgeText: "#999999",
  badgeActiveBg: "#1a2332",
  badgeActiveText: "#6b9fff",
  // Task link in updates/mentions
  linkBg: "#1a2332",
  linkText: "#6b9fff",
};

// Light mode palette — warm cream surfaces, white cards, slate-teal accents
export const light = {
  bg: "#f8f5f0",
  bgCard: "#ffffff",
  bgCardHover: "#fbf9f6",
  bgSidebar: "#fbf9f6",
  sidebarBorder: "#e6e0d6",
  sidebarText: "#1d2733",
  sidebarMuted: "#6b7480",
  sidebarHoverBg: "#f3eee7",
  sidebarActiveBg: "#ffffff",
  sidebarActiveBorder: "#e0d9ce",
  wordmark: "#2c5565",
  bgHeader: "#ffffff",
  bgInput: "#ffffff",
  border: "#e6e0d6",
  borderSubtle: "#efeae1",
  text: "#1d2733",
  textSecondary: "#5c6670",
  textMuted: "#9b9b95",
  accent: "#2f6b73",
  accentRed: "#c8473f",
  accentAmber: "#c99a2e",
  accentPurple: "#7c5cbf",
  accentBlue: "#3f7186",
  statusColors: null, // use STATUS_COLORS from constants in light mode
  badgeBg: "#f1ece4",
  badgeText: "#5c6670",
  badgeActiveBg: "#e8f0f2",
  badgeActiveText: "#2f6b73",
  linkBg: "#e8f0f2",
  linkText: "#2f6b73",
};

export function useColors() {
  const { dark: isDark } = useTheme();
  return isDark ? dark : light;
}

// Get theme-aware status colors
export function useStatusStyle(status, c) {
  if (c.statusColors && c.statusColors[status]) return c.statusColors[status];
  // Fall back to constants
  const fallback = { "Not Started": { bg: "#f1ece4", text: "#5c6670" }, "In Progress": { bg: "#e8f0f2", text: "#2f6b73" }, Blocked: { bg: "#fdf0ee", text: "#b4382f" }, Complete: { bg: "#eef6ef", text: "#2f7a46" }, Canceled: { bg: "#f3f0ec", text: "#8a857d" } };
  return fallback[status] || fallback["Not Started"];
}
