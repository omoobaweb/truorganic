import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "../lib/server/db";
import { methodNotAllowed } from "../lib/server/http";
export default async function handler(req: VercelRequest, res: VercelResponse) {
 if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);
 try {
  await getPool().query("SELECT 1");
  return res.status(200).json({ status: "ok", service: "truorganic-marketplace-api", database: "connected" });
 } catch (error) {
  console.error("Marketplace health check failed", error);
  return res.status(503).json({ status: "degraded", service: "truorganic-marketplace-api", database: "unavailable" });
 }
}
