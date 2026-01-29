"use client";

import { useState } from 'react';

import { ADMIN_BFF_BASE, adminHeaders } from '../config';

export default function PaymentsPage(): JSX.Element {
  const [orderId, setOrderId] = useState('');
  const [data, setData] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);

  const hasData = data !== null && data !== undefined;

  const load = async () => {
    setError(null);
    const res = await fetch(`${ADMIN_BFF_BASE}/api/admin/payments/${orderId}`, { headers: adminHeaders });
    if (!res.ok) {
      setError(await res.text());
      return;
    }
    setData(await res.json());
  };

  return (
    <main style={{ padding: '1.5rem', display: 'grid', gap: '1rem' }}>
      <h1>Payments</h1>
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <input value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder="Order ID" />
        <button type="button" onClick={load}>
          Load
        </button>
      </div>
      {error && <p style={{ color: 'red' }}>Error: {error}</p>}
      {hasData && (
        <pre style={{ background: '#f5f5f5', padding: '1rem', overflow: 'auto' }}>{JSON.stringify(data, null, 2)}</pre>
      )}
    </main>
  );
}
