# TruORGANIC Website

Responsive React + TypeScript + Vite website for TruORGANIC Initiative for Social and Communities Development, with a provider-neutral PostgreSQL commerce API foundation.

## Run locally

    npm install
    npm run dev

## Build and type-check

    npm run build
    npm run typecheck:api
    npm run preview

## Marketplace foundation

The commerce architecture is multi-vendor-ready while launching with TruORGANIC-managed products. It includes a PostgreSQL schema for vendors, products, categories, customers, carts, orders, payments, vendor payout ledger and audit logs; vendor ownership on products and order items; a public product catalogue API; validated checkout with stock reservation; signed HTTP-only administrator sessions; and protected product/order management APIs. Money is stored as integer kobo.

See docs/marketplace-architecture.md for database setup, environment variables, API endpoints and launch gates.

For a non-production catalogue preview, apply `database/seed-demo.sql` after the schema. It adds the two confirmed TruORGANIC products as drafts (₦1,500 each, stock awaiting confirmation), Green Vegetable Solution as a draft pending price/stock confirmation, and ten clearly marked demo listings. Demo listings cannot be purchased. Never run this seed against production.

Payment processing is not active. Checkout does not charge customers. Paystack integration, verified webhooks, refunds and delivery pricing are launch prerequisites. A database and server-side environment variables must be configured before the API can operate.

## Confirmed organisational content

- EcoCITIZENS: environmental education reaching more than 2,000 students across seven schools.
- Agriculture and climate information: seasonal rainfall and climate information workshop delivered with HEDA Resource Centre and the Nigerian Meteorological Agency (NiMet).
- Agricultural monitoring: monitoring of agricultural input distribution involving rice farmers in Patigi LGA, Kwara State.
- BUDESHI: TruORGANIC's citizen-led public investment monitoring and accountability work.
- Project TRUST: community engagement activities.

TRUEMPOWER is presented as the organisation's youth- and women-led enterprise support initiative.

## Contact

- Email: truorganicinitiative@gmail.com
- Office: 121 Muritala Muhammed Way, First Floor, Olanrewaju Building, beside Polaris Bank, Post Office, Ilorin, Kwara State, Nigeria.

## Existing website notes

The contact form sends enquiries to truorganicinitiative@gmail.com through the server-side Resend integration once RESEND_API_KEY and CONTACT_FROM_EMAIL are configured in Vercel. A WhatsApp alternative opens a prefilled chat to +2347036305205 for the visitor to review and send. See docs/contact-form-setup.md for activation steps. Use approved organisational photography with appropriate permissions.
