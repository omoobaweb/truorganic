import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Package, ShoppingBag, LogOut, RefreshCw, Save, Archive, Boxes } from 'lucide-react';
import type { MarketplaceProduct } from './types';

interface Order { id:string; orderNumber:string; customerName:string; customerEmail:string; customerPhone:string; deliveryAddress:{addressLine1?:string;addressLine2?:string;city?:string;state?:string;deliveryNote?:string}; status:string; paymentStatus:string; totalMinor:number; items:Array<{name:string;variant:string;quantity:number;lineTotalMinor:number}> }
const money=(minor:number)=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(minor/100);
const TOKEN_KEY='truorganic-admin-token';

export default function AdminDashboard(){
  const [token,setToken]=useState(()=>sessionStorage.getItem(TOKEN_KEY)||'');
  const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
  const [error,setError]=useState(''); const [tab,setTab]=useState<'products'|'orders'>('products');
  const [products,setProducts]=useState<MarketplaceProduct[]>([]); const [orders,setOrders]=useState<Order[]>([]);
  const [busy,setBusy]=useState(false); const [editing,setEditing]=useState<string|null>(null);
  const [form,setForm]=useState({name:'',slug:'',shortDescription:'',description:'',price:'',stock:'0',sku:'',imageUrl:'',status:'draft'});
  const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};

  const load=useCallback(async()=>{
    if(!token)return;
    setBusy(true);setError('');
    try{
      const [p,o]=await Promise.all([fetch('/api/marketplace/products?admin=1',{headers}),fetch('/api/admin/orders',{headers})]);
      if(p.status===401||o.status===401)throw new Error('Your session has expired. Please sign in again.');
      const pd=await p.json(),od=await o.json();
      if(!p.ok)throw new Error(pd.error||'Could not load products.');
      if(!o.ok)throw new Error(od.error||'Could not load orders.');
      setProducts(pd.products||[]);setOrders(od.orders||[]);
    }catch(err){setError(err instanceof Error?err.message:'Could not load dashboard data.');}
    finally{setBusy(false);}
  },[token]);
  useEffect(()=>{if(token)void load();},[token,load]);

  async function login(event:FormEvent){
    event.preventDefault();setBusy(true);setError('');
    try{const response=await fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Sign-in failed.');sessionStorage.setItem(TOKEN_KEY,data.token);setToken(data.token);setPassword('');}
    catch(err){setError(err instanceof Error?err.message:'Sign-in failed.');}
    finally{setBusy(false);}
  }
  function logout(){sessionStorage.removeItem(TOKEN_KEY);setToken('');setProducts([]);setOrders([]);}
  function resetForm(){setEditing(null);setForm({name:'',slug:'',shortDescription:'',description:'',price:'',stock:'0',sku:'',imageUrl:'',status:'draft'});}
  function edit(product:MarketplaceProduct){const variant=product.variants?.[0];setEditing(product.id);setForm({name:product.name,slug:product.slug,shortDescription:product.shortDescription||'',description:product.description||'',price:variant?(variant.priceMinor/100).toFixed(2):'',stock:String(variant?.quantityOnHand??variant?.availableQuantity??0),sku:variant?.sku||'',imageUrl:product.imageUrl||'',status:product.status});window.scrollTo({top:0,behavior:'smooth'});}
  async function saveProduct(event:FormEvent){
    event.preventDefault();setBusy(true);setError('');
    try{
      const payload={...(editing?{id:editing}:{}),name:form.name,slug:form.slug,shortDescription:form.shortDescription,description:form.description,priceMinor:Math.round(Number(form.price)*100),stock:Number(form.stock),sku:form.sku||undefined,imageUrl:form.imageUrl,status:form.status};
      const response=await fetch('/api/marketplace/products',{method:editing?'PATCH':'POST',headers,body:JSON.stringify(payload)});const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not save product.');resetForm();await load();
    }catch(err){setError(err instanceof Error?err.message:'Could not save product.');}
    finally{setBusy(false);}
  }
  async function archiveProduct(id:string){if(!window.confirm('Archive this product? It will no longer appear in the public store.'))return;try{const response=await fetch('/api/marketplace/products?id='+encodeURIComponent(id),{method:'DELETE',headers});const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not archive product.');await load();}catch(err){setError(err instanceof Error?err.message:'Could not archive product.');}}
  async function updateOrder(order:Order,status:string){try{const response=await fetch('/api/admin/orders',{method:'PATCH',headers,body:JSON.stringify({id:order.id,status})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not update order.');await load();}catch(err){setError(err instanceof Error?err.message:'Could not update order.');}}

  if(!token)return <main className="admin-login-page"><a href="/" className="admin-back"><ArrowLeft size={16}/> Back to website</a><form className="admin-login-card" onSubmit={login}><span className="admin-brand-mark"><Package size={28}/></span><small>TRUORGANIC MARKETPLACE</small><h1>Administrator sign in</h1><p>Manage the product catalogue, stock and customer orders.</p><label>Admin email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="username"/></label><label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password"/></label>{error&&<p className="admin-error">{error}</p>}<button className="admin-primary" disabled={busy}>{busy?'Signing in…':'Sign in securely'}</button><small>Access is restricted to authorised TruORGANIC administrators.</small></form></main>;

  return <main className="admin-page"><header className="admin-topbar"><a href="/" className="admin-brand"><Package/> <span>TruORGANIC <small>MARKETPLACE ADMIN</small></span></a><div><button onClick={()=>void load()} title="Refresh"><RefreshCw size={16}/></button><button onClick={logout}><LogOut size={16}/> Sign out</button></div></header>
    <div className="admin-content"><div className="admin-title"><div><small>COMMERCE OPERATIONS</small><h1>Marketplace dashboard</h1><p>Manage products, inventory and customer orders.</p></div><a href="/#marketplace">View storefront ↗</a></div>
      <div className="admin-stats"><article><Package/><span>Products</span><b>{products.length}</b></article><article><ShoppingBag/><span>Total orders</span><b>{orders.length}</b></article><article><Boxes/><span>Paid orders</span><b>{orders.filter(o=>o.paymentStatus==='paid').length}</b></article></div>
      <div className="admin-tabs"><button className={tab==='products'?'active':''} onClick={()=>setTab('products')}>Products & stock</button><button className={tab==='orders'?'active':''} onClick={()=>setTab('orders')}>Orders</button></div>
      {error&&<p className="admin-error admin-banner">{error}</p>}
      {tab==='products'?<div className="admin-products-layout"><form className="admin-product-form" onSubmit={saveProduct}><div className="admin-form-heading"><div><small>{editing?'EDIT LISTING':'NEW LISTING'}</small><h2>{editing?'Update product':'Add a product'}</h2></div>{editing&&<button type="button" onClick={resetForm}>Cancel</button>}</div>
        <label>Product name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value,slug:editing?form.slug:e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')})}/></label>
        <label>URL slug<input required value={form.slug} onChange={e=>setForm({...form,slug:e.target.value})}/></label>
        <label>Short description<input value={form.shortDescription} onChange={e=>setForm({...form,shortDescription:e.target.value})}/></label>
        <label>Full description<textarea rows={3} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
        <div className="admin-fields-two"><label>Price (₦)<input required type="number" min="0" step="0.01" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label><label>Stock quantity<input required type="number" min="0" step="1" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/></label></div>
        <label>SKU (optional)<input value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})}/></label><label>Product image URL<input type="url" placeholder="https://…" value={form.imageUrl} onChange={e=>setForm({...form,imageUrl:e.target.value})}/></label>
        <label>Publication status<select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="draft">Draft</option><option value="active">Published</option><option value="archived">Archived</option></select></label>
        <button className="admin-primary" disabled={busy}><Save size={16}/>{busy?'Saving…':editing?'Save changes':'Create product'}</button>
      </form><div className="admin-list"><div className="admin-list-head"><h2>Product catalogue</h2><span>{products.length} listings</span></div>{products.map(product=><article key={product.id}><div className="admin-product-thumb">{product.imageUrl?<img src={product.imageUrl} alt=""/>:<Package/>}</div><div className="admin-product-detail"><b>{product.name}</b><small>{product.status} · {product.variants?.[0]?.availableQuantity??0} in stock</small><strong>{product.variants?.[0]?money(product.variants[0].priceMinor):'No variant'}</strong></div><button onClick={()=>edit(product)}>Edit</button><button className="archive" onClick={()=>void archiveProduct(product.id)} title="Archive"><Archive size={15}/></button></article>)}</div></div>
      :<div className="admin-orders"><div className="admin-list-head"><h2>Customer orders</h2><span>{orders.length} orders</span></div>{orders.length===0?<div className="admin-empty">No orders have been placed yet.</div>:orders.map(order=><article key={order.id}><div className="admin-order-heading"><div><b>Order # {order.orderNumber}</b><small>{order.customerName} · {order.customerEmail} · {order.customerPhone}</small></div><strong>{money(order.totalMinor)}</strong></div><div className="admin-order-items">{order.items.map((item,i)=><span key={i}>{item.name} × {item.quantity}</span>)}</div><div className="admin-order-address"><b>Delivery:</b> {order.deliveryAddress?.addressLine1} {order.deliveryAddress?.addressLine2} · {order.deliveryAddress?.city}, {order.deliveryAddress?.state}{order.deliveryAddress?.deliveryNote?' · Note: '+order.deliveryAddress.deliveryNote:''}</div><div className="admin-order-footer"><span className={'order-status '+order.paymentStatus}>{order.paymentStatus}</span><span className="order-status">{order.status.replace(/_/g,' ')}</span><select value={order.status} disabled={order.paymentStatus!=='paid'} onChange={e=>void updateOrder(order,e.target.value)}><option value={order.status}>{order.status.replace(/_/g,' ')}</option>{['processing','ready_for_dispatch','shipped','delivered'].filter(s=>s!==order.status).map(s=><option key={s} value={s}>{s.replace(/_/g,' ')}</option>)}</select></div></article>)}</div>}
    </div></main>;
}
