import { useState, useEffect, useCallback } from "react";
import { supabase } from "./supabase";

// Display name helper: "First Last" or fallback to email prefix
function displayName(tm) {
  const full = [tm.first_name, tm.last_name].filter(Boolean).join(" ").trim();
  return full || tm.email?.split("@")[0] || "Unknown";
}

// Hook: returns the combined list of assignee options for the active project.
// Sources:
//   1. Active account holders (team_members where status='active') — always available
//   2. Project-specific members from project_members — per-project guests/contacts
//   3. "Unassigned" sentinel at the end
export function useProjectTeam(projectId) {
  const [accountHolders, setAccountHolders] = useState([]); // array of { name, email, role: 'account' }
  const [projectMembers, setProjectMembers] = useState([]); // array of project_members rows
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: tm }, { data: pm }] = await Promise.all([
      supabase.from("team_members").select("email, first_name, last_name, role, status").eq("status", "active"),
      projectId
        ? supabase.from("project_members").select("*").eq("project_id", projectId).order("created_at", { ascending: true })
        : Promise.resolve({ data: [] }),
    ]);
    setAccountHolders(
      (tm || []).map((row) => ({ name: displayName(row), email: row.email, role: row.role, source: "account" }))
    );
    setProjectMembers(pm || []);
    setLoading(false);
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  // Build the combined, de-duplicated assignee list
  const accountNames = accountHolders.map((a) => a.name);
  const memberNames = projectMembers.map((m) => m.name);
  const combined = [...accountNames, ...memberNames, "Unassigned"];
  const team = [...new Set(combined)];

  return { team, accountHolders, projectMembers, loading, refresh: load };
}

// Add a project-specific member (defaults to guest)
export async function addProjectMember(projectId, { name, email = null, role = "guest" }) {
  if (!projectId || !name?.trim()) return { error: "Missing params" };
  const id = `pm-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const { error, data } = await supabase
    .from("project_members")
    .insert({ id, project_id: projectId, name: name.trim(), email: email?.trim() || null, role })
    .select()
    .single();
  return { error, data };
}

export async function removeProjectMember(id) {
  const { error } = await supabase.from("project_members").delete().eq("id", id);
  return { error };
}
