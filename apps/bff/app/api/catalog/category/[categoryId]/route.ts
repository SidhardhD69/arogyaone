import { NextRequest, NextResponse } from 'next/server';

import { bases, forwardJson, getSession, safeNumber, withSessionCookies } from '../../../public/utils';

type CategoryView = { categoryId: string; name: string; parentId?: string };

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

export async function GET(req: NextRequest, { params }: { params: { categoryId: string } }): Promise<NextResponse> {
  const session = getSession(req);
  const categoryId = params.categoryId;
  const categories = await forwardJson<CategoryView[]>(`${bases.catalog}/catalog/categories`);
  const category = categories.find((c) => c.categoryId === categoryId);

  const url = new URL(`${bases.catalog}/catalog/products`);
  url.searchParams.set('categoryId', categoryId);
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

  const res = NextResponse.json({
    category: category ?? { categoryId, name: 'Catalog' },
    ...products,
    correlationId: session.correlationId
  });
  return withSessionCookies(res, session);
}
