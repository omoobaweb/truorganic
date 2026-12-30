import type { VercelRequest, VercelResponse } from "@vercel/node";
import { clearAdminSession, getAdminSession, setAdminSession, verifyAdminPassword } from "../../lib/server/auth";
import { getRequestBody, getString, methodNotAllowed } from "../../lib/server/http";
export default async function handler(req: VercelRequest, res: VercelResponse) {
 res.setHeader("Cache-Control", "no-store");
 if (req.method === "GET") return res.status(200).json({ authenticated: Boolean(getAdminSession(req)) });
 if (req.method === "DELETE") { clearAdminSession(res); return res.status(200).json({ authenticated: false }); }
 if (req.method !== "POST") return methodNotAllowed(res, ["GET","POST","DELETE"]);
 const body = getRequestBody<{ email?: unknown; password?: unknown }>(req);
 const email = getString(body.email).toLowerCase(); const password = typeof body.password === "string" ? body.password : "";
 const configuredEmail = process.env.ADMIN_EMAIL?.toLowerCase(); const passwordHash = process.env.ADMIN_PASSWORD_HASH ?? "";
 if (!configuredEmail || !passwordHash || !process.env.SESSION_SECRET) return res.status(503).json({ error: "Administrator credentials have not been configured." });
 if (email !== configuredEmail || !verifyAdminPassword(password, passwordHash)) return res.status(401).json({ error: "Invalid email or password." });
 setAdminSession(res, configuredEmail);
 return res.status(200).json({ authenticated: true, email: configuredEmail });
}
