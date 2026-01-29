CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE SCHEMA IF NOT EXISTS "delivery";

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'delivery_status') THEN
        CREATE TYPE "delivery".delivery_status AS ENUM ('CREATED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'CANCELLED');
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'partner_type') THEN
        CREATE TYPE "delivery".partner_type AS ENUM ('INTERNAL', 'DUNZO', 'SHADOWFAX', 'NOOP');
    END IF;
END$$;

CREATE TABLE IF NOT EXISTS "delivery".delivery_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id TEXT NOT NULL,
    status "delivery".delivery_status NOT NULL,
    partner_type "delivery".partner_type NOT NULL DEFAULT 'NOOP',
    partner_assignee_id TEXT,
    eta_minutes INTEGER,
    failure_reason TEXT,
    cancelled_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    assigned_at TIMESTAMPTZ,
    picked_up_at TIMESTAMPTZ,
    in_transit_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    failed_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    CONSTRAINT uq_delivery_tasks_order UNIQUE (order_id)
);

CREATE TABLE IF NOT EXISTS "delivery".delivery_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES "delivery".delivery_tasks (id) ON DELETE CASCADE,
    lat NUMERIC(9, 6) NOT NULL,
    lng NUMERIC(9, 6) NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "delivery".idempotency_keys (
    key TEXT PRIMARY KEY,
    scope TEXT NOT NULL,
    owner TEXT NOT NULL,
    request_hash TEXT NOT NULL,
    response_body TEXT,
    status TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS "delivery".webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_event_id TEXT NOT NULL,
    partner "delivery".partner_type NOT NULL,
    signature TEXT,
    payload_hash TEXT,
    status TEXT NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ,
    error_message TEXT,
    CONSTRAINT uq_webhook_events UNIQUE (partner, external_event_id)
);

CREATE INDEX IF NOT EXISTS idx_delivery_tasks_status ON "delivery".delivery_tasks (status);
CREATE INDEX IF NOT EXISTS idx_delivery_tasks_partner ON "delivery".delivery_tasks (partner_type);
CREATE INDEX IF NOT EXISTS idx_delivery_locations_task_time ON "delivery".delivery_locations (task_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_idempotency_keys_expires ON "delivery".idempotency_keys (expires_at);
CREATE INDEX IF NOT EXISTS idx_webhook_events_status ON "delivery".webhook_events (status);
