CREATE SCHEMA IF NOT EXISTS auth;

CREATE TABLE IF NOT EXISTS auth.identities (
  id UUID PRIMARY KEY,
  phone VARCHAR(20) UNIQUE,
  email VARCHAR(255) UNIQUE,
  status VARCHAR(20) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_identity_contact CHECK (phone IS NOT NULL OR email IS NOT NULL),
  CONSTRAINT chk_identity_status CHECK (status IN ('ACTIVE', 'BLOCKED'))
);

CREATE TABLE IF NOT EXISTS auth.sessions (
  id UUID PRIMARY KEY,
  identity_id UUID NOT NULL REFERENCES auth.identities(id) ON DELETE CASCADE,
  device_fingerprint TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_identity ON auth.sessions(identity_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON auth.sessions(expires_at);
