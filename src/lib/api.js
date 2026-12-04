import { supabase } from "./supabase";

export async function authHeader() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("You must be signed in to use this feature.");
  return { Authorization: `Bearer ${session.access_token}` };
}

// Calls the server-side Anthropic proxy (/api/claude). Returns the raw fetch Response.
export async function callClaude(body) {
  return fetch("/api/claude", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify(body),
  });
}
