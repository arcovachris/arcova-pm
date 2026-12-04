import { supabase } from "../lib/supabase";
import { isStalled, daysSinceUpdate } from "./risks";
import { createNotification } from "./notifications";
import { STALLED_DAYS } from "./constants";

// For the signed-in user's own stalled tasks, drop an in-app reminder (at most one per task per
// STALLED_DAYS window). Returns how many reminders were created.
export async function checkStalledReminders({ tasks, myName, user }) {
  if (!user?.email || user.id === "dev-user") return 0;
  const mine = tasks.filter((t) => t.owner === myName && !t.is_personal && isStalled(t));
  if (mine.length === 0) return 0;

  const since = new Date(Date.now() - STALLED_DAYS * 864e5).toISOString();
  const { data: recent, error } = await supabase
    .from("notifications")
    .select("task_id")
    .eq("user_email", user.email)
    .eq("type", "stalled")
    .gte("created_at", since);
  if (error) return 0;
  const already = new Set((recent || []).map((n) => n.task_id));

  let created = 0;
  for (const t of mine) {
    if (already.has(t.id)) continue;
    await createNotification({
      userEmail: user.email,
      projectId: t.project_id,
      taskId: t.id,
      type: "stalled",
      body: `${t.title} — no update in ${daysSinceUpdate(t)} days`,
      actor: "Reminder",
    });
    created++;
  }
  return created;
}
