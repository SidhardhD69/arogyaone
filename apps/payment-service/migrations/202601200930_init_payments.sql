CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE SCHEMA IF NOT EXISTS "payments";

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_intent_status') THEN
        CREATE TYPE "payments".payment_intent_status AS ENUM ('CREATED', 'REQUIRES_ACTION', 'CAPTURED', 'FAILED', 'CANCELLED');
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_attempt_status') THEN
        CREATE TYPE "payments".payment_attempt_status AS ENUM ('PENDING', 'REQUIRES_ACTION', 'AUTHORIZED', 'CAPTURED', 'FAILED');
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'refund_status') THEN
        CREATE TYPE "payments".refund_status AS ENUM ('REQUESTED', 'PROCESSING', 'SUCCEEDED', 'FAILED');
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'gateway_provider') THEN
        CREATE TYPE "payments".gateway_provider AS ENUM ('RAZORPAY', 'TEST_NOOP');
    END IF;
END$$;

CREATE TABLE IF NOT EXISTS "payments".payment_intents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id TEXT NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    currency TEXT NOT NULL,
    status "payments".payment_intent_status NOT NULL,
    payment_method TEXT,
    gateway "payments".gateway_provider NOT NULL,
    gateway_intent_id TEXT,
    client_secret TEXT,
    requires_action_reason TEXT,
    failure_code TEXT,
    failure_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    captured_at TIMESTAMPTZ,
    failed_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    CONSTRAINT uq_payment_intents_order UNIQUE (order_id)
);

CREATE TABLE IF NOT EXISTS "payments".payment_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    intent_id UUID NOT NULL REFERENCES "payments".payment_intents (id) ON DELETE CASCADE,
    status "payments".payment_attempt_status NOT NULL,
    gateway_payment_id TEXT,
    error_code TEXT,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "payments".refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    intent_id UUID NOT NULL REFERENCES "payments".payment_intents (id) ON DELETE CASCADE,
    amount NUMERIC(12, 2) NOT NULL,
    currency TEXT NOT NULL,
    status "payments".refund_status NOT NULL,
    reason TEXT,
    gateway_refund_id TEXT,
    failure_code TEXT,
    failure_message TEXT,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ,
    failed_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "payments".idempotency_keys (
    key TEXT PRIMARY KEY,
    scope TEXT NOT NULL,
    owner TEXT NOT NULL,
    request_hash TEXT NOT NULL,
    response_body TEXT,
    status TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS "payments".webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_event_id TEXT NOT NULL,
    gateway "payments".gateway_provider NOT NULL,
    signature TEXT,
    payload_hash TEXT,
    status TEXT NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ,
    error_message TEXT,
    CONSTRAINT uq_webhook_events UNIQUE (gateway, external_event_id)
);

CREATE INDEX IF NOT EXISTS idx_payment_intents_status ON "payments".payment_intents (status);
CREATE INDEX IF NOT EXISTS idx_payment_intents_gateway_intent ON "payments".payment_intents (gateway_intent_id);
CREATE INDEX IF NOT EXISTS idx_payment_attempts_intent ON "payments".payment_attempts (intent_id);
CREATE INDEX IF NOT EXISTS idx_refunds_intent ON "payments".refunds (intent_id);
CREATE INDEX IF NOT EXISTS idx_refunds_status ON "payments".refunds (status);
CREATE INDEX IF NOT EXISTS idx_idempotency_keys_expires ON "payments".idempotency_keys (expires_at);
CREATE INDEX IF NOT EXISTS idx_webhook_events_status ON "payments".webhook_events (status);
