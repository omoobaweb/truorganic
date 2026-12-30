import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { withTransaction, requireDatabase } from '../../server/db';
import { methodNotAllowed } from '../../server/http';

export const config = { api: { bodyParser: false } };

async function rawBody(req: VercelRequest): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return methodNotAllowed(res,['POST']);
  try {
    requireDatabase();
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) return res.status(503).json({ error:'Payment gateway is not configured.' });
    const raw = await rawBody(req);
    const signature = String(req.headers['x-paystack-signature'] || '');
    const expected = createHmac('sha512',secret).update(raw).digest('hex');
    const suppliedBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (!signature || suppliedBuffer.length !== expectedBuffer.length || !timingSafeEqual(suppliedBuffer,expectedBuffer)) {
      return res.status(401).json({ error:'Invalid webhook signature.' });
    }
    const event = JSON.parse(raw.toString('utf8')) as { event?:string; data?:{ reference?:string; amount?:number; currency?:string; id?:number } };
    const data = event.data;
    if (!data?.reference) return res.status(200).json({ received:true });
    if (event.event === 'charge.success') {
      await withTransaction(async client => {
        const payment = await client.query(`SELECT p.id,p.order_id,p.amount_minor,p.currency,p.status
          FROM payments p WHERE p.provider_reference=$1 FOR UPDATE`,[data.reference]);
        if (!payment.rowCount || payment.rows[0].status !== 'pending') return;
        const row = payment.rows[0];
        if (Number(data.amount) !== Number(row.amount_minor) || data.currency !== row.currency) throw new Error('Payment amount or currency does not match the order.');
        const lines = await client.query('SELECT variant_id,quantity FROM order_items WHERE order_id=$1 AND variant_id IS NOT NULL',[row.order_id]);
        for (const line of lines.rows) {
          const updated = await client.query(`UPDATE inventory SET quantity_on_hand=quantity_on_hand-$2, quantity_reserved=quantity_reserved-$2, updated_at=now()
            WHERE variant_id=$1 AND quantity_on_hand >= $2 AND quantity_reserved >= $2 RETURNING variant_id`,[line.variant_id,line.quantity]);
          if (!updated.rowCount) throw new Error('Inventory reservation could not be committed.');
          await client.query(`INSERT INTO inventory_movements(variant_id,order_id,movement_type,quantity_delta,note)
            VALUES($1,$2,'sale',$3,'Paid order')`,[line.variant_id,row.order_id,-Number(line.quantity)]);
        }
        await client.query(`UPDATE payments SET status='success',provider_transaction_id=$2,verified_at=now(),updated_at=now(),raw_metadata=$3::jsonb WHERE id=$1`,
          [row.id,data.id ? String(data.id) : null,JSON.stringify(event)]);
        await client.query(`UPDATE orders SET payment_status='paid',status='paid',updated_at=now() WHERE id=$1`,[row.order_id]);
      });
    } else if (event.event === 'charge.failed') {
      await withTransaction(async client => {
        const payment = await client.query('SELECT id,order_id,status FROM payments WHERE provider_reference=$1 FOR UPDATE',[data.reference]);
        if (!payment.rowCount || payment.rows[0].status !== 'pending') return;
        const orderId = payment.rows[0].order_id;
        const lines = await client.query('SELECT variant_id,quantity FROM order_items WHERE order_id=$1 AND variant_id IS NOT NULL',[orderId]);
        for (const line of lines.rows) {
          await client.query('UPDATE inventory SET quantity_reserved=GREATEST(quantity_reserved-$2,0),updated_at=now() WHERE variant_id=$1',[line.variant_id,line.quantity]);
          await client.query(`INSERT INTO inventory_movements(variant_id,order_id,movement_type,quantity_delta,note)
            VALUES($1,$2,'release',$3,'Payment failed; reservation released')`,[line.variant_id,orderId,-Number(line.quantity)]);
        }
        await client.query(`UPDATE payments SET status='failed',updated_at=now(),raw_metadata=$2::jsonb WHERE id=$1`,[payment.rows[0].id,JSON.stringify(event)]);
        await client.query(`UPDATE orders SET payment_status='failed',status='payment_failed',updated_at=now() WHERE id=$1`,[orderId]);
      });
    }
    return res.status(200).json({ received:true });
  } catch (error) {
    // Return 5xx so Paystack retries transient database or processing failures.
    const message = error instanceof Error ? error.message : 'Webhook processing failed.';
    return res.status(500).json({ error:message });
  }
}
