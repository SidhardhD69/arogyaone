import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const res = await fetch('http://localhost:4003/catalog/categories');
    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ categories: [] });
  }
}
