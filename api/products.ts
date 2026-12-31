import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "../lib/server/db";
import { getPositiveInt, getString, methodNotAllowed } from "../lib/server/http";
export default async function handler(req: VercelRequest, res: VercelResponse) {
 if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);
 try {
  if (!process.env.DATABASE_URL) {
   return res.status(503).json({ error: "The marketplace database is not configured yet. The site administrator must add DATABASE_URL and apply database/schema.sql before products can be displayed." });
  }
  const search = getString(req.query.search).slice(0, 100);
  const category = getString(req.query.category).slice(0, 80);
  const limit = getPositiveInt(req.query.limit, 24, 60);
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const values: unknown[] = [];
  const clauses = ["p.status = 'published'", "p.deleted_at IS NULL", "v.status = 'approved'"];
  if (search) { values.push("%" + search + "%"); clauses.push("(p.name ILIKE $" + values.length + " OR p.description ILIKE $" + values.length + " OR p.sku ILIKE $" + values.length + ")"); }
  if (category) { values.push(category); clauses.push("c.slug = $" + values.length); }
  values.push(limit); const limitParam = values.length; values.push(offset);
  const sql = "SELECT p.id,p.slug,p.sku,p.name,p.description,p.price_kobo,p.compare_at_price_kobo,p.currency," +
   "p.stock_quantity-p.reserved_quantity AS available_quantity,p.is_featured,COALESCE((p.metadata->>'is_demo')::boolean,false) AS is_demo,c.name AS category_name,c.slug AS category_slug," +
   "v.display_name AS vendor_name,COALESCE((SELECT json_agg(json_build_object('url',pi.image_url,'alt',pi.alt_text) ORDER BY pi.sort_order) " +
   "FROM product_images pi WHERE pi.product_id=p.id),'[]'::json) AS images " +
   "FROM products p JOIN vendors v ON v.id=p.vendor_id LEFT JOIN categories c ON c.id=p.category_id " +
   "WHERE " + clauses.join(" AND ") + " ORDER BY p.is_featured DESC,p.created_at DESC LIMIT $" + limitParam + " OFFSET $" + (limitParam + 1);
  const result = await getPool().query(sql, values);
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  return res.status(200).json({ products: result.rows, limit, offset });
 } catch (error) {
  const diagnostic = error instanceof Error
   ? { name: error.name, message: error.message }
   : { message: String(error) };
  console.error("Product catalogue query failed", diagnostic);
  res.setHeader("Cache-Control", "no-store");
  return res.status(503).json({
   code: "CATALOGUE_UNAVAILABLE",
   error: "The catalogue database could not be reached or its marketplace tables are not ready. The site administrator should verify DATABASE_URL, database network access, and that database/schema.sql has been applied."
  });
 }
}
