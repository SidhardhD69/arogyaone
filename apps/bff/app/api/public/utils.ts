import { randomUUID, createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

// Default to docker service DNS names so the BFF container can reach peer services without extra env.
// Local dev outside docker should override via env to localhost.*
const CATALOG_BASE_URL = process.env.CATALOG_BASE_URL ?? 'http://catalog-service:4003';
const ORDERS_BASE_URL = process.env.ORDERS_BASE_URL ?? 'http://order-service:4004';
const PAYMENTS_BASE_URL = process.env.PAYMENTS_BASE_URL ?? 'http://payment-service:4005';
const SEARCH_BASE_URL = process.env.SEARCH_BASE_URL ?? 'http://search-service:4011';

const secureCookie = process.env.NODE_ENV === 'production';

export const bases = {
  catalog: CATALOG_BASE_URL,
  orders: ORDERS_BASE_URL,
  payments: PAYMENTS_BASE_URL,
  search: SEARCH_BASE_URL
};

export type SessionContext = {
  sessionId: string;
  csrfToken: string;
  correlationId: string;
  requestId?: string;
  isNew: boolean;
};

export const buildCorrelationId = (req: NextRequest): string => req.headers.get('x-correlation-id') ?? randomUUID();

export function getSession(req: NextRequest): SessionContext {
  const cookies = req.cookies;
  const existingSid = cookies.get('sid')?.value;
  const existingCsrf = cookies.get('csrfToken')?.value;
  const sessionId = existingSid ?? `guest-${randomUUID()}`;
  const csrfToken = existingCsrf ?? randomUUID();
  const correlationId = buildCorrelationId(req);
  const requestId = req.headers.get('x-request-id') ?? undefined;
  return { sessionId, csrfToken, correlationId, requestId, isNew: !existingSid || !existingCsrf };
}

export function withSessionCookies<T>(res: NextResponse<T>, session: SessionContext): NextResponse<T> {
  res.cookies.set('sid', session.sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: secureCookie,
    path: '/',
    maxAge: 60 * 60 * 24 * 7
  });
  res.cookies.set('csrfToken', session.csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure: secureCookie,
    path: '/',
    maxAge: 60 * 60 * 24 * 7
  });
  return res;
}

export function requireCsrf(req: NextRequest, session: SessionContext): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;
  const header = req.headers.get('x-csrf-token');
  if (!header || header !== session.csrfToken) {
    throw new Response(JSON.stringify({ code: 'CSRF_FAILED', message: 'Invalid CSRF token' }), { status: 403 });
  }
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

export const hashObject = (input: unknown): string => createHash('sha256').update(JSON.stringify(input)).digest('hex');

export const identityHeaders = (session: SessionContext): Record<string, string> => {
  const headers: Record<string, string> = {
    'x-identity-id': session.sessionId,
    'x-correlation-id': session.correlationId
  };
  if (session.requestId) headers['x-request-id'] = session.requestId;
  return headers;
};

export const safeNumber = (value: unknown): number | null => {
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};
