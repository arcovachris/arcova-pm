// Authenticated proxy to OpenAI Whisper so the key never ships to the browser.
// POST /api/transcribe  (raw audio body, Content-Type = audio mime)  + Authorization: Bearer <supabase access token>
// Vercel caps request bodies at ~4.5MB, so the client sends small chunks.
import { requireUser } from "./_auth.js";

export const config = { api: { bodyParser: false }, maxDuration: 120 };

async function readBody(req) {
  const parts = [];
  for await (const p of req) parts.push(p);
  return Buffer.concat(parts);
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: { message: "OPENAI_API_KEY not configured" } });

  const user = await requireUser(req, res);
  if (!user) return;

  const mime = (req.headers["content-type"] || "audio/webm").split(";")[0];
  const ext = mime.includes("wav") ? "wav" : mime.includes("mp4") ? "mp4" : mime.includes("ogg") ? "ogg" : "webm";

  try {
    const audio = await readBody(req);
    if (!audio.length) return res.status(400).json({ error: { message: "Empty audio body" } });

    const form = new FormData();
    form.append("file", new Blob([audio], { type: mime }), `recording.${ext}`);
    form.append("model", "whisper-1");
    form.append("language", "en");

    const resp = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
    const data = await resp.json().catch(() => ({}));
    return res.status(resp.status).json(data);
  } catch (err) {
    return res.status(502).json({ error: { message: err.message || "Upstream request failed" } });
  }
}
