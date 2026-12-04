// Vercel serverless function: sends transactional email via Brevo (Sendinblue).
// POST /api/send-email { to, subject, text, html? }  + Authorization: Bearer <supabase access token>
import { requireUser } from "./_auth.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "BREVO_API_KEY not configured" });
  }

  const { to, subject, text, html } = req.body || {};
  if (!to || !subject || (!text && !html)) {
    return res.status(400).json({ error: "Missing to, subject, or body" });
  }

  // Sender must be a verified sender in Brevo. Override via EMAIL_FROM env var
  // (format: "Name <email@domain.com>" or just "email@domain.com").
  const fromRaw = process.env.EMAIL_FROM;
  if (!fromRaw) {
    return res.status(500).json({ error: "EMAIL_FROM not configured" });
  }
  const fromMatch = fromRaw.match(/^\s*(?:(.+?)\s*<)?([^<>\s]+@[^<>\s]+)>?\s*$/);
  const sender = fromMatch
    ? { name: fromMatch[1] || "PROJECT HQ", email: fromMatch[2] }
    : { name: "PROJECT HQ", email: fromRaw };

  const toList = (Array.isArray(to) ? to : [to]).map((addr) =>
    typeof addr === "string" ? { email: addr } : addr
  );

  try {
    const resp = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender,
        to: toList,
        subject,
        ...(text ? { textContent: text } : {}),
        ...(html ? { htmlContent: html } : {}),
      }),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      console.error("Brevo error:", resp.status, data);
      return res.status(resp.status).json({
        error: data?.message || data?.code || "Failed to send email",
        details: data,
      });
    }
    return res.status(200).json({ ok: true, id: data?.messageId });
  } catch (e) {
    console.error("send-email handler error:", e);
    return res.status(500).json({ error: e?.message || "Internal error" });
  }
}
