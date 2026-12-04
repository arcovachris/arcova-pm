// Authenticated proxy to the Anthropic Messages API so the key never ships to the browser.
// POST /api/claude  { model, max_tokens, system, messages }  + Authorization: Bearer <supabase access token>
import { requireUser } from "./_auth.js";

export const config = { maxDuration: 300 };

const MAX_TOKENS_CAP = 16000;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "ANTHROPIC_API_KEY not configured" });

  const user = await requireUser(req, res);
  if (!user) return;

  const { model, max_tokens, system, messages } = req.body || {};
  if (!model || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "Missing model or messages" });
  }

  try {
    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: Math.min(Number(max_tokens) || 1000, MAX_TOKENS_CAP),
        ...(system ? { system } : {}),
        messages,
      }),
    });
    const data = await resp.json().catch(() => ({}));
    return res.status(resp.status).json(data);
  } catch (err) {
    return res.status(502).json({ error: { message: err.message || "Upstream request failed" } });
  }
}
