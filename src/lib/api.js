import { supabase, DEMO_MODE } from "./supabase";

export async function authHeader() {
  // The public demo has no real session, so server endpoints (Claude, email) are never called.
  if (DEMO_MODE) throw new Error("This feature is turned off in the demo.");
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("You must be signed in to use this feature.");
  return { Authorization: `Bearer ${session.access_token}` };
}

// Calls the server-side Anthropic proxy (/api/claude). Returns the raw fetch Response.
export async function callClaude(body) {
  if (DEMO_MODE) {
    return new Response(JSON.stringify({ content: [{ type: "text", text: "The AI assistant is turned off in the public demo." }] }), {
      headers: { "Content-Type": "application/json" },
    });
  }
  return fetch("/api/claude", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify(body),
  });
}
