import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
const COOKIE = "truorganic_admin_session";
const SESSION_SECONDS = 43200;
function secret() {
 const value = process.env.SESSION_SECRET;
 if (!value || value.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
 return value;
}
function sign(value: string) { return createHmac("sha256", secret()).update(value).digest("base64url"); }
function readCookie(req: VercelRequest, name: string): string | undefined {
 for (const part of (req.headers.cookie ?? "").split(";")) {
  const [key, ...value] = part.trim().split("=");
  if (key === name) return decodeURIComponent(value.join("="));
 }
 return undefined;
}
export function verifyAdminPassword(password: string, encoded: string): boolean {
 const [salt, expectedHex] = encoded.split(":");
 if (!salt || !expectedHex || !/^[a-f0-9]{128}$/i.test(expectedHex)) return false;
 const actual = scryptSync(password, salt, 64); const expected = Buffer.from(expectedHex, "hex");
 return expected.length === actual.length && timingSafeEqual(actual, expected);
}
export function setAdminSession(res: VercelResponse, email: string) {
 const payload = Buffer.from(JSON.stringify({ email, exp: Date.now() + SESSION_SECONDS * 1000 })).toString("base64url");
 const token = payload + "." + sign(payload);
 const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
 res.setHeader("Set-Cookie", COOKIE + "=" + encodeURIComponent(token) + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + SESSION_SECONDS + secure);
}
export function clearAdminSession(res: VercelResponse) {
 const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
 res.setHeader("Set-Cookie", COOKIE + "=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0" + secure);
}
export function getAdminSession(req: VercelRequest): { email: string } | null {
 const token = readCookie(req, COOKIE); if (!token) return null;
 const [payload, signature] = token.split("."); if (!payload || !signature) return null;
 try {
  const expected = sign(payload); const left = Buffer.from(signature); const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { email?: string; exp?: number };
  if (!parsed.email || parsed.email.toLowerCase() !== process.env.ADMIN_EMAIL?.toLowerCase() || !parsed.exp || parsed.exp < Date.now()) return null;
  return { email: parsed.email };
 } catch { return null; }
}
export function requireAdmin(req: VercelRequest, res: VercelResponse): { email: string } | null {
 const session = getAdminSession(req);
 if (!session) { res.status(401).json({ error: "Administrator sign-in required." }); return null; }
 return session;
}
