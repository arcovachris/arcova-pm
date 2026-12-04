import { pD, dB, parseDeps } from "./helpers";
import { BRAD_MAX, STALE_DAYS } from "./constants";

export function getTaskRisks(task, all) {
  const r = [];
  const now = new Date();
  const due = pD(task.due);
  const start = pD(task.start);

  if (due && due < now && task.status !== "Done")
    r.push({ type: "overdue", label: "Overdue", color: "#ef4444" });

  if (task.status === "In Progress" && start) {
    const d = dB(start, now);
    if (d > STALE_DAYS)
      r.push({ type: "stale", label: `${d}d in progress`, color: "#f97316" });
  }

  if (task.owner === "B. Williams" && task.status !== "Done") {
    const bc = all.filter(
      (t) => t.owner === "B. Williams" && t.status !== "Done" && t.status !== "Backlog"
    ).length;
    if (bc >= BRAD_MAX)
      r.push({ type: "brad", label: "Brad at capacity", color: "#f97316" });
  }

  if (!task.due && task.phase !== "Unphased" && task.status !== "Done" && task.status !== "Backlog")
    r.push({ type: "nodate", label: "No due date", color: "#eab308" });

  const depIds = parseDeps(task.deps);
  const pending = depIds
    .map((id) => all.find((t) => t.id === id))
    .filter((b) => b && b.status !== "Done");
  if (pending.length > 0)
    r.push({ type: "dep", label: `Dependencies: ${pending.length}`, color: "#a855f7" });

  return r;
}

export function generateHitList(tasks) {
  const now = new Date();
  const we = new Date(now);
  we.setDate(we.getDate() + 7);

  return {
    overdue: tasks.filter((t) => t.due && pD(t.due) < now && t.status !== "Done"),
    dueThisWeek: tasks.filter(
      (t) => t.due && pD(t.due) >= now && pD(t.due) <= we && t.status !== "Done"
    ),
    inProgress: tasks.filter((t) => t.status === "In Progress"),
    blocked: tasks.filter((t) => {
      const ids = parseDeps(t.deps);
      return ids.some((id) => {
        const b = tasks.find((x) => x.id === id);
        return b && b.status !== "Done";
      });
    }),
    stale: tasks.filter(
      (t) => t.status === "In Progress" && t.start && dB(pD(t.start), now) > STALE_DAYS
    ),
    bradActive: tasks.filter(
      (t) => t.owner === "B. Williams" && t.status !== "Done" && t.status !== "Backlog"
    ),
    totalActive: tasks.filter((t) => t.status !== "Done").length,
    totalDone: tasks.filter((t) => t.status === "Done").length,
  };
}
