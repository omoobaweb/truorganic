import type { VercelRequest, VercelResponse } from '@vercel/node';
import { pool, requireDatabase } from '../../server/db';
import { requireAdmin } from '../../server/auth';
import { body, fail, methodNotAllowed } from '../../server/http';

interface UpdateInput { id?: string; status?: string; trackingReference?: string; carrier?: string; notes?: string }
const allowed = new Set(['processing','ready_for_dispatch','shipped','delivered']);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control','no-store');
  try {
    requireDatabase();
    requireAdmin(req);
    if (req.method === 'GET') {
      const result = await pool.query(`
        SELECT o.id, o.order_number AS "orderNumber", o.customer_name AS "customerName",
          o.customer_email AS "customerEmail", o.customer_phone AS "customerPhone",
          o.status, o.payment_status AS "paymentStatus", o.currency,
          o.subtotal_minor AS "subtotalMinor", o.delivery_fee_minor AS "deliveryFeeMinor",
          o.total_minor AS "totalMinor", o.delivery_address AS "deliveryAddress", o.created_at AS "createdAt",
          COALESCE((SELECT json_agg(json_build_object('name',oi.product_name_snapshot,'variant',oi.variant_name_snapshot,'quantity',oi.quantity,'lineTotalMinor',oi.line_total_minor)) FROM order_items oi WHERE oi.order_id=o.id),'[]'::json) AS items
        FROM orders o ORDER BY o.created_at DESC LIMIT 100`);
      return res.status(200).json({ orders: result.rows });
    }
    if (req.method === 'PATCH') {
      const input = body<UpdateInput>(req);
      if (!input.id || !input.status || !allowed.has(input.status)) return res.status(422).json({ error: 'A valid order ID and fulfilment status are required.' });
      const result = await pool.query('UPDATE orders SET status=$2, updated_at=now() WHERE id=$1 AND payment_status='paid' RETURNING id', [input.id,input.status]);
      if (!result.rowCount) return res.status(404).json({ error: 'Order not found.' });
      if (input.trackingReference || input.carrier || input.notes) {
        await pool.query(`INSERT INTO shipments(order_id, carrier, tracking_reference, status, notes)
          VALUES($1,$2,$3,$4,$5)`,[input.id,input.carrier || null,input.trackingReference || null,input.status === 'shipped' ? 'dispatched' : 'pending',input.notes || null]);
      }
      return res.status(200).json({ updated: true });
    }
    return methodNotAllowed(res,['GET','PATCH']);
  } catch (error) {
    return fail(res,error);
  }
}
