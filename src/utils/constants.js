// Legacy fallback — individual project assignee lists are sourced from project_members + active team_members.
export const TEAM = ["Unassigned"];
export const STATUSES = ["Backlog", "To Do", "In Progress", "In Review", "Done"];
export const PRIORITIES = ["Critical", "High", "Normal", "Low"];

// Default phases for new projects. Projects can override with their own list (stored on projects.phases).
export const DEFAULT_PHASES = [
  "Planning",
  "Onboarding",
  "Discovery",
  "Strategy Development",
  "Implementation",
  "Post-Launch",
  "Unphased",
];
export const PHASES = DEFAULT_PHASES; // back-compat export for older imports

export const STATUS_COLORS = {
  Backlog: { bg: "#f1f5f9", text: "#64748b", dot: "#94a3b8" },
  "To Do": { bg: "#eff6ff", text: "#3b82f6", dot: "#3b82f6" },
  "In Progress": { bg: "#fefce8", text: "#ca8a04", dot: "#eab308" },
  "In Review": { bg: "#fff7ed", text: "#ea580c", dot: "#f97316" },
  Done: { bg: "#f0fdf4", text: "#16a34a", dot: "#22c55e" },
};

export const PRIORITY_COLORS = {
  Critical: "#ef4444",
  High: "#f97316",
  Normal: "#3b82f6",
  Low: "#94a3b8",
};

export const PHASE_COLORS = [
  "#6366f1", "#3b82f6", "#0ea5e9", "#14b8a6", "#22c55e",
  "#84cc16", "#eab308", "#f97316", "#94a3b8",
];

export const FONT = "'DM Sans', sans-serif";
export const FONT_MONO = "'DM Mono', monospace";
export const BRAD_MAX = 8;
export const STALE_DAYS = 7;

