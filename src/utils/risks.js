import { pD, dB, parseDeps } from "./helpers";
import { STALE_DAYS, STALLED_DAYS, CLOSED_STATUSES } from "./constants";

export const isClosed = (status) => CLOSED_STATUSES.includes(status);

// Days since the task was last touched (updated), or null if unknown
export function daysSinceUpdate(task, now = new Date()) {
  if (!task.updated) return null;
  const t = new Date(task.updated);
  if (isNaN(t)) return null;
  return Math.floor((now - t) / 864e5);
}

// An open, started task nobody has touched in STALLED_DAYS
export function isStalled(task, now = new Date()) {
  if (!["In Progress", "Blocked"].includes(task.status)) return false;
  const d = daysSinceUpdate(task, now);
  return d !== null && d >= STALLED_DAYS;
}

export function getTaskRisks(task, all) {
  const r = [];
  const now = new Date();
  const due = pD(task.due);
  const start = pD(task.start);
  const open = !isClosed(task.status);

  if (due && due < now && open)
    r.push({ type: "overdue", label: "Overdue", color: "#c8473f" });

  if (task.status === "Blocked")
    r.push({ type: "blocked", label: "Blocked", color: "#c8473f" });

  if (isStalled(task, now))
    r.push({ type: "stalled", label: `Stalled ${daysSinceUpdate(task, now)}d`, color: "#d98a2b" });
  else if (task.status === "In Progress" && start) {
    const d = dB(start, now);
    if (d > STALE_DAYS)
      r.push({ type: "stale", label: `${d}d in progress`, color: "#d98a2b" });
  }

  if (!task.due && task.phase !== "Unphased" && open && task.status !== "Not Started")
    r.push({ type: "nodate", label: "No due date", color: "#c99a2e" });

  const depIds = parseDeps(task.deps);
  const pending = depIds
    .map((id) => all.find((t) => t.id === id))
    .filter((b) => b && !isClosed(b.status));
  if (pending.length > 0)
    r.push({ type: "dep", label: `Dependencies: ${pending.length}`, color: "#7c5cbf" });

  return r;
}

export function generateHitList(tasks) {
  const now = new Date();
  const we = new Date(now);
  we.setDate(we.getDate() + 7);
  const open = (t) => !isClosed(t.status);

  return {
    overdue: tasks.filter((t) => t.due && pD(t.due) < now && open(t)),
    dueThisWeek: tasks.filter((t) => t.due && pD(t.due) >= now && pD(t.due) <= we && open(t)),
    inProgress: tasks.filter((t) => t.status === "In Progress"),
    blocked: tasks.filter((t) => {
      if (t.status === "Blocked") return true;
      return parseDeps(t.deps).some((id) => {
        const b = tasks.find((x) => x.id === id);
        return b && !isClosed(b.status);
      });
    }),
    stale: tasks.filter((t) => isStalled(t, now) || (t.status === "In Progress" && t.start && dB(pD(t.start), now) > STALE_DAYS)),
    totalActive: tasks.filter(open).length,
    totalDone: tasks.filter((t) => t.status === "Complete").length,
  };
}
