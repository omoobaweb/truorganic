# Marketplace launch checklist

## Before enabling customer checkout

- [ ] Provision PostgreSQL and configure `DATABASE_URL` in Vercel Production and Preview environments.
- [ ] Apply `database/migrations/001_marketplace.sql` using a migration runner.
- [ ] Configure a secure admin identity and password hash; never commit secrets.
- [ ] Configure Paystack test credentials and verified HTTPS callback/webhook URLs.
- [ ] Implement and test server-side price calculation, stock reservation, transaction verification and webhook signature validation.
- [ ] Configure delivery areas, fees, estimated delivery windows and returns policy.
- [ ] Configure product image storage and upload validation.
- [ ] Publish only products with approved descriptions, prices, images, stock and sourcing information.
- [ ] Test order confirmation, failed payments, duplicate webhooks, cancellations, refunds and stock restoration.
- [ ] Publish privacy, terms, delivery, returns/refunds and contact information.
- [ ] Complete end-to-end tests in Paystack test mode before switching to live credentials.

## Launch operating model

TruORGANIC administrators own the catalogue, stock and fulfilment. Customer checkout can be enabled only after the secure API and payment workflow are deployed and tested. Vendor registration and vendor self-service remain off.

## Future vendor onboarding

Before enabling vendor sales, define eligibility and verification, product quality standards, commission/fee policy, settlement schedule, dispute handling, returns responsibility, tax/compliance responsibilities and vendor data access. Vendor APIs must scope every read and write to the authenticated vendor ID.
