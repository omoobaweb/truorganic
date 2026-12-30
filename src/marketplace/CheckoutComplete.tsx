import { useEffect, useState } from 'react';
import { CheckCircle2, CircleAlert, LoaderCircle, ArrowLeft } from 'lucide-react';

const CART_KEY='truorganic-marketplace-cart-v1';
export default function CheckoutComplete(){
  const [status,setStatus]=useState<'checking'|'paid'|'failed'|'pending'|'error'>('checking');
  const [message,setMessage]=useState('Confirming your payment securely with Paystack…');
  const [orderId,setOrderId]=useState('');
  useEffect(()=>{
    const reference=new URLSearchParams(window.location.search).get('reference');
    if(!reference){setStatus('error');setMessage('We could not find a payment reference.');return;}
    fetch('/api/checkout/verify?reference='+encodeURIComponent(reference))
      .then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||'Payment verification could not be completed.');return data;})
      .then(data=>{
        setOrderId(data.orderId||'');
        if(data.status==='paid'){localStorage.removeItem(CART_KEY);setStatus('paid');setMessage('Your payment is confirmed. TruORGANIC will begin processing your order.');}
        else if(data.status==='failed'){setStatus('failed');setMessage('The payment was not completed. Your cart is still available so you can try again.');}
        else{setStatus('pending');setMessage('Your payment is still being confirmed. Please refresh this page in a moment or contact TruORGANIC with your payment reference.');}
      })
      .catch(error=>{setStatus('error');setMessage(error instanceof Error?error.message:'Payment verification failed.');});
  },[]);
  const Icon=status==='paid'?CheckCircle2:status==='checking'?LoaderCircle:CircleAlert;
  return <main className="checkout-result-page"><section className="checkout-result-card"><span className={'checkout-result-icon '+status}><Icon size={34}/></span><small>TRUORGANIC MARKETPLACE</small><h1>{status==='paid'?'Order confirmed':status==='checking'?'Confirming payment':status==='failed'?'Payment not completed':status==='pending'?'Payment pending':'Unable to confirm payment'}</h1><p>{message}</p>{orderId&&<div className="checkout-order-ref">Order reference <b>{orderId}</b></div>}<a className="button" href="/#marketplace"><ArrowLeft size={15}/> Return to marketplace</a><a className="checkout-contact" href="mailto:truorganicinitiative@gmail.com">Need help? Contact TruORGANIC</a></section></main>;
}
