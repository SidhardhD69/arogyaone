import Link from 'next/link';

import { formatCurrency } from '../lib/format';
import { ProductSummary } from '../lib/types';

export function ProductCard({ product }: { product: ProductSummary }): JSX.Element {
  return (
    <div className="card product-card">
      <div className="pill">{product.type.toLowerCase()}</div>
      <h3 className="title">{product.name}</h3>
      <p className="price">{formatCurrency(product.price, product.currency)}</p>
      <p className="meta">{product.requiresPrescription ? 'Prescription required' : 'OTC ready'}</p>
      <Link className="cta" href={`/product/${product.productId}`}>
        View details
      </Link>
    </div>
  );
}
