import Link from 'next/link';

import { bffGet } from './lib/bff';

export default async function HomePage() {
  const { categories } = await bffGet('/api/catalog/categories');

  return (
    <main>
      <h1>Popular categories</h1>

      <div>
        {categories.length === 0 && <p>Categories coming soon.</p>}

        {categories.map((cat: any) => (
          <Link key={cat.id ?? cat.categoryId} href={`/category/${cat.slug ?? cat.id}`} style={{ display: 'block', padding: '12px' }}>
            {cat.name}
          </Link>
        ))}
      </div>
    </main>
  );
}
