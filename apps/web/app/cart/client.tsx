'use client';

import { useEffect, useState, useTransition } from 'react';

import { formatCurrency } from '../lib/format';
import { CartItem, CartView } from '../lib/types';

const BFF = process.env.NEXT_PUBLIC_BFF_BASE_URL ?? 'http://localhost:3000';

const getCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
};

async function ensureSession(): Promise<void> {
  const csrf = getCookie('csrfToken');
  if (csrf) return;
  await fetch(`${BFF}/api/cart`, { credentials: 'include' });
}

async function mutateCart(body: unknown): Promise<CartView> {
  const csrf = getCookie('csrfToken');
  const res = await fetch(`${BFF}/api/cart`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      'x-csrf-token': csrf ?? ''
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Cart update failed');
  }
  return (await res.json()) as CartView;
}

const Line = ({ item, onChange, onRemove }: { item: CartItem; onChange: (nextQty: number) => void; onRemove: () => void }) => {
  return (
    <div className="item-row">
      <div>
        <div className="highlight">{item.productName ?? item.productId}</div>
        <div className="mini muted">{item.productType ?? 'product'}</div>
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <input
          type="number"
          min={0}
          value={item.quantity}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Quantity"
        />
        <span className="badge">{formatCurrency(item.priceSnapshot, item.currency)}</span>
        <button className="button" type="button" onClick={onRemove}>
          Remove
        </button>
      </div>
    </div>
  );
};

export function CartClient({ initial }: { initial: CartView }): JSX.Element {
  const [cart, setCart] = useState<CartView>(initial);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setCart(initial);
  }, [initial]);

  const updateQuantity = (productId: string, quantity: number) => {
    startTransition(() => {
      setMessage(null);
      ensureSession()
        .then(() =>
          mutateCart({ action: 'set', item: { productId, quantity }, cartVersion: cart.version })
        )
        .then(setCart)
        .catch((err) => setMessage(err.message ?? 'Unable to update cart'));
    });
  };

  const removeItem = (productId: string) => updateQuantity(productId, 0);

  const clearCart = () => {
    startTransition(() => {
      setMessage(null);
      ensureSession()
        .then(() => mutateCart({ action: 'clear', cartVersion: cart.version }))
        .then(setCart)
        .catch((err) => setMessage(err.message ?? 'Unable to clear cart'));
    });
  };

  return (
    <div className="stack">
      <div className="section-title">
        <h2>Your cart</h2>
        <button className="button" type="button" onClick={clearCart} disabled={pending}>
          Clear
        </button>
      </div>
      {cart.items.length === 0 ? (
        <div className="card">Cart is empty. Add items from the catalog.</div>
      ) : (
        <div className="stack">
          {cart.items.map((item) => (
            <Line
              key={item.id}
              item={item}
              onChange={(qty) => updateQuantity(item.productId, qty)}
              onRemove={() => removeItem(item.productId)}
            />
          ))}
          <div className="item-row">
            <span className="muted">Subtotal</span>
            <strong>{formatCurrency(cart.totals.subtotal, cart.totals.currency)}</strong>
          </div>
        </div>
      )}
      {message && <span className="mini muted">{message}</span>}
      <div>
        <a className="button primary" href="/checkout">
          Proceed to checkout
        </a>
      </div>
    </div>
  );
}
