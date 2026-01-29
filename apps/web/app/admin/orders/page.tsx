"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';

import { ADMIN_BFF_BASE, adminHeaders } from '../config';

type OrderListItem = {
  orderId: string;
  userId: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  currency: string;
  createdAt: string;
};

export default function OrdersPage(): JSX.Element {
  const [items, setItems] = useState<OrderListItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`${ADMIN_BFF_BASE}/api/admin/orders`, { headers: adminHeaders })
      .then(async (res) => {
        const data = await res.json();
        setItems(data ?? []);
      })
      .catch((err) => setError(err.message));
  }, []);

  return (
    <main style={{ padding: '1.5rem' }}>
      <h1>Orders</h1>
      {error && <p style={{ color: 'red' }}>Error: {error}</p>}
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead>
          <tr>
            <th>Order</th>
            <th>Status</th>
            <th>Payment</th>
            <th>Total</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.orderId}>
              <td>
                <Link href={`/admin/orders/${item.orderId}`}>{item.orderId}</Link>
              </td>
              <td>{item.status}</td>
              <td>{item.paymentStatus}</td>
              <td>
                {item.totalAmount} {item.currency}
              </td>
              <td>{new Date(item.createdAt).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
