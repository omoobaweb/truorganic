-- TruORGANIC Marketplace PostgreSQL schema.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $$ BEGIN CREATE TYPE vendor_status AS ENUM ('pending','approved','suspended','rejected'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE product_status AS ENUM ('draft','published','archived'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE order_status AS ENUM ('awaiting_payment','confirmed','processing','ready_for_dispatch','dispatched','delivered','cancelled','expired'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE payment_status AS ENUM ('unpaid','pending','paid','failed','refunded','partially_refunded'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text NOT NULL UNIQUE, full_name text NOT NULL,
 role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin','staff','vendor')),
 is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS vendors (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
 display_name text NOT NULL, slug text NOT NULL UNIQUE, email text, phone text, description text,
 status vendor_status NOT NULL DEFAULT 'pending',
 commission_basis_points integer NOT NULL DEFAULT 0 CHECK (commission_basis_points BETWEEN 0 AND 10000),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO vendors (display_name,slug,description,status)
VALUES ('TruORGANIC','truorganic','Official TruORGANIC-managed marketplace catalogue','approved')
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS categories (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, slug text NOT NULL UNIQUE,
 description text, parent_id uuid REFERENCES categories(id) ON DELETE SET NULL,
 is_active boolean NOT NULL DEFAULT true, sort_order integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), vendor_id uuid NOT NULL REFERENCES vendors(id) ON DELETE RESTRICT,
 category_id uuid REFERENCES categories(id) ON DELETE SET NULL, sku text UNIQUE, slug text NOT NULL UNIQUE,
 name text NOT NULL, description text NOT NULL DEFAULT '', price_kobo bigint NOT NULL CHECK (price_kobo >= 0),
 compare_at_price_kobo bigint CHECK (compare_at_price_kobo IS NULL OR compare_at_price_kobo >= price_kobo),
 currency char(3) NOT NULL DEFAULT 'NGN', stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
 reserved_quantity integer NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0 AND reserved_quantity <= stock_quantity),
 status product_status NOT NULL DEFAULT 'draft', is_featured boolean NOT NULL DEFAULT false,
 weight_grams integer CHECK (weight_grams IS NULL OR weight_grams >= 0), metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS products_public_listing_idx ON products(status,category_id,created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS products_vendor_idx ON products(vendor_id,status);
CREATE TABLE IF NOT EXISTS product_images (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
 image_url text NOT NULL, alt_text text NOT NULL DEFAULT '', sort_order integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS customers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid UNIQUE REFERENCES users(id) ON DELETE SET NULL,
 full_name text NOT NULL, email text NOT NULL, phone text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS customers_email_idx ON customers(lower(email));
CREATE TABLE IF NOT EXISTS carts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_id uuid REFERENCES customers(id) ON DELETE CASCADE,
 session_token_hash text UNIQUE, currency char(3) NOT NULL DEFAULT 'NGN',
 expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (customer_id IS NOT NULL OR session_token_hash IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS cart_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cart_id uuid NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
 product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE, quantity integer NOT NULL CHECK (quantity > 0),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(cart_id,product_id)
);
CREATE TABLE IF NOT EXISTS orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_number text NOT NULL UNIQUE,
 customer_id uuid REFERENCES customers(id) ON DELETE SET NULL, customer_name text NOT NULL,
 customer_email text NOT NULL, customer_phone text NOT NULL, shipping_address jsonb NOT NULL, delivery_notes text,
 status order_status NOT NULL DEFAULT 'awaiting_payment', payment_state payment_status NOT NULL DEFAULT 'unpaid',
 currency char(3) NOT NULL DEFAULT 'NGN', subtotal_kobo bigint NOT NULL CHECK (subtotal_kobo >= 0),
 delivery_fee_kobo bigint NOT NULL DEFAULT 0 CHECK (delivery_fee_kobo >= 0),
 total_kobo bigint NOT NULL CHECK (total_kobo >= 0), reservation_expires_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_created_idx ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders(status,payment_state);
CREATE TABLE IF NOT EXISTS order_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 product_id uuid REFERENCES products(id) ON DELETE SET NULL, vendor_id uuid NOT NULL REFERENCES vendors(id) ON DELETE RESTRICT,
 product_name text NOT NULL, sku text, unit_price_kobo bigint NOT NULL CHECK (unit_price_kobo >= 0),
 quantity integer NOT NULL CHECK (quantity > 0), line_total_kobo bigint NOT NULL CHECK (line_total_kobo >= 0),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items(order_id);
CREATE INDEX IF NOT EXISTS order_items_vendor_idx ON order_items(vendor_id,order_id);
CREATE TABLE IF NOT EXISTS payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
 provider text NOT NULL, provider_reference text UNIQUE, amount_kobo bigint NOT NULL CHECK (amount_kobo >= 0),
 currency char(3) NOT NULL DEFAULT 'NGN', status payment_status NOT NULL DEFAULT 'pending',
 provider_payload jsonb NOT NULL DEFAULT '{}'::jsonb, verified_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS vendor_payouts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), vendor_id uuid NOT NULL REFERENCES vendors(id) ON DELETE RESTRICT,
 order_id uuid REFERENCES orders(id) ON DELETE SET NULL, amount_kobo bigint NOT NULL CHECK (amount_kobo >= 0),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','paid','failed','cancelled')),
 reference text UNIQUE, created_at timestamptz NOT NULL DEFAULT now(), paid_at timestamptz
);
CREATE TABLE IF NOT EXISTS audit_logs (
 id bigserial PRIMARY KEY, actor_email text NOT NULL, action text NOT NULL, entity_type text NOT NULL,
 entity_id text, details jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
