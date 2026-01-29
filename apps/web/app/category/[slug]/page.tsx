import Link from 'next/link';

import { bffGet } from '../../lib/bff';

export default async function CategoryPage({ params }: any) {
  const data = await bffGet(`/api/catalog/products?category=${params.slug}`);

  return (
    <main>
      <h1>{params.slug}</h1>

      {data.items.length === 0 && <p>No products available.</p>}

      <div>
        {data.items.map((p: any) => (
          <div key={p.id ?? p.productId} style={{ padding: 12 }}>
            <h3>{p.name}</h3>
            <p>₹{p.price}</p>

            <Link href={`/product/${p.slug ?? p.id}`}>
              View details
            </Link>
          </div>
        ))}
      </div>
    </main>
  );
}
