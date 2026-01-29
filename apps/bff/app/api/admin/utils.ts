import { randomUUID } from 'crypto';
import { NextRequest } from 'next/server';

// Default to docker service DNS names; override with localhost when running BFF outside docker.
const ORDERS_BASE_URL = process.env.ORDERS_BASE_URL ?? 'http://order-service:4004';
const PAYMENTS_BASE_URL = process.env.PAYMENTS_BASE_URL ?? 'http://payment-service:4005';
const DELIVERY_BASE_URL = process.env.DELIVERY_BASE_URL ?? 'http://delivery-service:4006';
const AUDIT_BASE_URL = process.env.AUDIT_BASE_URL ?? 'http://audit-log-service:4010';

export type AdminContext = {
  actorId: string;
  actorRole: string;
  correlationId: string;
  requestId?: string;
};

export const bases = {
  orders: ORDERS_BASE_URL,
  payments: PAYMENTS_BASE_URL,
  delivery: DELIVERY_BASE_URL,
  audit: AUDIT_BASE_URL
};

export function requireAdmin(req: NextRequest): AdminContext {
  const actorId = req.headers.get('x-admin-id');
  const actorRole = req.headers.get('x-admin-role');
  if (!actorId || !actorRole) {
    throw new Response(JSON.stringify({ code: 'UNAUTHORIZED', message: 'admin identity required' }), { status: 401 });
  }
  const correlationId = req.headers.get('x-correlation-id') ?? randomUUID();
  const requestId = req.headers.get('x-request-id') ?? undefined;
  return { actorId, actorRole, correlationId, requestId };
}

export async function forwardJson<T>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  const res = await fetch(input, init);
  const text = await res.text();
  const data = text ? (JSON.parse(text) as unknown) : undefined;
  if (!res.ok) {
    throw new Response(JSON.stringify(data ?? { code: 'UPSTREAM_ERROR' }), { status: res.status });
  }
  return data as T;
}

export async function writeAudit(entry: {
  ctx: AdminContext;
  action: string;
  resourceType: string;
  resourceId: string;
  reason?: string;
  inputFingerprint?: string;
  outcome: 'SUCCESS' | 'FAILURE';
  errorCode?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const body = {
    actorId: entry.ctx.actorId,
    actorRole: entry.ctx.actorRole,
    action: entry.action,
    resourceType: entry.resourceType,
    resourceId: entry.resourceId,
    correlationId: entry.ctx.correlationId,
    requestId: entry.ctx.requestId,
    reason: entry.reason,
    inputFingerprint: entry.inputFingerprint,
    outcome: entry.outcome,
    errorCode: entry.errorCode,
    metadata: entry.metadata
  };
  const res = await fetch(`${bases.audit}/admin-audit/events`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    throw new Error('AUDIT_WRITE_FAILED');
  }
}
