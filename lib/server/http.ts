import type { VercelRequest, VercelResponse } from "@vercel/node";
export function sendError(res: VercelResponse, status: number, message: string) { return res.status(status).json({ error: message }); }
export function methodNotAllowed(res: VercelResponse, methods: string[]) { res.setHeader("Allow", methods.join(", ")); return sendError(res, 405, "Method not allowed."); }
export function getString(value: unknown): string { return typeof value === "string" ? value.trim() : ""; }
export function getPositiveInt(value: unknown, fallback = 1, max = 100): number {
 const parsed = Number(value); return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
}
export function getRequestBody<T = Record<string, unknown>>(req: VercelRequest): T {
 if (typeof req.body === "string") { try { return JSON.parse(req.body) as T; } catch { return {} as T; } }
 return (req.body ?? {}) as T;
}
