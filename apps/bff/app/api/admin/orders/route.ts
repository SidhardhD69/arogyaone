import { NextRequest, NextResponse } from 'next/server';

import { bases, forwardJson, requireAdmin } from '../utils';

export async function GET(req: NextRequest): Promise<NextResponse> {
  requireAdmin(req); // identity check; data is read-only so audit optional
  const url = new URL(`${bases.orders}/admin/orders`);
  const allowedParams = ['status', 'paymentStatus', 'from', 'to', 'limit', 'offset'];
  for (const key of allowedParams) {
    const value = req.nextUrl.searchParams.get(key);
    if (value) url.searchParams.set(key, value);
  }
  const data = await forwardJson(url.toString(), { headers: { 'content-type': 'application/json' } });
  return NextResponse.json(data);
}
