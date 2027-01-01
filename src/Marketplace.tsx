import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Search, ShoppingBag, ShoppingCart, Plus, Minus, Trash2, ArrowRight, Package, ShieldCheck, LogOut, RefreshCw, Pencil, X, CheckCircle2 } from "lucide-react";

type Product = {
  id: string; name: string; slug: string; sku?: string | null; description: string;
  price_kobo: string | number; compare_at_price_kobo?: string | number | null;
  available_quantity: number; category_name?: string | null; category_slug?: string | null;
  vendor_name?: string; is_demo?: boolean; is_featured?: boolean; is_pending?: boolean; price_label?: string; images?: Array<{url:string;alt:string}>;
};
type CartLine = { productId: string; quantity: number };
type Order = {
  id:string; order_number:string; customer_name:string; customer_email:string; customer_phone:string;
  status:string; payment_state:string; total_kobo:string|number; created_at:string; shipping_address?:{line1?:string;line2?:string;city?:string;state?:string;postalCode?:string;country?:string};
  items:Array<{productName:string;quantity:number;lineTotalKobo:string|number}>;
};
const money = (kobo: string | number) => new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(Number(kobo)/100);
const slugify = (value:string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");

// A local preview catalogue keeps the storefront useful before PostgreSQL is connected.
// Demo items are illustrative and cannot be purchased. TruORGANIC-owned listings remain
// marked as pending until stock and final product details are confirmed.
const previewProducts: Product[] = [
  {id:"preview-fertilizer",slug:"truorganic-fertilizer",name:"TruORGANIC Fertilizer",description:"Organically formulated fertilizer supplying nitrogen, potassium, phosphorus and trace elements required for crop growth and development. Stock confirmation is pending.",price_kobo:150000,price_label:"₦1,500 · Draft listing",available_quantity:0,category_name:"Crop Nutrition & Soil Health",is_pending:true},
  {id:"preview-fungicide",slug:"truorganic-fungicide",name:"TruORGANIC Fungicide",description:"Helps prevent fungal attacks on crops. Stock confirmation and final product details are pending.",price_kobo:150000,price_label:"₦1,500 · Draft listing",available_quantity:0,category_name:"Crop Protection",is_pending:true},
  {id:"preview-green-vegetable",slug:"truorganic-green-vegetable-solution",name:"TruORGANIC Green Vegetable Solution",description:"A TruORGANIC product listing. Final description, price and availability are being confirmed.",price_kobo:0,price_label:"Price to be confirmed",available_quantity:0,category_name:"Crop Nutrition & Soil Health",is_pending:true},
  {id:"preview-demo-001",slug:"demo-organic-compost-blend",name:"Organic Compost Blend",description:"Illustrative compost blend for improving soil structure and supporting nutrient-rich growing beds.",price_kobo:280000,available_quantity:24,category_name:"Crop Nutrition & Soil Health",is_demo:true,images:[{url:"https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=900&q=85",alt:"Organic compost demonstration listing"}]},
  {id:"preview-demo-002",slug:"demo-neem-crop-protection-spray",name:"Neem-Based Crop Protection Spray",description:"Illustrative botanical crop-protection spray concept for catalogue preview.",price_kobo:350000,available_quantity:18,category_name:"Crop Protection",is_demo:true,images:[{url:"https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&w=900&q=85",alt:"Neem crop protection demonstration listing"}]},
  {id:"preview-demo-003",slug:"demo-liquid-soil-conditioner",name:"Liquid Soil Conditioner",description:"Illustrative liquid soil conditioner concept for demonstration purposes.",price_kobo:250000,available_quantity:20,category_name:"Crop Nutrition & Soil Health",is_demo:true,images:[{url:"https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=85",alt:"Liquid soil conditioner demonstration listing"}]},
  {id:"preview-demo-004",slug:"demo-bio-fungicide-concentrate",name:"Bio-Fungicide Concentrate",description:"Illustrative biological crop-health product concept. This is not a verified or approved formulation.",price_kobo:420000,available_quantity:15,category_name:"Crop Protection",is_demo:true,images:[{url:"https://images.unsplash.com/photo-1560493676-04071c5f467b?auto=format&fit=crop&w=900&q=85",alt:"Bio-fungicide demonstration listing"}]},
  {id:"preview-demo-005",slug:"demo-organic-foliar-feed",name:"Organic Foliar Feed",description:"Illustrative foliar plant nutrition product concept for catalogue preview.",price_kobo:300000,available_quantity:22,category_name:"Crop Nutrition & Soil Health",is_demo:true,images:[{url:"https://images.unsplash.com/photo-1597362925123-77861d3fbac7?auto=format&fit=crop&w=900&q=85",alt:"Organic foliar feed demonstration listing"}]},
  {id:"preview-demo-006",slug:"demo-vermicompost",name:"Vermicompost",description:"Illustrative organic soil amendment concept for demonstration purposes.",price_kobo:220000,available_quantity:30,category_name:"Crop Nutrition & Soil Health",is_demo:true,images:[{url:"https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=900&q=85",alt:"Vermicompost demonstration listing"}]},
  {id:"preview-demo-007",slug:"demo-poultry-manure-compost",name:"Poultry Manure Compost",description:"Illustrative compost product concept. Composition and nutrient values are not verified.",price_kobo:200000,available_quantity:26,category_name:"Crop Nutrition & Soil Health",is_demo:true,images:[{url:"https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=900&q=85",alt:"Poultry manure compost demonstration listing"}]},
  {id:"preview-demo-008",slug:"demo-natural-pest-repellent",name:"Natural Pest Repellent",description:"Illustrative plant-based pest-repellent concept; efficacy and formulation are not verified.",price_kobo:270000,available_quantity:16,category_name:"Crop Protection",is_demo:true,images:[{url:"https://images.unsplash.com/photo-1471193945509-9ad0617afabf?auto=format&fit=crop&w=900&q=85",alt:"Natural pest repellent demonstration listing"}]},
  {id:"preview-demo-009",slug:"demo-seedling-growth-booster",name:"Seedling Growth Booster",description:"Illustrative seedling-care and growth-support product concept.",price_kobo:240000,available_quantity:28,category_name:"Growing & Seedling Care",is_demo:true,images:[{url:"https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=900&q=85",alt:"Seedling growth booster demonstration listing"}]},
  {id:"preview-demo-010",slug:"demo-soil-enrichment-mix",name:"Soil Enrichment Mix",description:"Illustrative soil enrichment blend concept for demonstration purposes.",price_kobo:320000,available_quantity:19,category_name:"Crop Nutrition & Soil Health",is_demo:true,images:[{url:"https://images.unsplash.com/photo-1566385101042-1a0aa0c1268c?auto=format&fit=crop&w=900&q=85",alt:"Soil enrichment demonstration listing"}]}
];
const localProductImages: Record<string,{url:string;alt:string}> = {
  "truorganic-fertilizer": {url:"https://images.unsplash.com/photo-1757670919588-1fe3b3df3dfa?auto=format&fit=crop&fm=jpg&q=80&w=900",alt:"Illustrative close-up of organic fertilizer granules; not a photograph of TruORGANIC packaging"},
  "truorganic-fungicide": {url:"/assets/products/truorganic-fungicide.webp",alt:"TruORGANIC natural fungicide bottle photographed in a greenhouse"},
  "truorganic-green-vegetable-solution": {url:"/assets/products/green-vegetable-solution.webp",alt:"TruORGANIC Green Vegetable Solution product bottles"}
};
const productImage = (product:Product) => product.images?.[0] ?? localProductImages[product.slug];

const mergePreviewProducts = (live:Product[]) => {
  const liveSlugs = new Set(live.map(product=>product.slug));
  return [...live,...previewProducts.filter(product=>!liveSlugs.has(product.slug))];
};

// Vercel may return an HTML error page when a function fails before its handler runs.
// Read the body once and only parse it as JSON when it actually contains JSON.
async function readApiResponse(response:Response):Promise<any> {
  const body=await response.text();
  if(!body) return {};
  try { return JSON.parse(body); }
  catch {
    const message=response.status>=500
      ? `The marketplace service is temporarily unavailable (HTTP ${response.status}). Please try again shortly. If this continues, the site administrator should check the Vercel function logs and database configuration.`
      : `The server returned an unexpected response (HTTP ${response.status}). Please try again.`;
    throw new Error(message);
  }
}

export function Marketplace() {
  const [products,setProducts]=useState<Product[]>(previewProducts);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState("");
  const [search,setSearch]=useState("");
  const [category,setCategory]=useState("all");
  const [cart,setCart]=useState<CartLine[]>(()=>{try{return JSON.parse(localStorage.getItem("truorganic-cart")||"[]") as CartLine[]}catch{return[]}});
  const [cartOpen,setCartOpen]=useState(false);
  const [checkoutOpen,setCheckoutOpen]=useState(false);
  const [customer,setCustomer]=useState({customerName:"",email:"",phone:"",line1:"",line2:"",city:"",state:"",postalCode:"",deliveryNotes:""});
  const [submitting,setSubmitting]=useState(false);
  const [orderMessage,setOrderMessage]=useState("");
  const [orderError,setOrderError]=useState("");

  async function loadProducts() {
    setLoading(true);setLoadError("");
    try {
      const response=await fetch("/api/products?limit=60");
      const data=await readApiResponse(response);
      if(!response.ok)throw new Error(data.error||"Could not load products.");
      setProducts(mergePreviewProducts(data.products||[]));
    } catch(error) {setLoadError(error instanceof Error?error.message:"Marketplace is not connected yet.");}
    finally {setLoading(false);}
  }
  useEffect(()=>{void loadProducts();},[]);
  useEffect(()=>{localStorage.setItem("truorganic-cart",JSON.stringify(cart));},[cart]);

  const categories=useMemo(()=>["all",...Array.from(new Set(products.map(p=>p.category_name).filter((x):x is string=>Boolean(x))))],[products]);
  const visible=useMemo(()=>products.filter(p=>(category==="all"||p.category_name===category)&&(!search||[p.name,p.description,p.category_name||""].join(" ").toLowerCase().includes(search.toLowerCase()))),[products,category,search]);
  const cartProducts=cart.map(line=>({line,product:products.find(p=>p.id===line.productId)})).filter((x):x is {line:CartLine;product:Product}=>Boolean(x.product));
  const cartCount=cart.reduce((sum,line)=>sum+line.quantity,0);
  const subtotal=cartProducts.reduce((sum,x)=>sum+Number(x.product.price_kobo)*x.line.quantity,0);
  function changeQuantity(productId:string,delta:number) {
    setCart(current=>current.map(line=>line.productId===productId?{...line,quantity:Math.max(0,line.quantity+delta)}:line).filter(line=>line.quantity>0));
  }
  function addToCart(product:Product) {
    setCart(current=>{const existing=current.find(line=>line.productId===product.id);return existing?current.map(line=>line.productId===product.id?{...line,quantity:Math.min(line.quantity+1,Number(product.available_quantity))}:line):[...current,{productId:product.id,quantity:1}]});
    setCartOpen(true);setOrderMessage("");setOrderError("");
  }
  async function placeOrder(event:FormEvent) {
    event.preventDefault();setSubmitting(true);setOrderError("");setOrderMessage("");
    try {
      const response=await fetch("/api/orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        customerName:customer.customerName,email:customer.email,phone:customer.phone,
        address:{line1:customer.line1,line2:customer.line2,city:customer.city,state:customer.state,postalCode:customer.postalCode,country:"Nigeria"},
        deliveryNotes:customer.deliveryNotes,items:cart
      })});
      const data=await readApiResponse(response);
      if(!response.ok)throw new Error(data.error||"Unable to reserve this order.");
      setOrderMessage("Order "+data.order.order_number+" has been reserved. Payment is not enabled yet, so this order is unpaid. Please contact TruORGANIC before expecting fulfilment.");
      setCart([]);setCheckoutOpen(false);setCartOpen(false);
    } catch(error) {setOrderError(error instanceof Error?error.message:"Unable to submit order.");}
    finally {setSubmitting(false);}
  }

  return <section className="marketplace-section" id="marketplace">
    <div className="marketplace-layout">
      <div className="marketplace-main">
        <div className="marketplace-catalogue-heading"><div><small>SHOP THE COLLECTION</small><h2>Explore the <em>catalogue.</em></h2></div><span>Thoughtfully curated by TruORGANIC</span></div>
        <p className="market-muted market-catalogue-note">Demo listings are clearly marked for catalogue preview only. Their prices and stock are illustrative and they cannot be purchased.</p>
    <div className="market-toolbar">
      <label className="market-search"><Search/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search products and categories"/></label>
      <div className="market-categories">{categories.map(value=><button key={value} className={category===value?"active":""} onClick={()=>setCategory(value)}>{value==="all"?"All products":value}</button>)}</div>
      <button className="market-cart-button" onClick={()=>{setCartOpen(!cartOpen);setCheckoutOpen(false)}}><ShoppingCart size={17}/> Cart <span>{cartCount}</span></button>
    </div>
    {orderMessage&&<div className="market-notice"><CheckCircle2/>{orderMessage}</div>}
    {orderError&&<div className="market-error">{orderError}</div>}
    {loadError&&<div className="market-fallback-note" role="status">The live catalogue is not connected yet. Showing all available preview listings below; connect the marketplace database to load and manage live inventory.</div>}
    {cartOpen&&<div className="market-cart">
      <div className="market-cart-head"><div><small>YOUR SELECTION</small><h3>Shopping cart</h3></div><button aria-label="Close cart" onClick={()=>setCartOpen(false)}><X/></button></div>
      {cartProducts.length===0?<p className="market-muted">Your cart is empty. Add a product to get started.</p>:<>
        {cartProducts.map(({line,product})=><div className="market-cart-line" key={product.id}>
          <div><b>{product.name}</b><small>{money(product.price_kobo)} each</small></div>
          <div className="quantity-control"><button onClick={()=>changeQuantity(product.id,-1)} aria-label="Decrease quantity"><Minus size={14}/></button><b>{line.quantity}</b><button onClick={()=>changeQuantity(product.id,1)} aria-label="Increase quantity"><Plus size={14}/></button></div>
          <strong>{money(Number(product.price_kobo)*line.quantity)}</strong>
        </div>)}
        <div className="market-cart-total"><span>Subtotal</span><b>{money(subtotal)}</b></div>
        <p className="market-muted">Delivery fees are not yet configured and will need confirmation before live checkout.</p>
        <button className="market-primary" onClick={()=>setCheckoutOpen(true)}>Continue to delivery details <ArrowRight size={16}/></button>
      </>}
    </div>}
    {checkoutOpen&&<form className="market-checkout" onSubmit={placeOrder}>
      <div className="market-cart-head"><div><small>CHECKOUT</small><h3>Delivery details</h3></div><button type="button" onClick={()=>setCheckoutOpen(false)} aria-label="Close checkout"><X/></button></div>
      <div className="market-form-grid">
        <label>Full name<input required value={customer.customerName} onChange={e=>setCustomer({...customer,customerName:e.target.value})}/></label>
        <label>Email address<input required type="email" value={customer.email} onChange={e=>setCustomer({...customer,email:e.target.value})}/></label>
        <label>Phone number<input required value={customer.phone} onChange={e=>setCustomer({...customer,phone:e.target.value})}/></label>
        <label>Address<input required value={customer.line1} onChange={e=>setCustomer({...customer,line1:e.target.value})}/></label>
        <label>City<input required value={customer.city} onChange={e=>setCustomer({...customer,city:e.target.value})}/></label>
        <label>State<input required value={customer.state} onChange={e=>setCustomer({...customer,state:e.target.value})}/></label>
        <label>Postal code (optional)<input value={customer.postalCode} onChange={e=>setCustomer({...customer,postalCode:e.target.value})}/></label>
        <label>Delivery notes (optional)<input value={customer.deliveryNotes} onChange={e=>setCustomer({...customer,deliveryNotes:e.target.value})}/></label>
      </div>
      <div className="market-payment-warning">Payment is not active yet. Submitting creates a 30-minute stock reservation only; it does not charge you.</div>
      <button className="market-primary" disabled={submitting||!cart.length}>{submitting?"Reserving order…":"Reserve order · "+money(subtotal)}</button>
    </form>}
    <div className="market-results-row"><span>{loading?"Loading live catalogue · "+visible.length+" preview items":visible.length+" products"}</span><button onClick={()=>void loadProducts()}><RefreshCw size={14}/> Refresh</button></div>
    {visible.length===0?<div className="market-empty"><ShoppingBag/><b>No products published yet</b><span>TruORGANIC administrators can add the first products through the marketplace admin portal.</span><a href="/admin">Open administrator portal ↗</a></div>:<div className="market-product-grid">
      {visible.map(product=><article className="market-product" key={product.id}>
        <div className="market-product-image">{productImage(product)?.url?<img src={productImage(product)!.url} alt={productImage(product)!.alt||product.name} loading="lazy"/>:<div className="market-product-placeholder"><LeafMark/><span>TruORGANIC</span></div>}
          {product.is_demo?<span className="market-featured market-demo">Demo · preview only</span>:product.is_featured&&<span className="market-featured">Featured</span>}</div>
        <div className="market-product-info"><small>{product.category_name||"TruORGANIC collection"}</small><h3>{product.name}</h3><p>{product.description}</p><div className="market-product-bottom"><b>{product.price_label||money(product.price_kobo)}</b><span>{product.is_pending?"Details being confirmed":Number(product.available_quantity)>0?Number(product.available_quantity)+" available":"Out of stock"}</span></div>
          <button disabled={product.is_demo||product.is_pending||Number(product.available_quantity)<=0} onClick={()=>addToCart(product)}>{product.is_demo?"Demo preview only":product.is_pending?"Details being confirmed":<><Plus size={15}/> Add to cart</>}</button>
        </div>
      </article>)}
    </div>}
      </div>
      <aside className="marketplace-sidebar">
        <div className="marketplace-sidebar-top"><span className="market-sidebar-icon"><ShoppingBag size={22}/></span><small>TRUORGANIC MARKETPLACE</small></div>
        <h1>Good products.<br/><em>Stronger livelihoods.</em></h1>
        <p>Discover agricultural and community products curated by TruORGANIC. Every purchase can help strengthen local enterprise and sustainable livelihoods.</p>
        <div className="marketplace-sidebar-rule"></div>
        <div className="marketplace-assurance"><ShieldCheck/><div><b>Curated by TruORGANIC</b><span>A centrally managed launch catalogue.</span></div></div>
        <div className="marketplace-sidebar-points"><span><CheckCircle2 size={16}/> A growing local collection</span><span><CheckCircle2 size={16}/> Supporting sustainable livelihoods</span><span><CheckCircle2 size={16}/> Multi-vendor ready for the future</span></div>
        <a className="marketplace-sidebar-link" href="/contact">Enquire about products <ArrowRight size={15}/></a>
        <small className="marketplace-sidebar-foot">TruORGANIC Initiative · Nigeria</small>
      </aside>
    </div>
  </section>;
}

function LeafMark(){return <Package size={38} strokeWidth={1.2}/>}

export function AdminPortal() {
  const [authenticated,setAuthenticated]=useState(false);
  const [checking,setChecking]=useState(true);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [error,setError]=useState("");
  const [tab,setTab]=useState<"products"|"orders">("products");
  const [products,setProducts]=useState<Record<string,any>[]>([]);
  const [orders,setOrders]=useState<Order[]>([]);
  const [busy,setBusy]=useState(false);
  const [editing,setEditing]=useState<string|null>(null);
  const [form,setForm]=useState({name:"",slug:"",sku:"",description:"",price:"",stock:"",imageUrl:"",status:"draft"});
  const [notice,setNotice]=useState("");

  async function checkSession() {
    try {const r=await fetch("/api/admin/session");const d=await readApiResponse(r);setAuthenticated(Boolean(d.authenticated));}
    catch {setAuthenticated(false);} finally {setChecking(false);}
  }
  useEffect(()=>{void checkSession();},[]);
  async function loadAdminData() {
    setBusy(true);setError("");
    try {
      const [p,o]=await Promise.all([fetch("/api/admin/products"),fetch("/api/admin/orders")]);
      const pd=await readApiResponse(p),od=await readApiResponse(o);
      if(!p.ok)throw new Error(pd.error||"Could not load products.");
      if(!o.ok)throw new Error(od.error||"Could not load orders.");
      setProducts(pd.products||[]);setOrders(od.orders||[]);
    } catch(e){setError(e instanceof Error?e.message:"Unable to load dashboard.");}
    finally{setBusy(false);}
  }
  useEffect(()=>{if(authenticated)void loadAdminData();},[authenticated]);
  async function signIn(event:FormEvent) {
    event.preventDefault();setBusy(true);setError("");
    try {
      const r=await fetch("/api/admin/session",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});
      const d=await readApiResponse(r);if(!r.ok)throw new Error(d.error||"Sign-in failed.");
      setAuthenticated(true);setPassword("");
    } catch(e){setError(e instanceof Error?e.message:"Sign-in failed.");}
    finally{setBusy(false);}
  }
  async function signOut() {
    await fetch("/api/admin/session",{method:"DELETE"});setAuthenticated(false);setProducts([]);setOrders([]);
  }
  function resetForm(){setEditing(null);setForm({name:"",slug:"",sku:"",description:"",price:"",stock:"",imageUrl:"",status:"draft"});}
  function startEdit(p:Record<string,any>) {
    setEditing(String(p.id));setForm({name:String(p.name),slug:String(p.slug),sku:String(p.sku||""),description:String(p.description||""),price:String(Number(p.price_kobo)/100),stock:String(p.stock_quantity),imageUrl:String(p.image_url||""),status:String(p.status)});
    window.scrollTo({top:0,behavior:"smooth"});
  }
  async function saveProduct(event:FormEvent) {
    event.preventDefault();setBusy(true);setError("");setNotice("");
    const body={name:form.name,slug:slugify(form.slug||form.name),sku:form.sku||null,description:form.description,priceKobo:Math.round(Number(form.price)*100),stockQuantity:Number(form.stock),status:form.status,isFeatured:false,imageUrl:form.imageUrl||null};
    try {
      const r=await fetch("/api/admin/products",{method:editing?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(editing?{...body,id:editing}:body)});
      const d=await readApiResponse(r);if(!r.ok)throw new Error(d.error||"Could not save product.");
      setNotice(editing?"Product updated.":"Product created.");resetForm();await loadAdminData();
    } catch(e){setError(e instanceof Error?e.message:"Could not save product.");}
    finally{setBusy(false);}
  }
  async function archiveProduct(id:string) {
    if(!window.confirm("Archive this product? It will no longer appear in the public catalogue."))return;
    setBusy(true);setError("");
    try {const r=await fetch("/api/admin/products?id="+encodeURIComponent(id),{method:"DELETE"});const d=await readApiResponse(r);if(!r.ok)throw new Error(d.error||"Could not archive product.");await loadAdminData();}
    catch(e){setError(e instanceof Error?e.message:"Could not archive product.");}finally{setBusy(false);}
  }
  async function updateOrder(order:Order,status:string) {
    setBusy(true);setError("");
    try {const r=await fetch("/api/admin/orders",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:order.id,status})});const d=await readApiResponse(r);if(!r.ok)throw new Error(d.error||"Could not update order.");await loadAdminData();}
    catch(e){setError(e instanceof Error?e.message:"Could not update order.");}finally{setBusy(false);}
  }

  if(checking)return <div className="admin-screen"><div className="admin-card">Checking administrator session…</div></div>;
  if(!authenticated)return <div className="admin-screen"><a href="/" className="admin-back">← Back to TruORGANIC</a><form className="admin-login" onSubmit={signIn}><div className="admin-mark"><ShieldCheck/></div><small>TRUORGANIC MARKETPLACE</small><h1>Administrator sign in</h1><p>Manage products, inventory and customer orders.</p>{error&&<div className="admin-error">{error}</div>}<label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="admin-primary" disabled={busy}>{busy?"Signing in…":"Sign in securely"}</button><span>Admin access is enabled after server credentials are configured.</span></form></div>;

  return <div className="admin-screen"><header className="admin-header"><a href="/" className="admin-brand">TruORGANIC <span>MARKETPLACE ADMIN</span></a><div><a href="/#marketplace">View storefront ↗</a><button onClick={signOut}><LogOut size={15}/> Sign out</button></div></header>
    <main className="admin-main"><div className="admin-welcome"><div><small>COMMERCE OPERATIONS</small><h1>Marketplace dashboard</h1><p>Manage the TruORGANIC catalogue and orders. Vendor self-service is reserved for a future release.</p></div><button onClick={()=>void loadAdminData()}><RefreshCw size={15}/> Refresh</button></div>
    {error&&<div className="admin-error">{error}</div>}{notice&&<div className="admin-notice">{notice}</div>}
    <div className="admin-stats"><div><small>PRODUCTS</small><strong>{products.length}</strong><span>Catalogue items</span></div><div><small>ORDERS</small><strong>{orders.length}</strong><span>All customer orders</span></div><div><small>AWAITING PAYMENT</small><strong>{orders.filter(o=>o.payment_state!=="paid"&&o.status==="awaiting_payment").length}</strong><span>Payment integration pending</span></div></div>
    <div className="admin-tabs"><button className={tab==="products"?"active":""} onClick={()=>setTab("products")}><Package size={16}/> Products & inventory</button><button className={tab==="orders"?"active":""} onClick={()=>setTab("orders")}><ShoppingBag size={16}/> Orders</button></div>
    {tab==="products"? <div className="admin-columns">
      <form className="admin-product-form" onSubmit={saveProduct}><div className="admin-form-heading"><div><small>{editing?"EDIT CATALOGUE ITEM":"ADD TO CATALOGUE"}</small><h2>{editing?"Update product":"New product"}</h2></div>{editing&&<button type="button" onClick={resetForm} aria-label="Cancel editing"><X/></button>}</div>
        <label>Product name<input required minLength={2} value={form.name} onChange={e=>setForm({...form,name:e.target.value,slug:slugify(e.target.value)})}/></label>
        <label>URL slug<input required value={form.slug} onChange={e=>setForm({...form,slug:slugify(e.target.value)})}/></label>
        <label>SKU (optional)<input value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})}/></label>
        <div className="admin-form-row"><label>Price (₦)<input required type="number" min="0" step="0.01" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label><label>Stock quantity<input required type="number" min="0" step="1" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/></label></div>
        <label>Image URL (optional)<input type="url" placeholder="https://…" value={form.imageUrl} onChange={e=>setForm({...form,imageUrl:e.target.value})}/></label>
        <label>Description<textarea rows={4} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
        <label>Publication status<select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="draft">Draft</option><option value="published">Published</option></select></label>
        <button className="admin-primary" disabled={busy}>{busy?"Saving…":editing?"Save changes":"Create product"}</button>
      </form>
      <div className="admin-table-wrap"><div className="admin-table-heading"><div><small>TRUORGANIC-MANAGED CATALOGUE</small><h2>Products</h2></div><span>{products.length} items</span></div>
        {products.length===0?<div className="admin-empty">No products yet. Add your first catalogue item.</div>:<div className="admin-product-list">{products.map(p=><article key={p.id}><div className="admin-product-symbol"><Package/></div><div className="admin-product-copy"><b>{p.name}</b><span>{money(p.price_kobo)} · {p.stock_quantity} in stock · {p.reserved_quantity} reserved</span><small>{p.status} · {p.sku||"No SKU"}</small></div><button title="Edit product" onClick={()=>startEdit(p)}><Pencil size={15}/></button><button title="Archive product" onClick={()=>void archiveProduct(String(p.id))}><Trash2 size={15}/></button></article>)}</div>}
      </div>
    </div>:<div className="admin-orders"><div className="admin-table-heading"><div><small>ORDER MANAGEMENT</small><h2>Customer orders</h2></div><span>{orders.length} orders</span></div>
      {orders.length===0?<div className="admin-empty">No orders have been placed yet.</div>:orders.map(order=><article className="admin-order-card" key={order.id}><div className="admin-order-top"><div><small>{order.order_number}</small><h3>{order.customer_name}</h3><span>{order.customer_email} · {order.customer_phone}</span></div><strong>{money(order.total_kobo)}</strong></div><div className="admin-order-items">{order.items?.map((item,i)=><span key={i}>{item.productName} × {item.quantity}</span>)}</div><div className="admin-order-address">Delivery: {order.shipping_address?.line1}, {order.shipping_address?.city}, {order.shipping_address?.state}{order.shipping_address?.country?", "+order.shipping_address.country:""}</div><div className="admin-order-bottom"><span className={"admin-payment "+(order.payment_state==="paid"?"paid":"")}>{order.payment_state}</span><span className="admin-order-date">{new Date(order.created_at).toLocaleString()}</span><select value={order.status} onChange={e=>void updateOrder(order,e.target.value)} disabled={busy||order.status==="cancelled"||order.status==="expired"||order.status==="delivered"}><option value={order.status}>{order.status.replace(/_/g," ")}</option><option value="cancelled">Cancel order</option>{order.payment_state==="paid"&&<><option value="processing">Processing</option><option value="ready_for_dispatch">Ready for dispatch</option><option value="dispatched">Dispatched</option><option value="delivered">Delivered</option></>}</select></div></article>)}
    </div>}
    </main>
  </div>;
}
