import { NextRequest, NextResponse } from 'next/server';

import { bases, forwardJson, getSession, identityHeaders, withSessionCookies } from '../../public/utils';

type OrderView = {
  orderId: string;
  userId: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  currency: string;
  paymentIntentId?: string;
  paymentMethod?: string;
  addressId?: string;
  items: Array<{
    productId: string;
    catalogRef?: string;
    productName?: string;
    brand?: string;
    productType?: string;
    quantity: number;
    unitPrice: number;
    currency: string;
    requiresPrescription: boolean;
  }>;
};

export async function GET(req: NextRequest, { params }: { params: { orderId: string } }): Promise<NextResponse> {
  const session = getSession(req);
  const data = await forwardJson<OrderView>(`${bases.orders}/orders/${params.orderId}`, {
    headers: identityHeaders(session)
  });
  const res = NextResponse.json({ order: data, correlationId: session.correlationId });
  return withSessionCookies(res, session);
}
