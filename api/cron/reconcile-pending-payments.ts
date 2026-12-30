import type { VercelRequest, VercelResponse } from '@vercel/node';
import { pool, requireDatabase, withTransaction } from '../../server/db';
import { methodNotAllowed, safeEqual } from '../../server/http';

interface PaystackVerifyResponse {
  status?: boolean;
  data?: { status?: string; reference?: string; amount?: number; currency?: string; id?: number };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET') return methodNotAllowed(res,['GET']);
  try {
    requireDatabase();
    const cronSecret=process.env.CRON_SECRET;
    const paystackSecret=process.env.PAYSTACK_SECRET_KEY;
    if(!cronSecret||!paystackSecret) return res.status(503).json({error:'Payment reconciliation is not configured.'});
    const auth=String(req.headers.authorization||'');
    if(!safeEqual(auth,'Bearer '+cronSecret)) return res.status(401).json({error:'Unauthorized.'});

    const pending=await pool.query(`
      SELECT p.provider_reference AS reference
      FROM payments p JOIN orders o ON o.id=p.order_id
      WHERE p.status='pending' AND o.status='pending_payment'
        AND o.created_at < now()-interval '20 minutes'
      ORDER BY o.created_at ASC LIMIT 30`);
    let paid=0, released=0, stillPending=0, errors=0;

    for(const item of pending.rows){
      try{
        const response=await fetch('https://api.paystack.co/transaction/verify/'+encodeURIComponent(item.reference),{
          headers:{Authorization:'Bearer '+paystackSecret},signal:AbortSignal.timeout(10000)
        });
        const verified=await response.json() as PaystackVerifyResponse;
        if(!response.ok||!verified.status||!verified.data){errors++;continue;}
        const data=verified.data;
        if(data.status!=='success'&&data.status!=='failed'&&data.status!=='abandoned'){stillPending++;continue;}
        const outcome=await withTransaction(async client=>{
          const payment=await client.query('SELECT id,order_id,amount_minor,currency,status FROM payments WHERE provider_reference=$1 FOR UPDATE',[item.reference]);
          if(!payment.rowCount||payment.rows[0].status!=='pending')return 'skipped';
          const row=payment.rows[0];
          if(Number(data.amount)!==Number(row.amount_minor)||data.currency!==row.currency)throw new Error('Payment amount mismatch.');
          const lines=await client.query('SELECT variant_id,quantity FROM order_items WHERE order_id=$1 AND variant_id IS NOT NULL',[row.order_id]);
          if(data.status==='success'){
            for(const line of lines.rows){
              const updated=await client.query('UPDATE inventory SET quantity_on_hand=quantity_on_hand-$2,quantity_reserved=quantity_reserved-$2,updated_at=now() WHERE variant_id=$1 AND quantity_on_hand >= $2 AND quantity_reserved >= $2 RETURNING variant_id',[line.variant_id,line.quantity]);
              if(!updated.rowCount)throw new Error('Inventory reservation could not be committed.');
              await client.query("INSERT INTO inventory_movements(variant_id,order_id,movement_type,quantity_delta,note) VALUES($1,$2,'sale',$3,'Paid order reconciled from Paystack')",[line.variant_id,row.order_id,-Number(line.quantity)]);
            }
            await client.query("UPDATE payments SET status='success',provider_transaction_id=$2,verified_at=now(),updated_at=now(),raw_metadata=$3::jsonb WHERE id=$1",[row.id,data.id?String(data.id):null,JSON.stringify(verified)]);
            await client.query("UPDATE orders SET payment_status='paid',status='paid',updated_at=now() WHERE id=$1",[row.order_id]);
            return 'paid';
          }
          for(const line of lines.rows){
            await client.query('UPDATE inventory SET quantity_reserved=GREATEST(quantity_reserved-$2,0),updated_at=now() WHERE variant_id=$1',[line.variant_id,line.quantity]);
            await client.query("INSERT INTO inventory_movements(variant_id,order_id,movement_type,quantity_delta,note) VALUES($1,$2,'release',$3,'Paystack confirmed failed or abandoned payment')",[line.variant_id,row.order_id,-Number(line.quantity)]);
          }
          await client.query("UPDATE payments SET status='failed',updated_at=now(),raw_metadata=$2::jsonb WHERE id=$1",[row.id,JSON.stringify(verified)]);
          await client.query("UPDATE orders SET payment_status='failed',status='payment_failed',updated_at=now() WHERE id=$1",[row.order_id]);
          return 'released';
        });
        if(outcome==='paid')paid++;else if(outcome==='released')released++;
      }catch(error){errors++;console.error('Payment reconciliation failed for reference',item.reference,error);}
    }
    return res.status(200).json({checked:pending.rowCount||0,paid,released,stillPending,errors});
  }catch(error){
    console.error('Payment reconciliation job failed:',error);
    return res.status(500).json({error:'Payment reconciliation failed.'});
  }
}
