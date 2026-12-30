import type { VercelRequest,VercelResponse } from "@vercel/node";
import { timingSafeEqual } from "node:crypto";
import { getPool } from "../../lib/server/db";
import { methodNotAllowed } from "../../lib/server/http";
export default async function handler(req:VercelRequest,res:VercelResponse) {
 if(req.method!=="POST"&&req.method!=="GET")return methodNotAllowed(res,["GET","POST"]);
 const expected=process.env.CRON_SECRET??""; const supplied=req.headers.authorization?.replace(/^Bearer\s+/i,"")??"";
 if(!expected||supplied.length!==expected.length||!timingSafeEqual(Buffer.from(supplied),Buffer.from(expected)))return res.status(401).json({error:"Unauthorized."});
 const client=await getPool().connect();
 try {
  await client.query("BEGIN");
  const expired=await client.query("SELECT id FROM orders WHERE status='awaiting_payment' AND payment_state<>'paid' AND reservation_expires_at IS NOT NULL AND reservation_expires_at<=now() FOR UPDATE SKIP LOCKED");
  for(const order of expired.rows) {
   await client.query("UPDATE products p SET reserved_quantity=GREATEST(0,p.reserved_quantity-x.quantity),updated_at=now() FROM (SELECT product_id,SUM(quantity)::int AS quantity FROM order_items WHERE order_id=$1 AND product_id IS NOT NULL GROUP BY product_id) x WHERE p.id=x.product_id",[order.id]);
   await client.query("UPDATE orders SET status='expired',updated_at=now() WHERE id=$1",[order.id]);
  }
  await client.query("COMMIT");return res.status(200).json({releasedOrders:expired.rowCount??0});
 } catch(error){await client.query("ROLLBACK");console.error("Reservation cleanup failed",error);return res.status(500).json({error:"Unable to release expired reservations."});}
 finally{client.release();}
}
