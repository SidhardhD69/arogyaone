import { NextResponse } from 'next/server';

export async function GET(): Promise<NextResponse> {
  // Plain liveness endpoint without auth/cache.
  return NextResponse.json({ status: 'ok' });
}
