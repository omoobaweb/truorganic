import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomUUID } from 'node:crypto';
import { pool, requireDatabase, withTransaction } from '../../server/db';
import { body, fail, methodNotAllowed } from '../../server/http';

interface CheckoutInput {
  customerName?: string; customerEmail?: string; customerPhone?: string;
  deliveryAddress?: { recipientName?: string; phone?: string; addressLine1?: string; addressLine2?: string; city?: string; state?: string; deliveryNote?: string };
  items?: Array<{ variantId: string; quantity: number }>;
  customerNote?: string;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'POST') return methodNotAllowed(res,['POST']);
  try {
    requireDatabase();
    const secret = process.env.PAYSTACK_SECRET_KEY;
    const appUrl = process.env.APP_URL;
    if (!secret || !appUrl) throw new Error('Paystack and APP_URL settings are not configured.');
    const input = body<CheckoutInput>(req);
    const name = String(input.customerName || '').trim();
    const email = String(input.customerEmail || '').trim().toLowerCase();
    const phone = String(input.customerPhone || '').trim();
    const address = input.deliveryAddress || {};
    const items = input.items || [];
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || !phone || !address.addressLine1 || !address.city || !address.state) {
      return res.status(422).json({ error: 'Enter valid contact and complete delivery details.' });
    }
    if (!items.length || items.length > 50 || items.some(i => !i.variantId || !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 100)) {
      return res.status(422).json({ error: 'Your cart contains invalid items or quantities.' });
    }
    const uniqueIds = [...new Set(items.map(i => i.variantId))];
    if (uniqueIds.length !== items.length) return res.status(422).json({ error: 'Duplicate cart lines are not allowed.' });
    const deliveryFee = Math.max(0, Number.parseInt(process.env.DELIVERY_FEE_MINOR || '0',10));
    if (!Number.isSafeInteger(deliveryFee)) throw new Error('Delivery fee configuration is invalid.');
    const reference = `TRU-${randomUUID().replace(/-/g,'').slice(0,20).toUpperCase()}`;
    const created = await withTransaction(async client => {
      const products = await client.query(`
        SELECT v.id AS variant_id, v.product_id, v.sku, v.name AS variant_name, v.price_minor,
          p.name AS product_name, p.vendor_id, i.quantity_on_hand, i.quantity_reserved
        FROM product_variants v
        JOIN products p ON p.id=v.product_id
        JOIN vendors vd ON vd.id=p.vendor_id AND vd.status='approved'
        JOIN inventory i ON i.variant_id=v.id
        WHERE v.id=ANY($1::uuid[]) AND v.is_active=TRUE AND p.status='active'
        FOR UPDATE OF i`,[uniqueIds]);
      if (products.rowCount !== uniqueIds.length) throw new Error('One or more products are unavailable.');
      const byId = new Map(products.rows.map(row => [row.variant_id,row]));
      let subtotal = 0;
      const orderLines = items.map(item => {
        const row = byId.get(item.variantId);
        if (!row) throw new Error('A product in your cart is no longer available.');
        const available = Number(row.quantity_on_hand)-Number(row.quantity_reserved);
        if (available < item.quantity) throw new Error(`Insufficient stock for ${row.product_name}.`);
        const lineTotal = Number(row.price_minor)*item.quantity;
        if (!Number.isSafeInteger(lineTotal)) throw new Error('Order amount is invalid.');
        subtotal += lineTotal;
        return { ...row, quantity:item.quantity, lineTotal };
      });
      const total = subtotal+deliveryFee;
      if (!Number.isSafeInteger(total) || total < 100) throw new Error('The order total must be at least ₦100.');
      const order = await client.query(`
        INSERT INTO orders(customer_name,customer_email,customer_phone,status,payment_status,currency,subtotal_minor,delivery_fee_minor,total_minor,delivery_address,customer_note)
        VALUES($1,$2,$3,'pending_payment','pending','NGN',$4,$5,$6,$7::jsonb,$8)
        RETURNING id,order_number`,
        [name,email,phone,subtotal,deliveryFee,total,JSON.stringify({...address,recipientName:address.recipientName || name,phone:address.phone || phone}),input.customerNote || null]);
      for (const line of orderLines) {
        await client.query(`INSERT INTO order_items(order_id,vendor_id,product_id,variant_id,product_name_snapshot,variant_name_snapshot,sku_snapshot,quantity,unit_price_minor,line_total_minor)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [order.rows[0].id,line.vendor_id,line.product_id,line.variant_id,line.product_name,line.variant_name,line.sku,line.quantity,line.price_minor,line.lineTotal]);
        await client.query('UPDATE inventory SET quantity_reserved=quantity_reserved+$2,updated_at=now() WHERE variant_id=$1',[line.variant_id,line.quantity]);
        await client.query(`INSERT INTO inventory_movements(variant_id,order_id,movement_type,quantity_delta,note)
          VALUES($1,$2,'reservation',$3,'Reserved for checkout')`,[line.variant_id,order.rows[0].id,line.quantity]);
      }
      await client.query(`INSERT INTO payments(order_id,provider,provider_reference,amount_minor,currency,status)
        VALUES($1,'paystack',$2,$3,'NGN','pending')`,[order.rows[0].id,reference,total]);
      return { orderId:order.rows[0].id, orderNumber:String(order.rows[0].order_number), total };
    });
    try {
      const response = await fetch('https://api.paystack.co/transaction/initialize',{
        method:'POST',
        headers:{ Authorization:`Bearer ${secret}`,'Content-Type':'application/json' },
        body:JSON.stringify({ email, amount:created.total, currency:'NGN', reference, callback_url:`${appUrl.replace(/\/$/,'')}/marketplace/checkout/complete`, metadata:{ order_id:created.orderId, order_number:created.orderNumber } })
      });
      const payload = await response.json() as { status?:boolean; message?:string; data?:{ authorization_url?:string; access_code?:string; reference?:string } };
      if (!response.ok || !payload.status || !payload.data?.authorization_url) throw new Error(payload.message || 'Could not initialize payment.');
      return res.status(200).json({ orderId:created.orderId, orderNumber:created.orderNumber, reference, authorizationUrl:payload.data.authorization_url, totalMinor:created.total, currency:'NGN' });
    } catch (paymentError) {
      await withTransaction(async client => {
        const lines = await client.query('SELECT variant_id,quantity FROM order_items WHERE order_id=$1 AND variant_id IS NOT NULL',[created.orderId]);
        for (const line of lines.rows) {
          await client.query('UPDATE inventory SET quantity_reserved=GREATEST(quantity_reserved-$2,0),updated_at=now() WHERE variant_id=$1',[line.variant_id,line.quantity]);
          await client.query(`INSERT INTO inventory_movements(variant_id,order_id,movement_type,quantity_delta,note)
            VALUES($1,$2,'release',$3,'Payment initialization failed')`,[line.variant_id,created.orderId,-Number(line.quantity)]);
        }
        await client.query(`UPDATE payments SET status='failed',updated_at=now() WHERE provider_reference=$1`,[reference]);
        await client.query(`UPDATE orders SET status='payment_failed',payment_status='failed',updated_at=now() WHERE id=$1`,[created.orderId]);
      });
      throw paymentError;
    }
  } catch (error) {
    return fail(res,error);
  }
}
