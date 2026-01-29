"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';

import { ADMIN_BFF_BASE, adminHeaders } from '../../config';

type OrderDetailResponse = {
  order: unknown;
  payment: unknown;
  delivery: unknown;
};

export default function OrderDetailPage(): JSX.Element {
  const params = useParams<{ orderId: string }>();
  const router = useRouter();
  const orderId = params.orderId;
  const [data, setData] = useState<OrderDetailResponse | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) return;
    setError(null);
    void fetch(`${ADMIN_BFF_BASE}/api/admin/orders/${orderId}`, { headers: adminHeaders })
      .then(async (res) => res.json())
      .then((res) => setData(res))
      .catch((err) => setError(err.message));
  }, [orderId]);

  const cancelOrder = async () => {
    setStatus(null);
    setError(null);
    const res = await fetch(`${ADMIN_BFF_BASE}/api/admin/orders/${orderId}/cancel`, {
      method: 'POST',
      headers: { ...adminHeaders, 'content-type': 'application/json' },
      body: JSON.stringify({ reason })
    });
    if (!res.ok) {
      const body = await res.text();
      setError(body);
      return;
    }
    setStatus('Cancelled');
    router.refresh();
  };

  return (
    <main style={{ padding: '1.5rem', display: 'grid', gap: '1rem' }}>
      <h1>Order {orderId}</h1>
      {error && <p style={{ color: 'red' }}>Error: {error}</p>}
      {status && <p style={{ color: 'green' }}>{status}</p>}
      <section>
        <h2>Order Detail</h2>
        <pre style={{ background: '#f5f5f5', padding: '1rem', overflow: 'auto' }}>{JSON.stringify(data?.order, null, 2)}</pre>
      </section>
      <section>
        <h2>Payment</h2>
        <pre style={{ background: '#f5f5f5', padding: '1rem', overflow: 'auto' }}>{JSON.stringify(data?.payment, null, 2)}</pre>
      </section>
      <section>
        <h2>Delivery</h2>
        <pre style={{ background: '#f5f5f5', padding: '1rem', overflow: 'auto' }}>{JSON.stringify(data?.delivery, null, 2)}</pre>
      </section>
      <section>
        <h2>Cancel Order</h2>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" />
          <button type="button" onClick={cancelOrder}>
            Cancel
          </button>
        </div>
      </section>
    </main>
  );
}
