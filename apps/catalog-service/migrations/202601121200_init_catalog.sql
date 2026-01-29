CREATE SCHEMA IF NOT EXISTS "catalog";

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'product_type') THEN
        CREATE TYPE "catalog".product_type AS ENUM ('MEDICINE', 'TEST', 'PACKAGE');
    END IF;
END$$;

CREATE TABLE IF NOT EXISTS "catalog".products (
    id UUID PRIMARY KEY,
    type "catalog".product_type NOT NULL,
    name TEXT NOT NULL,
    brand_id TEXT,
    price NUMERIC(12, 2) NOT NULL,
    currency TEXT NOT NULL,
    requires_prescription BOOLEAN NOT NULL DEFAULT FALSE,
    description TEXT,
    attributes JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "catalog".categories (
    id UUID PRIMARY KEY,
    name TEXT NOT NULL,
    parent_id UUID REFERENCES "catalog".categories (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "catalog".product_categories (
    product_id UUID NOT NULL REFERENCES "catalog".products (id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES "catalog".categories (id) ON DELETE CASCADE,
    PRIMARY KEY (product_id, category_id)
);

CREATE INDEX IF NOT EXISTS idx_products_type ON "catalog".products (type);
CREATE INDEX IF NOT EXISTS idx_products_name ON "catalog".products (name);
CREATE INDEX IF NOT EXISTS idx_product_categories_category ON "catalog".product_categories (category_id);
