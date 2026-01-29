CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE SCHEMA IF NOT EXISTS "orders";

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status') THEN
        CREATE TYPE "orders".order_status AS ENUM ('PLACED', 'CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED');
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'cart_status') THEN
        CREATE TYPE "orders".cart_status AS ENUM ('ACTIVE', 'CHECKED_OUT', 'ABANDONED');
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_status') THEN
        CREATE TYPE "orders".payment_status AS ENUM ('PENDING', 'REQUIRES_ACTION', 'CAPTURED', 'FAILED');
    END IF;
END$$;

CREATE TABLE IF NOT EXISTS "orders".carts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    status "orders".cart_status NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "orders".cart_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id UUID NOT NULL REFERENCES "orders".carts (id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    catalog_ref TEXT,
    product_name TEXT,
    brand TEXT,
    product_type TEXT,
    quantity INTEGER NOT NULL,
    price_snapshot NUMERIC(12, 2) NOT NULL,
    currency TEXT NOT NULL,
    requires_prescription BOOLEAN NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "orders".orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    status "orders".order_status NOT NULL,
    payment_status "orders".payment_status NOT NULL,
    total_amount NUMERIC(12, 2) NOT NULL,
    currency TEXT NOT NULL,
    payment_intent_id TEXT,
    payment_method TEXT,
    address_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    confirmed_at TIMESTAMPTZ,
    paid_at TIMESTAMPTZ,
    shipped_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT
);

CREATE TABLE IF NOT EXISTS "orders".order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES "orders".orders (id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    catalog_ref TEXT,
    product_name TEXT,
    brand TEXT,
    product_type TEXT,
    quantity INTEGER NOT NULL,
    unit_price_snapshot NUMERIC(12, 2) NOT NULL,
    currency TEXT NOT NULL,
    requires_prescription BOOLEAN NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_carts_user_active ON "orders".carts (user_id) WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_orders_user ON "orders".orders (user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON "orders".orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON "orders".orders (payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON "orders".orders (created_at);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON "orders".order_items (order_id);
