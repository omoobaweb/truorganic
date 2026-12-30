# TruORGANIC Website

Responsive React + TypeScript + Vite website for TruORGANIC Initiative for Social and Communities Development.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Confirmed organisational content

The public website includes the following organisation-confirmed programme and collaboration information:

- **EcoCITIZENS:** environmental education reaching more than 2,000 students across seven schools.
- **Agriculture and climate information:** seasonal rainfall and climate information workshop delivered in collaboration with HEDA Resource Centre and the Nigerian Meteorological Agency (NiMet).
- **Agricultural monitoring:** monitoring of agricultural input distribution involving rice farmers in Patigi Local Government Area, Kwara State.
- **BUDESHI:** TruORGANIC's citizen-led public investment monitoring and accountability work.
- **Project TRUST:** community engagement activities.

TRUEMPOWER is presented as the organisation's youth- and women-led enterprise support initiative.

## Contact

- Email: truorganicinitiative@gmail.com
- Office: 121 Muritala Muhammed Way, First Floor, Olanrewaju Building, beside Polaris Bank, Post Office, Ilorin, Kwara State, Nigeria.

## Implementation notes

The contact form currently provides front-end validation and demonstration feedback only. Connect a secure form endpoint or CRM before production use. The CMS, programme application workflows, research uploads and authenticated user dashboards remain future implementation work.

Use approved organisational photography with appropriate permissions. The scalable SVG logo treatment is used in the interface; the transparent PNG master can be found in `public/assets/`.


## Marketplace (new)

The commerce foundation is designed for multi-vendor growth while launching as a TruORGANIC-managed store.

### Current implementation

- Customer catalogue with search, category filtering, cart and guest checkout.
- Administrator sign-in at `/admin`.
- Administrator product creation, editing, publishing/archiving and stock management.
- Administrator order list and paid-order fulfilment status updates.
- PostgreSQL schema for users, platform/vendor sellers, categories, products, variants, inventory, carts, orders, payments, shipments, inventory movements and audit logs.
- Paystack transaction initialization, signed webhook handling and server-side payment verification on the return page.
- Product and order records retain vendor attribution for later multi-vendor activation.

### Configure the marketplace

1. Provision a PostgreSQL database and configure `DATABASE_URL` in Vercel.
2. Apply `database/migrations/001_marketplace.sql` to the database.
3. Set `JWT_SECRET` to a cryptographically random secret of at least 32 characters.
4. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH`. The password hash must be generated with bcrypt (cost factor 12 or higher); never use a plaintext password or commit credentials.
5. Set `PAYSTACK_SECRET_KEY` and `APP_URL` for Paystack test mode first. Configure the Paystack webhook URL as `https://your-domain/api/payments/paystack-webhook`.
6. Optionally set `DELIVERY_FEE_MINOR` to the delivery fee in kobo. The initial implementation uses one configured delivery fee; delivery zones and per-area rates are a follow-up.
7. Deploy to Vercel and test the full checkout flow with Paystack test credentials before using live credentials.

Required server-only environment variables:

- `DATABASE_URL`
- `JWT_SECRET`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD_HASH`
- `PAYSTACK_SECRET_KEY`
- `CRON_SECRET`
- `APP_URL`

Optional: `DELIVERY_FEE_MINOR`.

Do not prefix server secrets with `VITE_`. Never put the Paystack secret key, database URL, JWT secret or administrator password hash in client-side code.

### Important launch limitations

- The catalogue starts empty. TruORGANIC must add and approve its real product names, photos, prices, variants and stock in `/admin`.
- The current first release uses one default variant per product and one configured delivery fee. Advanced variants, delivery zones, shipping integrations, discounts, customer accounts, refunds, notification workflows and admin audit-event recording are not yet implemented.
- Pending Paystack payments are reconciled by a scheduled Vercel function. The current Vercel Hobby plan supports daily cron execution only, so abandoned stock reservations may remain until the next daily run; use an external scheduler or a plan supporting more frequent schedules if faster release is required.
- Vendor registration, vendor dashboards, vendor-scoped management, commissions and payouts are deliberately disabled. The schema and order-line attribution are prepared for those later capabilities.
- Do not accept live payments until PostgreSQL, the migration, admin credentials, Paystack webhook URL and end-to-end test transactions have all been configured and verified.
- Contact form on the organisation website remains a front-end demonstration until its own submission endpoint is configured.
