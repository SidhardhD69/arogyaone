"use client";

import { useEffect, useState } from 'react';

import { ADMIN_BFF_BASE, adminHeaders } from '../config';

type AuditItem = {
  id: string;
  actorId: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  outcome: string;
  errorCode?: string;
  reason?: string;
  createdAt: string;
};

export default function AuditPage(): JSX.Element {
  const [items, setItems] = useState<AuditItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`${ADMIN_BFF_BASE}/api/admin/audit/logs?limit=50`, { headers: adminHeaders })
      .then(async (res) => res.json())
      .then((res) => setItems(res.items ?? []))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <main style={{ padding: '1.5rem' }}>
      <h1>Audit Logs</h1>
      {error && <p style={{ color: 'red' }}>Error: {error}</p>}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th>Time</th>
            <th>Actor</th>
            <th>Action</th>
            <th>Resource</th>
            <th>Outcome</th>
            <th>Reason</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td>{new Date(i.createdAt).toLocaleString()}</td>
              <td>
                {i.actorId} ({i.actorRole})
              </td>
              <td>{i.action}</td>
              <td>
                {i.resourceType}:{i.resourceId}
              </td>
              <td>{i.outcome}</td>
              <td>{i.reason ?? '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
