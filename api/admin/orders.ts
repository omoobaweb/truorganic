import type { VercelRequest,VercelResponse } from "@vercel/node";
import { z } from "zod";
import { getPool } from "../../lib/server/db";
import { requireAdmin } from "../../lib/server/auth";
import { getRequestBody,methodNotAllowed } from "../../lib/server/http";
const statusSchema=z.enum(["confirmed","processing","ready_for_dispatch","dispatched","delivered","cancelled"]);
export default async function handler(req:VercelRequest,res:VercelResponse) {
 const actor=requireAdmin(req,res); if(!actor)return; const pool=getPool();
 if(req.method==="GET") {
  try {
   const status=typeof req.query.status==="string"?req.query.status:""; const values:unknown[]=[]; let where="";
   if(status){values.push(status);where="WHERE o.status=$1";}
   const sql="SELECT o.id,o.order_number,o.customer_name,o.customer_email,o.customer_phone,o.shipping_address,o.status,o.payment_state,o.subtotal_kobo,o.delivery_fee_kobo,o.total_kobo,o.reservation_expires_at,o.created_at,COALESCE(json_agg(json_build_object('productName',oi.product_name,'quantity',oi.quantity,'unitPriceKobo',oi.unit_price_kobo,'lineTotalKobo',oi.line_total_kobo,'vendorId',oi.vendor_id)) FILTER (WHERE oi.id IS NOT NULL),'[]'::json) AS items FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id "+where+" GROUP BY o.id ORDER BY o.created_at DESC LIMIT 200";
   const result=await pool.query(sql,values); return res.status(200).json({orders:result.rows});
  } catch(error){console.error("Admin order listing failed",error);return res.status(500).json({error:"Unable to load orders."});}
 }
 if(req.method==="PATCH") {
  const body=getRequestBody<{id?:unknown;status?:unknown}>(req); const parsed=z.object({id:z.string().uuid(),status:statusSchema}).safeParse(body);
  if(!parsed.success)return res.status(400).json({error:"A valid order id and status are required."});
  const {id,status}=parsed.data; const client=await pool.connect();
  try {
   await client.query("BEGIN"); const current=await client.query("SELECT id,status,payment_state FROM orders WHERE id=$1 FOR UPDATE",[id]);
   if(!current.rowCount){await client.query("ROLLBACK");return res.status(404).json({error:"Order not found."});}
   const order=current.rows[0];
   if(order.status==="cancelled" || order.status==="expired" || order.status==="delivered") {
    await client.query("ROLLBACK"); return res.status(409).json({error:"This order is already in a final state."});
   }
   if(status==="cancelled") {
    if(order.payment_state==="paid"||order.payment_state==="partially_refunded"){await client.query("ROLLBACK");return res.status(409).json({error:"Paid orders require the refund workflow before cancellation."});}
    await client.query("UPDATE products p SET reserved_quantity=GREATEST(0,p.reserved_quantity-x.quantity),updated_at=now() FROM (SELECT product_id,SUM(quantity)::int AS quantity FROM order_items WHERE order_id=$1 AND product_id IS NOT NULL GROUP BY product_id) x WHERE p.id=x.product_id",[id]);
   } else if(order.payment_state!=="paid") {
    await client.query("ROLLBACK");return res.status(409).json({error:"An order cannot move into fulfilment until its payment is verified."});
   }
   const updated=await client.query("UPDATE orders SET status=$1,updated_at=now() WHERE id=$2 RETURNING id,order_number,status,payment_state",[status,id]);
   await client.query("INSERT INTO audit_logs (actor_email,action,entity_type,entity_id,details) VALUES ($1,'order.status_changed','order',$2,$3)",[actor.email,id,JSON.stringify({from:order.status,to:status})]);
   await client.query("COMMIT");return res.status(200).json({order:updated.rows[0]});
  } catch(error){await client.query("ROLLBACK");console.error("Order status update failed",error);return res.status(500).json({error:"Unable to update order."});}
  finally{client.release();}
 }
 return methodNotAllowed(res,["GET","PATCH"]);
}
