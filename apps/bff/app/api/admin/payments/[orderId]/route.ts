import { NextRequest, NextResponse } from 'next/server';

import { bases, forwardJson, requireAdmin } from '../../utils';

export async function GET(req: NextRequest, { params }: { params: { orderId: string } }): Promise<NextResponse> {
  requireAdmin(req);
  const data = await forwardJson(`${bases.payments}/payments/admin/orders/${params.orderId}`);
  return NextResponse.json(data);
}
