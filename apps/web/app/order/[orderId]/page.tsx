import Link from 'next/link';

import { bffGet } from '../../lib/bff';
import { formatCurrency } from '../../lib/format';
import { OrderView } from '../../lib/types';

export const dynamic = 'force-dynamic';

type OrderResponse = { order: OrderView; correlationId: string };

export default async function OrderPage({ params }: { params: { orderId: string } }): Promise<JSX.Element> {
  const data = await bffGet<OrderResponse>(`/api/order/${params.orderId}`, { cache: 'no-store' });
  const order = data.order;

  return (
    <main className="page">
      <div className="section-title">
        <h2>Order {order.orderId}</h2>
        <div className="badge">{order.status}</div>
      </div>
      <div className="panel">
        <div className="item-row">
          <span className="muted">Payment</span>
          <span>{order.paymentStatus}</span>
        </div>
        <div className="item-row">
          <span className="muted">Total</span>
          <strong>{formatCurrency(order.totalAmount, order.currency)}</strong>
        </div>
        <div className="stack" style={{ marginTop: 16 }}>
          {order.items.map((item) => (
            <div className="item-row" key={item.productId + item.catalogRef}>
              <div>
                <div className="highlight">{item.productName ?? item.productId}</div>
                <div className="mini muted">{item.productType ?? 'product'}</div>
              </div>
              <div>
                x{item.quantity} · {formatCurrency(item.unitPrice, item.currency)}
              </div>
            </div>
          ))}
        </div>
        <div className="mini muted" style={{ marginTop: 12 }}>
          Correlation: {data.correlationId}
        </div>
      </div>
      <div style={{ marginTop: 20 }}>
        <Link className="button" href="/">
          Continue shopping
        </Link>
      </div>
    </main>
  );
}
