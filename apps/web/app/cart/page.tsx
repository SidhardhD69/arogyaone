import { CartClient } from './client';
import { bffGet } from '../lib/bff';
import { CartView } from '../lib/types';

export const dynamic = 'force-dynamic';

type CartResponse = CartView;

export default async function CartPage(): Promise<JSX.Element> {
  const cart = await bffGet<CartResponse>('/api/cart', { cache: 'no-store' });

  return (
    <main className="page">
      <CartClient initial={cart} />
    </main>
  );
}
