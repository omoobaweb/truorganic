import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { getPool } from "../../lib/server/db";
import { requireAdmin } from "../../lib/server/auth";
import { getRequestBody, methodNotAllowed } from "../../lib/server/http";

const productInput = z.object({
 name:z.string().trim().min(2).max(180),
 slug:z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
 description:z.string().max(10000).default(""),
 sku:z.string().trim().max(80).nullable().optional(),
 categoryId:z.string().uuid().nullable().optional(),
 priceKobo:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
 compareAtPriceKobo:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable().optional(),
 stockQuantity:z.number().int().nonnegative().max(2147483647),
 status:z.enum(["draft","published","archived"]).default("draft"),
 isFeatured:z.boolean().default(false),
 imageUrl:z.string().url().max(2000).nullable().optional()
});
const patchInput=productInput.partial().extend({id:z.string().uuid()});

export default async function handler(req:VercelRequest,res:VercelResponse) {
 const actor=requireAdmin(req,res); if(!actor)return;
 const pool=getPool();

 if(req.method==="GET") {
  try {
   const result=await pool.query("SELECT p.id,p.name,p.slug,p.sku,p.description,p.price_kobo,p.compare_at_price_kobo,p.stock_quantity,p.reserved_quantity,p.status,p.is_featured,p.created_at,c.name AS category_name,v.display_name AS vendor_name,(SELECT pi.image_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order LIMIT 1) AS image_url FROM products p JOIN vendors v ON v.id=p.vendor_id LEFT JOIN categories c ON c.id=p.category_id WHERE p.deleted_at IS NULL ORDER BY p.created_at DESC LIMIT 200");
   return res.status(200).json({products:result.rows});
  } catch(error) {console.error("Admin product listing failed",error);return res.status(500).json({error:"Unable to load products."});}
 }

 if(req.method==="POST") {
  const parsed=productInput.safeParse(getRequestBody(req));
  if(!parsed.success)return res.status(400).json({error:"Invalid product details.",details:parsed.error.flatten()});
  const p=parsed.data;
  try {
   const result=await pool.query("INSERT INTO products (vendor_id,category_id,sku,slug,name,description,price_kobo,compare_at_price_kobo,stock_quantity,status,is_featured) VALUES ((SELECT id FROM vendors WHERE slug='truorganic' AND status='approved'),$1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id,name,slug,sku,price_kobo,stock_quantity,status",
    [p.categoryId??null,p.sku??null,p.slug,p.name,p.description,p.priceKobo,p.compareAtPriceKobo??null,p.stockQuantity,p.status,p.isFeatured]);
   if(p.imageUrl)await pool.query("INSERT INTO product_images (product_id,image_url,alt_text) VALUES ($1,$2,$3)",[result.rows[0].id,p.imageUrl,p.name]);
   await pool.query("INSERT INTO audit_logs (actor_email,action,entity_type,entity_id) VALUES ($1,'product.created','product',$2)",[actor.email,result.rows[0].id]);
   return res.status(201).json({product:result.rows[0]});
  } catch(error) {console.error("Product creation failed",error);return res.status(500).json({error:"Unable to create product. Check unique SKU and slug values."});}
 }

 if(req.method==="PATCH") {
  const parsed=patchInput.safeParse(getRequestBody(req));
  if(!parsed.success)return res.status(400).json({error:"Invalid product update.",details:parsed.error.flatten()});
  const {id,...data}=parsed.data;
  const columns:Record<string,string>={name:"name",slug:"slug",description:"description",sku:"sku",categoryId:"category_id",priceKobo:"price_kobo",compareAtPriceKobo:"compare_at_price_kobo",stockQuantity:"stock_quantity",status:"status",isFeatured:"is_featured"};
  const entries=Object.entries(data).filter(([key])=>columns[key]);
  if(!entries.length&&data.imageUrl===undefined)return res.status(400).json({error:"No product fields supplied."});
  try {
   let updatedRow;
   if(entries.length) {
    const values:unknown[]=[id];
    const sets=entries.map(([key,value])=>{values.push(value);return columns[key]!+" = $"+values.length;});
    sets.push("updated_at = now()");
    const result=await pool.query("UPDATE products SET "+sets.join(", ")+" WHERE id=$1 AND deleted_at IS NULL RETURNING id,name,slug,sku,price_kobo,stock_quantity,reserved_quantity,status",values);
    if(!result.rowCount)return res.status(404).json({error:"Product not found."});
    updatedRow=result.rows[0];
   } else {
    const exists=await pool.query("SELECT id FROM products WHERE id=$1 AND deleted_at IS NULL",[id]);
    if(!exists.rowCount)return res.status(404).json({error:"Product not found."});
    updatedRow=exists.rows[0];
   }
   if(data.imageUrl!==undefined) {
    await pool.query("DELETE FROM product_images WHERE product_id=$1",[id]);
    if(data.imageUrl)await pool.query("INSERT INTO product_images (product_id,image_url,alt_text) VALUES ($1,$2,$3)",[id,data.imageUrl,typeof data.name==="string"?data.name:"Product image"]);
   }
   await pool.query("INSERT INTO audit_logs (actor_email,action,entity_type,entity_id,details) VALUES ($1,'product.updated','product',$2,$3)",[actor.email,id,JSON.stringify({fields:entries.map(([key])=>key).concat(data.imageUrl!==undefined?["imageUrl"]:[])})]);
   return res.status(200).json({product:updatedRow});
  } catch(error) {console.error("Product update failed",error);return res.status(500).json({error:"Unable to update product. Check unique fields and stock reservations."});}
 }

 if(req.method==="DELETE") {
  const id=typeof req.query.id==="string"?req.query.id:"";
  if(!z.string().uuid().safeParse(id).success)return res.status(400).json({error:"A valid product id is required."});
  try {
   const result=await pool.query("UPDATE products SET status='archived',deleted_at=now(),updated_at=now() WHERE id=$1 AND deleted_at IS NULL RETURNING id",[id]);
   if(!result.rowCount)return res.status(404).json({error:"Product not found."});
   await pool.query("INSERT INTO audit_logs (actor_email,action,entity_type,entity_id) VALUES ($1,'product.archived','product',$2)",[actor.email,id]);
   return res.status(200).json({archived:true,id});
  } catch(error) {console.error("Product archive failed",error);return res.status(500).json({error:"Unable to archive product."});}
 }
 return methodNotAllowed(res,["GET","POST","PATCH","DELETE"]);
}
