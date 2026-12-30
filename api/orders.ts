import type { VercelRequest,VercelResponse } from "@vercel/node";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getPool } from "../lib/server/db";
import { getRequestBody,methodNotAllowed } from "../lib/server/http";
const checkoutInput=z.object({
 customerName:z.string().trim().min(2).max(160),email:z.string().trim().email().max(254),phone:z.string().trim().min(7).max(30),
 address:z.object({line1:z.string().trim().min(3).max(180),line2:z.string().trim().max(180).optional(),city:z.string().trim().min(2).max(100),state:z.string().trim().min(2).max(100),postalCode:z.string().trim().max(20).optional(),country:z.string().trim().min(2).max(80).default("Nigeria")}),
 deliveryNotes:z.string().trim().max(1000).optional(),
 items:z.array(z.object({productId:z.string().uuid(),quantity:z.number().int().min(1).max(50)})).min(1).max(40)
});
export default async function handler(req:VercelRequest,res:VercelResponse) {
 if(req.method!=="POST")return methodNotAllowed(res,["POST"]);
 const parsed=checkoutInput.safeParse(getRequestBody(req)); if(!parsed.success)return res.status(400).json({error:"Please check the checkout details.",details:parsed.error.flatten()});
 const input=parsed.data; const quantities=new Map<string,number>();
 for(const item of input.items)quantities.set(item.productId,(quantities.get(item.productId)??0)+item.quantity);
 const client=await getPool().connect();
 try {
  await client.query("BEGIN"); const ids=[...quantities.keys()];
  const products=await client.query("SELECT p.id,p.vendor_id,p.name,p.sku,p.price_kobo,p.stock_quantity,p.reserved_quantity FROM products p JOIN vendors v ON v.id=p.vendor_id WHERE p.id=ANY($1::uuid[]) AND p.status='published' AND p.deleted_at IS NULL AND v.status='approved' FOR UPDATE OF p",[ids]);
  if(products.rowCount!==ids.length){await client.query("ROLLBACK");return res.status(409).json({error:"One or more products are no longer available."});}
  let subtotal=0; const lineItems:Array<{id:string;vendor_id:string;name:string;sku:string|null;quantity:number;unitPrice:number;lineTotal:number}>=[];
  for(const product of products.rows) {
   const quantity=quantities.get(product.id)??0; const available=Number(product.stock_quantity)-Number(product.reserved_quantity);
   if(quantity>available){await client.query("ROLLBACK");return res.status(409).json({error:"Insufficient stock for "+product.name+". Available: "+Math.max(available,0)+"."});}
   const unitPrice=Number(product.price_kobo); if(!Number.isSafeInteger(unitPrice)||unitPrice<0||unitPrice*quantity>Number.MAX_SAFE_INTEGER){await client.query("ROLLBACK");return res.status(422).json({error:"A product price is outside the supported amount range."});}
   const lineTotal=unitPrice*quantity; subtotal+=lineTotal; lineItems.push({id:product.id,vendor_id:product.vendor_id,name:product.name,sku:product.sku,quantity,unitPrice,lineTotal});
  }
  if(!Number.isSafeInteger(subtotal)){await client.query("ROLLBACK");return res.status(422).json({error:"Order total is outside the supported amount range."});}
  const customer=await client.query("INSERT INTO customers (full_name,email,phone) VALUES ($1,lower($2),$3) RETURNING id",[input.customerName,input.email,input.phone]);
  const orderNumber="TO-"+new Date().toISOString().slice(0,10).replace(/-/g,"")+"-"+randomBytes(3).toString("hex").toUpperCase();
  const created=await client.query("INSERT INTO orders (order_number,customer_id,customer_name,customer_email,customer_phone,shipping_address,delivery_notes,subtotal_kobo,total_kobo,reservation_expires_at) VALUES ($1,$2,$3,lower($4),$5,$6,$7,$8,$8,now()+interval '30 minutes') RETURNING id,order_number,subtotal_kobo,total_kobo,status,payment_state,reservation_expires_at",
   [orderNumber,customer.rows[0].id,input.customerName,input.email,input.phone,JSON.stringify(input.address),input.deliveryNotes??null,subtotal]);
  const order=created.rows[0];
  for(const item of lineItems) {
   await client.query("UPDATE products SET reserved_quantity=reserved_quantity+$1,updated_at=now() WHERE id=$2",[item.quantity,item.id]);
   await client.query("INSERT INTO order_items (order_id,product_id,vendor_id,product_name,sku,unit_price_kobo,quantity,line_total_kobo) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",[order.id,item.id,item.vendor_id,item.name,item.sku,item.unitPrice,item.quantity,item.lineTotal]);
  }
  await client.query("COMMIT");
  return res.status(201).json({order:{...order,currency:"NGN"},nextStep:"Payment is not enabled yet. This order is reserved for 30 minutes and remains unpaid until a payment provider is connected and payment is verified."});
 } catch(error) {
  await client.query("ROLLBACK"); console.error("Checkout order creation failed",error); return res.status(500).json({error:"Unable to place this order right now."});
 } finally {client.release();}
}
