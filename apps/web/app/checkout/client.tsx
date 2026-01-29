'use client';

import { useState, useTransition } from 'react';

import { formatCurrency } from '../lib/format';
import { CartView } from '../lib/types';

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

async function submitCheckout(body: unknown): Promise<{ orderId: string; paymentIntentId: string | null }> {
  const csrf = getCookie('csrfToken');
  const res = await fetch(`${BFF}/api/checkout`, {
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
    throw new Error(text || 'Checkout failed');
  }
  return (await res.json()) as { orderId: string; paymentIntentId: string | null };
}

export function CheckoutClient({ cart }: { cart: CartView }): JSX.Element {
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [addressId, setAddressId] = useState('demo-address');
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);

  const onSubmit = () => {
    startTransition(() => {
      setMessage(null);
      ensureSession()
        .then(() => submitCheckout({ paymentMethod, addressId }))
        .then((data) => {
          setOrderId(data.orderId);
          setMessage('Checkout initiated');
        })
        .catch((err) => setMessage(err.message ?? 'Unable to checkout'));
    });
  };

  return (
    <div className="stack">
      <div className="panel">
        <div className="section-title">
          <h2>Checkout</h2>
          <div className="badge">{cart.items.length} items</div>
        </div>
        <div className="stack">
          <label className="mini">Payment method</label>
          <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
            <option value="card">Card (demo)</option>
            <option value="cod">Cash on delivery</option>
          </select>
          <label className="mini">Shipping address</label>
          <input value={addressId} onChange={(e) => setAddressId(e.target.value)} />
          <button className="button primary" type="button" onClick={onSubmit} disabled={pending || cart.items.length === 0}>
            {pending ? 'Processing…' : 'Place order'}
          </button>
          {message && <span className="mini muted">{message}</span>}
          {orderId && (
            <a className="cta" href={`/order/${orderId}`}>
              View order
            </a>
          )}
        </div>
      </div>
      <div className="panel">
        <h3>Order summary</h3>
        <div className="stack">
          {cart.items.map((item) => (
            <div className="item-row" key={item.id}>
              <div>
                <div className="highlight">{item.productName ?? item.productId}</div>
                <div className="mini muted">x{item.quantity}</div>
              </div>
              <div>{formatCurrency(item.priceSnapshot * item.quantity, item.currency)}</div>
            </div>
          ))}
          <div className="item-row">
            <span className="muted">Subtotal</span>
            <strong>{formatCurrency(cart.totals.subtotal, cart.totals.currency)}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
