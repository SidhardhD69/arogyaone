import { NextRequest, NextResponse } from 'next/server';

import { bases, forwardJson, requireAdmin } from '../utils';

export async function GET(req: NextRequest): Promise<NextResponse> {
  requireAdmin(req);
  const url = new URL(`${bases.delivery}/delivery/tasks`);
  const allowed = ['status', 'partnerType', 'orderId', 'updatedFrom', 'updatedTo', 'limit', 'offset'];
  for (const key of allowed) {
    const value = req.nextUrl.searchParams.get(key);
    if (value) url.searchParams.set(key, value);
  }
  const data = await forwardJson(url.toString());
  return NextResponse.json(data);
}
