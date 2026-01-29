CREATE SCHEMA IF NOT EXISTS "user";

CREATE TABLE IF NOT EXISTS "user".users (
  id UUID PRIMARY KEY,
  identity_id UUID NOT NULL UNIQUE,
  name TEXT,
  dob DATE,
  gender VARCHAR(10),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "user".addresses (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES "user".users(id) ON DELETE CASCADE,
  lat DECIMAL(9, 6),
  lng DECIMAL(9, 6),
  city TEXT,
  pincode TEXT,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_addresses_default_per_user ON "user".addresses(user_id) WHERE is_default = TRUE;
