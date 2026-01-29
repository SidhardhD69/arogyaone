import Link from 'next/link';

export default function AdminHome(): JSX.Element {
  return (
    <main style={{ padding: '1.5rem', display: 'grid', gap: '1rem' }}>
      <h1>Admin Portal</h1>
      <p>Internal ops surface. Use the links below to manage orders, delivery, payments, and audit logs.</p>
      <ul>
        <li>
          <Link href="/admin/orders">Orders</Link>
        </li>
        <li>
          <Link href="/admin/deliveries">Deliveries</Link>
        </li>
        <li>
          <Link href="/admin/payments">Payments</Link>
        </li>
        <li>
          <Link href="/admin/audit">Audit Logs</Link>
        </li>
      </ul>
    </main>
  );
}
