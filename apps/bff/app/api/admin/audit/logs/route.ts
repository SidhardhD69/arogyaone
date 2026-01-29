import { NextRequest, NextResponse } from 'next/server';

import { bases, forwardJson, requireAdmin } from '../../utils';

export async function GET(req: NextRequest): Promise<NextResponse> {
  requireAdmin(req);
  const url = new URL(`${bases.audit}/admin-audit/events`);
  const allowed = ['actorId', 'action', 'resourceType', 'resourceId', 'outcome', 'from', 'to', 'limit', 'offset'];
  for (const key of allowed) {
    const value = req.nextUrl.searchParams.get(key);
    if (value) url.searchParams.set(key, value);
  }
  const data = await forwardJson(url.toString());
  return NextResponse.json(data);
}
