# TruORGANIC Marketplace Architecture

## Product decision

Launch as a TruORGANIC-managed store, built on a multi-vendor-ready domain model.

- TruORGANIC is the only active seller at launch.
- Only authorised administrators can create, edit, publish and manage products.
- Vendor registration, vendor dashboards, vendor product submissions and vendor payouts are not exposed at launch.
- Products and order lines are linked to a vendor from day one, so approved farmers, cooperatives and other suppliers can be enabled later without redesigning orders.
- Do not describe the marketplace as live or accept payments until database, authentication, payment credentials, webhook and delivery settings are configured and tested.

## System boundaries

- Web client: existing React + Vite application. Storefront, product detail, search/filter, cart and checkout experience.
- API: same-origin Vercel serverless endpoints. All privileged database and payment operations stay server-side.
- Database: PostgreSQL via `DATABASE_URL`; no provider-specific SQL features beyond PostgreSQL.
- Payments: Paystack adapter. Verify transactions server-side and use signed webhooks as the source of truth.
- Media: product image URLs initially; a private media upload/storage provider can be added through an adapter.
- Delivery: configurable delivery zones and fees; fulfilment remains administrator-managed at launch.

## Core entities

- users: customer, administrator and future vendor identities.
- vendors: TruORGANIC platform seller initially; future farmer/cooperative/business sellers.
- categories and products: catalogue and discoverability.
- product_variants and inventory: SKU, price and stock per sellable option.
- carts and cart_items: persistent cart-ready model; anonymous client carts may be merged after sign-in.
- orders and order_items: immutable price/name snapshots, status history and vendor attribution.
- payments: gateway reference, amount, currency, verification state and webhook metadata.
- shipments: fulfilment and tracking information.
- inventory_movements: auditable stock adjustments and reservations.
- audit_logs: schema reserved for administrative audit events; event emission still needs to be connected before production.

## Launch roles and permissions

| Capability | Public/customer | TruORGANIC admin | Future vendor |
|---|---:|---:|---:|
| Browse published products | Yes | Yes | Yes |
| Manage own cart | Yes | Yes | Yes |
| Place an order | Yes | Yes | Yes |
| Manage all products and stock | No | Yes | No |
| Manage all orders and fulfilment | No | Yes | No |
| Manage own products and stock | No | No | Future |
| View own vendor orders | No | No | Future |
| Manage vendor approval and commissions | No | Yes | No |

Vendor self-service is intentionally disabled for launch. Vendor permissions must be enforced in the API and database, not only hidden in the interface.

## Order and payment lifecycle

1. Client submits product/variant IDs, quantities, customer details and delivery address. Client-supplied prices are never trusted.
2. API loads current prices and stock from PostgreSQL and calculates subtotal, delivery and total.
3. API creates a pending order and immutable order-item snapshots in a database transaction.
4. API initializes Paystack using the server-side secret and a unique order reference.
5. Customer completes payment on Paystack.
6. API verifies the reference directly with Paystack; a browser redirect alone never marks an order paid.
7. A valid signed Paystack webhook is processed idempotently. Payment state, order state and inventory movements are updated transactionally.
8. Admin fulfils the order and records shipment/tracking details.

Stock must be rechecked and safely reserved/committed to prevent overselling. Payment and webhook handlers must be idempotent.

## Environment configuration

Required before production activation:

- `DATABASE_URL`: PostgreSQL connection string.
- `JWT_SECRET`: high-entropy secret for signed admin sessions (if JWT auth is used).
- `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH`: initial administrator identity and password hash; never store a plaintext password.
- `PAYSTACK_SECRET_KEY`: server-only Paystack secret.
- `PAYSTACK_PUBLIC_KEY`: public checkout key only if the selected client integration requires it.
- `APP_URL`: canonical HTTPS origin for callbacks.
- Delivery zone/rate configuration.
- `CRON_SECRET`: secret used to authenticate the scheduled pending-payment reconciliation endpoint.

Never expose database credentials, Paystack secret keys, JWT secrets or admin password hashes in Vite-prefixed client variables.

## Delivery phases

### Phase 1 — Marketplace foundation
- Confirm this architecture and data model.
- Add PostgreSQL migration and shared domain types.
- Add storefront and cart UI using clearly labelled sample catalogue data until the API is connected.

### Phase 2 — Secure commerce API
- Database connection, catalogue endpoints, admin authentication and role checks.
- Product/category/variant/inventory CRUD.
- Order creation, price recalculation, stock protection and audit logging.

### Phase 3 — Checkout and fulfilment
- Paystack initialization, verification and signed webhook.
- Delivery rates/zones, customer notifications and admin order workflow.
- Refund and cancellation handling.

### Phase 4 — Vendor activation (later)
- Vendor applications and approval.
- Vendor-scoped product/inventory/order access.
- Commission ledger, settlement reports and payout controls.
- Enable only after legal, operational, tax and payment-settlement policies are agreed.

## Production acceptance criteria

- Public users cannot access admin or vendor operations.
- Admin endpoints require authentication and enforce permissions server-side.
- Prices and totals are recalculated on the server.
- Payment status is verified with Paystack and webhook signatures are checked.
- Duplicate webhook delivery cannot duplicate payment or inventory effects.
- Stock cannot be oversold under concurrent checkout.
- Product and order changes are auditable.
- No live payment is accepted until test-mode end-to-end checks pass.
