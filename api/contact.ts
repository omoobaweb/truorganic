import type { VercelRequest, VercelResponse } from "@vercel/node";

const DESTINATION = "truorganicinitiative@gmail.com";
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 5;
const attempts = new Map<string, { count: number; resetAt: number }>();

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] || char);
}
function json(res: VercelResponse, status: number, body: Record<string, string>) {
  return res.status(status).setHeader("Cache-Control", "no-store").json(body);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return json(res, 405, { error: "Method not allowed." });
  }

  const body = req.body && typeof req.body === "object" ? req.body as Record<string, unknown> : {};
  // Honeypot field for basic bot filtering. Bots that fill it receive a neutral response.
  if (clean(body.website, 200)) return json(res, 200, { message: "Enquiry received." });

  const name = clean(body.name, 100);
  const email = clean(body.email, 254).toLowerCase();
  const interest = clean(body.interest, 100) || "General enquiry";
  const message = clean(body.message, 5000);
  if (!name || !email || !message) {
    return json(res, 400, { error: "Please provide your name, email address and message." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json(res, 400, { error: "Please enter a valid email address." });
  }
  if (name.length < 2 || message.length < 10) {
    return json(res, 400, { error: "Please provide a name and a message of at least 10 characters." });
  }

  const forwarded = req.headers["x-forwarded-for"];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(",")[0]) || "unknown";
  const now = Date.now();
  const current = attempts.get(ip);
  if (current && current.resetAt > now && current.count >= MAX_REQUESTS) {
    return json(res, 429, { error: "Too many enquiries from this connection. Please try again later or use WhatsApp." });
  }
  if (!current || current.resetAt <= now) attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  else current.count += 1;

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.CONTACT_FROM_EMAIL;
  if (!apiKey || !from) {
    console.error("Contact email is not configured: RESEND_API_KEY and CONTACT_FROM_EMAIL are required.");
    return json(res, 503, { error: "Email is not configured yet. Please contact us through WhatsApp instead." });
  }

  const text = [
    "New website enquiry for TruORGANIC Initiative",
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    `Area of interest: ${interest}`,
    "",
    "Message:",
    message,
  ].join("\n");
  const html = `<h2>New website enquiry</h2><p><strong>Name:</strong> ${escapeHtml(name)}</p><p><strong>Email:</strong> ${escapeHtml(email)}</p><p><strong>Area of interest:</strong> ${escapeHtml(interest)}</p><h3>Message</h3><p style="white-space:pre-wrap">${escapeHtml(message)}</p>`;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [DESTINATION],
        reply_to: email,
        subject: `Website enquiry: ${interest} — ${name}`,
        text,
        html,
      }),
    });
    if (!response.ok) {
      const detail = await response.text();
      console.error("Resend rejected contact email:", response.status, detail.slice(0, 500));
      return json(res, 502, { error: "Our email service could not accept your enquiry. Please try WhatsApp instead." });
    }
    return json(res, 200, { message: "Enquiry submitted successfully." });
  } catch (error) {
    console.error("Contact email request failed:", error);
    return json(res, 502, { error: "We could not reach our email service. Please try WhatsApp instead." });
  }
}
