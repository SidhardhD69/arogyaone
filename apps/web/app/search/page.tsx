import Link from 'next/link';

import { ProductCard } from '../components/product-card';
import { bffGet } from '../lib/bff';
import { Pagination, ProductSummary } from '../lib/types';

export const revalidate = 30;

type SearchResult = {
  query: string;
  items: ProductSummary[];
  pagination: Pagination;
};

export default async function SearchPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }): Promise<JSX.Element> {
  const qParam = searchParams.q;
  const q = Array.isArray(qParam) ? qParam[0] : qParam;

  if (!q) {
    return (
      <main className="page">
        <div className="card">
          <h2>Search the catalog</h2>
          <p className="muted mini">Server-rendered results with clean cache keys.</p>
          <form method="get" action="/search" className="stack">
            <input name="q" placeholder="Paracetamol, diagnostics, wellness" aria-label="Search" />
            <button className="button primary" type="submit">
              Search
            </button>
          </form>
        </div>
      </main>
    );
  }

  const searchParamsString = new URLSearchParams();
  searchParamsString.set('q', q);
  if (searchParams.page && typeof searchParams.page === 'string') searchParamsString.set('page', searchParams.page);
  if (searchParams.pageSize && typeof searchParams.pageSize === 'string') searchParamsString.set('pageSize', searchParams.pageSize);

  const data = await bffGet<SearchResult>(`/api/catalog/search?${searchParamsString.toString()}`, { revalidate: 30 });

  return (
    <main className="page">
      <div className="section-title">
        <h2>Results for “{data.query}”</h2>
        <Link className="cta" href="/search">
          New search
        </Link>
      </div>
      {data.items.length === 0 ? (
        <div className="card">No results. Try a different keyword.</div>
      ) : (
        <div className="grid">
          {data.items.map((product) => (
            <ProductCard key={product.productId} product={product} />
          ))}
        </div>
      )}
      <div className="section-title" style={{ marginTop: 24 }}>
        <span className="mini">
          Page {data.pagination.page} · Showing {data.items.length} of {data.pagination.total}
        </span>
      </div>
    </main>
  );
}
