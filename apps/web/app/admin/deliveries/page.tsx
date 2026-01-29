"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';

import { ADMIN_BFF_BASE, adminHeaders } from '../config';

type DeliveryItem = {
  id: string;
  order_id: string;
  status: string;
  partner_type: string;
  partner_assignee_id: string | null;
  eta_minutes: number | null;
  updated_at: string;
};

export default function DeliveriesPage(): JSX.Element {
  const [items, setItems] = useState<DeliveryItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`${ADMIN_BFF_BASE}/api/admin/deliveries`, { headers: adminHeaders })
      .then(async (res) => res.json())
      .then((res) => setItems(res ?? []))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <main style={{ padding: '1.5rem' }}>
      <h1>Deliveries</h1>
      {error && <p style={{ color: 'red' }}>Error: {error}</p>}
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead>
          <tr>
            <th>Task</th>
            <th>Order</th>
            <th>Status</th>
            <th>Partner</th>
            <th>Assignee</th>
            <th>ETA</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>
                <Link href={`/admin/deliveries/${item.id}`}>{item.id}</Link>
              </td>
              <td>{item.order_id}</td>
              <td>{item.status}</td>
              <td>{item.partner_type}</td>
              <td>{item.partner_assignee_id ?? '-'}</td>
              <td>{item.eta_minutes ?? '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
