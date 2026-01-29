import { NextResponse } from 'next/server';

export async function GET(): Promise<NextResponse> {
  // BFF performs no domain logic; health is basic liveness.
  return NextResponse.json({ status: 'ok' });
}
