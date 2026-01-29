import { cookies } from 'next/headers';

const BASE = process.env.NEXT_PUBLIC_BFF_BASE_URL ?? process.env.BFF_BASE_URL ?? 'http://localhost:3001';

export async function bffGet<T>(path: string, init?: { revalidate?: number; cache?: RequestCache }): Promise<T> {
  const cookieHeader = cookies().toString();
  const res = await fetch(`${BASE}${path}`, {
    headers: cookieHeader ? { cookie: cookieHeader } : undefined,
    cache: init?.cache ?? 'no-store',
    next: init?.revalidate ? { revalidate: init.revalidate } : undefined
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`BFF GET ${path} failed: ${res.status} ${text}`);
  }
  return (await res.json()) as T;
}
