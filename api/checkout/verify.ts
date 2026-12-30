import type { VercelRequest, VercelResponse } from '@vercel/node';
import { pool, requireDatabase, withTransaction } from '../../server/db';
import { methodNotAllowed } from '../../server/http';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'GET') return methodNotAllowed(res,['GET']);
  try {
    requireDatabase();
    const secret=process.env.PAYSTACK_SECRET_KEY;
    const reference=String(req.query.reference||'');
    if(!secret) return res.status(503).json({error:'Payment gateway is not configured.'});
    if(!reference||reference.length>100) return res.status(422).json({error:'A valid payment reference is required.'});
    const response=await fetch('https://api.paystack.co/transaction/verify/'+encodeURIComponent(reference),{headers:{Authorization:'Bearer '+secret}});
    const result=await response.json() as {status?:boolean;message?:string;data?:{status?:string;reference?:string;amount?:number;currency?:string;id?:number}};
    if(!response.ok||!result.status||!result.data) return res.status(502).json({error:result.message||'Unable to verify payment right now.'});
    const data=result.data;
    const outcome=await withTransaction(async client=>{
      const payment=await client.query('SELECT id,order_id,amount_minor,currency,status FROM payments WHERE provider_reference=$1 FOR UPDATE',[reference]);
      if(!payment.rowCount) throw new Error('Payment reference was not found.');
      const row=payment.rows[0];
      if(Number(data.amount)!==Number(row.amount_minor)||data.currency!==row.currency) throw new Error('Verified payment amount or currency does not match the order.');
      if(row.status==='success') return {status:'paid' as const,orderId:row.order_id};
      if(data.status==='success'){
        if(row.status!=='pending') throw new Error('This payment is no longer pending.');
        const lines=await client.query('SELECT variant_id,quantity FROM order_items WHERE order_id=$1 AND variant_id IS NOT NULL',[row.order_id]);
        for(const line of lines.rows){
          const updated=await client.query('UPDATE inventory SET quantity_on_hand=quantity_on_hand-$2,quantity_reserved=quantity_reserved-$2,updated_at=now() WHERE variant_id=$1 AND quantity_on_hand >= $2 AND quantity_reserved >= $2 RETURNING variant_id',[line.variant_id,line.quantity]);
          if(!updated.rowCount) throw new Error('Inventory reservation could not be committed.');
          await client.query("INSERT INTO inventory_movements(variant_id,order_id,movement_type,quantity_delta,note) VALUES($1,$2,'sale',$3,'Paid order')",[line.variant_id,row.order_id,-Number(line.quantity)]);
        }
        await client.query("UPDATE payments SET status='success',provider_transaction_id=$2,verified_at=now(),updated_at=now(),raw_metadata=$3::jsonb WHERE id=$1",[row.id,data.id?String(data.id):null,JSON.stringify(result)]);
        await client.query("UPDATE orders SET payment_status='paid',status='paid',updated_at=now() WHERE id=$1",[row.order_id]);
        return {status:'paid' as const,orderId:row.order_id};
      }
      if(data.status==='failed'||data.status==='abandoned'){
        if(row.status==='pending'){
          const lines=await client.query('SELECT variant_id,quantity FROM order_items WHERE order_id=$1 AND variant_id IS NOT NULL',[row.order_id]);
          for(const line of lines.rows){
            await client.query('UPDATE inventory SET quantity_reserved=GREATEST(quantity_reserved-$2,0),updated_at=now() WHERE variant_id=$1',[line.variant_id,line.quantity]);
            await client.query("INSERT INTO inventory_movements(variant_id,order_id,movement_type,quantity_delta,note) VALUES($1,$2,'release',$3,'Payment failed or abandoned')",[line.variant_id,row.order_id,-Number(line.quantity)]);
          }
          await client.query("UPDATE payments SET status='failed',updated_at=now(),raw_metadata=$2::jsonb WHERE id=$1",[row.id,JSON.stringify(result)]);
          await client.query("UPDATE orders SET payment_status='failed',status='payment_failed',updated_at=now() WHERE id=$1",[row.order_id]);
        }
        return {status:'failed' as const,orderId:row.order_id};
      }
      return {status:'pending' as const,orderId:row.order_id};
    });
    return res.status(200).json(outcome);
  }catch(error){
    const message=error instanceof Error?error.message:'Payment verification failed.';
    return res.status(message.includes('not found')?404:400).json({error:message});
  }
}
