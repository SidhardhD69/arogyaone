"use client";

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

import { ADMIN_BFF_BASE, adminHeaders } from '../../config';

type DeliveryView = unknown;

export default function DeliveryDetailPage(): JSX.Element {
  const params = useParams<{ taskId: string }>();
  const taskId = params.taskId;
  const [data, setData] = useState<DeliveryView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [assignInput, setAssignInput] = useState({ partnerType: 'NOOP', assigneeId: '', etaMinutes: '' });
  const [failReason, setFailReason] = useState('');

  const reload = () => {
    setError(null);
    void fetch(`${ADMIN_BFF_BASE}/api/admin/deliveries/${taskId}`, { headers: adminHeaders })
      .then(async (res) => res.json())
      .then((res) => setData(res))
      .catch((err) => setError(err.message));
  };

  useEffect(() => {
    if (taskId) reload();
  }, [taskId]);

  const doAssign = async () => {
    setStatus(null);
    setError(null);
    const res = await fetch(`${ADMIN_BFF_BASE}/api/admin/deliveries/${taskId}/assign`, {
      method: 'POST',
      headers: { ...adminHeaders, 'content-type': 'application/json' },
      body: JSON.stringify({
        partnerType: assignInput.partnerType,
        assigneeId: assignInput.assigneeId || undefined,
        etaMinutes: assignInput.etaMinutes ? Number(assignInput.etaMinutes) : undefined
      })
    });
    if (!res.ok) {
      setError(await res.text());
      return;
    }
    setStatus('Assigned');
    reload();
  };

  const doPickup = async () => {
    setStatus(null);
    setError(null);
    const res = await fetch(`${ADMIN_BFF_BASE}/api/admin/deliveries/${taskId}/pickup`, { method: 'POST', headers: adminHeaders });
    if (!res.ok) {
      setError(await res.text());
      return;
    }
    setStatus('Picked up');
    reload();
  };

  const doFail = async () => {
    setStatus(null);
    setError(null);
    const res = await fetch(`${ADMIN_BFF_BASE}/api/admin/deliveries/${taskId}/fail`, {
      method: 'POST',
      headers: { ...adminHeaders, 'content-type': 'application/json' },
      body: JSON.stringify({ reason: failReason })
    });
    if (!res.ok) {
      setError(await res.text());
      return;
    }
    setStatus('Failed');
    reload();
  };

  return (
    <main style={{ padding: '1.5rem', display: 'grid', gap: '1rem' }}>
      <h1>Delivery {taskId}</h1>
      {error && <p style={{ color: 'red' }}>Error: {error}</p>}
      {status && <p style={{ color: 'green' }}>{status}</p>}
      <section>
        <h2>Detail</h2>
        <pre style={{ background: '#f5f5f5', padding: '1rem', overflow: 'auto' }}>{JSON.stringify(data, null, 2)}</pre>
      </section>
      <section>
        <h2>Assign / Reassign</h2>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <input
            value={assignInput.partnerType}
            onChange={(e) => setAssignInput({ ...assignInput, partnerType: e.target.value })}
            placeholder="PartnerType"
          />
          <input
            value={assignInput.assigneeId}
            onChange={(e) => setAssignInput({ ...assignInput, assigneeId: e.target.value })}
            placeholder="Assignee Id"
          />
          <input
            value={assignInput.etaMinutes}
            onChange={(e) => setAssignInput({ ...assignInput, etaMinutes: e.target.value })}
            placeholder="ETA (minutes)"
          />
          <button type="button" onClick={doAssign}>
            Save
          </button>
        </div>
      </section>
      <section>
        <h2>Pickup</h2>
        <button type="button" onClick={doPickup}>
          Mark Picked Up
        </button>
      </section>
      <section>
        <h2>Fail</h2>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <input value={failReason} onChange={(e) => setFailReason(e.target.value)} placeholder="Reason" />
          <button type="button" onClick={doFail}>
            Mark Failed
          </button>
        </div>
      </section>
    </main>
  );
}
