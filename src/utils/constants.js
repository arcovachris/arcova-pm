// Legacy fallback — individual project assignee lists are sourced from project_members + active team_members.
export const TEAM = ["Unassigned"];
export const STATUSES = ["Not Started", "In Progress", "Blocked", "Complete", "Canceled"];
// Statuses that mean the work is finished (no longer needs attention)
export const CLOSED_STATUSES = ["Complete", "Canceled"];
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
  "Not Started": { bg: "#f1ece4", text: "#5c6670", dot: "#9b9b95" },
  "In Progress": { bg: "#e8f0f2", text: "#2f6b73", dot: "#3f7186" },
  Blocked: { bg: "#fdf0ee", text: "#b4382f", dot: "#c8473f" },
  Complete: { bg: "#eef6ef", text: "#2f7a46", dot: "#3f9a5c" },
  Canceled: { bg: "#f3f0ec", text: "#8a857d", dot: "#b8b2a7" },
};

export const PRIORITY_COLORS = {
  Critical: "#ef4444",
  High: "#f97316",
  Normal: "#3f7186",
  Low: "#94a3b8",
};

export const PHASE_COLORS = [
  "#6366f1", "#3f7186", "#0ea5e9", "#14b8a6", "#22c55e",
  "#84cc16", "#eab308", "#f97316", "#94a3b8",
];

export const FONT = "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif";
export const FONT_DISPLAY = "'Newsreader', 'Cormorant Garamond', Georgia, serif";
export const FONT_MONO = "'DM Mono', monospace";
export const STALLED_DAYS = 5; // days without an update before an active task counts as stalled
export const STALE_DAYS = 7;

