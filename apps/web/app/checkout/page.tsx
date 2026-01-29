import Link from 'next/link';

import { CheckoutClient } from './client';
import { bffGet } from '../lib/bff';
import { CartView } from '../lib/types';

export const dynamic = 'force-dynamic';

type CartResponse = CartView;

export default async function CheckoutPage(): Promise<JSX.Element> {
  const cart = await bffGet<CartResponse>('/api/cart', { cache: 'no-store' });

  return (
    <main className="page">
      <div className="section-title">
        <h2>Checkout</h2>
        <Link className="cta" href="/cart">
          Back to cart
        </Link>
      </div>
      <CheckoutClient cart={cart} />
    </main>
  );
}
