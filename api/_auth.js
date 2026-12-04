// Shared auth for serverless proxies. Files starting with "_" are not exposed as routes by Vercel.
// Verifies the caller's Supabase access token and that their team_members row is not pending.
const SUPABASE_URL = () => process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON = () => process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

export async function requireUser(req, res) {
  const url = SUPABASE_URL();
  const anon = SUPABASE_ANON();
  if (!url || !anon) {
    res.status(500).json({ error: "Supabase env vars not configured on the server" });
    return null;
  }

  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) {
    res.status(401).json({ error: "Not signed in" });
    return null;
  }

  try {
    const userRes = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: anon, Authorization: `Bearer ${token}` },
    });
    if (!userRes.ok) {
      res.status(401).json({ error: "Invalid or expired session" });
      return null;
    }
    const user = await userRes.json();

    // Signup creates an auth user before admin approval, so also block pending members.
    const email = encodeURIComponent((user.email || "").toLowerCase());
    const memRes = await fetch(`${url}/rest/v1/team_members?email=eq.${email}&select=status`, {
      headers: { apikey: anon, Authorization: `Bearer ${token}` },
    });
    if (memRes.ok) {
      const rows = await memRes.json();
      if (rows[0]?.status === "pending") {
        res.status(403).json({ error: "Account awaiting admin approval" });
        return null;
      }
    }
    return user;
  } catch {
    res.status(502).json({ error: "Could not verify session" });
    return null;
  }
}
