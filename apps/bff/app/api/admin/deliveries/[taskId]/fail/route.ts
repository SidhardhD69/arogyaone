import { NextRequest, NextResponse } from 'next/server';

import { bases, forwardJson, requireAdmin, writeAudit } from '../../../utils';

export async function POST(req: NextRequest, { params }: { params: { taskId: string } }): Promise<NextResponse> {
  const ctx = requireAdmin(req);
  const body = (await req.json().catch(() => ({}))) as { reason?: string };
  const reason = body?.reason;
  try {
    const result = await forwardJson(`${bases.delivery}/delivery/tasks/${params.taskId}/fail`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reason })
    });
    await writeAudit({
      ctx,
      action: 'DELIVERY_FAIL',
      resourceType: 'DELIVERY',
      resourceId: params.taskId,
      reason,
      outcome: 'SUCCESS'
    });
    return NextResponse.json(result);
  } catch (error: unknown) {
    const code = (error as { status?: number })?.status ? `UPSTREAM_${(error as { status?: number }).status}` : 'UPSTREAM_ERROR';
    await writeAudit({
      ctx,
      action: 'DELIVERY_FAIL',
      resourceType: 'DELIVERY',
      resourceId: params.taskId,
      reason,
      outcome: 'FAILURE',
      errorCode: code
    });
    if (error instanceof Response) {
      const body = await error.text();
      return new NextResponse(body, { status: error.status });
    }
    return new NextResponse(JSON.stringify({ code: 'UPSTREAM_ERROR' }), { status: 502 });
  }
}
