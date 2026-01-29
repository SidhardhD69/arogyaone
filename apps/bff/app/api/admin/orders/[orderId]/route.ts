import { NextRequest, NextResponse } from 'next/server';

import { bases, forwardJson, requireAdmin } from '../../utils';

export async function GET(req: NextRequest, { params }: { params: { orderId: string } }): Promise<NextResponse> {
  requireAdmin(req);
  const { orderId } = params;

  const order = await forwardJson(`${bases.orders}/admin/orders/${orderId}`);
  const payment = await forwardJson(`${bases.payments}/payments/admin/orders/${orderId}`).catch(() => null);
  const delivery = await forwardJson(`${bases.delivery}/delivery/${orderId}/status`).catch(() => null);

  return NextResponse.json({ order, payment, delivery });
}
