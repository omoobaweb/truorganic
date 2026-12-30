import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ShoppingBag, ShoppingCart, Search, Plus, Minus, Trash2, X, Leaf, ArrowUpRight, LoaderCircle, PackageCheck } from 'lucide-react';
import type { CartLine, MarketplaceProduct } from './types';

const CART_KEY = 'truorganic-marketplace-cart-v1';
const money = (minor: number) => new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:2}).format(minor/100);

export default function Marketplace() {
  const [products,setProducts] = useState<MarketplaceProduct[]>([]);
  const [cart,setCart] = useState<CartLine[]>([]);
  const [search,setSearch] = useState('');
  const [category,setCategory] = useState('All');
  const [cartOpen,setCartOpen] = useState(false);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [checkoutBusy,setCheckoutBusy] = useState(false);
  const [checkoutError,setCheckoutError] = useState('');
  const [details,setDetails] = useState({name:'',email:'',phone:'',address:'',city:'',state:'',note:''});

  useEffect(() => {
    try { const stored = localStorage.getItem(CART_KEY); if (stored) setCart(JSON.parse(stored) as CartLine[]); } catch { localStorage.removeItem(CART_KEY); }
    fetch('/api/marketplace/products')
      .then(async response => { if (!response.ok) throw new Error('The product catalogue is temporarily unavailable.'); return response.json(); })
      .then(data => setProducts(Array.isArray(data.products) ? data.products : []))
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load products.'))
      .finally(() => setLoading(false));
  },[]);
  useEffect(() => { localStorage.setItem(CART_KEY,JSON.stringify(cart)); },[cart]);

  const categories = useMemo(() => ['All',...Array.from(new Set(products.map(p=>p.categoryName).filter((v):v is string=>Boolean(v))))],[products]);
  const visible = useMemo(() => products.filter(product => {
    const matchesCategory = category === 'All' || product.categoryName === category;
    const term = search.toLowerCase().trim();
    const matchesSearch = !term || [product.name,product.shortDescription,product.description,product.categoryName].some(value=>value?.toLowerCase().includes(term));
    return matchesCategory && matchesSearch;
  }),[products,category,search]);
  const count = cart.reduce((sum,line)=>sum+line.quantity,0);
  const subtotal = cart.reduce((sum,line)=>sum+line.unitPriceMinor*line.quantity,0);

  function add(product: MarketplaceProduct) {
    const variant = product.variants?.[0];
    if (!variant || (variant.availableQuantity ?? 0) < 1) return;
    setCart(current => {
      const existing = current.find(line=>line.variantId===variant.id);
      if (existing) return current.map(line=>line.variantId===variant.id ? {...line,quantity:Math.min(line.quantity+1,variant.availableQuantity ?? line.quantity+1)} : line);
      return [...current,{variantId:variant.id,productId:product.id,productName:product.name,variantName:variant.name,imageUrl:product.imageUrl,unitPriceMinor:variant.priceMinor,quantity:1,availableQuantity:variant.availableQuantity}];
    });
  }
  function changeQuantity(variantId:string,delta:number) {
    setCart(current=>current.map(line=>line.variantId===variantId?{...line,quantity:Math.min(line.availableQuantity ?? 99,Math.max(1,line.quantity+delta))}:line));
  }
  function remove(variantId:string) { setCart(current=>current.filter(line=>line.variantId!==variantId)); }

  async function checkout(event:FormEvent) {
    event.preventDefault(); setCheckoutError('');
    if (!cart.length) return;
    setCheckoutBusy(true);
    try {
      const response = await fetch('/api/checkout/initialize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        customerName:details.name,customerEmail:details.email,customerPhone:details.phone,
        deliveryAddress:{recipientName:details.name,phone:details.phone,addressLine1:details.address,city:details.city,state:details.state,deliveryNote:details.note},
        items:cart.map(line=>({variantId:line.variantId,quantity:line.quantity}))
      })});
      const data = await response.json();
      if (!response.ok || !data.authorizationUrl) throw new Error(data.error || 'Unable to start checkout.');
      window.location.assign(data.authorizationUrl);
    } catch (err) {
      setCheckoutError(err instanceof Error?err.message:'Checkout could not be started.');
      setCheckoutBusy(false);
    }
  }

  return <section className="marketplace-section" id="marketplace">
    <div className="marketplace-head">
      <div><small>TRUORGANIC MARKETPLACE</small><h2>Good choices.<br/><em>Rooted in purpose.</em></h2><p>Discover products from agriculture and community enterprise. At launch, the catalogue is curated and managed by TruORGANIC.</p></div>
      <button className="market-cart-button" onClick={()=>setCartOpen(true)}><ShoppingBag size={17}/> Your cart <span>{count}</span></button>
    </div>
    <div className="market-tools"><div className="market-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search products..." aria-label="Search products"/></div><div className="market-categories">{categories.map(item=><button key={item} className={category===item?'active':''} onClick={()=>setCategory(item)}>{item}</button>)}</div></div>
    {loading?<div className="market-empty"><LoaderCircle className="spin" size={24}/><p>Loading the marketplace...</p></div>:error?<div className="market-empty"><PackageCheck size={30}/><h3>Catalogue unavailable</h3><p>{error}</p></div>:visible.length===0?<div className="market-empty"><Leaf size={32}/><h3>{products.length?'No matching products':'Our marketplace is being prepared.'}</h3><p>{products.length?'Try another search or category.':'TruORGANIC-managed products will appear here once the catalogue is configured. Check back soon.'}</p></div>:<div className="market-product-grid">{visible.map(product=>{
      const variant=product.variants?.[0]; const available=variant?.availableQuantity ?? 0;
      return <article className="market-product" key={product.id}>
        <div className="market-product-image">{product.imageUrl?<img src={product.imageUrl} alt={product.imageAlt||product.name} loading="lazy"/>:<div className="market-image-placeholder"><Leaf size={38}/><span>TRUORGANIC</span></div>}{product.featured&&<span className="market-featured">FEATURED</span>}</div>
        <div className="market-product-info"><small>{product.categoryName||'TRUORGANIC SELECTION'}</small><h3>{product.name}</h3><p>{product.shortDescription}</p><div className="market-product-bottom"><strong>{variant?money(variant.priceMinor):'Price on request'}</strong><button disabled={!variant||available<1} onClick={()=>add(product)} aria-label={'Add '+product.name+' to cart'}><Plus size={17}/></button></div><span className="market-stock">{available>0?available+' available':'Currently unavailable'}</span></div>
      </article>;
    })}</div>}
    <div className="marketplace-footnote">Every purchase supports a more connected agricultural and community enterprise ecosystem.</div>
    {cartOpen&&<div className="market-overlay" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setCartOpen(false)}}><aside className="market-drawer" role="dialog" aria-modal="true" aria-label="Your shopping cart"><div className="market-drawer-head"><div><small>YOUR SELECTION</small><h3>Shopping cart ({count})</h3></div><button onClick={()=>setCartOpen(false)} aria-label="Close cart"><X/></button></div>
      {!cart.length?<div className="market-empty"><ShoppingCart size={30}/><h3>Your cart is empty</h3><p>Add products from the marketplace to get started.</p></div>:<>
        <div className="market-cart-lines">{cart.map(line=><article key={line.variantId}><div className="market-cart-thumb">{line.imageUrl?<img src={line.imageUrl} alt=""/>:<Leaf/>}</div><div className="market-cart-description"><b>{line.productName}</b><small>{line.variantName}</small><strong>{money(line.unitPriceMinor)}</strong><div className="market-quantity"><button onClick={()=>changeQuantity(line.variantId,-1)} aria-label="Decrease quantity"><Minus size={13}/></button><span>{line.quantity}</span><button onClick={()=>changeQuantity(line.variantId,1)} disabled={line.quantity >= (line.availableQuantity??99)} aria-label="Increase quantity"><Plus size={13}/></button><button className="remove" onClick={()=>remove(line.variantId)} aria-label="Remove item"><Trash2 size={14}/></button></div></div><b className="market-line-total">{money(line.unitPriceMinor*line.quantity)}</b></article>)}</div>
        <div className="market-cart-summary"><div><span>Subtotal</span><b>{money(subtotal)}</b></div><small>Delivery fee is calculated during checkout. Final prices and stock are confirmed by the server.</small></div>
        <form className="market-checkout" onSubmit={checkout}><h4>Delivery details</h4><label>Full name<input required value={details.name} onChange={e=>setDetails({...details,name:e.target.value})}/></label><label>Email address<input required type="email" value={details.email} onChange={e=>setDetails({...details,email:e.target.value})}/></label><label>Phone number<input required value={details.phone} onChange={e=>setDetails({...details,phone:e.target.value})}/></label><label>Delivery address<input required value={details.address} onChange={e=>setDetails({...details,address:e.target.value})}/></label><div className="market-form-row"><label>City<input required value={details.city} onChange={e=>setDetails({...details,city:e.target.value})}/></label><label>State<input required value={details.state} onChange={e=>setDetails({...details,state:e.target.value})}/></label></div><label>Delivery note (optional)<textarea rows={2} value={details.note} onChange={e=>setDetails({...details,note:e.target.value})}/></label>{checkoutError&&<p className="market-error">{checkoutError}</p>}<button className="market-checkout-button" disabled={checkoutBusy}>{checkoutBusy?'Preparing secure checkout…':<>Continue to payment <ArrowUpRight size={16}/></>}</button><small className="market-secure-note">Secure payment is processed through Paystack. Your final total is confirmed before payment.</small></form>
      </>}
    </aside></div>}
  </section>;
}
