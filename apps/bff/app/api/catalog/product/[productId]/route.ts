import { NextRequest, NextResponse } from 'next/server';

import { bases, forwardJson, getSession, withSessionCookies } from '../../../public/utils';

type ProductDetail = {
  productId: string;
  type: string;
  name: string;
  brandId?: string;
  price: number;
  currency: string;
  requiresPrescription: boolean;
  description?: string;
  attributes?: Record<string, unknown>;
};

export async function GET(req: NextRequest, { params }: { params: { productId: string } }): Promise<NextResponse> {
  const session = getSession(req);
  const product = await forwardJson<ProductDetail>(`${bases.catalog}/catalog/products/${params.productId}`);
  const res = NextResponse.json({ product, correlationId: session.correlationId });
  return withSessionCookies(res, session);
}
