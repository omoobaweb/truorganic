# TruORGANIC Marketplace Architecture

## Website pages

The website provides dedicated routes for `/about`, `/focus`, `/programmes`, `/marketplace`, `/knowledge` and `/contact`. Vercel rewrites these page routes to the Vite application entry point while leaving `/api/*` requests routed to their serverless functions. The marketplace is a standalone page rather than a section embedded in the home page.

## Launch model

The marketplace is multi-vendor-ready but launches with TruORGANIC as the only merchant. The database seeds an approved vendor with slug 'truorganic'. Every product belongs to a vendor; the launch administrator creates TruORGANIC-owned products. Future vendor profiles, approval states, commission basis points, vendor-specific order items and payout ledger records are represented now. Vendor self-registration, dashboards, commission settlement and payouts remain disabled until a later release.

## Technology

- Existing website: React, TypeScript and Vite.
- Commerce API: Vercel Node serverless functions under /api.
- Data: provider-neutral PostgreSQL using pg; any provider with a standard PostgreSQL connection URL is supported.
- Validation: Zod.
- Admin authentication: signed HTTP-only session cookie; initial single administrator is configured through server environment variables.
- Currency: NGN stored as integer kobo.

## Database setup

1. Provision a PostgreSQL database.
2. Apply database/schema.sql with psql using DATABASE_URL.
3. Copy .env.example values into Vercel Project Settings → Environment Variables and local development.
4. Generate an administrator password hash with Node:

    node --input-type=module -e "const {scryptSync,randomBytes}=await import('node:crypto'); const password=process.argv[1]; const salt=randomBytes(16).toString('hex'); console.log(salt+':'+scryptSync(password,salt,64).toString('hex'))" "YOUR-STRONG-ADMIN-PASSWORD"

Use the printed value for ADMIN_PASSWORD_HASH. Set a separate random SESSION_SECRET of at least 32 characters and a strong CRON_SECRET. Never commit real credentials.
5. Run npm install, npm run build and npm run typecheck:api.

## Demo catalogue data

For local development or staging, apply `database/seed-demo.sql` after `database/schema.sql`. It creates two confirmed TruORGANIC products (Fertilizer and Fungicide) as drafts at the supplied ₦1,500 prices, plus Green Vegetable Solution as a draft pending its final price and stock confirmation. It also adds ten clearly flagged demonstration listings with illustrative prices, stock and generic agricultural imagery.

Demo products are marked in `products.metadata.is_demo`, displayed with a preview-only label, and cannot be added to the cart. Do not run the demo seed against a production database. The seed file does not establish real inventory or product efficacy claims. Confirm actual stock, approved product images, label details and all product claims before publishing real listings.

## Data model

The schema includes users, vendors, categories, products, product images, customers, carts, cart items, orders, order items, payments, vendor payouts and audit logs. Order items retain vendor ownership and price snapshots, so a future order can be split into vendor fulfilment groups without changing the customer order.

## API endpoints

| Endpoint | Access | Purpose |
|---|---|---|
| GET /api/health | Public | API/database readiness |
| GET /api/products | Public | Published catalogue and search/category filters |
| POST /api/orders | Public | Validated checkout and 30-minute stock reservation |
| GET /api/admin/session | Admin cookie | Check administrator session |
| POST /api/admin/session | Public | Administrator sign-in |
| DELETE /api/admin/session | Admin cookie | Administrator sign-out |
| GET/POST/PATCH/DELETE /api/admin/products | Admin cookie | Manage TruORGANIC products |
| GET/PATCH /api/admin/orders | Admin cookie | View orders and update fulfilment state |
| GET/POST /api/cron/release-reservations | Bearer CRON_SECRET | Release stock reserved by expired unpaid orders |

## Catalogue API troubleshooting

The public catalogue endpoint returns JSON for both successful and expected configuration failures. If `DATABASE_URL` is missing, it responds with HTTP 503 and an actionable configuration message. If the database is unavailable or the schema has not been applied, the storefront displays a safe service-unavailable message instead of attempting to parse a Vercel HTML error page as JSON. Check Vercel Function Logs and confirm the database connection, SSL settings and schema when the service remains unavailable.

To populate the catalogue in a development or staging database, apply `database/schema.sql` first and then `database/seed-demo.sql`. The seed creates ten clearly marked preview-only listings; it does not make the three TruORGANIC draft products purchasable. Do not run demo data in production.

## Launch gates and limitations

- Checkout currently creates an unpaid order and reserves stock for 30 minutes. It does not charge customers.
- Paystack keys are placeholders. Payment initialization, signed webhook verification, reconciliation, refunds and settlement must be implemented and tested before live payments.
- Configure a trusted scheduler to call the reservation cleanup endpoint with Authorization: Bearer CRON_SECRET. Until scheduled, expired reservations can remain held.
- Delivery fees, service areas, dispatch providers, tax treatment, approved product photos and actual catalogue items need verified organisational inputs.
- The main website contact form uses a separate server-side Resend integration; configure `RESEND_API_KEY` and `CONTACT_FROM_EMAIL` as described in `docs/contact-form-setup.md`.
- Never expose DATABASE_URL, admin secrets or payment secret keys in VITE_ variables or client-side code.

## Next stages

1. Build the customer marketplace UI: catalogue, categories, search, product details, cart and checkout.
2. Build the admin dashboard: sign-in, product/inventory management, order processing and reports.
3. Integrate Paystack with server-side payment initialization and verified webhooks.
4. Add shipping zones, delivery pricing, notification emails and operational reporting.
5. Enable vendor onboarding, approval, vendor dashboards, vendor-specific fulfilment and payout workflows.
