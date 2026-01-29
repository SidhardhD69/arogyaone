import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

import { bases, forwardJson, getSession, hashObject, identityHeaders, requireCsrf, withSessionCookies } from '../public/utils';

type ServiceCart = {
  cartId: string | null;
  userId: string;
  status: string;
  items: Array<{
    id: string;
    productId: string;
    quantity: number;
    priceSnapshot: number;
    currency: string;
    requiresPrescription: boolean;
    catalogRef?: string;
    productName?: string;
    brand?: string;
    productType?: string;
  }>;
};

type CartView = {
  cartId: string | null;
  version: string;
  totals: { subtotal: number; currency: string };
  items: ServiceCart['items'];
  correlationId: string;
};

type CartAction = 'add' | 'set' | 'remove' | 'clear' | 'replace';

type CartItemInput = {
  productId: string;
  quantity?: number;
  price?: number;
  currency?: string;
  requiresPrescription?: boolean;
  catalogRef?: string;
  productName?: string;
  brand?: string;
  productType?: string;
};

type CartRequest = {
  action?: CartAction;
  item?: CartItemInput;
  items?: CartItemInput[];
  quantity?: number;
  cartVersion?: string;
  idempotencyKey?: string;
};

const toNumber = (value: unknown): number | null => {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const computeTotals = (items: ServiceCart['items']): { subtotal: number; currency: string } => {
  const subtotal = items.reduce((sum, item) => sum + item.priceSnapshot * item.quantity, 0);
  const currency = items[0]?.currency ?? 'INR';
  return { subtotal, currency };
};

const toView = (cart: ServiceCart, correlationId: string): CartView => {
  const version = hashObject(cart.items);
  return {
    cartId: cart.cartId,
    version,
    totals: computeTotals(cart.items),
    items: cart.items,
    correlationId
  };
};

const loadCart = async (sessionHeaders: Record<string, string>): Promise<ServiceCart> => {
  return forwardJson<ServiceCart>(`${bases.orders}/orders/cart`, {
    headers: { ...sessionHeaders, 'content-type': 'application/json' }
  });
};

const normalizeItem = (input: CartItemInput, fallback?: ServiceCart['items'][number]): ServiceCart['items'][number] => {
  const productId = input.productId?.trim() || fallback?.productId;
  if (!productId) {
    throw new Response(JSON.stringify({ code: 'INVALID_REQUEST', message: 'productId is required' }), { status: 400 });
  }
  const quantity = input.quantity ?? fallback?.quantity;
  if (quantity === undefined || !Number.isInteger(quantity) || quantity < 0) {
    throw new Response(JSON.stringify({ code: 'INVALID_REQUEST', message: 'quantity must be >= 0' }), { status: 400 });
  }
  const price = toNumber(input.price ?? fallback?.priceSnapshot);
  if (price === null || price < 0) {
    throw new Response(JSON.stringify({ code: 'INVALID_REQUEST', message: 'price is required' }), { status: 400 });
  }
  const currency = input.currency ?? fallback?.currency;
  if (!currency) {
    throw new Response(JSON.stringify({ code: 'INVALID_REQUEST', message: 'currency is required' }), { status: 400 });
  }
  return {
    id: fallback?.id ?? randomUUID(),
    productId,
    quantity,
    priceSnapshot: price,
    currency,
    requiresPrescription: input.requiresPrescription ?? fallback?.requiresPrescription ?? false,
    catalogRef: input.catalogRef ?? fallback?.catalogRef,
    productName: input.productName ?? fallback?.productName,
    brand: input.brand ?? fallback?.brand,
    productType: input.productType ?? fallback?.productType
  };
};

const applyAction = (existing: ServiceCart, req: CartRequest): ServiceCart['items'] => {
  const action = (req.action ?? (req.items ? 'replace' : 'add')) as CartAction;
  const current = [...existing.items];

  if (action === 'clear') return [];

  if (action === 'replace') {
    const inputs = req.items ?? [];
    return inputs.map((it) => normalizeItem(it));
  }

  const needsItem = action === 'add' || action === 'set' || action === 'remove';
  if (!req.item && needsItem) {
    throw new Response(JSON.stringify({ code: 'INVALID_REQUEST', message: 'item is required' }), { status: 400 });
  }

  const target = req.item!;
  const idx = current.findIndex((it) => it.productId === target.productId);
  const existingItem = idx >= 0 ? current[idx] : undefined;

  if (action === 'remove') {
    return idx >= 0 ? current.filter((_, i) => i !== idx) : current;
  }

  if (action === 'set') {
    const desiredQty = toNumber(req.quantity ?? target.quantity);
    if (desiredQty === null || desiredQty < 0) {
      throw new Response(JSON.stringify({ code: 'INVALID_REQUEST', message: 'quantity must be >= 0' }), { status: 400 });
    }
    if (desiredQty === 0) {
      return idx >= 0 ? current.filter((_, i) => i !== idx) : current;
    }
    const next = normalizeItem({ ...target, quantity: desiredQty }, existingItem);
    if (idx >= 0) {
      current[idx] = next;
    } else {
      current.push(next);
    }
    return current;
  }

  // add (default)
  const increment = toNumber(target.quantity ?? 1);
  if (increment === null || increment <= 0) {
    throw new Response(JSON.stringify({ code: 'INVALID_REQUEST', message: 'quantity must be > 0' }), { status: 400 });
  }
  if (existingItem) {
    const next = normalizeItem({ ...target, quantity: existingItem.quantity + increment }, existingItem);
    current[idx] = next;
    return current;
  }
  const next = normalizeItem({ ...target, quantity: increment }, existingItem);
  current.push(next);
  return current;
};

const persistCart = async (sessionHeaders: Record<string, string>, items: ServiceCart['items'], idempotencyKey?: string) => {
  const payload = {
    items: items.map((it) => ({
      productId: it.productId,
      quantity: it.quantity,
      priceSnapshot: it.priceSnapshot,
      currency: it.currency,
      requiresPrescription: it.requiresPrescription,
      catalogRef: it.catalogRef,
      productName: it.productName,
      brand: it.brand,
      productType: it.productType
    }))
  };

  await forwardJson(`${bases.orders}/orders/cart`, {
    method: 'POST',
    headers: {
      ...sessionHeaders,
      'content-type': 'application/json',
      'idempotency-key': idempotencyKey ?? randomUUID()
    },
    body: JSON.stringify(payload)
  });
};

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = getSession(req);
  const cart = await loadCart(identityHeaders(session));
  const res = NextResponse.json(toView(cart, session.correlationId));
  return withSessionCookies(res, session);
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = getSession(req);
  requireCsrf(req, session);

  const body = (await req.json().catch(() => null)) as CartRequest | null;
  if (!body) {
    return withSessionCookies(
      NextResponse.json({ code: 'INVALID_REQUEST', message: 'Body required' }, { status: 400 }),
      session
    );
  }

  const currentCart = await loadCart(identityHeaders(session));
  const currentVersion = hashObject(currentCart.items);
  if (body.cartVersion && body.cartVersion !== currentVersion) {
    const res = NextResponse.json({ code: 'VERSION_CONFLICT', message: 'Cart version mismatch' }, { status: 409 });
    return withSessionCookies(res, session);
  }

  const nextItems = applyAction(currentCart, body);
  await persistCart(identityHeaders(session), nextItems, body.idempotencyKey);
  const updatedCart = await loadCart(identityHeaders(session));
  const res = NextResponse.json(toView(updatedCart, session.correlationId));
  return withSessionCookies(res, session);
}
