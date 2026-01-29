import { NextRequest, NextResponse } from 'next/server';

import { bases, forwardJson, getSession, safeNumber, withSessionCookies } from '../../public/utils';

type ProductList = {
  items: Array<{
    productId: string;
    type: string;
    name: string;
    brandId?: string;
    price: number;
    currency: string;
    requiresPrescription: boolean;
  }>;
  pagination: { page: number; pageSize: number; total: number };
};

const allowedParams = ['page', 'pageSize', 'q', 'type'] as const;

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = getSession(req);
  const q = req.nextUrl.searchParams.get('q');
  if (!q) {
    return withSessionCookies(
      NextResponse.json({ code: 'INVALID_REQUEST', message: 'q is required' }, { status: 400 }),
      session
    );
  }

  const url = new URL(`${bases.catalog}/catalog/products`);
  for (const key of allowedParams) {
    const value = req.nextUrl.searchParams.get(key);
    if (!value) continue;
    if (key === 'page' || key === 'pageSize') {
      const parsed = safeNumber(value);
      if (parsed === null) continue;
      url.searchParams.set(key, String(parsed));
    } else {
      url.searchParams.set(key, value);
    }
  }

  const products = await forwardJson<ProductList>(url.toString());
  const res = NextResponse.json({ query: q, ...products, correlationId: session.correlationId });
  return withSessionCookies(res, session);
}
