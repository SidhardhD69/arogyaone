import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

import { bases, forwardJson, getSession, identityHeaders, requireCsrf, withSessionCookies } from '../public/utils';

type CheckoutRequest = {
  paymentMethod?: string;
  addressId?: string;
  paymentIntentId?: string;
};

type CheckoutResponse = {
  orderId: string;
  paymentIntentId: string | null;
};

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = getSession(req);
  requireCsrf(req, session);

  const body = (await req.json().catch(() => null)) as CheckoutRequest | null;
  if (!body) {
    return withSessionCookies(
      NextResponse.json({ code: 'INVALID_REQUEST', message: 'Body required' }, { status: 400 }),
      session
    );
  }

  const data = await forwardJson<CheckoutResponse>(`${bases.orders}/orders/checkout`, {
    method: 'POST',
    headers: {
      ...identityHeaders(session),
      'content-type': 'application/json',
      'idempotency-key': randomUUID()
    },
    body: JSON.stringify(body)
  });

  const res = NextResponse.json({ ...data, correlationId: session.correlationId });
  return withSessionCookies(res, session);
}
