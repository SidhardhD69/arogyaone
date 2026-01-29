import { NextResponse } from 'next/server';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category');

  const res = await fetch(`http://localhost:4003/catalog/products?category=${category}`);

  const data = await res.json();
  return NextResponse.json(data);
}
