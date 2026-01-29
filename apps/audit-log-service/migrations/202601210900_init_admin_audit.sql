CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE SCHEMA IF NOT EXISTS audit;

CREATE TABLE IF NOT EXISTS audit.admin_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  correlation_id TEXT NOT NULL,
  request_id TEXT,
  reason TEXT,
  input_fingerprint TEXT,
  outcome TEXT NOT NULL,
  error_code TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created_at ON audit.admin_audit_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_actor_id_created_at ON audit.admin_audit_events (actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_resource_created_at ON audit.admin_audit_events (resource_type, resource_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_action_created_at ON audit.admin_audit_events (action, created_at DESC);
