import { supabase } from "../lib/supabase";
import { TEAM } from "./constants";
import { uid } from "./helpers";

// Map team short name → email (best-effort; user emails stored as user_email)
// We'll map by matching the last name or initials stored in auth
function matchEmailToName(email, name) {
  if (!email) return null;
  for (const t of TEAM) {
    if (t === "Unassigned") continue;
    const last = t.split(". ")[1]?.toLowerCase();
    if (last && (email.toLowerCase().includes(last) || (name || "").toLowerCase().includes(last))) return t;
  }
  return null;
}

// Get all known user emails that map to a given team name.
// For now, we store user emails via notifications table as needed; this helper queries auth-known emails.
async function emailForTeamName(teamName) {
  // Simple approach: attempt a lookup in a `team_emails` mapping table if exists, otherwise return the team name as fallback identifier
  // Since we don't have a users table mapping, we store notifications keyed by team name as user_email too
  return teamName;
}

// Create a notification row
export async function createNotification({ userEmail, projectId, taskId, type, body, actor }) {
  if (!userEmail) return;
  const row = {
    id: uid(),
    user_email: userEmail,
    project_id: projectId || null,
    task_id: taskId || null,
    type,
    body: body || "",
    actor: actor || null,
    read: false,
    created_at: new Date().toISOString(),
  };
  const { error } = await supabase.from("notifications").insert(row);
  if (error) console.error("Failed to create notification:", error);
}

// Parse @mentions from a comment body
export function parseMentions(body) {
  if (!body) return [];
  const regex = /@([\w. ]+)/g;
  const matches = [];
  let m;
  while ((m = regex.exec(body)) !== null) {
    const name = m[1].trim();
    // Match against TEAM names
    const matched = TEAM.find((t) => t !== "Unassigned" && (t === name || t.startsWith(name) || name.startsWith(t)));
    if (matched) matches.push(matched);
  }
  return [...new Set(matches)];
}

// Notify all @mentioned users
export async function notifyMentions({ body, taskId, projectId, actor }) {
  const mentions = parseMentions(body);
  for (const name of mentions) {
    const email = await emailForTeamName(name);
    if (email && email !== actor) {
      await createNotification({ userEmail: email, projectId, taskId, type: "mention", body, actor });
    }
  }
}

// Notify the assignee when a task is assigned
export async function notifyAssignment({ assigneeName, taskId, projectId, taskTitle, actor }) {
  if (!assigneeName || assigneeName === "Unassigned" || assigneeName === actor) return;
  const email = await emailForTeamName(assigneeName);
  if (email) {
    await createNotification({ userEmail: email, projectId, taskId, type: "assignment", body: taskTitle, actor });
  }
}

// Notify a task assignee of a new comment (if not the commenter)
export async function notifyCommentOnTask({ assigneeName, taskId, projectId, body, actor }) {
  if (!assigneeName || assigneeName === "Unassigned" || assigneeName === actor) return;
  const email = await emailForTeamName(assigneeName);
  if (email) {
    await createNotification({ userEmail: email, projectId, taskId, type: "comment", body, actor });
  }
}
